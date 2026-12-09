# 1.744.317 — eşleşme bekleyen kartın yeri (kanıtlar)

Hazırlandı 9 Aralık 2026. Yalnız istemci; sunucu paketi yok. `main`, `surum.json`, canlı SQL'e dokunulmadı.
Aday `atolye-erp-v1.744.317.html` sha256 `9a3e54d907ada613de3eb8bdbead1d57269f5686b39f061efd0ac71a74eebcbb`.

| dosya | ne |
|---|---|
| `birim-recete-306-once.txt` | `test/birim-recete-kopyalama.js` 306 koduyla: **10 ✗** — bölüm 7'nin 6'sı (bekleyen kart grubun sonunda) + bölüm 8'in kesin yer bekleyen 4 vakası (a, k, l, m). Bölüm 8'in "grubun sonu" vakaları (b–j, k2) 306'da da geçer. |
| `birim-recete-317-sonra.txt` | aynı test 317 koduyla: **70 ✓ / 0 ✗** |
| `senaryo-bekleyen-306-once.txt` / `-317-sonra.txt` | ekran senaryosu (kaynakta İplik, Toka 1 ile Toka 2 arasında). 306: Toka, Toka, Toka, *İplik; 317: Toka, *İplik, Toka, Toka (renk seçilince kayıt da aynı sırada). |
| `surum-sirasi-23.txt` | `test/birim-surum-sirasi.js` yirmi üçüncü düzen: 63 denetim, 4097 zincir adımı, 0 kaldı |
| `kosu-317-son-ozet.txt` | son kodla tam koşu (`KOSU_IS=6 ./test/kosu.sh`): birim testleri tamam, **282 / 282 senaryo AYNI**, FARKLI yok |

## Eski bekleyen kart (kayıtta sıra yok) — bölüm 8

**Bulunan sıra tarihsel sıra DEĞİLDİR.** 317'den önce kopyalanmış kartta kopyalama anındaki sıra hiçbir yerde kayıtlı değil ve geri getirilemez. Bu kartlarda gösterilen yer, kaynak ürünün **bugünkü (güncel) reçetesinden** çıkarılır. Kaynak kopyadan sonra değiştiyse çıkarılan yer kopyalama anındakinden farklı olabilir; sıkı kurallar yalnız değişikliğin görülebildiği durumlarda (komşu düzenlenmiş, yeniden sıralanmış, tekrar eklenmiş) kartı grubun sonunda bırakır. Yalnız 317 ve sonrasında kopyalanan kartlarda kopyalama anındaki sıra kayda (`kaynakSira`, `kaynakYer`) yazılır ve o kullanılır.

Bu sürümden önce kopyalanmış kartta `kaynakSira` yoktur. Yer, kaynağın GÜNCEL reçetesinden **yalnız kesinse** çıkarılır
(`receteBekleyenKaynakSirasi`); aksi her durumda `null` → grubun sonu (306 davranışı, tahmin yok):

- kaynak ürün adıyla **tek** ürün bulunmalı (bulunamazsa / aynı adlı birden çok varsa / şablondan geldiyse → sonu: b, c, d);
- kartın kaynaktaki karşılığı tek olmalı (aynı hammadde + açıklamalı iki karşılık → sonu: i);
- komşular hammadde + açıklama + miktar/birim **imzasıyla** iki reçetede de tek olmalı (aynı imzalı tekrar → sonu: h; komşu kaynakta
  ya da hedefte düzenlenmiş → sonu: f, g; kaynağa hedefte de olan hammaddenin yeni kartı eklenmiş → sonu: k2);
- çapalar hedefte aynı sırada olmalı (kaynak yeniden sıralanmış → sonu: e) ve komşular hedefte bitişik olmalı (arada hedefin kendi kartı → sonu: j);
- hedefte hiç olmayan hammadde atlanır (k); kaynakta ilk kartsa en üst (l); kartın kendi yarı açılmış kartı varsa hemen arkası (m).

Yalnız hammaddeyle eşlemek, ekran görüntüsündeki tekrarlı Fort-Bombe durumunu sona atıyordu; imza bu yüzden seçildi (vaka a).
**Bilinen sınır:** kopyadan sonra kaynakta yalnız bu kartın kendi yeri değişmişse (komşular aynı kalmışsa) fark edilemez; kart kaynağın
GÜNCEL yerine konur, kopyalama anındaki yerine değil.

**Uygulama içindeki metin:** 317 HTML'indeki `SURUM_NOTU` / `SURUM_GECMISI` ve kod yorumları eski kart için "kaynak reçeteden" der,
"güncel" sözcüğü geçmez. Bunu HTML'de düzeltmek 317'nin yeniden derlenmesini, yani proje kuralı gereği yeni sürüm numarası ve yeni
sürüm düzeni gerektirir; 9 Aralık kapsam kontrolünde (yeni geliştirme yok) yapılmadı. Doğru anlatım bu belge, DEVAM-NOTU ve PR'dadır.
