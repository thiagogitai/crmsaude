# Spec — Plataforma de Gestão (CRM Saúde)

> Documento vivo. Captura os requisitos combinados. Marcar `[x]` conforme entregue.

## Hierarquia de papéis

```
Superadmin  →  administra tudo
   └─ Admin  →  administra sua EQUIPE de corretores
        └─ Corretor  →  administra os próprios clientes
```

- Corretor pode estar **vinculado a um admin** (faz parte da equipe dele) ou ser **standalone** (sem admin).
- Campo novo: `corretor.admin_id` (nullable) → define a equipe.
- **Listagem de usuários** (admin/superadmin): mostra corretores agrupados por admin, corretores sozinhos e os superusuários. Ao clicar num admin, expande os **corretores da equipe dele**.

## Experiências TOTALMENTE separadas por papel
A página do corretor é diferente da do admin/superadmin (layouts distintos).

### 👤 Corretor (foco: próprios clientes)
- [ ] Cotar
- [ ] **Vender** (registrar venda) — só o corretor vende
- [ ] Kanban/CRM dos próprios leads
- [ ] Gestão **financeira dos seus clientes** (boletos/mensalidades dos clientes finais, vinculados à proposta/plano vendido)
- [ ] **GED** — documentos dos clientes (upload/baixar/excluir) — hoje é mockup
- [ ] Conectar **o próprio WhatsApp** + **ativar robô** de WhatsApp
- [ ] Receber **notificações** (sino + WhatsApp + e-mail)
- [ ] Perfil
- ❌ NÃO configura página/layout, SMTP, Evolution, nem sobe tabelas

### 🧑‍💼 Admin (foco: administrar a equipe)
- [ ] Cria/edita/desativa **corretores e admins** (não mexe em superadmin)
- [ ] Vê **dashboard/BI e vendas da equipe**
- [ ] Cotar (**não vende**)
- [ ] Conectar instância WhatsApp + ativar robô
- [ ] Configurar **página/layout** do site
- [ ] Enviar **notificações** aos corretores

### 👑 Superadmin (foco: tudo)
- [ ] Administra todos; **ativa/desativa** admins e corretores
- [ ] **Sobe as tabelas de preço** (importador) — EXCLUSIVO
- [ ] **Financeiro dos corretores**: mensalidades (valor = **o valor do plano** do corretor), vencimentos, status pago/pendente
- [ ] **Recebe notificação de vencimento** de mensalidade
- [ ] **Vendas por corretor** + comissões
- [ ] Configura **SMTP**, **Evolution** e o **WhatsApp do botão flutuante** (suporte)
- [ ] **Treinar robô de teste** (espaço com prompt + LLM)
- [ ] Cotar (**não vende**)
- [ ] Dashboard/BI global

## Matriz de permissões (resumo)

| Recurso | Corretor | Admin | Superadmin |
|---|:--:|:--:|:--:|
| Cotar | ✅ | ✅ | ✅ |
| Vender (registrar venda) | ✅ | ❌ | ❌ |
| Kanban (próprios leads) | ✅ | equipe | todos |
| Gestão financeira dos clientes | ✅ (seus) | — | — |
| GED documentos dos clientes | ✅ (seus) | — | — |
| Conectar instância WhatsApp | ✅ | ✅ | ✅ |
| Ativar robô de WhatsApp | ✅ | ✅ | ✅ |
| Configurar página/layout | ❌ | ✅ | ✅ |
| Configurar SMTP / Evolution | ❌ | ❌ | ✅ |
| WhatsApp do botão flutuante | ❌ | ❌ | ✅ |
| Treinar robô (prompt+LLM) | ❌ | ❌ | ✅ |
| Subir tabelas de preço | ❌ | ❌ | ✅ |
| Criar/editar corretores | ❌ | ✅ | ✅ |
| Criar/editar admins | ❌ | ✅ | ✅ |
| Ativar/desativar admin | ❌ | ❌ | ✅ |
| Financeiro mensalidades dos corretores | ❌ | ❌ | ✅ |

