# NanoArcade 3 + Neon

Creador de juegos 2D (Next.js 15 + TypeScript + Tailwind) con motor Canvas a 60 FPS, 24 presets,
pintor pixel 16×16, audio procedural y persistencia en Neon Postgres.

## Puesta en marcha
```bash
npm install
npx neonctl auth
npx neonctl link --org-id org-weathered-term-99446252 --project-id damp-shadow-86797692 -y && npx neonctl env pull
npm run db:migrate
npm run dev
```
`.env.local` (con `DATABASE_URL`) nunca se sube al repositorio. Ver `.env.example`.
