require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const multer = require('multer');
const fs = require('fs');
const { importAlice } = require('./parseAlice');
const { sendEmail } = require('./mailer');
const { gerarCobranca } = require('./pagamentos');
const { gerarPdfProposta } = require('./pdfProposta');
const twilioModule = require('./twilio');

// Configuração da Evolution API (lida do .env — nunca hardcoded)
const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || '';
const EVOLUTION_INSTANCE = process.env.EVOLUTION_INSTANCE || 'corretor_uid123';
// 2ª instância (opcional) só para NOTIFICAÇÕES do sistema. Se não estiver conectada, usa a do chat.
const EVOLUTION_INSTANCE_NOTIF = process.env.EVOLUTION_INSTANCE_NOTIF || (EVOLUTION_INSTANCE + '_notif');
function instanciaPorCanal(canal) { return canal === 'notif' ? EVOLUTION_INSTANCE_NOTIF : EVOLUTION_INSTANCE; }
// Instância de CHAT do usuário: cada corretor conecta o PRÓPRIO número.
// Usa a instância já salva no corretor; se não tiver, gera uma e persiste.
// (o dono da conexão principal mantém 'corretor_uid123' via backfill.)
async function instanciaDoUsuario(user) {
  if (!user) return EVOLUTION_INSTANCE;
  // O superadmin opera a conexão principal da empresa (corretor_uid123), não uma instância nova.
  if (user.role === 'superadmin') return EVOLUTION_INSTANCE;
  const c = await prisma.corretor.findUnique({ where: { id: user.id } }).catch(() => null);
  if (c?.evolution_instance) return c.evolution_instance;
  const nome = 'corretor_' + String(user.id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
  await prisma.corretor.update({ where: { id: user.id }, data: { evolution_instance: nome } }).catch(() => {});
  return nome;
}
// Instância de chat conforme o canal: 'notif' = instância de notificações (compartilhada);
// 'chat' = a instância do próprio usuário autenticado.
async function instanciaChatDoUsuario(user, canal) {
  return canal === 'notif' ? EVOLUTION_INSTANCE_NOTIF : await instanciaDoUsuario(user);
}
// Dono (corretor_id) de uma instância — para carimbar as conversas que chegam por ela.
async function corretorDaInstancia(instance) {
  if (!instance) return null;
  const c = await prisma.corretor.findFirst({ where: { evolution_instance: instance }, select: { id: true } }).catch(() => null);
  return c?.id || null;
}
// Instância a usar para notificações: a de notif se estiver conectada, senão a do chat (instância única)
async function instanciaNotif() {
  try { const r = await fetch(`${EVOLUTION_API_URL}/instance/connectionState/${EVOLUTION_INSTANCE_NOTIF}`, { headers: EVO_HEADERS }); const j = await r.json().catch(() => null); const st = j?.instance?.state || j?.state; if (st === 'open') return EVOLUTION_INSTANCE_NOTIF; } catch (e) {}
  return EVOLUTION_INSTANCE;
}

const app = express();
const prisma = new PrismaClient();
const PORT = 3001;
const upload = multer({ dest: 'uploads/' });

// Blindagem: nunca derrubar o processo por um erro não tratado (ex.: multer, mídia)
process.on('uncaughtException', (e) => console.error('uncaughtException:', e?.message));
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e?.message));

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads')); // fotos de perfil dos corretores

// Rota do Widget - Redireciona requisições do widget para o robô de IA (rodando na porta 3000)
app.post('/api/widget/message', async (req, res) => {
  try {
    const fetch = require('node-fetch');
    const response = await fetch('http://localhost:3000/api/widget/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body)
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('Erro ao redirecionar para o bot:', err);
    res.status(500).json({ error: 'Serviço de IA indisponível' });
  }
});

// ====== Autenticação por token assinado (HMAC) + papéis ======
const AUTH_SECRET = process.env.AUTH_SECRET || 'crm-saude-secret-troque-em-producao-2026';

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  if (sig !== expected) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
}
async function carregarUsuario(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : h;
  const payload = verifyToken(token);
  if (!payload || !payload.id) return null;
  try { return await prisma.corretor.findUnique({ where: { id: payload.id } }); } catch { return null; }
}
async function requireAuth(req, res, next) {
  const user = await carregarUsuario(req);
  if (!user) return res.status(401).json({ error: 'Não autenticado' });
  req.user = user;
  next();
}
const isManager = (u) => !!u && (u.role === 'admin' || u.role === 'superadmin');
const isSuper = (u) => !!u && u.role === 'superadmin';

// IDs de corretores que o usuário pode ENXERGAR (superadmin = todos => null).
// Corretor: só ele. Admin (corretora): ele + a equipe dele.
async function corretoresVisiveis(user) {
  if (!user) return [];
  if (user.role === 'superadmin') return null; // null = sem restrição
  if (user.role === 'admin') {
    const team = await prisma.corretor.findMany({ where: { OR: [{ id: user.id }, { admin_id: user.id }] }, select: { id: true } });
    return team.map(c => c.id);
  }
  return [user.id];
}
// where para o campo corretor_id (ou outro nome) conforme o escopo do usuário
async function escopoWhere(user, campo = 'corretor_id') {
  const ids = await corretoresVisiveis(user);
  if (ids === null) return {};
  return { [campo]: { in: ids } };
}
function requireManager(req, res, next) {
  if (!isManager(req.user)) return res.status(403).json({ error: 'Sem permissão' });
  next();
}
function requireSuper(req, res, next) {
  if (!isSuper(req.user)) return res.status(403).json({ error: 'Apenas o superadmin.' });
  next();
}

// Rota para importar a planilha da Alice
app.post('/import/alice', requireAuth, requireSuper, upload.single('planilha'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    }
    console.log(`Planilha recebida: ${req.file.originalname}`);
    await importAlice(req.file.path);
    // Remove o arquivo temporário após sucesso
    fs.unlinkSync(req.file.path);
    res.json({ success: true, message: 'Planilha da Alice importada com sucesso para o banco de dados!' });
  } catch (err) {
    console.error('Erro na importação:', err);
    res.status(500).json({ error: 'Erro ao importar a planilha.', details: err.message });
  }
});

// Rotas do Cotador
app.get('/tabelas-faixas', async (req, res) => {
  try {
    const operadoras = await prisma.operadoras.findMany();
    const tabelas = await prisma.tabelas_preco.findMany();
    
    // Buscar SOMENTE as 10 faixas etárias oficias da ANS (IDs 1 a 10)
    let faixas = await prisma.faixas_etarias.findMany({ 
      where: { id: { in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] } },
      orderBy: { ordem: 'asc' } 
    });
    
    res.json({ operadoras, tabelas, faixas });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar dados básicos.' });
  }
});

// ====== Produtos (catálogo: operadoras -> tabelas -> matriz de preços) ======
// ====== Conferência & Importação do Catálogo (superadmin) ======
// Status de cada operadora: OK (planos+tabelas+precos) | Parcial | Sem dados
app.get('/catalogo/conferencia', requireAuth, requireManager, async (req, res) => {
  try {
    const [operadoras, cidades, planos, tabelas, precos, hospitais, labs] = await Promise.all([
      prisma.operadoras.findMany({ orderBy: { nome: 'asc' } }),
      prisma.cidades.findMany(),
      prisma.planos.findMany({ select: { operadora_id: true, id: true } }),
      prisma.tabelas_preco.findMany({ select: { operadora_id: true, id: true } }),
      prisma.precos.findMany({ select: { tabela_id: true } }),
      prisma.hospitais.findMany({ select: { operadora_id: true } }),
      prisma.laboratorios.findMany({ select: { operadora_id: true } }),
    ]);
    const cidadeNome = {}; cidades.forEach(c => { cidadeNome[c.id] = c.nome; });
    const tabPorOp = {}; tabelas.forEach(t => { (tabPorOp[t.operadora_id] = tabPorOp[t.operadora_id] || []).push(t.id); });
    const precoSet = new Set(precos.map(p => p.tabela_id));
    const cont = (arr, id) => arr.filter(x => x.operadora_id === id).length;
    const lista = operadoras.map(o => {
      const nPlanos = cont(planos, o.id);
      const nTabelas = cont(tabelas, o.id);
      const nPrecos = (tabPorOp[o.id] || []).filter(tid => precoSet.has(tid)).length; // tabelas com preço
      const nHospitais = cont(hospitais, o.id);
      const nLabs = cont(labs, o.id);
      const completo = nPlanos > 0 && nTabelas > 0 && nPrecos > 0;
      const vazio = nPlanos === 0 && nTabelas === 0 && nPrecos === 0;
      const status = completo ? 'ok' : (vazio ? 'sem_dados' : 'parcial');
      return { id: o.id, slug: o.slug, nome: o.nome, cidade_id: o.cidade_id, cidade: cidadeNome[o.cidade_id] || '—', nPlanos, nTabelas, nPrecos, nHospitais, nLabs, status };
    });
    res.json(lista);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro na conferência' }); }
});

// Resolve faixa_etaria por código ('00a18') ou por rótulo ('0 a 18' / '59 ou mais')
function resolveFaixaId(faixas, ref) {
  if (ref == null) return null;
  const s = String(ref).toLowerCase().trim();
  const porCod = faixas.find(f => (f.codigo || '').toLowerCase() === s);
  if (porCod) return porCod.id;
  const nums = (s.match(/\d+/g) || []).map(Number);
  if (nums.length) {
    const min = nums[0];
    if (/mais|\+|acima/.test(s)) { const f = faixas.find(x => x.idade_min === min || x.idade_min >= min); if (f) return f.id; }
    const max = nums.length > 1 ? nums[1] : min;
    const f = faixas.find(x => x.idade_min === min && x.idade_max === max) || faixas.find(x => min >= x.idade_min && max <= x.idade_max);
    if (f) return f.id;
  }
  return null;
}

// Importa preços a partir da lista flat (formato prices.json): upsert por slug, sem duplicar
async function importarPrecosFlat(registros, cidadeIdPadrao) {
  const faixas = await prisma.faixas_etarias.findMany();
  const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const log = { operadoras: 0, planos: 0, tabelas: 0, precos: 0, ignorados: 0 };
  const cacheOp = {}, cacheTab = {}, cachePl = {};
  const tabelasTocadas = new Set();

  for (const r of registros) {
    try {
      const opSlug = r.operadora_slug || slugify(r.operadora_nome);
      const cidadeId = r.cidade_id || cidadeIdPadrao || null;
      const opKey = opSlug + '|' + cidadeId;
      let op = cacheOp[opKey];
      if (!op) {
        op = await prisma.operadoras.findFirst({ where: { slug: opSlug, ...(cidadeId ? { cidade_id: cidadeId } : {}) } });
        if (!op) { op = await prisma.operadoras.create({ data: { slug: opSlug, nome: r.operadora_nome || opSlug, cidade_id: cidadeId } }); log.operadoras++; }
        cacheOp[opKey] = op;
      }
      const tabSlug = r.tabela_slug || slugify(r.tabela_nome);
      const tabKey = op.id + '|' + tabSlug;
      let tab = cacheTab[tabKey];
      if (!tab) {
        tab = await prisma.tabelas_preco.findFirst({ where: { operadora_id: op.id, slug: tabSlug } });
        if (!tab) { tab = await prisma.tabelas_preco.create({ data: { slug: tabSlug, nome: r.tabela_nome || tabSlug, operadora_id: op.id, categoria: r.categoria || 'saude' } }); log.tabelas++; }
        else if (r.categoria && tab.categoria !== r.categoria) { tab = await prisma.tabelas_preco.update({ where: { id: tab.id }, data: { categoria: r.categoria } }); }
        cacheTab[tabKey] = tab;
      }
      const plSlug = r.plano_slug || slugify(r.plano_nome);
      const plKey = op.id + '|' + plSlug;
      let pl = cachePl[plKey];
      if (!pl) {
        pl = await prisma.planos.findFirst({ where: { operadora_id: op.id, slug: plSlug } });
        if (!pl) {
          // casa por nome+acomodação (evita duplicar um plano já existente com slug diferente)
          const nrm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
          const cands = await prisma.planos.findMany({ where: { operadora_id: op.id } });
          pl = cands.find(x => nrm(x.nome) === nrm(r.plano_nome) && nrm(x.acomodacao) === nrm(r.acomodacao));
        }
        if (!pl) { pl = await prisma.planos.create({ data: { slug: plSlug, nome: r.plano_nome || plSlug, operadora_id: op.id, acomodacao: r.acomodacao || null, ativo: true, updated_at: new Date() } }); log.planos++; }
        cachePl[plKey] = pl;
      }
      const faixaId = resolveFaixaId(faixas, r.faixa_codigo ?? r.faixa);
      const preco = Number(r.preco);
      if (!faixaId || isNaN(preco)) { log.ignorados++; continue; }
      // snapshot: na primeira vez que toca a tabela, limpa os preços antigos dela
      if (!tabelasTocadas.has(tab.id)) { await prisma.precos.deleteMany({ where: { tabela_id: tab.id } }); tabelasTocadas.add(tab.id); }
      await prisma.precos.create({ data: { tabela_id: tab.id, plano_id: pl.id, faixa_id: faixaId, preco } });
      log.precos++;
    } catch (e) { log.ignorados++; }
  }
  return log;
}

// Importar via JSON (formato prices.json: { precos: [...] } ou array direto)
app.post('/catalogo/importar/json', requireAuth, requireSuper, async (req, res) => {
  try {
    const body = req.body;
    const registros = Array.isArray(body) ? body : (Array.isArray(body.precos) ? body.precos : null);
    if (!registros) return res.status(400).json({ error: 'JSON inválido: esperado array de preços ou { precos: [...] }' });
    const log = await importarPrecosFlat(registros, body.cidade_id || null);
    res.json({ ok: true, ...log });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao importar JSON' }); }
});

// Importar via CSV (matriz faixa × plano). Form: file + operadora_slug/nome + cidade_id + tabela_nome
app.post('/catalogo/importar/csv', requireAuth, requireSuper, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie um arquivo CSV.' });
    const texto = fs.readFileSync(req.file.path, 'utf8');
    try { fs.unlinkSync(req.file.path); } catch {}
    const linhas = texto.split(/\r?\n/).filter(l => l.trim());
    // parse CSV simples respeitando aspas
    const parseLinha = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
    // detecta a linha de cabeçalho (a que tem 1ª célula vazia e várias colunas)
    let hIdx = linhas.findIndex(l => { const c = parseLinha(l); return c[0] === '' && c.length > 2; });
    if (hIdx < 0) hIdx = 0;
    const tabelaNome = req.body.tabela_nome || (hIdx > 0 ? parseLinha(linhas[0])[0] : 'Tabela importada');
    const planosNomes = parseLinha(linhas[hIdx]).slice(1).filter(Boolean);
    const num = (s) => { const v = String(s || '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''); return v ? parseFloat(v) : NaN; };
    const registros = [];
    for (let i = hIdx + 1; i < linhas.length; i++) {
      const cels = parseLinha(linhas[i]);
      const faixa = cels[0]; if (!faixa) continue;
      planosNomes.forEach((pn, j) => {
        const preco = num(cels[j + 1]);
        if (!isNaN(preco)) registros.push({ operadora_slug: req.body.operadora_slug, operadora_nome: req.body.operadora_nome, cidade_id: req.body.cidade_id ? parseInt(req.body.cidade_id) : null, tabela_nome: tabelaNome, plano_nome: pn, faixa, preco });
      });
    }
    if (!registros.length) return res.status(400).json({ error: 'Nenhum preço reconhecido no CSV.' });
    const log = await importarPrecosFlat(registros, req.body.cidade_id ? parseInt(req.body.cidade_id) : null);
    res.json({ ok: true, tabela: tabelaNome, planos: planosNomes.length, ...log });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao importar CSV' }); }
});

// ---- Parser CSV genérico (respeita aspas) ----
function parseCsv(texto) {
  const linhas = texto.split(/\r?\n/).filter(l => l.trim());
  const parseLinha = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  if (!linhas.length) return { header: [], rows: [] };
  return { header: parseLinha(linhas[0]).map(h => h.toLowerCase()), rows: linhas.slice(1).map(parseLinha) };
}
const acharCol = (header, nomes) => { for (const n of nomes) { const i = header.findIndex(h => h.includes(n)); if (i >= 0) return i; } return -1; };
const slugify2 = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function resolveOperadora(operadora_slug, operadora_nome, cidade_id) {
  const slug = operadora_slug || slugify2(operadora_nome);
  let op = await prisma.operadoras.findFirst({ where: { slug, ...(cidade_id ? { cidade_id } : {}) } });
  if (!op) op = await prisma.operadoras.create({ data: { slug, nome: operadora_nome || slug, cidade_id: cidade_id || null } });
  return op;
}

// Importar PLANOS via CSV (colunas: nome/plano, acomodacao, abrangencia, segmento, linha, reembolso)
app.post('/catalogo/importar/planos', requireAuth, requireSuper, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie um CSV.' });
    const texto = fs.readFileSync(req.file.path, 'utf8'); try { fs.unlinkSync(req.file.path); } catch {}
    const { header, rows } = parseCsv(texto);
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const ci = { nome: acharCol(header, ['plano', 'nome']), acomod: acharCol(header, ['acomod']), abr: acharCol(header, ['abrang']), seg: acharCol(header, ['segment']), linha: acharCol(header, ['linha']), reemb: acharCol(header, ['reembol']) };
    let novos = 0, atualizados = 0;
    for (const r of rows) {
      const nome = (r[ci.nome] || '').trim(); if (!nome) continue;
      const slug = slugify2(nome);
      const data = { nome, acomodacao: ci.acomod >= 0 ? r[ci.acomod] : null, abrangencia: ci.abr >= 0 ? r[ci.abr] : null, segmento: ci.seg >= 0 ? r[ci.seg] : null, linha: ci.linha >= 0 ? r[ci.linha] : null, reembolso: ci.reemb >= 0 ? r[ci.reemb] : null };
      const ex = await prisma.planos.findFirst({ where: { operadora_id: op.id, slug } });
      if (ex) { await prisma.planos.update({ where: { id: ex.id }, data }); atualizados++; }
      else { await prisma.planos.create({ data: { ...data, slug, operadora_id: op.id, ativo: true, updated_at: new Date() } }); novos++; }
    }
    res.json({ ok: true, operadora: op.nome, novos, atualizados });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao importar planos' }); }
});

// Importar REDE via CSV (colunas: nome/hospital, cidade, bairro, regiao). tipo: hospital | laboratorio
app.post('/catalogo/importar/rede', requireAuth, requireSuper, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie um CSV.' });
    const texto = fs.readFileSync(req.file.path, 'utf8'); try { fs.unlinkSync(req.file.path); } catch {}
    const { header, rows } = parseCsv(texto);
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const eHosp = (req.body.tipo || 'hospital') !== 'laboratorio';
    const ci = { nome: acharCol(header, ['hospital', 'laborat', 'clinic', 'nome']), cidade: acharCol(header, ['cidade', 'municip']), bairro: acharCol(header, ['bairro']), regiao: acharCol(header, ['regi']) };
    let inseridos = 0;
    for (const r of rows) {
      const nome = (r[ci.nome] || '').trim(); if (!nome) continue;
      const nn = slugify2(nome);
      if (eHosp) {
        const ex = await prisma.hospitais.findFirst({ where: { operadora_id: op.id, nome_normalizado: nn } });
        if (!ex) { await prisma.hospitais.create({ data: { nome, nome_normalizado: nn, cidade: ci.cidade >= 0 ? r[ci.cidade] : null, bairro: ci.bairro >= 0 ? r[ci.bairro] : null, regiao: ci.regiao >= 0 ? r[ci.regiao] : null, operadora_id: op.id } }); inseridos++; }
      } else {
        const ex = await prisma.laboratorios.findFirst({ where: { operadora_id: op.id, nome_normalizado: nn } });
        if (!ex) { await prisma.laboratorios.create({ data: { nome, nome_normalizado: nn, cidade: ci.cidade >= 0 ? r[ci.cidade] : null, operadora_id: op.id } }); inseridos++; }
      }
    }
    res.json({ ok: true, operadora: op.nome, tipo: eHosp ? 'hospitais' : 'laboratorios', inseridos });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao importar rede' }); }
});

// Importar MAIS INFORMAÇÕES (texto/markdown) de uma operadora
app.post('/catalogo/importar/info', requireAuth, requireSuper, async (req, res) => {
  try {
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const conteudo = req.body.conteudo || '';
    if (req.body.resumo !== undefined) await prisma.operadoras.update({ where: { id: op.id }, data: { resumo: req.body.resumo || null } }).catch(() => {});
    const ex = await prisma.operadoras_info.findFirst({ where: { operadora_id: op.id } });
    if (ex) await prisma.operadoras_info.update({ where: { id: ex.id }, data: { conteudo_md: conteudo, titulo: req.body.titulo || ex.titulo, updated_at: new Date() } });
    else await prisma.operadoras_info.create({ data: { operadora_id: op.id, conteudo_md: conteudo, titulo: req.body.titulo || ('Mais Informações — ' + op.nome), updated_at: new Date() } });
    res.json({ ok: true, operadora: op.nome });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao importar informações' }); }
});

// Importar PREÇOS de um PDF "Tabela de Valores". Dois modos:
//  - PREVIEW (dry_run=1 ou sem 'planos'): devolve as tabelas/faixas extraídas pra conferir e nomear as colunas.
//  - IMPORTAR: recebe 'planos' = [{nome, acomodacao}] (1 por coluna) e grava os preços.
app.post('/catalogo/importar/pdf-precos', requireAuth, requireSuper, upload.single('arquivo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie o arquivo de preços (PDF, CSV ou XLSX).' });
    const buf = fs.readFileSync(req.file.path); try { fs.unlinkSync(req.file.path); } catch {}
    const nomeArq = req.file.originalname || '';
    const ehGrade = /\.(csv|xlsx?)$/i.test(nomeArq);
    let parsed;
    if (ehGrade) { const { parsePrecosGrid } = require('./gridPrecos'); parsed = parsePrecosGrid(buf, nomeArq); }
    else { const { parsePrecosPdf } = require('./pdfPrecos'); parsed = await parsePrecosPdf(buf); }
    if (!parsed.tabelas.length) return res.status(422).json({ error: 'Não reconheci tabelas de preço neste arquivo.' });

    let planos = []; try { planos = JSON.parse(req.body.planos || '[]'); } catch {}
    // Modo PREVIEW: devolve o que foi extraído (pra tela mostrar e o usuário nomear/corrigir as colunas)
    if (req.body.dry_run === '1' || !planos.length) {
      return res.json({ preview: true, num_tabelas: parsed.num_tabelas, num_colunas: parsed.tabelas[0]?.num_colunas || 0, planos_detectados: parsed.planos_detectados, tabelas: parsed.tabelas });
    }

    // Modo IMPORTAR
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    // SUBSTITUIR: limpa as tabelas/preços antigos da operadora (evita duplicar). Planos são preservados (rede depende deles).
    const opAlvo = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const oldTabs = await prisma.tabelas_preco.findMany({ where: { operadora_id: opAlvo.id }, select: { id: true } });
    await prisma.precos.deleteMany({ where: { tabela_id: { in: oldTabs.map(t => t.id) } } });
    await prisma.tabelas_preco.deleteMany({ where: { operadora_id: opAlvo.id } });
    const registros = [];
    for (const t of parsed.tabelas) {
      for (const f of t.faixas) {
        planos.forEach((p, j) => {
          const preco = f.valores[j];
          if (preco == null || isNaN(preco)) return;
          registros.push({
            operadora_slug: req.body.operadora_slug, operadora_nome: req.body.operadora_nome, cidade_id: cidadeId,
            tabela_nome: t.nome, plano_nome: p.nome, plano_slug: slugify(`${p.nome}-${p.acomodacao || ''}`),
            acomodacao: p.acomodacao || null, faixa: f.faixa, preco, categoria: req.body.categoria || 'saude',
          });
        });
      }
    }
    if (!registros.length) return res.status(400).json({ error: 'Nenhum preço reconhecido para importar.' });
    const log = await importarPrecosFlat(registros, cidadeId);
    res.json({ ok: true, tabelas: parsed.num_tabelas, ...log });
  } catch (e) { console.error('pdf-precos:', e.message); res.status(500).json({ error: 'Erro ao processar o PDF: ' + e.message }); }
});

