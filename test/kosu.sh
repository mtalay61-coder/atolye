#!/usr/bin/env bash
# TARAYICI TESTLERİ — src/ değiştikten sonra `./yap.sh` ile birlikte çalıştırılır.
# Altın çıktı yöntemi: senaryolar gerçek Chromium'da çalışır, sonuç normalleştirilip
# `altin-*.txt` ile karşılaştırılır. Fark = davranış değişti demektir.
set -e
KOK="$(cd "$(dirname "$0")" && pwd)"
cd "$KOK"
node derle.js
node paket-test.js
HATA=0
# KÖKEN DENETİMİ (16 Aralık): yenileme/gezinme yapan yeni sınama file:// kökeninde açılmasın (wplan 240 §18; kok-denetim.js).
node kok-denetim.js || HATA=1
node birim-toplu-silme-kilidi.js || HATA=1
node birim-yazma-dayaniklilik.js || HATA=1
node birim-tekil-birlestir.js || HATA=1
node birim-rez-sunucu.js || HATA=1
node birim-stk2-okuma.js || HATA=1
node birim-fis-dogrulama.js || HATA=1
node birim-is-verme-iptal.js || HATA=1
node birim-fis-parmak.js || HATA=1
node birim-renk-ad-kombinasyon.js || HATA=1
node birim-fiyat-yetki.js || HATA=1
node birim-fis-iptal-yetki.js || HATA=1
node birim-uretim-silme.js || HATA=1
node birim-tanim-cakisma.js || HATA=1
node birim-stok-v2-kopru.js || HATA=1
node birim-yazma-zarfi.js || HATA=1
node birim-yazim-kimligi.js || HATA=1
node birim-onarim-listesi.js || HATA=1
node birim-on-kayit.js || HATA=1
node birim-karsilanan-sunucu.js || HATA=1
node birim-ortak-ihtiyac.js || HATA=1
node birim-plan-kaydi.js || HATA=1
node birim-satinalma-plani.js || HATA=1
node birim-plan-kilit-tekrar.js || HATA=1
node birim-surum-sirasi.js || HATA=1
node birim-kalici-ret.js || HATA=1
node birim-fazla-onay.js || HATA=1
node birim-surum-temizle.js || HATA=1
node birim-satin-alinan.js || HATA=1
node birim-maas-fisi-bolum.js || HATA=1
node birim-bolum-sezon-maliyet.js || HATA=1
node birim-gun-sonu-matris.js || HATA=1
node birim-yedek-fis-kilidi.js || HATA=1
node birim-yazma-korumasi-70a.js || HATA=1
node birim-siparis-iptal-sunucu.js || HATA=1
node birim-tuketim-hassasiyet.js || HATA=1
node senaryo-yedek-fis-kilidi.js || HATA=1
node birim-kasa-v2.js || HATA=1
node birim-liste-v2.js || HATA=1
node birim-v2-koruma.js || HATA=1
node birim-denetim-iptal.js || HATA=1
node birim-bulut-sayim.js || HATA=1
node birim-gecerli-rezervasyon.js || HATA=1
node birim-teklif.js || HATA=1
node birim-eski-yol-d1.js || HATA=1
node birim-mamul-renk-kodlama.js || HATA=1
node birim-fisyaz-gerial.js || HATA=1
node birim-uretim-gider-bag.js || HATA=1
node birim-personel-mesai.js || HATA=1
node birim-ambalaj.js || HATA=1
node birim-fiyat-kurali.js || HATA=1
node birim-satir-esitle.js || HATA=1
node birim-kimlik-tasima.js || HATA=1
node birim-recete-kimlik.js || HATA=1
node birim-recete-renk-kimlik.js || HATA=1
# A3-R2 (yerel dal): reçete onay imzası / kimlik eki ve kayıt sınırında bayat kimlik temizliği. c6d80290'dan beri dosya vardı ama listede
# yoktu; aşağıdaki ATLANDI denetimi bu yüzden rc=1 veriyordu (A4-1E turunda eklendi; denetim susturulmadı).
node birim-a3r2.js || HATA=1
node birim-recete-damga.js || HATA=1
node birim-eksikle-kapandi.js || HATA=1
# 963–969 turlarında (yalnız yerel dal) eklenen birim dosyaları listeye girmemişti; ATLANDI denetimi 971 tam regresyonunda rc=1 verdi
# (denetim susturulmadı, dosyalar eklendi): Park B alan farkı, K-249-6 kalıcı ret ayrımı, taban sızıntısı, M14 çöp niyeti, tanım çıkarma kapısı.
node birim-park-fark.js || HATA=1
node birim-ret-ayrimi.js || HATA=1
node birim-taban-sizinti.js || HATA=1
node birim-cop-niyet.js || HATA=1
node birim-tanim-cop-kapi.js || HATA=1
node birim-recete-kullanilmaz.js || HATA=1
node birim-kart-kutu.js || HATA=1
node birim-uretim-adim-kimlik.js || HATA=1
node birim-stok-no-onar.js || HATA=1
node birim-degisiklik.js || HATA=1
node birim-sunucu-carisi.js || HATA=1
node birim-kullanici-damga.js || HATA=1
node birim-siparis-odeme.js || HATA=1
node birim-hammadde-durum.js || HATA=1
node birim-recete-onay.js || HATA=1
node birim-depo-sahiplik.js || HATA=1
node birim-stk2-sahip.js || HATA=1
node birim-ozel-kod-coklu.js || HATA=1
node birim-stok-degisim.js || HATA=1
node birim-denetim-1639.js || HATA=1
node birim-denetim-1640.js || HATA=1
node birim-firma.js || HATA=1
node birim-kurulum.js || HATA=1
node birim-demo.js || HATA=1
node birim-pdf-cikti.js || HATA=1
node birim-cari-rapor.js || HATA=1
node birim-cari-yon.js || HATA=1
node birim-fisno.js || HATA=1
node birim-banka.js || HATA=1
node birim-barkod.js || HATA=1
node birim-atolye-barkod.js || HATA=1
node birim-stok-durumu.js || HATA=1
node birim-hareket-etiketi.js || HATA=1
node birim-barkod-semasi.js || HATA=1
node birim-renksiz-damga.js || HATA=1
node birim-renksiz-barkod.js || HATA=1
node birim-ad-duzen.js || HATA=1
node birim-gorsel-eslestirme.js || HATA=1
node birim-ozel-kod.js || HATA=1
node birim-defter.js || HATA=1
node birim-cek.js || HATA=1
node birim-recete-gerceklesme.js || HATA=1
node birim-tutar-yaziyla.js || HATA=1
node birim-harici-barkod.js || HATA=1
node birim-siparis-ek.js || HATA=1
node birim-cop.js || HATA=1
node birim-cop-icerik.js || HATA=1
node birim-fiyat-listesi.js || HATA=1
node birim-maliyet-onay.js || HATA=1
node birim-tanim-birlestir.js || HATA=1
node birim-bekleyen-kayit.js || HATA=1
node birim-yazma-kapisi.js || HATA=1
node birim-degisim-ozeti.js || HATA=1
node birim-site-bildirim.js || HATA=1
node birim-siparis-sezon.js || HATA=1
node birim-recete-sablon.js || HATA=1
node birim-yeni-renk-recete.js || HATA=1
node birim-recete-kopyalama.js || HATA=1
node birim-proses-numara.js || HATA=1
node birim-finans-rapor.js || HATA=1
node birim-finans-ek.js || HATA=1
node birim-ara-proses.js || HATA=1
node birim-gecmis-renk.js || HATA=1
node birim-renksiz.js || HATA=1
node birim-kdv.js || HATA=1
node birim-vergino.js || HATA=1
node birim-karzarar.js || HATA=1
node birim-alis-ortalama.js || HATA=1
node birim-efatura.js || HATA=1
node birim-mamul-depo.js || HATA=1
node birim-gorsel-depo.js || HATA=1
node birim-acilis-fisi.js || HATA=1
node birim-cek-bag.js || HATA=1
node birim-rapor.js || HATA=1
node birim-bayat-denetim.js || HATA=1
node birim-code128-cozucu.js || HATA=1
node birim-son-alis.js || HATA=1
node birim-siparis-ciktisi.js || HATA=1
node birim-siparis-iptal.js || HATA=1
node birim-ekran-duzeni.js || HATA=1
node birim-kasa-aciklama.js || HATA=1
node birim-gun-sonu-sunucu.js || HATA=1
node birim-kapasite.js || HATA=1
node birim-proses-planlama.js || HATA=1
node birim-proses-kuyrugu.js || HATA=1
node birim-demirbas.js || HATA=1
node birim-uretim-raporu.js || HATA=1
node birim-adim-kurali.js || HATA=1
node birim-cari-virman.js || HATA=1
node birim-surum.js || HATA=1
# LİSTEDE OLMAYAN BİRİM TESTLERİ (4 Aralık): üç dosya main'de vardı ama hiç koşulmuyordu (gun-sonu-kimlik, transaction-tekrar,
# urun-adi-kimlik); yeni hammadde-yapi da eklenmemişti. Eklendi; aşağıdaki denetim bundan sonra unutulanı koşuyu düşürerek gösterir.
node birim-gun-sonu-kimlik.js || HATA=1
node birim-transaction-tekrar.js || HATA=1
node birim-yetki-reddi-kalici.js || HATA=1   # 1.744.960: yetki reddi kalıcı ret + sunucu sonucuna göre ileti
node birim-erken-basari.js || HATA=1   # 1.744.960 devamı: kalan erken başarı iletileri sunucu sonucuna bağlı
node birim-m13-okuma.js || HATA=1   # 1.744.961: M13 okuma yetkisi — gizli alan yük dışı, cari / sipariş işlev yolu
node birim-urun-adi-kimlik.js || HATA=1
node birim-hammadde-yapi.js || HATA=1
node birim-beden-miktari-sayi.js || HATA=1
node birim-teslim-rezervasyon.js || HATA=1
node birim-mali-gizlilik.js || HATA=1
node birim-siparis-fiyat.js || HATA=1
node birim-bekleyen-sahip.js || HATA=1
node birim-inceleme-karsilastirma.js || HATA=1
node birim-gunluk-yedek.js || HATA=1
node birim-kurtarma-kopyasi.js || HATA=1
node birim-cari-hareket-tutar.js || HATA=1
node birim-cari-bakiye-gizli.js || HATA=1
# 959 (son aday tam regresyonu): 955'te eklenen 7a birimi listeye girmemişti → aşağıdaki "listede olmayan birim" denetimi koşuyu düşürdü.
node birim-7a-ucret.js || HATA=1
for f in birim-*.js; do
  grep -q "^node $f " "$KOK/kosu.sh" || { echo "  birim $f ................. ATLANDI (kosu.sh listesinde yok)"; HATA=1; }
