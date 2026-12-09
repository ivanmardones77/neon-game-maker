import { neon } from '@neondatabase/serverless';

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ Falta DATABASE_URL_UNPOOLED o DATABASE_URL en .env.local');
  process.exit(1);
}

const sql = neon(connectionString);

async function migrate() {
  console.log('🚀 Aplicando esquema en Neon (damp-shadow-86797692)...');

  await sql`
    CREATE TABLE IF NOT EXISTS games (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      template TEXT NOT NULL,
      game_spec JSONB NOT NULL,
      parent_slug TEXT,
      plays_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS leaderboards (
      id BIGSERIAL PRIMARY KEY,
      game_slug TEXT NOT NULL REFERENCES games(slug) ON DELETE CASCADE,
      player_name VARCHAR(24) NOT NULL,
      score INTEGER NOT NULL,
      ghost_frames JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_lb_slug_score ON leaderboards (game_slug, score DESC);
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS sprite_cache (
      prompt_hash CHAR(64) PRIMARY KEY,
      prompt_text TEXT NOT NULL,
      art_style TEXT NOT NULL,
      sheet_data_url TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  console.log('✅ Tablas games, leaderboards y sprite_cache creadas correctamente.');
}

migrate().catch((err) => {
  console.error('❌ Error en migración:', err);
  process.exit(1);
});
