import { GoogleGenAI } from '@google/genai';
import type { Express, Request, Response } from 'express';

const getAiClient = () => {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    // Block obvious loopback / private ranges
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.startsWith('[fe80:') ||
      host.startsWith('fe80:') ||
      host.startsWith('[fc') ||
      host.startsWith('[fd')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function registerAiAndPodcastRoutes(app: Express) {
  // Real server-side AI Music Assistant via @google/genai Interactions API
  app.post('/api/ai/music-assistant', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'El Asistente Musical con IA requiere configurar GEMINI_API_KEY en Settings > Secrets.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode : 'recommend';
    const trackContext =
      req.body?.track && typeof req.body.track === 'object' ? req.body.track : null;

    if (!prompt && !trackContext) {
      res.status(400).json({ error: 'Escribe una consulta o selecciona una canción.' });
      return;
    }

    try {
      const inputText = trackContext
        ? `Modo: ${mode}. Canción actual: "${trackContext.title || ''}" de "${trackContext.artist || ''}" (género: ${trackContext.genre || 'N/D'}). Consulta: ${prompt || 'Analiza BPM estimado, tonalidad, acordes sugeridos, emoción y 5 canciones similares.'}`
        : `Modo: ${mode}. Consulta del usuario: ${prompt}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Eres el director musical experto de PrismaTune. Responde siempre en español claro y conciso. Incluye recomendaciones musicales reales, útiles y precisas. Si el usuario pregunta por BPM/tonalidad/acordes de una canción, ofrece tu mejor estimación musical indicando que es aproximada.',
        input: inputText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string', description: 'Respuesta principal clara en español' },
              bpmEstimate: { type: 'string', description: 'BPM estimado si aplica o cadena vacía' },
              musicalKey: { type: 'string', description: 'Tonalidad estimada o cadena vacía' },
              mood: { type: 'string', description: 'Emoción o ambiente principal' },
              chords: {
                type: 'array',
                items: { type: 'string' },
                description: 'Acordes sugeridos si aplica',
              },
              suggestions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    artist: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['title', 'artist', 'reason'],
                },
              },
            },
            required: ['summary', 'suggestions'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const msg = (err as Error)?.message || 'Error al consultar el Asistente Musical con IA.';
      res.status(502).json({ error: msg });
    }
  });

  // Real RSS Podcast feed proxy (returns parsed episodes safely)
  app.get('/api/podcasts/feed', async (req: Request, res: Response) => {
    const feedUrl = typeof req.query['url'] === 'string' ? req.query['url'].trim() : '';
    if (!feedUrl || !isSafeHttpUrl(feedUrl)) {
      res.status(400).json({ error: 'URL de feed RSS inválida o no permitida.' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const upstream = await fetch(feedUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: 'No se pudo leer el feed RSS del podcast.' });
        return;
      }

      const xml = await upstream.text();
      const showMatch = xml.match(/<channel[^>]*>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
      const showTitle = showMatch ? decodeXmlEntities(showMatch[1]) : 'Podcast';
      const imgMatch = xml.match(/<itunes:image[^>]+href=["']([^"']+)["']/i);
      const showArt = imgMatch ? imgMatch[1] : undefined;

      const items: Array<{
        id: string;
        title: string;
        showTitle: string;
        audioUrl: string;
        pubDate: string;
        durationLabel?: string;
        description?: string;
        artwork?: string;
      }> = [];

      const itemRegex = /<item[\s\S]*?<\/item>/gi;
      let match: RegExpExecArray | null;
      let idx = 0;
      while ((match = itemRegex.exec(xml)) !== null && idx < 24) {
        const block = match[0];
        const enclosure = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
        if (!enclosure || !isSafeHttpUrl(enclosure[1])) continue;
        const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
        const dateM = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
        const durM = block.match(/<itunes:duration>([\s\S]*?)<\/itunes:duration>/i);
        const descM = block.match(/<description>([\s\S]*?)<\/description>/i);
        const epImgM = block.match(/<itunes:image[^>]+href=["']([^"']+)["']/i);

        items.push({
          id: `pod-${idx}-${Date.now()}`,
          title: titleM ? decodeXmlEntities(titleM[1]) : `Episodio ${idx + 1}`,
          showTitle,
          audioUrl: enclosure[1],
          pubDate: dateM ? decodeXmlEntities(dateM[1]) : '',
          durationLabel: durM ? decodeXmlEntities(durM[1]) : undefined,
          description: descM
            ? decodeXmlEntities(descM[1]).replace(/<[^>]+>/g, '').slice(0, 180)
            : undefined,
          artwork: epImgM ? epImgM[1] : showArt,
        });
        idx++;
      }

      res.json({ showTitle, artwork: showArt, episodes: items });
    } catch {
      res.status(502).json({ error: 'Tiempo agotado o error al cargar el podcast.' });
    }
  });
}
