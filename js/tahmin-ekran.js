// Anime Tahmin modunun ekranı
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact.js';
import { TUR, SERI, SERI_BEKLE_MS } from './tahmin.js';
import { sfx, isMuted } from './sfx.js';

const sade = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]/g, '');
const saniye = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' sn';

/** Sorunun ne kadarı geçti: 0..1 */
function useIlerleme(q) {
  const [, t] = useState(0);
  useEffect(() => { const i = setInterval(() => t(x => x + 1), 100); return () => clearInterval(i); }, []);
  if (q.ac) return 1;
  return Math.max(0, Math.min(1, 1 - (q.bitis - performance.now()) / (q.sure * 1000)));
}

function Ipuclari({ l, f, bas = .35 }) {
  return html`<ul class="ipuclari">${l.map(([ad, deger, resim], i) => {
    const acik = f >= bas + (i / l.length) * (.92 - bas);
    return html`<li key=${i} class=${acik ? 'acik' : ''}>${acik ? html`${resim && html`<img src=${resim} alt="" />`}<span><small>${ad}</small><b>${deger}</b></span>` : html`<span><b>?</b></span>`}</li>`;
  })}</ul>`;
}

// Opening sesi 0..100; kulağa eşit adımlarla gelsin diye karesi alınır
let muzikSesi = 40;
try { const k = parseInt(localStorage['bk-muzik'], 10); if (k >= 0 && k <= 100) muzikSesi = k; } catch {}
// iPhone sayfaların ses düzeyini değiştirmesine izin vermiyor, orada ayarı gösterme
const sesAyarlanir = (() => { const a = new Audio(); a.volume = .5; return a.volume === .5; })();

function Opening({ ses, basla, bitti }) {
  const r = useRef(), [caliyor, setCaliyor] = useState(false), [duzey, setDuzey] = useState(muzikSesi);
  const ayarla = d => { muzikSesi = d; setDuzey(d); if (r.current) r.current.volume = (d / 100) ** 2; try { localStorage['bk-muzik'] = d; } catch {} };
  const cal = () => { const a = r.current; if (!a) return; a.volume = (muzikSesi / 100) ** 2; a.muted = false; a.play().then(() => setCaliyor(true)).catch(() => setCaliyor(false)); };
  useEffect(() => {
    const z = !bitti && setTimeout(() => { if (!isMuted()) cal(); }, Math.max(0, basla - performance.now()));
    return () => { clearTimeout(z); r.current?.pause(); };
  }, [ses]);
  useEffect(() => { // üstteki hoparlör düğmesi
    const f = () => { if (r.current) r.current.muted = isMuted(); };
    addEventListener('bk-ses', f); return () => removeEventListener('bk-ses', f);
  }, []);
  return html`<div class=${'plak ' + (caliyor ? 'doner' : '')}>
    <audio ref=${r} src=${ses} preload="auto" loop onPause=${() => setCaliyor(false)}></audio>
    <i aria-hidden="true"></i>
    <button class="dugme" onClick=${() => caliyor ? r.current.pause() : cal()}>${caliyor ? 'Durdur' : bitti ? 'Tekrar dinle' : 'Şarkıyı çal'}</button>
    ${sesAyarlanir && html`<label class="muzik-sesi"><span>Ses</span><input type="range" min="0" max="100" step="5" value=${duzey} aria-label="Şarkının sesi" onInput=${e => ayarla(+e.target.value)} /></label>`}
  </div>`;
}

const engelle = e => e.preventDefault();

/**
 * Resmi tuvale yalnızca o an görünmesi gereken kadarıyla çizer (küçültülmüş, kırpılmış ya da parça parça).
 * Böylece sağ tıkla açılan ya da kaydedilen şey de ekrandakinden fazlasını göstermez.
 */