// Importar REDE de um PDF "Rede Credenciada". Preview (sem 'planos') ou importar.
app.post('/catalogo/importar/pdf-rede', requireAuth, requireSuper, upload.single('arquivo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie o PDF de rede.' });
    const { parseRedePdf } = require('./pdfRede');
    const buf = fs.readFileSync(req.file.path); try { fs.unlinkSync(req.file.path); } catch {}
    const parsed = await parseRedePdf(buf);
    if (!parsed.num_hospitais && !parsed.num_laboratorios) return res.status(422).json({ error: 'Não reconheci hospitais/laboratórios neste PDF.' });

    let planos = []; try { planos = JSON.parse(req.body.planos || '[]'); } catch {}
    const numCols = Math.max(0, ...parsed.hospitais.map(h => h.cobertura.length), ...parsed.laboratorios.map(l => l.cobertura.length));
    if (req.body.dry_run === '1' || !planos.length) {
      return res.json({ preview: true, num_colunas: numCols, num_hospitais: parsed.num_hospitais, num_laboratorios: parsed.num_laboratorios,
        hospitais: parsed.hospitais.slice(0, 40), laboratorios: parsed.laboratorios.slice(0, 30) });
    }

    // IMPORTAR (re-import limpo da operadora)
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const planoIds = [];
    for (const pm of planos) {
      const ex = await prisma.planos.findFirst({ where: { operadora_id: op.id, slug: slug(`${pm.nome}-${pm.acomodacao || ''}`) } })
        || await prisma.planos.findFirst({ where: { operadora_id: op.id, nome: pm.nome } });
      planoIds.push(ex ? ex.id : null);
    }
    // limpa rede antiga da operadora
    const oldH = await prisma.hospitais.findMany({ where: { operadora_id: op.id }, select: { id: true } });
    await prisma.plano_hospitais.deleteMany({ where: { hospital_id: { in: oldH.map(h => h.id) } } });
    await prisma.hospitais.deleteMany({ where: { operadora_id: op.id } });
    const oldL = await prisma.laboratorios.findMany({ where: { operadora_id: op.id }, select: { id: true } });
    await prisma.plano_laboratorios.deleteMany({ where: { laboratorio_id: { in: oldL.map(l => l.id) } } });
    await prisma.laboratorios.deleteMany({ where: { operadora_id: op.id } });

    let nH = 0, nL = 0, nVinc = 0;
    for (const h of parsed.hospitais) {
      if (!h.nome) continue;
      const hosp = await prisma.hospitais.create({ data: { nome: h.nome, nome_normalizado: slug(h.nome), cidade: h.cidade || null, regiao: h.regiao || null, operadora_id: op.id } });
      nH++;
      h.cobertura.forEach((cel, j) => { if (cel && cel !== '-' && planoIds[j]) { prisma.plano_hospitais.create({ data: { plano_id: planoIds[j], hospital_id: hosp.id, cobertura: cel } }).then(() => {}).catch(() => {}); nVinc++; } });
    }
    for (const l of parsed.laboratorios) {
      if (!l.nome) continue;
      const lab = await prisma.laboratorios.create({ data: { nome: l.nome, nome_normalizado: slug(l.nome), cidade: l.cidade || null, operadora_id: op.id } }).catch(() => null);
      nL++;
      if (lab && Array.isArray(l.cobertura)) {
        l.cobertura.forEach((cel, j) => { if (cel && cel !== '-' && planoIds[j]) { prisma.plano_laboratorios.create({ data: { plano_id: planoIds[j], laboratorio_id: lab.id, cobertura: cel } }).then(() => {}).catch(() => {}); nVinc++; } });
      }
    }
    res.json({ ok: true, operadora: op.nome, hospitais: nH, laboratorios: nL, vinculos: nVinc });
  } catch (e) { console.error('pdf-rede:', e.message); res.status(500).json({ error: 'Erro ao processar o PDF de rede: ' + e.message }); }
});

// Importar MAIS INFORMAÇÕES de um PDF (texto) -> conteudo_md
app.post('/catalogo/importar/pdf-info', requireAuth, requireSuper, upload.single('arquivo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Envie o arquivo de informações (PDF, MD ou TXT).' });
    const buf = fs.readFileSync(req.file.path); try { fs.unlinkSync(req.file.path); } catch {}
    const nomeArq = req.file.originalname || '';
    let bruto;
    if (/\.(md|txt)$/i.test(nomeArq)) {
      // MD/TXT: usa o conteúdo direto (remove frontmatter YAML e nota de conversão)
      bruto = buf.toString('utf8').replace(/^﻿/, '').replace(/^---[\s\S]*?---\s*/, '').replace(/^> Documento convertido[\s\S]*?\n\n/, '');
    } else {
      const pdf = require('pdf-parse');
      bruto = (await pdf(buf)).text;
    }
    // MD/TXT: preserva a formatação (parágrafos). PDF: remove rodapé repetido e linhas em branco.
    const texto = /\.(md|txt)$/i.test(nomeArq)
      ? bruto.trim()
      : bruto.split(/\r?\n/).map(l => l.trim())
          .filter(l => l && !/^Informativo Referencial/i.test(l) && !/corrigir eventuais erros/i.test(l))
          .join('\n');
    if (req.body.dry_run === '1') return res.json({ preview: true, caracteres: texto.length, inicio: texto.slice(0, 600) });
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const categoria = (req.body.categoria || 'saude').toLowerCase();
    const titulo = `Mais Informações — ${op.nome}${categoria === 'dental' ? ' (Dental)' : ''}`;
    const ex = await prisma.operadoras_info.findFirst({ where: { operadora_id: op.id, categoria } });
    if (ex) await prisma.operadoras_info.update({ where: { id: ex.id }, data: { conteudo_md: texto, titulo, updated_at: new Date() } });
    else await prisma.operadoras_info.create({ data: { operadora_id: op.id, conteudo_md: texto, titulo, categoria, updated_at: new Date() } });
    res.json({ ok: true, operadora: op.nome, categoria, caracteres: texto.length });
  } catch (e) { console.error('pdf-info:', e.message); res.status(500).json({ error: 'Erro ao processar o PDF de informações: ' + e.message }); }
});

// Tabelas de uma operadora (para gerenciar/excluir) — com nº de preços e categoria
app.get('/catalogo/operadoras/:id/tabelas', requireAuth, requireManager, async (req, res) => {
  try {
    const opId = parseInt(req.params.id);
    const [tabs, precos] = await Promise.all([
      prisma.tabelas_preco.findMany({ where: { operadora_id: opId }, orderBy: { nome: 'asc' } }),
      prisma.precos.findMany({ where: { tabela: { operadora_id: opId } }, select: { tabela_id: true } }).catch(() => null),
    ]);
    let cont = {};
    if (precos) precos.forEach(p => { cont[p.tabela_id] = (cont[p.tabela_id] || 0) + 1; });
    else { // fallback se a relação 'tabela' não existir no schema
      const all = await prisma.precos.findMany({ where: { tabela_id: { in: tabs.map(t => t.id) } }, select: { tabela_id: true } });
      all.forEach(p => { cont[p.tabela_id] = (cont[p.tabela_id] || 0) + 1; });
    }
    res.json(tabs.map(t => ({ id: t.id, nome: t.nome, categoria: t.categoria || 'saude', nPrecos: cont[t.id] || 0 })));
  } catch (e) { console.error('list-tabelas:', e.message); res.status(500).json({ error: 'Erro ao listar tabelas' }); }
});

// Excluir tabelas (individual ou em massa) — apaga os preços e a tabela
app.post('/catalogo/tabelas/excluir', requireAuth, requireSuper, async (req, res) => {
  try {
    const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Boolean);
    if (!ids.length) return res.status(400).json({ error: 'Informe as tabelas a excluir.' });
    await prisma.precos.deleteMany({ where: { tabela_id: { in: ids } } });
    const del = await prisma.tabelas_preco.deleteMany({ where: { id: { in: ids } } });
    res.json({ ok: true, excluidas: del.count });
  } catch (e) { console.error('del-tabelas:', e.message); res.status(500).json({ error: 'Erro ao excluir tabelas' }); }
});

