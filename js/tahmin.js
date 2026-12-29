// "Anime Tahmin" modunun kuralları. engine.js gibi yalnızca oda sahibinde çalışır, DOM bilmez.

/** [id, ad, simge, oyuncuya sorulan soru]. "sik" olanlarda şıktan seçilir ve tek hak vardır. */
export const TURLER = [
  { id: 'bulanik', ad: 'Bulanık resim', emoji: '🌫️', soru: 'Afiş netleşiyor. Hangi anime?' },
  { id: 'kadraj', ad: 'Yakın çekim', emoji: '🔍', soru: 'Resim uzaklaşıyor. Hangi anime?' },
  { id: 'yapboz', ad: 'Yapboz', emoji: '🧩', soru: 'Parçalar açılıyor. Hangi anime?' },
  { id: 'ipucu', ad: 'İpuçları', emoji: '🕵️', soru: 'İpuçlarına bak. Hangi anime?' },
  { id: 'opening', ad: 'Opening', emoji: '🎵', soru: 'Bu şarkı hangi animenin openingi?' },
  { id: 'emoji', ad: 'Emoji', emoji: '😶', soru: 'Emojiler hangi animeyi anlatıyor?' },
  { id: 'karakter', ad: 'Karakter', emoji: '👤', soru: 'Bu karakter kim?' },
  { id: 'kotu', ad: 'Kötü anlatım', emoji: '🤦', soru: 'Bu berbat özet hangi animenin?' },
  { id: 'gercek', ad: 'Gerçek mi, uydurma mı', emoji: '🤥', soru: 'Böyle bir anime gerçekten var mı?', sik: true },
  { id: 'yabanci', ad: 'Yabancıyı bul', emoji: '🚪', soru: 'Üçü aynı animeden. Hangisi değil?', sik: true },
  { id: 'once', ad: 'Hangisi önce çıktı', emoji: '📅', soru: 'En eski anime hangisi?', sik: true },
];
export const TUR = Object.fromEntries(TURLER.map(t => [t.id, t]));
export const ZORLUK = [[1, 'Herkes bilir'], [2, 'Orta'], [3, 'Otaku']];
const GIRIS_MS = 2600, CEVAP_MS = 7000, AG_PAYI_MS = 400;
/** Art arda bu kadar yanlış serbest, sonra bekleme var. Kural ağ gecikmesine pay bıraksın diye ekrandakinden biraz kısa bekletir. */
export const SERI = 4, SERI_BEKLE_MS = 3000;