const EN = 480, BOY = 720;
const CIZ = {
  bulanik(c, kat, k) { bulandir(c, kat, (1 - k) ** 1.6 * 46); c.style.transform = `scale(${1 + (1 - k) * .12})`; },
  karakter(c, kat, k, d, f) { bulandir(c, kat, Math.max(0, 1 - f / .55) * 16, f < .5 ? ' grayscale(1) contrast(1.5)' : ''); },
  kadraj(c, kat, k, d) {
    const s = 1 + (1 - k) ** 1.7 * 11, w = EN / s, h = BOY / s;
    boyut(c, EN, BOY).drawImage(kat[0], d.x / 100 * (EN - w), d.y / 100 * (BOY - h), w, h, 0, 0, EN, BOY);
  },
  yapboz(c, kat, k, d) {
    const x = boyut(c, EN, BOY), w = EN / 4, h = BOY / 6;
    x.clearRect(0, 0, EN, BOY);
    for (const i of d.sira.slice(0, 1 + Math.floor(k * 23.99))) { const a = i % 4 * w, b = Math.floor(i / 4) * h; x.drawImage(kat[0], a, b, w, h, a, b, w, h); }
  },
};
function boyut(c, w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c.getContext('2d'); }
function bulandir(c, kat, r, ek = '') {
  const w = Math.max(8, Math.min(EN, Math.round(r ? 400 / r : EN))), h = Math.round(w * 1.5);
  if (c.width !== w) boyut(c, w, h).drawImage(kat.findLast(x => x.width >= w), 0, 0, w, h);
  c.style.filter = `blur(${r}px)${ek}`;
}
function Tuval({ q }) {
  const r = useRef(), son = useRef(q), [bozuk, setBozuk] = useState(false);
  son.current = q;
  useEffect(() => {
    let z; const im = new Image();
    im.onload = () => {
      // 2:3'e kırp, sonra yarılana yarılana küçült (tek seferde küçültmek pürüzlü duruyor)
      const o = Math.min(im.naturalWidth / 2, im.naturalHeight / 3), kat = [];
      for (let w = EN; w >= 8; w = Math.round(w / 2)) {
        const c = document.createElement('canvas'), h = Math.round(w * 1.5); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        if (kat.length) x.drawImage(kat.at(-1), 0, 0, w, h); else x.drawImage(im, (im.naturalWidth - o * 2) / 2, (im.naturalHeight - o * 3) / 2, o * 2, o * 3, 0, 0, w, h);
        kat.push(c);
      }
      const kare = () => {
        const s = son.current, f = Math.max(0, Math.min(1, 1 - (s.bitis - performance.now()) / (s.sure * 1000)));
        if (r.current) CIZ[s.tur](r.current, kat, Math.min(1, f / .92), s.veri, f);
        z = requestAnimationFrame(kare);
      };
      kare();
    };
    im.onerror = () => setBozuk(true);
    im.src = q.veri.resim;
    return () => { im.onload = im.onerror = null; cancelAnimationFrame(z); };
  }, []);
  return bozuk ? html`<p class="kunye">Resim yüklenemedi</p>` : html`<canvas ref=${r} width="8" height="12"></canvas>`;
}

