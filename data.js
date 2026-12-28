/* 캐릭터(AniList 공개 자료), 검색, 저장 */
'use strict';
(function () {
  const store = { get(k, d) { try { const v = localStorage.getItem('draw.' + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem('draw.' + k, JSON.stringify(v)); } catch (_) { } } };
  const hangul = /[가-힣]/, pick = a => a[Math.random() * a.length | 0], KO = window.KO;

  /* ---- AniList ---- */
  let waitUntil = 0;
  const memo = new Map();
  async function gql(query, variables, keep) {
    const key = keep && JSON.stringify([query.slice(0, 40), variables]); if (key && memo.has(key)) return memo.get(key);
    if (Date.now() < waitUntil) throw Error('limit');
    const r = await fetch('https://graphql.anilist.co', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) });
    if (r.status === 429) { waitUntil = Date.now() + (+r.headers.get('Retry-After') || 60) * 1000; throw Error('limit'); }
    const j = await r.json(); if (!j.data) throw Error('anilist'); if (key) memo.set(key, j.data); return j.data;
  }
  const MF = 'id idMal type format title{romaji native}synonyms isAdult genres', CF = 'id name{full native alternative}image{large}';
  const okMedia = m => m && !m.isAdult && !(m.genres || []).some(g => g === 'Hentai' || g === 'Ecchi');

  /* ---- 한국어로 ---- */
  // 정식 제목은 ko.js(위키데이터)에서, 없으면 AniList에 올라온 한글 별칭에서 찾는다
  /* 제목과 이름에 섞인 영어를 한글로 바꾸거나 뺀다 */
  const SAY = { SEED: '시드', DESTINY: '데스티니', FREEDOM: '프리덤', ORIGIN: '오리진', THE: '더', REBORN: '리본', GO: '고', GT: '지티', ZZ: '더블제타', Z: '제타', W: '윙', X: '엑스', MS: '모빌슈트', TV: '텔레비전', OVA: '비디오판', BABYLON: '바빌론', LOVE: '러브', TO: '투', II: '2', III: '3', IV: '4', JR: '주니어', SHOW: '쇼', STAR: '스타', NEW: '뉴', NEXT: '넥스트', SUPER: '슈퍼', ZERO: '제로', ONE: '원', DAY: '데이', LIVE: '라이브', MOVIE: '무비', STAGE: '스테이지', VS: '대', AND: '앤드', OF: '오브', DX: '디엑스', BASTARD: '바스타드', BALANCE: '밸런스', BLACK: '블랙', WHITE: '화이트', FINAL: '파이널', LAST: '라스트', KING: '킹', GIRL: '걸', GIRLS: '걸스', BOYS: '보이스' };
  const ABC = { A: '에이', B: '비', C: '시', D: '디', E: '이', F: '에프', G: '지', H: '에이치', I: '아이', J: '제이', K: '케이', L: '엘', M: '엠', N: '엔', O: '오', P: '피', Q: '큐', R: '아르', S: '에스', T: '티', U: '유', V: '브이', W: '더블유', X: '엑스', Y: '와이', Z: '제트' };
  function plain(t) {
    if (!t || !/[A-Za-z]/.test(t)) return t || ''; if (!hangul.test(t)) return '';
    return t.replace(/[A-Za-z][A-Za-z'’]*/g, w => { const u = w.toUpperCase().replace(/['’]/g, ''); return SAY[u] || (u.length <= 2 ? [...u].map(c => ABC[c]).join('') : ''); }).replace(/\(\s*\)|\[\s*\]/g, '').replace(/\s+([!?.,:])/g, '$1').replace(/[\s:~\-,&·]+$/, '').replace(/^[\s:~\-,&·]+/, '').replace(/([:~\-])\s*[:~\-]+/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }
  const plainName = c => { const n = plain(KO.c[c.id] || c.n || ''); return hangul.test(n) ? n : ''; };
  const koTitle = m => plain((m.type === 'MANGA' ? KO.m[m.id] || KO.xm[m.idMal] : KO.a[m.id] || KO.xa[m.idMal]) || (m.synonyms || []).find(s => hangul.test(s)) || '');
  const FORM = { TV: '애니', TV_SHORT: '짧은 애니', MOVIE: '극장판', OVA: '비디오판', ONA: '웹 애니', SPECIAL: '특별편', MUSIC: '뮤직비디오', MANGA: '만화', NOVEL: '소설', ONE_SHOT: '단편 만화' };
  const make = (o, v, e = 0) => String.fromCharCode(0xAC00 + o * 588 + v * 28 + e), addEnd = (s, e) => { const k = s.charCodeAt(s.length - 1) - 0xAC00; return k >= 0 && k < 11172 && k % 28 === 0 ? s.slice(0, -1) + String.fromCharCode(0xAC00 + k + e) : s; };
  const ON = { '': 11, k: 15, g: 0, s: 9, sh: 9, z: 12, j: 12, t: 16, ch: 14, ts: 14, d: 3, n: 2, h: 18, f: 18, b: 7, p: 17, m: 6, y: 11, r: 5, w: 11 }, VO = { a: 0, i: 20, u: 13, e: 5, o: 8 }, YV = { a: 2, u: 17, o: 12, i: 20, e: 7 };
  function fromRomaji(w) {
    w = w.toLowerCase().replace(/ou|oo|ō/g, 'o').replace(/uu|ū/g, 'u').replace(/aa/g, 'a'); let out = '', i = 0;
    while (i < w.length) {
      const r = w.slice(i); let m;
      if ((m = r.match(/^(kk|ss|tt|pp|cc|tc)/)) && out) { out = addEnd(out, 19); i++; continue; }
      if ((m = r.match(/^(sh|ch|ts|[kgsztdnhfbpmyrwj]?)(y?)([aiueo])/))) {
        const [a, c, y, v] = m; let vi = VO[v]; if (c === 'y') vi = YV[v]; else if (y || (c === 'sh' && v !== 'i')) vi = YV[v]; if (c === 'w') vi = v === 'a' ? 9 : 8; if (v === 'u' && !y && ['s', 'z', 'ts'].includes(c)) vi = 18;
        out += make(ON[c], vi); i += a.length; continue;
      }
      if (/^n'?/.test(r) && out) { out = addEnd(out, 4); i += r[1] === "'" ? 2 : 1; continue; } if (/^m[bp]/.test(r) && out) { out = addEnd(out, 16); i++; continue; } if (r[0] === '-') { i++; continue; }
      return null;
    }
    return out;
  }
  const KANA = Object.fromEntries('ア아イ이ウ우エ에オ오カ카キ키ク쿠ケ케コ코サ사シ시ス스セ세ソ소タ타チ치ツ츠テ테ト토ナ나ニ니ヌ누ネ네ノ노ハ하ヒ히フ후ヘ헤ホ호マ마ミ미ム무メ메モ모ヤ야ユ유ヨ요ラ라リ리ル루レ레ロ로ワ와ヲ오ガ가ギ기グ구ゲ게ゴ고ザ자ジ지ズ즈ゼ제ゾ조ダ다ヂ지ヅ즈デ데ド도バ바ビ비ブ부ベ베ボ보パ파ピ피プ푸ペ페ポ포ヴ브'.match(/../g).map(p => [p[0], p[1]]));
  const CLIP = { ク: '크', グ: '그', ト: '트', ド: '드', フ: '프', プ: '프', ブ: '브', ム: '무', ヴ: '브' }, SMALL = { ャ: 2, ュ: 17, ョ: 12, ァ: 0, ィ: 20, ゥ: 13, ェ: 5, ォ: 8 };
  function fromKana(w) {
    w = w.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)); const foreign = /[ーッャュョァィゥェォンヴ]/.test(w) || w.length > 4; let out = '';
    for (let i = 0; i < w.length; i++) {
      const c = w[i], n = w[i + 1];
      if (c === 'ー') continue; if (c === 'ン') { out = addEnd(out, 4); continue; } if (c === 'ッ') { out = addEnd(out, 19); continue; }
      if (!KANA[c]) return null;
      if (n in SMALL) { const o = c === 'ウ' ? 11 : (KANA[c].charCodeAt(0) - 0xAC00) / 588 | 0; let v = SMALL[n]; if (c === 'ウ') v = { ィ: 16, ェ: 15, ォ: 14 }[n] || v; if ('ジチ'.includes(c)) v = { 2: 0, 17: 13, 12: 8 }[v] ?? v; out += make(o, v); i++; continue; }
      if (foreign && out && n !== 'ー') { if (c === 'ル' && (!n || !'ア이'.includes(n))) { const b = out; out = addEnd(out, 8); if (b !== out) continue; } if (c === 'ム' && !n) { out = addEnd(out, 16); continue; } }
      out += foreign && n !== 'ー' && CLIP[c] && !(c === 'ム') ? CLIP[c] : KANA[c];
    }
    return out;
  }
  const koName = c => { const n = plain(koName0(c)); return hangul.test(n) ? n : ''; };
  function koName0(c) {
    if (KO.c[c.id]) return KO.c[c.id]; const a = (c.name.alternative || []).find(s => hangul.test(s)); if (a) return a; const j = (c.name.native || '').trim(), f = (c.name.full || '').trim(); if (hangul.test(j)) return j;
    if (j && /^[ァ-ヶー・＝=\s]+$/.test(j)) { const p = j.split(/[・＝=\s]+/).map(fromKana); if (p.every(Boolean)) return p.join(' '); }
    const p = f.replace(/[.]/g, '').split(/\s+/).map(fromRomaji); if (f && p.every(Boolean)) return (/[一-龯ぁ-ゖ]/.test(j) && p.length === 2 ? p.reverse() : p).join(' ');
    return f || j;
  }
  function toChar(c, m) {
    if (!c || !c.image || !c.image.large || /default\.(jpg|png)/.test(c.image.large)) return null;
    const list = m ? [m] : (c.media ? c.media.nodes : []); if (!list.length || !list.every(okMedia)) return null;
    return { id: c.id, n: koName(c), j: c.name.native || c.name.full, w: list.map(koTitle).find(Boolean) || '', img: c.image.large };
  }
  const Q = {
    pool: `query($i:[Int]){Page(perPage:25){media(id_in:$i,isAdult:false,genre_not_in:["Ecchi","Hentai"]){${MF} characters(perPage:10,sort:[ROLE,RELEVANCE]){nodes{${CF}}}}}}`,
    ids: `query($c:[Int],$m:[Int]){a:Page(perPage:40){characters(id_in:$c){${CF} media(perPage:3,sort:POPULARITY_DESC){nodes{${MF}}}}} b:Page(perPage:16){media(id_in:$m,isAdult:false,sort:POPULARITY_DESC){${MF} coverImage{medium}}}}`,
    find: `query($s:String){a:Page(perPage:24){characters(search:$s){${CF} media(perPage:3,sort:POPULARITY_DESC){nodes{${MF}}}}} b:Page(perPage:8){media(search:$s,isAdult:false){${MF} coverImage{medium}}}}`,
    cast: `query($id:Int,$p:Int){Media(id:$id){${MF} characters(page:$p,perPage:25,sort:[ROLE,RELEVANCE]){pageInfo{hasNextPage}nodes{${CF}}}}}`,
    one: `query($id:Int){Character(id:$id){${CF} media(perPage:3,sort:POPULARITY_DESC){nodes{${MF}}}}}`,
  };

  /* 한국어 제목이 있는 작품 4천여 개에서 아무거나 골라 등장인물을 데려온다 */
  // 이름이 온전히 한글인 캐릭터만 내보낸다. 몽키 D. 루피처럼 한 글자 알파벳은 괜찮다
  const named = c => hangul.test(c.n) && hangul.test(c.w) && !/^(애니메이션|시즌|제)\s*\d+|어벤[저져]스|마블|아이언맨|배트맨|스파이더맨|엑스맨/.test(c.w) && !/[A-Za-zぁ-ヿ一-龯]/.test(c.n + c.w);
  let pool = store.get('pool5', []).filter(named).map(c => Object.assign(c, { w: plain(c.w) })), filling = null, seen = store.get('seen', []); const workIds = [Object.keys(KO.a), Object.keys(KO.m)];
  async function fill() {
    const g = await gql(Q.pool, { i: Array.from({ length: 25 }, (_, i) => +pick(workIds[i % 2])) }), have = new Set([...pool.map(c => c.id), ...seen]);
    for (const m of g.Page.media) if (okMedia(m) && koTitle(m)) for (const c of m.characters.nodes) { const x = toChar(c, m); if (x && named(x) && !have.has(x.id)) { have.add(x.id); pool.push(x); } }
    if (!pool.length) throw Error('empty'); store.set('pool5', pool);
  }
  const refill = () => filling || (filling = fill().finally(() => { filling = null; }));
  async function randomChar(avoid = []) {
    const s = settings(), favs = store.get('favs', []);
    if (s.from === 'fav' && favs.length) { const f = favs.filter(c => !avoid.some(a => a.id === c.id)); return pick(f.length ? f : favs); }
    if (pool.length < 60) { const f = refill(); if (!pool.length) await f; else f.catch(() => { }); }
    // 같은 작품이 줄줄이 나오지 않게
    const w = new Set(avoid.map(a => a.w)); let c = pool.filter(x => !w.has(x.w)); if (!c.length) c = pool;
    const r = pick(c); pool.splice(pool.indexOf(r), 1); seen.push(r.id); if (seen.length > 600) seen = seen.slice(-600); store.set('pool5', pool); store.set('seen', seen); return r;
  }

  /* ---- 한글 검색 ---- */
  // AniList에는 한글 캐릭터 이름이 거의 없다. 위키데이터에서 영어 이름을 찾고, 없으면 일본어 표기 규칙을 거꾸로 돌려 로마자로 바꾼다.
  function romaji(str, hard) {
    const C = ['g', 'k', 'n', 'd', 't', 'r', 'm', 'b', 'p', 's', 's', '', 'j', 'ts', 'ch', 'k', 't', 'p', 'h'], V = ['a', 'e', 'ya', 'e', 'o', 'e', 'yo', 'e', 'o', 'wa', 'e', 'e', 'yo', 'u', 'wo', 'we', 'ui', 'yu', 'u', 'ui', 'i'];
    const fix = { tsa: 'tsu', si: 'shi', sya: 'sha', syu: 'shu', syo: 'sho', chya: 'cha', chyu: 'chu', chyo: 'cho', che: 'che', jya: 'ja', jyu: 'ju', jyo: 'jo', ja: 'za', ju: 'zu', jo: 'zo', je: 'ze', hu: 'fu', tu: 'tsu', chi: 'chi' };
    return str.split(/\s+/).map(w => [...w].map((ch, i) => {
      const k = ch.charCodeAt(0) - 0xAC00; if (k < 0 || k > 11171) return ch;
      const ci = k / 588 | 0, vi = (k % 588) / 28 | 0, e = k % 28; let c = C[ci]; if (hard && !i) c = { g: 'k', d: 't', j: 'ch' }[c] || c;
      let o = c + V[vi]; if (ch === '츠' || ch === '쓰' || ch === '쯔') o = 'tsu'; else if (ci !== 13) o = fix[o] || o;
      return o + (e === 4 || e === 16 || e === 21 ? 'n' : '');
    }).join('')).join(' ');
  }
  async function wiki(s) {
    const u = 'https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbsearchentities', search: s, language: 'ko', uselang: 'en', format: 'json', origin: '*', limit: 4 });
    const j = await fetch(u, { signal: AbortSignal.timeout(8000) }).then(r => r.json());
    return [...new Set((j.search || []).map(x => x.label).filter(x => x && !hangul.test(x)))].slice(0, 2);
  }
  const flat = s => s.toLowerCase().replace(/[\s!?.,:;~·・'"\-_()[\]【】]/g, '');
  const local = (o, q, n) => { const r = []; for (const id in o) { const t = flat(o[id]), i = t.indexOf(q); if (i >= 0) r.push([i * 3 + t.length - q.length, +id]); } return r.sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); };
  async function search(s) {
    s = s.trim().normalize('NFC'); const chars = new Map(), works = new Map(), q = flat(s), ko = hangul.test(s), jobs = [];
    const put = (g, junk) => { g.a.characters.forEach(c => { const x = toChar(c); if (x && !(junk && !flat(x.n).includes(q))) chars.set(x.id, x); }); g.b.media.forEach(m => { if (okMedia(m)) works.set(m.id, { id: m.id, w: koTitle(m), o: m.title.native || m.title.romaji, img: m.coverImage.medium, f: FORM[m.format] || '' }); }); };
    if (ko && q.length > 0) { const c = local(KO.c, q, 40), m = [...local(KO.a, q, 8), ...local(KO.m, q, 8)]; if (c.length || m.length) jobs.push(gql(Q.ids, { c: c.length ? c : [0], m: m.length ? m : [0] }, true).then(g => put(g))); }
    let err; for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') err = r.reason;
    if (chars.size < 1 || works.size < 1) {
      let words = [s]; if (ko) { const w = await wiki(s).catch(() => []); words = [...new Set([s, ...w, ...(w.length || chars.size ? [] : [romaji(s), romaji(s, true)])])]; }
      const got = await Promise.allSettled(words.map(x => gql(Q.find, { s: x }, true))); got.forEach((g, i) => { if (g.status === 'fulfilled') put(g.value, hangul.test(words[i])); else err = g.reason; });
    }
    if (!chars.size && !works.size && err) throw err;
    // 한국어 제목이 있는 작품이 있으면 그것만, 하나도 없을 때만 원래 제목을 보여 준다
    const all = [...works.values()].sort((a, b) => (a.w || a.o).length - (b.w || b.o).length), named = all.filter(w => w.w); return { chars: [...chars.values()], works: named.length ? named : all.map(w => Object.assign(w, { w: hangul.test(w.o) ? plain(w.o) : '한국어 제목 없음' })) };
  }
  /* 치는 동안 보여 줄 이름 */
  function suggest(s) { const q = flat(s.trim().normalize('NFC')); if (!q || !hangul.test(q)) return []; const L = [...local(KO.c, q, 5).map(i => [plain(KO.c[i]), '캐릭터']), ...local(KO.a, q, 4).map(i => [plain(KO.a[i]), '작품']), ...local(KO.m, q, 4).map(i => [plain(KO.m[i]), '작품'])], seen = new Set(); return L.filter(x => x[0] && !seen.has(x[0]) && seen.add(x[0])).slice(0, 7); }
  async function cast(id, p) { const m = (await gql(Q.cast, { id, p }, true)).Media; return { w: koTitle(m), more: m.characters.pageInfo.hasNextPage, chars: okMedia(m) ? m.characters.nodes.map(c => toChar(c, m)).filter(Boolean) : [] }; }
  /* 이름에 맞는 캐릭터와, 이름이 맞는 첫 작품의 등장인물까지 한 번에 */
  async function everyone(q) { const r = await search(q), w = r.works[0], list = [...r.chars]; if (w) try { for (const c of (await cast(w.id, 1)).chars) if (!list.some(x => x.id === c.id)) list.push(c); } catch (_) { } return list.slice(0, 40); }
  async function one(id) { return toChar((await gql(Q.one, { id })).Character); }

  const settings = () => Object.assign({ from: 'any', time: 120, memo: false, auto: true }, store.get('set', {}));

  /* ---- 그린 그림(이 브라우저에만 저장) ---- */
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('draw', 1); r.onupgradeneeded = () => r.result.createObjectStore('pic', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('pic', mode), r = f(t.objectStore('pic')); t.oncomplete = () => { ok(r.result); d.close(); }; t.onerror = t.onabort = () => no(t.error); }); };
  // 사파리는 그림 덩어리(Blob)를 그대로 넣지 못할 때가 있어서 바이트로 풀어 넣고, 꺼낼 때 다시 묶는다
  const bytes = async v => { const o = Object.assign({}, v), b = o.blob; delete o.blob; o.buf = b.arrayBuffer ? await b.arrayBuffer() : await new Response(b).arrayBuffer(); return o; };
  const whole = v => { if (v.blob || !v.buf) return v; const o = Object.assign({}, v, { blob: new Blob([v.buf], { type: 'image/png' }) }); delete o.buf; return o; };
  const album = { add: async v => { const o = await bytes(v); return tx('readwrite', s => s.add(o)); }, put: async v => { const o = await bytes(v); return tx('readwrite', s => s.put(o)); }, all: () => tx('readonly', s => s.getAll()).then(a => a.map(whole).filter(p => p.blob).reverse()), del: id => tx('readwrite', s => s.delete(id)) };

  /* ---- 바로 넣을 수 있는 이미지 검색(공개 저작물): 오픈버스 + 위키미디어 공용 ---- */
  const WORD = { 손: 'hand', 발: 'foot', 얼굴: 'face', 눈: 'eye', 포즈: 'pose', 자세: 'pose', 옷: 'clothes', 주름: 'fold', 머리: 'hair', 머리카락: 'hair', 고양이: 'cat', 강아지: 'dog', 개: 'dog', 말: 'horse', 새: 'bird', 날개: 'wing', 용: 'dragon', 검: 'sword', 칼: 'sword', 총: 'gun', 갑옷: 'armor', 교복: 'school uniform', 정장: 'suit', 한복: 'hanbok', 기모노: 'kimono', 드레스: 'dress', 신발: 'shoes', 모자: 'hat', 우산: 'umbrella', 꽃: 'flower', 장미: 'rose', 벚꽃: 'cherry blossom', 나무: 'tree', 숲: 'forest', 하늘: 'sky', 구름: 'cloud', 바다: 'sea', 산: 'mountain', 도시: 'city', 거리: 'street', 골목: 'alley', 방: 'room', 교실: 'classroom', 집: 'house', 성: 'castle', 밤: 'night', 노을: 'sunset', 비: 'rain', 눈사람: 'snowman', 불: 'fire', 물: 'water', 음식: 'food', 케이크: 'cake', 라면: 'ramen', 자동차: 'car', 기차: 'train', 뛰는: 'running', 앉은: 'sitting', 서있는: 'standing', 춤: 'dance', 사람: 'person', 여자: 'woman', 남자: 'man', 뒷모습: 'back view', 옆모습: 'profile', 근육: 'muscle', 안경: 'glasses', 의자: 'chair', 책: 'book', 악기: 'instrument', 기타: 'guitar', 피아노: 'piano' };
  async function images(s, page = 1) {
    const T = () => AbortSignal.timeout(12000); let en = s; if (hangul.test(s)) { const p = s.split(/\s+/).map(w => WORD[w] || WORD[w.replace(/(은|는|이|가|을|를|의)$/, '')]); en = p.every(Boolean) ? p.join(' ') : (await wiki(s).catch(() => []))[0] || p.filter(Boolean).join(' '); }
    const cm = q => fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', generator: 'search', gsrnamespace: 6, gsrsearch: q + ' filetype:bitmap', gsrlimit: 20, gsroffset: (page - 1) * 20, prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: 900, format: 'json', origin: '*' }), { signal: T() }).then(r => r.json()).then(j => Object.values((j.query || {}).pages || {}).sort((a, b) => a.index - b.index).map(p => p.imageinfo && p.imageinfo[0]).filter(i => i && /jpe?g|png|webp|gif/.test(i.mime)).map(i => ({ src: i.thumburl || i.url, th: i.thumburl || i.url, page: i.descriptionurl })));
    const ov = q => fetch('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, page_size: 20, page }), { signal: T() }).then(r => r.json()).then(j => (j.results || []).map(i => ({ src: i.url, th: i.thumbnail || i.url, page: i.foreign_landing_url })));
    const got = await Promise.allSettled([en ? ov(en) : [], cm(s), en && en !== s ? cm(en) : []]), L = got.map(g => g.status === 'fulfilled' ? g.value : []), out = [], seenU = new Set();
    if (got.every(g => g.status === 'rejected')) throw got[0].reason;
    for (let i = 0; i < 20; i++) for (const l of L) if (l[i] && !seenU.has(l[i].src)) { seenU.add(l[i].src); out.push(l[i]); } return out;
  }

  store.set('favs', store.get('favs', []).map(c => Object.assign(c, { n: plainName(c) || c.n, w: plain(c.w) })));
  window.Data = { suggest, plain, plainName, images, koName, fromKana, fromRomaji, store, settings, randomChar, search, cast, everyone, one, album, romaji, get poolSize() { return pool.length; } };
})();
