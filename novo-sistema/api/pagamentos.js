const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function getConfig() {
  const c = await prisma.app_config.findUnique({ where: { chave: 'pagamentos' } });
  if (c) {
    try { return JSON.parse(c.valor); } catch { return {}; }
  }
  return {};
}

// ----------------- ASAAS -----------------
async function gerarCobrancaAsaas(valor, descricao, lead_id, config) {
  const token = config.asaas_token;
  if (!token) throw new Error("Token do Asaas não configurado.");
  
  // No Asaas precisamos de um cliente. Vamos criar um cliente fake ou buscar se já tiver.
  // Para simplificar, gera cobrança avulsa caso a API do Asaas permita, ou cria um customer.
  const customerRes = await fetch('https://www.asaas.com/api/v3/customers', {
    method: 'POST',
    headers: { 'access_token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: `Cliente Lead ${lead_id}`, cpfCnpj: '00000000000' }) // Sandbox pode aceitar CPF zerado, prod exige válido
  });
  const customer = await customerRes.json();
  const customerId = customer.id || customer.errors?.[0]?.description; 

  const dataDimensoes = new Date();
  dataDimensoes.setDate(dataDimensoes.getDate() + 3); // vencimento em 3 dias

  const res = await fetch('https://www.asaas.com/api/v3/payments', {
    method: 'POST',
    headers: { 'access_token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customer: customer.id, // O ideal é ter o CPF do lead, mas aqui criamos um genérico
      billingType: 'UNDEFINED', // Deixa o cliente escolher PIX, Boleto ou Cartão
      value: parseFloat(valor),
      dueDate: dataDimensoes.toISOString().split('T')[0],
      description: descricao,
      externalReference: lead_id
    })
  });
  const data = await res.json();
  if (data.errors) throw new Error(data.errors[0].description);
  
  return { gateway_id: data.id, link: data.invoiceUrl };
}

// ----------------- STRIPE -----------------
async function gerarCobrancaStripe(valor, descricao, lead_id, config) {
  const token = config.stripe_secret;
  if (!token) throw new Error("Stripe Secret não configurado.");
  
  // Stripe usa form-urlencoded
  const params = new URLSearchParams();
  params.append('amount', Math.round(parseFloat(valor) * 100)); // em centavos
  params.append('currency', 'brl');
  params.append('confirm', 'false'); // é um payment intent
  params.append('description', descricao);
  params.append('metadata[lead_id]', lead_id);
  
  // O Stripe Payment Links requer criação de Produto > Preço > Link
  // Como é mais complexo criar um link de pagamento dinâmico sem SDK, vamos usar a API nativa
  // 1. Criar Produto
  let res = await fetch('https://api.stripe.com/v1/products', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ name: descricao, description: 'Serviço de Corretagem' }).toString()
  });
  let prod = await res.json();
  
  // 2. Criar Preço
  res = await fetch('https://api.stripe.com/v1/prices', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ product: prod.id, unit_amount: Math.round(parseFloat(valor) * 100), currency: 'brl' }).toString()
  });
  let price = await res.json();
  
  // 3. Criar Link de Pagamento
  res = await fetch('https://api.stripe.com/v1/payment_links', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ 'line_items[0][price]': price.id, 'line_items[0][quantity]': 1, 'metadata[lead_id]': lead_id }).toString()
  });
  let link = await res.json();
  if (link.error) throw new Error(link.error.message);

  return { gateway_id: link.id, link: link.url };
}

// ----------------- MERCADO PAGO -----------------
async function gerarCobrancaMercadoPago(valor, descricao, lead_id, config) {
  const token = config.mercadopago_token;
  if (!token) throw new Error("Mercado Pago Token não configurado.");

  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [
        {
          title: descricao,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: parseFloat(valor)
        }
      ],
      external_reference: lead_id,
      back_urls: { success: "https://seusite.com/sucesso", failure: "https://seusite.com/falha", pending: "https://seusite.com/pendente" },
      auto_return: "approved"
    })
  });
  
  const data = await res.json();
  if (data.error || data.status === 400) throw new Error(data.message || "Erro no Mercado Pago");
  
  return { gateway_id: data.id, link: data.init_point };
}


async function gerarCobranca(gateway, valor, descricao, lead_id, corretor_id) {
  const config = await getConfig();
  let result = null;

  if (gateway === 'asaas') {
    result = await gerarCobrancaAsaas(valor, descricao, lead_id, config);
  } else if (gateway === 'stripe') {
    result = await gerarCobrancaStripe(valor, descricao, lead_id, config);
  } else if (gateway === 'mercadopago') {
    result = await gerarCobrancaMercadoPago(valor, descricao, lead_id, config);
  } else {
    throw new Error("Gateway inválido.");
  }

  // Registra no banco
  const pag = await prisma.pagamento.create({
    data: {
      lead_id,
      corretor_id,
      valor: parseFloat(valor),
      descricao,
      gateway,
      gateway_id: result.gateway_id,
      link_pagamento: result.link,
      status: 'pendente'
    }
  });

  return pag;
}

module.exports = { gerarCobranca };
