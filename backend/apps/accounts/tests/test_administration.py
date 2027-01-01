import pytest
from django.contrib.auth.models import Group
from django.core.management import CommandError, call_command

from apps.accounts.models import Role, User
from apps.accounts.tests.helpers import error_code
from apps.core.models import AuditLog

URL = "/api/v1/admin/users/"


def path(client):
    return f"{URL}{client.user.id}/"


def signed_in_now(client):
    return client.get("/api/v1/me/").status_code == 200


def test_find_users(admin_api, client_api, consultant_api):
    assert admin_api.get(URL).json()["count"] == 3
    assert admin_api.get(URL, {"role": "user"}).json()["count"] == 3
    found = admin_api.get(URL, {"role": "consultant"}).json()["results"]
    assert [user["full_name"] for user in found] == ["consultant"]
    assert found[0]["roles"] == ["user", "consultant"]
    found = admin_api.get(URL, {"search": client_api.user.mobile}).json()["results"]
    assert found == [admin_api.get(path(client_api)).json()]
    assert admin_api.get(URL, {"role": "x"}).status_code == 400
    assert admin_api.get(f"{URL}999999/").status_code == 404


def test_only_admins_manage_users(client_api, consultant_api):
    for client in (client_api, consultant_api):
        assert client.get(URL).status_code == 403
        assert client.get(path(client)).status_code == 403
        assert client.patch(path(client), {"roles": ["admin"]}).status_code == 403
    assert client_api.user.groups.count() == 0


def test_superuser_without_the_role_is_refused(signed_in):
    client = signed_in("root")
    client.user.is_superuser = client.user.is_staff = True
    client.user.save()

    assert client.get(URL).status_code == 403


def test_granting_a_role_ends_long_sessions(admin_api, client_api):
    response = admin_api.patch(path(client_api), {"roles": ["consultant"]})

    assert response.json()["roles"] == ["user", "consultant"]
    assert not signed_in_now(client_api)
    client_api.sign_in(client_api.user.email)
    assert client_api.get("/api/v1/admin/consultations/").status_code == 200
    log = AuditLog.objects.get()
    assert log.action == "user.roles_changed"
    assert log.details == {"old": ["user"], "new": ["consultant", "user"]}


def test_revoking_a_role_keeps_unrelated_groups(admin_api, consultant_api):
    consultant_api.user.groups.add(Group.objects.create(name="support"))

    assert admin_api.patch(path(consultant_api), {"roles": []}).status_code == 200

    names = consultant_api.user.groups.values_list("name", flat=True)
    assert list(names) == ["support"]


def test_deactivation_ends_sessions_for_good(admin_api, client_api):
    response = admin_api.patch(path(client_api), {"is_active": False})
    assert response.json()["is_active"] is False
    assert not signed_in_now(client_api)
    assert client_api.sign_in(client_api.user.email).status_code == 401

    admin_api.patch(path(client_api), {"is_active": True})

    assert not signed_in_now(client_api)
    assert client_api.sign_in(client_api.user.email).status_code == 200
    actions = list(AuditLog.objects.values_list("action", flat=True))
    assert actions == ["user.activated", "user.deactivated"]


@pytest.mark.parametrize("change", [{"is_active": False}, {"roles": ["user"]}])
def test_last_active_admin_stays(admin_api, signed_in, change):
    inactive = signed_in("former", Role.ADMIN)
    inactive.user.is_active = False
    inactive.user.save()

    response = admin_api.patch(path(admin_api), change)

    assert response.status_code == 409
    assert error_code(response) == "last_admin"
    assert signed_in_now(admin_api)
    assert not AuditLog.objects.exists()


def test_one_of_two_admins_can_be_removed(admin_api, signed_in):
    other = signed_in("other", Role.ADMIN)

    assert other.patch(path(admin_api), {"roles": []}).status_code == 200
    assert not signed_in_now(admin_api)


def test_changing_own_roles_keeps_the_current_session(admin_api):
    response = admin_api.patch(path(admin_api), {"roles": ["admin", "consultant"]})

    assert response.json()["roles"] == ["user", "consultant", "admin"]
    assert admin_api.get("/api/v1/admin/consultations/").status_code == 200


def test_no_change_is_not_logged(admin_api, client_api):
    response = admin_api.patch(path(client_api), {"roles": [], "is_active": True})

    assert response.status_code == 200
    assert signed_in_now(client_api)
    assert not AuditLog.objects.exists()


@pytest.mark.parametrize("data", [{}, {"roles": ["owner"]}, {"is_active": "maybe"}])
def test_update_validation(admin_api, client_api, data):
    assert admin_api.patch(path(client_api), data).status_code == 400


def test_audit_log(admin_api, client_api, consultant_api):
    url = "/api/v1/admin/audit-logs/"
    admin_api.patch(path(client_api), {"is_active": False})

    assert consultant_api.get(url).status_code == 403
    (log,) = admin_api.get(url).json()["results"]
    assert log["actor_name"] == "admin"
    assert log["target_id"] == str(client_api.user.id)
    assert admin_api.get(url, {"action": "x"}).json()["count"] == 0
    query = {"actor_id": admin_api.user.id, "action": "user.deactivated"}
    assert admin_api.get(url, query).json()["count"] == 1
    assert admin_api.get(url, {"actor_id": 2**63}).status_code == 400


def test_set_roles_command(user, admin_api):
    call_command("set_roles", " Ali@Example.com ", "consultant", "admin")
    assert User.objects.get(pk=user.pk).roles == ["user", "consultant", "admin"]
    with pytest.raises(CommandError):
        call_command("set_roles", "nobody@example.com", "admin")
    with pytest.raises(CommandError):
        call_command("set_roles", user.email, "superuser")


def test_set_roles_command_keeps_an_admin(admin_api):
    with pytest.raises(CommandError):
        call_command("set_roles", admin_api.user.email)
