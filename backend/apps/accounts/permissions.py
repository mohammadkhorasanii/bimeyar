from rest_framework.permissions import BasePermission

from .models import Role


def has_role(*roles):
    """A permission for users with any of the roles.

    Neither technical staff nor superusers pass without the role itself.
    """

    class HasRole(BasePermission):
        def has_permission(self, request, view):
            user = request.user
            return user.is_authenticated and not set(roles).isdisjoint(user.roles)

    return HasRole


class HasNoStaffRole(BasePermission):
    """For what only clients do. Consultants and admins are refused."""

    def has_permission(self, request, view):
        return {Role.CONSULTANT, Role.ADMIN}.isdisjoint(request.user.roles)
