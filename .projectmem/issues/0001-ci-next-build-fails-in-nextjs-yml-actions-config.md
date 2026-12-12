# #0001 CI next build fails in nextjs.yml: actions/configure-pages@v5 generates CJS next.config.js incompatible with package.json type:module and duplicates deploy.yml

- 2026-12-12T07:34:23Z `issue`: CI next build fails in nextjs.yml: actions/configure-pages@v5 generates CJS next.config.js incompatible with package.json type:module and duplicates deploy.yml [.github/workflows/nextjs.yml:57]
- 2026-12-12T07:40:08Z `fix`: Removed duplicate .github/workflows/nextjs.yml; .github/workflows/deploy.yml builds with next.config.ts and passes npm test + npm run build with NEXT_PUBLIC_BASE_PATH=vaasi-prana [.github/workflows/deploy.yml]
