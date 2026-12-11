# AÇIK İŞ R2B — `stk_yaz` (ürün kartı varyantı) × `stk_renk_tasi` kilitlenmesi

Kayıt: 11 Aralık 2026, kullanıcı kararı ("R2b'yi kanıtlarıyla ayrı açık iş olarak kaydet; bu turda kodunu değiştirme").
Durum: **AÇIK — kod değiştirilmedi.** #427'nin kapsamında DEĞİL (`INCELEME-PAKETI.md` §0); ayrı iş, ayrı dal, ayrı onay.

## Geçici kullanım koşulu (kullanıcı kararı)

**Renk değiştirme / taşıma sırasında (Tanımlar'da renk adı değişikliği → `stk_renk_tasi`) aynı ürün başka cihazdan düzenlenmesin**
(stok kartı kaydı dahil). Koşul düzeltme gelene kadar geçerli.

## Ne oluyor (ölçülen)

İki işlem aynı anda, aynı üründe:

- A: istemcinin gerçek ürün kartı yükü — `stk_yaz {varyantAc: [{urunId, varyantId: <kaynak varyant>, renkId, …}]}`
- B: `stk_renk_tasi {eslesmeler: [{urunId, eski, yeni}]}`, yeni ad o üründe zaten varyantı olan bir renge denk geliyor (hedef varyant
  VAR yolu: hareketler hedefe taşınır, kaynak varyant silinir).

Kilit döngüsü:

- A: kaynak varyant satırı (UPDATE) → `degisiklik` 'tekil' (ifade düzeyi tetikleyici, işlem sonuna dek tutulur)
- B: `stk_hareket` UPDATE → `degisiklik` 'tekil' → kaynak varyantı DELETE (A'nın tuttuğu satır)

Sonuç: biri `40P01 deadlock detected` ile düşer. Ölçüldü: iki sıra × iki taban (208'siz `zincir_9206_g_s3`, 208'li `zincir_9208_g_s3`),
4 / 4 kilitlenme. Kurban tek işlem olarak tümüyle geri alındı, öteki tamamlandı; yarım kayıt 0 (renk taşıma ya tam ya hiç; sahipsiz
hareket / fiş–hareket iptal uyuşmazlığı 0).

## Kanıt

- Betik: `sql/sunucu-209-stk-kilit-yaris.js` bölüm R2b (genişletilmiş pencere: birinci işlem 1,5 sn uyur, ikinci 300 ms sonra başlar;
  "stk_yaz önce" uyku noktası `stk_varyant` AFTER UPDATE satır tetikleyicisi, "renk taşıma önce" uyku noktası taşıma döngüsündeki
  hareket güncellemesinin ardı).
- Ham çıktı: `ham/stk-kilit-209.txt` — R2b satırları ve 40P01 ayrıntısı:
  - stk_yaz önce: `while locking tuple … in relation "degisiklik"` (renk taşıma bekliyor), `stk_yaz` kurban, renk taşıma TAMAM.
  - renk taşıma önce: `while locking tuple … in relation "stk_varyant"` ← `delete from public.stk_varyant where id = v.id` ←
    `stk_renk_tasi(jsonb) line 44`; renk taşıma kurban, `stk_yaz` TAMAM.
- İşlev parmak izleri (CR'siz md5, canlıya hizalı kopya): `stk_yaz` `ee8c756961e03413ceeba2b2681bee6d`, `stk_renk_tasi`
  `2e037e68029ad88346caebbdf11eb1e0`; 208 bunlara dokunmaz.

## Kullanıcıya etkisi (bugünkü istemci)

- `stk_yaz` kurban olursa: 030 `supabaseIstek` atomik RPC listesinde → 40P01'de iki kez kendiliğinden yeniden gönderilir.
- `stk_renk_tasi` kurban olursa: listede YOK → "Mamul renkleri stokta kodlanamadı — stok değişmedi" uyarısı ve günlük kaydı;
  Tanımlar'daki yeni kodlar kalır, stok değişmez, kullanıcı yeniden dener.
- Veri bozulması ölçülmedi (tek işlem geri alma).

**Otomatik yeniden deneme kökten çözüm DEĞİLDİR.** Kilitlenmeyi önlemez; yalnız düşen işlemi yeniden gönderir. Yeniden gönderim aynı
çakışmaya yeniden girebilir ve bekleme süresi (kilitlenme algılama) her seferinde yaşanır. Bugün `stk_yaz` için var olan yeniden deneme
de bu nedenle güvence sayılmaz.

## Kökten çözüm adayı (UYGULANMADI)

`stk_renk_tasi` ilk yazmadan ÖNCE işin dokunacağı kaynak ve hedef varyant satırlarını kimlik sırasıyla `FOR UPDATE` alsın. Böylece iki
işlev de "varyant → `degisiklik`" sırasına girer; A varyantı tutuyorsa B hiçbir şey yazmadan bekler. Gerekenler: ayrı SQL paketi (uygula +
geri al, önkoşul md5), R2b'nin iki sırasının yeniden koşulması (beklenen: kilitlenme 0, ikinci bekler), R3 (208 yolları) ve renk taşıma
işlevsel sınamasının yeniden koşulması.

## Ölçülmeyen / sınırlar

- Hedef varyant YOK yolu (taşıma varyantın rengini yerinde günceller: varyant → `degisiklik`, A ile aynı sıra) — statik olarak döngü
  görülmedi, koşulmadı.
- Gerçek pencere genişliği; tek fikstür (tek ürün, iki hareket).
- `degisiklik` 'tekil' üzerinden başka işlev çiftleri incelenmedi.
- Yakın akraba bulgular (aynı belgede, ayrı): R2a — elle REST yükü (`stk_yaz` varyantAc + fiş satırı) × `stk_renk_tasi` 40P01 (istemci
  göndermez; kalan `stk_yaz` kapıda KR009 ile reddedilir); R1K — fiş kuralı kapalı + istek boşken `stk_fis_iptal` gizli ters sıra (canlıda
  bu durum yok). `INCELEME-PAKETI.md` §4e.
