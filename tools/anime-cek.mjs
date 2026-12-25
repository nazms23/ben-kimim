// AniList'ten popüler anime/karakter listelerini ve seri konularını çeker -> tools/anime.json
// Kullanım: node tools/anime-cek.mjs [seri-id ...]   (ardından node tools/build-topics.mjs)
// Seri id verilirse yalnızca o serileri yeniler; AniList dakikada az sorguya izin veriyor.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function sor(query, n = 0) {
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20000) });
  if (r.status === 429 && n < 3) { const s = +r.headers.get('retry-after') || 20; console.log('  sınır, bekle', s); await bekle(s * 1000); return sor(query, n + 1); }
  const j = await r.json(); if (!j.data) throw new Error(JSON.stringify(j).slice(0, 300)); return j.data;
}
const SERI = [['one-piece', 'One Piece', '🏴‍☠️', 21], ['naruto', 'Naruto', '🍥', 1735], ['dragon-ball', 'Dragon Ball', '🐉', 813], ['attack-on-titan', 'Attack on Titan', '🧱', 16498], ['jujutsu-kaisen', 'Jujutsu Kaisen', '🤞', 113415], ['demon-slayer', 'Demon Slayer', '👹', 101922], ['hunter-x-hunter', 'Hunter x Hunter', '🎣', 11061], ['bleach', 'Bleach', '⚔️', 269], ['my-hero-academia', 'My Hero Academia', '💥', 21459], ['jojo', 'JoJo', '⭐', 14719, 20474, 21450, 102883]];
const OP = [['Unravel', 'Tokyo Ghoul'], ['Guren no Yumiya', 'Shingeki no Kyojin'], ['Gurenge', 'Kimetsu no Yaiba'], ['Kaikai Kitan', 'Jujutsu Kaisen'], ['Blue Bird', 'Naruto: Shippuuden'], ['Haruka Kanata', 'Naruto'], ['We Are!', 'One Piece'], ['A Cruel Angel\'s Thesis', 'Shin Seiki Evangelion'], ['Tank!', 'Cowboy Bebop'], ['Cha-La Head-Cha-La', 'Dragon Ball Z'], ['Again', 'Hagane no Renkinjutsushi: FULLMETAL ALCHEMIST'], ['The World', 'DEATH NOTE'], ['COLORS', 'Code Geass: Hangyaku no Lelouch'], ['Crossing Field', 'Sword Art Online'], ['Departure!', 'HUNTER×HUNTER (2011)'], ['The Hero!!', 'One Punch Man'], ['KICK BACK', 'Chainsaw Man'], ['Idol', 'Oshi no Ko'], ['Peace Sign', 'Boku no Hero Academia 2'], ['Hacking to the Gate', 'Steins;Gate'], ['Asterisk', 'BLEACH'], ['Imagination', 'Haikyuu!!'], ['99', 'Mob Psycho 100'], ['Mixed Nuts', 'SPY×FAMILY'], ['Shinzou wo Sasageyo', 'Shingeki no Kyojin Season 2'], ['Bling-Bang-Bang-Born', 'Mashle 2nd Season'], ['Otonoke', 'Dandadan'], ['Yuusha', 'Sousou no Frieren'], ['LEveL', 'Ore dake Level Up na Ken'], ['Cry Baby', 'Tokyo Revengers'], ['MUKANJYO', 'VINLAND SAGA'], ['Moonlight Densetsu', 'Bishoujo Senshi Sailor Moon'], ['Moeagare Tougon', ''], ['Sono Chi no Sadame', 'JoJo no Kimyou na Bouken (TV)'], ['Hikaru Nara', 'Shigatsu wa Kimi no Uso'], ['Black Catcher', 'Black Clover'], ['Good Morning World!', 'Dr. STONE'], ['Love Dramatic', 'Kaguya-sama wa Kokurasetai'], ['Sorairo Days', 'Tengen Toppa Gurren Lagann'], ['Chala-la Ore Ska', '']].filter(x => x[1]);
const ad = c => (c.name.full || '').replace(/\s+/g, ' ').trim();
const secili = process.argv.slice(2);
const cikti = secili.length && existsSync('tools/anime.json') ? JSON.parse(readFileSync('tools/anime.json', 'utf8')) : { seriler: [] };
const T = 'id format title{romaji english} coverImage{large} relations{edges{relationType node{type}}}';
const K = 'name{full} image{large} media(sort:POPULARITY_DESC,perPage:1){nodes{type}}';
let d;
if (!secili.length) {
d = await sor('{' + [1, 2, 3, 4].map(i => `a${i}:Page(page:${i},perPage:50){media(type:ANIME,sort:POPULARITY_DESC){${T}}}`).join(' ') + '}');
cikti.anime = Object.values(d).flatMap(p => p.media).filter(m => m.format === 'TV' && !m.relations.edges.some(e => e.relationType === 'PREQUEL' && e.node.type === 'ANIME') && !/season|part \d/i.test(m.title.english || '')).map(m => [m.title.english || m.title.romaji, m.coverImage.large]);
d = await sor('{' + [1, 2, 3, 4].map(i => `a${i}:Page(page:${i},perPage:50){characters(sort:FAVOURITES_DESC){${K}}}`).join(' ') + '}');
cikti.karakter = Object.values(d).flatMap(p => p.characters).filter(c => ['ANIME', 'MANGA'].includes(c.media.nodes[0]?.type)).map(c => [ad(c), c.image.large]);
}
const S = SERI.filter(x => !secili.length || secili.includes(x[0]));
const sayfa = x => x.length > 4 ? x.slice(3).map(id => [id, 1]) : [[x[3], 1], [x[3], 2]];
d = await sor('{' + S.flatMap((x, i) => sayfa(x).map(([id, s], j) => `s${i}_${j}:Media(id:${id}){title{romaji} characters(sort:FAVOURITES_DESC,page:${s},perPage:${x.length > 4 ? 14 : 25}){nodes{name{full} image{large} favourites}}}`)).join(' ') + '}');
S.forEach((x, i) => { const [id, isim, emoji] = x; console.log(isim, '<-', d[`s${i}_0`].title.romaji); const yeni = { id, ad: isim, emoji, kartlar: sayfa(x).flatMap((_, j) => d[`s${i}_${j}`].characters.nodes).filter(c => c.favourites > 60 && !c.image.large.includes('default')).slice(0, 60).map(c => [ad(c), c.image.large]) }; const e = cikti.seriler.findIndex(y => y.id === id); e < 0 ? cikti.seriler.push(yeni) : cikti.seriler[e] = yeni; });
if (!secili.length) {
cikti.opening = [];
for (let i = 0; i < OP.length; i += 19) {
  const p = OP.slice(i, i + 19);
  d = await sor('{' + p.map((o, j) => `o${j}:Page(perPage:1){media(search:${JSON.stringify(o[1])},type:ANIME,sort:SEARCH_MATCH){title{romaji} coverImage{large}}}`).join(' ') + '}');
  p.forEach((o, j) => { const m = d['o' + j].media[0]; if (!m) return console.log('YOK', o); cikti.opening.push([o[0], m.coverImage.large]); if (m.title.romaji.toLowerCase() !== o[1].toLowerCase()) console.log('  ?', o[0], '->', m.title.romaji); });
}
}
writeFileSync('tools/anime.json', JSON.stringify(cikti, null, 0).replaceAll('],[', '],\n['));
console.log('anime', cikti.anime.length, 'karakter', cikti.karakter.length, 'opening', cikti.opening.length, cikti.seriler.map(s => s.id + ':' + s.kartlar.length).join(' '));
