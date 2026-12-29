// Oda oturumu: oda sahibi Oyun'u çalıştırır, herkes aynı arayüzü "gorunum" üzerinden kullanır.
import { Ag } from './net.js';
import { Oyun, rastgeleId } from './engine.js';

const HARF = 'ABCDEFGHJKLMNPRSTYZ';
export const yeniKod = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => HARF[b % HARF.length]).join('');
export const kodTemizle = k => String(k || '').toLocaleUpperCase('en').replace(/[^A-Z]/g, '').slice(0, 5);

const depo = {
  al(d, k) { try { return JSON.parse(d.getItem(k)); } catch { return null; } },
  koy(d, k, v) { try { d.setItem(k, JSON.stringify(v)); } catch {} },
  sil(d, k) { try { d.removeItem(k); } catch {} },
};
const hostKaydi = kod => {
  const k = depo.al(localStorage, 'bk-oda');
  return k && k.kod === kod && Date.now() - k.zaman < 3 * 3600e3 ? k : null;
};
export const oturum = {
  oku: () => depo.al(sessionStorage, 'bk-oturum'),
  yaz: o => depo.koy(sessionStorage, 'bk-oturum', o),
  sil: () => depo.sil(sessionStorage, 'bk-oturum'),
};

/** Arka plandaki sekmede de yavaşlamayan zamanlayıcı */
function nabiz(ms, fn) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`]));
    const w = new Worker(url);
    w.onmessage = fn;
    return () => { w.terminate(); URL.revokeObjectURL(url); };
  } catch {
    const i = setInterval(fn, ms);
    return () => clearInterval(i);
  }
}

class Temel {
  constructor(kod, olay) { this.kod = kod; this.olay = olay; this.ag = new Ag(kod); this.dur = []; }
  tepki(e) { this.gonder({ t: 'tepki', e }); }
  _kapat() { this.kapandi = true; this.dur.forEach(f => f()); this.dur = []; setTimeout(() => this.ag.kapat(), 400); }
}

export class HostOda extends Temel {
  async ac({ key, ad, av, bant, konular, sorular, kayit }) {
    this.host = true;
    await this.ag.ac();
    let zaman = null;
    this.oyun = new Oyun(konular, {
      sorular, kayit, degisti: () => { if (!zaman) zaman = setTimeout(() => { zaman = null; this._yay(); }, 30); },
    });
    this.ben = this.oyun.katil({ key, ad, av, bant, host: true }).p;
    this.key = key;
    await this.ag.abone('h', m => this._gelen(m));
    this.dur.push(nabiz(400, () => this.oyun.tik()));
    oturum.yaz({ kod: this.kod, key, ad, av, bant, host: true });
    this._yay();
    return this;
  }

  _yay() {
    if (this.kapandi) return;
    depo.koy(localStorage, 'bk-oda', { kod: this.kod, key: this.key, zaman: Date.now(), s: this.oyun.s });
    for (const p of this.oyun.s.oyuncular) this._ver(p);
  }
  _ver(p) {
    const v = this.oyun.gorunum(p.id);
    if (p.host) this.olay('durum', v);
    else if (p.on) this.ag.yolla('o/' + p.key, { t: 'durum', v });
  }

  _gelen(m) {
    if (typeof m.key !== 'string' || m.key === this.key) return;
    if (m.t === 'katil') {
      const r = this.oyun.katil({ key: m.key, ad: m.ad, av: m.av, bant: m.bant });
      if (r.hata) this.ag.yolla('o/' + m.key, { t: 'ret', neden: r.hata });
      else this._ver(r.p);
      return;
    }
    const p = this.oyun.gorundu(m.key);
    if (!p) { this.ag.yolla('o/' + m.key, { t: 'ret', neden: this.oyun.s.atilan.includes(m.key) ? 'atildin' : 'yok' }); return; }
    if (m.t === 'ping') {
      if (m.seq !== this.oyun.s.seq) this._ver(p);
      else this.ag.yolla('o/' + p.key, { t: 'pong' });
    } else if (m.t === 'tepki') this._tepki(p.id, m.e);
    else this.oyun.komut(p.id, m);
  }
  _tepki(id, e) {
    e = String(e).slice(0, 16);
    this.olay('tepki', { id, e });
    this.ag.yolla('t', { id, e });
  }

  gonder(m) {
    if (m.t === 'tepki') return this._tepki(this.ben.id, m.e);
    const atilan = m.t === 'at' && this.oyun.oyuncu(m.id);
    this.oyun.komut(this.ben.id, m);
    if (atilan) this.ag.yolla('o/' + atilan.key, { t: 'ret', neden: 'atildin' });
  }

  cik() {
    this.ag.yolla('t', { kapandi: true });
    depo.sil(localStorage, 'bk-oda');
    oturum.sil();
    this._kapat();
  }
}

export class OyuncuOda extends Temel {
  async ac({ key, ad, av, bant }) {
    this.key = key;
    await this.ag.ac();
    let seq = 0, sonSes = Date.now();
    const ilk = new Promise((tamam, hata) => {
      this._ilk = { tamam, hata };
      setTimeout(() => hata(new Error('yok')), 8000);
    });
    ilk.catch(() => {});
    await this.ag.abone('o/' + key, m => {
      sonSes = Date.now();
      this.olay('host', true);
      if (m.t === 'durum' && m.v.seq > seq) { seq = m.v.seq; this.olay('durum', m.v); this._ilk.tamam(); }
      if (m.t === 'ret') {
        if (m.neden === 'yok' && seq) { katil(); return; } // oda sahibi bizi unuttuysa yeniden katıl
        this._ilk.hata(new Error(m.neden));
        if (seq) { this.bitti(m.neden); }
      }
    });
    await this.ag.abone('t', m => {
      if (m.kapandi) { if (seq) this.bitti('kapandi'); return; }
      if (m.e) this.olay('tepki', m);
    });
    const katil = () => this.ag.yolla('h', { t: 'katil', key, ad, av, bant });
    katil();
    const tekrar = setInterval(() => { if (!seq) katil(); }, 2500);
    this.dur.push(() => clearInterval(tekrar));
    try { await ilk; } catch (e) { this._kapat(); throw e; }
    clearInterval(tekrar);

    this.dur.push(nabiz(3500, () => {
      this.ag.yolla('h', { t: 'ping', key, seq });
      if (Date.now() - sonSes > 11000) this.olay('host', false);
    }));
    const veda = e => { if (!e.persisted) this.gonder({ t: 'koptu' }); };
    addEventListener('pagehide', veda);
    this.dur.push(() => removeEventListener('pagehide', veda));
    oturum.yaz({ kod: this.kod, key, ad, av, bant, host: false });
    return this;
  }
  gonder(m) { this.ag.yolla('h', { ...m, key: this.key }); }
  bitti(neden) { if (this.kapandi) return; oturum.sil(); this._kapat(); this.olay('bitti', neden); }
  cik() { this.gonder({ t: 'cik' }); oturum.sil(); this._kapat(); }
}

export async function odaKur({ ad, av, bant, konular, sorular, olay }) {
  return new HostOda(yeniKod(), olay).ac({ key: rastgeleId(16), ad, av, bant, konular, sorular });
}

export async function odayaGir({ kod, ad, av, bant, konular, sorular, olay }) {
  const o = oturum.oku();
  const eski = o && o.kod === kod ? o : null;
  const kayit = hostKaydi(kod);
  const hostOl = () => new HostOda(kod, olay).ac({ key: kayit.key, ad, av, bant, konular, sorular, kayit: kayit.s });
  if (eski?.host && kayit) return hostOl();
  try {
    return await new OyuncuOda(kod, olay).ac({ key: eski?.key || rastgeleId(16), ad, av, bant });
  } catch (e) {
    // Sekmesini kapatmış oda sahibi kendi odasını kaldığı yerden açar
    if (e.message === 'yok' && kayit) return hostOl();
    throw e;
  }
}
