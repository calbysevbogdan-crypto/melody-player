import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { parseFile } from 'music-metadata';
import { readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync } from 'fs';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;
const UPLOADS = join(__dirname, 'uploads');
const DATA_FILE = join(__dirname, 'data', 'tracks.json');
const PLAYLISTS_FILE = join(__dirname, 'data', 'playlists.json');

mkdirSync(UPLOADS, { recursive: true });
mkdirSync(join(__dirname, 'data'), { recursive: true });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS));

function loadJSON(file, fallback) {
  if (!existsSync(file)) return fallback;
  try { return JSON.parse(readFileSync(file, 'utf-8')); } catch { return fallback; }
}
function saveJSON(file, data) { writeFileSync(file, JSON.stringify(data, null, 2)); }

let tracks = loadJSON(DATA_FILE, []);
let playlists = loadJSON(PLAYLISTS_FILE, [{ id: 'favorites', name: 'Избранное', trackIds: [] }]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename: (req, file, cb) => {
    const ext = extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

app.get('/api/tracks', (req, res) => res.json(tracks));

app.get('/api/tracks/:id', (req, res) => {
  const t = tracks.find(x => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'not found' });
  res.json(t);
});

app.post('/api/tracks', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  let meta = { title: req.file.originalname, artist: 'Неизвестный исполнитель', album: '', duration: 0, cover: null };
  try {
    const m = await parseFile(req.file.path);
    meta.title = m.common.title || meta.title;
    meta.artist = m.common.artist || m.common.albumartist || meta.artist;
    meta.album = m.common.album || '';
    meta.duration = m.format.duration || 0;
    if (m.common.picture && m.common.picture.length) {
      const pic = m.common.picture[0];
      const b64 = Buffer.from(pic.data).toString('base64');
      meta.cover = `data:${pic.format};base64,${b64}`;
    }
  } catch (e) { /* ignore */ }
  const track = {
    id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    duration: meta.duration,
    cover: meta.cover,
    filename: req.file.filename,
    url: `/uploads/${req.file.filename}`,
    addedAt: Date.now(),
    liked: false
  };
  tracks.unshift(track);
  saveJSON(DATA_FILE, tracks);
  res.json(track);
});

app.delete('/api/tracks/:id', (req, res) => {
  const idx = tracks.findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  const t = tracks[idx];
  try { unlinkSync(join(UPLOADS, t.filename)); } catch {}
  tracks.splice(idx, 1);
  playlists.forEach(p => { p.trackIds = p.trackIds.filter(x => x !== req.params.id); });
  saveJSON(DATA_FILE, tracks);
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json({ ok: true });
});

app.patch('/api/tracks/:id', (req, res) => {
  const t = tracks.find(x => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'not found' });
  if (typeof req.body.liked === 'boolean') t.liked = req.body.liked;
  if (req.body.title) t.title = req.body.title;
  if (req.body.artist) t.artist = req.body.artist;
  saveJSON(DATA_FILE, tracks);
  if (req.body.liked === true && !playlists.find(p => p.id === 'favorites').trackIds.includes(t.id)) {
    playlists.find(p => p.id === 'favorites').trackIds.unshift(t.id);
  }
  if (req.body.liked === false) {
    const fav = playlists.find(p => p.id === 'favorites');
    fav.trackIds = fav.trackIds.filter(x => x !== t.id);
  }
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json(t);
});

app.get('/api/playlists', (req, res) => {
  const enriched = playlists.map(p => ({
    ...p,
    tracks: p.trackIds.map(id => tracks.find(t => t.id === id)).filter(Boolean)
  }));
  res.json(enriched);
});

app.post('/api/playlists', (req, res) => {
  const pl = { id: `pl_${Date.now()}`, name: req.body.name || 'Новый плейлист', trackIds: [] };
  playlists.push(pl);
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json(pl);
});

app.post('/api/playlists/:id/tracks', (req, res) => {
  const pl = playlists.find(p => p.id === req.params.id);
  if (!pl) return res.status(404).json({ error: 'not found' });
  const { trackId } = req.body;
  if (!pl.trackIds.includes(trackId)) pl.trackIds.push(trackId);
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json(pl);
});

app.delete('/api/playlists/:id/tracks/:trackId', (req, res) => {
  const pl = playlists.find(p => p.id === req.params.id);
  if (!pl) return res.status(404).json({ error: 'not found' });
  pl.trackIds = pl.trackIds.filter(x => x !== req.params.trackId);
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json(pl);
});

