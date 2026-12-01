import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY } from './config.mjs';
export const enabled = () => !!(URL_ && KEY);
const H = () => ({ apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' });
export const cleanName = n => String(n || '').replace(/[<>&"']/g, '').trim().slice(0, 12);
export async function submitScore(name, score, wave) {
  name = cleanName(name); if (!enabled() || !name || !(score > 0)) return false;
  const r = await fetch(URL_ + '/rest/v1/scores', { method: 'POST', headers: { ...H(), Prefer: 'return=minimal' }, body: JSON.stringify({ name, score: Math.floor(score), wave: Math.floor(wave) }) });
  return r.ok;
}
export function bestPerName(rows, n = 20) { const seen = new Set(), out = []; for (const r of rows) { const k = r.name.toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(r); if (out.length >= n) break; } return out; }
export async function topScores(n = 20) {
  const r = await fetch(URL_ + '/rest/v1/scores?select=name,score,wave&order=score.desc&limit=200', { headers: H() }); if (!r.ok) throw Error('Classement indisponible'); return bestPerName(await r.json(), n);
}
