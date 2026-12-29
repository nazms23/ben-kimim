// tools/src/*.json listelerini gerçek resim adresleriyle data/konular.json'a çevirir.
// Resimler indirilmez; kaynak sitelerden (Wikimedia, AniList, TVmaze, flagcdn) gösterilir.
// Kullanım: node tools/build-topics.mjs [konu-id ...]   (id verilirse yalnızca onları yeniler)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const UA = { 'User-Agent': 'party-card-builder/1.0' };
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function al(url, o = {}, n = 0) {
  const r = await fetch(url, { ...o, headers: { ...UA, ...o.headers }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429 && n < 4) { await bekle((+r.headers.get('retry-after') || 5) * 1000); return al(url, o, n + 1); }
  if (!r.ok && r.status !== 404) throw new Error(url.slice(0, 80) + ' ' + r.status);
  return r.status === 404 ? null : r.json();
}
const parca = (a, n) => a.length ? [a.slice(0, n), ...parca(a.slice(n), n)] : [];

async function wikiDil(dil, basliklar) {
  const son = {};
  for (const p of parca(basliklar, 50)) {
    const j = await al(`https://${dil}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages|pageprops&ppprop=wikibase_item&piprop=thumbnail&pithumbsize=500&pilimit=50&pilicense=any&redirects=1&titles=${encodeURIComponent(p.join('|'))}`);
    const yon = {};
    for (const x of [...(j.query.normalized || []), ...(j.query.redirects || [])]) yon[x.from] = x.to;
    const sayfa = Object.fromEntries(j.query.pages.map(x => [x.title, x]));
    for (const b of p) { let t = b; for (let i = 0; i < 4 && yon[t]; i++) t = yon[t]; const s = sayfa[t]; son[b] = { resim: s?.thumbnail?.source.split('?')[0], q: s?.pageprops?.wikibase_item }; }
  }
  return son;
}
const kaynak = {
  async wiki(k) {
    const tr = k.kartlar.filter(c => c[1].startsWith('tr:')).map(c => c[1].slice(3));
    const [E, T] = await Promise.all([wikiDil('en', k.kartlar.filter(c => !/^(tr|https):/.test(c[1])).map(c => c[1])), wikiDil('tr', tr)]);
    const bul = c => c[1].startsWith('tr:') ? T[c[1].slice(3)] : E[c[1]];
    let logo = {};
    if (k.id === 'markalar') for (const p of parca(k.kartlar.map(c => bul(c)?.q).filter(Boolean), 50)) {
      const j = await al(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${p.join('|')}`);
      for (const [q, e] of Object.entries(j.entities)) {
        const l = (e.claims?.P154 || []).filter(x => x.mainsnak.datavalue && !x.qualifiers?.P582);
        const s = l.find(x => x.rank === 'preferred') || l.at(-1);
        if (s) logo[q] = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(s.mainsnak.datavalue.value)}?width=500`;
      }
    }
    return k.kartlar.map(c => c[1].startsWith('https:') ? c[1] : logo[bul(c)?.q] || bul(c)?.resim);
  },
  async tvmaze(k) {
    const son = [];
    for (const c of k.kartlar) { const j = await al('https://api.tvmaze.com/singlesearch/shows?q=' + encodeURIComponent(c[1])); son.push(j?.image?.medium); if (j && j.name.toLowerCase() !== c[1].toLowerCase()) console.log(`  ? ${k.id}: ${c[1]} -> ${j.name} (${j.language})`); await bekle(350); }
    return son;
  },
  simge: async k => k.kartlar.map(c => 'e:' + c[1]), // resim yerine büyük emoji
  bayrak: async k => k.kartlar.map(c => `https://flagcdn.com/w640/${c[1]}.png`),
  anime: k => anilist(k, s => `Media(search:${s},type:ANIME,sort:SEARCH_MATCH){title{romaji} coverImage{large}}`, x => [x.coverImage.large, x.title.romaji]),
  karakter: k => anilist(k, s => `Page(perPage:${s.startsWith('"id:') ? 1 : 15}){characters(${s.startsWith('"id:') ? 'id:' + s.slice(4, -1) : 'search:' + s},sort:FAVOURITES_DESC){name{full} image{large} media(perPage:4,sort:POPULARITY_DESC){nodes{title{romaji english}}}}}`, (x, c) => {
    // c[2]: serinin adı; aynı adlı başka karakterle karışmasın
    const u = c[2] ? x.characters.find(y => JSON.stringify(y.media.nodes).toLowerCase().includes(c[2].toLowerCase())) : x.characters[0];
    return u && [u.image.large, u.name.full];
  }),
};
async function anilist(k, sorgu, oku) {
  const son = [];
  for (const p of parca(k.kartlar, 8)) {
    const q = '{' + p.map((c, i) => `a${i}:${sorgu(JSON.stringify(c[1]))}`).join(' ') + '}';
    const j = await al('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q }) });
    p.forEach((c, i) => { const x = j?.data?.['a' + i]; const r = x && oku(x, c); son.push(r?.[0]); if (r && r[1].toLowerCase() !== c[1].toLowerCase()) console.log(`  ? ${k.id}: ${c[1]} -> ${r[1]}`); });
    await bekle(700);
  }
  return son;
}

// ---- AniList'ten toplu çekilen anime konuları (tools/anime.json) ----
import { AT, AD } from './anime-adlar.mjs';
const A = JSON.parse(readFileSync('tools/anime.json', 'utf8'));
const okunur = s => AD[s] || s.replace(/ou(?!e)/g, 'o').replace(/Ou/g, 'O').replace(/uu/g, 'u').replace(/Too/g, 'To');
function ekle(var_, yeni, cevir) {
  const ad = new Set(var_.map(c => c[0].toLowerCase())), resim = new Set(var_.map(c => c[1]));
  for (const [s, r] of yeni) {
    const a = cevir(s);
    if (AT.has(s) || ad.has(a.toLowerCase()) || resim.has(r)) continue;
    ad.add(a.toLowerCase()); resim.add(r); var_.push([a, r]);
  }
  return var_;
}

const ANIME = ['klise', 'guc', 'kotuler', 'maskot', 'efsane', 'japonya', 'anime-yemek'];
const SIRA = [...ANIME, 'filmler', 'diziler', 'turk-filmleri', 'turk-dizileri', 'animeler', 'anime-karakterleri', 'cizgi-film', 'super-kahramanlar', 'oyunlar', 'futbolcular', 'unluler', 'meyve-sebze', 'yemekler', 'hayvanlar', 'ulkeler', 'unlu-yerler', 'markalar', 'meslekler', 'esyalar'];
const istenen = process.argv.slice(2);
const eski = existsSync('data/konular.json') ? JSON.parse(readFileSync('data/konular.json', 'utf8')) : [];
const BELLEK = 'tools/resim-bellek.json';
const bellek = existsSync(BELLEK) ? JSON.parse(readFileSync(BELLEK, 'utf8')) : {};
const isle = async id => {
  const k = JSON.parse(readFileSync(`tools/src/${id}.json`, 'utf8'));
  const hazir = eski.find(x => x.id === id);
  if (istenen.length && !istenen.includes(id) && hazir) return hazir;
  // Önbellekte olan kartları tekrar sorma; yalnızca yeni/değişenler ağa çıkar
  const ad = c => `${id}|${c[1]}${c[2] ? '|' + c[2] : ''}`;
  const yeni = k.kartlar.filter(c => !bellek[ad(c)]);
  const cevap = yeni.length ? await kaynak[k.kaynak]({ ...k, kartlar: yeni }) : [];
  yeni.forEach((c, i) => { if (cevap[i]) bellek[ad(c)] = cevap[i]; });
  const r = k.kartlar.map(c => bellek[ad(c)]);
  const yok = k.kartlar.filter((_, i) => !r[i]).map(c => c[1]);
  console.log(`${id}: ${k.kartlar.length - yok.length}/${k.kartlar.length}${yok.length ? '  RESİMSİZ: ' + yok.join(' | ') : ''}`);
  return { id, ad: k.ad, emoji: k.emoji, oran: k.oran, sigdir: !!k.sigdir, ...(k.grup && { grup: k.grup }), kartlar: k.kartlar.map((c, i) => [c[0], r[i]]).filter(c => c[1]) };
};
// Aynı siteye giden işler sırayla, farklı siteler paralel
const grup = {}; for (const id of SIRA) { const s = JSON.parse(readFileSync(`tools/src/${id}.json`, 'utf8')).kaynak; (grup[{ karakter: 'anime' }[s] || s] ||= []).push(id); }
const sonuc = {};
await Promise.all(Object.values(grup).map(async g => { for (const id of g) sonuc[id] = await isle(id); }));
writeFileSync(BELLEK, JSON.stringify(bellek, null, 0).replaceAll('","', '",\n"'));
ekle(sonuc['anime-karakterleri'].kartlar, A.karakter, okunur);
ekle(sonuc.animeler.kartlar, A.anime, s => AD[s] || s);
for (const id of ['anime-karakterleri', 'animeler']) sonuc[id] = { ...sonuc[id], grup: 'anime' };
const liste = [
  sonuc['anime-karakterleri'], sonuc.animeler,
  ...ANIME.map(id => sonuc[id]),
  ...SIRA.filter(id => !ANIME.includes(id) && !id.startsWith('anime')).map(id => sonuc[id]),
];
for (const k of liste) {
  const uzun = k.kartlar.filter(c => c[0].length > 26).map(c => c[0]);
  if (k.kartlar.length < 24 || uzun.length) console.log(`! ${k.id}: ${k.kartlar.length} kart`, uzun.join(' | '));
}
console.log(`${liste.length} konu, ${liste.reduce((t, k) => t + k.kartlar.length, 0)} kart`);
writeFileSync('data/konular.json', '[\n' + liste.map(k => JSON.stringify(k)).join(',\n') + '\n]\n');
