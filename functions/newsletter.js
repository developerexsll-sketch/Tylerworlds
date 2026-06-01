/**
 * EXSLL · Worker: Newsletter
 * POST /functions/newsletter
 *
 * Variáveis de ambiente necessárias (Cloudflare Pages → Settings → Environment Variables):
 *   RESEND_API_KEY   → sua chave da API do Resend
 *   FROM_EMAIL       → e-mail remetente verificado no Resend (ex: no-reply@seudominio.com)
 *   ADMIN_EMAIL      → e-mail do admin para receber notificação de novo inscrito
 *
 * KV Namespace necessário (Cloudflare Pages → Settings → Functions → KV namespace bindings):
 *   Nome da variável: NEWSLETTER_KV
 *   Crie o namespace em Workers & Pages → KV → Create namespace → "exsll-newsletter"
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // ── Parse body ───────────────────────────────────────────
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Corpo da requisição inválido.' }, 400, corsHeaders);
  }

  const { email } = body;

  if (!email || !isValidEmail(email)) {
    return json({ error: 'E-mail inválido.' }, 422, corsHeaders);
  }

  const normalizedEmail = email.trim().toLowerCase();

  // ── Verifica KV ──────────────────────────────────────────
  const kv = env.NEWSLETTER_KV;

  if (!kv) {
    console.error('NEWSLETTER_KV não vinculado. Configure o KV namespace nas settings do Pages.');
    return json({ error: 'Configuração do servidor incompleta.' }, 500, corsHeaders);
  }

  // Chave no KV: "subscriber:<email>" → evita duplicatas
  const kvKey = `subscriber:${normalizedEmail}`;
  const existing = await kv.get(kvKey);

  if (existing) {
    // Já inscrito — retorna sucesso silencioso (não revela se e-mail já existe)
    return json({ ok: true, message: 'Inscrição confirmada!' }, 200, corsHeaders);
  }

  // ── Salva no KV ──────────────────────────────────────────
  const subscriberData = {
    email: normalizedEmail,
    subscribedAt: new Date().toISOString(),
    source: 'site-exsll',
  };

  await kv.put(kvKey, JSON.stringify(subscriberData));

  // ── Variáveis Resend ─────────────────────────────────────
  const RESEND_API_KEY = env.RESEND_API_KEY;
  const FROM_EMAIL     = env.FROM_EMAIL || 'no-reply@exsll.com.br';
  const ADMIN_EMAIL    = env.ADMIN_EMAIL || 'comercial.exsll@gmail.com';

  if (!RESEND_API_KEY) {
    // KV já salvou, mas e-mail não vai disparar
    console.warn('RESEND_API_KEY não configurada. Inscrito salvo no KV sem e-mail de confirmação.');
    return json({ ok: true, message: 'Inscrito com sucesso!' }, 200, corsHeaders);
  }

  // ── E-mail de confirmação para o inscrito ────────────────
  const confirmHtml = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"/></head>
<body style="font-family:sans-serif;background:#f5f3ee;padding:32px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #d6d2c8;padding:48px 40px;">
    <div style="font-family:monospace;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#e8460a;margin-bottom:16px;">
      // newsletter confirmada
    </div>
    <h2 style="font-size:26px;font-weight:800;letter-spacing:-0.03em;color:#0a0a0f;margin:0 0 16px;">
      Bem-vindo(a) à newsletter da EXSLL!
    </h2>
    <p style="font-size:15px;color:#8a8880;line-height:1.7;margin-bottom:24px;">
      Você agora recebe insights sobre tecnologia, estratégia e inovação diretamente na sua caixa de entrada — sem spam, só conteúdo que vale a pena.
    </p>
    <div style="background:#0a0a0f;padding:20px 24px;margin-bottom:24px;">
      <div style="font-family:monospace;font-size:12px;color:#a8ff78;line-height:1.8;">
        <span style="color:#7a8fff">const</span> você = {<br/>
        &nbsp;&nbsp;status: <span style="color:#ffd27a">"inscrito ✓"</span>,<br/>
        &nbsp;&nbsp;frequencia: <span style="color:#a8ff78">"semanal"</span>,<br/>
        &nbsp;&nbsp;spam: <span style="color:#ff7a7a">false</span><br/>
        }
      </div>
    </div>
    <p style="font-size:13px;color:#b0ada8;line-height:1.6;">
      Se quiser cancelar a qualquer momento, basta responder este e-mail com "cancelar" no assunto.
    </p>
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid #d6d2c8;font-size:11px;font-family:monospace;color:#8a8880;letter-spacing:0.5px;">
      EXSLL Consultoria · <a href="mailto:comercial.exsll@gmail.com" style="color:#e8460a;">comercial.exsll@gmail.com</a>
    </div>
  </div>
</body>
</html>`;

  // ── E-mail de notificação para o admin ───────────────────
  const adminHtml = `
<!DOCTYPE html>
<html lang="pt-BR">
<body style="font-family:sans-serif;background:#f5f3ee;padding:32px;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #d6d2c8;padding:32px;">
    <div style="font-family:monospace;font-size:11px;color:#e8460a;letter-spacing:2px;text-transform:uppercase;margin-bottom:12px;">
      // novo inscrito na newsletter
    </div>
    <p style="font-size:16px;color:#0a0a0f;"><strong>${escHtml(normalizedEmail)}</strong> acabou de se inscrever.</p>
    <p style="font-size:12px;color:#8a8880;font-family:monospace;">${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
  </div>
</body>
</html>`;

  // Dispara os dois e-mails em paralelo
  await Promise.allSettled([
    sendEmail(RESEND_API_KEY, {
      from: `EXSLL Newsletter <${FROM_EMAIL}>`,
      to:   [normalizedEmail],
      subject: 'Bem-vindo(a) à newsletter da EXSLL 🚀',
      html: confirmHtml,
    }),
    sendEmail(RESEND_API_KEY, {
      from: `EXSLL Site <${FROM_EMAIL}>`,
      to:   [ADMIN_EMAIL],
      subject: `[EXSLL] Novo inscrito: ${normalizedEmail}`,
      html: adminHtml,
    }),
  ]);

  return json({ ok: true, message: 'Inscrito com sucesso!' }, 200, corsHeaders);
}

// ── Helpers ──────────────────────────────────────────────────
async function sendEmail(apiKey, payload) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.error('Resend error:', err);
  }
  return res;
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
