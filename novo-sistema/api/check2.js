const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const precos = await prisma.precos.groupBy({
    by: ['tabela_id'],
    _count: {
      tabela_id: true,
    },
  });
  console.log("PRECOS POR TABELA:", precos);
}

main().catch(console.error).finally(() => prisma.$disconnect());
