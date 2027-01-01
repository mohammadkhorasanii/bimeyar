# Social Security consultation platform

Persian (RTL) web application for Social Security insurance consultation.
The Next.js frontend is in this directory and the Django backend in `backend/`.

## Local setup

Requires Node.js 22.

```bash
npm ci
cp .env.example .env.local   # then set NEXT_PUBLIC_BRAND_NAME
npm run dev
```

Open http://localhost:3000. The site content, accounts and requests need the backend, which runs
in a second terminal as described in `backend/README.md`. Its terminal shows the
email verification codes during development.

## Checks

```bash
npm run lint
npm run build
```

## Structure

- `src/app`: routes and the global stylesheet (colour tokens live in `globals.css`)
- `src/components/ui`: generic building blocks
- `src/components/layout`: header, navigation, footer
- `src/components/sections`: content sections shared between pages
- `src/lib/content.ts`: reads the public content from the API
- `src/lib/api`: calls to the backend. After a change to `docs/api/openapi.yaml`, run
  `npx openapi-typescript@7 docs/api/openapi.yaml -o src/lib/api/schema.d.ts`
- `src/lib/chat.ts`: an open conversation. Open the site at `localhost`: the browser then
  connects to the WebSocket of Django on port 8000, elsewhere to `/ws/` on the same host
- `src/lib/session.ts`: the signed-in user shown in the interface
- `src/lib/format.ts`: Jalali date and Persian number formatting
- `src/lib/jalali.ts`: Jalali months and days, for calendars

The Vazirmatn font is bundled under the SIL Open Font License (`src/app/fonts/OFL.txt`).
