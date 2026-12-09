import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 60;

const MODEL = 'gemini-3.1-flash-image';

interface Part { text?: string; inlineData?: { mimeType?: string; data: string } }

/**
 * Genera la hoja de UNA ranura con Nano Banana (BYOK).
 * La clave del usuario llega por cabecera, se usa solo en esta petición y no se guarda ni se registra.
 * `referenceDataUrl` (opcional) fija el personaje para que todas las acciones sean el mismo.
 */
export async function POST(req: NextRequest) {
  try {
    const key = req.headers.get('x-gemini-key')?.trim();
    if (!key) return NextResponse.json({ error: 'Falta la clave de Gemini' }, { status: 400 });

    const { prompt, aspectRatio = '4:1', referenceDataUrl } = await req.json();
    const text = String(prompt || '').trim();
    if (!text) return NextResponse.json({ error: 'Prompt vacío' }, { status: 400 });
    const ratio = ['4:1', '1:1', '16:9', '3:2'].includes(aspectRatio) ? aspectRatio : '4:1';

    const parts: Part[] = [];
    if (typeof referenceDataUrl === 'string' && referenceDataUrl.startsWith('data:image/')) {
      const m = referenceDataUrl.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/i);
      if (m) {
        parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
        parts.push({ text: `Use the character in the reference image: keep the exact same design, armor, colors, hair and art style. ${text}` });
      }
    }
    if (parts.length === 0) parts.push({ text });

    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio } }
      })
    });

    if (!resp.ok) {
      let detail = '';
      try { detail = (await resp.json())?.error?.message ?? ''; } catch { /* sin cuerpo */ }
      const hint =
        resp.status === 429 ? 'Tu clave no tiene cuota de imágenes (la capa gratuita suele dar límite 0): activa la facturación en Google AI Studio.'
        : resp.status === 400 || resp.status === 403 ? 'La clave no es válida o no tiene permiso para este modelo.'
        : 'Gemini no pudo generar la imagen.';
      return NextResponse.json({ error: hint, status: resp.status, detail: detail.slice(0, 300) }, { status: 502 });
    }

    const json = await resp.json();
    const img = (json?.candidates?.[0]?.content?.parts as Part[] | undefined)?.find(p => p.inlineData);
    if (!img?.inlineData) return NextResponse.json({ error: 'Gemini no devolvió imagen (¿prompt bloqueado?)' }, { status: 502 });

    return NextResponse.json({ imageDataUrl: `data:${img.inlineData.mimeType || 'image/png'};base64,${img.inlineData.data}` });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error interno' }, { status: 500 });
  }
}
