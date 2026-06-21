import OpenAI from 'openai';
import dotenv from 'dotenv';
import { cotarPlano } from './db';
dotenv.config();

// Configurável via .env para suportar OpenRouter nativamente
export const openai = new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY,
    baseURL: 'https://openrouter.ai/api/v1',
    defaultHeaders: {
        "HTTP-Referer": "http://localhost:3000", // Necessário para o OpenRouter
        "X-Title": "CRM Saude Bot",
    }
});

const AI_MODEL = process.env.AI_MODEL || 'openai/gpt-3.5-turbo';

import { prisma } from './db';

// Função para buscar o prompt dinâmico do banco
async function getSystemPrompt(): Promise<string> {
    try {
        const c = await prisma.app_config.findUnique({ where: { chave: 'whatsapp_ai' } });
        if (c && c.valor) {
            const config = JSON.parse(c.valor);
            if (!config.ativo) return ''; // Retorna vazio se robô estiver desligado (vai ser tratado depois)
            if (config.prompt) return config.prompt;
        }
    } catch (e) {
        console.error('Erro ao buscar prompt do banco', e);
    }
    
    // Fallback padrão
    return `Você é um corretor de planos de saúde especialista e empático. 
Sua função é atender o cliente no WhatsApp, tirar dúvidas e realizar cotações de forma natural.

Para cotar, você precisa descobrir:
1. Em qual cidade o cliente mora? (Identifique o ID ou nome exato, assumiremos São Paulo ID=1 por padrão se não souber)
2. Quais são as idades de todas as pessoas que vão entrar no plano?
3. Prefere acomodação em Enfermaria ou Apartamento?

Quando tiver essas informações, você deve usar a chamada de função (tool) para realizar a cotação. 
Após receber os preços, apresente ao cliente as 2 ou 3 opções mais baratas de forma amigável.`;
}

// Histórico em memória por número de WhatsApp (para testes, em produção ideal usar Redis/DB)
const conversationHistory = new Map<string, any[]>();

export async function processUserMessage(whatsappNumber: string, message: string): Promise<string> {
    const promptConfig = await getSystemPrompt();
    if (promptConfig === '') {
        // Robô desativado
        return '';
    }

    if (!conversationHistory.has(whatsappNumber)) {
        conversationHistory.set(whatsappNumber, [{ role: 'system', content: promptConfig }]);
    }
    
    const history = conversationHistory.get(whatsappNumber)!;
    history.push({ role: 'user', content: message });

    try {
        const response = await openai.chat.completions.create({
            model: AI_MODEL,
            messages: history,
            tools: [
                {
                    type: "function",
                    function: {
                        name: "cotar_plano",
                        description: "Busca os preços reais de planos de saúde com base na cidade, idades e tipo de acomodação.",
                        parameters: {
                            type: "object",
                            properties: {
                                cidadeId: { type: "number", description: "ID da cidade (ex: 1 para São Paulo)" },
                                idades: { 
                                    type: "array", 
                                    items: { type: "number" },
                                    description: "Lista com as idades dos beneficiários" 
                                },
                                acomodacao: { type: "string", enum: ["apartamento", "enfermaria"] }
                            },
                            required: ["cidadeId", "idades"]
                        }
                    }
                }
            ],
            tool_choice: "auto",
        });

        const responseMessage = response.choices[0].message;

        // Verifica se a IA decidiu chamar a função de cotação
        if (responseMessage.tool_calls) {
            history.push(responseMessage); // Adiciona a chamada ao histórico
            
            for (const toolCall of responseMessage.tool_calls) {
                if (toolCall.function.name === 'cotar_plano') {
                    const args = JSON.parse(toolCall.function.arguments);
                    console.log(`[Bot] Realizando cotação para idades: ${args.idades}`);
                    
                    const resultados = await cotarPlano(args.cidadeId, args.idades, args.acomodacao);
                    
                    // Retorna o resultado para a IA formular a resposta final
                    history.push({
                        role: "tool",
                        tool_call_id: toolCall.id,
                        name: toolCall.function.name,
                        content: JSON.stringify(resultados ? resultados.slice(0, 3) : { erro: "Sem opções" }),
                    });
                }
            }

            // Segunda chamada para a IA ler o resultado da cotação e criar o texto pro usuário
            const secondResponse = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: history,
            });
            
            const finalAnswer = secondResponse.choices[0].message.content || 'Aqui estão suas opções...';
            history.push({ role: 'assistant', content: finalAnswer });
            return finalAnswer;
            
        } else {
            const answer = responseMessage.content || 'Desculpe, não entendi.';
            history.push({ role: 'assistant', content: answer });
            return answer;
        }

    } catch (error) {
        console.error("Erro na OpenAI/OpenRouter:", error);
        return "Desculpe, estou passando por uma instabilidade no momento. Pode tentar novamente em alguns minutos?";
    }
}
