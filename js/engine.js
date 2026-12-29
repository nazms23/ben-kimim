// Oyunun tüm kuralları burada. Sadece oda sahibinin tarayıcısında çalışır.
// DOM ve ağ bilmez; Node ile test edilebilir (tools/test-engine.mjs).

import { TahminModu, TURLER, karistir } from './tahmin.js';

export const VARSAYILAN = {
  mod: 'kim',      // 'kim': Ben Kimim, 'tahmin': Anime Tahmin
  konular: ['anime-karakterleri'],
  kart: 15,        // tahtadaki kart sayısı
  sure: 60,        // sıra süresi (sn), 0 = süresiz
  el: 3,           // kaç el oynanacak
  tur: 10,         // bir elde en fazla kaç tur, 0 = sınırsız
  hak: 0,          // tahmin hakkı, 0 = sınırsız
  ayniKart: true,  // iki kişiye aynı kart çıkabilir
  sonKisi: false,  // tek kişi kalınca el bitsin
  tema: 'petrol',  // masanın rengi
  // Anime Tahmin
  turler: TURLER.map(t => t.id),
  soru: 10, soruSure: 25, zorluk: 1,
};
export const SECENEK = {
  kart: [10, 12, 15, 18, 20, 24],
  sure: [30, 45, 60, 90, 120, 180, 0],
  el: [1, 2, 3, 5, 7, 10],
  tur: [5, 8, 10, 15, 20, 0],
  hak: [1, 2, 3, 5, 0],
  mod: ['kim', 'tahmin'],
  soru: [5, 10, 15, 20, 30],
  soruSure: [15, 20, 25, 30, 45],
  zorluk: [1, 2, 3],
  tema: ['petrol', 'gece', 'visne', 'orman'],
};
export const BANT_SAYISI = 8;
export const EN_FAZLA = 10;
const GIRIS_MS = 3500;       // el başındaki konu tanıtımı
const KOPUK_MS = 14000;      // bu kadar ses çıkmazsa çevrimdışı
const ATLA_MS = 9000;        // çevrimdışı oyuncunun sırası bu kadar beklenir

export const rastgeleId = (n = 10) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

const bosIst = () => ({ dogru: 0, yanlis: 0, gec: 0, hizli: 0, ilk: 0 });
const sinirla = (n, ust) => Math.abs(n | 0) % ust;

export class Oyun {
  /** konular: data/konular.json içindeki dizi */
  constructor(konular, { sorular = null, kayit = null, simdi = () => Date.now(), degisti = () => {} } = {}) {
    this.konular = konular;
    this.sorular = sorular;
    this.simdi = simdi;
    this.degisti = degisti;
    if (kayit) {
      this.s = kayit;
      this.s.seq += 1000; // sayfa yenilenince istemciler yeni durumu eski sanmasın
      const t = simdi();
      for (const p of this.s.oyuncular) { p.son = t; p.bant ??= 0; p.oner ??= []; p.ist ??= bosIst(); }
      this.s.ayar = { ...VARSAYILAN, ...this.s.ayar };
      // Kayıttan sonra kaldırılmış konular seçili kalmasın
      const idler = new Set(this.tumKonular().map(k => k.id)), h = this.s.ayar;
      h.konular = h.konular.filter(k => idler.has(k));
      if (!h.konular.length) h.konular = [konular[0].id];
      const q = this.s.quiz;
      if (q?.bitis && this.s.asama === 'soru') { q.bitis = Math.max(q.bitis, t + 8000); q.donus = t + 6000; }
      const e = this.s.elde;
      if (e && this.s.asama === 'oyun' && e.kalan == null && e.bitis) e.bitis = t + (this.s.ayar.sure || 0) * 1000;
    } else {
      this.s = {
        seq: 1, asama: 'lobi', ayar: { ...VARSAYILAN, konular: [...VARSAYILAN.konular], turler: [...VARSAYILAN.turler] },
        ozel: null, oyuncular: [], atilan: [], elNo: 0, sira: [], elde: null, kullanilan: {}, sonKonu: null, quiz: null,
      };
    }
  }

