# #427 — son inceleme paketi (11 Aralık)

Bu belge #427'yi incelemeye hazır hâle getirmek için yazıldı; yeni kapsam AÇMAZ. Ayrıntı ve kanıt: `OKU.md` (H1 / H2 / H3 / 206 / 210),
`stok-v2/guvenlik/167-YAYIN-SIRASI.md` (on ikinci satır). **Hiçbiri yapılmadı ve her biri ayrı onay ister:** canlı SQL, `surum.json`,
`main`'e birleştirme, `min_istemci_surum` (sürüm kapısı), etkinleştirme. PR taslak.
**Denetim tamamlandı SAYILMAZ** — karar kullanıcının. Açık kalan işler: §8. **Sunucu paketi 210'dur — önce §0a.**

## 0a. 210 turu (11 Aralık) — canlıya hizalı 178 tabanı; ÖNCE BUNU OKU

Kullanıcı isteği (11 Aralık, §3b'den sonra): "Önce yerel test tabanını canlıdan doğrulanan 178 gövdeleri ve dolu kurulum damgasıyla hizala.
Ardından yeni rezervasyon hesabını bu tabana uyarla. … Eski 205/206 dosyalarını kurulabilir seçenek olarak sunma." Bu bölüm §0–§7'deki
**206 anlatımının yerine geçer**; aşağıdaki bölümler tarihçe ve 206 kanıtı olarak duruyor. **Sunucu paketi artık 210**; 205 ve 206 dosyaları
KURULMAYACAK (ilk deyimleri `raise exception … KURULMAYACAK … hiçbir şey değiştirilmedi` — gidiş-dönüşte J / K / L ile sınandı).

**Taban.** `den_canli` = `den467` + 178'in `348a156` gövdeleri (canlıyla aynı) + dolu kurulum damgası (`2026-12-07 18:43:28.583063+00`).
`den_canli485` = aynısı, `min_istemci_surum` 1.744.485 (kapı adımı sonrası durum); `den_canli485_cr` = gövdeler CRLF — canlının ham md5'leri
yerelde birebir üretildi (`d99c4996…`, `d08cb5aa…`, `0c7ea82e…`, `b67faeae…`, `8dfa9fef…`). `den210` = `den_canli485` + 210. Rezervasyon
sunucu fikstürleri: `rzc_178` (canlı gövdeler, kapı 485, damga dolu) / `rzc_210` / `rzc_geri` (210 → geri al).

**210 ne yapar.** 206'nın sunucu hesabını CANLI `rez_tuketim_uygula` gövdesine ekler; DOLU KAPASİTE bloğu bayt bayt aynı, sunucu çağrısı o
bloktan SONRA. `rez_tuketim_tamamla` (satır başına) DEĞİŞMEZ. 206'dan tek içerik farkı `rez_sunucu_hesap`'ta: kurulumdan önce kesilip 178
yolunda KISMEN tamamlanmış fiş sonradan `rezFisler` olarak gelirse 210 onu da hesaplar, kendi 178 izini kapasiteden düşer (DOLU KAPASİTE'nin
sunucu karşılığı); o anahtarda iade varsa **KR163** (aşağıda). Önkoşul CR'siz md5 ile: yalnız satır sonu farkı kabul edilir.

### Sonuçlar — iki taban AYRI

| Kontrol | Canlıyla eşleşen 178 tabanı (`den_canli485` / `rzc_178`) | 210 tabanı (`den210` / `rzc_210`) | Ham |
|---|---|---|---|
| Dört bölüm zinciri (güncel betik `zincir-dort-bolum.js`, A2 onaylı silme kuralı) | **750 / 0** | **750 / 0** | `zincir-178-canli.txt`, `zincir-210.txt` |
| Ekran İC1 / İC2 / İC2Y / İCİ / K6 / IV | 402 / 15 — 15'in hepsi İC2 / İC2Y / İCİ "eski B ekranı" satırları: 178 istemci farkı bayat yükle 0 tüketim yazar (rez_tuk 0, beklenen 1–2). Canlı 178'in açık boşluğu (206 / 210'un çözdüğü İC2) — 178 tabanının gerçek sonucu, sayım düzeltilmedi | **445 / 0** (K6'nın ⊘ KR161 satırı geçti SAYILMADI) | `iki-cihaz-178-canli.txt`, `iki-cihaz-210.txt` |
| H1 (V1–V6, EV1) | — (istemci düzeltmesi; sunucuya bağlı değil) | **339 / 0** | `h1-210.txt` |
| H2 (H2A–E, V7, EV2, GB1–2) | — | **678 / 0** | `h2-210.txt` |
| H3 (H3A–G) | — | **357 / 0** | `h3-210.txt` |
| Yarış RPC (teslim ↔ önceki teslimin iptali, iki sıra, aynı anda, stres 20) | **29 ✓ / 1 ✗** — tek ✗: stres 20/20 kilitlenme (aşağıda) | **15 / 0**, stres 0 / 20 | `yaris-210-rpc.txt` (iki taban tek dosyada) |
| 178 takımı `rez-tuketim-sina.js` (sürüm başlığı 485) | **56 / 0**; geri alınmış (`rzc_geri`) **56 / 0** | 34 / 22 — 22'si 206'daki 22 ile BİREBİR aynı liste (§7 sınıfı: T4a tasarım, T5b–k / T7f–i / T9 betik yan ürünü, T7a iyileşme) | `rts-210tur-*.txt` |
| 210 × 178 takımı (`sunucu-206-178-takimi.js`, kurulu md5 2d705c9b) | — | **36 / 0** | `t178-210.txt` |
| Koruma takımı (`sunucu-210-koruma.js`, K1–K5b, 178 karşılaştırmalı) | (her senaryonun 178 kolu aynı dosyada) | **47 / 0** · 210 ilk taslağıyla 43 / 4 (karşı-olgu: K5 kısmi iz kayboluyordu) | `koruma-210.txt`, `koruma-210-ilk-taslak.txt` |
| Üç madde (`uc-madde-sunucu.js`) | 12 / 0 · geri alınmış 12 / 0 | 5 / 7 — 7'si fikstür biçimi / bayrak farkı, son tüketilenler aynı | `uc-madde-210tur-*.txt` |
| Kurulum gidiş-dönüşü + durma durumları (B–M) | geri al → canlı gövdeler `abd4ff15` / `b8dd4c4d` / `ef764b01` / `f7e2edd5` / `a35d2794` | uygula → 210 değerleri; iki kez çalıştırma güvenli | `gidis-donus-210.txt` |
| Yarış 208 kilit sırası | — | 210: 14 / 14 (208 öncesi, ✗ listesi `yaris-208.txt` ile aynı) · **210 + 208: 28 / 0** | `yaris-208-210.txt` |
| Teslim / teslim iptali ↔ silme | — | 210: 18 / 2 (iki ✗ = `uretim_plan_geri_al` dar penceresi 40P01, §4b — 206a'daki ile aynı) · **210 + 208: 20 / 0** | `teslim-silme-yaris-210*.txt` |
| `stk_*` kilit (209) | — | 12 / 0 + 4 RİSK (R2a / R2b, bilinen açık iş §4e — 210 ile ilgisiz), 208'li de aynı | `stk-kilit-209-210.txt` |
| 199 sunucu takımı (sade / `fis_kes_rez`) | — | **49 / 0 · 49 / 0** (208'li de aynı) | `s199-210-*.txt`, `s199-rez-210-*.txt` |
| 196 sunucu takımı | — | **40 / 0** (208'li de aynı) | `s196-210-*.txt` |
| `sql/sunucu-206-sinama.sql` (tutulan İC1) | — | `ham/sunucu-206.txt` ile aynı (yalnız md5 ve KR161'in satır numarası 68 → 99); İC1 210 tabanında koşulup tutuldu (80 / 0, `iki-cihaz-210-ic1-tut.txt`) | `sunucu-210.txt` |

**Sonuç sayılmayanlar (çıktı gerekçesiyle kayıtta):**
- `zincir-210-ekbetik-eski-a2.txt` — **737 / 11**. Eski `zincir-ek.js` kopyasıyla alındı; A2'si teslimli emrin silinmesini bekliyor. Onaylı 199
  kuralı silmeyi reddediyor, veri değişmiyor (§7a). Güncel zincir sonucu DEĞİL; güncel sonuç yukarıdaki 750 / 0.
- `rts-210tur-*-surum-256.txt` — betik sürüm başlığı 1.744.256 gönderdi, kapı 485 → 8 / 48 AT001; başlık 485 ile yeniden koşuldu.
- `t178-210-ilk-md5-beklentisi.txt` — 35 / 1: betikte kurulu md5 beklentisi 206'nın `071ddb55`'iydi; 210'un `2d705c9b`'si yazılıp yeniden koşuldu.
- `*-kimlik-hatasi.txt` (yarış 208, teslim-silme ×2, stk-kilit) — betikler eski anlık görüntünün sabit üretim / rezervasyon kimliğini
  (`uretim-mxiirh8r-5483`) kullandı, yeni den210 zincirinde kimlik farklı → teslim KR097 ile reddedildi, hiçbir senaryo kurulamadı. Kimlikler
  ortamla verilip (`EMIR`, `REZ`; 196 kopyasında atama kimlikleri) yeniden koşuldu.
- `sunucu-210-gecis-178-ic1.txt` — sınama 178 tabanında tutulan İC1 üstüne 210 kurularak koşuldu (fişler 178 yolundan): S0'ın "F2 işlenmiş"
  varsayımı tutmuyor (geçiş durumu), 206 çıktısıyla karşılaştırılamaz. Eşdeğer koşu 210 tabanında tutulan İC1 üstünde (`sunucu-210.txt`).

**29 / 30'daki tek ✗ (canlı 178 tabanı).** Yarış RPC'nin stres bölümü: 20 kez aynı anda teslim (`fis_kes_rez`) ve önceki teslimin iptali
(`fis_iptal_rez`). 178'de iki yol rezervasyon ve üretim satırlarını TERS sırada kilitler; 20 denemenin 20'sinde biri 40P01 (kilitlenme) ile
düşer. Veri bozulmaz (düşen işlem tümüyle geri alınır, "sıralı başvuru dışı 0", "iz uyumsuz 0"), ama kullanıcının o işlemi hata alır ve yeniden
girmesi gerekir. 205 tabanında da aynıydı (20 / 20). 210 (206'nın kilit düzeni: önce üretim satırı, sonra rezervasyonlar kimlik sırasıyla)
0 / 20. Bu ✗ canlıdaki bugünkü durumu gösterir; sınama hatası değil.

### KR163 — eklenen geçici güvenli duruş (başarılı akış SAYILMAZ)

KR161 / KR162 gibi atomik ret: işlem hiçbir şey yazmadan döner. **Yalnız geçişte** oluşur (210 kuruluyken 178 yolu üretim fişine `kes` izi yazmaz).
Koşul: `rezFisler` içindeki önceki fiş 210'dan ÖNCE kesilmiş ve kendi isteğiyle 178 yolunda kısmen tamamlanmış (izi var) VE o anahtarda iade var
(fişte "-İade" hareketi ya da 178 izinde düşüş). Bu durumda o fişin kalan payı güvenle hesaplanamaz.

Örnek — gerçek ret yolunda ölçüldü (`koruma-210.txt` K5b): sipariş SAT-9001 (inceleme fikstürü), ZC Deri iki rezervasyon. **Kurulumdan önce**
usta işi teslim etti: fiş C (deri çıkışı 4, artan 1 m **iade**); kendi isteği 178 yolunda REZ1'i 0 → 2 yaptı (kısmi iz). **210 kuruldu.** Sonraki
ara proses teslimi D'nin geç tamamlaması `rezFisler: [C]` ile geldi → **KR163**. Engellenen gerçek işlem: D'nin geç rezervasyon tamamlaması —
C'nin kalan payı (REZ2) o işlemde yazılmadı; rezervasyonlar, iz ve `rez_sunucu_fis` (C işaretlenmedi) DEĞİŞMEDİ. Aynı istek yeniden gönderilse
yine KR163 (koşul verinin kendisinde). Aynı fiş iadesizken (K5) 210 kalan 1 m'yi REZ2'ye yazıyor — reddin nedeni yalnız iade. Canlıda bu koşula
giren fiş sayısını 207 satır 82 / 83 verir (aşağıda).

### Kurulum ve geri almanın canlı korumaları KORUDUĞUNUN kanıtı

| Kanıt | Ne gösterir | Ham |
|---|---|---|
| Gövde: 210 `rez_tuketim_uygula` = canlı `348a156` gövdesi + 4 ek; DOLU KAPASİTE bloğu bayt bayt aynı; `rez_tuketim_tamamla` hiç değişmez (önkoşul VE son denetim `b8dd4c4d` ister) | iki koruma kodu yerinde | 210 dosya başlığı, `gidis-donus-210.txt` |
| K1 / K2 / K3 (210): çok fiş, iki rezervasyon, kısmi 178 izi, bayat / fazla yük, yanıt kaybı tekrarı → REZ2 bir kez uygulanır, toplam ≤ rezervasyonlu deri, tek fiş; DOLU KAPASİTE durumunda (`bDeri = 0`) sunucu değeri 0 → fazla tüketim yok | dolu kapasite + satır başına, 210 kuruluyken | `koruma-210.txt` |
| K4: 210 kur → geri al → satır başına: D'nin REZ4'ü uygulanır (zatenUygulandi DEĞİL); DOLU KAPASİTE: KR148, hiçbir şey yazılmaz; sunucunun daha önce yazdığı iz 178 tetikleyicisiyle geri alınır | geri al sonrası iki koruma geri döner ve çalışır | `koruma-210.txt` |
| K5: kısmi fişin kalan 1 m'si REZ2'ye gider — 178'de de 210'da da (kaybolmaz) | 210, 178'in satır başına sonucunu verir | `koruma-210.txt` |
| Gidiş-dönüş `den_canli485` ve `den_canli485_cr`: uygula → geri al → canlı gövdeler (`abd4ff15` / `b8dd4c4d` / `ef764b01` / `f7e2edd5` / `a35d2794`), sunucu nesneleri yok; tekrar uygula ✓; durma durumları B–M (yanlış gövde, damga boş, kapı düşük, eski 205 / 206, son denetim) hiçbir şey değiştirmedi | geri al canlı 178'i birebir geri yükler | `gidis-donus-210.txt` |
| `rts` / `uc-madde` geri alınmış şablonda (`rzc_geri`): 56 / 0, 12 / 0 = canlı 178 ile aynı | geri al sonrası 178 takımları tam | `rts-210tur-rzc_geri.txt`, `uc-madde-210tur-rzc_geri.txt` |
| 207 `rzc_geri` / `den_canli485`: geri al sonrası gövdeler "TAMAM (yalnız CR farkı)", 210 nesneleri yok, 0 DUR | 207 geri dönüşü doğrular | `on-kontrol-207-210tur-*.txt` |

### 207 ve kurulum önkoşulları (güncellendi)

207 (`261726c9…`): "önce" = canlı 178 CR'siz değerleri, "sonra" = 210; `rez_tuketim_tamamla` korunan satır; yeni satırlar 17 `rez_sunucu_hesap`,
18 `rez_sunucu_tetik`; karşılaştırma CR'siz (ham ≠ CR'siz ise "TAMAM (yalnız CR farkı)"). Yeni BİLGİ satırları 82 (açık üretimlerde geri
alınmamış 178 `kes` izi taşıyan geçerli fiş sayısı = geçişte 210'un hesaplayacağı kısmi fişler) ve 83 (bunlardan iade içeren — üst sınır: o
üründe KR163 adayı). Yerel doğrulama: `den_canli485`, `den_canli485_cr`, `rzc_178`, `rzc_geri` 0 DUR; `rzc_210` 210 değerleri, 0 DUR; bir boşluk
eklenmiş gövde DUR; `den206` (206 değerleri) ve `den467` (eski 178, boş damga) DUR; satır 82 / 83 dolu veride sayım veriyor. Ham:
`on-kontrol-207-210tur-*.txt`.

## 0. Kapsam — SABİT (11 Aralık, kullanıcı kararı "#427'nin kapsamını sabitle")

#427 bundan sonra yalnız şunları taşır; yeni kod / yeni SQL paketi EKLENMEZ (kapsam ancak kullanıcı açıkça yeniden açarsa değişir):

| Parça | Dosya |
|---|---|
| İstemci aday / geri dönüş | `atolye-erp-v1.744.485.html` (H1 + H2 + H3) / `atolye-erp-v1.744.486.html` (467 kodu) |
| Sunucu | **210** (uygula / geri al — 11 Aralık, kullanıcının açık isteğiyle 206'nın yerine, §0a), **208** (uygula / geri al — ayrı onaylı ama GEREKLİ adım: 210 + 208 birlikte sınanan yarış çözümü; 208 kurulmazsa teslim–silme kilitlenme riski kapanmış sayılmaz — 11 Aralık kullanıcı kararı). 205 / 206 dosyaları KURULMAYACAK (ilk deyimde durur; tarihçe ve kanıt için duruyor) |
| Yalnız okuyan | **207** (canlı ön kontrol: gövdeler CR'siz, 210 nesneleri, ayar + kurulum damgası, tetikleyiciler, cihaz, etki, geçiş), **209** (B4 / B3a / B3a-2 / yetki / önkoşul; 38 / 41'in yerine) |
| Kanıt | sınama betikleri, maskeli ham çıktılar, bu belge, `OKU.md` |

KAPSAM DIŞI (ayrı iş, ayrı dal, ayrı onay): **R2b** (`ACIK-R2B.md`) ve aynı incelemedeki R2a / R1K (§4e); alış rezervasyonu hesabı; sunucu
eksi stok koruması; KR161 / KR162 / KR163'ün kalıcı çözümü; üretimsiz yolların kilit sırası; `degisiklik` 'tekil' üzerinden başka çiftler; ustada
kalan malzeme işi (başlatılmadı).

## 1. Sabit baş ve parmak izleri

- Dal `claude/h1-h2-stok-duzeltme`, taban `main` `2a2661c` (PR #426 birleşmesi, `surum.json` 1.744.467).
- **Kod başı** (SQL + sınama betikleri): `d5835784328d87741042c3561aa480ce26bd9304` (210 turu: 210 paketi, 205 / 206 KURULMAYACAK, 207 güncel, sınama betikleri, maskeli ham; önceki `e095afa` 208 kilit sırası, `94339bd` K1 erken kilit). Belgenin kendisi bir sonraki commit'te;
  **inceleme başı = PR gövdesindeki son SHA** (belge kendi SHA'sını içeremez).
- `src/` `e4b145b`'den beri değişmedi. HTML'ler yeniden üretilmedi:

| Dosya | sha256 |
|---|---|
| `atolye-erp-v1.744.485.html` (aday) | `d80548845cfb212691f2e1b4bbc58d28a5146111bf41b647c351628ca1df6d38` |
| `atolye-erp-v1.744.486.html` (geri dönüş = 467 kodu) | `cd1db2df459d86510bcc73581ffd6ce8949bbc90cd4e85d7426fdc6012b83c89` |
| `stok-v2/guvenlik/210-rez-sunucu-hesap-uygula.sql` (11 Aralık, canlı 178 gövdesi + sunucu hesabı, §0a) | `15724866cde92d5b331a38fb16d47aca86baf98239c625f2ba1b4defedb1869c` |
| `stok-v2/guvenlik/210-rez-sunucu-hesap-geri-al.sql` (canlı 178 gövdelerini birebir geri yükler) | `80d963f5f1c846fe548709ffd4588f4c875dd8f1bb30481da0139710bc358397` |
| `stok-v2/guvenlik/207-427-canli-on-kontrol-salt-okur.sql` (salt okur; CR'siz karşılaştırma, önce = canlı 178, sonra = 210, satır 17 / 18 / 82 / 83 yeni) | `261726c9969341f5558bdc8747d345f67bd3a338e4b94a54683f70fd4ba96ab2` (önceki `c5b090c2…`) |
| `stok-v2/guvenlik/205-rez-iade-mahsup-uygula.sql` / `-geri-al.sql` (KURULMAYACAK — ilk deyimde durur) | `e97a0b566746025217d0a095addfc1bcc66db33ee4a0cc01460b04f53d79f9ea` / `e3e8ef070b76c2d349999feb2ac7de729b13d6356836665bb6f468d7e605a846` |
| `stok-v2/guvenlik/206-rez-sunucu-hesap-uygula.sql` / `-geri-al.sql` (KURULMAYACAK — ilk deyimde durur; önceki `bfb1163f…` / `6ea94d16…`) | `6b891bc92a11dfe0d32bec7d82179c05955234589912983590826b5ce45cc31c` / `3a2ef531778c9a95ccd9fd00594ce6ec9419553d555f274920d0b9341918f5c3` |
| `stok-v2/guvenlik/208-uretim-silme-kilit-sirasi-uygula.sql` (11 Aralık, ortak kilit sırası, §4d) | `23108159a8678443135f29ccd377c37b199328e876b3f421019d14157ea55935` |
| `stok-v2/guvenlik/208-uretim-silme-kilit-sirasi-geri-al.sql` | `56aeeace5342cf3d00deb4cf90f1c510583a923e0145c4fffd196dc82edb4ab6` |
| `stok-v2/guvenlik/209-canli-b4-paket-durum-salt-okur.sql` (salt okur; 38 ve 41'in YERİNE, §4f) | `16592450c6b821a7173d813b149cc77b6c5477ffd4b475a58ecf1df37c6900c5` |

205 / 206 dosyalarının hepsi KURULMAYACAK (11 Aralık, §0a). Daha önce de eski 206 uygula dosyaları GEÇERSİZDİ: `99cbae2` (G1 hatası, §4) ve `725aa7b3…` / `196c67b` (K1 kilitlenmesi, §4b). İşlev gövdeleri
`196c67b` ile aynı; yeni olan yalnız `rez_sunucu_kilit` işlevi ve tetikleyicisi.

### İşlev gövdeleri — 210 turu, CR'siz md5(replace(prosrc, chr(13), ''))

| İşlev | Canlı 178 (`348a156`; canlıdan doğrulandı) | 210 |
|---|---|---|
| `rez_tuketim_uygula` | `abd4ff158597c52ae16a8fec4612cc8e` (canlı ham `d99c4996…`) | `2d705c9b711fa7e9bd2a6f8046d393ab` |
| `rez_tuketim_tamamla` | `b8dd4c4dff6f4fbde4f93318609e0d02` (ham `d08cb5aa…`) | = canlı (210 dokunmaz) |
| `fis_kes_rez` | `ef764b01263487d95e6e9bd494b8b2cd` (ham `0c7ea82e…`) | `9d71a7a9f9b7f7f2906f8e13ebc93ed8` |
| `rez_fis_iptal_tetik` | `f7e2edd55b159602292fe6b91f8b410d` (ham `b67faeae…`) | `fb39c643d8fc466f41580be551a22f2e` |
| `fis_iptal_rez` | `a35d2794c78c1b562b3840baf1ab6ce2` (ham `8dfa9fef…`) | `5decbaba07943dde802494825e4d7ec7` |
| `rez_sunucu_hesap` (yeni) | — | `0e06ac469825c97726224a3acc49af76` (206'nın `e26fc28d…`'si DUR) |
| `rez_sunucu_tetik` (yeni) | — | `30b42b56dd81243155fd51258baebe8a` |
| `rez_sunucu_kilit` (yeni) | — | `a4a93f3cec79f0e0518ba0b30e75b479` |

210'un önkoşulu ilk beş işlevi CR'siz denetler: yalnız canlı 178 ya da 210 değeri (yeniden çalıştırma) kabul; damga dolu ve kapı ≥ 1.744.485
olmalı; değilse "hiçbir şey değiştirilmedi" ile durur. Geri al yalnız 210 değerlerinde çalışır ve son denetimde canlı 178 değerlerini ister.

### İşlev gövdeleri — md5(prosrc) (206 turu, tarihçe)

| İşlev | 178 (canlıya hizalı `den467`) | 205 | 206 (bu paket) |
|---|---|---|---|
| `rez_tuketim_uygula` | `4b1d80621b5982f4f9a4f5df90013271` | `8f98a96f…` | `071ddb5543752a9026909d05ea24baa9` |
| `fis_kes_rez` | `ef764b01263487d95e6e9bd494b8b2cd` | = 178 | `9d71a7a9f9b7f7f2906f8e13ebc93ed8` |
| `rez_fis_iptal_tetik` | `f7e2edd55b159602292fe6b91f8b410d` | = 178 | `fb39c643d8fc466f41580be551a22f2e` |
| `fis_iptal_rez` | `a35d2794c78c1b562b3840baf1ab6ce2` | = 178 | `5decbaba07943dde802494825e4d7ec7` |
| `rez_sunucu_hesap` (yeni) | — | — | `e26fc28df0e9f2db42ebc5f3b4403c3a` (99cbae2'deki `df753cc7…` geçersiz) |
| `rez_sunucu_tetik` (yeni) | — | — | `30b42b56dd81243155fd51258baebe8a` |
| `rez_sunucu_kilit` (yeni, K1) | — | — | `a4a93f3cec79f0e0518ba0b30e75b479` |

(Tarihçe) 206'nın koruma bloğu yalnız ilk dört işlevin 178 / 205 / 206 değerlerini kabul eder; değilse "hiçbir şey değiştirilmedi" ile durur.

**208 gövdeleri — md5(replace(prosrc, chr(13), ''))** (CR'siz; canlıda `fis_iptal` / `fis_iptal_toplu` / `fis_bag_coz` gövdesinde CR var,
ham md5'leri `470fb906…` / `51af09ed…` / `0cfd479a…`):

| İşlev | 208 öncesi (canlıya hizalı `den206a`) | 208 |
|---|---|---|
| `uretim_sil` | `f4944ad29c228907ce9f4add44d07fea` | `28854064e69a08ec93f293250dbcbba7` |
| `uretim_plan_geri_al` | `fc6682ef4fc1f152359b50e6a22b1857` | `ba347e5fc882b8c060446a56259113d9` |
| `fis_iptal` | `eced3aba9d69309ad0712280744e4d13` | `2aa4db5726d2173a196d7118c7f55c01` |
| `fis_iptal_toplu` | `926db5f07e59a9cea6261e11eba02315` | `0f7262e707329d3e40552cb9c3db6f84` |
| `fis_bag_coz` | `2dc15b16292bd157c1924279359c3027` | `e275a6565780201360dbeb5e5e449405` |

208'in koruma bloğu her işlev için yalnız bu iki değeri kabul eder (CR farkı yok sayılır); biri bile değilse hiçbir şey değiştirmeden durur.

## 2. Değişen işlevler

**İstemci 485 (`src/`, H1 / H2 / H3):** İşi Ver beden adedi sayıya çevrilir (H1); artan iadesi rezervasyonu aşan çıkışa mahsup edilir
(H2, `teslimRezervasyonHesapla`); "artan" kutusu yalnız öneri, önceki teslimlerin rezervasyonsuzuna mahsup (H3). Ayrıntı `OKU.md`.

**Sunucu 206** (205'in yerine; 204 KURULMAZ):

| Nesne | Değişiklik |
|---|---|
| `rez_tuketim_uygula` | istemci farkı yerine `rez_sunucu_hesap` sonucunu yazar; işlenmiş fişte yeniden çağrı hiçbir şey yazmaz |
| `fis_kes_rez` | `rezFisler` sunucunun işlediği fişse kabul (178'de KR147) |
| `rez_fis_iptal_tetik` | rezervasyondan önce üretim satırını kilitler (tek kilit sırası) |
| `fis_iptal_rez` | aynı sırayla, yazmadan önce kilitler |
| `rez_sunucu_fis` (yeni tablo) | fiş başına "işlendi" işareti |
| `rez_sunucu_hesap` (yeni) | fişin rezervasyon etkisi: güncel kayıtlar, kilitten sonra okunur; KR161 / KR162 |
| `rez_sunucu_tetik` + ertelenmiş kısıt tetikleyicisi `rez_sunucu_hesap` (stk_fis) | sade `fis_kes` (yük yok) işlem sonunda aynı hesabı yapar |
| `rez_sunucu_kilit` + ertelenmemiş AFTER INSERT tetikleyicisi (stk_fis) | üretim fişi satırı eklenir eklenmez siparişin bütün stok rezervasyonlarını kimlik sırasıyla kilitler; hiçbir şey yazmaz (K1, §4b) |
| `fis_iptal_toplu`, `uretim_sil`, `is_verme_iptal`, `b4_teslim_denetle` | 206 DOKUNMADI. (İlk yazımdaki "üretimi zaten önce kilitliyorlar" `fis_iptal_toplu` ve `uretim_sil` için YANLIŞTI: ikisi de fişi üretimden önce kilitliyordu — §4d; 208 düzeltir.) |

**Sunucu 208** (11 Aralık; 206'ya bağlı DEĞİL, ayrı dosya, 174 dosyası değiştirilmedi): yalnız kilit SIRASI. Beş işlevde üretim satırı
kilidi kalem kilidinden hemen sonraya alındı. Denetimler, ret kodları, yazmalar, dönüş değerleri, yetkiler, `security definer` ve
`search_path` aynı (kurulum sonrası karşılaştırıldı).

| İşlev | Değişiklik |
|---|---|
| `uretim_plan_geri_al` | `fis_kalem_kilitle`'den hemen sonra üretim satırı `for update` (EKLENDİ; rezervasyon artık üretimden sonra) |
| `uretim_sil` | üretim kilidi + "zaten yok" denetimi kasa / fiş kilitlerinin önüne TAŞINDI |
| `fis_iptal` | fişin ve bağlı fişinin üretimleri kasa / fiş kilitlerinden önce (EKLENDİ; sonraki b4 / tetikleyici kilidi etkisiz) |
| `fis_iptal_toplu` | hedef fişlerin üretimleri kasa / fiş kilitlerinden önce (EKLENDİ) |
| `fis_bag_coz` | üretim kilidi fiş kilidinin önüne TAŞINDI |

## 3. Kurulum sırası (her adım ayrı onay; hiçbiri yapılmadı)

1. **207 salt okur** (canlı SQL Editor). Beklenen (210 turu): gövdeler canlı 178 değerleri — CR'siz eşit, ham farklıysa "TAMAM (yalnız CR
   farkı)"; 210 nesneleri yok ("TAMAM (210 öncesi)"); kurulum damgası DOLU (canlıda 7 Aralık — §3b); kapı ve cihaz satırları DUR (485 henüz
   yayında değil). Gövde satırında DUR varsa kurulum önerilmez (§3a kuralı). Damga BOŞSA DUR; otomatik düzeltme yok.
2. **485 yayın**: `surum.json` → `{"surum":"1.744.485","url":"atolye-erp-v1.744.485.html",…}`.
3. Bütün cihazlar 485+ (207 bölüm 5, son 30 gün günlüğü).
4. `min_istemci_surum = '1.744.485'` (210 dosyası bundan küçükse durur).
5. **207 yeniden**: DUR ve KARAR satırı kalmamalı (KARAR = eşik altı cihaz). BİLGİ satırları okunur: bölüm 6 KR161 / KR162 aday
   siparişleri, bölüm 7 satır 82 / 83 — geçişte 210'un hesaplayacağı kısmi 178 izli fişler ve bunlardan iade içerenler (KR163 adayı; §0a).
   Bunlar kullanıcıya önceden söylenir.
6. **210 uygula** (`210-rez-sunucu-hesap-uygula.sql`; yalnız canlı 178 gövdesinin üstüne — CR farkı kabul, başka fark DUR). 205 / 206 dosyaları
   KURULMAZ (çalıştırılırsa ilk deyimde durur).
7. **207 yeniden**: gövde satırları 210 değerleri (tamamla canlı değerinde kalır), 210 nesneleri VAR (`rez_sunucu_hesap`, `rez_sunucu_tetik`,
   `rez_sunucu_kilit` işlev + tetikleyicileri, `rez_sunucu_fis`).

**Geri dönüş (210):** `210-rez-sunucu-hesap-geri-al.sql` → canlı 178 gövdeleri birebir (`abd4ff15` / `b8dd4c4d` / `ef764b01` / `f7e2edd5` /
`a35d2794`, CR'siz; dosyadan geldiği için CR'siz yazılır), sunucu nesneleri kaldırılır; DOLU KAPASİTE ve satır başına geç tamamlama geri gelir
ve çalışır (§0a kanıt tablosu, K4). İC2 / İC2Y / İCİ bayat ekran boşluğu ve eşzamanlı kilitlenme (29 / 30'daki ✗) yeniden açılır. Sunucunun
işlediği önceki ara fiş geri dönüşten sonra `rezFisler` olursa izi olduğundan 178 satır başına kuralı onu kapsanmış sayar. İstemci geri dönüşü
ayrı: `surum.json` 486 (H1 / H2 / H3 geri gelir; `min_istemci_surum` değişmez).

8. **208 (GEREKLİ — 11 Aralık kullanıcı kararı: "210 + 208 birlikte sınanan yarış çözümüdür. 208 kurulmazsa kalan teslim–silme kilitlenme riski kapanmış sayılmamalı"; ayrı onay; teknik olarak 210'dan önce de sonra da kurulabilir, önerilen sıra 210'dan sonra — sıra kullanıcı kararı; 210 tek başına teslim–silme 18 / 2, birlikte 20 / 0, §0a):** önce 207 — satır 5 / 12 / 13 / 15 / 16
   "önce" değerleri (ya da CR farkıyla TAMAM). Değilse DUR (208 de kendi önkoşulunda durur). → `208-uretim-silme-kilit-sirasi-uygula.sql`
   → 207 yeniden: aynı satırlar "sonra" değerleri. B4 / paket durumu için 38 / 41 DEĞİL **209** koşulur (§4f): 208'den önce
   "tutarlı — 208 kurulu değil", sonra "tutarlı — 208 kurulu" beklenir; YARIM ya da FARKLI satırı DUR. 174 / 199 / B4 kaynak dosyalarından biri yeniden çalıştırılırsa eski gövde (eski sıra)
   geri gelir; 207 bunu gösterir. Geri dönüş: `208-uretim-silme-kilit-sirasi-geri-al.sql` (aynı önkoşul; eski gövdeler CR'siz döner;
   210'un geri dönüşünden bağımsız).

### 3a. Canlı karşılaştırma — HİÇBİR ADIMDAN ÖNCE (11 Aralık, kullanıcı kararı)

Önce yalnız **207** ve **209** canlı SQL Editor'de çalıştırılır (ikisi de tek SELECT; hiçbir şey yazmaz) ve çıktı gönderilir. **Bir fark
varsa kurulum önerilmez**: farkın nedeni açıklanır (hangi gövde / ayar / önkoşul, sınamaların neyi temsil etmediği), karar kullanıcının.
Bugün (hiçbir adım yapılmamışken) beklenen — canlıya hizalı yerel kopya `den467`'nin çıktısı `ham/on-kontrol-207-den467.txt`,
`ham/sorgu-209.txt` (yerel `den467` ile koşuldu: 207 ve 209 dosyaları değişmedi, hash'ler §1):

| Satır | Beklenen bugün | Fark çıkarsa anlamı (kurulum ÖNERİLMEZ) |
|---|---|---|
| 207 "1 GÖVDE" (16 satır) | hepsi TAMAM ya da "TAMAM (CR farkı)"; `rez_sunucu_kilit` "TAMAM (206 öncesi)" | canlı gövde sınanan gövde değil — 206 / 208 sınamaları canlıyı temsil etmez. "DUR" + yalnız `md5_crsiz` eşitse: gövde aynı, satır sonu farklı; 206 dosyası ham md5 denetler ve DURUR (206'nın ham denetlediği dört işlev: `rez_tuketim_uygula`, `fis_kes_rez`, `rez_fis_iptal_tetik`, `fis_iptal_rez`) |
| 207 "2 206 NESNESİ" | hepsi `yok` | 206 (ya da bir parçası) daha önce kurulmuş — kurulum geçmişi araştırılır |
| 207 "3 AYAR" `min_istemci_surum` | DUR (≥ 1.744.485 değil) — **beklenen**, kapı adımı henüz yapılmadı | 1.744.485 ya da üstüyse kapı daha önce yükseltilmiş: nedeni araştırılır |
| 207 "3 AYAR" kurulum damgası | **dolu** (TAMAM) | BOŞ ise DUR: 206 / `fis_kes_rez` damga boşken her `rezFisler`'i KR147 ile reddeder (iş verme durur). Yerel kopyada BOŞ — canlıdaki değer bilinmiyor; canlıda boşsa neden araştırılmadan devam edilmez, damga elle yazılmaz |
| 207 "4 TETİKLEYİCİ" | hepsi `O`, ortak satır 1 | tetikleyici kapalı / eksik: kilit ve sayaç güvencesi ölçüldüğü gibi değil |
| 207 "5 CİHAZ" | bugün eşik altı cihaz olabilir (485 yayında değil) — beklenen | yalnız bilgi; kapı adımı öncesi yeniden okunur |
| 207 "6 ETKİ" / "7 GEÇİŞ" | BİLGİ (sayılar canlıya özgü; yerel kopyada 0 — günlük ve sipariş verisi yok) | KR161 / KR162 adayı siparişler kullanıcıya önceden söylenir; izsiz fişler yeniden hesaplanmaz |
| 209 GENEL | "tutarlı — 208 kurulu değil" | DUR satırı: B4 / B3a / B3a-2 / `stk_yetki` gövdesi, tetikleyici, yetki ya da önkoşul sınanandan farklı. "208 KURULU" ya da "YARIM": 208 daha önce (kısmen) kurulmuş. 209 satır 41 (işlev sayısı) yalnız bilgi — yerelde 197 |

Canlı gövde farkı çıkarsa sonraki adım da salt okur olur (o işlevin `pg_get_functiondef` çıktısı istenir, yerel gövdeyle satır satır
karşılaştırılır); kurulum, kapı, etkinleştirme bu karşılaştırma bitmeden önerilmez.

### 3b. Canlı karşılaştırma SONUCU (11 Aralık) — FARK VAR, KURULUM ÖNERİLMEZ

Kullanıcı 207 ve 209'u canlıda çalıştırdı ve iki farklı işlevin canlı tanımını gönderdi (kişi adları kayda alınmadı).

**Fark — iki işlevin gövdesi sınanan gövde değil:**

| İşlev | Canlı (CR'siz md5) | Sınama tabanı `den467` | Kaynak |
|---|---|---|---|
| `rez_tuketim_uygula` | `abd4ff158597c52ae16a8fec4612cc8e` (ham `d99c4996…`) | `4b1d80621b5982f4f9a4f5df90013271` | canlı = depodaki 178 dosyasının SON hâli `348a156` ("Yayın öncesi üç madde", "DOLU KAPASİTE" bloğu); yerel = önceki hâl `af5bfc1` / `4cfacd0` |
| `rez_tuketim_tamamla` | `b8dd4c4dff6f4fbde4f93318609e0d02` (ham `d08cb5aa…`) | `ad15d5995dc48967e625046819b5510f` | canlı = `348a156` ("ZATEN UYGULANDI — SATIR BAŞINA"); yerel = `af5bfc1` |

Eşleşme kesin: iki gövdenin md5'i 178 dosyasının `348a156` hâlinden hesaplananla birebir aynı. Bu olasılık önceden yazılmıştı
(`OKU.md` "Gözlem — canlıya hizalı kopyadaki 178 sürümü"), ama doğrulanmamıştı.

**Neden kurulum önerilmez:**

1. **205 ve 206'nın `rez_tuketim_uygula` gövdeleri eski 178'in üstüne yazıldı; "DOLU KAPASİTE" bloğu YOK.** Canlıya yazılsalardı yayın
   öncesi madde 3 düzeltmesi geri giderdi. Etkilenen yol: çok fişli iş verme; önceki fişte başka bir rezervasyonun izi varken aynı satır iki
   rezervasyona sayılabilir (`uc-madde-sunucu.js` M3). 206'nın bunu başka bir yolla karşıladığı DOĞRULANMADI. 205 / 206 geri alma dosyaları
   da eski 178 gövdesine (`4b1d8062…`) döner: aynı kayıp.
2. **Canlı `rez_tuketim_tamamla` (madde 3) ile 205 / 206 gövdeleri birlikte hiç sınanmadı.** Bütün 205 / 206 / 208 sınamaları, yarışlar ve
   dört bölüm zinciri eski 178 tabanında koşuldu. Rezervasyon tüketim yolları için canlıyı temsil etmiyorlar.
3. 205 / 206 parmak izi koruması canlıda zaten DURUR: ham `d99c4996…` listede yok; ayrıca `fis_kes_rez`, `rez_fis_iptal_tetik` ve
   `fis_iptal_rez` yalnız CR farkıyla geliyor, 206 ise ham md5 denetliyor. Hiçbir şey değişmezdi.
4. 208'in beş gövdesi canlıyla aynı (CR farkı; 208 CR'siz denetler) ve 208 bu iki işleve dokunmaz. Yine de sınamaları aynı eski tabanda
   koşuldu; kural gereği (fark varsa kurulum önerilmez) 208 de önerilmez.
5. 207'nin beklenen listesi canlıyı kapsamıyor (178 = `4b1d8062…`), 207 doğru biçimde DUR dedi.

**Uyuşanlar:**
- 209'un tamamı ("tutarlı — 208 kurulu değil").
- **Kurulum damgası DOLU** (7 Aralık): yerel kopyadaki boş damga endişesi canlıda yok.
- Tetikleyiciler açık; 206 nesneleri yok.
- 208'in beş işlevi 208 öncesi gövdede.
- `degisiklik_bump`, `rez_satirlari`, `rez_tuketilen_koru`, `fis_kes`, `b4_teslim_denetle` aynı.
- KR161 / KR162 adayı 0; izsiz geçiş fişi 0.

**Beklenen DUR / KARAR:**
- `min_istemci_surum` 1.744.293 (kapı adımı yapılmadı).
- Son 30 günde eşik altı 5 cihaz: 485 yayında değil; üçü 467, ikisi daha eski.

**BİLGİ:** "0 PROJE" satırında SAT-1013 YOK. Önceki proje doğrulamasında (171 / 181) kullanılan sipariş bu; proje kimliği bu satırla
doğrulanamadı. SQL Editor adresindeki proje kimliğinin bilinen proje olduğu ayrıca teyit edilmeli.

**Karar bekleyen (hiçbiri yapılmadı; #427 kapsamı sabit, bunlar kapsamı değiştirir):**
- (a) Yerel sınama tabanını canlıya hizalamak: `den467` + 178'in `348a156` gövdeleri.
- (b) 205 / 206'yı bu gövde üzerine yeniden kurmak, ya da 206'nın madde 3'ü karşılayıp karşılamadığını ölçmek.
- (c) 207'nin beklenen değerlerini güncellemek.

**(Tarihçe — 206 KURULMAYACAK; güncel geri dönüş §3 / §0a) Geri dönüş (206):** `206-rez-sunucu-hesap-geri-al.sql` (her durumda 205 gövdesine döner; İC1 / İC2 / İCİ ve eşzamanlı kilitlenme yeniden
açılır) → isteğe bağlı `205-rez-iade-mahsup-geri-al.sql` (178 gövdesi `4b1d8062…`, `den467` ile aynı — sınandı) → `surum.json` 486
(**H1 / H2 / H3 geri gelir**; `min_istemci_surum` değişmez). Sunucunun işlediği önceki ara fiş geri dönüşten sonra `rezFisler` olursa 178
KR147 döner.

## 4. Bu turda bulunan ve düzeltilen hata — G1 (iz yanlış fişe)

99cbae2'deki `rez_sunucu_hesap`, bir çağrıda birden çok işlenmemiş fiş varsa (`v_fis := v_yeni[son]`) hepsinin izini SON fişe yazıyordu.
Bu yalnız GEÇİŞTE olur: 206'dan önce kesilmiş izsiz bir ara proses fişi, 206 kurulduktan sonra `fis_kes_rez` / `rez_tuketim_tamamla` ile
`rezFisler` olarak tamamlanırsa. Etki (ölçüldü, `ham/t178-206-once.txt`): ilk (deri tüketen) fiş iptal edilince deri stoğa döner ama
tüketilen 3 kalır; derisiz son fiş iptal edilince deri hâlâ tüketilmişken 3 serbest kalır. Düzeltme: fişler sırayla, her biri kendi
iziyle işlenir; net hesabı o fişi ve sonrakileri dışlar. Önce 31 ✓ / 3 ✗ (T9f, G1a, G1b), sonra **34 ✓ / 0 ✗** (KR162 bölümü eklenince 36 / 0)
(`sql/sunucu-206-178-takimi.js` → `ham/t178-206-sonra.txt`). Korunan dört işlevin gövdesi değişmedi.

### 4b. K1 — açık teslim ↔ plan geri alma kilitlenmesi: (a) uygulandı, belirlenimci kilitlenme kapandı, DAR PENCERE KALDI

> **Sonraki durum (11 Aralık, 208):** dar pencere 208 ile yerelde kapandı — §4d. Bu bölüm kayıt için olduğu gibi duruyor; ancak
> aşağıdaki "Kilit sırası — yollar" tablosu ve "aynı yönde" yargısı **YANLIŞTI**: yalnız üretim ↔ rezervasyon sırasına bakılmış,
> fiş ↔ üretim sırası atlanmıştı. `uretim_sil`, `fis_iptal_toplu`, `fis_iptal` ve `fis_bag_coz` fişi üretimden ÖNCE kilitliyordu.
> Düzeltilmiş tablo §4d'de.

**Bulgu (196c67b):** 199 takımının P11'i — sade `fis_kes` teslimi açıkken başka oturum `uretim_plan_geri_al` (istemcinin "üretimi sil"
yolu) çağırıyor. 206'da her seferinde 40P01 (5 / 5); 205'te KR010. Neden: `uretim_plan_geri_al` rezervasyonları üretimden ÖNCE kilitler
(rezervasyon `for update` → `uretim_sil` → üretim). Teslim üretimi `b4_teslim_denetle`'de tutar; 206'da sade `fis_kes`'in rezervasyon
kilidi ertelenmiş tetikleyicide, COMMIT anındaydı → iki işlem birbirini bekliyordu.

**Uygulanan (kullanıcı kararı, seçenek a, yalnız 206 içinde):** `rez_sunucu_kilit` — ertelenmemiş AFTER INSERT tetikleyicisi (stk_fis).
Üretim fişi satırı eklenir eklenmez siparişin BÜTÜN stok rezervasyonları kimlik sırasıyla kilitlenir (hesabın sonra isteyeceği kümenin
üst kümesi, aynı sıra). Hiçbir şey yazmaz; hesap yine commit'te. Yeniden deneme YOK — ölçümler tek gönderim.

**Kilit sırası — yollar (koddan, statik):**

| Yol | Sıra |
|---|---|
| teslim `fis_kes` (sade) | kalem → **üretim** (b4, `fis_kes` gövdesi) → atama → fiş satırı → **rezervasyon** (`rez_sunucu_kilit`, YENİ: önceden commit'te) |
| teslim `fis_kes_rez` | kalem → **üretim** (b4) → fiş satırı → **rezervasyon** (`rez_sunucu_kilit` / `rez_tuketim_uygula`, çağrı içinde) |
| teslim iptali `fis_iptal_rez` | kalem → **üretim** → fiş → **rezervasyon** (`rez_fis_iptal_tetik`: üretim → rezervasyon) |
| teslim iptali `fis_iptal_toplu` | kalem → fiş → (tetikleyici) **üretim** → **rezervasyon** — 206 dokunmadı |
| üretim silme `uretim_sil` | kalem → fiş → **üretim** → advisory; rezervasyona dokunmaz |
| `is_verme_iptal` | advisory → **üretim** → atama |
| `fis_bag_coz` | sipariş → fiş → **üretim** → **rezervasyon** |
| **üretim silme `uretim_plan_geri_al` (174)** | advisory → sipariş → kalem → **rezervasyon** → `uretim_sil` → **üretim** — TEK TERS YOL |

Teslim, teslim iptali, `uretim_sil`, `is_verme_iptal`, `fis_bag_coz` aynı yönde: **üretim → rezervasyon**. Tutarsız tek yol
`uretim_plan_geri_al`. (a) bu tutarsızlığı KALDIRMAZ, teslimin rezervasyon kilidini commit'ten fiş satırına öne çeker.

**Ölçüm — `sql/sunucu-206-teslim-silme-yaris.js` (`ham/teslim-silme-yaris-206a.txt`), 206 + (a), zincir anlık görüntüleri:**

| Bölüm | Sonuç |
|---|---|
| T: teslim {sade `fis_kes`, `fis_kes_rez`} × silme {`uretim_plan_geri_al`, `uretim_sil`} × {teslim önce açık, silme önce açık} | **8 / 8** — 40P01 yok; ikinci işlem her durumda bekledi; tek taraf işlendi (teslim önce → silme KR158 / KR010; silme önce → teslim KR010 "üretim silinmiş"); sahipsiz atama / fiş / stok / cari 0; teslim kabulünde tüketilen 3, tek açık `kes` izi (çift etki yok) |
| İ: teslim iptali {`fis_iptal_rez`, `fis_iptal_toplu`} × silme × iki sıra (4 çift teslimli görüntü, açık işler kaldırılmış) | **8 / 8** — iptal önce: silme bekledi, iptal commit'inden sonra fişi iptal görüp sildi; silme önce: geçerli fiş → silme hemen KR158, iptal ayrıca işlendi; kilitlenme ve yarım kayıt yok |
| P11 (199 takımı) sade ve `fis_kes_rez` | KR158, 3 / 3 + 3 / 3 (önce 40P01 5 / 5) |
| G: PENCERE SONDASI — yalnız sınama kopyasında stk_fis'e BEFORE INSERT `pg_sleep(1,5)`: teslimin üretim kilidi ile fiş satırı arası yapay genişletildi, silme pencerenin içinde başlatıldı | 206 + (a): `uretim_sil` ✓ (KR010); **`uretim_plan_geri_al` ✗ 40P01** (sade ve `fis_kes_rez`). 205: sade `fis_kes` ✓ (205'te sade yol rezervasyona hiç dokunmuyor), **`fis_kes_rez` ✗ 40P01** |

**Sonuç — (a) güvenli BİR KİLİT SIRASI SAĞLAMIYOR (zorlanmadı, bulgu):**
- Belirlenimci K1 kapandı: "teslim açık → plan geri alma" artık her seferinde temiz KR158.
- Kalan: teslimin üretim kilidi (b4) ile fiş satırı arasındaki dar pencere. Plan geri alma tam o arada başlarsa 40P01. Bu, 205'te
  `fis_kes_rez` için de aynı pencere; 206 + (a) sade `fis_kes`'i `fis_kes_rez` düzeyine getirir — 205'in sade yolundan (pencere yok)
  hâlâ daha geniş. Gerçek pencere genişliği ölçülmedi (yapay genişletmeyle yalnız varlığı gösterildi).
- Kilitlenmede veri güvenli (ölçüldü): PostgreSQL teslimi bütünüyle geri aldı, plan geri alma işlendi; fiş 0, üretim 0, rezervasyon yok,
  sahipsiz 0. Kullanıcı teslimde hata görür.
- 206 içinde kapatılamaz: b4 tetikleyici değil, `fis_kes` gövdesinden çağrılıyor (206 tetikleyicileri üretim kilidinden önce
  araya giremez); rezervasyonu üretimden önce almak da teslim iptalinin üretim → rezervasyon sırasını ters çevirip yeni bir
  kilitlenme açardı. Kökten çözüm seçenek (b): `uretim_plan_geri_al`'da üretimi rezervasyondan önce kilitlemek (174 işlevi, yeni
  gövde / parmak izi / geri alma) — **UYGULANMADI, ayrı onay.**

### 4c. 199 takımındaki 205 tabanında da kalan ✗ — K1'den AYRI

`claude-199-sunucu.js` ÖNCE senaryosu: "199 yokken tamamlanmış üretim silindi, 2 fiş iptal edildi". 205'te 48 / 1, 206 + (a)'da 48 / 1
(ikisi de `fis_kes_rez` uyarlamasında da aynı) — tek ✗ bu. Neden: senaryo kopyayı "199 kurulmadan" almak için ek dosya vermez
(`kopya("once", "s4", [])`), ama zincir anlık görüntüleri canlıya hizalı şablondan (`den467` soyu) gelir ve orada 199 ZATEN kurulu
(`uretim_eski_silme_koru` tetikleyicisi var, `uretim_sil` KR158 veriyor). Sonuç: `uretim_sil` → KR158, hiçbir kayıt değişmedi —
koruma çalışıyor, senaryonun "199 yok" ön koşulu tutmuyor. Ürün hatası değil, 205 / 206 / K1 ile ilgisi yok; senaryo düzeltilmedi
(kapsam dışı, kayıt).

**Düzeltildi (11 Aralık, 208 turu, kullanıcı isteği):** ÖNCE artık `199-uretim-silme-koruma-geri-al.sql`'i kopyaya uygulayıp alır ve
önce `199 tetikleyicisi 0` önkoşulunu sınar; değilse senaryo "önkoşul tutmuyor" diye düşer (ürün sonucu sayılmaz). Fikstür kimlikleri
(emir, s2 ataması, s3 fişi, rezervasyon) anlık görüntülerden okunur; `TESLIM_YOLU=rez` `fis_kes_rez` uyarlamasını aynı betikte koşar
(eski geçici kopya `claude-199-rez.js` yerine). Sonuç: 206a ve 208 tabanlarında, sade ve `fis_kes_rez`: **49 / 0** (dört koşu,
`ham/s199-206a-onkosul.txt`, `ham/s199-rez-206a-onkosul.txt`, `ham/s199-208.txt`, `ham/s199-rez-208.txt`). Eski 48 / 1 çıktıları
(`ham/s199-205.txt`, `s199-206.txt`, `s199-206a.txt`, `s199-rez-206a.txt`) değiştirilmeden duruyor.

### 4d. 208 — aynı üretime dokunan yolların ortak kilit sırası (11 Aralık; kullanıcı isteği, ayrı paket)

Kullanıcı: "uretim_plan_geri_al kilit sırasını ortak düzene uydur … aynı üretim ve sipariş kalemine dokunan yolların kilit sırasını
birlikte kontrol et." İş tek işlevle başladı, beş işleve genişledi — neden aşağıda; her genişleme ölçümle gerekçelendi.

**Ortak düzen** (koddan): [istek danışma kilidi] → sipariş → kalem (`fis_kalem_kilitle`, kimlik sırası) → **ÜRETİM satırı** → atama /
kasa / fiş → rezervasyon (kimlik sırası) → ilk yazma (`degisiklik` sayacı). Üretim satırı kapıdır: aynı üretime dokunan iki işlem orada
sıraya girer, arkasındaki kilitlerin kendi aralarındaki sırası bu yüzden kilitlenme doğurmaz.

**Yollar — 208 öncesi / sonrası** (statik okuma; 208 öncesi gövdeler `den206a`):

| Yol (istemci çağrısı) | 208 öncesi | 208 sonrası |
|---|---|---|
| teslim `fis_kes` (sade) | kalem → üretim (b4) → atama → fiş → rezervasyon (`rez_sunucu_kilit`, 206) | aynı (uyuyordu) |
| teslim `fis_kes_rez` | kalem → üretim (b4) → fiş → rezervasyon | aynı |
| teslim iptali `fis_iptal_rez` (206) | kalem → üretim → fiş → rezervasyon | aynı |
| `is_verme_iptal` (196) | advisory → üretim → atama | aynı |
| teslim iptali / tek fiş geri alma `fis_iptal` (076 üretim silme, 080 iş verme geri alma, 100 fiş geri al) | kalem → kasa → **FİŞ → üretim** (yalnız `alt` yükünde b4, yoksa iptal tetikleyicisinde) | kalem → **üretim** → kasa → fiş → rezervasyon |
| `fis_iptal_toplu` (doğrudan; 485'te yalnız `fis_iptal_rez` yokken) | kalem → kasa → **FİŞ → üretim** (tetikleyici) | kalem → **üretim** → kasa → fiş → rezervasyon |
| üretim silme `uretim_sil` | kalem → kasa → **FİŞ → ÜRETİM** | kalem → **üretim** → kasa → fiş |
| üretim silme `uretim_plan_geri_al` (174 + 199) | advisory → sipariş → kalem → **REZERVASYON** → `uretim_sil` (→ fiş → üretim) | advisory → sipariş → kalem → **üretim** → rezervasyon → `uretim_sil` |
| sipariş iptali `fis_bag_coz` (087) | sipariş → kalem → **FİŞ → ÜRETİM** → rezervasyon (üretim fişi siparişin fiş kümesinde: `rezervasyon_siparis_id`) | sipariş → kalem → **üretim** → fiş → rezervasyon |

**Neden beş işlev:** yalnız `uretim_plan_geri_al` + `uretim_sil` değiştirildiğinde (ilk taslak, `ham/yaris-208-iki-islev.txt`)
`uretim_sil` üretim → fiş sırasına geçti, `fis_iptal` ve `fis_iptal_toplu` ise fiş → üretim kaldı → yeni ters çift. Ölçüldü:
`fis_iptal_toplu` × silme 3 ✗ (40P01), `fis_iptal` × `uretim_sil` 1 ✗; kilitlenme ayrıntısı `fis_iptal`'in `rez_fis_iptal_tetik`'te üretimi
beklediğini gösterdi. Aynı koşuda `fis_iptal_rez` × `fis_bag_coz` (sipariş iptali önce) iki tabanda da 40P01 — 206'dan beri var olan, bu
işten önce bilinmeyen bir kilitlenme. Bu yüzden `fis_iptal`, `fis_iptal_toplu`, `fis_bag_coz` da ortak düzene alındı.

**Ölçüm** — `sql/sunucu-208-kilit-sirasi-yaris.js` (`ham/yaris-208.txt`). Yalnız sınama kopyasında genişletilmiş pencere: birinci
işlem kendi kilitlerini aldıktan sonra 1,5 sn uyur (stk_fis BEFORE INSERT; `uretim_plan_geri_al`'da `uretim_sil` çağrısından önce;
`uretim_sil`'de fiş kilidinden sonra; `fis_iptal`'de iptal yazmasından önce; `fis_bag_coz`'da fiş kilidinden sonra — her çapa tam bir
kez bulunmazsa koşu durur), ikinci işlem 300 ms sonra başlar. Tek gönderim, yeniden deneme YOK. Her durum yeni kopyada, iki sırada:

| Bölüm | 208 öncesi (`zincir_9206`) | 208 (`zincir_9208`) |
|---|---|---|
| T: teslim {sade, `fis_kes_rez`} × {`uretim_plan_geri_al`, `uretim_sil`} × {teslim önce, silme önce} | 2 / 8 — 6 × 40P01 (plan geri alma her iki sırada; `uretim_sil` silme önce) | **8 / 8** |
| İ: teslim iptali {`fis_iptal_rez`, `fis_iptal`, `fis_iptal_toplu`} × aynı silmeler × iki sıra | 5 / 12 — 7 × 40P01 | **12 / 12** |
| B: sipariş iptali `fis_bag_coz` × {sade teslim, `fis_kes_rez`, `fis_iptal_rez`, `fis_iptal`} × iki sıra | 7 / 8 — `fis_iptal_rez` × sipariş iptali önce 40P01 | **8 / 8** |
| Toplam | **14 / 14** | **28 / 0** |

T ve İ'de geçme koşulu: 40P01 yok; ikinci işlem gerçekten bekledi; yalnız birinci (ya da sıralı çalıştırmada beklenen) taraf işlendi;
"yarım" sayımı (iptal edilmiş fişin geçerli hareketi ya da tersi, sahipsiz atama / fiş / stok / cari) 0; rezervasyon tüketimi ile iz
toplamı eşit, açık `kes` izi en çok 1 (çift etki yok). Sonuçlar (208): teslim önce → silme KR158 / KR010, fiş 1, tük 3 / iz 3; silme önce →
teslim KR010 "üretim silinmiş", fiş 0; iptal önce → silme işlendi; silme önce → silme KR158 (geçerli teslim var), iptal sonra işlendi.

B'de geçme koşulu **sıralı eşdeğerlik**: yarış sonucu iki sıralı çalıştırmadan birinin sonucuyla aynı olmalı (iki işlem de TAMAM, ya da
sipariş iptali önce + `fis_kes_rez` → teslim KR147, fiş 0). İlk beklenti "iki taraf da TAMAM" idi; `fis_kes_rez` × sipariş iptali önce
KR147 verdi (`ham/yaris-208-ilk.txt`, 27 / 1). Sıralı çalıştırıldı: sipariş iptali → `fis_kes_rez` = KR147 "hiçbir kayıt değişmedi"
(sipariş iptal edilmiş, rezervasyon yok); ters sıra ikisi de TAMAM. Yani KR147 doğru, beklenti yanlıştı — düzeltildi, koşu tekrarlandı
(28 / 0). Eski çıktı kayıtta.

Etkilenen kontroller (208 tabanı `zincir_9208_g_*` / `r208_s2` / `den208`): eski teslim–silme yarışı (`sunucu-206-teslim-silme-yaris.js`)
**20 / 0**; yarış RPC **15 / 0** (= 206); 206 × 178 **36 / 0** (= 206); 199 **49 / 0** (sade ve `fis_kes_rez`); 196 **40 / 0**; dört
bölüm zinciri — `ham/zincir-208.txt` (**750 / 0** — A2 dahil; önceki 206 / 205 koşuları 737 / 11, 11'in hepsi eski A2 beklentisi). Kurulum gidiş-dönüşü `den206a` kopyasında: uygula, yeniden uygula, geri al (beş eski
md5'e döndü), yeniden geri al, uygula ✓; `fis_bag_coz` gövdesi bozulmuş kopyada hem uygula hem geri al durdu, hiçbir şey değişmedi ✓.

**Sınırlar:** tek fikstür (tek sipariş, tek üretim, tek rezervasyon); pencere yapay genişletildi, gerçek pencere genişliği ölçülmedi.
Fiş ve üretimi birlikte kilitleyen öteki işlevler — `stk_fis_iptal`, `stk_yaz`, `stk_renk_tasi` — ayrıca incelendi: §4e. 208 için yeniden KOŞULMAYANLAR: ekran İC / IV, `sunucu-206-sinama.sql`, `rez-tuketim-sina.js`,
`uc-madde-sunucu.js`, istemci birim / `kosu.sh` (206 hesap gövdeleri ve istemci değişmedi; 208 yalnız beş işlevin kilit sırası —
bu yolların hepsi yarış takımı, 199, 196 ve zincirde koşuldu).

### 4e. `stk_yaz` / `stk_renk_tasi` / `stk_fis_iptal` — ortak kilitlerle ters sıra (11 Aralık; kullanıcı isteği, hedefli, DÜZELTME YOK)

Kapsam yalnız bu üç işlev × ortak kilitler (fiş, üretim, rezervasyon, varyant ve her yazma ifadesinin sonunda güncellenen tek satır
`degisiklik` 'tekil'). Kod değişmedi; yeni olan yalnız sınama betiği `sql/sunucu-209-stk-kilit-yaris.js` (genişletilmiş pencere: birinci
işlem seçilen noktada 1,5 sn uyur, ikinci 300 ms sonra başlar). Taban `zincir_9206_g_s3` (208 yok) ve `zincir_9208_g_s3` (208 var); fiş
kuralı canlıya hizalı (`min_istemci_surum` dolu → `fis_kural_aktif()` doğru). Üç işlev de `authenticated`'a açık; istemci `stk_yaz`'ı
(038 köprüsü, hareketli yük yerelde KR009 ile durur) ve `stk_renk_tasi`'yı (Tanımlar'da renk adı değişince) çağırır, `stk_fis_iptal`'i
hiç çağırmaz.

| Bölüm | 9206 | 9208 | Kilit yolu (ölçülen) |
|---|---|---|---|
| R1 `stk_fis_iptal` × plan geri alma, iki sıra | ✓ ✓ | ✓ ✓ | `stk_fis_iptal` yalnız fişi tutup kapıda durur (KR009 "Fiş yalnız fis_kes ile kesilir"); plan KR158. Ters sıra YOK |
| R1K karşı-olgu: kural kapalı + fişin `istek`'i boş (canlıda bu durum YOK) | 40P01 ×2 | 40P01 ×2 | fiş → `rez_fis_iptal_tetik` → üretim FOR UPDATE: 208 sırasının (üretim → fiş) TERSİ. Gizli; kural açık ve fişler istekli olduğu sürece kapalı. Ayrıca "plan önce" sırasında `stk_fis_iptal` fişi iptal etti, 2 hareket iptal edilmeden kaldı (yarım 2) — kural kapalı dünyada, kilitlenmeden bağımsız |
| R2a elle REST yükü: `stk_yaz {varyantAc + satirlar(ÜRT fişi)}` × `stk_renk_tasi` (istemci GÖNDERMEZ) | **40P01 ×2** | **40P01 ×2** | `stk_yaz`: varyant güncelle → `degisiklik` → fiş FOR UPDATE bekler · renk: fiş → hareket → `degisiklik` bekler. Kurban tümüyle geri alındı (yarım 0); kalan `stk_yaz` zaten kapıda KR009 ile reddedilir |
| R2b istemcinin gerçek ürün kartı yükü: `stk_yaz {varyantAc: renk taşımanın kaynak varyantı}` × `stk_renk_tasi` (hedef varyant VAR yolu) | **40P01 ×2** | **40P01 ×2** | `stk_yaz`: varyant satırı → `degisiklik` · renk: hareket → `degisiklik` … → kaynak varyantı SİL (satır kilidi) bekler. Kurban tümüyle geri alındı (yarım 0) |
| R3 `stk_renk_tasi` × {`fis_iptal_rez`, `fis_iptal`, plan geri alma, `uretim_sil`, `fis_bag_coz`}, iki sıra | 10 / 0 | 10 / 0 | hepsi fişte bekledi, kilitlenme yok, renk taşıma tam ya da hiç |

**Kanıtlanan risk — R2b (gerçek istemci yükü):** aynı üründe biri renk adı değiştirirken (yeni ad o üründe zaten varyantı olan bir renge
denk geliyorsa) başka biri aynı ürünün stok kartını kaydederse ve kart kaynak varyantı `varyantAc` ile gönderirse, iki işlemden biri
40P01 ile düşer. Veri bozulmaz: kurban tek işlem olarak geri alınır, öteki tamamlanır (ölçüldü, iki sırada da yarım 0). İstemcide sonuç:
`stk_yaz` düşerse 030'daki atomik yeniden deneme listesinde olduğu için iki kez kendiliğinden yeniden gönderilir; `stk_renk_tasi` düşerse
listede YOK — "Mamul renkleri stokta kodlanamadı — stok değişmedi" uyarısı ve günlük kaydı, Tanımlar'daki yeni kodlar kalır, kullanıcı
yeniden dener. Ortak kilit `degisiklik` 'tekil' satırıdır: ifade düzeyi tetikleyici her yazma ifadesinden sonra onu günceller ve kilit
işlem sonuna dek tutulur; bu satırı tutup başka bir satır kilidi bekleyen her işlem aynı döngüye girebilir. Bu genel özellik yalnız bu üç
işlev için sınandı; öteki çiftler İNCELENMEDİ (kapsam).

**Ölçülmeyen:** hedef varyant YOK yolu (renk taşıma varyantın rengini yerinde günceller: varyant → `degisiklik`, `stk_yaz` ile aynı sıra
— statik olarak döngü görülmedi, koşulmadı); gerçek pencere genişliği; tek fikstür.

**R2b ayrı AÇIK İŞ olarak kaydedildi: `ACIK-R2B.md`** (kanıt, geçici kullanım koşulu — renk değiştirme / taşıma sırasında aynı ürün
başka cihazdan düzenlenmesin —, kökten çözüm adayı). Kod değiştirilmedi; #427 kapsamı dışında (§0). **Otomatik yeniden deneme kökten
çözüm DEĞİLDİR**: kilitlenmeyi önlemez, düşen işlemi yeniden gönderir (aynı çakışmaya yeniden girebilir); bugün `stk_yaz` için olan
yeniden deneme de güvence sayılmaz.

**Kökten çözüm adayı (UYGULANMADI):** sunucu: `stk_renk_tasi` ilk yazmadan ÖNCE kaynak ve hedef varyant satırlarını kimlik sırasıyla
FOR UPDATE alsın — iki işlev de "varyant → `degisiklik`" sırasına girer (R2b'nin iki sırası yeniden koşulmalı). Öteki: R2a için `stk_yaz` fiş kilidini varyant yazmasından
önce alabilir — yük canlıda zaten kapıda reddedildiği için önceliği düşük. R1K için: kural açık kaldıkça gerek yok; kural kapatılacaksa
`stk_fis_iptal` üretim kilidini fişten önce almalı.

Koşular ve ilk hatalar (hepsi kayıtta): `ham/stk-kilit-209-ilk.txt` (R1K kurulumunda durdu — `istek` kolonu kesilmiş fişte
değiştirilemez; kurulum yalnız o adımda `fis_baslik_koru`'yu kapatıp açacak biçimde düzeltildi); `ham/stk-kilit-209.txt` (tam koşu: R2a
yükü varyant doğrulamasında KR076 ile kilide varmadan döndü → **R2a o koşuda SINANMADI**; R3 plan "karşı önce" uyku noktası
`uretim_sil` çağrısından önceydi, orada fiş henüz kilitli değil → beklemeden geçti, "bekledi" ölçütü tutmadı); `ham/stk-kilit-209-duzeltme.txt`
(yalnız R2a + R3 plan; R3 plan uyku noktası `uretim_sil` içindeki fiş kilidinin ardına alındı → 2 / 2 ✓; R2a yine KR076, bu kez ölçü
kimliği eksik); `ham/stk-kilit-209-r2a.txt` (yalnız R2a, tam yük — ölçülen sonuç; betik artık KR07x erken dönüşünü "sınanmadı" diye
kaldı sayar). Değişmeyen bölümler yeniden koşulmadı (`BOLUM=` süzgeci).

### 4f. 38 / 41 yerine 209 (salt okur B4 / paket durumu)

38 ve 41 canlıya hizalı `den467`'de 208'den ÖNCE de DUR veriyordu (ölçüldü): `fis_kes` gövdesi sonraki paketlerle değişmiş
(`5e4f82cc…` → `7d5732a2…`, 207 de bunu bekler), B3a tetikleyicisi 14 değil 15 tabloda (`urun_renk_gorselleri`), 38'in 8. satırı "B3a /
B3a-2 kurulu değil" bekler; 208'den sonra `fis_iptal` / `fis_iptal_toplu` da FARKLI. İkisi DEĞİŞTİRİLMEDİ; yerlerine
`stok-v2/guvenlik/209-canli-b4-paket-durum-salt-okur.sql`:

- 38 + 41'in her satırı (B4 beş işlev, B3a, B3a-2 on işlev + üç tetikleyici, `stk_yetki`, yetki satırları, önkoşul, G-25, giriş, kullanıcı
  sayısı, işlev sayısı bilgi) + 208'in beş işlevi.
- Gevşetme yok: her işlev için TAM md5 (CR atılarak), yalnız adı konmuş değer(ler). İki değer kabul eden tek yer 208'in beş işlevi
  ("208 öncesi" / "208") ve beşi aynı durumda olmalı — karışık = "YARIM — DUR". B3a tam tablo listesiyle 15 / 15 etkin. `stk_yetki` yalnız
  bugünkü gövde (41'in eski ileti değerleri artık kabul edilmez).
- Sınandı (`ham/sorgu-209.txt`): `den467` ve `den206a` "tutarlı — 208 kurulu değil", `den209` (= `den206a` + 208) "tutarlı — 208
  kurulu"; bozulmuş kopyada (bir işlev 208 öncesine döndü, bir gövdeye tek boşluk, bir B3a tetikleyicisi kapalı, bir iç işlev anon'a açık)
  dört satır da DUR, GENEL DUR; CRLF'li gövde AYNI kaldı; dosya CRLF'ye çevrilip koşulunca çıktı birebir aynı. `$` yok.

## 5. İki "kayıp güncelleme" sonucu — neden farklı, hangisi gerçek yol

| | Önceki rapor (be3237b, betik kaldırıldı) | Son rapor (`sql/sunucu-206-yaris-rpc.js`) |
|---|---|---|
| Çağrı | `rez_iade_sunucu_uygula` doğrudan psql'de | gerçek RPC: `fis_kes` / `fis_kes_rez` / `fis_iptal_rez`, `authenticated` + JWT + sürüm başlığı |
| Tetikleyiciler | `session_replication_role = replica` — BÜTÜN tetikleyiciler kapalı (`degisiklik_izle` dahil) | açık: stk_fis / stk_hareket yazması `degisiklik_bump`'ı (AFTER STATEMENT) çalıştırır, `degisiklik where id='tekil'` güncellenir |
| Ortak satır kilidi | yok | var: tek `degisiklik` satırı commit'e kadar kilitli → yazan işlemler sıraya girer |
| Kilitsiz karşı-olgu | 0,5 (doğrusu 3) — kayıp güncelleme | oluşmadı (ikinci işlem birincinin commit'inden sonra okur) |

**Gerçek uygulama yolunu temsil eden: son rapor (RPC).** İstemci fişi hep `fis_kes` / `fis_kes_rez` ile keser, tetikleyiciler canlıda
açık. Önceki sonuç bir karşı-olgudur: `degisiklik` sayacı olmasaydı ya da bir yol onu atlasaydı kilitsiz hesabın ne yapacağını gösterir.
Güvence olarak dayanılan **rezervasyon satır kilidi**dir (`FOR UPDATE`, kimlik sırası); `degisiklik` sıralaması tasarımın değil başka bir
işin yan etkisidir ve kaldırılabilir. Bu yüzden kilit, kayıp güncelleme görülmese de pakette kalıyor. 11 Aralık yeni gövdeyle yarış
takımı yeniden koşuldu: 15 ✓ / 0 ✗, öncekiyle aynı (`ham/yaris-206-rpc.txt`); K1 erken kilidiyle yine 15 / 0, çıktı satır satır aynı
(`ham/yaris-206a-rpc.txt`).

## 6. KR161 / KR162 / KR163 — kullanıcıya YAPTIRMADIĞI işlemler (başarılı iş akışı SAYILMAZ)

**KR163** (210 ile eklendi; yalnız geçişte — kurulumdan önce kısmen tamamlanmış fiş + o anahtarda iade): örnek ve engellenen gerçek işlem §0a'da. KR161 / KR162 210'da 206 ile aynı.

Geçici güvenli duruş; kabul edilmiş kalıcı iş kuralı DEĞİL. Yalnız fişte "-İade" satırı olduğunda (iadeli teslim) çalışır. İadeli teslim
üreten tek istemci yolu: üretim teslim penceresinde artan malzemenin iade girilmesi (`useUretimTeslim` → `uretimProsesAtamaTeslimAl`).
Ret anında fiş, stok, cari işçilik, atama, rezervasyon — hiçbiri yazılmaz; ekranda "Bu akış henüz desteklenmiyor" iletisi.

**KR161** — siparişte bir ürün için stok rezervasyonu varken, aynı ürünün bir **Alış** siparişi kaleminde bu siparişe ayrılmış pay
(`rezervasyonlar` JSON) varsa. Alış payının teslim / iptal / tüketim durumuna BAKMAZ (alış tamamen tüketilmiş olsa da durur).
- Örnek (K6, ölçüldü): SAT-9001, ZC Deri — stok 2 m + alış 1 m rezervasyon; usta 2 çifti teslim etti (iade yok, ✓ kaydedildi). Kalan 4
  çifti teslim ederken artan 1 m deriyi **iade** girmek → reddedildi. Yaptırılmayan: kalan teslimi, o teslimin işçilik cari kaydı,
  mamul girişi, deri iadesi ve rezervasyon düzeltmesi — aynı işlemde hiçbiri.
- Aynı siparişte o ürün için sonraki her iadeli teslim (başka usta, başka proses adımı, tamir dönüşü) aynı biçimde durur.
- Yeniden deneme de durur: koşul siparişin verisine bağlı, zamana değil; aynı teslim tekrar gönderilse yine KR161.
- Kullanıcının yapabildiği tek şey teslimi **iadesiz** girmek (K6 3. adım ✓). Bu bir çözüm SAYILMAZ: usta elinde artan deri stokta
  tüketilmiş görünür, serbest stok eksik kalır; iade sonra ayrı fişle girilirse rezervasyon etkisi bu teslime bağlanmaz.

**KR162** — iadeli teslimde, siparişin bu üründeki bir üretim hareketi birden çok rezervasyon anahtarına (renk / ölçü) uyuyorsa.
Uyma kuralı boş kimliği joker sayar: hareketin varyantında renk / ölçü boşsa YA DA rezervasyon satırında renk / ölçü boşsa.
- Örnek (11 Aralık, gerçek ret yolunda ölçüldü — `sql/sunucu-206-178-takimi.js` bölüm 4): SAT-9001 (inceleme fikstürü), ZC Deri siyah
  3 m rezervasyon; usta 4 çifti teslim etti (tük 3). Aynı siparişte aynı deri için renk kimliği boş ikinci bir rezervasyon (1 m) varken
  kalan 2 çifti, artan 0,5 m'yi iade ederek teslim → **KR162**; fiş 1, deri 17, tüketilen 3, iz `kes:3` — hiçbiri değişmedi. Aynı yük
  ikinci rezervasyon yokken kabul edildi (karşı-durum ✓) — yani reddin nedeni yalnız bu koşul.
- Yaptırılmayan: o siparişte o üründe iadeli her teslim, anahtarlar ayrışana kadar (kalan teslim, işçilik cari kaydı, mamul girişi,
  iade, rezervasyon düzeltmesi). Koşul geçmiş harekete bağlı olduğundan yeniden deneme de durur, kendiliğinden kalkmaz.
- Ret iletisi "ürün satırı renk / ölçü kimliği boş olduğu için" der; yukarıdaki örnekte boş olan rezervasyon satırıdır — ileti eksik
  anlatıyor (SQL değiştirilmedi, kayıt).
- Geçici yol yine iadesiz teslim — başarılı akış SAYILMAZ (aynı eksik iade).

İadesiz teslim ve iş verme her iki durumda sürer. Kalıcı çözüm (alış paylarının sunucu tablosu) BAŞLATILMADI. 207 bölüm 6, canlıda bu
koşula giren açık siparişleri listeler (BİLGİ satırı).

## 7. Son SQL değişikliğinden etkilenen kontroller (11 Aralık; tekrar edilmeyenlerin gerekçesi)

Yeni gövdeyle koşulanlar — değişiklik `rez_sunucu_hesap`'ın iz yerleşimi ve net hesabı, dolayısıyla onu çağıran her yol:

| Kontrol | Sonuç | Not |
|---|---|---|
| Yeni 206 × 178 takımı (`sql/sunucu-206-178-takimi.js`) | 36 / 0 (G1 düzeltmesinden önce 31 / 3) | T5 yük biçimleri, geçiş T7 / T9, G1a / G1b, geç tamamla, KR162 ret + karşı-durum (yeni) |
| 178 takımı `rez-tuketim-sina.js` | 205: 56 / 0; 206: 34 / 22 (düzeltmeden önce ve sonra AYNI 22) | 22'nin sınıfı aşağıda |
| `uc-madde-sunucu.js` | 205 6 / 6, 206 5 / 7 | M2 / M3 farkı 206'nın beklenen davranışı; M2 ilk denetimi iki şablonda da düşer (P0002 / 42883, 206 dışı) |
| `sql/sunucu-206-sinama.sql` | `ham/sunucu-206.txt` ile aynı (md5 ve satır numarası dışında) | |
| Yarış RPC | 15 / 0, öncekiyle aynı | kilitlenme 0 / 20 |
| 206 doğrudan 178 üstüne + tam geri dönüş | ✓ | kapı 293'te ret ✓ |
| Ekran İC1 / İC2 / İC2Y / İCİ / K6 / IV (yeni gövde) | 445 / 0 — önceki koşuyla aynı | K6'nın ⊘ satırı (KR161) GEÇTİ SAYILMADI · `ham/iki-cihaz-206c-sonra.txt` |
| Ekran dört bölüm zinciri ANA…Z1C (yeni gövde) | 737 / 11 — 11'in tamamı A2 | 205'te de 737 / 11, aynı — §7a |
| 196 (`is_verme_iptal`) sunucu takımı | 206: 40 / 0 · 205: 40 / 0 | zincir anlık görüntüsü `zincir_3076` (206) ve aynısı 206 geri alınmış (205); kimlikler yeni görüntüye uyarlandı, sürüm başlığı 485 |
| 199 (`uretim_sil` / plan geri alma) sunucu takımı | 206 (196c67b): 47 / 2 · 205: 48 / 1 | ortak ✗ "199 yokken" (§4c); fark **P11 → K1 (§4b)** |

K1 erken kilidinden (`rez_sunucu_kilit`) SONRA koşulanlar — değişiklik yalnız kilit zamanı; hesap gövdeleri (md5) aynı:

| Kontrol | Sonuç | Not |
|---|---|---|
| Teslim / teslim iptali ↔ silme yarışı (`sql/sunucu-206-teslim-silme-yaris.js`, yeni) | T 8 / 8 · İ 8 / 8 · G 5 / 8 | G'nin 3 ✗'i pencere sondası 40P01 (206+(a) plan geri alma ×2, 205 `fis_kes_rez` ×1) — §4b sonuç |
| 199 sunucu takımı (sade `fis_kes` ve `fis_kes_rez` uyarlaması) | 48 / 1 · 48 / 1 | = 205; P11 geçti; tek ✗ §4c (`ham/s199-206a.txt`, `ham/s199-rez-206a.txt`) |
| 196 sunucu takımı | 40 / 0 | `ham/s196-206a.txt` |
| Yarış RPC (teslim ↔ önceki teslimin iptali, iki sıra, aynı anda, stres 20) | 15 / 0 | çıktı öncekiyle satır satır aynı (`ham/yaris-206a-rpc.txt`) |
| 206 × 178 takımı (G1, KR162) | 36 / 0 | çıktı öncekiyle aynı (`ham/t178-206a.txt`) |
| Kurulum gidiş-dönüş: eski 206 üstüne, iki kez, geri al, yeniden kur | ✓ | geri al `rez_sunucu_kilit` işlev + tetikleyicisini kaldırır; 205 üstüne kurulum (r206_s2) ✓ |
| 207 kurulum öncesi / sonrası | `rez_sunucu_kilit` satırı: TAMAM (206 öncesi) / TAMAM | den485k / den206a |
| Ekran dört bölüm zinciri ANA…Z1C (`den206a` = `den485k` + yeni 206) | 737 / 11 — özet tablosu `ham/zincir-206.txt` ile satır satır AYNI (11 ✗ = A2, §7a) | tetikleyici her üretim fişinde çalıştığı için koşuldu (`ham/zincir-206a.txt`) |

Yeniden KOŞULMAYANLAR (K1 için): `sql/sunucu-206-sinama.sql` ve `rez-tuketim-sina.js` (hesap çekirdeğini sınar, gövdeler aynı);
`uc-madde-sunucu.js`; ekran İC / IV (zincir aynı üretim fişi yollarını kapsıyor; ayrı koşu gerekçesiz bulundu); `r206_nolock` /
`r206_kilitsiz` karşı-olguları (eski gövdeden türetilmiş; kayıp güncelleme karşı-olgusu, K1 ile ilgisiz).

### 7a. Dört bölüm zinciri A2

206 (`den206`) ve 205 (`den485k`) şablonlarında aynı istemci 485 ve aynı senaryo: ikisi de **737 ✓ / 11 ✗**, sonuç tablosu satır satır AYNI
(`ham/zincir-206.txt`, `ham/zincir-205.txt`). 11'in hepsi A2 "kısmi teslimden sonra emir silme" adımında: 4 çift teslim edilmişken emir
silinmedi ("Evet, Sil" yok), senaryonun beklentisi ise eski davranış (silinir, değerler 0). Neden 199 üretim silme koruması (467'den beri,
teslimli üretim silinmez); 283 öncesi koşularda (`test/inceleme/sonuc-zincir-283-*.txt`) aynı adım siliniyordu. 206 ile ilgisi yok;
senaryonun beklentisi güncellenmedi (bu işin kapsamı değil, kayıt).

**Düzeltildi (11 Aralık, 208 turu, kullanıcı isteği "A2 beklentisi onaylanan silme kuralını sınasın"):** A2 artık onaylı 199 kuralını
bekler — teslimli emir SİLİNMEZ: silme denemesi durur, emir sayısı 1, değerler S3 ile aynı; ayrıca stok / cari hareketleri, fişler,
üretim sürümü, atamalar, rezervasyonlar, rezervasyon izi ve sipariş kalemleri üzerinden alınan parmak izi denemeden önce ve sonra
AYNI olmalı ("hiçbir satır değişmedi"). Eski 737 / 11 çıktıları (`ham/zincir-205.txt`, `zincir-206.txt`, `zincir-206a.txt`)
değiştirilmeden duruyor; yeni koşu `ham/zincir-208.txt` (§4d).

178 takımındaki 22 fark: T4a — tasarım (istemcinin "kısmi 2"si yok sayılır, sunucu 3 yazar); T5b–k — betik yan ürünü (T5a kabul
edildikten sonra aynı veritabanı → KR030), gerçek durum yeni takımda T5b–k olarak ayrı kopyalarda ölçüldü; T7a — iyileşme (eski yol
artık 3 hesaplar); T7f / h / i, T9a–d / h — yan ürün (206 sonrası izsiz fiş doğmaz; gerçek geçiş durumu yeni takımın 2. bölümünde).

Yeniden KOŞULMAYANLAR: istemci birim testleri, `kosu.sh` senaryoları, H1 / H2 / H3 ekran ölçümleri (istemci ve 205 değişmedi; HTML
hash'leri aynı); `r206_nolock` / `r206_kilitsiz` karşı-olguları (değişiklik kilitlere dokunmuyor).

## 8. Açık kalan (bu paketin kapsamı DEĞİL)

- **Alış rezervasyonu hesabı** — alış tüketileni sunucu hesabında değil (istemci fişten sonra JSON'a yazar). Ayrı iş.
- **Sunucuda eksi stok koruması** — yok (`OKU.md` "Fazla tüketim sunucudan neden geçti"). Ayrı iş.
- KR161 / KR162 / KR163 geçici duruşu (§6, §0a). Kalıcı çözüm başlatılmadı.
- Canlı 178'de İC2 / İC2Y / İCİ bayat ekran boşluğu ve teslim ↔ önceki teslimin iptali kilitlenmesi (20 / 20) sürüyor; 210 kurulana kadar açık (§0a).
- Üretimsiz yollar (satış / alış fişi, plan kaydı, rezervasyon düzenleme) yeni kilit sırasına göre gözden geçirilmedi.
- **K1 dar penceresi** (§4b): 208 ile yerelde kapandı (§4d). Canlıda 208 kurulana kadar sürer; kurulum ayrı onay.
- 38 / 41 eskidi (208'den önce de DUR veriyorlar); yerine 209 (§4f). 38 / 41 değiştirilmedi.
- **R2b — AYRI AÇIK İŞ (`ACIK-R2B.md`), DÜZELTİLMEDİ:** `stk_yaz` × `stk_renk_tasi` kilitlenmesi kanıtlandı (§4e): veri bozulmaz, işlemlerden
  biri 40P01 ile düşer. Geçici koşul: renk değiştirme / taşıma sırasında aynı ürün başka cihazdan düzenlenmesin. Yeniden deneme çözüm sayılmaz. R2a (elle yük) ve R1K (kural kapalıyken gizli ters sıra) da §4e'de.
  `degisiklik` 'tekil' satırı üzerinden başka çiftler incelenmedi.
- 199 ÖNCE önkoşulu ve zincir A2 beklentisi düzeltildi (§4c, §7a); eski başarısız çıktılar kayıtta.
- Yarış tek fikstürde ölçüldü (tek rezervasyon satırı, tek sipariş).
- (Güncel) Canlı gövde parmak izleri ve kurulum damgası 11 Aralık'ta 207 ile doğrulandı (§3b); yerel taban buna hizalandı (§0a). Kurulum öncesi 207 yeniden koşulur.
- 207'nin gövde denetimi ham md5 ile; korunan bir işlev canlıda yalnız satır sonu (CR) farkıyla gelirse 206 dosyası onu tanımaz ve durur —
  207 bunu ayrı satırda DUR olarak gösterir (CR'siz md5 de yazılır).