done
# SENARYOLAR PARALEL (15 Eylül: "neden artık yavaşladın?"). Sıralı koşu senaryo sayısı arttıkça
# doğrusal uzuyordu (62 senaryo ≈ 13 dk). Her senaryo kendi Chromium'unu açıyor ve birbirinden
# bağımsız; dördü aynı anda çalışınca süre dörtte bire iniyor. İŞ SAYISI: bellek sınırı yüzünden 4;
# artırmak isterseniz KOSU_IS değişkeniyle (ör. KOSU_IS=6 ./kosu.sh).
IS=${KOSU_IS:-4}
SENARYOLAR="tanim-is-sirasi bekleyen-birak arsiv-goruntu mamul-renk-kodlu teklif uctan-uca siparis-planlama-toplu uretim-raporu demirbas-alim proses-planlama proses-kismi kapasite-tanim cari-tipleri-tanim kilavuz recete-renk-eklendi cari-ozel-tip kullanici-kisit fis siparis silme uretim cari-kart recete-oneri cikis-fisi cok-modelli-fis onay-duzenleme fis-ozet cari-bakiye gorsel-secici hata-paneli depo-koprusu geri-donus son-islemler bakiye-renk cek-girisi paketleme sevkiyat barkod-atolye mamul-depo satin-alma-sutunu satin-al-dugmesi barkod-siparis katalog sekmeler ozel-kod-ekle siparis-duzenle gorsel-depo acilis-fisi pesin-tahsilat kur-cevirici cek-ciro cek-gorsel eksi-stok-ihtiyac verilen-hammadde recete-gerceklesme fis-ihtiyactan cek-bag cek-iade-tahsil bulut-giris bulut-on-giris bulut-on-giris-oturum bulut-kullanici recete-sil-onay pencere-sekmeleri rapor-siparis hazir-urunler tedarik-girisleri koli-uretim-siniri json-yedek renk-kodu renk-gocu yoneticisiz siparisten-sec gorevler sohbet surum-duyuru beden-adi beden-grubu mobil-gorunum stok-matris bekleyen-yazma fis-defteri oturum stok-turetme kasa-cari-yon kasa-islemler teknik-cizim modelhane gider-kartlari menu-gruplari kullanici-rolleri olcu-secimi kar-zarar yazma-kapisi gunluk-ozet site-bildirim siparis-sezon-tanim ekstre-yazdir-matris anasayfa-alacak siparis-matris-sabit asorti-koli karsilanan-turetme karsiliksiz-para genel-gider kaynaksiz-hareket gider-gruplari urun-maliyeti kart-eylemleri sil-onayi maliyet-dokumu fiyat-grubu fiyat-grubu-duzenle oturum-dustu maliyet-duzenle maliyet-renk-fiyati maliyet-satis-uyari maliyet-renk-beden stok-arama-ayri ozel-kod-mevcut fiyat-grubu-marj recete-standart-kart sapma-silinen-uretim recete-duzen renksiz-otomatik recete-sablon recete-kopya-bekleyen recete-bekleyen-birlesme recete-aramali-liste recete-proses-no gelir-gider fis-defteri-bayat bayat-efekt iscilik-yonu uretim-iade yazma-hatasi surum-otomatik yenileme-ekran renk-arama depo-okut beden-etiketi github-yayin depo-sevkiyat siparis-koli-sevk koli-satir-gruplama siparisten-koli-sec alis-tek-ekran renksiz-malzeme iscilik-gorunum ekstre-sade standart-gizli siparis-kamera foto-ile-urun siparis-yazdir siparise-urun-ekle mamul-stok finans-menu cek-kur-geri-al cek-yazdir cek-ozet cek-kayip-fis finans-rapor finans-yaslandirma finans-uretim model-rengi-arama renk-kodu-standart siparis-renk-resim siparis-form-duzen malzeme-tipi-renk standart-form finans-ek proses-notu ara-proses renksiz-alis gecmis-renk fiyat-pb olcu-fiyat fiyat-grup fiyat-grup-secici barkod-otomatik model-rengi-barkod barkod-acilista stok-no-onar resim-damga katalog-fiyatlar kesimhane tanim-basliklari renksiz-recete renk-basligi renk-basligi-uretim kdv-fis vergi-no maliyet-son-alis efatura siparis-kdv sevkiyat-kdv standart-kart siparis-iptal siparis-satir-fiyat siparis-satir-ekle cari-liste-toplam boyut-ayari ekran-duzeni urun-karti-duzeni cari-karti-duzeni siparis-karti-duzeni toplu-planlama kasa-duzeni kismi-teslim cek-defter harici-barkod defter-secimi cop-guvenlik fiyat-listesi fiyat-birim maliyet-onay tanim-birlestir fiyat-listesi-suzgec renk-ac-sorusu kayip-hammadde cevrimdisi-kilit siparis-odeme siparis-beden-geri siparis-islemler cari-rapor cari-secici siparis-notlar siparis-telefon-baslik siparis-satir-notu siparis-belge-sezon kayit-seridi siparis-kart-hizasi rapor-sabit-baslik siparis-satir-aramali hammadde-durum-renk hiz-buyuk-liste recete-onay logo-kucult ozel-kod-coklu recete-genis sag-tik-her-yer cari-renk sag-tik-kart siparis-git denetim-1640 otomatik-cikis firma-secimi kurulum-sihirbazi demo-firma odeme-tahsilat anasayfa-gosterge site-portal site-yonetim-yetki site-ayarlari kayit-ceviri banka-excel mutabakat-donem cari-mutabakat gunluk-matris gun-sonu sevk-paneli alis-satis yeni-cari-tum acilis-defter fis-kes stok-fis-kes para-fis-kes banka-fis-kes fis-iptal cek-fis-kes irsaliye-fis kendiliginden-yok kasa-fisleri karsilanan-fis-yolu stok-siparis-sekme siparis-cari-para siparis-kalem-duzen satin-alinan-urun tedarikci-kodu bolum-sezon-maliyet bos-recete-proses cari-virman fazla-onay hammadde-yapi serbest-stok-karsilama rezervasyonsuz-alim belirsiz-koli hizli-cari-yetki"
# ATLANAN SENARYO YOK (23 Kasım): liste elle yazılıyor; altın dosyası olup listede olmayan senaryo tam koşuda hiç çalışmıyordu
# (20 Kasım'da 6 senaryo, `fazla-onay` 1.744.4'ten beri). Altını olan her senaryo-*.js listede olmalı; yoksa koşu başarısız.
for f in senaryo-*.js; do
  s=${f#senaryo-}; s=${s%.js}
  [ -f "altin-$s.txt" ] || continue
  case " $SENARYOLAR " in *" $s "*) ;; *) echo "  senaryo $s ................. ATLANDI (altin-$s.txt var, kosu.sh SENARYOLAR listesinde yok)"; HATA=1 ;; esac
