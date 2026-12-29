import { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo } from '../vendor/preact.js';
import { AVATARS } from './avatars.js';
import { GOVDELER } from './govde.js';
import { sfx, setMuted, isMuted } from './sfx.js';
import { SECENEK, EN_FAZLA } from './engine.js';
import { TURLER, ZORLUK } from './tahmin.js';
import { SoruEkrani } from './tahmin-ekran.js';
import { odaKur, odayaGir, kodTemizle, oturum } from './oda.js';

// ---------- ortak durum ----------
const S = { ekran: 'giris', v: null, oda: null, hostVar: true, hata: null, mesgul: null, konular: null, sorular: null, bildirim: [], ucan: [], buyuk: null, sahne: [], cevap: {} };
let ciz = () => {};
const yenile = d => { Object.assign(S, d); ciz(); };
const oku = (k, y) => { try { return localStorage.getItem(k) ?? y; } catch { return y; } };
const yaz = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const gonder = m => S.oda?.gonder(m);
/** Kafa bandı renkleri. Sırası engine.js'teki BANT_SAYISI ile uyumlu olmalı. */
const BANTLAR = [['#ff5d5d', 'Kırmızı'], ['#ffbe2e', 'Sarı'], ['#8fe3c0', 'Nane'], ['#57b8ff', 'Mavi'], ['#b996ff', 'Mor'], ['#ff9ed2', 'Pembe'], ['#ff9147', 'Turuncu'], ['#ffffff', 'Beyaz']];
const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

