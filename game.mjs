// ===== ASTÉROÏDES : logique pure (sans dessin) =====
export const W = 960, H = 540, SAVE_KEY = 'asteroides-save-v1';
export const R = { 3: 42, 2: 24, 1: 12 }, PTS = { 3: 20, 2: 50, 1: 100 };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = (v, m) => ((v % m) + m) % m;
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI*2); if (d > Math.PI) d -= Math.PI*2; if (d < -Math.PI) d += Math.PI*2; return d; };
const rr = (a, b) => a + Math.random()*(b - a);
const dist2 = (a, b) => { let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); if (dx > W/2) dx = W - dx; if (dy > H/2) dy = H - dy; return dx*dx + dy*dy; };
export function makeRock(size, x, y, speed, ang) {
  const n = 9 + Math.floor(Math.random()*4), shape = [];
  for (let i = 0; i < n; i++) shape.push(.72 + Math.random()*.5);
  const a = ang ?? Math.random()*Math.PI*2, v = speed ?? rr(25, 55)/ (size === 3 ? 1 : size === 2 ? .7 : .5);
  return { x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, size, r: R[size], rot: Math.random()*6, vr: rr(-1, 1), shape };
}
export const POWER = { shield: { emoji: '🛡️', nom: 'Bouclier', t: 8 }, triple: { emoji: '✴️', nom: 'Triple tir', t: 12 }, rapid: { emoji: '⚡', nom: 'Tir rapide', t: 10 }, life: { emoji: '❤️', nom: 'Vie en plus', t: 0 } };

