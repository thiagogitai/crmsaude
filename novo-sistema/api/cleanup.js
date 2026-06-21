const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function clean() {
  const allTabelas = await prisma.tabelas_preco.findMany();
  let deletadas = 0;
  
  for (const t of allTabelas) {
    const precos = await prisma.precos.count({ where: { tabela_id: t.id } });
    if (precos === 0) {
      console.log(`Deletando tabela inútil (sem preços): ${t.nome}`);
      await prisma.tabelas_preco.delete({ where: { id: t.id } });
      deletadas++;
    }
  }
  
  console.log(`Deletadas ${deletadas} tabelas de lixo.`);
}

clean().catch(console.error).finally(() => prisma.$disconnect());
