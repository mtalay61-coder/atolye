# Yayın planı — aday 1.744.83 · geri dönüş 1.744.84 · Paket R sürüm 11 (30 Kasım 2026)

`92-YAYIN-PLANI-1.744.78-1.744.79-R11.md`'nin yerini alır (92 tarihçe olarak kalır). Onay adımları ve geri dönüş koşulları 82 / 92 ile aynı.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın, Supabase gün sonu fonksiyonunun yeniden yapıştırılması. **Bağımsız kod incelemesi ve aşağıdaki §5 kararı beklenir;
1.744.83 bu karar verilmeden kesin aday DEĞİLDİR.**

## 1. Commit'ler ve özetler

| Bileşen | Dal | Kod commit | Sınama sonucu commit | Dosya · SHA-256 |
|---|---|---|---|---|
| İstemci **1.744.83** | `claude/urun-adi-kimlik` | `cf75f40` (derleme; kod `bbc62c4`) | `4522b7a`, `6e63654`, `c3fcc55` | `atolye-erp-v1.744.83.html` · `717d66cf05cf4d9321ca45a55088f2cd64956ba17848eb928cd96f626ac181a7` |
| Geri dönüş **1.744.84** (1.744.48 kodu) | `claude/geri-donus-1744-84` | `0f21f66` | `f7c49a4` | `atolye-erp-v1.744.84.html` · `42ab87a859794687329ebd828c7c1265fed0b16313eddd9e0a3dfd3cda76a559` |
| **Paket R sürüm 11** | `claude/paket-r-s11-kopya-dar` | `5de7526` | `2e5f222`, `f879c95` | 92 §1 (değişmedi) |
| Yayındaki sürüm | `main` | `5937c33` | — | `atolye-erp-v1.744.48.html` · `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |

1.744.83 içerir: 1.744.78 (renksiz varyant / 0000, `0708c1a`) + 1.744.80 (sekme geçişi) + 1.744.81 (yeni kayıtlarda ad düzeni) + 1.744.83
(ürün adı değişince kimlikle). 1.744.82 (önceki geri dönüş) artık aday 1.744.83'ün altında — kullanılmaz; yerine 1.744.84.

## 2. Önerilen sıra (82 / 92 ile aynı; her adım ayrı onay)

1. Gece yedeği iş akışını el ile başlat, tamamlandığını doğrula.
2. Paket R sürüm 11 (92 §1 özetleri) → durum sorgusu `99 | GENEL | KURULU`, sürüm 11. Gözlem.
3. İstemci 1.744.83 yayını (`surum.json`).
4. **Yeni:** gün sonu e-posta raporu için `supabase-gun-sonu-fonksiyonu.ts` (1.744.83 dalı) Supabase'e yeniden yapıştırılır. Yapıştırılmazsa
   e-posta raporu eski davranışta kalır (eski ad, adla son alış) — uygulamadaki gün sonu ekranı yine düzelir.
5. Sorunda: istemci → **1.744.84**. Paket R gerekirse `78-r-durdur.sql` ya da `78-r-geri-al.sql`. Gün sonu fonksiyonunun eski hâli 1.744.48
   dalındaki dosyadır.

## 3. Yayının değiştirdikleri (92 §3'tekilere ek)

- **Ürün adı (1.744.83):** fiş ve gün sonu ürünü kimlikle bulur, güncel adı gösterir; işlem anındaki ad cari satırında kalır ve Fişler'de
  parantez içinde görünür. Geçmiş kayıtlar DEĞİŞTİRİLMEZ. Fiş fiyatı stok–cari ortak hareket kimliğiyle. Son alış / maliyet / gün sonu stok
  fiyatı ürün kimliğiyle; kimliği çözülemeyen eski alış satırı hiçbir karta bağlanmaz (ürün kartında "bağlanmadı" uyarısı).
  **Görünür değişiklikler:** aynı fişte aynı ürünün farklı fiyatlı satırları artık ayrı satır ve doğru tutar (eskiden tek satır, son fiyat ×
  toplam miktar); aynı adlı iki ayrı kart ayrı satır ve ayrı maliyet; satış fişi detayında TUTAR artık dolu (eskiden "—").
  **Maliyet değişebilir:** adı sonradan değişmiş hammaddelerde maliyet kart fiyatından son alış ortalamasına döner; aynı adlı iki kartın
  ortak ortalaması ayrılır; kimliksiz eski alışlar ortalamadan çıkar.
- **Veri biçimi:** yeni cari satırları `urunId` taşır (bulutta `ek` içinde; şema göçü yok). Geri dönüş 1.744.84 bu alanı kullanmaz ama korur
  (yazarken `ek`e gider, okurken köke açılır — denetlendi).
- **Ad düzeni (1.744.81):** yeni kayıt adları kelime başı büyük. Uygulamanın kendi açtığı kartlar da düzeltiliyor — §5.

## 4. Doğrulamalar

| | Aday 1.744.83 (`cf75f40`) | Geri dönüş 1.744.84 (`0f21f66`) |
|---|---|---|
| `kosu.sh` | 275 senaryo · 270 AYNI · 4 FARKLI (hepsi §5) · birim hatasız | 274 · 273 AYNI · `recete-genis` FARKLI (açık bulgu) · birim hatasız |
| Ürün adı | birim `birim-urun-adi-kimlik` önce 16 KALDI → 33/33; ekran `ekran-urun-adi-kimlik` önce 6/16 → 16/16 | — |
| Ad düzeni ekranı | `ekran-ad-duzen` 9/9 (1.744.81'de de 9/9; önceki 6/2 sınama hatasıydı) | — |
| 1.744.81 ile ekran (zincir-81) | renksiz-varyant 9/9, okutma 9/9, depo-yok 5/5, sekme 10/10, R11 × 1.744.81 reçete 12/12, emir 8/8, teslim×beden 5/5, kısmi 8/8, ürün kartı 11/11 | 1.744.82 ile 0000 okutma 4/4 (1.744.84'te YENİDEN KOŞULMADI — kod aynı, yalnız numara) |

**1.744.83 ile yenilenmeyenler (kod değişti, yeniden koşulmalı):** dört renksiz ekran testi, sekme testi ve Paket R 11 ekran zincirleri
1.744.81'de koşuldu; 1.744.83 fiş / gün sonu / maliyet / gruplama kodunu değiştirdiği için bu zincirler 1.744.83 ile yeniden koşulmadı.
Geri dönüşte 0000 okutma testi 1.744.84 ile yeniden koşulmadı.

## 5. KARAR BEKLEYEN — ad düzeni uygulamanın kendi ürettiği adları da düzeltiyor (1.744.81'den)

Kayıt geçidi (`saveTanimlar` / `saveMuhasebe`) Tanımlar'a giren HER yeni öğenin adını düzeltiyor; kullanıcının yazmadığı, uygulamanın
açtığı kartlar dahil: "Kesim işçiliği" → "Kesim İşçiliği", "Satış gelirleri" → "Satış Gelirleri", "Alışlar (mal ve hammadde)" → "Alışlar
(Mal Ve Hammadde)". Kod bu kartları harf duyarsız (`kodEsit`) aradığı için bağ kopmuyor; ama eski kurulumlarda "Kesim işçiliği", yenilerde
"Kesim İşçiliği" olur ve bağlaç "ve" büyür. Seçenekler: (a) uygulamanın ürettiği adlar düzenlenmesin (öneri — geçide kaynak ayrımı gerekir);
(b) düzenlensin → dört altın güncellenir. Ayrıca: kullanıcının yazdığı adlarda "ve", "ile" gibi bağlaçlar küçük mü kalsın?

## 6. Açık bulgular (ayrı ayrı)

1. **K1 — Tanımlar yazmasının başlamaması: AÇIK.** 92 §5.1 aynen. 1.744.83 ve 1.744.81 takımlarında `tanim-is-sirasi` AYNI — kök neden kanıtı değildir.
2. **`recete-genis` — AÇIK.** 1.744.84 takımında yine FARKLI (zoom `1` / altın `1.1`), ilk çıktı korundu (`f7c49a4`). Aday takımlarında AYNI.
3. **Bildirim alt çubuğu örtüyor — AÇIK, düzeltilmedi.** `BULGU-BILDIRIM-ALT-CUBUK.md`. Telefonda bildirim görünürken ~8 sn menü kullanılamıyor.
4. **Ad düzeni kayıt geçidi eksikleri — AÇIK.** `AD-DUZENI-KAPSAM.md` §2 (site grupları, iç içe makine / kalıp, gider grupları); terk edince düzeltme 12 formda.
5. Ürün adı: "başka cihaz" yalnız yerel kipte aynı depoyla ikinci tarayıcı olarak sınandı (sunucu kipinde iki cihaz DEĞİL); geçmiş sınırından
   düşmüş stok satırı + ad değişikliğinde kimliksiz uyarısı çıkmaz; 335 / 340 / 070 / 310 / 275'teki adla bakan yerler bu turda değişmedi.
6. SF-261130001: 93 salt okur sorgusunun canlı sonucu bekleniyor. Beklenti (koddan, doğrulama değil): BR. FİYAT "—" ad değişikliğinden
   (gösterim), TUTAR "—" satış işaretinden; veri eksikliği değil.
7. 92 §5.3–5.8 aynen geçerli.
