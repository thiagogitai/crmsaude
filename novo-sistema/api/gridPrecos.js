// Parser GENERICO de tabelas de preço em GRADE (CSV ou XLSX exportado de planilha,
// com células mescladas viram colunas vazias). Devolve a mesma estrutura do pdfPrecos:
// { tabelas:[{nome,num_colunas,planos_detectados,faixas:[{faixa,valores}]}], num_tabelas, planos_detectados }.
const fs = require('fs');

// --- leitura de CSV (aspas, vírgulas e quebras de linha dentro de aspas) ---
function parseCSV(txt) {
  const rows = []; let row = [], cell = '', q = false;
  txt = String(txt).replace(/^﻿/, '');
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else {
      if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\r') { /* ignora */ }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// --- leitura de XLSX (precisa do pacote 'xlsx') ---
function readXlsx(buffer) {
  const XLSX = require('xlsx');
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }).map(r => r.map(c => String(c == null ? '' : c)));
}

const limpo = s => String(s || '').replace(/\s+/g, ' ').trim();
const ehFaixa = s => /^\s*\d+\s*a\s*\d+\s*$|^\s*\d+\s*(ou|\+)/i.test(s || '');
const num = s => { const m = String(s || '').trim(); if (!m) return null; const v = parseFloat(m.replace(/\./g, '').replace(',', '.')); return isNaN(v) ? null : v; };
const acomDe = nome => /quarto|apart/i.test(nome) ? 'Apartamento' : (/enf/i.test(nome) ? 'Enfermaria' : (/ambulat/i.test(nome) ? 'Ambulatório' : ''));
const ehHeader = (row) => row.filter(c => /\b(enf|quarto|apart|ambulat)/i.test(limpo(c))).length >= 3;
const ehDescritor = (s) => s && s.length < 90 && (/\d+\s*a\s*\d+/.test(s) || /(parcial|completa|mei|compuls|linha|tabela|plano)/i.test(s));
const limpaDesc = (s) => limpo(String(s).replace(/^[\s\S]*?(Linha|Tabela)\s*/i, '$1 ')).replace(/^[\s,]+/, '');
const parsePlanos = (row) => row.map(limpo).filter(Boolean).map(nome => ({
  nome: limpo(nome.replace(/\b(Enf\w*|Quarto|Apart\w*|Ambulat\w*)\b/gi, '')).trim() || limpo(nome),
  raw: limpo(nome), acomodacao: acomDe(nome),
}));
function faixaRow(cells) {
  const c0 = String(cells[0] || '');
  const fm = c0.match(/^\s*(\d+\s*a\s*\d+|\d+\s*ou\s*\+?|\d+\s*\+)/i);
  if (!fm) return null;
  const colado = (c0.slice(fm[0].length).match(/\d{1,3}(?:\.\d{3})*,\d{2}/g) || []).map(num);
  const resto = cells.slice(1).map(num).filter(v => v !== null);
  return { faixa: limpo(fm[0]), valores: [...colado, ...resto] };
}
const soAcom = (planos) => planos.length && planos.every(p => /^(enf\w*|quarto|apart\w*|ambulat\w*)$/i.test(p.nome));

function parseGrid(rows) {
  const tabelas = [];
  let i = 0, desc = '';
  while (i < rows.length) {
    const row = rows[i];
    const txt = row.map(limpo).filter(Boolean).join(' ');
    if (ehHeader(row)) {
      const planos = parsePlanos(row);
      const faixas = []; let r = i + 1;
      for (; r < rows.length; r++) {
        if (ehHeader(rows[r])) break;
        const t2 = rows[r].map(limpo).filter(Boolean).join(' ');
        if (!ehFaixa(rows[r][0]) && ehDescritor(t2)) break;
        const fr = faixaRow(rows[r]); if (fr) faixas.push(fr);
      }
      if (faixas.length) {
        const cont = soAcom(planos) && tabelas.length && tabelas[tabelas.length - 1].planos.length === planos.length;
        if (cont) tabelas[tabelas.length - 1].faixas.push(...faixas);
        else tabelas.push({ desc, planos, faixas });
        i = r; continue;
      }
      i++; continue;
    }
    if (ehDescritor(txt)) desc = limpaDesc(txt);
    i++;
  }
  // formata no shape do pdfPrecos
  const out = tabelas.map((t, idx) => ({
    nome: t.desc || `Tabela ${idx + 1}`,
    num_colunas: t.planos.length,
    planos_detectados: t.planos.map(p => ({ nome: p.nome, acomodacao: p.acomodacao })),
    faixas: t.faixas,
  }));
  return { tabelas: out, num_tabelas: out.length, planos_detectados: out[0]?.planos_detectados || [] };
}

function parsePrecosGrid(buffer, nomeArquivo) {
  const ext = String(nomeArquivo || '').toLowerCase();
  const rows = /\.xlsx?$/.test(ext) ? readXlsx(buffer) : parseCSV(buffer.toString('utf8'));
  return parseGrid(rows);
}

module.exports = { parsePrecosGrid, parseGrid, parseCSV, readXlsx };

if (require.main === module) {
  const arq = process.argv[2];
  const r = parsePrecosGrid(fs.readFileSync(arq), arq);
  console.log(`Tabelas: ${r.num_tabelas} · planos(1a): ${r.planos_detectados.length}`);
  r.tabelas.slice(0, 5).forEach((t, i) => console.log(`[${i}] ${t.nome} — ${t.num_colunas} cols, ${t.faixas.length} faixas · ${t.planos_detectados.map(p => p.nome + '/' + p.acomodacao).join(', ')}`));
}
