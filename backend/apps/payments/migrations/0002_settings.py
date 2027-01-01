"""The row of settings, with no way to pay until an admin sets one up."""

from django.db import migrations


def create_settings(apps, schema_editor):
    apps.get_model("payments", "PaymentSettings").objects.create(id=1)


class Migration(migrations.Migration):
    dependencies = [("payments", "0001_initial")]

    operations = [migrations.RunPython(create_settings, migrations.RunPython.noop)]
