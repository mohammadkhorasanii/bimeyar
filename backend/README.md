# Bimeyar backend

Django REST API for the consultation platform. Requires Python 3.12 or 3.13 and
PostgreSQL 14 or newer. Run every command from the `backend/` directory.

## Database

Run once in `psql` as a PostgreSQL administrator, with your own password:

```sql
CREATE ROLE bimeyar LOGIN CREATEDB PASSWORD 'choose-a-password';
CREATE DATABASE bimeyar OWNER bimeyar ENCODING 'UTF8' TEMPLATE template0;
```

`CREATEDB` lets the test suite create its temporary database. Leave it out in
production.

## Setup

Create the virtual environment and activate it.

Windows (PowerShell):

```powershell
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
```

Linux or macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
cp .env.example .env
```

Fill in `.env`, then:

```bash
pip install -r requirements/dev.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Roles are separate from technical access. Give the first admin its role in
http://localhost:8000/django-admin/ by opening the user and adding the groups
`admin` and `consultant`; that admin then manages the others through the API. Sign
out and in again after changing groups there.

- http://localhost:8000/api/v1/health/ reports the database connection
- http://localhost:8000/api/v1/docs/ shows the implemented API (development only)
- http://localhost:8000/django-admin/ is for technical administration

Emails are not sent in development: each one, including its verification code, is
printed in the `runserver` terminal.

`runserver` also serves the chat at `ws://localhost:8000/ws/`. Development needs no
Redis.

## Tests

```bash
pytest
```

## Structure

- `config/settings`: `development` is the default for `manage.py`, `production`
  for the ASGI and WSGI entry points
- `apps/accounts`: users, roles, registration, login and password reset
- `apps/content`: site details, services, questions and articles
- `apps/consultations`: consultation methods, requests, review and price
- `apps/scheduling`: working hours, free times and appointments
- `apps/payments`: payments by card transfer, receipts and refunds
- `apps/chat`: conversations of online consultations, over REST and WebSocket
- `apps/files`: upload and download of private files
- `apps/core`: service health, notifications, audit log, error format,
  CSRF-protected session authentication, request ids and background email

The API contract is `../docs/api/openapi.yaml`. The tests fail when the code or a
response differs from it.

No payment is possible until an admin enters the destination card with
`PUT /api/v1/admin/payment-settings/`. The project contains no card number.

## Production

Install `requirements/production.txt` and set the production variables listed in
`.env.example`. Serve both REST and the chat with an ASGI server:

```bash
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

Redis carries the chat events between processes (`CHANNEL_LAYER_URL`) and holds the
rate limits (`CACHE_URL`). It must not be reachable from outside, because messages
pass through it. The proxy must upgrade `/ws/` to WebSocket, pass the original `Host`
and keep idle connections open for more than a minute.

Run `python manage.py clearsessions` daily to delete expired
sessions, which can hold the name and mobile number of abandoned registrations. Also run
`python manage.py delete_unused_files` daily to delete uploads that were never
attached to anything.

Run `python manage.py expire_holds` every 5 minutes. It tells clients that their time
to pay has run out; the time itself becomes free without it.

Uploaded files are in `private_files/` during development and in
`PRIVATE_FILES_ROOT` in production. No web server may serve that directory, and the
backups must include it. The proxy should refuse bodies over 11 MB.

`DATA_ENCRYPTION_KEYS` encrypts the bank accounts of refunds. Keep a copy of it apart
from the server and the backups: losing it makes those accounts unreadable.

Production must run behind a proxy that overwrites `X-Forwarded-Proto`, appends the
client address to `X-Forwarded-For` (login limits depend on it) and
routes only `/api/` and `/ws/` to Django, which keeps `/django-admin/` private.
