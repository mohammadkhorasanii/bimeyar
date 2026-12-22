# Social Security consultation platform

Persian (RTL) web application for Social Security insurance consultation.
Currently only the public frontend exists; the Django backend is added in a later phase.

## Local setup

Requires Node.js 22.

```bash
npm ci
cp .env.example .env.local   # then set NEXT_PUBLIC_BRAND_NAME
npm run dev
```

Open http://localhost:3000.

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
- `src/lib/content.ts`: the only source of public content, to be backed by the API
- `src/lib/format.ts`: Jalali date and Persian number formatting

The Vazirmatn font is bundled under the SIL Open Font License (`src/app/fonts/OFL.txt`).