export class Sim {
  constructor() {
    this.t = 0; this.score = 0; this.lives = 3; this.wave = 0; this.nextLife = 10000;
    this.ship = null; this.rocks = []; this.bullets = []; this.ebullets = []; this.saucers = []; this.parts = []; this.pups = []; this.rings = [];
    this.fx = { shield: 0, triple: 0, rapid: 0 }; this.cool = 0; this.respawnT = 0; this.waveT = 1.5; this.saucerT = 18; this.over = false; this.events = []; this.shake = 0; this.banner = { text: '', t: 0 };
    this.spawnShip();
  }
  spawnShip() { this.ship = { x: W/2, y: H/2, vx: 0, vy: 0, ang: -Math.PI/2, inv: 3, thrust: false }; }
  startWave() {
    this.wave++; const n = Math.min(11, 3 + this.wave);
    for (let i = 0; i < n; i++) { let x, y; do { x = Math.random()*W; y = Math.random()*H; } while (this.ship && dist2({ x, y }, this.ship) < 190*190); const r = makeRock(3, x, y); const k = 1 + Math.min(1.2, this.wave*.07); r.vx *= k; r.vy *= k; this.rocks.push(r); }
    this.saucerT = Math.max(7, 20 - this.wave); this.banner = { text: `Vague ${this.wave}`, t: 2 }; this.events.push('wave');
  }
  boom(x, y, n = 14, sp = 120, life = .8) { for (let i = 0; i < n; i++) { const a = Math.random()*6.28, v = rr(.2, 1)*sp; this.parts.push({ x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, life: rr(.4, 1)*life, max: life }); } this.rings.push({ x, y, t: 0 }); }
  addScore(p) { this.score += p; while (this.score >= this.nextLife) { this.nextLife += 10000; this.lives++; this.events.push('life'); this.banner = { text: 'Vie en plus !', t: 1.5 }; } }
  fire() {
    const s = this.ship, sp = 560, mk = a => this.bullets.push({ x: s.x + Math.cos(a)*16, y: s.y + Math.sin(a)*16, vx: Math.cos(a)*sp + s.vx*.5, vy: Math.sin(a)*sp + s.vy*.5, life: .95 });
    mk(s.ang); if (this.fx.triple > 0) { mk(s.ang - .22); mk(s.ang + .22); } this.events.push('shoot');
  }
  splitRock(i) {
    const r = this.rocks[i]; this.rocks.splice(i, 1); this.addScore(PTS[r.size]); this.boom(r.x, r.y, 6 + r.size*4, 80 + r.size*30); this.events.push(r.size === 3 ? 'big' : 'small'); this.shake = Math.max(this.shake, r.size*.12);
    if (r.size > 1) for (let k = 0; k < 2; k++) { const c = makeRock(r.size - 1, r.x, r.y, null, Math.atan2(r.vy, r.vx) + (k ? 1 : -1)*rr(.4, 1.2)); c.vx += r.vx*.4; c.vy += r.vy*.4; this.rocks.push(c); }
    if (Math.random() < (r.size === 3 ? .07 : .045)) { const ks = ['shield', 'triple', 'rapid', 'shield', 'triple', 'rapid', 'life'], k = ks[Math.floor(Math.random()*ks.length)]; this.pups.push({ x: r.x, y: r.y, vx: r.vx*.3, vy: r.vy*.3, kind: k, life: 10 }); }
  }
  hitShip() {
    const s = this.ship; this.boom(s.x, s.y, 30, 200, 1.4); this.shake = 1; this.lives--; this.ship = null; this.events.push('die');
    if (this.lives <= 0) { this.over = true; this.events.push('over'); } else this.respawnT = 1.6;
  }
  step(dt, inp) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt*2); if (this.banner.t > 0) this.banner.t -= dt;
    for (const k in this.fx) this.fx[k] = Math.max(0, this.fx[k] - dt);
    const s = this.ship;
    if (s) {
      // rotation : soit direction visée (joystick), soit tourner gauche/droite (clavier)
      if (inp.aim != null) { const d = angDiff(s.ang, inp.aim), mx = 6.2*dt; s.ang += clamp(d, -mx, mx); }
      else s.ang += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0))*4.6*dt;
      s.thrust = !!inp.boost; if (s.thrust) { s.vx += Math.cos(s.ang)*330*dt; s.vy += Math.sin(s.ang)*330*dt; }
      const sp = Math.hypot(s.vx, s.vy), mx = 420; if (sp > mx) { s.vx *= mx/sp; s.vy *= mx/sp; }
      const fr = Math.pow(.992, dt*60); s.vx *= fr; s.vy *= fr; // très peu de frottement : ça dérive longtemps
      s.x = wrap(s.x + s.vx*dt, W); s.y = wrap(s.y + s.vy*dt, H); if (s.inv > 0) s.inv -= dt;
      this.cool -= dt; if (inp.fire && this.cool <= 0) { this.fire(); this.cool = this.fx.rapid > 0 ? .085 : .2; }
    } else if (!this.over) { this.respawnT -= dt; if (this.respawnT <= 0 && !this.rocks.some(r => dist2(r, { x: W/2, y: H/2 }) < (r.r + 90)**2)) this.spawnShip(); else if (this.respawnT < -4) this.spawnShip(); }
    for (const r of this.rocks) { r.x = wrap(r.x + r.vx*dt, W); r.y = wrap(r.y + r.vy*dt, H); r.rot += r.vr*dt; }
    for (const b of this.bullets) { b.x = wrap(b.x + b.vx*dt, W); b.y = wrap(b.y + b.vy*dt, H); b.life -= dt; }
    for (const b of this.ebullets) { b.x = wrap(b.x + b.vx*dt, W); b.y = wrap(b.y + b.vy*dt, H); b.life -= dt; }
    for (const p of this.parts) { p.x += p.vx*dt; p.y += p.vy*dt; p.life -= dt; p.vx *= .985; p.vy *= .985; }
    for (const q of this.rings) q.t += dt; this.rings = this.rings.filter(q => q.t < .5);
    for (const p of this.pups) { p.x = wrap(p.x + p.vx*dt, W); p.y = wrap(p.y + p.vy*dt, H); p.life -= dt; }
    // soucoupes
    this.saucerT -= dt; if (this.wave >= 2 && this.saucerT <= 0 && this.saucers.length < 1 + (this.wave > 6 ? 1 : 0)) { const small = this.wave >= 4 && Math.random() < Math.min(.7, .2 + this.wave*.06), dir = Math.random() < .5 ? 1 : -1; this.saucers.push({ x: dir > 0 ? -20 : W + 20, y: rr(60, H - 60), vx: dir*(small ? 120 : 80), vy: 0, small, r: small ? 13 : 22, shoot: 1.2, turn: 1 }); this.saucerT = rr(14, 24) - Math.min(8, this.wave); this.events.push('saucer'); }
    for (const u of this.saucers) { u.x += u.vx*dt; u.y = wrap(u.y + u.vy*dt, H); u.turn -= dt; if (u.turn <= 0) { u.vy = [-70, 0, 70][Math.floor(Math.random()*3)]; u.turn = rr(.8, 1.8); }
      u.shoot -= dt; if (u.shoot <= 0) { u.shoot = u.small ? rr(.9, 1.4) : rr(1.4, 2.2); let a = Math.random()*6.28; if (s && (u.small || Math.random() < .35)) { const dx = s.x - u.x, dy = s.y - u.y; a = Math.atan2(dy, dx) + (u.small ? rr(-.18, .18) : rr(-.6, .6)); } this.ebullets.push({ x: u.x, y: u.y, vx: Math.cos(a)*230, vy: Math.sin(a)*230, life: 2.2 }); this.events.push('eshoot'); } }
    this.saucers = this.saucers.filter(u => u.x > -40 && u.x < W + 40);
    // collisions : tirs vs astéroïdes / soucoupes
    for (const b of this.bullets) { if (b.life <= 0) continue;
      for (let i = this.rocks.length - 1; i >= 0; i--) { const r = this.rocks[i]; if (dist2(b, r) < (r.r + 2)**2) { b.life = 0; this.splitRock(i); break; } }
      if (b.life <= 0) continue;
      for (let i = this.saucers.length - 1; i >= 0; i--) { const u = this.saucers[i]; if (dist2(b, u) < (u.r + 3)**2) { b.life = 0; this.saucers.splice(i, 1); this.addScore(u.small ? 1000 : 200); this.boom(u.x, u.y, 22, 170, 1); this.events.push('big'); break; } } }
    this.bullets = this.bullets.filter(b => b.life > 0); this.ebullets = this.ebullets.filter(b => b.life > 0);
    this.parts = this.parts.filter(p => p.life > 0); this.pups = this.pups.filter(p => p.life > 0);
    // vaisseau touché ?
    if (this.ship) { const sh = this.ship, safe = sh.inv > 0 || this.fx.shield > 0; let hit = false;
      for (let i = this.rocks.length - 1; i >= 0 && !hit; i--) { const r = this.rocks[i]; if (dist2(sh, r) < (r.r*.85 + 9)**2) { if (safe) { if (this.fx.shield > 0 && sh.inv <= 0) { this.splitRock(i); } } else { hit = true; } } }
      for (const u of this.saucers) if (dist2(sh, u) < (u.r + 9)**2 && !safe) hit = true;
      for (const b of this.ebullets) if (dist2(sh, b) < 11**2 && !safe) { hit = true; b.life = 0; }
      for (const p of this.pups) if (dist2(sh, p) < 26**2) { p.life = 0; if (p.kind === 'life') { this.lives++; this.events.push('life'); } else this.fx[p.kind] = POWER[p.kind].t; this.banner = { text: POWER[p.kind].nom + ' !', t: 1.3 }; this.events.push('power'); }
      if (hit) this.hitShip(); }
    // vague suivante
    if (!this.over && this.rocks.length === 0) { this.waveT -= dt; if (this.waveT <= 0) { this.waveT = 2; this.startWave(); } }
  }
}

