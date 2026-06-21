import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const EVO_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVO_KEY = process.env.EVOLUTION_API_KEY || '';
const INSTANCE = process.env.EVOLUTION_INSTANCE_NAME || '';

export async function sendMessage(remoteJid: string, text: string) {
    try {
        const url = `${EVO_URL}/message/sendText/${INSTANCE}`;
        await axios.post(url, {
            number: remoteJid,
            text: text
        }, {
            headers: {
                'apikey': EVO_KEY,
                'Content-Type': 'application/json'
            }
        });
        console.log(`Mensagem enviada para ${remoteJid}`);
    } catch (error: any) {
        console.error("Erro ao enviar mensagem via Evolution:", error.message);
    }
}
