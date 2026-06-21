const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const API = 'http://localhost:3001';

async function runTest() {
  try {
    console.log("1. Buscando um usuário válido no banco...");
    const user = await prisma.corretor.findFirst();
    if (!user) {
      console.log("Erro: Nenhum corretor encontrado no banco.");
      return;
    }
    
    console.log(`Usuário encontrado: ${user.nome} (ID: ${user.id})`);
    
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secreta', { expiresIn: '12h' });

    console.log("2. Solicitando cotação de 50 vidas (API de Cotação)...");
    const cotacaoRes = await fetch(`${API}/cotacao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vidas: { "1": 10, "2": 10, "3": 10, "4": 10, "5": 10 },
        filtros: { modalidade: "pme", mei: false, acomodacao: "apartamento", coparticipacao: "sem" }
      })
    });
    
    const cotacoes = await cotacaoRes.json();
    if (!cotacoes || cotacoes.length === 0) {
      console.log("Nenhuma cotação retornada. Teste abortado.");
      return;
    }
    
    const planoEscolhido = cotacoes[0];
    console.log(`Cotação retornada com sucesso! Plano mais barato: ${planoEscolhido.plano.nome} | Total: R$ ${planoEscolhido.total}`);

    console.log("3. Enviando a cotação escolhida para o Kanban (API de Propostas)...");
    const propostaRes = await fetch(`${API}/propostas`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        dados: planoEscolhido,
        cliente_nome: "Cliente Bot 50 Vidas",
        cliente_whatsapp: "11900000000",
        cliente_email: "bot@teste.com"
      })
    });

    const propostaData = await propostaRes.json();
    if (propostaData.error) {
      console.log("Erro ao salvar proposta:", propostaData.error);
      return;
    }

    console.log("Proposta salva com sucesso! ID:", propostaData.id);

    console.log("4. Verificando no banco de dados se o Lead foi criado no Kanban...");
    const lead = await prisma.lead.findFirst({
      where: { nome: "Cliente Bot 50 Vidas" },
      orderBy: { id: 'desc' }
    });

    if (lead) {
      console.log(`SUCESSO TOTAL! Lead criado no Kanban:`);
      console.log(`- ID: ${lead.id}`);
      console.log(`- Nome: ${lead.nome}`);
      console.log(`- WhatsApp: ${lead.whatsapp}`);
      console.log(`- Valor Estimado no Funil: R$ ${lead.valor_estimado}`);
      console.log(`- Etapa: ${lead.etapa}`);
    } else {
      console.log("Falha: Lead não encontrado no banco de dados após inserção.");
    }

  } catch (error) {
    console.error("Erro durante o teste:", error);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
