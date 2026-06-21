// Parser do PDF "Rede Credenciada": hospitais e laboratórios, com a matriz de cobertura
// por plano (H, PS, M, LAB, PSP, H¹) e a região/cidade. O texto vem do pdf-parse.
const fs = require('fs');

// célula de cobertura: "-", "LAB", ou combinação de H/H¹/PS/PSP/M (ex.: "H,M,PS", "H¹,PSP")
const CELL = /^(?:-|LAB|H¹|H|PS|PSP|M)(?:[,/](?:-|LAB|H¹|H|PS|PSP|M))*$/;
const REGIOES = /^(São Paulo - .+|ABCD|Grande SP|Alto Tietê|Campinas e Região|Sorocaba e Região|Baixada Santista|Vale do Paraíba|Interior|Laboratórios)$/i;

function parseRedeTexto(txt) {
  const linhas = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let regiao = '', emLab = false, pendente = null;
  const hospitais = [], laboratorios = [];

  const empurra = (item) => { if (emLab) laboratorios.push(item); else hospitais.push(item); };
  const fecha = (celulas) => { if (pendente) { empurra({ nome: pendente.nome, cidade: pendente.cidade || null, regiao, cobertura: celulas || [] }); pendente = null; } };

  for (const ln of linhas) {
    if (/^(Informativo Referencial|Legenda|Principais hospitais|Rede Credenciada)/i.test(ln)) continue;
    if (REGIOES.test(ln)) { fecha(); regiao = ln; if (/laborat/i.test(ln)) emLab = true; continue; }

    const toks = ln.split(/\s+/);
    let i = toks.length; while (i > 0 && CELL.test(toks[i - 1])) i--;
    const celulas = toks.slice(i);
    const texto = toks.slice(0, i).join(' ').trim();

    if (celulas.length && texto) {
      // linha com nome/cidade + células: se havia nome pendente, este texto é a cidade
      const nome = pendente ? pendente.nome : texto;
      const cidade = pendente ? texto : null;
      empurra({ nome, cidade, regiao, cobertura: celulas });
      pendente = null;
    } else if (celulas.length && !texto) {
      fecha(celulas); // só células: pertencem ao nome pendente
    } else {
      // sem células: nome (1ª linha) ou cidade (2ª linha)
      if (!pendente) pendente = { nome: texto, cidade: null };
      else if (!pendente.cidade) pendente.cidade = texto;
    }
  }
  fecha();
  return { hospitais, laboratorios, num_hospitais: hospitais.length, num_laboratorios: laboratorios.length };
}

async function parseRedePdf(buffer) {
  const pdf = require('pdf-parse');
  const data = await pdf(buffer);
  return parseRedeTexto(data.text);
}

module.exports = { parseRedePdf, parseRedeTexto };

if (require.main === module) {
  const arq = process.argv[2];
  if (!arq) { console.error('Uso: node pdfRede.js <arquivo.pdf>'); process.exit(1); }
  parseRedePdf(fs.readFileSync(arq)).then(r => {
    console.log(`\n=== REDE: ${r.num_hospitais} hospitais, ${r.num_laboratorios} laboratorios ===`);
    console.log('\nHospitais (amostra):');
    r.hospitais.slice(0, 8).forEach(h => console.log(`  - ${h.nome} | ${h.cidade || '-'} | [${h.regiao}] | ${h.cobertura.join(' ')}`));
    console.log('\nLaboratorios (amostra):');
    r.laboratorios.slice(0, 6).forEach(l => console.log(`  - ${l.nome} | ${l.cobertura.join(' ')}`));
  }).catch(e => { console.error('ERRO:', e.message); process.exit(1); });
}
