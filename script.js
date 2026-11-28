import * as G from './game.mjs?v=2';
const { TILE, GW, GH, PW, PH, T, LOOT, SIZE, UPGRADES, CATS, SKINS, SKIN_BY, MAX_TIER } = G;
const $ = id => document.getElementById(id);
let state;
function load() { try { return G.normalize(JSON.parse(localStorage.getItem(G.SAVE_KEY))); } catch { return G.initial(); } }
function save() { try { localStorage.setItem(G.SAVE_KEY, JSON.stringify(state)); } catch {} }
function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2400); }
const fmt = n => Math.round(n).toLocaleString('fr-FR');

import { drawScene, drawPerson as drawPerson2, rr } from './render.mjs?v=2';
const colorOf = (id, t, i = 0) => { const k = SKIN_BY[id]; if (!k || !k.c) return '#222'; return k.c === 'rainbow' ? `hsl(${(t*120 + i*40) % 360} 85% 55%)` : k.c === 'stripe' ? '#262633' : k.c; };

// ================= JEU =================
let sim = null, running = false, last = 0, acc = 0, tier = 1, keys = new Set(), stick = null, actHeld = false, sneakTog = false, actLatch = false, paused = false, gameT = 0;
function newHeist() {
  tier = state.tier; const seed = Math.floor(Math.random()*1e9); sim = new G.Sim(G.generateRoom(tier, seed), state.up); paused = false; actLatch = false;
  $('menu').hidden = true; $('game').hidden = false; $('overlay').hidden = true; $('h-title').textContent = sim.room.theme.nom; $('h-tier').textContent = `Difficulté ${tier}`; $('h-alarm').hidden = true;
  $('b-emp').hidden = !state.up.emp; $('h-codes').hidden = true; updateHud(); running = true; last = performance.now(); acc = 0; document.body.classList.add('playing'); try { document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {} requestAnimationFrame(frame);
}
function input() {
  let mx = 0, my = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('KeyQ_')) mx -= 1; if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1; if (keys.has('ArrowUp') || keys.has('KeyW') || keys.has('KeyZ')) my -= 1; if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
  let mag = Math.hypot(mx, my); if (mag) { mx /= mag; my /= mag; }
  if (stick) { mx = stick.x; my = stick.y; }
  const act = actHeld || keys.has('Space') || keys.has('KeyE');
  return {mx, my, sneak: sneakTog || keys.has('ShiftLeft') || keys.has('ShiftRight'), act: act && !actLatch, _safeLatch: false};
}
function frame(ts) {
  if (!running) return; const dt = Math.min(.05, (ts - last)/1000 || 0); last = ts; gameT += dt; if (!paused) acc += dt;
  while (acc >= 1/60 && !sim.over) { const inp = input(); sim.step(1/60, inp); acc -= 1/60; handleEvents(); if (paused) { acc = 0; break; } }
  if (!(actHeld || keys.has('Space') || keys.has('KeyE'))) actLatch = false;
  const cv = $('cv'); drawScene(cv.getContext('2d'), sim, gameT, state, cv.width, cv.height); updateHud();
  if (sim.over) { running = false; showResult(); return; }
  requestAnimationFrame(frame);
}
function handleEvents() {
  for (const ev of sim.events.splice(0)) {
    if (ev === 'exit') { sim.exit(); }
    else if (ev?.type === 'safe') { actLatch = true; openSafe(ev.id); }
    else if (ev === 'alarm') { navigator.vibrate?.(200); }
  }
}
function updateHud() {
  $('h-bag').textContent = `🎒 ${sim.slotsUsed()}/${sim.st.cap} · ${fmt(sim.bagValue())} €`;
  const ids = Object.keys(sim.codes); $('h-codes').hidden = !ids.length; $('h-codes').textContent = '🔑 ' + ids.map(i => sim.codes[i].join(' ')).join(' · ');
  $('h-alarm').hidden = !sim.alarm.on; $('h-alarm-t').textContent = Math.max(0, Math.ceil(sim.alarm.t));
  const pr = sim.prompt; $('b-act-l').textContent = !pr ? 'Voler' : pr.kind === 'door' ? 'Sortir' : pr.kind === 'safe' ? 'Ouvrir' : pr.kind === 'note' ? 'Lire' : 'Voler';
  $('b-emp-n').textContent = `×${sim.empLeft}`; $('b-emp').disabled = sim.empLeft <= 0 || sim.empT > 0; $('b-sneak').classList.toggle('on', sneakTog);
}
function showResult() {
  const o = sim.over, ov = $('overlay'); ov.hidden = false;
  const gain = G.finishHeist(state, o, tier); let unlocked = false;
  if (o.win && tier === state.unlocked - 1) unlocked = true; if (o.win && tier < state.unlocked) state.tier = Math.min(state.unlocked, state.tier); save(); renderMenu();
  if (o.win) ov.innerHTML = `<div class="ov-box"><h2>Cambriolage réussi ! 🎉</h2><big>+${fmt(gain)} €</big><p class="fine">${o.items} objet${o.items > 1 ? 's' : ''} volé${o.items > 1 ? 's' : ''}${o.ghost ? ` · bonus fantôme 👻 +${fmt(o.bonus)} €` : ''}</p>${unlocked ? '<p>🔓 Nouvelle difficulté débloquée !</p>' : ''}<div class="ov-btns"><button class="primary" id="ov-again">Encore !</button><button class="secondary" id="ov-menu">Planque</button></div></div>`;
  else ov.innerHTML = `<div class="ov-box"><h2>${o.why === 'police' ? 'La police est arrivée ! 🚔' : o.by === 'dog' ? 'Mordu par le chien ! 🐕' : 'Tu t’es fait pincer ! 👮'}</h2><p class="fine">Tu perds ton butin${sim.bag.length ? ` (${fmt(sim.bagValue())} €)` : ''}. Essaie d’être plus discret !</p><div class="ov-btns"><button class="primary" id="ov-again">Réessayer</button><button class="secondary" id="ov-menu">Planque</button></div></div>`;
  $('ov-again').onclick = newHeist; $('ov-menu').onclick = backToMenu;
}
function backToMenu() { running = false; document.body.classList.remove('playing'); try { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen(); } catch {} $('game').hidden = true; $('menu').hidden = false; renderMenu(); renderCoins(); }
$('quit').onclick = () => { if (!sim?.over && sim?.bag.length && !confirm('Abandonner ? Tu perds ton butin.')) return; backToMenu(); };

