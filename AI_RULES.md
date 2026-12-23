# Bimeyar Project – AI Development Rules

## 1. Project Overview

Bimeyar is a Persian, RTL consulting platform focused on Social Security insurance services in Iran.

The platform supports:

- Online consultation
- Telephone consultation
- In-person consultation (optional and configurable)

## 2. Technology Stack

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Persian RTL interface

### Backend

- Python
- Django
- Django REST Framework
- PostgreSQL

## 3. Project Architecture

- `src/`: Next.js frontend
- `backend/`: Django backend
- `docs/`: Technical documentation and API contracts
- `public/`: Static assets

The frontend must communicate with the backend only through documented APIs.

API base path: `/api/v1/`

WebSocket path: `/ws/`

The frontend must never connect directly to PostgreSQL.

## 4. Developer Responsibilities

### Backend Developer

Responsible for:

- Django setup
- PostgreSQL database
- Database models and migrations
- Authentication and OTP
- User and admin dashboards APIs
- Consultation workflows
- Online chat
- Telephone scheduling
- Payment processing
- Backend security and tests

### Frontend Developer

Responsible for:

- Next.js pages and components
- Responsive Persian RTL design
- User interfaces and forms
- User and admin dashboards
- API integration
- Frontend validation and tests

## 5. Collaboration Rules

- Never work directly on `main`.
- Backend developer works on `feature/backend`.
- Frontend developer works on `feature/frontend`.
- Every completed task must be committed and pushed to its own branch.
- All changes must be submitted through Pull Requests.
- Do not modify another developer's assigned files without coordination.
- Communicate before changing shared architecture or API contracts.

## 6. Shared Files

Coordinate before modifying:

- `package.json`
- `package-lock.json`
- `src/app/layout.tsx`
- `src/app/globals.css`
- `src/lib/`
- `docs/`
- `.gitignore`
- `.env.example`

## 7. Security Rules

- Never commit passwords, API keys, tokens, or secrets.
- Use environment variables for sensitive configuration.
- Validate all backend inputs.
- Enforce authentication and authorization on protected endpoints.
- Never trust frontend validation alone.
- Use secure password hashing and OTP expiration.
- Do not expose sensitive user information.

## 8. Coding Standards

- Write clean, maintainable, modular code.
- Use TypeScript types for frontend data.
- Follow Django conventions.
- Avoid unnecessary dependencies.
- Do not introduce breaking changes without coordination.
- Add tests for important functionality.

## 9. AI Assistant Instructions

Before making changes:

1. Inspect the existing project structure.
2. Read this file completely.
3. Identify the assigned task and relevant files.
4. Explain the planned changes briefly.
5. Do not rewrite unrelated code.

After making changes:

1. Summarize modified files.
2. Report tests and their results.
3. Mention unresolved issues.
4. Never commit or push unless explicitly requested.

## 10. Important Business Rules

- Consultation fees are determined by the consultant.
- Online chat opens only after payment approval.
- Telephone consultation requires consultant approval and fee assignment before scheduling.
- Appointment duration must be configurable by the administrator.
- Default gap between telephone appointments is zero minutes.
- In-person consultation can be disabled by the administrator.
- All user-facing content must be in Persian.
