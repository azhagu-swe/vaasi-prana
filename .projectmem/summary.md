# projectmem - vaasi-prana

_Last updated: 2026-12-12_

## Project purpose
This contains everything you need to run your app locally.

## Recent issues
- [DONE] #0001 CI next build fails in nextjs.yml: actions/configure-pages@v5 generates CJS next.config.js incompatible with package.json type:module and duplicates deploy.yml [.github/workflows/nextjs.yml:57] (fixed)

## Decisions
- Migrated Vite 8 + React 19 SPA to Next.js 16 App Router static export (output: export, trailingSlash: true, basePath via NEXT_PUBLIC_BASE_PATH) with Tailwind v4 PostCSS and client-mount localStorage hydration [next.config.ts:1]

## Notes
- gotcha: GitHub Pages suggested nextjs.yml uses actions/configure-pages@v5 static_site_generator: next, which generates CommonJS next.config.js incompatible with package.json type:module; keep .github/workflows/deploy.yml only [.github/workflows/deploy.yml]

## Key files
- `next.config.ts`
- `nextjs.yml`
- `.github/workflows/nextjs.yml`
- `next.config.js`
- `package.json`
- `.github/workflows/deploy.yml`
- `Next.js`
- `deploy.yml`

## Open questions
- None logged yet.
