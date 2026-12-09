import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

function fail(err: unknown, status = 500) {
  const message = err instanceof Error ? err.message : 'Error interno';
  return NextResponse.json({ error: message }, { status });
}

export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get('slug');
    if (slug) {
      const rows = await sql`SELECT * FROM games WHERE slug = ${slug} LIMIT 1;`;
      if (rows.length === 0) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
      await sql`UPDATE games SET plays_count = plays_count + 1 WHERE slug = ${slug};`;
      return NextResponse.json(rows[0]);
    }
    // Listado ligero: sin hoja de sprites (puede pesar cientos de KB)
    const recent = await sql`
      SELECT slug, title, template, plays_count, created_at,
             game_spec->'theme'->>'accent' AS accent,
             game_spec->>'creator' AS creator
      FROM games ORDER BY created_at DESC LIMIT 24;
    `;
    return NextResponse.json(recent);
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { spec, parentSlug = null } = await req.json();
    if (!spec?.slug || !spec?.title || !spec?.template) {
      return NextResponse.json({ error: 'GameSpec inválido' }, { status: 400 });
    }

    await sql`
      INSERT INTO games (slug, title, template, game_spec, parent_slug)
      VALUES (${spec.slug}, ${spec.title}, ${spec.template}, ${JSON.stringify(spec)}::jsonb, ${parentSlug})
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        game_spec = EXCLUDED.game_spec;
    `;

    return NextResponse.json({ ok: true, playUrl: `/play/${spec.slug}` });
  } catch (err) {
    return fail(err);
  }
}
