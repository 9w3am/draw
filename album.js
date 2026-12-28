/* 그린 그림: 저장, 삭제, 여러 장 고르기, 나란히 저장, 이어서 그리기 */
'use strict';
(function () {
  const { h } = window, { icon, toast } = UI, { drop, sure } = Kit, { store } = Data;
  const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.test(navigator.userAgent), pad = n => String(n).padStart(2, '0'), stamp = t => { const d = new Date(t); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; };
  const who = p => Data.plainName(p.c), work = p => Data.plain(p.c.w || ''), fname = (p, k = '') => `${(who(p) || '그림').replace(/[\\/:*?"<>|]/g, '')}_${k}${stamp(p.when)}.png`;
  /* 앱 안 브라우저처럼 내려받기가 막힌 곳에서는 길게 눌러 저장하게 보여 준다 */
  function save(blob, name) {
    if (window.NATIVE) { const f = new FileReader(); f.onload = () => NATIVE({ t: 'save', name, type: blob.type || 'image/png', data: f.result.split(',')[1] }).then(r => toast(r.ok ? (blob.type === 'application/zip' ? '다운로드 폴더에 저장했어요' : '갤러리에 저장했어요') : '저장하지 못했어요')); f.readAsDataURL(blob); return; }
    if (IN_APP || !('download' in HTMLAnchorElement.prototype)) { const f = new FileReader(); f.onload = () => { const d = h('dialog.sure', { onclose: () => d.remove() }, h('p', {}, '그림을 길게 눌러 저장해 주세요'), h('img.hold', { src: f.result, alt: '' }), h('div.row', {}, h('button.btn.main', { type: 'button', onclick: () => d.close() }, '닫기'))); document.body.append(d); d.showModal(); }; f.readAsDataURL(blob); return; }
    const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name, style: 'display:none' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  }
  /* 여러 장은 압축 파일 하나로 묶는다 */
  const T = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0; } return t; })();
  async function zip(files) {
    const out = [], dir = [], enc = new TextEncoder(); let at = 0; const used = new Set();
    for (let [name, blob] of files) { while (used.has(name)) name = name.replace(/(\.png)$/, '_1$1'); used.add(name); const d = new Uint8Array(await new Response(blob).arrayBuffer()), n = enc.encode(name); let c = ~0; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ c >>> 8; c = ~c >>> 0;
      const H = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const w2 = x => { v.setUint16(o, x, true); o += 2; }, w4 = x => { v.setUint32(o, x, true); o += 4; }; w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x21); w4(c); w4(d.length); w4(d.length); w2(n.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(at); } return new Uint8Array(v.buffer); };
      out.push(H(0x04034b50), n, d); dir.push(H(0x02014b50, true), n); at += 30 + n.length + d.length; }
    const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
  }
  const img = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function pair(p) { const u = URL.createObjectURL(p.blob); try { const [a, b] = await Promise.all([img(p.c.img), img(u)]), H = 1200, w = a.naturalWidth / a.naturalHeight * H | 0, z = b.naturalWidth / b.naturalHeight * H | 0, c = Brush.mk(w + z + 24, H), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, H); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, H); g.drawImage(b, w + 24, 0, z, H); return await new Promise(ok => c.toBlob(ok, 'image/png')); } finally { URL.revokeObjectURL(u); } }
  /* 지운 뒤 잠깐 동안 되살릴 수 있다 */
  let bar; function undoBar(list, back) { if (bar) bar.remove(); const b = bar = h('div.undo', { role: 'status' }, h('span', {}, `${list.length}장을 지웠어요`), h('button', { type: 'button', onclick: async () => { b.remove(); for (const p of list) await Data.album.put(p); toast('되살렸어요'); back(); } }, '되살리기')); document.body.append(b); setTimeout(() => b.remove(), 8000); }

  let urls = [], sel = null, my = 0;
  async function Album(page, go) {
    const id = ++my, again = () => Album(page, go); let all; try { all = await Data.album.all(); } catch (_) { return page.replaceChildren(h('p.note', {}, '이 브라우저에서는 보관함을 쓸 수 없어요. 사생활 보호 창이라면 일반 창에서 열어 주세요.')); } if (id !== my || location.hash !== '#album') return;
    urls.forEach(URL.revokeObjectURL); urls = []; if (!all.length) { sel = null; return page.replaceChildren(h('section.empty', {}, h('p', {}, '아직 그린 그림이 없어요'), h('a.btn.main', { href: '#home' }, '그리러 가기'))); }
    const sort = store.get('sort', 'new'); all.sort((a, b) => sort === 'old' ? a.when - b.when : sort === 'name' ? who(a).localeCompare(who(b), 'ko') : b.when - a.when); all.forEach(p => { p.u = URL.createObjectURL(p.blob); urls.push(p.u); });
    const chosen = () => all.filter(p => sel && sel.has(p.id)), clean = p => { const o = Object.assign({}, p); delete o.u; return o; };
    const kill = async L => { if (L.length > 1 && !await sure(`${L.length}장을 지울까요?`, '지우기', '그대로 두기')) return false; for (const p of L) await Data.album.del(p.id); if (sel) L.forEach(p => sel.delete(p.id)); undoBar(L.map(clean), again); again(); return true; };
    const saveMany = async L => { if (!L.length) return toast('고른 그림이 없어요'); if (L.length === 1) return save(L[0].blob, fname(L[0])); if (IN_APP) return toast('이 앱에서는 한 장씩만 저장할 수 있어요. 다른 브라우저로 열어 주세요.', 4000); toast(`${L.length}장을 묶는 중이에요`); save(await zip(L.map(p => [fname(p), p.blob])), `그린그림_${stamp(Date.now())}.zip`); };
    const B = (t, f, main, i) => h('button.btn' + (main ? '.main' : ''), { type: 'button', onclick: f }, i && icon(i), t), tool = h('div.atool');
    const tools = () => { const n = chosen().length; tool.replaceChildren(...(sel ? [h('b', {}, `${n}장 골랐어요`), h('span.sp'), B(n === all.length ? '모두 풀기' : '모두 고르기', () => { sel = new Set(n === all.length ? [] : all.map(p => p.id)); marks(); }), B('저장', () => saveMany(chosen()), false, 'download-simple'), B('삭제', () => n ? kill(chosen()) : toast('고른 그림이 없어요'), false, 'trash'), B('그만', () => { sel = null; again(); }, true)] : [h('b', {}, `${all.length}장`), h('span.sp'), drop([['new', '최신순'], ['old', '오래된 순'], ['name', '이름순']], sort, v => { store.set('sort', v); again(); }, '정렬'), B('여러 장 고르기', () => { sel = new Set(); again(); }), B('모두 저장', () => saveMany(all), false, 'download-simple'), B('모두 삭제', () => kill(all), false, 'trash')])); };
    const list = h('ul.album' + (sel ? '.picking' : '')), marks = () => { list.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-pressed', !!sel && sel.has(+b.dataset.id))); tools(); };
    list.append(...all.map((p, i) => h('li', {}, h('button.ch', { type: 'button', 'data-id': p.id, onclick: () => { if (sel) { sel.has(p.id) ? sel.delete(p.id) : sel.add(p.id); marks(); } else view(i); } }, h('img', { src: p.u, alt: '', loading: 'lazy' }), h('i.ck', {}, icon('check')), h('b', {}, who(p) || '이름 없음'), h('span', {}, work(p))), !sel && h('div.aact', {}, UI.ib('download-simple', '저장', () => save(p.blob, fname(p))), UI.ib('trash', '삭제', () => kill([p]))))));
    page.replaceChildren(tool, list, h('p.note', {}, '그림은 이 브라우저에만 보관돼요. 아끼는 그림은 꼭 저장해 두세요.')); marks();
    function view(i) {
      const p = all[i], d = h('dialog.aview', { onclose: () => { d.remove(); removeEventListener('keydown', key); }, onclick: e => { if (e.target === d) d.close(); } }), step = k => { const n = (i + k + all.length) % all.length; d.close(); view(n); }, key = e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); }; addEventListener('keydown', key);
      const sh = navigator.canShare && (() => { try { const f = new File([p.blob], fname(p), { type: 'image/png' }); return navigator.canShare({ files: [f] }) && f; } catch (_) { return null; } })(), ref = p.c.img && h('img.aref', { src: p.c.img, alt: '참고 그림', onerror: e => e.target.remove() });
      const act = (ic, t, f) => h('button.btn', { type: 'button', onclick: f }, icon(ic), t);
      d.append(h('div.apic', {}, h('img', { src: p.u, alt: '내가 그린 그림' }), ref), h('div.dtxt', {}, h('div', {}, h('p.work', {}, work(p)), h('h2', {}, who(p) || '이름 없음')), h('p.note', {}, `${new Date(p.when).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: 'numeric' })}, ${Math.round(p.used)}초 걸렸어요`),
        h('div.agrid', {}, act('download-simple', '저장', () => save(p.blob, fname(p))), p.c.img && act('square-half', '나란히 저장', async () => { try { save(await pair(p), fname(p, '나란히_')); } catch (_) { toast('참고 그림을 불러오지 못했어요'); } }), act('copy', '복사', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': p.blob })]); toast('복사했어요'); } catch (_) { toast('이 브라우저에서는 복사할 수 없어요. 저장을 눌러 주세요.', 3000); } }), sh && act('paper-plane-right', '보내기', () => navigator.share({ files: [sh] }).catch(() => { })), p.c.img && act('pencil-simple', '이어서 그리기', () => { d.close(); go({ c: p.c, cont: p.blob }); }), p.c.img && act('arrow-clockwise', '새로 그리기', () => { d.close(); go({ c: p.c }); }), act('trash', '삭제', () => { d.close(); kill([p]); })),
        h('div.row.astep', {}, all.length > 1 && h('button.btn', { type: 'button', onclick: () => step(-1) }, '이전'), all.length > 1 && h('button.btn', { type: 'button', onclick: () => step(1) }, '다음'), h('span.sp'), h('button.btn.main', { type: 'button', onclick: () => d.close() }, '닫기')))); document.body.append(d); d.showModal();
    }
  }
  window.Album = Album; window.Save = save;
})();
