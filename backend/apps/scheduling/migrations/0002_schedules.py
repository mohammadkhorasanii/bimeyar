"""One calendar for each scheduled method, without any working hours."""

from django.db import migrations


def create_schedules(apps, schema_editor):
    ScheduleSettings = apps.get_model("scheduling", "ScheduleSettings")
    for method in ("phone", "in_person"):
        ScheduleSettings.objects.create(method=method)


class Migration(migrations.Migration):
    dependencies = [("scheduling", "0001_initial")]

    operations = [migrations.RunPython(create_schedules, migrations.RunPython.noop)]
