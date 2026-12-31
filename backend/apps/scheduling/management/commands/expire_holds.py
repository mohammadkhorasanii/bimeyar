from django.core.management.base import BaseCommand

from apps.scheduling.booking import expire_holds


class Command(BaseCommand):
    help = "Free the times that were not paid for in time. Run it every 5 minutes."

    def handle(self, *args, **options):
        self.stdout.write(f"Expired {expire_holds()} holds.")
