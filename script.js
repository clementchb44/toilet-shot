import * as G from './game.mjs?v=2';
import * as B from './board.mjs?v=1';
const { Sim, W, H, SAVE_KEY, POWER, COLORS, TRAILS, SHOP_KEY, ITEM_BY } = G;
const $ = id => document.getElementById(id), cv = $('cv'), main2d = cv.getContext('2d'), S = cv.width / W; let c = main2d;
let best = 0; try { best = +localStorage.getItem(SAVE_KEY) || 0; } catch {}
const saveBest = v => { best = v; try { localStorage.setItem(SAVE_KEY, v); } catch {} };
let shop; try { shop = G.shopNormalize(JSON.parse(localStorage.getItem(SHOP_KEY))); } catch { shop = G.shopInitial(); }
const saveShop = () => { try { localStorage.setItem(SHOP_KEY, JSON.stringify(shop)); } catch {} };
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
const shipCol = (t, cid = shop.color) => { const k = COLORS.find(x => x.id === cid).c; return k === 'rainbow' ? `hsl(${(t*140) % 360} 100% 60%)` : k; };
let trail = [], tAcc = 0;
function trailStep(s, t, dt, tid = shop.trail) {
  if (tid === 't_none' || !s) { trail.length = 0; return; }
  const sp = Math.hypot(s.vx, s.vy); tAcc += dt;
  if (tid === 't_spark' || tid === 't_star' || tid === 't_flame') { if (s.thrust || sp > 120) for (let i = 0; i < (s.thrust ? 2 : 1); i++) { const a = s.ang + Math.PI + (Math.random() - .5)*.7, v = 40 + Math.random()*80; trail.push({ x: s.x - Math.cos(s.ang)*10, y: s.y - Math.sin(s.ang)*10, vx: Math.cos(a)*v + s.vx*.3, vy: Math.sin(a)*v + s.vy*.3, life: tid === 't_flame' ? .55 : .8, max: tid === 't_flame' ? .55 : .8, h: Math.random() }); } }
  else if (sp > 15 || s.thrust) trail.push({ x: s.x, y: s.y, life: tid === 't_comet' ? .9 : 1.1, max: tid === 't_comet' ? .9 : 1.1, h: t });
  for (const p of trail) { p.life -= dt; if (p.vx != null) { p.x += p.vx*dt; p.y += p.vy*dt; } }
  trail = trail.filter(p => p.life > 0); if (trail.length > 400) trail.splice(0, trail.length - 400);
}
function drawTrail(t, tid = shop.trail, cid = shop.color) {
  if (tid === 't_none') return; const col = shipCol(t, cid); c.save(); c.shadowBlur = 0;
  if (tid === 't_comet' || tid === 't_rainbow') { c.lineCap = 'round'; for (let i = 1; i < trail.length; i++) { const p = trail[i], q = trail[i - 1]; if (Math.abs(p.x - q.x) > 80 || Math.abs(p.y - q.y) > 80) continue; const k = Math.max(0, p.life/p.max); c.globalAlpha = k*.9; c.strokeStyle = tid === 't_rainbow' ? `hsl(${(p.h*200 + i*6) % 360} 100% 60%)` : col; c.shadowColor = c.strokeStyle; c.shadowBlur = 8; c.lineWidth = 1 + k*5; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(p.x, p.y); c.stroke(); } }
  else for (const p of trail) { const k = Math.max(0, p.life/p.max); c.globalAlpha = k; if (tid === 't_flame') { c.fillStyle = `hsl(${10 + k*45} 100% ${45 + k*20}%)`; c.shadowColor = '#f60'; c.shadowBlur = 8; c.beginPath(); c.arc(p.x, p.y, 1 + k*4, 0, 7); c.fill(); } else if (tid === 't_star') { c.fillStyle = `hsl(${p.h*360} 100% 75%)`; c.shadowColor = c.fillStyle; c.shadowBlur = 8; const r = 1 + k*3; c.fillRect(p.x - r/2, p.y - r/2, r, r); c.fillRect(p.x - r*1.5, p.y - .4, r*3, .8); c.fillRect(p.x - .4, p.y - r*1.5, .8, r*3); } else { c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8; c.fillRect(p.x, p.y, 2.5, 2.5); } }
  c.restore();
}
function drawShip(s, t, inv, cid = shop.color, tx) {
  if (inv && Math.floor(t*10) % 2) return; const col = shipCol(t, cid), draw = (X, Y) => { c.save(); c.translate(X, Y); c.rotate(s.ang); glow(col, 16); c.lineWidth = 2.4; c.beginPath(); c.moveTo(18, 0); c.lineTo(-13, -11); c.lineTo(-7, 0); c.lineTo(-13, 11); c.closePath(); c.stroke(); c.shadowBlur = 4; c.stroke();
    if (s.thrust) { glow('#ffa84a', 14); c.beginPath(); c.moveTo(-9, -5); c.lineTo(-9 - 10 - Math.random()*12, 0); c.lineTo(-9, 5); c.stroke(); } c.restore(); };
  if (tx) draw(s.x, s.y); else everywhere(s.x, s.y, 30, draw);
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
  drawTrail(t);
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
  while (acc >= 1/60 && !sim.over) { sim.step(1/60, input()); trailStep(sim.ship, sim.t, 1/60); acc -= 1/60; for (const e of sim.events.splice(0)) SFX[e]?.(); }
  render(ts/1000); hud();
  if (sim.over) { running = false; setTimeout(showOver, 900); requestAnimationFrame(t => { render(t/1000); }); return; }
  requestAnimationFrame(frame);
}
function begin() {
  sim = new Sim(); trail = []; paused = false; running = true; acc = 0; last = performance.now(); boostT = fireT = false; stick = null;
  for (const id of ['menu', 'over', 'paused']) $(id).hidden = true; for (const id of ['hud']) $(id).hidden = false; $('pad').hidden = false; document.body.classList.add('playing');
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {}
  requestAnimationFrame(frame);
}
function showOver() {
  const s = sim.score, nb = s > best; if (nb) saveBest(s); const gain = G.creditsFor(s, sim.wave); shop.credits += gain; saveShop(); $('o-cred').textContent = `💎 +${gain} crédits (total ${shop.credits.toLocaleString('fr-FR')})`; $('m-cred').textContent = shop.credits.toLocaleString('fr-FR'); $('o-score').textContent = s.toLocaleString('fr-FR'); $('o-wave').textContent = sim.wave; $('o-rec').textContent = nb ? '🏆 NOUVEAU RECORD !' : `Record : ${best.toLocaleString('fr-FR')}`; $('m-best').textContent = best.toLocaleString('fr-FR');
  $('over').hidden = false; sendScore(s, sim.wave); $('hud').hidden = true; $('pad').hidden = true; $('pups').hidden = true;
}
function toMenu() { running = false; paused = false; for (const id of ['over', 'paused', 'hud', 'pad', 'pups']) $(id).hidden = true; $('menu').hidden = false; $('m-best').textContent = best.toLocaleString('fr-FR'); try { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen(); } catch {} }
function pause(on) { if (!running) return; releaseAll(); paused = on; $('paused').hidden = !on; if (!on) { last = performance.now(); } }
$('start').onclick = begin; $('again').onclick = begin; $('resume').onclick = () => pause(false); $('quit').onclick = toMenu; $('b-pause').onclick = () => pause(true);
$('b-mute').onclick = () => { muted = !muted; $('b-mute').textContent = muted ? '🔇' : '🔊'; };
$('m-best').textContent = best.toLocaleString('fr-FR'); $('m-cred').textContent = shop.credits.toLocaleString('fr-FR');
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyP' || e.code === 'Escape') { if (running) pause(!paused); return; } if ((e.code === 'Enter' || e.code === 'Space') && !running && !$('menu').hidden) begin(); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
// ---- tactile : joystick gauche (orientation) + boutons FEU / BOOST (multi-doigts) ----
const app = $('app');
app.addEventListener('pointerdown', e => { if (!running || paused || e.target.closest('button') || e.clientX > innerWidth*.55) return; try { app.setPointerCapture(e.pointerId); } catch {} stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, a: 0, m: 0 }; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstElementChild.style.transform = 'none'; });
app.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; stick.seen = Date.now(); const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, Rr = 55, m = Math.min(1, Math.hypot(dx, dy)/Rr), a = Math.atan2(dy, dx); stick.a = a; stick.m = m; $('stick').firstElementChild.style.transform = `translate(${Math.cos(a)*m*Rr}px,${Math.sin(a)*m*Rr}px)`; });
const endS = e => { if (stick && e.pointerId === stick.id) { stick = null; $('stick').hidden = true; } }; app.addEventListener('pointerup', endS); app.addEventListener('pointercancel', endS);
const hold = (el, set) => { const on = e => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(true); el.classList.add('on'); }, off = () => { set(false); el.classList.remove('on'); }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); };
hold($('b-boost'), v => boostT = v); hold($('b-fire'), v => fireT = v);
const releaseAll = () => { stick = null; $('stick').hidden = true; boostT = fireT = false; $('b-boost').classList.remove('on'); $('b-fire').classList.remove('on'); };
app.addEventListener('lostpointercapture', endS);
for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, e => { if (!e.touches.length) releaseAll(); else if (stick && !stick.live) {} }, { passive: true });
addEventListener('pointerup', endS); addEventListener('pointercancel', endS); addEventListener('blur', releaseAll);
// sécurité : si le doigt du joystick n'existe plus (notification, glissé hors écran…), on libère
addEventListener('touchstart', e => { const ids = e.touches.length; if (ids === 0) releaseAll(); }, { passive: true });
setInterval(() => { if (stick && Date.now() - (stick.seen || 0) > 1500 && !navigator.maxTouchPoints) releaseAll(); }, 500);
addEventListener('contextmenu', e => e.preventDefault());

