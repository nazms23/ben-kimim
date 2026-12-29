// "Anime Tahmin" modunun verisini toplar -> data/sorular.json
// Kaynak: AniList (bilgi, karakter), Apple/iTunes arama (30 sn'lik resmî önizleme), tools/src/ (emoji, kötü anlatım, tuhaf isimler)
// Kullanım: node tools/soru-cek.mjs [bilgi|muzik|isim ...]   (hiçbiri verilmezse hepsi; ham sonuçlar tools/soru-bellek.json'da kalır)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AT, AD } from './anime-adlar.mjs';
const oku = y => JSON.parse(readFileSync(y, 'utf8')), bekle = ms => new Promise(r => setTimeout(r, ms));
const BELLEK = 'tools/soru-bellek.json', B = existsSync(BELLEK) ? oku(BELLEK) : { bilgi: {}, muzik: {}, isim: {} };
const is = process.argv.slice(2), lazim = x => !is.length || is.includes(x);
const kaydet = () => writeFileSync(BELLEK, JSON.stringify(B, null, 0).replaceAll('},"', '},\n"').replaceAll('],"', '],\n"'));
const parca = (a, n) => a.length ? [a.slice(0, n), ...parca(a.slice(n), n)] : [];
async function anilist(query, n = 0) {
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(25000) });
  if (r.status === 429 && n < 6) { console.log('  sınır', r.headers.get('retry-after')); await bekle((+r.headers.get('retry-after') || 20) * 1000); return anilist(query, n + 1); }
  return (await r.json()).data;
}
const anime = oku('data/konular.json').find(k => k.id === 'animeler').kartlar.map(([ad, poster]) => ({ ad, poster, id: +poster.match(/\/(?:bx|b|nx)?(\d+)[-.]/)[1] }));
const metin = oku('tools/src/anime-soru.json'), isim = oku('tools/src/tuhaf-isim.json'), konu = oku('tools/src/konu.json'), op = oku('tools/src/opening.json');

for (const [ad, arama, emoji, kotu] of oku('tools/src/anime-ek.json')) { anime.push({ ad, id: 'ek:' + ad, arama }); metin[ad] = [emoji, kotu]; } // yalnızca bu modda çıkanlar

