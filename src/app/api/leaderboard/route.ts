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
    if (!slug) return NextResponse.json([], { status: 400 });

    // ?ghost=1 → fotogramas del mejor run para el Ghost Replay
    if (req.nextUrl.searchParams.get('ghost') === '1') {
      const top = await sql`
        SELECT ghost_frames FROM leaderboards
        WHERE game_slug = ${slug} AND ghost_frames IS NOT NULL
        ORDER BY score DESC LIMIT 1;
      `;
      return NextResponse.json({ ghostFrames: top[0]?.ghost_frames ?? null });
    }

    const rows = await sql`
      SELECT player_name, score, created_at
      FROM leaderboards
      WHERE game_slug = ${slug}
      ORDER BY score DESC
      LIMIT 10;
    `;
    return NextResponse.json(rows);
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { slug, playerName = 'Player1', score = 0, ghostFrames = null } = await req.json();
    if (!slug) return NextResponse.json({ error: 'Falta slug' }, { status: 400 });

    await sql`
      INSERT INTO leaderboards (game_slug, player_name, score, ghost_frames)
      VALUES (${slug}, ${String(playerName).slice(0, 24)}, ${Math.round(Number(score))}, ${ghostFrames ? JSON.stringify(ghostFrames) : null}::jsonb);
    `;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
