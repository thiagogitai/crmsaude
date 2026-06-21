import express from 'express';
import dotenv from 'dotenv';
import { processUserMessage } from './ai';
import { sendMessage } from './evolution';

dotenv.config();

const app = express();
app.use(express.json());

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// Rota para o Widget do Site
app.post('/api/widget/message', async (req, res) => {
  try {
    const { remoteJid, pushName, text } = req.body;
    if (!remoteJid || !text) return res.status(400).json({ error: 'Faltam dados' });

    console.log(`Mensagem do Widget recebida de ${remoteJid}: ${text}`);

    // 1. Encontrar ou criar o Chat
    let chat = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: remoteJid } });
    if (!chat) {
      chat = await prisma.whatsapp_chat.create({
        data: { remote_jid: remoteJid, nome: pushName || 'Lead do Site', status: 'Novo Lead', unread_count: 0 }
      });
    }

    // 2. Salvar a mensagem no DB
    await prisma.whatsapp_message.create({
      data: { chat_id: chat.id, sender_type: 'client', text: text, status: 'delivered' }
    });

    // 3. Atualizar unread_count do Chat
    await prisma.whatsapp_chat.update({
      where: { id: chat.id },
      data: { last_message: text, last_message_at: new Date(), unread_count: chat.unread_count + 1 }
    });

    // Processa a inteligência artificial
    const respostaIA = await processUserMessage(remoteJid, text);
    
    if (respostaIA) {
      // Salva a resposta do BOT no DB
      await prisma.whatsapp_message.create({
        data: { chat_id: chat.id, sender_type: 'me', text: respostaIA, status: 'sent' }
      });
      // Retorna a resposta pro Widget de forma síncrona!
      res.json({ reply: respostaIA });
    } else {
      res.json({ reply: 'Em que posso ajudar?' });
    }
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno' });
  }
});

// Rota para receber os Webhooks da Evolution API
app.post('/webhook', async (req, res) => {
    try {
        const payload = req.body;

        // Verifica se é um evento de mensagem recebida
        if (payload.event === 'messages.upsert') {
            const messageData = payload.data?.message;
            if (!messageData) return res.sendStatus(200);

            // Ignorar mensagens enviadas pelo próprio bot
            if (messageData.key.fromMe) return res.sendStatus(200);

            const remoteJid = messageData.key.remoteJid;
            const pushName = messageData.pushName || 'Contato';
            
            // Extrair o texto da mensagem (varia conforme o tipo de mensagem no WhatsApp)
            const textMessage = messageData.message?.conversation || 
                                messageData.message?.extendedTextMessage?.text;

            if (textMessage && remoteJid) {
                console.log(`Mensagem recebida de ${remoteJid}: ${textMessage}`);

                // 1. Encontrar ou criar o Chat
                let chat = await prisma.whatsapp_chat.findUnique({ where: { remote_jid: remoteJid } });
                if (!chat) {
                  chat = await prisma.whatsapp_chat.create({
                    data: {
                      remote_jid: remoteJid,
                      nome: pushName,
                      status: 'Novo Lead',
                      unread_count: 0
                    }
                  });
                }

                // 2. Salvar mensagem do cliente no DB
                await prisma.whatsapp_message.create({
                  data: {
                    chat_id: chat.id,
                    sender_type: 'client',
                    text: textMessage,
                    status: 'delivered'
                  }
                });

                // 3. Atualizar unread_count do Chat
                await prisma.whatsapp_chat.update({
                  where: { id: chat.id },
                  data: {
                    last_message: textMessage,
                    last_message_at: new Date(),
                    unread_count: chat.unread_count + 1
                  }
                });
                
                // Processa a inteligência artificial
                const respostaIA = await processUserMessage(remoteJid, textMessage);
                
                if (respostaIA) {
                    // Envia a resposta de volta pelo WhatsApp
                    await sendMessage(remoteJid, respostaIA);

                    // Salva a resposta do BOT no DB também
                    await prisma.whatsapp_message.create({
                      data: {
                        chat_id: chat.id,
                        sender_type: 'me',
                        text: respostaIA,
                        status: 'sent'
                      }
                    });
                }
            }
        }

        res.sendStatus(200);
    } catch (error) {
        console.error("Erro no webhook:", error);
        res.sendStatus(500);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🤖 WhatsApp Bot iniciado na porta ${PORT}`);
    console.log(`Configure o webhook na Evolution API apontando para: http://SEU_IP:${PORT}/webhook`);
});
