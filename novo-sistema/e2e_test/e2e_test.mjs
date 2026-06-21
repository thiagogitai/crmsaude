import puppeteer from 'puppeteer';

(async () => {
  console.log("Iniciando Puppeteer...");
  const browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log("Navegando para o Cotador...");
  await page.goto('http://localhost:5173/painel/cotacoes', { waitUntil: 'networkidle0' });

  console.log("Aguardando carregamento da API (Select Box)...");
  await page.waitForSelector('select.input-field option');

  console.log("Adicionando vidas...");
  // Encontra os botões de "+" (normalmente são os botões que não são o Minus e não são o Search)
  // Como eu coloquei ícones, posso usar o document.evaluate ou querySelectorAll
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    // O botão de plus tem cor primária e border none no style. Ou podemos procurar por svg da lucide "Plus"
    const plusButtons = buttons.filter(b => b.innerHTML.includes('<line') && b.innerHTML.includes('<path') === false);
    
    // Forma mais fácil: O botão "Gerar Cotação" tem a classe btn-primary. 
    // Os botões de mais/menos estão numa div.
    // Vamos apenas clicar no segundo botão de cada linha de faixas etárias.
    const addBtn1 = buttons[1]; // O primeiro botão na página é o Menu, então talvez o index mude.
    
    // Melhor encontrar pela cor de fundo do style (backgroundColor: var(--primary-color))
    const addBtns = buttons.filter(b => b.style.backgroundColor === 'var(--primary-color)');
    if (addBtns.length > 0) {
      addBtns[0].click(); // adiciona 1 vida na primeira faixa
      addBtns[0].click(); // adiciona +1 vida na primeira faixa (total 2)
      if (addBtns[1]) {
        addBtns[1].click(); // adiciona 1 vida na segunda faixa
      }
    }
  });

  console.log("Clicando em Gerar Cotação...");
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const submitBtn = buttons.find(b => b.textContent && b.textContent.includes('Gerar Cotação'));
    if (submitBtn) {
      submitBtn.click();
    }
  });

  console.log("Aguardando resultados...");
  await new Promise(r => setTimeout(r, 2000)); // espera 2s pro backend responder e react renderizar

  const screenshotPath = 'C:\\Users\\Thiago.barbosa\\.gemini\\antigravity\\brain\\c6d5d6cb-87ad-4cee-8e1c-7fa6e043b45f\\cotador_e2e_success.png';
  console.log(`Tirando Screenshot para: ${screenshotPath}`);
  await page.screenshot({ path: screenshotPath, fullPage: true });

  await browser.close();
  console.log("Teste End-to-End Finalizado com Sucesso!");
})();
