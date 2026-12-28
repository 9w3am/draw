/* 오래된 브라우저 메우기. 맨 먼저 읽는다. */
(function () {
  if (window.AbortSignal && !AbortSignal.timeout) AbortSignal.timeout = function (ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; };
  if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); };
  if (!window.ResizeObserver) window.ResizeObserver = function (f) { this.observe = function () { addEventListener('resize', f); setTimeout(f, 60); }; this.disconnect = function () { removeEventListener('resize', f); }; };
  /* dialog가 없는 브라우저 */
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) { var P = HTMLElement.prototype; P.showModal = function () { this.setAttribute('open', ''); this.classList.add('olddlg'); }; P.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); }; }
  /* 옆모습, 화면 크기 */
  var de = document.documentElement; if (window.matchMedia && matchMedia('(pointer:coarse)').matches) de.classList.add('touch');
  window.BIG_MEMORY = !(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || '')) || (navigator.deviceMemory && navigator.deviceMemory <= 4));
  /* 안드로이드 앱 안에서는 저장과 붙여 넣기를 앱이 대신 한다 */
  if (window.GeuryeoApp) { var A = window.GeuryeoApp, wait = {}, no = 0; A.onmessage = function (e) { var r = JSON.parse(e.data), f = wait[r.id]; delete wait[r.id]; if (f) f(r); }; window.NATIVE = function (o) { return new Promise(function (ok) { o.id = ++no; wait[o.id] = ok; A.postMessage(JSON.stringify(o)); }); }; }
})();
