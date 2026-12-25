// Oda trafiği: iki açık MQTT rölesi aynı anda kullanılır, biri düşse de oyun sürer.
// Doğrudan bağlantı (WebRTC) yerine röle: mobil internet ve CGNAT arkasında da çalışır.
// Mesajlar oda kodundan türetilen anahtarla şifrelenir.
import mqtt from '../vendor/mqtt.js';

const ROLELER = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

export class Ag {
  constructor(kod) {
    this.kod = kod;
    this.dinle = new Map();
    this.gorulen = new Set();
    this.istemciler = [];
    this.durum = () => {};
  }

  async ac() {
    const tuz = enc.encode('ben-kimim-v1');
    const ham = await crypto.subtle.importKey('raw', enc.encode(this.kod), 'PBKDF2', false, ['deriveBits']);
    const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: 60000 }, ham, 512);
    this.anahtar = await crypto.subtle.importKey('raw', bit.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.kok = 'benkimim/' + hex(bit.slice(32, 48));

    await new Promise((tamam, hata) => {
      let bitti = false;
      const son = setTimeout(() => { if (!bitti) { bitti = true; this.kapat(); hata(new Error('baglanti')); } }, 12000);
      for (const url of ROLELER) {
        const c = mqtt.connect(url, { connectTimeout: 7000, reconnectPeriod: 2500, keepalive: 30, clean: true, clientId: 'bk' + hex(crypto.getRandomValues(new Uint8Array(8))) });
        this.istemciler.push(c);
        c.on('connect', () => {
          if (this.dinle.size) c.subscribe([...this.dinle.keys()], { qos: 1 });
          this.durum(true);
          if (!bitti) { bitti = true; clearTimeout(son); tamam(); }
        });
        c.on('close', () => this.durum(this.bagli()));
        c.on('error', () => {});
        c.on('message', (konu, veri) => this._gelen(konu, veri));
      }
    });
    return this;
  }

  bagli() { return this.istemciler.some(c => c.connected); }

  async abone(yol, fn) {
    const k = `${this.kok}/${yol}`;
    this.dinle.set(k, fn);
    const canli = this.istemciler.filter(c => c.connected);
    if (canli.length) await Promise.any(canli.map(c => new Promise((r, x) => c.subscribe(k, { qos: 1 }, e => e ? x(e) : r())))).catch(() => {});
  }

  async yolla(yol, m) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sifreli = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.anahtar, enc.encode(JSON.stringify(m))));
    const paket = new Uint8Array(12 + sifreli.length);
    paket.set(iv); paket.set(sifreli, 12);
    for (const c of this.istemciler) if (c.connected) c.publish(`${this.kok}/${yol}`, paket, { qos: 1 });
  }

  async _gelen(konu, veri) {
    const fn = this.dinle.get(konu);
    if (!fn || veri.length < 29) return;
    // Aynı paket iki röleden de gelir; iv paket kimliği olarak yeter
    const kimlik = hex(veri.slice(0, 12));
    if (this.gorulen.has(kimlik)) return;
    this.gorulen.add(kimlik);
    if (this.gorulen.size > 600) this.gorulen = new Set([...this.gorulen].slice(300));
    let m;
    try {
      m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: veri.slice(0, 12) }, this.anahtar, veri.slice(12))));
    } catch { return; }
    fn(m);
  }

  kapat() { for (const c of this.istemciler) c.end(true); this.istemciler = []; }
}