## Landing Page pessoal (corretor e admin)
Cada **corretor** e cada **admin** tem uma **LP pública própria** que pode divulgar (link compartilhável).
- Configurável pelo dono: **dados pessoais**, **logo/foto**, **contatos** (telefone/WhatsApp), **e-mail**, **redes sociais** (Facebook, Instagram, etc.)
- **Formulário de contato** → gera um **lead no Kanban do dono** (corretor ou admin)
- **Cotação na LP**: o cliente pode cotar, **mas NÃO aparece o valor** → ao cotar, vira **lead no Kanban** do dono + **notificação de novo lead** (ferramenta de captação)
- URL pública por slug, ex.: `/seguros/p/{slug}` (slug do corretor/admin)
- Editor da LP fica no painel do próprio usuário (corretor e admin); corretor **não** configura o site global, mas configura **a própria LP**

## Recursos transversais
- **Notificações**: sino no painel + **WhatsApp** (Evolution) + **e-mail** (SMTP)
- **Robô de WhatsApp**: ativável por todos (cada um o seu); superadmin tem ambiente de **treino com prompt + LLM**
- **Financeiro** em 2 níveis: corretor (clientes finais) e superadmin (mensalidades dos corretores)

## Ordem de construção (cada item = 1 entrega/deploy)
1. Fundação: hierarquia `admin_id`, layouts separados por papel, menus por permissão
2. Usuários: listagem hierárquica (equipe por admin), editar/foto/ativar-desativar
3. GED de documentos dos clientes (corretor)
4. Financeiro do corretor (clientes finais)
5. Dashboard/BI com Recharts (admin/superadmin)
6. Financeiro do superadmin (mensalidades dos corretores + vencimentos + notificação) + vendas por corretor/comissões
7. Notificações (sino + WhatsApp + e-mail)
8. Robô de WhatsApp (ativar) + ambiente de treino (prompt+LLM) do superadmin
9. Configurações por papel (SMTP/Evolution/botão flutuante = superadmin) + importador restrito ao superadmin
10. **LP pessoal** (corretor/admin): editor + página pública + formulário de contato → lead
11. Polimento visual

## Onboarding / Teste / Assinatura (SaaS) — NÃO existe ainda
- **Auto-cadastro** de corretor (signup público / via LP) → cria conta em **teste de 5 dias** (status `trial`, com `trial_expira_em`).
- **Contagem regressiva** dos dias restantes no painel do corretor.
- **Jornada de compra**: durante/ao fim do teste, fluxo para **escolher um plano e assinar** → vira `ativo`.
- **Fim do teste sem comprar** → conta **suspensa/bloqueada** (login negado).
- Campos novos em `corretor`: `status` inclui `pendente`/`trial`; `trial_expira_em` (datetime); `plano_assinatura_id`.
- **Auto-cadastro precisa de APROVAÇÃO** antes: entra como `pendente` → admin/superadmin aprova → começa o teste de 5 dias (`trial`).
- **Planos de assinatura**: o **superadmin cadastra** os planos (nome + valor + ciclo). Nova tabela `plano_assinatura`. Corretor/admin escolhe um ao assinar; a mensalidade = valor desse plano.

## Financeiro das mensalidades (quem paga a plataforma)
- **Corretor individual (standalone)** → paga a plataforma **direto**.
- **Admin** → paga a plataforma (pelo plano dele). **A equipe do admin NÃO paga ninguém** — é responsabilidade do admin.
- **Inadimplência do admin** → se o admin não paga, **toda a equipe dele é suspensa** (bloqueio de acesso em cascata).
- Logo: as "entidades cobráveis" são **admins + corretores standalone**. Corretores de equipe não têm mensalidade própria.
- Status por entidade: pago / pendente / **suspenso**; vencimento; valor (= valor do plano).

## Robô de WhatsApp / IA
- Provedores suportados: **Claude (Anthropic)** e **OpenAI** — o **superadmin escolhe** qual usar.
- Superadmin tem ambiente de **treino/teste** com prompt + escolha de LLM.

## Documentos (GED) — 3 partes
- **Catálogo de documentos**: lista-mestre de tipos exigidos (RG, CPF, comprovante…). **GLOBAL** — definido pelo **superadmin**.
- **GED por cliente**: upload/baixar/excluir os documentos de cada cliente/lead.
- **Pendências**: por cliente, o que ainda falta do catálogo (checklist: enviado ✓ / pendente ⏳).

## Workspace (home do corretor)
- **Área de trabalho tudo-em-um**: o corretor vê o **Kanban**, pode **cotar** e acessa o **WhatsApp** num só lugar (cockpit). É a página inicial do corretor.

## LGPD
- **Política em texto** (estática) + **banner de consentimento de cookies** (ativo, com aceite salvo).

## Dúvidas em aberto
- (nenhuma — escopo 100% travado)