// ===== HANGAR : couleurs et traînées (difficiles à obtenir) =====
export const SHOP_KEY = 'asteroides-hangar-v1';
export const COLORS = [
  { id: 'c_blanc', nom: 'Classique', c: '#ffffff', prix: 0 },
  { id: 'c_cyan', nom: 'Cyan fluo', c: '#19f6ff', prix: 400 },
  { id: 'c_vert', nom: 'Vert fluo', c: '#3dff5a', prix: 700 },
  { id: 'c_rose', nom: 'Rose fluo', c: '#ff3df0', prix: 1100 },
  { id: 'c_orange', nom: 'Orange fluo', c: '#ff8a1a', prix: 1800 },
  { id: 'c_violet', nom: 'Violet laser', c: '#a259ff', prix: 3000 },
  { id: 'c_or', nom: 'Or brillant', c: '#ffd21f', prix: 6000 },
  { id: 'c_arc', nom: 'Arc-en-ciel', c: 'rainbow', prix: 12000 },
];
export const TRAILS = [
  { id: 't_none', nom: 'Aucune', prix: 0 },
  { id: 't_spark', nom: 'Étincelles', prix: 2000 },
  { id: 't_flame', nom: 'Flamme', prix: 4500 },
  { id: 't_comet', nom: 'Comète', prix: 8000 },
  { id: 't_star', nom: 'Poussière d’étoiles', prix: 12000 },
  { id: 't_rainbow', nom: 'Traînée arc-en-ciel', prix: 20000 },
];
export const ITEM_BY = Object.fromEntries([...COLORS, ...TRAILS].map(i => [i.id, i]));
export const creditsFor = (score, wave) => Math.round(score/40 + wave*15);
export const shopInitial = () => ({ credits: 0, owned: ['c_blanc', 't_none'], color: 'c_blanc', trail: 't_none' });
export function shopNormalize(s) { const b = shopInitial(); if (!s || typeof s !== 'object') return b; const o = { credits: Math.max(0, Math.floor(+s.credits || 0)), owned: [...new Set([...b.owned, ...(Array.isArray(s.owned) ? s.owned.filter(i => ITEM_BY[i]) : [])])], color: 'c_blanc', trail: 't_none' }; if (o.owned.includes(s.color) && COLORS.some(c => c.id === s.color)) o.color = s.color; if (o.owned.includes(s.trail) && TRAILS.some(c => c.id === s.trail)) o.trail = s.trail; return o; }
export function shopBuy(s, id) { const it = ITEM_BY[id]; if (!it) throw Error('Objet inconnu.'); if (s.owned.includes(id)) throw Error('Déjà acheté.'); if (s.credits < it.prix) throw Error('Pas assez de crédits.'); s.credits -= it.prix; s.owned.push(id); shopEquip(s, id); }
export function shopEquip(s, id) { if (!s.owned.includes(id)) throw Error('Pas possédé.'); if (COLORS.some(c => c.id === id)) s.color = id; else s.trail = id; }
