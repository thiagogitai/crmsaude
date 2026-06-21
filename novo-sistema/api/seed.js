const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Populando o banco de dados inicial...');

  // Criando os 8 corretores do Mock
  const corretoresData = [
    { nome: 'Marcos Paulo', email: 'marcos@teste.com', whatsapp: '11999999999', peso: 5.5 },
    { nome: 'Ana Costa', email: 'ana@teste.com', whatsapp: '11988888888', peso: 4.0 },
    { nome: 'João Silva', email: 'joao@teste.com', whatsapp: '11977777777', peso: 4.0 },
    { nome: 'Pedro Alves', email: 'pedro@teste.com', whatsapp: '11966666666', peso: 3.5 },
    { nome: 'Carla Dias', email: 'carla@teste.com', whatsapp: '11955555555', peso: 2.0 },
    { nome: 'Roberto Nunes', email: 'roberto@teste.com', whatsapp: '11944444444', peso: 2.0 },
    { nome: 'Fernanda Lima', email: 'fernanda@teste.com', whatsapp: '11933333333', peso: 1.5 },
    { nome: 'Lucas Mendes', email: 'lucas@teste.com', whatsapp: '11922222222', peso: 1.0 },
  ];

  const corretores = [];
  for (const data of corretoresData) {
    const corretor = await prisma.corretor.create({
      data: { ...data, avatar: data.nome.charAt(0).toUpperCase() }
    });
    corretores.push(corretor);
  }

  // Criando as 4 Vendas do Mock (atribuídas aos primeiros corretores)
  const vendasData = [
    { titulo: 'Venda R$ 48.500 - Marcos Paulo', valor: 48500, lat: -23.5505, lng: -46.6333, corretorId: corretores[0].id },
    { titulo: 'Venda R$ 39.200 - Ana Costa', valor: 39200, lat: -23.5615, lng: -46.6559, corretorId: corretores[1].id },
    { titulo: 'Venda R$ 35.000 - João Silva', valor: 35000, lat: -23.5898, lng: -46.6325, corretorId: corretores[2].id },
    { titulo: 'Venda R$ 22.800 - Pedro Alves', valor: 22800, lat: -23.5329, lng: -46.7291, corretorId: corretores[3].id },
  ];

  for (const vData of vendasData) {
    await prisma.venda.create({ data: vData });
  }

  console.log('Banco de dados populado com sucesso!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
