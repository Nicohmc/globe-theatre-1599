// 導覽解說：走近自動出現解說卡；N／B 依序參觀；F 收起或打開
import * as THREE from 'three';
import { STOPS, LEVEL } from './guide-data.js';
export function makeGuide({ P, go, scene, $, onMove }) {
  const card = $('card'), seen = new Set(), body = document.body.classList; let on = true, cur = null, folded = false, tour = -1, t = 0, begun = false;
  try { on = localStorage.getItem('globe-guide') !== '0'; } catch { /* 略過 */ }
  // 場景裡的金色標記
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.translate(48, 48); g.rotate(Math.PI / 4); g.fillStyle = '#201a14'; g.fillRect(-29, -29, 58, 58); g.fillStyle = '#e6b64a'; g.fillRect(-24, -24, 48, 48); g.rotate(-Math.PI / 4); g.fillStyle = '#201a14'; g.font = '700 42px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 0, 3); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; })();
  const marks = STOPS.map(s => {
    const dx = s.look[0] - s.at[0], dn = s.look[1] - s.at[1], L = Math.hypot(dx, dn) || 1, k = Math.min(1.5, L * .4), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.position.set(s.at[0] + dx / L * k, s.at[2] + 1.15, -(s.at[1] + dn / L * k)); m.userData.y = m.position.y; m.scale.setScalar(.3); m.renderOrder = 6; scene.add(m); return m;
  });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function render() {
    const s = cur; card.hidden = !on || !s; $('guide').textContent = `解說：${on ? '開' : '關'}　已看 ${seen.size}／${STOPS.length}`; $('guide').setAttribute('aria-pressed', String(on)); if (card.hidden) return;
    card.replaceChildren(); card.classList.toggle('folded', folded); const i = STOPS.indexOf(s), h = el('div', 'head'); h.append(el('h2', '', s.title), el('span', 'num', `${i + 1}／${STOPS.length}`)); card.append(h);
    if (!folded) { card.append(el('p', '', s.text)); const ul = el('ul'); for (const [k, f] of s.facts) { const li = el('li'); li.append(el('b', 'ev ev' + k, LEVEL[k]), el('span', '', f)); ul.append(li); } card.append(ul); }
    const bar = el('div', 'bar'); for (const [label, fn] of [[folded ? '打開（F）' : '收起（F）', fold], ['上一站（B）', () => visit(-1)], ['下一站（N）', () => visit(1)]]) { const b = el('button', '', label); b.onclick = () => { fn(); b.blur(); }; bar.append(b); } card.append(bar);
  }
  function fold() { if (!cur) return; folded = !folded; render(); }
  function begin() { begun = true; tour = -1; cur = null; visit(1); }
  function visit(d) { if (!begun) return begin(); on = true; const base = tour >= 0 ? tour : cur ? STOPS.indexOf(cur) : d > 0 ? -1 : 0; tour = (base + d + STOPS.length) % STOPS.length; const s = STOPS[tour]; go({ pos: [s.at[0], s.at[2], -s.at[1]], look: [s.look[0], s.look[2], -s.look[1]] }); cur = s; seen.add(s.id); folded = false; onMove?.(); render(); }
  function toggle() { on = !on; try { localStorage.setItem('globe-guide', on ? '1' : '0'); } catch { /* 略過 */ } render(); }
  const dist = s => Math.abs(P.pos.y - s.at[2]) > 1.3 ? 1e9 : Math.hypot(P.pos.x - s.at[0], P.pos.z + s.at[1]);
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyF') fold(); else if (e.code === 'KeyN') visit(1); else if (e.code === 'KeyB') visit(-1); });
  $('guide').onclick = () => { toggle(); $('guide').blur(); }; $('tour').onclick = () => { begin(); $('tour').blur(); }; render();
  return { stops: STOPS, seen, marks, visit, toggle, get current() { return cur; }, get on() { return on; }, update(dt) {
    t += dt; marks.forEach((m, i) => { const d = Math.hypot(m.position.x - P.pos.x, m.position.z - P.pos.z); m.visible = on && d < 38 && STOPS[i] !== cur; m.position.y = m.userData.y + Math.sin(t * 1.8 + i) * .05; m.scale.setScalar(.26 + Math.min(.5, d * .016)); m.material.opacity = (seen.has(STOPS[i].id) ? .45 : 1) * Math.min(1, (38 - d) / 8); });
    let best = null, bd = 1e9; for (const s of STOPS) { const d = dist(s); if (d < s.r && d < bd) { bd = d; best = s; } }
    if (cur && best && best !== cur && dist(cur) < cur.r && bd > dist(cur) - .5) best = cur;                 // 兩個景點很近時不要來回跳
    if (!best && cur && dist(cur) < cur.r + 1.2) best = cur;
    if (best !== cur) { cur = best; folded = false; if (cur && on) seen.add(cur.id); if (!cur || STOPS[tour] !== cur) tour = cur ? STOPS.indexOf(cur) : tour; render(); }
  } };
}
