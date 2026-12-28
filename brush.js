/* 브러시 엔진.
   획 = 붓 끝 모양(tip)을 일정 간격으로 찍은 것.
   농도(flow)는 한 번 찍을 때의 진하기, 불투명도(op)는 한 획이 넘지 못하는 상한. */
'use strict';
(function () {
  /* size 크기 / op 불투명도 / flow 농도 / hard 단단함 / space 간격(지름의 %)
     min 필압 0일 때 굵기(%) / fe 필압→농도 반응(작을수록 살짝 눌러도 금방 진해짐)
     hp 세게 누르면 단단해지는 양 / jit 살살 그을 때 입자가 흩어지는 양 / tilt 펜을 눕혔을 때 넓어지는 양
     spd 빨리 그을 때 가늘어지는 양 / load 물감이 닳는 거리(0=안 닳음) / cj 색 흔들림
     dir 획 방향을 따라 도는 붓 끝 / spin 찍을 때마다 도는 붓 끝 / hold 대고만 있어도 계속 나옴 */
  const BASE = {
    size: 10, op: 100, flow: 100, hard: 100, space: 6, min: 10, pSize: true, pFlow: false, fe: 1, hp: 0,
    grain: 0, scatter: 0, jit: 0, angle: 0, round: 100, tip: 'round', mode: 'stamp', edge: 0, stab: 15, taper: 0, blend: 'source-over',
    tilt: 0, spd: 0, load: 0, cj: 0, sj: 0, tone: 0, td: 40, glow: 0, split: false, dir: false, spin: false, hold: false,
  };
  const BRUSHES = [
    { group: '연필', id: 'pencil', name: '연필', size: 6, op: 92, flow: 82, hard: 40, space: 12, min: 55, pFlow: true, fe: 1.1, hp: 30, grain: 80, jit: 25, tilt: 100, stab: 8 },
    { group: '연필', id: 'pencil4b', name: '진한 연필', size: 15, op: 96, flow: 88, hard: 30, space: 10, min: 40, pFlow: true, fe: .9, hp: 30, grain: 95, jit: 30, round: 70, angle: 40, tilt: 100, stab: 8 },
    { group: '연필', id: 'mech', name: '샤프', size: 3, op: 85, flow: 90, hard: 70, space: 14, min: 75, pFlow: true, fe: .8, grain: 55, jit: 12, stab: 10 },
    { group: '연필', id: 'color', name: '색연필', size: 11, op: 88, flow: 74, hard: 60, space: 12, min: 65, pFlow: true, fe: 1.2, grain: 100, jit: 18, tilt: 80, blend: 'multiply', stab: 8 },
    { group: '연필', id: 'char', name: '목탄', size: 38, op: 92, flow: 78, hard: 55, space: 9, min: 60, pFlow: true, grain: 100, tip: 'bristle', round: 45, angle: 30, jit: 35, tilt: 60, stab: 4 },
    { group: '연필', id: 'crayon', name: '크레용', size: 22, flow: 96, hard: 80, space: 11, min: 78, pFlow: true, fe: .8, grain: 92, jit: 14, cj: 6, stab: 6 },
    { group: '펜', id: 'gpen', name: '만화 펜', size: 10, space: 4, min: 4, spd: 12, stab: 15, taper: 60 },
    { group: '펜', id: 'maru', name: '둥근펜', size: 4, space: 7, min: 10, spd: 10, stab: 18, taper: 45 },
    { group: '펜', id: 'turnip', name: '스푼펜', size: 7, space: 5, min: 65, stab: 18, taper: 12 },
    { group: '펜', id: 'milli', name: '밀리펜', size: 5, space: 6, pSize: false, stab: 18 },
    { group: '펜', id: 'rough', name: '거친 펜', size: 11, op: 100, flow: 100, hard: 88, space: 6, min: 12, pFlow: true, fe: .35, grain: 45, jit: 8, stab: 12, taper: 40 },
    { group: '펜', id: 'fude', name: '붓펜', size: 26, space: 3, min: 2, tip: 'bristle', flow: 97, hard: 92, pFlow: true, fe: .25, spd: 18, dir: true, stab: 15, taper: 90 },
    { group: '펜', id: 'calli', name: '납작펜', size: 20, space: 3, min: 85, tip: 'flat', round: 20, angle: 45, stab: 15 },
    { group: '물감', id: 'gouache', name: '과슈', size: 34, flow: 96, hard: 80, space: 5, min: 45, pFlow: true, fe: .5, tip: 'bristle', grain: 22, dir: true, cj: 4, stab: 10 },
    { group: '물감', id: 'oil', name: '유화', size: 36, flow: 80, hard: 85, space: 5, min: 55, pFlow: true, fe: .7, tip: 'bristle', mode: 'mix', dir: true, load: 900, cj: 8, stab: 8 },
    { group: '물감', id: 'paint', name: '두꺼운 칠', size: 40, flow: 88, hard: 70, space: 5, min: 60, pFlow: true, fe: .8, mode: 'mix', stab: 8 },
    { group: '물감', id: 'water', name: '수채', size: 44, op: 66, flow: 92, hard: 88, space: 6, min: 45, pFlow: true, fe: .35, grain: 22, edge: 85, blend: 'multiply', stab: 12 },
    { group: '물감', id: 'wash', name: '번지는 수채', size: 84, op: 52, flow: 62, hard: 25, space: 6, min: 55, pFlow: true, fe: .6, grain: 40, edge: 45, round: 45, spin: true, jit: 22, cj: 5, blend: 'multiply', stab: 8 },
    { group: '물감', id: 'marker', name: '마커', size: 26, op: 55, flow: 100, hard: 90, space: 5, pSize: false, tip: 'flat', round: 55, angle: 60, blend: 'multiply', stab: 12 },
    { group: '에어브러시', id: 'air', name: '에어브러시', size: 120, flow: 45, hard: 0, space: 6, pSize: false, pFlow: true, fe: 1.2, hold: true, stab: 6 },
    { group: '에어브러시', id: 'spray', name: '스프레이', size: 90, flow: 90, hard: 70, space: 12, pSize: false, pFlow: true, fe: .8, scatter: 70, tip: 'spray', spin: true, hold: true, stab: 0 },
    { group: '연필', id: 'chalk', name: '분필', size: 24, flow: 70, hard: 60, space: 10, min: 80, pFlow: true, fe: .7, grain: 90, jit: 30, tip: 'dry', spin: true, stab: 5 },
    { group: '연필', id: 'pastel', name: '파스텔', size: 46, op: 85, flow: 48, hard: 20, space: 8, min: 70, pFlow: true, grain: 75, jit: 20, cj: 6, tilt: 60, stab: 5 },
    { group: '연필', id: 'conte', name: '콩테', size: 20, op: 95, flow: 85, hard: 75, space: 7, min: 70, pFlow: true, grain: 88, tip: 'flat', round: 35, angle: 25, stab: 5 },
    { group: '펜', id: 'ball', name: '볼펜', size: 4, op: 88, flow: 88, hard: 80, space: 8, min: 70, pFlow: true, fe: .5, grain: 25, stab: 12 },
    { group: '펜', id: 'real', name: '까슬한 만화 펜', size: 12, flow: 99, hard: 94, space: 4, min: 8, pFlow: true, fe: .2, grain: 14, spd: 14, stab: 15, taper: 70 },
    { group: '펜', id: 'dryink', name: '마른 붓', size: 34, flow: 88, hard: 90, space: 3, min: 25, pFlow: true, fe: .6, tip: 'dry', dir: true, load: 700, stab: 10, taper: 30 },
    { group: '펜', id: 'rake', name: '갈퀴펜', size: 30, space: 3, min: 40, tip: 'rake', dir: true, stab: 15, taper: 40 },
    { group: '펜', id: 'high', name: '형광펜', size: 30, op: 45, space: 4, pSize: false, tip: 'flat', round: 30, angle: 80, blend: 'multiply', stab: 20 },
    { group: '물감', id: 'dryoil', name: '갈필 유화', size: 44, flow: 62, hard: 85, space: 4, min: 60, pFlow: true, fe: .8, tip: 'dry', mode: 'mix', dir: true, load: 500, cj: 10, stab: 6 },
    { group: '물감', id: 'square', name: '네모 붓', size: 38, flow: 92, hard: 95, space: 4, min: 70, pFlow: true, fe: .6, tip: 'flat', round: 60, dir: true, cj: 3, stab: 8 },
    { group: '물감', id: 'sumi', name: '먹 번짐', size: 50, op: 80, flow: 66, hard: 15, space: 5, min: 25, pFlow: true, fe: .7, grain: 35, edge: 55, jit: 10, blend: 'multiply', stab: 10 },
    { group: '물감', id: 'cel', name: '셀 채색', size: 40, space: 4, min: 60, stab: 12 },
    { group: '물감', id: 'soft', name: '부드러운 붓', size: 60, flow: 60, hard: 25, space: 5, min: 60, pFlow: true, stab: 8 },
    { group: '꾸미기', id: 'spark', name: '반짝이', size: 46, space: 75, min: 30, tip: 'spark', scatter: 170, sj: 75, stab: 0 },
    { group: '꾸미기', id: 'star', name: '별', size: 34, space: 95, min: 40, tip: 'star', scatter: 130, sj: 60, spin: true, stab: 0 },
    { group: '꾸미기', id: 'heart', name: '하트', size: 32, space: 105, min: 50, tip: 'heart', scatter: 90, sj: 50, stab: 0 },
    { group: '꾸미기', id: 'petal', name: '꽃잎', size: 32, space: 80, min: 50, tip: 'petal', scatter: 190, sj: 55, spin: true, cj: 8, stab: 0 },
    { group: '꾸미기', id: 'snow', name: '눈송이', size: 30, space: 110, min: 40, tip: 'snow', scatter: 190, sj: 65, spin: true, stab: 0 },
    { group: '꾸미기', id: 'bubble', name: '비눗방울', size: 40, space: 80, min: 40, tip: 'ring', scatter: 180, sj: 75, stab: 0 },
    { group: '꾸미기', id: 'leaf', name: '나뭇잎', size: 34, space: 45, min: 50, tip: 'leaf', scatter: 130, sj: 50, spin: true, cj: 18, stab: 0 },
    { group: '꾸미기', id: 'grass', name: '풀', size: 48, space: 14, min: 50, tip: 'grass', jit: 30, sj: 55, cj: 14, stab: 0 },
    { group: '꾸미기', id: 'cloud', name: '구름', size: 90, flow: 34, hard: 25, space: 14, min: 45, pFlow: true, tip: 'cloud', spin: true, scatter: 45, sj: 50, stab: 0 },
    { group: '꾸미기', id: 'rain', name: '비', size: 60, space: 40, min: 50, tip: 'rain', scatter: 200, sj: 60, op: 70, stab: 0 },
    { group: '꾸미기', id: 'glow', name: '빛나는 펜', size: 10, space: 5, min: 30, glow: 100, stab: 20, taper: 50 },
    { group: '지우개', id: 'erS', name: '획 지우개', size: 16, space: 5, pSize: false, erase: true, line: true, stab: 0 },
    { group: '지우개', id: 'er1', name: '딱딱한 지우개', size: 30, space: 5, min: 45, erase: true, stab: 8 },
    { group: '지우개', id: 'er2', name: '부드러운 지우개', size: 70, flow: 60, hard: 10, space: 6, min: 70, pFlow: true, erase: true, stab: 6 },
    { group: '지우개', id: 'er3', name: '떡지우개', size: 44, flow: 50, hard: 40, space: 9, min: 70, pFlow: true, grain: 70, jit: 20, tip: 'dry', spin: true, erase: true, stab: 4 },
    { group: '지우개', id: 'er4', name: '날카로운 지우개', size: 12, space: 5, min: 5, erase: true, stab: 15, taper: 40 },
    { group: '펜', id: 'dot', name: '도트펜', size: 3, pSize: false, tip: 'pixel', stab: 0 },
    { group: '문지르기', id: 'smudge', name: '손끝', size: 36, flow: 78, hard: 30, space: 5, min: 65, pFlow: true, fe: .8, mode: 'smudge', stab: 0 },
    { group: '문지르기', id: 'blend', name: '부드럽게 섞기', size: 70, flow: 55, hard: 0, space: 5, min: 70, pFlow: true, mode: 'smudge', stab: 0 },
    { group: '문지르기', id: 'drag', name: '붓결로 끌기', size: 40, flow: 88, hard: 80, space: 4, min: 65, pFlow: true, tip: 'dry', dir: true, mode: 'smudge', stab: 5 },
  ].map(b => Object.assign({}, BASE, b));

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mid = (s, t) => ({ x: (s.x + t.x) / 2, y: (s.y + t.y) / 2, p: (s.p + t.p) / 2, t: (s.t + t.t) / 2, v: (s.v + t.v) / 2 });
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

  /* ---- 종이 결 ---- */
  const PN = 256;
  const paper = (() => {
    const r = rng(77), src = Float32Array.from({ length: PN * PN }, () => r()), out = new Float32Array(PN * PN);
    const blur = (a, rad) => {
      const o = new Float32Array(a.length);
      for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
        let s = 0, n = 0;
        for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { s += a[((y + j) & 255) * PN + ((x + i) & 255)]; n++; }
        o[y * PN + x] = s / n;
      }
      return o;
    };
    const norm = a => { const q = Float32Array.from(a).sort(), lo = q[a.length * .02 | 0], hi = q[a.length * .98 | 0]; return a.map(v => clamp((v - lo) / (hi - lo))); };
    const f = norm(blur(src, 1)), c = norm(blur(src, 4)), raw = src;
    for (let i = 0; i < out.length; i++) out[i] = f[i] * .58 + raw[i] * .32 + c[i] * .1;
    return norm(out);
  })();
  const patCache = {};
  // 세게 누르면 종이 골까지 채워진다: 필압이 셀수록 문턱이 내려간다.
  // 여러 번 겹쳐 찍어도 결이 메워지지 않게 겹치는 횟수(n)만큼 나눠 둔다.
  function paperPattern(ctx, strength, press, space) {
    const g = Math.round(strength / 10), l = Math.round(press * 6), n = Math.round(1 + (100 / space - 1) * .5), k = g + '_' + l + '_' + n;
    if (!patCache[k]) {
      const c = mk(PN, PN), x = c.getContext('2d'), d = x.createImageData(PN, PN), th = .66 - l / 6 * .62, one = 1 - Math.pow(.02, 1 / n);
      for (let i = 0; i < paper.length; i++) { const v = 1 - g / 10 * (1 - clamp((paper[i] - th) * 1.5 + .3)); d.data[i * 4 + 3] = 255 * (1 - Math.pow(1 - v * .98, 1 / n)) / one; }
      x.putImageData(d, 0, 0);
      patCache[k] = ctx.createPattern(c, 'repeat');
    }
    return patCache[k];
  }

  // 망점(양수)과 빗금(음수). 종이에 붙은 무늬라 여러 번 칠해도 점이 어긋나지 않는다.
  function tonePattern(ctx, size, dens) {
    const k = 't' + size + '_' + dens; if (patCache[k]) return patCache[k]; const n = Math.abs(size) * 2, c = mk(n, n), x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#000';
    if (size > 0) { const r = n / 2 * Math.sqrt(dens / 100 / Math.PI * 2); for (const [a, b] of [[0, 0], [n, 0], [0, n], [n, n], [n / 2, n / 2]]) { x.beginPath(); x.arc(a, b, r, 0, 6.3); x.fill(); } }
    else { x.lineWidth = n * dens / 100 * .707; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(i * n - n, n * 2 - n); x.moveTo((i - 1) * n - 2, n + 2); x.lineTo(i * n + 2, -2); x.stroke(); } }
    return patCache[k] = ctx.createPattern(c, 'repeat');
  }

  /* ---- 붓 끝 모양 ---- */
  const poly = (x, n, f) => { x.beginPath(); for (let i = 0; i < n; i++) { const [a, r] = f(i); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); };
  const dots = (x, L) => { for (const [a, b, r] of L) { x.beginPath(); x.arc(a, b, r, 0, 6.3); x.fill(); } };
  const SHAPE = {
    star: x => poly(x, 10, i => [i * Math.PI / 5 - Math.PI / 2, i % 2 ? .42 : 1]),
    spark: x => { x.beginPath(); x.moveTo(0, -1); x.quadraticCurveTo(.08, -.08, .7, 0); x.quadraticCurveTo(.08, .08, 0, 1); x.quadraticCurveTo(-.08, .08, -.7, 0); x.quadraticCurveTo(-.08, -.08, 0, -1); x.fill(); },
    heart: x => { x.beginPath(); x.moveTo(0, .85); x.bezierCurveTo(-1.35, -.1, -.75, -1.05, 0, -.42); x.bezierCurveTo(.75, -1.05, 1.35, -.1, 0, .85); x.fill(); },
    petal: x => { x.beginPath(); x.moveTo(0, .95); x.bezierCurveTo(-.95, .3, -.62, -.8, -.16, -.92); x.lineTo(0, -.68); x.lineTo(.16, -.92); x.bezierCurveTo(.62, -.8, .95, .3, 0, .95); x.fill(); },
    leaf: x => { x.beginPath(); x.moveTo(-1, 0); x.quadraticCurveTo(-.1, -.85, 1, 0); x.quadraticCurveTo(-.1, .85, -1, 0); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = .05; x.beginPath(); x.moveTo(-.8, 0); x.lineTo(.8, 0); x.stroke(); },
    snow: x => { x.lineWidth = .11; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -.9); x.moveTo(-.24, -.8); x.lineTo(0, -.56); x.lineTo(.24, -.8); x.stroke(); x.restore(); } },
    ring: x => { x.lineWidth = .07; x.beginPath(); x.arc(0, 0, .92, 0, 6.3); x.stroke(); x.lineWidth = .1; x.lineCap = 'round'; x.beginPath(); x.arc(0, 0, .66, 3.5, 4.4); x.stroke(); },
    grass: x => { for (const [a, b, c] of [[-.5, -.9, -.7], [-.15, -.2, -1], [.2, .5, -.85], [.5, .95, -.45]]) { x.beginPath(); x.moveTo(a - .09, 1); x.quadraticCurveTo(a - .05, .1, b, c); x.quadraticCurveTo(a + .12, .1, a + .09, 1); x.fill(); } },
    rain: x => { x.lineWidth = .04; x.lineCap = 'round'; x.beginPath(); x.moveTo(.22, -.95); x.lineTo(-.22, .95); x.stroke(); },
    cloud: x => { const r = rng(9); x.globalAlpha = .5; dots(x, Array.from({ length: 16 }, () => { const a = r() * 6.3, d = r() * .6; return [Math.cos(a) * d, Math.sin(a) * d, .14 + r() * .24]; })); },
    fur: x => { for (let i = -3; i < 4; i++) { x.beginPath(); x.moveTo(-.7, i * .22 - .05); x.quadraticCurveTo(.2, i * .24, .95, i * .27 + .12); x.quadraticCurveTo(.1, i * .24 + .08, -.7, i * .22 + .05); x.fill(); } },
    hair: x => dots(x, [[0, -.9, .035], [0, -.68, .06], [0, -.46, .03], [0, -.27, .085], [0, -.02, .05], [0, .2, .1], [0, .44, .04], [0, .64, .07], [0, .88, .035]]),
    // 연필심: 잔 알갱이가 촘촘히 박힌 모양. 돌리지 않고 찍어서 획 방향으로 결이 난다
    lead: x => { const r = rng(31); for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = Math.pow(r(), .62) * .93; x.globalAlpha = .35 + r() * .65; dots(x, [[Math.cos(a) * d, Math.sin(a) * d, .04 + r() * .1]]); } },
    // 물 얼룩: 가장자리가 구름처럼 울퉁불퉁
    blob: x => { const r = rng(12), k = Array.from({ length: 5 }, (_, i) => [i + 2, r() * 6.3, .17 / (i + 1.4)]); poly(x, 90, i => { const a = i / 90 * 6.2832; return [a, .8 + k.reduce((s, [n, p, m]) => s + Math.sin(a * n + p) * m, 0)]; }); },
    ...Object.fromEntries([0, 1, 2, 3].map(n => ['hairs' + n, x => { const r = rng(44); if (n === 3) { x.beginPath(); x.arc(0, 0, .8, 0, 6.3); x.fill(); } for (let i = 0; i < [16, 34, 80, 90][n]; i++) { const y = (r() * 2 - 1) * .95, w = Math.sqrt(1 - y * y); x.globalAlpha = .7 + r() * .3; dots(x, [[(r() - .5) * w * .8, y, [.022, .035, .06, .05][n] * (.6 + r())]]); } }])),
    // 정보량 브러시: 획을 가로지르는 짧은 선, 나란한 세 줄, 겹줄
    bar: x => { x.lineWidth = .1; x.lineCap = 'butt'; x.beginPath(); x.moveTo(0, -.95); x.lineTo(0, .95); x.stroke(); },
    three: x => dots(x, [[0, -.72, .1], [0, -.05, .17], [0, .66, .07]]),
    lines: x => { const r = rng(17); dots(x, Array.from({ length: 11 }, (_, i) => [(r() - .5) * .2, -.92 + i * .184, .03 + r() * .045])); },
    // 말라 가는 잉크: 속은 까맣고 가장자리만 부스러진다
    dryink: x => { const r = rng(63); x.beginPath(); x.arc(0, 0, .6, 0, 6.3); x.fill(); for (let i = 0; i < 90; i++) { const a = r() * 6.3, d = .5 + r() * .46; x.globalAlpha = .5 + r() * .5; dots(x, [[Math.cos(a) * d, Math.sin(a) * d, .02 + r() * .055]]); } },
    rake: x => dots(x, [-.86, -.43, 0, .43, .86].map(y => [0, y, .11])),
    dry: x => { const r = rng(21); for (let i = 0; i < 90; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * .95; x.globalAlpha = .25 + r() * .75; dots(x, [[Math.cos(a) * d, Math.sin(a) * d, .015 + r() * .05]]); } },
    dash: x => { x.lineWidth = .3; x.lineCap = 'round'; x.beginPath(); x.moveTo(-.7, 0); x.lineTo(.7, 0); x.stroke(); },
    chain: x => { x.lineWidth = .2; x.beginPath(); x.ellipse(0, 0, .85, .48, 0, 0, 6.3); x.stroke(); },
    lace: x => { x.lineWidth = .09; x.beginPath(); x.arc(0, -.5, .62, 0, Math.PI); x.stroke(); x.beginPath(); x.moveTo(-1, -.5); x.lineTo(1, -.5); x.stroke(); dots(x, [[0, -.18, .13], [-.3, -.3, .07], [.3, -.3, .07], [0, .32, .1]]); x.beginPath(); x.arc(0, .32, .2, 0, 6.3); x.stroke(); },
  };
  const tips = new Map();
  function tip(kind, hard, res, color) {
    const k = [kind, hard, res, color].join();
    if (tips.has(k)) return tips.get(k);
    if (tips.size > 240) tips.clear();
    const c = mk(res, res), x = c.getContext('2d'); if (SHAPE[kind]) { x.translate(res / 2, res / 2); x.scale(res * .48, res * .48); x.fillStyle = x.strokeStyle = color; SHAPE[kind](x); tips.set(k, c); return c; }
    const d = x.createImageData(res, res), [R, G, B] = rgb(color), r = rng(5), h = hard / 100;
    const hairs = Array.from({ length: 70 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * .93; return [Math.cos(a) * q, Math.sin(a) * q, .06 + r() * .15, .35 + r() * .65]; });
    const spots = Array.from({ length: 34 }, () => { const a = r() * 6.283, q = Math.pow(r(), .7) * .95; return [Math.cos(a) * q, Math.sin(a) * q, .012 + r() * .035, .4 + r() * .6]; });
    const aa = 2.2 / res;
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const u = (i + .5) / res * 2 - 1, v = (j + .5) / res * 2 - 1, q = Math.hypot(u, v);
      let a = 0;
      if (kind === 'flat') a = clamp((1 - Math.max(Math.abs(u), Math.abs(v))) / aa);
      else if (kind === 'bristle') { for (const [hx, hy, hr, ha] of hairs) { const e = clamp((hr - Math.hypot(u - hx, v - hy)) / (hr * .5 + aa)) * ha; if (e > a) a = e; } a = Math.max(a, clamp((.72 - q) * 3) * h); }
      else if (kind === 'spray') { for (const [hx, hy, hr, ha] of spots) a = Math.max(a, clamp((hr - Math.hypot(u - hx, v - hy)) / aa + .3) * ha * (Math.hypot(u - hx, v - hy) < hr + aa ? 1 : 0)); }
      else { const e = Math.min(h, 1 - aa); a = q <= e ? 1 : q >= 1 ? 0 : Math.pow(Math.cos((q - e) / (1 - e) * Math.PI / 2), 2); }
      const o = (j * res + i) * 4; d.data[o] = R; d.data[o + 1] = G; d.data[o + 2] = B; d.data[o + 3] = a * 255;
    }
    x.putImageData(d, 0, 0); tips.set(k, c); return c;
  }
  const resFor = s => s <= 14 ? 16 : s <= 30 ? 32 : s <= 60 ? 64 : s <= 120 ? 128 : 256;

  const dabC = mk(8, 8), dabX = dabC.getContext('2d');
  const smC = mk(8, 8), smX = smC.getContext('2d');
  const fit = (c, s) => { if (c.width < s) c.width = c.height = s; };

  class Stroke {
    /* buf: 획을 모으는 임시 캔버스 / layer: 섞기·문지르기가 직접 만지는 레이어 */
    constructor(br, color, buf, layer, o = {}) {
      Object.assign(this, { br, color, buf, layer, sim: !!o.sim, lock: !!o.lock, seed: o.seed || 1, syms: o.syms || null, si: 0, lasts: [] });
      // 색 있는 옅은 물감을 여러 번 겹치면 색이 틀어진다. 검정으로 모양만 모으고 마지막에 색을 입힌다
      if (br.mode === 'stamp' && !br.cj && !br.glow && color !== '#000000') { this.tint = color; this.color = '#000000'; }
      this.bx = buf.getContext('2d'); this.lx = layer ? layer.getContext('2d') : null;
      this.pts = []; this.box = null; this.reset();
      if (br.mode !== 'stamp' && layer) { this.before = mk(layer.width, layer.height); this.before.getContext('2d').drawImage(layer, 0, 0); }
    }
    reset() { this.rand = rng(this.seed); this.ang = null; this.carry = 0; this.dist = 0; this.total = Infinity; this.lasts = []; this.count = 0; }
    grow(x, y, r) {
      const b = this.box || (this.box = [1e9, 1e9, -1e9, -1e9]);
      b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], y - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], y + r);
    }
    rect() {
      if (!this.box) return null;
      const x = Math.max(0, Math.floor(this.box[0]) - 2), y = Math.max(0, Math.floor(this.box[1]) - 2);
      const w = Math.min(this.buf.width, Math.ceil(this.box[2]) + 2) - x, h = Math.min(this.buf.height, Math.ceil(this.box[3]) + 2) - y;
      return w > 0 && h > 0 ? [x, y, w, h] : null;
    }
    /* t: 펜 기울기(0 세움 ~ 1 눕힘), z: 눕힌 방향, v: 화면 속도 */
    add(x, y, p, t = 0, z = 0, v = 0) {
      const n = this.pts.length, q = this.pts[n - 1];
      if (q) {
        // 빨리 그을 땐 보정을 덜어서 선이 뒤처지지 않게, 천천히 그을 땐 떨림을 더 잡는다
        const st = this.br.stab / 100 * (1 - Math.min(.45, v * .12)), k = Math.pow(1 - st, 1.6) * .97 + .03;
        x = q.x + (x - q.x) * k; y = q.y + (y - q.y) * k; const kp = Math.max(k, .45); p = q.p + (p - q.p) * kp; t = q.t + (t - q.t) * .4; v = q.v + (v - q.v) * .3;
        if (Math.hypot(x - q.x, y - q.y) < .15) { q.p = Math.max(q.p, p); return; }
      }
      this.az = z; this.pts.push({ x, y, p, t, v }); this.seg(this.pts.length - 1);
    }
    seg(i) {
      const P = this.pts, b = P[i], a = P[i - 1], z = P[i - 2];
      if (!a) return;
      const m = mid;
      const s = z ? m(z, a) : a, e = m(a, b), n = Math.max(2, Math.ceil(Math.hypot(e.x - s.x, e.y - s.y) / 3));
      let q = s;
      for (let k = 1; k <= n; k++) {
        const t = k / n, u = 1 - t, f = c => u * u * s[c] + 2 * u * t * a[c] + t * t * e[c], nx = { x: f('x'), y: f('y'), p: f('p'), t: f('t'), v: f('v') };
        this.walk(q, nx); q = nx;
      }
    }
    diam(p, t = 0, v = 0) {
      const b = this.br;
      return Math.max(1, b.size * (b.pSize ? b.min / 100 + (1 - b.min / 100) * p : 1) * (1 + b.tilt / 100 * 3 * t * t) * (1 - b.spd / 100 * Math.min(1, v / 4)));
    }
    taperAt(d) {
      if (!this.sim || !this.br.taper) return 1;
      const L = Math.min(this.br.taper * 1.3 + this.br.size, this.total / 2.2);
      return Math.min(1, Math.sqrt(clamp(Math.min(d, this.total - d) / L)) + .02);
    }
    walk(a, b) {
      const len = Math.hypot(b.x - a.x, b.y - a.y); if (!len) return;
      let at = this.carry;
      while (at <= len) {
        const t = at / len, p = clamp((a.p + (b.p - a.p) * t) * this.taperAt(this.dist + at)), ti = a.t + (b.t - a.t) * t, v = a.v + (b.v - a.v) * t;
        if (this.br.dir) { const g = Math.atan2(b.y - a.y, b.x - a.x); if (this.ang == null) this.ang = g; else { let d = g - this.ang; d -= Math.round(d / 6.2832) * 6.2832; this.ang += d * .2; } }
        this.dab(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, p, ti, v, this.dist + at);
        at += this.br.tip === 'pixel' ? .5 : Math.max(.4, this.diam(p, ti, v) * this.br.space / 100 * (this.br.tip === 'flat' ? .6 : 1));
      }
      this.carry = at - len; this.dist += len;
    }
    /* 간격이 촘촘해도 겹친 결과가 정한 농도가 되도록 한 번 찍는 양을 나눈다 */
    alpha(p, d) {
      const b = this.br, f = b.flow / 100 * (b.pFlow ? Math.pow(p, b.fe) : 1) * (b.load ? .15 + .85 * Math.exp(-d / b.load) : 1);
      return f >= .995 && !b.pFlow ? 1 : 1 - Math.pow(1 - clamp(f, 0, .985), 1 / (1 + (100 / b.space - 1) * .5));
    }
    tone() {
      const j = this.br.cj; if (!j) return this.color;
      const k = Math.round((this.rand() - .5) * 4) / 2 * j / 100 * 255, c = this.cc || (this.cc = rgb(this.color));
      return '#' + c.map(v => Math.round(clamp(v + k, 0, 255)).toString(16).padStart(2, '0')).join('');
    }
    turn(t) { const a = this.turn1(t); return this.am ? this.am(a) : a; }
    turn1(t) { const b = this.br; return b.spin ? this.rand() * 6.283 : b.dir && this.ang != null ? this.ang : b.tilt && t > .3 ? this.az : b.angle * Math.PI / 180; }
    /* 대칭: 한 번 찍을 때 거울 자리에도 같이 찍는다 */
    dab(x, y, p, t = 0, v = 0, d = 0) {
      if (!this.syms) return this.dab1(x, y, p, t, v, d);
      this.syms.forEach((f, i) => { const [X, Y, am] = f(x, y); this.si = i; this.am = am; this.dab1(X, Y, p, t, v, d); }); this.am = null; this.si = 0;
    }
    dab1(x, y, p, t, v, d) {
      const b = this.br, r = this.rand, s = Math.max(1, this.diam(p, t, v) * (b.sj ? 1 - r() * b.sj / 100 : 1)); this.count++;
      if (b.mode !== 'stamp') return this.wet(x, y, p, s, d);
      const off = b.scatter / 200 + b.jit / 200 * (1 - .7 * p);
      if (off) { const a = r() * 6.283, q = r() * s * off; x += Math.cos(a) * q; y += Math.sin(a) * q; }
      const g = this.bx; this.grow(x, y, s * (b.glow ? 2.6 : .75) + 1);
      if (b.tip === 'pixel') { const n = Math.max(1, Math.round(b.size)); g.globalAlpha = 1; g.fillStyle = this.color; g.fillRect(Math.floor(x - (n - 1) / 2), Math.floor(y - (n - 1) / 2), n, n); return; }
      g.globalAlpha = this.alpha(p, d) * (1 - b.tilt / 100 * .6 * t);
      if (b.tip === 'round' && b.hard >= 98 && !b.grain && !b.tone) { g.fillStyle = this.color; g.beginPath(); g.ellipse(x, y, s / 2, s / 2 * b.round / 100, b.angle * Math.PI / 180, 0, 6.2832); g.fill(); return; }
      // 힘이 빠질수록 붓털이 성기게 갈라진다
      const kind = b.tip === 'hairs' ? 'hairs' + (b.split && s > 12 ? clamp(Math.floor((p + (r() - .5) * .16) * 5.2 - Math.min(v, 4) * .16), 0, 3) : 3) : b.tip, ti = tip(kind, Math.round(Math.min(100, b.hard + b.hp * p) / 5) * 5, resFor(s), this.tone()), rot = this.turn(t), sq = b.round / 100;
      if (!b.grain && !b.tone) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, sq); g.drawImage(ti, -s / 2, -s / 2, s, s); g.restore(); return; }
      const n = Math.ceil(s) + 3, ox = Math.floor(x - n / 2), oy = Math.floor(y - n / 2);
      fit(dabC, n); dabX.globalCompositeOperation = 'source-over'; dabX.clearRect(0, 0, n, n);
      dabX.save(); dabX.translate(x - ox, y - oy); dabX.rotate(rot); dabX.scale(1, sq); dabX.drawImage(ti, -s / 2, -s / 2, s, s); dabX.restore();
      dabX.save(); dabX.globalCompositeOperation = 'destination-in'; dabX.beginPath(); dabX.rect(0, 0, n, n); dabX.clip(); dabX.translate(-ox, -oy); dabX.fillStyle = b.tone ? tonePattern(dabX, b.tone, b.td) : paperPattern(dabX, b.grain, p * (1 - .5 * t), b.space); dabX.fillRect(ox, oy, n, n); dabX.restore();
      g.drawImage(dabC, 0, 0, n, n, ox, oy, n, n);
    }
    /* 직전 자리의 물감을 끌고 와서 섞는다. 물감이 닳으면 끌기만 한다. */
    wet(x, y, p, s, d) {
      const b = this.br, g = this.lx, L = this.lasts[this.si] || { x, y }; this.grow(x, y, s * .6 + 1);
      const n = Math.ceil(s) + 2, res = resFor(s), rot = this.turn(0), k = b.pFlow ? .35 + .65 * Math.pow(p, b.fe) : 1;
      fit(smC, n); smX.globalCompositeOperation = 'source-over'; smX.clearRect(0, 0, n, n);
      smX.drawImage(this.layer, L.x - n / 2, L.y - n / 2, n, n, 0, 0, n, n);
      smX.save(); smX.globalCompositeOperation = 'destination-in'; smX.translate(n / 2, n / 2); smX.rotate(rot); smX.drawImage(tip(b.tip, b.hard, res, '#000000'), -s / 2, -s / 2, s, s); smX.restore();
      g.save(); if (this.lock) g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = clamp((b.mode === 'mix' ? .55 : b.flow / 100) * k);
      if (this.lasts[this.si]) g.drawImage(smC, 0, 0, n, n, x - n / 2, y - n / 2, n, n);
      if (b.mode === 'mix') { g.globalAlpha = this.alpha(p, d); g.translate(x, y); g.rotate(rot); g.drawImage(tip(b.tip, b.hard, res, this.tone()), -s / 2, -s / 2, s, s); }
      g.restore(); this.lasts[this.si] = { x, y };
    }
    /* 대고만 있어도 계속 나오는 브러시 */
    spray() { const l = this.pts[this.pts.length - 1]; if (l) this.dab(l.x, l.y, l.p, 0, 0, this.dist); }
    /* 획을 다른 모양(직선·타원)으로 바꿔 다시 긋는다 */
    setPath(pts) { this.bx.clearRect(0, 0, this.buf.width, this.buf.height); if (this.before) { this.lx.clearRect(0, 0, this.buf.width, this.buf.height); this.lx.drawImage(this.before, 0, 0); } this.pts = pts; this.reset(); this.box = null; for (let i = 1; i < pts.length; i++) this.seg(i); }
    end(x, y) {
      const P = this.pts, l = P[P.length - 1];
      if (x != null && l && Math.hypot(x - l.x, y - l.y) > .5) {
        // 손 떨림 보정으로 뒤처진 만큼 마저 따라간다
        const n = Math.ceil(Math.min(12, Math.hypot(x - l.x, y - l.y) / 3)) || 1;
        for (let i = 1; i <= n; i++) { P.push({ x: l.x + (x - l.x) * i / n, y: l.y + (y - l.y) * i / n, p: l.p * (this.sim ? 1 : 1 - .6 * i / n), t: l.t, v: l.v }); this.seg(P.length - 1); }
      }
      if (this.dist < 1 && l) { this.dab(l.x, l.y, Math.max(l.p, .55)); return; }
      const f = P[P.length - 1], e = P[P.length - 2]; if (e) this.walk(mid(e, f), f);
      if (this.sim && this.br.taper && this.br.mode === 'stamp') this.replay();
    }
    replay() {
      const L = this.dist; this.bx.clearRect(0, 0, this.buf.width, this.buf.height); this.reset(); this.total = L;
      for (let i = 1; i < this.pts.length; i++) this.seg(i);
      const P = this.pts, f = P[P.length - 1], e = P[P.length - 2]; if (e) this.walk(mid(e, f), f);
    }
  }

  /* 모은 획을 레이어에 얹는다. 수채는 가장자리에 물감이 고인다. */
  let eA, eB, eS, eT;
  function stamp(ctx, st, o) {
    const r = st.rect(), b = st.br; if (!r || b.mode !== 'stamp') return;
    const [x, y, w, h] = r; let src = st.buf, sx = x, sy = y;
    if ((b.edge || b.glow) && !o.erase && (!eA || eA.width < w || eA.height < h)) { eA = mk(st.buf.width, st.buf.height); eB = mk(st.buf.width, st.buf.height); eS = mk(st.buf.width, st.buf.height); }
    if (b.glow && !o.erase) {
      // 색 번짐을 깔고 가운데는 희게
      const A = eA.getContext('2d'), S = eS.getContext('2d');
      ctx.save(); ctx.globalCompositeOperation = o.lock ? 'source-atop' : 'source-over'; ctx.globalAlpha = b.op / 100 * b.glow / 100; ctx.imageSmoothingQuality = 'high'; S.imageSmoothingQuality = 'high';
      for (const q of [1.1, .5]) { const k = Math.max(2, b.size * q), sw = Math.ceil(w / k), sh = Math.ceil(h / k); S.clearRect(0, 0, sw + 2, sh + 2); S.drawImage(st.buf, x, y, w, h, 0, 0, sw, sh); ctx.drawImage(eS, 0, 0, sw, sh, x, y, w, h); }
      A.globalCompositeOperation = 'source-over'; A.globalAlpha = 1; A.clearRect(0, 0, w, h); A.drawImage(st.buf, x, y, w, h, 0, 0, w, h); A.globalCompositeOperation = 'source-atop'; A.fillStyle = 'rgba(255,255,255,.72)'; A.fillRect(0, 0, w, h);
      ctx.globalAlpha = b.op / 100; ctx.drawImage(eA, 0, 0, w, h, x, y, w, h); ctx.restore(); return;
    }
    if (b.edge && !o.erase) {
      const A = eA.getContext('2d'), B = eB.getContext('2d'), S = eS.getContext('2d'), k = Math.max(3, b.size / 7), sw = Math.max(1, Math.ceil(w / k)), sh = Math.max(1, Math.ceil(h / k));
      S.imageSmoothingQuality = 'high'; S.clearRect(0, 0, sw + 2, sh + 2); S.drawImage(st.buf, x, y, w, h, 0, 0, sw, sh);
      B.globalCompositeOperation = 'source-over'; B.clearRect(0, 0, w, h); B.drawImage(st.buf, x, y, w, h, 0, 0, w, h);
      B.globalCompositeOperation = 'destination-out'; B.imageSmoothingQuality = 'high'; B.drawImage(eS, 0, 0, sw, sh, 0, 0, w, h);
      A.globalCompositeOperation = 'source-over'; A.clearRect(0, 0, w, h); A.globalAlpha = 1 - b.edge / 220; A.drawImage(st.buf, x, y, w, h, 0, 0, w, h);
      A.globalCompositeOperation = 'lighter'; A.globalAlpha = b.edge / 100; A.drawImage(eB, 0, 0, w, h, 0, 0, w, h); A.drawImage(eB, 0, 0, w, h, 0, 0, w, h); A.globalAlpha = 1;
      src = eA; sx = sy = 0;
    }
    if (st.tint && !o.erase) {
      if (!eT || eT.width < w || eT.height < h) eT = mk(Math.max(w, st.buf.width), Math.max(h, st.buf.height)); const T = eT.getContext('2d');
      T.globalCompositeOperation = 'source-over'; T.clearRect(0, 0, w, h); T.drawImage(src, sx, sy, w, h, 0, 0, w, h); T.globalCompositeOperation = 'source-in'; T.fillStyle = st.tint; T.fillRect(0, 0, w, h); src = eT; sx = sy = 0;
    }
    ctx.save(); ctx.globalAlpha = b.op / 100;
    ctx.globalCompositeOperation = o.erase ? 'destination-out' : o.lock ? 'source-atop' : b.blend;
    ctx.drawImage(src, sx, sy, w, h, x, y, w, h); ctx.restore();
  }

  /* 목록에 보여 줄 견본: 같은 엔진으로 실제로 그어서 만든다 */
  function preview(br, w, h) {
    const out = mk(w, h), x = out.getContext('2d'), b = Object.assign({}, br, { size: clamp(br.size * 1.5, h * .09, h * (br.glow ? .16 : br.tone ? .7 : .55)), stab: 0, tone: Math.sign(br.tone) * Math.min(6, Math.abs(br.tone)), scatter: Math.min(br.scatter, 70) });
    if (b.mode !== 'stamp') { x.fillStyle = '#000'; for (let i = 0; i < 5; i++) x.fillRect(w * (.1 + i * .18), h * .12, w * .07, h * .76); }
    const buf = mk(w, h), s = new Stroke(b, b.mode === 'mix' ? '#777777' : '#000000', buf, out);
    for (let i = 0; i <= 44; i++) { const t = i / 44; s.add(w * (.07 + .86 * t), h * (.5 + .24 * Math.sin(t * 6.283)), Math.pow(Math.sin(Math.PI * clamp(t, .015, .985)), .8)); }
    s.end(); stamp(x, s, {}); return out;
  }

  window.Brush = { BRUSHES, BASE, Stroke, stamp, preview, mk, clamp };
})();
