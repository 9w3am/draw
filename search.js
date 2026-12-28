/* 그림 검색 창. 누르면 참고 그림에 들어가고, 다시 누르면 빠진다. */
'use strict';
(function () {
  const { h } = window;
  function Search(api) {
    const { store, icon } = api; const WEB = !!(window.KAKAO_KEY || '').trim(); let tab = store.get('stab', 'char'); if (!['char', 'google', 'mine'].includes(tab) && !(tab === 'web' && WEB)) tab = 'char'; let  q = '', my = 0, photo = null;
    const inp = h('input', { type: 'search', placeholder: '캐릭터, 작품, 자세', 'aria-label': '그림 검색', enterKeyHint: 'search', autocomplete: 'off' }), clr = h('button.sx', { type: 'button', 'aria-label': '지우기', hidden: true, onclick: () => { inp.value = ''; clr.hidden = true; sug.hidden = true; filter = ''; inp.focus(); if (tab === 'mine') return run(); q = ''; start(); } }, icon('x')), sug = h('div.ssug', { hidden: true }), body = h('div.sbody'), foot = h('div.sfoot'), tabs = h('div.stabs');
    const form = h('form.sform', { onsubmit: e => { e.preventDefault(); go(inp.value); } }, h('span.sfield', {}, icon('magnifying-glass'), inp, clr), h('button.btn.main', {}, '찾기'));
    const el = h('div.pb.psearch', {}, form, sug, tabs, body, foot);
    const note = (t, b) => h('div.snote', {}, h('p', {}, t), b);
    const drawTabs = () => tabs.replaceChildren(api.seg([['char', '캐릭터'], ...(WEB ? [['web', '웹']] : []), ['google', '구글'], ['mine', '내 자료']], tab, v => { tab = v; store.set('stab', v); ph(); if (tab === 'mine') { inp.value = filter; run(); } else if (q) { inp.value = q; run(); } else start(); }));
    const ph = () => { inp.placeholder = { char: '캐릭터나 작품', web: '무엇이든 찾기', google: '무엇이든 찾기', mine: '내 자료에서 찾기' }[tab]; };
    function drawFoot() { const n = api.count(); foot.replaceChildren(h('span', {}, n ? `${n}장 넣었어요` : tab === 'google' && !linked ? '' : '누르면 참고 그림에 들어가요'), h('button.btn.sm', { type: 'button', onclick: api.close }, '닫기')); body.querySelectorAll('.cell').forEach(c => c.setAttribute('aria-pressed', api.has(c.dataset.src))); }
    const cell = (src, th, name) => { const plain = /pinimg\.com/.test(th); const b = h('button.cell', { type: 'button', 'aria-label': name || '참고 그림에 넣기', 'aria-pressed': api.has(src), 'data-src': src, onclick: async () => { if (b.classList.contains('busy')) return; if (api.has(src)) api.drop(src); else { b.classList.add('busy'); const ok = await api.add(src) || (th !== src && await api.add(th, src)); b.classList.remove('busy'); if (!ok) return; } drawFoot(); } }, h('img', { crossOrigin: plain ? null : 'anonymous', loading: 'lazy', src: th, alt: '', onload: e => { e.target.classList.add('ok'); }, onerror: e => { const i = e.target; if (i.crossOrigin) { i.removeAttribute('crossorigin'); i.src = th; } else b.parentNode.remove(); } }), h('i.ck', {}, icon('check')), name && h('span', {}, name)), z = h('button.zoom', { type: 'button', 'aria-label': '크게 보기', title: '크게 보기', onclick: () => big(src, th, name, b) }, icon('arrows-out-simple')); return h('div.cw', {}, b, z); };
    /* 크게 보기: 넘겨 보면서 바로 넣을 수 있다 */
    function big(src, th, name, b) {
      const all = [...body.querySelectorAll('.cell')]; let i = all.indexOf(b); const im = h('img', { alt: name || '' }), put = h('button.btn.main', { type: 'button', onclick: async () => { all[i].click(); setTimeout(paint, 700); d.close(); } }), cap = h('span'), step = k => { i = (i + k + all.length) % all.length; paint(); }, key = e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); };
      const paint = () => { const c = all[i], t = c.querySelector('img').src; im.removeAttribute('src'); const ci = c.querySelector('img'); if (ci.crossOrigin) im.crossOrigin = ci.crossOrigin; else im.removeAttribute('crossorigin'); im.src = t; const f = new Image(); f.onload = () => { if (all[i] === c) im.src = c.dataset.src; }; f.src = c.dataset.src; cap.textContent = c.getAttribute('aria-label') === '참고 그림에 넣기' ? '' : c.getAttribute('aria-label'); put.textContent = api.has(c.dataset.src) ? '빼기' : '참고 그림에 넣기'; };
      const d = h('dialog.bigv', { onclose: () => { d.remove(); removeEventListener('keydown', key); }, onclick: e => { if (e.target === d) d.close(); } }, h('div.bimg', {}, im), h('div.bfoot', {}, h('button.link', { type: 'button', onclick: () => step(-1) }, '이전'), h('button.link', { type: 'button', onclick: () => step(1) }, '다음'), cap, h('span.sp'), tab !== 'mine' && h('button.link', { type: 'button', onclick: async () => { const c = all[i]; await Mine.link(c.dataset.src, cap.textContent); api.toast('내 자료에 담았어요'); } }, '내 자료에 담기'), h('button.btn', { type: 'button', onclick: () => d.close() }, '닫기'), put)); addEventListener('keydown', key); document.body.append(d); d.showModal(); paint();
    }
    const skel = n => h('div.sgrid', {}, Array.from({ length: n }, () => h('i.sk')));
    const fail = e => note(e && e.message === 'limit' ? '짧은 시간에 많이 찾아서 잠깐 막혔어요. 1분쯤 뒤에 다시 찾아 주세요.' : '검색이 되지 않았어요. 인터넷 연결을 확인해 주세요.', h('button.btn.sm', { type: 'button', onclick: run }, '다시 찾기'));
    /* 아무것도 찾기 전 */
    function start() {
      my++; const rec = store.get('sq', []), c = api.current(), chip = (t, f) => h('button.btn.sm', { type: 'button', onclick: () => go(f || t) }, t);
      body.replaceChildren(...[c && c.n && h('section', {}, h('h3', {}, '지금 그리는 캐릭터'), h('div.row', {}, chip(c.n), c.w && chip(c.w))), rec.length && h('section', {}, h('h3', {}, '최근에 찾은 말', h('button.link', { type: 'button', onclick: () => { store.set('sq', []); start(); } }, '모두 지우기')), h('div.row', {}, rec.map(t => chip(t)))), !rec.length && !c && note('이름을 치면 바로 찾아 줘요.')].filter(Boolean)); drawFoot();
    }
    function go(t) { if (tab === 'mine') { filter = String(t).trim(); return run(); } q = String(t).trim(); if (!q) return start(); inp.value = q; clr.hidden = false; sug.hidden = true; if (document.documentElement.classList.contains('touch')) inp.blur(); store.set('sq', [q, ...store.get('sq', []).filter(x => x !== q)].slice(0, 8)); run(); }
    async function run() {
      const id = ++my; photo = null; body.onscroll = null; drawTabs(); if (tab === 'google') return google(); if (tab === 'mine') return mine(id); body.replaceChildren(skel(12));
      try { if (tab === 'char') await chars(id); else await photos(id); } catch (e) { if (id === my) body.replaceChildren(fail(e)); } if (id === my) drawFoot();
    }
    async function chars(id) {
      const r = await Data.search(q); if (id !== my) return; const out = [];
      if (r.chars.length) out.push(h('section', {}, h('h3', {}, '캐릭터'), h('div.sgrid', {}, r.chars.map(c => cell(c.img, c.img, c.n || c.w)))));
      const cast = h('section'), works = r.works.length ? h('section', {}, h('h3', {}, '작품'), h('div.sworks', {}, r.works.map((w, i) => h('button', { type: 'button', 'aria-pressed': false, onclick: e => { works.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); show(w); } }, h('img', { src: w.img, alt: '' }), h('span', {}, w.w))))) : null;
      const show = async w => { cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), skel(8)); const grid = h('div.sgrid'), more = h('button.btn', { type: 'button', onclick: () => load() }, '더 보기'); let p = 1; const load = async () => { more.disabled = true; try { const c = await Data.cast(w.id, p++); if (id !== my) return; if (p === 2) cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), grid, more); grid.append(...c.chars.map(x => cell(x.img, x.img, x.n))); more.hidden = !c.more; if (!grid.children.length) cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), note('등록된 그림이 없어요.')); } catch (e) { p--; if (id === my && p === 1) cast.replaceChildren(fail(e)); } more.disabled = false; }; await load(); drawFoot(); };
      if (!r.chars.length && !r.works.length) return body.replaceChildren(note('캐릭터를 찾지 못했어요. 작품 이름으로 다시 찾아 보세요.', h('button.btn.sm', { type: 'button', onclick: () => { tab = 'google'; store.set('stab', tab); ph(); run(); } }, '구글에서 찾기')));
      if (works) out.push(works, cast); body.replaceChildren(...out); body.scrollTop = 0; if (works && r.chars.length < 8) works.querySelector('button').click();
    }
    async function photos(id) {
      const cols = h('div.sphoto'), end = h('i.send'), st = photo = { p: 1, busy: false, done: false };
      const load = async () => { if (st.busy || st.done || photo !== st) return; st.busy = true; const l = await Data.web(q, st.p++).catch(e => { if (st.p === 2) throw e; return []; }); if (id !== my) return; if (st.p === 2) { if (!l.length) { st.done = true; return body.replaceChildren(note('사진을 찾지 못했어요. 짧은 낱말로 다시 찾아 보세요.')); } body.replaceChildren(cols, end); body.scrollTop = 0; } cols.append(...l.map(i => cell(i.src, i.th))); st.done = !l.length || st.p > 12; st.busy = false; };
      await load(); body.onscroll = () => { if (photo === st && body.scrollTop + body.clientHeight > body.scrollHeight - 700) load(); };
    }
    /* ---- 구글 ---- 누른 그림은 확장 프로그램이 알려 준다 */
    let frame = null, linked = false;
    function google() {
      const wait = h('p.gwait', {}, '구글을 여는 중이에요'), need = h('div.need', { hidden: true }, h('span', {}, document.documentElement.classList.contains('touch') ? '그림을 길게 눌러 복사한 다음 붙여 넣기를 누르세요.' : '그림에서 마우스 오른쪽 단추를 눌러 ‘이미지 복사’를 고른 다음, 붙여 넣기를 누르세요.'), h('button.btn.main.sideb', { type: 'button', onclick: async () => { await api.paste(); drawFoot(); } }, '붙여 넣기'), !document.documentElement.classList.contains('touch') && h('span.sp'), /^(file:|http:)$/.test(location.protocol) && !document.documentElement.classList.contains('touch') && h('button.link', { type: 'button', onclick: e => { const o = need.querySelector('ol'); o.hidden = !o.hidden; e.target.textContent = o.hidden ? '누르기만 해도 들어가게 하기' : '접기'; } }, '누르기만 해도 들어가게 하기'), h('ol', { hidden: true }, h('li', {}, '바탕 화면의 ‘그려 줘’ 아이콘으로 연 창에서만 돼요.'), h('li', {}, '그 창에서도 안 되면 엣지가 도우미를 끈 거예요. 확장 프로그램 관리 화면에서 ‘개발자 모드’를 켜고 창을 닫았다가 다시 여세요.')));
      frame = h('iframe', { title: '구글 그림 검색', src: 'https://www.google.com/search?' + new URLSearchParams({ igu: 1, hl: 'ko', gl: 'kr', safe: 'active', udm: 2, q }), onload: () => setTimeout(() => { wait.remove(); if (!linked) need.hidden = false; }, 1500) }); body.replaceChildren(h('div.sgoogle', {}, need, wait, frame)); drawFoot();
    }
    /* 구글 칸이 자판을 붙잡고 있으면 붙여 넣기가 안 먹는다. 마우스가 칸 밖에서 움직이면 되찾아 온다 */
    addEventListener('mousemove', () => { if (frame && document.activeElement === frame) { el.tabIndex = -1; el.focus({ preventScroll: true }); } });
    addEventListener('message', e => {
      if (!frame || e.source !== frame.contentWindow || !/^https:\/\/www\.google\.(com|co\.kr)$/.test(e.origin) || !e.data || e.data.geuryeo !== 1) return; linked = true; drawFoot(); const n = body.querySelector('.need'); if (n) n.hidden = true;
      if (e.data.type === 'pick' && /^(https?:|data:image\/)/.test(e.data.src)) solo(e.data.src, /^(https?:|data:image\/)/.test(e.data.th) ? e.data.th : '', String(e.data.name || ''));
    });
    /* 그림만 화면 가득. 누르면 실제 크기 */
    function solo(src, th, name) {
      const im = h('img', { alt: name }); let use = src; const fit = () => d.classList.toggle('tiny', im.naturalWidth < innerWidth && im.naturalHeight < innerHeight);
      const put = h('button.btn.main', { type: 'button', onclick: async () => { put.disabled = true; if (api.has(use)) api.drop(use); else await api.add(use); d.close(); drawFoot(); } }, api.has(src) ? '빼기' : '참고 그림에 넣기');
      const d = h('dialog.solo', { onclose: () => d.remove() }, h('div.view', { onclick: () => d.classList.toggle('real') }, im), h('div.act', {}, h('button.btn', { type: 'button', onclick: () => d.close() }, '닫기'), h('button.btn', { type: 'button', onclick: async () => { await Mine.link(use, name); api.toast('내 자료에 담았어요'); d.close(); } }, '내 자료에 담기'), put));
      im.onload = fit; if (th) im.src = th; const big = new Image(); big.onload = () => { im.src = src; }; big.onerror = () => { if (th) { use = th; api.toast('원본이 막혀 있어서 작은 그림으로 보여 줘요', 3000); } else { d.close(); api.toast('이 그림은 열 수 없어요'); } }; big.src = src; document.body.append(d); d.showModal(); put.focus();
    }
    let filter = '';
    /* ---- 내 자료 ---- */
    let grp = '', wipe = null;
    async function put(files, g) { if (!files.length) return; const n = await Mine.add(files, g, (a, b) => { if (b > 3) api.toast(`${b}장 가운데 ${a}장 넣는 중`); }); api.toast(n ? `내 자료에 ${n}장 넣었어요` : '그림을 넣지 못했어요'); if (tab === 'mine') run(); }
    async function mine(id) {
      let a; try { a = await Mine.all(); } catch (_) { return body.replaceChildren(note('이 브라우저에서는 자료를 보관할 수 없어요. 일반 창에서 열어 주세요.')); } if (id !== my) return; const gs = [...new Set(a.map(x => x.g).filter(Boolean))]; if (!gs.includes(grp)) grp = '';
      const B = (t, f) => h('button.link', { type: 'button', onclick: f }, t), tools = h('div.sline', {}, gs.length ? [['', '전체'], ...gs.map(g => [g, g])].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': k === grp, onclick: () => { grp = k; run(); } }, t)) : h('span.t', {}, a.length ? `${a.length}장` : ''), h('span.sp'), ...(wipe ? [B(`${wipe.size}장 지우기`, async () => { if (!wipe.size) return; if (await Kit.sure(`내 자료에서 ${wipe.size}장을 지울까요?`, '지우기', '그대로 두기')) { for (const x of wipe) await Mine.del(x); wipe = null; run(); } }), B('그만', () => { wipe = null; run(); })] : [B('그림 넣기', async () => put(await Mine.pick())), Mine.canFolder && B('폴더째 넣기', async () => put(await Mine.pick(true))), a.length && B('정리', () => { wipe = new Set(); run(); })].filter(Boolean)));
      const L = a.filter(x => (!grp || x.g === grp) && (!filter || (x.name + x.g).normalize('NFC').toLowerCase().includes(filter.normalize('NFC').toLowerCase()))); body.replaceChildren(tools, a.length ? (L.length ? h('div.sphoto' + (wipe ? '.wiping' : ''), {}, L.map(x => { const c = cell(x.src, x.src, x.name); if (wipe) { const b = c.querySelector('.cell'), n = b.cloneNode(true); n.querySelector('img').classList.add('ok'); n.setAttribute('aria-pressed', false); n.removeAttribute('data-src'); n.onclick = () => { wipe.has(x.id) ? wipe.delete(x.id) : wipe.add(x.id); n.setAttribute('aria-pressed', wipe.has(x.id)); tools.querySelectorAll('.link')[0].textContent = `${wipe.size}장 지우기`; }; c.replaceChildren(n); } return c; })) : note('맞는 자료가 없어요.')) : h('div.shelp', {}, h('p', {}, '자주 보는 자세나 자료 그림을 모아 두는 곳이에요.'), h('p.sm', {}, '그림을 여러 장 넣거나, 이 창에 끌어다 놓거나, 복사해서 붙여 넣으세요. 이 브라우저에만 보관돼요.'))); drawFoot();
    }
    el.addEventListener('dragover', e => { if (tab === 'mine') { e.preventDefault(); e.stopPropagation(); } }); el.addEventListener('drop', e => { const f = [...e.dataTransfer.files]; if (tab !== 'mine' || !f.length) return; e.preventDefault(); e.stopPropagation(); document.querySelectorAll('.dropping').forEach(x => x.classList.remove('dropping')); tab = 'mine'; store.set('stab', tab); ph(); put(f); });
    /* 치는 동안 이름을 바로 보여 준다 */
    let at = -1; inp.addEventListener('input', () => { clr.hidden = !inp.value; at = -1; if (tab === 'mine') { filter = inp.value.trim(); return run(); } const L = tab === 'google' ? [] : Data.suggest(inp.value); sug.hidden = !L.length; sug.replaceChildren(...L.map(([t, k]) => h('button', { type: 'button', onpointerdown: e => e.preventDefault(), onclick: () => { go(t); } }, h('b', {}, t), h('small', {}, k)))); });
    inp.addEventListener('keydown', e => { const L = [...sug.children]; if (e.isComposing || sug.hidden || !L.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L.forEach((b, i) => b.classList.toggle('at', i === at)); } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); L[at].click(); } });
    inp.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; }, 120)); inp.addEventListener('focus', () => { if (inp.value && inp.value !== q) inp.dispatchEvent(new Event('input')); });
    drawTabs(); ph(); if (tab === 'mine') run(); else start(); return { get tab() { return tab; }, put, el, open() { drawFoot(); if (tab === 'mine') run(); else if (!q) start(); if (!document.documentElement.classList.contains('touch')) { inp.focus(); inp.select(); } }, refresh: drawFoot };
  }
  window.Search = Search;
})();
