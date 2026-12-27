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

- http://localhost:8000/api/v1/health/ reports the database connection
- http://localhost:8000/api/v1/docs/ shows the implemented API (development only)
- http://localhost:8000/django-admin/ is for technical administration

## Tests

```bash
pytest
```

## Structure

- `config/settings`: `development` is the default for `manage.py`, `production`
  for the ASGI and WSGI entry points
- `apps/accounts`: the user model and its email and mobile identifiers
- `apps/core`: service health

Production must run behind a proxy that overwrites `X-Forwarded-Proto` and
routes only `/api/` and `/ws/` to Django, which keeps `/django-admin/` private.
