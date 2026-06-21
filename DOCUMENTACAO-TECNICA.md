# Documentação Técnica — CRM Saúde (novo-sistema)

> Plataforma SaaS de CRM para corretoras de planos de saúde: cotação, catálogo de operadoras, CRM/Kanban, atendimento WhatsApp + robô, propostas com assinatura digital, gestão de equipe e assinaturas.
> **URL de produção:** `http://207.58.172.228/seguros/` · **API:** `http://207.58.172.228:3001`

---

## 1. Arquitetura e Stack

| Camada | Tecnologia |
|---|---|
| **Frontend** | React 18 + Vite + TypeScript, React Router, Recharts (gráficos), lucide-react (ícones) |
| **Backend** | Node.js + Express + Prisma ORM |
| **Banco** | SQLite (`prisma/dev.db`) — 50+ tabelas |
| **WhatsApp** | Evolution API v1.8.6 (instâncias para chat e notificações) |
| **PDF** | pdfkit (geração server-side da proposta) |
| **Auth** | Token HMAC assinado (crypto) + bcrypt para senhas |
| **Deploy** | PM2 (`crm-api`, `crm-evolution`) na VPS, via scripts `.bat` |

**Números:** 38 rotas de tela · 117 endpoints de API · ~146 mil vínculos plano↔hospital · 100 mil preços · 142 operadoras.

### Estrutura de pastas
```
novo-sistema/
  api/          server.js (monolito Express), pdfProposta.js, prisma/schema.prisma
  web/          src/pages (telas), src/components/Layout (Sidebar, MainLayout)
                public/widget.js (robô embutível)
```

---

## 2. Papéis e Controle de Acesso (RBAC)

| Papel | Enxerga | Pode |
|---|---|---|
| **corretor** | só os **próprios** clientes/leads/conversas | cotar, kanban, chat, financeiro próprio, minha página |
| **admin** (corretora) | só a **equipe dele** (ele + corretores vinculados via `admin_id`) | tudo do corretor + gerir equipe, billing, workspace |
| **superadmin** | **tudo** | gestão global, catálogo/import, planos de assinatura, configurações |

> O escopo é aplicado no backend (`escopoWhere`, `corretoresVisiveis`) em leads, clientes, vendas, indicações, chat e corretores.

**Login:** `POST /login` → token + dados do usuário. Destino inicial: corretor → *Meu Trabalho*; gestão → *Painel (Gestão)*.

`[PRINT: tela de login]`

---

## 3. Menu do CORRETOR (visão simplificada)

### 3.1 Meu Trabalho — `/painel/workspace`
Painel inicial do corretor: cards de atalho (Cotador, Produtos, Leads, Chat) + mini-stats (vendas, leads, conversão). Aviso de teste/trial com contagem regressiva.
- **Endpoints:** `GET /api/dashboard/stats`
- `[PRINT: Meu Trabalho]`

### 3.2 Cotador — `/painel/cotacoes`
Cotação de planos por **faixa etária** (campos +/-), filtros (modalidade PF/PME/Adesão, operadoras, **cidade**, acomodação, coparticipação, abrangência, contratação, MEI). Resultados com logo, preço total e detalhamento por faixa. Botão **Gerar Proposta** → cria lead no Kanban.
- **Endpoints:** `GET /tabelas-faixas`, `POST /cotacao` (filtra por `cidade_id`), `GET /produtos/cidades`, `POST /propostas`
- `[PRINT: Cotador com resultados]`

### 3.3 Produtos — `/painel/produtos`
Catálogo: **seletor de cidade** + busca de operadora + **filtros por hospital e por laboratório/clínica** (mostra só as operadoras que atendem). Cards das operadoras → modal com abas:
- **Preços** (matriz faixa × planos, 1ª coluna destacada)
- **Planos** (acomodação, abrangência, coparticipação)
- **Rede** (hospitais + laboratórios, com **os planos que atendem cada hospital**, filtro hospital/lab + cidade)
- **Mais Info** (resumo, diferenciais, conteúdo da operadora)
- **Endpoints:** `GET /produtos/cidades`, `/produtos/operadoras`, `/produtos/operadoras/:id/tabelas|planos|rede|info`, `/produtos/tabelas/:id/matriz`, `/produtos/rede/buscar`
- `[PRINT: Produtos grid]` · `[PRINT: modal aba Rede com planos por hospital]`

### 3.4 Comparar — `/painel/comparar`
Cota por cidade/idade e permite **selecionar até 4 planos** para comparar lado a lado (acomodação, abrangência, reembolso, preço).
- **Endpoints:** `POST /cotacao`
- `[PRINT: Comparar planos]`

