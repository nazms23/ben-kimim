// Anime Tahmin modunun ekranı
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact.js';
import { TUR } from './tahmin.js';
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

function Opening({ ses, basla, bitti }) {
  const r = useRef(), [caliyor, setCaliyor] = useState(false);
  const cal = () => { const a = r.current; if (!a) return; a.volume = .55; a.play().then(() => setCaliyor(true)).catch(() => setCaliyor(false)); };
  useEffect(() => {
    const z = !bitti && setTimeout(() => { if (!isMuted()) cal(); }, Math.max(0, basla - performance.now()));
    return () => { clearTimeout(z); r.current?.pause(); };
  }, [ses]);
  return html`<div class=${'plak ' + (caliyor ? 'doner' : '')}>
    <audio ref=${r} src=${ses} preload="auto" loop onPause=${() => setCaliyor(false)}></audio>
    <i aria-hidden="true"></i>
    <button class="dugme" onClick=${() => caliyor ? r.current.pause() : cal()}>${caliyor ? 'Durdur' : bitti ? 'Tekrar dinle' : 'Şarkıyı çal'}</button>
  </div>`;
}

function Gorsel({ q }) {
  const f = useIlerleme(q), d = q.veri, k = Math.min(1, f / .92);
  switch (q.tur) {
    case 'bulanik': return html`<div class="cerceve"><img src=${d.resim} alt="" draggable="false" style=${`filter:blur(${(1 - k) ** 1.6 * 46}px);transform:scale(${1 + (1 - k) * .12})`} /></div>`;
    case 'kadraj': return html`<div class="cerceve"><img src=${d.resim} alt="" draggable="false" style=${`transform-origin:${d.x}% ${d.y}%;transform:scale(${1 + (1 - k) ** 1.7 * 11})`} /></div>`;
    case 'yapboz': { const n = 1 + Math.floor(k * 23.99); return html`<div class="cerceve"><img src=${d.resim} alt="" draggable="false" /><div class="parcalar">${Array.from({ length: 24 }, (_, i) => html`<i key=${i} class=${d.sira.indexOf(i) < n ? 'acik' : ''}></i>`)}</div></div>`; }
    case 'karakter': return html`<div class="cerceve"><img src=${d.resim} alt="" draggable="false" style=${`filter:blur(${Math.max(0, 1 - f / .55) * 16}px) grayscale(${f < .5 ? 1 : 0}) contrast(${f < .5 ? 1.5 : 1})`} /></div>${f >= .75 && html`<p class="kunye">${d.ad}</p>`}`;
    case 'ipucu': return html`<${Ipuclari} l=${d.ipucu} f=${f} bas=${0} />`;
    case 'opening': return html`<${Opening} key=${d.ses} ses=${d.ses} basla=${q.basla} /><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'emoji': return html`<p class="koca-emoji">${d.emoji}</p><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'kotu': return html`<blockquote class="berbat">${d.metin}</blockquote><${Ipuclari} l=${d.ipucu} f=${f} />`;
    case 'gercek': return html`<blockquote class="berbat tuhaf">${d.baslik}</blockquote>`;
  }
  return null;
}

function Siklar({ q, sec, secilen, kapali }) {
  return html`<div class=${'siklar ' + (q.veri.sik[0].resim ? 'resimli' : '')}>${q.veri.sik.map((s, i) => html`<button key=${q.no + '-' + i} disabled=${kapali}
    class=${q.ac ? (i === q.cevap ? 'dogru' : i === secilen ? 'yanlis' : 'sonuk') : i === secilen ? 'secili' : ''} onClick=${() => sec(i)}>
    ${s.resim && html`<img src=${s.resim} alt="" draggable="false" />`}<b>${s.ad}</b></button>`)}</div>`;
}

