// 右上角平面地圖：在劇院內顯示劇院平面（依樓層），在外面顯示周邊街道。兩張都是北方朝上。
const INK = '#3b2c1c', PAPER = '#eadfc4', FONT = '"PingFang TC","Noto Sans TC",sans-serif';
export function makeMap(canvas, title, P, d, guide) {
  const W = 280, H = 240, dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d'), t = d.globe, A = t.az * Math.PI / 180, S = Math.sin(A), C = Math.cos(A), h = Math.PI / t.n;
  const sheet = draw => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); x.fillStyle = PAPER; x.fillRect(0, 0, W, H); x.lineJoin = 'round'; x.lineCap = 'round'; draw(x); return c; };
  const poly = (x, pts, fill, stroke, w = 1, open) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); if (!open) x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } };
  const text = (x, s, px, py, size = 11, rot = 0, color = INK) => { x.save(); x.translate(px, py); x.rotate(rot); x.font = `600 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = PAPER; x.strokeText(s, 0, 0); x.fillStyle = color; x.fillText(s, 0, 0); x.restore(); };
  const north = x => { poly(x, [[W - 16, 12], [W - 11, 26], [W - 16, 22], [W - 21, 26]], INK); text(x, '北', W - 16, 35, 10); };

  // ---- 劇院（每層一張）
  const k = 7, cx = W / 2, cy = H / 2 + 2, T = (u, v) => [cx + (u * S + v * C) * k, cy - (u * C - v * S) * k];
  const ring = r => Array.from({ length: t.n }, (_, i) => T(r * Math.cos(h * (2 * i + 1)), r * Math.sin(h * (2 * i + 1))));
  const rect = (u0, u1, v0, v1) => [T(u0, v0), T(u1, v0), T(u1, v1), T(u0, v1)], ao = t.R * Math.cos(h);
  const at = (deg, r) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
  const theatre = [0, 1, 2].map(l => sheet(x => {
    for (const s of [1, -1]) { const [c, q] = at(s * t.turret, 1), M = (a, b) => T(a * c - b * q, a * q + b * c); poly(x, [M(ao - .2, -2.3), M(ao + 3.2, -2.3), M(ao + 3.2, 2.3), M(ao - .2, 2.3)], '#c7a36a', INK, 1.5); for (let i = -1; i <= 1.01; i += .5) poly(x, [M(ao + .2, i), M(ao + 3, i)], null, '#7d6340', .8, true); text(x, '樓梯', ...M(ao + 1.6, 0), 10); }
    poly(x, ring(t.R), '#d3b680', INK, 2.5); poly(x, ring(t.r - l * .25), '#efe6cf', INK, 1.2);
    if (l === 0 || l === 1 || l === 2) for (const f of [.28, .5, .72]) poly(x, ring(t.r - l * .25 + (t.R - t.r) * f), null, '#a98a57', .8);
    const back = [T(-t.frons, -6.3), T(-t.frons, 6.3), ...[150, 170, 190, 210].map(a => T(...at(a, t.R)))]; poly(x, back, '#b98f5e', INK, 1.5);
    poly(x, rect(-t.frons, 0, -t.w / 2, t.w / 2), l ? '#dcc7a0' : '#cf9552', INK, l ? 1 : 2);
    for (const v of [-t.post, t.post]) { const p = T(-3, v); x.beginPath(); x.arc(...p, 3.4, 0, 7); x.fillStyle = '#8c2f24'; x.fill(); }
    if (l < 2) for (const v of [-4, 0, 4]) poly(x, [T(-t.frons, v - .75), T(-t.frons, v + .75)], null, PAPER, 4, true);
    if (l === 0) { poly(x, rect(ao - 3.95, ao + .15, -.7, .7), PAPER); poly(x, rect(-ao - .2, -ao + .3, -.6, .6), PAPER); for (const s of [1, -1]) { const [c, q] = at(s * t.turret, 1); poly(x, [T((t.r - .4) * c, (t.r - .4) * q), T((t.r + .5) * c, (t.r + .5) * q)], null, PAPER, 7, true); } text(x, '主入口', ...T(ao + 2, 0), 11); text(x, '後門', ...T(-ao - 1.7, 0), 11); text(x, '中庭', ...T(5.4, 0), 13); }
    text(x, '舞台', ...T(-1.3, 0), 13); text(x, l === 1 ? '樓座' : l === 2 ? '閣樓' : '後台', ...T(-11, 0), 12); text(x, '看台', ...T(...at(42, 12.6)), 11); text(x, '看台', ...T(...at(-42, 12.6)), 11); north(x);
  }));

  // ---- 周邊街道
  const [X0, X1, Y0, Y1] = [-168, 138, -58, 204], q = W / (X1 - X0), Q = (e, n) => [(e - X0) * q, H - (n - Y0) * q];
  const street = sheet(x => {
    poly(x, [...d.bank.map(p => Q(...p)), [W + 9, -9], [-9, -9], [-9, Q(...d.bank[0])[1]]], '#9dbac0', '#5b7c84', 1.5);
    x.fillStyle = '#a9b583'; for (const [e, n] of d.trees) { x.beginPath(); x.arc(...Q(e, n), 2.2, 0, 7); x.fill(); }
    for (const p of d.ponds) poly(x, p.map(a => Q(...a)), '#9dbac0', '#5b7c84', .8); for (const [a, b] of d.ditches) poly(x, [Q(...a), Q(...b)], null, '#7fa3ab', 2, true);
    for (const pass of [0, 1]) for (const r of d.roads) poly(x, r.pts.map(p => Q(...p)), null, pass ? '#cdb58a' : '#927a52', Math.max(r.w * q, 3) + (pass ? 0 : 1.6), true);
    for (const c of d.houses) poly(x, c.map(p => Q(...p)), '#b98d73', '#6b4a38', .6);
    const disc = (e, n, r, f) => { x.beginPath(); x.arc(...Q(e, n), r * q, 0, 7); x.fillStyle = f; x.fill(); x.strokeStyle = INK; x.lineWidth = 1.4; x.stroke(); x.beginPath(); x.arc(...Q(e, n), r * q * .62, 0, 7); x.fillStyle = PAPER; x.fill(); };
    disc(...d.rose, 11, '#c98b7f'); disc(...d.bear, 9, '#a08c70'); disc(0, 0, t.R, '#c9731f'); poly(x, d.jetty.map(p => Q(...p)), '#7a5a38', INK, .8);
    text(x, '環球劇院', ...Q(0, -22), 12, 0, '#8a3f0c'); text(x, '玫瑰劇院', ...Q(-50, 29), 10.5); text(x, '鬥熊場', ...Q(-86, 112), 10.5); text(x, '梅登巷', ...Q(62, 24), 10.5, .16); text(x, '玫瑰巷', ...Q(-50, 88), 10, -1.16); text(x, '馬蹄巷', ...Q(28, 72), 10, -1.12); text(x, '河岸街', ...Q(58, 101), 10.5, .33); text(x, '碼頭', ...Q(-27, 163), 10.5); text(x, '泰晤士河', ...Q(66, 160), 13, 0, '#2f5660'); north(x);
  });

  const LV = ['第一層', '第二層', '第三層']; let label = '', inside = false;
  function indoors(x, z, plain) { const n = -z, u = x * S + n * C, v = x * C - n * S, r = Math.hypot(u, v), a = Math.atan2(v, u), f = ((a + h) % (2 * h) + 2 * h) % (2 * h) - h, m = inside && !plain ? .25 : 0; if (r * Math.cos(f) < ao + m) return true; const b = Math.abs(a) - t.turret * Math.PI / 180; return r * Math.cos(b) < ao + 3.2 && r * Math.cos(b) > 0 && Math.abs(r * Math.sin(b)) < 2.3; }
  return { get inside() { return inside; }, get label() { return label; }, update() {
    const { x, y, z } = P.pos; inside = indoors(x, z); const l = y > 6.2 ? 2 : y > 3.2 ? 1 : 0, p = inside ? [cx + x * k, cy + z * k] : Q(x, -z);
    const now = inside ? `環球劇院・${LV[l]}` : '劇院周邊街道'; if (now !== label) { label = now; title.textContent = now; canvas.setAttribute('aria-label', `平面地圖：${now}`); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(inside ? theatre[l] : street, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (guide?.on) for (const s of guide.stops) { const [e, n, z] = s.at, sl = z > 6.2 ? 2 : z > 3.2 ? 1 : 0, here = indoors(e, -n, true); if (here !== inside || (inside && sl !== l)) continue; const [a, b] = inside ? [cx + e * k, cy - n * k] : Q(e, n), r = s === guide.current ? 6 : 4; g.beginPath(); g.moveTo(a, b - r); g.lineTo(a + r, b); g.lineTo(a, b + r); g.lineTo(a - r, b); g.closePath(); g.fillStyle = guide.seen.has(s.id) ? '#f3ead6' : '#e6b030'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(); }
    g.save(); g.translate(Math.min(W - 6, Math.max(6, p[0])), Math.min(H - 6, Math.max(6, p[1]))); g.rotate(-P.yaw);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30, -Math.PI / 2 - .55, -Math.PI / 2 + .55); g.closePath(); g.fillStyle = 'rgba(176,32,22,.18)'; g.fill();
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3.5); g.lineTo(-6, 7); g.closePath(); g.fillStyle = '#b02016'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.restore();
  } };
}
