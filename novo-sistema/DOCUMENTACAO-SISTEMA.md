# CRM Saúde — Documentação do Sistema

Como o sistema funciona e **onde fica cada funcionalidade** (arquivo + endpoint). Documento técnico de referência.

---

## 1. Visão geral

CRM/cotador para **corretoras de planos de saúde**. Permite cotar planos por faixa etária, comparar, gerar proposta, gerenciar leads (Kanban), atender por WhatsApp, e administrar o catálogo de operadoras (preços, rede credenciada, informações).

**Stack:**
- **Frontend:** React 18 + Vite + TypeScript (`web/`). Build via `vite build` (esbuild, sem type-check). Roteamento com React Router (`basename="/seguros"`).
- **Backend:** Node + Express + Prisma, banco **SQLite** (`api/prisma/dev.db`). Tudo num monólito: `api/server.js` (~3.500 linhas).
- **WhatsApp:** Evolution API (instância por corretor) + webhooks.
- **Fonte original dos dados de catálogo:** Supabase (PostgreSQL via REST) — usado **somente leitura** para popular o SQLite local. Nunca se escreve no Supabase.

---

## 2. Infraestrutura e deploy

- **VPS:** `207.58.172.228`
- **API:** porta `3001`, gerenciada pelo **PM2** (processo `crm-api`). Reinício: `bash /opt/crmsaude/api/restart_api.sh`.
- **Frontend publicado:** `/var/www/html/seguros/` (servido pelo nginx).
- **URL pública:** `http://207.58.172.228/seguros/`
- **Diretório da API no servidor:** `/opt/crmsaude/api/`

**Como deployar (direto no servidor, via SSH — não há script obrigatório):**

```bash
# Backend: enviar o server.js (e módulos) e reiniciar a API
scp api/server.js root@207.58.172.228:/opt/crmsaude/api/server.js
ssh root@207.58.172.228 "cd /opt/crmsaude/api && bash restart_api.sh"

# Frontend: buildar no servidor e publicar
#  - envia o código-fonte do web/, roda npm run build, copia dist/ para /var/www/html/seguros/

# Mudança de schema (Prisma): enviar schema.prisma e aplicar
ssh root@207.58.172.228 "cd /opt/crmsaude/api && npx prisma db push --skip-generate && npx prisma generate"
```

> **Importante:** antes de qualquer escrita no banco, fazer backup: `cp prisma/dev.db prisma/dev.db.bak-<data>`.

---

## 3. Estrutura de pastas (`novo-sistema/`)

```
api/
  server.js            # todo o backend (rotas, auth, regras)
  pdfPrecos.js         # parser de PDF de preços  -> {tabelas, faixas, colunas}
  pdfRede.js           # parser de PDF de rede credenciada (cobertura por plano)
  gridPrecos.js        # parser GENÉRICO de CSV/XLSX de preços (grade)
  prisma/
    schema.prisma      # modelos do banco
    dev.db             # banco SQLite (produção fica no servidor)
web/
  src/
    main.tsx           # rotas + injeção do tema visual
    pages/             # uma página por funcionalidade (ver seção 5)
    components/Layout/ # MainLayout, Sidebar
    assets/css/        # tokens, componentes, layout, sidebar
```

---

## 4. Autenticação e papéis

- **Token:** HMAC SHA-256 (`signToken`/`verifyToken` em `server.js`). Enviado em `Authorization: Bearer <token>`. O `web/src/main.tsx` injeta o token automaticamente em toda chamada à API.
- **Login:** `POST /api/login` → devolve token + dados do usuário.
- **Papéis (`corretor.role`):** `superadmin` (vê tudo), `admin` (vê a própria equipe via `admin_id`), `corretor` (vê só o próprio).
- **Middlewares:** `requireAuth`, `requireManager` (admin/superadmin), `requireSuper` (só superadmin).
- **Escopo de dados (RBAC):** funções `escopoWhere(user, campo)` e `corretoresVisiveis(user)` restringem o que cada papel enxerga (leads, chat, vendas).

---

## 5. Frontend — rotas → páginas → funcionalidade

Rotas em `web/src/main.tsx` (prefixo `/seguros`). Público vs. autenticado (`<ProtectedRoute>` + `<MainLayout>`).

