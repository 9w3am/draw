/* 우리 부품: 드롭다운, 색 고르기, 확인 창, 말풍선. 브라우저 기본 모양을 쓰지 않는다. */
'use strict';
(function () {
  const h = (tag, p, ...kids) => {
    const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
    for (const k in p || {}) { const v = p[k]; if (k.startsWith('aria-') && v != null) { e.setAttribute(k, v); continue; } if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  /* 떠 있는 상자: 화면 밖으로 안 나가게 놓고, 바깥을 누르면 닫힌다 */
  let openPop = null;
  function pop(anchor, body, cls = '') {
    if (openPop) { const same = openPop.a === anchor; openPop.close(); if (same) return null; }
    const host = anchor.closest('dialog') || document.body, el = h('div.pop' + cls, {}, body); host.append(el); const r = anchor.getBoundingClientRect(), z = el.getBoundingClientRect(), below = innerHeight - r.bottom > z.height + 14 || r.top < z.height + 14;
    el.style.left = clamp(r.left, 8, Math.max(8, innerWidth - z.width - 8)) + 'px'; el.style.top = clamp(below ? r.bottom + 6 : r.top - z.height - 6, 8, Math.max(8, innerHeight - z.height - 8)) + 'px';
    const out = e => { if (!el.contains(e.target) && !anchor.contains(e.target)) o.close(); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); o.close(); anchor.focus(); } };
    const o = { a: anchor, el, close() { el.remove(); removeEventListener('pointerdown', out, true); removeEventListener('keydown', key, true); anchor.setAttribute('aria-expanded', 'false'); if (openPop === o) openPop = null; } }; anchor.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', out, true); addEventListener('keydown', key, true); return openPop = o;
  }
  /* 드롭다운 */
  function drop(items, val, on, label) {
    const find = v => items.find(i => String(i[0]) === String(v)) || items[0], txt = h('span', {}, find(val)[1]), b = h('button.drop', { type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': label }, txt, h('i.chev'));
    const set = v => { val = v; txt.textContent = find(v)[1]; };
    const show = () => {
      let i = Math.max(0, items.indexOf(find(val))); const L = items.map(([v, l], k) => h('button.di', { type: 'button', role: 'option', 'aria-selected': k === i, onclick: () => { set(v); p.close(); b.focus(); on(v); } }, l)), p = pop(b, h('div', { role: 'listbox' }, L), '.dlist'); if (!p) return; p.el.style.minWidth = b.offsetWidth + 'px'; L[i].focus({ preventScroll: true }); L[i].scrollIntoView({ block: 'nearest' });
      p.el.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L[i].focus(); } });
    };
    b.addEventListener('click', show); b.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); show(); } }); Object.defineProperty(b, 'value', { get: () => val, set }); return b;
  }
  /* 색 */
  const toHsv = (c, old = 0) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); let H = !d ? old / 60 : M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d; return [(H * 60 + 360) % 360, M ? d / M : 0, M]; };
  const toHex = ([H, s, v]) => { const f = n => { const k = (n + H / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); };
  function picker(anchor, color, on, recent = []) {
    let hsv = toHsv(color); const dot = h('i'), sv = h('div.sv', {}, dot), hd = h('i'), hue = h('div.huebar', { role: 'slider', tabIndex: 0, 'aria-label': '색상' }, hd), hex = h('input', { type: 'text', maxLength: 7, spellcheck: false, 'aria-label': '색 번호' }), now = h('span.nowc');
    const draw = quiet => { const c = toHex(hsv); sv.style.setProperty('--h', `hsl(${hsv[0]} 100% 50%)`); dot.style.left = hsv[1] * 100 + '%'; dot.style.top = (1 - hsv[2]) * 100 + '%'; hd.style.left = hsv[0] / 360 * 100 + '%'; now.style.background = c; if (document.activeElement !== hex) hex.value = c; if (!quiet) on(c); };
    const track = (el, f) => { const go = e => { const r = el.getBoundingClientRect(); f(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)); draw(); }; el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (_) { } go(e); }); el.addEventListener('pointermove', e => { if (e.buttons) go(e); }); };
    track(sv, (x, y) => { hsv[1] = x; hsv[2] = 1 - y; }); track(hue, x => { hsv[0] = Math.min(359.9, x * 360); }); hue.addEventListener('keydown', e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); hsv[0] = (hsv[0] + d + 360) % 360; draw(); } });
    hex.addEventListener('input', () => { let v = hex.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { hsv = toHsv(v.toLowerCase(), hsv[0]); draw(); } });
    const p = pop(anchor, h('div.pick', {}, sv, hue, h('div.prow', {}, now, hex), recent.length ? h('div.sw', {}, recent.map(c => h('button', { type: 'button', style: 'background:' + c, 'aria-label': '색 ' + c, onclick: () => { hsv = toHsv(c, hsv[0]); draw(); } }))) : null)); if (p) draw(true); return p;
  }
  /* 확인 창 */
  const sure = (msg, yes = '네', no = '아니요') => new Promise(ok => { let r = false; const d = h('dialog.sure', { onclose: () => { d.remove(); ok(r); }, onclick: e => { if (e.target === d) d.close(); } }, h('p', {}, msg), h('div.row', {}, h('button.btn', { type: 'button', onclick: () => d.close() }, no), h('button.btn.main', { type: 'button', onclick: () => { r = true; d.close(); } }, yes))); document.body.append(d); d.showModal(); });
  const copyBox = text => { const i = h('input', { type: 'text', value: text, readOnly: true }), d = h('dialog.sure', { onclose: () => d.remove() }, h('p', {}, '아래 주소를 복사하세요'), i, h('div.row', {}, h('button.btn.main', { type: 'button', onclick: () => d.close() }, '닫기'))); document.body.append(d); d.showModal(); i.select(); };
  /* 말풍선: title을 가로채서 우리 모양으로 보여 준다 */
  let tip, tt; const hide = () => { clearTimeout(tt); if (tip) { tip.remove(); tip = null; } };
  addEventListener('pointerover', e => { if (e.pointerType === 'touch' || !e.target.closest) return; const a = e.target.closest('[title],[data-tip]'); if (a && a.title) { a.dataset.tip = a.title; a.removeAttribute('title'); } hide(); if (!a || !a.dataset.tip || e.buttons) return; tt = setTimeout(() => { if (!a.isConnected) return; tip = h('div.tip', {}, a.dataset.tip); (a.closest('dialog') || document.body).append(tip); const r = a.getBoundingClientRect(), z = tip.getBoundingClientRect(); tip.style.left = clamp(r.left + r.width / 2 - z.width / 2, 6, innerWidth - z.width - 6) + 'px'; tip.style.top = (r.bottom + z.height + 12 < innerHeight ? r.bottom + 7 : r.top - z.height - 7) + 'px'; }, 380); });
  addEventListener('pointerdown', hide, true); addEventListener('keydown', hide, true); addEventListener('scroll', hide, true);
  window.h = h; window.Kit = { pop, drop, picker, sure, copyBox };
})();
