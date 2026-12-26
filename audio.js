const RIVER = false;   // 河水聲暫時關閉；改成 true 就會恢復（需要 audio/river.mp3，可用 scripts/make_audio.py 重做）
// 環境音：鳥鳴、海鷗、教堂鐘為檔案；風與樹葉聲即時合成。音量依位置變化。
export function makeAudio(P, data, light, surface) {
  let ctx, master, out, muted = false, buf = {}, meta, N = {}, started = false, walked = 0, foot = 0, wasGround = true, fall = 0, tGull = 9, tBell = 26, tGust = 0;
  try { muted = localStorage.getItem('globe-muted') === '1'; } catch { /* 隱私模式不能存，略過 */ }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), G = (v, node = master) => { const g = ctx.createGain(); g.gain.value = v; g.connect(node); return g; };
  const load = async f => ctx.decodeAudioData(await (await fetch('audio/' + f)).arrayBuffer());
  function looped(b, lp, node) { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; if (lp) { s.loopStart = lp[0]; s.loopEnd = lp[1]; } s.connect(node); s.start(0, lp ? lp[0] + Math.random() * (lp[1] - lp[0]) : 0); }
  function noise(sec) { const b = ctx.createBuffer(2, ctx.sampleRate * sec, ctx.sampleRate), n = b.length, x = ctx.sampleRate * .5 | 0; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0, e = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .985 * a + .015 * w; e = .8 * e + .2 * w; d[i] = a * 5 + e * .35; } for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * Math.sqrt(k) + d[n - x + i] * Math.sqrt(1 - k); } } return [b, [0, (n - x) / ctx.sampleRate]]; }
  async function start() {
    if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
    started = true; ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    meta = await (await fetch('audio/audio.json')).json(); const names = ['birds', 'steps', 'gull', 'bell', ...(RIVER ? ['river'] : [])]; (await Promise.all(names.map(n => load(n + '.mp3')))).forEach((b, i) => { buf[names[i]] = b; });
    out = ctx.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = 9000; out.Q.value = .3; out.connect(master);
    const pan = ctx.createStereoPanner(); pan.connect(out); N.rpan = pan; N.river = G(0, pan); N.birds = G(0, out); if (RIVER) looped(buf.river, meta['river.mp3'].loop, N.river); looped(buf.birds, meta['birds.mp3'].loop, N.birds);
    const [nb, lp] = noise(9), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 420; f2.type = 'bandpass'; f2.frequency.value = 3600; f2.Q.value = .5; N.wind = G(0, out); N.leaf = G(0, out); f1.connect(N.wind); f2.connect(N.leaf); looped(nb, lp, f1); looped(nb, lp, f2); N.f1 = f1;
    // 木造室內的短殘響，只給腳步用
    const ir = ctx.createBuffer(2, ctx.sampleRate * .45, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 13); }
    const cv = ctx.createConvolver(); cv.buffer = ir; cv.connect(master); N.room = G(0, cv); N.ready = true; setMute(muted);
  }
  function setMute(m) { muted = m; try { localStorage.setItem('globe-muted', m ? '1' : '0'); } catch { /* 略過 */ } if (master) master.gain.setTargetAtTime(m ? 0 : 1.5, ctx.currentTime, .15); return m; }
  function shot(b, vol, rate, pan, off, dur, room) { const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = pan; s.connect(g).connect(p); p.connect(room !== undefined ? master : out); if (room) p.connect(N.room); s.start(0, off ?? 0, dur); }
  function step(kind, vol) { const m = meta['steps.mp3'], [a, n] = m[kind], k = a + Math.floor(Math.random() * n); foot = -foot || .12; shot(buf.steps, vol, .93 + Math.random() * .14, foot, k * m.slot, m.slot * .97, kind === 'wood' && light.at(P.pos.x, P.pos.y + 1.6, P.pos.z) < 1); if (kind === 'wood' && Math.random() < .07) { const [c, q] = m.creak; shot(buf.steps, vol * .9, .8 + Math.random() * .3, 0, (c + Math.floor(Math.random() * q)) * m.slot, m.slot * .97, true); } }
  const bank = data.bank;
  function nearest(x, z) { let best = [1e9, 0, 0]; for (let i = 0; i + 1 < bank.length; i++) { const [ax, az] = bank[i], [bx, bz] = bank[i + 1], L = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, 0, 1), px = ax + t * (bx - ax), pz = az + t * (bz - az), d = Math.hypot(x - px, z - pz); if (d < best[0]) best = [d, px, pz]; } return best; }
  const side = (x, z) => { const a = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)) - P.yaw; return -Math.sin(a); };
  const mix = {};
  function update(dt, speed) {
    if (!N.ready || ctx.state !== 'running') return; const t = ctx.currentTime, [d, bx, bz] = nearest(P.pos.x, P.pos.z), l = light.at(P.pos.x, P.pos.y + 1.6, P.pos.z), open = clamp(l / .45, 0, 1), inside = Math.hypot(P.pos.x, P.pos.z) < 18, set = (g, v) => g.gain.setTargetAtTime(v, t, .35);
    mix.river = !RIVER ? 0 : (inside ? .25 : 1) * clamp(1.15 / (1 + (d / 11) ** 1.7), .012, .95); mix.birds = (.16 + .30 * clamp(d / 45, 0, 1)) * (inside ? .3 + .45 * open : 1); mix.open = open; mix.surface = surface();
    set(N.river, mix.river); N.rpan.pan.setTargetAtTime(clamp(side(bx, bz), -1, 1) * clamp(d / 14, 0, .8), t, .2); set(N.birds, mix.birds); out.frequency.setTargetAtTime(inside ? 900 + 9000 * open : 12000, t, .4);
    if ((tGust -= dt) < 0) { tGust = 2 + Math.random() * 4; const g = Math.random(), k = inside ? .35 + .25 * open : 1; N.wind.gain.setTargetAtTime((.05 + .13 * g * g) * k * (d < 25 ? 1.4 : 1), t, 1.6); N.leaf.gain.setTargetAtTime((.012 + .06 * g * g) * k * (d < 25 ? .3 : 1), t, 1.4); N.f1.frequency.setTargetAtTime(280 + 320 * g, t, 1.5); }
    if ((tGull -= dt) < 0) { tGull = 12 + Math.random() * 26; if (d < 110) shot(buf.gull, clamp(.26 * (1 - d / 120), .02, .26) * (.6 + Math.random() * .5), .92 + Math.random() * .2, Math.random() * 1.6 - .8); }
    if ((tBell -= dt) < 0) { tBell = 150 + Math.random() * 120; const [sx, sz] = data.bell, n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) setTimeout(() => shot(buf.bell, .15 * (inside ? .6 : 1), 1, side(sx, sz) * .6), i * 2300); }
    // 腳步：依走過的距離
    if (P.ground && speed > .3) { walked += speed * dt; if (walked > (speed > 3 ? 1.25 : .78)) { walked = 0; step(mix.surface, speed > 3 ? .62 : .42); } } else if (P.ground) walked = .5;
    if (!P.ground) fall = Math.min(fall, P.vy); if (P.ground && !wasGround) { if (fall < -1.5) step(mix.surface, .7); fall = 0; } wasGround = P.ground;
  }
  return { start, update, setMute, toggle: () => setMute(!muted), get muted() { return muted; }, mix, get ctx() { return ctx; }, get master() { return master; }, step: k => step(k, .5) };
}
