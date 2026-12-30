"""The three methods. Their texts can be changed through the API."""

from django.db import migrations

METHODS = [
    {
        "id": "online",
        "title": "مشاوره آنلاین",
        "description": (
            "گفت‌وگوی متنی با مشاور در حساب کاربری شما، با امکان ارسال مدارک و "
            "دسترسی به سابقه پیام‌ها."
        ),
        "steps": [
            "ثبت درخواست",
            "بررسی و اعلام هزینه",
            "پرداخت",
            "شروع گفت‌وگو",
        ],
    },
    {
        "id": "phone",
        "title": "مشاوره تلفنی",
        "description": (
            "روز و ساعت مناسب را از تقویم انتخاب می‌کنید و مشاور در همان زمان "
            "با شما تماس می‌گیرد."
        ),
        "steps": [
            "ثبت درخواست",
            "بررسی و اعلام هزینه",
            "انتخاب زمان و پرداخت",
            "تماس مشاور",
        ],
    },
    {
        "id": "in_person",
        "title": "مشاوره حضوری",
        "description": (
            "جلسه رودررو برای پرونده‌هایی که بررسی مدارک آن‌ها به گفت‌وگوی "
            "حضوری نیاز دارد."
        ),
        "steps": [
            "ثبت درخواست",
            "بررسی و اعلام هزینه",
            "انتخاب زمان و پرداخت",
            "جلسه حضوری",
        ],
    },
]


def create_methods(apps, schema_editor):
    ConsultationMethod = apps.get_model("consultations", "ConsultationMethod")
    for position, method in enumerate(METHODS):
        ConsultationMethod.objects.create(position=position, **method)


class Migration(migrations.Migration):
    dependencies = [("consultations", "0001_initial")]

    operations = [migrations.RunPython(create_methods, migrations.RunPython.noop)]
