from django.core.management.base import BaseCommand

from apps.files import services


class Command(BaseCommand):
    help = "Delete uploaded files that were not used in time. Run it daily."

    def handle(self, *args, **options):
        self.stdout.write(f"Deleted {services.delete_expired()} files.")