### 3.5 Meus Leads / CRM — `/painel/crm`
**Kanban** de leads (etapas: novo, negociação, documentos, ganho, perdido). Cards no formato moderno (badge da etapa, avatar, valor) com ações: abrir, **WhatsApp (chat interno)**, ligar, e-mail, ver proposta, **apagar (só admin/superadmin)**. Filtros: busca, estado (UF do DDD), corretor. Arrastar = muda etapa.
- **Endpoints:** `GET /leads` (escopo por papel), `PUT /leads/:id/etapa`, `DELETE /leads/:id`
- `[PRINT: Kanban de leads]`

### 3.6 Clientes — `/painel/clientes`
Lista de todos os clientes/leads com busca (nome/telefone/e-mail) + filtro de etapa e estado. Ações: WhatsApp, abrir ficha.
- **Endpoints:** `GET /leads`
- `[PRINT: Lista de Clientes]`

### 3.7 WhatsApp / Chat — `/painel/chat`
Atendimento WhatsApp (Evolution). Lista de conversas (escopo por papel) + thread. Recursos:
- **Conectar/Desconectar (QR Code)** na própria página
- **Robô ON/OFF** (liga auto-resposta), **Finalizar** (dispara pesquisa de satisfação), **Transferir** (outro corretor), Bloquear, Resolver, Excluir, **→ Kanban**
- **Respostas rápidas** (⚡ insere template), **mídia** (foto, vídeo, PDF, **gravação de áudio**)
- Anexo **PDF/imagem do cliente → vai pro GED** automaticamente
- **Endpoints:** `GET /api/chat/contacts`, `/api/chat/:id/messages`, `POST /api/chat/send`, `/api/chat/send-media`, `/api/chat/:id/finalizar|lead`, `PATCH/DELETE /api/chat/:id`, `GET/PUT /config/bot`, `/respostas-rapidas`, `/api/whatsapp/qrcode|status|logout`
- `[PRINT: Chat WhatsApp]` · `[PRINT: modal QR Code]`

### 3.8 Financeiro — `/painel/extrato`
**Extrato e Comissões** (dados reais): total em vendas, ticket médio, lançamentos das vendas fechadas, com filtro de período.
- **Endpoints:** `GET /vendas` (escopo por papel)
- `[PRINT: Extrato]`

### 3.9 Minha Página — `/painel/minha-lp`
Landing page pessoal do corretor (logo, bio, contatos, redes, cor). Pública em `/p/:slug`; formulário de contato vira lead distribuído por peso.
- **Endpoints:** `GET/PUT /landing-page`, `POST /lp/:slug/contato`
- `[PRINT: Minha Página]`

### 3.10 Suporte — `/painel/suporte`
Central de ajuda (FAQ accordion + busca). Gestor pode criar/editar perguntas.
- **Endpoints:** `GET/POST/PATCH/DELETE /faq`
- `[PRINT: Suporte/FAQ]`

---

## 4. Menu de GESTÃO (admin / superadmin)

### 4.1 Painel (Gestão) — `/painel/gestao`
Hub do gestor: hero, KPIs e cards-módulo (Usuários, Funil, Relatórios, Notificações, Catálogo de Documentos, Financeiro, **Conferência & Importação**, Robô, Integrações). Corretora vê os da equipe; superadmin tudo.
- `[PRINT: Painel de Gestão]`

### 4.2 Resumo — `/painel/resumo`
Dashboard/BI com gráficos (Recharts): vendas por mês, leads por etapa, etc.
- **Endpoints:** `GET /api/dashboard/stats`, `/api/dashboard/charts`
- `[PRINT: Resumo/Dashboard]`

### 4.3 Chat WhatsApp, CRM, Cotador, Produtos, Comparar
Mesmas telas do corretor, com escopo ampliado (admin = equipe; superadmin = tudo).

### 4.4 Vendas — `/painel/vendas`
Lista de vendas (mapa de vendas), filtros (período, corretor, busca). **Editar** (modal) e **Excluir** venda.
- **Endpoints:** `GET /vendas`, `PATCH /vendas/:id`, `DELETE /vendas/:id`
- `[PRINT: Vendas]`

### 4.5 Funil de Vendas — `/painel/funil-corretores` (card na Gestão)
**Kanban dos corretores/corretoras cadastrados** (etapas: Prospect, Contato Feito, Negociação, Trial, Ativo, Cancelado). Cards estilo CRM (plano, data, nº de corretores da equipe, avatar, ações). Arrastar = muda etapa do funil.
- **Endpoints:** `GET /corretores`, `PATCH /corretores/:id` (`funil`)
- `[PRINT: Funil de Corretoras]`