function Gorsel({ q }) {
  const f = useIlerleme(q), d = q.veri, k = Math.min(1, f / .92);
  const cerceve = ek => html`<div class="cerceve" onContextMenu=${engelle}><${Tuval} key=${q.no} q=${q} />${ek}</div>`;
  switch (q.tur) {
    case 'bulanik': case 'kadraj': return cerceve();
    case 'yapboz': { const n = 1 + Math.floor(k * 23.99); return cerceve(html`<div class="parcalar">${Array.from({ length: 24 }, (_, i) => html`<i key=${i} class=${d.sira.indexOf(i) < n ? 'acik' : ''}></i>`)}</div>`); }
    case 'karakter': return html`${cerceve()}${f >= .7 && html`<p class="kunye">${d.anime}</p>`}`;
    case 'ipucu': return html`<${Ipuclari} l=${d.ipucu} f=${f} bas=${0} />`;
    case 'opening': return html`<${Opening} key=${d.ses} ses=${d.ses} basla=${q.basla} /><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'emoji': return html`<p class="koca-emoji">${d.emoji}</p><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'kotu': return html`<blockquote class="berbat">${d.metin}</blockquote><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'gercek': return html`<div class="iddia">${d.resim && html`<img src=${d.resim} alt="" draggable="false" />`}
      <div><blockquote class="berbat">${d.metin || d.baslik}</blockquote>${d.anime && html`<p class="kunye"><small>${d.resim ? 'Şu animede mi?' : 'Şu animenin mi?'}</small>${d.anime}</p>`}</div></div>`;
  }
  return null;
}

function Siklar({ q, sec, secilen, kapali }) {
  return html`<div class=${'siklar ' + (q.veri.sik[0].resim ? 'resimli' : '')}>${q.veri.sik.map((s, i) => html`<button key=${q.no + '-' + i} disabled=${kapali}
    class=${q.ac ? (i === q.cevap ? 'dogru' : i === secilen ? 'yanlis' : 'sonuk') : i === secilen ? 'secili' : ''} onClick=${() => sec(i)}>
    ${s.resim && html`<img src=${s.resim} alt="" draggable="false" />`}<b>${s.ad}</b></button>`)}</div>`;
}

/** Yazdıkça anime adlarını öneren kutu */
function CevapKutusu({ liste, ne, no, yolla, denenen, bekle }) {
  const [m, setM] = useState(''), [i, setI] = useState(0), r = useRef();
  useEffect(() => { setM(''); setI(0); if (matchMedia('(pointer: fine)').matches) r.current?.focus(); }, [no]);
  const dizin = useMemo(() => liste.map(a => ({ ad: a.ad, k: a.es.map(sade) })), [liste]);
  const s = sade(m);
  const uyan = !s ? [] : dizin.map(a => ({ ...a, p: Math.min(...a.k.map(k => k === s ? 0 : k.startsWith(s) ? 1 : s.length > 1 && k.includes(s) ? 2 : 9)) })).filter(a => a.p < 9);
  const l = uyan.filter(a => !denenen.has(a.ad)).sort((a, b) => a.p - b.p || a.ad.localeCompare(b.ad)).slice(0, 6); // yanlış çıkanlar bir daha önerilmez
  const sec = a => { if (!a || !yolla(a.ad)) return; setM(''); setI(0); r.current?.focus(); };
  return html`<form class="cevap-kutusu" onSubmit=${e => { e.preventDefault(); sec(l[Math.min(i, l.length - 1)]); }}>
    ${l.length > 0 && html`<ul role="listbox" id="oneriler">${l.map((a, j) => html`<li key=${a.ad} role="option" id=${'on' + j} aria-selected=${j === i} class=${j === i ? 'secili' : ''} onMouseDown=${e => { e.preventDefault(); sec(a); }}>${a.ad}</li>`)}</ul>`}
    ${s && !l.length && html`<ul><li class="bos">${uyan.length ? 'Bunu denedin, yanlıştı' : `Listede böyle bir ${ne} yok`}</li></ul>`}
    <input ref=${r} value=${m} placeholder=${ne === 'anime' ? 'Anime adını yaz' : 'Karakterin adını yaz'} aria-label="Cevabın" autocomplete="off" spellcheck="false" enterkeyhint="send" role="combobox" aria-expanded=${l.length > 0} aria-controls="oneriler" aria-activedescendant=${l.length ? 'on' + i : undefined}
      onInput=${e => { setM(e.target.value); setI(0); }}
      onKeyDown=${e => { // Tab / aşağı: sonraki öneri, Shift+Tab / yukarı: önceki (liste boşken Tab normal çalışır)
        const yon = e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'Tab' ? -1 : 0;
        if (yon && l.length) { e.preventDefault(); setI((i + yon + l.length) % l.length); }
      }} />
    <button class="dugme ana" disabled=${!l.length || bekle}>${bekle ? 'Bekle' : 'Gönder'}</button>
  </form>`;
}

export function SoruEkrani({ v, anime, gonder, tepki, parca }) {
  const { Kafa, Ucan, Sayac, PuanListesi } = parca;
  const q = v.soru, t = TUR[q.tur], ben = v.oyuncular.find(p => p.id === v.ben);
  const [giris, setGiris] = useState(true);
  const [secilen, setSecilen] = useState(null);
  const [denenen, setDenenen] = useState(new Set());
  const [bekle, setBekle] = useState(false), bekleme = useRef(), seri = useRef({ n: 0, t: 0 }); // art arda SERI tahminden sonra bekleme
  useEffect(() => () => clearTimeout(bekleme.current), []);
  const kisi = q.tur === 'karakter';
  const liste = useMemo(() => {
    if (!anime) return null;
    if (!kisi) return anime.map(a => ({ ad: a.ad, es: [a.ad, ...a.es] }));
    // soyadıyla başlayınca da öne çıksın: "Monkey D. Luffy" -> "D. Luffy", "Luffy"
    return [...new Set(anime.flatMap(a => a.kar.map(k => k[0])))].map(ad => ({ ad, es: ad.split(' ').map((_, i, l) => l.slice(i).join(' ')) }));
  }, [anime, kisi]);
  useEffect(() => {
    setSecilen(null); setDenenen(new Set()); clearTimeout(bekleme.current); setBekle(false); seri.current = { n: 0, t: 0 };
    const k = q.basla - performance.now();
    if (k <= 0) { setGiris(false); return; }
    setGiris(true); const z = setTimeout(() => setGiris(false), k); return () => clearTimeout(z);
  }, [q.no]);
  const bildi = ben.durum === 'bildi', bitti = bildi || q.kilitli;
  const yolla = c => {
    if (q.ac || bitti || giris) return false;
    if (t.sik) { setSecilen(c); sfx.pop(); }
    else {
      // Oda sahibi çok sık tahmini saymıyor. Sıraya alma: eski tahminler yeni soruya sarkıyordu
      const t = performance.now(), n = t - seri.current.t < SERI_BEKLE_MS ? seri.current.n : 0;
      if (n >= SERI) return false;
      seri.current = { n: n + 1, t };
      setDenenen(d => new Set([...d, c]));
      if (n + 1 >= SERI) { setBekle(true); clearTimeout(bekleme.current); bekleme.current = setTimeout(() => setBekle(false), SERI_BEKLE_MS); }
    }
    gonder({ t: 'cevap', no: q.no, c });
    return true;
  };
  const son = !t.sik && q.yanlis && denenen.size ? [...denenen].at(-1) : '';
  const bilenler = v.oyuncular.filter(p => p.derece).sort((a, b) => a.derece - b.derece);
  const baslik = q.ac ? (bildi ? `Bildin, +${ben.kazandi}` : bilenler.length ? `${bilenler[0].ad} ilk bildi` : 'Kimse bilemedi')
    : bildi ? `${ben.derece}. bildin, +${ben.kazandi}` : q.kilitli ? 'Bu sefer olmadı' : q.veri.soru || t.soru;
  const altyazi = q.ac ? (q.son ? 'Sonuçlar geliyor' : 'Sıradaki soru geliyor') : bitti ? 'Diğerleri bekleniyor, cevabı söyleme' : bekle ? `Üst üste ${SERI} tahmin yaptın, ${SERI_BEKLE_MS / 1000} saniye bekle` : son ? `${son} değil, tekrar dene` : t.sik ? 'Tek hakkın var' : 'İstediğin kadar deneyebilirsin';

  return html`<main class="oyun quiz">
    <ul class=${'masa ' + (v.oyuncular.length > 6 ? 'kalabalik' : '')}>${v.oyuncular.map(p => html`<li key=${p.id} class=${(p.durum === 'bildi' ? 'bildi ' : '') + (p.on ? '' : 'kopuk')}>
      <${Kafa} av=${p.av} bant=${p.bant} govde bos />
      <span class="isimlik"><b>${p.id === v.ben ? 'Sen' : p.ad}</b><small>${!p.on ? 'Koptu' : p.durum === 'bildi' ? `${p.derece}. +${p.kazandi}` : p.durum === 'elendi' ? (q.ac ? 'Bilemedi' : 'Cevapladı') : q.ac ? 'Bilemedi' : 'Düşünüyor'}</small></span>
      <${Ucan} id=${p.id} /></li>`)}</ul>
    <div class="tepsi" key=${q.no}><div class=${'soru-alani t-' + q.tur}>
      <p class="tur-adi">${t.emoji} ${t.ad}</p>
      ${q.ac && !t.sik ? html`<div class="cozum">
          ${q.ac.resim && html`<img src=${q.ac.resim} alt="" />`}
          <div><h1>${q.ac.ad}</h1><p>${q.ac.alt}</p>
          ${q.tur === 'opening' && html`<${Opening} ses=${q.veri.ses} basla=${0} bitti />`}
          ${bilenler.length > 0 && html`<ol>${bilenler.slice(0, 5).map(p => html`<li key=${p.id}><b>${p.ad}</b> ${saniye(p.ms)}</li>`)}</ol>`}</div></div>`
        : html`${t.sik && q.tur !== 'gercek' ? null : html`<${Gorsel} q=${q} />`}
          ${t.sik && html`<${Siklar} q=${q} sec=${yolla} secilen=${secilen} kapali=${!!q.ac || bitti || giris} />`}
          ${q.ac && html`<p class="kunye">${q.ac.ad}<small>${q.ac.alt}</small></p>`}`}
    </div></div>
    <aside><h2>Puanlar</h2><${PuanListesi} v=${v} />
      ${ben.host && html`<div class="yonet"><h2>Oda sahibi</h2><button onClick=${() => gonder({ t: 'ileri', no: q.no, asama: v.asama })}>${q.ac ? 'Sıradaki soru' : 'Cevabı göster'}</button></div>`}</aside>
    <footer class=${!q.ac && !bitti ? 'siram' : ''}>
      ${!q.ac && html`<${Sayac} elde=${giris ? { bitis: q.bitis + 1e6 } : q} sure=${q.sure} benim=${!bitti && !giris} />`}
      <div class="durum" aria-live="polite"><strong>${baslik}</strong><span>${altyazi}</span></div>
      ${!q.ac && !bitti && !t.sik && liste ? html`<${CevapKutusu} liste=${liste} ne=${kisi ? 'karakter' : 'anime'} no=${q.no} yolla=${yolla} denenen=${denenen} bekle=${bekle} />`
        : html`<div class="tepkiler">${['😂', '🤔', '🔥', '💀'].map(e => html`<button key=${e} aria-label=${'Tepki ' + e} onClick=${() => tepki(e)}>${e}</button>`)}</div>`}
    </footer>
    ${giris && q.basla > performance.now() && html`<div class="tanitim"><div key=${q.no}><i>${t.emoji}</i><p>Soru ${q.no} / ${q.toplam}</p><h2>${t.ad}</h2></div></div>`}
  </main>`;
}
