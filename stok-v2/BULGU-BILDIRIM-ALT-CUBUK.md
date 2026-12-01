# BULGU — Bildirim (toast) telefonda alt çubuğu örtüyor (30 Kasım 2026) — DÜZELTİLDİ 1.744.87 (1 Aralık; yayınlanmadı)

Ayrı hata kaydı; K1 ve `recete-genis` bulgularından bağımsızdır. Kullanıcı: "Bildirimin alt çubuğu örtmesini ayrı hata olarak kaydet; bildirim
görünürken de menü kullanılabilmeli. Sonraki düzeltmede bunu gerçek ekran sınamasıyla doğrula."

## Görülen
- `ekran-sekme-gecis` (1.744.81, telefon 390×844): açılışta çıkan bildirim ("5 varyantın başlangıç stoğu açılış fişine bağlandı — …") alt
  çubuğun ÜSTÜNDE duruyor; "Tümü" düğmesine tıklama bildirime gidiyor. İki koşuda ölçülen süre: ~8000 ms ve ~8250 ms.
- Etki: bildirim görünürken telefonda alt çubuktan ve "Tümü"den hiçbir ekrana geçilemiyor (bildirime dokunmak onu kapatır ama kullanıcı
  bunu bilmek zorunda kalıyor).

## Neden (koddan)
- `src/100-app.jsx` `data-toast`: `position: fixed`, `bottom: calc(12px + env(safe-area-inset-bottom))`, mobil düzende `left: 12; right: 12`
  (tam genişlik). Alt çubuk (`nav.mobile-tabs`, ~48 px) aynı bölgede ve bildirimin ALTINDA kalıyor.
- Süre `showToast`'ta metin uzunluğuna göre 4–12 sn (geri al'lı bildirimde en az 9 sn).
- 1.744.80'de eklenen `--alt-cubuk-h` (ölçülen alt çubuk yüksekliği) bildirime uygulanmadı.

## Düzeltme (yapılmadı — sonraki düzeltme)
- Mobil düzende bildirimin alt kenarı alt çubuğun üstünde olmalı (`bottom: calc(var(--alt-cubuk-h) + 12px + …)`), ya da bildirim
  çubuğun tıklamalarını almamalı. Bildirimin kendisi okunur ve dokununca kapanır kalmalı; masaüstündeki Kaydet / Vazgeç örtme kararı (v1.487 /
  v1.701.1) korunmalı.
- Doğrulama (gerçek ekran): telefonda bildirim GÖRÜNÜRKEN "Tümü" ve alt çubuk öğeleri tıklanabilir; tablet ve masaüstünde bildirim yeri
  değişmez; bildirim hâlâ okunur ve dokununca kapanır. `ekran-sekme-gecis`'teki bildirim beklemesi kaldırılıp bekleme olmadan geçmeli.

## Sınamadaki geçici önlem
`test/inceleme/ekran-sekme-gecis.js` menüye basmadan önce "Tümü" önde olana kadar (en çok 10 sn) bekliyor ve bunu çıktıya yazıyor. Bu, hatayı
gizlemek için değil sekme düzeltmesini ölçebilmek için; düzeltmeden sonra bekleme 0 olmalı.

## Düzeltme (1.744.87, 1 Aralık — kullanıcı: "Bildirim alt menüyü örtmesin. Test yalnız bildirimin kaybolmasını beklemesin; bildirim görünürken
menüden geçişi de doğrulasın.")
- `100-app` `data-toast`: `bottom: max(calc(12px + güvenli alan), calc(var(--alt-cubuk-h) + 8px))` — telefonda çubuğun 8 px üstü, masaüstünde
  (çubuk 0) eski yer. `zIndex` 600 → 515: üst menü (510) ve sekme şeridinin (500) üstünde, telefon menü panelinin (520) altında — "Tümü" listesi
  açıkken öğeleri bildirimin arkasında kalmaz.
- Sınama `test/inceleme/ekran-bildirim-alt-menu.js` (gerçek ekran, açılış bildirimi GÖRÜNÜRKEN; hiçbir adım kaybolmasını beklemez):
  önce (02f4817) 6 geçti · 8 kaldı — taşma 36 / 50 px, beş düğmenin beşi örtülü, "Tümü" tıklanamıyor; sonra 14/14 — telefon 390×844 ve 360×640:
  taşma 0, örtülen düğme yok, bildirim görünürken "Tümü" → "Ürün Stok" (zorlamasız tıklama) ekranı değiştiriyor, açık listede örtülen öğe yok,
  bildirim okunur ve dokununca kapanır; tablet ve masaüstünde yer değişmedi (sol alt, 12 px).
- `ekran-sekme-gecis`: bildirim BEKLEMESİ kaldırıldı; menü tıklaması anında bildirimin görünüp görünmediği yazılır. Önce (02f4817) 9/1 (telefonda
  "Tümü" örtülü), sonra 10/10 — telefonda üç menü tıklaması bildirim GÖRÜNÜRKEN.
