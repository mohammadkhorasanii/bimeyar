from django.db import migrations

ROLES = ["consultant", "admin"]


def create_groups(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    for name in ROLES:
        Group.objects.get_or_create(name=name)


class Migration(migrations.Migration):
    dependencies = [("accounts", "0002_otpchallenge")]

    # The groups are kept on reversal: users may belong to them.
    operations = [migrations.RunPython(create_groups, migrations.RunPython.noop)]
