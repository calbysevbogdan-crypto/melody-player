const AUDIUS = 'https://api.audius.co';
const UA = 'Mozilla/5.0';

function map(t) {
  const art = t.artwork || {};
  const cover = art['480x480'] || art['1000x1000'] || art['150x150'] || null;
  const artist = t.user ? t.user.name : 'Unknown';
  return {
    id: `au_${t.id}`,
    title: t.title,
    artist,
    album: '',
    duration: t.duration || 0,
    cover,
    url: `${AUDIUS}/v1/tracks/${t.id}/stream?app_name=melody`,
    source: 'audius',
    liked: false,
    genre: t.genre
  };
}

async function get(path) {
  const r = await fetch(`${AUDIUS}${path}`, { headers: { 'User-Agent': UA } });
  const data = await r.json();
  return (data.data || []).map(map);
}

export function trending() { return get('/v1/tracks/trending?limit=40&app_name=melody'); }
export function search(q) { return get(`/v1/tracks/search?query=${encodeURIComponent(q)}&limit=25&app_name=melody`); }
export function byGenre(g) { return get(`/v1/tracks/search?genre=${encodeURIComponent(g)}&limit=40&app_name=melody`); }

export function byArtist(name) { return get(`/v1/tracks/search?query=${encodeURIComponent(name)}&limit=50&app_name=melody`); }
export const GENRES = ['Electronic', 'Hip-Hop/Rap', 'Pop', 'Rock', 'Alternative', 'House', 'Country', 'Dance', 'Jazz', 'Metal', 'Classical', 'Reggae', 'Funk'];
