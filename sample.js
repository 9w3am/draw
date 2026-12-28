/* 견본 고르기: 후보를 나란히 보고, 옆 종이에 직접 그어 본 뒤 고른다. 고르면 바로 저장된다. */
'use strict';
(function () {
  const { Stroke, stamp, mk } = Brush, get = (k, d) => { try { return JSON.parse(localStorage.getItem('draw.' + k)) ?? d; } catch (_) { return d; } }, set = (k, v) => localStorage.setItem('draw.' + k, JSON.stringify(v));
  let tt; const toast = m => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1600); };
  /* 같은 동작을 모든 펜으로: 선, 지그재그, 문질러 칠하기, 손글씨, 휙휙 긋기 */
  function sheet(b0) {
    const k = 2, W = 520 * k, H = 190 * k, c = mk(W, H), g = c.getContext('2d'), buf = mk(W, H), big = b0.size > 30, z = Math.min(b0.size, 34) * k * (big ? .72 : .8), b = Object.assign({}, b0, { size: Math.max(2.4, z), stab: 0, taper: 0, tone: Math.sign(b0.tone) * Math.min(16, Math.abs(b0.tone) * 1.3) });
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); let seed = 3;
    const run = (n, f, col = '#000000') => { buf.getContext('2d').clearRect(0, 0, W, H); const s = new Stroke(b, col, buf, c, { seed: seed++ }); for (let i = 0; i <= n; i++) { const [x, y, p] = f(i / n); s.add(x * k, y * k, p, 0, 0, .8); } s.end(); stamp(g, s, {}); };
    const bow = t => Math.sin(Math.PI * t), P = Math.PI, zig = (t, n) => { const u = t * n % 2; return u < 1 ? u : 2 - u; };
    if (b.mode === 'mix') { run(20, t => [30 + 200 * t, 52, .9], '#d9b23c'); }
    run(46, t => [20 + 215 * t, 32 + 8 * Math.sin(t * 5), .04 + .96 * bow(t)]);
    run(110, t => [262 + 92 * t, 14 + 44 * zig(t, 10), .25 + .55 * bow(t)]);
    run(200, t => [382 + 112 * t, 12 + 52 * zig(t, 26), .35 + .6 * t]);
    // 손글씨: 고리 모양을 이어 쓴다
    run(150, t => [26 + 180 * t + 17 * Math.sin(t * 6 * 2 * P), 132 - 27 * Math.cos(t * 6 * 2 * P) * (.65 + .35 * Math.sin(t * 9)), .3 + .5 * Math.abs(Math.sin(t * 6 * P))]);
    // 머리카락처럼 휙휙
    for (let i = 0; i < 8; i++) run(18, t => [250 + i * 17 + 34 * t * t, 96 + 78 * t, Math.pow(1 - t, .8) * (.45 + .55 * ((i * 5) % 8) / 8) + .02]);
    // 겹쳐 칠하기
    for (let i = 0; i < 3; i++) run(26, t => [412 + 86 * t, 106 + i * 24 + 5 * Math.sin(t * 4), [.35, .65, 1][i]], b.mode === 'mix' ? '#a8323c' : '#000000');
    return c;
  }
  let cat = '펜', S, cur, pad;
  const picks = () => Object.assign({}, PICK0, get('picks', {})), wrap = document.getElementById('wrap'), btn = (t, on, main) => h('button.btn' + (main ? '.main' : ''), { type: 'button', onclick: on }, t);
  function use(c) { cur = c; S.brush = Object.assign({}, c.b); if (pad.name) { pad.name.textContent = c.name; pad.size.value = c.b.size; pad.size.style.setProperty('--v', Math.min(100, c.b.size) + '%'); } document.querySelectorAll('.card').forEach(e => e.classList.toggle('try', e.dataset.k === cat + c.k)); }
  function cards() { return CAND[cat].map(c => { const on = picks()[cat] === c.k, e = h('div.card', { role: 'button', tabIndex: 0, 'data-k': cat + c.k, onclick: () => use(c), onkeydown: x => { if (x.key === 'Enter' && x.target === e) use(c); } }, c.cv || (c.cv = sheet(c.b)), h('div.ct', {}, h('b', {}, c.name), btn(on ? '골랐어요' : '이걸로', x => { x.stopPropagation(); const p = picks(); p[cat] = c.k; set('picks', p); toast(`${cat}: ${c.name}`); draw(); use(c); }, on)), h('p', {}, c.note)); return e; }); }
  function mkPad() {
    const disp = h('canvas'), area = h('div.area', { 'data-tool': 'x' }, disp); pad = h('div.pad', {}, h('h2', {}, '여기에 그어 보세요: ', null), h('div.paper', {}, area)); pad.name = h('span'); pad.querySelector('h2').append(pad.name); pad.size = h('input', { type: 'range', min: 1, max: 100, 'aria-label': '굵기' });
    pad.append(h('label.rng', {}, h('span', {}, '굵기'), h('output'), pad.size), h('div.row', {}, h('span.row', {}, ['#000000', '#d23b32', '#3f7fc4', '#f6cf4b', '#e3a98f'].map(c => h('button', { type: 'button', 'aria-label': '색 ' + c, style: `width:30px;height:30px;border-radius:50%;background:${c}`, onclick: () => { S.color = c; } }))), h('span.row', {}, btn('되돌리기', () => S.undo()), btn('다 지우기', () => S.clearLayer()))));
    pad.size.addEventListener('input', () => { S.brush.size = +pad.size.value; pad.size.style.setProperty('--v', pad.size.value + '%'); }); S = new Studio(area, disp); const p = get('pen', {}); for (const k of ['curve', 'range']) if (p[k]) S[k] = p[k]; S.locked = false; new ResizeObserver(() => { S.refill(); S.locked = false; }).observe(area);
  }
  function draw() {
    const head = h('header.sh', {}, h('h1', {}, '펜 고르기'), h('a.btn.main', { href: 'index.html' }, '고른 대로 그리러 가기'));
    if (!pad) mkPad(); wrap.replaceChildren(head, h('div.cols', {}, h('div', {}, h('div.cat', {}, Object.keys(CAND).map(k => h('button.btn' + (k === cat ? '.main' : ''), { type: 'button', onclick: () => { cat = k; draw(); use(CAND[k].find(c => c.k === picks()[k]) || CAND[k][0]); } }, k + (picks()[k] ? ' ✓' : '')))), h('div.cards', {}, cards())), pad)); if (!cur) use(CAND[cat][0]);
  }
  draw();
})();