// ---- coffre ----
let safeId = null, digits = [0, 0, 0];
function openSafe(id) {
  paused = true; safeId = id; const known = sim.codes[id]; digits = known ? known.slice() : [0, 0, 0]; $('safe-fb').textContent = ''; $('safe-fb').style.color = '';
  $('safe-info').textContent = known ? '🗒️ Tu as trouvé le code sur un post-it !' : 'Pas de code ? Devine-le : on te dit combien de chiffres sont bien placés. Chaque essai fait un peu de bruit.';
  renderDials([]); $('safe-dialog').hidden = false;
}
function renderDials(ok) { $('dials').replaceChildren(...digits.map((d, i) => { const el = document.createElement('div'); el.className = 'dial'; const up = document.createElement('button'), dn = document.createElement('button'), b = document.createElement('b'); up.textContent = '▲'; dn.textContent = '▼'; b.textContent = d; if (ok[i]) b.className = 'ok'; up.onclick = () => { digits[i] = (digits[i] + 1) % 10; renderDials([]); }; dn.onclick = () => { digits[i] = (digits[i] + 9) % 10; renderDials([]); }; el.append(up, b, dn); return el; })); }
$('safe-try').onclick = () => {
  try { const r = sim.trySafe(safeId, digits); const s = sim.room.safes.find(s => s.id === safeId); renderDials(s.code.map((v, i) => v === digits[i]));
    if (r.opened) { $('safe-fb').style.color = '#3ddc84'; $('safe-fb').textContent = 'Clic ! Le coffre s’ouvre 🎉'; setTimeout(closeSafe, 700); } else { $('safe-fb').style.color = '#ffd34a'; $('safe-fb').textContent = `${r.exact} chiffre${r.exact > 1 ? 's' : ''} bien placé${r.exact > 1 ? 's' : ''}`; } } catch (e) { $('safe-fb').textContent = e.message; }
};
function closeSafe() { $('safe-dialog').hidden = true; paused = false; actLatch = true; }
$('safe-close').onclick = closeSafe;

