# 250 — Pilottan gerçek kullanıma geçiş ve yayın: güncel sıra ve onay noktaları (TASLAK, 20 Aralık 2026)

Kullanıcı (20 Aralık): bilgisayar beklenirken "Geçiş/yayın planı taslağı" seçildi (görev 39: "Supabase / yeni proje / silme / yayın somut
uygulama planı, ayrı sunum").

**Bu belge YALNIZ TASLAKTIR — hiçbir adım çalıştırılmadı, hiçbir şey onaylanmış sayılmaz.** Claude Supabase'e / canlıya bağlanmaz, SQL
çalıştırmaz, parola ya da gizli anahtar görmez; her adımı kullanıcı çalıştırır. Eski canlı, main, yayın ve proje silme ONAYLI DEĞİLDİR.
Bu belge 245'i (onaylı adımlar), 241 §8'i (sıfırlama / cihaz) ve 248'i (pilot) TEKRARLAMAZ; onların üstüne bugünkü durumu ve kalan sırayı
koyar. Mevcut kararlar (K-T1 … K-T5, pilotta Edge Function yok, §16.4 seçimleri, S-6 kuralı) yeniden onaya AÇILMAZ. Yeni karar gerektiren
yerler §3'te "AÇIK KARAR" olarak ayrıdır; Claude'un önerileri "seçim / öneri", ölçülmemiş olanlar "ölçülmedi" diye yazılıdır.

## 0. Dayanaklar

| Belge | Ne için |
|---|---|
| 241 §1, §10.1 | K-T1 D1 ile başla · K-T2 yeni Supabase projesi, eski proje geri dönüş için geçici · K-T3 · K-T4 kullanıcılar yeniden · K-T5 portal / vitrin şimdilik KAPALI |
| 241 §8 | yedek, salt okur envanter, cihaz kayıtları (Jut kuralı), onay noktaları O-1 … O-6, geri dönüş |
| 245 §B / §C / §D | canlı geçiş O-1 … O-6, silme listesi, yayın D1 … D3 |
| 248 | pilot projesi (`pebqvacukggzgbdpnpab`) kurulum sırası, kabul önkoşulları K-1 … K-4, B-1 (Edge Function / service_role) |
| 249 §16.17 … §16.20 | M12 … M20 paketi, P-9 önkoşul / DENE, kanıt ayrımı, sabit commit `746419b5` |
| CLAUDE.md | yayın akışı: `yap.sh` → HTML commit → `surum.json` (adres GÖRELİ; alan adı erp.newdiamond.com.tr; main'e birleşince Pages yayınlar) |

## 1. Bugün nerede duruyoruz (kayıtlara göre; pilot durumu kullanıcı çıktılarından)

| Konu | Durum |
|---|---|
| Yayındaki sürüm / eski canlı proje | 1.744.467, eski canlı proje (248 §0 yasak listesi). Bu çalışmada dokunulmadı |
| Pilot projesi | 959 taban paketi kurulu; P-3a uygulandı; P-5a / P-6 ve K-1 kısmen çalıştırıldı (248 §2.5–2.6). M12 … M20 UYGULANMADI (P-7 ve P-8 DENE yapıldı, rollback; UYGULA çalıştırılmadı) |
| Güncel paket | M12 … M20 + istemci 1.744.976, sabit commit `746419b5`, manifest 34/34 (249 §16.19–16.20). Sıradaki adım: P-9 önkoşulu (kullanıcının bilgisayarı bekleniyor) |
| Kanıt | 286 senaryo AYNI = istemci 976'nın kanıtı; §16.19 SQL değişikliğinin kanıtı = 197/197, 25/25, yerel P-9 DENE. 746419b5 paketi YENİDEN tam regresyondan geçmedi |
| Edge Function | Pilotta YOK (kullanıcı kararı). Kullanıcı açma panelden (P-6). Gün sonu ve site bildirimi kapalı. Üretim için B-1 (b) / (c) AÇIK |
| Pilot kabul önkoşulları (248 §3) | K-1 kısmen (giriş 5/5; iz (b) Yönetici + fiyatsız; izinli depo / planlama ve sürüm kapısı (c) açık). K-2 son paketten sonra yeniden. **K-3 yetkisiz erişim ve K-4 Realtime abonelik betikleri yazılmadı** (248 §5 madde 2; depoda bu adla dosya bulunamadı) |

## 2. Kalan sıra (fazlar; her faz bir öncekinin sonucu görülmeden başlamaz)

| Faz | İş | Kim | Çıkış ölçütü | Onay |
|---|---|---|---|---|
| F-1 | P-9 önkoşul (salt okur) → güncel DENE (rollback) → yedi karşılaştırma | kullanıcı çalıştırır, Claude karşılaştırır | önkoşul 18/18 UYGUN, fark=0, rc=0; DENE rc=0; d1–d7 beklenenle (pilotun 3 satırlık kabul edilmiş varsayılan farkı dahil) | DENE ayrı onay |
| F-2 | P-9 UYGULA dosyasının hazırlanması ve yerel sınaması; ardından pilotta UYGULA ve envanter | Claude hazırlar (ayrı istekle), kullanıcı çalıştırır | UYGULA sonrası envanter = 976 pilota özgü beklenen | hazırlama ayrı istek, çalıştırma ayrı onay; **§16.4'teki bekleyen yetki seçimleri kurulum onayı sayılmaz** |
| F-3 | Pilot kabul önkoşulları: K-1 kalanları, K-2 yeniden, K-3 ve K-4 betiklerinin yazılıp yerel HTTPS düzeneğinde sınanması, sonra pilotta koşulması | Claude yazar / yerelde sınar; kullanıcı pilotta çalıştırır | 248 §3 ölçütleri; "yönetim bağlantısıyla rol taklidi" gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez, ayrı gösterilir | her pilot koşusu kullanıcı |
| F-4 | Pilot kullanımı: dar kullanıcılarla gerçek iş akışı denemesi (sipariş, üretim, sevk, fatura, cari). Belirsiz sipariş bağı yüzünden kapanan GERÇEK kayıt çıkarsa o kayıt üzerinden inceleme (249 §16.20); O-B8 yeniden görülürse kanıt saklanır | kullanıcı | bulgu listesi; her bulgu yerelde yeniden üretilip yeni sürümle pakete girer (pilotta elle yama yok, 248 §0) | — |
| F-5 | Üretim öncesi yerel kapanış: son aday üzerinde TEK tam regresyon (`./yap.sh` + `./test/kosu.sh`) — 245 §D1 yayın öncesi zorunlu kılar; açık kararların (§3) sonuçları; Edge Function yolu (B-1) seçildiyse yerel sınaması | Claude | tüm denetimler temiz, senaryolar AYNI; açık kararlar yazılı | regresyonun başlatılması kullanıcı isteğiyle |
| F-6 | Üretim projesi ve geçiş: 245 §B O-1 (yedek, klasör dışı kopya) → O-2 (eski canlı salt okur envanter) → O-3 (üretim projesine sabit paketle kurulum, ilk Yönetici, kullanıcılar K-T4) → O-4 (eski projeyi yazmaya kapatma, okuma açık) | kullanıcı | 245 §B doğrulamaları; eski istemci yazması AT001 | her O adımı ayrı onay |
| F-7 | Yayın: 245 §D D1 (PR → main, kullanıcı birleştirir) → D2 (`surum.json`, GÖRELİ adres) → D3 (sürüm kapısı); cihaz geçişi 241 §8.7 (bekleyen kayıt defteri boş olmadan cihaz geçmez — Jut) | kullanıcı (birleştirme), Claude (PR hazırlığı istekle) | başlatıcı yeni sürüme gider; cihazlar yeni projede; eski kopya silinmeden ayrı | D1, D2, D3 ayrı onay |
| F-8 | Silme (EN SON): eski proje (O-6), pilot / deneme projeleri, eski cihaz kopyaları, yerel sınama tabanları | kullanıcı | doğrulanmış yedek klasör dışında; kararlaştırılan bekleme süresi doldu | her silme ayrı onay; geri dönüşü yok |

Geri dönüş (241 §8.9): F-6 / F-7'de sorun çıkarsa firma kodu eski projeye çevrilir, eski proje yazmaya yeniden açılır
(`eski-proje-yazma-kapat-geri-al.sql`) ve `surum.json` önceki değerine döner. Eski proje silinmediği sürece veri kaybı yok.

## 3. AÇIK KARARLAR (geçişten önce kullanıcıdan gerekir; hiçbiri bu belgeyle verilmiş sayılmaz)

| No | Karar | Seçenekler | Not / öneri (seçim) |
|---|---|---|---|
| G-K1 | Üretim projesi hangisi | (a) pilottan AYRI, yeni temiz üretim projesi (245 O-3); (b) pilot projesi test verisi temizlenip üretime çevrilir | Öneri (a): pilotta deneme kullanıcıları, deneme kayıtları ve elle yapılmış daraltmalar (P-3a) var; temiz projede kurulum tek sabit paketten gelir, envanter karşılaştırması baştan yapılır. Bedeli: kurulum ve kullanıcı tanımı bir kez daha |
| G-K2 | Üretimde Edge Function | (a) pilottaki gibi yok (kullanıcı açma panelden, gün sonu / site bildirimi kapalı); (b) `service_role`'e yalnız gereken tablo / sütun okuması (ayrı paket); (c) işlevler dar tanımlayıcı RPC'lere | 248 B-1. "Edge Function'lar için geniş service_role yetkisi verilmez" kuralı her seçenekte geçerli. Gün sonu e-postası istenirse (b) / (c) gerekir; yerelde sınanmadan kurulmaz |
| G-K3 | Ücret / maaş görmemesi gereken kullanıcı üretimde olacak mı | evet / hayır | 241 §10.10.2: evetse ilgili gizlilik işi (7a) kullanıcı kümesine göre engel olur. Bu belge 7a'nın tamamlandığını SÖYLEMEZ |
| G-K4 | Bekleyen okuma seçimleri | K-249-1 (resmi unvan herkese açık — öneri yok, karar kullanıcıda), K-249-8 (eski stok hareketleri, eski veri taşınmadan önce) | 249 tablosundaki hâliyle. Temiz kurulumda eski stok hareketi yoksa K-249-8 boş kümede kalır (çıkarım) |
| G-K5 | Açılış verisi | açılış stoğu / cari açılış bakiyesi girilecek mi, nasıl | 245 §E: veri TAŞIMA yok; açılış kararı E-8'deki yönetici ekranıyla (241 §10.8.2). Miktar / kapsam kullanıcıda |
| G-K6 | Eski projenin bekleme süresi | geçişten sonra eski proje kaç gün salt okur kalsın | O-6 öncesi; en az bir doğrulanmış yedek klasör dışında durmadan silme önerilmez |
| G-K7 | Gece yedeği | yeni projeye çevrilme zamanı (O-3 sonrası), eski projenin yedeği sürsün mü | 241 §8.5: GitHub Actions gizli değerleri kullanıcı değiştirir; Claude gizli değer görmez |
| G-K8 | Portal / vitrin (K-T5) | ne zaman yeni projeye bağlanacağı | K-T5: yeni sistem doğrulanınca. Ayrı karar; geçişin parçası değil |

## 4. Onay noktaları (tek liste; her biri ayrı, toplu onay yok)

DENE (F-1) → UYGULA hazırlama isteği → UYGULA çalıştırma (F-2) → K-3 / K-4 pilot koşuları (F-3) → tam regresyon başlatma (F-5) →
O-1 … O-4 (F-6, her biri) → D1, D2, D3 (F-7, her biri) → her silme (F-8, her biri). Bir onay bir sonrakini kapsamaz; paket sabitlemesi ve
bekleyen yetki kararları kurulum onayı sayılmaz.

## 5. Ölçülmedi / riskler

- Gerçek Supabase'de: GoTrue jetonuyla tam dar kullanıcı turu (K-1 kalanları), anon erişim (K-3), Realtime aboneliği (K-4), M20 sipariş
  bağı kuralının süresi (yerel ölçüm: 20 000 hareket ~0,57 sn işlev / ~0,25 sn tablo), işlem havuzu dışı bağlantının davranışı.
- Ücretsiz planda üçüncü projenin (eski canlı + pilot + üretim) açılabilirliği — kullanıcı panelde görür.
- Cihazlarda gönderilmemiş eski kayıt sayısı (geçiş gününe kadar bilinmez; Jut kuralıyla sessiz atma yok).
- `eski-proje-yazma-kapat.sql`'ün kapsamadığı yazılabilir tablolar (yerelde `urun_renk_gorselleri`) — eski canlıdaki liste O-4 raporundan.
- Bu taslak hiçbir "hazır", "tamamlandı" ya da canlıya uygunluk iddiası taşımaz.
