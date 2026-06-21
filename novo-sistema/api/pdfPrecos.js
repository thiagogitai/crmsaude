// Parser do PDF de "Tabela de Valores" (preços) das operadoras.
// Lê o texto do PDF e extrai, para cada bloco "Tabela de Valores":
//   - nome da tabela (ex.: "1 a 1 Parcial", "3 a 29 Compulsória Completa 30%")
//   - número de colunas (planos) e as faixas etárias com os valores
// O nome dos planos (colunas) é confirmado/corrigido na tela (pré-visualização).
const fs = require('fs');

// "1.209,26" / "504,04" -> 1209.26 / 504.04
function num(s) { return parseFloat(String(s).replace(/\./g, '').replace(',', '.')); }

// Detecta os nomes das colunas (planos) no cabeçalho: "<Nome> Enf|Quarto" repetido.
// Quarto = Apartamento, Enf = Enfermaria. Retorna [{nome, acomodacao}] ou null se não bater.
function detectarColunas(cab, numCols) {
  if (!cab) return null;
  const pares = [...cab.matchAll(/([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .+/]*?)\s+(Enf|Quarto)\b/g)]
    .map(m => ({ nome: m[1].replace(/\s+/g, ' ').trim(), acomodacao: m[2] === 'Enf' ? 'Enfermaria' : 'Quarto' }))
    .filter(p => p.nome && p.nome.length <= 40);
  return pares.length === numCols ? pares : null;
}

function parseTexto(txt) {
  const blocos = txt.split(/Tabela de Valores/i).slice(1); // ignora o cabeçalho da operadora
  // número BR no formato 1.234,56 ou 234,56
  const reNum = /\d{1,3}(?:\.\d{3})*,\d{2}/g;
  // linha de faixa: "0 a 18 393,56 418,91 ..." ou "59 ou + 2.289,81 ..."
  const reFaixa = /(\d+\s*a\s*\d+|\d+\s*ou\s*\+)\s+((?:\d{1,3}(?:\.\d{3})*,\d{2}[ \t]*)+)/g;

  const tabelas = [];
  for (const b of blocos) {
    const faixas = [];
    let m, primeiroIdx = b.length;
    reFaixa.lastIndex = 0;
    while ((m = reFaixa.exec(b))) {
      if (m.index < primeiroIdx) primeiroIdx = m.index;
      const faixa = m[1].replace(/\s+/g, ' ').trim();
      const valores = (m[2].match(reNum) || []).map(num).filter(n => !isNaN(n));
      if (valores.length) faixas.push({ faixa, valores });
    }
    if (!faixas.length) continue;

    // nome da tabela = texto antes da 1ª faixa, cortado na 1ª palavra de coluna
    const cab = b.slice(0, primeiroIdx);
    const nome = (cab.split(/Equil[íi]brio|Conforto|Exclusivo|Super|Quarto|\bEnf\b|\bL\.?E\b/i)[0] || '')
      .replace(/\s+/g, ' ').replace(/[•·\-–—]+$/, '').trim();

    // nº de colunas = quantidade mais comum de valores nas faixas
    const counts = {}; faixas.forEach(f => { counts[f.valores.length] = (counts[f.valores.length] || 0) + 1; });
    const numCols = parseInt(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0], 10);

    // parte do cabeçalho depois do nome da tabela (onde estão os nomes das colunas)
    const colPart = nome && cab.includes(nome) ? cab.slice(cab.indexOf(nome) + nome.length) : cab;
    tabelas.push({
      nome: nome || `Tabela ${tabelas.length + 1}`,
      num_colunas: numCols,
      planos_detectados: detectarColunas(colPart, numCols),
      faixas: faixas.filter(f => f.valores.length === numCols),
      cabecalho_raw: cab.replace(/\s+/g, ' ').trim().slice(0, 400),
    });
  }
  // colunas detectadas no nível do PDF (usa a 1ª tabela que detectou)
  const planos_detectados = (tabelas.find(t => t.planos_detectados) || {}).planos_detectados || null;
  return { tabelas, num_tabelas: tabelas.length, planos_detectados };
}

async function parsePrecosPdf(buffer) {
  const pdf = require('pdf-parse'); // lazy require (v1.1.1 exporta a função)
  const data = await pdf(buffer);
  return parseTexto(data.text);
}

module.exports = { parsePrecosPdf, parseTexto };

// Execução direta para teste:  node pdfPrecos.js <arquivo.pdf>
if (require.main === module) {
  const arq = process.argv[2];
  if (!arq) { console.error('Uso: node pdfPrecos.js <arquivo.pdf>'); process.exit(1); }
  parsePrecosPdf(fs.readFileSync(arq)).then(r => {
    console.log(`\n=== ${r.num_tabelas} tabela(s) encontrada(s) ===`);
    r.tabelas.forEach((t, i) => {
      console.log(`\n[${i + 1}] "${t.nome}"  — ${t.num_colunas} colunas, ${t.faixas.length} faixas`);
      console.log('    cabeçalho:', t.cabecalho_raw.slice(0, 140));
      t.faixas.slice(0, 2).forEach(f => console.log(`    ${f.faixa}: ${f.valores.join(' | ')}`));
    });
  }).catch(e => { console.error('ERRO:', e.message); process.exit(1); });
}
