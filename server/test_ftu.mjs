const r = await fetch('http://api.freetouse.com/v3/music/tracks/all?limit=5');
const d = await r.json();
console.log('count:', d.data.length);
console.log('first:', d.data[0].title, '-', d.data[0].artists?.[0]?.[1]?.name);
