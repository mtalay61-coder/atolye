# BULGU — Bildirim (toast) telefonda alt çubuğu örtüyor (AÇIK, 30 Kasım 2026)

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