### 4.6 Relatórios — `/painel/relatorios`
BI completo: período (7/30/90 dias), filtro por corretor, KPIs (leads, ganhos, conversão, valor potencial/fechado), **tabela de disponibilidade** (cronômetro: tempo disponível/pausado, leads/h, média 1º contato, % SLA, status), 4 gráficos (funil, por período, pizza, top corretores), **Exportar CSV**.
- **Endpoints:** `GET /relatorios/disponibilidade`, `/leads`, `/vendas`, `/corretores`
- `[PRINT: Relatórios]`

### 4.7 Atendimentos (Bot) — `/painel/atendimentos-bot`
Histórico das conversas do **robô** (widget/site), **separado do WhatsApp**. Lista + thread + “Abrir lead”.
- **Endpoints:** `GET /bot/conversas`, `/bot/conversas/:chave/mensagens`
- `[PRINT: Atendimentos do Bot]`

### 4.8 Satisfação — `/painel/pesquisas`
Pesquisas de satisfação (NPS por estrelas) enviadas ao finalizar conversa. Média geral, distribuição, avaliações (estrelas + comentário) e **ranking por corretor**.
- **Endpoints:** `GET /pesquisas`
- `[PRINT: Pesquisas de Satisfação]`

### 4.9 Equipe → Corretores — `/painel/corretores`
Cadastro/edição de corretores e corretoras (form rico: nome, e-mail/login, WhatsApp, papel, senha, cidade, peso %, tipo, pós-venda, supervisor). Foto de perfil. Aprovação de cadastros pendentes.
- **Endpoints:** `GET/POST/PATCH/DELETE /corretores`, `/corretores/:id/foto|aprovar`
- `[PRINT: Corretores]`

### 4.10 Indicações — `/painel/indicacoes`
Indicações reais (capturadas pelo robô): stats, busca, status. **Ranking de quem indicou** com a **recompensa** (R$ por indicação que vira venda — configurada no Workspace).
- **Endpoints:** `GET /indicacoes`, `/indicacoes/recompensas`
- `[PRINT: Indicações + ranking]`

### 4.11 Financeiro → Extrato e Mensalidades (Billing) — `/painel/billing`
**Assinaturas de Corretores & Corretoras:** planos de assinatura (CRUD, tipo corretor/corretora) + **Mensalidades** (status de pagamento por assinante, suspender/reativar).
- **Endpoints:** `GET/POST/PATCH/DELETE /planos-assinatura`, `/financeiro/mensalidades`
- `[PRINT: Billing]`

### 4.12 Workspace — `/painel/workspace-empresa`
Dados da empresa (corretora) + **Webhooks por token** (`/api/leads/receive`, `/api/leads/whatsapp`) para capturar leads de qualquer site/Elementor/WordPress + snippet do widget + **recompensa de indicação** + link para usuários.
- **Endpoints:** `GET/PUT /workspace`, `POST /api/leads/receive`, `GET /api/leads/whatsapp`
- `[PRINT: Workspace]`

### 4.13 Respostas Rápidas — `/painel/respostas-rapidas`
Gestão de templates de mensagem do chat (atalho, título, texto). Usados no chat via botão ⚡.
- **Endpoints:** `GET/POST/PATCH/DELETE /respostas-rapidas`
- `[PRINT: Respostas Rápidas]`

### 4.14 Conferência & Importação — `/painel/conferencia` (card na Gestão)
Consolidado do catálogo + importação. Abas:
- **Conferência:** status por operadora (OK / Parcial / Sem dados) com filtros
- **Preços (CSV):** matriz faixa × plano
- **Planos / Rede Credenciada / Mais Informações:** upload de CSV por tipo
- **JSON:** import em massa (formato `prices.json`)
- **Endpoints:** `GET /catalogo/conferencia`, `POST /catalogo/importar/{csv,json,planos,rede,info}`
- `[PRINT: Conferência]` · `[PRINT: aba de import]`

### 4.15 Administração → Configurações — `/painel/configuracoes`
Tema visual, **WhatsApp de notificações** (QR — 2ª instância), SMTP, importador de tabelas (CSV), botão flutuante.
- **Endpoints:** `GET/PUT /config/:chave`, `/api/whatsapp/* (canal=notif)`
- `[PRINT: Configurações]`

### 4.16 Notificações — `/painel/notificacoes`
Envio de avisos aos corretores (sino + WhatsApp).
- **Endpoints:** `GET /notificacoes`, `POST /notificacoes`
- `[PRINT: Notificações]`

### 4.17 Catálogo de Documentos — `/painel/documentos`
Tipos de documento exigidos dos clientes (globais), base das **pendências**.
- **Endpoints:** `GET/POST/DELETE /tipos-documento`
- `[PRINT: Catálogo de Documentos]`

### 4.18 Pendências — `/painel/pendentes`
Documentos obrigatórios **faltando por cliente**, com filtro de **cidade e estado**. Abre a ficha para anexar.
- **Endpoints:** `GET /pendencias`
- `[PRINT: Pendências]`

