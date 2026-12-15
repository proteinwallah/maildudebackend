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
    //style.textContent = template.templateStyle;
    style.textContent = `:host {
  --cw-bg: #0f1a14;
  --cw-surface: #1a2e24;
  --cw-border: #166534;
  --cw-text: #dcfce7;
  --cw-muted: #4ade80;
  --cw-accent: #22c55e;
  --cw-accent-fg: #052e16;
  --cw-radius: 18px;
  --cw-font: system-ui, -apple-system, sans-serif;
  box-sizing: border-box;
}
:host *, :host *::before, :host *::after { box-sizing: border-box; }

/* trigger button */
.cw-trigger {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 54px;
  height: 54px;
  border-radius: 18px;
  background: linear-gradient(135deg, #15803d, var(--cw-accent));
  color: var(--cw-accent-fg);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(34, 197, 94, 0.4);
  z-index: 99999;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s;
}
.cw-trigger:hover { transform: translateY(-3px) scale(1.04); }
.cw-trigger svg { width: 22px; height: 22px; fill: none; stroke: currentColor; }

/* modal — normal floating open */
.cw-modal {
  display: flex;
  opacity: 0;
  pointer-events: none;
  transform: translateY(14px) scale(0.96);
  transform-origin: bottom right;
  position: fixed;
  bottom: 92px;
  right: 24px;
  width: 360px;
  max-width: calc(100vw - 32px);
  height: 520px;
  max-height: calc(100vh - 116px);
  background: var(--cw-bg);
  border: 1px solid var(--cw-border);
  border-radius: var(--cw-radius);
  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.5);
  flex-direction: column;
  z-index: 99998;
  font-family: var(--cw-font);
  overflow: hidden;
  transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.cw-modal.cw-open {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0) scale(1);
}

/* header */
.cw-header {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 14px 16px;
  background: linear-gradient(135deg, #15803d, var(--cw-accent));
  border-bottom: 1px solid var(--cw-border);
  flex-shrink: 0;
}
.cw-header span {
  font-size: 14px;
  font-weight: 600;
  color: var(--cw-accent-fg);
  text-align: center;
}
.cw-close {
  position: absolute;
  right: 12px;
  background: rgba(0, 0, 0, 0.2);
  border: none;
  color: var(--cw-accent-fg);
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  padding: 4px 8px;
  border-radius: 10px;
  transition: background 0.15s;
}
.cw-close:hover { background: rgba(0, 0, 0, 0.35); }

/* messages area */
.cw-messages {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  scrollbar-width: thin;
  scrollbar-color: var(--cw-border) transparent;
}

/* bubbles */
.cw-bubble {
  max-width: 85%;
  padding: 10px 14px;
  border-radius: 16px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--cw-text);
  overflow-wrap: break-word;
  word-break: break-word;
  border: 1.5px solid var(--cw-border);
}
.cw-bubble.bot {
  align-self: flex-start;
  background: var(--cw-surface);
  border-color: var(--cw-border);
  border-top-left-radius: 4px;
  color: var(--cw-text);
}
.cw-bubble.user {
  align-self: flex-end;
  background: transparent;
  border-color: var(--cw-accent);
  color: var(--cw-accent);
  border-top-right-radius: 4px;
}

/* embedded forms & inputs inside messages */
.cw-bubble input, .cw-bubble textarea {
  width: 100%;
  max-width: 100%;
  margin-top: 6px;
  padding: 8px 10px;
  border: 1px solid var(--cw-border);
  border-radius: 10px;
  background: var(--cw-bg);
  color: var(--cw-text);
  font-family: var(--cw-font);
  font-size: 13px;
  outline: none;
}
.cw-bubble input:focus, .cw-bubble textarea:focus { border-color: var(--cw-accent); }
.cw-bubble button {
  margin-top: 8px;
  padding: 7px 14px;
  border: none;
  border-radius: 10px;
  background: var(--cw-accent);
  color: var(--cw-accent-fg);
  font-family: var(--cw-font);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.cw-bubble button:hover { opacity: 0.9; }

/* footer input — ChatGPT style */
.cw-footer {
  padding: 14px 16px;
  background: var(--cw-surface);
  border-top: 1px solid var(--cw-border);
  flex-shrink: 0;
}
.cw-input-row, .cw-footer > div {
  position: relative;
  display: flex;
  align-items: flex-end;
  background: var(--cw-bg);
  border: 1.5px solid var(--cw-border);
  border-radius: 18px;
  padding: 12px 48px 12px 14px;
  min-height: 56px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.cw-input-row:focus-within, .cw-footer > div:focus-within {
  border-color: var(--cw-accent);
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.15);
}
.cw-input, .cw-footer textarea, .cw-footer input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: var(--cw-text);
  font-family: var(--cw-font);
  font-size: 14px;
  resize: none;
  min-height: 32px;
  max-height: 140px;
  line-height: 1.5;
  width: 100%;
}
.cw-input::placeholder, .cw-footer textarea::placeholder { color: var(--cw-muted); }
.cw-send, .cw-footer button {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--cw-accent);
  border: none;
  color: var(--cw-accent-fg);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: opacity 0.15s;
}
.cw-send:hover, .cw-footer button:hover { opacity: 0.9; }
.cw-send svg, .cw-footer button svg { width: 14px; height: 14px; fill: none; stroke: currentColor; }

/* bubble wrapper */
.cw-bubble-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 100%;
}
.cw-bubble-wrap.bot { align-self: flex-start; }
.cw-bubble-wrap.user { align-self: flex-end; }
.cw-bubble-label { font-size: 11px; color: var(--cw-muted); padding: 0 4px; }
.cw-bubble-wrap.user .cw-bubble-label { text-align: right; }
.cw-bubble.bot, .cw-bubble.user { align-self: unset; }

/* typing animation */
.cw-typing {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 10px 14px;
  background: var(--cw-surface);
  border: 1.5px solid var(--cw-border);
  border-radius: 16px;
  border-top-left-radius: 4px;
  width: fit-content;
}
.cw-typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--cw-accent);
  animation: cw-bounce 1.2s infinite ease-in-out;
}
.cw-typing span:nth-child(2) { animation-delay: 0.2s; }
.cw-typing span:nth-child(3) { animation-delay: 0.4s; }
@keyframes cw-bounce {
  0%, 80%, 100% { transform: scale(0.7); opacity: 0.35; }
  40% { transform: scale(1); opacity: 1; }
}

/* send button loading state */
.cw-send.loading { pointer-events: none; opacity: 0.6; position: relative; }
.cw-send.loading svg { opacity: 0; }
.cw-send.loading::after {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  border: 2px solid var(--cw-accent-fg);
  border-top-color: transparent;
  border-radius: 50%;
  animation: cw-spin 0.6s linear infinite;
}
@keyframes cw-spin { to { transform: rotate(360deg); } }

/* input group */
.cw-input-group {
  display: flex;
  align-items: center;
  border: 1.5px solid var(--cw-border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--cw-bg);
}
.cw-input-group:focus-within { border-color: var(--cw-accent); }
.cw-input-group .cw-input { border-radius: 0; padding: 9px 12px; }
.cw-input-group .cw-ok {
  flex-shrink: 0;
  padding: 0 14px;
  min-height: 38px;
  background: var(--cw-accent);
  color: var(--cw-accent-fg);
  border: none;
  border-left: 1px solid var(--cw-border);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}`;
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