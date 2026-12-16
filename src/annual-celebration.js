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
      return res.json({...payload, preview: beforeRelease});
    } catch {
      return res.sendStatus(503);
    }
  });
}