### Públicas
| Rota | Página | O quê |
|---|---|---|
| `/` | `LandingView.tsx` | Site institucional/marketing |
| `/login` | `Login.tsx` | Login |
| `/cadastro` | `CadastroPublicoView.tsx` | Auto-cadastro de corretor |
| `/p/:slug` | `LandingPessoalView.tsx` | Landing page pessoal do corretor |
| `/proposta/:id` | `PropostaPublicaView.tsx` | Proposta pública p/ o cliente (escolher plano, assinatura digital, OTP, validade 24h) |

### Autenticadas (dentro de `/painel`)
| Rota | Página | Funcionalidade |
|---|---|---|
| `resumo` | `DashboardView.tsx` | Dashboard / KPIs |
| `cotacoes` | **`CotadorView.tsx`** | **Cotador** (faixas etárias, filtros, toggle Saúde/Dental, hospital/lab por plano) |
| `comparar` | `CompararPlanosView.tsx` | Comparar planos (idades → faixas, quebra do cálculo) |
| `produtos` | **`ProdutosView.tsx`** | Catálogo por operadora: Preços/Planos/Rede/Mais Info + toggle Saúde/Dental |
| `conferencia` | **`ConferenciaView.tsx`** | **Conferência do catálogo + importação** (PDF/CSV/XLSX) + **excluir tabelas** |
| `crm` | `KanbanView.tsx` | Kanban de leads/vendas |
| `crm/lead/:id` | `LeadDetailView.tsx` | Ficha do lead (dados, dependentes, histórico, GED) |
| `cadastro-venda` | `CadastroLeadView.tsx` | Cadastrar lead/venda |
| `clientes` | `ClientesView.tsx` | Lista de clientes |
| `chat` | `ChatWhatsAppView.tsx` | Chat WhatsApp (sincronizar, lixeira, +Lead) |
| `atendimentos-bot` | `AtendimentosBotView.tsx` | Conversas do assistente virtual (bot) |
| `vendas` | `VendasView.tsx` | Vendas |
| `corretores` | `CorretoresView.tsx` | Gestão de corretores (admin) |
| `funil-corretores` | `KanbanCorretorasView.tsx` | Funil de recrutamento de corretores |
| `relatorios` | `RelatoriosView.tsx` | Relatórios (disponibilidade etc.) |
| `financeiro/extrato` | `ExtratoView.tsx` | Extrato financeiro |
| `billing` | `BillingView.tsx` | Planos de assinatura do SaaS |
| `perfil` | `PerfilView.tsx` | Perfil + conexão do WhatsApp (QR) |
| `minha-lp` | `MinhaLPView.tsx` | Editor da landing pessoal |
| `documentos` | `CatalogoDocumentosView.tsx` | Catálogo de documentos/tipos |
| `respostas-rapidas` | `RespostasRapidasView.tsx` | Respostas rápidas do chat |
| `gestao` | `SuperadminView.tsx` | Painel do superadmin |
| `pesquisas` | `PesquisasView.tsx` | Pesquisas/NPS |
| `lgpd` | `LGPDView.tsx` | LGPD |
| `suporte` | `SuporteView.tsx` | Suporte |

O tema visual (cor principal `--primary-color`, nome) vem de `GET /config/visual` e é injetado em `main.tsx`. **Atenção:** em telas críticas usa-se o azul fixo `#2563eb` no estado selecionado, porque `--primary-color` pode renderizar invisível dependendo do tema do tenant.

---

## 6. Backend — `api/server.js` (endpoints por área)

