# Yayın planı — aday 1.744.85 · geri dönüş 1.744.86 · Paket R sürüm 11 (30 Kasım 2026, KOD SABİT)

`94-YAYIN-PLANI-1.744.83-1.744.84.md`'nin yerini alır (92, 94 tarihçe olarak kalır). Onay adımları ve geri dönüş koşulları 82 / 92 ile aynı.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın, Supabase gün sonu fonksiyonunun yeniden yapıştırılması. **§5 kararı uygulandı (a). Bağımsız kod incelemesi beklenir.**

## 1. Commit'ler ve özetler

| Bileşen | Dal | Kod commit | Sınama sonucu commit | Dosya · SHA-256 |
|---|---|---|---|---|
| İstemci **1.744.85** | `claude/urun-adi-kimlik` | `434db18` (derleme; kod `7c354bc`) | `bf10e7c` | `atolye-erp-v1.744.85.html` · `af68a94ae9c0704dffe0c155f699fa285005fe152a2e06530e4bef434b5909f1` |
| Geri dönüş **1.744.86** (1.744.48 kodu) | `claude/geri-donus-1744-86` | `dcaf37c` | `bf10e7c` (adayın dalında, zincir-85) | `atolye-erp-v1.744.86.html` · `e9710916f981c60e93f18bcdfae3285f0d63586c96af19246b74864f347c4a47` |
| **Paket R sürüm 11** | `claude/paket-r-s11-kopya-dar` | `5de7526` | `2e5f222`, `f879c95` | 92 §1 (değişmedi) |
| Yayındaki sürüm | `main` | `5937c33` | — | `atolye-erp-v1.744.48.html` · `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |

1.744.85 içerir: 1.744.78 (renksiz varyant / 0000, `0708c1a`) + 1.744.80 (sekme geçişi) + 1.744.81 (yeni kayıtlarda ad düzeni) + 1.744.83
(ürün adı değişince kimlikle) + 1.744.85 (ad düzeni yalnız kullanıcının yazdığı adlara). 1.744.82 / 1.744.84 (önceki geri dönüşler) adayın
altında — kullanılmaz; yerine 1.744.86.

## 2. Önerilen sıra (82 / 92 ile aynı; her adım ayrı onay)

1. Gece yedeği iş akışını el ile başlat, tamamlandığını doğrula.
2. Paket R sürüm 11 (92 §1 özetleri) → durum sorgusu `99 | GENEL | KURULU`, sürüm 11. Gözlem.
3. İstemci 1.744.85 yayını (`surum.json`).
4. **Yeni:** gün sonu e-posta raporu için `supabase-gun-sonu-fonksiyonu.ts` (1.744.85 dalı, `claude/urun-adi-kimlik`) Supabase'e yeniden yapıştırılır. Yapıştırılmazsa
   e-posta raporu eski davranışta kalır (eski ad, adla son alış) — uygulamadaki gün sonu ekranı yine düzelir.
5. Sorunda: istemci → **1.744.86**. Paket R gerekirse `78-r-durdur.sql` ya da `78-r-geri-al.sql`. Gün sonu fonksiyonunun eski hâli 1.744.48
   dalındaki dosyadır.

## 3. Yayının değiştirdikleri (92 §3'tekilere ek)

- **Ürün adı (1.744.83, adayda):** fiş ve gün sonu ürünü kimlikle bulur, güncel adı gösterir; işlem anındaki ad cari satırında kalır ve Fişler'de
  parantez içinde görünür. Geçmiş kayıtlar DEĞİŞTİRİLMEZ. Fiş fiyatı stok–cari ortak hareket kimliğiyle. Son alış / maliyet / gün sonu stok
  fiyatı ürün kimliğiyle; kimliği çözülemeyen eski alış satırı hiçbir karta bağlanmaz (ürün kartında "bağlanmadı" uyarısı).
  **Görünür değişiklikler:** aynı fişte aynı ürünün farklı fiyatlı satırları artık ayrı satır ve doğru tutar (eskiden tek satır, son fiyat ×
  toplam miktar); aynı adlı iki ayrı kart ayrı satır ve ayrı maliyet; satış fişi detayında TUTAR artık dolu (eskiden "—").
  **Maliyet değişebilir:** adı sonradan değişmiş hammaddelerde maliyet kart fiyatından son alış ortalamasına döner; aynı adlı iki kartın
  ortak ortalaması ayrılır; kimliksiz eski alışlar ortalamadan çıkar.
- **Veri biçimi:** yeni cari satırları `urunId` taşır (bulutta `ek` içinde; şema göçü yok). Geri dönüş 1.744.86 bu alanı kullanmaz ama korur
  (yazarken `ek`e gider, okurken köke açılır — denetlendi).
- **Ad düzeni (1.744.81 + 1.744.85):** kullanıcının yazdığı yeni adlar kelime başı büyük ("ve" → "Ve", "ile" → "İle"; kısaltma / kod
  istisnaları aynen). Uygulamanın otomatik açtığı kart adları DEĞİŞMEZ ("Kesim işçiliği" aynen).

## 4. Doğrulamalar (kod sabitken; zincir-85, `bf10e7c`)

Sayım: her senaryo tek sınıfa girer — toplam = AYNI + FARKLI + HATALI + diğer.

| | Aday 1.744.85 (`434db18`) | Geri dönüş 1.744.86 (`dcaf37c`) |
|---|---|---|
| `kosu.sh` | 275 = 275 AYNI + 0 FARKLI + 0 HATALI + 0 diğer · birim BAŞARISIZ 0 | 274 = 274 AYNI + 0 + 0 + 0 · birim BAŞARISIZ 0 |
| Ekran (yerel) | renksiz-varyant 9/9, renksiz-barkod-okut 9/9, renksiz-barkod-depo-yok 5/5, sekme-gecis 10/10, ad-duzen 9/9, urun-adi-kimlik 16/16 | — |
| × Paket R 11 (b12_vosyr11) | reçete zinciri 12/12, emir kimlik 8/8, teslim×beden 5/5, kısmi teslim 8/8, ürün kartı kimlik 11/11, recete-renk-tuketim ölçüm raporu (sayacı yok; 1.744.81 ile birebir) | 0000 okutma 4/4 |
| Ürün adı önce / sonra | birim 16 KALDI → 33/33; ekran 6/16 → 16/16 | — |

**Önceki sayım hataları (düzeltildi):** 1.744.81 "275 = 267 + 7" ve 1.744.83 "275 = 270 + 4" eksikti — ikisinde de `kesimhane` HATALI
(çıkış 1; uygulamanın açtığı "Kesimhane işçiliği" kartı "Kesimhane İşçiliği" olduğu için tam adla bulunamadı, 30 sn zaman aşımı). Doğrusu
275 = 267 + 7 + 1 HATALI ve 275 = 270 + 4 + 1 HATALI. 1.744.85'te bu senaryo AYNI.

## 5. Karar (uygulandı)
Kullanıcı (a): otomatik kart adları değişmez; kullanıcının yeni girdiği adlarda her kelime büyük, "ve" / "ile" dahil; kısaltma / kod istisnaları
korunur. Uygulama: 013 girdi kaydı (kullanıcının yazdığı değerler) — `stok-v2/AD-DUZENI-KAPSAM.md` §3.

## 6. Açık bulgular (ayrı ayrı)

1. **K1 — Tanımlar yazmasının başlamaması: AÇIK.** 92 §5.1 aynen. 1.744.81 / 1.744.83 / 1.744.85 takımlarında `tanim-is-sirasi` AYNI — kök neden kanıtı değildir.
2. **`recete-genis` — AÇIK.** Geri dönüş 1.744.84 takımında FARKLI (zoom `1` / altın `1.1`, ilk çıktı `f7c49a4`'te), 1.744.86 takımında AYNI;
   aday takımlarında AYNI. Geçen koşular kapatma kanıtı değildir; nedeni belirlenmedi.
3. **Bildirim alt menüyü örtüyor — AÇIK KULLANIM HATASI, düzeltilmedi.** `BULGU-BILDIRIM-ALT-CUBUK.md`. 1.744.85 sekme sınamasında yine 8000 ms
   (telefonda bildirim görünürken alt çubuk ve "Tümü" kullanılamıyor). Aday bu hatayı taşır.
4. **Ad düzeni kayıt geçidi eksikleri — AÇIK.** `AD-DUZENI-KAPSAM.md` §2 (site grupları, iç içe makine / kalıp, gider grupları); terk edince düzeltme 12 formda.
5. Ürün adı: "başka cihaz" yalnız yerel kipte aynı depoyla ikinci tarayıcı olarak sınandı (sunucu kipinde iki cihaz DEĞİL); geçmiş sınırından
   düşmüş stok satırı + ad değişikliğinde kimliksiz uyarısı çıkmaz; 335 / 340 / 070 / 310 / 275'teki adla bakan yerler bu turda değişmedi.
6. **SF-261130001: HÜKÜM YOK.** 93 salt okur sorgusunun canlı sonucu gelmeden "gösterim sorunu" ya da "veri eksik değil" denemez. Yerelde
   görülen iki mekanizma (fiyatın adla aranması, satış satırının eksi işareti) yalnız olası açıklamadır.
7. 92 §5.3–5.8 aynen geçerli.
8. Ad düzeni girdi kaydı bellekte ve sekmeye özgüdür; kullanıcının yazdığı ad, kayıt aynı sekmede yapılmazsa (ör. yazıp sayfayı yenileyip başka
   yoldan kaydederse) düzeltilmeden kaydedilebilir. Geçitteki öteki eksikler `AD-DUZENI-KAPSAM.md` §2'de.
