# EXSLL · Site Institucional
**Stack:** HTML/CSS/JS + Cloudflare Pages + Cloudflare Workers + Resend + Cloudflare KV

> ✅ Última atualização: Junho de 2026

---

## Estrutura do Projeto

```
exsll-site/
├── index.html               # Frontend completo
├── functions/
│   ├── contact.js           # Worker: formulário de contato → Resend
│   └── newsletter.js        # Worker: newsletter → KV + Resend
└── README.md
```

---

## Passo a Passo de Deploy

### 1. Conta no Resend
1. Acesse [resend.com](https://resend.com) e crie uma conta gratuita
2. Vá em **API Keys → Create API Key** → copie a chave (`re_xxxxxxxx`)
3. Vá em **Domains → Add Domain** e adicione/verifique seu domínio  
   _(enquanto não tiver domínio próprio, use o domínio sandbox do Resend para testes)_

> **Plano gratuito:** 3.000 e-mails/mês, 100/dia — suficiente para começar.

---

### 2. Criar KV Namespace no Cloudflare
1. Acesse o [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Menu lateral → **Workers & Pages → KV**
3. Clique em **Create namespace**
4. Nome: `exsll-newsletter` → clique em **Add**
5. Anote o **ID** do namespace (será usado depois)

---

### 3. Deploy no Cloudflare Pages

#### Opção A — Via GitHub (recomendado)
1. Faça upload do projeto para um repositório GitHub
2. No Cloudflare Dashboard → **Workers & Pages → Create application → Pages**
3. Conecte ao GitHub e selecione o repositório
4. Configurações de build:
   - **Framework preset:** None
   - **Build command:** _(deixe vazio)_
   - **Build output directory:** `/` _(raiz)_
5. Clique em **Save and Deploy**

#### Opção B — Upload direto
1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Upload assets**
2. Faça upload de toda a pasta do projeto

---

### 4. Configurar Variáveis de Ambiente

Após o primeiro deploy:

1. Vá em **Workers & Pages → exsll-site → Settings → Environment Variables**
2. Clique em **Add variable** e adicione cada uma abaixo:

| Variável        | Valor                              | Descrição                          |
|-----------------|------------------------------------|------------------------------------|
| `RESEND_API_KEY`| `re_xxxxxxxxxxxxxxxx`              | Chave da API do Resend             |
| `FROM_EMAIL`    | `no-reply@seudominio.com`          | E-mail remetente verificado Resend |
| `TO_EMAIL`      | `comercial.exsll@gmail.com`        | Quem recebe os contatos do site    |
| `ADMIN_EMAIL`   | `comercial.exsll@gmail.com`        | Quem recebe aviso de novo inscrito |

> ⚠️ Marque as variáveis sensíveis como **Encrypt** para maior segurança.

---

### 5. Vincular o KV Namespace

1. Ainda em **Settings → Functions → KV namespace bindings**
2. Clique em **Add binding**:
   - **Variable name:** `NEWSLETTER_KV`
   - **KV namespace:** selecione `exsll-newsletter`
3. Salve

---

### 6. Redeploy

Após configurar variáveis e KV, faça um redeploy para aplicar tudo:
- **Deployments → Retry deployment** (no último deploy)

---

## Fluxo completo após deploy

```
Usuário preenche formulário
        ↓
  POST /functions/contact
        ↓
  Worker valida os dados
        ↓
  Chama API api.resend.com/emails
        ↓
  E-mail chega em comercial.exsll@gmail.com
        ↓
  Resposta JSON → frontend mostra sucesso ✅


Usuário insere e-mail na newsletter
        ↓
  POST /functions/newsletter
        ↓
  Worker verifica duplicata no KV
        ↓
  Salva no Cloudflare KV (exsll-newsletter)
        ↓
  Envia e-mail de confirmação para o inscrito
  Envia notificação para o admin
        ↓
  Resposta JSON → frontend mostra sucesso ✅
```

---

## Visualizar inscritos da Newsletter

No Cloudflare Dashboard → **Workers & Pages → KV → exsll-newsletter**  
Todas as chaves seguem o padrão `subscriber:email@exemplo.com`.

Para exportar: use a API do Cloudflare KV ou crie um Worker adicional de listagem.

---

## Limites do Plano Gratuito

| Serviço           | Limite free                        |
|-------------------|------------------------------------|
| Cloudflare Pages  | Ilimitado (deploys e tráfego)      |
| Cloudflare Workers| 100.000 req/dia                    |
| Cloudflare KV     | 1 GB storage, 100k leituras/dia    |
| Resend            | 3.000 e-mails/mês, 100/dia         |

---

## Contato

- 📧 Comercial: [comercial.exsll@gmail.com](mailto:comercial.exsll@gmail.com)
- 📧 Dev: [developer.exsll@gmail.com](mailto:developer.exsll@gmail.com)
- 📱 WhatsApp Comercial: [(11) 9 2141-7691](https://wa.me/5511921417691)
- 📱 WhatsApp Dev: [(11) 9 3476-8763](https://wa.me/5511934768763)