// Cidades que têm catálogo (com nº de operadoras)
app.get('/produtos/cidades', async (req, res) => {
  try {
    const [cidades, operadoras] = await Promise.all([
      prisma.cidades.findMany({ orderBy: { nome: 'asc' } }),
      prisma.operadoras.findMany({ select: { cidade_id: true } }),
    ]);
    const cont = (id) => operadoras.filter(o => o.cidade_id === id).length;
    const lista = cidades
      .map(c => ({ id: c.id, slug: c.slug, nome: c.nome, uf: c.uf, nOperadoras: cont(c.id) }))
      .filter(c => c.nOperadoras > 0)
      .sort((a, b) => b.nOperadoras - a.nOperadoras);
    res.json(lista);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar cidades' }); }
});

app.get('/produtos/operadoras', async (req, res) => {
  try {
    const cidadeId = req.query.cidade_id ? parseInt(req.query.cidade_id) : null;
    const whereOp = cidadeId ? { cidade_id: cidadeId } : {};
    const [operadoras, planos, tabelas, hospitais, labs] = await Promise.all([
      prisma.operadoras.findMany({ where: whereOp, orderBy: { nome: 'asc' } }),
      prisma.planos.findMany({ select: { operadora_id: true } }),
      prisma.tabelas_preco.findMany({ select: { operadora_id: true } }),
      prisma.hospitais.findMany({ select: { operadora_id: true } }),
      prisma.laboratorios.findMany({ select: { operadora_id: true } }),
    ]);
    const cont = (arr, id) => arr.filter(x => x.operadora_id === id).length;
    const lista = operadoras.map(o => ({
      id: o.id, slug: o.slug, nome: o.nome, abrangencia: o.abrangencia,
      tipo_contratacao: o.tipo_contratacao, modalidades: o.modalidades,
      nPlanos: cont(planos, o.id), nTabelas: cont(tabelas, o.id), nHospitais: cont(hospitais, o.id), nLabs: cont(labs, o.id),
    }));
    res.json(lista);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar operadoras' }); }
});

// Tabelas de uma operadora
app.get('/produtos/operadoras/:id/tabelas', async (req, res) => {
  try {
    const tabelas = await prisma.tabelas_preco.findMany({ where: { operadora_id: parseInt(req.params.id) }, orderBy: { nome: 'asc' } });
    res.json(tabelas);
  } catch (e) { res.status(500).json({ error: 'Erro ao listar tabelas' }); }
});

// Planos de uma operadora
app.get('/produtos/operadoras/:id/planos', async (req, res) => {
  try {
    const planos = await prisma.planos.findMany({ where: { operadora_id: parseInt(req.params.id) }, orderBy: { nome: 'asc' } });
    res.json(planos.map(p => ({ id: p.id, nome: p.nome, acomodacao: p.acomodacao, abrangencia: p.abrangencia, segmento: p.segmento, linha: p.linha, reembolso: p.reembolso, tem_coparticipacao: p.tem_coparticipacao })));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar planos' }); }
});

// Rede credenciada (hospitais + laboratórios) de uma operadora, com os planos que atendem cada hospital
app.get('/produtos/operadoras/:id/rede', async (req, res) => {
  try {
    const opId = parseInt(req.params.id);
    const [op, hospitais, laboratorios, planos] = await Promise.all([
      prisma.operadoras.findUnique({ where: { id: opId }, select: { rede_link_dental: true } }),
      prisma.hospitais.findMany({ where: { operadora_id: opId }, orderBy: { nome: 'asc' }, take: 1000, include: { plano_hospitais: true } }),
      prisma.laboratorios.findMany({ where: { operadora_id: opId }, orderBy: { nome: 'asc' }, take: 1000, include: { plano_laboratorios: true } }),
      prisma.planos.findMany({ where: { operadora_id: opId }, select: { id: true, nome: true } }),
    ]);
    const planoNome = {}; planos.forEach(p => { planoNome[p.id] = p.nome; });
    res.json({
      rede_link_dental: op?.rede_link_dental || null,
      hospitais: hospitais.map(h => ({
        id: h.id, nome: h.nome, cidade: h.cidade, bairro: h.bairro, regiao: h.regiao,
        planos: (h.plano_hospitais || []).map(ph => planoNome[ph.plano_id]).filter(Boolean),
      })),
      laboratorios: laboratorios.map(l => ({
        id: l.id, nome: l.nome, cidade: l.cidade,
        planos: (l.plano_laboratorios || []).map(pl => planoNome[pl.plano_id]).filter(Boolean),
      })),
    });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar rede' }); }
});

// Define o LINK externo da rede credenciada do Dental de uma operadora
app.post('/catalogo/rede-link-dental', requireAuth, requireSuper, async (req, res) => {
  try {
    const cidadeId = req.body.cidade_id ? parseInt(req.body.cidade_id) : null;
    const op = await resolveOperadora(req.body.operadora_slug, req.body.operadora_nome, cidadeId);
    const link = (req.body.link || '').trim() || null;
    await prisma.operadoras.update({ where: { id: op.id }, data: { rede_link_dental: link } });
    res.json({ ok: true, operadora: op.nome, rede_link_dental: link });
  } catch (e) { console.error('rede-link-dental:', e.message); res.status(500).json({ error: 'Erro ao salvar o link: ' + e.message }); }
});

// Busca por HOSPITAL ou LABORATÓRIO → quais operadoras atendem (agrupado por nome)
app.get('/produtos/rede/buscar', async (req, res) => {
  try {
    const tipo = req.query.tipo === 'laboratorio' ? 'laboratorios' : 'hospitais';
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json([]);
    const cidadeId = req.query.cidade_id ? parseInt(req.query.cidade_id) : null;
    const slug = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    let registros = await prisma[tipo].findMany({ where: { nome_normalizado: { contains: slug } }, take: 1500 });
    if (!registros.length) { const ql = q.toLowerCase(); registros = (await prisma[tipo].findMany({ take: 3000 })).filter(r => (r.nome || '').toLowerCase().includes(ql)); }
    const opIds = [...new Set(registros.map(r => r.operadora_id))];
    let operadoras = await prisma.operadoras.findMany({ where: { id: { in: opIds } } });
    if (cidadeId) operadoras = operadoras.filter(o => o.cidade_id === cidadeId);
    const opById = {}; operadoras.forEach(o => { opById[o.id] = o; });
    const groups = {};
    for (const r of registros) {
      const op = opById[r.operadora_id]; if (!op) continue;
      const key = (r.nome || '').toLowerCase().replace(/\s+/g, ' ').trim();
      const g = groups[key] || (groups[key] = { nome: r.nome, cidades: new Set(), operadoras: {} });
      if (r.cidade) g.cidades.add(r.cidade);
      g.operadoras[op.id] = { id: op.id, nome: op.nome, slug: op.slug };
    }
    const out = Object.values(groups)
      .map(g => ({ nome: g.nome, cidades: [...g.cidades], operadoras: Object.values(g.operadoras) }))
      .sort((a, b) => b.operadoras.length - a.operadoras.length)
      .slice(0, 60);
    res.json(out);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro na busca da rede' }); }
});

// Mais informações de uma operadora
app.get('/produtos/operadoras/:id/info', async (req, res) => {
  try {
    const opId = parseInt(req.params.id);
    const categoria = (req.query.categoria || 'saude').toString().toLowerCase();
    const op = await prisma.operadoras.findUnique({ where: { id: opId } });
    // info da categoria pedida; se não houver, cai para a de saúde (compatibilidade)
    let info = await prisma.operadoras_info.findFirst({ where: { operadora_id: opId, categoria } });
    if (!info && categoria !== 'saude') info = await prisma.operadoras_info.findFirst({ where: { operadora_id: opId, OR: [{ categoria: 'saude' }, { categoria: null }] } });
    if (!info) info = await prisma.operadoras_info.findFirst({ where: { operadora_id: opId } });
    let diferenciais = [];
    try { diferenciais = op?.diferenciais ? JSON.parse(op.diferenciais) : []; } catch {}
    res.json({
      nome: op?.nome, abrangencia: op?.abrangencia, tipo_contratacao: op?.tipo_contratacao,
      resumo: op?.resumo || '', diferenciais, conteudo: info?.conteudo_md || '',
    });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao buscar informações' }); }
});

// Matriz de preços de uma tabela: faixas (linhas) x planos (colunas)
app.get('/produtos/tabelas/:id/matriz', async (req, res) => {
  try {
    const tabelaId = parseInt(req.params.id);
    const tabela = await prisma.tabelas_preco.findUnique({ where: { id: tabelaId } });
    const precos = await prisma.precos.findMany({ where: { tabela_id: tabelaId } });
    const planoIds = [...new Set(precos.map(p => p.plano_id))];
    const [planos, faixas] = await Promise.all([
      prisma.planos.findMany({ where: { id: { in: planoIds } } }),
      prisma.faixas_etarias.findMany({ where: { id: { in: [1,2,3,4,5,6,7,8,9,10] } }, orderBy: { ordem: 'asc' } }),
    ]);
    // matriz[plano_id][faixa_id] = preco
    const matriz = {};
    for (const p of precos) {
      if (!matriz[p.plano_id]) matriz[p.plano_id] = {};
      matriz[p.plano_id][p.faixa_id] = p.preco;
    }
    res.json({ tabela, planos: planos.sort((a,b)=> (a.nome||'').localeCompare(b.nome||'')), faixas, matriz });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao montar a matriz' }); }
});

app.post('/cotacao', async (req, res) => {
  try {
    const { vidas, filtros } = req.body;
    
    // Calculo do total de vidas
    let totalVidas = 0;
    for (const v of Object.values(vidas)) {
      totalVidas += Number(v) || 0;
    }

    if (totalVidas === 0) {
      return res.status(400).json({ error: 'Nenhuma vida informada.' });
    }

    // Filtros
    const fAcomodacao = (filtros?.acomodacao || '').toLowerCase();
    const fCoparticipacao = (filtros?.coparticipacao || '').toLowerCase();
    const fModalidade = (filtros?.modalidade || 'pme').toLowerCase();
    const fOperadoras = Array.isArray(filtros?.operadoras) ? filtros.operadoras : [];
    const fCidadeId = filtros?.cidade_id ? parseInt(filtros.cidade_id) : null;
    const fCategoria = (filtros?.categoria || 'saude').toLowerCase(); // saude | dental

    // Restringe à cidade selecionada (evita misturar operadoras de cidades diferentes)
    let opsCidade = null;
    if (fCidadeId) {
      const ops = await prisma.operadoras.findMany({ where: { cidade_id: fCidadeId }, select: { id: true } });
      opsCidade = new Set(ops.map(o => o.id));
    }

    // Buscar todas as tabelas (poderíamos otimizar filtrando direto no Prisma)
    let tabelasDb = await prisma.tabelas_preco.findMany();
    if (opsCidade) tabelasDb = tabelasDb.filter(t => opsCidade.has(t.operadora_id));

    // Aplicar filtros de tabela em memória (vidas mínimas/máximas, MEI, coparticipacao)
    tabelasDb = tabelasDb.filter(t => {
      // Categoria (saude | dental)
      if ((t.categoria || 'saude').toLowerCase() !== fCategoria) return false;
      // Vidas Min/Max
      if (t.vidas_min != null && totalVidas < t.vidas_min) return false;
      if (t.vidas_max != null && totalVidas > t.vidas_max) return false;
      
      // Modalidade / Contratação (PF / PME / Adesão)
      const tipoContratacao = (t.tipo_empresa || t.tipo_adesao || '').toLowerCase();
      const isPf = tipoContratacao.startsWith('pf') || tipoContratacao.includes('fisica') || tipoContratacao.includes('física');
      const isAdesao = tipoContratacao.includes('ades');
      if (fModalidade === 'pme') {
        // PME exclui PF e Adesão
        if (isPf || isAdesao) return false;
      } else if (fModalidade === 'pf') {
        if (!isPf) return false;
      } else if (fModalidade === 'adesao') {
        if (!isAdesao) return false;
      }

      // Coparticipacao
      if (fCoparticipacao) {
        const copart = (t.coparticipacao || '').toLowerCase().trim();
        if (fCoparticipacao === 'com') {
          if (copart === '' || copart === 'sem' || copart === 'sem coparticipacao') return false;
        } else if (fCoparticipacao === 'sem') {
          if (copart !== '' && copart !== 'sem' && copart !== 'sem coparticipacao') return false;
        }
      }

      // Filtro de MEI
      if (filtros?.mei) {
        if (t.tipo_empresa !== 'mei' && (t.tipo_adesao || '').toLowerCase() !== 'mei') return false;
      }

      return true;
    });

    if (tabelasDb.length === 0) {
      return res.json([]);
    }

    const tabelasIds = tabelasDb.map(t => t.id);

    // Buscar todos os preços dessas tabelas
    const precosDb = await prisma.precos.findMany({
      where: { tabela_id: { in: tabelasIds } }
    });

    // Buscar planos
    const planoIds = [...new Set(precosDb.map(p => p.plano_id))];
    let planosDb = await prisma.planos.findMany({
      where: { id: { in: planoIds } },
      include: { plano_hospitais: true } // para exibir "X Hospitais na Rede"
    });

    // Aplicar filtros de Plano (Acomodação, Abrangência)
    planosDb = planosDb.filter(p => {
      if (fAcomodacao) {
        const a = (p.acomodacao || '').toLowerCase().trim();
        // Normalização simplificada
        const isApto = a === 'apartamento' || a === 'quarto' || a === 'quarto individual';
        const isEnf = a === 'enfermaria' || a === 'quarto coletivo';
        
        if (fAcomodacao === 'apartamento' && !isApto) return false;
        if (fAcomodacao === 'enfermaria' && !isEnf) return false;
      }
      
      if (filtros?.abrangencia) {
        const abr = (p.abrangencia || '').toLowerCase().trim();
        if (filtros.abrangencia === 'nacional' && abr !== 'nacional') return false;
        if (filtros.abrangencia === 'regional' && abr === 'nacional') return false;
      }
      
      return true;
    });

    const planosValidosIds = new Set(planosDb.map(p => p.id));

    // Buscar operadoras
    const operadoraIds = [...new Set(planosDb.map(p => p.operadora_id).filter(id => id != null))];
    let operadorasDb = await prisma.operadoras.findMany({
      where: { id: { in: operadoraIds } }
    });

    // Filtro de Operadora selecionada pelo usuário
    if (fOperadoras.length > 0) {
      operadorasDb = operadorasDb.filter(o => fOperadoras.includes(o.id.toString()));
    }

    const operadorasValidasIds = new Set(operadorasDb.map(o => o.id));

    // Refiltrar planos para manter apenas os de operadoras válidas
    planosDb = planosDb.filter(p => operadorasValidasIds.has(p.operadora_id));

    // Filtro por HOSPITAL / LABORATÓRIO de preferência: restringe aos PLANOS que
    // realmente atendem aquele prestador (via plano_hospitais / plano_laboratorios),
    // e não à operadora inteira. Assim "Albert Einstein" só traz os planos que o cobrem.
    const planosComRede = async (termo, prestadorModelo, vinculoModelo, vinculoCampo) => {
      termo = (termo || '').trim(); if (!termo) return null;
      const slug = slugify2(termo);
      let regs = await prisma[prestadorModelo].findMany({ where: { nome_normalizado: { contains: slug } }, select: { id: true } });
      if (!regs.length) { const ql = termo.toLowerCase(); regs = (await prisma[prestadorModelo].findMany({ select: { id: true, nome: true }, take: 12000 })).filter(r => (r.nome || '').toLowerCase().includes(ql)); }
      const ids = regs.map(r => r.id);
      if (!ids.length) return new Set(); // nada encontrado -> nenhum plano passa
      const vincs = await prisma[vinculoModelo].findMany({ where: { [vinculoCampo]: { in: ids } }, select: { plano_id: true } });
      return new Set(vincs.map(v => v.plano_id));
    };
    const planosHosp = await planosComRede(filtros?.hospital, 'hospitais', 'plano_hospitais', 'hospital_id');
    const planosLab = await planosComRede(filtros?.laboratorio, 'laboratorios', 'plano_laboratorios', 'laboratorio_id');
    if (planosHosp) planosDb = planosDb.filter(p => planosHosp.has(p.id));
    if (planosLab) planosDb = planosDb.filter(p => planosLab.has(p.id));

    const planosFinaisIds = new Set(planosDb.map(p => p.id));

    // Buscar faixas
    const faixasDb = await prisma.faixas_etarias.findMany({
      orderBy: { ordem: 'asc' }
    });

    // Faixas que o usuário realmente solicitou (vidas > 0)
    const faixasSolicitadas = Object.keys(vidas).filter(fid => (Number(vidas[fid]) || 0) > 0);

    const cotacoesPorPlano = {};

    for (const precoObj of precosDb) {
      if (!planosFinaisIds.has(precoObj.plano_id)) continue;

      const faixaId = precoObj.faixa_id.toString();
      const qtdVidas = vidas[faixaId] || 0;
      
      if (qtdVidas > 0) {
        // Precisamos separar por PLANO + TABELA (pois um plano pode estar em múltiplas tabelas, ex: Compulsória e Opcional)
        const chave = `${precoObj.plano_id}_${precoObj.tabela_id}`;
        
        if (!cotacoesPorPlano[chave]) {
          const plano = planosDb.find(p => p.id === precoObj.plano_id) || {};
          const operadora = operadorasDb.find(o => o.id === plano.operadora_id) || { nome: 'Operadora' };
          const tabela = tabelasDb.find(t => t.id === precoObj.tabela_id) || { nome: 'Tabela' };
          
          cotacoesPorPlano[chave] = {
            plano: { ...plano, operadoras: operadora, tabela_referencia: tabela },
            total: 0,
            detalhes: [],
            faixasCobertas: new Set()
          };
        }

        cotacoesPorPlano[chave].faixasCobertas.add(faixaId);
        const faixa = faixasDb.find(f => f.id === precoObj.faixa_id);
        const subtotal = precoObj.preco * qtdVidas;
        cotacoesPorPlano[chave].total += subtotal;
        cotacoesPorPlano[chave].detalhes.push({
          faixa: faixa ? faixa.descricao : 'Desconhecida',
          quantidade: qtdVidas,
          valorUnitario: precoObj.preco,
          subtotal: subtotal
        });
      }
    }

    // Descartar cotações incompletas: um plano só é válido se tiver preço para
    // TODAS as faixas solicitadas. Caso contrário o total ficaria subestimado
    // (fazendo o plano parecer indevidamente mais barato).
    const resultados = Object.values(cotacoesPorPlano)
      .filter(c => faixasSolicitadas.every(fid => c.faixasCobertas.has(fid)))
      .map(({ faixasCobertas, ...c }) => c) // remove o Set auxiliar da resposta
      .sort((a, b) => a.total - b.total);

    res.json(resultados);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao calcular a cotação com filtros.' });
  }
});

// Rota de teste
app.get('/', (req, res) => {
  res.json({ message: 'CRM API rodando com SQLite e Prisma!' });
});

// Corretores (gestão restrita a admin/superadmin)
app.get('/corretores', requireAuth, requireManager, async (req, res) => {
  try {
    // Superadmin vê todos; admin vê só a própria equipe (ele + corretores dele)
    const where = req.user.role === 'superadmin' ? {} : { OR: [{ id: req.user.id }, { admin_id: req.user.id }] };
    const corretores = await prisma.corretor.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json(corretores);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar corretores' });
  }
});

// Regras: superadmin cria qualquer papel; admin cria corretor e admin (não superadmin); corretor não cria.
app.post('/corretores', requireAuth, requireManager, async (req, res) => {
  try {
    const { nome, email, whatsapp, peso, senha } = req.body;
    let role = (req.body.role || 'corretor').toLowerCase();
    if (!['corretor', 'admin', 'superadmin'].includes(role)) role = 'corretor';

    // Admin não pode criar superadmin
    if (role === 'superadmin' && !isSuper(req.user)) {
      return res.status(403).json({ error: 'Apenas o superadmin pode criar outro superadmin.' });
    }

    // Vínculo de equipe: corretor pode pertencer a um admin.
    // Se quem cria é admin e cria um corretor, ele entra na equipe do próprio admin (salvo se enviar outro admin_id).
    let admin_id = req.body.admin_id || null;
    if (role === 'corretor' && !admin_id && req.user.role === 'admin') admin_id = req.user.id;
    if (role !== 'corretor') admin_id = null; // admin/superadmin não pertencem a equipe

    const senhaHash = await bcrypt.hash(senha || '123456', 10);
    const corretor = await prisma.corretor.create({
      data: {
        nome,
        email,
        whatsapp,
        role,
        admin_id,
        peso: peso ? parseFloat(peso) : null,
        cidade: req.body.cidade || null,
        tipo: req.body.tipo || 'corretor',
        senha: senhaHash,
        avatar: nome.charAt(0).toUpperCase()
      }
    });
    res.status(201).json(corretor);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar corretor' });
  }
});

app.delete('/corretores/:id', requireAuth, requireManager, async (req, res) => {
  try {
    const { id } = req.params;
    const alvo = await prisma.corretor.findUnique({ where: { id } });
    if (!alvo) return res.status(404).json({ error: 'Corretor não encontrado' });

    // Admin não pode excluir superadmin; ninguém exclui a si mesmo aqui
    if (alvo.role === 'superadmin' && !isSuper(req.user)) {
      return res.status(403).json({ error: 'Apenas o superadmin pode excluir um superadmin.' });
    }
    if (alvo.id === req.user.id) {
      return res.status(400).json({ error: 'Você não pode excluir a si mesmo.' });
    }

    await prisma.corretor.delete({ where: { id } });
    res.json({ message: 'Corretor deletado' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao deletar corretor' });
  }
});

// Editar corretor (nome, email, whatsapp, papel, senha, peso, status, equipe)
app.patch('/corretores/:id', requireAuth, requireManager, async (req, res) => {
  try {
    const { id } = req.params;
    const alvo = await prisma.corretor.findUnique({ where: { id } });
    if (!alvo) return res.status(404).json({ error: 'Corretor não encontrado' });

    // Admin não mexe em superadmin
    if (alvo.role === 'superadmin' && !isSuper(req.user)) {
      return res.status(403).json({ error: 'Apenas o superadmin pode editar um superadmin.' });
    }

    const data = {};
    const { nome, email, whatsapp, peso, status, admin_id } = req.body;
    if (nome !== undefined) data.nome = nome;
    if (email !== undefined) data.email = email;
    if (whatsapp !== undefined) data.whatsapp = whatsapp;
    if (peso !== undefined) data.peso = peso === '' || peso === null ? null : parseFloat(peso);
    if (status !== undefined) data.status = status; // ativo | inativo | suspenso
    if (req.body.funil !== undefined) data.funil = req.body.funil || null; // etapa do funil de vendas
    if (req.body.cidade !== undefined) data.cidade = req.body.cidade || null;
    if (req.body.tipo !== undefined) data.tipo = req.body.tipo || 'corretor';
    if (admin_id !== undefined) data.admin_id = admin_id || null;

    // Troca de papel: admin não promove a superadmin
    if (req.body.role !== undefined) {
      let role = String(req.body.role).toLowerCase();
      if (!['corretor', 'admin', 'superadmin'].includes(role)) role = alvo.role;
      if (role === 'superadmin' && !isSuper(req.user)) {
        return res.status(403).json({ error: 'Apenas o superadmin pode promover a superadmin.' });
      }
      data.role = role;
      if (role !== 'corretor') data.admin_id = null;
    }

    // Troca de senha (opcional)
    if (req.body.senha) data.senha = await bcrypt.hash(req.body.senha, 10);

    const updated = await prisma.corretor.update({ where: { id }, data });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao editar corretor' });
  }
});

// Upload de foto de perfil do corretor
app.post('/corretores/:id/foto', requireAuth, upload.single('foto'), async (req, res) => {
  try {
    const { id } = req.params;
    // O próprio usuário pode trocar a foto; gestores podem trocar de outros
    if (req.user.id !== id && !isManager(req.user)) {
      return res.status(403).json({ error: 'Sem permissão.' });
    }
    if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada.' });

    // Renomeia mantendo a extensão original
    const ext = (req.file.originalname.match(/\.[a-zA-Z0-9]+$/) || ['.jpg'])[0];
    const novoNome = `foto_${id}_${Date.now()}${ext}`;
    fs.renameSync(req.file.path, `uploads/${novoNome}`);
    const url = `/uploads/${novoNome}`;

    const updated = await prisma.corretor.update({ where: { id }, data: { avatar: url } });
    res.json({ avatar: url, corretor: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao enviar foto' });
  }
});

// Aprovar cadastro pendente → inicia o teste de 5 dias
app.post('/corretores/:id/aprovar', requireAuth, requireManager, async (req, res) => {
  try {
    const trialFim = new Date(Date.now() + 5 * 86400000); // +5 dias
    const c = await prisma.corretor.update({
      where: { id: req.params.id },
      data: { status: 'trial', trial_expira_em: trialFim },
    });
    res.json(c);
  } catch (e) { res.status(500).json({ error: 'Erro ao aprovar' }); }
});

// Cadastro PÚBLICO (auto-signup) — entra como 'pendente' aguardando aprovação
app.post('/signup', async (req, res) => {
  try {
    const { nome, email, whatsapp, senha, admin_id } = req.body;
    if (!nome || !email || !senha) return res.status(400).json({ error: 'Nome, email e senha são obrigatórios.' });

    const existe = await prisma.corretor.findFirst({ where: { email } });
    if (existe) return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });

    const senhaHash = await bcrypt.hash(senha, 10);
    await prisma.corretor.create({
      data: {
        nome, email, whatsapp: whatsapp || null,
        role: 'corretor', status: 'pendente',
        admin_id: admin_id || null,
        senha: senhaHash, avatar: nome.charAt(0).toUpperCase(),
      },
    });
    res.status(201).json({ ok: true, message: 'Cadastro recebido! Aguarde a aprovação do administrador.' });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao cadastrar' }); }
});

// ====== Planos de Assinatura (plataforma) — superadmin cadastra ======
// Público: planos ATIVOS para a landing
app.get('/planos-publicos', async (req, res) => {
  try {
    const planos = await prisma.plano_assinatura.findMany({ where: { ativo: true }, orderBy: [{ ordem: 'asc' }, { valor: 'asc' }] });
    res.json(planos);
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

app.get('/planos-assinatura', requireAuth, async (req, res) => {
  try {
    const planos = await prisma.plano_assinatura.findMany({ orderBy: [{ ordem: 'asc' }, { valor: 'asc' }] });
    res.json(planos);
  } catch (e) { res.status(500).json({ error: 'Erro ao listar planos' }); }
});

app.post('/planos-assinatura', requireAuth, requireSuper, async (req, res) => {
  try {
    const { nome, valor, ciclo, descricao, recursos, ativo, ordem, tipo } = req.body;
    if (!nome || valor == null) return res.status(400).json({ error: 'Nome e valor são obrigatórios.' });
    const plano = await prisma.plano_assinatura.create({
      data: {
        nome, valor: parseFloat(valor), ciclo: ciclo || 'mensal',
        tipo: tipo === 'corretora' ? 'corretora' : 'corretor',
        descricao: descricao || null, recursos: recursos || null,
        ativo: ativo !== false, ordem: ordem ? parseInt(ordem) : 0,
      },
    });
    res.status(201).json(plano);
  } catch (e) { res.status(500).json({ error: 'Erro ao criar plano' }); }
});

app.patch('/planos-assinatura/:id', requireAuth, requireSuper, async (req, res) => {
  try {
    const data = {};
    const { nome, valor, ciclo, descricao, recursos, ativo, ordem } = req.body;
    if (nome !== undefined) data.nome = nome;
    if (valor !== undefined) data.valor = parseFloat(valor);
    if (ciclo !== undefined) data.ciclo = ciclo;
    if (descricao !== undefined) data.descricao = descricao;
    if (recursos !== undefined) data.recursos = recursos;
    if (ativo !== undefined) data.ativo = !!ativo;
    if (ordem !== undefined) data.ordem = parseInt(ordem) || 0;
    if (req.body.tipo !== undefined) data.tipo = req.body.tipo === 'corretora' ? 'corretora' : 'corretor';
    const plano = await prisma.plano_assinatura.update({ where: { id: req.params.id }, data });
    res.json(plano);
  } catch (e) { res.status(500).json({ error: 'Erro ao editar plano' }); }
});

app.delete('/planos-assinatura/:id', requireAuth, requireSuper, async (req, res) => {
  try {
    await prisma.plano_assinatura.delete({ where: { id: req.params.id } });
    res.json({ message: 'Plano removido' });
  } catch (e) { res.status(500).json({ error: 'Erro ao remover plano' }); }
});

// Assinar um plano (corretor/admin) — encerra o teste e ativa a conta
app.post('/assinar', requireAuth, async (req, res) => {
  try {
    const { plano_assinatura_id } = req.body;
    if (!plano_assinatura_id) return res.status(400).json({ error: 'Escolha um plano.' });
    const plano = await prisma.plano_assinatura.findUnique({ where: { id: plano_assinatura_id } });
    if (!plano) return res.status(404).json({ error: 'Plano não encontrado.' });

    const c = await prisma.corretor.update({
      where: { id: req.user.id },
      data: { plano_assinatura_id, status: 'ativo' },
    });
    // notifica o superadmin? (simples) — registra notificação para os superadmins
    const supers = await prisma.corretor.findMany({ where: { role: 'superadmin' } });
    await prisma.notificacao.createMany({
      data: supers.map(s => ({ corretor_id: s.id, titulo: 'Nova assinatura!', mensagem: `${c.nome} assinou o plano ${plano.nome} (R$ ${plano.valor}).`, tipo: 'financeiro' })),
    }).catch(() => {});

    res.json({ ok: true, status: 'ativo', plano: plano.nome });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao assinar' }); }
});

// ====== Financeiro do corretor — mensalidades dos clientes finais ======
app.get('/financeiro/mensalidades', requireAuth, async (req, res) => {
  try {
    const where = isManager(req.user) ? {} : { corretor_id: req.user.id };
    const lista = await prisma.mensalidade_cliente.findMany({ where, orderBy: { created_at: 'desc' } });
    res.json(lista);
  } catch (e) { res.status(500).json({ error: 'Erro ao listar' }); }
});
app.post('/financeiro/mensalidades', requireAuth, async (req, res) => {
  try {
    const { cliente, descricao, valor, vencimento, lead_id } = req.body;
    if (!cliente || valor == null) return res.status(400).json({ error: 'Cliente e valor são obrigatórios.' });
    const m = await prisma.mensalidade_cliente.create({
      data: { corretor_id: req.user.id, lead_id: lead_id || null, cliente, descricao: descricao || null, valor: parseFloat(valor), vencimento: vencimento || null },
    });
    res.status(201).json(m);
  } catch (e) { res.status(500).json({ error: 'Erro ao criar' }); }
});
app.patch('/financeiro/mensalidades/:id', requireAuth, async (req, res) => {
  try {
    const data = {};
    if (req.body.pago !== undefined) { data.pago = !!req.body.pago; data.pago_em = req.body.pago ? new Date() : null; }
    if (req.body.valor !== undefined) data.valor = parseFloat(req.body.valor);
    if (req.body.vencimento !== undefined) data.vencimento = req.body.vencimento;
    if (req.body.cliente !== undefined) data.cliente = req.body.cliente;
    if (req.body.descricao !== undefined) data.descricao = req.body.descricao;
    const m = await prisma.mensalidade_cliente.update({ where: { id: req.params.id }, data });
    res.json(m);
  } catch (e) { res.status(500).json({ error: 'Erro ao atualizar' }); }
});
app.delete('/financeiro/mensalidades/:id', requireAuth, async (req, res) => {
  try {
    await prisma.mensalidade_cliente.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Erro ao remover' }); }
});

// ====== Config global (robô/IA, etc.) ======
app.get('/config/:chave', requireAuth, async (req, res) => {
  try {
    const c = await prisma.app_config.findUnique({ where: { chave: req.params.chave } });
    res.json(c ? JSON.parse(c.valor) : {});
  } catch (e) { res.json({}); }
});
app.put('/config/:chave', requireAuth, requireManager, async (req, res) => {
  try {
    const valor = JSON.stringify(req.body || {});
    const c = await prisma.app_config.upsert({
      where: { chave: req.params.chave },
      update: { valor },
      create: { chave: req.params.chave, valor },
    });
    res.json(JSON.parse(c.valor));
  } catch (e) { res.status(500).json({ error: 'Erro ao salvar configuração' }); }
});

// ====== E-mail (SMTP configurável) ======
let _nodemailer = null;
try { _nodemailer = require('nodemailer'); } catch (e) { console.log('nodemailer indisponível:', e.message); }
async function enviarEmail(para, assunto, texto) {
  if (!_nodemailer || !para) return;
  try {
    const c = await prisma.app_config.findUnique({ where: { chave: 'smtp' } });
    if (!c) return;
    const s = JSON.parse(c.valor);
    if (!s.host || !s.user) return;
    const transporter = _nodemailer.createTransport({
      host: s.host, port: parseInt(s.porta) || 587, secure: s.secure === 'ssl',
      auth: { user: s.user, pass: s.pass },
    });
    await transporter.sendMail({ from: s.user, to: para, subject: assunto, text: texto });
  } catch (e) { console.log('Erro email:', e.message); }
}

// ====== Notificações ======
app.get('/notificacoes', requireAuth, async (req, res) => {
  try {
    const lista = await prisma.notificacao.findMany({ where: { corretor_id: req.user.id }, orderBy: { created_at: 'desc' }, take: 50 });
    res.json(lista);
  } catch (e) { res.status(500).json({ error: 'Erro ao buscar notificações' }); }
});
app.post('/notificacoes', requireAuth, requireManager, async (req, res) => {
  try {
    const { titulo, mensagem, tipo, alvo } = req.body;
    if (!titulo || !mensagem) return res.status(400).json({ error: 'Título e mensagem são obrigatórios.' });
    let destinatarios = [];
    if (!alvo || alvo === 'todos') {
      const where = isSuper(req.user) ? { role: 'corretor' } : { role: 'corretor', admin_id: req.user.id };
      destinatarios = (await prisma.corretor.findMany({ where })).map(c => c.id);
    } else {
      destinatarios = [alvo];
    }
    if (destinatarios.length === 0) return res.json({ enviadas: 0 });
    await prisma.notificacao.createMany({
      data: destinatarios.map(id => ({ corretor_id: id, titulo, mensagem, tipo: tipo || 'info' })),
    });
    // Envio por e-mail (best-effort, se o SMTP estiver configurado e pedido)
    if (req.body.email) {
      prisma.corretor.findMany({ where: { id: { in: destinatarios } } })
        .then(cs => cs.forEach(c => c.email && enviarEmail(c.email, titulo, mensagem)))
        .catch(() => {});
    }
    res.json({ enviadas: destinatarios.length });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar notificação' }); }
});
app.patch('/notificacoes/:id/lida', requireAuth, async (req, res) => {
  try {
    await prisma.notificacao.updateMany({ where: { id: req.params.id, corretor_id: req.user.id }, data: { lida: true } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

// ====== GED: catálogo de tipos de documento (global, superadmin) ======
app.get('/tipos-documento', requireAuth, async (req, res) => {
  try {
    const tipos = await prisma.tipo_documento.findMany({ where: { ativo: true }, orderBy: [{ ordem: 'asc' }, { nome: 'asc' }] });
    res.json(tipos);
  } catch (e) { res.status(500).json({ error: 'Erro ao listar tipos' }); }
});
app.post('/tipos-documento', requireAuth, requireSuper, async (req, res) => {
  try {
    const { nome, obrigatorio, ordem } = req.body;
    if (!nome) return res.status(400).json({ error: 'Nome é obrigatório.' });
    const t = await prisma.tipo_documento.create({ data: { nome, obrigatorio: obrigatorio !== false, ordem: ordem ? parseInt(ordem) : 0 } });
    res.status(201).json(t);
  } catch (e) { res.status(500).json({ error: 'Erro ao criar tipo' }); }
});
app.patch('/tipos-documento/:id', requireAuth, requireSuper, async (req, res) => {
  try {
    const data = {};
    if (req.body.nome !== undefined) data.nome = req.body.nome;
    if (req.body.obrigatorio !== undefined) data.obrigatorio = !!req.body.obrigatorio;
    if (req.body.ordem !== undefined) data.ordem = parseInt(req.body.ordem) || 0;
    const t = await prisma.tipo_documento.update({ where: { id: req.params.id }, data });
    res.json(t);
  } catch (e) { res.status(500).json({ error: 'Erro ao editar tipo' }); }
});
app.delete('/tipos-documento/:id', requireAuth, requireSuper, async (req, res) => {
  try {
    await prisma.tipo_documento.update({ where: { id: req.params.id }, data: { ativo: false } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Erro ao remover tipo' }); }
});

// ====== GED: documentos por cliente (lead) ======
app.get('/leads/:id/documentos', requireAuth, async (req, res) => {
  try {
    const docs = await prisma.documento_cliente.findMany({ where: { lead_id: req.params.id }, orderBy: { created_at: 'desc' } });
    res.json(docs);
  } catch (e) { res.status(500).json({ error: 'Erro ao listar documentos' }); }
});
app.post('/leads/:id/documentos', requireAuth, upload.single('arquivo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    const ext = (req.file.originalname.match(/\.[a-zA-Z0-9]+$/) || ['.pdf'])[0];
    const novoNome = `doc_${req.params.id}_${Date.now()}${ext}`;
    fs.renameSync(req.file.path, `uploads/${novoNome}`);
    const doc = await prisma.documento_cliente.create({
      data: {
        lead_id: req.params.id,
        tipo_documento_id: req.body.tipo_documento_id || null,
        nome_arquivo: req.file.originalname,
        arquivo_url: `/uploads/${novoNome}`,
      },
    });
    res.status(201).json(doc);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar documento' }); }
});
app.delete('/documentos/:id', requireAuth, async (req, res) => {
  try {
    await prisma.documento_cliente.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Erro ao remover documento' }); }
});
// Pendências: tipos obrigatórios ainda não enviados por esse cliente
app.get('/leads/:id/pendencias', requireAuth, async (req, res) => {
  try {
    const tipos = await prisma.tipo_documento.findMany({ where: { ativo: true, obrigatorio: true } });
    const docs = await prisma.documento_cliente.findMany({ where: { lead_id: req.params.id } });
    const enviados = new Set(docs.map(d => d.tipo_documento_id).filter(Boolean));
    const pendentes = tipos.filter(t => !enviados.has(t.id));
    res.json({ total: tipos.length, enviados: tipos.length - pendentes.length, pendentes });
  } catch (e) { res.status(500).json({ error: 'Erro ao calcular pendências' }); }
});

// ====== Landing Page pessoal ======
function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'corretor';
}

// Minha LP (cria na primeira vez)
app.get('/minha-lp', requireAuth, async (req, res) => {
  try {
    let lp = await prisma.landing_page.findUnique({ where: { corretor_id: req.user.id } });
    if (!lp) {
      let base = slugify(req.user.nome); let slug = base; let n = 1;
      while (await prisma.landing_page.findUnique({ where: { slug } })) { slug = `${base}-${n++}`; }
      lp = await prisma.landing_page.create({
        data: {
          corretor_id: req.user.id, slug,
          titulo: req.user.nome, whatsapp: req.user.whatsapp || null, email: req.user.email || null,
          logo_url: req.user.avatar && req.user.avatar.startsWith('/uploads') ? req.user.avatar : null,
        },
      });
    }
    res.json(lp);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao carregar sua página' }); }
});

app.put('/minha-lp', requireAuth, async (req, res) => {
  try {
    const campos = ['titulo', 'bio', 'telefone', 'whatsapp', 'email', 'facebook', 'instagram', 'cor', 'ativo'];
    const data = {};
    for (const c of campos) if (req.body[c] !== undefined) data[c] = req.body[c];
    // slug (valida unicidade)
    if (req.body.slug !== undefined) {
      const novo = slugify(req.body.slug);
      const existe = await prisma.landing_page.findUnique({ where: { slug: novo } });
      if (existe && existe.corretor_id !== req.user.id) return res.status(409).json({ error: 'Esse endereço já está em uso.' });
      data.slug = novo;
    }
    const lp = await prisma.landing_page.update({ where: { corretor_id: req.user.id }, data });
    res.json(lp);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao salvar sua página' }); }
});

app.post('/minha-lp/logo', requireAuth, upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem.' });
    const ext = (req.file.originalname.match(/\.[a-zA-Z0-9]+$/) || ['.png'])[0];
    const nome = `lp_${req.user.id}_${Date.now()}${ext}`;
    fs.renameSync(req.file.path, `uploads/${nome}`);
    const lp = await prisma.landing_page.update({ where: { corretor_id: req.user.id }, data: { logo_url: `/uploads/${nome}` } });
    res.json(lp);
  } catch (e) { res.status(500).json({ error: 'Erro ao enviar logo' }); }
});

// Página pública (sem auth)
app.get('/lp/:slug', async (req, res) => {
  try {
    const lp = await prisma.landing_page.findUnique({ where: { slug: req.params.slug } });
    if (!lp || !lp.ativo) return res.status(404).json({ error: 'Página não encontrada' });
    res.json({ titulo: lp.titulo, bio: lp.bio, logo_url: lp.logo_url, telefone: lp.telefone, whatsapp: lp.whatsapp, email: lp.email, facebook: lp.facebook, instagram: lp.instagram, cor: lp.cor, slug: lp.slug });
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

// Escolhe um corretor da equipe (de um admin/corretora) ponderado pelo peso (%)
async function corretorPorPeso(adminId) {
  const equipe = await prisma.corretor.findMany({ where: { role: 'corretor', admin_id: adminId, status: 'ativo' } });
  if (equipe.length === 0) return null;
  const pesos = equipe.map(c => Math.max(0, c.peso || 1));
  const total = pesos.reduce((a, b) => a + b, 0);
  if (total <= 0) return equipe[Math.floor(Math.random() * equipe.length)].id;
  let r = Math.random() * total;
  for (let i = 0; i < equipe.length; i++) { r -= pesos[i]; if (r <= 0) return equipe[i].id; }
  return equipe[equipe.length - 1].id;
}

// Define o dono do lead: se for uma corretora (admin), distribui à equipe por peso
async function donoDoLead(ownerId) {
  if (!ownerId) return ownerId;
  const dono = await prisma.corretor.findUnique({ where: { id: ownerId } });
  if (dono && dono.role === 'admin') {
    const escolhido = await corretorPorPeso(dono.id);
    if (escolhido) return escolhido;
  }
  return ownerId;
}

// Contato pela LP → vira lead (distribuído por peso se a página for de uma corretora)
app.post('/lp/:slug/contato', async (req, res) => {
  try {
    const lp = await prisma.landing_page.findUnique({ where: { slug: req.params.slug } });
    if (!lp) return res.status(404).json({ error: 'Página não encontrada' });
    const { nome, whatsapp, email, mensagem } = req.body;
    if (!nome) return res.status(400).json({ error: 'Informe seu nome.' });

    const destino = await donoDoLead(lp.corretor_id);

    await prisma.lead.create({
      data: { nome, whatsapp: whatsapp || null, email: email || null, etapa: 'novo', corretor_id: destino },
    });
    await prisma.notificacao.create({
      data: { corretor_id: destino, titulo: 'Novo lead pela página!', mensagem: `${nome} entrou em contato${mensagem ? ': ' + mensagem : '.'}`, tipo: 'aviso' },
    }).catch(() => {});
    res.status(201).json({ ok: true, message: 'Contato enviado! Em breve entraremos em contato.' });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar contato' }); }
});

// ====== Robô de atendimento (SEM IA) — fluxo de perguntas fixas ======
// Roda no widget (qualquer site) e no WhatsApp. Ao final, cria o lead no Kanban.
const BOT_STEPS = [
  { campo: 'nome',          pergunta: () => 'Olá! 👋 Sou o assistente virtual e vou montar um orçamento de plano de saúde *na hora* pra você. Para começar, como posso te chamar?' },
  { campo: 'cidade',        pergunta: (d) => `Prazer, ${d.nome}! 😊 Em qual *região* você quer o plano? Toque em uma opção 👇` },
  { campo: 'municipio',     pergunta: (d) => `E em qual *cidade* de ${d.cidade}? Toque na sua cidade 👇` },
  { campo: 'quantidade',    pergunta: () => 'Quantas pessoas vão no plano no total? (você + dependentes) 👨‍👩‍👧' },
  { campo: 'idades',        pergunta: (d) => (Number(d.quantidade) > 1 ? 'Perfeito! Vamos às idades, *uma de cada vez*. 🎂\nQual a idade da *1ª pessoa*?' : 'E qual a *sua idade*? 🎂') },
  { campo: 'modalidade',    pergunta: () => 'É para qual tipo de contratação?', opcoes: ['PF (Individual/Familiar)', 'PME (Empresa/CNPJ)', 'Adesão (Categoria/Entidade)'] },
  { campo: 'acomodacao',    pergunta: () => 'Em caso de internação, qual acomodação você prefere?', opcoes: ['Enfermaria', 'Apartamento', 'Tanto faz'] },
  { campo: 'coparticipacao',pergunta: () => 'E sobre coparticipação (pagar uma parte de consultas/exames, com mensalidade menor)?', opcoes: ['Com coparticipação', 'Sem coparticipação', 'Tanto faz'] },
  { campo: 'ver_rede',      pergunta: () => 'Quer que eu liste os principais *hospitais e laboratórios* de cada opção?', opcoes: ['Sim, mostrar', 'Não, pode seguir'] },
  { campo: 'whatsapp',      pergunta: () => 'Quase lá! 📱 Qual o seu *WhatsApp com DDD* para o corretor te enviar a proposta completa?' },
  { campo: 'indicacao',     pergunta: () => 'Ótimo! 🎉 Por último: conhece alguém que também quer economizar no plano? Mande *nome e WhatsApp* do contato — ou digite "não".' },
];
function limparResposta(step, texto) {
  const t = (texto || '').trim();
  const l = t.toLowerCase();
  if (step.campo === 'modalidade') {
    if (l.includes('pme') || l.includes('empres') || l.includes('cnpj')) return 'PME';
    if (l.includes('ades')) return 'Adesão';
    return 'PF';
  }
  if (step.campo === 'quantidade') { const m = t.match(/\d+/); return m ? m[0] : t; }
  if (step.campo === 'acomodacao') {
    if (l.includes('apart')) return 'apartamento';
    if (l.includes('enferm')) return 'enfermaria';
    return ''; // tanto faz
  }
  if (step.campo === 'coparticipacao') {
    if (l.includes('sem')) return 'sem';
    if (l.includes('com')) return 'com';
    return ''; // tanto faz
  }
  if (step.campo === 'ver_rede') return l.includes('sim') ? 'sim' : 'nao';
  return t;
}
// Texto detalhado da rede (hospitais/laboratórios) das melhores opções
function redeDetalhada(cot) {
  return (cot || []).slice(0, 3).map(c => {
    const r = c.rede || {};
    const h = (r.hospitais_destaque || []).join(', ');
    const lab = (r.laboratorios_destaque || []).join(', ');
    return `*${c.operadora} — ${c.plano}*\n🏥 Hospitais: ${h || 'consulte o corretor'}\n🔬 Laboratórios: ${lab || 'consulte o corretor'}`;
  }).join('\n\n');
}
// Regiões (cidades) que TÊM tabela no banco — viram botões no assistente
async function regioesDisponiveis() {
  const [cidades, ops] = await Promise.all([prisma.cidades.findMany(), prisma.operadoras.findMany({ select: { cidade_id: true } })]);
  const cont = {}; ops.forEach(o => { cont[o.cidade_id] = (cont[o.cidade_id] || 0) + 1; });
  return cidades.filter(c => cont[c.id]).sort((a, b) => cont[b.id] - cont[a.id]).map(c => c.nome);
}
// Cidades reais dentro de uma região (a partir da rede credenciada) — viram botões
async function cidadesDaRegiao(cidadeId) {
  if (!cidadeId) return [];
  const ops = await prisma.operadoras.findMany({ where: { cidade_id: cidadeId }, select: { id: true } });
  const opIds = ops.map(o => o.id); if (!opIds.length) return [];
  const hosps = await prisma.hospitais.findMany({ where: { operadora_id: { in: opIds } }, select: { cidade: true } });
  const cont = {}; hosps.forEach(h => { const c = (h.cidade || '').trim(); if (c) cont[c] = (cont[c] || 0) + 1; });
  return Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, 24);
}
// Responde perguntas avulsas sobre HOSPITAIS / LABORATÓRIOS (rede credenciada), em qualquer etapa.
// Retorna o texto da resposta, ou null se a mensagem não for uma pergunta sobre rede.
const normTxt = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
async function responderRedePergunta(texto, dados) {
  const t = normTxt(texto);
  const ehHosp = /(hospital|hospitais|pronto socorro|maternidade|interna)/.test(t);
  const ehLab = /(laborat|exame|analise)/.test(t);
  if (!ehHosp && !ehLab) return null;
  const stop = new Set(['hospital', 'hospitais', 'laboratorio', 'laboratorios', 'laborat', 'laboratrio', 'exame', 'exames', 'tem', 'qual', 'quais', 'quanto', 'quantos', 'onde', 'para', 'plano', 'planos', 'saude', 'cidade', 'cidades', 'atende', 'voce', 'aqui', 'com', 'dos', 'das', 'que', 'uma', 'sobre', 'rede', 'credenciada', 'fica', 'esse', 'essa', 'pelo', 'pela', 'tambem', 'esta', 'tem']);
  const tokens = t.split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !stop.has(w));
  const modelo = (ehLab && !ehHosp) ? 'laboratorios' : 'hospitais';
  const rotulo = modelo === 'laboratorios' ? 'laboratórios' : 'hospitais';

  // escopo: se a região já foi confirmada, restringe a ela
  let opIds = null;
  if (dados?.cidade_id) { const ops = await prisma.operadoras.findMany({ where: { cidade_id: dados.cidade_id }, select: { id: true } }); opIds = ops.map(o => o.id); }
  const whereOp = opIds ? { operadora_id: { in: opIds } } : {};
  let regs = await prisma[modelo].findMany({ where: whereOp, take: 9000 });
  if (tokens.length) regs = regs.filter(r => tokens.some(tk => normTxt(r.nome).includes(tk) || (r.cidade && normTxt(r.cidade).includes(tk))));
  if (!regs.length) {
    return `Não achei ${rotulo} com esse termo${dados?.cidade ? ` em ${dados.cidade}` : ''}. 🤔 Tenta o nome do ${modelo === 'laboratorios' ? 'laboratório' : 'hospital'} ou da cidade?`;
  }
  // operadoras que atendem cada nome
  const ops = await prisma.operadoras.findMany({ where: { id: { in: [...new Set(regs.map(r => r.operadora_id))] } }, select: { id: true, nome: true } });
  const opNome = {}; ops.forEach(o => { opNome[o.id] = o.nome; });
  const grupos = {};
  for (const r of regs) {
    const key = normTxt(r.nome);
    const g = grupos[key] || (grupos[key] = { nome: r.nome, cidade: r.cidade || '', ops: new Set() });
    if (opNome[r.operadora_id]) g.ops.add(opNome[r.operadora_id]);
  }
  const lista = Object.values(grupos).sort((a, b) => b.ops.size - a.ops.size).slice(0, 8);
  const linhas = lista.map(g => `• *${g.nome}*${g.cidade ? ` (${g.cidade})` : ''} — ${[...g.ops].slice(0, 4).join(', ')}`);
  const emoji = modelo === 'laboratorios' ? '🔬' : '🏥';
  const extra = Object.keys(grupos).length > lista.length ? `\n…e mais ${Object.keys(grupos).length - lista.length}.` : '';
  return `${emoji} ${rotulo[0].toUpperCase() + rotulo.slice(1)} que encontrei${dados?.cidade ? ` em ${dados.cidade}` : ''} (e as operadoras que atendem):\n\n${linhas.join('\n')}${extra}`;
}
// Resolve cidade por nome
async function resolverCidadeBot(nome) {
  if (!nome) return null;
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const cs = await prisma.cidades.findMany();
  const n = norm(nome);
  return cs.find(c => norm(c.nome) === n) || cs.find(c => norm(c.nome).includes(n) || n.includes(norm(c.nome))) || null;
}

// Cotação real a partir dos dados coletados pelo robô
async function cotarBot(dados) {
  const idades = (dados.idades || '').split(/[^\d]+/).map(x => parseInt(x)).filter(x => !isNaN(x) && x >= 0 && x < 120);
  if (!idades.length) return [];
  const faixas = await prisma.faixas_etarias.findMany();
  const vidas = {}; let totalVidas = 0;
  for (const a of idades) { const f = faixas.find(x => a >= x.idade_min && a <= x.idade_max); if (f) { vidas[f.id] = (vidas[f.id] || 0) + 1; totalVidas++; } }
  if (!totalVidas) return [];

  // Usa a cidade JÁ confirmada no banco (cidade_id). Sem cidade válida, não cota (evita misturar regiões).
  const cidade = dados.cidade_id ? { id: dados.cidade_id } : await resolverCidadeBot(dados.cidade);
  if (!cidade) return [];
  const operadoras = await prisma.operadoras.findMany({ where: { cidade_id: cidade.id } });
  const opById = {}; operadoras.forEach(o => { opById[o.id] = o; });
  const opIds = operadoras.map(o => o.id);

  let tabelas = await prisma.tabelas_preco.findMany({ where: { operadora_id: { in: opIds } } });
  const mod = (dados.modalidade || 'PF').toLowerCase();
  const fCopart = (dados.coparticipacao || '').toLowerCase(); // 'com' | 'sem' | ''
  tabelas = tabelas.filter(t => {
    if (t.vidas_min != null && totalVidas < t.vidas_min) return false;
    if (t.vidas_max != null && totalVidas > t.vidas_max) return false;
    const tc = (t.tipo_empresa || t.tipo_adesao || '').toLowerCase();
    const isPf = tc.includes('pf') || tc.includes('fisic') || tc.includes('facultativa') || tc.includes('individual');
    const isAdesao = tc.includes('ades');
    if (mod.startsWith('pme')) { if (isPf || isAdesao) return false; }
    else if (mod.startsWith('pf')) { /* aceita amplo */ }
    // Coparticipação (quando o cliente escolheu Com/Sem)
    if (fCopart) {
      const cp = (t.coparticipacao || '').toLowerCase().trim();
      const semCopart = cp === '' || cp === 'sem' || cp.includes('sem copart');
      if (fCopart === 'com' && semCopart) return false;
      if (fCopart === 'sem' && !semCopart) return false;
    }
    return true;
  });
  const tabIds = tabelas.map(t => t.id);
  if (!tabIds.length) return [];
  const tabById = {}; tabelas.forEach(t => { tabById[t.id] = t; });

  const precos = await prisma.precos.findMany({ where: { tabela_id: { in: tabIds } } });
  const acc = {}; // chave plano_id|tabela_id -> total
  for (const p of precos) {
    const cnt = vidas[p.faixa_id] || 0; if (!cnt) continue;
    const k = p.plano_id + '|' + p.tabela_id;
    acc[k] = (acc[k] || 0) + p.preco * cnt;
  }
  const planoIds = [...new Set(Object.keys(acc).map(k => parseInt(k.split('|')[0])))];
  let planos = await prisma.planos.findMany({ where: { id: { in: planoIds } } });
  // Acomodação escolhida (enfermaria/apartamento) — filtra os planos
  const fAcom = (dados.acomodacao || '').toLowerCase();
  if (fAcom) planos = planos.filter(p => (p.acomodacao || '').toLowerCase().includes(fAcom));
  const plById = {}; planos.forEach(p => { plById[p.id] = p; });
  const lista = Object.entries(acc).map(([k, total]) => {
    const [pid, tid] = k.split('|').map(Number);
    const pl = plById[pid]; if (!pl) return null;
    return { plano: pl.nome, plano_id: pid, tabela_id: tid, operadora_id: pl.operadora_id, operadora: opById[pl.operadora_id]?.nome || '', operadora_slug: opById[pl.operadora_id]?.slug || '', acomodacao: pl.acomodacao, abrangencia: pl.abrangencia, tabela: tabById[tid]?.nome, total };
  }).filter(x => x && x.total > 0).sort((a, b) => a.total - b.total);
  // dedup por plano (mantém o mais barato)
  const seen = new Set(); const out = [];
  for (const it of lista) { if (seen.has(it.plano + it.operadora)) continue; seen.add(it.plano + it.operadora); out.push(it); }
  const top = out.slice(0, 6);

  // REDE CREDENCIADA por operadora: hospitais, laboratórios (exames) e cidades
  const finalOps = [...new Set(top.map(o => o.operadora_id))];
  if (finalOps.length) {
    const [hosps, labs] = await Promise.all([
      prisma.hospitais.findMany({ where: { operadora_id: { in: finalOps } }, select: { operadora_id: true, nome: true, cidade: true } }),
      prisma.laboratorios.findMany({ where: { operadora_id: { in: finalOps } }, select: { operadora_id: true, nome: true } }),
    ]);
    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const muni = norm(dados.municipio);
    const hByOp = {}, cidByOp = {}, lByOp = {};
    hosps.forEach(h => { (hByOp[h.operadora_id] = hByOp[h.operadora_id] || []).push(h); if (h.cidade) (cidByOp[h.operadora_id] = cidByOp[h.operadora_id] || new Set()).add(h.cidade); });
    labs.forEach(l => { (lByOp[l.operadora_id] = lByOp[l.operadora_id] || []).push(l.nome); });
    top.forEach(o => {
      let hs = hByOp[o.operadora_id] || []; const ls = lByOp[o.operadora_id] || [];
      // prioriza hospitais da cidade escolhida pelo cliente
      if (muni) hs = [...hs].sort((a, b) => (norm(b.cidade) === muni ? 1 : 0) - (norm(a.cidade) === muni ? 1 : 0));
      o.rede = {
        hospitais: hs.length, laboratorios: ls.length,
        cidades: cidByOp[o.operadora_id] ? cidByOp[o.operadora_id].size : 0,
        hospitais_destaque: hs.slice(0, 4).map(h => h.nome),
        laboratorios_destaque: ls.slice(0, 4),
      };
    });
  }
  return top;
}

// DDD (2 primeiros dígitos do telefone BR) → UF
const DDD_UF = { '11': 'SP', '12': 'SP', '13': 'SP', '14': 'SP', '15': 'SP', '16': 'SP', '17': 'SP', '18': 'SP', '19': 'SP', '21': 'RJ', '22': 'RJ', '24': 'RJ', '27': 'ES', '28': 'ES', '31': 'MG', '32': 'MG', '33': 'MG', '34': 'MG', '35': 'MG', '37': 'MG', '38': 'MG', '41': 'PR', '42': 'PR', '43': 'PR', '44': 'PR', '45': 'PR', '46': 'PR', '47': 'SC', '48': 'SC', '49': 'SC', '51': 'RS', '53': 'RS', '54': 'RS', '55': 'RS', '61': 'DF', '62': 'GO', '64': 'GO', '63': 'TO', '65': 'MT', '66': 'MT', '67': 'MS', '68': 'AC', '69': 'RO', '71': 'BA', '73': 'BA', '74': 'BA', '75': 'BA', '77': 'BA', '79': 'SE', '81': 'PE', '87': 'PE', '82': 'AL', '83': 'PB', '84': 'RN', '85': 'CE', '88': 'CE', '86': 'PI', '89': 'PI', '91': 'PA', '93': 'PA', '94': 'PA', '92': 'AM', '97': 'AM', '95': 'RR', '96': 'AP', '98': 'MA', '99': 'MA' };
function ufDoTelefone(tel) {
  const n = String(tel || '').replace(/\D/g, '').replace(/^55/, '');
  return DDD_UF[n.slice(0, 2)] || null;
}

async function avancarBot(s, texto) {
  const dados = JSON.parse(s.dados || '{}');
  await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'cliente', texto: String(texto || '').slice(0, 1000) } }).catch(() => {});

  // PERGUNTA SOBRE REDE (hospitais/laboratórios) em qualquer etapa: responde e mantém a etapa atual.
  const respRede = await responderRedePergunta(texto, dados).catch(() => null);
  if (respRede) {
    const cur = BOT_STEPS[s.etapa];
    const reask = cur ? `\n\n👉 ${cur.pergunta(dados)}` : '';
    const msg = respRede + reask;
    await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'bot', texto: msg } }).catch(() => {});
    const opc = cur ? (cur.campo === 'cidade' ? await regioesDisponiveis() : cur.campo === 'municipio' ? await cidadesDaRegiao(dados.cidade_id) : (cur.opcoes || null)) : null;
    return { resposta: msg, opcoes: opc, finalizado: false }; // não avança
  }

  let etapa = s.etapa;
  const atual = BOT_STEPS[etapa];

  // IDADES: coleta UMA POR PESSOA quando há mais de um beneficiário (separa as idades).
  // Aceita também várias de uma vez (ex.: "34, 30, 5"). Só avança quando completa a quantidade.
  if (atual && atual.campo === 'idades') {
    const qtd = Math.max(1, parseInt(dados.quantidade) || 1);
    const novas = (String(texto).match(/\d{1,3}/g) || []).map(Number).filter(n => n >= 0 && n < 120);
    dados.idades_list = [...(dados.idades_list || []), ...novas];
    if (dados.idades_list.length < qtd) {
      const proxN = dados.idades_list.length + 1;
      const msg = `Anotado! 🎂 Agora a idade da *${proxN}ª pessoa*?`;
      await prisma.bot_sessao.update({ where: { chave: s.chave }, data: { dados: JSON.stringify(dados) } }).catch(() => {});
      await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'bot', texto: msg } }).catch(() => {});
      return { resposta: msg, opcoes: null, finalizado: false }; // continua coletando idades
    }
    dados.idades_list = dados.idades_list.slice(0, qtd);
    dados.idades = dados.idades_list.join(', ');
  } else if (atual) {
    dados[atual.campo] = limparResposta(atual, texto);
  }

  // CONFIRMA A CIDADE COM O BANCO: se não reconhecer, re-pergunta listando as regiões reais.
  if (atual && atual.campo === 'cidade') {
    const c = await resolverCidadeBot(dados.cidade);
    if (!c) {
      const msg = `Hmm, não encontrei *"${dados.cidade}"* na nossa base. 😅 Toque na sua região 👇`;
      await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'bot', texto: msg } }).catch(() => {});
      return { resposta: msg, opcoes: await regioesDisponiveis(), finalizado: false }; // permanece na mesma etapa
    }
    dados.cidade = c.nome;      // normaliza o nome
    dados.cidade_id = c.id;     // trava a cotação nessa cidade (confirmada no banco)
  }

  etapa++;
  // pula a pergunta de WhatsApp se já temos (caso do canal whatsapp)
  while (etapa < BOT_STEPS.length && BOT_STEPS[etapa].campo === 'whatsapp' && dados.whatsapp) etapa++;

  if (etapa < BOT_STEPS.length) {
    const prox = BOT_STEPS[etapa];
    let prefixo = '';
    // Logo após a modalidade, calcula a cotação real e mostra as melhores opções
    // Quando o cliente responde "sim" em ver_rede, mostra a rede detalhada antes do WhatsApp
    if (prox.campo === 'whatsapp' && dados.ver_rede === 'sim' && dados.cotacao?.length) {
      prefixo = '🏥 *Rede credenciada das melhores opções:*\n\n' + redeDetalhada(dados.cotacao) + '\n\n';
    }
    // Calcula a cotação logo antes de perguntar se quer ver a rede
    if (prox.campo === 'ver_rede' && dados.modalidade && !dados.cotacao) {
      const cot = await cotarBot(dados).catch(() => []);
      dados.cotacao = cot;
      const nVidas = (dados.idades || '').split(/[^\d]+/).filter(x => x !== '').length;
      const extras = [
        dados.acomodacao ? (dados.acomodacao === 'apartamento' ? 'Apartamento' : 'Enfermaria') : null,
        dados.coparticipacao ? (dados.coparticipacao === 'com' ? 'Com copart.' : 'Sem copart.') : null,
      ].filter(Boolean);
      const local = dados.municipio ? `${dados.municipio} (${dados.cidade})` : dados.cidade;
      const recap = `📋 *Resumo:* ${local} · ${nVidas} ${nVidas === 1 ? 'vida' : 'vidas'} · ${dados.modalidade}${extras.length ? ' · ' + extras.join(' · ') : ''}\n\n`;
      if (cot.length) {
        prefixo = recap + '💡 Encontrei estas opções pra você:\n\n' +
          cot.slice(0, 3).map((c, i) => {
            const r = c.rede || {};
            const redeLinha = (r.hospitais || r.laboratorios)
              ? `\n   🏥 ${r.hospitais} hospitais · 🔬 ${r.laboratorios} laboratórios${r.cidades ? ` · 📍 ${r.cidades} cidades` : ''}` +
                (r.hospitais_destaque?.length ? `\n   Ex.: ${r.hospitais_destaque.slice(0, 3).join(', ')}` : '')
              : '';
            return `${i + 1}) *${c.operadora}* — ${c.plano}${c.acomodacao ? ' (' + c.acomodacao + ')' : ''}\n   💰 R$ ${c.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês${redeLinha}`;
          }).join('\n\n') +
          '\n\n';
      } else {
        prefixo = recap + 'Para essa configuração eu vou montar o orçamento com um corretor. ';
      }
    }
    await prisma.bot_sessao.update({ where: { chave: s.chave }, data: { etapa, dados: JSON.stringify(dados), nome_cliente: dados.nome || undefined } });
    const respMid = prefixo + prox.pergunta(dados);
    await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'bot', texto: respMid } }).catch(() => {});
    // região e cidade viram BOTÕES com os valores reais do banco (sem digitação/adivinhação)
    const opcoes = prox.campo === 'cidade' ? await regioesDisponiveis()
      : prox.campo === 'municipio' ? await cidadesDaRegiao(dados.cidade_id)
      : (prox.opcoes || null);
    return { resposta: respMid, opcoes, finalizado: false };
  }

  // ---- finaliza: cria o lead no Kanban (distribuído por peso se for corretora) ----
  const destino = await donoDoLead(s.owner_slug || null);
  const lead = await prisma.lead.create({
    data: { nome: dados.nome || 'Lead', whatsapp: dados.whatsapp || null, etapa: 'novo', corretor_id: destino, origem: 'bot', cidade: dados.municipio || dados.cidade || null, estado: ufDoTelefone(dados.whatsapp) },
  });
  let propostaId = null;
  try {
    const prop = await prisma.proposta.create({
      data: { dados_json: JSON.stringify(dados), cliente_nome: dados.nome || null, cliente_whatsapp: dados.whatsapp || null, lead_id: lead.id, corretor_id: destino },
    });
    propostaId = prop.id;
    pdfDaProposta(propostaId).catch(() => {}); // gera o PDF em background
  } catch (e) { /* ignora */ }
  if (destino) await notificarCorretor(destino, 'Novo lead pelo robô! 🤖', `${dados.nome || 'Cliente'} — ${dados.cidade || ''} ${dados.modalidade || ''} (${dados.idades || ''})`.trim());
  // ---- indicação: se informada, vira um novo lead e conta indicação ----
  const ind = (dados.indicacao || '').trim();
  if (ind && !/^(n[ãa]o|nao|n)$/i.test(ind)) {
    const fone = (ind.match(/\d[\d\s().-]{7,}/) || [''])[0].replace(/\D/g, '');
    const nomeInd = ind.replace(/\d[\d\s().-]{7,}/, '').replace(/[-—]/g, ' ').trim() || 'Indicação';
    await prisma.lead.create({ data: { nome: nomeInd, whatsapp: fone || null, etapa: 'novo', corretor_id: destino, origem: 'indicacao', indicado_por: dados.nome || null } }).catch(() => {});
    if (destino) {
      await prisma.corretor.update({ where: { id: destino }, data: { indicacoes_count: { increment: 1 } } }).catch(() => {});
      await prisma.notificacao.create({ data: { corretor_id: destino, titulo: 'Indicação recebida! 🙌', mensagem: `${dados.nome || 'Cliente'} indicou ${nomeInd}${fone ? ' (' + fone + ')' : ''}.`, tipo: 'aviso' } }).catch(() => {});
    }
  }
  await prisma.bot_sessao.update({ where: { chave: s.chave }, data: { etapa, dados: JSON.stringify(dados), lead_id: lead.id } }).catch(() => {});
  const propostaUrl = propostaId ? `http://207.58.172.228/seguros/proposta/${propostaId}` : null;
  const pdfUrl = propostaId ? `http://207.58.172.228:3001/propostas/${propostaId}/pdf` : null;
  const fecho = `Perfeito, ${dados.nome}! ✅ Seu orçamento está pronto.` +
    (propostaUrl ? `\n\n📄 Proposta (página): ${propostaUrl}` : '') +
    (pdfUrl ? `\n📥 Baixar PDF: ${pdfUrl}` : '') +
    `\n\nUm corretor vai te chamar com as melhores opções. Obrigado! 🙌`;
  await prisma.bot_mensagem.create({ data: { chave: s.chave, sender: 'bot', texto: fecho } }).catch(() => {});
  return { resposta: fecho, opcoes: null, finalizado: true, lead_id: lead.id, proposta_id: propostaId, proposta_url: propostaUrl, proposta_pdf: pdfUrl };
}

// Inicia uma conversa no widget (qualquer site). owner = corretor_id dono do widget.
app.post('/bot/iniciar', async (req, res) => {
  try {
    const owner = req.body.owner || null;
    const chave = 'web_' + crypto.randomBytes(8).toString('hex');
    await prisma.bot_sessao.create({ data: { chave, canal: 'web', owner_slug: owner, etapa: 0, dados: '{}' } });
    const step = BOT_STEPS[0];
    await prisma.bot_mensagem.create({ data: { chave, sender: 'bot', texto: step.pergunta({}) } }).catch(() => {});
    res.json({ session_id: chave, resposta: step.pergunta({}), opcoes: step.opcoes || null, finalizado: false });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao iniciar atendimento' }); }
});

// Próxima mensagem da conversa
app.post('/bot/mensagem', async (req, res) => {
  try {
    const { session_id, texto } = req.body;
    const s = await prisma.bot_sessao.findUnique({ where: { chave: session_id } });
    if (!s) return res.status(404).json({ error: 'Sessão não encontrada' });
    const r = await avancarBot(s, texto);
    res.json(r);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro no atendimento' }); }
});

// Lista de conversas do robô (espaço separado do WhatsApp)
app.get('/bot/conversas', requireAuth, async (req, res) => {
  try {
    const sessoes = await prisma.bot_sessao.findMany({ orderBy: { updated_at: 'desc' }, take: 200 });
    const lista = [];
    for (const s of sessoes) {
      const ult = await prisma.bot_mensagem.findFirst({ where: { chave: s.chave }, orderBy: { created_at: 'desc' } });
      const qtd = await prisma.bot_mensagem.count({ where: { chave: s.chave } });
      let dados = {}; try { dados = JSON.parse(s.dados || '{}'); } catch {}
      lista.push({ chave: s.chave, canal: s.canal, nome: s.nome_cliente || dados.nome || 'Visitante', cidade: dados.cidade, ultima: ult?.texto || '', ultima_em: ult?.created_at || s.updated_at, mensagens: qtd, lead_id: s.lead_id });
    }
    res.json(lista.filter(x => x.mensagens > 0));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar conversas' }); }
});

app.get('/bot/conversas/:chave/mensagens', requireAuth, async (req, res) => {
  try {
    const msgs = await prisma.bot_mensagem.findMany({ where: { chave: req.params.chave }, orderBy: { created_at: 'asc' } });
    res.json(msgs);
  } catch (e) { res.status(500).json({ error: 'Erro ao buscar mensagens' }); }
});

// ====== Cronômetro de atendimento (ponto Disponível/Pausa) ======
// Status atual do corretor logado
app.get('/atendimento/ponto', requireAuth, async (req, res) => {
  try {
    const aberto = await prisma.ponto_atendimento.findFirst({ where: { corretor_id: req.user.id, fim: null }, orderBy: { inicio: 'desc' } });
    res.json({ status: aberto ? aberto.status : 'pausado', desde: aberto ? aberto.inicio : null });
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

// Bater ponto: fecha o intervalo aberto e abre um novo no status escolhido
app.post('/atendimento/ponto', requireAuth, async (req, res) => {
  try {
    const status = req.body.status === 'disponivel' ? 'disponivel' : 'pausado';
    await prisma.ponto_atendimento.updateMany({ where: { corretor_id: req.user.id, fim: null }, data: { fim: new Date() } });
    const novo = await prisma.ponto_atendimento.create({ data: { corretor_id: req.user.id, status, inicio: new Date() } });
    res.json({ status: novo.status, desde: novo.inicio });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao bater ponto' }); }
});

// Relatório de disponibilidade/SLA por corretor no período
app.get('/relatorios/disponibilidade', requireAuth, requireManager, async (req, res) => {
  try {
    const dias = parseInt(req.query.dias) || 30;
    const desde = new Date(); desde.setDate(desde.getDate() - dias);
    const META_SLA_MIN = 60; // meta de 1ª resposta: 60 min
    const [corretores, pontos, leads, vendas] = await Promise.all([
      prisma.corretor.findMany(),
      prisma.ponto_atendimento.findMany({ where: { inicio: { gte: desde } } }),
      prisma.lead.findMany({ where: { createdAt: { gte: desde } } }),
      prisma.venda.findMany({ where: { createdAt: { gte: desde } } }),
    ]);
    const agora = new Date();
    const out = corretores.map(c => {
      let disp = 0, paus = 0;
      pontos.filter(p => p.corretor_id === c.id).forEach(p => {
        const fim = p.fim ? new Date(p.fim) : agora;
        const min = Math.max(0, (fim - new Date(p.inicio)) / 60000);
        if (p.status === 'disponivel') disp += min; else paus += min;
      });
      const ls = leads.filter(l => l.corretor_id === c.id);
      const respondidos = ls.filter(l => l.primeiro_contato_em);
      const tempos = respondidos.map(l => (new Date(l.primeiro_contato_em) - new Date(l.createdAt)) / 60000).filter(m => m >= 0);
      const mediaResp = tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null;
      const noSla = tempos.filter(m => m <= META_SLA_MIN).length;
      const slaPct = ls.length ? Math.round((noSla / ls.length) * 1000) / 10 : null;
      const aberto = pontos.find(p => p.corretor_id === c.id && !p.fim);
      const statusAtual = c.status === 'inativo' || c.status === 'suspenso' ? 'Inativo' : (aberto ? (aberto.status === 'disponivel' ? 'Recebendo' : 'Pausado') : 'Pausado');
      return {
        id: c.id, nome: c.nome, tipo: c.role === 'admin' ? 'corretora' : (c.tipo || 'corretor'),
        disponivel_min: Math.round(disp), pausado_min: Math.round(paus),
        leads: ls.length, leads_h: disp > 0 ? Math.round((ls.length / (disp / 60)) * 100) / 100 : 0,
        media_resp_min: mediaResp, sla_pct: slaPct, vendas: vendas.filter(v => v.corretorId === c.id).length, status: statusAtual,
      };
    }).sort((a, b) => b.disponivel_min - a.disponivel_min);
    res.json(out);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro no relatório' }); }
});

// ====== Respostas Rápidas (templates do chat) ======
app.get('/respostas-rapidas', requireAuth, async (req, res) => {
  try { res.json(await prisma.resposta_rapida.findMany({ where: { ativo: true }, orderBy: { titulo: 'asc' } })); }
  catch (e) { res.status(500).json({ error: 'Erro' }); }
});
app.post('/respostas-rapidas', requireAuth, requireManager, async (req, res) => {
  try {
    const { atalho, titulo, texto } = req.body;
    if (!titulo || !texto) return res.status(400).json({ error: 'Título e texto são obrigatórios.' });
    res.status(201).json(await prisma.resposta_rapida.create({ data: { atalho: atalho || null, titulo, texto } }));
  } catch (e) { res.status(500).json({ error: 'Erro ao criar' }); }
});
app.patch('/respostas-rapidas/:id', requireAuth, requireManager, async (req, res) => {
  try { res.json(await prisma.resposta_rapida.update({ where: { id: req.params.id }, data: req.body })); }
  catch (e) { res.status(500).json({ error: 'Erro ao editar' }); }
});
app.delete('/respostas-rapidas/:id', requireAuth, requireManager, async (req, res) => {
  try { await prisma.resposta_rapida.delete({ where: { id: req.params.id } }); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: 'Erro ao excluir' }); }
});

// ====== Suporte / FAQ ======
app.get('/faq', requireAuth, async (req, res) => {
  try { res.json(await prisma.faq.findMany({ where: { ativo: true }, orderBy: [{ ordem: 'asc' }, { created_at: 'asc' }] })); }
  catch (e) { res.status(500).json({ error: 'Erro' }); }
});
app.post('/faq', requireAuth, requireManager, async (req, res) => {
  try {
    const { pergunta, resposta, categoria, ordem } = req.body;
    if (!pergunta || !resposta) return res.status(400).json({ error: 'Pergunta e resposta são obrigatórias.' });
    res.status(201).json(await prisma.faq.create({ data: { pergunta, resposta, categoria: categoria || null, ordem: ordem || 0 } }));
  } catch (e) { res.status(500).json({ error: 'Erro ao criar' }); }
});
app.patch('/faq/:id', requireAuth, requireManager, async (req, res) => {
  try { res.json(await prisma.faq.update({ where: { id: req.params.id }, data: req.body })); }
  catch (e) { res.status(500).json({ error: 'Erro ao editar' }); }
});
app.delete('/faq/:id', requireAuth, requireManager, async (req, res) => {
  try { await prisma.faq.delete({ where: { id: req.params.id } }); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: 'Erro ao excluir' }); }
});

// Editar venda
app.patch('/vendas/:id', requireAuth, async (req, res) => {
  try {
    const venda = await prisma.venda.findUnique({ where: { id: req.params.id } });
    if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });
    if (!isManager(req.user) && venda.corretorId !== req.user.id) return res.status(403).json({ error: 'Sem permissão.' });
    const data = {};
    if (req.body.titulo !== undefined) data.titulo = req.body.titulo;
    if (req.body.valor !== undefined) data.valor = parseFloat(req.body.valor) || 0;
    res.json(await prisma.venda.update({ where: { id: req.params.id }, data }));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao editar venda' }); }
});

// ====== Workspace da corretora (dados da empresa + integração por token) ======
async function getOrCreateWorkspace(corretorId) {
  let ws = await prisma.workspace.findUnique({ where: { corretor_id: corretorId } });
  if (!ws) {
    const token = 'fp_' + crypto.randomBytes(16).toString('base64url').slice(0, 24);
    ws = await prisma.workspace.create({ data: { corretor_id: corretorId, token } });
  }
  return ws;
}

app.get('/workspace', requireAuth, requireManager, async (req, res) => {
  try { res.json(await getOrCreateWorkspace(req.user.id)); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Erro no workspace' }); }
});

app.put('/workspace', requireAuth, requireManager, async (req, res) => {
  try {
    await getOrCreateWorkspace(req.user.id);
    const { nome_empresa, cnpj, telefone, email, endereco, plano_contrato } = req.body;
    const data = { nome_empresa, cnpj, telefone, email, endereco, plano_contrato };
    if (req.body.recompensa_indicacao !== undefined) data.recompensa_indicacao = parseFloat(req.body.recompensa_indicacao) || 0;
    const ws = await prisma.workspace.update({ where: { corretor_id: req.user.id }, data });
    res.json(ws);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao salvar workspace' }); }
});

// Captura de lead via formulário externo (Elementor/CF7/WordPress/HTML). Público, por token.
app.post('/api/leads/receive', async (req, res) => {
  try {
    const token = req.query.token || req.body.token;
    const ws = token ? await prisma.workspace.findUnique({ where: { token } }) : null;
    if (!ws) return res.status(401).json({ error: 'Token inválido' });
    const { nome, telefone, whatsapp, email, cidade, plano, operadora, nota } = req.body;
    const destino = await donoDoLead(ws.corretor_id);
    const lead = await prisma.lead.create({
      data: { nome: nome || 'Lead', whatsapp: telefone || whatsapp || null, email: email || null, etapa: 'novo', corretor_id: destino },
    });
    await prisma.proposta.create({
      data: { dados_json: JSON.stringify({ cidade, plano, operadora, nota, origem: 'formulario' }), cliente_nome: nome || null, cliente_whatsapp: telefone || whatsapp || null, lead_id: lead.id, corretor_id: destino },
    }).catch(() => {});
    if (destino) await notificarCorretor(destino, 'Novo lead pelo site! 🌐', `${nome || 'Cliente'} — ${cidade || ''} ${plano || ''}`.trim());
    res.status(201).json({ ok: true, lead_id: lead.id });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao receber lead' }); }
});

// Link WhatsApp inteligente: cria o lead e redireciona pro WhatsApp do corretor escolhido
app.get('/api/leads/whatsapp', async (req, res) => {
  try {
    const token = req.query.token;
    const ws = token ? await prisma.workspace.findUnique({ where: { token } }) : null;
    if (!ws) return res.status(401).send('Token inválido');
    const destino = await donoDoLead(ws.corretor_id);
    const corretor = destino ? await prisma.corretor.findUnique({ where: { id: destino } }) : null;
    const lead = await prisma.lead.create({ data: { nome: req.query.nome || 'Lead (WhatsApp)', etapa: 'novo', corretor_id: destino } });
    if (destino) await prisma.notificacao.create({ data: { corretor_id: destino, titulo: 'Lead via WhatsApp 🟢', mensagem: 'Visitante clicou no botão de WhatsApp do site.', tipo: 'aviso' } }).catch(() => {});
    const num = (corretor && corretor.whatsapp || '').replace(/\D/g, '');
    if (!num) return res.send('Corretor sem WhatsApp cadastrado. Lead registrado: ' + lead.id);
    const msg = encodeURIComponent(req.query.texto || 'Olá! Vim pelo site e quero um orçamento de plano de saúde.');
    res.redirect(`https://wa.me/${num.startsWith('55') ? num : '55' + num}?text=${msg}`);
  } catch (e) { console.error(e); res.status(500).send('Erro'); }
});

// Vendas
app.get('/vendas', requireAuth, async (req, res) => {
  try {
    const where = await escopoWhere(req.user, 'corretorId');
    const vendas = await prisma.venda.findMany({
      where,
      include: { corretor: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(vendas);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar vendas' });
  }
});

// Excluir venda (corretor só a própria; admin/superadmin qualquer)
app.delete('/vendas/:id', requireAuth, async (req, res) => {
  try {
    const venda = await prisma.venda.findUnique({ where: { id: req.params.id } });
    if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });
    if (!isManager(req.user) && venda.corretorId !== req.user.id) {
      return res.status(403).json({ error: 'Você só pode excluir as suas vendas.' });
    }
    await prisma.venda.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao excluir venda' });
  }
});

// ====== Dashboard ======
app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
  try {
    const escopoVenda = isManager(req.user) ? {} : { corretorId: req.user.id };
    const escopoLead = isManager(req.user) ? {} : { corretor_id: req.user.id };

    const vendas = await prisma.venda.findMany({ where: escopoVenda });
    const totalVendas = vendas.reduce((acc, v) => acc + v.valor, 0);

    const leadsCount = await prisma.lead.count({ where: escopoLead });

    const corretoresCount = await prisma.corretor.count({
      where: { status: 'ativo' }
    });

    const leadsGanhos = await prisma.lead.count({
      where: { ...escopoLead, etapa: 'ganho' }
    });
    
    const taxaConversao = leadsCount > 0 ? ((leadsGanhos / leadsCount) * 100).toFixed(1) : 0;

    res.json({
      vendasMes: totalVendas,
      leadsMes: leadsCount,
      corretoresAtivos: corretoresCount,
      taxaConversao: `${taxaConversao}%`
    });
  } catch(error) {
    res.status(500).json({ error: 'Erro ao carregar estatísticas' });
  }
});

// Dados para os gráficos (BI) — escopo por papel
app.get('/api/dashboard/charts', requireAuth, async (req, res) => {
  try {
    const gestor = isManager(req.user);
    const escopoVenda = gestor ? {} : { corretorId: req.user.id };
    const escopoLead = gestor ? {} : { corretor_id: req.user.id };

    const vendas = await prisma.venda.findMany({ where: escopoVenda, include: { corretor: true } });
    const leads = await prisma.lead.findMany({ where: escopoLead });

    // Vendas por mês (últimos 6 meses)
    const meses = [];
    const agora = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      const chave = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short' });
      const total = vendas.filter(v => { const vd = new Date(v.createdAt); return vd.getFullYear() === d.getFullYear() && vd.getMonth() === d.getMonth(); })
        .reduce((s, v) => s + v.valor, 0);
      meses.push({ mes: label, total: Math.round(total), _chave: chave });
    }

    // Funil de leads por etapa
    const etapas = ['novo', 'negociacao', 'documentos', 'ganho', 'perdido'];
    const rotulo = { novo: 'Novo', negociacao: 'Negociação', documentos: 'Documentos', ganho: 'Ganho', perdido: 'Perdido' };
    const funil = etapas.map(e => ({ etapa: rotulo[e], total: leads.filter(l => (l.etapa || 'novo') === e).length }));

    // Ranking de corretores (só p/ gestores)
    let ranking = [];
    let conversaoRanking = [];
    if (gestor) {
      const corretoresDB = await prisma.corretor.findMany();
      const porCorretor = {};
      const convMap = {};

      for (const c of corretoresDB) {
        convMap[c.id] = { nome: c.nome, leads: 0, ganhos: 0 };
      }

      for (const v of vendas) {
        const nome = v.corretor?.nome || '—';
        porCorretor[nome] = (porCorretor[nome] || 0) + v.valor;
      }
      ranking = Object.entries(porCorretor).map(([nome, total]) => ({ nome, total: Math.round(total) }))
        .sort((a, b) => b.total - a.total).slice(0, 6);

      for (const l of leads) {
        if (l.corretor_id && convMap[l.corretor_id]) {
          convMap[l.corretor_id].leads++;
          if (l.etapa === 'ganho') convMap[l.corretor_id].ganhos++;
        }
      }

      conversaoRanking = Object.values(convMap)
        .filter(c => c.leads > 0)
        .map(c => ({
          nome: c.nome,
          leads: c.leads,
          fechamentos: c.ganhos,
          taxa: Math.round((c.ganhos / c.leads) * 100)
        }))
        .sort((a, b) => b.fechamentos - a.fechamentos)
        .slice(0, 6);
    }

    res.json({ vendasPorMes: meses, funil, ranking, conversaoRanking });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro ao carregar gráficos' });
  }
});

app.post('/vendas', requireAuth, async (req, res) => {
  try {
    // Apenas corretor vende; admin/superadmin cotam mas não registram venda
    if (req.user.role !== 'corretor') {
      return res.status(403).json({ error: 'Apenas corretores podem registrar vendas.' });
    }
    const { valor, titulo, lat, lng } = req.body;
    const venda = await prisma.venda.create({
      data: {
        valor: parseFloat(valor),
        titulo,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        corretorId: req.user.id // a venda é do corretor logado
      }
    });
    res.status(201).json(venda);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar venda' });
  }
});

// Propostas e Leads (CRM Kanban)
app.post('/propostas', requireAuth, async (req, res) => {
  try {
    const { dados, cliente_nome, cliente_whatsapp, cliente_email } = req.body;
    if (!dados) {
      return res.status(400).json({ error: 'Dados da proposta não informados.' });
    }

    // Calcula o valor estimado para o lead
    const valor_estimado = dados.total || 0;

    // Criar a proposta (vinculada ao corretor logado)
    const proposta = await prisma.proposta.create({
      data: {
        dados_json: JSON.stringify(dados),
        cliente_nome,
        cliente_whatsapp,
        cliente_email,
        corretor_id: req.user.id
      }
    });

    // Se informou o nome, criar o Lead no Kanban
    if (cliente_nome) {
      const lead = await prisma.lead.create({
        data: {
          nome: cliente_nome,
          whatsapp: cliente_whatsapp,
          email: cliente_email,
          etapa: 'novo',
          valor_estimado,
          corretor_id: req.user.id
        }
      });
      
      // Vincula o lead à proposta
      await prisma.proposta.update({
        where: { id: proposta.id },
        data: { lead_id: lead.id }
      });
    }
    
    res.status(201).json({ id: proposta.id, url: `/proposta/${proposta.id}` });
  } catch (error) {
    console.error('Erro ao salvar proposta/lead:', error);
    res.status(500).json({ error: 'Erro ao salvar a proposta' });
  }
});

// Kanban Leads
app.get('/leads', requireAuth, async (req, res) => {
  try {
    // Corretor: só os seus | Admin: só da equipe | Superadmin: todos
    const where = await escopoWhere(req.user);
    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar leads' });
  }
});

// Lead individual (real)
// Indicações (leads com origem=indicacao) — escopo por corretor
app.get('/indicacoes', requireAuth, async (req, res) => {
  try {
    const where = { origem: 'indicacao', ...(await escopoWhere(req.user)) };
    const leads = await prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, take: 300 });
    res.json(leads.map(l => ({ id: l.id, nome: l.nome, whatsapp: l.whatsapp, etapa: l.etapa, indicado_por: l.indicado_por, createdAt: l.createdAt })));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar indicações' }); }
});

// Pendências: documentos OBRIGATÓRIOS que faltam por cliente (lead) — com cidade/estado
app.get('/pendencias', requireAuth, async (req, res) => {
  try {
    const obrig = await prisma.tipo_documento.findMany({ where: { obrigatorio: true, ativo: true } });
    if (!obrig.length) return res.json([]);
    const where = await escopoWhere(req.user);
    const leads = await prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, take: 500 });
    const docs = await prisma.documento_cliente.findMany({ where: { lead_id: { in: leads.map(l => l.id) } }, select: { lead_id: true, tipo_documento_id: true } });
    const temPorLead = {};
    docs.forEach(d => { (temPorLead[d.lead_id] = temPorLead[d.lead_id] || new Set()).add(d.tipo_documento_id); });
    const out = [];
    for (const l of leads) {
      const tem = temPorLead[l.id] || new Set();
      for (const t of obrig) {
        if (!tem.has(t.id)) out.push({ lead_id: l.id, cliente: l.nome, whatsapp: l.whatsapp, cidade: l.cidade, estado: l.estado, documento: t.nome, tipo_documento_id: t.id, createdAt: l.createdAt });
      }
    }
    res.json(out);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao listar pendências' }); }
});

// Ranking de quem indicou + recompensa (por indicação que virou venda)
app.get('/indicacoes/recompensas', requireAuth, requireManager, async (req, res) => {
  try {
    const ws = await prisma.workspace.findUnique({ where: { corretor_id: req.user.id } }).catch(() => null);
    const recompensa = ws?.recompensa_indicacao || 0;
    const where = { origem: 'indicacao', ...(isManager(req.user) && req.user.role === 'admin' ? { corretor_id: { in: (await prisma.corretor.findMany({ where: { OR: [{ id: req.user.id }, { admin_id: req.user.id }] }, select: { id: true } })).map(c => c.id) } } : {}) };
    const leads = await prisma.lead.findMany({ where });
    const map = {};
    for (const l of leads) {
      const nome = l.indicado_por || 'Desconhecido';
      const m = map[nome] || (map[nome] = { indicador: nome, total: 0, convertidas: 0 });
      m.total++; if (l.etapa === 'ganho') m.convertidas++;
    }
    const ranking = Object.values(map).map(m => ({ ...m, valor: m.convertidas * recompensa })).sort((a, b) => b.convertidas - a.convertidas || b.total - a.total);
    res.json({ recompensa, ranking });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro nas recompensas' }); }
});

// Apagar lead — somente admin / superadmin
app.delete('/leads/:id', requireAuth, requireManager, async (req, res) => {
  try {
    const id = req.params.id;
    // limpa referências para evitar erro de FK
    await prisma.documento_cliente.deleteMany({ where: { lead_id: id } }).catch(() => {});
    await prisma.proposta.updateMany({ where: { lead_id: id }, data: { lead_id: null } }).catch(() => {});
    await prisma.mensalidade_cliente.updateMany({ where: { lead_id: id }, data: { lead_id: null } }).catch(() => {});
    await prisma.whatsapp_chat.updateMany({ where: { lead_id: id }, data: { lead_id: null } }).catch(() => {});
    await prisma.pagamento.deleteMany({ where: { lead_id: id } }).catch(() => {});
    await prisma.chamada.deleteMany({ where: { lead_id: id } }).catch(() => {});
    await prisma.lead.delete({ where: { id } });
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao apagar lead' }); }
});

app.get('/leads/:id', requireAuth, async (req, res) => {
  try {
    const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
    if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });
    // Corretor só vê os próprios
    if (!isManager(req.user) && lead.corretor_id !== req.user.id) {
      return res.status(403).json({ error: 'Sem permissão' });
    }
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar lead' });
  }
});

app.post('/leads', requireAuth, async (req, res) => {
  try {
    const { nome, whatsapp, email } = req.body;
    if (!nome || !whatsapp) return res.status(400).json({ error: 'Nome e WhatsApp são obrigatórios' });

    const lead = await prisma.lead.create({
      data: {
        nome,
        whatsapp,
        email,
        etapa: 'novo',
        corretor_id: req.user.id, // dono do lead
      }
    });

    res.status(201).json(lead);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao salvar lead' });
  }
});

app.put('/leads/:id/etapa', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { etapa } = req.body;

    // Corretor só altera os próprios leads
    if (!isManager(req.user)) {
      const dono = await prisma.lead.findUnique({ where: { id } });
      if (!dono || dono.corretor_id !== req.user.id) {
        return res.status(403).json({ error: 'Você só pode alterar seus próprios leads.' });
      }
    }

    // 1º contato: registra quando o lead sai de "novo" pela primeira vez (para SLA / tempo de resposta)
    const atual = await prisma.lead.findUnique({ where: { id } });
    const marca1oContato = (etapa && etapa !== 'novo' && atual && !atual.primeiro_contato_em);
    const lead = await prisma.lead.update({
      where: { id },
      data: marca1oContato ? { etapa, primeiro_contato_em: new Date() } : { etapa }
    });

    // Notifica documentos pendentes ao entrar na etapa "documentos"
    if (etapa === 'documentos' && lead.corretor_id) {
      const obrig = await prisma.tipo_documento.count({ where: { obrigatorio: true, ativo: true } }).catch(() => 0);
      const enviados = await prisma.documento_cliente.count({ where: { lead_id: id } }).catch(() => 0);
      if (obrig > enviados) await notificarCorretor(lead.corretor_id, 'Documentos pendentes 📄', `${lead.nome} tem ${obrig - enviados} documento(s) obrigatório(s) faltando.`);
    }

    // Disparo de E-mail se a etapa for 'proposta' e o lead tiver e-mail
    if (etapa === 'proposta' && lead.email) {
      const emailHtml = `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #0ea5e9; color: #fff; padding: 20px; text-align: center;">
            <h2 style="margin: 0;">Sua Proposta de Plano de Saúde</h2>
          </div>
          <div style="padding: 20px;">
            <p>Olá <b>${lead.nome}</b>,</p>
            <p>Conforme conversamos, estou enviando a proposta comercial com as melhores opções para você.</p>
            <p>Em anexo você encontra o detalhamento completo dos planos, carências e valores.</p>
            <br>
            <p>Qualquer dúvida, basta me responder por aqui ou pelo WhatsApp.</p>
            <p>Um abraço!</p>
          </div>
        </div>
      `;
      // Simulando o envio de um PDF anexado (neste caso não estou criando arquivo físico para evitar erros se não existir)
      await sendEmail({
        to: lead.email,
        subject: 'Sua Proposta - CRM Saúde',
        html: emailHtml
      });
    }

    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar etapa do lead' });
  }
});

app.get('/propostas/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const proposta = await prisma.proposta.findUnique({
      where: { id }
    });
    
    if (!proposta) {
      return res.status(404).json({ error: 'Proposta não encontrada.' });
    }
    
    const branding = await brandingProposta(proposta);
    const validade = new Date(new Date(proposta.createdAt).getTime() + 24 * 3600 * 1000); // 24h
    const dados = JSON.parse(proposta.dados_json);
    const expirada = !dados.aprovado && Date.now() > validade.getTime();
    res.json({ id: proposta.id, dados, branding, createdAt: proposta.createdAt, validade: validade.toISOString(), expirada });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar a proposta' });
  }
});

// Gera (ou reusa) o PDF de uma proposta e devolve o caminho /uploads/...
// Branding do corretor dono da proposta (nome, logo, contatos) para personalizar página/PDF
async function brandingProposta(proposta) {
  let corretor = null, lp = null, ws = null;
  if (proposta.corretor_id) {
    corretor = await prisma.corretor.findUnique({ where: { id: proposta.corretor_id } }).catch(() => null);
    lp = await prisma.landing_page.findUnique({ where: { corretor_id: proposta.corretor_id } }).catch(() => null);
    // Se o corretor pertence a uma corretora (admin), usa os dados da empresa (Workspace) do admin
    const donoWs = corretor?.role === 'admin' ? proposta.corretor_id : (corretor?.admin_id || proposta.corretor_id);
    ws = await prisma.workspace.findUnique({ where: { corretor_id: donoWs } }).catch(() => null);
  }
  return {
    corretor_nome: corretor?.nome || ws?.nome_empresa || null,
    empresa: ws?.nome_empresa || null,
    corretor_whatsapp: lp?.whatsapp || corretor?.whatsapp || ws?.telefone || null,
    corretor_email: lp?.email || corretor?.email || ws?.email || null,
    corretor_telefone: lp?.telefone || ws?.telefone || null,
    logo_url: lp?.logo_url || null,
    titulo: lp?.titulo || ws?.nome_empresa || null,
    cor: lp?.cor || null,
  };
}

async function pdfDaProposta(propostaId) {
  const proposta = await prisma.proposta.findUnique({ where: { id: propostaId } });
  if (!proposta) return null;
  const caminhoFs = `uploads/proposta_${propostaId}.pdf`;
  if (fs.existsSync(caminhoFs)) return '/' + caminhoFs;
  try {
    const branding = await brandingProposta(proposta);
    return await gerarPdfProposta({ id: propostaId, dados: JSON.parse(proposta.dados_json), branding });
  } catch (e) { console.error('PDF erro:', e.message); return null; }
}

// Baixar/abrir o PDF da proposta
app.get('/propostas/:id/pdf', async (req, res) => {
  try {
    const url = await pdfDaProposta(req.params.id);
    if (!url) return res.status(404).send('Proposta não encontrada');
    res.redirect(url);
  } catch (e) { res.status(500).send('Erro ao gerar PDF'); }
});

// Endpoint de Aprovação Digital da Proposta
// Envia um código de confirmação (OTP) no WhatsApp do cliente para assinar a proposta
app.post('/propostas/:id/assinatura/enviar-codigo', async (req, res) => {
  try {
    const proposta = await prisma.proposta.findUnique({ where: { id: req.params.id } });
    if (!proposta) return res.status(404).json({ error: 'Proposta não encontrada.' });
    const dados = JSON.parse(proposta.dados_json);
    if (dados.aprovado) return res.status(400).json({ error: 'Esta proposta já foi assinada.' });
    if (Date.now() > new Date(proposta.createdAt).getTime() + 24 * 3600 * 1000) return res.status(410).json({ error: 'Proposta expirada (válida por 24h).' });
    const numero = String(req.body.whatsapp || '').replace(/\D/g, '');
    if (numero.length < 10) return res.status(400).json({ error: 'Informe um WhatsApp válido com DDD.' });
    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    dados._assinatura_codigo = { codigo, numero, expira: Date.now() + 10 * 60 * 1000 };
    await prisma.proposta.update({ where: { id: proposta.id }, data: { dados_json: JSON.stringify(dados) } });
    await enviarWaNumero(numero, `🔐 *Código de assinatura*\nSeu código para assinar a proposta é: *${codigo}*\n\nVálido por 10 minutos. Não compartilhe com ninguém.`);
    res.json({ ok: true, numero_mascarado: numero.slice(0, 4) + '****' + numero.slice(-2) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar o código.' }); }
});

app.post('/propostas/:id/aprovar', async (req, res) => {
  try {
    const { id } = req.params;
    const proposta = await prisma.proposta.findUnique({ where: { id } });
    if (!proposta) return res.status(404).json({ error: 'Proposta não encontrada.' });
    
    let dadosJson = JSON.parse(proposta.dados_json);
    // Proposta vale 24h: depois disso, não pode mais assinar (a menos que já estivesse assinada)
    const validadeMs = new Date(proposta.createdAt).getTime() + 24 * 3600 * 1000;
    if (!dadosJson.aprovado && Date.now() > validadeMs) {
      return res.status(410).json({ error: 'Esta proposta expirou (válida por 24h). Peça uma nova ao corretor.' });
    }
    const b = req.body || {};
    const cpf = String(b.assinante_cpf || '').replace(/\D/g, '');
    // Assinatura completa (formulário): nome + CPF válido + aceite são obrigatórios.
    const ehAssinaturaCompleta = !!(b.assinante_nome || b.assinante_cpf || b.dependentes || b.plano_escolhido);
    if (ehAssinaturaCompleta && (!b.assinante_nome || cpf.length !== 11 || !(b.aceite === true || b.aceite === 'true'))) {
      return res.status(400).json({ error: 'Para assinar: nome, CPF válido (11 dígitos) e aceite são obrigatórios.' });
    }
    // CPF de TODOS os dependentes é obrigatório
    if (ehAssinaturaCompleta && Array.isArray(b.dependentes)) {
      for (const d of b.dependentes) {
        if (!d) continue;
        if (String(d.cpf || '').replace(/\D/g, '').length !== 11) {
          return res.status(400).json({ error: 'O CPF de todos os dependentes é obrigatório (11 dígitos).' });
        }
      }
    }
    // Confirmação por código (OTP) enviado no WhatsApp
    if (ehAssinaturaCompleta) {
      const cod = dadosJson._assinatura_codigo;
      if (!cod) return res.status(400).json({ error: 'Solicite o código de confirmação no WhatsApp antes de assinar.' });
      if (Date.now() > cod.expira) return res.status(410).json({ error: 'Código expirado. Solicite um novo.' });
      if (String(b.codigo || '').replace(/\D/g, '') !== cod.codigo) return res.status(401).json({ error: 'Código incorreto. Confira o código enviado no seu WhatsApp.' });
    }
    dadosJson.aprovado = true;
    dadosJson.aprovado_em = new Date().toISOString();
    // Assinatura digital: dados completos do titular + dependentes + plano escolhido
    dadosJson.assinatura = {
      nome: b.assinante_nome || dadosJson.nome || null,
      cpf,
      whatsapp: b.assinante_whatsapp || dadosJson.whatsapp || proposta.cliente_whatsapp || null,
      email: b.assinante_email || null,
      endereco: b.assinante_endereco || null,
      nascimento: b.assinante_nascimento || null,
      plano_escolhido: b.plano_escolhido || null, // { operadora, plano, total }
      dependentes: Array.isArray(b.dependentes) ? b.dependentes.filter(d => d && (d.nome || d.idade)) : [],
      aceite: true,
      // Comprovação da assinatura: horário, número confirmado por WhatsApp e localização (se autorizada)
      assinado_em: new Date().toISOString(),
      numero_confirmado: dadosJson._assinatura_codigo?.numero || null,
      localizacao: (b.localizacao && b.localizacao.lat) ? { lat: b.localizacao.lat, lng: b.localizacao.lng, precisao_m: b.localizacao.precisao || null } : null,
      ip: (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString().split(',')[0],
    };
    delete dadosJson._assinatura_codigo; // código usado, descarta

    await prisma.proposta.update({
      where: { id },
      data: { dados_json: JSON.stringify(dadosJson), cliente_whatsapp: dadosJson.assinatura.whatsapp || proposta.cliente_whatsapp }
    });
    // Atualiza o lead com o WhatsApp informado na assinatura
    if (proposta.lead_id && dadosJson.assinatura.whatsapp) {
      await prisma.lead.update({ where: { id: proposta.lead_id }, data: { whatsapp: String(dadosJson.assinatura.whatsapp).replace(/\D/g, '') } }).catch(() => {});
    }
    
    // Opcional: Avançar etapa do lead para "ganho"
    if (proposta.lead_id) {
      await prisma.lead.update({
        where: { id: proposta.lead_id },
        data: { etapa: 'ganho' }
      });
    }
    // Notifica as 2 partes: corretor (sistema + WhatsApp) e cliente (WhatsApp)
    const assinante = dadosJson.assinatura?.nome || proposta.cliente_nome || 'O cliente';
    if (proposta.corretor_id) await notificarCorretor(proposta.corretor_id, 'Proposta assinada! ✍️🎉', `${assinante} assinou/aprovou a proposta digitalmente.`, 'financeiro');
    if (proposta.cliente_whatsapp) await enviarWaNumero(proposta.cliente_whatsapp, `✅ *Proposta assinada com sucesso!*\nObrigado, ${assinante}. Recebemos sua aprovação e um corretor dará sequência. 🙌`);

    res.json({ success: true, message: 'Proposta assinada com sucesso!' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao aprovar proposta' });
  }
});

// ====== WhatsApp Chat ======

app.get('/api/chat/contacts', requireAuth, async (req, res) => {
  try {
    // Cada conversa tem dono (corretor_id = corretor cujo número recebeu a mensagem).
    // Escopo: corretor vê só as suas; admin vê as suas + as da equipe; superadmin tudo.
    const where = await escopoWhere(req.user);
    const chats = await prisma.whatsapp_chat.findMany({
      where,
      orderBy: { last_message_at: 'desc' },
      take: 300, // paginação básica (mais recentes)
    });
    // Nome de exibição: nome real (com letras) > telefone real formatado > código (@lid) como último recurso.
    const temLetra = (s) => /[a-zA-ZÀ-ſ]/.test(String(s || ''));
    const fmtTel = (d) => {
      d = String(d || '').replace(/\D/g, '');
      if (d.length >= 12 && d.startsWith('55')) { const ddd = d.slice(2, 4), n = d.slice(4); return `+55 ${ddd} ${n.length > 8 ? n.slice(0, 5) + '-' + n.slice(5) : n.slice(0, 4) + '-' + n.slice(4)}`; }
      return '+' + d;
    };
    const ehLid = (jid) => String(jid || '').includes('@lid');
    const display = (c) => {
      if (temLetra(c.nome)) return c.nome;                         // nome do contato
      if (c.numero) return fmtTel(c.numero);                       // telefone real capturado
      if (c.remote_jid && c.remote_jid.includes('@s.whatsapp.net')) return fmtTel(c.remote_jid.split('@')[0]);
      return ehLid(c.remote_jid) ? 'Contato (sem número)' : (c.nome || (c.remote_jid || '').split('@')[0] || 'Contato');
    };
    res.json(chats.map(c => ({ ...c, nome: display(c) })));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar contatos' });
  }
});

// Ações na conversa: resolver / bloquear / reabrir / transferir
app.patch('/api/chat/:id', requireAuth, async (req, res) => {
  try {
    const data = {};
    if (req.body.status !== undefined) data.status = req.body.status; // resolvido | bloqueado | null(reaberto)
    if (req.body.corretor_id !== undefined) data.corretor_id = req.body.corretor_id || null;
    const chat = await prisma.whatsapp_chat.update({ where: { id: req.params.id }, data });
    res.json(chat);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao atualizar conversa' }); }
});

// Limpar conversas em massa (só gestor). escopo: historico | nao_atribuidas | todas
app.post('/api/chat/limpar', requireAuth, requireManager, async (req, res) => {
  try {
    const escopo = req.body.escopo || 'historico';
    let where = {};
    if (escopo === 'historico') where = { status: 'historico' };
    else if (escopo === 'nao_atribuidas') where = { lead_id: null, corretor_id: null };
    else if (escopo === 'todas') where = {};
    else return res.status(400).json({ error: 'escopo inválido' });
    // Só apaga dentro do escopo de visibilidade: admin não apaga conversas de outras equipes.
    const dono = await escopoWhere(req.user);
    where = { AND: [where, dono] };
    // Apaga por RELAÇÃO (não por lista de ids) — evita o limite de 999 variáveis do SQLite
    // que estourava com milhares de conversas.
    await prisma.whatsapp_message.deleteMany({ where: { chat: where } });
    const r = await prisma.whatsapp_chat.deleteMany({ where });
    res.json({ ok: true, removidas: r.count });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao limpar conversas' }); }
});

// Excluir conversa (e mensagens) — apaga do banco. Só o dono/gestor do escopo pode.
app.delete('/api/chat/:id', requireAuth, async (req, res) => {
  try {
    const chat = await prisma.whatsapp_chat.findUnique({ where: { id: req.params.id } });
    if (!chat) return res.status(404).json({ error: 'Conversa não encontrada' });
    const ids = await corretoresVisiveis(req.user); // null = superadmin (tudo)
    if (ids !== null && !(chat.corretor_id && ids.includes(chat.corretor_id))) {
      return res.status(403).json({ error: 'Sem permissão para excluir esta conversa.' });
    }
    await prisma.whatsapp_message.deleteMany({ where: { chat_id: req.params.id } });
    await prisma.whatsapp_chat.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao excluir conversa' }); }
});

// Converte uma conversa (histórico antigo) em lead, sob demanda
app.post('/api/chat/:id/lead', requireAuth, async (req, res) => {
  try {
    const chat = await prisma.whatsapp_chat.findUnique({ where: { id: req.params.id } });
    if (!chat) return res.status(404).json({ error: 'Conversa não encontrada' });
    if (chat.lead_id) return res.json({ ok: true, lead_id: chat.lead_id, message: 'Já era um lead.' });
    const destino = chat.corretor_id || req.user.id;
    const lead = await prisma.lead.create({
      data: { nome: chat.nome || chat.remote_jid.split('@')[0], whatsapp: chat.remote_jid.split('@')[0], etapa: 'novo', corretor_id: destino },
    });
    await prisma.whatsapp_chat.update({ where: { id: chat.id }, data: { lead_id: lead.id } });
    res.status(201).json({ ok: true, lead_id: lead.id });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao converter em lead' }); }
});

// Finalizar conversa: marca resolvida + envia pesquisa de satisfação ao cliente
app.post('/api/chat/:id/finalizar', requireAuth, async (req, res) => {
  try {
    const chat = await prisma.whatsapp_chat.findUnique({ where: { id: req.params.id } });
    if (!chat) return res.status(404).json({ error: 'Conversa não encontrada' });
    await prisma.whatsapp_chat.update({ where: { id: chat.id }, data: { status: 'finalizado' } });
    // cria a pesquisa pendente
    await prisma.pesquisa_satisfacao.create({ data: { chat_id: chat.id, lead_id: chat.lead_id || null, corretor_id: chat.corretor_id || req.user.id, cliente_nome: chat.nome, numero: numeroParaEnvio(chat), status: 'pendente' } });
    const texto = `Obrigado pelo contato! 🙏\n\nComo você avalia nosso atendimento? Responda com uma *nota de 1 a 5* ⭐ (pode incluir um comentário).`;
    const numero = numeroParaEnvio(chat);
    if (numero) await enviarWa(numero, chat, texto);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao finalizar' }); }
});

// Lista de pesquisas de satisfação + ranking/estatísticas
app.get('/pesquisas', requireAuth, requireManager, async (req, res) => {
  try {
    const where = req.user.role === 'admin' ? { OR: [{ corretor_id: req.user.id }, { corretor_id: { in: (await prisma.corretor.findMany({ where: { admin_id: req.user.id }, select: { id: true } })).map(c => c.id) } }] } : {};
    const respondidas = await prisma.pesquisa_satisfacao.findMany({ where: { ...where, status: 'respondida' }, orderBy: { respondido_em: 'desc' }, take: 300 });
    const total = respondidas.length;
    const media = total ? (respondidas.reduce((s, p) => s + (p.estrelas || 0), 0) / total) : 0;
    const dist = [1, 2, 3, 4, 5].map(n => ({ estrelas: n, qtd: respondidas.filter(p => p.estrelas === n).length }));
    // ranking por corretor
    const corretores = await prisma.corretor.findMany();
    const nomeC = {}; corretores.forEach(c => { nomeC[c.id] = c.nome; });
    const porCor = {};
    respondidas.forEach(p => { const k = p.corretor_id || '—'; const m = porCor[k] || (porCor[k] = { corretor: nomeC[k] || '—', total: 0, soma: 0 }); m.total++; m.soma += (p.estrelas || 0); });
    const ranking = Object.values(porCor).map(m => ({ corretor: m.corretor, total: m.total, media: m.total ? (m.soma / m.total) : 0 })).sort((a, b) => b.media - a.media);
    res.json({ respostas: respondidas, total, media, dist, ranking });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro nas pesquisas' }); }
});

app.get('/api/chat/:id/messages', async (req, res) => {
  try {
    const { id } = req.params;
    const messages = await prisma.whatsapp_message.findMany({
      where: { chat_id: id },
      orderBy: { timestamp: 'asc' }
    });
    // zera o "não lidas" — best-effort (não derruba se a conversa já foi apagada)
    await prisma.whatsapp_chat.update({ where: { id }, data: { unread_count: 0 } }).catch(() => {});
    res.json(messages);
  } catch (error) {
    console.error('messages:', error.message);
    res.json([]); // sempre array, pro front não quebrar no .map
  }
});

app.post('/api/chat/send', async (req, res) => {
  try {
    const { chat_id, text } = req.body;
    
    const chat = await prisma.whatsapp_chat.findUnique({ where: { id: chat_id } });
    if (!chat) return res.status(404).json({ error: 'Chat não encontrado' });

    // Enviar mensagem real pela Evolution API
    const instanceName = EVOLUTION_INSTANCE; // nome da instância configurada (via .env)
    const numero = numeroParaEnvio(chat);
    if (!numero) return res.status(422).json({ error: 'Contato sem telefone conhecido (jid @lid). Aguarde uma mensagem do cliente para capturar o número.' });

    try {
      await fetch(`${EVOLUTION_API_URL}/message/sendText/${instanceName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': EVOLUTION_API_KEY
        },
        body: JSON.stringify({
          number: numero,
          options: { delay: 1200, presence: 'composing' },
          textMessage: { text }
        })
      });
    } catch(e) {
      console.log('Falha ao enviar p/ Evolution, salvando no DB mesmo assim. Erro:', e.message);
    }

    const newMessage = await prisma.whatsapp_message.create({
      data: {
        chat_id,
        sender_type: 'me',
        text,
        status: 'sent'
      }
    });

    await prisma.whatsapp_chat.update({
      where: { id: chat_id },
      data: { 
        last_message: text,
        last_message_at: new Date()
      }
    });

    res.status(201).json(newMessage);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao enviar mensagem' });
  }
});

// Enviar MÍDIA (imagem/vídeo/documento) ou ÁUDIO de voz pelo chat
app.post('/api/chat/send-media', upload.single('arquivo'), async (req, res) => {
  try {
    const { chat_id, tipo } = req.body; // tipo: image|video|document|audio
    const chat = await prisma.whatsapp_chat.findUnique({ where: { id: chat_id } });
    if (!chat || !req.file) return res.status(400).json({ error: 'Dados inválidos' });
    const numero = numeroParaEnvio(chat);
    if (!numero) return res.status(422).json({ error: 'Contato sem telefone conhecido (@lid).' });
    const b64 = fs.readFileSync(req.file.path).toString('base64');
    const mime = req.file.mimetype;
    const ext = EXT_MIME[mime] || mime.split('/')[1] || 'bin';
    const nome = `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.copyFileSync(req.file.path, `uploads/${nome}`);
    const url = `/uploads/${nome}`;
    try {
      if (tipo === 'audio') {
        await fetch(`${EVOLUTION_API_URL}/message/sendWhatsAppAudio/${EVOLUTION_INSTANCE}`, {
          method: 'POST', headers: EVO_HEADERS,
          body: JSON.stringify({ number: numero, options: { delay: 800, presence: 'recording', encoding: true }, audioMessage: { audio: b64 } }),
        });
      } else {
        await fetch(`${EVOLUTION_API_URL}/message/sendMedia/${EVOLUTION_INSTANCE}`, {
          method: 'POST', headers: EVO_HEADERS,
          body: JSON.stringify({ number: numero, options: { delay: 800 }, mediaMessage: { mediatype: tipo, fileName: req.file.originalname, caption: req.body.caption || '', media: b64 } }),
        });
      }
    } catch (e) { console.log('Falha envio mídia Evolution:', e.message); }
    const msg = await prisma.whatsapp_message.create({ data: { chat_id, sender_type: 'me', text: req.body.caption || '', status: 'sent', media_type: tipo, media_url: url, media_mime: mime, media_filename: req.file.originalname } });
    const preview = { image: '📷 Imagem', audio: '🎤 Áudio', video: '🎬 Vídeo', document: '📄 ' + req.file.originalname }[tipo] || 'Mídia';
    await prisma.whatsapp_chat.update({ where: { id: chat_id }, data: { last_message: preview, last_message_at: new Date() } });
    try { fs.unlinkSync(req.file.path); } catch {}
    res.status(201).json(msg);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar mídia' }); }
});

// Anexar um documento/imagem recebido no chat ao GED do cliente (lead)
app.post('/api/chat/message/:id/to-ged', requireAuth, async (req, res) => {
  try {
    const m = await prisma.whatsapp_message.findUnique({ where: { id: req.params.id }, include: { chat: true } });
    if (!m || !m.media_url) return res.status(400).json({ error: 'Mensagem sem arquivo' });
    let leadId = m.chat?.lead_id;
    if (!leadId) {
      // cria o lead a partir da conversa se ainda não existir
      const lead = await prisma.lead.create({ data: { nome: m.chat?.nome || 'Cliente', whatsapp: m.chat?.remote_jid?.split('@')[0] || null, etapa: 'novo', corretor_id: req.user.id } });
      leadId = lead.id;
      await prisma.whatsapp_chat.update({ where: { id: m.chat.id }, data: { lead_id: leadId } });
    }
    const doc = await prisma.documento_cliente.create({
      data: { lead_id: leadId, tipo_documento_id: req.body.tipo_documento_id || null, nome_arquivo: m.media_filename || ('arquivo.' + (EXT_MIME[m.media_mime] || 'bin')), arquivo_url: m.media_url },
    });
    res.status(201).json({ ok: true, documento: doc, lead_id: leadId });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao enviar ao GED' }); }
});

// Webhook da Evolution
// Chama o LLM configurado (Claude ou OpenAI) e retorna a resposta
async function chamarLLM(cfg, mensagem) {
  if (cfg.provedor === 'openai') {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ model: cfg.modelo || 'gpt-4o-mini', max_tokens: 500, messages: [{ role: 'system', content: cfg.prompt || '' }, { role: 'user', content: mensagem }] }),
    });
    const j = await r.json().catch(() => ({}));
    return j?.choices?.[0]?.message?.content || null;
  }
  // Claude / Anthropic
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: cfg.modelo || 'claude-haiku-4-5-20251001', max_tokens: 500, system: cfg.prompt || '', messages: [{ role: 'user', content: mensagem }] }),
  });
  const j = await r.json().catch(() => ({}));
  return j?.content?.[0]?.text || null;
}

// Envia texto pelo WhatsApp (Evolution) e registra no chat
async function enviarWa(numero, chat, texto, opcoes) {
  const msg = (opcoes && opcoes.length) ? `${texto}\n\n${opcoes.map((o, i) => `${i + 1}) ${o}`).join('\n')}` : texto;
  try {
    await fetch(`${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE}`, {
      method: 'POST', headers: EVO_HEADERS,
      body: JSON.stringify({ number: numero, options: { delay: 1000, presence: 'composing' }, textMessage: { text: msg } }),
    });
  } catch (e) { /* ignora falha de envio */ }
  await prisma.whatsapp_message.create({ data: { chat_id: chat.id, sender_type: 'me', text: msg, status: 'sent' } });
  await prisma.whatsapp_chat.update({ where: { id: chat.id }, data: { last_message: msg, last_message_at: new Date() } });
}

// Envia texto pro WhatsApp de um número (sem precisar de chat) — usado em notificações
async function enviarWaNumero(numero, texto) {
  const n = String(numero || '').replace(/\D/g, '');
  if (!n) return;
  try {
    const inst = await instanciaNotif(); // usa a instância de notificações (ou a única)
    await fetch(`${EVOLUTION_API_URL}/message/sendText/${inst}`, {
      method: 'POST', headers: EVO_HEADERS,
      body: JSON.stringify({ number: n.startsWith('55') ? n : '55' + n, options: { delay: 600 }, textMessage: { text: texto } }),
    });
  } catch (e) { /* ignora */ }
}

// Notifica um corretor pelo SISTEMA (sino) e pelo WhatsApp
async function notificarCorretor(corretorId, titulo, mensagem, tipo = 'aviso') {
  if (!corretorId) return;
  await prisma.notificacao.create({ data: { corretor_id: corretorId, titulo, mensagem, tipo } }).catch(() => {});
  try {
    const cfg = await prisma.app_config.findUnique({ where: { chave: 'notif_whatsapp' } }).catch(() => null);
    const ativo = cfg ? (JSON.parse(cfg.valor).ativo !== false) : true; // por padrão liga
    if (!ativo) return;
    const c = await prisma.corretor.findUnique({ where: { id: corretorId } });
    if (c?.whatsapp) await enviarWaNumero(c.whatsapp, `🔔 *${titulo}*\n${mensagem}`);
  } catch (e) { /* ignora */ }
}

// Robô do WhatsApp = mesmo fluxo de perguntas fixas do widget (sem IA).
// Desligado por padrão; liga via app_config 'bot' { ativo:true, owner:"<corretor_id>" }.
async function responderRobo(chat, mensagem) {
  const c = await prisma.app_config.findUnique({ where: { chave: 'bot' } });
  const cfg = c ? JSON.parse(c.valor) : {};
  if (!cfg.ativo) return;
  const numero = numeroParaEnvio(chat);
  if (!numero) return;
  const chave = 'wa_' + chat.remote_jid;
  let s = await prisma.bot_sessao.findUnique({ where: { chave } });
  if (!s) {
    await prisma.bot_sessao.create({ data: { chave, canal: 'whatsapp', owner_slug: cfg.owner || chat.corretor_id || null, etapa: 0, dados: JSON.stringify({ whatsapp: numero }) } });
    return enviarWa(numero, chat, BOT_STEPS[0].pergunta({}));
  }
  const r = await avancarBot(s, mensagem);
  await enviarWa(numero, chat, r.resposta, r.opcoes);
  // Ao finalizar, envia o PDF da proposta como documento
  if (r.finalizado && r.proposta_id) {
    try {
      const url = await pdfDaProposta(r.proposta_id);
      if (url) {
        const b64 = fs.readFileSync('.' + url).toString('base64');
        await fetch(`${EVOLUTION_API_URL}/message/sendMedia/${EVOLUTION_INSTANCE}`, {
          method: 'POST', headers: EVO_HEADERS,
          body: JSON.stringify({ number: numero, options: { delay: 800 }, mediaMessage: { mediatype: 'document', fileName: `Proposta_${(JSON.parse(s.dados || '{}').nome || 'cliente')}.pdf`, caption: 'Sua proposta em PDF 📄', media: b64 } }),
        });
        await prisma.whatsapp_message.create({ data: { chat_id: chat.id, sender_type: 'me', text: 'Proposta (PDF)', status: 'sent', media_type: 'document', media_url: url, media_mime: 'application/pdf', media_filename: 'Proposta.pdf' } }).catch(() => {});
      }
    } catch (e) { console.log('Falha ao enviar PDF no WhatsApp:', e.message); }
  }
}

// ---- Resolve o número real (telefone) quando o jid vem como @lid ----
function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
function jidEhTelefone(jid) { return typeof jid === 'string' && jid.includes('@s.whatsapp.net'); }
function deriveNumeroReal(msg) {
  // Procura um jid de telefone (@s.whatsapp.net) em vários campos que a Evolution pode mandar
  const cand = [msg?.key?.senderPn, msg?.key?.participantPn, msg?.key?.remoteJidAlt, msg?.senderPn, msg?.key?.participant, msg?.key?.remoteJid];
  for (const c of cand) { if (jidEhTelefone(c)) return soDigitos(c.split('@')[0]); }
  return null;
}
// Número a usar no envio: prioriza o telefone guardado; senão usa o jid se não for @lid
function numeroParaEnvio(chat) {
  if (chat?.numero) return chat.numero;
  const jid = chat?.remote_jid || '';
  if (jid.includes('@lid')) return null; // sem telefone conhecido
  return soDigitos(jid.split('@')[0]);
}

// Busca a foto de perfil do contato na Evolution e salva no chat (assíncrono, best-effort)
async function atualizarAvatar(chatId, numero) {
  if (!numero) return;
  try {
    const r = await fetch(`${EVOLUTION_API_URL}/chat/fetchProfilePictureUrl/${EVOLUTION_INSTANCE}`, {
      method: 'POST', headers: EVO_HEADERS, body: JSON.stringify({ number: numero }),
    });
    const j = await r.json().catch(() => null);
    const url = j?.profilePictureUrl || j?.url || null;
    if (url) await prisma.whatsapp_chat.update({ where: { id: chatId }, data: { avatar: url } }).catch(() => {});
  } catch (e) { /* ignora */ }
}

// ---- Mídia do WhatsApp (receber/enviar imagem, áudio, vídeo, documento) ----
const EXT_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'video/mp4': 'mp4', 'application/pdf': 'pdf' };
function tipoMidia(m) {
  const msg = m.message || {};
  if (msg.imageMessage) return { tipo: 'image', mime: msg.imageMessage.mimetype, caption: msg.imageMessage.caption || '' };
  if (msg.audioMessage) return { tipo: 'audio', mime: msg.audioMessage.mimetype, caption: '' };
  if (msg.videoMessage) return { tipo: 'video', mime: msg.videoMessage.mimetype, caption: msg.videoMessage.caption || '' };
  if (msg.documentMessage) return { tipo: 'document', mime: msg.documentMessage.mimetype, filename: msg.documentMessage.fileName || 'documento', caption: '' };
  if (msg.documentWithCaptionMessage?.message?.documentMessage) { const d = msg.documentWithCaptionMessage.message.documentMessage; return { tipo: 'document', mime: d.mimetype, filename: d.fileName || 'documento', caption: '' }; }
  return null;
}
function salvarBase64(b64, mime, nomeBase) {
  const ext = EXT_MIME[mime] || (mime ? mime.split('/')[1] : 'bin');
  const nome = `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const caminho = `uploads/${nome}`;
  fs.writeFileSync(caminho, Buffer.from(b64, 'base64'));
  return `/uploads/${nome}`;
}
async function baixarMidiaEvolution(m) {
  // 1) base64 já veio inline no webhook?
  const inline = m?.message?.base64 || m?.base64 || m?.message?.mediaBase64;
  if (inline) return inline;
  // 2) pede à Evolution — tenta com a mensagem completa e, se falhar, só a key
  for (const corpo of [{ message: m }, { message: { key: m.key, message: m.message } }, { message: { key: m.key } }]) {
    try {
      const r = await fetch(`${EVOLUTION_API_URL}/chat/getBase64FromMediaMessage/${EVOLUTION_INSTANCE}`, {
        method: 'POST', headers: EVO_HEADERS, body: JSON.stringify({ ...corpo, convertToMp4: false }),
      });
      const j = await r.json().catch(() => null);
      const b64 = j?.base64 || j?.media || j?.buffer;
      if (b64) return b64;
    } catch (e) { /* tenta o próximo formato */ }
  }
  return null;
}

app.post('/webhook/evolution', async (req, res) => {
  try {
    const { event, instance, data } = req.body;
    // Dono da conexão (corretor cujo número recebeu): carimba todas as conversas dessa instância.
    const ownerInst = await corretorDaInstancia(instance);

    // Histórico ao conectar: cria as conversas antigas (SEM virar lead automático)
    if (event === 'chats.set' || event === 'chats.upsert' || event === 'contacts.upsert') {
      const arr = Array.isArray(data) ? data : (data.chats || data.contacts || []);
      for (const ch of arr) {
        const jid = ch.id || ch.remoteJid || ch.jid;
        if (!jid || String(jid).includes('@g.us') || String(jid).includes('status@')) continue;
        const existe = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: jid } }).catch(() => null);
        if (!existe) {
          await prisma.whatsapp_chat.create({ data: { remote_jid: jid, nome: ch.name || ch.pushName || String(jid).split('@')[0], unread_count: 0, status: 'historico', corretor_id: ownerInst } }).catch(() => {});
        }
      }
      return res.json({ success: true });
    }

    // Histórico de MENSAGENS ao conectar (conteúdo das conversas antigas) — não vira lead
    if (event === 'messages.set') {
      const arr = Array.isArray(data) ? data : (data.messages || []);
      for (const msg of arr) {
        try {
          const jid = msg.key?.remoteJid;
          const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
          if (!jid || !text || String(jid).includes('@g.us') || String(jid).includes('status@')) continue;
          let chat = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: jid } });
          if (!chat) chat = await prisma.whatsapp_chat.create({ data: { remote_jid: jid, nome: msg.pushName || String(jid).split('@')[0], unread_count: 0, status: 'historico', corretor_id: ownerInst } });
          const ts = msg.messageTimestamp ? new Date(Number(msg.messageTimestamp) * 1000) : new Date();
          await prisma.whatsapp_message.create({ data: { chat_id: chat.id, sender_type: msg.key?.fromMe ? 'me' : 'client', text, status: 'delivered', timestamp: ts } }).catch(() => {});
          await prisma.whatsapp_chat.update({ where: { id: chat.id }, data: { last_message: text, last_message_at: ts } }).catch(() => {});
        } catch (e) { /* ignora item inválido */ }
      }
      return res.json({ success: true });
    }

    if (event === 'messages.upsert') {
      const msgs = Array.isArray(data) ? data : (data.messages || [data]);
      for (const msg of msgs) {
        if (!msg.key.fromMe) {
         try {
          const remoteJid = msg.key.remoteJid;
          const numeroReal = deriveNumeroReal(msg);
          const midia = tipoMidia(msg);
          const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || (midia ? (midia.caption || '') : '');

          if ((!text && !midia) || remoteJid.includes('@g.us')) continue; // Ignora grupos / vazias

          const preview = text || (midia ? ({ image: '📷 Imagem', audio: '🎤 Áudio', video: '🎬 Vídeo', document: '📄 ' + (midia.filename || 'Documento') }[midia.tipo]) : '');

          let chat = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: remoteJid } });
          let isNew = false;
          if (!chat) {
            isNew = true;
            chat = await prisma.whatsapp_chat.create({
              data: {
                remote_jid: remoteJid,
                numero: numeroReal,
                nome: msg.pushName || remoteJid.split('@')[0],
                unread_count: 1,
                last_message: preview,
                last_message_at: new Date(),
                corretor_id: ownerInst, // dono = corretor cujo número recebeu
              }
            });
            // Conversa NOVA → vira lead automaticamente (histórico antigo não, pelo timestamp)
            const ts = Number(msg.messageTimestamp || 0) * 1000;
            const recente = !ts || (Date.now() - ts) < 10 * 60 * 1000; // últimos 10 min
            if (recente) {
              // Se o número é de um corretor específico, o lead é dele. Senão, distribui.
              let destino = ownerInst;
              if (!destino) {
                const cfgBot = await prisma.app_config.findUnique({ where: { chave: 'bot' } }).catch(() => null);
                const owner = (cfgBot ? (JSON.parse(cfgBot.valor).owner) : null) || null;
                destino = await donoDoLead(owner);
              }
              const lead = await prisma.lead.create({
                data: { nome: chat.nome || remoteJid.split('@')[0], whatsapp: remoteJid.split('@')[0], etapa: 'novo', corretor_id: destino },
              });
              chat = await prisma.whatsapp_chat.update({ where: { id: chat.id }, data: { lead_id: lead.id, corretor_id: destino } });
              if (destino) await notificarCorretor(destino, 'Novo lead pelo WhatsApp! 💬', `${chat.nome} iniciou conversa.`);
            }
          } else {
            chat = await prisma.whatsapp_chat.update({
              where: { id: chat.id },
              data: {
                unread_count: chat.unread_count + 1,
                numero: chat.numero || numeroReal || undefined,
                corretor_id: chat.corretor_id || ownerInst || undefined, // carimba dono se ainda não tem
                last_message: preview,
                last_message_at: new Date()
              }
            });
          }

          // Foto de perfil (best-effort, só se ainda não tem)
          if (!chat.avatar) atualizarAvatar(chat.id, numeroParaEnvio(chat)).catch(() => {});

          // Mídia: baixa da Evolution e salva o arquivo
          let mediaFields = {};
          if (midia) {
            const b64 = await baixarMidiaEvolution(msg);
            if (b64) {
              const url = salvarBase64(b64, midia.mime, midia.filename);
              mediaFields = { media_type: midia.tipo, media_url: url, media_mime: midia.mime, media_filename: midia.filename || null };
            }
          }

          await prisma.whatsapp_message.create({
            data: {
              chat_id: chat.id,
              sender_type: 'client',
              text: text || '',
              status: 'delivered',
              ...mediaFields,
            }
          });

          // Anexo do cliente vira documento do cliente (GED) — SÓ PDF e imagem
          if (mediaFields.media_url && chat.lead_id && (mediaFields.media_type === 'document' && mediaFields.media_mime === 'application/pdf' || mediaFields.media_type === 'image')) {
            await prisma.documento_cliente.create({ data: { lead_id: chat.lead_id, nome_arquivo: mediaFields.media_filename || ('anexo.' + (mediaFields.media_type === 'image' ? 'jpg' : 'pdf')), arquivo_url: mediaFields.media_url } }).catch(() => {});
          }

          // Resposta de pesquisa de satisfação pendente? (nota 1 a 5)
          if (text) {
            const pend = await prisma.pesquisa_satisfacao.findFirst({ where: { chat_id: chat.id, status: 'pendente' }, orderBy: { criado_em: 'desc' } }).catch(() => null);
            if (pend) {
              const nota = (text.match(/[1-5]/) || [])[0];
              if (nota) {
                await prisma.pesquisa_satisfacao.update({ where: { id: pend.id }, data: { estrelas: parseInt(nota), mensagem: text, status: 'respondida', respondido_em: new Date() } }).catch(() => {});
                await enviarWa(numeroParaEnvio(chat) || remoteJid.split('@')[0], chat, 'Obrigado pela sua avaliação! ⭐ Sua opinião é muito importante. 🙌').catch(() => {});
                continue; // não aciona o robô com a nota
              }
            }
          }

          // Robô responde automaticamente (só a texto)
          if (text) responderRobo(chat, text).catch(e => console.log('Robo erro:', e.message));
         } catch (e) { console.error('upsert msg err:', e?.message); }
        }
      }
    }
    res.json({ success: true });
  } catch(error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Erro no webhook' });
  }
});

// ====== Perfil ======

// ====== Login ======
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Procura o corretor pelo email
    const corretor = await prisma.corretor.findFirst({
      where: { email }
    });

    if (!corretor || !corretor.senha) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos' });
    }

    const isHash = typeof corretor.senha === 'string' && corretor.senha.startsWith('$2');
    let senhaOk = false;

    if (isHash) {
      senhaOk = await bcrypt.compare(password, corretor.senha);
    } else {
      // Senha legada em texto puro: compara e, se bater, faz upgrade para hash
      senhaOk = corretor.senha === password;
      if (senhaOk) {
        const hash = await bcrypt.hash(password, 10);
        await prisma.corretor.update({ where: { id: corretor.id }, data: { senha: hash } });
      }
    }

    if (senhaOk) {
      const st = corretor.status || 'ativo';
      // Aguardando aprovação
      if (st === 'pendente') {
        return res.status(403).json({ error: 'Cadastro aguardando aprovação do administrador.' });
      }
      // Inativo / suspenso
      if (st === 'inativo' || st === 'suspenso') {
        return res.status(403).json({ error: 'Acesso suspenso. Procure o administrador.' });
      }
      // Teste expirado
      if (st === 'trial' && corretor.trial_expira_em && new Date(corretor.trial_expira_em) < new Date()) {
        return res.status(403).json({ error: 'Seu período de teste terminou. Assine um plano para continuar.', trial_expirado: true });
      }
      // Suspensão em cascata: se o admin da equipe está suspenso/inativo, bloqueia o corretor
      if (corretor.admin_id) {
        const adminDono = await prisma.corretor.findUnique({ where: { id: corretor.admin_id } });
        if (adminDono && adminDono.status && (adminDono.status === 'suspenso' || adminDono.status === 'inativo')) {
          return res.status(403).json({ error: 'Equipe suspensa (mensalidade do administrador em aberto).' });
        }
      }

      const role = corretor.role || 'corretor';
      const token = signToken({ id: corretor.id, role });
      const diasTrial = (st === 'trial' && corretor.trial_expira_em)
        ? Math.max(0, Math.ceil((new Date(corretor.trial_expira_em) - new Date()) / 86400000)) : null;
      res.json({ token, user: { id: corretor.id, nome: corretor.nome, email: corretor.email, role, status: st, dias_trial: diasTrial } });
    } else {
      res.status(401).json({ error: 'E-mail ou senha incorretos' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Erro interno no login' });
  }
});

app.get('/api/perfil', async (req, res) => {
  try {
    let corretor = await prisma.corretor.findFirst({
      orderBy: { createdAt: 'asc' }
    });
    
    if (!corretor) {
      corretor = await prisma.corretor.create({
        data: {
          nome: 'Corretor Admin',
          email: 'admin@corretora.com',
          whatsapp: '(11) 99999-9999',
          status: 'ativo'
        }
      });
    }
    res.json(corretor);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar perfil' });
  }
});

app.put('/api/perfil', async (req, res) => {
  try {
    const { nome, email, whatsapp } = req.body;
    const corretor = await prisma.corretor.findFirst({
      orderBy: { createdAt: 'asc' }
    });
    
    if (corretor) {
      const updated = await prisma.corretor.update({
        where: { id: corretor.id },
        data: { nome, email, whatsapp }
      });
      res.json(updated);
    } else {
      res.status(404).json({ error: 'Corretor não encontrado' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar perfil' });
  }
});

// ====== WhatsApp / Evolution: conexão (QR Code) ======

const EVO_HEADERS = { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY };
// URL pública pela qual a Evolution (em container) alcança nossa API
const PUBLIC_WEBHOOK_URL = process.env.PUBLIC_WEBHOOK_URL || 'http://207.58.172.228:3001/webhook/evolution';

async function evoState(instance) {
  try {
    const r = await fetch(`${EVOLUTION_API_URL}/instance/connectionState/${instance}`, { headers: EVO_HEADERS });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.instance?.state || j?.state || null; // 'open' | 'connecting' | 'close'
  } catch (e) {
    return null;
  }
}

function extrairQr(obj) {
  const b64 = obj?.base64 || obj?.qrcode?.base64 ||
    (typeof obj?.qrcode === 'string' ? obj.qrcode : null);
  if (!b64) return null;
  return String(b64).startsWith('data:') ? b64 : `data:image/png;base64,${b64}`;
}

// Aponta o webhook do CRM (formato Evolution v1). Best-effort.
async function setWebhook(instance) {
  try {
    await fetch(`${EVOLUTION_API_URL}/webhook/set/${instance}`, {
      method: 'POST',
      headers: EVO_HEADERS,
      body: JSON.stringify({
        url: PUBLIC_WEBHOOK_URL,
        webhook_by_events: false,
        webhook_base64: true,
        events: ['MESSAGES_UPSERT', 'MESSAGES_SET', 'CHATS_SET', 'CHATS_UPSERT', 'CONTACTS_UPSERT', 'CONNECTION_UPDATE', 'QRCODE_UPDATED'],
      }),
    });
  } catch (e) { /* ignora */ }
}

async function evoConnect(instance) {
  try {
    const r = await fetch(`${EVOLUTION_API_URL}/instance/connect/${instance}`, { headers: EVO_HEADERS });
    const data = await r.json().catch(() => ({}));
    if ((data?.instance?.state || data?.state) === 'open') return { connected: true };
    const qr = extrairQr(data);
    if (qr) return { qrcode: qr };
  } catch (e) { /* ignora */ }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Reconfigura o webhook na instância já conectada (garante que mensagens cheguem ao CRM)
app.post('/api/whatsapp/reconfig', async (req, res) => {
  try {
    await setWebhook(EVOLUTION_INSTANCE);
    let atual = null;
    try { const r = await fetch(`${EVOLUTION_API_URL}/webhook/find/${EVOLUTION_INSTANCE}`, { headers: EVO_HEADERS }); atual = await r.json().catch(() => null); } catch {}
    res.json({ ok: true, webhook: atual });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao reconfigurar webhook' }); }
});

// Gera/retorna o QR Code para conectar o celular à instância (Evolution v1.8.x)
app.get('/api/whatsapp/qrcode', requireAuth, async (req, res) => {
  const canal = req.query.canal === 'notif' ? 'notif' : 'chat';
  const instance = await instanciaChatDoUsuario(req.user, canal);
  try {
    const state = await evoState(instance);
    if (state === 'open') return res.json({ connected: true });

    // Se já existe mas não está conectada, a sessão pode estar corrompida
    // (causa do "não foi possível conectar o dispositivo"). Apaga pra recriar limpa.
    if (state !== null) {
      try { await fetch(`${EVOLUTION_API_URL}/instance/logout/${instance}`, { method: 'DELETE', headers: EVO_HEADERS }); } catch {}
      try { await fetch(`${EVOLUTION_API_URL}/instance/delete/${instance}`, { method: 'DELETE', headers: EVO_HEADERS }); } catch {}
      await sleep(800);
    }

    // Cria do zero (formato v1: SEM "integration"); o QR pode vir já aqui
    try {
      const cr = await fetch(`${EVOLUTION_API_URL}/instance/create`, {
        method: 'POST',
        headers: EVO_HEADERS,
        body: JSON.stringify({ instanceName: instance, qrcode: true, sync_full_history: canal === 'chat' }),
      });
      const created = await cr.json().catch(() => ({}));
      if (canal === 'chat') setWebhook(instance); // só o chat recebe mensagens; notif só envia
      const qr = extrairQr(created);
      if (qr) return res.json({ qrcode: qr });
    } catch (e) { /* segue para o polling do connect */ }

    // Insiste no connect por ~10s (o Baileys leva 1-3s para emitir o QR)
    let last = null;
    for (let i = 0; i < 7; i++) {
      try {
        const r = await fetch(`${EVOLUTION_API_URL}/instance/connect/${instance}`, { headers: EVO_HEADERS });
        last = await r.json().catch(() => ({}));
        if ((last?.instance?.state || last?.state) === 'open') return res.json({ connected: true });
        const qr = extrairQr(last);
        if (qr) return res.json({ qrcode: qr });
      } catch (e) { /* tenta de novo */ }
      await sleep(1400);
    }

    return res.status(502).json({ error: 'QR Code indisponível no momento. A Evolution API está rodando?', raw: last });
  } catch (err) {
    console.error('Erro QR Code WhatsApp:', err.message);
    res.status(500).json({ error: 'Erro ao conectar com a Evolution API.', details: err.message });
  }
});

// Status da conexão (para a tela detectar quando conectou)
app.get('/api/whatsapp/status', requireAuth, async (req, res) => {
  const instance = await instanciaChatDoUsuario(req.user, req.query.canal === 'notif' ? 'notif' : 'chat');
  const state = await evoState(instance);
  res.json({ connected: state === 'open', state: state || 'desconhecido' });
});

// Desconectar a instância do próprio usuário
app.post('/api/whatsapp/logout', requireAuth, async (req, res) => {
  const instance = await instanciaChatDoUsuario(req.user, req.query.canal === 'notif' ? 'notif' : 'chat');
  try {
    await fetch(`${EVOLUTION_API_URL}/instance/logout/${instance}`, { method: 'DELETE', headers: EVO_HEADERS });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao desconectar.', details: err.message });
  }
});

// Sincronizar conversas da Evolution: busca os CONTATOS (número real + nome) e
// grava/atualiza em whatsapp_chat. Usa o endpoint que a instância expõe:
// POST /chat/findContacts/{instance} (retorna id @s.whatsapp.net + pushName).
app.post('/api/whatsapp/sync', requireAuth, async (req, res) => {
  const instance = await instanciaChatDoUsuario(req.user, req.query.canal === 'notif' ? 'notif' : 'chat');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    await setWebhook(instance).catch(() => {}); // garante mensagens futuras no CRM

    const r = await fetch(`${EVOLUTION_API_URL}/chat/findContacts/${instance}`, {
      method: 'POST', headers: EVO_HEADERS, body: JSON.stringify({ where: {} }), signal: ctrl.signal,
    });
    if (!r.ok) return res.status(502).json({ error: `Evolution respondeu ${r.status} ao buscar contatos.` });
    const contatos = await r.json().catch(() => []);

    let criados = 0, atualizados = 0;
    for (const ch of (Array.isArray(contatos) ? contatos : [])) {
      const jid = ch.id || ch.remoteJid;
      if (!jid || String(jid).includes('@g.us') || String(jid).includes('status@') || String(jid).includes('@lid')) continue;
      const nome = ch.pushName || ch.name || String(jid).split('@')[0];
      const existe = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: jid } }).catch(() => null);
      if (!existe) {
        // dono = o próprio usuário (a instância sincronizada é a dele)
        await prisma.whatsapp_chat.create({ data: { remote_jid: jid, nome, unread_count: 0, status: 'historico', corretor_id: req.user.id } }).catch(() => {});
        criados++;
      } else {
        const data = {};
        if ((!existe.nome || /^\d+$/.test(existe.nome)) && nome && !/^\d+$/.test(nome)) data.nome = nome;
        if (!existe.corretor_id) data.corretor_id = req.user.id; // carimba dono se ainda não tem
        if (Object.keys(data).length) { await prisma.whatsapp_chat.update({ where: { id: existe.id }, data }).catch(() => {}); atualizados++; }
      }
    }
    res.json({ ok: true, encontradas: Array.isArray(contatos) ? contatos.length : 0, criados, atualizados });
  } catch (e) {
    console.error('sync whatsapp:', e.message);
    res.status(500).json({ error: e.name === 'AbortError' ? 'Evolution não respondeu a tempo.' : 'Erro ao sincronizar conversas' });
  } finally { clearTimeout(t); }
});

// ==========================================
// ROTA PARA GERAR COBRANÇA (Fase 2)
// ==========================================
app.post('/pagamentos/gerar', requireAuth, async (req, res) => {
  try {
    const { lead_id, valor, descricao, gateway } = req.body;
    if (!lead_id || !valor || !gateway) {
      return res.status(400).json({ error: 'Dados insuficientes para cobrança.' });
    }
    
    // Verifica se tem permissão no lead
    const lead = await prisma.lead.findUnique({ where: { id: lead_id } });
    if (!lead) return res.status(404).json({ error: 'Lead não encontrado.' });
    if (!isManager(req.user) && lead.corretor_id !== req.user.id) {
      return res.status(403).json({ error: 'Você não tem permissão para gerar cobrança para este lead.' });
    }

    const pag = await gerarCobranca(gateway, valor, descricao, lead_id, req.user.id);
    res.json(pag);
  } catch (error) {
    console.error('Erro na geração do pagamento:', error);
    res.status(500).json({ error: error.message || 'Falha ao processar o gateway.' });
  }
});

app.get('/leads/:id/pagamentos', requireAuth, async (req, res) => {
  try {
    const pags = await prisma.pagamento.findMany({
      where: { lead_id: req.params.id },
      orderBy: { criado_em: 'desc' }
    });
    res.json(pags);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Histórico de Chamadas
app.get('/leads/:id/chamadas', requireAuth, async (req, res) => {
  try {
    const chamadas = await prisma.chamada.findMany({
      where: { lead_id: req.params.id },
      orderBy: { criado_em: 'desc' }
    });
    res.json(chamadas);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Webhooks do Gateway de Pagamento
app.post('/pagamentos/webhook/:gateway', async (req, res) => {
  // Simplificação: apenas busca a cobrança e atualiza
  // Na prática, validar assinatura!
  try {
    const { gateway } = req.params;
    let gatewayId = null;

    if (gateway === 'stripe') {
      gatewayId = req.body.data?.object?.id;
    } else if (gateway === 'asaas') {
      gatewayId = req.body.payment?.id;
    } else if (gateway === 'mercadopago') {
      gatewayId = req.body.data?.id;
    }

    if (gatewayId) {
      await prisma.pagamento.updateMany({
        where: { gateway_id: gatewayId },
        data: { status: 'pago' }
      });
    }
    res.json({ ok: true });
  } catch(e) {
    res.json({ error: e.message });
  }
});

// ==========================================
// MÓDULO: TELEFONIA (TWILIO)
// ==========================================

// Geração de token WebRTC para o Front-End
app.get('/api/twilio/token', requireAuth, async (req, res) => {
  try {
    const identity = req.user.role === 'admin' ? 'admin' : `corretor-${req.user.id}`;
    const token = await twilioModule.generateToken(identity);
    res.json({ token, identity });
  } catch (error) {
    console.error('Erro ao gerar token do Twilio:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rota para tratar o Voice Webhook (TwiML)
// Note que o Twilio faz chamadas POST por padrão.
// Precisamos permitir Content-Type: application/x-www-form-urlencoded
app.post('/api/twilio/voice', async (req, res) => {
  try {
    await twilioModule.handleVoice(req, res);
  } catch (error) {
    console.error('Erro na rota de voz Twilio:', error);
    res.status(500).send('Erro interno');
  }
});

// Callback de status de chamada (Eventos)
app.post('/api/twilio/status', async (req, res) => {
  try {
    const { CallSid, CallStatus, CallDuration, RecordingUrl, Direction, From, To } = req.body;
    
    // Atualiza ou cria o registro no DB
    let lead = null;
    
    // Tentativa de achar o lead pelo número
    if (Direction === 'outbound-api' || Direction === 'outbound-dial') {
      // Procura Lead pelo "To"
      // Remove + e espaços, etc. Implementação simples:
      const rawNum = To.replace(/\D/g, '');
      const dbLead = await prisma.lead.findFirst({
        where: { whatsapp: { contains: rawNum.slice(-8) } }
      });
      if (dbLead) lead = dbLead;
    }

    if (lead) {
      await prisma.chamada.upsert({
        where: { sid: CallSid },
        update: {
          status: CallStatus,
          duracao: CallDuration ? parseInt(CallDuration) : 0,
          gravacao_url: RecordingUrl || null
        },
        create: {
          sid: CallSid,
          lead_id: lead.id,
          status: CallStatus,
          direcao: Direction,
          numero_de: From,
          numero_para: To,
          duracao: CallDuration ? parseInt(CallDuration) : 0,
          gravacao_url: RecordingUrl || null,
          corretor_id: lead.corretor_id
        }
      });
    }

    res.sendStatus(200);
  } catch (e) {
    console.error(e);
    res.sendStatus(500);
  }
});

// ==========================================

// ====== Rota para Iniciar o Servidor ======
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
