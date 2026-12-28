/* 들어오면 바로 캐릭터 하나가 뜬다. 캐릭터 찾기, 그린 그림 */
'use strict';
(function () {
  const { h } = window, { drop, sure, copyBox } = Kit, { icon, toast, seg } = UI, { store, settings } = Data, page = document.getElementById('page'), studio = document.getElementById('studio');
  let queue = store.get('queue7', []), busy = false, route = '', pending = null;
  const save = () => store.set('queue7', queue), setS = o => store.set('set', Object.assign(settings(), o)), uid = () => Math.random().toString(36).slice(2);
  const pic = c => h('img', { crossOrigin: 'anonymous', src: c.img, alt: '', title: c.n, onerror: e => { const i = e.target; if (i.crossOrigin) { i.removeAttribute('crossorigin'); i.src = c.img; } } }), secOf = q => q.s || Brush.clamp(+settings().time || 120, 10, 300);

  /* ---- 캐릭터는 항상 몇 명 앞서 받아 두고 그림도 미리 불러온다. 그래야 바로바로 넘어간다 ---- */
  async function make() { const c = await Data.randomChar(queue.map(q => q.c)); const i = new Image(); i.crossOrigin = 'anonymous'; i.src = c.img; return { id: uid(), c }; }
  async function top() { if (busy) return; busy = true; try { while (queue.length < 5) { queue.push(await make()); save(); } } catch (e) { if (e.message === 'limit') setTimeout(top, 30000); } busy = false; }
  function draw(q) { const next = () => { queue = queue.filter(x => x.id !== q.id); save(); start(); }; Draw.open({ c: q.c, sec: secOf(q), memo: settings().memo, own: q.own, from: q.from, cont: q.cont }, { skip: next, next, options }); }
  async function start() {
    const p = pending; pending = null; if (p) return draw(p); if (queue.length) { draw(queue[0]); return top(); }
    const wait = m => { Draw.close(); page.replaceChildren(h('section.empty', {}, h('p', {}, m || '캐릭터를 불러오는 중이에요'), m && h('button.btn.main', { type: 'button', onclick: start }, '다시 불러오기'))); }; wait();
    try { queue.push(await make()); save(); if (route === 'home') draw(queue[0]); top(); } catch (e) { if (route === 'home') wait(e.message === 'limit' ? '너무 빨리 넘겨서 잠깐 막혔어요. 1분쯤 뒤에 다시 눌러 주세요.' : '캐릭터를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  }
  /* 설정은 버튼 안에 숨겨 둔다 */
  function options() {
    const s = settings(), favs = store.get('favs', []), sel = (l, v, it, on) => h('div.opt', {}, h('span', {}, l), drop(it, v, on, l)), chk = (l, on, f) => { const p = h('label.pill' + (on ? '.on' : ''), {}, h('input', { type: 'checkbox', checked: on, onchange: e => { f(e.target); p.classList.toggle('on', e.target.checked); } }), l); return p; }, fresh = () => { queue = queue.slice(0, 1); save(); top(); toast('다음 캐릭터부터 바뀌어요'); };
    return h('div.optbox', {}, sel('그리는 시간', +s.time || 120, [[30, '30초'], [60, '60초'], [90, '90초'], [120, '120초'], [180, '180초'], [300, '300초']], v => { setS({ time: v }); toast('다음 캐릭터부터 바뀌어요'); }), sel('캐릭터', s.from, [['any', '아무나'], ['fav', `찜한 캐릭터만 (${favs.length})`]], v => { if (v === 'fav' && !favs.length) return toast('캐릭터 찾기에서 먼저 찜해 주세요'); setS({ from: v }); fresh(); }),
      h('div.oset', {}, chk('보내면 바로 다음', s.auto, i => setS({ auto: i.checked })), chk('20초 보고 외워서', s.memo, i => setS({ memo: i.checked }))));
  }

  /* ---- 찜 ---- */
  const isFav = id => store.get('favs', []).some(c => c.id === id);
  function favBtn(c) { const b = h('button.btn.fav', { type: 'button', 'aria-pressed': isFav(c.id), onclick: () => { let f = store.get('favs', []); f = isFav(c.id) ? f.filter(x => x.id !== c.id) : [...f, c]; store.set('favs', f); b.setAttribute('aria-pressed', isFav(c.id)); b.lastChild.textContent = isFav(c.id) ? '찜함' : '찜하기'; } }, icon('star'), h('span', {}, isFav(c.id) ? '찜함' : '찜하기')); return b; }

  /* ---- 캐릭터 찾기 ---- */
  let fq = '', ft = 0;
  function find() {
    const inp = h('input', { type: 'search', value: fq, placeholder: '캐릭터나 작품 이름', 'aria-label': '캐릭터나 작품 이름' }), out = h('div.found'), file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (file.files[0]) own(file.files[0]); file.value = ''; } }), show = (...k) => out.replaceChildren(...k.flat().filter(Boolean));
    const grid = cs => h('ul.chars', {}, cs.map(c => h('li', {}, h('button.ch', { type: 'button', onclick: () => detail(c) }, pic(c), h('b', {}, c.n), c.w && h('span', {}, c.w))))), favs = () => { const f = store.get('favs', []); show(f.length ? [h('h2', {}, '찜한 캐릭터'), grid(f)] : h('p.note', {}, '한글로 찾으면 돼요. 캐릭터가 안 나오면 작품 이름으로 찾아 보세요.')); };
    const limit = e => e.message === 'limit' ? '짧은 시간에 많이 찾아서 잠깐 막혔어요. 1분쯤 뒤에 다시 찾아 주세요.' : '검색이 되지 않았어요. 인터넷 연결을 확인해 주세요.';
    const run = async () => { fq = inp.value.trim(); if (!fq) return favs(); const my = ++ft; show(h('p.note', {}, '찾는 중')); try { const r = await Data.search(fq); if (my !== ft) return; if (!r.chars.length && !r.works.length) return show(h('p.note', {}, '찾지 못했어요. 작품 이름으로 다시 찾아 보세요.')); show(r.chars.length && h('h2', {}, '캐릭터'), r.chars.length && grid(r.chars), r.works.length && h('h2', {}, '작품'), r.works.length && h('ul.works', {}, r.works.map(w => h('li', {}, h('button', { type: 'button', onclick: () => castOf(w) }, h('img', { src: w.img, alt: '' }), h('span', {}, h('b', {}, w.w), h('small', {}, w.f))))))); } catch (e) { if (my === ft) show(h('p.note', {}, limit(e))); } };
    const castOf = async w => { const my = ++ft, ul = h('div'), note = h('p.note'), more = h('button.btn', { type: 'button', onclick: () => load() }, '더 보기'); let p = 1; show(h('h2', {}, w.w), ul, note, more); scrollTo(0, 0); const load = async () => { more.hidden = true; note.textContent = '불러오는 중'; try { const r = await Data.cast(w.id, p++); if (my !== ft) return; ul.append(grid(r.chars)); more.hidden = !r.more; more.textContent = '더 보기'; note.textContent = p === 2 && !r.chars.length ? '등록된 캐릭터 그림이 없어요.' : ''; } catch (e) { p--; if (my !== ft) return; more.hidden = false; more.textContent = '다시 불러오기'; note.textContent = limit(e); } }; load(); };
    page.replaceChildren(h('form.search', { onsubmit: e => { e.preventDefault(); run(); } }, inp, h('button.btn.main', {}, icon('magnifying-glass'), '찾기'), h('button.btn', { type: 'button', onclick: () => file.click() }, icon('upload-simple'), '내 그림 올리기'), file), out); if (fq) run(); else favs(); if (matchMedia('(hover:hover)').matches) inp.focus();
  }
  function dialog(...k) { const d = h('dialog', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, k); document.body.append(d); d.showModal(); return d; }
  function detail(c, isOwn) {
    const who = h('input', { type: 'text', maxLength: 16, placeholder: '내 이름 (쓰지 않아도 돼요)', 'aria-label': '내 이름' }); let sec = Brush.clamp(+settings().time || 120, 30, 300); const times = [[30, '30초'], [60, '60초'], [120, '120초'], [180, '180초'], [300, '300초']], sg = () => seg(times, sec, v => { sec = v; }), box = h('div', {}, sg());
    const mk = () => ({ id: uid(), c, s: sec });
    const d = dialog(h('div.dpic', {}, pic(c)), h('div.dtxt', {}, h('h2', {}, c.n), c.w && h('p.work', {}, c.w), !isOwn && h('div.row', {}, favBtn(c)), h('div.fld', {}, '시간', box),
      h('div.row', {}, h('button.btn.main', { type: 'button', onclick: () => { d.close(); pending = Object.assign(mk(), { own: isOwn, fix: true }); if (location.hash === '#home') go(); else location.hash = '#home'; } }, icon('pencil-simple'), '그리기'), h('button.btn', { type: 'button', onclick: () => d.close() }, '닫기')),
      !isOwn && /^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) && h('details', {}, h('summary', {}, '친구한테 이 캐릭터 보내기'), h('div.row', {}, who, h('button.btn', { type: 'button', onclick: async () => { if (!/^https?:/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return toast('인터넷에 올린 뒤부터 친구가 링크를 열 수 있어요.', 4000); const q = mk(), u = location.origin + location.pathname + '#ask=' + encodeURIComponent(JSON.stringify([c.id, q.s, who.value.trim()])); try { await navigator.clipboard.writeText(u); toast('링크를 복사했어요'); } catch (_) { copyBox(u); } } }, '링크 복사')))));
  }
  function own(f) { if (!f.type.startsWith('image/')) return toast('그림 파일만 올릴 수 있어요'); detail({ id: 'own', n: '내가 올린 그림', j: '', w: '', img: URL.createObjectURL(f) }, true); }
  addEventListener('paste', e => { if (!studio.hidden) return; const f = [...(e.clipboardData || {}).files || []].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); own(f); } });
  addEventListener('dragover', e => { if (studio.hidden) e.preventDefault(); }); addEventListener('drop', e => { if (!studio.hidden) return; e.preventDefault(); const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (f) own(f); });

  const album = () => window.Album(page, q => { pending = Object.assign({ id: uid(), fix: false }, q); location.hash = '#home'; });

  async function go() {
    const m = location.hash.match(/^#ask=(.+)/); if (m) { history.replaceState(null, '', '#home'); try { const [id, s, who] = JSON.parse(decodeURIComponent(m[1])), c = await Data.one(+id); if (!c) throw 0; queue.unshift({ id: uid(), c, s: Brush.clamp(+s || 120, 10, 300), from: String(who || '친구').slice(0, 16) }); save(); } catch (_) { toast('링크를 열지 못했어요. 링크를 다시 받아 주세요.', 4000); } }
    route = ['home', 'find', 'album'].find(r => location.hash === '#' + r) || 'home'; if (!studio.hidden) Draw.close(); document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); ({ home: start, find, album })[route](); scrollTo(0, 0);
  }
  addEventListener('hashchange', go); go();
})();
