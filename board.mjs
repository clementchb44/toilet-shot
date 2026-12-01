
import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY } from './config.mjs';

const BASE_URL = URL_
  .replace(/\/+rest\/v1\/?$/, '')
  .replace(/\/+$/, '');

export const enabled = () => !!(BASE_URL && KEY);

const H = () => ({
  apikey: KEY,
  Authorization: 'Bearer ' + KEY,
  'Content-Type': 'application/json'
});

export const cleanName = n =>
  String(n || '')
    .replace(/[<>&"']/g, '')
    .trim()
    .slice(0, 12);

// ENVOI DU SCORE
export async function submitScore(name, score, wave) {
  name = cleanName(name);

  if (!enabled() || !name || !(score > 0)) return false;

  try {
    const r = await fetch(BASE_URL + '/rest/v1/scores', {
      method: 'POST',
      headers: {
        ...H(),
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        name,
        score: Math.floor(score),
        wave: Math.floor(wave)
      })
    });

    if (!r.ok) {
      console.error('ERREUR SUPABASE ENVOI SCORE :', {
        status: r.status,
        message: await r.text()
      });
      return false;
    }

    console.log('Score envoyé avec succès !');
    return true;

  } catch (error) {
    console.error('ERREUR RÉSEAU ENVOI SCORE :', error);
    return false;
  }
}

// ÉLIMINATION DES DOUBLONS
export function bestPerName(rows, n = 20) {
  const seen = new Set();
  const out = [];

  for (const r of rows) {
    const k = r.name.toLowerCase();

    if (seen.has(k)) continue;

    seen.add(k);
    out.push(r);

    if (out.length >= n) break;
  }

  return out;
}

// CHARGEMENT DU CLASSEMENT
export async function topScores(n = 20) {
  if (!enabled()) {
    throw new Error('Configuration Supabase manquante');
  }

  const url = BASE_URL +
    '/rest/v1/scores?select=name,score,wave&order=score.desc&limit=200';

  try {
    console.log('URL Supabase utilisée :', url);

    const r = await fetch(url, {
      method: 'GET',
      headers: H()
    });

    const body = await r.text();

    if (!r.ok) {
      console.error('ERREUR SUPABASE CLASSEMENT :', {
        status: r.status,
        message: body
      });

      throw new Error(body);
    }

    const rows = JSON.parse(body);

    console.log('Scores récupérés :', rows);

    return bestPerName(rows, n);

  } catch (error) {
    console.error('ERREUR CHARGEMENT CLASSEMENT :', error);
    throw error;
  }
}