### 4.19 Robô & IA — `/painel/robo`
Configuração do robô (legado LLM). Hoje o robô de produção é **roteirizado (sem IA)**.
- `[PRINT: Robô]`

### 4.20 LGPD — `/painel/lgpd`
Política de privacidade + consentimento de cookies.
- `[PRINT: LGPD]`

---

## 5. Funcionalidades transversais

### 5.1 Robô de atendimento (sem IA)
Fluxo de perguntas fixas: nome → cidade → idades → modalidade → **calcula cotação real** (3 melhores) → WhatsApp → **indicação**. Ao final: cria **lead no Kanban** (distribuído por peso), gera **proposta + PDF**, envia **link da página + link do PDF**, e no WhatsApp envia o **PDF como anexo**.
- Roda no **widget** (`public/widget.js`, embutível com `data-owner` em qualquer site, e na landing) e no **WhatsApp** (ligável por conversa).
- **Endpoints:** `POST /bot/iniciar`, `/bot/mensagem`; webhook `POST /webhook/evolution`

### 5.2 Proposta + Assinatura Digital — `/proposta/:id` (pública)
Página da proposta personalizada com **logo/dados da corretora (Workspace + Landing Page)**, opções de plano, **Baixar PDF** (pdfkit) e **assinatura digital** (nome + CPF + aceite). Ao assinar: **notifica as 2 partes** (corretor por sistema+WhatsApp, cliente por WhatsApp).
- **Endpoints:** `GET /propostas/:id`, `/propostas/:id/pdf`, `POST /propostas/:id/aprovar`

### 5.3 WhatsApp — 2 instâncias
- **Chat** (conversas com cliente) → conecta na página do Chat
- **Notificações** (avisos do sistema) → conecta em Configurações (`canal=notif`)
- Se só uma estiver conectada, ela é usada para **as duas funções**.
- Histórico é sincronizado ao conectar; conversa nova vira lead automático; mídia (foto/áudio/vídeo/PDF) é recebida/enviada.

### 5.4 Notificações (sistema + WhatsApp)
Disparadas em: **lead novo** (bot/WhatsApp/site), **proposta assinada**, **documentos pendentes**. Sino no topo + mensagem no WhatsApp do corretor.

### 5.5 Distribuição de leads por peso
Lead de uma **corretora (admin)** é distribuído entre os corretores da equipe por **peso (%)** (`corretorPorPeso`/`donoDoLead`).

---

## 6. Modelos de dados (principais)

**Catálogo:** `operadoras`, `planos`, `tabelas_preco`, `precos`, `faixas_etarias`, `cidades`, `hospitais`, `laboratorios`, `plano_hospitais` (qual plano atende cada hospital), `operadoras_info`.

**CRM:** `lead` (nome, whatsapp, etapa, origem, cidade/estado, corretor_id…), `venda`, `proposta` (dados_json com cotação + assinatura), `documento_cliente`, `mensalidade_cliente`.

**Usuários/Equipe:** `corretor` (role, admin_id, peso, status, funil, cidade, tipo), `workspace` (empresa + token + recompensa_indicacao), `plano_assinatura`, `landing_page`.

**Atendimento:** `whatsapp_chat`, `whatsapp_message` (com mídia), `bot_sessao`, `bot_mensagem`, `resposta_rapida`, `pesquisa_satisfacao`, `ponto_atendimento` (cronômetro), `notificacao`, `faq`, `tipo_documento`, `app_config`.

---

## 7. Deploy

| Script | O que faz |
|---|---|
| `DEPLOY-RBAC.bat` | envia `server.js`/`schema.prisma`/`pdfProposta.js`, `npm install` (+pdfkit), `prisma db push` + `generate`, reinicia `crm-api` (backup do banco antes) |
| `DEPLOY-FRONTEND.bat` | empacota o frontend, `vite build` na VPS, publica em `/var/www/html/seguros` (backup antes) |
| `IMPORT-CATALOGO.bat` | re-importa o catálogo completo do Supabase (somente leitura lá; backup do catálogo do CRM antes) |

Ordem: **RBAC → FRONTEND**. O `DEPLOY-RBAC` faz um teste de saúde (`/api/whatsapp/status` HTTP 200) ao final.

---

## 8. Integrações
- **Evolution API** (WhatsApp) — chat + notificações
- **Webhook de leads por token** — Elementor/CF7/WordPress/HTML
- **Widget embutível** — qualquer site (`widget.js` com `data-owner`)
- **Supabase (cotador-tabelas)** — fonte do catálogo (importação)

---

*Documento gerado automaticamente a partir do código. Os marcadores `[PRINT: ...]` indicam onde inserir as capturas de tela de cada funcionalidade.*
