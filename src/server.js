// server.js — LifeOS v0.36.1 + Gumate Lab
import express from 'express';
import { config } from './config.js';
import { testarConexao } from './supabase.js';
import { registrarRotasAtalhos } from './atalhos.js';
import { registrarRotasFinanceiroEmail } from './financeiro-email.js';
import { registrarRotasGumate } from './gumate/index.js';
import { registrarRotasAcertos } from './acertos.js';
import { registrarRotasIntegracaoNordestrip } from './integracao-nordestrip.js';
import { registrarRotasOpenFinance } from './open-finance.js';
import { registrarRotasRitmo } from './ritmo.js';
import { registrarRotasExerciciosMidia } from './exercicios-midia.js';
import { registrarRotasNfce } from './nfce.js';
import { registrarRotasNfcePdf } from './nfce-pdf.js';
import { buscarClima } from './clima.js';

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// A importação financeira pode receber até 50 e-mails com trechos do corpo.
// 2 MB mantém o limite controlado e comporta o máximo já aceito pela rota.
app.use(express.json({ limit: '2mb' }));
// Temporarily replace only the entry screens for the family adventure.
 // Original HTML, APIs, database and PWA identity remain untouched.
const henzoUntil = Date.parse('2026-12-15T03:00:00Z');
const henzoEnabled = () => Date.now() < henzoUntil && process.env.HENZO_PREVIEW_DISABLED !== '1' && Boolean(process.env.HENZO_PREVIEW_HTML && process.env.HENZO_ACCESS_CODE && process.env.HENZO_SESSION_TOKEN);
const henzoAccess = process.env.HENZO_ACCESS_CODE;
const henzoToken = process.env.HENZO_SESSION_TOKEN;
const henzoAttempts = new Map();
function henzoHeaders(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
}
function henzoAuthorized(req) {
  return (req.headers.cookie || '').split(';').some(c => c.trim() === 'henzo_family=' + henzoToken);
}
function henzoGate(res, error = false, dest = '/') {
  henzoHeaders(res);
  res.status(error ? 401 : 200).type('html').send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="#17384b"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4"><link rel="icon" href="/favicon.ico?v=4"><title>LifeOS</title><style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at 85% 10%,#317d86,#17384b 55%,#102c40);color:#fff;font:16px/1.5 system-ui,sans-serif;padding:20px}.card{max-width:440px;width:100%;padding:34px;background:#fff9ec;color:#17384b;border-radius:28px;box-shadow:0 20px 80px #071b2a66}.eyebrow{font-size:11px;letter-spacing:.16em;font-weight:800;color:#45736e}h1{font-size:clamp(50px,12vw,76px);letter-spacing:-.07em;line-height:.95;margin:16px 0}h1 em{font-style:normal;color:#ad7023}input,button{font:inherit;width:100%;padding:15px;border-radius:13px}input{border:1px solid #aab8b2;letter-spacing:.2em;text-align:center}button{border:0;background:#f5c665;color:#17384b;font-weight:850;margin-top:10px;cursor:pointer}small{display:block;color:#52686e;margin-top:15px}label{font-weight:700;display:block;margin:20px 0 6px}.error{color:#ab322e}</style></head><body><main class="card"><span class="eyebrow">✦ PASSAPORTE DE AVENTURAS</span><h1>Henzo<br><em>no Rio!</em></h1><p>Uma surpresa cheia de descobertas espera por você. Vamos abrir seu passaporte?</p><form method="post" action="/henzo/entrar"><input type="hidden" name="dest" value="${dest}"><label for="code">Código da família</label><input id="code" name="code" inputmode="numeric" autocomplete="off" maxlength="8" required placeholder="••••••••">${error?'<p class="error">Código incorreto. Confira com o Mat ou o Gustavo.</p>':''}<button>Começar aventura →</button></form><small>Uma página especial e temporária, preparada com carinho.</small></main></body></html>`);
}
app.post('/henzo/entrar', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  if (!henzoEnabled()) return res.redirect(303, '/');
  henzoHeaders(res);
  const now = Date.now();
  for (const [key, value] of henzoAttempts) if (now - value.at > 600000) henzoAttempts.delete(key);
  const key = req.ip;
  const attempts = henzoAttempts.get(key) || { at: now, count: 0 };
  if (attempts.count >= 12) return res.status(429).send('Muitas tentativas. Tente novamente em alguns minutos.');
  const dest = req.body.dest === '/tablet' ? '/tablet' : '/';
  if (req.body.code !== henzoAccess) {
    attempts.count++; henzoAttempts.set(key, attempts);
    return henzoGate(res, true, dest);
  }
  henzoAttempts.delete(key);
  res.cookie('henzo_family', henzoToken, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: Math.max(0, henzoUntil-now) });
  res.redirect(303, dest);
});
app.get(['/', '/index.html', '/tablet', '/tablet.html'], (req, res, next) => {
  if (!henzoEnabled()) return next();
  henzoHeaders(res);
  if (!henzoAuthorized(req)) return henzoGate(res, false, req.path.startsWith('/tablet') ? '/tablet' : '/');
  res.type('html').send(process.env.HENZO_PREVIEW_HTML);
});

app.use(express.static('public', {
  setHeaders(res, filePath) {
    if (/\.(?:html|js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  },
}));

app.get('/config', (req, res) => {
  res.json({ supabaseUrl: config.supabaseUrl, supabaseAnonKey: config.supabaseAnonKey });
});

app.get('/saude', async (req, res) => {
  const banco = await testarConexao();
  res.status(banco.conectado ? 200 : 503).json({
    status: banco.conectado ? 'ok' : 'com problema',
    backend: 'vivo',
    banco: banco.conectado ? 'conectado' : 'desconectado',
    detalhe: banco.conectado ? undefined : banco.motivo,
    horario: new Date().toISOString(),
    versao: '0.36.1',
  });
});

// Tablet da Casa
app.get('/tablet', (req, res) => {
  res.sendFile('tablet.html', { root: './public' });
});

// Clima — para o tablet
app.get('/clima', async (req, res) => {
  const clima = await buscarClima();
  res.json(clima);
});

// Rotas dos Atalhos do iOS (Siri).
registrarRotasAtalhos(app);

// Entrada segura das contas detectadas no Gmail.
registrarRotasFinanceiroEmail(app);

// Acertos financeiros entre moradores.
registrarRotasAcertos(app);

// Ponte financeira com o Nordestrip.
registrarRotasIntegracaoNordestrip(app);

// Open Finance pessoal reaproveita as conexões Pluggy do Nordestrip.
registrarRotasOpenFinance(app);

// Modulo pessoal Ritmo: importacao de planos e recursos privados.
registrarRotasRitmo(app);

// Consulta autenticada das NFC-e lidas no modo Mercado e fallback por PDF textual.
registrarRotasNfce(app);
registrarRotasNfcePdf(app);

// Catálogo público de demonstrações de exercícios, com cache no servidor.
registrarRotasExerciciosMidia(app);

// Rotas do assistente de voz da Casa.
registrarRotasGumate(app);

app.listen(config.porta, '0.0.0.0', () => {
  console.log(`\nLifeOS v0.36.1 — porta ${config.porta}`);
  console.log(`Gumate: ${config.gumateEnabled ? 'habilitado' : 'desabilitado'}\n`);
});
