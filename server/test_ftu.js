const http = require('http');
fetch('http://api.freetouse.com/v3/music/tracks/all?limit=5')
  .then(r => r.json())
  .then(d => console.log('count:', d.data.length))
  .catch(e => console.log('err:', e.message));
