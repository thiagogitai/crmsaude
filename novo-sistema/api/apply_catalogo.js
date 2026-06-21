// Aplica o catálogo migrado (catalogo_prod.sql) ao banco de produção,
// preservando as tabelas do CRM (corretor/venda/lead/proposta/whatsapp).
// Usa o @prisma/client (que já roda no VPS) — não depende do modulo nativo sqlite3.
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const sqlPath = path.join(__dirname, 'catalogo_prod.sql');

(async () => {
  const raw = fs.readFileSync(sqlPath, 'utf8');

  // Uma instrução por linha. Ignora comentários e controle de transação/pragma
  // (vamos gerenciar isso manualmente para máxima compatibilidade).
  const stmts = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('--') &&
      !/^PRAGMA/i.test(l) && !/^BEGIN/i.test(l) && !/^COMMIT/i.test(l))
    .map((l) => l.replace(/;$/, ''));

  try {
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys=OFF');
    await prisma.$executeRawUnsafe('PRAGMA synchronous=OFF');

    let n = 0;
    for (const s of stmts) {
      if (!s) continue;
      await prisma.$executeRawUnsafe(s);
      n++;
    }

    const [r] = await prisma.$queryRawUnsafe(
      'SELECT (SELECT count(*) FROM operadoras) AS o, (SELECT count(*) FROM precos) AS p, (SELECT count(*) FROM plano_hospitais) AS ph'
    );
    console.log(`Catalogo aplicado (${n} instrucoes). operadoras=${r.o} precos=${r.p} plano_hospitais=${r.ph}`);
  } catch (err) {
    console.error('ERRO ao aplicar catalogo:', err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