done
# ÇIKIŞ KODU DA SAKLANIR (23 Kasım): eskiden yalnız çıktı karşılaştırılıyordu — tarayıcı açılamayınca (ör. PW_CHROMIUM yok)
# senaryo hata yığınını basıp çıkıyor, aynı hata altın dosyasına yazılmışsa sonuç "AYNI" sayılıyordu (altin-cari-virman böyle
# kaydedildi). Şimdi: çıkış ≠ 0 → HATALI; çıktıda ya da altında hata yığını izi → HATALI / ALTIN BOZUK; boş altın → ALTIN BOZUK.
printf '%s\n' $SENARYOLAR | xargs -P "$IS" -I{} sh -c 'node "senaryo-{}.js" > "/tmp/yeni-{}.txt" 2>&1; echo $? > "/tmp/yeni-{}.cikis"'
HATA_IZI="triggerUncaughtException|browserType\.launch|Executable doesn't exist|node:internal/|UnhandledPromiseRejection|^[[:space:]]+at .*\.js:[0-9]+:[0-9]+\)?$"
for s in $SENARYOLAR; do
  cikis=$(cat "/tmp/yeni-$s.cikis" 2>/dev/null || echo yok)
  if [ ! -s "altin-$s.txt" ] || grep -qE "$HATA_IZI" "altin-$s.txt"; then
    echo "  senaryo $s ................. ALTIN BOZUK  (altin-$s.txt boş ya da hata yığını içeriyor)"
    HATA=1
  elif [ "$cikis" != "0" ]; then
    echo "  senaryo $s ................. HATALI  (çıkış $cikis — /tmp/yeni-$s.txt)"
    HATA=1
  elif grep -qE "$HATA_IZI" "/tmp/yeni-$s.txt"; then
    echo "  senaryo $s ................. HATALI  (çıktıda hata yığını — /tmp/yeni-$s.txt)"
    HATA=1
  elif diff -q "altin-$s.txt" "/tmp/yeni-$s.txt" > /dev/null 2>&1; then
    echo "  senaryo $s ................. AYNI"
  else
    echo "  senaryo $s ................. FARKLI  (diff altin-$s.txt /tmp/yeni-$s.txt)"
    HATA=1
  fi
done
[ $HATA -eq 0 ] && echo "── tarayıcı testleri temiz ──" || echo "── DAVRANIŞ DEĞİŞTİ ──"
exit $HATA
