from django.contrib.auth.base_user import BaseUserManager

from .identifiers import normalize_email, normalize_mobile


class UserManager(BaseUserManager):
    def create_user(self, email, mobile, full_name, password=None, **extra_fields):
        user = self.model(
            email=normalize_email(email),
            mobile=normalize_mobile(mobile),
            full_name=full_name.strip(),
            **extra_fields,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, mobile, full_name, password=None, **extra_fields):
        extra_fields["is_staff"] = True
        extra_fields["is_superuser"] = True
        return self.create_user(email, mobile, full_name, password, **extra_fields)

    def get_by_natural_key(self, username):
        return self.get(email=normalize_email(username))
