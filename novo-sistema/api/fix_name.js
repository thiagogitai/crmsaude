const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixName() {
  const tabelas = await prisma.tabelas_preco.findMany();
  for (const t of tabelas) {
    if (t.nome.includes('1 a 1 Parcial') && t.nome.includes('Alice Corretor')) {
      await prisma.tabelas_preco.update({
        where: { id: t.id },
        data: { nome: '1 a 1 Parcial' }
      });
      console.log('Nome corrigido para 1 a 1 Parcial');
    }
  }
}

fixName().catch(console.error).finally(() => prisma.$disconnect());
