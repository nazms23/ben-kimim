# Ben Kimim?

Arkadaşlarla Discord'da konuşurken oynanan, tarayıcıda çalışan kart oyunu. Kartın alnında: herkes görüyor, bir sen görmüyorsun.

**Oyna:** https://nazms23.github.io/ben-kimim/

## Nasıl oynanır

1. Biri oda kurar, davet linkini Discord'a atar.
2. Herkesin önünde aynı kartlar var, sırası herkeste farklı. Alnındaki kart da bu tahtadan.
3. Sıran gelince sesli bir soru sor, uymayan kartları devir. Emin değilsen **Geç**, eminsen **Tahmin et**.
4. İlk bilen en çok puanı alır, sonrakiler azalarak alır, bilemeyen 0 alır.

25 konu ve 1100'den fazla kart var, yarıya yakını anime. Oda sahibi konuları, kart sayısını, süreyi, el ve tur sayısını, tahmin hakkını ayarlar, isterse kendi konusunu yazar.

Lobide herkes kafasını ve bandının rengini seçer, istediği konuyu önerir, hazır olunca işaretler. Oyunda diğerleri soruya **Evet** / **Hayır** tabelası kaldırabilir; pas ve tahminler ekranda kısa bir sahneyle gösterilir.

## Teknik

- Derleme yok: düz ES modülleri, Preact + htm ve MQTT.js `vendor/` içinde.
- Sunucu yok: oyunu oda sahibinin tarayıcısı yönetir (`js/engine.js`). Mesajlar iki açık MQTT rölesinden, oda kodundan türetilen anahtarla şifrelenerek geçer (`js/net.js`). Oda sahibinin sekmesi açık kalmalı.
- Resimler depoda tutulmaz, kaynak sitelerinden gösterilir: Wikimedia/Wikipedia, AniList, TVmaze, flagcdn, Steam. Hakları sahiplerine aittir.

```
npx serve .                     # yerelde çalıştır
npm test                        # oyun kuralları testi
node tools/build-topics.mjs     # tools/src/*.json değişince kartları yenile
node tools/anime-cek.mjs        # AniList listelerini yenile
```
