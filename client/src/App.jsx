import { useState, useRef, useEffect, useCallback } from 'react';
import { Home, Search, Library, Heart, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, Upload, Plus, Trash2, Music2, ListMusic } from 'lucide-react';
import { trending, search as audiusSearch, byGenre, byArtist, GENRES as AUDIUS_GENRES } from './audius';
import { resolveArtistQuery } from './translit';
import './App.css';

const API = import.meta.env.VITE_API_URL || '';

const GENRE_COLORS = {
  'Electronic': '#27856a', 'Hip-Hop/Rap': '#bc5900', 'Pop': '#e91429', 'Rock': '#d84000',
  'Alternative': '#1e3264', 'House': '#8d67ab', 'Country': '#e61e32', 'Dance': '#e8115b',
  'Jazz': '#7358ff', 'Metal': '#535353', 'Classical': '#b3b3b3', 'Reggae': '#1db954', 'Funk': '#ff6437'
};
const GENRES = [
  { id: 'Trending', name: '🔥 Тренды', color: '#1db954' },
  ...AUDIUS_GENRES.map(g => ({ id: g, name: g, color: GENRE_COLORS[g] || '#535353' }))
];

function formatTime(s) {
  if (!isFinite(s) || !s) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function App() {
  const [tracks, setTracks] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [current, setCurrent] = useState(null);
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(0);
  const [view, setView] = useState('home');
  const [activePlaylist, setActivePlaylist] = useState(null);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [worldTracks, setWorldTracks] = useState([]);
  const [worldLoading, setWorldLoading] = useState(false);
  const [activeGenre, setActiveGenre] = useState('Trending');
  const [uploading, setUploading] = useState(false);
  const [artistName, setArtistName] = useState(null);
  const [artistTracks, setArtistTracks] = useState([]);
  const [artistLoading, setArtistLoading] = useState(false);
  const [mood, setMood] = useState(null);
  const [moodTracks, setMoodTracks] = useState([]);
  const [moodLoading, setMoodLoading] = useState(false);
  const [myWaveTracks, setMyWaveTracks] = useState([]);
  const [myWaveLoading, setMyWaveLoading] = useState(false);
  const [playHistory, setPlayHistory] = useState([]);
  const [expandedPlayer, setExpandedPlayer] = useState(false);
  const [bgColor, setBgColor] = useState('#121212');
  const [vinylSpin, setVinylSpin] = useState(true);
  const [hoveredTrack, setHoveredTrack] = useState(null);
  const [jamendoTracks, setJamendoTracks] = useState([]);
  const [jamendoLoading, setJamendoLoading] = useState(false);
  const [freetouseTracks, setFreetouseTracks] = useState([]);
  const [freetouseLoading, setFreetouseLoading] = useState(false);
  const [russianTracks, setRussianTracks] = useState([]);
  const [russianLoading, setRussianLoading] = useState(false);
  const [mainstreamTracks, setMainstreamTracks] = useState([]);
  const [mainstreamLoading, setMainstreamLoading] = useState(false);
  const canvasRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const rafRef = useRef(null);

  const audioRef = useRef(null);
  const queueRef = useRef([]);
  const queueIndexRef = useRef(0);
  const repeatRef = useRef(0);
  const shuffleRef = useRef(false);

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { queueIndexRef.current = queueIndex; }, [queueIndex]);
  useEffect(() => { repeatRef.current = repeat; }, [repeat]);
  useEffect(() => { shuffleRef.current = shuffle; }, [shuffle]);

  const fetchTracks = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/tracks`);
      if (r.ok) setTracks(await r.json());
    } catch {}
  }, []);
  const fetchPlaylists = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/playlists`);
      if (r.ok) setPlaylists(await r.json());
    } catch {}
  }, []);

  useEffect(() => { fetchTracks(); fetchPlaylists(); }, [fetchTracks, fetchPlaylists]);

  useEffect(() => {
    if (!current || !current.cover) { setBgColor('#121212'); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 50; canvas.height = 50;
        ctx.drawImage(img, 0, 0, 50, 50);
        const data = ctx.getImageData(0, 0, 50, 50).data;
        let r=0,g=0,b=0,count=0;
        for (let i=0;i<data.length;i+=4) { r+=data[i]; g+=data[i+1]; b+=data[i+2]; count++; }
        setBgColor(`rgb(${Math.round(r/count)},${Math.round(g/count)},${Math.round(b/count)})`);
      } catch { setBgColor('#121212'); }
    };
    img.onerror = () => setBgColor('#121212');
    img.src = current.cover;
  }, [current]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const setup = () => {
      if (audioCtxRef.current) {
        if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();
        return;
      }
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        const source = ctx.createMediaElementSource(a);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        sourceRef.current = source;
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { /* ignore */ }
    };
    a.addEventListener('play', setup);
    return () => a.removeEventListener('play', setup);
  }, []);

  useEffect(() => {
    if (!expandedPlayer) { if (rafRef.current) cancelAnimationFrame(rafRef.current); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const analyser = analyserRef.current;
    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (!analyser) {
        // draw idle bars
        const bars = 40;
        const bw = w / bars;
        for (let i=0;i<bars;i++) {
          const bh = 4 + Math.sin(Date.now()/300 + i*0.5)*3;
          ctx.fillStyle = 'rgba(29,185,84,0.4)';
          ctx.fillRect(i*bw+2, (h-bh)/2, bw-4, bh);
        }
        return;
      }
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
      const bars = data.length;
      const bw = w / bars;
      for (let i=0;i<bars;i++) {
        const bh = (data[i]/255)*h*0.9;
        const grad = ctx.createLinearGradient(0, h, 0, h-bh);
        grad.addColorStop(0, '#1db954');
        grad.addColorStop(1, '#1ed760');
        ctx.fillStyle = grad;
        ctx.fillRect(i*bw+1, h-bh, bw-2, bh);
      }
    };
    draw();
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [expandedPlayer]);
  useEffect(() => {
    if (!current || !current.cover) { setBgColor('#121212'); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 50; canvas.height = 50;
        ctx.drawImage(img, 0, 0, 50, 50);
        const data = ctx.getImageData(0, 0, 50, 50).data;
        let r=0,g=0,b=0,count=0;
        for (let i=0;i<data.length;i+=4) { r+=data[i]; g+=data[i+1]; b+=data[i+2]; count++; }
        setBgColor(`rgb(${Math.round(r/count)},${Math.round(g/count)},${Math.round(b/count)})`);
      } catch { setBgColor('#121212'); }
    };
    img.onerror = () => setBgColor('#121212');
    img.src = current.cover;
  }, [current]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying(p => !p); }
      else if (e.code === 'ArrowRight') { if (audioRef.current) audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 5); }
      else if (e.code === 'ArrowLeft') { if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5); }
      else if (e.code === 'ArrowUp') { setVolume(v => Math.min(1, v + 0.05)); }
      else if (e.code === 'ArrowDown') { setVolume(v => Math.max(0, v - 0.05)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [duration]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = volume;
  }, [volume]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setProgress(a.currentTime);
    const onDur = () => setDuration(a.duration || 0);
    const onEnd = () => handleEnded();
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onDur);
    a.addEventListener('ended', onEnd);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onDur);
      a.removeEventListener('ended', onEnd);
    };
  }, [current]);

  useEffect(() => {
    if (current && audioRef.current) {
      audioRef.current.src = current.url.startsWith('http') ? current.url : `${API}${current.url}`;
      audioRef.current.play().catch(() => {});
    }
  }, [current]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) a.play().catch(() => {}); else a.pause();
  }, [playing]);

  function handleEnded() {
    if (repeatRef.current === 2) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
      return;
    }
    nextTrack();
  }

  function nextTrack() {
    const q = queueRef.current;
    if (!q.length) return;
    let ni;
    if (shuffleRef.current) {
      ni = Math.floor(Math.random() * q.length);
    } else {
      ni = queueIndexRef.current + 1;
      if (ni >= q.length) {
        if (repeatRef.current === 1) ni = 0; else { setPlaying(false); return; }
      }
    }
    setQueueIndex(ni);
    setCurrent(q[ni]);
  }

  function prevTrack() {
    const q = queueRef.current;
    if (!q.length) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    let ni = queueIndexRef.current - 1;
    if (ni < 0) ni = q.length - 1;
    setQueueIndex(ni);
    setCurrent(q[ni]);
  }

  function playTrack(track, list) {
    const q = list || tracks;
    const idx = q.findIndex(t => t.id === track.id);
    setQueue(q);
    setQueueIndex(idx >= 0 ? idx : 0);
    setCurrent(track);
    setPlaying(true);
    setPlayHistory(h => {
      const filtered = h.filter(t => t.id !== track.id);
      return [track, ...filtered].slice(0, 50);
    });
  }

  function toggleLike(track) {
    const newLiked = !track.liked;
    if (track.source === 'deezer') {
      setTracks(ts => ts.map(t => t.id === track.id ? { ...t, liked: newLiked } : t));
      setWorldTracks(ts => ts.map(t => t.id === track.id ? { ...t, liked: newLiked } : t));
      setSearchResults(ts => ts.map(t => t.id === track.id ? { ...t, liked: newLiked } : t));
      return;
    }
    fetch(`${API}/api/tracks/${track.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liked: newLiked })
    }).then(() => {
      setTracks(ts => ts.map(t => t.id === track.id ? { ...t, liked: newLiked } : t));
      fetchPlaylists();
    });
  }

  async function uploadFiles(files) {
    setUploading(true);
    for (const f of files) {
      const fd = new FormData();
      fd.append('file', f);
      await fetch(`${API}/api/tracks`, { method: 'POST', body: fd });
    }
    await fetchTracks();
    setUploading(false);
  }

  async function deleteTrack(id) {
    await fetch(`${API}/api/tracks/${id}`, { method: 'DELETE' });
    fetchTracks(); fetchPlaylists();
    if (current && current.id === id) { setCurrent(null); setPlaying(false); }
  }

  async function doSearch(q) {
    setSearch(q);
    if (!q.trim()) { setSearchResults([]); setArtistName(null); return; }
    const resolved = resolveArtistQuery(q);
    const local = tracks.filter(t =>
      t.title.toLowerCase().includes(q.toLowerCase()) ||
      t.artist.toLowerCase().includes(q.toLowerCase()) ||
      (t.album || '').toLowerCase().includes(q.toLowerCase()));
    setSearchResults(local);
    setWorldLoading(true);
    try {
      // If resolved to a known artist, fetch their tracks
      if (resolved && resolved !== q) {
        setArtistName(resolved);
        setArtistLoading(true);
        const atracks = await byArtist(resolved);
        setArtistTracks(atracks);
        setArtistLoading(false);
      } else {
        setArtistName(null);
        setArtistTracks([]);
      }
      const data = await audiusSearch(q);
      // also search by resolved name
      let data2 = [];
      if (resolved && resolved !== q) {
        data2 = await audiusSearch(resolved);
      }
      const merged = [...data, ...data2].filter((t, i, arr) => arr.findIndex(x => x.id === t.id) === i);
      setSearchResults(prev => {
        const localIds = new Set(prev.map(t => t.id));
        return [...prev, ...merged.filter(t => !localIds.has(t.id))];
      });
      // Deezer secondary source (mainstream previews)
      try {
        const r = await fetch(`${API}/api/deezer/search?q=${encodeURIComponent(q)}`);
        if (r.ok) {
          const dz = await r.json();
          setSearchResults(prev => {
            const ids = new Set(prev.map(t => t.id));
            return [...prev, ...dz.filter(t => !ids.has(t.id))];
          });
        }
      } catch {}
      // Jamendo (CC full tracks)
      try {
        const r = await fetch(`${API}/api/jamendo/search?q=${encodeURIComponent(q)}`);
        if (r.ok) {
          const jm = await r.json();
          setSearchResults(prev => {
            const ids = new Set(prev.map(t => t.id));
            return [...prev, ...jm.filter(t => !ids.has(t.id))];
          });
        }
      } catch {}
      // Free To Use (royalty-free full tracks)
      try {
        const r = await fetch(`${API}/api/freetouse/search?q=${encodeURIComponent(q)}`);
        if (r.ok) {
          const ftu = await r.json();
          setSearchResults(prev => {
            const ids = new Set(prev.map(t => t.id));
            return [...prev, ...ftu.filter(t => !ids.has(t.id))];
          });
        }
      } catch {}
    } catch {}
    setWorldLoading(false);
  }

  const MOODS = [
    { id: 'happy', label: '😊 Счастливый', query: 'happy upbeat' },
    { id: 'sad', label: '😢 Грустный', query: 'sad melancholic' },
    { id: 'energetic', label: '⚡ Энергичный', query: 'energetic dance' },
    { id: 'chill', label: '😌 Спокойный', query: 'chill ambient' },
    { id: 'romantic', label: '❤️ Романтичный', query: 'romantic love' },
    { id: 'angry', label: '😡 Злой', query: 'aggressive rock' },
    { id: 'focus', label: '🎯 Фокус', query: 'focus instrumental' },
    { id: 'party', label: '🎉 Вечеринка', query: 'party club' },
  ];

  function openArtist(name) {
    const resolved = resolveArtistQuery(name);
    setArtistName(resolved);
    setView('artist');
    setArtistLoading(true);
    byArtist(resolved).then(data => { setArtistTracks(data); setArtistLoading(false); }).catch(() => setArtistLoading(false));
  }

  async function loadMainstream() {
    setMainstreamLoading(true);
    try {
      const r = await fetch(`${API}/api/deezer/charts`);
      if (r.ok) setMainstreamTracks(await r.json());
    } catch { setMainstreamTracks([]); }
    setMainstreamLoading(false);
  }

  useEffect(() => {
    if (view === 'home' && mainstreamTracks.length === 0) loadMainstream();
  }, [view]);

  async function loadJamendo() {
    setJamendoLoading(true);
    try {
      const r = await fetch(`${API}/api/jamendo/charts`);
      if (r.ok) setJamendoTracks(await r.json());
    } catch { setJamendoTracks([]); }
    setJamendoLoading(false);
  }

  useEffect(() => {
    if (view === 'home' && jamendoTracks.length === 0) loadJamendo();
  }, [view]);

  async function loadFreetouse() {
    setFreetouseLoading(true);
    try {
      const r = await fetch(`${API}/api/freetouse/charts`);
      if (r.ok) setFreetouseTracks(await r.json());
    } catch { setFreetouseTracks([]); }
    setFreetouseLoading(false);
  }

  useEffect(() => {
    if (view === 'home' && freetouseTracks.length === 0) loadFreetouse();
  }, [view]);

  async function loadRussian() {
    setRussianLoading(true);
    try {
      const r = await fetch(`${API}/api/russian/tracks`);
      if (r.ok) setRussianTracks(await r.json());
    } catch { setRussianTracks([]); }
    setRussianLoading(false);
  }

  useEffect(() => {
    if (view === 'home' && russianTracks.length === 0) loadRussian();
  }, [view]);

  async function loadCharts(genreId) {
    setActiveGenre(genreId);
    setWorldLoading(true);
    try {
      let data;
      if (genreId === 'Trending') data = await trending();
      else data = await byGenre(genreId);
      setWorldTracks(data);
    } catch { setWorldTracks([]); }
    setWorldLoading(false);
  }

  async function loadMood(m) {
    setMood(m);
    setMoodLoading(true);
    try {
      const data = await audiusSearch(m.query);
      setMoodTracks(data);
    } catch { setMoodTracks([]); }
    setMoodLoading(false);
  }

  async function loadMyWave() {
    setMyWaveLoading(true);
    try {
      // Build seed from liked + play history
      const seeds = [...tracks.filter(t => t.liked), ...playHistory].slice(0, 8);
      const artists = [...new Set(seeds.map(t => t.artist).filter(Boolean))];
      const genres = [...new Set(seeds.map(t => t.genre).filter(Boolean))];
      let collected = [];
      // search by top artists
      for (const a of artists.slice(0, 4)) {
        try { collected = collected.concat(await audiusSearch(a)); } catch {}
      }
      // search by genres
      for (const g of genres.slice(0, 3)) {
        try { collected = collected.concat(await byGenre(g)); } catch {}
      }
      // fallback trending if empty
      if (collected.length < 10) {
        try { collected = collected.concat(await trending()); } catch {}
      }
      // dedupe and exclude already played recently
      const seen = new Set(playHistory.map(t => t.id));
      const unique = collected.filter((t, i, arr) => arr.findIndex(x => x.id === t.id) === i && !seen.has(t.id));
      // shuffle
      const shuffled = unique.sort(() => Math.random() - 0.5);
      setMyWaveTracks(shuffled.slice(0, 40));
    } catch { setMyWaveTracks([]); }
    setMyWaveLoading(false);
  }

  useEffect(() => {
    if (view === 'home' && worldTracks.length === 0) loadCharts('Trending');
  }, [view]);

  const likedTracks = [...tracks.filter(t => t.liked), ...worldTracks.filter(t => t.liked)];

  const activePl = playlists.find(p => p.id === activePlaylist);
  const playlistTracks = activePl ? activePl.tracks : [];

  let displayTracks = tracks;
  let title = 'Главная';
  if (view === 'search') { displayTracks = searchResults; title = 'Поиск'; }
  else if (view === 'library') { displayTracks = tracks; title = 'Моя библиотека'; }
  else if (view === 'liked') { displayTracks = likedTracks; title = 'Избранное'; }
  else if (view === 'playlist') { displayTracks = playlistTracks; title = activePl ? activePl.name : 'Плейлист'; }

  return (
    <div className="app" style={{ '--bg-color': bgColor }}>
      <audio ref={audioRef} crossOrigin="anonymous" />
      <aside className="sidebar">
        <div className="logo"><Music2 size={24} /> Melody</div>
        <nav>
          <button className={view === 'home' ? 'active' : ''} onClick={() => setView('home')}><Home size={18} /> Главная</button>
          <button className={view === 'search' ? 'active' : ''} onClick={() => { setView('search'); setSearch(''); setSearchResults([]); setArtistName(null); }}><Search size={18} /> Поиск</button>
          <button className={view === 'mywave' ? 'active' : ''} onClick={() => { setView('mywave'); if (myWaveTracks.length === 0) loadMyWave(); }}><ListMusic size={18} /> Моя волна</button>
          <button className={view === 'mood' ? 'active' : ''} onClick={() => setView('mood')}><Heart size={18} /> Настроение</button>
          <button className={view === 'library' ? 'active' : ''} onClick={() => setView('library')}><Library size={18} /> Библиотека</button>
          <button className={view === 'liked' ? 'active' : ''} onClick={() => setView('liked')}><Heart size={18} /> Избранное</button>
        </nav>
        <div className="pl-header">
          <span>Плейлисты</span>
          <button onClick={async () => {
            const name = prompt('Название плейлиста');
            if (name) { await fetch(`${API}/api/playlists`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); fetchPlaylists(); }
          }}>+</button>
        </div>
        <div className="pl-list">
          {playlists.filter(p => p.id !== 'favorites').map(p => (
            <button key={p.id} className={activePlaylist === p.id ? 'active' : ''} onClick={() => { setActivePlaylist(p.id); setView('playlist'); }}>
              {p.name}
            </button>
          ))}
        </div>
        <label className="upload-btn">
          {uploading ? 'Загрузка...' : <><Upload size={16} /> Добавить треки</>}
          <input type="file" accept="audio/*" multiple hidden onChange={e => uploadFiles(Array.from(e.target.files))} />
        </label>
      </aside>

      <main className="main">
        <div key={view} className="view-content">
        {view === 'home' && (
          <>
            <header className="hero">
              <h1>Добро пожаловать в Melody</h1>
              <p>Миллионы треков со всего мира — слушай бесплатно</p>
            </header>
            {worldTracks.length > 0 && (
              <section className="featured">
                <div className="featured-cover">
                  {worldTracks[0].cover ? <img src={worldTracks[0].cover} alt="" /> : <div className="cover-ph">🎵</div>}
                </div>
                <div className="featured-info">
                  <div className="featured-label">СЕЙЧАС В ТРЕНДЕ</div>
                  <h2 className="featured-title">{worldTracks[0].title}</h2>
                  <div className="featured-artist">{worldTracks[0].artist}</div>
                  <button className="featured-btn" onClick={() => playTrack(worldTracks[0], worldTracks)}><Play size={18} fill="currentColor" /> Слушать</button>
                </div>
              </section>
            )}
            <section className="section">
              <h2>Жанры</h2>
              <div className="genre-grid">
                {GENRES.map(g => (
                  <button key={g.id} className={`genre-card ${activeGenre === g.id ? 'active' : ''}`}
                    style={{ background: `linear-gradient(135deg, ${g.color}, #121212)` }}
                    onClick={() => loadCharts(g.id)}>
                    {g.name}
                  </button>
                ))}
              </div>
            </section>
            <section className="section">
              <h2>{GENRES.find(g => g.id === activeGenre)?.name || 'Чарты'}</h2>
                {worldLoading ? (
                  <div className="card-grid">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="track-card">
                        <div className="card-cover skeleton skeleton-cover" />
                        <div className="skeleton skeleton-text" style={{ marginTop: 8 }} />
                        <div className="skeleton skeleton-text short" style={{ marginTop: 6 }} />
                      </div>
                    ))}
                  </div>
                ) : (
                <div className="card-grid">
                  {worldTracks.map(t => (
                    <div key={t.id} className="track-card" onClick={() => playTrack(t, worldTracks)}
                      onMouseEnter={() => setHoveredTrack(t.id)} onMouseLeave={() => setHoveredTrack(null)}>
                      <div className="card-cover">
                        {t.cover ? <img src={t.cover} alt="" /> : <div className="cover-ph">🎵</div>}
                        {hoveredTrack === t.id && <button className="card-play"><Play size={18} fill="currentColor" /></button>}
                      </div>
                      <div className="card-title">{t.title}</div>
                      <div className="card-artist">{t.artist}</div>
                    </div>
                  ))}
                </div>)}
            </section>
            <section className="section">
              <h2>Мейнстрим (превью 30с)</h2>
              {mainstreamLoading ? (
                <div className="card-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="track-card">
                      <div className="card-cover skeleton skeleton-cover" />
                      <div className="skeleton skeleton-text" style={{ marginTop: 8 }} />
                      <div className="skeleton skeleton-text short" style={{ marginTop: 6 }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-grid">
                  {mainstreamTracks.map(t => (
                    <div key={t.id} className="track-card" onClick={() => playTrack(t, mainstreamTracks)}
                      onMouseEnter={() => setHoveredTrack(t.id)} onMouseLeave={() => setHoveredTrack(null)}>
                      <div className="card-cover">
                        {t.cover ? <img src={t.cover} alt="" /> : <div className="cover-ph">🎵</div>}
                        {hoveredTrack === t.id && <button className="card-play"><Play size={18} fill="currentColor" /></button>}
                      </div>
                      <div className="card-title">{t.title}</div>
                      <div className="card-artist">{t.artist} · preview</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="section">
              <h2>Русская музыка</h2>
              {russianLoading ? (
                <div className="card-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="track-card">
                      <div className="card-cover skeleton skeleton-cover" />
                      <div className="skeleton skeleton-text" style={{ marginTop: 8 }} />
                      <div className="skeleton skeleton-text short" style={{ marginTop: 6 }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-grid">
                  {russianTracks.map(t => (
                    <div key={t.id} className="track-card" onClick={() => playTrack(t, russianTracks)}
                      onMouseEnter={() => setHoveredTrack(t.id)} onMouseLeave={() => setHoveredTrack(null)}>
                      <div className="card-cover">
                        {t.cover ? <img src={t.cover} alt="" /> : <div className="cover-ph">🎵</div>}
                        {hoveredTrack === t.id && <button className="card-play"><Play size={18} fill="currentColor" /></button>}
                      </div>
                      <div className="card-title">{t.title}</div>
                      <div className="card-artist">{t.artist} · {t.source}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="section">
              <h2>Indie / Creative Commons (Jamendo)</h2>
              {jamendoLoading ? (
                <div className="card-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="track-card">
                      <div className="card-cover skeleton skeleton-cover" />
                      <div className="skeleton skeleton-text" style={{ marginTop: 8 }} />
                      <div className="skeleton skeleton-text short" style={{ marginTop: 6 }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-grid">
                  {jamendoTracks.map(t => (
                    <div key={t.id} className="track-card" onClick={() => playTrack(t, jamendoTracks)}
                      onMouseEnter={() => setHoveredTrack(t.id)} onMouseLeave={() => setHoveredTrack(null)}>
                      <div className="card-cover">
                        {t.cover ? <img src={t.cover} alt="" /> : <div className="cover-ph">🎵</div>}
                        {hoveredTrack === t.id && <button className="card-play"><Play size={18} fill="currentColor" /></button>}
                      </div>
                      <div className="card-title">{t.title}</div>
                      <div className="card-artist">{t.artist} · CC</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="section">
              <h2>Библиотека Free To Use (полные треки)</h2>
              {freetouseLoading ? (
                <div className="card-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="track-card">
                      <div className="card-cover skeleton skeleton-cover" />
                      <div className="skeleton skeleton-text" style={{ marginTop: 8 }} />
                      <div className="skeleton skeleton-text short" style={{ marginTop: 6 }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-grid">
                  {freetouseTracks.map(t => (
                    <div key={t.id} className="track-card" onClick={() => playTrack(t, freetouseTracks)}
                      onMouseEnter={() => setHoveredTrack(t.id)} onMouseLeave={() => setHoveredTrack(null)}>
                      <div className="card-cover">
                        {t.cover ? <img src={t.cover} alt="" /> : <div className="cover-ph">🎵</div>}
                        {hoveredTrack === t.id && <button className="card-play"><Play size={18} fill="currentColor" /></button>}
                      </div>
                      <div className="card-title">{t.title}</div>
                      <div className="card-artist">{t.artist} · FTU</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            {tracks.length > 0 && (
              <section className="section">
                <div className="track-list">
                  {tracks.slice(0, 10).map((t, i) => (
                    <TrackRow key={t.id} t={t} i={i} current={current} playTrack={playTrack} list={tracks}
                      toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {view === 'search' && (
          <>
            <header className="topbar">
              <input className="search-input" placeholder="Поиск треков, исполнителей, альбомов..." value={search}
                onChange={e => doSearch(e.target.value)} autoFocus />
            </header>
            {worldLoading && <div className="loading">Ищем по всему миру...</div>}
            {searchResults.length > 0 && (
              <div className="track-list">
                {searchResults.map((t, i) => (
                  <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={searchResults}
                    toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
                ))}
              </div>
            )}
            {search && searchResults.length === 0 && !worldLoading && <div className="empty">Ничего не найдено</div>}
            {!search && <div className="empty">Введите запрос для поиска по миллионам треков</div>}
          </>
        )}

        {view === 'mywave' && (
          <>
            <header className="topbar"><h1>🎧 Моя волна</h1></header>
            <p className="view-desc">Персональный поток, подобранный под ваши вкусы</p>
            {myWaveLoading ? <div className="loading">Собираем вашу волну...</div> :
              myWaveTracks.length === 0 ? <div className="empty">Послушайте и лайкните несколько треков, чтобы волна заработала</div> :
              <div className="track-list">
                {myWaveTracks.map((t, i) => (
                  <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={myWaveTracks}
                    toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
                ))}
              </div>}
            <button className="refresh-btn" onClick={loadMyWave}>🔄 Обновить волну</button>
          </>
        )}

        {view === 'mood' && (
          <>
            <header className="topbar"><h1>Настроение</h1></header>
            <div className="mood-grid">
              {MOODS.map(m => (
                <button key={m.id} className={`mood-card ${mood && mood.id === m.id ? 'active' : ''}`} onClick={() => loadMood(m)}>
                  {m.label}
                </button>
              ))}
            </div>
            {moodLoading ? <div className="loading">Подбираем музыку...</div> :
              moodTracks.length > 0 && (
                <div className="track-list">
                  {moodTracks.map((t, i) => (
                    <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={moodTracks}
                      toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
                  ))}
                </div>
              )}
          </>
        )}

        {view === 'artist' && (
          <>
            <header className="topbar"><h1>{artistName || 'Артист'}</h1></header>
            {artistLoading ? <div className="loading">Загрузка...</div> :
              artistTracks.length === 0 ? <div className="empty">Треки не найдены</div> :
              <div className="track-list">
                {artistTracks.map((t, i) => (
                  <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={artistTracks}
                    toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
                ))}
              </div>}
          </>
        )}

        {view === 'library' && (
          <>
            <header className="topbar"><h1>Моя библиотека</h1></header>
            <div className="track-list">
              {tracks.length === 0 && <div className="empty">Нет загруженных треков. Добавьте аудиофайлы.</div>}
              {tracks.map((t, i) => (
                <TrackRow key={t.id} t={t} i={i} current={current} playTrack={playTrack} list={tracks}
                  toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
              ))}
            </div>
          </>
        )}

        {view === 'liked' && (
          <>
            <header className="topbar"><h1>❤️ Избранное</h1></header>
            <div className="track-list">
              {likedTracks.length === 0 && <div className="empty">Пока ничего не добавлено в избранное</div>}
              {likedTracks.map((t, i) => (
                <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={likedTracks}
                  toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
              ))}
            </div>
          </>
        )}

        {view === 'playlist' && (
          <>
            <header className="topbar"><h1>{activePl ? activePl.name : 'Плейлист'}</h1></header>
            <div className="track-list">
              {playlistTracks.length === 0 && <div className="empty">Плейлист пуст</div>}
              {playlistTracks.map((t, i) => (
                <TrackRow key={t.id + i} t={t} i={i} current={current} playTrack={playTrack} list={playlistTracks}
                  toggleLike={toggleLike} deleteTrack={deleteTrack} playlists={playlists} fetchPlaylists={fetchPlaylists} openArtist={openArtist} />
              ))}
            </div>
          </>
        )}
        </div>
      </main>

      <footer className="player">
        <div className="player-left" style={{ cursor: 'pointer' }} onClick={() => current && setExpandedPlayer(true)}>
          {current ? (
            <>
              <div className="player-cover">
                {current.cover ? <img src={current.cover} alt="" /> : <div className="cover-ph">🎵</div>}
              </div>
              <div className="player-info">
                <div className="player-title">{current.title}</div>
                <div className="player-artist">{current.artist}</div>
              </div>
              <button className={`like-btn ${current.liked ? 'liked' : ''}`} onClick={() => toggleLike(current)}><Heart size={18} fill={current.liked ? 'currentColor' : 'none'} /></button>
            </>
          ) : <div className="player-empty">Ничего не играет</div>}
        </div>
        <div className="player-center">
          <div className="controls">
            <button className={shuffle ? 'active' : ''} onClick={() => setShuffle(s => !s)} title="Перемешать"><Shuffle size={18} /></button>
            <button onClick={prevTrack} title="Предыдущий"><SkipBack size={20} /></button>
            <button className="play-btn" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
            <button onClick={nextTrack} title="Следующий"><SkipForward size={20} /></button>
            <button className={repeat ? 'active' : ''} onClick={() => setRepeat(r => (r + 1) % 3)} title="Повтор">{repeat === 2 ? <Repeat1 size={18} /> : <Repeat size={18} />}</button>
          </div>
          <div className="progress">
            <span>{formatTime(progress)}</span>
            <input type="range" min="0" max={duration || 0} step="0.1" value={progress}
              onChange={e => { audioRef.current.currentTime = parseFloat(e.target.value); setProgress(parseFloat(e.target.value)); }} />
            <span>{formatTime(duration)}</span>
          </div>
        </div>
        <div className="player-right">
          <Volume2 size={18} />
          <input type="range" min="0" max="1" step="0.01" value={volume} onChange={e => setVolume(parseFloat(e.target.value))} />
        </div>
      </footer>
      <nav className="mobile-nav">
        <button className={view === 'home' ? 'active' : ''} onClick={() => setView('home')}><Home size={20} /><span>Главная</span></button>
        <button className={view === 'search' ? 'active' : ''} onClick={() => { setView('search'); setSearch(''); setSearchResults([]); setArtistName(null); }}><Search size={20} /><span>Поиск</span></button>
        <button className={view === 'mywave' ? 'active' : ''} onClick={() => { setView('mywave'); if (myWaveTracks.length === 0) loadMyWave(); }}><ListMusic size={20} /><span>Волна</span></button>
        <button className={view === 'mood' ? 'active' : ''} onClick={() => setView('mood')}><Heart size={20} /><span>Настр.</span></button>
        <button className={view === 'library' ? 'active' : ''} onClick={() => setView('library')}><Library size={20} /><span>Библ.</span></button>
      </nav>
      {expandedPlayer && current && (
        <div className="now-playing-overlay">
          <button className="np-close" onClick={() => setExpandedPlayer(false)}>✕</button>
          <canvas ref={canvasRef} className="visualizer" width={600} height={120} style={{ maxWidth: '90vw' }} />
          <img src={current.cover || ''} alt="" className={`np-cover ${vinylSpin && playing ? 'spinning' : ''}`} />
          <div className="np-title">{current.title}</div>
          <div className="np-artist">{current.artist}</div>
          <div className="np-controls">
            <button onClick={() => setShuffle(s => !s)} className={shuffle ? 'active' : ''}><Shuffle size={22} /></button>
            <button onClick={prevTrack}><SkipBack size={28} /></button>
            <button className="np-play" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={24} /> : <Play size={24} />}</button>
            <button onClick={nextTrack}><SkipForward size={28} /></button>
            <button onClick={() => setRepeat(r => (r+1)%3)} className={repeat ? 'active' : ''}>{repeat === 2 ? <Repeat1 size={22} /> : <Repeat size={22} />}</button>
          </div>
          <div className="np-progress">
            <span>{formatTime(progress)}</span>
            <input type="range" min="0" max={duration || 0} step="0.1" value={progress} onChange={e => { audioRef.current.currentTime = parseFloat(e.target.value); setProgress(parseFloat(e.target.value)); }} />
            <span>{formatTime(duration)}</span>
          </div>
          <label style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8, color: '#b3b3b3', fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={vinylSpin} onChange={e => setVinylSpin(e.target.checked)} /> Вращение обложки
          </label>
        </div>
      )}
    </div>
  );
}

function TrackRow({ t, i, current, playTrack, list, toggleLike, deleteTrack, playlists, fetchPlaylists, API, openArtist }) {
  const isPlaying = current && current.id === t.id;
  return (
    <div className={`track-row ${isPlaying ? 'playing' : ''}`} onClick={() => playTrack(t, list)}>
      <div className="track-num">{isPlaying && false ? '♫' : i + 1}</div>
      <div className="track-cover">
        {t.cover ? <img src={t.cover} alt="" loading="lazy" /> : <div className="cover-ph">🎵</div>}
      </div>
      <div className="track-info">
        <div className="track-title">{t.title}</div>
        <div className="track-artist artist-link" onClick={e => { e.stopPropagation(); if (openArtist) openArtist(t.artist); }}>{t.artist}</div>
      </div>
      <div className="track-album">{t.album}</div>
      <div className="track-dur">{formatTime(t.duration)}</div>
      <div className="track-actions" onClick={e => e.stopPropagation()}>
                <button onClick={() => toggleLike(t)} className={t.liked ? 'liked' : ''}><Heart size={16} fill={t.liked ? 'currentColor' : 'none'} /></button>
        {t.source !== 'deezer' && (
          <>
            <button onClick={() => {
              const pl = playlists.find(x => x.id !== 'favorites');
              if (pl) { fetch(`${API}/api/playlists/${pl.id}/tracks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trackId: t.id }) }).then(fetchPlaylists); }
            }} title="В плейлист"><Plus size={16} /></button>
            <button onClick={() => deleteTrack(t.id)} title="Удалить"><Trash2 size={16} /></button>
          </>
        )}
      </div>
    </div>
  );
}
