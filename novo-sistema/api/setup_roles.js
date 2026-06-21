// Garante que exista pelo menos um superadmin (promove o corretor mais antigo).
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  try {
    const supers = await prisma.corretor.count({ where: { role: 'superadmin' } });
    if (supers > 0) {
      console.log(`Ja existe(m) ${supers} superadmin(s). Nada a fazer.`);
    } else {
      const first = await prisma.corretor.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!first) {
        console.log('Nenhum corretor cadastrado para promover.');
      } else {
        await prisma.corretor.update({ where: { id: first.id }, data: { role: 'superadmin' } });
        console.log('Superadmin definido:', first.email || first.nome);
      }
    }
  } catch (e) {
    console.error('Erro em setup_roles:', e.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
