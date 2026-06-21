const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const allTabelas = await prisma.tabelas_preco.findMany();
  console.log("TODAS AS TABELAS RESTANTES:");
  allTabelas.forEach(t => console.log(t.id, t.nome));
}

main().catch(console.error).finally(() => prisma.$disconnect());
