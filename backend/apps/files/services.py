import re
from pathlib import PurePath

from django.conf import settings
from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import APIException

from apps.accounts.models import Role
from apps.core.exceptions import Conflict

from .models import File


# How the content of each type starts, and the extensions of its files.
_SIGNATURES = {
    File.Type.JPEG: (b"\xff\xd8\xff", (".jpg", ".jpeg")),
    File.Type.PNG: (b"\x89PNG\r\n\x1a\n", (".png",)),
    File.Type.PDF: (b"%PDF-", (".pdf",)),
}
_IMAGES = {File.Type.JPEG, File.Type.PNG}


class FileTooLarge(APIException):
    status_code = status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
    default_code = "file_too_large"
    default_detail = "حجم فایل نباید بیشتر از ۱۰ مگابایت باشد."


class UnsupportedFileType(APIException):
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    default_code = "unsupported_file_type"
    default_detail = "فقط فایل JPG، PNG یا PDF پذیرفته می‌شود."


def upload(owner, *, purpose, content):
    if content.size > settings.MAX_FILE_BYTES:
        raise FileTooLarge
    content_type = _detect_type(content)
    if content_type is None:
        raise UnsupportedFileType
    if purpose == File.Purpose.RECEIPT and content_type not in _IMAGES:
        raise UnsupportedFileType("برای رسید فقط تصویر JPG یا PNG پذیرفته می‌شود.")

    file = File(
        owner=owner,
        purpose=purpose,
        name=_clean_name(content.name, content_type),
        content_type=content_type,
        size_bytes=content.size,
        content=content,
    )
    try:
        file.save()
    except Exception:
        # The content is written before the row.
        file.content.delete(save=False)
        raise
    return file


def can_download(user, file):
    if file.owner_id == user.pk:
        return True
    if hasattr(file, "receipt"):
        # Money is the business of admins.
        return Role.ADMIN in user.roles
    if file.message:
        # Between the two sides of the conversation.
        client_id = file.message.conversation.consultation.client_id
        return client_id == user.pk or Role.CONSULTANT in user.roles
    is_staff = {Role.CONSULTANT, Role.ADMIN} & set(user.roles)
    return bool(is_staff) and file.consultation_id is not None


def attach_to_consultation(consultation, file_ids):
    """Call it in the transaction that creates the consultation."""
    files = lock_unused(
        file_ids, owner=consultation.client, purpose=File.Purpose.DOCUMENT
    )
    for file in files:
        file.consultation = consultation
    File.objects.bulk_update(files, ["consultation"])


def lock_unused(file_ids, *, owner, purpose):
    """The files, which nothing else can use or delete until the commit."""
    ids = set(file_ids)
    locked = File.objects.select_for_update().filter(
        id__in=ids, owner=owner, purpose=purpose
    )
    # Another request may have used one of them before the lock.
    files = File.objects.unused().filter(id__in=[file.pk for file in locked])
    if len(files) != len(ids):
        raise Conflict(
            "file_not_usable",
            "یکی از فایل‌ها دیگر در دسترس نیست. آن را دوباره بارگذاری کنید.",
        )
    return list(files)


def delete_expired():
    """Delete the files that were uploaded but never used."""
    count = 0
    for file_id in list(File.objects.expired().values_list("id", flat=True)):
        with transaction.atomic():
            file = File.objects.select_for_update().filter(id=file_id).first()
            # Skips a file that was used in the meantime.
            if not File.objects.expired().filter(id=file_id).exists():
                continue
            storage, path = file.content.storage, file.content.name
            file.delete()
            transaction.on_commit(lambda: storage.delete(path))
            count += 1
    return count


def _detect_type(content):
    content.seek(0)
    start = content.read(16)
    content.seek(0)
    for content_type, (signature, _) in _SIGNATURES.items():
        if start.startswith(signature):
            return content_type
    return None


def _clean_name(name, content_type):
    """A name that is safe to show and whose extension fits the content."""
    # Control characters include those that change the direction of the text.
    name = re.sub(r"[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", name)
    path = PurePath(name.replace("\\", "/").rsplit("/", 1)[-1].strip())
    extensions = _SIGNATURES[content_type][1]
    if path.suffix.lower() in extensions:
        stem, suffix = path.stem, path.suffix
    else:
        stem, suffix = path.name, extensions[0]
    return (stem[:140].strip(" .") or "file") + suffix
