import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

// Conteudo personalizado e identificadores de acesso ficam exclusivamente no servidor.
export function registrarRotasRetrospectiva(app) {
  app.get('/api/celebration/annual', async (req, res) => {
    res.set('Cache-Control', 'private, no-store, max-age=0');
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    const raw = process.env.LIFEOS_ANNUAL_CELEBRATION;
    const release = Date.parse(process.env.LIFEOS_ANNUAL_RELEASE || '');
    const allowedIds = new Set((process.env.LIFEOS_ANNUAL_ALLOWED || '').split(',').map(s => s.trim()).filter(Boolean));
    if (!raw || !Number.isFinite(release) || !allowedIds.size || !config.supabaseServiceKey) return res.sendStatus(404);
    const beforeRelease = Date.now() < release;
    const previewId = (process.env.LIFEOS_ANNUAL_PREVIEW_USER || '').trim();
    if (beforeRelease && !previewId) return res.sendStatus(404);
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '')?.[1];
    if (!token) return res.sendStatus(beforeRelease ? 404 : 401);
    try {
      const sb = createClient(config.supabaseUrl, config.supabaseServiceKey, {auth:{persistSession:false, autoRefreshToken:false}});
      const {data,error} = await sb.auth.getUser(token);
      if (error || !data?.user || !allowedIds.has(data.user.id)) return res.sendStatus(beforeRelease ? 404 : 403);
      if (beforeRelease && data.user.id !== previewId) return res.sendStatus(404);
      const payload = JSON.parse(raw);
      if (!Array.isArray(payload.chapters) || !payload.chapters.length) return res.sendStatus(503);
      // Optional photo layouts are supplied privately via service variables.
      // Never persist the image bytes or personalized captions in the repository.
      let placements = [];
      try { placements = JSON.parse(process.env.LIFEOS_ANNUAL_MEDIA_LAYOUT || '[]'); } catch {}
      if (Array.isArray(placements)) {
        const photoFor = p => {
          const key = String(p?.key || '');
          if (!/^LIFEOS_ANNUAL_MEDIA_[0-9]+$/.test(key)) return '';
          const v = process.env[key] || '';
          return v.startsWith('data:image/jpeg;base64,') && v.length < 120000 ? v : '';
        };
        const enhanced = [];
        payload.chapters.forEach((original, i) => {
          let chapter = original;
          for (const p of placements.filter(p => p?.index === i && p?.mode === 'attach')) {
            const photo = photoFor(p);
            if (photo) chapter = {...chapter, photo, ...(typeof p.body === 'string' ? {body:p.body} : {})};
          }
          enhanced.push(chapter);
          for (const p of placements.filter(p => p?.index === i && p?.mode === 'insert')) {
            const photo = photoFor(p);
            if (photo && p.chapter && typeof p.chapter.title === 'string') enhanced.push({...p.chapter, photo});
          }
        });
        payload.chapters = enhanced;
      }
      return res.json({...payload, preview: beforeRelease});
    } catch {
      return res.sendStatus(503);
    }
  });
}
