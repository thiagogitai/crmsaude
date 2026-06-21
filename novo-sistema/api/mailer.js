const nodemailer = require('nodemailer');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function getConfig() {
  const cfg = await prisma.app_config.findFirst();
  return cfg || {};
}

async function sendEmail({ to, subject, html, attachments }) {
  const config = await getConfig();
  if (!config.smtp_host || !config.smtp_user || !config.smtp_pass) {
    console.error('SMTP não configurado no painel. E-mail não enviado para:', to);
    return false;
  }

  // Usa secure=true apenas na porta 465
  const secure = parseInt(config.smtp_port) === 465;

  const transporter = nodemailer.createTransport({
    host: config.smtp_host,
    port: parseInt(config.smtp_port) || 587,
    secure: secure,
    auth: {
      user: config.smtp_user,
      pass: config.smtp_pass
    }
  });

  try {
    const info = await transporter.sendMail({
      from: `"${config.nome_empresa || 'CRM Saúde'}" <${config.smtp_user}>`,
      to,
      subject,
      html,
      attachments
    });
    console.log(`✅ E-mail enviado com sucesso para ${to}: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('❌ Erro ao enviar e-mail via Nodemailer:', error);
    return false;
  }
}

module.exports = { sendEmail };
