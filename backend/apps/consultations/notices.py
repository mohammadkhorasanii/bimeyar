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


def cancelled_by_staff(consultation, *, has_refund):
    text = "دلیل را در صفحه درخواست ببینید"
    if has_refund:
        text += " و حساب خود را برای بازگشت وجه ثبت کنید"
    _to_client(consultation, "درخواست شما لغو شد", text)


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


def receipt_submitted(consultation):
    _to_admins(
        consultation,
        "رسید پرداخت جدید",
        "واریز را در حساب بانکی بررسی کنید",
        kind=Kind.PAYMENT,
    )


def receipt_rejected(consultation):
    _to_client(
        consultation,
        "رسید شما پذیرفته نشد",
        "دلیل را در صفحه درخواست ببینید و رسید تازه بفرستید",
        kind=Kind.PAYMENT,
    )


# The next three also tell the client that the payment is confirmed.


def online_started(consultation):
    _to_client(
        consultation, "پرداخت شما تأیید شد", "مشاوره شما فعال شد", kind=Kind.PAYMENT
    )
    _to_consultants(
        consultation, "مشاوره آنلاین فعال شد", "پرداخت این درخواست تأیید شد"
    )


def appointment_confirmed(consultation, *, needs_location):
    text = "پرداخت تأیید شد. زمان نوبت را در صفحه درخواست ببینید"
    if needs_location:
        text += ". نشانی بعداً اعلام می‌شود"
    _to_client(consultation, "نوبت شما قطعی شد", text, kind=Kind.APPOINTMENT)
    _to_consultants(
        consultation,
        "نوبت قطعی شد",
        "زمان نوبت را در صفحه درخواست ببینید",
        kind=Kind.APPOINTMENT,
    )


def paid_too_late(consultation):
    _to_client(
        consultation,
        "پرداخت شما تأیید شد",
        "زمان انتخاب‌شده گذشته است. بدون پرداخت دوباره زمان دیگری انتخاب کنید",
        kind=Kind.PAYMENT,
    )


def refund_requested(consultation, refund):
    _to_admins(
        consultation,
        "درخواست بازپرداخت",
        "یک بازپرداخت در انتظار تصمیم است",
        kind=Kind.REFUND,
        path=f"/admin/refunds/{refund.pk}",
    )


def refund_decided(consultation, *, is_approved):
    _to_client(
        consultation,
        "بازپرداخت تأیید شد" if is_approved else "بازپرداخت پذیرفته نشد",
        "نتیجه را در صفحه درخواست ببینید",
        kind=Kind.REFUND,
    )


def refund_paid(consultation):
    _to_client(
        consultation,
        "وجه بازگردانده شد",
        "کد پیگیری را در صفحه درخواست ببینید",
        kind=Kind.REFUND,
    )


def _to_both(consultation, title, text):
    _to_client(consultation, title, text, kind=Kind.APPOINTMENT)
    _to_consultants(consultation, title, text, kind=Kind.APPOINTMENT)


def _to_client(consultation, title, text, **options):
    _notify(consultation, [consultation.client], "/account", title, text, **options)


def _to_consultants(consultation, title, text, **options):
    consultants = User.objects.filter(groups__name=Role.CONSULTANT, is_active=True)
    _notify(consultation, consultants, "/admin", title, text, **options)


def _to_admins(consultation, title, text, **options):
    admins = User.objects.filter(groups__name=Role.ADMIN, is_active=True)
    _notify(consultation, admins, "/admin", title, text, **options)


def _notify(
    consultation,
    recipients,
    area,
    title,
    text,
    kind=Kind.CONSULTATION,
    path=None,
    **options,
):
    notify(
        recipients,
        kind=kind,
        title=title,
        body=f"{text}: «{consultation.subject}»",
        path=path or f"{area}/requests/{consultation.pk}",
        consultation=consultation,
        **options,
    )
