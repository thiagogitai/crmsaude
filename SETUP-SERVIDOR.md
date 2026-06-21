# Recriar o servidor do zero (disaster recovery)

Como subir o CRM Saúde igual ao que roda no VPS. O **código** vem do Git; os **dados e segredos** vêm do bundle `_backup-servidor/` (que NÃO está no Git — guarde em local seguro).

> O repositório sozinho **não** recria o servidor: faltam o banco (`dev.db`), os `.env` e a config do servidor. Tudo isso está em `_backup-servidor/`.

---

## 1. Pré-requisitos (Ubuntu/Debian)

```bash
# Node 22 + npm (versões usadas: node v22.x, npm 10.x)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs nginx git
sudo npm install -g pm2
```

A Evolution API (WhatsApp) roda como serviço **à parte** (processo PM2 `crm-evolution`) — ver seção 6.

---

## 2. Backend (API)

```bash
# código
sudo mkdir -p /opt/crmsaude && cd /opt/crmsaude
git clone <SEU-REPO> .            # ou copie a pasta novo-sistema/api para /opt/crmsaude/api
cd /opt/crmsaude/api
npm install

# segredos: copie o .env do backup
cp /caminho/_backup-servidor/env/api.env /opt/crmsaude/api/.env
#   (DATABASE_URL, AUTH_SECRET, EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE)

# banco: restaure o dev.db do backup (contém operadoras, preços, rede, leads…)
cp /caminho/_backup-servidor/dev.db /opt/crmsaude/api/prisma/dev.db

# prisma client
npx prisma generate

# sobe a API no PM2 (porta 3001)
pm2 start server.js --name crm-api --cwd /opt/crmsaude/api
pm2 save
```

Reinício posterior: `bash /opt/crmsaude/api/restart_api.sh` (script no backup `config/`).

---

## 3. Frontend (React)

```bash
# copie a pasta novo-sistema/web e builde
cd /caminho/novo-sistema/web
npm install
npm run build                       # gera dist/

# publica no diretório servido pelo nginx
sudo rm -rf /var/www/html/seguros/*
sudo cp -r dist/* /var/www/html/seguros/
```

> O frontend chama a API direto em `http://<IP-DO-SERVIDOR>:3001`. Se mudar de IP/domínio, ajuste a constante `API` nas páginas (`web/src/pages/*`) e o `main.tsx`, e rebuilde.

---

## 4. nginx

`/etc/nginx/sites-available/default` (referência em `_backup-servidor/config/nginx-default.conf`):

```nginx
server {
    listen 80;
    root /var/www/html;

    location /seguros/ {
        try_files $uri $uri/ /seguros/index.html;
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Acesso: `http://<IP>/seguros/`

---

## 5. Variáveis de ambiente (`.env` da API)

| Variável | O quê |
|---|---|
| `DATABASE_URL` | `file:./dev.db` (SQLite) |
| `AUTH_SECRET` | segredo dos tokens (HMAC) — use valor longo/aleatório |
| `EVOLUTION_API_URL` | URL da Evolution API |
| `EVOLUTION_API_KEY` | chave da Evolution |
| `EVOLUTION_INSTANCE` | instância padrão do WhatsApp |

Valores reais: `_backup-servidor/env/api.env`.

---

## 6. Evolution API (WhatsApp) — serviço externo

O CRM **consome** a Evolution via HTTP; ela roda separada (PM2 `crm-evolution`). Para recriar:
- Suba uma instância da Evolution API (pelo projeto/pasta `evolution-api` ou imagem oficial).
- Configure a `.env` dela (porta, `AUTHENTICATION_API_KEY`, banco).
- Aponte o `.env` do CRM (`EVOLUTION_API_URL`/`KEY`) para essa instância.
- Cada corretor reconecta o WhatsApp (QR) na tela de Perfil — a sessão é estado da Evolution, não vai em backup de código.

---

## 7. Backup contínuo (recomendado)

O que **realmente** precisa de backup periódico (não está no Git):
- `/opt/crmsaude/api/prisma/dev.db` — **o banco** (todos os dados)
- `/opt/crmsaude/api/.env` e demais `.env`
- Sessões/credenciais da Evolution

Ex.: cron diário copiando o `dev.db` para um storage seguro.

---

## Resumo do que vem de cada lugar

| Item | Origem |
|---|---|
| Código (API + React) | **Git** (este repositório) |
| Banco `dev.db` (dados) | `_backup-servidor/dev.db` |
| `.env` (segredos) | `_backup-servidor/env/` |
| nginx / restart / pm2 | `_backup-servidor/config/` |
| Evolution rodando | serviço à parte (seção 6) |
</content>
