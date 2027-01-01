import uuid
from datetime import timedelta

import pytest
from django.conf import settings
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import Role
from apps.accounts.tests.helpers import error_code
from apps.files.models import File

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100
JPEG = b"\xff\xd8\xff\xe0" + b"0" * 100
PDF = b"%PDF-1.7\n" + b"0" * 100
CONSULTATIONS = "/api/v1/consultations/"
REQUEST = {"method": "online", "subject": "بدهی", "description": "شرح"}


def uploaded(client, *args, **kwargs):
    response = client.upload(*args, **kwargs)
    assert response.status_code == 201
    return response.json()


def download(client, file):
    return client.get(f"/api/v1/files/{file['id']}/download/")


def attach(client, *files):
    return client.post(
        CONSULTATIONS, {**REQUEST, "file_ids": [file["id"] for file in files]}
    )


def stored(directory):
    return [path for path in directory.rglob("*") if path.is_file()]


@pytest.mark.parametrize(
    ("content", "name", "content_type"),
    [
        (PNG, "کارت ملی.png", "image/png"),
        (JPEG, "scan.JPG", "image/jpeg"),
        (PDF, "قرارداد.pdf", "application/pdf"),
    ],
)
def test_upload_and_download(client_api, private_files, content, name, content_type):
    file = uploaded(client_api, content, name)

    assert file["name"] == name
    assert file["content_type"] == content_type
    assert file["size_bytes"] == len(content)
    (path,) = stored(private_files)
    assert path.suffix == "" and "scan" not in path.name

    response = download(client_api, file)
    assert b"".join(response.streaming_content) == content
    assert response["Content-Disposition"].startswith("attachment")
    assert response["X-Content-Type-Options"] == "nosniff"
    assert response["Cache-Control"] == "private, no-store"


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("photo.pdf", "photo.pdf.png"),
        ("virus.exe", "virus.exe.png"),
        ("..\\..\\a.png", "a.png"),
        ("gnp\u202efdp.png", "gnpfdp.png"),
        (".png", "png.png"),
        ("a" * 300 + ".png", "a" * 140 + ".png"),
    ],
)
def test_name_is_cleaned(client_api, name, expected):
    assert uploaded(client_api, PNG, name)["name"] == expected


@pytest.mark.parametrize("content", [b"<html>", b"GIF89a", b"x" + PNG, b"PK\x03\x04"])
def test_real_type_counts(client_api, private_files, content):
    response = client_api.upload(content, "photo.png")

    assert response.status_code == 415
    assert error_code(response) == "unsupported_file_type"
    assert not stored(private_files)


def test_receipt_must_be_an_image(client_api):
    assert client_api.upload(PDF, "r.pdf", purpose="receipt").status_code == 415
    assert client_api.upload(PNG, "r.png", purpose="receipt").status_code == 201


@pytest.mark.parametrize("purpose", ["", "other"])
def test_purpose_is_validated(client_api, purpose):
    response = client_api.upload(PNG, purpose=purpose)

    assert "purpose" in response.json()["error"]["fields"]


def test_empty_file(client_api):
    assert client_api.upload(b"").status_code == 400


@pytest.mark.parametrize("excess", [1, 200 * 1024])
def test_size_limit(client_api, private_files, excess):
    content = PNG.ljust(settings.MAX_FILE_BYTES, b"0")
    assert client_api.upload(content).status_code == 201

    response = client_api.upload(content + b"0" * excess)
    assert response.status_code == 413
    assert error_code(response) == "file_too_large"
    assert len(stored(private_files)) == 1


def test_upload_requires_login_and_csrf_token(api, client_api, db):
    assert api.upload(PNG).status_code == 401
    del client_api.cookies["csrftoken"]
    assert client_api.upload(PNG).status_code == 403


def test_upload_is_limited(client_api):
    statuses = [client_api.upload(PNG).status_code for _ in range(31)]

    assert statuses == [201] * 30 + [429]


def test_failed_save_leaves_no_content(client_api, private_files, monkeypatch):
    def fail(self, *args, **kwargs):
        # Writes the content, as the real method does first.
        File._meta.get_field("content").pre_save(self, True)
        raise IntegrityError

    monkeypatch.setattr(File, "save", fail)
    with pytest.raises(IntegrityError):
        client_api.upload(PNG)
    assert not stored(private_files)


def test_only_the_owner_reads_an_unused_file(
    api, client_api, signed_in, consultant_api, admin_api
):
    file = uploaded(client_api, PNG)

    assert download(api, file).status_code == 401
    for other in (signed_in("other"), consultant_api, admin_api):
        assert download(other, file).status_code == 404


def test_attached_file_is_open_to_staff(
    client_api, signed_in, consultant_api, admin_api
):
    file = uploaded(client_api, PNG)
    consultation = attach(client_api, file).json()

    assert consultation["files"] == [file]
    path = f"/api/v1/admin/consultations/{consultation['id']}/"
    assert consultant_api.get(path).json()["files"] == [file]
    for reader in (client_api, consultant_api, admin_api):
        assert download(reader, file).status_code == 200
    assert download(signed_in("other"), file).status_code == 404


def test_file_that_cannot_be_attached(client_api, signed_in):
    used = uploaded(client_api, PNG)
    assert attach(client_api, used).status_code == 201
    foreign = uploaded(signed_in("other"), PNG)
    receipt = uploaded(client_api, PNG, purpose="receipt")
    good = uploaded(client_api, PNG)

    for bad in (used, foreign, receipt, {"id": str(uuid.uuid4())}):
        response = attach(client_api, good, bad)
        assert response.status_code == 409
        assert error_code(response) == "file_not_usable"
    # Nothing was created or used up by the failed attempts.
    assert client_api.get(CONSULTATIONS).json()["count"] == 1
    assert attach(client_api, good, good).status_code == 201


def test_attached_files_are_documents(client_api):
    consultation = attach(client_api).json()
    receipt = uploaded(client_api, PNG, purpose="receipt")

    with pytest.raises(IntegrityError), transaction.atomic():
        File.objects.filter(id=receipt["id"]).update(consultation=consultation["id"])


def test_missing_content(client_api, private_files):
    file = uploaded(client_api, PNG)
    stored(private_files)[0].unlink()

    assert download(client_api, file).status_code == 404


def test_unused_files_are_deleted(
    client_api, private_files, django_capture_on_commit_callbacks
):
    old, attached, new = (uploaded(client_api, PNG) for _ in range(3))
    attach(client_api, attached)
    File.objects.exclude(id=new["id"]).update(
        created_at=timezone.now() - timedelta(hours=25)
    )

    with django_capture_on_commit_callbacks(execute=True):
        call_command("delete_unused_files")

    assert download(client_api, old).status_code == 404
    assert download(client_api, attached).status_code == 200
    assert download(client_api, new).status_code == 200
    assert len(stored(private_files)) == 2


def test_role_alone_does_not_open_files(signed_in):
    file = uploaded(signed_in("first", Role.CONSULTANT), PNG)

    assert download(signed_in("second", Role.CONSULTANT), file).status_code == 404
