import assert from 'node:assert';
import { Oyun, EN_FAZLA } from '../js/engine.js';
const K = [{ id: 'filmler', ad: 'F', oran: '2/3', kartlar: Array.from({ length: 40 }, (_, i) => ['F' + i, '']) }, { id: 'x', ad: 'X', oran: '1/1', kartlar: Array.from({ length: 12 }, (_, i) => ['X' + i, '']) }];
function kur(n, ayar = {}) {
  let t = 1e6; const o = new Oyun(K, { simdi: () => t });
  const id = Array.from({ length: n }, (_, i) => o.katil({ key: 'k' + i, ad: 'P' + i, av: i, host: !i }).p.id);
  o.komut(id[0], { t: 'ayar', ayar: { konular: ['filmler'], ...ayar } }); o.komut(id[0], { t: 'basla' });
  const ileri = ms => { for (let i = 0; i < ms; i += 500) { t += 500; for (const p of o.s.oyuncular) if (p.on && !p.dondu) p.son = t; o.tik(); } };
  ileri(4000); return { o, id, ileri, e: () => o.s.elde, oyna: (m) => o.komut(o.s.elde.siraKimde, { hamle: o.s.elde.hamle, ...m }) };
}
const testler = {
  'puan azalır, bilemeyen 0 alır'() {
    const g = kur(4, { tur: 5 });
    const sira = [...g.e().sira];
    for (let i = 0; i < 3; i++) g.oyna({ t: 'tahmin', kart: g.e().gizli[g.e().siraKimde] });
    assert.deepEqual(g.e().bilen.map(b => b.puan), [40, 30, 20]);
    while (g.o.s.asama === 'oyun') g.oyna({ t: 'gec' });
    assert.equal(g.o.oyuncu(sira[3]).puan, 0); assert.equal(g.e().tur, 5);
  },
  'kendi kartı sızmaz'() {
    const g = kur(3);
    for (const id of g.id) { const v = g.o.gorunum(id);
      assert.equal(v.oyuncular.find(p => p.id === id).kart, -1);
      assert(v.oyuncular.filter(p => p.id !== id).every(p => p.kart >= 0));
      assert(!JSON.stringify(v).includes('gizli') && !JSON.stringify(v).includes('"key"')); }
  },
  'eski görünüm yeni hamleden etkilenmez'() {
    const g = kur(3), v = g.o.gorunum(g.id[0]); g.oyna({ t: 'gec' });
    assert.equal(v.elde.log.length, 0); assert.equal(g.o.gorunum(g.id[0]).elde.log.length, 1);
  },
  'hazır, öneri ve bant'() {
    const o = new Oyun(K), a = o.katil({ key: 'a', ad: 'A', host: true }).p, b = o.katil({ key: 'b', ad: 'B', bant: 3 }).p;
    o.komut(b.id, { t: 'hazir', hazir: true }); o.komut(b.id, { t: 'oner', konu: 'x' }); o.komut(b.id, { t: 'oner', konu: 'uydurma' });
    o.komut(b.id, { t: 'ayar', ayar: { tema: 'gece' } }); assert.equal(o.s.ayar.tema, 'petrol');
    o.komut(a.id, { t: 'ayar', ayar: { tema: 'gece' } }); assert.equal(o.s.ayar.tema, 'gece');
    const p = o.gorunum(a.id).oyuncular[1]; assert.equal(p.hazir, true); assert.deepEqual(p.oner, ['x']); assert.equal(p.bant, 3);
  },
  'sıra dışı, bayat ve yetkisiz komut işlemez'() {
    const g = kur(3), e = g.e(), baska = e.sira[1], h = e.hamle;
    g.o.komut(baska, { t: 'gec', hamle: h }); assert.equal(g.e().hamle, h);
    const ilk = e.siraKimde; g.o.komut(ilk, { t: 'gec', hamle: h }); g.o.komut(baska, { t: 'gec', hamle: h });
    assert.equal(g.e().siraKimde, baska);
    g.o.komut(g.id[1], { t: 'bitir' }); assert.equal(g.o.s.asama, 'oyun');
  },
  'süre dolunca sıra geçer, duraklatınca geçmez'() {
    const g = kur(3, { sure: 30 }), ilk = g.e().siraKimde;
    g.o.komut(g.id[0], { t: 'dur' }); g.ileri(60000); assert.equal(g.e().siraKimde, ilk);
    g.o.komut(g.id[0], { t: 'dur' }); g.ileri(31000); assert.notEqual(g.e().siraKimde, ilk);
  },
  'kopan oyuncu atlanır, aynı adla dönünce puanı durur'() {
    const g = kur(3, { sure: 0 }); const p = g.o.oyuncu(g.id[1]); p.puan = 50; p.dondu = true;
    while (g.e().siraKimde !== p.id) g.oyna({ t: 'gec' });
    g.ileri(16000); assert(!p.on); assert.notEqual(g.e().siraKimde, p.id);
    const r = g.o.katil({ key: 'yeni', ad: 'p1', av: 1 }); assert.equal(r.p.id, p.id); assert.equal(r.p.puan, 50);
  },
  'tahmin hakkı bitince elenir'() {
    const g = kur(2, { hak: 1 }); const id = g.e().siraKimde;
    g.oyna({ t: 'tahmin', kart: (g.e().gizli[id] + 1) % 15 }); assert(g.e().elenen.includes(id));
    assert.notEqual(g.e().siraKimde, id); g.oyna({ t: 'gec' }); assert.notEqual(g.e().siraKimde, id);
  },
  'sıradaki atılınca oyun sürer'() {
    const g = kur(3); const id = g.e().sira.find(x => x !== g.id[0]);
    while (g.e().siraKimde !== id) g.oyna({ t: 'gec' });
    g.o.komut(g.id[0], { t: 'at', id }); assert.equal(g.o.s.asama, 'oyun'); assert(g.o.oyuncu(g.e().siraKimde));
    assert.equal(g.o.katil({ key: 'k' + g.id.indexOf(id), ad: 'z' }).hata, 'atildin');
  },
  'tüm eller biter, kart tekrarlanmaz, farklı kart ayarı'() {
    const g = kur(4, { el: 2, ayniKart: false }); const ilk = g.e().kartlar.map(k => k[0]);
    assert.equal(new Set(Object.values(g.e().gizli)).size, 4);
    g.o.komut(g.id[0], { t: 'bitir' }); g.o.komut(g.id[0], { t: 'sonraki' });
    assert(!g.e().kartlar.some(k => ilk.includes(k[0])));
    g.o.komut(g.id[0], { t: 'bitir' }); g.o.komut(g.id[0], { t: 'sonraki' }); assert.equal(g.o.s.asama, 'final');
    g.o.komut(g.id[0], { t: 'lobi' }); assert.equal(g.o.s.asama, 'lobi');
  },
  'oda dolar'() { const g = kur(EN_FAZLA); assert.equal(g.o.katil({ key: 'q', ad: 'q' }).hata, 'dolu'); },
  'rastgele 300 oyun kilitlenmez'() {
    for (let n = 0; n < 300; n++) {
      const g = kur(2 + n % 6, { hak: [0, 1, 3][n % 3], tur: 8, sonKisi: n % 2 === 0, konular: ['filmler', 'x'], el: 2 });
      for (let i = 0; i < 400 && g.o.s.asama !== 'final'; i++) {
        if (g.o.s.asama === 'elsonu') { g.o.komut(g.id[0], { t: 'sonraki' }); g.ileri(4000); continue; }
        assert(g.o.oynuyor(g.e().siraKimde));
        Math.random() < .5 ? g.oyna({ t: 'gec' }) : g.oyna({ t: 'tahmin', kart: Math.floor(Math.random() * g.e().kartlar.length) });
      }
      assert.equal(g.o.s.asama, 'final');
    }
  },
};
let kotu = 0;
for (const [ad, f] of Object.entries(testler)) try { f(); console.log('✓', ad); } catch (e) { kotu++; console.log('✗', ad, e.stack.split('\n').slice(0, 6).join('\n')); }
process.exit(kotu ? 1 : 0);