app.delete('/api/playlists/:id', (req, res) => {
  if (req.params.id === 'favorites') return res.status(400).json({ error: 'cannot delete favorites' });
  playlists = playlists.filter(p => p.id !== req.params.id);
  saveJSON(PLAYLISTS_FILE, playlists);
  res.json({ ok: true });
});

// Add at end before app.listen, but insert routes. We'll add after playlists routes.

const AUDIUS = 'https://api.audius.co';
const AUDIUS_UA = 'Mozilla/5.0';

function audiusHeaders() { return { 'User-Agent': AUDIUS_UA }; }

function mapAudius(t) {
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

app.get('/api/world/trending', async (req, res) => {
  try {
    const r = await fetch(`${AUDIUS}/v1/tracks/trending?limit=40&app_name=melody`, { headers: audiusHeaders() });
    const data = await r.json();
    res.json((data.data || []).map(mapAudius));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/world/search', async (req, res) => {
  const q = req.query.q || '';
  if (!q) return res.json([]);
  try {
    const r = await fetch(`${AUDIUS}/v1/tracks/search?query=${encodeURIComponent(q)}&limit=25&app_name=melody`, { headers: audiusHeaders() });
    const data = await r.json();
    res.json((data.data || []).map(mapAudius));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

const AUDIUS_GENRES = ['Electronic', 'Hip-Hop/Rap', 'Pop', 'Rock', 'Alternative', 'House', 'Country', 'Dance', 'Jazz', 'Metal', 'Classical', 'Reggae', 'Funk'];
app.get('/api/world/genres', (req, res) => res.json(AUDIUS_GENRES));

app.get('/api/world/genre/:name', async (req, res) => {
  try {
    const name = decodeURIComponent(req.params.name);
    const r = await fetch(`${AUDIUS}/v1/tracks/search?genre=${encodeURIComponent(name)}&limit=40&app_name=melody`, { headers: audiusHeaders() });
    const data = await r.json();
    res.json((data.data || []).map(mapAudius));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Deezer proxy (mainstream previews)
app.get('/api/deezer/search', async (req, res) => {
  const q = req.query.q || '';
  if (!q) return res.json([]);
  try {
    const r = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=25`);
    const data = await r.json();
    const tracks = (data.data || []).map(t => ({
      id: `dz_${t.id}`,
      title: t.title,
      artist: t.artist ? t.artist.name : 'Unknown',
      album: t.album ? t.album.title : '',
      duration: t.duration || 0,
      cover: t.album ? t.album.cover_medium : null,
      url: t.preview,
      source: 'deezer',
      liked: false
    })).filter(t => t.url);
    res.json(tracks);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/deezer/charts', async (req, res) => {
  try {
    const r = await fetch('https://api.deezer.com/chart/0/tracks?limit=40');
    const data = await r.json();
    const tracks = (data.data || []).map(t => ({
      id: `dz_${t.id}`,
      title: t.title,
      artist: t.artist ? t.artist.name : 'Unknown',
      album: t.album ? t.album.title : '',
      duration: t.duration || 0,
      cover: t.album ? t.album.cover_medium : null,
      url: t.preview,
      source: 'deezer',
      liked: false
    })).filter(t => t.url);
    res.json(tracks);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Jamendo proxy (CC-licensed full tracks)
const JAMENDO_CLIENT_ID = 'fc185d27';
app.get('/api/jamendo/search', async (req, res) => {
  const q = req.query.q || '';
  if (!q) return res.json([]);
  try {
    const r = await fetch(`https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_CLIENT_ID}&format=json&limit=25&search=${encodeURIComponent(q)}&audioformat=mp32&imagesize=200`);
    const data = await r.json();
    const tracks = (data.results || []).map(t => ({
      id: `jm_${t.id}`,
      title: t.name,
      artist: t.artist_name,
      album: t.album_name || '',
      duration: t.duration || 0,
      cover: t.image || t.album_image || null,
      url: t.audio,
      source: 'jamendo',
      liked: false
    })).filter(t => t.url);
    res.json(tracks);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/jamendo/charts', async (req, res) => {
  try {
    const r = await fetch(`https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_CLIENT_ID}&format=json&limit=40&order=popularity_total&audioformat=mp32&imagesize=200`);
    const data = await r.json();
    const tracks = (data.results || []).map(t => ({
      id: `jm_${t.id}`,
      title: t.name,
      artist: t.artist_name,
      album: t.album_name || '',
      duration: t.duration || 0,
      cover: t.image || t.album_image || null,
      url: t.audio,
      source: 'jamendo',
      liked: false
    })).filter(t => t.url);
    res.json(tracks);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Free To Use proxy (royalty-free, no API key)
function mapFreeToUse(t) {
  const artist = (t.artists && t.artists.length && t.artists[0][1]) ? t.artists[0][1].name : 'Unknown';
  const cover = t.thumbnails ? (t.thumbnails.lg || t.thumbnails.md || t.thumbnails.sm) : null;
  return {
    id: `ftu_${t.id}`,
    title: t.title,
    artist,
    album: t.genre || '',
    duration: t.duration || 0,
    cover,
    url: t.files && t.files.mp3 ? t.files.mp3 : null,
    source: 'freetouse',
    liked: false
  };
}
app.get('/api/freetouse/search', async (req, res) => {
  const q = req.query.q || '';
  if (!q) return res.json([]);
  try {
    const r = await fetch(`http://api.freetouse.com/v3/music/tracks/search?q=${encodeURIComponent(q)}&limit=25`);
    const data = await r.json();
    res.json((data.data || []).map(mapFreeToUse).filter(t => t.url));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/freetouse/charts', async (req, res) => {
  try {
    const r = await fetch('http://api.freetouse.com/v3/music/tracks/all?limit=40');
    const data = await r.json();
    res.json((data.data || []).map(mapFreeToUse).filter(t => t.url));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// MusicBrainz integration (free, no key) - Russian artists metadata
app.get('/api/musicbrainz/artists', async (req, res) => {
  const q = req.query.q || '';
  const country = req.query.country || 'RU';
  try {
    const url = `https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(q ? q + ' AND country:' + country : 'country:' + country)}&fmt=json&limit=30`;
    const r = await fetch(url, { headers: { 'User-Agent': 'MelodyPlayer/1.0 (melody@example.com)' } });
    const data = await r.json();
    const artists = (data.artists || []).map(a => ({
      id: a.id,
      name: a.name,
      country: a.country,
      type: a.type,
      tags: (a.tags || []).map(t => t.name),
      score: a.score
    }));
    res.json(artists);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Russian music search across all sources
const RUSSIAN_ARTISTS = [
  'Poshlaya Molly', 'Oxxxymiron', 'Scriptonite', 'Basta', 'Morgenstern', 'Monetochka',
  'Klava Koka', 'ATL', 'Pharaoh', 'Face', 'Husky', 'Noggano', 'Grechka', 'Egor Kreed',
  'Timati', 'Jah Khalib', 'Miyagi', 'Endshpil', 'Slava KPSS', 'Gone.Fludd', 'Big Baby Tape',
  'Mayot', 'Morgenshtern', 'LSP', 'IC3PEAK', 'Little Big', 'Rammstein', 't.A.T.u'
];

app.get('/api/russian/tracks', async (req, res) => {
  const results = [];
  const seen = new Set();
  // Search Audius
  for (const artist of RUSSIAN_ARTISTS) {
    try {
      const r = await fetch(`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(artist)}&limit=5&app_name=melody`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const data = await r.json();
      for (const t of (data.data || [])) {
        const id = `au_${t.id}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const art = t.artwork || {};
        results.push({
          id, title: t.title, artist: t.user ? t.user.name : artist,
          album: '', duration: t.duration || 0,
          cover: art['480x480'] || art['1000x1000'] || null,
          url: `https://api.audius.co/v1/tracks/${t.id}/stream?app_name=melody`,
          source: 'audius', liked: false
        });
      }
    } catch {}
  }
  // Search Deezer
  for (const artist of RUSSIAN_ARTISTS) {
    try {
      const r = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(artist)}&limit=5`);
      const data = await r.json();
      for (const t of (data.data || [])) {
        const id = `dz_${t.id}`;
        if (seen.has(id)) continue;
        seen.add(id);
        results.push({
          id, title: t.title, artist: t.artist ? t.artist.name : artist,
          album: t.album ? t.album.title : '', duration: t.duration || 0,
          cover: t.album ? t.album.cover_medium : null,
          url: t.preview, source: 'deezer', liked: false
        });
      }
    } catch {}
  }
  // Search Jamendo
  for (const artist of RUSSIAN_ARTISTS.slice(0, 10)) {
    try {
      const r = await fetch(`https://api.jamendo.com/v3.0/tracks/?client_id=fc185d27&format=json&limit=5&search=${encodeURIComponent(artist)}&audioformat=mp32`);
      const data = await r.json();
      for (const t of (data.results || [])) {
        const id = `jm_${t.id}`;
        if (seen.has(id)) continue;
        seen.add(id);
        results.push({
          id, title: t.name, artist: t.artist_name,
          album: t.album_name || '', duration: t.duration || 0,
          cover: t.image || t.album_image || null,
          url: t.audio, source: 'jamendo', liked: false
        });
      }
    } catch {}
  }
  res.json(results);
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