/** Yazdıkça anime adlarını öneren kutu */
function CevapKutusu({ anime, no, yolla, denenen }) {
  const [m, setM] = useState(''), [i, setI] = useState(0), r = useRef();
  useEffect(() => { setM(''); setI(0); if (matchMedia('(pointer: fine)').matches) r.current?.focus(); }, [no]);
  const dizin = useMemo(() => anime.map(a => ({ ad: a.ad, k: [a.ad, ...a.es].map(sade) })), [anime]);
  const s = sade(m);
  const l = !s ? [] : dizin.map(a => ({ ...a, p: Math.min(...a.k.map(k => k === s ? 0 : k.startsWith(s) ? 1 : s.length > 1 && k.includes(s) ? 2 : 9)) })).filter(a => a.p < 9).sort((a, b) => a.p - b.p || a.ad.localeCompare(b.ad)).slice(0, 6);
  const sec = a => { if (!a || denenen.has(a.ad)) return; yolla(a.ad); setM(''); setI(0); r.current?.focus(); };
  return html`<form class="cevap-kutusu" onSubmit=${e => { e.preventDefault(); sec(l[Math.min(i, l.length - 1)]); }}>
    ${l.length > 0 && html`<ul role="listbox" id="oneriler">${l.map((a, j) => html`<li key=${a.ad} role="option" id=${'on' + j} aria-selected=${j === i} class=${(j === i ? 'secili ' : '') + (denenen.has(a.ad) ? 'denendi' : '')} onMouseDown=${e => { e.preventDefault(); sec(a); }}>${a.ad}</li>`)}</ul>`}
    ${s && !l.length && html`<ul><li class="denendi">Listede böyle bir anime yok</li></ul>`}
    <input ref=${r} value=${m} placeholder="Anime adını yaz" aria-label="Cevabın" autocomplete="off" spellcheck="false" enterkeyhint="send" role="combobox" aria-expanded=${l.length > 0} aria-controls="oneriler" aria-activedescendant=${l.length ? 'on' + i : undefined}
      onInput=${e => { setM(e.target.value); setI(0); }}
      onKeyDown=${e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (l.length) setI((i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length); } }} />
    <button class="dugme ana" disabled=${!l.length}>Gönder</button>
  </form>`;
}

export function SoruEkrani({ v, anime, gonder, tepki, parca }) {
  const { Kafa, Ucan, Sayac, PuanListesi } = parca;
  const q = v.soru, t = TUR[q.tur], ben = v.oyuncular.find(p => p.id === v.ben);
  const [giris, setGiris] = useState(true);
  const [secilen, setSecilen] = useState(null);
  const [denenen, setDenenen] = useState(new Set());
  const sonGonderi = useRef(-1e4);
  useEffect(() => {
    setSecilen(null); setDenenen(new Set());
    const k = q.basla - performance.now();
    if (k <= 0) { setGiris(false); return; }
    setGiris(true); const z = setTimeout(() => setGiris(false), k); return () => clearTimeout(z);
  }, [q.no]);
  const bildi = ben.durum === 'bildi', bitti = bildi || q.kilitli;
  const yolla = c => { if (q.ac || bitti || giris) return; if (t.sik) { setSecilen(c); sfx.pop(); } else setDenenen(new Set([...denenen, c]));
    // Oda sahibi çok sık tahmini saymıyor; hızlı yazanınki kaybolmasın diye biraz bekletip yolla
    const simdi = performance.now(), git = t.sik ? simdi : Math.max(simdi, sonGonderi.current + 950), no = q.no;
    sonGonderi.current = git; setTimeout(() => gonder({ t: 'cevap', no, c }), git - simdi);
  };
  const son = !t.sik && q.yanlis && denenen.size ? [...denenen].at(-1) : '';
  const bilenler = v.oyuncular.filter(p => p.derece).sort((a, b) => a.derece - b.derece);
  const baslik = q.ac ? (bildi ? `Bildin, +${ben.kazandi}` : bilenler.length ? `${bilenler[0].ad} ilk bildi` : 'Kimse bilemedi')
    : bildi ? `${ben.derece}. bildin, +${ben.kazandi}` : q.kilitli ? 'Bu sefer olmadı' : t.soru;
  const altyazi = q.ac ? (q.son ? 'Sonuçlar geliyor' : 'Sıradaki soru geliyor') : bitti ? 'Diğerleri bekleniyor, cevabı söyleme' : son ? `${son} değil, tekrar dene` : t.sik ? 'Tek hakkın var' : 'İstediğin kadar deneyebilirsin';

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
      ${!q.ac && !bitti && !t.sik && anime ? html`<${CevapKutusu} anime=${anime} no=${q.no} yolla=${yolla} denenen=${denenen} />`
        : html`<div class="tepkiler">${['😂', '🤔', '🔥', '💀'].map(e => html`<button key=${e} aria-label=${'Tepki ' + e} onClick=${() => tepki(e)}>${e}</button>`)}</div>`}
    </footer>
    ${giris && q.basla > performance.now() && html`<div class="tanitim"><div key=${q.no}><i>${t.emoji}</i><p>Soru ${q.no} / ${q.toplam}</p><h2>${t.ad}</h2></div></div>`}
  </main>`;
}