async function bilgi(boy = 8) {
  for (const p of parca(anime.filter(a => !B.bilgi[a.id]), boy)) {
    const d = await anilist('{' + p.map((a, i) => `m${i}:Media(${typeof a.arama === 'number' ? `id:${a.arama}` : a.arama ? `search:${JSON.stringify(a.arama)},type:ANIME,sort:SEARCH_MATCH` : `id:${a.id}`}){id title{romaji english} synonyms startDate{year month} genres episodes format popularity studios(isMain:true){nodes{name}} coverImage{extraLarge} characters(sort:[ROLE,FAVOURITES_DESC],perPage:14){edges{role node{id name{full} image{large} favourites}}}}`).join(' ') + '}');
    p.forEach((a, i) => { if (d?.['m' + i]) B.bilgi[a.id] = d['m' + i]; else console.log('YOK', a.ad); });
    kaydet(); await bekle(1500);
  }
}
async function isimler() { // gerçekler gerçekten var mı, uydurmalar gerçekten yok mu
  const hepsi = [...isim.gercek, ...isim.uydurma].filter(t => !(t in B.isim));
  for (const p of parca(hepsi, 12)) {
    const d = await anilist('{' + p.map((t, i) => `t${i}:Page(perPage:1){media(search:${JSON.stringify(t)},sort:SEARCH_MATCH){title{english romaji} type}}`).join(' ') + '}');
    p.forEach((t, i) => { const m = d['t' + i].media[0]; B.isim[t] = m ? [m.title.english || m.title.romaji, m.type] : null; });
    kaydet(); await bekle(1500);
  }
}
async function muzik() {
  const norm = s => s.toLowerCase().replace(/[\s!！?？・.。,、'’-]/g, '');
  for (const [ad, arama, parcaAdi] of op) {
    const k = ad + '|' + arama; if (B.muzik[k]) continue;
    const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(arama)}&country=JP&media=music&entity=song&limit=12`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) { console.log('müzik', r.status, ad); await bekle(8000); continue; }
    const l = (await r.json()).results.filter(x => x.previewUrl && norm(x.trackName).includes(norm(parcaAdi)) && !/inst|karaoke|カラオケ|cover|remix|mix\)|live|jazz|オルゴール|off vocal|piano/i.test(x.trackName + x.artistName + x.collectionName));
    if (l[0]) B.muzik[k] = [l[0].trackName, l[0].artistName, l[0].previewUrl]; else console.log('müzik yok:', ad, arama);
    kaydet(); await bekle(3100);
  }
}
await Promise.all([(async () => { if (lazim('bilgi')) { await bilgi(); await bilgi(1); } // tek bulunamayan bütün grubu boş döndürebiliyor, kalanları tek tek dene
   if (lazim('isim')) await isimler(); })(), lazim('muzik') && muzik()]);
kaydet();

const TUR = { Action: 'Aksiyon', Adventure: 'Macera', Comedy: 'Komedi', Drama: 'Dram', Ecchi: 'Ecchi', Fantasy: 'Fantastik', Horror: 'Korku', 'Mahou Shoujo': 'Sihirli kız', Mecha: 'Mecha', Music: 'Müzik', Mystery: 'Gizem', Psychological: 'Psikolojik', Romance: 'Romantik', 'Sci-Fi': 'Bilim kurgu', 'Slice of Life': 'Günlük yaşam', Sports: 'Spor', Supernatural: 'Doğaüstü', Thriller: 'Gerilim' };
// Kartlardaki kısa ad tam adın parçasıysa tam adı kullan: oyuncu adını da soyadını da yazabilsin
const okunur = s => (AD[s] && !s.includes(AD[s]) && AD[s]) || s.replace(/ou(?!e)/g, 'o').replace(/Ou/g, 'O').replace(/uu/g, 'u');
const sirali = [...anime].filter(a => B.bilgi[a.id]).sort((a, b) => B.bilgi[b.id].popularity - B.bilgi[a.id].popularity);
// AniList'te geride kalsa da Türkiye'de televizyondan herkesin bildikleri
const HERKES = new Set(['Dragon Ball Z', 'Pokemon', 'Sailor Moon', 'Captain Tsubasa', 'Beyblade', 'Yu-Gi-Oh!', 'Digimon Adventure', 'Doraemon']);
const liste = anime.filter(a => B.bilgi[a.id]).map(a => {
  const b = B.bilgi[a.id], ks = b.characters.edges.filter(e => !AT.has(e.node.name.full) && !e.node.image.large.includes('default')).filter((e, i, l) => l.findIndex(x => x.node.name.full === e.node.name.full) === i); // aynı adda iki karakter (Kino) olmasın
  const k = [...ks.filter(e => e.role === 'MAIN').slice(0, 3), ...ks.filter(e => e.role !== 'MAIN').sort((x, y) => y.node.favourites - x.node.favourites).slice(0, 4)];
  const y = sirali.indexOf(a), es = [b.title.english, b.title.romaji, ...b.synonyms].filter(s => s && /^[\x20-\x7e×’é]+$/.test(s) && s.length < 60 && s.toLowerCase() !== a.ad.toLowerCase());
  const m = op.filter(o => o[0] === a.ad).map(o => { const x = B.muzik[o[0] + '|' + o[1]]; return x && [o[3] || x[0], o[4] || x[1], x[2]]; }).filter(Boolean); // okunur ad varsa onu göster
  return { ad: a.ad, es: [...new Set(es)].slice(0, 6), z: HERKES.has(a.ad) || y < 75 ? 1 : y < 210 ? 2 : 3, yil: b.startDate.year, ay: b.startDate.month || 1, tur: b.genres.slice(0, 3).map(g => TUR[g] || g), bolum: b.episodes, studyo: b.studios.nodes[0]?.name || '', afis: b.coverImage.extraLarge, emoji: metin[a.ad][0], kotu: metin[a.ad][1], kar: k.map(e => [okunur(e.node.name.full.replace(/\s+/g, ' ').trim()), e.node.image.large, e.role === 'MAIN' ? 1 : 0]), ...(m.length && { op: m }) };
});
writeFileSync('data/sorular.json', JSON.stringify({ anime: 0, isim, konu }).replace('"anime":0', '"anime":[\n' + liste.map(x => JSON.stringify(x)).join(',\n') + '\n]') + '\n');
console.log(liste.length, 'anime,', liste.filter(x => x.op).length, 'openingli, karakteri az:', liste.filter(x => x.kar.length < 4).map(x => x.ad).join(' | ') || 'yok', '; stüdyosuz:', liste.filter(x => !x.studyo).map(x => x.ad).join(' | '));
if (lazim('isim')) for (const t of [...isim.gercek, '---', ...isim.uydurma]) if (t === '---') console.log('--- uydurmalar'); else { const r = B.isim[t]; const ayni = !!r && r[0].toLowerCase().replace(/[^a-z0-9]/g, '') === t.toLowerCase().replace(/[^a-z0-9]/g, ''); if (ayni !== isim.gercek.includes(t)) console.log('  ?', t, '->', r?.join(' / ')); }