export function karistir(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const biri = a => a[Math.floor(Math.random() * a.length)];

const ILK = ad => ad.toLowerCase().replace(/^(the|a|an|my) /, '').split(/[^a-z0-9]+/).find(Boolean);
/** Aynı seriden değiller: ortak karakterleri yok, adları aynı kelimeyle başlamıyor (Fate/..., A Certain ...) */
const ayriSeri = (a, b) => ILK(a.ad) !== ILK(b.ad) && !a.kar.some(k => b.kar.some(m => m[0] === k[0]));

/** Gerçek mi uydurma mı: dört biçimden bu oyunda en az çıkanı sorar. Anahtar "biçim:içerik", biçim sayısı oradan bulunuyor. */
export const BICIMLER = ['isim', 'konu', 'karakter', 'ozet'];
function gercekMi(D, havuz, cikan) {
  const say = b => [...cikan].filter(x => x.startsWith(b + ':')).length;
  const bicim = karistir(BICIMLER).sort((a, b) => say(a) - say(b))[0], dogru = Math.random() < .5;
  const sec = (l, ad = x => x) => { const k = l.filter(x => !cikan.has(`${bicim}:${ad(x)}`)); return biri(k.length ? k : l); };
  const kur = (veri, evet, hayir, ac, icerik) => ({ tur: 'gercek', veri: { bicim, ...veri, sik: [{ ad: evet }, { ad: hayir }] }, cevap: dogru ? 0 : 1, ac, anahtar: `${bicim}:${icerik}` });
  if (bicim === 'isim') {
    const ad = sec(D.isim[dogru ? 'gercek' : 'uydurma']);
    return kur({ baslik: ad }, 'Gerçek', 'Uydurma', { ad: dogru ? 'Gerçek bir anime' : 'Uydurma, biz yazdık', alt: ad }, ad);
  }
  if (bicim === 'konu') {
    const x = dogru ? sec(D.konu.gercek, x => x[1]) : sec(D.konu.uydurma), metin = dogru ? x[1] : x;
    return kur({ metin, soru: 'Konusu bu olan bir anime var mı?' }, 'Gerçek', 'Uydurma', { ad: dogru ? 'Gerçek bir anime' : 'Uydurma, biz yazdık', alt: dogru ? x[0] : 'Böyle bir anime yok' }, metin);
  }
  if (bicim === 'karakter') {
    const a = sec(havuz.filter(a => a.kar.length), a => a.kar[0][0]), k = biri(a.kar.slice(0, 4));
    const b = dogru ? a : biri(havuz.filter(b => ayriSeri(a, b)));
    return kur({ resim: k[1], baslik: k[0], anime: b.ad, soru: 'Bu karakter bu animede mi?' }, 'Evet', 'Hayır', { ad: dogru ? 'Evet, doğru' : 'Hayır, değil', alt: `${k[0]}, ${a.ad} karakteri` }, a.kar[0][0]);
  }
  const a = sec(havuz, a => a.ad), uygun = havuz.filter(b => ayriSeri(a, b)), benzer = uygun.filter(b => b.tur.some(t => a.tur.includes(t)));
  const b = dogru ? a : biri(benzer.length ? benzer : uygun); // yanlışı benzer türden seç ki hemen belli olmasın
  return kur({ metin: a.kotu, anime: b.ad, soru: 'Bu özet bu animenin mi?' }, 'Evet', 'Hayır', { ad: dogru ? 'Evet, doğru' : 'Hayır, değil', alt: `Özet ${a.ad} animesinin` }, a.ad);
}

/** Bir soru üretir: { tur, veri (oyuncuya gider), cevap (gitmez), ac (cevap ekranında gider), anahtar (tekrar etmesin diye) } */
export function soruUret(D, tur, zorluk, cikan = new Set()) {
  let havuz = D.anime.filter(a => a.z <= zorluk);
  if (tur === 'gercek') return gercekMi(D, havuz, cikan);
  if (tur === 'opening') havuz = havuz.filter(a => a.op);
  if (tur === 'yabanci') havuz = havuz.filter(a => a.kar.length >= 3);
  if (tur === 'karakter') havuz = havuz.filter(a => a.kar.length);
  const yeni = havuz.filter(a => !cikan.has(a.ad)), a = biri(yeni.length ? yeni : havuz);
  const ac = { ad: a.ad, resim: a.afis, alt: `${a.yil}, ${a.studyo}` }, ortak = { tur, cevap: a.ad, ac, anahtar: a.ad };
  const ufak = [['Yılı', String(a.yil)], ['Türü', a.tur.join(', ')]];
  switch (tur) {
    case 'bulanik': return { ...ortak, veri: { resim: a.afis } };
    case 'kadraj': return { ...ortak, veri: { resim: a.afis, x: 20 + Math.round(Math.random() * 60), y: 12 + Math.round(Math.random() * 50) } };
    case 'yapboz': return { ...ortak, veri: { resim: a.afis, sira: karistir(Array.from({ length: 24 }, (_, i) => i)) } };
    case 'emoji': return { ...ortak, veri: { emoji: a.emoji, ipucu: ufak } };
    case 'kotu': return { ...ortak, veri: { metin: a.kotu, ipucu: ufak } };
    case 'opening': { const [ad, kim, url] = biri(a.op); return { ...ortak, ac: { ...ac, alt: `${ad}, ${kim}` }, veri: { ses: url, ipucu: ufak } }; }
    case 'karakter': { const k = biri(a.kar.slice(0, 2 + zorluk * 2)); // baştakiler ana karakterler
      return { ...ortak, cevap: k[0], ac: { ad: k[0], resim: k[1], alt: a.ad }, veri: { resim: k[1], anime: a.ad } }; }
    case 'ipucu': {
      const yan = a.kar.filter(k => !k[2]), ana = a.kar.filter(k => k[2]);
      return { ...ortak, veri: { ipucu: [...ufak, a.bolum && ['Bölüm sayısı', String(a.bolum)], a.studyo && ['Stüdyosu', a.studyo], yan.length && ['Yan karakter', ...biri(yan)], ana.length && ['Ana karakter', ...ana[0]]].filter(Boolean).map(x => x.slice(0, 3)) } };
    }
    case 'yabanci': {
      const baska = biri(D.anime.filter(b => b.z <= zorluk && b.kar.length && ayriSeri(a, b)));
      const l = karistir([...karistir(a.kar).slice(0, 3).map(k => [k, 0]), [biri(baska.kar), 1]]);
      return { tur, veri: { sik: l.map(([k]) => ({ ad: k[0], resim: k[1] })) }, cevap: l.findIndex(x => x[1]), ac: { ad: l.find(x => x[1])[0][0], alt: `${baska.ad} karakteri. Diğerleri: ${a.ad}` }, anahtar: a.ad };
    }
    case 'once': {
      const l = [a]; // yılları farklı dört anime, "en eski" tartışmasız olsun
      for (const b of karistir(havuz)) if (l.length < 4 && !l.some(x => x.yil === b.yil)) l.push(b);
      const s = karistir(l), en = s.reduce((x, y) => y.yil < x.yil ? y : x);
      return { tur, veri: { sik: s.map(x => ({ ad: x.ad, resim: x.afis })) }, cevap: s.indexOf(en), ac: { ad: en.ad, alt: [...s].sort((x, y) => x.yil - y.yil).map(x => `${x.ad} ${x.yil}`).join(', ') }, anahtar: a.ad };
    }
  }
}

/** Oyun sınıfına eklenen metotlar */
export const TahminModu = {
  _tahminBaslat() {
    const s = this.s;
    s.elde = null;
    s.quiz = { no: 0, toplam: s.ayar.soru, cikan: [], torba: [] };
    this._soruSor();
  },
  _soruSor() {
    const s = this.s, q = s.quiz, t = this.simdi(), a = s.ayar;
    if (q.no >= q.toplam || !this.sorular) { s.asama = 'final'; this._kaydet(); return; }
    if (!q.torba.length) { q.torba = karistir(a.turler); if (q.torba.length > 1 && q.torba[0] === q.soru?.tur) q.torba.push(q.torba.shift()); }
    const soru = soruUret(this.sorular, q.torba.shift(), a.zorluk, new Set(q.cikan));
    q.no++; q.cikan.push(soru.anahtar);
    Object.assign(q, { soru, basla: t + GIRIS_MS, bitis: t + GIRIS_MS + a.soruSure * 1000, gecis: null, bilen: [], kilitli: [], yanlis: {}, kisi: this.aktifSayisi() });
    s.asama = 'soru';
    this._kaydet();
  },
  _soruCevap(p, m) {
    const q = this.s.quiz, t = this.simdi();
    if (this.s.asama !== 'soru' || m.no !== q.no || t < q.basla || t > q.bitis + AG_PAYI_MS || this._soruBitti(p.id)) return;
    const sik = q.soru.veri.sik, y = q.yanlis[p.id];
    if (sik ? !sik[m.c] : typeof m.c !== 'string') return;
    const seri = y && t - y.t < SERI_BEKLE_MS - 500 ? y.seri : 0;
    if (seri >= SERI) return;
    if (m.c === q.soru.cevap) {
      const puan = Math.max(1, q.kisi - q.bilen.length) * (q.soru.tur === 'gercek' ? 5 : 10); // yazı tura sorusu yarım puan
      q.bilen.push({ id: p.id, puan, ms: t - q.basla });
      p.puan += puan; p.ist.dogru++;
      if (q.bilen.length === 1) p.ist.ilk++;
      p.ist.ms = Math.min(p.ist.ms || Infinity, t - q.basla);
    } else {
      q.yanlis[p.id] = { n: (y?.n || 0) + 1, t, seri: seri + 1 };
      p.ist.yanlis++;
      if (TUR[q.soru.tur].sik) q.kilitli.push(p.id);
    }
    this._soruKontrol();
    this._kaydet();
  },
  _soruBitti(id) { const q = this.s.quiz; return q.kilitli.includes(id) || q.bilen.some(b => b.id === id); },
  /** Cevap verebilecek kimse kalmadıysa süreyi bekleme */
  _soruKontrol() {
    // Oda sahibi sayfayı yenilediyse herkes geri bağlanana kadar bekle (q.donus)
    if (this.s.asama === 'soru' && !(this.simdi() < this.s.quiz.donus) && this.s.oyuncular.filter(p => p.on).every(p => this._soruBitti(p.id))) this._soruKapat();
  },
  _soruKapat() { this.s.asama = 'cevap'; this.s.quiz.gecis = this.simdi() + CEVAP_MS; },
  _soruIleri(m) {
    if (m.no !== this.s.quiz?.no || m.asama !== this.s.asama) return; // çift tıklama iki adım atlamasın
    if (this.s.asama === 'soru') { this._soruKapat(); this._kaydet(); } else if (this.s.asama === 'cevap') this._soruSor();
  },
  /** true: durum değişti */
  _soruTik(t) {
    const { asama, quiz: q } = this.s;
    if (asama === 'soru') {
      const once = this.s.asama;
      if (t > q.bitis + AG_PAYI_MS) this._soruKapat(); else this._soruKontrol();
      return once !== this.s.asama;
    }
    if (asama === 'cevap' && t > q.gecis) this._soruSor();
    return false;
  },
  _soruGorunum(id, v) {
    const { asama, quiz: q, ayar } = this.s, t = this.simdi(), acik = asama === 'cevap';
    v.soru = {
      no: q.no, toplam: q.toplam, tur: q.soru.tur, veri: q.soru.veri, sure: ayar.soruSure,
      giris: Math.max(0, q.basla - t), kalan: Math.max(0, (acik ? q.gecis : q.bitis) - t),
      yanlis: q.yanlis[id]?.n || 0, kilitli: q.kilitli.includes(id),
      ...(acik && { cevap: q.soru.cevap, ac: q.soru.ac, son: q.no >= q.toplam }),
    };
    for (const o of v.oyuncular) {
      const b = q.bilen.findIndex(x => x.id === o.id);
      o.durum = b >= 0 ? 'bildi' : q.kilitli.includes(o.id) ? 'elendi' : 'oynuyor';
      if (b >= 0) { o.derece = b + 1; o.kazandi = q.bilen[b].puan; o.ms = q.bilen[b].ms; }
    }
  },
};
