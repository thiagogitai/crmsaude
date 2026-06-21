const twilio = require('twilio');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Retorna as configurações do Twilio lendo do banco de dados (app_config)
async function getTwilioConfig() {
  const config = await prisma.app_config.findUnique({ where: { chave: 'twilio' } });
  if (!config) return null;
  try {
    return JSON.parse(config.valor);
  } catch (e) {
    return null;
  }
}

// Gera o token de acesso (Capability Token) para o front-end
async function generateToken(identity) {
  const config = await getTwilioConfig();
  if (!config || !config.accountSid || !config.authToken || !config.twimlAppSid) {
    throw new Error("Configurações do Twilio ausentes no banco de dados.");
  }

  // O VoiceGrant requer o TwiML App SID
  const AccessToken = twilio.jwt.AccessToken;
  const VoiceGrant = AccessToken.VoiceGrant;

  const voiceGrant = new VoiceGrant({
    outgoingApplicationSid: config.twimlAppSid,
    incomingAllow: true,
  });

  // Nota: Precisamos de uma API Key para criar o AccessToken.
  // Como o usuário pode não querer criar uma API Key separada, 
  // O mais fácil no Voice SDK 2.0+ é fornecer a API Key/Secret.
  // Se o usuário apenas fornecer Account SID e Auth Token, o Access Token precisa da API key.
  // Vamos usar a chave de API caso configurada, senão usaremos as chaves mestras 
  // (ATENÇÃO: A criação de AccessTokens exige API Key).
  const apiKey = config.apiKeySid || config.accountSid;
  const apiSecret = config.apiKeySecret || config.authToken;

  const token = new AccessToken(
    config.accountSid,
    apiKey,
    apiSecret,
    { identity: identity }
  );

  token.addGrant(voiceGrant);

  return token.toJwt();
}

// Lida com a rota /voice (acionada pelo TwiML App)
async function handleVoice(req, res) {
  const config = await getTwilioConfig();
  const To = req.body.To;
  
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const twiml = new VoiceResponse();

  if (To === config.phoneNumber) {
    // Chamada Entrante (Inbound)
    twiml.say({ language: 'pt-BR' }, 'Olá. Esta ligação está sendo encaminhada para o seu corretor.');
    const dial = twiml.dial({ record: 'record-from-answer-dual' });
    dial.client('corretor-web'); // Identity no WebRTC
  } else if (To) {
    // Chamada Sainte (Outbound)
    const dial = twiml.dial({ callerId: config.phoneNumber, record: 'record-from-answer-dual' });
    
    // Tratamento de formatação (remover + se necessário) ou adicionar.
    // Twilio requer o sinal + no começo do número.
    let toNumber = To;
    if (!toNumber.startsWith('+')) {
      toNumber = '+' + toNumber;
    }
    
    dial.number(toNumber);
  } else {
    twiml.say({ language: 'pt-BR' }, 'Número de destino não fornecido.');
  }

  res.type('text/xml');
  res.send(twiml.toString());
}

module.exports = {
  getTwilioConfig,
  generateToken,
  handleVoice
};
