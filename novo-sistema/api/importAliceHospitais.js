const fs = require('fs');
const { parse } = require('csv-parse/sync');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function importHospitais(csvPath) {
  console.log('Iniciando importação de hospitais:', csvPath);
  const fileContent = fs.readFileSync(csvPath, 'utf8');
  
  const records = parse(fileContent, {
    skip_empty_lines: true,
    relax_column_count: true,
    delimiter: ','
  });

  // As colunas de cobertura/planos estão nos índices ÍMPARES do CSV
  // (os índices pares são colunas espaçadoras geradas pela exportação do xlsx).
  const PLAN_COLS = {
    3: 'Equilíbrio Enf',
    5: 'Equilíbrio Quarto',
    7: 'Conforto Quarto',
    9: 'Super Conforto Quarto',
    11: 'Exclusivo Quarto',
    13: 'Exclusivo Mais Quarto',
    15: 'Exclusivo Mais + L.E Quarto'
  };

  // Carregar todos os planos da Alice do DB
  const dbPlanos = await prisma.planos.findMany({ where: { operadora_id: 1 } });
  
  // Criar um mapa rápido nome -> list de IDs (já que existem várias tabelas que usam o mesmo plano "Equilíbrio Enf")
  const planMap = {};
  for(const p of dbPlanos) {
    if(!planMap[p.nome]) planMap[p.nome] = [];
    planMap[p.nome].push(p.id);
  }

  let isDataRow = false;

  for(let i=0; i<records.length; i++) {
    const row = records[i];
    
    // Pula até achar o cabeçalho dos hospitais
    if(!isDataRow) {
      if(row[1] && row[1].includes('São Paulo - Centro')) {
        isDataRow = true; // Achou os dados
      } else {
        continue;
      }
    }

    const hospitalNameRaw = row[1];
    if(!hospitalNameRaw || hospitalNameRaw.includes('Legenda:')) continue; // Fim do arquivo ou separador

    const hospitalName = hospitalNameRaw.replace(/\n/g, ' - ').trim();
    if(!hospitalName || hospitalName.length < 3 || hospitalName.includes('Laboratórios')) continue;

    // Buscar ou criar o hospital
    let hosp = await prisma.hospitais.findFirst({ where: { nome: hospitalName, operadora_id: 1 } });
    if(!hosp) {
      hosp = await prisma.hospitais.create({
        data: {
          nome: hospitalName,
          nome_normalizado: hospitalName.toLowerCase(),
          operadora_id: 1
        }
      });
    }

    // Agora iterar sobre as colunas para vincular com os planos
    for(const colIndex in PLAN_COLS) {
      const planName = PLAN_COLS[colIndex];
      const coverage = row[colIndex] ? row[colIndex].trim() : '';

      if(coverage && coverage !== '-' && coverage !== '') {
        const pIds = planMap[planName] || [];
        for(const pid of pIds) {
          // Verifica se já existe o vinculo
          const exists = await prisma.plano_hospitais.findFirst({
            where: { plano_id: pid, hospital_id: hosp.id }
          });
          if(!exists) {
            await prisma.plano_hospitais.create({
              data: {
                plano_id: pid,
                hospital_id: hosp.id,
                cobertura: coverage
              }
            });
          }
        }
      }
    }
  }

  console.log('Importação de hospitais concluída!');
}

importHospitais('../tabelaalicetesteredecredenciadaxlsxTable1.csv')
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
