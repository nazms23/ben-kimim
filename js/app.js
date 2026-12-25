import { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo } from '../vendor/preact.js';
import { AVATARS } from './avatars.js';
import { sfx, setMuted, isMuted } from './sfx.js';
import { SECENEK, EN_FAZLA } from './engine.js';
import { odaKur, odayaGir, kodTemizle, oturum } from './oda.js';

// ---------- ortak durum ----------
const S = { ekran: 'giris', v: null, oda: null, hostVar: true, hata: null, mesgul: null, konular: null, bildirim: [], ucan: [], buyuk: null };
let ciz = () => {};
const yenile = d => { Object.assign(S, d); ciz(); };
const oku = (k, y) => { try { return localStorage.getItem(k) ?? y; } catch { return y; } };
const yaz = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const gonder = m => S.oda?.gonder(m);
const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

const konularHazir = fetch('data/konular.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(k => (yenile({ konular: k }), k));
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
  S.v = v; S.ekran = 'oda'; S.hostVar = true; S.hata = null;
  const ben = v.oyuncular.find(p => p.id === v.ben);
  if (e) {
    if (v.asama === 'lobi' && v.oyuncular.length > e.oyuncular.length) sfx.join();
    if (v.elde && e.elde && v.elNo === e.elNo) {
      const son = e.elde.log.at(-1)?.n || 0;
      for (const l of v.elde.log) if (l.n > son) {
        const kart = l.kart != null ? v.elde.kartlar[l.kart][0] : '';
        const ad = l.id === v.ben ? null : l.ad;
        if (l.t === 'bildi') { sfx.correct(); bildir(ad ? `${ad} bildi: ${kart}` : `Bildin! Sen ${kart} imişsin`, 'iyi'); if (!ad) konfeti(60); }
        if (l.t === 'yanlis') { sfx.wrong(); bildir(ad ? `${ad} "${kart}" dedi, değilmiş` : `${kart} değilsin`, 'kotu'); if (!ad) kapaliYap(l.kart); }
        if (l.t === 'sure') bildir(ad ? `${ad} süreyi doldurdu` : 'Süren doldu, sıra geçti');
        if (l.t === 'elendi') bildir(ad ? `${ad} tahmin hakkını bitirdi` : 'Tahmin hakkın bitti, bu el puan yok', 'kotu');
      }
    }
    if (v.asama === 'oyun' && v.elde.siraKimde === v.ben && !v.elde.giris && (e.asama !== 'oyun' || e.elde.hamle !== v.elde.hamle) && ben.durum === 'oynuyor') sfx.turn();
    if (v.asama === 'final' && e.asama !== 'final') { sfx.win(); konfeti(160); }
  }
  if (e && e.asama !== v.asama) { scrollTo(0, 0); if (v.asama !== 'oyun') S.bildirim = []; }
  document.title = v.asama === 'oyun' && v.elde.siraKimde === v.ben ? 'Sıra sende! Ben Kimim?' : 'Ben Kimim?';
  ciz();
}

let tepkiNo = 0;
function tepkiGeldi({ id, e }) {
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
  if (!kart[1] || bozuk) return html`<span class="yazi-resim">${kart[0]}</span>`;
  return html`<img src=${kart[1]} alt="" draggable="false" class=${sigdir ? 'sigdir' : ''} onError=${() => setBozuk(true)} />`;
}

