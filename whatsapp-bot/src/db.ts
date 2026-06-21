import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
dotenv.config();

export const prisma = new PrismaClient();

// Nova função para fazer cotação utilizando Prisma (SQLite local) em vez do Supabase RPC
export async function cotarPlano(cidadeId: number, idades: number[], acomodacao?: string) {
    try {
        console.log(`[Cotação Local] Cidade: ${cidadeId}, Idades: ${idades.join(', ')}`);

        // 1. Obter todas as faixas etárias e identificar as solicitadas
        const faixasAll = await prisma.faixas_etarias.findMany();
        const faixasRequeridas = idades.map(idade => {
            const faixaEncontrada = faixasAll.find(f => idade >= (f.idade_min ?? 0) && idade <= (f.idade_max ?? 999));
            return faixaEncontrada ? faixaEncontrada.id : null;
        }).filter(id => id !== null) as number[];

        if (faixasRequeridas.length === 0) {
            console.log("Nenhuma faixa etária mapeada para as idades informadas.");
            return [];
        }

        const faixasInSql = faixasRequeridas.join(',');
        const limitParam = 5;

        // 2. Fazer o join manual via raw query para manter performance e replicar a lógica da RPC 'cotar'
        let sql = `
            SELECT 
                p.nome as plano_nome,
                o.nome as operadora_nome,
                p.acomodacao,
                SUM(pr.preco) as valor_total
            FROM precos pr
            INNER JOIN planos p ON pr.plano_id = p.id
            INNER JOIN operadoras o ON p.operadora_id = o.id
            INNER JOIN operadora_cidades oc ON oc.operadora_id = o.id
            WHERE oc.cidade_id = ${cidadeId}
            AND pr.faixa_id IN (${faixasInSql})
        `;

        if (acomodacao) {
            // Em caso de filtro ('apartamento' ou 'enfermaria')
            sql += ` AND LOWER(p.acomodacao) LIKE '%${acomodacao.toLowerCase()}%'`;
        }

        // Agrupar por plano e garantir que temos preços para todas as idades pedidas
        sql += `
            GROUP BY p.id
            HAVING COUNT(pr.faixa_id) = ${faixasRequeridas.length}
            ORDER BY valor_total ASC
            LIMIT ${limitParam};
        `;

        const resultados: any[] = await prisma.$queryRawUnsafe(sql);

        // Mapear para um formato agradável
        return resultados.map(r => ({
            operadora: r.operadora_nome,
            plano: r.plano_nome,
            acomodacao: r.acomodacao,
            valorTotal: Number(r.valor_total)
        }));

    } catch (err) {
        console.error('Falha ao cotar plano localmente:', err);
        return null;
    }
}
