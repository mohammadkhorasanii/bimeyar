"""Who hears about the steps of a request, as listed in docs/workflows.md."""

from apps.accounts.models import Role, User
from apps.core.models import Notification
from apps.core.notifications import notify

Kind = Notification.Kind


def created(consultation):
    _to_consultants(
        consultation,
        "درخواست مشاوره جدید",
        "یک درخواست جدید در انتظار بررسی است",
    )


def accepted(consultation):
    # The price follows soon and is worth an email.
    _to_client(
        consultation,
        "درخواست شما پذیرفته شد",
        "هزینه مشاوره به‌زودی اعلام می‌شود",
        by_email=False,
    )


def rejected(consultation):
    _to_client(
        consultation,
        "درخواست شما پذیرفته نشد",
        "دلیل را در صفحه درخواست ببینید",
    )


def priced(consultation, *, is_change):
    title = "هزینه مشاوره تغییر کرد" if is_change else "هزینه مشاوره اعلام شد"
    _to_client(consultation, title, "مبلغ را در صفحه درخواست ببینید")


def cancelled_by_client(consultation):
    _to_consultants(consultation, "درخواست لغو شد", "متقاضی درخواست خود را لغو کرد")


def cancelled_by_staff(consultation):
    _to_client(
        consultation, "درخواست شما لغو شد", "دلیل را در صفحه درخواست ببینید"
    )


def hold_expired(consultation):
    _to_client(
        consultation,
        "مهلت پرداخت تمام شد",
        "زمان انتخاب‌شده آزاد شد. زمان دیگری انتخاب کنید",
        kind=Kind.APPOINTMENT,
        by_email=False,
    )


def rescheduled(consultation):
    _to_both(consultation, "زمان نوبت تغییر کرد", "زمان تازه را در صفحه درخواست ببینید")


def location_set(consultation):
    _to_both(consultation, "مکان نوبت ثبت شد", "نشانی را در صفحه درخواست ببینید")


def _to_both(consultation, title, text):
    _to_client(consultation, title, text, kind=Kind.APPOINTMENT)
    _to_consultants(consultation, title, text, kind=Kind.APPOINTMENT)


def _to_client(consultation, title, text, **options):
    _notify(consultation, [consultation.client], "/account", title, text, **options)


def _to_consultants(consultation, title, text, **options):
    consultants = User.objects.filter(groups__name=Role.CONSULTANT, is_active=True)
    _notify(consultation, consultants, "/admin", title, text, **options)


def _notify(
    consultation, recipients, area, title, text, kind=Kind.CONSULTATION, **options
):
    notify(
        recipients,
        kind=kind,
        title=title,
        body=f"{text}: «{consultation.subject}»",
        path=f"{area}/requests/{consultation.pk}",
        consultation=consultation,
        **options,
    )
