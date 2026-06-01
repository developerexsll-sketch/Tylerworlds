/**
 * EXSLL · Worker: Formulário de Contato
 * POST /functions/contact
 *
 * Variáveis de ambiente necessárias (configure em Cloudflare Pages → Settings → Environment Variables):
 *   RESEND_API_KEY  → sua chave da API do Resend  (ex: re_xxxxxxxx)
 *   TO_EMAIL        → e-mail que vai receber as mensagens (ex: comercial.exsll@gmail.com)
 *   FROM_EMAIL      → e-mail remetente verificado no Resend (ex: no-reply@seudominio.com)
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  // ── CORS ─────────────────────────────────────────────────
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

  const { name, email, company, phone, type, message } = body;

  // ── Validação ────────────────────────────────────────────
  if (!name || !email || !message) {
    return json({ error: 'Campos obrigatórios ausentes: name, email, message.' }, 422, corsHeaders);
  }

  if (!isValidEmail(email)) {
    return json({ error: 'E-mail inválido.' }, 422, corsHeaders);
  }

  // ── Variáveis de ambiente ────────────────────────────────
  const RESEND_API_KEY = env.RESEND_API_KEY;
  const TO_EMAIL       = env.TO_EMAIL || 'comercial.exsll@gmail.com';
  const FROM_EMAIL     = env.FROM_EMAIL || 'no-reply@exsll.com.br';

  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY não configurada.');
    return json({ error: 'Configuração do servidor incompleta.' }, 500, corsHeaders);
  }

  // ── Monta e-mail HTML ────────────────────────────────────
  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"/></head>
<body style="font-family:sans-serif;background:#f5f3ee;padding:32px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #d6d2c8;padding:40px;">
    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#e8460a;margin-bottom:8px;font-family:monospace;">
      // novo contato via site
    </div>
    <h2 style="font-size:22px;font-weight:800;margin:0 0 24px;color:#0a0a0f;">
      ${escHtml(name)} entrou em contato
    </h2>

    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <tr>
        <td style="padding:8px 0;color:#8a8880;width:120px;vertical-align:top;">Nome</td>
        <td style="padding:8px 0;color:#0a0a0f;font-weight:500;">${escHtml(name)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#8a8880;vertical-align:top;">E-mail</td>
        <td style="padding:8px 0;"><a href="mailto:${escHtml(email)}" style="color:#1a4fff;">${escHtml(email)}</a></td>
      </tr>
      ${company ? `<tr>
        <td style="padding:8px 0;color:#8a8880;vertical-align:top;">Empresa</td>
        <td style="padding:8px 0;color:#0a0a0f;">${escHtml(company)}</td>
      </tr>` : ''}
      ${phone ? `<tr>
        <td style="padding:8px 0;color:#8a8880;vertical-align:top;">Telefone</td>
        <td style="padding:8px 0;color:#0a0a0f;">${escHtml(phone)}</td>
      </tr>` : ''}
      ${type ? `<tr>
        <td style="padding:8px 0;color:#8a8880;vertical-align:top;">Tipo</td>
        <td style="padding:8px 0;color:#0a0a0f;">${escHtml(type)}</td>
      </tr>` : ''}
    </table>

    <div style="margin-top:24px;padding-top:24px;border-top:1px solid #d6d2c8;">
      <div style="font-size:11px;color:#8a8880;letter-spacing:1px;text-transform:uppercase;font-family:monospace;margin-bottom:12px;">
        Mensagem
      </div>
      <p style="font-size:15px;line-height:1.7;color:#0a0a0f;white-space:pre-wrap;">${escHtml(message)}</p>
    </div>

    <div style="margin-top:32px;padding:16px;background:#f5f3ee;font-size:11px;color:#8a8880;font-family:monospace;letter-spacing:0.5px;">
      Enviado via site EXSLL · ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
    </div>
  </div>
</body>
</html>`;

  // ── Chama API do Resend ──────────────────────────────────
  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `EXSLL Site <${FROM_EMAIL}>`,
        to:   [TO_EMAIL],
        reply_to: email,
        subject: `[EXSLL] Novo contato: ${name}${type ? ' — ' + type : ''}`,
        html,
      }),
    });

    if (!resendRes.ok) {
      const err = await resendRes.json().catch(() => ({}));
      console.error('Resend error:', err);
      return json({ error: 'Falha ao enviar e-mail. Tente novamente.' }, 500, corsHeaders);
    }

    return json({ ok: true, message: 'Mensagem enviada com sucesso!' }, 200, corsHeaders);

  } catch (err) {
    console.error('Worker fetch error:', err);
    return json({ error: 'Erro interno. Tente novamente.' }, 500, corsHeaders);
  }
}

// ── Helpers ──────────────────────────────────────────────────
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
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
