// Runs inside the Antigravity window: two small ring gauges with the Gemini limits next to the model name, and a card on hover.
(() => {
  if (window.__agyUsage) return; window.__agyUsage = true;
  const EVERY = 60000, STALE = 600000, TURN = 2 * Math.PI * 7;
  const s = { limits: null, at: 0, busy: false }, seen = {};
  const NAME = { '5h': ['5h', '5-hour limit'], weekly: ['wk', 'Weekly limit'] };
  // Colour pairs: plenty left (5-hour blue-cyan, weekly violet-pink), getting low (amber), nearly out (coral).
  const COLOUR = { '5h': ['#4f8dff', '#38e1d6'], weekly: ['#8b7bff', '#f08bd8'], low: ['#ff9d42', '#ffd666'], out: ['#ff4d6d', '#ff9770'] };
  const colour = l => l.left <= .05 ? COLOUR.out : l.left <= .2 ? COLOUR.low : COLOUR[l.w] || COLOUR['5h'];

  const css = new CSSStyleSheet();
  css.replaceSync(`
.agy-usage{display:inline-flex;align-items:center;gap:10px;margin-left:4px;padding:0 9px;height:26px;border-radius:99px;font-size:12px;font-weight:500;line-height:1;white-space:nowrap;
  cursor:pointer;user-select:none;flex-shrink:0;font-variant-numeric:tabular-nums;transition:background .25s,opacity .4s;animation:agyu-in .5s cubic-bezier(.2,.9,.3,1.2)}
.agy-usage:hover{background:color-mix(in srgb,currentColor 9%,transparent)}
.agy-usage[data-old]{opacity:.4}
.agyu-g{display:inline-flex;align-items:center;gap:5px;--a:#4f8dff;--b:#38e1d6}
.agyu-g small{font-size:11px;font-weight:400;opacity:.55}
.agyu-g svg{width:17px;height:17px;transform:rotate(-90deg);overflow:visible;transition:transform .5s cubic-bezier(.3,1.4,.5,1)}
.agy-usage:hover .agyu-g svg{transform:rotate(-90deg) scale(1.12)}
.agyu-g circle{fill:none;stroke-width:2.6}
.agyu-g .t{stroke:currentColor;opacity:.13}
.agyu-g .v{stroke-linecap:round;stroke-dasharray:${TURN};stroke-dashoffset:${TURN};transition:stroke-dashoffset 1.1s cubic-bezier(.22,1,.36,1);filter:drop-shadow(0 0 2.5px color-mix(in srgb,var(--a) 55%,transparent))}
.agyu-g stop{transition:stop-color .8s}
.agyu-g stop:first-child{stop-color:var(--a)}.agyu-g stop:last-child{stop-color:var(--b)}
.agyu-g[data-low] .n{background:linear-gradient(90deg,var(--a),var(--b));-webkit-background-clip:text;color:transparent}
.agyu-g[data-out] .v{animation:agyu-breathe 2.4s ease-in-out infinite}
.agyu-g[data-out] .t{stroke:var(--a);opacity:.35}
.agy-usage[data-busy] .agyu-g svg{animation:agyu-spin .8s cubic-bezier(.5,.1,.3,1)}
.agy-usage[data-tight] small{display:none}.agy-usage[data-tight]{gap:7px;padding:0 5px}
.agyu-card{position:fixed;z-index:2147483000;width:268px;padding:14px 15px 12px;border-radius:14px;box-sizing:border-box;pointer-events:none;font-size:12px;line-height:1.35;color:var(--agyu-fg);
  background:color-mix(in srgb,var(--agyu-bg) 88%,transparent);backdrop-filter:blur(18px) saturate(1.4);border:1px solid color-mix(in srgb,var(--agyu-fg) 11%,transparent);box-shadow:0 14px 40px #0008;
  opacity:0;transform:translateY(7px) scale(.97);transform-origin:20% 100%;transition:opacity .16s,transform .28s cubic-bezier(.2,1.1,.3,1)}
.agyu-card[data-on]{opacity:1;transform:none}
.agyu-card h4{margin:0 0 11px;font-size:12.5px;font-weight:600;display:flex;justify-content:space-between;align-items:baseline}
.agyu-card h4 span,.agyu-r div span{opacity:.55;font-weight:400;font-size:11px}
.agyu-r{margin-bottom:12px}.agyu-r>div{display:flex;justify-content:space-between;align-items:baseline}
.agyu-r b{font-size:14px;font-weight:600;background:linear-gradient(90deg,var(--a),var(--b));-webkit-background-clip:text;color:transparent;font-variant-numeric:tabular-nums}
.agyu-r i{display:block;height:5px;margin:6px 0 5px;border-radius:9px;background:color-mix(in srgb,var(--agyu-fg) 11%,transparent);overflow:hidden}
.agyu-r i::after{content:'';display:block;height:100%;width:var(--w);border-radius:9px;background:linear-gradient(90deg,var(--a),var(--b));transform:scaleX(0);transform-origin:0 0;transition:transform .8s .06s cubic-bezier(.22,1,.36,1)}
.agyu-card[data-on] .agyu-r i::after{transform:none}
.agyu-r p{margin:0;opacity:.62;font-size:11px}
@keyframes agyu-in{from{opacity:0;transform:translateX(-6px)}}
@keyframes agyu-spin{to{transform:rotate(270deg)}}
@keyframes agyu-breathe{50%{opacity:.4}}
@media (prefers-reduced-motion:reduce){.agy-usage,.agy-usage *,.agyu-card,.agyu-card *,.agyu-r i::after{animation:none!important;transition:none!important}}`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];

  async function load() {
    if (s.busy) return; s.busy = true;
    try {
      const r = await fetch('/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary', {
        method: 'POST', body: '{}', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': window.__APP_CONFIG__?.csrfToken || localStorage.getItem('agy_session_csrf_token') || '' } });
      if (!r.ok) throw r.status;
      const groups = (await r.json()).response?.groups || [];
      s.limits = groups.flatMap(g => g.buckets || []).filter(b => /^gemini-/.test(b.bucketId || '') && !b.disabled)
        .map(b => ({ w: b.window, left: b.remainingFraction ?? 0, reset: Date.parse(b.resetTime) }))   // an empty limit arrives with the number left out
        .sort((a, b) => (a.w === '5h' ? 0 : 1) - (b.w === '5h' ? 0 : 1));
      s.at = Date.now();
    } catch { /* keep the last numbers; they fade after 10 minutes */ }
    s.busy = false; draw(); if (card.dataset.on !== undefined) fillCard();
  }

  const until = t => {
    let m = Math.max(1, Math.round((t - Date.now()) / 60000)); if (!isFinite(m)) return '';
    const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); m %= 60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };
  const pct = f => f > 0 && f < .01 ? '<1%' : Math.floor(f * 100 + 1e-6) + '%';
  const tag = (name, cls, text) => { const e = document.createElement(name); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = (name, at, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
  const paint = (e, l) => { const [a, b] = colour(l); e.style.setProperty('--a', a); e.style.setProperty('--b', b); };

  let ids = 0;
  function gauge(l) {
    const g = tag('span', 'agyu-g'), id = 'agyu' + ++ids, ring = { cx: 9, cy: 9, r: 7 }; g.dataset.w = l.w;
    g.append(svg('svg', { viewBox: '0 0 18 18' }, svg('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, svg('stop', { offset: 0 }), svg('stop', { offset: 1 })),
      svg('circle', { ...ring, class: 't' }), svg('circle', { ...ring, class: 'v', stroke: `url(#${id})` })), tag('span', 'n', pct(seen[l.w] ?? 0)), tag('small', '', (NAME[l.w] || [l.w])[0]));
    return g;
  }
  function count(n, from, to) {                               // the number runs along with the ring
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches || from === to, t0 = performance.now(), run = n.agyRun = {};
    const step = now => { if (n.agyRun !== run) return; const k = still ? 1 : Math.min(1, (now - t0) / 1000), e = 1 - (1 - k) ** 4; n.textContent = pct(k === 1 ? to : from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    step(t0);
  }

  function fill(el) {
    el.toggleAttribute('data-old', Date.now() - s.at > STALE);
    const kinds = s.limits.map(l => l.w).join(), key = JSON.stringify(s.limits.map(l => l.left));
    if (el.dataset.key === key) return;
    if (el.dataset.kinds !== kinds) { el.replaceChildren(...s.limits.map(gauge)); el.dataset.kinds = kinds; el.offsetWidth; }
    const first = !el.dataset.key; el.dataset.key = key;
    s.limits.forEach((l, i) => {
      const g = el.children[i]; paint(g, l); g.toggleAttribute('data-low', l.left <= .2); g.toggleAttribute('data-out', l.left <= .05);
      const v = g.querySelector('.v'), from = Number(g.dataset.left ?? seen[l.w] ?? 0);
      if (first && seen[l.w] != null) { v.style.transition = 'none'; }      // switching conversations: no replay from zero
      v.style.strokeDashoffset = TURN * (1 - l.left); v.style.visibility = l.left > 0 ? '' : 'hidden';
      if (v.style.transition) { v.getBoundingClientRect(); v.style.transition = ''; }
      count(g.querySelector('.n'), from, l.left); g.dataset.left = l.left;
    });
    el.setAttribute('aria-label', 'Gemini usage left: ' + s.limits.map(l => `${(NAME[l.w] || [0, l.w])[1]} ${pct(l.left)}`).join(', '));
  }

  const card = tag('div', 'agyu-card');
  function fillCard() {
    const head = tag('h4', '', 'Gemini usage left'), ago = Math.floor((Date.now() - s.at) / 60000);
    head.append(tag('span', '', ago < 1 ? 'just now' : `${ago} min ago`));
    card.replaceChildren(head, ...s.limits.map(l => {
      const r = tag('div', 'agyu-r'), top = tag('div'), bar = tag('i'); paint(r, l); bar.style.setProperty('--w', Math.max(l.left * 100, l.left > 0 ? 2 : 0) + '%');
      top.append(tag('span', '', (NAME[l.w] || [0, l.w])[1]), tag('b', '', pct(l.left)));
      r.append(top, bar, tag('p', '', until(l.reset) ? (l.left <= 0 ? 'Back in ' : 'Resets in ') + until(l.reset) : '')); return r;
    }));
    card.lastChild.style.marginBottom = '0';
  }
  function show(el) {
    const c = getComputedStyle(document.body), lum = (c.color.match(/[\d.]+/g) || [255]).slice(0, 3).reduce((a, b) => a + +b, 0);
    const light = c.color.startsWith('rgb') ? lum < 380 : matchMedia('(prefers-color-scheme:light)').matches;
    card.style.setProperty('--agyu-bg', light ? '#ffffff' : '#1a1a22'); card.style.setProperty('--agyu-fg', light ? '#1b1b22' : '#f2f2f7'); card.style.fontFamily = c.fontFamily;
    fillCard(); document.body.append(card);
    const r = el.getBoundingClientRect(), h = card.offsetHeight;
    card.style.left = Math.max(8, Math.min(innerWidth - 276, r.left - 10)) + 'px'; card.style.top = (r.top - h - 10 > 4 ? r.top - h - 10 : r.bottom + 10) + 'px';
    card.offsetWidth; card.dataset.on = '';
  }
  const hide = () => { delete card.dataset.on; };

  function draw() {
    if (!s.limits) return;
    for (const b of document.querySelectorAll('[data-testid="model-selector-trigger"]')) {
      const row = b.closest('.no-focus-agent-input')?.parentElement; if (!row) continue;
      let el = row.querySelector(':scope > .agy-usage');
      if (!s.limits.length) { el?.remove(); continue; }
      if (!el) {
        el = tag('span', 'agy-usage'); const me = el;
        el.addEventListener('click', () => { me.dataset.busy = ''; setTimeout(() => delete me.dataset.busy, 820); load(); });
        el.addEventListener('mouseenter', () => show(me)); el.addEventListener('mouseleave', hide); row.append(el);
      }
      fill(el);
      const form = row.closest('form') || row.parentElement.parentElement; el.toggleAttribute('data-tight', form.clientWidth < 520);
    }
    for (const l of s.limits) seen[l.w] = l.left;
    if (card.dataset.on !== undefined && !document.querySelector('.agy-usage:hover')) hide();
  }

  let t = 0;
  new MutationObserver(ms => { if (!t && ms.some(m => !card.contains(m.target) && !m.target.closest?.('.agy-usage'))) t = setTimeout(() => { t = 0; draw(); }, 100); }).observe(document.documentElement, { childList: true, subtree: true });
  const tick = () => { if (!document.hidden && Date.now() - s.at > EVERY - 1000) load(); else draw(); };
  setInterval(tick, 15000); document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick); window.addEventListener('resize', draw);
  load();
})();
