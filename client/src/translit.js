// Russian <-> Latin transliteration and artist name matching

const RU_TO_LAT = {
  'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z','и':'i','й':'y',
  'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f',
  'х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'shch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
};

export function translitRuToLat(str) {
  return str.toLowerCase().split('').map(c => RU_TO_LAT[c] !== undefined ? RU_TO_LAT[c] : c).join('');
}

// Known artist aliases: Russian spelling -> English name
export const ARTIST_ALIASES = {
  'послая молли': 'Poshlaya Molly',
  'послая моли': 'Poshlaya Molly',
  'молли': 'Poshlaya Molly',
  'моли': 'Poshlaya Molly',
  'poshlaya molly': 'Poshlaya Molly',
  'poshlaya moli': 'Poshlaya Molly',
  'хаски': 'Husky',
  'husky': 'Husky',
  'моргенштерн': 'Morgenstern',
  'morgenstern': 'Morgenstern',
  'скриптонит': 'Scriptonite',
  'scriptonite': 'Scriptonite',
  'баста': 'Basta',
  'basta': 'Basta',
  'ноггано': 'Noggano',
  'noggano': 'Noggano',
  'клава кока': 'Klava Koka',
  'klava koka': 'Klava Koka',
  'монеточка': 'Monetochka',
  'monetochka': 'Monetochka',
  'гречка': 'Grechka',
  'grechka': 'Grechka',
  'пошлая молли': 'Poshlaya Molly',
  'face': 'Face',
  'фейс': 'Face',
  'oxxxymiron': 'Oxxxymiron',
  'оксимирон': 'Oxxxymiron',
  'окси': 'Oxxxymiron',
  'pharaoh': 'Pharaoh',
  'фараон': 'Pharaoh',
  'атл': 'ATL',
  'atl': 'ATL',
};

export function normalizeArtistName(input) {
  const lower = input.trim().toLowerCase();
  if (ARTIST_ALIASES[lower]) return ARTIST_ALIASES[lower];
  const translit = translitRuToLat(lower);
  if (ARTIST_ALIASES[translit]) return ARTIST_ALIASES[translit];
  // fuzzy: find alias whose translit or name contains the input
  for (const [key, val] of Object.entries(ARTIST_ALIASES)) {
    if (key.includes(lower) || translit.includes(translitRuToLat(key)) && key.includes(translit)) {
      // loose
    }
  }
  return null;
}

export function resolveArtistQuery(input) {
  const lower = input.trim().toLowerCase();
  if (ARTIST_ALIASES[lower]) return ARTIST_ALIASES[lower];
  const t = translitRuToLat(lower);
  if (ARTIST_ALIASES[t]) return ARTIST_ALIASES[t];
  // partial match
  for (const [key, val] of Object.entries(ARTIST_ALIASES)) {
    if (key.startsWith(lower) || key.startsWith(t) || translitRuToLat(key).startsWith(t)) {
      return val;
    }
  }
  return input; // fallback: use as-is
}
