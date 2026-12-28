/* 그림 검색 창. 누르면 참고 그림에 들어가고, 다시 누르면 빠진다. */
'use strict';
(function () {
  const { h } = window, HOT = ['손 자세', '앉은 자세', '뛰는 자세', '옷 주름', '교복', '한복', '우산', '고양이', '벚꽃', '검'];
  function Search(api) {
    const { store, icon } = api; let tab = store.get('stab', 'char'), q = '', my = 0, photo = null;
    const inp = h('input', { type: 'search', placeholder: '캐릭터, 작품, 자세', 'aria-label': '그림 검색', enterKeyHint: 'search', autocomplete: 'off' }), clr = h('button.sx', { type: 'button', 'aria-label': '지우기', hidden: true, onclick: () => { inp.value = ''; clr.hidden = true; sug.hidden = true; q = ''; inp.focus(); start(); } }, icon('x')), sug = h('div.ssug', { hidden: true }), body = h('div.sbody'), foot = h('div.sfoot'), tabs = h('div.stabs');
    const form = h('form.sform', { onsubmit: e => { e.preventDefault(); go(inp.value); } }, h('span.sfield', {}, icon('magnifying-glass'), inp, clr), h('button.btn.main', {}, '찾기'));
    const el = h('div.pb.psearch', {}, form, sug, tabs, body, foot);
    const note = (t, b) => h('div.snote', {}, h('p', {}, t), b);
    const drawTabs = () => tabs.replaceChildren(api.seg([['char', '캐릭터'], ['photo', '사진'], ['google', '구글']], tab, v => { tab = v; store.set('stab', v); if (q) run(); else start(); }));
    function drawFoot() { const n = api.count(); foot.replaceChildren(h('span', {}, n ? `참고 그림에 ${n}장 넣었어요` : '그림을 누르면 참고 그림에 들어가요'), h('button.btn.sm' + (n ? '.main' : ''), { type: 'button', onclick: api.close }, '다 됐어요')); body.querySelectorAll('.cell').forEach(c => c.setAttribute('aria-pressed', api.has(c.dataset.src))); }
    const cell = (src, th, name) => { const b = h('button.cell', { type: 'button', 'aria-label': name || '참고 그림에 넣기', 'aria-pressed': api.has(src), 'data-src': src, onclick: async () => { if (b.classList.contains('busy')) return; if (api.has(src)) api.drop(src); else { b.classList.add('busy'); const ok = await api.add(src) || (th !== src && await api.add(th, src)); b.classList.remove('busy'); if (!ok) return; } drawFoot(); } }, h('img', { crossOrigin: 'anonymous', loading: 'lazy', src: th, alt: '', onload: e => { e.target.classList.add('ok'); }, onerror: e => { const i = e.target; if (i.crossOrigin) { i.removeAttribute('crossorigin'); i.src = th; } else b.remove(); } }), h('i.ck', {}, icon('check')), name && h('span', {}, name)); return b; };
    const skel = n => h('div.sgrid', {}, Array.from({ length: n }, () => h('i.sk')));
    const fail = e => note(e && e.message === 'limit' ? '짧은 시간에 많이 찾아서 잠깐 막혔어요. 1분쯤 뒤에 다시 찾아 주세요.' : '검색이 되지 않았어요. 인터넷 연결을 확인해 주세요.', h('button.btn.sm', { type: 'button', onclick: run }, '다시 찾기'));
    /* 아무것도 찾기 전 */
    function start() {
      my++; const rec = store.get('sq', []), c = api.current(), chip = (t, f) => h('button.btn.sm', { type: 'button', onclick: () => go(f || t) }, t);
      body.replaceChildren(...[c && c.n && h('section', {}, h('h3', {}, '지금 그리는 캐릭터'), h('div.row', {}, chip(c.n), c.w && chip(c.w))), rec.length && h('section', {}, h('h3', {}, '최근에 찾은 말', h('button.link', { type: 'button', onclick: () => { store.set('sq', []); start(); } }, '모두 지우기')), h('div.row', {}, rec.map(t => chip(t)))), h('section', {}, h('h3', {}, '자세와 자료'), h('div.row', {}, HOT.map(t => h('button.btn.sm', { type: 'button', onclick: () => { tab = 'photo'; store.set('stab', tab); drawTabs(); go(t); } }, t))))].filter(Boolean)); drawFoot();
    }
    function go(t) { q = String(t).trim(); if (!q) return start(); inp.value = q; clr.hidden = false; sug.hidden = true; if (document.documentElement.classList.contains('touch')) inp.blur(); store.set('sq', [q, ...store.get('sq', []).filter(x => x !== q)].slice(0, 8)); run(); }
    async function run() {
      const id = ++my; photo = null; drawTabs(); if (tab === 'google') return google(); body.replaceChildren(skel(12));
      try { if (tab === 'char') await chars(id); else await photos(id); } catch (e) { if (id === my) body.replaceChildren(fail(e)); } if (id === my) drawFoot();
    }
    async function chars(id) {
      const r = await Data.search(q); if (id !== my) return; const out = [];
      if (r.chars.length) out.push(h('section', {}, h('h3', {}, '캐릭터'), h('div.sgrid', {}, r.chars.map(c => cell(c.img, c.img, c.n || c.w)))));
      const cast = h('section'), works = r.works.length ? h('section', {}, h('h3', {}, '작품'), h('div.sworks', {}, r.works.map((w, i) => h('button', { type: 'button', 'aria-pressed': false, onclick: e => { works.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); show(w); } }, h('img', { src: w.img, alt: '' }), h('span', {}, w.w))))) : null;
      const show = async w => { cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), skel(8)); const grid = h('div.sgrid'), more = h('button.btn', { type: 'button', onclick: () => load() }, '더 보기'); let p = 1; const load = async () => { more.disabled = true; try { const c = await Data.cast(w.id, p++); if (id !== my) return; if (p === 2) cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), grid, more); grid.append(...c.chars.map(x => cell(x.img, x.img, x.n))); more.hidden = !c.more; if (!grid.children.length) cast.replaceChildren(h('h3', {}, w.w + ' 등장인물'), note('등록된 그림이 없어요.')); } catch (e) { p--; if (id === my && p === 1) cast.replaceChildren(fail(e)); } more.disabled = false; }; await load(); drawFoot(); };
      if (!r.chars.length && !r.works.length) return body.replaceChildren(note('캐릭터를 찾지 못했어요. 작품 이름으로 찾거나 구글에서 찾아 보세요.', h('button.btn.sm', { type: 'button', onclick: () => { tab = 'google'; run(); } }, '구글에서 찾기')));
      if (works) out.push(works, cast); body.replaceChildren(...out); body.scrollTop = 0; if (works && r.chars.length < 8) works.querySelector('button').click();
    }
    async function photos(id) {
      const cols = h('div.sphoto'), end = h('i.send'), st = photo = { p: 1, busy: false, done: false };
      const load = async () => { if (st.busy || st.done || photo !== st) return; st.busy = true; const l = await Data.images(q, st.p++).catch(e => { if (st.p === 2) throw e; return []; }); if (id !== my) return; if (st.p === 2) { if (!l.length) { st.done = true; return body.replaceChildren(note('사진을 찾지 못했어요. 짧은 낱말로 다시 찾아 보세요.')); } body.replaceChildren(cols, end); body.scrollTop = 0; } cols.append(...l.map(i => cell(i.src, i.th))); st.done = !l.length || st.p > 8; st.busy = false; };
      await load(); body.onscroll = () => { if (photo === st && body.scrollTop + body.clientHeight > body.scrollHeight - 700) load(); };
    }
    /* 구글 창 안은 우리가 만질 수 없어서, 가져오는 방법을 기기에 맞게 알려 준다 */
    function google() {
      const t = document.documentElement.classList.contains('touch'); body.replaceChildren(h('div.sgoogle', {}, h('div.sway', {}, h('p', {}, t ? '그림을 길게 눌러 복사한 다음 붙여 넣기를 누르세요.' : '그림을 옆의 참고 그림으로 끌어다 놓으세요. 복사해서 붙여 넣어도 돼요.'), h('button.btn.sm', { type: 'button', onclick: async () => { await api.paste(); drawFoot(); } }, icon('clipboard-text'), '붙여 넣기')), h('iframe', { title: '구글 그림 검색', referrerPolicy: 'no-referrer', src: 'https://www.google.com/search?' + new URLSearchParams({ igu: 1, hl: 'ko', gl: 'kr', safe: 'active', tbm: 'isch', q }) }))); drawFoot();
    }
    /* 치는 동안 이름을 바로 보여 준다 */
    let at = -1; inp.addEventListener('input', () => { clr.hidden = !inp.value; at = -1; const L = Data.suggest(inp.value); sug.hidden = !L.length; sug.replaceChildren(...L.map(([t, k]) => h('button', { type: 'button', onpointerdown: e => e.preventDefault(), onclick: () => { if (tab === 'photo') { tab = 'char'; } go(t); } }, h('b', {}, t), h('small', {}, k)))); });
    inp.addEventListener('keydown', e => { const L = [...sug.children]; if (e.isComposing || sug.hidden || !L.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L.forEach((b, i) => b.classList.toggle('at', i === at)); } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); L[at].click(); } });
    inp.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; }, 120)); inp.addEventListener('focus', () => { if (inp.value && inp.value !== q) inp.dispatchEvent(new Event('input')); });
    drawTabs(); start(); return { el, open() { drawFoot(); if (!q) start(); if (!document.documentElement.classList.contains('touch')) { inp.focus(); inp.select(); } }, refresh: drawFoot };
  }
  window.Search = Search;
})();
