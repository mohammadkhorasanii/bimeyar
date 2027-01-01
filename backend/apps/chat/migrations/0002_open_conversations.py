"""Online consultations that were paid before chat existed."""

from django.db import migrations


def open_conversations(apps, schema_editor):
    Conversation = apps.get_model("chat", "Conversation")
    consultations = apps.get_model("consultations", "Consultation").objects.filter(
        method="online", status="active", conversation=None
    )
    Conversation.objects.bulk_create(
        Conversation(consultation=consultation) for consultation in consultations
    )


class Migration(migrations.Migration):
    dependencies = [("chat", "0001_initial")]

    operations = [migrations.RunPython(open_conversations, migrations.RunPython.noop)]
