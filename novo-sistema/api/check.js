const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const precos = await prisma.precos.findMany({ where: { tabela_id: 1 } });
  console.log("QTD PRECOS NA TABELA 1:", precos.length);
  if (precos.length > 0) {
    console.log("PRIMEIRO PRECO:", precos[0]);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
