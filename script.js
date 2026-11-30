import { Sim, W, H, SAVE_KEY, POWER } from './game.mjs?v=1';
const $ = id => document.getElementById(id), cv = $('cv'), c = cv.getContext('2d'), S = cv.width / W;
let best = 0; try { best = +localStorage.getItem(SAVE_KEY) || 0; } catch {}
const saveBest = v => { best = v; try { localStorage.setItem(SAVE_KEY, v); } catch {} };
let sim = null, running = false, paused = false, last = 0, acc = 0, muted = false;
const keys = new Set(); let stick = null, boostT = false, fireT = false;
// ---- sons ----
let ac = null; const beep = (f, d, type = 'square', v = .06, f2) => { if (muted) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, ac.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + d); g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {} };
const noise = (d, v = .12) => { if (muted) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const n = ac.sampleRate*d, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random()*2 - 1)*(1 - i/n); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = v; s.buffer = b; s.connect(g).connect(ac.destination); s.start(); } catch {} };
const SFX = { shoot: () => beep(880, .09, 'square', .035, 300), big: () => noise(.35, .2), small: () => noise(.15, .12), die: () => { noise(.8, .3); beep(200, .6, 'sawtooth', .08, 40); }, wave: () => beep(520, .25, 'triangle', .07, 780), life: () => beep(660, .4, 'triangle', .08, 1320), power: () => beep(600, .2, 'sine', .08, 1200), saucer: () => beep(440, .5, 'sine', .05, 520), eshoot: () => beep(300, .12, 'sawtooth', .03, 120), over: () => beep(300, 1, 'sawtooth', .08, 50) };
// ---- dessin vectoriel ----
const stars = Array.from({ length: 70 }, () => ({ x: Math.random()*W, y: Math.random()*H, a: .15 + Math.random()*.4 }));
function glow(col = '#fff', b = 8) { c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = b; c.lineWidth = 2; c.lineJoin = 'round'; }
function everywhere(x, y, r, fn) { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { const X = x + dx, Y = y + dy; if (X > -r && X < W + r && Y > -r && Y < H + r) fn(X, Y); } }
function drawShip(s, t, inv) {
  if (inv && Math.floor(t*10) % 2) return;
  everywhere(s.x, s.y, 30, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(s.ang); glow('#fff', 10); c.beginPath(); c.moveTo(18, 0); c.lineTo(-13, -11); c.lineTo(-7, 0); c.lineTo(-13, 11); c.closePath(); c.stroke();
    if (s.thrust) { glow('#ffa84a', 14); c.beginPath(); c.moveTo(-9, -5); c.lineTo(-9 - 10 - Math.random()*12, 0); c.lineTo(-9, 5); c.stroke(); } c.restore(); });
}
function render(t) {
  c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  c.save(); if (sim.shake > 0) c.translate((Math.random() - .5)*sim.shake*12, (Math.random() - .5)*sim.shake*12);
  c.shadowBlur = 0; for (const s of stars) { c.fillStyle = `rgba(255,255,255,${s.a})`; c.fillRect(s.x, s.y, 1.5, 1.5); }
  for (const r of sim.rocks) everywhere(r.x, r.y, r.r*1.3, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(r.rot); glow('#fff', 7); c.beginPath(); r.shape.forEach((k, i) => { const a = i/r.shape.length*Math.PI*2; const px = Math.cos(a)*r.r*k, py = Math.sin(a)*r.r*k; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.stroke(); c.restore(); });
  for (const u of sim.saucers) everywhere(u.x, u.y, 30, (X, Y) => { c.save(); c.translate(X, Y); const k = u.r/22; c.scale(k, k); glow('#ff6a6a', 9); c.beginPath(); c.moveTo(-22, 4); c.lineTo(-10, 12); c.lineTo(10, 12); c.lineTo(22, 4); c.lineTo(10, -4); c.lineTo(-10, -4); c.closePath(); c.moveTo(-22, 4); c.lineTo(22, 4); c.moveTo(-10, -4); c.lineTo(-6, -12); c.lineTo(6, -12); c.lineTo(10, -4); c.stroke(); c.restore(); });
  glow('#fff', 8); for (const b of sim.bullets) { c.fillStyle = '#fff'; c.shadowColor = '#9cf'; c.shadowBlur = 10; c.beginPath(); c.arc(b.x, b.y, 2.6, 0, 7); c.fill(); }
  for (const b of sim.ebullets) { c.fillStyle = '#ff6a6a'; c.shadowColor = '#f44'; c.shadowBlur = 10; c.beginPath(); c.arc(b.x, b.y, 3.2, 0, 7); c.fill(); }
  c.shadowBlur = 0; for (const p of sim.parts) { c.fillStyle = `rgba(255,255,255,${Math.max(0, p.life/p.max)})`; c.fillRect(p.x, p.y, 2.2, 2.2); }
  for (const q of sim.rings) { c.strokeStyle = `rgba(255,255,255,${.5*(1 - q.t/.5)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(q.x, q.y, q.t*110, 0, 7); c.stroke(); }
  for (const p of sim.pups) { const bl = p.life < 3 && Math.floor(t*8) % 2; if (bl) continue; c.save(); glow('#ffe27a', 10); c.beginPath(); c.arc(p.x, p.y, 15, 0, 7); c.stroke(); c.font = '16px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowBlur = 0; c.fillStyle = '#fff'; c.fillText(POWER[p.kind].emoji, p.x, p.y + 1); c.restore(); }
  if (sim.ship) { drawShip(sim.ship, t, sim.ship.inv > 0); if (sim.fx.shield > 0) { const s = sim.ship; glow('#6af', 14); c.globalAlpha = sim.fx.shield < 2 && Math.floor(t*10) % 2 ? .3 : .9; c.beginPath(); c.arc(s.x, s.y, 24, 0, 7); c.stroke(); c.globalAlpha = 1; } }
  c.restore();
  if (sim.banner.t > 0) { c.save(); c.globalAlpha = Math.min(1, sim.banner.t); c.fillStyle = '#fff'; c.shadowColor = '#8cf'; c.shadowBlur = 16; c.font = 'bold 44px "Courier New",monospace'; c.textAlign = 'center'; c.fillText(sim.banner.text, W/2, H/2 - 90); c.restore(); }
}
function hud() {
  $('h-score').textContent = sim.score.toLocaleString('fr-FR'); $('h-best').textContent = Math.max(best, sim.score).toLocaleString('fr-FR'); $('h-wave').textContent = `Vague ${Math.max(1, sim.wave)}`;
  $('h-lives').textContent = '▲'.repeat(Math.min(10, Math.max(0, sim.lives))) + (sim.lives > 10 ? '+' : '');
  const fx = Object.entries(sim.fx).filter(([, v]) => v > 0); $('pups').hidden = !fx.length; $('pups').innerHTML = fx.map(([k, v]) => `<span>${POWER[k].emoji} ${POWER[k].nom} ${Math.ceil(v)}s</span>`).join('');
}
// ---- boucle ----
function input() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('KeyQ'), right = keys.has('ArrowRight') || keys.has('KeyD');
  return { aim: stick && stick.m > .25 ? stick.a : null, left, right, boost: boostT || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('KeyZ'), fire: fireT || keys.has('Space') };
}
function frame(ts) {
  if (!running) return; const dt = Math.min(.05, (ts - last)/1000 || 0); last = ts; if (!paused) acc += dt;
  while (acc >= 1/60 && !sim.over) { sim.step(1/60, input()); acc -= 1/60; for (const e of sim.events.splice(0)) SFX[e]?.(); }
  render(ts/1000); hud();
  if (sim.over) { running = false; setTimeout(showOver, 900); requestAnimationFrame(t => { render(t/1000); }); return; }
  requestAnimationFrame(frame);
}
function begin() {
  sim = new Sim(); paused = false; running = true; acc = 0; last = performance.now(); boostT = fireT = false; stick = null;
  for (const id of ['menu', 'over', 'paused']) $(id).hidden = true; for (const id of ['hud']) $(id).hidden = false; $('pad').hidden = false; document.body.classList.add('playing');
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {}
  requestAnimationFrame(frame);
}
function showOver() {
  const s = sim.score, nb = s > best; if (nb) saveBest(s); $('o-score').textContent = s.toLocaleString('fr-FR'); $('o-wave').textContent = sim.wave; $('o-rec').textContent = nb ? '🏆 NOUVEAU RECORD !' : `Record : ${best.toLocaleString('fr-FR')}`; $('m-best').textContent = best.toLocaleString('fr-FR');
  $('over').hidden = false; $('hud').hidden = true; $('pad').hidden = true; $('pups').hidden = true;
}
function toMenu() { running = false; paused = false; for (const id of ['over', 'paused', 'hud', 'pad', 'pups']) $(id).hidden = true; $('menu').hidden = false; $('m-best').textContent = best.toLocaleString('fr-FR'); try { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen(); } catch {} }
function pause(on) { if (!running) return; paused = on; $('paused').hidden = !on; if (!on) { last = performance.now(); } }
$('start').onclick = begin; $('again').onclick = begin; $('resume').onclick = () => pause(false); $('quit').onclick = toMenu; $('b-pause').onclick = () => pause(true);
$('b-mute').onclick = () => { muted = !muted; $('b-mute').textContent = muted ? '🔇' : '🔊'; };
$('m-best').textContent = best.toLocaleString('fr-FR');
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyP' || e.code === 'Escape') { if (running) pause(!paused); return; } if ((e.code === 'Enter' || e.code === 'Space') && !running && !$('menu').hidden) begin(); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
// ---- tactile : joystick gauche (orientation) + boutons FEU / BOOST (multi-doigts) ----
const app = $('app');
app.addEventListener('pointerdown', e => { if (!running || paused || e.target.closest('button') || stick || e.clientX > innerWidth*.55) return; app.setPointerCapture(e.pointerId); stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, a: 0, m: 0 }; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstElementChild.style.transform = 'none'; });
app.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, Rr = 55, m = Math.min(1, Math.hypot(dx, dy)/Rr), a = Math.atan2(dy, dx); stick.a = a; stick.m = m; $('stick').firstElementChild.style.transform = `translate(${Math.cos(a)*m*Rr}px,${Math.sin(a)*m*Rr}px)`; });
const endS = e => { if (stick && e.pointerId === stick.id) { stick = null; $('stick').hidden = true; } }; app.addEventListener('pointerup', endS); app.addEventListener('pointercancel', endS);
const hold = (el, set) => { const on = e => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(true); el.classList.add('on'); }, off = () => { set(false); el.classList.remove('on'); }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); };
hold($('b-boost'), v => boostT = v); hold($('b-fire'), v => fireT = v);
addEventListener('contextmenu', e => e.preventDefault());