// ---- contrôles ----
addEventListener('keydown', e => { if (!running) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'KeyQ' && !paused) { sim.useEmp(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const wrap = $('game');
wrap.addEventListener('pointerdown', e => { if (e.target.closest('.btns, button, .overlay-game') || !running) return; wrap.setPointerCapture(e.pointerId); stick = {id:e.pointerId, ox:e.clientX, oy:e.clientY, x:0, y:0}; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstElementChild.style.transform = 'none'; });
wrap.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, R = 52, m = Math.min(1, Math.hypot(dx, dy)/R); const a = Math.atan2(dy, dx); stick.x = m < .12 ? 0 : Math.cos(a)*m; stick.y = m < .12 ? 0 : Math.sin(a)*m; $('stick').firstElementChild.style.transform = `translate(${Math.cos(a)*m*R*.7}px,${Math.sin(a)*m*R*.7}px)`; });
const endStick = e => { if (stick && e.pointerId === stick.id) { stick = null; $('stick').hidden = true; } }; wrap.addEventListener('pointerup', endStick); wrap.addEventListener('pointercancel', endStick);
const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); };
hold($('b-act'), () => { actHeld = true; }, () => { actHeld = false; });
$('b-sneak').onclick = () => { sneakTog = !sneakTog; };
$('b-emp').onclick = () => { if (sim && !paused) sim.useEmp(); };