### Catálogo / Cotação (núcleo do produto)
| Endpoint | O quê |
|---|---|
| `GET /tabelas-faixas` | Operadoras, tabelas e as 10 faixas etárias da ANS |
| `POST /cotacao` | **Motor da cotação.** Recebe `{vidas, filtros}`. Filtra por **categoria (saúde/dental)**, modalidade, cidade, acomodação, coparticipação, abrangência, operadora; **filtro de hospital/lab é por PLANO** (via `plano_hospitais`/`plano_laboratorios`), não por operadora. Descarta plano sem preço em alguma faixa pedida. Ordena por menor preço |
| `GET /produtos/cidades` | Cidades/regiões com catálogo |
| `GET /produtos/operadoras` | Operadoras (com nº de planos/tabelas/hospitais/labs) |
| `GET /produtos/operadoras/:id/tabelas` | Tabelas da operadora (browse) |
| `GET /produtos/operadoras/:id/planos` | Planos da operadora |
| `GET /produtos/operadoras/:id/rede` | Rede: hospitais/labs com **planos que atendem cada um** + `rede_link_dental` |
| `GET /produtos/operadoras/:id/info?categoria=` | Mais Informações **por categoria** (cai para saúde se dental ausente) |
| `GET /produtos/tabelas/:id/matriz` | Matriz faixa × plano de uma tabela |
| `GET /produtos/rede/buscar` | Busca hospital/lab → operadoras que atendem |

### Conferência / Importação (superadmin)
| Endpoint | O quê |
|---|---|
| `GET /catalogo/conferencia` | Status de cada operadora (OK/Parcial/Sem dados) |
| `GET /catalogo/operadoras/:id/tabelas` | **Lista tabelas p/ gerenciar** (nº de preços, categoria) |
| `POST /catalogo/tabelas/excluir` | **Exclui tabelas** (individual/massa) + seus preços |
| `POST /catalogo/importar/pdf-precos` | Importa preços de **PDF, CSV ou XLSX** (campo `categoria` marca Saúde/Dental). Preview com `dry_run=1` |
| `POST /catalogo/importar/pdf-rede` | Importa rede credenciada de PDF (cobertura por plano) |
| `POST /catalogo/importar/pdf-info` | Importa Mais Informações de **PDF, MD ou TXT** (por categoria) |
| `POST /catalogo/rede-link-dental` | Salva o **link externo** da rede credenciada Dental |
| `POST /catalogo/importar/{json,csv,planos,rede,info}` | Importadores legados (CSV/JSON) |

Função central de importação de preços: **`importarPrecosFlat(registros, cidadeId)`** — resolve operadora→tabela→plano (casa plano por nome+acomodação), faz *snapshot* (limpa preços da tabela na 1ª vez que toca) e grava preço + **categoria** na tabela.

### Parsers de importação
- **`pdfPrecos.js`** — lê PDF de preços (texto do `pdf-parse`), detecta "Tabela de Valores", faixas e colunas.
- **`pdfRede.js`** — lê PDF de rede, monta matriz de cobertura por plano (H, PS, M, LAB…).
- **`gridPrecos.js`** — parser **genérico de grade (CSV/XLSX)**: detecta cabeçalho pelos marcadores de acomodação (Enf/Quarto/Apart), trata célula mesclada (coluna vazia), valor grudado no rótulo da faixa e cabeçalho de continuação. Devolve a mesma estrutura do `pdfPrecos`.

### CRM / Leads / Vendas
`GET/POST /leads`, `GET /leads/:id`, `PUT /leads/:id/etapa` (Kanban), `DELETE /leads/:id`, documentos (`/leads/:id/documentos`), pendências, `GET/POST /vendas`, `POST /propostas`, indicações, dashboard (`/api/dashboard/stats`, `/charts`).

### Proposta pública / Assinatura
`GET /propostas/:id` (validade 24h, expirada), `GET /propostas/:id/pdf`, `POST /propostas/:id/assinatura/enviar-codigo` (OTP via WhatsApp), `POST /propostas/:id/aprovar` (valida CPF do titular e dependentes, confirma OTP, grava horário/localização/número).

### WhatsApp / Chat / Bot
- Chat: `/api/chat/contacts`, `/api/chat/:id/messages`, `/api/chat/send`, `/api/chat/send-media`, `/api/chat/limpar`, `DELETE /api/chat/:id`, `/api/chat/:id/lead`.
- Conexão: `/api/whatsapp/qrcode`, `/status`, `/logout`, `/sync` (instância por corretor; superadmin vê todas).
- Webhook Evolution: `POST /webhook/evolution`.
- Bot (assistente virtual): `/bot/iniciar`, `/bot/mensagem`, `/bot/conversas`. Fluxo roteirizado em `BOT_STEPS` (nome → região → cidade → quantidade → idades → modalidade → acomodação → coparticipação → ver rede → whatsapp → indicação); responde sobre hospitais/laboratórios; fecho envia PDF + link com a marca do corretor.

