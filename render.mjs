// ===== RENDU : pièces réalistes, éclairage, personnages =====
import { TILE, GW, GH, PW, PH, T, rayDist, SKIN_BY } from './game.mjs?v=2';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
export function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const prng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const lin = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
const soft = (c, blur = 10, oy = 5, a = .5) => { c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = blur; c.shadowOffsetY = oy; c.shadowOffsetX = 2; };
const noSoft = c => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; c.shadowOffsetX = 0; };

// ---------- SOLS ----------
function floor(c, th, rnd) {
  const [a, b] = th.fc, W = PW, H = PH;
  if (th.floor === 'parquet') {
    for (let y = 0; y < H; y += 10) { const off = (y/10 % 2) * 20; for (let x = -off; x < W; x += 40) { const k = rnd(); c.fillStyle = k < .5 ? a : b; c.fillRect(x, y, 40, 10); c.fillStyle = `rgba(0,0,0,${.05 + rnd()*.08})`; c.fillRect(x, y, 40, 10); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(x, y, 40, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + 9, 40, 1); c.fillRect(x + 39, y, 1, 10); } }
  } else if (th.floor === 'carpet') {
    c.fillStyle = a; c.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'; c.fillRect(rnd()*W, rnd()*H, 2, 2); }
    c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 1; for (let x = 0; x < W; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  } else if (th.floor === 'tiles') {
    for (let y = 0; y < GH*2; y++) for (let x = 0; x < GW*2; x++) { c.fillStyle = (x + y) & 1 ? a : b; c.fillRect(x*20, y*20, 20, 20); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x*20 + 1, y*20 + 1, 7, 2); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; c.strokeRect(x*20 + .5, y*20 + .5, 20, 20); }
  } else if (th.floor === 'marbleBW') {
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { c.fillStyle = (x + y) & 1 ? a : b; c.fillRect(x*TILE, y*TILE, TILE, TILE); const g = lin(c, x*TILE, y*TILE, x*TILE + TILE, y*TILE + TILE, [[0, 'rgba(255,255,255,.25)'], [.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.12)']]); c.fillStyle = g; c.fillRect(x*TILE, y*TILE, TILE, TILE); }
  } else { // marble / stone
    for (let y = 0; y < GH/2; y++) for (let x = 0; x < GW/2; x++) { c.fillStyle = (x + y) & 1 ? a : b; c.fillRect(x*80, y*80, 80, 80); c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 2; c.strokeRect(x*80 + 1, y*80 + 1, 78, 78); }
    c.lineWidth = 1; for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(90,80,70,${.05 + rnd()*.08})`; c.beginPath(); const x = rnd()*W, y = rnd()*H; c.moveTo(x, y); c.bezierCurveTo(x + 30, y + 10, x + 10, y + 40, x + 50, y + 60); c.stroke(); }
  }
  // lumière douce centrale
  const g = c.createRadialGradient(W/2, H/2, 60, W/2, H/2, W*.6); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function rug(c, th, room) {
  if (!th.rug) return; const x = 4*TILE, y = 3*TILE, w = 8*TILE, h = 5*TILE; c.save(); soft(c, 8, 2, .25); c.fillStyle = th.rug; rr(c, x, y, w, h, 14); c.fill(); noSoft(c);
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; rr(c, x + 9, y + 9, w - 18, h - 18, 10); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(x + 14 + i*(w - 28)/23, y + 14); c.lineTo(x + 14 + i*(w - 28)/23, y + h - 14); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(x + w/2, y + h/2, w*.22, h*.22, 0, 0, 7); c.fill(); c.restore();
}

// ---------- MURS ----------
function walls(c, th, room, rnd) {
  const decoSlots = []; 
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (room.tiles[y][x] !== T.WALL) continue; const X = x*TILE, Y = y*TILE;
    if (y === 0) { // face du mur du fond (vue de face)
      c.fillStyle = lin(c, X, Y, X, Y + TILE, [[0, th.wall], [1, shade(th.wall, -.35)]]); c.fillRect(X, Y, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(X, Y, TILE, 3); c.fillStyle = th.wallTop; c.fillRect(X, Y + TILE - 9, TILE, 9); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(X, Y + TILE - 9, TILE, 1.5);
      decoSlots.push(x);
    } else { // dessus de mur (vue du dessus)
      c.fillStyle = th.wallTop; c.fillRect(X, Y, TILE, TILE); c.fillStyle = lin(c, X, Y, X + TILE, Y + TILE, [[0, 'rgba(255,255,255,.14)'], [1, 'rgba(0,0,0,.18)']]); c.fillRect(X, Y, TILE, TILE);
      c.fillStyle = th.trim + '66'; if (room.tiles[y][x + 1] !== T.WALL && x < GW - 1) c.fillRect(X + TILE - 3, Y, 3, TILE); if (room.tiles[y][x - 1] !== T.WALL && x > 0) c.fillRect(X, Y, 3, TILE);
    }
  }
  // ombre portée des murs sur le sol
  c.save(); const g = c.createLinearGradient(0, TILE, 0, TILE + 22); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(TILE, TILE, PW - 2*TILE, 22); c.restore();
  // décors muraux
  const d = th.deco; const wx = i => (i + .5)*TILE;
  const frame = (x, y, w, h, fill, fr = '#caa24a') => { c.save(); soft(c, 6, 3, .5); c.fillStyle = fr; rr(c, x, y, w, h, 3); c.fill(); noSoft(c); c.fillStyle = fill; rr(c, x + 3, y + 3, w - 6, h - 6, 2); c.fill(); c.restore(); };
  const window_ = (x, y, w = 56, h = 24) => { frame(x - w/2, y, w, h, lin(c, x, y, x, y + h, [[0, '#0b1646'], [1, '#3a5ab8']]), '#e8e0d0'); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w*.2, y + 9, 3, 0, 7); c.fill(); c.strokeStyle = '#e8e0d0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x, y + h - 3); c.stroke(); room.windows = room.windows || []; if (!room._w) room.windows.push({x, y: y + h}); };
  room.windows = []; room._w = false;
  if (d === 'salon') { window_(wx(3), 8); frame(wx(8) - 22, 7, 44, 26, '#c46a3a'); window_(wx(15), 8); frame(wx(11) - 14, 8, 28, 22, '#3a8ab0'); }
  if (d === 'chambre') { window_(wx(4), 8); window_(wx(14), 8); frame(wx(9) - 20, 8, 40, 24, '#e8a0c0'); }
  if (d === 'cuisine') { window_(wx(6), 8, 64); window_(wx(14), 8, 64); c.fillStyle = '#d8d8e4'; rr(c, wx(10) - 14, 8, 28, 22, 4); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(wx(10), 20, 7, 0, 7); c.fill(); }
  if (d === 'bureau') { window_(wx(3), 8, 64); window_(wx(16), 8, 64); frame(wx(9) - 24, 8, 48, 22, '#fff', '#444'); c.fillStyle = '#d33'; c.fillRect(wx(9) - 20, 14, 16, 3); c.fillStyle = '#39c'; c.fillRect(wx(9) - 20, 20, 30, 3); c.beginPath(); c.arc(wx(13), 20, 9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#333'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(wx(13), 20); c.lineTo(wx(13), 14); c.moveTo(wx(13), 20); c.lineTo(wx(13) + 5, 22); c.stroke(); }
  if (d === 'biblio') { for (const i of [3, 4, 8, 9, 14, 15]) { c.fillStyle = '#3a1f15'; c.fillRect(i*TILE + 3, 4, TILE - 6, TILE - 14); for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { c.fillStyle = ['#c23a3a', '#2f6fd0', '#e0b030', '#2faa5a', '#8a4ac8'][(k + r + i) % 5]; c.fillRect(i*TILE + 5 + k*5.2, 6 + r*13, 4, 11); } } window_(wx(6) + 20, 8, 40); }
  if (d === 'bijou') { c.fillStyle = '#ffd34a'; c.font = 'bold 15px Georgia,serif'; c.textAlign = 'center'; c.fillText('BIJOUX', PW/2, 24); for (const i of [4, 14]) { c.fillStyle = '#0d1a22'; rr(c, wx(i) - 18, 6, 36, 24, 3); c.fill(); c.font = `16px ${EMOJI}`; c.fillText(i < 9 ? '💎' : '👑', wx(i), 24); } }
  if (d === 'musee') { for (const [i, col] of [[3, '#7a4a2a'], [7, '#2a5a7a'], [12, '#6a2a5a'], [16, '#3a6a3a']]) frame(wx(i) - 22, 6, 44, 26, col); }
  if (d === 'banque') { c.fillStyle = '#ffd34a'; c.font = 'bold 17px Georgia,serif'; c.textAlign = 'center'; c.fillText('BANQUE', PW/2, 24); window_(wx(4), 8); window_(wx(15), 8); }
  // lueur de lune de chaque fenêtre sur le sol
  c.save(); for (const w of room.windows) { const g = c.createLinearGradient(w.x, TILE, w.x + 20, TILE + 150); g.addColorStop(0, 'rgba(160,190,255,.22)'); g.addColorStop(1, 'rgba(160,190,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(w.x - 26, TILE); c.lineTo(w.x + 26, TILE); c.lineTo(w.x + 70, TILE + 150); c.lineTo(w.x + 10, TILE + 150); c.fill(); } c.restore();
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v*k : (255 - v)*k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// ---------- MEUBLES (vue de dessus détaillée) ----------
function furn(c, f, th) {
  const x = f.x*TILE, y = f.y*TILE, w = f.w*TILE, h = f.h*TILE, cx = x + w/2, cy = y + h/2, hor = w >= h; c.save();
  const wood = (c1 = '#c98a4e', c2 = '#8f5a2a', r = 6, ins = 2) => { soft(c); c.fillStyle = lin(c, x, y, x + w*.4, y + h, [[0, c1], [1, c2]]); rr(c, x + ins, y + ins, w - ins*2, h - ins*2, r); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, x + ins + 2, y + ins + 2, w - ins*2 - 4, 4, 2); c.fill(); };
  const chair = (px, py, ang = 0) => { c.save(); c.translate(px, py); c.rotate(ang); c.fillStyle = '#7a4a2a'; rr(c, -8, -8, 16, 16, 4); c.fill(); c.fillStyle = '#a8683a'; rr(c, -6, -6, 12, 12, 3); c.fill(); c.restore(); };
  switch (f.kind) {
    case 'sofa': { soft(c); c.fillStyle = lin(c, x, y, x, y + h, [[0, '#ff8aa6'], [1, '#c93d63']]); rr(c, x + 2, y + 3, w - 4, h - 6, 12); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = 'rgba(0,0,0,.18)'; const n = hor ? f.w : f.h; for (let i = 1; i < n; i++) { if (hor) c.fillRect(x + i*TILE - 1, y + 10, 2, h - 20); else c.fillRect(x + 10, y + i*TILE - 1, w - 20, 2); }
      c.fillStyle = 'rgba(255,255,255,.25)'; if (hor) rr(c, x + 8, y + 6, w - 16, 8, 4); else rr(c, x + 6, y + 8, 8, h - 16, 4); c.fill(); break; }
    case 'armchair': soft(c); c.fillStyle = lin(c, x, y, x, y + h, [[0, '#7fb0e8'], [1, '#3f70b8']]); rr(c, x + 4, y + 4, w - 8, h - 8, 12); c.fill(); noSoft(c); c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, x + 9, y + 8, w - 18, 7, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, x + 11, y + 18, w - 22, h - 26, 6); c.fill(); break;
    case 'table': { if (f.w >= 2 && f.h >= 2) { chair(x + 20, y - 6); chair(x + w - 20, y - 6); chair(x + 20, y + h + 6, Math.PI); chair(x + w - 20, y + h + 6, Math.PI); } wood('#d9a566', '#9a6a36', 8, 4); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(cx - 8, cy - 4, 14, 5, -.3, 0, 7); c.fill(); if (f.w < 2 || f.h < 2) { c.fillStyle = '#e0e8f0'; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill(); } break; }
    case 'tv': { soft(c); c.fillStyle = '#4a3a2a'; rr(c, x + 2, y + 6, w - 4, h - 10, 4); c.fill(); noSoft(c); c.fillStyle = '#10151c'; rr(c, x + 10, y + 8, w - 20, 10, 2); c.fill(); c.fillStyle = lin(c, x, y, x + w, y + 20, [[0, '#4aa0ff55'], [1, '#ffffff10']]); rr(c, x + 12, y + 9, w - 24, 8, 2); c.fill(); break; }
    case 'shelf': case 'bookcase': { soft(c, 12, 6); c.fillStyle = '#4a2a14'; rr(c, x + 1, y + 1, w - 2, h - 2, 3); c.fill(); noSoft(c); const n = hor ? f.w*5 : f.h*5, cols = ['#c23a3a', '#2f6fd0', '#e0b030', '#2faa5a', '#8a4ac8', '#e87a2a'];
      for (let i = 0; i < n; i++) { c.fillStyle = cols[(i*7 + f.x) % cols.length]; if (hor) c.fillRect(x + 4 + i*(w - 8)/n, y + 5, (w - 8)/n - 1.5, h - 14); else c.fillRect(x + 5, y + 4 + i*(h - 8)/n, w - 14, (h - 8)/n - 1.5); }
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + 1, y + 1, w - 2, 3); break; }
    case 'plant': { soft(c, 8, 4); c.fillStyle = '#b8582a'; c.beginPath(); c.arc(cx, cy, 11, 0, 7); c.fill(); noSoft(c); for (let i = 0; i < 9; i++) { const a = i*.7; c.fillStyle = i % 2 ? '#2fbf5a' : '#1f9a45'; c.beginPath(); c.ellipse(cx + Math.cos(a)*9, cy + Math.sin(a)*9, 11, 5, a, 0, 7); c.fill(); } c.fillStyle = '#7ff09a'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill(); break; }
    case 'lamp': { soft(c, 6, 3); c.fillStyle = '#2a2a34'; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill(); noSoft(c); const g = c.createRadialGradient(cx, cy, 2, cx, cy, 15); g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#f0b84a'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 13, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke(); break; }
    case 'bed': { wood('#a8683a', '#6a3a1a', 8, 1); const hd = hor ? 'l' : 't'; c.fillStyle = '#f4f4fb'; rr(c, x + 6, y + 6, w - 12, h - 12, 8); c.fill();
      c.fillStyle = '#7fa8e8'; if (hor) rr(c, x + w*.35, y + 7, w*.62, h - 14, 8); else rr(c, x + 7, y + h*.38, w - 14, h*.58, 8); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; if (hor) { c.beginPath(); c.moveTo(x + w*.35, y + 9); c.lineTo(x + w*.35, y + h - 9); c.stroke(); } else { c.beginPath(); c.moveTo(x + 9, y + h*.38); c.lineTo(x + w - 9, y + h*.38); c.stroke(); }
      c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; if (hor) { rr(c, x + 10, y + 10, 22, h/2 - 14, 6); c.fill(); c.stroke(); rr(c, x + 10, y + h/2 + 4, 22, h/2 - 14, 6); c.fill(); c.stroke(); } else { rr(c, x + 10, y + 10, w/2 - 14, 22, 6); c.fill(); c.stroke(); rr(c, x + w/2 + 4, y + 10, w/2 - 14, 22, 6); c.fill(); c.stroke(); } break; }
    case 'wardrobe': { soft(c, 12, 6); c.fillStyle = lin(c, x, y, x, y + h, [[0, '#8a5a34'], [1, '#5a3418']]); rr(c, x + 1, y + 1, w - 2, h - 2, 3); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.beginPath(); if (hor) { c.moveTo(cx, y + 3); c.lineTo(cx, y + h - 3); } else { c.moveTo(x + 3, cy); c.lineTo(x + w - 3, cy); } c.stroke(); c.fillStyle = '#e8c84a'; c.beginPath(); if (hor) { c.arc(cx - 4, cy, 2.5, 0, 7); c.arc(cx + 4, cy, 2.5, 0, 7); } else { c.arc(cx, cy - 4, 2.5, 0, 7); c.arc(cx, cy + 4, 2.5, 0, 7); } c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + 1, y + 1, w - 2, 3); break; }
    case 'nightstand': wood('#b9783e', '#7a4a22', 5, 5); c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(cx, cy, 8, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.stroke(); break;
    case 'dresser': wood('#c48a50', '#8a5a2a', 5, 3); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; for (let i = 1; i < (hor ? f.w*2 : f.h*2); i++) { c.beginPath(); if (hor) { c.moveTo(x + i*TILE/2, y + 6); c.lineTo(x + i*TILE/2, y + h - 6); } else { c.moveTo(x + 6, y + i*TILE/2); c.lineTo(x + w - 6, y + i*TILE/2); } c.stroke(); } break;
    case 'desk': { chair(cx, y + h + 8 + (hor ? 0 : 0), Math.PI); wood('#c79a64', '#8a6234', 5, 3); c.fillStyle = '#15191f'; rr(c, cx - 11, y + 7, 22, 15, 2); c.fill(); c.fillStyle = lin(c, cx - 9, y + 8, cx + 9, y + 20, [[0, '#7fe8ff'], [1, '#2a78c8']]); rr(c, cx - 9, y + 9, 18, 10, 1); c.fill(); c.fillStyle = '#cfd4de'; rr(c, cx - 10, y + 24, 20, 6, 2); c.fill(); break; }
    case 'cabinet': { soft(c, 10, 5); c.fillStyle = lin(c, x, y, x + w, y, [[0, '#c8ced8'], [1, '#8a92a2']]); rr(c, x + 3, y + 3, w - 6, h - 6, 3); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#556'; for (let i = 0; i < 3; i++) c.fillRect(x + 9, y + 8 + i*9, w - 18, 2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x + 4, y + 4, w - 8, 3); break; }
    case 'copier': soft(c); c.fillStyle = '#dde2ea'; rr(c, x + 3, y + 4, w - 6, h - 8, 5); c.fill(); noSoft(c); c.fillStyle = '#3a4252'; rr(c, x + 7, y + 8, w - 14, 12, 2); c.fill(); c.fillStyle = '#7fe8ff'; c.fillRect(x + 10, y + 10, 8, 3); c.fillStyle = '#fff'; c.fillRect(x + w - 16, y + 24, 9, 6); break;
    case 'cooler': soft(c, 6, 3); c.fillStyle = '#e8eef5'; rr(c, x + 8, y + 8, w - 16, h - 16, 6); c.fill(); noSoft(c); c.fillStyle = '#6fd0ff'; c.beginPath(); c.arc(cx, cy - 2, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(cx - 3, cy - 5, 3, 0, 7); c.fill(); break;
    case 'counter': { soft(c, 8, 4); c.fillStyle = lin(c, x, y, x, y + h, [[0, '#f2f0ea'], [1, '#b8b4a8']]); rr(c, x + 1, y + 2, w - 2, h - 4, 3); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(80,60,40,.35)'; c.fillRect(x + 3, y + h - 8, w - 6, 5);
      if (th.id === 'cuisine') { const sx = x + (f.w > 1 ? TILE*(f.w - 1) : 0) + 8; c.fillStyle = '#c8d0da'; rr(c, sx, y + 8, TILE - 16, h - 18, 5); c.fill(); c.strokeStyle = '#7a8494'; c.stroke(); c.fillStyle = '#9aa6b6'; c.beginPath(); c.arc(sx + (TILE - 16)/2, y + 5, 3, 0, 7); c.fill(); }
      else if (th.id === 'banque' || th.id === 'bijou') { c.fillStyle = 'rgba(160,220,255,.35)'; rr(c, x + 6, y + 6, w - 12, 8, 3); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); } break; }
    case 'fridge': soft(c, 10, 5); c.fillStyle = lin(c, x, y, x + w, y + h, [[0, '#fafcff'], [1, '#b8c4d4']]); rr(c, x + 3, y + 3, w - 6, h - 6, 5); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#8a94a4'; c.fillRect(x + 7, y + 8, 3, h - 16); c.fillStyle = '#e04a4a'; c.fillRect(x + 16, y + 10, 6, 6); break;
    case 'stove': soft(c, 8, 4); c.fillStyle = lin(c, x, y, x, y + h, [[0, '#3a3a46'], [1, '#14141a']]); rr(c, x + 2, y + 3, w - 4, h - 6, 4); c.fill(); noSoft(c); for (const [ox, oy] of [[11, 12], [27, 12], [11, 28], [27, 28]]) { c.strokeStyle = '#8a8a9a'; c.lineWidth = 2; c.beginPath(); c.arc(x + ox, y + oy, 6, 0, 7); c.stroke(); c.beginPath(); c.arc(x + ox, y + oy, 2.5, 0, 7); c.stroke(); } break;
    case 'island': wood('#e9e2d2', '#b8b0a0', 6, 3); c.fillStyle = '#8a6a3a'; c.fillRect(x + 6, y + h - 9, w - 12, 5); c.fillStyle = '#e88a3a'; c.beginPath(); c.arc(x + 16, cy - 2, 6, 0, 7); c.fill(); c.fillStyle = '#7ad04a'; c.beginPath(); c.arc(x + 30, cy - 2, 5, 0, 7); c.fill(); break;
    case 'readtable': wood('#a8683a', '#6a3a1a', 6, 4); c.fillStyle = '#fff'; rr(c, x + 12, cy - 9, 18, 16, 2); c.fill(); c.strokeStyle = '#999'; c.beginPath(); c.moveTo(x + 21, cy - 9); c.lineTo(x + 21, cy + 7); c.stroke(); c.fillStyle = '#1f9a55'; c.beginPath(); c.arc(x + w - 18, cy, 8, 0, 7); c.fill(); c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(x + w - 18, cy, 4, 0, 7); c.fill(); chair(x + 14, y + h + 7, Math.PI); break;
    case 'globe': soft(c, 8, 4); c.fillStyle = '#7a4a22'; c.beginPath(); c.arc(cx, cy + 2, 12, 0, 7); c.fill(); noSoft(c); c.fillStyle = lin(c, cx - 11, cy - 11, cx + 9, cy + 9, [[0, '#6fc0ff'], [1, '#1f5ab8']]); c.beginPath(); c.arc(cx, cy - 1, 11, 0, 7); c.fill(); c.fillStyle = '#4ac870'; c.beginPath(); c.ellipse(cx - 3, cy - 3, 5, 3, .5, 0, 7); c.ellipse(cx + 4, cy + 3, 3, 4, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(cx - 4, cy - 5, 3, 0, 7); c.fill(); break;
    case 'case': soft(c, 10, 5); c.fillStyle = 'rgba(190,235,255,.55)'; rr(c, x + 3, y + 4, w - 6, h - 8, 5); c.fill(); noSoft(c); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#14202a'; rr(c, x + 8, y + 10, w - 16, h - 20, 3); c.fill(); for (let i = 0; i < f.w*2; i++) { c.fillStyle = ['#ff4a6a', '#4ad0ff', '#ffd34a', '#a06aff'][i % 4]; c.beginPath(); c.arc(x + 14 + i*(w - 28)/Math.max(1, f.w*2 - 1), cy, 3.5, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, x + 8, y + 6, w - 16, 3, 1); c.fill(); break;
    case 'pillar': soft(c, 12, 6); c.fillStyle = lin(c, cx - 17, cy - 17, cx + 17, cy + 17, [[0, '#ffffff'], [1, '#aab0c0']]); c.beginPath(); c.arc(cx, cy, 17, 0, 7); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; c.stroke(); c.strokeStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(cx, cy, 11, 0, 7); c.stroke(); break;
    case 'pedestal': soft(c, 10, 5); c.fillStyle = lin(c, x, y, x + w, y + h, [[0, '#f6f6fb'], [1, '#b0b4c4']]); rr(c, x + 5, y + 5, w - 10, h - 10, 4); c.fill(); noSoft(c); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#c8a24a'; c.beginPath(); c.arc(cx, cy, 8, 0, 7); c.fill(); c.fillStyle = '#fff6'; c.beginPath(); c.arc(cx - 2, cy - 2, 3, 0, 7); c.fill(); break;
    case 'bench': wood('#9a6a3a', '#5a3a1a', 4, 6); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + 8, y + 6 + i*(h - 12)/4); c.lineTo(x + w - 8, y + 6 + i*(h - 12)/4); c.stroke(); } break;
    case 'crate': wood('#c98f4a', '#8a5a22', 3, 4); c.strokeStyle = '#6a4210'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + w - 6, y + h - 6); c.moveTo(x + w - 6, y + 6); c.lineTo(x + 6, y + h - 6); c.stroke(); break;
    case 'safe': { soft(c, 8, 4); c.fillStyle = lin(c, x, y, x + w, y + h, [[0, '#a9afc0'], [1, '#4a5062']]); rr(c, x + 3, y + 3, w - 6, h - 6, 5); c.fill(); noSoft(c); c.strokeStyle = '#1b1f2a'; c.lineWidth = 2; c.stroke(); const g = c.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11); g.addColorStop(0, '#fff2a0'); g.addColorStop(1, '#c8962a'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 10, 0, 7); c.fill(); c.strokeStyle = '#5a420e'; c.lineWidth = 1.5; c.stroke(); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + 6, cy - 5); c.stroke(); c.fillStyle = '#e03a3a'; c.beginPath(); c.arc(x + w - 9, y + 9, 2.2, 0, 7); c.fill(); break; }
    default: wood();
  }
  c.restore();
}

// ---------- Fond pré-rendu (sol + murs + meubles + lumières) ----------
export function bakeRoom(room, S = 2) {
  const cv = document.createElement('canvas'); cv.width = PW*S; cv.height = PH*S; const c = cv.getContext('2d'); c.scale(S, S); const rnd = prng(room.seed || 1), th = room.theme;
  floor(c, th, rnd); rug(c, th, room); walls(c, th, room, rnd);
  for (const f of room.furniture) furn(c, f, th);
  // porte
  const d = room.door, X = d.x*TILE, Y = d.y*TILE; c.fillStyle = lin(c, X, Y, X, Y + TILE, [[0, '#35d98a'], [1, '#1c9a5a']]); c.fillRect(X, Y, TILE, TILE); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('SORTIE', X + TILE/2, Y + 25); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X - 1, Y, 2, TILE); c.fillRect(X + TILE - 1, Y, 2, TILE);
  // éclairage statique : obscurité douce + halos des lampes
  const light = document.createElement('canvas'); light.width = PW; light.height = PH; const l = light.getContext('2d'); l.fillStyle = 'rgba(6,4,28,.52)'; l.fillRect(0, 0, PW, PH); l.globalCompositeOperation = 'destination-out';
  const spots = [[4, 3, 210], [10, 3, 230], [16, 3, 210], [4, 8.5, 210], [10, 8.5, 240], [16, 8.5, 210]]; for (const f of room.furniture) if (f.kind === 'lamp' || f.kind === 'nightstand' || f.kind === 'readtable') spots.push([f.x + f.w/2, f.y + f.h/2, 130]);
  for (const [sx, sy, r] of spots) { const g = l.createRadialGradient(sx*TILE, sy*TILE, 10, sx*TILE, sy*TILE, r); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.6, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = g; l.fillRect(sx*TILE - r, sy*TILE - r, r*2, r*2); }
  room._bake = cv; room._light = light; return cv;
}

// ---------- Personnages ----------
const rainbow = (t, i = 0) => `hsl(${(t*120 + i*40) % 360} 85% 55%)`;
export function drawPerson(c, x, y, ang, o) {
  const t = o.t || 0, sw = Math.sin(o.walk || 0)*3.4, dark = '#0008';
  c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(1, 3, 14, 11, 0, 0, 7); c.fill(); c.rotate(ang); c.lineJoin = 'round';
  // sac à dos / butin
  if (o.bagSlots != null) { const r = 5 + Math.min(9, o.bagSlots*1.5); c.fillStyle = o.bagSlots ? '#d8a03a' : (o.guard ? '#1a2a5a' : '#2a2a34'); c.strokeStyle = dark; c.lineWidth = 1; c.beginPath(); c.ellipse(-8, 0, r*.7, r, 0, 0, 7); c.fill(); c.stroke(); if (o.bagSlots) { c.fillStyle = '#fff5'; c.beginPath(); c.ellipse(-9, -2, r*.3, r*.4, 0, 0, 7); c.fill(); c.fillStyle = '#a8701a'; c.fillRect(-8 - r*.7, -1, 4, 2); } }
  // pieds
  c.fillStyle = '#17171f'; c.beginPath(); c.ellipse(-1 + sw, -4.5, 5.5, 3.2, 0, 0, 7); c.ellipse(-1 - sw, 4.5, 5.5, 3.2, 0, 0, 7); c.fill();
  // bras + gants
  const body = o.body; c.strokeStyle = dark; c.lineWidth = 1;
  for (const s of [-1, 1]) { const hx = 6 + (s > 0 ? sw : -sw)*.8; c.strokeStyle = body; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, s*8); c.lineTo(hx, s*11.5); c.stroke(); c.fillStyle = o.glove; c.strokeStyle = dark; c.lineWidth = 1; c.beginPath(); c.arc(hx + 1, s*11.8, 3.9, 0, 7); c.fill(); c.stroke(); }
  // torse
  c.fillStyle = lin(c, 0, -12, 0, 12, [[0, shadeC(body, .25)], [.5, body], [1, shadeC(body, -.3)]]); c.strokeStyle = dark; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, 0, 7.8, 12.2, 0, 0, 7); c.fill(); c.stroke();
  if (o.stripe) { c.save(); c.beginPath(); c.ellipse(0, 0, 7.8, 12.2, 0, 0, 7); c.clip(); c.fillStyle = '#fff'; for (let k = -12; k < 12; k += 6) c.fillRect(-9, k, 18, 2.6); c.restore(); }
  if (o.guard) { c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(-3, -7, 1.8, 0, 7); c.arc(-3, 7, 1.8, 0, 7); c.fill(); }
  // tête
  const skin = o.head || '#f2c59a', hood = o.mask === 'm_cagoule';
  c.fillStyle = hood ? shadeC(body, -.1) : skin; c.beginPath(); c.arc(1.8, 0, 7.8, 0, 7); c.fill(); c.stroke();
  if (o.guard) { c.fillStyle = '#12296a'; c.beginPath(); c.arc(1, 0, 7.8, 0, 7); c.fill(); c.fillStyle = '#0a1a46'; c.beginPath(); c.moveTo(6, -6); c.lineTo(13, -4.5); c.lineTo(13, 4.5); c.lineTo(6, 6); c.fill(); c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(2, 0, 2.2, 0, 7); c.fill(); }
  else { c.fillStyle = o.hair || '#2a1a10'; c.beginPath(); c.arc(0.2, 0, 7.6, Math.PI*.55, Math.PI*1.45); c.lineTo(2, 0); c.fill(); }
  if (o.mask === 'm_domino') { c.fillStyle = '#111'; c.fillRect(3.5, -7, 5, 14); c.fillStyle = '#fff'; c.fillRect(5, -4.5, 1.6, 2); c.fillRect(5, 2.5, 1.6, 2); }
  if (hood) { c.fillStyle = '#e8c9a6'; rr(c, 5.5, -3.4, 4, 6.8, 1); c.fill(); }
  if (o.mask === 'm_loup') { c.fillStyle = '#9a9aac'; c.beginPath(); c.moveTo(0, -7.5); c.lineTo(11, -2.5); c.lineTo(13, 0); c.lineTo(11, 2.5); c.lineTo(0, 7.5); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-1, -6); c.lineTo(-6, -11); c.lineTo(3, -8); c.moveTo(-1, 6); c.lineTo(-6, 11); c.lineTo(3, 8); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(12, 0, 1.7, 0, 7); c.fill(); }
  if (o.mask === 'm_clown') { c.fillStyle = '#ff3a3a'; c.beginPath(); c.arc(9.5, 0, 3.2, 0, 7); c.fill(); c.fillStyle = '#4ad0ff'; c.beginPath(); c.arc(-1, -7, 3.4, 0, 7); c.arc(-1, 7, 3.4, 0, 7); c.fill(); }
  if (o.flash) { const g = c.createRadialGradient(13, 0, 1, 13, 0, 22); g.addColorStop(0, 'rgba(255,250,200,.55)'); g.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(13, 0, 22, 0, 7); c.fill(); }
  c.restore();
}
function shadeC(col, k) { if (col[0] !== '#') return col; const n = parseInt(col.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v*k : (255 - v)*k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
export function drawDog(c, a, t) {
  c.save(); c.translate(a.x, a.y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(1, 4, 15, 9, 0, 0, 7); c.fill(); c.lineJoin = 'round';
  if (a.state === 'sleep') { c.rotate(.5); c.fillStyle = lin(c, -12, -9, 12, 9, [[0, '#c98a4e'], [1, '#8a5a2a']]); c.beginPath(); c.ellipse(0, 0, 13, 9, 0, 0, 7); c.fill(); c.strokeStyle = '#0006'; c.stroke(); c.fillStyle = '#6a3a16'; c.beginPath(); c.arc(9, 3, 5.8, 0, 7); c.fill(); c.beginPath(); c.ellipse(5, 8, 3, 2, 0, 0, 7); c.fill(); c.rotate(-.5); c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('z', 12, -12 - Math.sin(t*3)*2); c.font = 'bold 17px sans-serif'; c.fillText('Z', 22, -22 - Math.sin(t*3 + 1)*2); c.restore(); return; }
  c.rotate(a.ang); const wag = Math.sin(t*16)*.6, step = Math.sin(t*12)*3;
  c.strokeStyle = '#7a4a22'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, 0); c.quadraticCurveTo(-17, wag*8, -21, wag*10); c.stroke();
  c.fillStyle = '#3a2410'; for (const [lx, ly, s] of [[5, -6, 1], [5, 6, -1], [-6, -6, -1], [-6, 6, 1]]) { c.beginPath(); c.ellipse(lx + s*step, ly, 4, 2.4, 0, 0, 7); c.fill(); }
  c.fillStyle = lin(c, -12, -8, 12, 8, [[0, '#d9954f'], [.6, '#a8682c'], [1, '#6a3c16']]); c.beginPath(); c.ellipse(0, 0, 13, 7.5, 0, 0, 7); c.fill(); c.strokeStyle = '#0006'; c.lineWidth = 1; c.stroke();
  c.fillStyle = '#2a1a0c'; c.beginPath(); c.ellipse(-2, 0, 8, 4, 0, 0, 7); c.fill();
  c.fillStyle = '#b9772f'; c.beginPath(); c.arc(12, 0, 6.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#6a3a14'; c.beginPath(); c.ellipse(9, -5.5, 3.6, 2.4, .6, 0, 7); c.ellipse(9, 5.5, 3.6, 2.4, -.6, 0, 7); c.fill(); c.fillStyle = '#e8c89a'; c.beginPath(); c.ellipse(16, 0, 3.4, 2.8, 0, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(18.2, 0, 1.6, 0, 7); c.fill();
  c.restore();
}
function cone(c, room, x, y, ang, range, half, color, edge) {
  c.beginPath(); c.moveTo(x, y); const n = 26; for (let i = 0; i <= n; i++) { const a = ang - half + (2*half)*i/n, d = rayDist(room, x, y, a, range); c.lineTo(x + Math.cos(a)*d, y + Math.sin(a)*d); } c.closePath();
  const g = c.createRadialGradient(x, y, 6, x, y, range); g.addColorStop(0, color[0]); g.addColorStop(1, color[1]); c.fillStyle = g; c.fill(); c.strokeStyle = edge; c.lineWidth = 1.2; c.stroke();
}
export function drawEmoji(c, e, x, y, size) { c.font = `${size}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y); }

// ---------- Scène complète ----------
export function drawScene(c, sim, t, st, W_, H_) {
  const room = sim.room; if (!room._bake) bakeRoom(room); c.setTransform(W_/PW, 0, 0, H_/PH, 0, 0); c.imageSmoothingQuality = 'high';
  c.drawImage(room._bake, 0, 0, PW, PH);
  // butin (halo pulsant)
  for (const l of sim.loot) { if (l.taken) continue; const bob = Math.sin(t*3 + l.x)*1.6, big = l.def.size === 'l' ? 28 : l.def.size === 'm' ? 23 : 18, pulse = .5 + .5*Math.sin(t*4 + l.y);
    const gl = c.createRadialGradient(l.x, l.y, 2, l.x, l.y, 26); gl.addColorStop(0, `rgba(255,228,90,${.55 + .3*pulse})`); gl.addColorStop(1, 'rgba(255,228,90,0)'); c.fillStyle = gl; c.beginPath(); c.arc(l.x, l.y, 26, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(l.x + 2, l.y + big*.55, big*.45, big*.18, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; drawEmoji(c, l.def.emoji, l.x, l.y + bob, big); }
  for (const n of sim.notes) { if (n.taken) continue; c.fillStyle = '#fff'; drawEmoji(c, '🗒️', n.x, n.y + Math.sin(t*3)*1.5, 20); }
  // obscurité + halos
  c.drawImage(room._light, 0, 0, PW, PH);
  // lueur chaude autour du joueur (lampe de poche)
  const p = sim.p, pg = c.createRadialGradient(p.x, p.y, 4, p.x, p.y, 90); pg.addColorStop(0, 'rgba(255,240,200,.2)'); pg.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = pg; c.beginPath(); c.arc(p.x, p.y, 90, 0, 7); c.fill();
  // cônes
  for (const cm of sim.cams) { const off = sim.empT > 0; cone(c, room, cm.x, cm.y, cm.ang, cm.range, cm.half, off ? ['rgba(160,160,160,.12)', 'rgba(160,160,160,.04)'] : cm.susp > .05 ? [`rgba(255,60,60,${.4 + cm.susp*.3})`, 'rgba(255,60,60,.1)'] : ['rgba(255,190,70,.34)', 'rgba(255,190,70,.07)'], off ? '#9996' : '#ff6a4a88'); }
  for (const a of [...sim.guards, ...sim.dogs]) { if (a.state === 'sleep') continue; const ch = a.state === 'chase', al = a.susp > .1; cone(c, room, a.x, a.y, a.vang ?? a.ang, a.range, a.half, ch ? ['rgba(255,50,50,.5)', 'rgba(255,50,50,.12)'] : al ? ['rgba(255,150,40,.46)', 'rgba(255,150,40,.1)'] : ['rgba(255,240,110,.38)', 'rgba(255,240,110,.07)'], ch ? '#ff3a3a99' : '#ffe86a88'); }
  // caméras
  for (const cm of sim.cams) { c.save(); c.translate(cm.x, cm.y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(1, 3, 10, 0, 7); c.fill(); c.fillStyle = lin(c, -9, -9, 9, 9, [[0, '#5a5e72'], [1, '#22242e']]); c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.strokeStyle = '#000a'; c.stroke(); c.rotate(cm.ang); c.fillStyle = '#1a1c24'; rr(c, 0, -5.5, 15, 11, 3); c.fill(); c.fillStyle = sim.empT > 0 ? '#666' : '#a8d8ff'; c.beginPath(); c.arc(14, 0, 3, 0, 7); c.fill(); c.restore(); c.fillStyle = sim.empT > 0 ? '#555' : (Math.sin(t*6) > 0 ? '#ff3030' : '#601010'); c.beginPath(); c.arc(cm.x, cm.y - 11, 2.2, 0, 7); c.fill(); }
  for (const d of sim.dogs) drawDog(c, d, t);
  for (const g of sim.guards) drawPerson(c, g.x, g.y, g.ang, {body:'#2f6fe0', glove:'#f2f2f2', guard:true, walk:g.state === 'patrol' || g.state === 'chase' || g.state === 'investigate' ? t*8 : 0, t, flash:true, bagSlots:0});
  for (const a of [...sim.guards, ...sim.dogs]) { if (a.state === 'sleep') continue; const sym = a.state === 'chase' ? '!' : (a.state === 'alert' || a.state === 'investigate' || a.susp > .1) ? '?' : '';
    if (sym) { c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = sym === '!' ? '#ff3a3a' : '#ffb020'; c.strokeStyle = '#000'; c.lineWidth = 3.5; c.strokeText(sym, a.x, a.y - 22); c.fillText(sym, a.x, a.y - 22); }
    if (a.susp > .02 && a.state !== 'chase') { c.fillStyle = '#000a'; rr(c, a.x - 13, a.y - 19, 26, 5, 2); c.fill(); c.fillStyle = a.susp > .6 ? '#ff4a4a' : '#ffc84a'; rr(c, a.x - 12, a.y - 18, 24*a.susp, 3, 1.5); c.fill(); } }
  // joueur
  for (const n of sim.noises) { c.strokeStyle = `rgba(255,255,255,${.55*(1 - n.t/.8)})`; c.lineWidth = 2; c.beginPath(); c.arc(n.x, n.y, Math.min(n.r, 14 + n.t/.8*n.r), 0, 7); c.stroke(); }
  const e = st.equipped, sk = SKIN_BY[e.tenue], gl = SKIN_BY[e.gants];
  drawPerson(c, p.x, p.y, p.ang, {body:sk.c === 'rainbow' ? rainbow(t) : sk.c === 'stripe' ? '#262633' : sk.c, stripe:sk.c === 'stripe', glove:gl.c === 'rainbow' ? rainbow(t, 1) : gl.c, mask:e.masque, walk:p.moving ? p.walk : 0, t, bagSlots:sim.slotsUsed()});
  if (sim.grab.target && sim.grab.prog > 0) { c.strokeStyle = '#0009'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, p.y - 28, 12, 0, 7); c.stroke(); c.strokeStyle = '#ffd34a'; c.beginPath(); c.arc(p.x, p.y - 28, 12, -Math.PI/2, -Math.PI/2 + Math.PI*2*Math.min(1, sim.grab.prog)); c.stroke(); }
  if (sim.prompt && !sim.grab.target) { const pr = sim.prompt, lab = pr.kind === 'door' ? '🚪 Sortir' : pr.kind === 'safe' ? '🔐 Ouvrir' : pr.kind === 'note' ? '🗒️ Lire' : `${pr.o.def.emoji} +${pr.o.value} €`; c.font = `bold 13px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3.5; c.strokeText(lab, pr.x, pr.y - 26); c.fillText(lab, pr.x, pr.y - 26); }
  if (sim.msgT > 0) { c.font = `bold 19px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.globalAlpha = Math.min(1, sim.msgT); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeText(sim.msg, PW/2, 74); c.fillText(sim.msg, PW/2, 74); c.globalAlpha = 1; }
  if (sim.alarm.on) { c.fillStyle = `rgba(255,30,30,${.07 + .07*Math.sin(t*8)})`; c.fillRect(0, 0, PW, PH); }
  const vg = c.createRadialGradient(PW/2, PH/2, PH*.45, PW/2, PH/2, PW*.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, PW, PH);
}