/** Kafa + bant + alındaki kart. Oyunun imzası bu. */
function Kafa({ av, kart, konu, gizli, bos }) {
  return html`<span class="kafa">
    ${!bos && html`<span class=${'alin ' + (gizli ? 'gizli' : '')} style=${`aspect-ratio:${konu?.oran || '3/4'}`}>
      ${gizli ? html`<b>?</b>` : html`<${Resim} kart=${kart} sigdir=${konu?.sigdir} />`}
    </span>`}
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <g dangerouslySetInnerHTML=${{ __html: AVATARS[av % AVATARS.length] }} />
      <path d="M14 42Q60 56 106 42V57Q60 71 14 57Z" fill="#ff5d5d" stroke="#102a2e" stroke-width="3.5" stroke-linejoin="round" />
    </svg>
  </span>`;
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

function NasilOynanir({ kapat }) {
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
    yaz('bk-ad', ad.trim()); yaz('bk-av', av);
    yenile({ hata: null, mesgul: kur ? 'kur' : 'gir' });
    try {
      const konular = await konularHazir;
      const o = kur ? await odaKur({ ad, av, konular, olay }) : await odayaGir({ kod, ad, av, konular, olay });
      history.replaceState(null, '', '#' + o.kod);
      yenile({ oda: o, mesgul: null });
    } catch (x) { yenile({ mesgul: null, hata: HATA[x.message] || HATA.baglanti }); }
  };

  return html`<main class="giris">
    <section class="vitrin" aria-hidden="true">
      ${v ? html`<${Kafa} key=${vitrin} av=${av} kart=${v.kart} konu=${v.konu} />` : html`<${Kafa} av=${av} gizli />`}
    </section>
    <section class="form">
      <h1>Ben kimim?</h1>
      <p class="alt">Kart alnında, herkes görüyor, bir sen görmüyorsun. Discord'dan sor, tahtadan ele, ilk bilen sen ol.</p>
      <form onSubmit=${basla(!davetli)}>
        <label for="ad">Adın</label>
        <input id="ad" ref=${adRef} value=${ad} maxlength="14" autocomplete="off" placeholder="Örneğin Mert" onInput=${e => setAd(e.target.value)} />
        <fieldset class="avlar"><legend>Kafanı seç</legend>
          ${AVATARS.map((_, i) => html`<button type="button" class=${i === av ? 'secili' : ''} aria-label=${'Kafa ' + (i + 1)} aria-pressed=${i === av} onClick=${() => { setAv(i); sfx.pop(); }}><${Kafa} av=${i} bos /></button>`)}
        </fieldset>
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

function Lobi({ v }) {
  const ben = v.oyuncular.find(p => p.id === v.ben), host = ben.host;
  const [ozel, setOzel] = useState(false);
  const ayar = a => gonder({ t: 'ayar', ayar: a });
  const sec = new Set(v.ayar.konular);
  const degis = id => { sec.has(id) ? sec.delete(id) : sec.add(id); ayar({ konular: [...sec] }); sfx.pop(); };
  const davet = location.origin + location.pathname + '#' + S.oda?.kod;
  const kopyala = async () => { try { await navigator.clipboard.writeText(davet); bildir('Davet linki kopyalandı, Discord\'a yapıştır', 'iyi'); } catch { prompt('Linki kopyala:', davet); } };
  const kisi = v.oyuncular.filter(p => p.on).length;
  const engel = kisi < 2 ? 'Başlamak için en az 2 kişi lazım' : !sec.size ? 'En az bir konu seç' : '';
  const konular = S.konular || [];

  const gruplu = l => l.map(k => html`<button key=${k.id} disabled=${!host} aria-pressed=${sec.has(k.id)} class=${sec.has(k.id) ? 'secili' : ''} onClick=${() => degis(k.id)}><i>${k.emoji}</i>${k.ad}</button>`);

  return html`<main class="lobi">
    <section class="bekleyenler">
      <div class="oda-kodu"><span>Oda kodu</span><strong>${S.oda?.kod}</strong>
        <button class="dugme" onClick=${kopyala}>Davet linkini kopyala</button></div>
      <ul class="sira-kafa">
        ${v.oyuncular.map(p => html`<li key=${p.id} class=${p.on ? '' : 'kopuk'}>
          <${Kafa} av=${p.av} gizli />
          <b>${p.ad}</b>
          <small>${p.host ? 'Oda sahibi' : p.on ? (p.id === v.ben ? 'Sen' : 'Hazır') : 'Bağlantısı koptu'}</small>
          ${host && !p.host && html`<button class="at" aria-label=${p.ad + ' adlı oyuncuyu çıkar'} title="Odadan çıkar" onClick=${() => gonder({ t: 'at', id: p.id })}>✕</button>`}
        </li>`)}
        ${v.oyuncular.length < 2 && html`<li class="bos-yer"><span>Arkadaşların linke tıklayınca burada görünecek</span></li>`}
      </ul>
    </section>

    <section class="kurallar">
      <div class="baslik"><h2>Konular</h2>
        <p>${sec.size > 1 ? 'Her el seçilenlerden biri rastgele gelir' : 'Birden fazla seçebilirsin'}</p>
        ${host && html`<button class="baglanti" onClick=${() => ayar({ konular: sec.size >= konular.length ? ['anime-karakterleri'] : konular.map(k => k.id) })}>${sec.size >= konular.length ? 'Temizle' : 'Hepsini seç'}</button>`}
      </div>
      <p class="konu-grup">Anime</p>
      <div class="konular">${gruplu(konular.filter(k => k.grup === 'anime'))}</div>
      <p class="konu-grup">Diğer</p>
      <div class="konular">
        ${gruplu(konular.filter(k => k.grup !== 'anime'))}
        ${v.ozel && html`<button disabled=${!host} aria-pressed=${sec.has('ozel')} class=${sec.has('ozel') ? 'secili' : ''} onClick=${() => degis('ozel')}><i>✏️</i>${v.ozel.ad} (${v.ozel.adet})</button>`}
        ${host && html`<button class="ekle" onClick=${() => setOzel(true)}>${v.ozel ? 'Kendi konunu düzenle' : 'Kendi konunu yaz'}</button>`}
      </div>
      <div class="ayarlar">
        ${AYARLAR.map(([k, ad, yazi]) => {
          const s = SECENEK[k], i = s.indexOf(v.ayar[k]);
          return html`<div class="ayar" key=${k}><span>${ad}</span>
            ${host && html`<button aria-label=${ad + ' azalt'} disabled=${i <= 0} onClick=${() => ayar({ [k]: s[i - 1] })}>−</button>`}
            <output>${yazi(v.ayar[k])}</output>
            ${host && html`<button aria-label=${ad + ' artır'} disabled=${i >= s.length - 1} onClick=${() => ayar({ [k]: s[i + 1] })}>+</button>`}
          </div>`;
        })}
        <label class="ayar"><span>Aynı kart iki kişiye çıkabilir</span><input type="checkbox" disabled=${!host} checked=${v.ayar.ayniKart} onChange=${e => ayar({ ayniKart: e.target.checked })} /></label>
        <label class="ayar"><span>Tek kişi kalınca el bitsin</span><input type="checkbox" disabled=${!host} checked=${v.ayar.sonKisi} onChange=${e => ayar({ sonKisi: e.target.checked })} /></label>
      </div>
      <div class="basla">
        ${host
          ? html`<button class="dugme ana buyuk" disabled=${!!engel} onClick=${() => gonder({ t: 'basla' })}>Oyunu başlat</button>${engel && html`<p>${engel}</p>`}`
          : html`<p>Ayarları oda sahibi yapıyor. O başlatınca oyun açılacak.</p>`}
      </div>
    </section>
    ${ozel && html`<${OzelKonu} kapat=${() => setOzel(false)} />`}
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

function Tepsi({ v, sec, setSec, tahminde }) {
  const { elde } = v, n = elde.kartlar.length;
  const kutu = useRef();
  const [olcu, setOlcu] = useState(null);
  const [a, b] = elde.konu.oran.split('/').map(Number), oran = a / b;
  // Kartları kaydırmadan sığdıracak en iri dizilimi bul
  useLayoutEffect(() => {
    const hesap = () => {
      const G = kutu.current.clientWidth - 28, mobil = innerWidth < 760;
      const Y = mobil ? 1e5 : kutu.current.clientHeight - 30;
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
  const sira = useMemo(() => dizilim(n, v.ben + v.elNo + elde.kartlar[0][0]), [n, v.ben, v.elNo, elde.kartlar[0][0]]);
  const yanlis = new Set(elde.yanlislarim);
  const tikla = i => {
    if (tahminde) { if (!yanlis.has(i)) { setSec(i); sfx.pop(); } return; }
    const k = tahta.kapali.has(i);
    k ? sfx.unflip() : sfx.flip();
    kapaliYap(i, !k);
  };
  return html`<div class=${'tepsi ' + (tahminde ? 'tahminde' : '')} ref=${kutu}>
    ${olcu && html`<div class="izgara" style=${`max-width:${olcu.k * (olcu.w + olcu.ara) - olcu.ara + 1}px;gap:${olcu.ara}px;--tas:${olcu.w}px;--oran:${elde.konu.oran}`}>
      ${sira.map(i => {
        const kapali = tahta.kapali.has(i), kart = elde.kartlar[i];
        return html`<button key=${i} class=${`tas ${kapali ? 'kapali' : ''} ${sec === i ? 'secili' : ''} ${yanlis.has(i) ? 'yanlis' : ''}`}
          aria-pressed=${tahminde ? sec === i : kapali} aria-label=${kart[0] + (kapali ? ', kapalı' : '')} title=${kart[0]} onClick=${() => tikla(i)}
          onContextMenu=${e => { e.preventDefault(); yenile({ buyuk: { kart, konu: elde.konu } }); }}>
          <span class="yuva">${kart[0]}</span>
          <span class="kapak"><span class="resim"><${Resim} kart=${kart} sigdir=${elde.konu.sigdir} /></span><span class="ad">${kart[0]}</span></span>
        </button>`;
      })}
    </div>`}
  </div>`;
}

const DURUM = p => p.durum === 'bildi' ? `${p.derece}. bildi, +${p.kazandi}` : p.durum === 'elendi' ? 'Hakkı bitti' : p.durum === 'izliyor' ? 'Sonraki elde' : null;

function Masa({ v }) {
  const { elde } = v;
  const sirali = [...elde.sira.map(id => v.oyuncular.find(p => p.id === id)).filter(Boolean), ...v.oyuncular.filter(p => !elde.sira.includes(p.id))];
  return html`<ul class="masa">
    ${sirali.map(p => {
      const kart = p.kart >= 0 ? elde.kartlar[p.kart] : null;
      return html`<li key=${p.id} class=${`${p.id === elde.siraKimde ? 'sirada' : ''} ${p.durum} ${p.on ? '' : 'kopuk'}`}>
        <button disabled=${!kart} aria-label=${kart ? `${p.ad}: ${kart[0]}` : p.ad} onClick=${() => yenile({ buyuk: { kart, konu: elde.konu, ad: p.ad } })}>
          <${Kafa} av=${p.av} kart=${kart} konu=${elde.konu} gizli=${!kart && p.kart === -1} bos=${p.kart == null} />
        </button>
        ${kart && html`<em>${kart[0]}</em>`}
        <b>${p.id === v.ben ? 'Sen' : p.ad}</b>
        <small>${!p.on ? 'Koptu' : DURUM(p) || `${p.kalanKart ?? '?'} kart açık`}</small>
        ${S.ucan.filter(t => t.id === p.id).map(t => html`<span class="ucan" key=${t.n}>${t.e}</span>`)}
      </li>`;
    })}
  </ul>`;
}

function PuanListesi({ v }) {
  const s = [...v.oyuncular].sort((a, b) => b.puan - a.puan);
  return html`<ol class="puanlar">${s.map(p => html`<li key=${p.id} class=${p.id === v.ben ? 'ben' : ''}>
    <span>${1 + s.filter(x => x.puan > p.puan).length}</span><b>${p.ad}</b><strong>${p.puan}</strong></li>`)}</ol>`;
}
const LOG = {
  gec: () => 'geçti', sure: () => 'süreyi doldurdu', atla: () => 'atlandı', elendi: () => 'tahmin hakkını bitirdi',
  yanlis: k => `"${k}" dedi, değil`, bildi: k => `bildi: ${k}`,
};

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
    <${Tepsi} v=${v} sec=${sec} setSec=${setSec} tahminde=${tahminde} />
    <aside>
      <h2>Puanlar</h2><${PuanListesi} v=${v} />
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
      </div>` : html`<div class="tepkiler">${['👍', '👎', '😂', '🤔', '🔥', '💀'].map(e => html`<button key=${e} aria-label=${'Tepki ' + e} onClick=${() => S.oda.tepki(e)}>${e}</button>`)}</div>`}
    </footer>
    ${giris && elde.basla > performance.now() && html`<div class="tanitim"><div><i>${elde.konu.emoji}</i><p>${v.elNo}. el / ${v.ayar.el}</p><h2>${elde.konu.ad}</h2></div></div>`}
  </main>`;
}

// ---------- el sonu ve final ----------
function ElSonu({ v }) {
  const host = v.oyuncular.find(p => p.id === v.ben).host, son = v.elNo >= v.ayar.el;
  const s = v.oyuncular.filter(p => p.kart != null).sort((a, b) => (a.derece || 99) - (b.derece || 99) || b.puan - a.puan);
  return html`<main class="elsonu">
    <h1>${s.some(p => p.derece) ? `${s[0].ad} ilk bildi` : 'Bu eli kimse bilemedi'}</h1>
    <ul class="acilan">${s.map(p => html`<li key=${p.id} class=${p.durum}>
      <${Kafa} av=${p.av} kart=${v.elde.kartlar[p.kart]} konu=${v.elde.konu} />
      <b>${p.ad}</b><em>${v.elde.kartlar[p.kart][0]}</em>
      <strong>${p.derece ? '+' + p.kazandi : '0'}</strong><small>${p.derece ? `${p.bildigiTur}. turda bildi` : 'Bilemedi'}</small>
    </li>`)}</ul>
    <section class="genel"><h2>Puan durumu</h2><${PuanListesi} v=${v} /></section>
    ${host ? html`<button class="dugme ana buyuk" onClick=${() => gonder({ t: 'sonraki' })}>${son ? 'Sonuçları göster' : 'Sonraki el'}</button>` : html`<p>${son ? 'Oda sahibi sonuçları açacak.' : 'Oda sahibi sonraki eli başlatacak.'}</p>`}
  </main>`;
}

function Final({ v }) {
  const host = v.oyuncular.find(p => p.id === v.ben).host;
  const s = [...v.oyuncular].sort((a, b) => b.puan - a.puan);
  const birinci = s.filter(p => p.puan === s[0].puan);
  return html`<main class="final">
    <h1>${s[0].puan === 0 ? 'Kimse puan alamadı' : birinci.length > 1 ? `Berabere: ${birinci.map(p => p.ad).join(' ve ')}` : `${s[0].ad} kazandı!`}</h1>
    <div class="kursu">${[1, 0, 2].map(i => s[i] && html`<div class=${'b' + (i + 1)} key=${s[i].id}>
      <${Kafa} av=${s[i].av} kart=${[`${1 + s.filter(x => x.puan > s[i].puan).length}.`, '']} />
      <span class="basamak"><b>${s[i].ad}</b><strong>${s[i].puan}</strong></span></div>`)}</div>
    ${s.length > 3 && html`<section class="genel"><${PuanListesi} v=${v} /></section>`}
    ${host ? html`<button class="dugme ana buyuk" onClick=${() => gonder({ t: 'lobi' })}>Lobiye dön</button>` : html`<p>Oda sahibi lobiye dönünce yeni oyun kurulabilir.</p>`}
  </main>`;
}

// ---------- kabuk ----------
function Uygulama() {
  const [, z] = useState(0);
  const [nasil, setNasil] = useState(false);
  const [cikis, setCikis] = useState(false);
  ciz = () => z(x => x + 1);
  const v = S.v;
  if (S.ekran === 'giris' || !v) return html`<${Giris} />`;
  const host = v.oyuncular.find(p => p.id === v.ben)?.host;
  const Ekran = { lobi: Lobi, oyun: OyunEkrani, elsonu: ElSonu, final: Final }[v.asama];
  return html`<div class=${'kabuk a-' + v.asama}>
    <header>
      <span class="logo">Ben kimim?</span>
      ${v.asama !== 'lobi' && html`<span class="bilgi">${v.elde?.konu.emoji} ${v.elde?.konu.ad}<i>El ${v.elNo}/${v.ayar.el}</i></span>`}
      <span class="sag">
        ${v.asama !== 'lobi' && html`<span class="oda-k">${S.oda?.kod}</span>`}
        <button class="ikon" aria-label="Nasıl oynanır" title="Nasıl oynanır" onClick=${() => setNasil(true)}>?</button>
        <${SesDugmesi} />
        <button class="ikon" aria-label="Odadan çık" title="Odadan çık" onClick=${() => setCikis(true)}>✕</button>
      </span>
    </header>
    ${!S.hostVar && html`<p class="kopma" role="status">Oda sahibine ulaşamıyorum, bağlantı gelince oyun kaldığı yerden sürecek.</p>`}
    <${Ekran} v=${v} />
    <div class="bildirimler" aria-live="polite">${S.bildirim.map(b => html`<p key=${b.n} class=${b.tip}>${b.yazi}</p>`)}</div>
    ${nasil && html`<${NasilOynanir} kapat=${() => setNasil(false)} />`}
    ${cikis && html`<${Pencere} kapat=${() => setCikis(false)} ad="Odadan çık">
      <h2>Odadan çıkılsın mı?</h2>
      <p>${host ? 'Oda senin tarayıcında çalışıyor. Sen çıkarsan oda herkes için kapanır.' : 'Puanın silinir. Kodla tekrar girebilirsin ama sıfırdan başlarsın.'}</p>
      <div class="yanyana"><button class="dugme" onClick=${() => setCikis(false)}>Kal</button>
      <button class="dugme ana" onClick=${() => { S.oda.cik(); history.replaceState(null, '', location.pathname); setCikis(false); yenile({ ekran: 'giris', v: null, oda: null, hata: null }); }}>${host ? 'Odayı kapat' : 'Çık'}</button></div>
    <//>`}
    ${S.buyuk && html`<${Pencere} sinif="buyuk-kart" kapat=${() => yenile({ buyuk: null })} ad=${S.buyuk.kart[0]}>
      <button class="tam" onClick=${() => yenile({ buyuk: null })} aria-label="Kapat"><span style=${`aspect-ratio:${S.buyuk.konu.oran}`}><${Resim} kart=${S.buyuk.kart} sigdir=${S.buyuk.konu.sigdir} /></span>
      <b>${S.buyuk.kart[0]}</b>${S.buyuk.ad && html`<small>${S.buyuk.ad} bu kartı göremiyor olabilir, söyleme!</small>`}</button>
    <//>`}
  </div>`;
}

render(html`<${Uygulama} />`, document.getElementById('kok'));

// Sayfa yenilendiyse odaya kendiliğinden dön
const o = oturum.oku();
if (o && kodTemizle(location.hash.slice(1)) === o.kod) {
  yenile({ mesgul: 'gir' });
  konularHazir.then(konular => odayaGir({ kod: o.kod, ad: o.ad, av: o.av, konular, olay }))
    .then(oda => yenile({ oda, mesgul: null }))
    .catch(x => { oturum.sil(); yenile({ mesgul: null, hata: HATA[x.message] || HATA.baglanti }); });
}
addEventListener('hashchange', () => { if (!S.oda) location.reload(); });
