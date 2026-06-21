(function () {
  // Configuração via tag <script ... data-owner="<corretor_id>" data-cor="#0ea5e9">
  var SELF = document.currentScript || (function () { var s = document.getElementsByTagName('script'); return s[s.length - 1]; })();
  var OWNER = SELF ? SELF.getAttribute('data-owner') : null;
  var COR = (SELF && SELF.getAttribute('data-cor')) || '#0ea5e9';
  var API_URL = (SELF && SELF.getAttribute('data-api')) || 'http://207.58.172.228:3001';

  var chatOpen = false, sessionId = null, finalizado = false, sending = false;

  var container = document.createElement('div');
  container.id = 'crm-widget-container';
  container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:999999;font-family:system-ui,-apple-system,sans-serif';

  var chatBox = document.createElement('div');
  chatBox.style.cssText = 'display:none;flex-direction:column;width:360px;max-width:92vw;height:520px;max-height:80vh;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,0.18);margin-bottom:16px;overflow:hidden';

  var header = document.createElement('div');
  header.style.cssText = 'background:' + COR + ';color:#fff;padding:16px;font-weight:700;display:flex;justify-content:space-between;align-items:center';
  header.innerHTML = '<div style="display:flex;align-items:center;gap:8px"><span style="display:block;width:9px;height:9px;border-radius:50%;background:#4ade80"></span>Assistente Virtual</div><span id="cw-close" style="cursor:pointer;font-size:20px;line-height:1">&times;</span>';

  var messagesArea = document.createElement('div');
  messagesArea.style.cssText = 'flex:1;padding:16px;overflow-y:auto;background:#f8fafc;display:flex;flex-direction:column;gap:10px';

  var inputArea = document.createElement('div');
  inputArea.style.cssText = 'display:flex;padding:12px;border-top:1px solid #e2e8f0;background:#fff;align-items:center;gap:8px';
  inputArea.innerHTML = '<input type="text" id="cw-text" placeholder="Digite sua mensagem..." style="flex:1;padding:11px 14px;border:1px solid #cbd5e1;border-radius:20px;font-size:14px;outline:none"><button id="cw-send" style="width:40px;height:40px;border-radius:50%;background:' + COR + ';color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg></button>';

  chatBox.appendChild(header);
  chatBox.appendChild(messagesArea);
  chatBox.appendChild(inputArea);

  var launcher = document.createElement('div');
  launcher.style.cssText = 'width:60px;height:60px;border-radius:50%;background:' + COR + ';box-shadow:0 4px 14px rgba(0,0,0,0.25);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;transition:transform .2s;margin-left:auto';
  launcher.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';

  container.appendChild(chatBox);
  container.appendChild(launcher);
  document.body.appendChild(container);

  function appendMsg(text, isBot) {
    var d = document.createElement('div');
    d.style.cssText = 'max-width:82%;padding:10px 14px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;' +
      (isBot ? 'align-self:flex-start;background:#fff;color:#1e293b;border:1px solid #e2e8f0;border-bottom-left-radius:4px'
             : 'align-self:flex-end;background:' + COR + ';color:#fff;border-bottom-right-radius:4px');
    d.innerText = text;
    messagesArea.appendChild(d);
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  function showOptions(opcoes) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-self:flex-start';
    opcoes.forEach(function (o) {
      var b = document.createElement('button');
      b.innerText = o;
      b.style.cssText = 'padding:8px 14px;border:1px solid ' + COR + ';background:#fff;color:' + COR + ';border-radius:18px;font-size:13px;font-weight:600;cursor:pointer';
      b.onclick = function () { wrap.remove(); send(o); };
      wrap.appendChild(b);
    });
    messagesArea.appendChild(wrap);
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  function handleBot(data) {
    if (data.resposta) appendMsg(data.resposta, true);
    if (data.opcoes && data.opcoes.length) showOptions(data.opcoes);
    if (data.finalizado) {
      finalizado = true;
      document.getElementById('cw-text').disabled = true;
      document.getElementById('cw-text').placeholder = 'Atendimento concluído ✅';
    }
  }

  function iniciar() {
    fetch(API_URL + '/bot/iniciar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ owner: OWNER })
    }).then(function (r) { return r.json(); }).then(function (data) {
      sessionId = data.session_id;
      handleBot(data);
    }).catch(function () { appendMsg('Assistente indisponível no momento.', true); });
  }

  function send(text) {
    if (!text || finalizado || sending || !sessionId) return;
    appendMsg(text, false);
    sending = true;
    fetch(API_URL + '/bot/mensagem', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: sessionId, texto: text })
    }).then(function (r) { return r.json(); }).then(function (data) { sending = false; handleBot(data); })
      .catch(function () { sending = false; appendMsg('Falha ao enviar. Tente novamente.', true); });
  }

  function toggle() {
    chatOpen = !chatOpen;
    chatBox.style.display = chatOpen ? 'flex' : 'none';
    launcher.style.transform = chatOpen ? 'scale(0)' : 'scale(1)';
    if (chatOpen && !sessionId) iniciar();
  }

  launcher.onclick = toggle;
  header.querySelector('#cw-close').onclick = toggle;
  inputArea.querySelector('#cw-send').onclick = function () {
    var inp = document.getElementById('cw-text');
    var t = inp.value.trim();
    if (t) { send(t); inp.value = ''; }
  };
  inputArea.querySelector('#cw-text').addEventListener('keypress', function (e) {
    if (e.key === 'Enter') inputArea.querySelector('#cw-send').click();
  });
})();
