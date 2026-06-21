const fs = require('fs');
const { parse } = require('csv-parse/sync');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function importAlice(filePath) {
  console.log(`Iniciando importação de: ${filePath}`);
  const fileContent = fs.readFileSync(filePath, 'utf8');
  
  const records = parse(fileContent, {
    skip_empty_lines: true,
    relax_column_count: true
  });

  // Criar ou obter a Operadora Alice
  let operadora = await prisma.operadoras.findFirst({ where: { nome: 'Alice' } });
  if (!operadora) {
    operadora = await prisma.operadoras.create({
      data: {
        nome: 'Alice',
        slug: 'alice',
        tipo_contratacao: 'PME',
        resumo: 'Plano de saúde focado em gestão de saúde preventiva.'
      }
    });
  }

  let currentTableName = '';
  let currentPlans = []; // { index: int, name: string }
  let currentTabelaPrecoId = null;

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    
    // Detectar início de uma Tabela (ex: "1 a 1 Parcial" ou "3 a 99 Completa 30%")
    const cell0 = row[0] ? row[0].trim() : '';
    const cell1 = row[1] ? row[1].trim() : '';
    
    // Se a célula começa com "1 a 1", "2 a 2" ou "3 a 99", e NÃO é uma faixa etária
    if ((cell0.match(/(1 a 1|2 a 2|3 a 99)/i) || cell1.match(/(1 a 1|2 a 2|3 a 99)/i)) && !cell0.match(/^[0-9]+ a [0-9]+$/)) {
      let tName = cell0.replace('Tabela de Valores', '').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
      if (!tName && cell1) {
        tName = cell1.replace('Tabela de Valores', '').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
      }
      
      if (tName.length > 0) {
        currentTableName = tName;
        console.log(`\nDetectada Nova Tabela: ${currentTableName}`);
        
        let tabela = await prisma.tabelas_preco.findFirst({ where: { nome: currentTableName, operadora_id: operadora.id } });
        if (!tabela) {
          tabela = await prisma.tabelas_preco.create({
            data: {
              nome: currentTableName,
              slug: currentTableName.toLowerCase().replace(/ /g, '-'),
              operadora_id: operadora.id
            }
          });
        }
        currentTabelaPrecoId = tabela.id;
        continue;
      }
    }

    // Detectar os Planos (ex: "Equilíbrio Enf", "Conforto Quarto")
    if (cell0.includes('Equilíbrio') || cell1.includes('Equilíbrio')) {
      currentPlans = [];
      for (let col = 0; col < row.length; col++) {
        let planName = row[col].replace(/\n/g, ' ').trim();
        if (planName) {
          if (records[i+1] && records[i+1][col] && (records[i+1][col].includes('Enf') || records[i+1][col].includes('Quarto') || records[i+1][col].includes('L.E'))) {
            planName += ' ' + records[i+1][col].replace(/\n/g, ' ').trim();
          }
          planName = planName.replace(/[0-9]+\s*a\s*[0-9]+.*$/, '').trim();
          
          if (planName.includes('Equilíbrio') || planName.includes('Conforto') || planName.includes('Exclusivo')) {
            currentPlans.push({ index: col, name: planName });
          }
        }
      }
      continue;
    }

    // Detectar faixas etárias e Preços
    const ageRegex = /^(\d+ a \d+|\d+ ou \+)/i;
    let ageMatch = cell0.match(ageRegex);
    let startCol = 0;
    
    if (!ageMatch && cell1.match(ageRegex)) {
      ageMatch = cell1.match(ageRegex);
      startCol = 1;
    }

    if (ageMatch && currentTabelaPrecoId && currentPlans.length > 0) {
      const faixaStr = ageMatch[1];
      
      let faixa = await prisma.faixas_etarias.findFirst({ where: { descricao: faixaStr } });
      if (!faixa) {
        let min = 0; let max = 99;
        if (faixaStr.includes(' ou +')) {
          min = parseInt(faixaStr.split(' ')[0]);
        } else {
          const parts = faixaStr.match(/(\d+)\s+a\s+(\d+)/i);
          if (parts) { min = parseInt(parts[1]); max = parseInt(parts[2]); }
        }

        faixa = await prisma.faixas_etarias.create({ 
          data: { 
            descricao: faixaStr, 
            ordem: min, 
            codigo: faixaStr,
            idade_min: min,
            idade_max: max
          } 
        });
      }

      for (const plan of currentPlans) {
        let priceStr = row[plan.index];
        if (!priceStr) continue;
        
        priceStr = priceStr.replace('R$', '').replace(/\./g, '').replace(',', '.').trim();
        const priceMatch = priceStr.match(/(\d+\.\d+|\d+)/);
        if (!priceMatch) continue;
        
        const priceVal = parseFloat(priceMatch[1]);

        if (!isNaN(priceVal)) {
          let planoDb = await prisma.planos.findFirst({ where: { nome: plan.name, operadora_id: operadora.id } });
          if (!planoDb) {
            planoDb = await prisma.planos.create({
              data: {
                nome: plan.name,
                slug: plan.name.toLowerCase().replace(/ /g, '-'),
                operadora_id: operadora.id,
                ativo: true,
                updated_at: new Date()
              }
            });
          }

          let precoDb = await prisma.precos.findFirst({ where: { tabela_id: currentTabelaPrecoId, plano_id: planoDb.id, faixa_id: faixa.id } });
          if (!precoDb) {
            await prisma.precos.create({
              data: {
                tabela_id: currentTabelaPrecoId,
                plano_id: planoDb.id,
                faixa_id: faixa.id,
                preco: priceVal
              }
            });
          }
        }
      }
    }
  }

  console.log('\nImportação finalizada com sucesso!');
}

module.exports = { importAlice };

// Se chamado diretamente (teste local)
if (require.main === module) {
  const filePath = process.argv[2] || '../tabeladeprcosalicetestexlsxTable1.csv';
  importAlice(filePath).catch(console.error).finally(() => prisma.$disconnect());
}
