/* 그리는 화면.
   기본은 캐릭터 이름, 참고 그림, 종이, 도구 몇 개뿐. '도구 더 보기'를 누르면 브러시·색·검색·효과 패널이 나온다. */
'use strict';
(function () {
  const { h } = window, { drop, picker, sure, copyBox } = Kit;
  const icon = n => h('span.i', { html: `<svg viewBox="0 0 256 256" aria-hidden="true">${ICON[n] || ''}</svg>` });
  const ib = (n, label, on) => h('button.ib', { type: 'button', title: label, 'aria-label': label, onclick: on }, icon(n));
  let tt; const toast = (m, ms = 1700) => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); };
  const { store } = Data, { clamp, mk } = Brush, root = () => document.getElementById('studio');
  const mmss = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`, small = () => matchMedia('(max-width:820px) and (min-height:521px),(orientation:portrait) and (max-width:1100px)').matches, tiny = () => matchMedia('(orientation:landscape) and (max-height:520px)').matches;
  const loadImg = src => new Promise((ok, no) => { if (/pinimg\.com/.test(src)) { const j = new Image(); j.onload = () => { j.noCors = true; ok(j); }; j.onerror = () => no(Error('img')); j.src = src; return; } const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { const plain = () => { const j = new Image(); j.onload = () => { j.noCors = true; ok(j); }; j.onerror = () => no(Error('img')); j.src = src; }; if (!/^https?:/.test(src)) return plain(); const k = new Image(); k.crossOrigin = 'anonymous'; k.onload = () => ok(k); k.onerror = plain; k.src = src + (src.includes('?') ? '&' : '?') + 'c=1'; }; i.src = src; });

  let S, ui, req, cb, timer, brushes, cur, group = '연필', kind = {};
  const DEF = Object.fromEntries([...Brush.BRUSHES, ...Object.values(window.CAND || {}).flat().map(c => c.b)].map(b => [b.id, b]));
  const TOOLS = [['연필', 'pencil-simple', 'N'], ['펜', 'pen-nib', 'P'], ['물감', 'paint-brush', 'B'], ['에어브러시', 'spray-bottle', 'A'], ['꾸미기', 'sparkle', 'K'], ['문지르기', 'hand-pointing', 'J'], ['지우개', 'eraser', 'E'], null,
    ['채우기', 'paint-bucket', 'G', 'fill'], ['스포이트', 'eyedropper', 'I', 'pick'], ['고르기', 'lasso', 'M', 'lasso'], ['도형', 'shapes', 'U', 'line'], ['그러데이션', 'gradient', 'R', 'grad'], ['이동', 'hand', 'H', 'pan']];
  const KINDS = { 고르기: [['lasso', '올가미', 'lasso'], ['rectsel', '네모로 고르기', 'selection']], 도형: [['line', '직선', 'line-segment'], ['rect', '네모', 'rectangle'], ['oval', '동그라미', 'circle']], 그러데이션: [['line', '곧게', 'gradient'], ['circle', '둥글게', 'circle-half']] };
  const TIP = { 채우기: '선으로 둘러싸인 곳을 누르면 색이 채워져요.', 스포이트: '종이나 참고 그림을 누르면 그 색을 가져와요.', 고르기: '둘러싼 뒤 안쪽을 끌면 옮겨져요.', 도형: '지금 고른 펜으로 그려져요. 시프트를 누르면 반듯해져요.', 그러데이션: '끌어온 방향으로 색이 옅어져요.', 이동: '종이를 끌어서 옮겨요. 휠로 확대해요.' };

  const picks = () => Object.assign({}, window.PICK0, store.get('picks', {}));
  function loadBrushes() { const mod = store.get('brushMod2', {}); brushes = [...Brush.BRUSHES.map(b => Object.assign({}, b, mod[b.id])), ...Object.entries(window.CAND || {}).flatMap(([g, L]) => L.filter(c => picks()[g] === c.k).map(c => Object.assign({}, c.b, mod[c.b.id]))), ...store.get('brushMine', []).map(b => Object.assign({}, Brush.BASE, b, { group: DEF[b.from] ? DEF[b.from].group : '펜' }))]; }
  function saveBrush(b) { if (b.mine) return store.set('brushMine', brushes.filter(x => x.mine)); const mod = store.get('brushMod2', {}), d = {}; for (const k in b) if (b[k] !== DEF[b.id][k]) d[k] = b[k]; mod[b.id] = d; store.set('brushMod2', mod); }

  /* ================= 뼈대 ================= */
  function build() {
    loadBrushes(); ui = {}; const disp = h('canvas');
    ui.cursor = h('div.cursor'); ui.area = h('div.area', {}, disp, ui.cursor); ui.cover = h('div.cover', { hidden: true }); ui.selbar = h('div.selbar', { hidden: true });
    ui.time = h('button.time', { type: 'button', title: '누르면 멈춰요', onclick: () => pause() }); ui.plus = h('button.btn.sm', { type: 'button', hidden: true, onclick: () => { timer.left += 30; timer.plus = true; ui.plus.hidden = true; } }, '+30초'); ui.bar = h('i', { hidden: true });
    ui.undo = ib('arrow-u-up-left', '되돌리기 (컨트롤+Z)', () => S.undo()); ui.redo = ib('arrow-u-up-right', '다시 하기 (컨트롤+Y)', () => S.redo());
    ui.sym = drop([['none', '대칭 없음'], ['x', '좌우 대칭'], ['y', '위아래 대칭'], ['xy', '네 쪽 대칭'], ['r3', '3방향'], ['r5', '5방향'], ['r6', '6방향'], ['r8', '8방향'], ['r12', '12방향']], 'none', v => { S.sym = v; S.dirty = true; }, '대칭 자');
    const tx = (n, l, on, cls = '') => h('button.tx' + cls, { type: 'button', title: l, onclick: on }, icon(n), h('span', {}, l));
    ui.top = h('header.bar', {}, tx('caret-left', '간단하게', () => setPro(false), '.back'), h('span.grp', {}, ui.undo, ui.redo, ib('trash', '다 지우기', () => { S.commitSel(); S.clearLayer(); })), h('span.grp.view', {}, ib('flip-horizontal', '좌우 뒤집어 보기', () => S.flip()), ib('arrow-counter-clockwise', '왼쪽으로 돌려 보기', () => S.rotate(-Math.PI / 12)), ib('arrow-clockwise', '오른쪽으로 돌려 보기', () => S.rotate(Math.PI / 12)), ib('corners-out', '화면에 맞추기 (0)', () => S.fit())),
      ui.sym, tx('magic-wand', '효과', () => toggle('fx')), tx('magnifying-glass', '그림 검색', () => toggle('search')), h('span.sp'), h('span.clock', {}, ui.ask2 = h('span.ask2', {}, h('span.at'))), h('span.sp'),
      tx('layout', '화면 설정', e => menu(e.currentTarget)), ui.acts2 = h('span.acts'));
    ui.acts = h('span.acts', {}, h('button.btn', { type: 'button', onclick: () => skip() }, '넘기기'), h('button.btn.main', { type: 'button', onclick: () => send() }, '보내기'));
    /* 기본 화면: 종이 위에 떠 있는 것은 셋뿐. 참고 그림, 오른쪽 위 시간과 보내기, 아래 도구 줄 (그리고 왼쪽 아래 작은 메뉴) */
    ui.names = h('div.names', {}, ui.ask = h('h1'), ui.who = h('p')); ui.head = h('div.fl.shead', {}, h('span.clock', {}, ui.plus, ui.time)); ui.clock = ui.head.lastChild; ui.sbar = h('div.fl.sbar'); ui.way = h('div.fl.way', { hidden: true });
    ui.vbtn = ib('columns', '나란히 보기', () => setView()); ui.stop = h('div.fl.smenu', {}, ib('magnifying-glass', '그림 검색', () => toggle('search')), ui.vbtn, ib('images-square', '그린 그림', () => { location.hash = '#album'; }), ib('smiley', '캐릭터 찾기', () => { location.hash = '#find'; }), ib('sliders-horizontal', '설정', e => settingsPop(e.currentTarget)));
    ui.mbtn = ib('list', '메뉴', e => mobileMenu(e.currentTarget)); ui.head.prepend(h('span.hm', {}, ui.mbtn, ib('magnifying-glass', '그림 검색', () => toggle('search', true))));
    ui.tools = h('nav.tools', { 'aria-label': '도구' }, TOOLS.map(t => t ? h('button.tool', { type: 'button', title: `${t[0]} (${t[2]})`, onclick: () => { const was = group === t[0]; tool(t[0]); if (small()) sheet(was || !ui.sheet ? 'brush' : ui.sheet && null); } }, icon(t[1]), h('span', {}, t[0])) : h('i.sep')));
    ui.mob = h('nav.mob', {}, [['brush', '브러시', 'paint-brush'], ['color', '색', 'circle-half'], ['search', '검색', 'magnifying-glass'], ['fx', '효과', 'magic-wand']].map(([k, l, i]) => h('button.tool', { type: 'button', onclick: () => sheet(ui.sheet === k ? null : k) }, icon(i), h('span', {}, l))));
    ui.L = h('div.dock.l'); ui.R = h('div.dock.r'); ui.float = h('div.floats'); ui.work = h('div.work', {}, ui.tools, ui.L, h('div.paper', {}, ui.area, ui.selbar, ui.cover), ui.R, ui.float);
    ui.draw = h('div.studio', {}, ui.stop, ui.top, ui.bar, ui.head, ui.work, ui.sbar, ui.way, ui.mob); root().append(ui.draw);
    S = new Studio(ui.area, disp); const p = store.get('pen', {}); ['curve', 'range', 'mousePressure', 'finger', 'quick', 'auto', 'heard', 'penSeen'].forEach(k => { if (p[k] != null) S[k] = p[k]; });
    S.on = { color: c => setColor(c), hist: () => { ui.undo.disabled = !S.hist.length; ui.redo.disabled = !S.redoS.length; }, msg: toast, panels: () => ui.draw.classList.toggle('nopanel'), view: () => cursor(), hover: e => cursor(e), pressure: v => { if (v != null && ui.live) ui.live.style.height = v * 100 + '%'; }, learn: () => savePen(), inlog: g => store.set('penlog', g), as: (k, p) => { if (ui.as && ui.as.isConnected) ui.as.say(k, p); }, draw: () => { ui.used = true; ui.draw.classList.add('inking'); if (timer && timer.wait) { timer.wait = false; timer.last = performance.now(); } }, sel: selbar, fxoff: () => fxPick(null) };
    panes(); cardDrag(); setView(view); setColor(store.get('color', '#000000')); tool('펜'); simpleBar(); keys(); applyUi();
    for (const n of ['pointerup', 'pointercancel']) ui.area.addEventListener(n, () => ui.draw.classList.remove('inking')); ui.area.addEventListener('pointerup', () => { if (ui.used) { ui.used = false; recent(); } }); ui.area.addEventListener('pointerdown', () => { if (sel) select(null); const a = document.activeElement; if (a && a !== document.body) a.blur(); if (small()) sheet(null); });
    new ResizeObserver(() => { if (!root().hidden) S.refill(); }).observe(ui.area); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!root().hidden) layout(); }, 120); });
  }

  /* ================= 패널: 끌어서 양쪽에 붙이거나 띄우기 ================= */
  const TITLE = { brush: '브러시', color: '색', ref: '참고 그림', search: '그림 검색', fx: '효과', pen: '필압과 손가락' };
  const LAY = () => ({ L: ['ref'], R: ['brush', 'color'], F: {}, off: ['search', 'fx', 'pen'], h: { brush: 470, color: 200, ref: 470, search: 400, fx: 330, pen: 330 }, wl: 340, wr: 236, side: 'r', ui: 1 });
  let lay = Object.assign(LAY(), store.get('lay3', {})); const saveLay = () => store.set('lay3', lay);
  function panes() {
    ui.p = {}; const body = { brush: ui.brush = h('div.pb.pbrush'), color: colorPane(), ref: refPane(), search: searchPane(), fx: ui.fx = h('div.pb.pfx'), pen: ui.pen = h('div.pb') };
    for (const k in TITLE) { const x = ib('x', TITLE[k] + ' 닫기', () => toggle(k, false)); x.classList.add('xs'); const head = h('div.ph', { title: '끌어서 옮기기' }, icon('dots-six'), h('b', {}, TITLE[k]), k === 'ref' ? refTools() : null, x); const el = h('section.pane.p-' + k, { 'aria-label': TITLE[k] }, head, body[k], h('i.grip')); ui.p[k] = el; dragPane(k, el, head); gripPane(k, el); }
    fxPane(); penPane();
  }
  const where = k => lay.L.includes(k) ? 'L' : lay.R.includes(k) ? 'R' : lay.F[k] ? 'F' : null;
  const remove = k => { lay.L = lay.L.filter(x => x !== k); lay.R = lay.R.filter(x => x !== k); delete lay.F[k]; lay.off = lay.off.filter(x => x !== k); };
  function layout() {
    if (!ui || !ui.p) return; const was = pro; pro = want && !tiny(); if (was !== pro) setTimeout(simpleBar, 0); const m = small(); ui.draw.classList.toggle('small', m); ui.draw.classList.toggle('simple', !pro); (pro ? ui.ask2 : ui.head).append(ui.clock); (pro ? ui.acts2 : ui.head).append(ui.acts);
    if (pro) ui.names.remove(); ui.draw.dataset.view = view;
    if (!pro) { ui.R.replaceChildren(); ui.p.search.style.cssText = ''; if (ui.float.children.length !== 1 || ui.float.firstChild !== ui.p.search) ui.float.replaceChildren(ui.p.search); ui.p.search.classList.toggle('shut', !sopen); ui.draw.classList.toggle('finding', sopen); if (ui.L.firstChild !== ui.p.ref) ui.L.replaceChildren(ui.p.ref, ui.cg); ui.L.style.width = ''; ui.p.ref.style.cssText = ''; ui.p.ref.append(ui.names); card(); }
    else if (ui.p.search.classList.remove('shut'), ui.draw.classList.remove('finding'), m) { ui.L.replaceChildren(); ui.R.replaceChildren(ui.p.ref); ui.float.replaceChildren(ui.p.brush, ui.p.color, ui.p.search, ui.p.fx, ui.p.pen); for (const k in ui.p) ui.p[k].style.cssText = ''; sheet(null); }
    else {
      for (const s of ['L', 'R']) { const kids = lay[s].map(k => { ui.p[k].style.cssText = `flex:${lay.h[k]} 1 0`; return ui.p[k]; }); if (kids.length) kids.push(widthGrip(s)); ui[s].replaceChildren(...kids); ui[s].style.width = kids.length ? lay[s === 'L' ? 'wl' : 'wr'] + 'px' : '0'; }
      ui.float.replaceChildren(...Object.keys(lay.F).map(k => { const f = lay.F[k], W = ui.work.clientWidth || innerWidth, H = ui.work.clientHeight || innerHeight - 60; if (!f.m) f.x = Math.max(0, W - (lay.R.length ? lay.wr : 0) - f.w - 14); ui.p[k].style.cssText = `left:${clamp(f.x, 0, Math.max(0, W - 120))}px;top:${clamp(f.y, 0, Math.max(0, H - 60))}px;width:${f.w}px;height:${Math.min(f.h, H)}px`; return ui.p[k]; }));
    }
    for (const k in ui.p) ui.p[k].classList.toggle('fl', pro ? !m && !!lay.F[k] : k === 'search'); ui.draw.classList.toggle('toolr', lay.side === 'r'); if (ui.board) setTimeout(() => { if (ui.boardN) tile(); S.refill(); }, 30);
  }
  let want = store.get('pro', false), pro = want;
  function setPro(v) { if (v && tiny()) return toast('화면을 세우거나 넓은 화면에서 쓸 수 있어요', 2600); want = pro = v; store.set('pro', v); fxPick(null); if (!v) { S.sym = 'none'; ui.sym.value = 'none'; S.view.f = 1; tool('펜'); } layout(); simpleBar(); }
  /* 크게(종이가 화면 전체) 또는 나란히(반반) */
  let view = store.get('view', 'big'), cd = store.get('card2', {}); const phone = () => matchMedia('(max-width:940px) and (orientation:portrait)').matches;
  function setView(v = view === 'big' ? 'half' : 'big') { view = v; store.set('view', v); ui.vbtn.replaceChildren(icon(v === 'big' ? 'columns' : 'frame-corners')); const t = v === 'big' ? '나란히 보기' : '크게 보기'; ui.vbtn.dataset.tip = t; ui.vbtn.setAttribute('aria-label', t); layout(); }
  function card() {
    if (!ui || !ui.p) return; const e = ui.L, W = innerWidth, H = innerHeight, P = phone(), one = items.length < 2, ar = one ? (items[0] ? items[0].ar : 1) : clamp(2 * items.reduce((s, i) => s + i.ar, 0) / items.length / Math.ceil(items.length / 2), .5, 1.6);
    const top = P ? 76 : H < 521 ? 12 : 24, base = Math.min(W < 600 && P ? W * (one ? .4 : .55) : 232, W * .6, H * (H < 521 ? .5 : .6) * ar), w = clamp(cd.w || base, 90, Math.max(90, Math.min(W - 16, (H - top - 130) * ar)));
    const x = clamp(cd.x == null ? (P ? 12 : 24) : cd.x * W, 8 - w * .6, W - w * .4), y = clamp(cd.y == null ? top : cd.y * H, P ? 68 : 8, Math.max(68, H - 150));
    e.style.setProperty('--cw', w + 'px'); e.style.setProperty('--ar', ar); e.style.setProperty('--cx', x + 'px'); e.style.setProperty('--cy', y + 'px'); e.classList.toggle('rt', x + w / 2 > W / 2); ui.at = { x, y, w };
    /* 검색 창은 카드가 없는 쪽에 열린다 */
    const q = ui.p.search.style; q.left = q.right = q.maxWidth = ''; if (sopen && !P && cardMode()) { const rt = x + w / 2 > W / 2; if (rt) { q.left = '24px'; q.right = 'auto'; } q.maxWidth = Math.min(W - 32, Math.max(H < 521 ? 360 : 420, (rt ? x : W - x - w) - 48)) + 'px'; }
  }
  /* 카드: 어디를 잡아도 옮겨지고, 두 손가락이나 휠이나 모서리로 크기를 바꾼다 */
  const cardMode = () => !pro && view === 'big';
  function moveCard(x, y, w) { cd = { x: x / innerWidth, y: y / innerHeight, w: w || cd.w }; card(); }
  function sizeCard(w, fx = 0, fy = 0) { const a = ui.at; cd = Object.assign({}, cd, { w }); card(); const k = ui.at.w - a.w; if (k && (fx || fy)) moveCard(a.x - k * fx, a.y - k / (parseFloat(ui.L.style.getPropertyValue('--ar')) || 1) * fy, cd.w); }
  const keepCard = () => { cd = Object.assign({}, cd, { x: ui.at.x / innerWidth, y: ui.at.y / innerHeight }); store.set('card2', cd); card(); tile(); };
  function cardDrag() {
    const pts = new Map(); let s = null, moved = false, hit = null; const g = ui.cg = h('i.cg', { title: '크기 바꾸기' }); ui.L.append(g);
    const start = () => { const q = [...pts.values()]; s = Object.assign({ q: q.map(p => p.slice()), d: q.length > 1 ? Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) : 0 }, ui.at); };
    ui.L.addEventListener('pointerdown', e => {
      if (!cardMode() || e.button || pts.size > 1 || e.target.closest('.rbar') || S.tool === 'pick' || e.altKey) return; e.preventDefault(); e.stopPropagation(); try { ui.L.setPointerCapture(e.pointerId); } catch (_) { }
      if (!pts.size) { moved = false; hit = e.target; } pts.set(e.pointerId, [e.clientX, e.clientY]); start();
    }, true);
    ui.L.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !s) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const q = [...pts.values()], dx = q[0][0] - s.q[0][0], dy = q[0][1] - s.q[0][1]; if (!moved && Math.hypot(dx, dy) < 6 && q.length < 2) return; moved = true; ui.L.classList.add('held');
      if (q.length > 1) { const d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), mx = (q[0][0] + q[1][0]) / 2, my = (q[0][1] + q[1][1]) / 2, m0 = [(s.q[0][0] + s.q[1][0]) / 2, (s.q[0][1] + s.q[1][1]) / 2]; cd = Object.assign({}, cd, { w: s.w * d / Math.max(20, s.d) }); card(); const k = ui.at.w / s.w; cd.w = ui.at.w; moveCard(mx - (m0[0] - s.x) * k, my - (m0[1] - s.y) * k, cd.w); }
      else if (hit === g) { cd = Object.assign({}, cd, { w: Math.max(90, s.w + dx) }); card(); cd.w = ui.at.w; }
      else moveCard(s.x + dx, s.y + dy);
      fitCard();
    });
    const end = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) return start(); ui.L.classList.remove('held'); s = null; if (moved) return keepCard(); if (e.type !== 'pointerup') return; const it = items.find(i => hit && i.el.contains(hit)); select(it && it !== sel ? it : null); };
    for (const n of ['pointerup', 'pointercancel']) ui.L.addEventListener(n, end);
    let wt; ui.L.addEventListener('wheel', e => { if (!cardMode()) return; e.preventDefault(); e.stopPropagation(); const r = ui.L.getBoundingClientRect(); sizeCard(clamp(ui.at.w * Math.exp(-e.deltaY * .0012), 90, innerWidth), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); cd.w = ui.at.w; fitCard(); clearTimeout(wt); wt = setTimeout(keepCard, 200); }, { passive: false, capture: true });
  }
  /* 크기가 바뀌는 동안 안의 그림도 바로 따라온다 */
  const fitCard = () => { if (items.length) tile(true); };
  /* 필압이 들어오는지 바로 보여 주는 칸. 여기에 그어 보면 된다 */
  function penCheck() {
    const bar = h('i'), t = h('p'), box = h('div.pcheck', {}, h('div.ptry', {}, h('span', {}, '살살부터 세게까지 그어 보세요'), bar), t); let real = S.penReal;
    box.say = (k, p) => { bar.style.width = (k === 'real' ? p * 100 : 0) + '%'; t.textContent = k === 'real' ? `필압이 들어와요. 지금 힘 ${Math.round(p * 100)}%` : k === 'touch' ? '손가락이에요. 손가락은 힘을 재지 못해요.' : k === 'mouse' ? '마우스로 들어와요. 펜으로 그었다면 태블릿 프로그램에서 윈도 잉크를 켜 주세요.' : '펜은 맞는데 힘이 들어오지 않아요. 태블릿 프로그램에서 윈도 잉크를 켜 주세요.'; };
    const see = e => { e.preventDefault(); if (e.type === 'pointerdown') box.firstChild.setPointerCapture(e.pointerId); else if (!e.buttons) return; if (e.pointerType === 'pen' && e.pressure > 0 && e.pressure < 1 && e.pressure !== .5) real = true; box.say(e.pointerType === 'pen' ? (real ? 'real' : 'flat') : e.pointerType === 'touch' ? 'touch' : 'mouse', e.pressure); };
    /* 그은 힘의 범위에 바로 맞추고, 무엇이 들어왔는지 남긴다 */
    const raw = [], kinds = {}, done = e => { store.set('pencheck', { kinds, n: raw.length, lo: Math.min(...raw, 1), hi: Math.max(...raw, 0), last: raw.slice(-40), tilt: [e.tiltX, e.tiltY], ua: navigator.userAgent.slice(-40) }); if (!real || raw.length < 20) return; const q = raw.slice().sort((a, b) => a - b), lo = q[q.length * .05 | 0], hi = q[q.length * .95 | 0]; if (hi - lo < .12) return void (t.textContent = '힘 차이가 작아요. 살살부터 세게까지 한 번 더 그어 보세요.'); S.penReal = true; S.range = [clamp(lo * .8, 0, .3), clamp(hi, .25, 1)]; S.heard = Array.from({ length: 12 }, () => [lo, hi]); savePen(); t.textContent = '손힘에 맞췄어요. 이제 종이에 그려 보세요.'; };
    const pad = box.firstChild, log = e => { if (!e.buttons) return; for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { kinds[c.pointerType] = (kinds[c.pointerType] || 0) + 1; if (c.pointerType === 'pen' && c.pressure > 0) raw.push(c.pressure); } if (raw.length > 4000) raw.splice(0, 2000); };
    for (const n of ['pointerdown', 'pointermove']) pad.addEventListener(n, e => { log(e); see(e); }); pad.addEventListener('pointerup', done); if (S.as) box.say(S.as, S.asP); ui.as = box; return box;
  }
  const settingsPop = a => popup(a, h('div', {}, cb.options(), penCheck(), h('div.links', {}, h('button.link', { type: 'button', onclick: () => { shut(); setPro(true); } }, '도구 더 보기'), h('button.link.keyhelp', { type: 'button', onclick: () => { shut(); help(); } }, '단축키'), h('a.link', { href: '견본.html' }, '펜 고르기')))), shut = () => { const m = document.querySelector('.menu'); if (m) m.remove(); };
  function mobileMenu(a) { let p; const it = (i, t, f) => h('button.mi', { type: 'button', onclick: () => { p.close(); f(); } }, icon(i), t); p = Kit.pop(a, h('div.mlist', {}, it('plus', '내 그림 넣기', () => ui.file.click()), it(view === 'big' ? 'columns' : 'frame-corners', view === 'big' ? '나란히 보기' : '크게 보기', () => setView()), it('download-simple', '저장', saveNow), it('arrow-u-up-right', '다시 하기', () => S.redo()), it('trash', '다 지우기', () => { S.commitSel(); S.clearLayer(); }), it('images-square', '그린 그림', () => { location.hash = '#album'; }), it('smiley', '캐릭터 찾기', () => { location.hash = '#find'; }), it('sliders-horizontal', '설정', () => settingsPop(a)))); }
  /* 휴대 전화의 뒤로 가기는 열린 창부터 닫는다 */
  const layer = () => { if (document.documentElement.classList.contains('touch') && !(history.state && history.state.layer)) history.pushState({ layer: 1 }, ''); };
  addEventListener('popstate', () => { if (root().hidden) return; const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { d.close(); if (sopen) layer(); } else if (sopen) toggle('search', false); });
  let sopen = false;
  function toggle(k, on = !where(k)) {
    if (!pro) { if (k === 'search') { sopen = arguments.length > 1 ? on : !sopen; layout(); if (sopen) { select(null); finder.open(); layer(); } } return; }
    if (small()) return sheet(ui.sheet === k ? null : k); if (!!where(k) === !!on) return; const old = where(k); if (!on) lay.last = Object.assign({}, lay.last, { [k]: old === 'F' ? lay.F[k] : old });
    remove(k); if (!on) lay.off.push(k); else { const W = ui.work.clientWidth, l = (lay.last || {})[k]; if (l === 'L' || l === 'R') lay[l].push(k); else lay.F[k] = l || (k === 'search' ? { x: W - lay.wr - 470, y: 12, w: 456, h: Math.min(620, ui.work.clientHeight - 24) } : { x: W - lay.wr - 290, y: 12, w: 276, h: Math.min(520, ui.work.clientHeight - 24) }); }
    if (k === 'fx' && !on) fxPick(null); saveLay(); layout(); if (k === 'search' && on) finder.open();
  }
  function sheet(k) { ui.sheet = k; for (const n in ui.p) ui.p[n].classList.toggle('open', n === k); if (k === 'search') finder.open(); if (k !== 'fx' && S) fxPick(null); }
  function widthGrip(s) { const g = h('i.wgrip'); g.addEventListener('pointerdown', e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const x0 = e.clientX, k = s === 'L' ? 'wl' : 'wr', w0 = lay[k], mv = q => { lay[k] = clamp(w0 + (q.clientX - x0) * (s === 'L' ? 1 : -1) / lay.ui, 190, 640); ui[s].style.width = lay[k] + 'px'; }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', () => { g.removeEventListener('pointermove', mv); saveLay(); layout(); }, { once: true }); }); return g; }
  function gripPane(k, el) {
    const g = el.lastChild; g.addEventListener('pointerdown', e => {
      e.preventDefault(); g.setPointerCapture(e.pointerId); const y0 = e.clientY, x0 = e.clientX, w = where(k), nx = el.nextElementSibling, nk = nx && Object.keys(ui.p).find(z => ui.p[z] === nx), a = el.offsetHeight, b = nx ? nx.offsetHeight : 0, f = w === 'F' ? Object.assign({}, lay.F[k]) : null;
      const mv = q => { const dy = (q.clientY - y0) / lay.ui; if (f) { lay.F[k].h = clamp(f.h + dy, 160, 1400); lay.F[k].w = clamp(f.w + (q.clientX - x0) / lay.ui, 200, 1100); el.style.height = lay.F[k].h + 'px'; el.style.width = lay.F[k].w + 'px'; } else if (nk) { lay[w].forEach(z => { lay.h[z] = ui.p[z].offsetHeight; }); const d = clamp(dy, 80 - a, b - 80); lay.h[k] = a + d; lay.h[nk] = b - d; lay[w].forEach(z => { ui.p[z].style.flexGrow = lay.h[z]; }); } };
      g.addEventListener('pointermove', mv); g.addEventListener('pointerup', () => { g.removeEventListener('pointermove', mv); saveLay(); if (k === 'ref' || nk === 'ref') tile(); }, { once: true });
    });
  }
  function dragPane(k, el, head) {
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || small() || !pro || e.button) return; e.preventDefault(); head.setPointerCapture(e.pointerId); const r = el.getBoundingClientRect(), W = ui.work.getBoundingClientRect(), z = lay.ui, ox = e.clientX - r.left, oy = e.clientY - r.top; let on = false, drop = null; const mark = h('i.mark');
      const mv = q => {
        if (!on) { if (Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 6) return; on = true; el.style.cssText = `width:${r.width / z}px;height:${Math.min(r.height, 420) / z}px`; el.classList.add('fl', 'drag'); }
        el.style.left = (q.clientX - W.left - ox) / z + 'px'; el.style.top = (q.clientY - W.top - oy) / z + 'px'; drop = null; mark.remove();
        for (const s of ['L', 'R']) { const d = ui[s].getBoundingClientRect(), near = s === 'L' ? q.clientX < Math.max(d.right, d.left + 70) : q.clientX > Math.min(d.left, d.right - 70); if (near) { const kids = lay[s].filter(x => x !== k); let i = kids.findIndex(x => { const b = ui.p[x].getBoundingClientRect(); return q.clientY < b.top + b.height / 2; }); if (i < 0) i = kids.length; drop = [s, i]; ui[s].classList.toggle('empty', !kids.length); if (kids[i]) ui.p[kids[i]].before(mark); else ui[s].append(mark); } }
      };
      const up = q => { head.removeEventListener('pointermove', mv); el.classList.remove('drag'); mark.remove(); if (!on) return; const f = { m: 1, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight }; remove(k); if (drop) { lay[drop[0]].splice(drop[1], 0, k); } else lay.F[k] = f; saveLay(); layout(); };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up, { once: true }); head.addEventListener('pointercancel', up, { once: true });
    });
  }
  const applyUi = () => { ui.draw.style.setProperty('--ui', lay.ui); };
  function popup(btn, body) { const o = document.querySelector('.menu'); if (o) return o.remove(); const r = btn.getBoundingClientRect(), m = h('div.menu', {}, body); root().append(m); const z = m.getBoundingClientRect(); m.style.left = clamp(r.left, 10, Math.max(10, innerWidth - z.width - 10)) + 'px'; m.style.top = clamp(r.bottom + 10 + z.height < innerHeight ? r.bottom + 10 : r.top - z.height - 14, 10, Math.max(10, innerHeight - z.height - 10)) + 'px'; setTimeout(() => addEventListener('pointerdown', function f(e) { if (!e.target.closest('.pop') && !m.contains(e.target) && !btn.contains(e.target)) { m.remove(); removeEventListener('pointerdown', f); } }), 0); }
  function menu(btn) {
    const o = document.querySelector('.menu'); if (o) return o.remove(); const r = btn.getBoundingClientRect(), m = h('div.menu', { style: `top:${r.bottom + 6}px;right:${innerWidth - r.right}px` }, h('h3', {}, '보일 패널'), Object.keys(TITLE).map(k => h('label.chk', {}, h('input', { type: 'checkbox', checked: !!where(k), onchange: e => toggle(k, e.target.checked) }), TITLE[k])),
      h('h3', {}, '도구 위치'), seg([['l', '왼쪽'], ['r', '오른쪽']], lay.side, v => { lay.side = v; saveLay(); layout(); }), h('h3', {}, '글자와 버튼 크기'), seg([[.9, '작게'], [1, '보통'], [1.15, '크게'], [1.3, '더 크게']], lay.ui, v => { lay.ui = v; saveLay(); applyUi(); layout(); }), h('button.btn.sm', { type: 'button', onclick: () => { lay = LAY(); saveLay(); applyUi(); layout(); m.remove(); } }, '처음 배치로'));
    root().append(m); setTimeout(() => addEventListener('pointerdown', function f(e) { if (!e.target.closest('.pop') && !m.contains(e.target) && !btn.contains(e.target)) { m.remove(); removeEventListener('pointerdown', f); } }), 0);
  }
  const seg = (items, val, on) => { const b = items.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': v === val, onclick: () => { b.forEach((x, i) => x.setAttribute('aria-pressed', items[i][0] === v)); on(v); } }, l)); return h('div.seg', {}, b); };

  /* ================= 도구와 브러시 ================= */
  const range = (label, min, max, val, fmt, on) => { const o = h('output', {}, fmt(val)), i = h('input', { type: 'range', min, max, 'aria-label': label }), l = h('label.rng', {}, h('span', {}, label), o, i), fill = () => i.style.setProperty('--v', (i.value - min) / (max - min) * 100 + '%'); i.value = val; fill(); i.addEventListener('input', () => { o.textContent = fmt(+i.value); fill(); on(+i.value); }); l.set = (v, t) => { i.value = v; o.textContent = t == null ? fmt(v) : t; fill(); }; return l; };
  const s2v = s => Math.log(s) / Math.log(400) * 1000, v2s = v => { const s = Math.pow(400, v / 1000); return s < 10 ? Math.round(s * 2) / 2 : Math.round(s); };
  function tool(g) {
    group = g; const T = TOOLS.find(t => t && t[0] === g); [...ui.tools.querySelectorAll('.tool')].forEach((b, i) => b.setAttribute('aria-pressed', TOOLS.filter(Boolean)[i][0] === g)); let t = T[3] || 'brush';
    if (g === '고르기' || g === '도형') t = kind[g] || t; if (g === '그러데이션') S.gradKind = kind[g] || 'line'; if (t !== 'lasso' && t !== 'rectsel') S.commitSel(); S.tool = t; ui.area.dataset.tool = t; ui.draw.classList.toggle('picking', t === 'pick');
    if (t === 'brush') { const last = store.get('last', {})[g]; choose((brushes.find(b => b.id === last && b.group === g) || brushes.find(b => b.group === g)).id); } else { if (t === 'line' || t === 'rect' || t === 'oval') { if (cur.erase || cur.mode === 'smudge') S.brush = cur = brushes.find(b => b.id === 'gpen'); } brushPane(); } cursor();
  }
  function choose(id) { cur = brushes.find(b => b.id === id); S.brush = cur; const l = store.get('last', {}); l[cur.group] = id; store.set('last', l); brushPane(); cursor(); }
  const prevs = new Map(), thumb = (b, w = 380, hh = 76) => { const k = JSON.stringify(b) + w; if (!prevs.has(k)) { if (prevs.size > 200) prevs.clear(); prevs.set(k, Brush.preview(Object.assign({}, b, b.erase ? { erase: false } : null), w, hh)); } const c = mk(w, hh); c.getContext('2d').drawImage(prevs.get(k), 0, 0); return c; };
  let detail = false;
  function setSize(s) { cur.size = clamp(s, 1, 400); saveBrush(cur); if (ui.sizeR) ui.sizeR.set(s2v(cur.size), cur.size); ui.sizes && ui.sizes.childNodes.forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === cur.size)); cursor(); }
  function props() {
    ui.sizeR = range('굵기', 0, 1000, s2v(cur.size), () => cur.size, v => setSize(v2s(v))); ui.sizeR.set(s2v(cur.size), cur.size);
    ui.sizes = h('div.sizes', {}, [2, 4, 7, 12, 20, 40, 80, 150].map(s => h('button', { type: 'button', 'data-s': s, title: s + ' 굵기', 'aria-pressed': cur.size === s, onclick: () => setSize(s) }, h('i', { style: `width:${Math.min(22, 2 + s ** .62)}px` }), h('span', {}, s))));
    return h('div.props', {}, ui.sizeR, ui.sizes, range('진하기', 1, 100, cur.op, v => v + '%', v => { cur.op = v; saveBrush(cur); }), range('손 떨림 보정', 0, 95, cur.stab, v => v, v => { cur.stab = v; saveBrush(cur); }));
  }
  function brushPane() {
    const top = ui.blist ? ui.blist.scrollTop : 0, same = ui.bgroup === group; ui.bgroup = group; ui.sizeR = ui.sizes = null; ui.p && (ui.p.brush.querySelector('.ph b').textContent = group);
    if (S.tool !== 'brush') { detail = false; const K = KINDS[group]; const isFig = group === '도형'; ui.brush.replaceChildren(...[K && h('div.blist.auto', {}, K.map(([v, l, ic]) => h('button.kind', { type: 'button', 'aria-pressed': (group === '그러데이션' ? S.gradKind : S.tool) === v, onclick: () => { kind[group] = v; tool(group); } }, icon(ic), l))), h('p.note', {}, TIP[group]), isFig && h('p.note', {}, '지금 펜: ' + cur.name), isFig && props()].filter(Boolean)); return; }
    if (detail) return detailPane();
    const L = brushes.filter(b => b.group === group); ui.blist = h('div.blist', {}, L.map(b => h('button.br', { type: 'button', 'aria-pressed': b === cur, onclick: () => choose(b.id) }, h('span', {}, b.name), thumb(b))));
    ui.brush.replaceChildren(ui.blist, props(), h('button.more', { type: 'button', onclick: () => { detail = true; brushPane(); } }, icon('sliders-horizontal'), '브러시 자세히 고치기')); if (same) ui.blist.scrollTop = top;
  }
  function detailPane() {
    const b = cur, pv = h('div.pv'), draw = () => pv.replaceChildren(thumb(b)); draw(); let t; const ch = (k, v) => { b[k] = v; saveBrush(b); clearTimeout(t); t = setTimeout(draw, 50); };
    const R = (l, k, a, z) => range(l, a, z, b[k], v => v, v => ch(k, v)), C = (l, k) => h('label.chk', {}, h('input', { type: 'checkbox', checked: b[k], onchange: e => ch(k, e.target.checked) }), l);
    ui.brush.replaceChildren(h('button.more.top', { type: 'button', onclick: () => { detail = false; brushPane(); } }, icon('caret-left'), b.name), pv, h('div.blist.pad', {},
      R('물감 농도', 'flow', 1, 100), R('가장자리 단단함', 'hard', 0, 100), h('h3', {}, '필압'), C('세게 누르면 굵어져요', 'pSize'), R('살살 누를 때 굵기', 'min', 0, 100), C('세게 누르면 진해져요', 'pFlow'), R('펜을 눕히면 넓게', 'tilt', 0, 100), R('빨리 그으면 가늘게', 'spd', 0, 60), R('획 끝 삐침', 'taper', 0, 200),
      h('h3', {}, '붓 끝'), R('둥근 정도', 'round', 5, 100), R('기울기', 'angle', 0, 180), R('찍는 간격', 'space', 2, 200), R('크기 들쭉날쭉', 'sj', 0, 95), R('흩뿌리기', 'scatter', 0, 200), C('긋는 방향을 따라 돌기', 'dir'),
      h('h3', {}, '질감'), R('종이 결', 'grain', 0, 100), R('거친 정도', 'jit', 0, 100), R('물 고임', 'edge', 0, 100), R('색 흔들림', 'cj', 0, 40), R('물감 닳기', 'load', 0, 1500),
      h('div.row', {}, h('button.btn.sm', { type: 'button', onclick: () => { if (b.mine) { brushes.splice(brushes.indexOf(b), 1); store.set('brushMine', brushes.filter(x => x.mine)); detail = false; return tool(group); } Object.assign(b, DEF[b.id]); saveBrush(b); brushPane(); } }, b.mine ? '이 브러시 지우기' : '처음 값으로'), h('button.btn.sm', { type: 'button', onclick: () => { const n = brushes.filter(x => x.mine).length + 1, m = Object.assign({}, b, { id: 'm' + Date.now(), from: b.from || b.id, name: '내 ' + (DEF[b.from || b.id].name) + ' ' + n, mine: true }); if (DEF[b.id]) { Object.assign(b, DEF[b.id]); saveBrush(b); } brushes.push(m); saveBrush(m); detail = false; choose(m.id); toast('내 브러시로 저장했어요'); } }, '내 브러시로 저장'))));
  }
  /* 기본 화면 아래쪽 도구 줄 */
  const EASY = [['펜', 'gpen', 'pen-nib'], ['연필', 'pencil4b', 'pencil-simple'], ['색칠', 'cel', 'paint-brush-broad'], ['붓', null, 'paint-brush', 1], ['지우개', 'er1', 'eraser'], ['채우기', null, 'paint-bucket']]; let easy = '펜';
  const E2G = { 펜: '펜', 연필: '연필', 물감: '색칠', 지우개: '지우개', 채우기: '채우기' };
  const pickE = n => { if (sel) select(null); easy = n; const E = EASY.find(x => x[0] === n), id = picks()[n] ? `pick-${n}-${picks()[n]}` : E[1]; if (id) { const last = n === '지우개' && store.get('last', {})['지우개'], b = brushes.find(x => x.id === (last || id)) || brushes.find(x => x.id === E[1]); tool(b.group); choose(b.id);  } else tool('채우기'); simpleBar(); };
  /* 단축키로 도구 바꾸기: 기본 화면에 없는 도구도 쓸 수 있고, 이름을 잠깐 보여 준다 */
  function hot(g) { if (pro) return tool(g); if (E2G[g]) return pickE(E2G[g]); tool(g); easy = null; simpleBar(); toast(g); }
  function simpleBar() {
    if (pro) return; if (!ui.sbar.dataset.on) { ui.sbar.dataset.on = 1; return pickE('펜'); }
    const dot = h('i'), sz = h('i'), mark = () => { dot.style.background = S.color; dot.classList.toggle('lt', /^#[ef]{2}/i.test(S.color) || S.color === '#ffffff'); sz.style.width = clamp(3 + Math.sqrt(cur.size) * 1.6, 4, 22) + 'px'; }, open = e => colorPop(e.currentTarget, mark), b = (i, t, f, c = '') => { const x = ib(i, t, f); if (c) x.classList.add(c); return x; };
    ui.sbar.replaceChildren(...EASY.filter(x => !x[3] || picks()[x[0]]).map(([n, , i]) => { const x = ib(i, n, () => pickE(n)); x.dataset.n = n; x.setAttribute('aria-pressed', n === easy); return x; }), h('i.dv'), h('button.ib.cdot', { type: 'button', title: '색과 굵기', 'aria-label': '색과 굵기', onclick: open }, dot), h('button.ib.sdot', { type: 'button', title: '굵기', 'aria-label': '굵기', onclick: open }, sz), h('i.dv'), b('arrow-u-up-left', '되돌리기', () => S.undo()), b('arrow-u-up-right', '다시 하기', () => S.redo(), 'xtra'), b('trash', '다 지우기', () => { S.commitSel(); S.clearLayer(); }, 'xtra'), b('download-simple', '저장', saveNow, 'xtra')); mark(); ui.smark = mark;
    // 지우개를 들었을 때만 지우는 방식이 도구 줄 위에 뜬다
    ui.way.hidden = easy !== '지우개'; if (!ui.way.hidden) ui.way.replaceChildren(...[['erS', '획 통째로'], ['er1', '문질러서'], ['er2', '부드럽게']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': cur.id === k, onclick: () => { choose(k); simpleBar(); } }, t)));
  }
  function colorPop(a, mark) {
    const pal = h('div.pal', {}, BASE.map(c => h('button', { type: 'button', style: 'background:' + c, 'aria-label': '색 ' + c, 'data-c': c, 'aria-pressed': c === S.color, onclick: () => { setColor(c); if (easy === '지우개') { p.close(); return pickE('펜'); } pal.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c)); mark(); } }))), rec = store.get('recent', []).slice(0, 6), more = h('button.link', { type: 'button', onclick: () => { p.close(); picker(a, S.color, c => { setColor(c); mark(); }, store.get('recent', [])); } }, '다른 색'), z = range('굵기', 0, 1000, s2v(cur.size), () => cur.size, v => { setSize(v2s(v)); z.set(s2v(cur.size), cur.size); mark(); });
    const o = range('진하기', 1, 100, cur.op, v => v + '%', v => { cur.op = v; saveBrush(cur); }); z.set(s2v(cur.size), cur.size); const p = Kit.pop(a, h('div.cpop', {}, pal, rec.length ? h('div.pal.rec', {}, rec.map(c => h('button', { type: 'button', style: 'background:' + c, 'aria-label': '최근 색 ' + c, onclick: () => { setColor(c); mark(); } }))) : null, h('div.cm', {}, more), z, o));
    }
  let hv; function cursor(e) {
    if (e !== undefined) hv = e; if (!hv || hv.pointerType === 'touch' || !['brush', 'line', 'rect', 'oval'].includes(S.tool)) { ui.cursor.style.display = 'none'; return; }
    const r = ui.area.getBoundingClientRect(), s = Math.max(4, cur.size * S.view.s); ui.cursor.style.cssText = `display:block;width:${s}px;height:${s}px;left:${hv.clientX - r.left}px;top:${hv.clientY - r.top}px`;
  }
  function selbar() {
    const s = S.sel; ui.selbar.hidden = !s; if (!s) return; const b = (l, f) => h('button.btn.sm', { type: 'button', onclick: () => { f(); S.dirty = true; } }, l);
    ui.selbar.replaceChildren(range('크기', 20, 300, 100, v => v + '%', v => { s.k = v / 100; S.dirty = true; }), range('돌리기', -180, 180, 0, v => v + '°', v => { s.rot = v * Math.PI / 180; S.dirty = true; }), b('좌우 뒤집기', () => { s.fx *= -1; }), b('하나 더', () => S.dupSel()), b('지우기', () => S.commitSel(true)), h('button.btn.sm.main', { type: 'button', onclick: () => S.commitSel() }, '확인'));
  }

  /* ================= 색 ================= */
  let hsv = [0, 0, 0];
  function toHsv(c) { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); let H = !d ? hsv[0] : M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d; if (d) H = (H * 60 + 360) % 360; return [H, M ? d / M : 0, M]; }
  function toHex([H, s, v]) { const f = n => { const k = (n + H / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); }
  let prevC = '#ffffff'; function setColor(c, own) { if (!own && c !== S.color) prevC = S.color; S.color = c; if (!own) hsv = toHsv(c); store.set('color', c); ui.sv.style.setProperty('--h', `hsl(${hsv[0]} 100% 50%)`); ui.dot.style.left = hsv[1] * 100 + '%'; ui.dot.style.top = (1 - hsv[2]) * 100 + '%'; ui.hue.value = hsv[0]; ui.now.style.background = c; if (ui.smark) ui.smark(); }
  const BASE = ['#000000', '#6b6b6b', '#ffffff', '#f7dccb', '#e3a98f', '#7a4a35', '#d23b32', '#f08a3c', '#f6cf4b', '#5fa85a', '#3f7fc4', '#7b5bb0'];
  function recent() { if (cur && cur.erase) return; let r = store.get('recent', []); if (BASE.includes(S.color) || r[0] === S.color) return; r = [S.color, ...r.filter(x => x !== S.color)].slice(0, 12); store.set('recent', r); swatches(); }
  function swatches() { ui.sw.replaceChildren(...[...BASE, ...store.get('recent', [])].map(c => h('button', { type: 'button', style: 'background:' + c, title: c, 'aria-label': '색 ' + c, onclick: () => setColor(c) }))); }
  function colorPane() {
    const sv = e => { const r = ui.sv.getBoundingClientRect(); hsv[1] = clamp((e.clientX - r.left) / r.width); hsv[2] = 1 - clamp((e.clientY - r.top) / r.height); setColor(toHex(hsv), 1); };
    ui.sv = h('div.sv', { onpointerdown: e => { ui.sv.setPointerCapture(e.pointerId); sv(e); }, onpointermove: e => { if (e.buttons) sv(e); } }, ui.dot = h('i')); ui.hue = h('input.hue', { type: 'range', min: 0, max: 359, 'aria-label': '색상', oninput: () => { hsv[0] = +ui.hue.value; setColor(toHex(hsv), 1); } }); ui.now = h('span.nowc'); ui.sw = h('div.sw'); swatches();
    return h('div.pb.pcolor', {}, ui.sv, h('div.hrow', {}, ui.now, ui.hue), ui.sw);
  }

  /* ================= 참고 그림 판: 여러 장 ================= */
  let items = [], sel = null, bv = { x: 0, y: 0, s: 1 };
  const refTools = () => h('span.rt', {}, ib('upload-simple', '내 그림 넣기', () => ui.file.click()), ib('clipboard-text', '복사한 그림 붙여 넣기', () => pasteClip()), ib('grid-four', '격자', e => { S.grid = !S.grid; ui.p.ref.classList.toggle('grid', S.grid); S.dirty = true; e.currentTarget.setAttribute('aria-pressed', S.grid); }), ib('corners-out', '가지런히 놓기', () => tile()));
  function refPane() {
    ui.canvas = h('div.rc'); ui.rbar = h('div.rbar', { hidden: true }); ui.file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { [...ui.file.files].forEach(f => addRef(URL.createObjectURL(f))); ui.file.value = ''; } }); ui.board = h('div.board', {}, ui.canvas); const B = ui.board, pts = new Map(); let mode = null, d0 = 0;
    const app = () => { const W = B.offsetWidth, H = B.offsetHeight; if (W) { bv.x = clamp(bv.x, W / 2 - W * bv.s, W / 2); bv.y = clamp(bv.y, H / 2 - H * bv.s, H / 2); } ui.canvas.style.transform = `translate(${bv.x}px,${bv.y}px) scale(${bv.s})`; }; ui.bapp = app;
    B.addEventListener('wheel', e => { e.preventDefault(); const r = B.getBoundingClientRect(), z = r.width / B.offsetWidth, k = clamp(bv.s * Math.exp(-e.deltaY * .0014), .3, 10) / bv.s, x = (e.clientX - r.left) / z, y = (e.clientY - r.top) / z; bv.x = x - (x - bv.x) * k; bv.y = y - (y - bv.y) * k; bv.s *= k; app(); }, { passive: false });
    B.addEventListener('pointerdown', e => {
      const el = e.target.closest('.rit'), it = items.find(i => i.el === el); if (S.tool === 'pick' || e.altKey) { if (it) refPick(it, e); return; }
      try { B.setPointerCapture(e.pointerId); } catch (_) { } pts.set(e.pointerId, [e.clientX, e.clientY]); d0 = 0; select(it || null); mode = e.target.closest('.rz') ? 'size' : it && items.length > 1 ? 'move' : 'pan'; if (it) ui.canvas.append(it.el);
    });
    B.addEventListener('pointermove', e => {
      const o = pts.get(e.pointerId); if (!o) return; const z = B.getBoundingClientRect().width / B.offsetWidth, dx = (e.clientX - o[0]) / z, dy = (e.clientY - o[1]) / z; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) bv.s = clamp(bv.s * d / d0, .3, 10); d0 = d; bv.x += dx / 2; bv.y += dy / 2; return app(); }
      if (mode === 'pan') { bv.x += dx; bv.y += dy; app(); } else if (sel) { if (mode === 'size') sel.w = Math.max(40, sel.w + dx / bv.s); else { sel.x += dx / bv.s; sel.y += dy / bv.s; } put(sel); }
    });
    for (const n of ['pointerup', 'pointercancel']) B.addEventListener(n, e => { pts.delete(e.pointerId); d0 = 0; });
    let bw = 0, bh = 0; new ResizeObserver(() => { const w = B.offsetWidth, z = B.offsetHeight; if (w && (Math.abs(w - bw) > 4 || Math.abs(z - bh) > 60)) { bw = w; bh = z; tile(); } }).observe(B);
    return h('div.pb.pref', {}, B, ui.rbar, ui.file);
  }
  const put = i => { i.el.style.cssText = `left:${i.x}px;top:${i.y}px;width:${i.w}px;aspect-ratio:${i.ar}`; };
  function select(i) {
    sel = i; items.forEach(x => x.el.classList.toggle('on', x === i && items.length > 1)); ui.rbar.hidden = !i; if (!i) return; const b = (l, f, on) => h('button.btn.sm', { type: 'button', 'aria-pressed': !!on, onclick: () => { f(); select(items.includes(i) ? i : null); } }, l);
    ui.rbar.replaceChildren(...[b('뒤집기', () => i.el.classList.toggle('flip'), i.el.classList.contains('flip')), b('흑백', () => i.el.classList.toggle('gray'), i.el.classList.contains('gray')), b('종이 밑에 깔기', () => { S.under = S.under === i.im ? null : i.im; S.dirty = true; }, S.under === i.im), !i.main && b('계속 두기', () => { i.pin = !i.pin; }, i.pin), !i.main && b('빼기', () => drop1(i))].filter(Boolean));
  }
  function tile(live) {
    ui.boardN = items.length; const n = items.length; if (live !== true) card(); const W = ui.board.offsetWidth, H = ui.board.offsetHeight; if (!n || !W) return; let best = null; const g = !pro && view === 'big' && n === 1 ? 0 : 8;
    for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), cw = (W - g * (c + 1)) / c, ch = (H - g * (rows + 1)) / rows, a = items.reduce((s, i) => { const w = Math.min(cw, ch * i.ar); return s + w * w / i.ar; }, 0); if (cw > 20 && ch > 20 && (!best || a > best.a)) best = { a, c, cw, ch }; } if (!best) return;
    items.forEach((i, k) => { i.w = Math.min(best.cw, best.ch * i.ar); const r0 = (k / best.c | 0) * best.c, row = items.slice(r0, r0 + best.c), ws = row.map(q => Math.min(best.cw, best.ch * q.ar)), tot = ws.reduce((a, b) => a + b, 0) + g * (row.length - 1); i.x = (W - tot) / 2 + ws.slice(0, k - r0).reduce((a, b) => a + b + g, 0); i.y = g + (k / best.c | 0) * (best.ch + g) + (best.ch - i.w / i.ar) / 2; put(i); }); bv = { x: 0, y: 0, s: 1 }; ui.bapp();
  }
  async function addRef(src, o = {}) {
    let im = o.im; if (im) im.noCors = true; else try { im = await loadImg(src); } catch (e) { if (o.main) throw e; if (!o.hush) toast('이 그림은 가져오지 못했어요. 그림을 복사해서 붙여 넣어 보세요.', 3500); return; }
    if (o.ok && !o.ok()) return; im.draggable = false; im.alt = o.alt || '참고 그림'; const it = { im, main: o.main, ar: im.naturalWidth / im.naturalHeight, x: 0, y: 0, w: 100 }; it.el = h('div.rit', {}, im, h('i.gridl'), h('i.rz')); if (o.main) items.unshift(it); else items.push(it); ui.canvas.append(it.el); tile(); if (!o.main) { if (!small() && !where('ref')) toggle('ref', true); if (!o.quiet) toast('참고 그림에 넣었어요'); if (finder) finder.refresh(); } if (o.im) loadImg(src).then(n => { if (n.noCors || !items.includes(it)) return; n.draggable = false; n.alt = im.alt; im.replaceWith(n); if (S.under === im) { S.under = n; S.dirty = true; } it.im = n; }, () => { }); return it;
  }
  function refPick(it, e) { if (it.im.noCors) return toast('이 그림에서는 색을 가져올 수 없어요. 복사해서 붙여 넣으면 돼요.', 3000); const r = it.im.getBoundingClientRect(); let u = (e.clientX - r.left) / r.width; const v = (e.clientY - r.top) / r.height; if (it.el.classList.contains('flip')) u = 1 - u; const c = mk(1, 1), g = c.getContext('2d'); g.drawImage(it.im, clamp(u, 0, .999) * it.im.naturalWidth, clamp(v, 0, .999) * it.im.naturalHeight, 1, 1, 0, 0, 1, 1); setColor('#' + [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join('')); }
  async function pasteClip() { if (window.NATIVE) { const r = await NATIVE({ t: 'paste' }); if (r.data) return addRef(`data:${r.type};base64,${r.data}`); const u = (r.text || '').trim(); if (/^https?:\/\/\S+$/.test(u)) return first([orig(u), u].filter(Boolean)); return toast('복사한 그림이 없어요'); } try { for (const i of await navigator.clipboard.read()) { const t = i.types.find(x => x.startsWith('image/')); if (t) return addRef(URL.createObjectURL(await i.getType(t))); if (i.types.includes('text/plain')) { const u = (await (await i.getType('text/plain')).text()).trim(); if (/^https?:\/\/\S+$/.test(u)) return first([orig(u), u].filter(Boolean)); } } toast('복사한 그림이 없어요'); } catch (_) { toast(document.documentElement.classList.contains('touch') ? '붙여 넣기가 막혀 있어요. 그림을 저장한 다음 메뉴에서 ‘내 그림 넣기’를 눌러 주세요.' : '컨트롤+V를 눌러서 붙여 넣어 주세요', 3200); } }
  /* 다른 창에서 끌어온 것: 원본 주소가 들어 있으면 꺼내고, 없으면 미리보기 그림을 쓴다 */
  async function dropped(dt) {
    const f = [...dt.files].filter(x => x.type.startsWith('image/')), html = dt.getData('text/html') || '', m = html.match(/<img[^>]+src=["']([^"']+)/i), a = html.match(/href=["']([^"']*imgurl=[^"']+)/i), un = t => t.replace(/&amp;/g, '&'), uri = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split('\n')[0].trim();
    const list = [orig(uri), a && orig(un(a[1])), ...f.map(x => URL.createObjectURL(x)).slice(0, f.length > 1 ? 0 : 1), m && un(m[1]), uri].filter(u => u && /^(https?:|data:image\/|blob:)/.test(u)).map(u => u.replace(/(pinimg\.com\/)(?:\d+x\d*(?:_RS)?)\//, '$1564x/'));
    if (f.length > 1) return f.forEach(x => addRef(URL.createObjectURL(x))); await first(list);
  }
  /* 구글 링크 안에 든 원본 주소 */
  const orig = u => { try { return new URL(u, 'https://www.google.com').searchParams.get('imgurl') || ''; } catch (_) { return ''; } };
  /* 앞에서부터 열리는 것 하나를 넣는다 */
  async function first(list) { for (const u of list) if (await addRef(u, { hush: true })) return true; toast('그림을 못 찾았어요. 그림을 복사해서 붙여 넣어 보세요.', 3000); return false; }

  /* ================= 그림 검색 ================= */
  let finder; const itemOf = src => items.find(i => i.src === src);
  function drop1(i) { items = items.filter(x => x !== i); if (S.under === i.im) { S.under = null; S.dirty = true; } i.el.remove(); if (sel === i) select(null); tile(); if (finder) finder.refresh(); }
  function searchPane() { finder = window.Search({ store, icon, seg, toast, has: s => !!itemOf(s), count: () => items.filter(i => !i.main).length, add: async (s, key, im) => { const i = await addRef(s, { quiet: true, im }); if (i) i.src = key || s; return !!i; }, drop: s => { const i = itemOf(s); if (i) drop1(i); }, close: () => toggle('search', false), layer, phone, paste: pasteClip, current: () => req && req.c }); return finder.el; }

  /* ================= 효과 ================= */
  let fxT; const fxPick = f => { if (!ui.fxl) return; S.fx = null; S.dirty = true; ui.fxo.replaceChildren(); ui.fxl.hidden = false; if (!f) return; S.commitSel(); const src = mk(S.W, S.H); S.flatten(src.getContext('2d'), false); const o = FX.defaults(f), run = () => { clearTimeout(fxT); fxT = setTimeout(() => { S.fx = f.run(src, o); S.dirty = true; }, 15); }; run(); ui.fxl.hidden = true;
    ui.fxo.replaceChildren(h('b', {}, f.name), ...f.params.map(p => Array.isArray(p[2]) ? h('div.fxm', {}, seg(p[2].map(v => [v, v]), o[p[0]], v => { o[p[0]] = v; run(); })) : range(p[1], p[2], p[3], p[4], v => v, v => { o[p[0]] = v; run(); })), h('div.row', {}, h('button.btn.sm', { type: 'button', onclick: () => fxPick(null) }, '취소'), h('button.btn.sm.main', { type: 'button', onclick: () => { clearTimeout(fxT); S.applyFx(f.run(src, o)); fxPick(null); toast(f.name + ' 효과를 넣었어요'); } }, '넣기'))); };
  function fxPane() { ui.fxl = h('div.fxl', {}, [...new Set(FX.list.map(f => f.group))].map(g => h('section', {}, h('h3', {}, g), h('div.fxg', {}, FX.list.filter(f => f.group === g).map(f => h('button.btn.sm', { type: 'button', onclick: () => S.used ? fxPick(f) : toast('먼저 그림을 그려 주세요') }, f.name)))))); ui.fxo = h('div.fxo'); ui.fx.replaceChildren(ui.fxl, ui.fxo); }

  /* ================= 필압과 손가락 ================= */
  const savePen = () => store.set('pen', { curve: S.curve, range: S.range, mousePressure: S.mousePressure, finger: S.finger, quick: S.quick, auto: S.auto, heard: S.heard, penSeen: S.penSeen });
  function penPane() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), wrap = h('div.curve', { role: 'img', 'aria-label': '필압 곡선' }, ui.live = h('i.live')); svg.setAttribute('viewBox', '-6 -6 112 112'); wrap.append(svg);
    const draw = () => { const P = S.curve.map((v, i) => [i * 25, 100 - v * 100]); svg.innerHTML = '<path class="g" d="M0 0V100H100M0 50H100M50 0V100M0 100L100 0"/><path class="l" d="M' + P.map(p => p.join(' ')).join('L') + '"/>' + P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4"/>`).join(''); }; draw();
    let k = -1; const mv = e => { const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); if (e.type === 'pointerdown') { k = clamp(Math.round(x / 25), 0, 4); svg.setPointerCapture(e.pointerId); } if (k < 0) return; const c = S.curve; c[k] = clamp(1 - y / 100); for (let i = 0; i < 5; i++) { if (i < k) c[i] = Math.min(c[i], c[k]); if (i > k) c[i] = Math.max(c[i], c[k]); } draw(); savePen(); }; svg.addEventListener('pointerdown', mv); svg.addEventListener('pointermove', mv); svg.addEventListener('pointerup', () => { k = -1; });
    const C = (l, z) => h('label.chk', {}, h('input', { type: 'checkbox', checked: S[z], onchange: e => { S[z] = e.target.checked; if (z === 'auto') { S.heard = []; S.range = [0, 1]; } savePen(); } }), l);
    ui.pen.replaceChildren(wrap, h('p.note', {}, '점을 끌면 바뀌어요. 안 건드려도 손힘에 맞게 저절로 맞춰져요.'), h('button.btn.sm', { type: 'button', onclick: () => { S.curve = [0, .25, .5, .75, 1]; draw(); savePen(); } }, '처음으로'), C('내 손힘에 저절로 맞추기', 'auto'), h('h3', {}, '손가락'), seg([['auto', '펜 쓰면 이동'], ['draw', '그리기'], ['move', '이동']], S.finger, v => { S.finger = v; savePen(); }), C('마우스도 속도로 굵기 바꾸기', 'mousePressure'), C('긋고 멈추면 반듯하게', 'quick'), h('dl.gest', {}, [['두 손가락 톡', '되돌리기'], ['세 손가락 톡', '다시 하기'], ['네 손가락 톡', '패널 숨기기'], ['한 손가락 꾹', '색 가져오기'], ['빠르게 오므리기', '화면에 맞추기']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]).flat()));
  }

  const saveNow = () => { if (S.blank) return toast('아직 아무것도 그리지 않았어요'); S.image().toBlob(b => window.Save(b, fname(req.c)), 'image/png'); toast('그림을 저장했어요'); };
  async function copyPic() { try { const b = await new Promise(ok => S.image().toBlob(ok, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('그림을 복사했어요'); } catch (_) { toast('이 브라우저에서는 복사할 수 없어요. 컨트롤+S로 저장해 주세요.', 3000); } }
  const KEYS = [['도구', TOOLS.filter(Boolean).map(t => [t[2], t[0]])], ['그리기', [['[ ]', '굵기 줄이기, 키우기'], ['1 ~ 0', '진하기 10% ~ 100%'], [', .', '이전 브러시, 다음 브러시'], ['알트 누른 채', '색 가져오기'], ['X', '방금 쓰던 색'], ['Q', '검정'], ['W', '하양'], ['시프트 누른 채', '반듯한 선']]], ['되돌리기와 고르기', [['컨트롤 Z', '되돌리기'], ['컨트롤 Y', '다시 하기'], ['딜리트', '지우기'], ['컨트롤 A', '전부 고르기'], ['컨트롤 T', '크기와 각도 바꾸기'], ['컨트롤 D', '고르기 풀기']]],
    ['화면', [['스페이스 누른 채', '종이 옮기기'], ['컨트롤 + -', '확대, 축소'], ['컨트롤 0', '화면에 맞추기'], ['- =', '종이 돌리기'], ['F', '좌우 뒤집어 보기'], ['V', '도구 더 보기'], ['탭', '패널 숨기기']]], ['진행', [['컨트롤 엔터', '보내기'], ['→', '넘기기'], ['O', '잠깐 멈추기'], ['컨트롤 F', '그림 검색'], ['컨트롤 V', '참고 그림 붙여 넣기'], ['컨트롤 C', '내 그림 복사'], ['컨트롤 S', '내 그림 저장'], ['F1', '단축키 보기']]]];
  function help() { const d = h('dialog.keys', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, KEYS.map(([t, L]) => h('section', {}, h('h3', {}, t), h('dl', {}, L.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]).flat())))); document.body.append(d); d.showModal(); }

  /* ================= 단축키, 끌어놓기 ================= */
  const active = () => !root().hidden && ui && !ui.draw.hidden;
  function keys() {
    addEventListener('keydown', e => {
      if (!active() || document.querySelector('dialog[open]')) return; const typing = e.target.matches('input:not([type=range]):not([type=checkbox]):not([type=color]),textarea'), K = e.code, c = e.ctrlKey || e.metaKey, sh = e.shiftKey;
      if (K === 'Escape') { const m = document.querySelector('.menu'); if (m) m.remove(); else if (S.sel) S.commitSel(); else if (S.fx) fxPick(null); else if (pro && small()) sheet(null); else if (pro ? where('search') : sopen) toggle('search', false); if (typing) e.target.blur(); return; }
      if (c && K === 'KeyF') { e.preventDefault(); toggle('search', true); const i = ui.p.search.querySelector('input'); i.focus(); i.select(); return; }
      if (c && K === 'Enter') { e.preventDefault(); return send(); }
      if (typing || e.target.matches('select')) return; const no = f => { e.preventDefault(); f(); };
      if (c) {
        if (K === 'KeyZ') return no(() => sh ? S.redo() : S.undo()); if (K === 'KeyY') return no(() => S.redo()); if (K === 'KeyS') return no(saveNow);
        if (K === 'KeyC') return no(copyPic); if (K === 'KeyA' || K === 'KeyT') return no(() => { hot('고르기'); S.selAll(); }); if (K === 'KeyD') return no(() => S.commitSel());
        if (K === 'Digit0' || K === 'Numpad0') return no(() => S.fit()); if (K === 'Equal' || K === 'NumpadAdd') return no(() => S.zoomAt(1.25)); if (K === 'Minus' || K === 'NumpadSubtract') return no(() => S.zoomAt(.8)); return;
      }
      if (e.altKey) return; if (K === 'Space') return no(() => { S.keys.space = true; ui.area.dataset.tool = 'pan'; }); if (K === 'Tab') { if (e.target.closest('dialog,.menu,.pane input')) return; return no(() => pro && ui.draw.classList.toggle('nopanel')); }
      const t = TOOLS.find(t => t && 'Key' + t[2] === K); if (t) return no(() => hot(t[0]));
      const sizeTo = n => { setSize(n); if (!pro) simpleBar(); }, d = K.match(/^(?:Digit|Numpad)(\d)$/);
      if (K === 'BracketLeft') sizeTo(Math.min(cur.size - 1, Math.round(cur.size / 1.15))); else if (K === 'BracketRight') sizeTo(Math.max(cur.size + 1, Math.round(cur.size * 1.15)));
      else if (d) { cur.op = +d[1] ? d[1] * 10 : 100; saveBrush(cur); if (pro) brushPane(); toast('진하기 ' + cur.op + '%'); }
      else if (K === 'KeyX') setColor(prevC); else if (K === 'KeyW') setColor('#ffffff'); else if (K === 'KeyQ') setColor('#000000');
      else if (K === 'Comma' || K === 'Period') { const L = brushes.filter(b => b.group === cur.group), i = L.indexOf(cur) + (K === 'Period' ? 1 : -1), b = L[(i + L.length) % L.length]; if (S.tool === 'brush') { choose(b.id); toast(b.name); if (!pro) simpleBar(); } }
      else if (K === 'KeyF') S.flip(); else if (K === 'Minus') S.rotate(-Math.PI / 12); else if (K === 'Equal') S.rotate(Math.PI / 12); else if (K === 'KeyV') setPro(!pro);
      else if (K === 'Delete' || K === 'Backspace') no(() => { if (S.sel) S.commitSel(true); else S.clearLayer(); }); else if (K === 'Enter' && S.sel) no(() => S.commitSel()); else if (K === 'ArrowRight' && e.target.type !== 'range') no(skip); else if (K === 'KeyO') pause(); else if (K === 'F1' || K === 'Slash') no(help);
    });
    addEventListener('keyup', e => { if (e.code === 'Space') { S.keys.space = false; ui.area.dataset.tool = S.tool; } }); addEventListener('blur', () => { S.keys.space = false; });
    addEventListener('paste', e => { if (!active()) return; const f = [...(e.clipboardData.files || [])].filter(x => x.type.startsWith('image/')); if (!f.length) { const t = e.clipboardData.getData('text/plain').trim(), hm = /<img[^>]+src=/i.test(e.clipboardData.getData('text/html')); if (hm || /^https?:\/\/\S+$/.test(t)) { e.preventDefault(); dropped(e.clipboardData); } return; } if (f.length) { e.preventDefault(); if (finder && finder.tab === 'mine' && finder.el.offsetParent) return finder.put(f); f.forEach(x => addRef(URL.createObjectURL(x))); } });
    addEventListener('dragover', e => { if (active()) { e.preventDefault(); ui.draw.classList.add('dropping'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) ui.draw.classList.remove('dropping'); }); addEventListener('drop', e => { if (active()) { e.preventDefault(); ui.draw.classList.remove('dropping'); dropped(e.dataTransfer); } });
  }

  /* ================= 시간: 첫 획을 긋는 순간부터 흐른다 ================= */
  function tick() {
    if (!timer) return; const n = performance.now(), d = (n - timer.last) / 1000; timer.last = n; if (!timer.run || timer.wait) return; timer.used += d; timer.left -= d; const p = clamp(timer.left / timer.total); ui.time.textContent = mmss(Math.max(0, Math.ceil(timer.left))); ui.bar.style.transform = `scaleX(${p})`; const low = timer.left <= 10; ui.time.classList.toggle('low', low); ui.plus.hidden = !(low && !timer.plus) || timer.total >= 300; 
    if (req.memo && !timer.hid && timer.used > 20) { timer.hid = 1; items[0] && items[0].el.classList.add('memo'); toast('이제 외운 대로 그려 보세요'); } if (timer.left <= 0) { timer.run = false; if (S.st) S.finish(); if (S.used && !S.blank) send(); else cb.next(); }
  }
  setInterval(() => { if (timer && active()) tick(); }, 150);
  function cover(...k) { if (S.st) S.finish(); S.locked = true; ui.cover.hidden = false; ui.cover.replaceChildren(h('div', {}, k)); const b = ui.cover.querySelector('.main'); if (b) b.focus(); }
  function pause() { if (!timer || !timer.run || timer.wait) return; timer.run = false; cover(h('p', {}, '멈췄어요'), h('button.btn.main', { type: 'button', onclick: () => { ui.cover.hidden = true; S.locked = false; timer.run = true; timer.last = performance.now(); } }, '이어서 그리기')); }
  let aft; const after = (ms, f) => { clearTimeout(aft); aft = setTimeout(f, ms); };
  const keep = (pic, used) => new Promise(ok => pic.toBlob(b => Data.album.add({ when: Date.now(), blob: b, c: req.own ? Object.assign({}, req.c, { img: '' }) : req.c, used }).then(ok, () => { toast('보관함에 저장하지 못했어요', 4000); ok(); }), 'image/png'));
  const stash = () => { if (S.used && S.hist.length > 1 && !S.blank) { keep(S.image(), timer ? timer.used : 0); toast('그리던 건 그린 그림에 넣어 뒀어요'); } S.used = false; };
  function skip() { clearTimeout(aft); stash(); timer = null; cb.skip(); }
  function close() { clearTimeout(aft); if (S) stash(); timer = null; root().hidden = true; document.getElementById('site').hidden = false; document.body.classList.remove('drawing'); const m = document.querySelector('.menu'); if (m) m.remove(); if (S) { S.used = false; S.locked = true; } }

  /* ================= 캐릭터 하나 열기 ================= */
  let ticket = 0;
  async function open(r, c) {
    const my = ++ticket; clearTimeout(aft); root().hidden = false; document.getElementById('site').hidden = true; document.body.classList.add('drawing'); if (!ui) build(); req = r; cb = c; timer = null; if (ui.result) { ui.result.remove(); ui.result = null; } ui.draw.hidden = false;
    items = items.filter(i => i.pin || (i.el.remove(), false)); select(null); if (ui.fxl) fxPick(null); ui.time.textContent = mmss(r.sec); ui.time.classList.remove('low'); ui.plus.hidden = true; ui.bar.style.transform = 'none';ui.ask.textContent = r.c.n;  ui.ask2.querySelector('.at').replaceChildren(h('small', {}, r.c.w || ''), h('b', {}, r.c.n)); ui.who.textContent = [r.c.w, r.from && r.from + ' 님이 보냄'].filter(Boolean).join(', '); S.setup(1000, 1400); layout(); ui.cover.hidden = true; S.locked = true;
    let it; try { it = await addRef(r.c.img, { main: true, alt: r.c.n, ok: () => my === ticket }); } catch (_) { if (my !== ticket) return; cover(h('p', {}, '그림을 불러오지 못했어요')); return after(900, () => cb.skip()); } if (my !== ticket || !it) return;
    S.setup(...S.fillSize()); S.refAR = it.ar; if (r.cont) { const u = URL.createObjectURL(r.cont); try { S.lay0(await loadImg(u)); } catch (_) { } URL.revokeObjectURL(u); if (my !== ticket) return; } ui.cover.hidden = true; S.locked = false; ui.used = false;
    timer = { left: r.sec, total: r.sec, run: true, wait: true, used: 0, last: performance.now() };
  }

  /* ================= 보내기 ================= */
  const download = (canvas, name) => canvas.toBlob(b => window.Save(b, name), 'image/png');
  const fname = c => `그려 줘_${(c.n || '그림').replace(/[\\/:*?"<>|]/g, '')}_${new Date().toISOString().replace(/\D/g, '').slice(2, 14)}.png`;
  function pair(pic, ref) { const H = 1200, a = ref.naturalWidth / ref.naturalHeight * H | 0, b = pic.width / pic.height * H | 0, c = mk(a + b + 24, H), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, H); g.imageSmoothingQuality = 'high'; g.drawImage(ref, 0, 0, a, H); g.drawImage(pic, a + 24, 0, b, H); return c; }
  function send() {
    if (!timer) return; if (S.st) S.finish(); if (!S.used || S.blank) return toast('아직 아무것도 그리지 않았어요'); fxPick(null); const pic = S.image(), used = timer.used, ref = items.find(i => i.main); timer = null; S.used = false; keep(pic, used); 
    const auto = Data.settings().auto, show = () => { clearTimeout(aft); result(pic, ref && ref.im, used); }; if (!auto) return show(); const m2 = mk(pic.width, pic.height); m2.getContext('2d').drawImage(pic, 0, 0);
    cover(h('p', {}, '보냈어요'), h('div.sent', {}, ref && ref.im.cloneNode(), m2), h('i.next'), h('div.row', {}, h('button.btn', { type: 'button', onclick: show }, '멈추고 보기'), h('button.btn.main', { type: 'button', onclick: () => { clearTimeout(aft); cb.next(); } }, '바로 다음'))); after(2400, () => cb.next());
  }
  function result(pic, ref, used) {
    const ar = `aspect-ratio:${pic.width}/${pic.height};--ar:${pic.width / pic.height}`, over = h('div.over', { style: ar }, ref && ref.cloneNode(), pic), r = req; ui.draw.hidden = true;
    ui.result = h('div.result', {}, h('div.rpics', {}, ref && h('figure', {}, h('div.over', { style: ar }, ref.cloneNode()), h('figcaption', {}, '참고 그림')), h('figure', {}, over, h('figcaption', {}, `내 그림, ${Math.round(used)}초 걸림`))), h('div.rside', {}, h('div', {}, h('p.work', {}, r.c.w), h('h1', {}, r.c.n)), range('겹쳐 보기', 0, 100, 100, v => v + '%', v => { pic.style.opacity = v / 100; }), h('div.col', {}, h('button.btn.main', { type: 'button', onclick: () => cb.next() }, '다음 캐릭터'), h('button.btn', { type: 'button', onclick: () => open(r, cb) }, '한 번 더 그리기'), h('button.btn', { type: 'button', onclick: () => download(pic, fname(r.c)) }, '그림 저장'), ref && !ref.noCors && h('button.btn', { type: 'button', onclick: () => download(pair(pic, ref), fname(r.c)) }, '참고 그림과 나란히 저장'), h('button.btn', { type: 'button', onclick: () => { location.hash = '#album'; } }, '그린 그림 보기')))); root().append(ui.result);
  }
  /* 주소 끝에 ?pen을 붙이면 펜 맞추는 칸을 펼친 채로 연다 */
  if (location.search === '?pen') { const t = setInterval(() => { if (!ui || !items.length) return; clearInterval(t); setTimeout(() => settingsPop(ui.stop.lastChild), 500); }, 200); }
  window.UI = { icon, ib, toast, mmss, fname, seg }; window.Draw = { open, close, addRef, toggle, get studio() { return S; }, get items() { return items; }, get timer() { return timer; } };
})();
