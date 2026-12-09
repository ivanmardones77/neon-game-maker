import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { prompt, artStyle = 'classic_cine' } = await req.json();
    const cleanPrompt = String(prompt || '').trim();
    if (!cleanPrompt) {
      return NextResponse.json({ error: 'Prompt vacío' }, { status: 400 });
    }

    const hash = crypto
      .createHash('sha256')
      .update(`${artStyle}::${cleanPrompt.toLowerCase()}`)
      .digest('hex');

    let cached: Record<string, unknown>[] = [];
    try {
      cached = await sql`
        SELECT sheet_data_url FROM sprite_cache WHERE prompt_hash = ${hash} LIMIT 1;
      `;
    } catch {
      /* sin BD: se continúa sin caché */
    }
    if (cached.length > 0) {
      return NextResponse.json({ source: 'neon_cache', sheetDataUrl: cached[0].sheet_data_url as string });
    }

    const userApiKey = req.headers.get('x-gemini-key')?.trim();
    if (!userApiKey) {
      return NextResponse.json({ source: 'local_fallback' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${encodeURIComponent(userApiKey)}`;
    const aiResp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: `2D game sprite sheet, 4 horizontal frames (idle, run, jump, slash), pure transparent RGBA background, ${artStyle}, ${cleanPrompt}`
          }]
        }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          response_format: { background: 'transparent', mime_type: 'image/png' }
        }
      })
    });

    if (!aiResp.ok) {
      return NextResponse.json({ source: 'local_fallback' }, { status: 502 });
    }

    const aiJson = await aiResp.json();
    const imgPart = aiJson?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { mimeType?: string; data: string } }) => p.inlineData);
    if (!imgPart) return NextResponse.json({ source: 'local_fallback' }, { status: 502 });

    const sheetDataUrl = `data:${imgPart.inlineData!.mimeType || 'image/png'};base64,${imgPart.inlineData!.data}`;

    try {
      await sql`
        INSERT INTO sprite_cache (prompt_hash, prompt_text, art_style, sheet_data_url)
        VALUES (${hash}, ${cleanPrompt}, ${artStyle}, ${sheetDataUrl})
        ON CONFLICT (prompt_hash) DO NOTHING;
      `;
    } catch {
      /* la caché comunitaria es opcional */
    }

    return NextResponse.json({ source: 'nano_banana_3', sheetDataUrl });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error interno' }, { status: 500 });
  }
}