// ================= MENUS =================
const TIER_TXT = t => { const D = G.difficulty(t); return `${D.guards} garde${D.guards > 1 ? 's' : ''}${D.dogs ? ` · ${D.dogs} chien${D.dogs > 1 ? 's' : ''}` : ''}${D.cams ? ` · ${D.cams} caméra${D.cams > 1 ? 's' : ''}` : ''}${D.safes ? ` · ${D.safes} coffre${D.safes > 1 ? 's' : ''}` : ''}`; };
function renderMenu() {
  $('tier-n').textContent = state.tier; $('tier-info').textContent = TIER_TXT(state.tier); $('tier-minus').disabled = state.tier <= 1; $('tier-plus').disabled = state.tier >= state.unlocked;
  const s = state.stats; $('stats').innerHTML = [['Cambriolages', s.heists], ['Arrestations', s.caught], ['Butin total', fmt(s.loot) + ' €'], ['Coups parfaits 👻', s.ghost]].map(([k, v]) => `<p><span>${k}</span><b>${v}</b></p>`).join('');
}
$('tier-minus').onclick = () => { state.tier = Math.max(1, state.tier - 1); save(); renderMenu(); }; $('tier-plus').onclick = () => { state.tier = Math.min(state.unlocked, state.tier + 1); save(); renderMenu(); };
$('start').onclick = newHeist;
function renderCoins() { $('money').textContent = fmt(state.money); }
function renderUps() {
  $('ups').replaceChildren(...UPGRADES.map(u => { const l = state.up[u.id] || 0, max = l >= u.max, cost = G.upCost(u, l), el = document.createElement('div'); el.className = 'up';
    el.innerHTML = `<span class="ic">${u.icone}</span><b>${u.nom}</b><small class="fine">${u.desc}</small><div class="pips">${Array.from({length:u.max}, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`;
    const b = document.createElement('button'); b.className = 'primary'; b.disabled = max || state.money < cost; b.textContent = max ? 'Niveau max ✓' : `Acheter · ${fmt(cost)} €`; b.onclick = () => { try { G.buyUpgrade(state, u.id); save(); renderCoins(); renderUps(); toast(`${u.nom} amélioré !`); } catch (e) { toast(e.message); } }; el.append(b); return el; }));
}
let shopCat = 'tenue';
function renderSkins() {
  $('cats').replaceChildren(...CATS.map(c => { const b = document.createElement('button'); b.type = 'button'; b.className = c.id === shopCat ? 'on' : ''; b.textContent = c.nom; b.onclick = () => { shopCat = c.id; renderSkins(); }; return b; }));
  $('skins').replaceChildren(...SKINS.filter(s => s.cat === shopCat).map(s => { const owned = state.owned.includes(s.id), eq = state.equipped[s.cat] === s.id, el = document.createElement('button'); el.type = 'button'; el.className = 'skin' + (eq ? ' eq' : '');
    const bg = s.c === 'rainbow' ? 'linear-gradient(90deg,red,orange,yellow,lime,cyan,blue,magenta)' : s.c === 'stripe' ? 'repeating-linear-gradient(0deg,#262633 0 5px,#fff 5px 9px)' : s.c || '#444';
    el.innerHTML = `<span class="sw" style="background:${bg}">${s.cat === 'masque' ? ({m_none:'—', m_domino:'🕶️', m_cagoule:'🥷', m_loup:'🐺', m_clown:'🤡'}[s.id]) : ''}</span><b>${s.nom}</b><small>${eq ? 'Équipé ✓' : owned ? 'Équiper' : fmt(s.prix) + ' €'}</small>`;
    el.onclick = () => { try { if (owned) G.equipSkin(state, s.id); else { G.buySkin(state, s.id); toast(`${s.nom} acheté !`); } save(); renderCoins(); renderSkins(); } catch (e) { toast(e.message); } }; return el; }));
}
let pvRun = false;
function pvLoop(ts) { if (!pvRun) return; const c = $('pv').getContext('2d'), W_ = $('pv').width, H_ = $('pv').height, t = ts/1000; c.setTransform(1, 0, 0, 1, 0, 0);
  const g = c.createRadialGradient(W_/2, H_/2, 20, W_/2, H_/2, W_*.6); g.addColorStop(0, '#6a4cc8'); g.addColorStop(1, '#1b1038'); c.fillStyle = g; c.fillRect(0, 0, W_, H_); c.fillStyle = '#ffffff10'; for (let x = 0; x < W_; x += 40) c.fillRect(x, 0, 1, H_);
  c.save(); c.translate(W_/2, H_/2); c.scale(5, 5); const e = state.equipped; drawPerson2(c, 0, 0, t*.8, {body:colorOf(e.tenue, t), stripe:SKIN_BY[e.tenue].c === 'stripe', glove:colorOf(e.gants, t, 1), mask:e.masque, walk:t*9, t}); c.restore(); requestAnimationFrame(pvLoop); }
function tab(name) { document.querySelectorAll('.tab').forEach(el => el.classList.toggle('visible', el.id === name)); document.querySelectorAll('nav [data-tab]').forEach(el => el.classList.toggle('active', el.dataset.tab === name)); pvRun = name === 'style'; if (pvRun) { renderSkins(); requestAnimationFrame(pvLoop); } if (name === 'mat') renderUps(); }
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (running && b.dataset.tab !== 'jouer') return; tab(b.dataset.tab); });
state = load(); renderCoins(); renderMenu();
document.addEventListener('visibilitychange', () => { if (document.hidden && running) { paused = true; } else if (!document.hidden && running && $('safe-dialog').hidden) { paused = false; last = performance.now(); } });
