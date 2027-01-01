from django.core.management.base import BaseCommand, CommandError

from apps.accounts import services
from apps.accounts.identifiers import normalize_email
from apps.accounts.models import Role, User
from apps.core.exceptions import Conflict


class Command(BaseCommand):
    help = (
        "Replace the roles of an account, for the first admin of a new site. "
        "Later changes belong in the panel. The audit log names the account itself."
    )

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("roles", nargs="*", choices=[Role.CONSULTANT, Role.ADMIN])

    def handle(self, *args, email, roles, **options):
        user = User.objects.filter(email=normalize_email(email)).first()
        if user is None:
            raise CommandError("No account has this email. Register on the site first.")
        try:
            user = services.update_user(user, actor=user, roles=roles)
        except Conflict as error:
            raise CommandError(str(error.detail)) from None
        self.stdout.write(f"Roles: {', '.join(user.roles)}")