### Administração / Config
Corretores (`/corretores`), assinatura SaaS (`/planos-assinatura`, `/assinar`), financeiro (`/financeiro/mensalidades`, `/pagamentos`), config (`/config/:chave`), notificações, landing pessoal (`/minha-lp`, `/lp/:slug`), perfil (`/api/perfil`), Twilio (`/api/twilio/*`).

---

## 7. Banco de dados (`prisma/schema.prisma`)

Modelos principais do catálogo:

- **`operadoras`** — operadora por cidade. Campo `rede_link_dental` (link externo da rede dental).
- **`tabelas_preco`** — uma "tabela" de preços (linha/contratação/coparticipação/vidas). Campo **`categoria`** (`saude` | `dental`).
- **`planos`** — plano comercial (nome + acomodação). Relações `plano_hospitais[]`, `plano_laboratorios[]`.
- **`precos`** — preço por (tabela × plano × faixa).
- **`faixas_etarias`** — 10 faixas ANS (ids 1–10), com `idade_min`/`idade_max`.
- **`hospitais`** / **`laboratorios`** — rede da operadora.
- **`plano_hospitais`** / **`plano_laboratorios`** — **cobertura por plano** (qual plano atende qual prestador, com o código de cobertura). É o que permite filtrar hospital **por plano**.
- **`operadoras_info`** — Mais Informações (markdown). Campo **`categoria`** (saúde/dental).
- **`cidades`** — regiões (ex.: "São Paulo e Grande SP").
- **`corretor`** — usuários (role, admin_id, peso, whatsapp…).
- Leads/vendas/propostas/documentos/chat — demais modelos do CRM.

---

## 8. Funcionalidade Saúde / Dental (onde mexer)

- **Toggle Saúde/Dental:** `CotadorView.tsx` (topo) e `ProdutosView.tsx` (detalhe da operadora). Manda `filtros.categoria` na cotação.
- **Filtro no backend:** `POST /cotacao` filtra `tabelas_preco.categoria === categoria`.
- **Marcar tabela como Dental:** na importação (`ConferenciaView.tsx` → seletor **Categoria**), enviado a `pdf-precos`; gravado por `importarPrecosFlat`.
- **Rede do Dental = link:** `ProdutosView.tsx` (aba Rede mostra "Clique Aqui" quando categoria=dental) + `POST /catalogo/rede-link-dental` para salvar.
- **Mais Info por categoria:** `operadoras_info.categoria` + `GET …/info?categoria=`.

---

## 9. Tarefas comuns — onde começar

| Quero… | Mexer em |
|---|---|
| Ajustar a lógica da cotação | `POST /cotacao` em `server.js` |
| Mudar a tela do cotador | `web/src/pages/CotadorView.tsx` |
| Importar preços de uma operadora | Tela Conferência → Importar (PDF/CSV/XLSX) **ou** script com `importarPrecosFlat` |
| Suportar um novo formato de planilha | `api/gridPrecos.js` |
| Excluir tabelas erradas | Conferência → Ações → **Tabelas** (`/catalogo/tabelas/excluir`) |
| Cobertura de hospital/lab por plano | `plano_hospitais`/`plano_laboratorios` + `GET …/rede` |
| Adicionar campo no banco | `prisma/schema.prisma` → `prisma db push` no servidor |
| Mudar regras de acesso por papel | `requireAuth/Manager/Super`, `escopoWhere` em `server.js` |

---

## 10. Observações importantes

- **Supabase é somente leitura** — fonte original do catálogo; o SQLite local é a base viva do sistema. Restaurações de preço/rede são feitas lendo o Supabase e gravando no SQLite (com backup antes).
- **`pdf-parse` fixado em 1.1.1** (versões 2.x quebram).
- **Limite do SQLite:** 999 variáveis por query — deleções em massa são feitas em lotes.
- **Geolocalização e OTP** na proposta exigem HTTPS / instância WhatsApp conectada.
</content>