// ---- hangar ----
let hgTab = 'c', pvOn = false, pvShip = { x: 120, y: 60, vx: 45, vy: 0, ang: 0, thrust: true };
const toast = m => { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 1800); };
function renderItems() {
  $('hg-cred').textContent = shop.credits.toLocaleString('fr-FR'); $('tab-c').classList.toggle('on', hgTab === 'c'); $('tab-t').classList.toggle('on', hgTab === 't');
  $('items').replaceChildren(...(hgTab === 'c' ? COLORS : TRAILS).map(it => { const owned = shop.owned.includes(it.id), eq = shop.color === it.id || shop.trail === it.id, el = document.createElement('button'); el.className = 'item' + (eq ? ' eq' : '') + (owned ? '' : ' lock');
    const bg = it.c === 'rainbow' ? 'linear-gradient(90deg,red,orange,yellow,lime,cyan,blue,magenta)' : it.c || '#223'; const ic = { t_none: '—', t_spark: '✨', t_flame: '🔥', t_comet: '☄️', t_star: '🌟', t_rainbow: '🌈' }[it.id] || '';
    el.innerHTML = `<span class="sw" style="background:${bg};box-shadow:0 0 12px ${it.c && it.c !== 'rainbow' ? it.c : '#fff6'}">${ic}</span><b>${it.nom}</b><small>${eq ? 'Équipé ✓' : owned ? 'Équiper' : '💎 ' + it.prix.toLocaleString('fr-FR')}</small>`;
    el.onclick = () => { try { if (owned) G.shopEquip(shop, it.id); else { G.shopBuy(shop, it.id); toast(it.nom + ' acheté !'); } saveShop(); renderItems(); $('m-cred').textContent = shop.credits.toLocaleString('fr-FR'); } catch (e) { toast(e.message); } }; return el; }));
}
function pvLoop(ts) {
  if (!pvOn) return; const t = ts/1000, dt = 1/60; pvShip.ang = Math.sin(t*.9)*.35; pvShip.x += 40*dt; if (pvShip.x > 250) { pvShip.x = -15; trail.length = 0; } pvShip.y = 60 + Math.sin(t*2)*15;
  trailStep(pvShip, t, dt); const pc = $('pv').getContext('2d'); 
  // on dessine la prévisualisation avec le même code, sur le canvas de l'aperçu
  drawPreview(pc, t); requestAnimationFrame(pvLoop);
}
function drawPreview(pc, t) { const main = c; c = pc; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#02040c'; c.fillRect(0, 0, 480, 240); c.setTransform(2, 0, 0, 2, 0, 0); drawTrail(t); drawShip(pvShip, t, false, shop.color, true); c = main; }
function openHangar() { $('menu').hidden = true; $('hangar').hidden = false; hgTab = 'c'; renderItems(); trail.length = 0; pvOn = true; requestAnimationFrame(pvLoop); }
function closeHangar() { pvOn = false; trail.length = 0; $('hangar').hidden = true; $('menu').hidden = false; }
$('hangar-b').onclick = openHangar; $('hg-back').onclick = closeHangar; $('tab-c').onclick = () => { hgTab = 'c'; renderItems(); }; $('tab-t').onclick = () => { hgTab = 't'; renderItems(); };

// ---- classement ----
const getName = () => { try { return localStorage.getItem('asteroides-name') || ''; } catch { return ''; } };
const setName = n => { try { localStorage.setItem('asteroides-name', B.cleanName(n)); } catch {} };
async function sendScore(score, wave) { const el = $('o-sent'); el.textContent = ''; if (!B.enabled() || score <= 0) return; const n = getName(); if (!n) { el.textContent = '🏆 Choisis un pseudo dans Classement pour publier ton score'; return; } el.textContent = 'Envoi du score…'; try { el.textContent = (await B.submitScore(n, score, wave)) ? `🏆 Score publié en tant que ${n}` : 'Score non envoyé (pas de connexion ?)'; } catch { el.textContent = 'Score non envoyé (pas de connexion ?)'; } }
async function openBoard() { $('menu').hidden = true; $('board').hidden = false; $('name').value = getName(); const ul = $('rows'); ul.innerHTML = '<li class="msg">Chargement…</li>';
  try { const rows = await B.topScores(20), me = getName().toLowerCase(); ul.replaceChildren(...(rows.length ? rows : [{ name: '', score: -1 }]).map((r, i) => { const li = document.createElement('li'); if (r.score < 0) { li.className = 'msg'; li.textContent = 'Aucun score pour le moment : sois le premier !'; return li; } li.className = (i === 0 ? 't1 ' : '') + (r.name.toLowerCase() === me ? 'me' : ''); const rank = ['🥇', '🥈', '🥉'][i] || (i + 1) + '.'; li.innerHTML = '<i></i><span></span><b></b><small></small>'; li.children[0].textContent = rank; li.children[1].textContent = r.name; li.children[2].textContent = r.score.toLocaleString('fr-FR'); li.children[3].textContent = r.wave ? 'V' + r.wave : ''; return li; })); }
  catch { ul.innerHTML = '<li class="msg">Classement indisponible pour l’instant.</li>'; } }
$('board-b').hidden = !B.enabled(); $('board-b').onclick = openBoard; $('bd-back').onclick = () => { setName($('name').value); $('board').hidden = true; $('menu').hidden = false; };
$('name').addEventListener('change', () => setName($('name').value));
