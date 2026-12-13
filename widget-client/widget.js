(function () {
  const clToken = document.currentScript.dataset.token;   // must be read synchronously
  const apiUrl = 'https://maildudebackend.onrender.com/';
  if (!clToken) return;

  const post = (path, body) =>
    fetch(apiUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  // load markdown renderer (only needed for bot replies)
  const mdScript = document.createElement('script');
  mdScript.src = 'https://incandescent-meringue-2d5453.netlify.app/md.js';
  mdScript.onload = start;
  mdScript.onerror = start; // widget still works, replies show as plain text
  document.head.appendChild(mdScript);

  function start() {
    // loading / error badge (outside shadow DOM, so it has its own tiny style)
    const badgeStyle = el('style');
    badgeStyle.textContent = `
      .cw-badge{position:fixed;bottom:24px;right:24px;z-index:99999;font-family:sans-serif;
        background:#e4e4dbe1;border-radius:50%;width:52px;height:52px;display:flex;
        align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.4)}
      .cw-badge.err{width:auto;height:auto;padding:10px;border-radius:10px;background:#f94b82e1;color:#ffe8ef;gap:8px}
      .cw-spin{width:22px;height:22px;border-radius:50%;border:2.5px solid #44403c;
        border-top-color:transparent;animation:cwspin .7s linear infinite}
      @keyframes cwspin{to{transform:rotate(360deg)}}`;
    document.head.appendChild(badgeStyle);

    const badge = el('div', 'cw-badge');
    badge.appendChild(el('div', 'cw-spin'));
    document.body.appendChild(badge);

    post('constructtmp', { clToken })
      .then((res) => {
        boot(res.data);
        badge.remove();
        badgeStyle.remove();
      })
      .catch(() => {
        badge.className = 'cw-badge err';
        badge.textContent = 'Error encountered ';
        const x = el('button', '', 'X');
        x.onclick = () => { badge.remove(); badgeStyle.remove(); };
        badge.appendChild(x);
      });
  }

  function boot(template) {
    const host = el('div');
    host.id = 'chat-host';
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = el('style');
    style.textContent = template.templateStyle;
    shadow.appendChild(style);

    const win = el('div', 'cw-modal');
    win.id = 'cw-modal';
    shadow.appendChild(win);

    // header
    const head = el('div', 'cw-header');
    head.appendChild(el('span', '', template.botname));
    const closeBtn = el('button', 'cw-close', '×');
    closeBtn.onclick = () => win.classList.remove('cw-open');
    head.appendChild(closeBtn);
    win.appendChild(head);

    // messages
    const msgs = el('div', 'cw-messages');
    win.appendChild(msgs);

    function addBubble(who, label) {
      const wrap = el('div', 'cw-bubble-wrap ' + who);
      wrap.appendChild(el('span', 'cw-bubble-label', label));
      const bubble = el('div', 'cw-bubble ' + who);
      wrap.appendChild(bubble);
      msgs.appendChild(wrap);
      msgs.scrollTop = msgs.scrollHeight;
      return { wrap, bubble };
    }

    addBubble('bot', template.botname).bubble.textContent = 'How can I help you today?';

    // footer
    const foot = el('div', 'cw-footer');
    const row = el('div', 'cw-input-row');
    const input = el('textarea', 'cw-input');
    input.rows = 2;
    input.placeholder = 'Type your message';
    const sendBtn = el('button', 'cw-send');
    sendBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>';
    row.append(input, sendBtn);
    foot.appendChild(row);
    win.appendChild(foot);

    // sending
    let busy = false;

    function send(text, ident) {
      if (busy || !text) return;
      busy = true;
      sendBtn.classList.add('loading');
      input.value = '';

      addBubble('user', 'You').bubble.textContent = text; // textContent: no HTML injection

      const bot = addBubble('bot', template.botname);
      bot.bubble.textContent = '...';

      post('callagent', { umsg: text, uidentity: ident, clToken })
        .then((res) => {
          bot.wrap.firstChild.textContent = res.botname || template.botname;
          if (window.markdownit) {
            bot.bubble.innerHTML = window.markdownit().render(res.message); // html disabled by default
          } else {
            bot.bubble.textContent = res.message;
          }
        })
        .catch(() => {
          bot.bubble.textContent = 'Something went wrong. Please try again.';
        })
        .finally(() => {
          busy = false;
          sendBtn.classList.remove('loading');
          msgs.scrollTop = msgs.scrollHeight;
        });
    }

    sendBtn.onclick = () => {
      const text = input.value.trim();
      if (!text) return;

      const ident = localStorage.getItem('u_num');
      if (ident) return send(text, ident);

      // ask for contact once, then send the pending message
      const ask = addBubble('bot', template.botname);
      ask.bubble.textContent = 'Please provide your contact information to start the conversation';
      const group = el('div', 'cw-input-group');
      const phone = el('input', 'cw-input');
      phone.type = 'tel';
      phone.placeholder = 'Type your contact no.';
      const join = el('button', 'cw-ok', 'Join');
      join.onclick = () => {
        const num = phone.value.trim();
        if (!num) return;
        localStorage.setItem('u_num', num);
        group.remove();
        send(text, num);
      };
      group.append(phone, join);
      ask.bubble.appendChild(group);
    };

    // open button
    const openBtn = el('button', 'cw-trigger');
    openBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 2.7 1.4 5.1 3.6 6.7-.1.8-.5 2.1-1.5 3.1 0 0 2.4-.3 4.3-1.6 1.1.3 2.3.5 3.6.5 5.5 0 10-3.9 10-8.7S17.5 3 12 3z"/></svg>';
    openBtn.onclick = () => win.classList.toggle('cw-open');
    shadow.appendChild(openBtn);
  }
})();