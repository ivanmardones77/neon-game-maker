import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let pooled: NeonQueryFunction<false, false> | null = null;

function getPooled() {
  if (!pooled) {
    if (!process.env.DATABASE_URL) {
      throw new Error(
        'Falta DATABASE_URL. Ejecuta: neon link --org-id org-weathered-term-99446252 --project-id damp-shadow-86797692 -y && neon env pull'
      );
    }
    pooled = neon(process.env.DATABASE_URL);
  }
  return pooled;
}

// Conexión pooled (consultas de Route Handlers). Se inicializa de forma perezosa
// para que `next build` no exija DATABASE_URL.
export const sql = ((strings: TemplateStringsArray, ...values: unknown[]) =>
  getPooled()(strings, ...values)) as NeonQueryFunction<false, false>;
