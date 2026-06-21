// Gera o PDF da proposta (sem navegador, usando pdfkit). Salva em uploads/ e retorna o caminho.
const fs = require('fs');

function gerarPdfProposta(proposta) {
  const PDFDocument = require('pdfkit'); // lazy require (só quando precisa)
  const d = proposta.dados || {};
  const b = proposta.branding || {};
  const cot = Array.isArray(d.cotacao) ? d.cotacao : [];
  const nomeArq = `proposta_${proposta.id}.pdf`;
  const caminho = `uploads/${nomeArq}`;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const stream = fs.createWriteStream(caminho);
      doc.pipe(stream);

      const azul = (b.cor && /^#[0-9a-f]{6}$/i.test(b.cor)) ? b.cor : '#0ea5e9';
      const escuro = '#0f172a', cinza = '#64748b';

      // Cabeçalho personalizado com a marca do corretor
      doc.rect(0, 0, doc.page.width, 100).fill(azul);
      // Logo do corretor/corretora (se houver arquivo local)
      let logoW = 0;
      try {
        const lp = b.logo_url && b.logo_url.startsWith('/uploads') ? ('.' + b.logo_url) : null;
        if (lp && fs.existsSync(lp)) { doc.image(lp, doc.page.width - 130, 20, { fit: [82, 60], align: 'right' }); logoW = 90; }
      } catch (e) { /* logo opcional */ }
      doc.fillColor('#fff').fontSize(20).font('Helvetica-Bold').text(b.titulo || b.corretor_nome || 'Orçamento de Plano de Saúde', 48, 26, { width: doc.page.width - 96 - logoW });
      doc.fontSize(11).font('Helvetica').text('Proposta de Plano de Saúde · ' + new Date().toLocaleDateString('pt-BR'), 48, 52);
      const contatos = [b.corretor_nome, b.corretor_whatsapp, b.corretor_email].filter(Boolean).join('  ·  ');
      if (contatos) doc.fontSize(9).text(contatos, 48, 72, { width: doc.page.width - 96 - logoW });

      // Dados do cliente
      let y = 120;
      doc.fillColor(escuro).fontSize(14).font('Helvetica-Bold').text('Dados do cliente', 48, y);
      y += 22;
      const linha = (lbl, val) => { doc.fillColor(cinza).fontSize(10).font('Helvetica-Bold').text(lbl, 48, y, { continued: true }); doc.fillColor(escuro).font('Helvetica').text('  ' + (val || '—')); y += 16; };
      linha('Nome:', d.nome);
      linha('Cidade:', d.cidade);
      linha('Modalidade:', d.modalidade);
      linha('Idades:', d.idades);
      linha('WhatsApp:', d.whatsapp);

      // Opções
      y += 14;
      doc.fillColor(escuro).fontSize(14).font('Helvetica-Bold').text('Melhores opções', 48, y);
      y += 24;

      if (!cot.length) {
        doc.fillColor(cinza).fontSize(11).font('Helvetica').text('Um corretor vai montar as melhores opções e enviar em instantes.', 48, y);
      } else {
        cot.forEach((c, i) => {
          if (y > doc.page.height - 110) { doc.addPage(); y = 60; }
          const destaque = i === 0;
          doc.roundedRect(48, y, doc.page.width - 96, 56, 8).lineWidth(destaque ? 2 : 1).strokeColor(destaque ? azul : '#e2e8f0').stroke();
          if (destaque) doc.fillColor(azul).fontSize(8).font('Helvetica-Bold').text('★ MELHOR PREÇO', 60, y + 8);
          doc.fillColor(escuro).fontSize(13).font('Helvetica-Bold').text(`${c.operadora} — ${c.plano}`, 60, y + (destaque ? 20 : 12), { width: 330 });
          doc.fillColor(cinza).fontSize(9).font('Helvetica').text([c.acomodacao, c.abrangencia].filter(Boolean).join(' • '), 60, y + (destaque ? 38 : 32));
          doc.fillColor(azul).fontSize(16).font('Helvetica-Bold').text(`R$ ${Number(c.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, doc.page.width - 200, y + 18, { width: 140, align: 'right' });
          doc.fillColor(cinza).fontSize(8).font('Helvetica').text('por mês', doc.page.width - 200, y + 38, { width: 140, align: 'right' });
          y += 66;
        });
      }

      // Rodapé
      const rodape = (b.corretor_nome ? `Fale com ${b.corretor_nome}${b.corretor_whatsapp ? ' · ' + b.corretor_whatsapp : ''}. ` : '') + 'Valores estimados sujeitos a confirmação.';
      doc.fillColor(cinza).fontSize(8).font('Helvetica').text(rodape, 48, doc.page.height - 60, { width: doc.page.width - 96, align: 'center' });

      doc.end();
      stream.on('finish', () => resolve('/' + caminho));
      stream.on('error', reject);
    } catch (e) { reject(e); }
  });
}

module.exports = { gerarPdfProposta };