  _kaydet() { this.s.seq++; this.degisti(); }
  oyuncu(id) { return this.s.oyuncular.find(p => p.id === id); }
  anahtarla(k) { return this.s.oyuncular.find(p => p.key === k); }
  tumKonular() { return this.s.ozel ? [...this.konular, this.s.ozel] : this.konular; }

  // ---- oda ----
  katil({ key, ad, av, bant, host = false }) {
    if (this.s.atilan.includes(key)) return { hata: 'atildin' };
    ad = String(ad || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'İsimsiz';
    av = sinirla(av, 12); bant = sinirla(bant, BANT_SAYISI);
    const t = this.simdi();
    let p = this.anahtarla(key);
    if (!p) {
      // Sekmesini kapatıp aynı adla dönen oyuncu yerini geri alır
      p = this.s.oyuncular.find(x => !x.on && !x.host && x.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'));
      if (p) p.key = key;
    }
    if (p) {
      p.on = true; p.son = t; p.av = av; p.bant = bant;
      this._kaydet();
      return { p };
    }
    if (this.s.oyuncular.length >= EN_FAZLA) return { hata: 'dolu' };
    const adlar = new Set(this.s.oyuncular.map(x => x.ad));
    let son = ad;
    for (let i = 2; adlar.has(son); i++) son = `${ad} ${i}`;
    p = { id: rastgeleId(6), key, ad: son, av, bant, host, on: true, son: t, puan: 0, kalanKart: null, hazir: false, oner: [], ist: bosIst() };
    this.s.oyuncular.push(p);
    this._kaydet();
    return { p };
  }

  gorundu(key) {
    const p = this.anahtarla(key);
    if (!p) return null;
    p.son = this.simdi();
    if (!p.on) { p.on = true; this._kaydet(); }
    return p;
  }

  _sil(id, at) {
    const p = this.oyuncu(id);
    if (!p || p.host) return;
    if (at) this.s.atilan.push(p.key);
    const e = this.s.elde;
    const siraOnda = e && e.siraKimde === id;
    if (siraOnda && this.s.asama === 'oyun') this._ilerle();
    this.s.oyuncular = this.s.oyuncular.filter(x => x.id !== id);
    this.s.sira = this.s.sira.filter(x => x !== id);
    if (e) {
      // Biten elin sonuç tablosu bozulmasın diye yalnızca oyun sürerken çıkar
      if (this.s.asama === 'oyun') { e.sira = e.sira.filter(x => x !== id); this._bittiMi(); }
    }
    this._kaydet();
  }

  // ---- komutlar ----
  komut(id, m) {
    const p = this.oyuncu(id);
    if (!p || !m) return;
    const e = this.s.elde, s = this.s;
    const siram = s.asama === 'oyun' && e.siraKimde === id && m.hamle === e.hamle && e.kalan == null && this.simdi() >= e.basla;
    switch (m.t) {
      case 'gec':
        if (siram) { p.ist.gec++; this._log('gec', id); this._ilerle(); this._kaydet(); }
        return;
      case 'tahmin':
        if (siram && Number.isInteger(m.kart) && e.kartlar[m.kart]) this._tahmin(p, m.kart);
        return;
      case 'kalan':
        if (Number.isInteger(m.n) && e && m.el === s.elNo) { p.kalanKart = Math.max(0, Math.min(m.n, e.kartlar.length)); this._kaydet(); }
        return;
      case 'cevap': this._soruCevap(p, m); return;
      case 'cik': this._sil(id, false); return;
      case 'av': if (s.asama === 'lobi') { p.av = sinirla(m.av, 12); p.bant = sinirla(m.bant, BANT_SAYISI); this._kaydet(); } return;
      case 'hazir': if (s.asama === 'lobi') { p.hazir = !!m.hazir; this._kaydet(); } return;
      case 'oner': // oda sahibi olmayanlar konu önerir
        if (s.asama !== 'lobi' || !this.tumKonular().some(k => k.id === m.konu)) return;
        p.oner = p.oner.includes(m.konu) ? p.oner.filter(k => k !== m.konu) : [...p.oner, m.konu].slice(-5);
        this._kaydet(); return;
      case 'koptu': p.on = false; this._kaydet(); return;
    }
    if (!p.host) return;
    switch (m.t) {
      case 'ayar': this._ayar(m.ayar); return;
      case 'ozel': this._ozel(m.ozel); return;
      case 'basla':
        if (s.asama !== 'lobi' || (s.ayar.mod === 'kim' ? this.aktifSayisi() < 2 || !s.ayar.konular.length : !this.sorular || !s.ayar.turler.length)) return;
        for (const x of s.oyuncular) { x.puan = 0; x.ist = bosIst(); }
        if (s.ayar.mod === 'tahmin') { this._tahminBaslat(); return; }
        s.elNo = 0; s.sira = karistir(s.oyuncular.map(x => x.id));
        this._elBaslat(); return;
      case 'sonraki':
        if (s.asama !== 'elsonu') return;
        if (s.elNo >= s.ayar.el) { s.asama = 'final'; this._kaydet(); } else this._elBaslat();
        return;
      case 'lobi': s.asama = 'lobi'; s.elde = null; s.quiz = null; for (const x of s.oyuncular) { x.puan = 0; x.hazir = false; } this._kaydet(); return;
      case 'ileri': this._soruIleri(m); return;
      case 'atla': if (s.asama === 'oyun') { this._log('atla', e.siraKimde); this._ilerle(); this._kaydet(); } return;
      case 'bitir': if (s.asama === 'oyun') { this._elBitir(); this._kaydet(); } return;
      case 'dur':
        if (s.asama !== 'oyun') return;
        if (e.kalan == null) e.kalan = e.bitis ? Math.max(1000, e.bitis - this.simdi()) : 0;
        else { e.bitis = s.ayar.sure ? this.simdi() + e.kalan : null; e.kalan = null; }
        this._kaydet(); return;
      case 'at': this._sil(m.id, true); return;
    }
  }

  aktifSayisi() { return this.s.oyuncular.filter(p => p.on).length; }

  _ayar(a) {
    if (this.s.asama !== 'lobi' || !a) return;
    const h = this.s.ayar;
    for (const k in SECENEK) if (SECENEK[k].includes(a[k])) h[k] = a[k];
    for (const k of ['ayniKart', 'sonKisi']) if (typeof a[k] === 'boolean') h[k] = a[k];
    if (Array.isArray(a.turler)) h.turler = TURLER.map(t => t.id).filter(t => a.turler.includes(t));
    if (Array.isArray(a.konular)) {
      const var_ = new Set(this.tumKonular().map(k => k.id));
      h.konular = [...new Set(a.konular)].filter(k => var_.has(k));
    }
    this._kaydet();
  }

  _ozel(o) {
    if (this.s.asama !== 'lobi') return;
    const h = this.s.ayar;
    if (!o) {
      this.s.ozel = null;
      h.konular = h.konular.filter(k => k !== 'ozel');
    } else {
      this.s.ozel = { id: 'ozel', ad: String(o.ad || 'Kendi konumuz').slice(0, 24), emoji: '✏️', oran: '1/1', sigdir: false, kartlar: o.kartlar.slice(0, 80) };
      if (!h.konular.includes('ozel')) h.konular.push('ozel');
      delete this.s.kullanilan.ozel;
    }
    this._kaydet();
  }

  // ---- el akışı ----
  _elBaslat() {
    const s = this.s, a = s.ayar;
    s.elNo++;
    let adaylar = this.tumKonular().filter(k => a.konular.includes(k.id));
    if (adaylar.length > 1) adaylar = adaylar.filter(k => k.id !== s.sonKonu);
    const konu = adaylar[Math.floor(Math.random() * adaylar.length)];
    s.sonKonu = konu.id;

    // Aynı konu tekrar gelirse önce çıkmamış kartları kullan
    const adet = Math.min(a.kart, konu.kartlar.length);
    let cikan = new Set(s.kullanilan[konu.id] || []);
    let havuz = konu.kartlar.map((_, i) => i).filter(i => !cikan.has(i));
    if (havuz.length < adet) { cikan = new Set(); havuz = konu.kartlar.map((_, i) => i); }
    const secilen = karistir(havuz).slice(0, adet);
    s.kullanilan[konu.id] = [...cikan, ...secilen];

    for (const p of s.oyuncular) if (!s.sira.includes(p.id)) s.sira.push(p.id);
    // Her el başka biri başlar
    if (s.elNo > 1) s.sira.push(s.sira.shift());
    const sira = s.sira.filter(id => this.oyuncu(id)?.on);

    const gizli = {};
    let torba = karistir(secilen.map((_, i) => i));
    for (const id of sira) {
      if (a.ayniKart) gizli[id] = Math.floor(Math.random() * adet);
      else gizli[id] = torba.pop();
    }
    const t = this.simdi();
    s.elde = {
      konu: { id: konu.id, ad: konu.ad, emoji: konu.emoji, oran: konu.oran, sigdir: !!konu.sigdir },
      kartlar: secilen.map(i => konu.kartlar[i]),
      gizli, sira, siraKimde: sira[0], tur: 1, hamle: 1,
      basla: t + GIRIS_MS, bitis: a.sure ? t + GIRIS_MS + a.sure * 1000 : null, kalan: null,
      bilen: [], elenen: [], yanlis: {}, log: [], logNo: s.elde?.logNo || 0,
    };
    for (const p of s.oyuncular) p.kalanKart = adet;
    s.asama = 'oyun';
    this._kaydet();
  }

  _log(t, id, kart) {
    const e = this.s.elde;
    e.log.push({ n: ++e.logNo, t, id, ad: this.oyuncu(id)?.ad, kart, tur: e.tur });
    if (e.log.length > 40) e.log.shift();
  }

  _tahmin(p, kart) {
    const e = this.s.elde, a = this.s.ayar;
    if (e.gizli[p.id] === kart) {
      const puan = (e.sira.length - e.bilen.length) * 10;
      e.bilen.push({ id: p.id, puan, tur: e.tur });
      p.puan += puan;
      p.ist.dogru++;
      if (e.bilen.length === 1) p.ist.ilk++;
      p.ist.hizli = Math.min(p.ist.hizli || Infinity, e.tur);
      this._log('bildi', p.id, kart);
    } else {
      e.yanlis[p.id] = [...(e.yanlis[p.id] || []), kart];
      p.ist.yanlis++;
      this._log('yanlis', p.id, kart);
      if (a.hak && e.yanlis[p.id].length >= a.hak) { e.elenen.push(p.id); this._log('elendi', p.id); }
    }
    this._ilerle();
    this._kaydet();
  }

  oynuyor(id) {
    const e = this.s.elde;
    return e.sira.includes(id) && !e.bilen.some(b => b.id === id) && !e.elenen.includes(id);
  }

  _bittiMi() {
    const e = this.s.elde;
    if (this.s.asama !== 'oyun') return true;
    const kalan = e.sira.filter(id => this.oynuyor(id) && this.oyuncu(id)?.on);
    if (!kalan.length || (this.s.ayar.sonKisi && kalan.length === 1 && e.bilen.length)) { this._elBitir(); return true; }
    return false;
  }

  _ilerle() {
    const e = this.s.elde, a = this.s.ayar;
    if (this._bittiMi()) return;
    let i = e.sira.indexOf(e.siraKimde);
    for (let adim = 0; adim < e.sira.length; adim++) {
      i++;
      if (i >= e.sira.length) {
        i = 0; e.tur++;
        if (a.tur && e.tur > a.tur) { e.tur = a.tur; this._elBitir(); return; }
      }
      const id = e.sira[i];
      if (this.oynuyor(id) && this.oyuncu(id)?.on) break;
    }
    e.siraKimde = e.sira[i];
    e.hamle++;
    e.kalan = null;
    e.bitis = a.sure ? this.simdi() + a.sure * 1000 : null;
  }

  _elBitir() { this.s.asama = 'elsonu'; this.s.elde.kalan = null; }

  /** Saniyede birkaç kez çağrılır: süre dolması, kopan oyuncular */
  tik() {
    const t = this.simdi(), s = this.s, e = s.elde;
    let d = false;
    for (const p of s.oyuncular) {
      if (p.host) { p.son = t; continue; }
      if (p.on && t - p.son > KOPUK_MS) { p.on = false; d = true; }
    }
    if (s.asama === 'oyun' && e.kalan == null) {
      const p = this.oyuncu(e.siraKimde);
      if (e.bitis && t > e.bitis + 700) { this._log('sure', e.siraKimde); this._ilerle(); d = true; }
      else if (!p || (!p.on && t - p.son > ATLA_MS)) { this._log('atla', e.siraKimde); this._ilerle(); d = true; }
    }
    if (this._soruTik(t)) d = true;
    if (d) this._kaydet();
  }

  // ---- oyuncuya giden görünüm ----
  gorunum(id) {
    const s = this.s, e = s.elde, t = this.simdi();
    const acik = s.asama !== 'oyun';
    const v = {
      seq: s.seq, asama: s.asama, ben: id, ayar: s.ayar, elNo: s.elNo,
      ozel: s.ozel && { ad: s.ozel.ad, adet: s.ozel.kartlar.length },
      oyuncular: s.oyuncular.map(p => {
        const o = { id: p.id, ad: p.ad, av: p.av, bant: p.bant, host: p.host, on: p.on, puan: p.puan, kalanKart: p.kalanKart };
        if (s.asama === 'lobi') { o.hazir = p.hazir; o.oner = p.oner; }
        if (s.asama === 'final') o.ist = p.ist;
        if (e) {
          const b = e.bilen.findIndex(x => x.id === p.id);
          o.durum = b >= 0 ? 'bildi' : e.elenen.includes(p.id) ? 'elendi' : e.sira.includes(p.id) ? 'oynuyor' : 'izliyor';
          if (b >= 0) { o.derece = b + 1; o.kazandi = e.bilen[b].puan; o.bildigiTur = e.bilen[b].tur; }
          o.yanlis = e.yanlis[p.id]?.length || 0;
          // Kendi kartını asla gönderme (bilene ya da el bitene kadar)
          if (p.id in e.gizli) o.kart = acik || p.id !== id || o.durum !== 'oynuyor' ? e.gizli[p.id] : -1;
        }
        return o;
      }),
    };
    if (s.asama === 'soru' || s.asama === 'cevap') this._soruGorunum(id, v);
    if (e) {
      v.elde = {
        konu: e.konu, kartlar: e.kartlar, siraKimde: e.siraKimde, tur: e.tur, hamle: e.hamle, log: [...e.log], sira: [...e.sira],
        yanlislarim: [...(e.yanlis[id] || [])],
        giris: Math.max(0, e.basla - t),
        duraklat: e.kalan != null,
        kalan: e.kalan != null ? (e.kalan || null) : e.bitis ? Math.max(0, e.bitis - t) : null,
      };
    }
    return v;
  }
}
Object.assign(Oyun.prototype, TahminModu);
