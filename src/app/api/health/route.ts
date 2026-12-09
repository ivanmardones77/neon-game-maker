import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Estado de la conexión con Neon (badge de la UI). */
export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ connected: false, reason: 'DATABASE_URL no definida' });
  }
  try {
    await sql`SELECT 1;`;
    return NextResponse.json({ connected: true });
  } catch (err) {
    return NextResponse.json({ connected: false, reason: err instanceof Error ? err.message : 'error' });
  }
}
