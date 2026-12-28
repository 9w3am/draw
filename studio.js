/* 캔버스: 종이 한 장, 되돌리기, 화면 이동, 펜 입력. 레이어는 일부러 없다(최대 300초짜리 그림). */
'use strict';
(function () {
  const { Stroke, stamp, mk, clamp } = Brush;
  const PI = Math.PI;

  class Studio {
    constructor(area, disp) {
      this.area = area; this.disp = disp; this.dx = disp.getContext('2d');
      this.tool = 'brush'; this.brush = Object.assign({}, Brush.BRUSHES[0]); this.sym = 'none'; this.gradKind = 'line'; this.eraser = Object.assign({}, Brush.BRUSHES.find(b => b.id === 'er1'));
      this.color = '#000000'; this.curve = [0, .25, .5, .75, 1]; this.range = [0, 1]; this.auto = true; this.heard = []; this.penTime = -1e9; this.mousePressure = true; this.finger = 'auto'; this.quick = true; this.grid = false; this.locked = true;
      this.view = { x: 0, y: 0, s: 1, r: 0, f: 1 }; this.touches = new Map(); this.on = {}; this.keys = {};
      this.bind(); this.setup(1000, 1300);
      const loop = () => { if (this.dirty) { this.dirty = false; this.paint(); } requestAnimationFrame(loop); }; loop();
    }
    emit(n, v) { if (this.on[n]) this.on[n](v); }

    /* ---- 새 종이 ---- */
    setup(w, h) {
      this.W = w; this.H = h; this.disp.width = w; this.disp.height = h;
      this.buf = mk(w, h); this.tmp = mk(w, h); this.tmp2 = mk(w, h); this.fx = null; this.grad = null; this.layers = []; this.ops = this.opsWas = []; this.wipe = null; this.hist = []; this.redoS = []; this.st = null; this.sel = null; this.lasso = null; this.nid = 1; this.used = false;
      this.layers.push(this.newLayer('그림')); this.act = 0; this.under = null; this.fit(); this.emit('hist');
    }
    newLayer(name) { return { id: this.nid++, name, c: mk(this.W, this.H), vis: true, op: 100, mode: 'source-over', clip: false, lock: false }; }
    get layer() { return this.layers[this.act]; }

    /* ---- 되돌리기 ---- */
    push(e) { e.a = this.opsWas; e.b = this.opsWas = this.ops; this.hist.push(e); this.redoS = []; this.trim(); this.used = true; this.emit('hist'); }
    /* 되돌리기 기록이 메모리를 다 쓰지 않게: 휴대 기기는 더 일찍 오래된 것부터 버린다 */
    trim() { const lim = window.BIG_MEMORY ? 7e7 : 2.6e7; let m = 0, i = this.hist.length; while (i > 0 && (m += this.hist[i - 1].px || 0) < lim && this.hist.length - i < 80) i--; if (i > 0 && this.hist.length - i > 2) this.hist.splice(0, i); }
    undo() { if (this.st || this.wipe) return; if (this.sel) this.commitSel(); const e = this.hist.pop(); if (e) { e.undo(); this.ops = this.opsWas = e.a; this.redoS.push(e); } this.after(); }
    redo() { if (this.st || this.wipe) return; const e = this.redoS.pop(); if (e) { e.redo(); this.ops = this.opsWas = e.b; this.hist.push(e); } this.after(); }

    /* ---- 획 기억하기 ----
       그은 것마다 따로 저장해 둔다. 획 지우개는 닿은 것만 빼고 처음부터 다시 얹는다.
       bmp: 그 획만 그린 그림 / wet: 섞는 붓이라 다시 그어야 하는 획 / path: 닿았는지 볼 길 */
    note(op) {
      this.ops = [...this.ops, op]; if (this.ops.length < 260) return;
      const old = this.ops.slice(0, 80), c = mk(this.W, this.H); this.lay(c, old); this.ops = [{ bmp: c, x: 0, y: 0, gco: 'source-over' }, ...this.ops.slice(80)];
    }
    /* 효과나 옮기기처럼 전체가 바뀌면 지금 모습이 바탕이 된다 */
    base() { this.ops = [{ bmp: this.crop(this.layer.c, this.full()), x: 0, y: 0, gco: 'source-over' }]; }
    lay(c, ops) {
      const g = c.getContext('2d'); for (const o of ops) {
        if (o.wet) { const s = new Stroke(o.br, o.color, this.buf, c, { sim: o.sim, seed: o.seed, syms: o.syms }); s.setPath(o.pts.map(p => Object.assign({}, p))); s.end(); continue; }
        g.save(); g.globalCompositeOperation = o.gco; g.drawImage(o.bmp, o.x, o.y); g.restore();
      }
    }
    noteStroke(s, r) {
      const way = s.pts.map(p => [p.x, p.y, s.diam(p.p, p.t, p.v) / 2 * (1 + s.br.scatter / 100)]), path = (s.syms || [null]).map(f => f ? way.map(([x, y, w]) => { const q = f(x, y); return [q[0], q[1], w]; }) : way);
      if (s.br.mode !== 'stamp') return this.note({ wet: true, br: s.br, color: s.color, sim: s.sim, seed: s.seed, syms: s.syms, pts: s.pts, path });
      const c = mk(r[2], r[3]), g = c.getContext('2d'); g.translate(-r[0], -r[1]); stamp(g, s, {}); this.note({ bmp: c, x: r[0], y: r[1], gco: s.erase ? 'destination-out' : s.br.blend, path, erase: s.erase });
    }
    /* 획 지우개: 지나간 자리에 닿은 획을 위에 있는 것부터 하나씩 */
    wipeAt(a, b, rad) {
      const g = this.layer.c.getContext('2d'), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5)); let hit = false;
      const near = (x, y, P, i) => { const p = P[i], q = P[Math.max(0, i - 1)], dx = p[0] - q[0], dy = p[1] - q[1], L = dx * dx + dy * dy, t = L ? clamp(((x - q[0]) * dx + (y - q[1]) * dy) / L) : 0; return Math.hypot(x - q[0] - dx * t, y - q[1] - dy * t) < rad + p[2]; };
      for (let k = 0; k <= n; k++) {
        const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n, w = Math.ceil(rad) * 2 + 2; let seen = null;
        for (let i = this.ops.length - 1; i >= 0; i--) {
          const o = this.ops[i]; if (o.erase || (!o.path && !o.face)) continue;
          if (o.path ? !o.path.some(P => P.some((_, j) => near(x, y, P, j))) : false) continue;
          if (o.face) { const X = x - o.x | 0, Y = y - o.y | 0; if (k || !this.wipe.first || X < 0 || Y < 0 || X >= o.bmp.width || Y >= o.bmp.height || o.bmp.getContext('2d').getImageData(X, Y, 1, 1).data[3] < 30) continue; }
          // 이미 문질러 지워서 안 보이는 자리면 건드리지 않는다
          if (seen === null) { const d = g.getImageData(x - w / 2 | 0, y - w / 2 | 0, w, w).data; seen = false; for (let j = 3; j < d.length; j += 4) if (d[j] > 14) { seen = true; break; } } if (!seen) break;
          this.ops = this.ops.filter(z => z !== o); hit = true; seen = null; const c = this.layer.c; g.clearRect(0, 0, this.W, this.H); this.lay(c, this.ops); break;
        }
      }
      this.wipe.first = false; if (hit) { this.wipe.done = true; this.dirty = true; } return hit;
    }
    startWipe(p, br) { this.wipe = { before: this.crop(this.layer.c, this.full()), at: p, rad: Math.max(3, br.size / 2), first: true }; this.wipeAt(p, p, this.wipe.rad); }
    endWipe() { const w = this.wipe; this.wipe = null; this.pid = null; if (w.done) { this.pushPix(this.layer, this.full(), w.before); this.emit('draw'); } else if (this.ops.length && !this.ops.some(o => o.path || o.face)) this.emit('msg', '효과를 넣거나 옮긴 뒤에는 한 덩어리예요. 문질러 지우기를 써 주세요.'); this.dirty = true; }
    after() { this.act = clamp(this.act, 0, this.layers.length - 1); this.dirty = true; this.emit('hist'); }
    crop(c, [x, y, w, h]) { const o = mk(w, h); o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h); return o; }
    pushPix(layer, rect, before) {
      const [x, y, w, h] = rect, aft = this.crop(layer.c, rect);
      const put = i => { const g = layer.c.getContext('2d'); g.clearRect(x, y, w, h); g.drawImage(i, x, y); };
      this.push({ undo: () => put(before), redo: () => put(aft), px: w * h * 2 });
    }
    full() { return [0, 0, this.W, this.H]; }

    get blank() { if (!this.ops.length) return true; const c = mk(60, 60), g = c.getContext('2d'); g.drawImage(this.layer.c, 0, 0, 60, 60); const d = g.getImageData(0, 0, 60, 60).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 2) return false; return true; }
    /* 전에 그린 그림을 깔고 이어서 그린다 */
    lay0(im) { const k = Math.min(this.W / im.naturalWidth, this.H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; this.layer.c.getContext('2d').drawImage(im, (this.W - w) / 2, (this.H - h) / 2, w, h); this.base(); this.opsWas = this.ops; this.hist = []; this.dirty = true; }
    /* 효과: 결과 캔버스로 레이어를 바꾼다 */
    applyFx(c) { const l = this.layer, b = this.crop(l.c, this.full()), g = l.c.getContext('2d'); g.clearRect(0, 0, this.W, this.H); g.drawImage(c, 0, 0); this.fx = null; this.base(); this.pushPix(l, this.full(), b); this.dirty = true; }
    clearLayer() { this.commitSel(); const l = this.layer, b = this.crop(l.c, this.full()); l.c.getContext('2d').clearRect(0, 0, this.W, this.H); this.ops = []; this.pushPix(l, this.full(), b); this.dirty = true; }

    /* ---- 화면에 합치기 ---- */
    flatten(g, live) {
      g.save(); g.fillStyle = '#fff'; g.fillRect(0, 0, this.W, this.H);
      if (live && this.under) { const u = this.under, k = Math.min(this.W / u.naturalWidth, this.H / u.naturalHeight), w = u.naturalWidth * k, h = u.naturalHeight * k; g.globalAlpha = .3; g.drawImage(u, (this.W - w) / 2, (this.H - h) / 2, w, h); g.globalAlpha = 1; }
      const l = this.layer; let c = live && this.fx ? this.fx : l.c;
      if (live && ((this.st && this.st.br.mode === 'stamp') || this.sel || this.grad)) {
        const t = this.tmp.getContext('2d'); t.clearRect(0, 0, this.W, this.H); t.drawImage(l.c, 0, 0);
        if (this.st) stamp(t, this.st, { erase: this.st.erase }); if (this.sel) this.drawSel(t); if (this.grad) this.drawGrad(t); c = this.tmp;
      }
      g.drawImage(c, 0, 0);
      g.restore();
    }
    paint() {
      const g = this.dx; this.flatten(g, true);
      const line = 1 / this.view.s;
      if (this.grid) { g.save(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = line; g.beginPath(); const [X, Y, w, h] = this.refBox(); for (let i = 0; i < 5; i++) { g.moveTo(X + w * i / 4, Y); g.lineTo(X + w * i / 4, Y + h); g.moveTo(X, Y + h * i / 4); g.lineTo(X + w, Y + h * i / 4); } g.stroke(); g.restore(); }
      if (this.sym && this.sym !== 'none') { g.save(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = line; g.setLineDash([6 * line, 5 * line]); g.beginPath(); const X = this.W / 2, Y = this.H / 2; if (this.sym === 'x' || this.sym === 'xy') { g.moveTo(X, 0); g.lineTo(X, this.H); } if (this.sym === 'y' || this.sym === 'xy') { g.moveTo(0, Y); g.lineTo(this.W, Y); } const n = +this.sym.slice(1); if (this.sym[0] === 'r') for (let i = 0; i < n; i++) { const a = i * 2 * PI / n - PI / 2; g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * 3000, Y + Math.sin(a) * 3000); } g.stroke(); g.restore(); }
      const path = this.lasso || (this.sel && this.sel.path);
      if (path) {
        g.save(); if (this.sel) this.selT(g); g.beginPath(); path.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); if (this.sel) g.closePath();
        g.lineWidth = 1.5 * line; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([5 * line, 4 * line]); g.strokeStyle = '#000'; g.stroke(); g.restore();
      }
    }
    image() { this.commitSel(); const c = mk(this.W, this.H); this.flatten(c.getContext('2d'), false); return c; }

    /* ---- 보기 ---- */
    /* 종이는 칸을 꽉 채운다. 칸 비율대로, 넓이는 늘 비슷하게(약 190만 화소) */
    fillSize() { const r = this.area.getBoundingClientRect(), ar = r.width && r.height ? r.width / r.height : 1; const A = window.BIG_MEMORY === false ? 1.2e6 : 1.9e6; return [Math.round(Math.sqrt(A * ar)), Math.round(Math.sqrt(A / ar))]; }
    /* 그림이 차지한 만큼만 */
    need() { let w = 1, h = 1; for (const o of this.ops) { if (o.path) for (const P of o.path) for (const p of P) { w = Math.max(w, p[0] + p[2]); h = Math.max(h, p[1] + p[2]); } else { w = Math.max(w, o.x + (o.nw || o.bmp.width)); h = Math.max(h, o.y + (o.nh || o.bmp.height)); } } return [Math.min(w, this.W), Math.min(h, this.H)]; }
    /* 창 크기가 바뀌면: 아직 안 그렸으면 새 종이, 그렸으면 그림은 그대로 두고 오른쪽과 아래로 늘린다 */
    refill() {
      const r = this.area.getBoundingClientRect(); if (!r.width || !r.height || this.st || this.sel || this.wipe || (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'range')) return; const ar = r.width / r.height;
      if (Math.abs(this.W / this.H / ar - 1) > .004) {
        if (!this.hist.length && !this.redoS.length) { const u = this.under, l = this.locked; this.setup(...this.fillSize()); this.under = u; this.locked = l; }
        else { const [nw, nh] = this.need(), [fw, fh] = this.fillSize(), k = Math.max(1, nw / fw, nh / fh), W = Math.round(fw * k), H = Math.round(fh * k), l = this.layer, old = this.crop(l.c, this.full()); this.W = W; this.H = H; for (const c of [l.c, this.disp, this.buf, this.tmp, this.tmp2]) { c.width = W; c.height = H; } l.c.getContext('2d').drawImage(old, 0, 0); }
      }
      this.fit();
    }
    /* 참고 그림이 이 종이에 들어갈 자리. 격자와 밑그림을 여기에 맞춘다 */
    refBox() { const a = this.refAR || this.W / this.H, w = Math.min(this.W, this.H * a), h = w / a; return [(this.W - w) / 2, (this.H - h) / 2, w, h]; }
    fit() {
      const r = this.area.getBoundingClientRect(); if (!r.width) return;
      Object.assign(this.view, { s: Math.max(r.width / this.W, r.height / this.H), x: 0, y: 0, r: 0 }); this.apply();
    }
    apply() {
      const v = this.view; this.disp.style.transform = `translate(-50%,-50%) translate(${v.x}px,${v.y}px) rotate(${v.r}rad) scale(${v.s * v.f},${v.s})`;
      this.disp.style.imageRendering = v.s > 2.5 ? 'pixelated' : 'auto'; this.dirty = true; this.emit('view');
    }
    toPage(cx, cy) {
      const r = this.area.getBoundingClientRect(), v = this.view, x = cx - r.left - r.width / 2 - v.x, y = cy - r.top - r.height / 2 - v.y, c = Math.cos(-v.r), s = Math.sin(-v.r);
      return { x: (x * c - y * s) / v.s * v.f + this.W / 2, y: (x * s + y * c) / v.s + this.H / 2 };
    }
    zoomAt(k, cx, cy) {
      const r = this.area.getBoundingClientRect(), v = this.view, ns = clamp(v.s * k, .08, 12); k = ns / v.s;
      const px = (cx == null ? r.left + r.width / 2 : cx) - r.left - r.width / 2, py = (cy == null ? r.top + r.height / 2 : cy) - r.top - r.height / 2;
      v.x = px - (px - v.x) * k; v.y = py - (py - v.y) * k; v.s = ns; this.apply();
    }
    rotate(a) { this.view.r += a; this.apply(); }
    flip() { this.view.f *= -1; this.view.r *= -1; this.view.x *= -1; this.apply(); }

    symList() {
      const k = this.sym || 'none', W = this.W, H = this.H, id = (x, y) => [x, y, null], mx = (x, y) => [W - x, y, a => PI - a], my = (x, y) => [x, H - y, a => -a], mo = (x, y) => [W - x, H - y, a => a + PI];
      if (k === 'none') return null; if (k === 'x') return [id, mx]; if (k === 'y') return [id, my]; if (k === 'xy') return [id, mx, my, mo];
      const n = +k.slice(1); return Array.from({ length: n }, (_, i) => { const t = i * 2 * PI / n, c = Math.cos(t), s = Math.sin(t); return (x, y) => { const u = x - W / 2, v = y - H / 2; return [W / 2 + u * c - v * s, H / 2 + u * s + v * c, a => a + t]; }; });
    }

    /* ---- 필압 ---- */
    curveAt(p) { const c = this.curve, i = Math.min(3, Math.floor(p * 4)), t = p * 4 - i; return clamp(c[i] + (c[i + 1] - c[i]) * t); }
    /* 내 손힘 배우기: 획이 끝날 때마다 실제로 쓴 필압의 범위를 조금씩 따라간다.
       살살 쓰는 사람도 꾹 쓰는 사람도 가는 선부터 굵은 선까지 다 나오게 */
    learn() {
      const raw = this.rawP || []; this.rawP = []; if (!this.auto || raw.length < 6) return; const q = raw.slice().sort((a, b) => a - b);
      this.heard.push([q[q.length * .08 | 0], q[Math.min(q.length - 1, q.length * .95 | 0)]]); if (this.heard.length > 60) this.heard.shift(); if (this.heard.length < 3) return;
      const lo = this.heard.map(h => h[0]).sort((a, b) => a - b), hi = this.heard.map(h => h[1]).sort((a, b) => a - b), n = lo.length, L = clamp(lo[n * .15 | 0] * .7, 0, .18), H = clamp(hi[Math.min(n - 1, n * .88 | 0)] * 1.08, .3, 1);
      const g = this.heard.length < 12 ? .45 : .2; this.range = [this.range[0] + (L - this.range[0]) * g, this.range[1] + (H - this.range[1]) * g]; this.emit('learn');
    }
    fakePen(raw) {
      // 펜은 맞는데 필압을 못 넘겨주는 기기는 0, 0.5, 1 가운데 한 값만 계속 온다. 그럴 땐 속도로 흉내 낸다.
      if (this.penReal) return false; if (raw > 0 && raw < 1 && raw !== .5) { this.penReal = true; return false; }
      if ((this.penFlat = (this.penFlat || 0) + 1) === 25) this.emit('msg', '펜 필압이 안 들어와요. 컴퓨터라면 태블릿 설정에서 윈도 잉크를 켜 보세요.'); return true;
    }
    tiltOf(e) {
      // 아이패드는 각도(altitudeAngle), 나머지는 tiltX와 tiltY로 온다
      if (e.altitudeAngle != null && (e.altitudeAngle || e.azimuthAngle)) return [clamp((90 - e.altitudeAngle * 180 / PI - 35) / 30), e.azimuthAngle || 0];
      const tx = Math.tan((e.tiltX || 0) * PI / 180), ty = Math.tan((e.tiltY || 0) * PI / 180); return [clamp((Math.atan(Math.hypot(tx, ty)) * 180 / PI - 35) / 30), Math.atan2(ty, tx)];
    }
    /* 지금 무엇으로 긋고 있나: 펜 필압이 오는지, 마우스로 들어오는지 */
    heardAs(e) { const k = e.pointerType === 'pen' ? (this.penReal ? 'real' : 'flat') : e.pointerType === 'touch' ? 'touch' : 'mouse'; this.as = k; this.asP = e.pressure; const g = this.inlog || (this.inlog = {}), q = g[e.pointerType] || (g[e.pointerType] = [0, 1, 0]); q[0]++; q[1] = Math.min(q[1], e.pressure); q[2] = Math.max(q[2], e.pressure); this.emit('as', k, e.pressure); }
    sample(e) {
      const l = this.lastE, now = e.timeStamp; let v = this.vel || 0;
      if (l && now > l.t) v = v * .75 + Math.hypot(e.clientX - l.x, e.clientY - l.y) / (now - l.t) * .25;
      this.vel = v; this.lastE = { x: e.clientX, y: e.clientY, t: now }; const byHand = this.mousePressure ? clamp(.92 - v * .22, .4, .92) : 1;
      if (e.pointerType !== 'pen') { this.heardAs(e); return [byHand, 0, 0, v]; } const fake = this.fakePen(e.pressure); this.emit('pressure', fake ? null : e.pressure); this.heardAs(e); if (fake) return [byHand, 0, 0, v];
      (this.rawP = this.rawP || []).push(e.pressure); const [t, z] = this.tiltOf(e);
      return [this.curveAt(clamp((e.pressure - this.range[0]) / Math.max(.05, this.range[1] - this.range[0]))), t, z, v];
    }
    /* 펜이 닿아 있거나 막 뗀 직후의 손가락은 손바닥으로 본다 */
    palm(e) { return this.penOn || e.timeStamp - this.penTime < 450; }
    dropTouches() { clearTimeout(this.holdT); this.touches.clear(); this.pinch = null; this.tap = null; }

    /* ---- 입력 ---- */
    bind() {
      const a = this.area; a.style.touchAction = 'none';
      a.addEventListener('pointerdown', e => this.down(e)); a.addEventListener('pointermove', e => this.move(e));
      a.addEventListener('pointerup', e => this.up(e)); a.addEventListener('pointercancel', e => this.up(e));
      // 아이패드 사파리: 펜으로 그을 때 글씨 인식이나 화면 밀기가 끼어들지 않게
      for (const n of ['touchstart', 'touchmove', 'touchend']) a.addEventListener(n, e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
      a.addEventListener('contextmenu', e => e.preventDefault());
      a.addEventListener('pointerleave', () => this.emit('hover', null));
      a.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive: false });
    }
    toolNow(e) { return this.keys.space || e.button === 1 ? 'pan' : e.altKey ? 'pick' : this.tool; }
    down(e) {
      if (e.target.closest('button')) return;
      if (e.pointerType === 'pen') {
        // 손바닥이 먼저 닿아 있었어도 펜이 이긴다
        if (this.pid != null && this.pid !== e.pointerId) this.cancel(); this.dropTouches(); this.drag = null; this.penSeen = this.penOn = true; this.penTime = e.timeStamp; this.rawP = [];
      } else if (e.pointerType === 'touch' && this.palm(e)) return;
      try { this.area.setPointerCapture(e.pointerId); } catch (_) { }
      if (e.pointerType === 'touch') {
        if (!this.touches.size) this.tap = { t: e.timeStamp, n: 0, moved: 0 };
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); this.tap.n = Math.max(this.tap.n, this.touches.size);
        if (this.touches.size >= 2) { clearTimeout(this.holdT); if (this.st || this.lasso) this.cancel(); this.drag = null; this.pid = null; this.pinch = this.touches.size === 2 ? Object.assign(this.pinchState(), { t: e.timeStamp, s0: this.view.s }) : null; return; }
        const at = this.toPage(e.clientX, e.clientY);
        clearTimeout(this.holdT); if (!this.penSeen) this.holdT = setTimeout(() => { if (this.tap && this.touches.size === 1 && this.tap.moved < 8 && !this.locked) { this.cancel(); this.drag = null; this.pid = e.pointerId; this.picking = true; this.pick(at); this.emit('msg', '색을 가져왔어요'); } }, 480);
        if (this.finger === 'move' || (this.finger === 'auto' && this.penSeen)) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }  // 펜을 쓰면 손가락은 화면 이동만
      }
      if (this.pid != null) return;
      const t = this.toolNow(e), p = this.toPage(e.clientX, e.clientY);
      if (t === 'pan') { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
      if (this.locked || (e.button !== 0 && e.button !== 5 && !(e.pointerType === 'pen' && e.button === 2))) return;
      if (t === 'pick') { this.pid = e.pointerId; this.picking = true; this.pick(p); return; }
      const l = this.layer;
      if (t === 'fill') return this.fill(p);
      this.pid = e.pointerId;
      if (t === 'lasso' || t === 'rectsel') {
        if (this.sel && this.inSel(p)) { this.selDrag = { x: p.x - this.sel.dx, y: p.y - this.sel.dy }; return; }
        this.commitSel(); this.lasso = [p]; return;
      }
      this.commitSel(); if (this.fx) { this.fx = null; this.emit('fxoff'); }
      if (t === 'grad') { this.grad = { a: p, b: p }; return; }
      const flip = e.button === 5 || !!(e.buttons & 32) || (e.pointerType === 'pen' && !!(e.buttons & 2)), br = Object.assign({}, flip ? this.eraser : this.brush), erase = !!br.erase;
      if (br.line) return this.startWipe(p, br);
      this.buf.getContext('2d').clearRect(0, 0, this.W, this.H); this.vel = 0; this.lastE = null;
      if (e.shiftKey && this.lastPt) br.stab = 0;
      this.st = new Stroke(br, this.color, this.buf, l.c, { sim: (e.pointerType !== 'pen' || (!this.penReal && this.penFlat >= 3)) && this.mousePressure, seed: Math.random() * 1e9 | 0, syms: this.symList() }); this.st.erase = erase;
      if (['line', 'rect', 'oval'].includes(t)) { this.shape = t; this.figA = p; this.st.pts = [Object.assign({ p: .8, t: 0, v: 0 }, p)]; this.shapeP = .8; this.emit('draw'); return; }
      if (e.shiftKey && this.lastPt) this.st.add(this.lastPt.x, this.lastPt.y, .8);
      this.st.add(p.x, p.y, ...this.sample(e)); this.lastPt = p; this.dirty = true; this.emit('draw');
      clearInterval(this.sprayT); if (br.hold) this.sprayT = setInterval(() => { if (this.st) { this.st.spray(); this.dirty = true; } }, 33);
      this.still = { x: e.clientX, y: e.clientY }; this.armSnap();
    }
    move(e) {
      this.emit('hover', e);
      if (this.touches.has(e.pointerId)) { const o = this.touches.get(e.pointerId); o.x = e.clientX; o.y = e.clientY; if (this.tap) this.tap.moved = Math.max(this.tap.moved, Math.hypot(o.x - o.x0, o.y - o.y0)); if (this.pinch && this.touches.size === 2) return this.doPinch(); }
      if (this.drag && this.drag.id === e.pointerId) { this.view.x += e.clientX - this.drag.x; this.view.y += e.clientY - this.drag.y; this.drag.x = e.clientX; this.drag.y = e.clientY; return this.apply(); }
      if (e.pointerId !== this.pid) return;
      const p = this.toPage(e.clientX, e.clientY);
      if (this.picking) return this.pick(p);
      if (this.wipe) { this.wipeAt(this.wipe.at, p, this.wipe.rad); this.wipe.at = p; return; }
      if (this.selDrag) { this.sel.dx = p.x - this.selDrag.x; this.sel.dy = p.y - this.selDrag.y; this.dirty = true; return; }
      if (this.grad) { this.grad.b = p; this.dirty = true; return; }
      if (this.lasso) { if (this.tool === 'rectsel') { const a = this.lasso[0]; this.lasso = [a, { x: p.x, y: a.y }, p, { x: a.x, y: p.y }, { x: a.x, y: a.y }]; } else this.lasso.push(p); this.dirty = true; return; }
      if (!this.st) return;
      if (this.shape) { if (this.figA) this.figure(this.figA, p, e.shiftKey); else if (this.shape === 'line') this.line(this.st.pts[0], p); this.dirty = true; return; }
      if (Math.hypot(e.clientX - this.still.x, e.clientY - this.still.y) > 5) { this.still = { x: e.clientX, y: e.clientY }; this.armSnap(); }
      let ev = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!ev.length) ev = [e];
      for (const c of ev) { const q = this.toPage(c.clientX, c.clientY); this.st.add(q.x, q.y, ...this.sample(c)); }
      this.lastPt = p; this.dirty = true;
    }
    up(e) {
      if (e.pointerType === 'pen') { this.penOn = false; this.penTime = e.timeStamp; }
      if (this.touches.delete(e.pointerId)) {
        clearTimeout(this.holdT); const q = this.pinch, T = this.tap || { n: 0 };
        // 빠르게 오므리면 화면에 맞추기
        if (q && this.touches.size === 1 && e.timeStamp - q.t < 260 && this.view.s < q.s0 * .8) this.fit();
        if (!this.touches.size && T.n >= 2 && T.moved < 14 && e.timeStamp - T.t < 320 && e.type === 'pointerup') { if (T.n === 2) { this.undo(); this.emit('msg', '되돌리기'); } else if (T.n === 3) { this.redo(); this.emit('msg', '다시 하기'); } else this.emit('panels'); }
      }
      if (this.touches.size < 2) this.pinch = null;
      if (this.drag && this.drag.id === e.pointerId) this.drag = null;
      if (e.pointerId !== this.pid) return;
      this.pid = null; this.picking = false;
      if (this.wipe) return this.endWipe();
      if (this.selDrag) { this.selDrag = null; return; }
      if (this.grad) return this.endGrad();
      if (this.lasso) return this.cut();
      if (this.st) { const p = this.toPage(e.clientX, e.clientY); this.finish(e.type === 'pointercancel' ? null : p); }
    }
    finish(p) {
      const s = this.st, l = this.layer; if (!s) return; this.disarm(); if (this.shape) { const fig = this.figA; this.shape = this.figA = null; if (fig && s.pts.length < 2) { this.st = null; this.dirty = true; return; } s.end(); } else s.end(p && p.x, p && p.y); this.st = null; this.pid = null; this.learn(); this.emit('inlog', this.inlog);
      const r = s.rect(); this.dirty = true; if (!r) return;
      if (s.br.mode === 'stamp') { const b = this.crop(l.c, r); stamp(l.c.getContext('2d'), s, { erase: s.erase }); this.noteStroke(s, r); this.pushPix(l, r, b); }
      else this.noteStroke(s, r), this.pushPix(l, r, this.crop(s.before, r));
    }
    cancel() {
      if (this.wipe) { const w = this.wipe, g = this.layer.c.getContext('2d'); g.clearRect(0, 0, this.W, this.H); g.drawImage(w.before, 0, 0); this.ops = this.opsWas; this.wipe = null; }
      this.disarm(); this.shape = this.figA = this.grad = null;
      if (this.st && this.st.before) { const g = this.layer.c.getContext('2d'); g.clearRect(0, 0, this.W, this.H); g.drawImage(this.st.before, 0, 0); }
      this.st = null; this.lasso = null; this.selDrag = null; this.pid = null; this.picking = false; this.dirty = true;
    }
    disarm() { clearTimeout(this.snapT); clearInterval(this.sprayT); }
    /* 긋고 나서 떼지 않고 멈추면 직선이나 타원으로 */
    armSnap() { clearTimeout(this.snapT); if (this.quick && this.st && this.st.br.mode === 'stamp' && !this.st.br.hold && this.st.br.tip !== 'pixel') this.snapT = setTimeout(() => this.snap(), 650); }
    line(a, b) {
      const n = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6)), P = this.shapeP; this.st.sim = true;
      this.st.setPath(Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n, p: P, t: 0, v: 0 })));
    }
    figure(a, b, sq) {
      let w = b.x - a.x, h = b.y - a.y; const P = this.shapeP, L = []; if (this.shape === 'line') { if (sq) { const t = Math.round(Math.atan2(h, w) / (PI / 12)) * PI / 12, d = Math.hypot(w, h); w = Math.cos(t) * d; h = Math.sin(t) * d; } return this.line(a, { x: a.x + w, y: a.y + h }); }
      if (sq) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; } if (Math.abs(w) + Math.abs(h) < 4) return; this.st.sim = false; const add = (x, y) => L.push({ x, y, p: P, t: 0, v: 0 });
      if (this.shape === 'oval') { const n = Math.max(40, (Math.abs(w) + Math.abs(h)) / 5 | 0); for (let i = 0; i <= n + 2; i++) { const u = 2 * PI * i / n; add(a.x + w / 2 + Math.cos(u) * w / 2, a.y + h / 2 + Math.sin(u) * h / 2); } }
      else { const C = [[a.x, a.y], [a.x + w, a.y], [a.x + w, a.y + h], [a.x, a.y + h], [a.x, a.y], [a.x + w * .02, a.y]]; for (let i = 0; i < 5; i++) { const [x, y] = C[i], [X, Y] = C[i + 1], n = Math.max(1, Math.hypot(X - x, Y - y) / 6 | 0); add(x, y); add(x, y); for (let k = 1; k < n; k++) add(x + (X - x) * k / n, y + (Y - y) * k / n); } }
      this.st.setPath(L);
    }
    drawGrad(g, lock) {
      const { a, b } = this.grad, d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 2) return; const q = this.gradKind === 'circle' ? g.createRadialGradient(a.x, a.y, 0, a.x, a.y, d) : g.createLinearGradient(a.x, a.y, b.x, b.y);
      q.addColorStop(0, this.color); q.addColorStop(1, this.color + '00'); g.save(); if (lock) g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, this.W, this.H); g.restore();
    }
    endGrad() { const l = this.layer, b = this.crop(l.c, this.full()); this.drawGrad(l.c.getContext('2d')); const gc = mk(this.W, this.H); this.drawGrad(gc.getContext('2d')); this.note({ bmp: gc, x: 0, y: 0, gco: 'source-over', face: true }); this.grad = null; this.pushPix(l, this.full(), b); this.dirty = true; this.emit('draw'); }
    snap() {
      const s = this.st; if (!s || s.dist * this.view.s < 45) return; const P = s.pts, a = P[0], b = P[P.length - 1], N = P.length;
      this.shapeP = P.reduce((q, c) => q + c.p, 0) / N;
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap > s.dist * .25) {
        // 많이 굽은 선은 일부러 그린 곡선이니 건드리지 않는다
        const dev = Math.max(...P.map(c => Math.abs((b.x - a.x) * (a.y - c.y) - (a.x - c.x) * (b.y - a.y)) / gap)); if (dev > gap * .12) return;
        this.shape = 'line'; this.line({ x: a.x, y: a.y }, { x: b.x, y: b.y });
      } else {
        let cx = 0, cy = 0; for (const c of P) { cx += c.x / N; cy += c.y / N; }
        let xx = 0, yy = 0, xy = 0; for (const c of P) { const x = c.x - cx, y = c.y - cy; xx += x * x / N; yy += y * y / N; xy += x * y / N; }
        const th = Math.atan2(2 * xy, xx - yy) / 2, m = (xx + yy) / 2, q = Math.hypot((xx - yy) / 2, xy), ra = Math.sqrt(2 * (m + q)), rb = Math.sqrt(2 * Math.max(1, m - q)), co = Math.cos(th), si = Math.sin(th);
        let er = 0; for (const c of P) { const x = c.x - cx, y = c.y - cy; er += Math.abs(Math.hypot((x * co + y * si) / ra, (y * co - x * si) / rb) - 1) / N; } if (er > .16) return;
        const st = Math.atan2(((a.y - cy) * co - (a.x - cx) * si) / rb, ((a.x - cx) * co + (a.y - cy) * si) / ra), n = Math.max(40, (ra + rb) | 0); s.sim = false; this.shape = 'oval';
        s.setPath(Array.from({ length: n + 2 }, (_, i) => { const u = st + 6.2832 * i / n, x = Math.cos(u) * ra, y = Math.sin(u) * rb; return { x: cx + x * co - y * si, y: cy + x * si + y * co, p: this.shapeP, t: 0, v: 0 }; }));
      }
      this.dirty = true; this.emit('msg', this.shape === 'line' ? '반듯한 선' : '반듯한 원');
    }
    pinchState() { const [a, b] = [...this.touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    doPinch() {
      const n = this.pinchState(), o = this.pinch, v = this.view; v.x += n.x - o.x; v.y += n.y - o.y; this.zoomAt(n.d / Math.max(1, o.d), n.x, n.y);
      let da = n.a - o.a; if (da > PI) da -= 2 * PI; if (da < -PI) da += 2 * PI;
      const r = this.area.getBoundingClientRect(), px = n.x - r.left - r.width / 2, py = n.y - r.top - r.height / 2, c = Math.cos(da), s = Math.sin(da), dx = v.x - px, dy = v.y - py;
      v.x = px + dx * c - dy * s; v.y = py + dx * s + dy * c; v.r += da; this.pinch = Object.assign(n, { t: o.t, s0: o.s0 }); this.apply();
    }

    /* ---- 색 따기, 채우기 ---- */
    pick(p) {
      const x = p.x | 0, y = p.y | 0; if (x < 0 || y < 0 || x >= this.W || y >= this.H) return;
      const t = this.tmp.getContext('2d'); this.flatten(t, false); const d = t.getImageData(x, y, 1, 1).data;
      this.color = '#' + [0, 1, 2].map(i => d[i].toString(16).padStart(2, '0')).join(''); this.emit('color', this.color);
    }
    fill(p) {
      this.commitSel(); const W = this.W, H = this.H, x0 = p.x | 0, y0 = p.y | 0; if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
      const f = mk(W, H), fx = f.getContext('2d', { willReadFrequently: true }); this.flatten(fx, false);
      const empty = this.layer.c.getContext('2d').getImageData(x0, y0, 1, 1).data[3] < 12, im = fx.getImageData(0, 0, W, H), d = new Int16Array(im.data), m = new Uint8Array(W * H), o = (y0 * W + x0) * 4, a = d[o], b = d[o + 1], c = d[o + 2], T = 60;
      const ok = i => !m[i] && Math.abs(d[i * 4] - a) + Math.abs(d[i * 4 + 1] - b) + Math.abs(d[i * 4 + 2] - c) <= T;
      const q = [y0 * W + x0];
      while (q.length) {
        let i = q.pop(); if (!ok(i)) continue; const row = (i / W | 0) * W; let l = i, r = i;
        while (l > row && ok(l - 1)) l--; while (r < row + W - 1 && ok(r + 1)) r++;
        let up = false, dn = false;
        for (let k = l; k <= r; k++) { m[k] = 1; if (k >= W) { if (ok(k - W)) { if (!up) q.push(k - W); up = true; } else up = false; } if (k < W * (H - 1)) { if (ok(k + W)) { if (!dn) q.push(k + W); dn = true; } else dn = false; } }
      }
      const C = [1, 3, 5].map(i => parseInt(this.color.slice(i, i + 2), 16)), out = im.data; out.fill(0);
      // 선 밑으로 2px 파고들게 해서 흰 틈이 안 생기게 한다
      for (let pass = 0; pass < (empty ? 2 : 1); pass++) { const n = m.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!n[i] && (n[i - 1] || n[i + 1] || n[i - W] || n[i + W])) m[i] = 1; } }
      for (let i = 0; i < m.length; i++) if (m[i]) { out[i * 4] = C[0]; out[i * 4 + 1] = C[1]; out[i * 4 + 2] = C[2]; out[i * 4 + 3] = 255; }
      fx.putImageData(im, 0, 0); const l = this.layer, before = this.crop(l.c, this.full()), g = l.c.getContext('2d');
      g.save(); g.globalCompositeOperation = empty ? 'destination-over' : 'source-over'; g.drawImage(f, 0, 0); g.restore(); let x1 = W, y1 = H, x2 = 0, y2 = 0; for (let i = 0; i < m.length; i++) if (m[i]) { const X = i % W, Y = i / W | 0; if (X < x1) x1 = X; if (X > x2) x2 = X; if (Y < y1) y1 = Y; if (Y > y2) y2 = Y; } this.note({ bmp: this.crop(f, [x1, y1, x2 - x1 + 1, y2 - y1 + 1]), x: x1, y: y1, gco: empty ? 'destination-over' : 'source-over', face: true }); this.pushPix(l, this.full(), before); this.dirty = true; this.emit('draw');
    }

    /* ---- 고르기 ---- */
    selT(g) { const s = this.sel; g.translate(s.cx + s.dx, s.cy + s.dy); g.rotate(s.rot); g.scale(s.k * s.fx, s.k); g.translate(-s.cx, -s.cy); }
    drawSel(g) { g.save(); this.selT(g); g.imageSmoothingQuality = 'high'; g.drawImage(this.sel.c, 0, 0); g.restore(); }
    dupSel() { const s = this.sel; if (!s) return; this.drawSel(s.layer.c.getContext('2d')); s.dup = true; s.dx += 40; s.dy += 40; this.dirty = true; }
    inSel(p) { const s = this.sel, P = s.path, u = p.x - s.cx - s.dx, v = p.y - s.cy - s.dy, co = Math.cos(-s.rot), si = Math.sin(-s.rot), x = (u * co - v * si) / (s.k * s.fx) + s.cx, y = (u * si + v * co) / s.k + s.cy; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }
    selAll() { this.commitSel(); const W = this.W, H = this.H; this.lasso = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }, { x: 0, y: 0 }]; this.cut(); }
    cut() {
      const path = this.lasso; this.lasso = null; this.dirty = true; if (path.length < 4) return;
      const l = this.layer, before = this.crop(l.c, this.full()), c = mk(this.W, this.H), g = c.getContext('2d'), tr = x => { x.beginPath(); path.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); };
      g.save(); tr(g); g.clip(); g.drawImage(l.c, 0, 0); g.restore();
      const lx = l.c.getContext('2d'); lx.save(); lx.globalCompositeOperation = 'destination-out'; tr(lx); lx.fill(); lx.restore();
      const X = path.map(p => p.x), Y = path.map(p => p.y); this.sel = { path, c, dx: 0, dy: 0, rot: 0, k: 1, fx: 1, cx: (Math.min(...X) + Math.max(...X)) / 2, cy: (Math.min(...Y) + Math.max(...Y)) / 2, before, layer: l }; this.emit('sel');
    }
    commitSel(drop) {
      const s = this.sel; if (!s) return; if (!drop) this.drawSel(s.layer.c.getContext('2d')); this.sel = null; this.emit('sel');
      if (drop || s.dup || s.dx || s.dy || s.rot || s.k !== 1 || s.fx !== 1) this.base(), this.pushPix(s.layer, this.full(), s.before);
      else { const g = s.layer.c.getContext('2d'); g.clearRect(0, 0, this.W, this.H); g.drawImage(s.before, 0, 0); }
      this.dirty = true;
    }
  }
  window.Studio = Studio;
})();
