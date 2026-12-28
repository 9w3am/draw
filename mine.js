/* 내 자료(이 브라우저에 보관) */
'use strict';
(function () {
  const open = () => new Promise((ok, no) => { const r = indexedDB.open('drawref', 1); r.onupgradeneeded = () => r.result.createObjectStore('ref', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (m, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('ref', m), r = f(t.objectStore('ref')); t.oncomplete = () => { ok(r && r.result); d.close(); }; t.onerror = t.onabort = () => { no(t.error); d.close(); }; }); };
  /* 큰 사진은 긴 쪽 1600으로 줄여서 자리를 아낀다 */
  async function small(file) {
    const u = URL.createObjectURL(file); try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('img')); i.src = u; }), W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 1600 / Math.max(W, H)); if (!W) throw Error('img');
      if (k === 1 && file.size < 900000) return { buf: await new Response(file).arrayBuffer(), type: file.type || 'image/png' };
      const c = Brush.mk(W * k, H * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); return { buf: await new Response(b).arrayBuffer(), type: 'image/jpeg' };
    } finally { URL.revokeObjectURL(u); }
  }
  const urls = new Map();
  const Mine = {
    async add(files, group = '', tick) { let n = 0; const L = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name || '')); for (const f of L) { try { const d = await small(f); await tx('readwrite', s => s.add({ ...d, name: (f.name || '붙여 넣은 그림').replace(/\.\w+$/, ''), g: group || ((f.webkitRelativePath || '').split('/').slice(-2, -1)[0] || ''), when: Date.now() + n })); n++; } catch (_) { } if (tick) tick(n, L.length); } return n; },
    link: (src, name) => tx('readwrite', s => s.add({ url: src, name: name || '', g: '', when: Date.now() })),
    async all() { const a = await tx('readonly', s => s.getAll()); return a.sort((x, y) => y.when - x.when).map(o => { if (o.url) return { id: o.id, src: o.url, name: o.name, g: o.g }; if (!urls.has(o.id)) urls.set(o.id, URL.createObjectURL(new Blob([o.buf], { type: o.type }))); return { id: o.id, src: urls.get(o.id), name: o.name, g: o.g }; }); },
    del: id => tx('readwrite', s => s.delete(id)).then(() => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } }),
    /* 폴더째 넣기: 지원하는 브라우저는 폴더 고르기 창, 아니면 여러 장 고르기 */
    pick(folder) { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; if (folder && 'webkitdirectory' in i) i.webkitdirectory = true; i.onchange = () => ok([...i.files]); i.addEventListener('cancel', () => ok([])); i.click(); }); },
    canFolder: 'webkitdirectory' in document.createElement('input') && !document.documentElement.classList.contains('touch'),
  };
  window.Mine = Mine;
})();
