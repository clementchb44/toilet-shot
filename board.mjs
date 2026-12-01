
import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY } from './config.mjs';

export const enabled = () => !!(URL_ && KEY);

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

  if (!enabled() || !name || !(score > 0)) {
    console.error('Score non envoyé : configuration ou données invalides');
    return false;
  }

  try {
    const r = await fetch(URL_ + '/rest/v1/scores', {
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
      const body = await r.text();

      console.error('ERREUR SUPABASE ENVOI SCORE :', {
        status: r.status,
        message: body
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

// CLASSEMENT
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

// RÉCUPÉRATION DES MEILLEURS SCORES
export async function topScores(n = 20) {
  if (!enabled()) {
    console.error('Supabase désactivé : URL ou KEY manquante');
    throw new Error('Configuration Supabase manquante');
  }

  const url =
    URL_ +
    '/rest/v1/scores?select=name,score,wave&order=score.desc&limit=200';

  try {
    console.log('Chargement du classement Supabase...');

    const r = await fetch(url, {
      method: 'GET',
      headers: H()
    });

    const body = await r.text();

    if (!r.ok) {
      console.error('ERREUR SUPABASE CLASSEMENT :', {
        status: r.status,
        message: body,
        url
      });

      throw new Error(body);
    }

    const rows = JSON.parse(body);

    console.log('Classement récupéré :', rows);

    return bestPerName(rows, n);

  } catch (error) {
    console.error('ERREUR CHARGEMENT CLASSEMENT :', error);
    throw error;
  }
}