const konularHazir = fetch('data/konular.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(k => (yenile({ konular: k }), k));
// Anime Tahmin verisi: herkeste ad önerileri, oda sahibinde soruların kendisi için
const sorularHazir = fetch('data/sorular.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(k => (yenile({ sorular: k }), k)).catch(() => null);
konularHazir.catch(() => yenile({ hata: 'Kartlar yüklenemedi. İnternetini kontrol edip sayfayı yenile.' }));

const HATA = {
  yok: 'Bu kodla açık bir oda bulamadım. Kodu ve oda sahibinin sayfasının açık olduğunu kontrol et.',
  dolu: `Oda dolu, en fazla ${EN_FAZLA} kişi oynayabiliyor.`,
  atildin: 'Oda sahibi seni odadan çıkardı.',
  kapandi: 'Oda sahibi odayı kapattı.',
  baglanti: 'Sunucuya bağlanamadım. İnternetini ya da VPN/reklam engelleyicini kontrol edip tekrar dene.',
};

let bildirimNo = 0;
function bildir(yazi, tip = '') {
  const b = { n: ++bildirimNo, yazi, tip };
  yenile({ bildirim: [...S.bildirim.slice(-2), b] });
  setTimeout(() => yenile({ bildirim: S.bildirim.filter(x => x !== b) }), 3800);
}

// ---------- odadan gelen olaylar ----------
function olay(tur, x) {
  if (tur === 'durum') return durumGeldi(x);
  if (tur === 'tepki') return tepkiGeldi(x);
  if (tur === 'host' && S.hostVar !== x) yenile({ hostVar: x });
  if (tur === 'bitti') { history.replaceState(null, '', location.pathname); yenile({ ekran: 'giris', v: null, oda: null, hata: HATA[x] || HATA.yok }); }
}

function durumGeldi(v) {
  const e = S.v, simdi = performance.now();
  if (v.elde) {
    v.elde.bitis = v.elde.kalan != null ? simdi + v.elde.kalan : null;
    v.elde.basla = simdi + v.elde.giris;
  }
  if (v.soru) { v.soru.bitis = simdi + v.soru.kalan; v.soru.basla = simdi + v.soru.giris; }
  S.v = v; S.ekran = 'oda'; S.hostVar = true; S.hata = null;
  const ben = v.oyuncular.find(p => p.id === v.ben);
  if (e) {
    if (v.asama === 'lobi' && v.oyuncular.length > e.oyuncular.length) sfx.join();
    if (v.elde && e.elde && v.elNo === e.elNo) {
      const son = e.elde.log.at(-1)?.n || 0;
      for (const l of v.elde.log) if (l.n > son) {
        if (l.t === 'elendi') { const o = S.sahne.at(-1); if (o) o.ek = 'Tahmin hakkı bitti'; continue; }
        if (l.t === 'yanlis' && l.id === v.ben) kapaliYap(l.kart);
        const p = v.oyuncular.find(x => x.id === l.id);
        if (p) sahneEkle({ t: l.t, ad: l.ad, av: p.av, bant: p.bant, ben: l.id === v.ben, kart: l.kart != null ? v.elde.kartlar[l.kart] : null, konu: v.elde.konu, puan: l.t === 'bildi' ? p.kazandi : 0 });
      }
      if (v.elde.hamle !== e.elde.hamle) S.cevap = {};
      if (v.asama === 'oyun' && S.sahne.length && v.elde.siraKimde !== e.elde.siraKimde) {
        const p = v.oyuncular.find(x => x.id === v.elde.siraKimde);
        if (p) Object.assign(S.sahne.at(-1), { sonra: p.id === v.ben ? 'Sıra sende' : `Sıra: ${p.ad}`, hamle: v.elde.hamle });
      }
    } else {
      sahneTemizle(); S.cevap = {};
    }
    if (v.asama === 'oyun' && v.elde.siraKimde === v.ben && !v.elde.giris && (e.asama !== 'oyun' || e.elde.hamle !== v.elde.hamle) && ben.durum === 'oynuyor') sfx.turn();
    if (v.soru && e.soru && v.soru.no === e.soru.no) for (const p of v.oyuncular) {
      const o = e.oyuncular.find(x => x.id === p.id);
      if (p.durum === 'bildi' && o?.durum !== 'bildi') { if (p.id === v.ben) { sfx.correct(); konfeti(40); } else sfx.pop(); }
    }
    if (v.soru && e.soru && v.soru.yanlis > e.soru.yanlis && v.soru.no === e.soru.no) sfx.wrong();
    if (v.asama === 'final' && e.asama !== 'final') { sfx.win(); konfeti(160); }
  }
  if (e && e.asama !== v.asama) { scrollTo(0, 0); if (v.asama !== 'oyun') S.bildirim = []; }
  document.title = v.asama === 'oyun' && v.elde.siraKimde === v.ben ? 'Sıra sende! Ben Kimim?' : 'Ben Kimim?';
  ciz();
}

// ---------- hamle sahneleri: pas, tahmin, süre ----------
const SAHNE_MS = { gec: 1500, sure: 1700, atla: 1500, yanlis: 2500, bildi: 3000 };
let sahneNo = 0, sahneZaman = null;
function sahneEkle(o) {
  const [simdiki, ...bekleyen] = [...S.sahne, { n: ++sahneNo, ...o }];
  S.sahne = [simdiki, ...bekleyen.slice(-3)];
  if (!sahneZaman) sahneOynat();
}
function sahneTemizle() { clearTimeout(sahneZaman); sahneZaman = null; S.sahne = []; }
function sahneOynat() {
  const o = S.sahne[0];
  if (!o) { sahneZaman = null; return; }
  if (o.t === 'bildi') { sfx.correct(); if (o.ben) konfeti(70); } else if (o.t === 'yanlis') sfx.wrong(); else sfx.flip();
  // Arkada bekleyen varsa hızlan, sahneler oyunun gerisinde kalmasın
  sahneZaman = setTimeout(() => { S.sahne = S.sahne.filter(x => x !== o); sahneOynat(); ciz(); }, SAHNE_MS[o.t] * (S.sahne.length > 1 ? .6 : 1));
}
const SAHNE_YAZI = {
  gec: o => o.ben ? 'Pas geçtin' : `${o.ad} pas geçti`,
  sure: o => o.ben ? 'Süren doldu' : `${o.ad} süreyi doldurdu`,
  atla: o => o.ben ? 'Sıran atlandı' : `${o.ad} atlandı`,
  yanlis: o => o.ben ? `${o.kart[0]} değilsin` : `${o.ad} yanlış bildi`,
  bildi: o => o.ben ? 'Bildin!' : `${o.ad} bildi!`,
};
function Sahne() {
  const o = S.sahne[0];
  if (!o) return null;
  return html`<div key=${o.n} class=${'sahne s-' + o.t} role="status" style=${`--sure:${SAHNE_MS[o.t]}ms`}>
    <div class="serit">
      <${Kafa} av=${o.av} bant=${o.bant} govde kart=${o.t === 'bildi' ? o.kart : null} konu=${o.konu} gizli=${o.t !== 'bildi'} />
      <div class="sozu"><strong>${SAHNE_YAZI[o.t](o)}</strong>
        ${o.t === 'yanlis' && !o.ben && html`<span>"${o.kart[0]}" dedi, değilmiş</span>`}
        ${o.t === 'bildi' && html`<span>${o.kart[0]}${o.puan ? `, +${o.puan} puan` : ''}</span>`}
        ${o.ek && html`<span>${o.ek}</span>`}
        ${o.sonra && S.v.elde?.hamle === o.hamle && html`<em>${o.sonra}</em>`}</div>
      ${o.t === 'yanlis' && html`<span class="carpili" style=${`aspect-ratio:${o.konu.oran}`}><${Resim} kart=${o.kart} sigdir=${o.konu.sigdir} /></span>`}
    </div></div>`;
}

let tepkiNo = 0;
function tepkiGeldi({ id, e }) {
  const [soz, el, hamle] = String(e).split(':');
  if (soz === 'evet' || soz === 'hayir') {
    // Geç gelen cevap bir sonraki kişinin sorusuna yazılmasın
    if (S.v?.asama === 'oyun' && +el === S.v.elNo && +hamle === S.v.elde.hamle) { yenile({ cevap: { ...S.cevap, [id]: soz } }); sfx.pop(); }
    return;
  }
  const t = { n: ++tepkiNo, id, e };
  yenile({ ucan: [...S.ucan.slice(-20), t] });
  sfx.pop();
  setTimeout(() => yenile({ ucan: S.ucan.filter(x => x !== t) }), 1900);
}

function konfeti(n) {
  if (azHareket) return;
  const r = ['#ffbe2e', '#ff5d5d', '#8fe3c0', '#ffffff', '#57b8ff'];
  const k = document.createElement('div');
  k.className = 'konfeti';
  k.innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${r[i % 5]};animation-delay:${Math.random() * .7}s;animation-duration:${1.8 + Math.random() * 1.6}s;--k:${Math.random() * 160 - 80}px;--d:${Math.random() * 1080}deg"></i>`).join('');
  document.body.append(k);
  setTimeout(() => k.remove(), 4300);
}

// ---------- tahta: hangi kartlar kapalı (yalnızca bu cihazda) ----------
const tahta = { anahtar: '', kapali: new Set() };
function tahtaAc(v) {
  const a = `bk-tahta-${S.oda?.kod}-${v.ben}-${v.elNo}-${v.elde.kartlar[0][0]}`;
  if (tahta.anahtar === a) return;
  tahta.anahtar = a;
  try { tahta.kapali = new Set(JSON.parse(sessionStorage.getItem('bk-tahta'))?.[a] || []); } catch { tahta.kapali = new Set(); }
}
let kalanZaman;
function kapaliYap(i, durum = true) {
  durum ? tahta.kapali.add(i) : tahta.kapali.delete(i);
  try { sessionStorage.setItem('bk-tahta', JSON.stringify({ [tahta.anahtar]: [...tahta.kapali] })); } catch {}
  clearTimeout(kalanZaman);
  kalanZaman = setTimeout(() => S.v?.elde && gonder({ t: 'kalan', el: S.v.elNo, n: S.v.elde.kartlar.length - tahta.kapali.size }), 500);
  ciz();
}

function hepsiniAc() {
  const y = new Set(S.v.elde.yanlislarim);
  for (const i of [...tahta.kapali]) if (!y.has(i)) kapaliYap(i, false);
}

/** Herkeste farklı ama sabit bir sıralama */
function dizilim(n, tohum) {
  let h = 2166136261;
  for (const c of tohum) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- parçalar ----------
function Resim({ kart, sigdir }) {
  const [bozuk, setBozuk] = useState(false);
  useEffect(() => setBozuk(false), [kart[1]]);
  if (kart[1]?.startsWith('e:')) return html`<span class="simge" style=${`--r:${[...kart[1]].reduce((t, c) => t + c.codePointAt(0), 0) * 47 % 360}`}>${kart[1].slice(2)}</span>`;
  if (!kart[1] || bozuk) return html`<span class="yazi-resim">${kart[0]}</span>`;
  return html`<img src=${kart[1]} alt="" draggable="false" class=${sigdir ? 'sigdir' : ''} onError=${() => setBozuk(true)} />`;
}

/** Büyütülmüş kart: çerçeve fotoğrafın kendi oranını alır, kenarda boşluk kalmaz */
function BuyukResim({ kart, konu }) {
  const [a, b] = konu.oran.split('/').map(Number);
  const [oran, setOran] = useState(a / b);
  return html`<span style=${`--o:${oran}`} onLoadCapture=${e => { const { naturalWidth: g, naturalHeight: y } = e.target; if (g && y) setOran(g / y); }}><${Resim} kart=${kart} sigdir=${konu.sigdir} /></span>`;
}

/** Kafa + bant + alındaki kart. Oyunun imzası bu. */
function Kafa({ av, bant = 0, kart, konu, gizli, bos, govde }) {
  return html`<span class=${'kafa ' + (govde ? 'govdeli' : '')}>
    ${govde && html`<span class="govde"><svg viewBox="0 0 160 90" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: GOVDELER[av % GOVDELER.length] }} /></span>`}
    ${!bos && html`<span class=${'alin ' + (gizli ? 'gizli' : '')} style=${`aspect-ratio:${konu?.oran || '3/4'}`}>
      ${gizli ? html`<b>?</b>` : html`<${Resim} kart=${kart} sigdir=${konu?.sigdir} />`}
    </span>`}
    <svg class="yuz" viewBox="0 0 120 120" aria-hidden="true">
      <g dangerouslySetInnerHTML=${{ __html: AVATARS[av % AVATARS.length] }} />
      <path d="M14 42Q60 56 106 42V57Q60 71 14 57Z" fill=${(BANTLAR[bant] || BANTLAR[0])[0]} stroke="#102a2e" stroke-width="3.5" stroke-linejoin="round" />
    </svg>
  </span>`;
}
function KafaSecici({ av, bant, sec }) {
  return html`<fieldset class="avlar"><legend>Kafanı seç</legend>
      ${AVATARS.map((_, i) => html`<button type="button" class=${i === av ? 'secili' : ''} aria-label=${'Kafa ' + (i + 1)} aria-pressed=${i === av} onClick=${() => { sec(i, bant); sfx.pop(); }}><${Kafa} av=${i} bant=${bant} bos /></button>`)}
    </fieldset>
    <fieldset class="bantlar"><legend>Bandının rengi</legend>
      ${BANTLAR.map(([r, ad], i) => html`<button type="button" style=${`background:${r}`} class=${i === bant ? 'secili' : ''} aria-label=${ad} title=${ad} aria-pressed=${i === bant} onClick=${() => { sec(av, i); sfx.pop(); }}></button>`)}
    </fieldset>`;
}

function Pencere({ kapat, children, sinif = '', ad }) {
  const r = useRef();
  useEffect(() => { const d = r.current; d.showModal(); return () => d.close(); }, []);
  return html`<dialog ref=${r} class=${'pencere ' + sinif} aria-label=${ad} onCancel=${e => { e.preventDefault(); kapat?.(); }} onClick=${e => e.target === r.current && kapat?.()}>
    <div class="ic">${children}</div></dialog>`;
}

function SesDugmesi() {
  const [k, setK] = useState(isMuted());
  return html`<button class="ikon" title=${k ? 'Sesi aç' : 'Sesi kapat'} aria-label=${k ? 'Sesi aç' : 'Sesi kapat'} onClick=${() => { setMuted(!k); setK(!k); }}>${k ? '🔇' : '🔊'}</button>`;
}

function NasilOynanir({ kapat, mod }) {
  if (mod === 'tahmin') return html`<${Pencere} kapat=${kapat} ad="Nasıl oynanır">
    <h2>Anime Tahmin</h2>
    <ol class="adimlar">
      <li>Soru herkese aynı anda gelir, sıra beklemek yok.</li>
      <li>Cevabı yazmaya başla, çıkan listeden seç. Karakter sorusunda karakterin, diğerlerinde animenin adı istenir. Yanlışsa tekrar dene.</li>
      <li>Şıklı sorularda tek hakkın var.</li>
      <li>İlk bilen en çok puanı alır, sonrakiler azalarak alır. Bilen cevabı Discord'da söylemesin.</li>
    </ol>
    <button class="dugme ana" onClick=${kapat}>Anladım</button>
  <//>`;
  return html`<${Pencere} kapat=${kapat} ad="Nasıl oynanır">
    <h2>Nasıl oynanır?</h2>
    <ol class="adimlar">
      <li>Herkesin alnına önündeki tahtadan rastgele bir kart takılır. Kendi kartını göremezsin, diğerlerininkini görürsün.</li>
      <li>Sıra sana gelince Discord'dan evet/hayır diye cevaplanacak tek bir soru sor: "Ben 2000'den sonra mı çıktım?"</li>
      <li>Cevaba göre tahtandaki uymayan kartlara dokunup devir. Tekrar dokunursan kalkar.</li>
      <li>Emin değilsen Geç, eminsen Tahmin et. Yanlış tahmin sıranı bitirir.</li>
      <li>İlk bilen en çok puanı alır, sonrakiler giderek azalan puan alır. Bilemeyen 0 alır.</li>
    </ol>
    <button class="dugme ana" onClick=${kapat}>Anladım</button>
  <//>`;
}

// ---------- giriş ----------
function Giris() {
  const [ad, setAd] = useState(oku('bk-ad', ''));
  const [av, setAv] = useState(+oku('bk-av', Math.floor(Math.random() * 12)));
  const [bant, setBant] = useState(+oku('bk-bant', 0));
  const [kod, setKod] = useState(kodTemizle(location.hash.slice(1)));
  const [nasil, setNasil] = useState(false);
  const davetli = useMemo(() => kodTemizle(location.hash.slice(1)).length === 5, []);
  const [vitrin, setVitrin] = useState(0);
  const adRef = useRef();
  useEffect(() => { const i = setInterval(() => setVitrin(x => x + 1), 2600); return () => clearInterval(i); }, []);
  const kartlar = useMemo(() => {
    if (!S.konular) return [];
    return ['cizgi-film', 'filmler', 'anime-karakterleri', 'meyve-sebze', 'super-kahramanlar', 'hayvanlar'].map(id => {
      const k = S.konular.find(x => x.id === id);
      return k && { konu: k, kart: k.kartlar[Math.floor(Math.random() * Math.min(12, k.kartlar.length))] };
    }).filter(Boolean);
  }, [S.konular]);
  const v = kartlar[vitrin % (kartlar.length || 1)];

  const basla = kur => async e => {
    e?.preventDefault();
    if (!ad.trim()) { yenile({ hata: 'Önce adını yaz.' }); adRef.current.focus(); return; }
    if (!kur && kod.length !== 5) { yenile({ hata: 'Oda kodu 5 harf olmalı.' }); return; }
    yaz('bk-ad', ad.trim()); yaz('bk-av', av); yaz('bk-bant', bant);
    yenile({ hata: null, mesgul: kur ? 'kur' : 'gir' });
    try {
      const konular = await konularHazir;
      const sorular = await sorularHazir;
      const o = kur ? await odaKur({ ad, av, bant, konular, sorular, olay }) : await odayaGir({ kod, ad, av, bant, konular, sorular, olay });
      history.replaceState(null, '', '#' + o.kod);
      yenile({ oda: o, mesgul: null });
    } catch (x) { yenile({ mesgul: null, hata: HATA[x.message] || HATA.baglanti }); }
  };

  return html`<main class="giris">
    <section class="vitrin" aria-hidden="true">
      ${v ? html`<${Kafa} key=${vitrin} av=${av} bant=${bant} govde kart=${v.kart} konu=${v.konu} />` : html`<${Kafa} av=${av} bant=${bant} govde gizli />`}
      <i class="masa-on"></i>
    </section>
    <section class="form">
      <h1>Ben kimim?</h1>
      <p class="alt">Kart alnında, herkes görüyor, bir sen görmüyorsun. Discord'dan sor, tahtadan ele, ilk bilen sen ol.</p>
      <form onSubmit=${basla(!davetli)}>
        <label for="ad">Adın</label>
        <input id="ad" ref=${adRef} value=${ad} maxlength="14" autocomplete="off" placeholder="Örneğin Mert" onInput=${e => setAd(e.target.value)} />
        <${KafaSecici} av=${av} bant=${bant} sec=${(a, b) => { setAv(a); setBant(b); }} />
        ${S.hata && html`<p class="hata" role="alert">${S.hata}</p>`}
        <div class=${'yollar ' + (davetli ? 'davetli' : '')}>
          <button type=${davetli ? 'button' : 'submit'} class=${'dugme ' + (davetli ? '' : 'ana')} disabled=${!!S.mesgul} onClick=${davetli ? basla(true) : null}>${S.mesgul === 'kur' ? 'Oda kuruluyor…' : 'Oda kur'}</button>
          <div class="katil">
            <input aria-label="Oda kodu" class="kod" value=${kod} placeholder="KODU" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" onInput=${e => setKod(e.target.value = kodTemizle(e.target.value))} onKeyDown=${e => e.key === 'Enter' && basla(false)(e)} />
            <button type=${davetli ? 'submit' : 'button'} class=${'dugme ' + (davetli ? 'ana' : '')} disabled=${!!S.mesgul} onClick=${davetli ? null : basla(false)}>${S.mesgul === 'gir' ? 'Giriliyor…' : 'Odaya katıl'}</button>
          </div>
        </div>
      </form>
      <button class="baglanti" onClick=${() => setNasil(true)}>Nasıl oynanır?</button>
    </section>
    ${nasil && html`<${NasilOynanir} kapat=${() => setNasil(false)} />`}
  </main>`;
}

// ---------- lobi ----------
const sureYazi = s => s ? (s < 60 ? `${s} sn` : s % 60 ? `${s / 60} dk`.replace('.', ',') : `${s / 60} dk`) : 'Süresiz';
const SORU_AYAR = [
  ['soru', 'Kaç soru', x => x],
  ['soruSure', 'Soru süresi', sureYazi],
  ['zorluk', 'Zorluk', x => ZORLUK.find(z => z[0] === x)[1]],
];
const AYARLAR = [
  ['kart', 'Tahtadaki kart', x => x],
  ['sure', 'Sıra süresi', sureYazi],
  ['el', 'Kaç el', x => x],
  ['tur', 'Bir elde en fazla tur', x => x || 'Sınırsız'],
  ['hak', 'Tahmin hakkı', x => x || 'Sınırsız'],
];

function OzelKonu({ kapat }) {
  const eski = (() => { try { return JSON.parse(oku('bk-ozel', 'null')); } catch { return null; } })();
  const [ad, setAd] = useState(eski?.ad || '');
  const [metin, setMetin] = useState(eski?.metin || '');
  const kartlar = [...new Map(metin.split('\n').map(s => {
    const [a, r] = s.split('|').map(x => x.trim());
    return [a?.slice(0, 32), /^https:\/\/\S+$/.test(r || '') ? r : ''];
  }).filter(x => x[0])).entries()];
  return html`<${Pencere} kapat=${kapat} ad="Kendi konun">
    <h2>Kendi konunu yaz</h2>
    <p>Her satıra bir kart. Resim de olsun istersen adın yanına <code>|</code> koyup resmin https adresini yapıştır.</p>
    <label for="oad">Konu adı</label>
    <input id="oad" value=${ad} maxlength="24" placeholder="Bizim tayfa" onInput=${e => setAd(e.target.value)} />
    <label for="okart">Kartlar (${kartlar.length} tane, en az 6)</label>
    <textarea id="okart" rows="9" placeholder=${'Mert\nMatematik hocası\nKantinci abi'} value=${metin} onInput=${e => setMetin(e.target.value)}></textarea>
    <div class="yanyana">
      <button class="dugme" onClick=${kapat}>Vazgeç</button>
      <button class="dugme ana" disabled=${kartlar.length < 6} onClick=${() => { yaz('bk-ozel', JSON.stringify({ ad, metin })); gonder({ t: 'ozel', ozel: { ad: ad.trim() || 'Kendi konumuz', kartlar } }); kapat(); }}>Konuyu ekle</button>
    </div>
  <//>`;
}

const RAFLAR = [
  ['anime', 'Anime', k => k.grup === 'anime'],
  ['ekran', 'Film, dizi, oyun', k => EKRAN.has(k.id)],
  ['hayat', 'Gerçek hayat', k => k.grup !== 'anime' && !EKRAN.has(k.id)],
];
const EKRAN = new Set(['filmler', 'diziler', 'turk-filmleri', 'turk-dizileri', 'cizgi-film', 'super-kahramanlar', 'oyunlar']);
const HAZIR_AYAR = [
  ['Hızlı', { kart: 10, sure: 30, el: 2, tur: 8 }],
  ['Klasik', { kart: 15, sure: 60, el: 3, tur: 10 }],
  ['Uzun', { kart: 20, sure: 90, el: 5, tur: 15 }],
];
const TEMALAR = [['petrol', 'Petrol'], ['gece', 'Gece'], ['visne', 'Vişne'], ['orman', 'Orman']];

/** Masanın arkasında oturan oyuncular: lobi, oyun ve el sonunda ortak */
function Ucan({ id }) {
  return S.ucan.filter(t => t.id === id).map(t => html`<span class="ucan" key=${t.n}>${t.e}</span>`);
}

function Onerenler({ l }) {
  return l.length > 0 && html`<span class="onerenler" title=${l.map(p => p.ad).join(', ') + ' istiyor'}>${l.slice(0, 4).map(p => html`<${Kafa} key=${p.id} av=${p.av} bant=${p.bant} bos />`)}</span>`;
}

function KonuKutusu({ k, secili, host, onerenler, tikla }) {
  const kapak = useMemo(() => k.kartlar.filter(x => x[1]).slice(0, 3), [k]);
  return html`<button class=${'kutu ' + (secili ? 'secili' : '')} aria-pressed=${host ? secili : onerenler.some(p => p.benim)} onClick=${tikla}>
    <span class=${'yelpaze ' + (k.sigdir ? 'duz' : '')} style=${`--oran:${k.oran}`} aria-hidden="true">${[1, 0, 2].map(i => kapak[i] && html`<span key=${i}><${Resim} kart=${kapak[i]} sigdir=${k.sigdir} /></span>`)}</span>
    <b>${k.ad}</b><small>${k.kartlar.length} kart</small>
    <${Onerenler} l=${onerenler} />
    ${secili && html`<i class="tik" aria-hidden="true">✓</i>`}
  </button>`;
}

function Lobi({ v }) {
  const ben = v.oyuncular.find(p => p.id === v.ben), host = ben.host;
  const [ozel, setOzel] = useState(false);
  const [kilik, setKilik] = useState(false);
  const [raf, setRaf] = useState('anime');
  const taslak = useRef(null); // art arda seçimlerde sunucu cevabını beklemeden birleştir
  const ayar = a => gonder({ t: 'ayar', ayar: a });
  const sec = new Set(v.ayar.konular);
  const degis = id => { sfx.pop(); if (!host) return gonder({ t: 'oner', konu: id }); const son = new Set(S.v.ayar.konular); son.delete(id) || son.add(id); ayar({ konular: [...son] }); }; // S.v: çizim beklenmeden gelen ikinci tıklama ilkini ezmesin
  const davet = location.origin + location.pathname + '#' + S.oda?.kod;
  const kopyala = async () => { try { await navigator.clipboard.writeText(davet); bildir('Davet linki kopyalandı, Discord\'a yapıştır', 'iyi'); } catch { prompt('Linki kopyala:', davet); } };
  const kisi = v.oyuncular.filter(p => p.on).length;
  const misafir = v.oyuncular.filter(p => p.on && !p.host), hazir = misafir.filter(p => p.hazir).length;
  const quiz = v.ayar.mod === 'tahmin', turler = new Set(v.ayar.turler);
  const turDegis = id => { sfx.pop(); const son = new Set(S.v.ayar.turler); son.delete(id) || son.add(id); ayar({ turler: [...son] }); };
  const engel = quiz ? (!S.sorular ? 'Sorular yüklenemedi, sayfayı yenile' : turler.size ? '' : 'En az bir soru türü seç') : kisi < 2 ? 'Başlamak için en az 2 kişi lazım' : !sec.size ? 'En az bir konu seç' : '';
  const konular = S.konular || [];
  const oneren = id => v.oyuncular.filter(p => p.oner?.includes(id)).map(p => ({ ...p, benim: p.id === v.ben }));
  const secilenler = quiz ? TURLER.filter(t => turler.has(t.id)) : [...konular.filter(k => sec.has(k.id)), ...(v.ozel && sec.has('ozel') ? [{ id: 'ozel', ad: v.ozel.ad, emoji: '✏️' }] : [])];

  return html`<main class="lobi">
    <section class="sahne-lobi">
      <div class="oda-kodu"><span>Oda kodu</span><strong>${S.oda?.kod}</strong>
        <button class="dugme" onClick=${kopyala}>Davet linkini kopyala</button></div>
      <ul class=${'sira-kafa ' + (v.oyuncular.length > 6 ? 'kalabalik' : '')}>
        ${v.oyuncular.map(p => {
          const benim = p.id === v.ben;
          return html`<li key=${p.id} class=${(p.on ? '' : 'kopuk ') + (p.hazir || p.host ? 'hazir' : '')}>
          ${benim ? html`<button class="kilik" title="Kafanı değiştir" aria-label="Kafanı değiştir" onClick=${() => { taslak.current = { av: ben.av, bant: ben.bant }; setKilik(true); }}><${Kafa} av=${p.av} bant=${p.bant} govde gizli /><i aria-hidden="true">✎</i></button>` : html`<${Kafa} av=${p.av} bant=${p.bant} govde gizli />`}
          <span class="isimlik"><b>${p.ad}</b><small>${!p.on ? 'Koptu' : p.host ? 'Oda sahibi' : p.hazir ? 'Hazır' : 'Bekliyor'}</small></span>
          ${host && !p.host && html`<button class="at" aria-label=${p.ad + ' adlı oyuncuyu çıkar'} title="Odadan çıkar" onClick=${() => gonder({ t: 'at', id: p.id })}>✕</button>`}
          <${Ucan} id=${p.id} />
        </li>`; })}
        ${Array.from({ length: Math.max(0, 4 - v.oyuncular.length) }, (_, i) => html`<li key=${'bos' + i} class="bos-yer"><button onClick=${kopyala} aria-label="Boş yer, davet linkini kopyala"><i>+</i></button><span class="isimlik"><b>Boş yer</b><small>Davet et</small></span></li>`)}
      </ul>
      <div class="tepkiler">${['👋', '😂', '🔥', '💀'].map(e => html`<button key=${e} aria-label=${'Tepki ' + e} onClick=${() => S.oda.tepki(e)}>${e}</button>`)}</div>
    </section>

    <section class="konu-raf">
      <div class="modlar" role="group" aria-label="Oyun modu">${[['kim', '🤔', 'Ben Kimim', 'Kart alnında, sorarak bul'], ['tahmin', '⚡', 'Anime Tahmin', 'Hızlı ol, animeyi ilk sen bil']].map(([id, e, ad, alt]) => html`<button key=${id} disabled=${!host} aria-pressed=${v.ayar.mod === id} class=${v.ayar.mod === id ? 'secili' : ''} onClick=${() => { ayar({ mod: id }); sfx.flip(); }}><i aria-hidden="true">${e}</i><span><b>${ad}</b><small>${alt}</small></span></button>`)}</div>
      ${quiz ? html`<div class="baslik"><h2>Hangi sorular gelsin?</h2><p>${host ? 'İstemediğini kapat' : 'Oda sahibi seçiyor'}</p>
        ${host && html`<button class="baglanti" onClick=${() => ayar({ turler: turler.size === TURLER.length ? [TURLER[0].id] : TURLER.map(t => t.id) })}>${turler.size === TURLER.length ? 'Temizle' : 'Hepsini seç'}</button>`}</div>
      <div class="kutular turler">${TURLER.map(t => html`<button key=${t.id} disabled=${!host} aria-pressed=${turler.has(t.id)} class=${'kutu ' + (turler.has(t.id) ? 'secili' : '')} onClick=${() => turDegis(t.id)}><span class="kalem" aria-hidden="true">${t.emoji}</span><b>${t.ad}</b>${turler.has(t.id) && html`<i class="tik" aria-hidden="true">✓</i>`}</button>`)}</div>` : html`
      <div class="baslik"><h2>Ne oynuyoruz?</h2>
        <p>${!host ? 'İstediğin konuya dokun, oda sahibi görsün' : sec.size > 1 ? 'Her el seçilenlerden biri gelir' : 'Birden fazla seçebilirsin'}</p>
      </div>
      <div class="sekmeler" role="group" aria-label="Konu türü">${RAFLAR.map(([id, ad, f]) => { const n = konular.filter(k => f(k) && sec.has(k.id)).length + (id === 'hayat' && sec.has('ozel') ? 1 : 0); return html`<button key=${id} aria-pressed=${raf === id} class=${raf === id ? 'secili' : ''} onClick=${() => setRaf(id)}>${ad}${n > 0 && html`<i>${n}</i>`}</button>`; })}
        ${host && html`<button class="zar" onClick=${() => { const b = konular.filter(k => !sec.has(k.id)), h = b.length ? b : konular, k = h[Math.floor(Math.random() * h.length)]; if (!k) return; sfx.flip(); ayar({ konular: [k.id] }); setRaf(RAFLAR.find(r => r[2](k))[0]); }}>Rastgele seç</button>
          <button class="zar" onClick=${() => ayar({ konular: sec.size >= konular.length ? ['anime-karakterleri'] : konular.map(k => k.id) })}>${sec.size >= konular.length ? 'Temizle' : 'Hepsini seç'}</button>`}
      </div>
      <div class="kutular">
        ${konular.filter(RAFLAR.find(r => r[0] === raf)[2]).map(k => html`<${KonuKutusu} key=${k.id} k=${k} secili=${sec.has(k.id)} host=${host} onerenler=${oneren(k.id)} tikla=${() => degis(k.id)} />`)}
        ${raf === 'hayat' && v.ozel && html`<button class=${'kutu yazili ' + (sec.has('ozel') ? 'secili' : '')} aria-pressed=${host ? sec.has('ozel') : !!ben.oner?.includes('ozel')} onClick=${() => degis('ozel')}><${Onerenler} l=${oneren('ozel')} /><span class="kalem">✏️</span><b>${v.ozel.ad}</b><small>${v.ozel.adet} kart</small>${sec.has('ozel') && html`<i class="tik">✓</i>`}</button>`}
        ${raf === 'hayat' && host && html`<button class="kutu ekle" onClick=${() => setOzel(true)}><b>${v.ozel ? 'Kendi konunu düzenle' : 'Kendi konunu yaz'}</b><small>Sınıf, arkadaş grubu, ne istersen</small></button>`}
      </div>`}
    </section>

    <section class="kurallar">
      <h2>Oyun ayarları</h2>
      ${!quiz && html`<div class="hazir-ayar">${HAZIR_AYAR.map(([ad, a]) => { const o = Object.keys(a).every(k => v.ayar[k] === a[k]); return html`<button key=${ad} disabled=${!host} aria-pressed=${o} class=${o ? 'secili' : ''} onClick=${() => { ayar(a); sfx.pop(); }}>${ad}</button>`; })}</div>`}
      <div class="ayarlar">
        ${(quiz ? SORU_AYAR : AYARLAR).map(([k, ad, yazi]) => {
          const s = SECENEK[k], i = s.indexOf(v.ayar[k]);
          return html`<div class="ayar" key=${k}><span>${ad}</span>
            ${host && html`<button aria-label=${ad + ' azalt'} disabled=${i <= 0} onClick=${() => ayar({ [k]: s[i - 1] })}>−</button>`}
            <output>${yazi(v.ayar[k])}</output>
            ${host && html`<button aria-label=${ad + ' artır'} disabled=${i >= s.length - 1} onClick=${() => ayar({ [k]: s[i + 1] })}>+</button>`}
          </div>`;
        })}
        ${!quiz && html`<label class="ayar"><span>Aynı kart iki kişiye çıkabilir</span><input type="checkbox" disabled=${!host} checked=${v.ayar.ayniKart} onChange=${e => ayar({ ayniKart: e.target.checked })} /></label>
        <label class="ayar"><span>Tek kişi kalınca el bitsin</span><input type="checkbox" disabled=${!host} checked=${v.ayar.sonKisi} onChange=${e => ayar({ sonKisi: e.target.checked })} /></label>`}
        <div class="ayar"><span>Masa rengi</span><div class="temalar">${TEMALAR.map(([id, ad]) => html`<button key=${id} data-tema=${id} disabled=${!host} title=${ad} aria-label=${ad} aria-pressed=${v.ayar.tema === id} class=${v.ayar.tema === id ? 'secili' : ''} onClick=${() => ayar({ tema: id })}><i></i></button>`)}</div></div>
      </div>
    </section>

    <div class="basla">
      <p class="secilenler">${secilenler.length ? html`${secilenler.slice(0, 4).map(k => html`<span key=${k.id}>${k.emoji} ${k.ad}</span>`)}${secilenler.length > 4 && html`<span>+${secilenler.length - 4} ${quiz ? 'tür' : 'konu'}</span>`}` : quiz ? 'Henüz soru türü seçilmedi' : 'Henüz konu seçilmedi'}</p>
      <p class="hazir-say">${engel || (host ? (hazir === misafir.length ? 'Herkes hazır' : `${hazir}/${misafir.length} kişi hazır`) : ben.hazir ? 'Oda sahibi başlatınca açılacak' : 'Hazır olunca bas')}</p>
      ${host
        ? html`<button class="dugme ana buyuk" disabled=${!!engel} onClick=${() => gonder({ t: 'basla' })}>Oyunu başlat</button>`
        : html`<button class=${'dugme buyuk ' + (ben.hazir ? '' : 'ana')} aria-pressed=${!!ben.hazir} onClick=${() => { gonder({ t: 'hazir', hazir: !ben.hazir }); sfx.pop(); }}>${ben.hazir ? 'Hazır değilim' : 'Hazırım'}</button>`}
    </div>
    ${ozel && html`<${OzelKonu} kapat=${() => setOzel(false)} />`}
    ${kilik && html`<${Pencere} kapat=${() => setKilik(false)} ad="Kafanı değiştir"><${KafaSecici} av=${taslak.current.av} bant=${taslak.current.bant} sec=${(av, bant) => { taslak.current = { av, bant }; ciz(); yaz('bk-av', av); yaz('bk-bant', bant); const o = oturum.oku(); if (o) oturum.yaz({ ...o, av, bant }); gonder({ t: 'av', av, bant }); }} /><button class="dugme ana" onClick=${() => setKilik(false)}>Tamam</button><//>`}
  </main>`;
}

// ---------- oyun ----------
function Sayac({ elde, sure, benim }) {
  const [, t] = useState(0);
  const son = useRef(0);
  useEffect(() => { const i = setInterval(() => t(x => x + 1), 200); return () => clearInterval(i); }, []);
  if (elde.bitis == null) return null;
  const kalan = elde.duraklat ? elde.kalan : Math.min(sure * 1000, elde.bitis - performance.now());
  const s = Math.max(0, Math.ceil(kalan / 1000));
  if (benim && !elde.duraklat && s <= 5 && s > 0 && son.current !== s) { son.current = s; sfx.tick(); }
  return html`<div class=${'sayac ' + (s <= 10 ? 'az' : '')} role="timer" aria-label=${s + ' saniye kaldı'}><i style=${`transform:scaleX(${Math.max(0, kalan / (sure * 1000))})`}></i><b>${s}</b></div>`;
}

// Afişlerde yazı kesilmesin; karakter ve kişi fotoğrafları biraz daha geniş durabilir
const AFIS = new Set(['animeler', 'anime-opening', 'filmler', 'diziler', 'turk-filmleri', 'turk-dizileri', 'oyunlar']);
function Tepsi({ v, sec, setSec, tahminde, giris }) {
  const { elde } = v, top = elde.kartlar.length;
  const [gizle, setGizle] = useState(oku('bk-gizle', '') === '1');
  const [kalkiyor, setKalkiyor] = useState(false);
  const onceki = useRef(giris);
  useEffect(() => {
    if (onceki.current && !giris) { setKalkiyor(true); const z = setTimeout(() => setKalkiyor(false), 1300); onceki.current = giris; return () => clearTimeout(z); }
    onceki.current = giris;
  }, [giris]);
  const acik = top - tahta.kapali.size, sakla = gizle && !tahminde && acik > 0;
  const n = sakla ? acik : top;
  const kutu = useRef();
  const [olcu, setOlcu] = useState(null);
  const [a, b] = elde.konu.oran.split('/').map(Number), oran = a / b < .7 && !AFIS.has(elde.konu.id) ? .8 : a / b;
  // Kartları kaydırmadan sığdıracak en iri dizilimi bul
  useLayoutEffect(() => {
    const hesap = () => {
      const G = kutu.current.clientWidth - 28, mobil = innerWidth < 760;
      const Y = mobil ? 1e5 : kutu.current.clientHeight - 88;
      const ara = mobil ? 7 : 12, ad = 34;
      let iyi = { w: 0, k: 3 };
      if (mobil) { const k = oran > 1.2 ? 2 : innerWidth > 520 ? 4 : 3; iyi = { k, w: (G - ara * (k - 1)) / k }; }
      else for (let k = 3; k <= n; k++) {
        const s = Math.ceil(n / k);
        const w = Math.min((G - ara * (k - 1)) / k, ((Y - ara * (s - 1)) / s - ad) * oran);
        if (w > iyi.w) iyi = { w, k };
      }
      setOlcu({ k: iyi.k, w: Math.max(70, Math.floor(iyi.w)), ara });
    };
    hesap();
    const g = new ResizeObserver(hesap); g.observe(kutu.current);
    return () => g.disconnect();
  }, [n, oran]);
  const sira = useMemo(() => dizilim(top, v.ben + v.elNo + elde.kartlar[0][0]), [top, v.ben, v.elNo, elde.kartlar[0][0]]);
  const yanlis = new Set(elde.yanlislarim);
  const tikla = i => {
    if (tahminde) { if (!yanlis.has(i)) { setSec(i); sfx.pop(); } return; }
    const k = tahta.kapali.has(i);
    k ? sfx.unflip() : sfx.flip();
    kapaliYap(i, !k);
  };
  return html`<div class=${`tepsi ${tahminde ? 'tahminde' : ''} ${giris ? 'giriste' : ''} ${kalkiyor ? 'kalkiyor' : ''}`} ref=${kutu}>
    ${olcu && html`<div class="izgara" style=${`max-width:${olcu.k * (olcu.w + olcu.ara) - olcu.ara + 1}px;gap:${olcu.ara}px;--tas:${olcu.w}px;--oran:${oran}`}>
      ${(sakla ? sira.filter(i => !tahta.kapali.has(i)) : sira).map((i, j) => {
        const kapali = tahta.kapali.has(i), kart = elde.kartlar[i];
        return html`<button key=${i} class=${`tas ${kapali ? 'kapali' : ''} ${sec === i ? 'secili' : ''} ${yanlis.has(i) ? 'yanlis' : ''}`}
          aria-pressed=${tahminde ? sec === i : kapali} aria-label=${kart[0] + (kapali ? ', kapalı' : '')} title=${kart[0]} style=${`--i:${j}`} onClick=${() => tikla(i)}
          onContextMenu=${e => { e.preventDefault(); yenile({ buyuk: { kart, konu: elde.konu } }); }}>
          <span class="yuva">${kart[0]}</span>
          <span class="kapak"><span class="resim"><${Resim} kart=${kart} sigdir=${elde.konu.sigdir} /></span><span class="ad">${kart[0]}</span></span>
        </button>`;
      })}
    </div>`}
    <div class="tepsi-alt"><span>${acik} / ${top} kart açık</span>
      ${acik < top && !tahminde && html`${acik > 0 && html`<button onClick=${() => { yaz('bk-gizle', gizle ? '' : '1'); setGizle(!gizle); }}>${gizle ? 'Kapalıları göster' : 'Kapalıları gizle'}</button>`}
      <button onClick=${() => { sfx.unflip(); hepsiniAc(); }}>Hepsini aç</button>`}</div>
  </div>`;
}

const DURUM = p => p.durum === 'bildi' ? `${p.derece}. bildi, +${p.kazandi}` : p.durum === 'elendi' ? 'Hakkı bitti' : p.durum === 'izliyor' ? 'Sonraki elde' : null;

function Masa({ v }) {
  const { elde } = v;
  const sirali = [...elde.sira.map(id => v.oyuncular.find(p => p.id === id)).filter(Boolean), ...v.oyuncular.filter(p => !elde.sira.includes(p.id))];
  return html`<ul class=${'masa ' + (sirali.length > 6 ? 'kalabalik' : '')}>
    ${sirali.map(p => {
      const kart = p.kart >= 0 ? elde.kartlar[p.kart] : null;
      const cevap = S.cevap[p.id];
      return html`<li key=${p.id} class=${`${p.id === elde.siraKimde ? 'sirada' : ''} ${p.durum} ${p.on ? '' : 'kopuk'}`}>
        <button disabled=${!kart} aria-label=${kart ? `${p.ad}: ${kart[0]}` : p.ad} onClick=${() => yenile({ buyuk: { kart, konu: elde.konu, ad: p.ad } })}>
          <${Kafa} av=${p.av} bant=${p.bant} govde kart=${kart} konu=${elde.konu} gizli=${!kart && p.kart === -1} bos=${p.kart == null} />
        </button>
        ${cevap && html`<span class=${'cevap ' + cevap}>${cevap === 'evet' ? 'Evet' : 'Hayır'}</span>`}
        <span class="isimlik"><b>${p.id === v.ben ? 'Sen' : p.ad}</b>
        <small>${!p.on ? 'Koptu' : DURUM(p) || (kart ? kart[0] : `${p.kalanKart ?? '?'} kart açık`)}</small></span>
        <${Ucan} id=${p.id} />
      </li>`;
    })}
  </ul>`;
}

function PuanListesi({ v }) {
  const s = [...v.oyuncular].sort((a, b) => b.puan - a.puan);
  return html`<ol class="puanlar">${s.map(p => html`<li key=${p.id} class=${p.id === v.ben ? 'ben' : ''}>
    <span>${1 + s.filter(x => x.puan > p.puan).length}</span><${Kafa} av=${p.av} bant=${p.bant} bos /><b>${p.ad}</b><strong>${p.puan}</strong></li>`)}</ol>`;
}
const LOG = {
  gec: () => 'geçti', sure: () => 'süreyi doldurdu', atla: () => 'atlandı', elendi: () => 'tahmin hakkını bitirdi',
  yanlis: k => `"${k}" dedi, değil`, bildi: k => `bildi: ${k}`,
};

/** Kişisel not defteri, yalnızca bu cihazda ve bu elde kalır */
function Notlar({ anahtar }) {
  const al = () => { try { const n = JSON.parse(sessionStorage.getItem('bk-not')); return n?.a === anahtar ? n.m : ''; } catch { return ''; } };
  const [m, setM] = useState(al);
  useEffect(() => setM(al()), [anahtar]);
  return html`<textarea class="notlar" rows="3" aria-label="Notların" placeholder="Erkek, saçı sarı değil…" value=${m} onInput=${e => { setM(e.target.value); try { sessionStorage.setItem('bk-not', JSON.stringify({ a: anahtar, m: e.target.value })); } catch {} }}></textarea>`;
}

function OyunEkrani({ v }) {
  const { elde } = v, ben = v.oyuncular.find(p => p.id === v.ben);
  const [tahminde, setTahminde] = useState(false);
  const [sec, setSec] = useState(null);
  const [giris, setGiris] = useState(true);
  tahtaAc(v);
  const siram = elde.siraKimde === v.ben && ben.durum === 'oynuyor';
  const sirada = v.oyuncular.find(p => p.id === elde.siraKimde);
  useEffect(() => { setTahminde(false); setSec(null); }, [elde.hamle, v.elNo]);
  useEffect(() => {
    const k = elde.basla - performance.now();
    if (k <= 0) { setGiris(false); return; }
    setGiris(true);
    const z = setTimeout(() => { setGiris(false); if (S.v?.elde?.siraKimde === S.v?.ben) sfx.turn(); }, k);
    return () => clearTimeout(z);
  }, [v.elNo]);
  useEffect(() => { if (!tahminde) return; const f = e => e.key === 'Escape' && (setTahminde(false), setSec(null)); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [tahminde]);
  const hak = v.ayar.hak ? v.ayar.hak - ben.yanlis : null;

  return html`<main class="oyun">
    <${Masa} v=${v} />
    <${Tepsi} v=${v} sec=${sec} setSec=${setSec} tahminde=${tahminde} giris=${giris} />
    <aside>
      <h2>Puanlar</h2><${PuanListesi} v=${v} />
      <h2>Notların</h2><${Notlar} anahtar=${tahta.anahtar} />
      <h2>Olanlar</h2>
      <ul class="olanlar">${[...elde.log].reverse().slice(0, 14).map(l => html`<li key=${l.n} class=${l.t}><b>${l.id === v.ben ? 'Sen' : l.ad}</b> ${LOG[l.t]?.(l.kart != null ? elde.kartlar[l.kart][0] : '')}</li>`)}
        ${!elde.log.length && html`<li>Henüz kimse hamle yapmadı.</li>`}</ul>
      ${ben.host && html`<div class="yonet"><h2>Oda sahibi</h2>
        <button onClick=${() => gonder({ t: 'dur' })}>${elde.duraklat ? 'Devam ettir' : 'Duraklat'}</button>
        <button onClick=${() => gonder({ t: 'atla' })}>Sırayı atla</button>
        <button onClick=${() => gonder({ t: 'bitir' })}>Eli bitir</button>
      </div>`}
    </aside>
    <footer class=${siram ? 'siram' : ''}>
      <${Sayac} elde=${elde} sure=${v.ayar.sure} benim=${siram} />
      <div class="durum">
        <strong>${elde.duraklat ? 'Oyun duraklatıldı' : tahminde ? (sec == null ? 'Sence sen hangisisin? Tahtadan seç' : `Sen ${elde.kartlar[sec][0]} misin?`)
          : siram ? 'Sıra sende, sorunu sor' : ben.durum === 'bildi' ? `Bildin! Sen ${elde.kartlar[ben.kart][0]} imişsin` : `Sıra: ${sirada?.ad}`}</strong>
        <span>${tahminde ? 'Yanlışsa sıran geçer' : `Tur ${elde.tur}${v.ayar.tur ? ' / ' + v.ayar.tur : ''}${hak != null && ben.durum === 'oynuyor' ? `, ${hak} tahmin hakkın var` : ''}`}</span>
      </div>
      ${siram && !elde.duraklat && !giris ? html`<div class="hamle">
        ${tahminde
          ? html`<button class="dugme" onClick=${() => { setTahminde(false); setSec(null); }}>Vazgeç</button>
              <button class="dugme ana" disabled=${sec == null} onClick=${() => { gonder({ t: 'tahmin', kart: sec, hamle: elde.hamle }); setTahminde(false); }}>Evet, benim</button>`
          : html`<button class="dugme" onClick=${() => gonder({ t: 'gec', hamle: elde.hamle })}>Geç</button>
              <button class="dugme ana" onClick=${() => { setTahminde(true); setSec(null); }}>Tahmin et</button>`}
      </div>` : html`<div class="tepkiler">${sirada && sirada.id !== v.ben && !giris && html`<button class="soz evet" aria-pressed=${S.cevap[v.ben] === 'evet'} onClick=${() => S.oda.tepki(`evet:${v.elNo}:${elde.hamle}`)}>Evet</button><button class="soz hayir" aria-pressed=${S.cevap[v.ben] === 'hayir'} onClick=${() => S.oda.tepki(`hayir:${v.elNo}:${elde.hamle}`)}>Hayır</button>`}${['😂', '🤔', '🔥', '💀'].map(e => html`<button key=${e} aria-label=${'Tepki ' + e} onClick=${() => S.oda.tepki(e)}>${e}</button>`)}</div>`}
    </footer>
    ${giris && elde.basla > performance.now() && html`<div class="tanitim"><div><span class="yelpaze" style=${`--oran:${elde.konu.oran}`}>${elde.kartlar.filter(k => k[1]).slice(0, 5).map((k, i) => html`<span key=${i} style=${`--k:${i}`}><${Resim} kart=${k} sigdir=${elde.konu.sigdir} /></span>`)}</span><p>${v.elNo}. el / ${v.ayar.el}</p><h2>${elde.konu.ad}</h2></div></div>`}
  </main>`;
}

// ---------- el sonu ve final ----------
function ElSonu({ v }) {
  const host = v.oyuncular.find(p => p.id === v.ben).host, son = v.elNo >= v.ayar.el;
  const s = v.oyuncular.filter(p => p.kart != null).sort((a, b) => (a.derece || 99) - (b.derece || 99) || b.puan - a.puan);
  return html`<main class=${'elsonu ' + (s.length > 6 ? 'cok' : '')}>
    <h1>${s.some(p => p.derece) ? `${s[0].ad} ilk bildi` : 'Bu eli kimse bilemedi'}</h1>
    <ul class="acilan">${s.map(p => html`<li key=${p.id} class=${p.durum}>
      <${Kafa} av=${p.av} bant=${p.bant} govde kart=${v.elde.kartlar[p.kart]} konu=${v.elde.konu} />
      <span class="isimlik"><b>${p.ad}</b><small>${v.elde.kartlar[p.kart][0]}</small></span>
      <strong>${p.derece ? '+' + p.kazandi : '0'}</strong><small>${p.derece ? `${p.bildigiTur}. turda bildi` : 'Bilemedi'}</small>
    </li>`)}</ul>
    <section class="genel"><h2>Puan durumu</h2><${PuanListesi} v=${v} /></section>
    ${host ? html`<button class="dugme ana buyuk" onClick=${() => gonder({ t: 'sonraki' })}>${son ? 'Sonuçları göster' : 'Sonraki el'}</button>` : html`<p>${son ? 'Oda sahibi sonuçları açacak.' : 'Oda sahibi sonraki eli başlatacak.'}</p>`}
  </main>`;
}

/** Oyun boyunca birikenlerden küçük unvanlar */
function unvanlar(oy) {
  const enCok = (f, en = 1) => { const m = Math.max(...oy.map(f)); const k = oy.filter(p => f(p) === m); return m >= en && k.length === 1 ? [k[0], m] : null; };
  const l = [];
  const ekle = (ad, r, yazi) => { if (r && l.length < 4) l.push({ ad, p: r[0], yazi: yazi(r[1]) }); };
  ekle('Şimşek', enCok(p => p.ist.hizli ? 1000 - p.ist.hizli : 0), n => `${1000 - n}. turda bildi`);
  ekle('Bol keseden', enCok(p => p.ist.yanlis, 2), n => `${n} yanlış tahmin`);
  ekle('Hızlı parmak', enCok(p => p.ist.ms ? 1e6 - p.ist.ms : 0), n => `${((1e6 - n) / 1000).toFixed(1).replace('.', ',')} saniyede bildi`);
  ekle('Temkinli', enCok(p => p.ist.gec, 3), n => `${n} kez pas geçti`);
  ekle('Hep önde', enCok(p => p.ist.ilk, 2), n => `${n} kez ilk bilen`);
  return l;
}

function Final({ v }) {
  const odul = v.oyuncular.every(p => p.ist) ? unvanlar(v.oyuncular) : [];
  const host = v.oyuncular.find(p => p.id === v.ben).host;
  const s = [...v.oyuncular].sort((a, b) => b.puan - a.puan);
  const birinci = s.filter(p => p.puan === s[0].puan);
  return html`<main class="final">
    <h1>${s[0].puan === 0 ? 'Kimse puan alamadı' : birinci.length > 1 ? `Berabere: ${birinci.map(p => p.ad).join(' ve ')}` : `${s[0].ad} kazandı!`}</h1>
    <div class="kursu">${[1, 0, 2].map(i => s[i] && html`<div class=${'b' + (i + 1)} key=${s[i].id}>
      <${Kafa} av=${s[i].av} bant=${s[i].bant} govde kart=${[`${1 + s.filter(x => x.puan > s[i].puan).length}.`, '']} />
      <span class="basamak"><b>${s[i].ad}</b><strong>${s[i].puan}</strong></span></div>`)}</div>
    ${odul.length > 0 && html`<ul class="unvanlar">${odul.map(o => html`<li key=${o.ad}><${Kafa} av=${o.p.av} bant=${o.p.bant} bos /><span><strong>${o.ad}</strong><b>${o.p.ad}</b><small>${o.yazi}</small></span></li>`)}</ul>`}
    ${s.length > 3 && html`<section class="genel"><${PuanListesi} v=${v} /></section>`}
    ${host ? html`<button class="dugme ana buyuk" onClick=${() => gonder({ t: 'lobi' })}>Lobiye dön</button>` : html`<p>Oda sahibi lobiye dönünce yeni oyun kurulabilir.</p>`}
  </main>`;
}

// ---------- kabuk ----------
const PARCA = { Kafa, Ucan, Sayac, PuanListesi };
const tepkiYolla = e => S.oda?.tepki(e);
function Uygulama() {
  const [, z] = useState(0);
  const [nasil, setNasil] = useState(false);
  const [cikis, setCikis] = useState(false);
  ciz = () => z(x => x + 1);
  const v = S.v;
  document.documentElement.dataset.tema = S.ekran === 'giris' || !v ? 'petrol' : v.ayar.tema || 'petrol';
  if (S.ekran === 'giris' || !v || !S.oda) return html`<${Giris} />`;
  const host = v.oyuncular.find(p => p.id === v.ben)?.host;
  const Ekran = { lobi: Lobi, oyun: OyunEkrani, elsonu: ElSonu, final: Final, soru: SoruEkrani, cevap: SoruEkrani }[v.asama];
  return html`<div class=${'kabuk a-' + (v.soru ? 'oyun' : v.asama)}>
    <header>
      <span class="logo">Ben kimim?</span>
      ${v.asama !== 'lobi' && html`<span class="bilgi">${v.soru || !v.elde ? html`⚡ Anime Tahmin${v.soru && html`<i>Soru ${v.soru.no}/${v.soru.toplam}</i>`}` : html`${v.elde.konu.emoji} ${v.elde.konu.ad}<i>El ${v.elNo}/${v.ayar.el}</i>`}</span>`}
      <span class="sag">
        ${v.asama !== 'lobi' && html`<span class="oda-k">${S.oda?.kod}</span>`}
        <button class="ikon" aria-label="Nasıl oynanır" title="Nasıl oynanır" onClick=${() => setNasil(true)}>?</button>
        <${SesDugmesi} />
        <button class="ikon" aria-label="Odadan çık" title="Odadan çık" onClick=${() => setCikis(true)}>✕</button>
      </span>
    </header>
    ${!S.hostVar && html`<p class="kopma" role="status">Oda sahibine ulaşamıyorum, bağlantı gelince oyun kaldığı yerden sürecek.</p>`}
    <${Ekran} v=${v} anime=${S.sorular?.anime} gonder=${gonder} tepki=${tepkiYolla} parca=${PARCA} />
    ${(v.asama === 'oyun' || v.asama === 'elsonu') && html`<${Sahne} />`}
    <div class="bildirimler" aria-live="polite">${S.bildirim.map(b => html`<p key=${b.n} class=${b.tip}>${b.yazi}</p>`)}</div>
    ${nasil && html`<${NasilOynanir} mod=${v.ayar.mod} kapat=${() => setNasil(false)} />`}
    ${cikis && html`<${Pencere} kapat=${() => setCikis(false)} ad="Odadan çık">
      <h2>Odadan çıkılsın mı?</h2>
      <p>${host ? 'Oda senin tarayıcında çalışıyor. Sen çıkarsan oda herkes için kapanır.' : 'Puanın silinir. Kodla tekrar girebilirsin ama sıfırdan başlarsın.'}</p>
      <div class="yanyana"><button class="dugme" onClick=${() => setCikis(false)}>Kal</button>
      <button class="dugme ana" onClick=${() => { S.oda.cik(); history.replaceState(null, '', location.pathname); setCikis(false); yenile({ ekran: 'giris', v: null, oda: null, hata: null }); }}>${host ? 'Odayı kapat' : 'Çık'}</button></div>
    <//>`}
    ${S.buyuk && html`<${Pencere} sinif="buyuk-kart" kapat=${() => yenile({ buyuk: null })} ad=${S.buyuk.kart[0]}>
      <button class="tam" onClick=${() => yenile({ buyuk: null })} aria-label="Kapat"><${BuyukResim} kart=${S.buyuk.kart} konu=${S.buyuk.konu} />
      <b>${S.buyuk.kart[0]}</b>${S.buyuk.ad && html`<small>${S.buyuk.ad} bu kartı göremiyor olabilir, söyleme!</small>`}</button>
    <//>`}
  </div>`;
}

render(html`<${Uygulama} />`, document.getElementById('kok'));

// Sayfa yenilendiyse odaya kendiliğinden dön
const o = oturum.oku();
if (o && kodTemizle(location.hash.slice(1)) === o.kod) {
  yenile({ mesgul: 'gir' });
  Promise.all([konularHazir, sorularHazir]).then(([konular, sorular]) => odayaGir({ kod: o.kod, ad: o.ad, av: o.av, bant: o.bant, konular, sorular, olay }))
    .then(oda => yenile({ oda, mesgul: null }))
    .catch(x => { oturum.sil(); yenile({ mesgul: null, hata: HATA[x.message] || HATA.baglanti }); });
}
addEventListener('hashchange', () => { if (!S.oda) location.reload(); });
