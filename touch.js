// 觸控操作：左半邊按住出現搖桿（上下走、左右轉），其他地方滑動轉視角
const R = 62, DEAD = .16;
export const isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /Mac|iPad/.test(navigator.platform));
export function makeTouch(el, P, clampPitch) {
  const t = { f: 0, turn: 0, run: false, jump: false }, base = document.getElementById('stick'), knob = base.firstElementChild, jump = document.getElementById('jump');
  let move = null, look = null, home = null;
  const place = (x, y) => { base.style.left = x + 'px'; base.style.top = y + 'px'; }, rest = () => { home = [R + 46, innerHeight - R - 58]; place(...home); knob.style.transform = ''; base.classList.remove('on', 'run'); };
  const axis = v => Math.abs(v) < DEAD ? 0 : (Math.abs(v) - DEAD) / (1 - DEAD) * Math.sign(v);
  const stop = () => { move = null; t.f = t.turn = 0; t.run = false; rest(); };
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有可擷取的指標 */ }
    if (!move && e.clientX < innerWidth * .42 && e.clientY > innerHeight * .35) { move = { id: e.pointerId, x: e.clientX, y: e.clientY }; place(e.clientX, e.clientY); base.classList.add('on'); }
    else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId === move?.id) {
      const dx = e.clientX - move.x, dy = e.clientY - move.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      t.f = axis(-dy * k / R); t.turn = axis(-dx * k / R); t.run = d > R * 1.45 && t.f > .5; base.classList.toggle('run', t.run);
    } else if (e.pointerId === look?.id) { const s = 2.6 / Math.max(500, Math.min(innerWidth, innerHeight)); P.yaw += (e.clientX - look.x) * s; P.pitch = clampPitch(P.pitch + (e.clientY - look.y) * s); look.x = e.clientX; look.y = e.clientY; }
  });
  const end = e => { if (e.pointerId === move?.id) stop(); if (e.pointerId === look?.id) look = null; };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
  jump.addEventListener('pointerdown', e => { e.preventDefault(); t.jump = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) jump.addEventListener(n, () => { t.jump = false; });
  addEventListener('blur', () => { stop(); look = null; t.jump = false; }); addEventListener('resize', stop); document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); look = null; } });
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault());      // Safari 的雙指縮放
  document.addEventListener('contextmenu', e => { if (isTouch) e.preventDefault(); }); rest(); return t;
}
