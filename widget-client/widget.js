(function () {
  const clToken = document.currentScript.dataset.token; // must be read synchronously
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

  // markdown renderer (only needed for bot replies)
  const mdScript = document.createElement('script');
  mdScript.src = 'https://incandescent-meringue-2d5453.netlify.app/md.js';
  mdScript.onload = start;
  mdScript.onerror = start; // replies show as plain text
  document.head.appendChild(mdScript);

  function start() {
    // loading / error badge lives outside the shadow DOM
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
//Default chat only load Theme 
    shadow.appendChild(el('style', '', `${template.templateStyle} *, *::before, *::after { box-sizing: border-box; }
button { font-family: var(--font); cursor: pointer; border: 0; }
button:focus-visible { outline: 2px solid var(--secondary); outline-offset: 2px; }

.cw-trigger {
position: fixed; top: var(--btn-top); right: var(--btn-right); bottom: var(--btn-bottom); left: var(--btn-left); z-index: 99999;
width: 52px; height: 52px; border-radius: var(--r);
display: grid; place-items: center; background: var(--primary); color: var(--on-primary);
border: var(--border-width) solid var(--secondary);
box-shadow: 0 8px 24px rgba(0,0,0,.4);
}
.cw-trigger svg { width: 24px; height: 24px; fill: currentColor; }

.cw-modal {
position: fixed;
top: var(--top); right: var(--right); bottom: var(--bottom); left: var(--left);
z-index: 99998;
width: var(--w); max-width: calc(100vw - 32px);
height: var(--h); max-height: calc(100vh - var(--gap-y));
display: flex; flex-direction: column; overflow: hidden;
background: var(--bg); color: var(--text); font-family: var(--font);
border: var(--border-width) solid var(--secondary); border-radius: var(--r);
box-shadow: 0 20px 50px rgba(0,0,0,.5);
opacity: 0; visibility: hidden;
transform: translate(var(--tx), var(--ty)) translate(var(--slide-x), var(--slide-y));
transform-origin: var(--origin);
transition: opacity var(--speed), transform var(--speed), visibility var(--speed);
}
.cw-modal.cw-open { opacity: 1; visibility: visible; transform: translate(var(--tx), var(--ty)); }

.cw-header {
flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
padding: 10px 10px 10px 14px; background: var(--primary); color: var(--on-primary);
border-bottom: var(--border-width) solid var(--secondary);
font-size: var(--chat-font-size); font-weight: 600;
}
.cw-close {
width: 30px; height: 30px; border-radius: var(--r);
background: transparent; color: var(--on-primary); font-size: 20px;
}
.cw-close:hover { background: var(--overlay); }

.cw-title { flex-shrink: 0; margin: 0; padding: 12px 14px 0; font-size: var(--heading-font-size); line-height: 1.3; font-weight: 600; }

.cw-messages {
flex: 1; min-height: 0; overflow-y: auto; padding: 14px;
display: flex; flex-direction: column; gap: 14px;
scrollbar-width: thin; scrollbar-color: var(--secondary) transparent;
}
.cw-bubble-wrap { display: flex; flex-direction: column; gap: 4px; max-width: 88%; }
.cw-bubble-wrap.bot { align-self: flex-start; align-items: flex-start; }
.cw-bubble-wrap.user { align-self: flex-end; align-items: flex-end; }
.cw-bubble-label { font-size: calc(var(--chat-font-size) - 3px); color: var(--muted); }
.cw-bubble { padding: 9px 12px; border-radius: var(--r); font-size: var(--chat-font-size); line-height: 1.55; overflow-wrap: anywhere; }
.cw-bubble.bot { background: var(--panel); border: var(--border-width) solid var(--secondary); }
.cw-bubble.user { background: var(--primary); color: var(--on-primary); white-space: pre-wrap; }
.cw-bubble p { margin: 0 0 8px; }
.cw-bubble p:last-child { margin-bottom: 0; }
.cw-bubble a { color: var(--primary); }
.cw-bubble code { font-family: ui-monospace, Consolas, monospace; font-size: calc(var(--chat-font-size) - 1px); }
.cw-bubble pre { overflow-x: auto; padding: 10px; background: var(--code-bg); color: var(--code-text); border-radius: var(--r); }

.cw-chips { display: flex; flex-wrap: wrap; gap: 6px; flex-shrink: 0; }
.cw-chip { padding: 6px 10px; border: var(--border-width) solid var(--secondary); border-radius: var(--r); background: var(--panel); color: var(--text); font-size: calc(var(--chat-font-size) - 1.5px); }
.cw-chip:hover { border-color: var(--primary); }

.cw-typing { display: flex; gap: 4px; padding: 6px 2px; }
.cw-typing span { width: 6px; height: 6px; border-radius: 50%; background: var(--primary); animation: cw-bounce 1.2s infinite ease-in-out; }
.cw-typing span:nth-child(2) { animation-delay: .2s; }
.cw-typing span:nth-child(3) { animation-delay: .4s; }
@keyframes cw-bounce { 0%, 80%, 100% { transform: scale(.7); opacity: .35; } 40% { transform: scale(1); opacity: 1; } }

.cw-footer { flex-shrink: 0; padding: 10px; }
.cw-input-row { position: relative; padding: 12px 12px 44px; background: var(--field); border: var(--border-width) solid var(--secondary); border-radius: var(--r); }
.cw-input-row:focus-within { border-color: var(--primary); }
.cw-input { min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: var(--chat-font-size)/1.5 var(--font); }
.cw-input::placeholder { color: var(--muted); }
.cw-input-row .cw-input { display: block; width: 100%; height: 44px; padding: 0; resize: none; }
.cw-send {
position: absolute; right: 8px; bottom: 8px; width: 30px; height: 30px;
display: grid; place-items: center; border-radius: var(--r);
background: var(--primary); color: var(--on-primary);
border: var(--border-width) solid var(--secondary);
}
.cw-send svg { width: 16px; height: 16px; fill: currentColor; }
.cw-send.loading { pointer-events: none; opacity: .7; }
.cw-send.loading svg { display: none; }
.cw-send.loading::after {
content: &quot;&quot;; width: 14px; height: 14px; border-radius: 50%;
border: 2px solid var(--on-primary); border-top-color: transparent;
animation: cw-spin .6s linear infinite;
}
@keyframes cw-spin { to { transform: rotate(360deg); } }

.cw-input-group { display: flex; gap: 6px; margin-top: 8px; padding: 4px 4px 4px 10px; background: var(--field); border: var(--border-width) solid var(--secondary); border-radius: var(--r); }
.cw-input-group:focus-within { border-color: var(--primary); }
.cw-input-group .cw-input { flex: 1; width: 100%; }
.cw-ok { padding: 7px 14px; border-radius: var(--r); background: var(--primary); color: var(--on-primary); border: var(--border-width) solid var(--secondary); font-weight: 600; font-size: var(--chat-font-size); }` ));

    const win = el('div', 'cw-modal');
    shadow.appendChild(win);

    // header
    const head = el('div', 'cw-header');
    head.appendChild(el('span', '', template.botname));
    const closeBtn = el('button', 'cw-close', '×');
    closeBtn.setAttribute('aria-label', 'Close chat');
    closeBtn.onclick = () => win.classList.remove('cw-open');
    head.appendChild(closeBtn);
    win.appendChild(head);

    // permanent heading (outside the scroll area)
    win.appendChild(el('h1', 'cw-title', 'Hi, how can I help you?'));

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

    // default greeting, top left
    addBubble('bot', template.botname).bubble.textContent = 'I am ' + template.botname + ', here for assistance.';

    // composer
    const foot = el('div', 'cw-footer');
    const row = el('div', 'cw-input-row');
    const input = el('textarea', 'cw-input');
    input.rows = 2;
    input.placeholder = 'Type your message';
    const sendBtn = el('button', 'cw-send');
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M11 20V7.8l-5.6 5.6L4 12l8-8 8 8-1.4 1.4L13 7.8V20z"/></svg>';
    row.append(input, sendBtn);
    foot.appendChild(row);
    win.appendChild(foot);

    let busy = false;
    let asking = false; // stops duplicate contact prompts

    function send(text, ident) {
      if (busy || !text) return;
      busy = true;
      sendBtn.classList.add('loading');
      input.value = '';

      addBubble('user', 'You').bubble.textContent = text; // no HTML injection

      const bot = addBubble('bot', template.botname);
      const dots = el('div', 'cw-typing');
      dots.append(el('span'), el('span'), el('span'));
      bot.bubble.appendChild(dots);
      msgs.scrollTop = msgs.scrollHeight;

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
      if (!text || asking) return;

      const ident = localStorage.getItem('u_num');
      if (ident) return send(text, ident);

      // ask for contact once, then send the pending message
      asking = true;
      const ask = addBubble('bot', template.botname);
      ask.bubble.textContent = 'Please provide your contact information to start the conversation';
      const group = el('div', 'cw-input-group');
      const phone = el('input', 'cw-input');
      phone.type = 'tel';
      phone.placeholder = 'Your contact number';
      const join = el('button', 'cw-ok', 'Join');
      join.onclick = () => {
        const num = phone.value.trim();
        if (!num) return;
        localStorage.setItem('u_num', num);
        asking = false;
        group.remove();
        send(input.value.trim() || text, num);
      };
      phone.addEventListener('keydown', (e) => { if (e.key === 'Enter') join.click(); });
      group.append(phone, join);
      ask.bubble.appendChild(group);
      msgs.scrollTop = msgs.scrollHeight;
    };

    // Enter sends, Shift+Enter adds a new line
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendBtn.click();
      }
    });

    // demo chips (load from an endpoint later): key = text sent, value = label
    const demoChips = {
      'My internet is not working': 'No internet',
      'I forgot my password': 'Reset password',
      'My printer is not printing': 'Printer issue',
      'My computer is running slow': 'Slow PC',
    };
    input.id = 'cw-textarea';
    const chips = el('div', 'cw-chips');
    chips.append(
      ...Object.entries(demoChips).map(([key, label]) => {
        const chip = el('button', 'cw-chip', label);
        chip.type = 'button';
        chip.dataset.key = key;
        chip.onclick = () => {
          shadow.getElementById('cw-textarea').value = chip.dataset.key;
          sendBtn.click();
        };
        return chip;
      })
    );
    msgs.firstElementChild.after(chips); // right below the greeting

    // open button
    const openBtn = el('button', 'cw-trigger');
    openBtn.setAttribute('aria-label', 'Open chat');
    openBtn.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 2.7 1.4 5.1 3.6 6.7-.1.8-.5 2.1-1.5 3.1 0 0 2.4-.3 4.3-1.6 1.1.3 2.3.5 3.6.5 5.5 0 10-3.9 10-8.7S17.5 3 12 3z"/></svg>';
    openBtn.onclick = () => win.classList.toggle('cw-open');
    shadow.appendChild(openBtn);
  }
})();