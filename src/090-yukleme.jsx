// ================= AÇILIŞ YÜKLEME =================
//
// 19 Eylül (2. madde, 4. tur): `100-app.jsx`ten çıkarılan EN BÜYÜK parça (627 satır).
//
// Uygulamanın açılışı burada: bulut mu yerel mi okunacak, hangi tablo hangi sırayla gelecek, göç
// gerekiyor mu, bekleyen yazma defterinde ne var. Bütün state'leri bu blok dolduruyor — bu yüzden
// hem en riskli hem de bölünmesi en gerekli parçaydı: App'in içinde dururken her değişiklik
// açılışın yanından geçiyordu.
//
// KORUNAN KURALLAR:
//   • Bekleyen yazma defterinde kayıtlı tablo için YEREL kopya esas alınır — yarım kalmış bir
//     bulut yazımı, yereldeki güncel veriyi ezmemeli (21. bölümün kök nedeni buydu).
//   • Bulut okunamazsa yerel kopya kullanılır ve kullanıcıya söylenir; sessizce boş açılmaz.
//   • Göçler (özel kod, açılış hareketi) okumadan HEMEN sonra, tek sefer çalışır.
// BOŞ BULUT TANIMI KARARI (1.744.930 — kullanıcı, 16 Aralık: "Daha önce kurulmuş firmada boş bulut yanıtı, giriş gereksinimini
// kendiliğinden kaldırmasın. Yerel tanımlar giriş gerektiğini söylüyorsa giriş ekranı açılsın. Giriş kararı belirsizse yazma kapalı
// kalsın; yeni firma kurulumu mevcut firmadan ayrı değerlendirilsin."). Bulut `tanimlar` okuması BAŞARILI ama BOŞ döndüğünde
// (`bulut.tanimlar` null) eskiden varsayılan tanımlarla (girisAktifMi=false) açılıyordu: giriş açık firmada uygulama girişsiz ("TK")
// açıldı ve açılış göçü bekleyen ürün değişikliğini OTURUMSUZ gönderdi (ölçüldü: test/inceleme/k8 M-BOS, 1.744.929). Hata (500) yolunda
// bu olmuyordu (yerel kopyaya düşüyordu); boş yanıt — ör. RLS'nin anon / geçersiz oturuma hata yerine `200 []` vermesi — ayırt edilmiyordu.
//   "yerel"    : bu cihazda firmanın tanımları var ve GİRİŞ AÇIK diyor → bulut yanıtı güvenilmez; okuma hatasıyla AYNI yol (yerel kopya,
//                kullanıcıya "yerel kopya" bildirimi): giriş kararı yerel tanımlardan (giriş ekranı; kayıtlı oturum varsa denetlenir).
//   "belirsiz" : yerel tanım okunamadı / bozuk, ya da yerel tanım yok ama bu firmada gerçek kullanıcı adına bekleyen demet etiketi var
//                (giriş açık firmanın izi) → giriş ekranı, yazma kapalı (090 yetki reddi yoluyla aynı: `setBulutGirisGerekli`).
//   "yeni"     : yerel tanım yok ve gerçek kullanıcı izi yok (yeni firma kurulumu) ya da yerel tanım girişsiz → BUGÜNKÜ davranış.
// Seçim: girişsiz firmanın (yerel girisAktifMi=false) boş bulut yanıtı bu sürümde değiştirilmedi (kapsam: giriş gereksinimi).
async function bosBulutTanimKarari() {
  let o;
  try { o = await guvenliOku("tanimlar:data", null); } catch (e) { return "belirsiz"; }
  if (!o || o.hata) return "belirsiz";
  if (o.deger != null) {
    let y = null;
    try { y = JSON.parse(o.deger); } catch (e) { return "belirsiz"; }
    if (!y || typeof y !== "object" || Array.isArray(y)) return "belirsiz";
    return y.girisAktifMi === true ? "yerel" : "yeni";
  }
  let sahip = null;
  try { sahip = bekleyenSahipOku(); } catch (e) { return "belirsiz"; }
  if (sahip && sahip.firma === _yerelFirma() && sahip.kullanici && sahip.kullanici !== "oturumsuz" && sahip.kullanici !== SAHIPSIZ) return "belirsiz";
  return "yeni";
}
// Yerel kopya yoluna geçiş iletisi: 401/403 desenine (aşağıdaki `catch`) UYMAMALI — o desen giriş ekranına götürür, bu yerel kopyaya.
const BOS_BULUT_TANIM_ILETISI = "Bulut tanımları boş döndü; bu cihazda firmanın giriş gerektiren tanımları var — yerel kopya esas alındı";

function useAcilisYukleme(d) {
  const {
    yuklemeSayaci, acilisGocuUygula, showToast,
    setBekleyenYazmalar, setBulutGirisGerekli, setCariler, setCekGorselleri, setCop,
    setFisDefteri, setGorevler, setKoliler, setLoading, setMesajOkumalari, setMesajlar, setModeller,
    setMuhasebe, setOnaylar, setSiparisler, setStok, setStokRezervasyonlari, setStorageOk,
    setTanimlar, setUretim, setVeriKaynagi, setVeriKilidiSebep,
    setFaturalar, setTeklifler,
  } = d;

// ---- yükleme ----
useEffect(() => {
  (async () => {
    try {
      let t = { renkler: [], bedenler: [], birimler: BIRIMLER.map((ad) => ({ id: `birim-${ad}`, ad })), prosesler: [], asortiler: [], ozelKodAlanlari: [], renkKombinasyonlari: [], hammaddeTipleri: [], araProsesler: [], kullanicilar: [], firmaBilgileri: { logo: VARSAYILAN_LOGO, unvan: "", telefon: "", adres: "", email: "", website: "", vergiNo: "" }, girisAktifMi: false };
      let s = [];
      let u = [];
      let c = [];
      // ---- BULUTTAN OKUMA ----
      // Supabase bağlıysa veri ORADAN gelir; tarayıcı deposu yalnızca yedek kopyadır.
      // Böylece beş bilgisayar aynı veriyi görür.
      //
      // Bulut okunamazsa (internet yok, sunucu erişilemez) uygulama DURMAZ: yerel kopyayla
      // açılır ve kullanıcı uyarılır. Atölyede işin durmaması, güncel veriden daha önceliklidir —
      // ama kullanıcının hangi hâle baktığını bilmesi şart.
      if (supabaseAcikMi()) {
        // Kayıtlı oturum varsa okumalar jetonla yapılır. Yoksa anon anahtarla — birinci
        // aşamada RLS hâlâ izin veriyor, ikinci aşamada bu yol kapanacak.
        oturumBaslat();
        // BEKLEYEN YAZMANIN SAHİBİ (1.744.926, 049 `bekleyenSahiplikUygula`) — HER AÇILIŞTA, bayraktan bağımsız ve BULUT OKUMASINDAN ÖNCE
        // (bulut okunamazsa aşağıdaki çevrimdışı yol da aynı demeti görür). Canlı demet başka kullanıcınınsa (ya da sahipsizse) sahibi
        // adına park edilir: bu oturumda "yerel kazanır" yoluna girmez, bu jetonla GÖNDERİLMEZ, içeriği gösterilmez. Şimdiki kullanıcının
        // parkı varsa geri konur (olağan yoldan, onun jetonu ve GÜNCEL yetkisiyle gider). Uygulanamazsa (depo hatası) onay verilmez:
        // 100 `bekleyenleriYenidenGonder` kapısı bu açılışta hiçbir defteri göndermez (defterler yerinde, silinmez — temkinli yön).
        try {
          const br = await bekleyenSahiplikUygula(yerelSahipSimdiki(null, false));
          try { if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti(bekleyenYazmalariOku()); } catch (e) { /* */ }
          const bildirim = bekleyenParkBildirimi(br);
          if (bildirim) showToast(bildirim);
          if (br.parklanan || br.geriKonan) console.warn("Bekleyen demet sahibi:", JSON.stringify({ parklanan: br.parklanan ? (br.parklanan === SAHIPSIZ ? SAHIPSIZ : "başka kullanıcı") : null, geriKonan: br.geriKonan }));
        } catch (e) {
          console.error("Bekleyen demet sahipliği uygulanamadı — bu açılışta gönderim kapalı:", e);
        }
        // Mali yerel kopya: bu açılışta "yerel kazanır" yoluna giren ürün / çöp kopyası şimdiki görmeye göre maskelenir (null = maskeleme yok).
        let maliYerelGor = null;
        try {
          const bulut = await supabasedenOku();

          // MALİ GİZLİLİK — YEREL KOPYANIN SAHİBİ (7-0b-1, 049). Yalnız mali gizlilik yolu görüldüyse (bu açılışta maskeli okuma ya da önceki
          // etiket): kullanıcı / görme değiştiyse yeniden okunabilir mali kopya silinir; gönderilmemiş değişiklik taşıyan kopya (artık yalnız
          // şimdiki kullanıcınındır — başkasınınki yukarıda park edildi) silinmez, aşağıda belleğe alınırken şimdiki görmeye göre maskelenir.
          // Bayrak hiç görülmediyse çağrılmaz (bugünkü davranış).
          // 7b-1 (17 Aralık, 937): cari tutar gizliliğinin maskeli okumaları da (cari hareketleri, fiş listesi, muhasebe, fiş defteri) mali yol
          // sayılır — önce yalnız ürün okuması bakılıyordu; yalnız 'cari' bayrağı açık kurulumda etiket hiç yazılmıyor, eski tam cari kopyası
          // bekleyen varken belleğe giriyordu (K13 ÖNCE).
          // 7b-2 (17 Aralık, M7b2): sipariş kalem fiyatının maskeli okuması da (yalnız 'siparis' bayrağı açık kurulum) mali yol sayılır.
          // 7a (955): Tanımlar okumasında ücret / maaş yolu gizli işaretliyse de (sunucu M11) mali yol sayılır — ürün okuması maskesiz yoldan
          // gelse bile ücret görmeyen oturumda sahiplik (görme özeti "U") uygulanır.
          const maliYolGoruldu = ["urunler", "cari_hareketleri", "fis_listesi", "muhasebe", "fis_defteri", "siparis_kalemleri", "teklifler", "faturalar"].some((t) => maskeliOkumaKullaniliyorMu(t))
            || !!(bulut.tanimlar && Array.isArray(bulut.tanimlar.__gizliAlanlar) && bulut.tanimlar.__gizliAlanlar.some((x) => UCRET_GIZLI_YOL.test(String(x))));
          if (maliYolGoruldu || ((yerelSahipOku() || {}).maskeli === true)) {
            const simdikiMali = yerelSahipSimdiki(bulut.tanimlar, maliYolGoruldu);
            maliYerelGor = simdikiMali.gor;
            try {
              const r = await yerelMaliSahiplikUygula(simdikiMali);
              if (r.silinen.length || r.maskelenecek.length || r.parklanan || r.geriKonan) console.warn("Yerel mali kopya:", JSON.stringify({ ...r, parklanan: r.parklanan ? "kendi (görme)" : null }));
              const mb = maliParkBildirimi(r);
              if (mb) showToast(mb);
            } catch (e) {
              // Karar uygulanamadıysa (depo hatası) maskeleme yine yapılır (maliYerelGor dolu): yerel kopya belleğe ancak maskeli girer.
              console.error("Yerel mali kopya sahipliği uygulanamadı:", e);
            }
          }

          // BEKLEYEN YAZMA VARSA YEREL KAZANIR (15 Eylül, bkz. 030-supabase "bekleyen yazma
          // defteri"). Bir tablo son oturumda buluta yazılamadıysa bulutun eski hâli yerelin
          // güncel hâlini EZMEMELİ — stok tutarsızlığının kaynağı tam olarak buydu.
          // YARIM KALAN YAZMA (v1.744.172, D1 — 040 `_yazmaOnKaydi`, kesinti doğrulaması M). Ön kayıt, kayıt kimliklerini zarf ağa çıkmadan
          // bekleyen KAYIT defterine yazar; tablo düzeyindeki bekleyen YAZMA defteri (030) ise yalnız yazma düşünce dolar. Sekme yazma yoldayken
          // kapandıysa ikincisi boştur: açılışta bulut esas alınır (ekrandan yerel değişiklik silinir) ve dakikalık gönderim tabloyu hiç
          // denemezdi — ölçüldü (171 M, 172 ilk koşu): fiş kesildi, üretim ana satırı "Kesim / adım açık" kaldı. Kayıt defterinde olup
          // yazma defterinde olmayan tablo burada yazma defterine alınır: tablo düşmüş yazmayla AYNI yoldan geçer (yerel kopya kazanır, taban
          // buluttan kurulur, gönderim kendiliğinden yeniden denenir; 040 yazım kimliği kendi yazmamızı tanır, başka cihazınkini ezmez).
          {
            const KAYIT_DEFTERI_ANAHTARI = { urunler: "stok:items", siparisler: "siparis:data", uretim: "uretim:siparisler", cariler: "cari:data",
              cop: "cop:data", onaylar: "onaylar:data", stok_rezervasyonlari: "stokrez:data" };
            // YALNIZ UÇUŞTA KALAN TABLO (bağımsız inceleme 1–3): kayıt defterinde girdi olması yetmez — düşen yazma da oraya yazar ve o durumda
            // "açılışta yerel kazansın mı" kararı 040 `tabloYaz`ındır (eksik yükleme kilidinde bilerek hayır). 025 `ucustaIsaretle`: ön kayıt
            // yapıldı, yazma hiç sonuçlanmadı (başarı / düşme / çakışma işareti kaldırır). İşaret buradan sonra gerekmez: karar artık
            // tablo düzeyindeki bekleyen yazma defterinde.
            const yazmaDefteri = bekleyenYazmalariOku();
            const kayitDefteri = bekleyenKayitlariOku();
            Object.keys(ucustakiTablolar()).forEach((tb) => {
              const anahtar = KAYIT_DEFTERI_ANAHTARI[tb];
              if (anahtar && kayitDefteri[tb] && !yazmaDefteri[anahtar]) bekleyenYazmaEkle(anahtar, tb, "önceki oturumda yarım kalan yazma (sayfa yazma sürerken kapandı)");
              ucustaIsaretle(tb, false);
            });
          }
          const bekleyenler = bekleyenYazmalariOku();
          // BULUTUN GERÇEK HÂLİ (v1.556.0): yerel kazanınca da saklanır — fark tabanı bundan kurulur
          // (025 `tabloBaslangicBekleyen`), yoksa yerelde olup bulutta olmayan kayıt hiç gönderilmez.
          const bulutKopya = {};
          const ALAN_TABLO = { stok: "urunler", siparisler: "siparisler", uretim: "uretim", cariler: "cariler",
            cop: "cop", onaylar: "onaylar", stokRezervasyonlari: "stok_rezervasyonlari" };
          const yerelKazansin = async (anahtar, alan) => {
            // PARK FARKI (1.744.963, 049): sahibine geri konan park bu tabloda alan farkı bırakmışsa tablo bekleyen yoldan geçer (fark yalnız
            // güncel sunucu satırına uygulanabilir — burası bulut okunduktan sonraki ilk yer).
            const parkFarkiVar = typeof parkFarkiVarMi === "function" && ALAN_TABLO[alan] ? await parkFarkiVarMi(ALAN_TABLO[alan]) : false;
            if (!bekleyenler[anahtar] && !parkFarkiVar) return;
            bulutKopya[alan] = bulut[alan] || [];
            try {
              const okuma = await guvenliOku(anahtar, null);
              let hamYerel = okuma.deger ? JSON.parse(okuma.deger) : null;
              // Fark → güncel sunucu satırı + değişen alanlar; canlı kopyaya yazılır, sonra bekleyen fark silinir (Jut sırası). Taban yoksa
              // tam satır + inceleme. Gönderim yazım kaydındaki beklenen sürüm + aynı yazım kimliğiyle (040) — sunucu arada değiştiyse çakışma.
              if (parkFarkiVar) {
                const pf = await parkFarkiUygula(anahtar, ALAN_TABLO[alan], hamYerel, bulutKopya[alan]);
                if (pf.uygulandi || pf.inceleme) { hamYerel = pf.liste; console.warn(`Park farkı uygulandı: ${anahtar} (${pf.uygulandi} kayıt, ${pf.inceleme} inceleme)`); }
              }
              if (hamYerel) {
                let yerelDeger = hamYerel;
                // Mali gizlilik yolu görüldüyse yerel ürün / çöp kopyası ŞİMDİKİ görmeye göre maskelenir (049 `yerelUrunMaskele`): gizlenen alan
                // kayıtta yoktur ve `gizliAlanlar`dadır → yazma katmanı göndermez, sunucu eski değeri korur (M7-0b1 tetikleyicisi).
                if (maliYerelGor != null && Array.isArray(yerelDeger)) {
                  if (alan === "stok") yerelDeger = yerelDeger.map((u) => yerelUrunMaskele(u, maliYerelGor));
                  else if (alan === "cop") yerelDeger = yerelDeger.map((c) => yerelCopMaskele(c, maliYerelGor));
                }
                // STOK: yerel kopya GÖRSELSİZ tutuluyor (saveStok, v1.548.0'dan beri her yol). Görseller geri
                // birleştirilmezse sıradaki yazma ürünleri buluta görselsiz gönderip buluttaki görselleri silerdi.
                // Önce görsel deposu, yoksa buluttaki ürün satırı (eski hâli ama görseli o taşıyor).
                if (alan === "stok" && Array.isArray(yerelDeger)) {
                  let birlesik = yerelDeger;
                  try { birlesik = gorselleriBirlestir(birlesik, (await gorselleriOku(null)).gorseller); } catch (e) { /* depo okunamazsa buluttan */ }
                  const bulutGorsel = {};
                  (bulut.stok || []).forEach((u) => { const g = urunGorselleri(u); if (g) bulutGorsel[u.id] = g; });
                  bulut[alan] = gorselleriBirlestir(birlesik, bulutGorsel);
                } else bulut[alan] = yerelDeger;
                // Başka cihazın bu arada eklediği kayıtlar da ekranda kalsın (bu cihazda silinenler hariç).
                if (Array.isArray(bulut[alan])) bulut[alan] = yereliBulutlaBirlestir(bulut[alan], bulutKopya[alan], ALAN_TABLO[alan]);
                console.warn(`Bekleyen yazma: ${anahtar} için yerel kopya esas alındı (bulut ${bekleyenler[anahtar].zaman} tarihinden beri geride)`);
              }
            } catch (e) { console.error("Bekleyen yazma okunamadı:", anahtar, e); }
          };
          // TEK PARÇA TABLO OKUMA (v1.556.0, 089 `derinBirlestir`): bulut esas; bulut okunamazsa ya da boşsa yerel.
          // BEKLEYEN YAZMA VARSA yerel esas + buluttaki yeniler — önce bulut kazanıyordu ve otomatik yeniden
          // gönderme ekrandaki (bulut) hâli yazdığı için internetsiz girilen kasa fişi, koli… KALICI kayboluyordu.
          const tekilOku = async (tablo, anahtar) => {
            let bulutVeri;
            try { const sat = await supabaseTumSatirlar(tablo); bulutVeri = sat[0] && sat[0].veri ? sat[0].veri : null; } catch (e) { bulutVeri = undefined; }
            let yerelVeri = null;
            try { const o = await guvenliOku(anahtar, null); if (o.deger) yerelVeri = JSON.parse(o.deger); } catch (e) { /* */ }
            // TABAN (v1.725.0, 030 `tekilTabanAyarla`): bu cihazın bildiği bulut hâli — sonraki yazmalar bununla üç yönlü birleşir.
            // Bulut okunamadıysa taban kurulmaz: yazma birleşimle gider, buluttaki hiçbir kayıt düşmez.
            if (bulutVeri != null) tekilTabanAyarla(tablo, bulutVeri);
            if (bulutVeri != null && tablo === "tanimlar") tanimSunucudaGoruldu();   // 1.744.931 (030): satır sunucuda görüldü
            if (bulutVeri == null) return yerelVeri;
            if (bekleyenler[anahtar] && yerelVeri != null) console.warn(`Bekleyen yazma: ${anahtar} — yerel kopya esas, buluttakiyle birleştirildi`);
            // K-249-6 (1.744.964, 038 `tekilAcilisBirlestir`): aynı kural + liste v2'de incelemedeki kayıtların yerel (gönderilmemiş) hâli.
            return tekilAcilisBirlestir(tablo, yerelVeri, bulutVeri, !!bekleyenler[anahtar]);
          };
          await yerelKazansin("stok:items", "stok");
          await yerelKazansin("siparis:data", "siparisler");
          await yerelKazansin("uretim:siparisler", "uretim");
          await yerelKazansin("cari:data", "cariler");
          // ÇÖP / ONAYLAR / REZERVASYONLAR DA (v1.569.0, denetim): bunlarda "yerel kazanır" yoktu; bağlantı kesildiği an
          // silinen ürünün çöp kaydı yalnız yerelde kalıyor, açılışta buluttan okunup sonraki yeniden gönderme de bulut
          // hâlini yazdığı için çöp kopyası kayboluyordu (ürün geri yüklenemiyordu).
          await yerelKazansin("cop:data", "cop");
          await yerelKazansin("onaylar:data", "onaylar");
          await yerelKazansin("stokrez:data", "stokRezervasyonlari");
          if (bekleyenler["tanimlar:data"]) {
            // YEREL ESAS AMA BULUTLA BİRLEŞİK (v1.552.0, 089): yerel kopya bütünüyle esas alınınca başka cihazda
            // bu arada açılmış model renkleri/renkler kayboluyordu (bekleyen yazma gidince bulutun üstüne).
            try {
              const o = await guvenliOku("tanimlar:data", null);
              // ÜÇ YÖNLÜ (v1.744.16): bekleyen değişikliğin dayandığı taban saklıysa (030 `tanimBekleyenTabanOku`) yalnız bu
              // cihazın GERÇEK değişikliği kazanır; başka cihazın bu arada değiştirdiği ad / kod eski kopyayla geri alınmaz.
              // TABAN (v1.744.66): saklı taban → yoksa taban KAYBOLMUŞSA (030 işareti) `tanimKayipTaban`, hiç yoktuysa `tabansizTaban`
              // (iki yönlü birleştirmede aynı kimlikte eski kopya kazanıp başka cihazın değişikliğini geri alıyordu).
              // ÇAKIŞMA VARSA AÇILIŞTA UZLAŞTIRILMAZ: ekran bu cihazın hâlinde kalır ve bellekteki taban sunucu hâline DEĞİL bu
              // tabana çekilir — yoksa yeniden gönderim çakışmayı göremez, bu cihaz öbürünü sessizce ezerdi. Yazma çakışmayı bulur,
              // kayıt "inceleme"ye düşer, kullanıcıya sorulur.
              if (o.deger) {
                // 7a: sunucu ücreti bu oturuma gizliyorsa yerel kopyadaki maaş / ücret / işçilik atılır (096 `tanimYerelUcretMaskele`).
                const yerelT = tanimYerelUcretMaskele(JSON.parse(o.deger), bulut.tanimlar);
                if (!bulut.tanimlar) bulut.tanimlar = tanimlarUzlastir(yerelT, bulut.tanimlar, undefined, tanimSilinenleriOku()).tanimlar;
                else {
                  const sakli = tanimBekleyenTabanOku();
                  // Saklı taban YOKSA bekleyen kaydın tabanı bilinmiyor: taban kayıp kuralı (7-0a tamamlama T0 — 030 `tanimSurumlu` ile aynı; ortak
                  // öğedeki fark sessizce sunucuya bırakılmaz, çakışma olarak sorulur).
                  const tb = sakli !== undefined ? sakli : tanimKayipTaban(yerelT, bulut.tanimlar);
                  if (tanimCakismalari(yerelT, bulut.tanimlar, tb).length > 0) { bulut.tanimlar = yerelT; tekilTabanAyarla("tanimlar", tb); }
                  else bulut.tanimlar = tanimlarUzlastir(yerelT, bulut.tanimlar, tb, tanimSilinenleriOku()).tanimlar;
                }
              }
            } catch (e) { /* */ }
          }
          if (Object.keys(bekleyenler).length > 0) {
            setBekleyenYazmalar(bekleyenler);
          }

          // BOŞ BULUT TANIMI (1.744.930, yukarıda `bosBulutTanimKarari`): karar, varsayılan tanımlara düşmeden ve HİÇBİR açılış yazmasından
          // (göçler aşağıda) ÖNCE verilir. Bekleyen tanım yazması varsa yerel tanımlar yukarıda zaten esas alındı (bulut.tanimlar dolu).
          if (!bulut.tanimlar) {
            const karar = await bosBulutTanimKarari();
            if (karar === "yerel") throw new Error(BOS_BULUT_TANIM_ILETISI);
            // 1.744.931 (030 `tanimIlkYazmaSerbestMi`): yalnız "yeni" kararında satırsız ilk Tanımlar yazmasına izin — öbür her yolda
            // (yerel kopya, bekleyen kayıt, belirsiz) boş yanıt "sunucu tabanı doğrulanamadı" sayılır.
            if (karar === "yeni") tanimSunucuBosOnayla(true);
            if (karar === "belirsiz") {
              console.warn("Bulut tanımları boş, giriş kararı belirsiz — giriş ekranı, yazma kapalı");
              yazmaGirisDurumuBildir(true);
              setBulutGirisGerekli({ sebep: "Giriş kararı doğrulanamadı (bulut tanımları boş döndü)" });
              setLoading(false);
              return;
            }
          }
          if (bulut.tanimlar) t = { ...t, ...bulut.tanimlar };
          // YAZMA KAPISI (v1.744.16, 030): girişsiz çalışan firmada açılış yazmaları (göçler) "oturum kapalı" sayılmasın.
          yazmaGirisDurumuBildir(!!t.girisAktifMi);
          setTanimlar(t);
          // Kimliği olmayan renk kayıtları burada damgalanır — bir kerelik, sessiz.
          const damga = renkKimlikleriniDamgala(bulut.stok, t.renkler || []);
          if (damga.damgalanan > 0) {
            console.info(`${damga.damgalanan} renk kaydı kimlikle eşleştirildi`);
            yazimiIzle(tabloYaz("stok:items", "urunler", damga.urunler), "Stok kartları", damga.urunler);
          }
          // ÖZEL KOD GÖÇÜ — bir kerelik, sessiz. Beş sabit etiket + dizi değerler yerine
          // kimlikli alanlar + kimlik→değer nesnesi. Göç ETMEZSE ekranlar boş görünür ve
          // girilmiş kodlar kaybolmuş sanılır, o yüzden okumadan hemen sonra yapılıyor.
          const kodGoc = ozelKodGoc(t, damga.urunler, () => uid("oka"));
          if (kodGoc.degisti) {
            t = kodGoc.tanimlar;
            setTanimlar(t);
            yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
            if (kodGoc.degisenUrun > 0) {
              console.info(`${kodGoc.degisenUrun} ürünün özel kodları yeni biçime taşındı`);
              yazimiIzle(tabloYaz("stok:items", "urunler", kodGoc.stok), "Stok kartları", kodGoc.stok);
            }
          }
          // EKSİK BARKOD KODLARI (v1.467.0) — renk / ölçü / asorti. Stok kartından ya da siparişten
          // açılan tanımlar kodsuz kalıyordu (kısa yollar `saveTanimlar`ı atlıyordu, bkz. 100-app
          // `tanimlarKodluYaz`). Eski kayıtlar burada bir kez, sessizce tamamlanıyor; kodu olana
          // dokunulmuyor. Yalnız BULUTTAN okununca: çevrimdışı açılışta sayaç bayat olabilir.
          const barkodKod = kodlariAta([], t);
          if (barkodKod.atanan.renk + barkodKod.atanan.beden + barkodKod.atanan.asorti > 0) {
            t = barkodKod.tanimlar;
            setTanimlar(t);
            yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
            console.info(`Eksik barkod kodları atandı: renk ${barkodKod.atanan.renk}, ölçü ${barkodKod.atanan.beden}, asorti ${barkodKod.atanan.asorti}`);
          }
          setStok(acilisGocuUygula(kodGoc.stok, t));
          // Bulut kaynak olduğu için görseller ürünlerin İÇİNDE geldi. Yerel kopyayı da
          // tazeliyoruz ki internetsiz açılışta görseller kaybolmasın. Önce mevcut anahtarlar
          // okunuyor — yalnızca imzaları kurmak için; içerikleri kullanılmıyor, çünkü bulut
          // daha günceldir. Bu okuma olmadan her açılışta BÜTÜN görseller yeniden yazılırdı.
          gorselleriOku(null)
            .then(() => gorselleriYaz(gorselleriAyir(kodGoc.stok).gorseller))
            .catch((e) => console.error("Görsel yerel kopyası tazelenemedi:", e));
          // CARİ KODLARI — kodu olmayanlara burada atanıyor. Bir kerelik ve sessiz; kodu
          // olanlara dokunulmuyor.
          // İKİZ KAYIT GÖÇÜ — "Muhasebe" defterinde eskiden Genel+Resmi diye iki satır
          // yazılıyordu; tek satıra indiriliyor. Bir kerelik ve sessiz; kodu atamadan ÖNCE
          // çalışıyor ki iki yazma tek turda birleşsin.
          // Sunucu defterinde (v1.740.0) ikiz birleştirme yok: satır yerinde değiştirilmez / silinmez.
          const ikizGoc = fisKesYolu() ? { cariler: bulut.cariler, birlesen: 0 } : esIkizleriBirlestir(bulut.cariler);
          if (ikizGoc.birlesen > 0) console.info(`${ikizGoc.birlesen} muhasebe eş kaydı tek kayda birleştirildi`);
          const cariKod = cariKodlariAta(ikizGoc.cariler, t);
          if (cariKod.atanan > 0 || ikizGoc.birlesen > 0) {
            if (cariKod.atanan > 0) {
              t = cariKod.tanimlar;
              setTanimlar(t);
              yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
            }
            yazimiIzle(tabloYaz("cari:data", "cariler", cariKod.cariler), "Cari kartları", cariKod.cariler);
          }
          setUretim(bulut.uretim);
          setCariler(cariKod.cariler);
          setSiparisler(bulut.siparisler);
          setStokRezervasyonlari(bulut.stokRezervasyonlari);
          // ÇÖP ve ONAYLAR da buluttan okunur. Okunmadıklarında uygulama onları BOŞ sanıyor;
          // "çöpü boşalt" dendiğinde fark hesabı silinecek bir şey görmüyor ve buluttaki
          // kayıtlar olduğu gibi kalıyordu.
          setOnaylar(bulut.onaylar || []);
          setCop(copuBuda(bulut.cop || []));   // 90 günü dolanlar açılışta da düşer (v1.549.0)

          // Fark katmanının başlangıcı buluttan gelen hâldir; yerelden değil. BEKLEYEN YAZMASI olan
          // tabloda durum yerel olduğu için taban AYRICA bulutun gerçek hâlinden kurulur (v1.556.0 — "Jut").
          const tabanKur = (tablo, alan, durum) => {
            if (bulutKopya[alan]) tabloBaslangicBekleyen(tablo, bulutKopya[alan], durum);
            else { tabloBaslangicTam(tablo, durum); bekleyenKayitlariTabanaUygula(tablo); }
          };
          tabanKur("urunler", "stok", damga.urunler);
          tabanKur("siparisler", "siparisler", bulut.siparisler);
          tabanKur("uretim", "uretim", bulut.uretim);
          tabanKur("cariler", "cariler", bulut.cariler);
          tabanKur("stok_rezervasyonlari", "stokRezervasyonlari", bulut.stokRezervasyonlari || []);
          tabanKur("onaylar", "onaylar", bulut.onaylar || []);
          tabanKur("cop", "cop", bulut.cop || []);

          // Muhasebe (kasa/banka/çek) ve onaylar henüz tabloya taşınmadı; bulut açıkken de
          // tarayıcı deposundan okunur. Bunlar tek kullanıcı tarafından girilen, nadiren
          // çakışan kayıtlar — taşınmaları öncelikli değildi.
          // Muhasebe BULUTTAN okunur; yerel kopya yalnızca bulut erişilemezse kullanılır.
          // Kur bilgisi de burada: ikinci bilgisayarda elle girilen kur kaybolmasın diye.
          { const v = await tekilOku("muhasebe", "muhasebe:data"); if (v != null) setMuhasebe(v); }
          // ÇEK GÖRSELLERİ — kendi tablosu var, satır satır okunuyor. Bulut erişilemezse
          // yerel anahtarlar okunuyor (çek başına `cekgorsel:<id>`).
          // `bulut.cekGorselleri` zaten okundu (045-oku); ayrıca sorgulamaya gerek yok.
          setCekGorselleri(bulut.cekGorselleri || []);

          // KOLİLER de muhasebe gibi tekil tablo: buluttan okunur, yerel kopya yalnızca bulut
          // erişilemezse kullanılır. Yazıp okumamak, ikinci bilgisayarda koli listesini BOŞ
          // gösterirdi — paketlemeyi yapan personel kendi kurduğu koliyi bulamazdı.
          { const v = await tekilOku("koliler", "koli:data"); if (v != null) setKoliler(v); }

          // GÖREVLER — kolilerle aynı kalıp. Tablo yoksa (gorevler.sql çalıştırılmadıysa) yerel
          // kopya kullanılır; yazma uyarısı ekranda görünür, veri kaybolmaz.
          { const v = await tekilOku("modeller", "model:data"); if (v != null) setModeller(v); }

          // FATURALAR (v1.500.0) — aynı kalıp. Tablo yoksa (faturalar.sql çalıştırılmadıysa) yerel kopya;
          // yazma uyarısı ekranda görünür, veri kaybolmaz.
          { const v = await tekilOku("faturalar", "fatura:data"); if (v != null) setFaturalar(v); }
          // TEKLİFLER (v1.715.0) — aynı kalıp.
          { const v = await tekilOku("teklifler", "teklif:data"); if (v != null && setTeklifler) setTeklifler(v); }

          // FİŞ DEFTERİ: bekleyen yazma varsa yerel esas (v1.545.0) — artık buluttaki yenilerle BİRLEŞİK (v1.556.0).
          {
            const v = await tekilOku("fis_defteri", FIS_DEFTERI_ANAHTAR);
            if (v != null) setFisDefteri(v);
            else {
              try { const okuma = await guvenliOku("fisdefter:data", null); if (okuma.deger) setFisDefteri(JSON.parse(okuma.deger)); } catch (e) { /* boş başlar */ }
            }
            // SUNUCU FİŞLERİ (v1.732.0, 078): fis_kes ile kesilenler fiş defteri tablosunda — eski listeyle birleşir.
            if (fisKesYolu()) {
              try { const sf = await sunucuFisleriniOku(); setFisDefteri((d) => defterSunucuFisleriyleBirlestir(d, sf)); }
              catch (e) { console.warn("Sunucu fişleri okunamadı:", e && e.message); }
            }
          }

          { const v = await tekilOku("mesajlar", "mesaj:data"); if (v != null) setMesajlar(v); }
          try {
            const okumaO = await guvenliOku("mesaj:okuma", null);
            if (okumaO.deger) setMesajOkumalari(JSON.parse(okumaO.deger));
          } catch (e) { /* okuma damgaları yalnız bu cihazın, kaybı önemsiz */ }

          { const v = await tekilOku("gorevler", "gorev:data"); if (v != null) setGorevler(v); }

          // Onaylar artık BULUTTAN okunuyor (yukarıda), yerelden okumaya gerek yok.

          setVeriKaynagi({ tur: "bulut", zaman: Date.now() });
          setLoading(false);
          return;
        } catch (e) {
          console.error("Bulut okuma hatası:", e);
          const mesaj = String(e && e.message || e);
          // YETKİ REDDİ = 2. aşama etkin ve oturum yok/geçersiz. Yerel kopyaya düşülmüyor;
          // bulut giriş ekranı. Ağ hatası (internet yok) ise eskisi gibi yerel kopya.
          // İki okuma yolu iki biçimde hata veriyor: `supabaseIstek` "Supabase 401: …",
          // `supabaseTumSatirlar` "tanimlar: HTTP 403". İkisi de yakalanıyor.
          // YENİLEME GEÇİCİ HATAYLA DÜŞTÜYSE OTURUM SİLİNMEZ (v1.640.0, denetim): Wi-Fi bağlanırken `jetonTazele` "Failed to
          // fetch" alıp null dönüyor (oturumu koruyor), okuma 401 ile düşüyor ve burası geçerli oturumu silip şifre
          // sorduruyordu. Oturum hâlâ duruyorsa (yenileme açıkça reddedilmedi) yerel kopyaya düşülür; bir sonraki
          // istek yenilemeyi yeniden dener.
          if (/\b(Supabase|HTTP) 40[13]\b|permission denied|Buluta yazma yetkisi yok|JWT|jwt/.test(mesaj) && !oturumVarMi()) {
            oturumYaz(null);
            yazmaGirisDurumuBildir(true);   // 1.744.925: giriş ekranı — yazma kapısı (030) kapalı kalsın (100 `yazmaOturumu` ile birlikte)
            setBulutGirisGerekli({ sebep: mesaj });
            setLoading(false);
            return;
          }
          setVeriKaynagi({ tur: "yerel", hata: mesaj, zaman: Date.now() });
          // Yerel okumaya devam et — aşağıdaki akış çalışacak.
        }
      }

      // Hangi anahtarların GERÇEKTEN var olduğunu önce öğreniyoruz; "yok" ile "okunamadı" ayrımı
      // buna dayanıyor (bkz. guvenliOku). Liste alınamazsa null döner ve tüm okumalar temkinli
      // moda geçer.
      const anahtarKumesi = await mevcutAnahtarlar();
      const okumaHatalari = [];
      // Liste alınamadığında kullanılan yedek karar kuralı için: kaç anahtar okunabildi, kaçı okunamadı.
      const supheliler = [];
      let basariliOkuma = 0;
      try {
        const okuma = await guvenliOku("tanimlar:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("tanimlar:data");
        else if (okuma.supheli) supheliler.push("tanimlar:data");
        else basariliOkuma++;
        t = okuma.deger ? JSON.parse(okuma.deger) : t;
        t.araProsesler = t.araProsesler || [];
        t.kullanicilar = t.kullanicilar || [];
        t.firmaBilgileri = t.firmaBilgileri || { logo: VARSAYILAN_LOGO, unvan: "", telefon: "", adres: "", email: "", website: "", vergiNo: "" };
        t.girisAktifMi = t.girisAktifMi ?? false;
        const birimler = t.birimler || [];

        // Renk kayıtları yüklenirken tekil `malzemeTipi` DİZİYE çevrilir. Böylece kodun geri
        // kalanı tek bir biçimle çalışır; eski kayıtlar da çoklu tip desteğinden yararlanır.
        let renkler = (t.renkler || []).map((r2) => ({
          ...r2,
          tip: r2.tip || "Mamul",
          renkKodu: r2.renkKodu || "#C9B99A",
          kod: r2.kod || "",
          malzemeTipleri: Array.isArray(r2.malzemeTipleri)
            ? r2.malzemeTipleri.filter(Boolean)
            : (r2.malzemeTipi ? [r2.malzemeTipi] : []),
        }));

        // ---- RENK GÖÇÜ: ÜÇ KATMANDAN İKİYE (kullanıcı, 13 Eylül, 9g) ------------------------------
        // Eskiden "Mamul rengi" (tip Mamul) ile "Hammadde rengi" ayrı listelerdi; model rengi de
        // mamul renklerinden kuruluyordu. Kullanıcının kuralı: renk = STOK RENGİ (tek liste), model
        // rengi = stok renklerinin kombinasyonu; tek renkli mamul o rengin kendisini taşır. Göç:
        // bütün renkler tek tip ("Hammadde" = stok rengi); aynı adlı çiftler (Mamul "Siyah" +
        // Hammadde "Siyah") tek kayda inir — silinen kaydın kimliği kombinasyonlarda kalan kayda
        // çevrilir (varyant/reçete renk ADIYLA bağlı, dokunulmaz). Tek yönlü ve idempotent.
        let renkGocuOldu = false;
        {
          const kalanlar = [];
          const idHaritasi = {};
          renkler.forEach((r) => {
            const tipMamul = (r.tip || "Mamul") === "Mamul";
            const ayni = kalanlar.find((k) => k.ad.toLocaleLowerCase("tr-TR") === (r.ad || "").toLocaleLowerCase("tr-TR"));
            if (ayni) {
              // Çift kayıt: hammadde tipli olan kalır; kalan kaydın malzeme tipleri birleşir.
              const kalan = ayni;
              const silinen = r;
              if (tipMamul && !kalan.eskiTip) { /* kalan zaten hammadde */ } else if (!tipMamul && kalan.eskiTip === "Mamul") {
                // Kalan mamul kökenli, gelen hammadde: hammadde olanı kalan yap.
                idHaritasi[kalan.id] = r.id;
                kalanlar[kalanlar.indexOf(kalan)] = { ...r, tip: "Hammadde", malzemeTipleri: [...new Set([...(r.malzemeTipleri || []), ...(kalan.malzemeTipleri || [])])] };
                renkGocuOldu = true;
                return;
              }
              idHaritasi[silinen.id] = kalan.id;
              kalan.malzemeTipleri = [...new Set([...(kalan.malzemeTipleri || []), ...(r.malzemeTipleri || [])])];
              renkGocuOldu = true;
              return;
            }
            if (tipMamul) { renkGocuOldu = true; kalanlar.push({ ...r, tip: "Hammadde", eskiTip: "Mamul" }); }
            else kalanlar.push({ ...r });
          });
          if (renkGocuOldu) {
            renkler = kalanlar.map(({ eskiTip: _e, ...r }) => r);
            t.renkKombinasyonlari = (t.renkKombinasyonlari || []).map((k) => ({
              ...k, renkIdler: (k.renkIdler || []).map((id) => idHaritasi[id] || id),
            }));
            console.info("Renk göçü: mamul/hammadde ayrımı kaldırıldı, tek renk listesi.");
          }
        }

        const bedenler = (t.bedenler || []).map((b) => ({ ...b, tip: b.tip || "Beden" }));

        const prosesler = (t.prosesler || [])
          .map((p, i) => ({ ...p, sira: p.sira != null ? p.sira : i })).sort((a, b) => a.sira - b.sira);

        const asortiler = t.asortiler || [];

        const eskiKodEtiketleri = t.ozelKodEtiketleri || [];
        // Eski biçim (beş sabit etiket) burada KORUNUYOR, dönüştürülmüyor: dönüşümü
        // `ozelKodGoc` yapıyor ve ürünlerdeki dizi değerleri de onunla birlikte taşınmak
        // zorunda. Etiketleri burada tek başına dönüştürmek, değerleri bağsız bırakırdı.
        const ozelKodAlanlari = t.ozelKodAlanlari || null;

        const renkKombinasyonlari = t.renkKombinasyonlari || [];
        const hammaddeTipleri = t.hammaddeTipleri || [];

        // BİLİNMEYEN ALANLAR KORUNUYOR (`...t`). Bu satır eskiden tanımları SABİT bir alan
        // listesiyle yeniden kuruyor, listede olmayan her şeyi düşürüyordu. `kodSayaclari` (6b:
        // barkod ve cari kodu sayaçları — "geri gitmez, silinen numara bir daha verilmez") her
        // açılışta sıfırlanıyordu; `kullanilan` kümesi yalnız DURAN kayıtların numarasını
        // koruduğundan silinmiş en yüksek numara bir sonraki kayda verilebilirdi. 12 Eylül'de
        // `raporlar` da aynı yüzden kayboldu ve fark edildi. Alan listesine yeni bir isim ekleme
        // zorunluluğu kaldırıldı: dönüştürülen alanlar aşağıda EZİLİYOR, gerisi olduğu gibi kalıyor.
        t = { ...t, renkler, bedenler, birimler, prosesler, asortiler, renkKombinasyonlari, hammaddeTipleri, mamulTipleri: t.mamulTipleri || [], fiyatGruplari: t.fiyatGruplari || [], araProsesler: t.araProsesler || [], kullanicilar: t.kullanicilar || [], firmaBilgileri: t.firmaBilgileri || { logo: VARSAYILAN_LOGO, unvan: "", telefon: "", adres: "", email: "", website: "", vergiNo: "" }, girisAktifMi: t.girisAktifMi ?? false };
        if (ozelKodAlanlari) t.ozelKodAlanlari = ozelKodAlanlari;
        // İki bağımsız iş — `else` bağlıyken renk göçü olan açılışta eski kod etiketleri düşüyordu.
        if (eskiKodEtiketleri.length) t.ozelKodEtiketleri = eskiKodEtiketleri;
        if (renkGocuOldu) yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
        try {
          await tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" });
        } catch (setErr) {}
      } catch (e) { okumaHatalari.push("tanimlar:data"); }
      // ÇEVRİMDIŞI AÇILIŞ + BAŞKA SAHİP (7-0b-1, 049): mali gizlilik yolu görülmüş cihazda yerel mali kopya bu kullanıcıya ait değilse belleğe
      // ALINMAZ; "okunamadı" sayılır → veri kilidi (yazma kapalı, kopyanın üstüne yazılmaz). Bayrak hiç görülmediyse bugünkü davranış.
      const maliYerelUygun = yerelMaliKopyaKullanilabilirMi();
      if (!maliYerelUygun) { okumaHatalari.push("stok:items (başka kullanıcının yerel kopyası)", "cop:data (başka kullanıcının yerel kopyası)"); }
      if (maliYerelUygun) try {
        const okuma = await guvenliOku("stok:items", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("stok:items");
        else if (okuma.supheli) supheliler.push("stok:items");
        else basariliOkuma++;
        s = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("stok:items"); }
      // GÖRSELLER AYRI ANAHTARLARDAN GERİ BİRLEŞTİRİLİYOR. Okuma hatası stok yüklemesini
      // DÜŞÜRMÜYOR: görselsiz bir stok listesi çalışır, stoksuz bir uygulama çalışmaz.
      try {
        const gOkuma = await gorselleriOku(anahtarKumesi);
        s = gorselleriBirlestir(s, gOkuma.gorseller);
      } catch (e) { console.error("Görseller okunamadı:", e); }
      // eski kayıtları normalize et (tekli renk/beden -> matris, eksik alanlara varsayılan ver)
      s = s.map((entry) =>
        entry.variants
          ? {
              ...entry,
              renkResimleri: entry.renkResimleri || {},
              alisFiyati: entry.alisFiyati || 0,
              alisParaBirimi: entry.alisParaBirimi || "₺",
              // Eski kayıtlarda satış para birimi YOK; varsayılan ₺ çünkü o tarihe kadar
              // satış fiyatı ekranlarda zaten ₺ olarak basılıyordu — geçmiş veriyi başka bir
              // birime çekmek, hiç girilmemiş bir bilgiyi uydurmak olurdu.
              satisParaBirimi: entry.satisParaBirimi || "₺",
              // Yılı olmayan eski kayıtlar boş kalıyor: uydurulan bir yıl, süzgeçte yanlış
              // koleksiyona düşen ürünler demek olurdu.
              sezonYili: entry.sezonYili || "",
              // Yılı olmayan eski kayıtlar boş kalıyor: uydurulan bir yıl, süzgeçte yanlış
              // koleksiyona düşen ürünler demek olurdu.
              sezonYili: entry.sezonYili || "",
              satisFiyati: entry.satisFiyati || 0,
              // tedarikciId: yeni biçim (cari kimliği). tedarikci: eski serbest metin — bilerek
              // korunuyor, çünkü kimliği olmayan eski kayıtlarda gösterilecek tek bilgi o.
              tedarikciId: entry.tedarikciId || "",
              tedarikci: entry.tedarikci || "",
              paketlemeNotu: entry.paketlemeNotu || "",
              kapakResmi: entry.kapakResmi || "",
              olcuTipi: entry.olcuTipi || "Beden",
              varsayilanProses: entry.varsayilanProses || "",
              hareketler: entry.hareketler || [],
              ekFiyatlar: entry.ekFiyatlar || [],
              recete: (entry.recete || []).map((r) => ({ ...r, mamulBeden: r.mamulBeden || "Tüm Bedenler", mamulRenk: r.mamulRenk || "", proses: r.proses || "" })),
              prosesUcretleri: entry.prosesUcretleri || {},
              // ESKİ BİÇİM KORUNUYOR, KIRPILMIYOR. Burada "beş elemanlı dizi değilse sıfırla"
              // kuralı vardı; yeni biçim (kimlik→değer NESNESİ) bu kurala takılıp her açılışta
              // SİLİNİYORDU. Değerlerin dönüşümünü `ozelKodGoc` yapıyor, bu satırın işi
              // yalnızca alanın var olmasını garanti etmek.
              ozelKodlar: entry.ozelKodlar || {},
              malzemeTipi: entry.malzemeTipi || "",
              // Yükleme sırasında miktarlar yuvarlanır: bu düzeltmeden ÖNCE birikmiş ondalık
              // hatalar (−3.55e-15 gibi) kayıtlı veride duruyor. Uygulama her açıldığında
              // temizlenir; kullanıcının elle düzeltmesi gerekmez.
              variants: (entry.variants || []).map((v) => ({
                ...v,
                miktar: stokYuvarla(v.miktar),
                minStok: v.minStok != null ? v.minStok : (entry.minStok || 0),
              })),
            }
          : {
              id: entry.id,
              ad: entry.ad,
              kategori: entry.kategori,
              birim: entry.birim,
              minStok: entry.minStok || 0,
              alisFiyati: 0,
              alisParaBirimi: "₺",
              satisParaBirimi: "₺",
              satisFiyati: 0,
              tedarikci: "",
              paketlemeNotu: "",
              kapakResmi: "",
              olcuTipi: "Beden",
              varsayilanProses: "",
              variants: [{ renk: entry.renk || "Standart", beden: entry.beden || "Standart", miktar: entry.miktar || 0 }],
              renkResimleri: {},
              hareketler: [],
              ekFiyatlar: [],
              recete: [],
              prosesUcretleri: {},
              ozelKodlar: {},
            }
      );
      try {
        const okuma = await guvenliOku("uretim:siparisler", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("uretim:siparisler");
        else if (okuma.supheli) supheliler.push("uretim:siparisler");
        else basariliOkuma++;
        u = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("uretim:siparisler"); }
      u = u.map((o) => {
        const toplamAdetMig = (o.bedenMiktarlari || []).reduce((s, bm) => s + (bm.miktar || 0), 0);
        return {
        ...o,
        urunId: o.urunId || null,
        renk: o.renk || "",
        bedenMiktarlari: o.bedenMiktarlari || null,
        stogaEklendiMi: o.stogaEklendiMi || false,
        personelId: o.personelId || null,
        ucretPerAdet: o.ucretPerAdet || 0,
        ucretOdendiMi: o.ucretOdendiMi || false,
        prosesIlerleme: (o.prosesIlerleme || [
          { proses: "Üretim", sira: 0, tamamlandiMi: !!o.stogaEklendiMi, personelId: o.personelId || null, tamamlanmaTarihi: o.stogaEklendiMi ? o.olusturuldu : null },
        ]).map((p) => {
          // İki aşamalı akış: önce personele "iş verilir" (rezerve edilir), sonra "teslim alınır"
          // (stok düşer + işçilik cariye işlenir). Eski kayıtlarda bu ayrım yoktu — tamamlanmış
          // adımlar zaten verilip teslim alınmış sayılır, tamamlanmamışlar henüz verilmemiş sayılır.
          const verildiMi = p.verildiMi ?? !!p.tamamlandiMi;
          const verilmeTarihi = p.verilmeTarihi || (p.tamamlandiMi ? p.tamamlanmaTarihi : null);
          // ATAMALAR: bir prosesin BİRDEN FAZLA personele bölüştürülmüş halini tutar. Eski (tekil
          // personelId/verildiMi/tamamlandiMi alanlarına sahip) kayıtlar burada TEK bir atamaya
          // dönüştürülür — böylece ileri dönük tüm mantık artık SADECE atamalar üzerinden çalışır.
          let atamalar = p.atamalar;
          if (!atamalar) {
            if (p.araProsesMi) {
              atamalar = []; // Ara prosesler atama mekanizmasını kullanmaz, kendi ayrı alanlarıyla çalışır.
            } else if (p.tamamlandiMi && p.personelId) {
              atamalar = [{ id: uid("atama"), personelId: p.personelId, miktar: toplamAdetMig, verildiMi: true, verilmeTarihi, tamamlandiMi: true, tamamlanmaTarihi: p.tamamlanmaTarihi }];
            } else if (verildiMi && p.personelId) {
              atamalar = [{ id: uid("atama"), personelId: p.personelId, miktar: toplamAdetMig, verildiMi: true, verilmeTarihi, tamamlandiMi: false, tamamlanmaTarihi: null }];
            } else {
              atamalar = [];
            }
          }
          return { ...p, verildiMi, verilmeTarihi, atamalar };
        }),
      };
      });
      try {
        const okuma = await guvenliOku("cari:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("cari:data");
        else if (okuma.supheli) supheliler.push("cari:data");
        else basariliOkuma++;
        c = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("cari:data"); }
      c = c.map((cari) => ({
        ...cari,
        hareketler: (cari.hareketler || []).map((h) => ({ ...h, fisNo: h.fisNo || "", defter: h.defter || "Genel" })),
        telefon: cari.telefon || "",
        vergiNo: cari.vergiNo || "",
        adres: cari.adres || "",
        notlar: cari.notlar || "",
      }));
      let sp = [];
      try {
        const okuma = await guvenliOku("siparis:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("siparis:data");
        else if (okuma.supheli) supheliler.push("siparis:data");
        else basariliOkuma++;
        sp = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("siparis:data"); }
      sp = sp.map((s2) => ({
        ...s2,
        kalemler: (s2.kalemler || []).map((k) => ({ ...k, karsilanan: k.karsilanan || 0 })),
        durum: s2.durum || "Bekliyor",
        teslimSayaci: s2.teslimSayaci || 0,
      }));
      let oy = [];
      try {
        const okuma = await guvenliOku("onaylar:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("onaylar:data");
        else if (okuma.supheli) supheliler.push("onaylar:data");
        else basariliOkuma++;
        oy = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("onaylar:data"); }
      let mh = { kasalar: [], bankalar: [], cekler: [] };
      try {
        const okuma = await guvenliOku("muhasebe:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("muhasebe:data");
        else if (okuma.supheli) supheliler.push("muhasebe:data");
        else basariliOkuma++;
        if (okuma.deger) mh = { kasalar: [], bankalar: [], cekler: [], ...JSON.parse(okuma.deger) };
      } catch (e) { okumaHatalari.push("muhasebe:data"); }

      let srez = [];
      try {
        const okuma = await guvenliOku("stokrez:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("stokrez:data");
        else if (okuma.supheli) supheliler.push("stokrez:data");
        else basariliOkuma++;
        srez = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("stokrez:data"); }

      let cp = [];
      if (maliYerelUygun) try {
        const okuma = await guvenliOku("cop:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("cop:data");
        else if (okuma.supheli) supheliler.push("cop:data");
        else basariliOkuma++;
        cp = okuma.deger ? JSON.parse(okuma.deger) : [];
      } catch (e) { okumaHatalari.push("cop:data"); }
      // Bir veya daha fazla anahtar okunamadıysa: ekranda gördüğün veri EKSİK demektir. Bu
      // durumda yazmayı tamamen kilitliyoruz — aksi halde ilk kayıtta eksik hâl diske yazılır ve
      // okunamayan kayıtlar kalıcı olarak yok olur.
      // Liste alınamadıysa (supheliler dolu): bazı anahtarlar okunup bazıları okunamıyorsa bu
      // GERÇEK bir sorundur — depolama çalışıyor ama o kayıtlara erişilemiyor. Hiçbiri
      // okunamıyorsa bu büyük olasılıkla YENİ KURULUM'dur ve kilitlemek yanlış olur.
      if (supheliler.length > 0 && basariliOkuma > 0) {
        supheliler.forEach((a) => okumaHatalari.push(a));
      }

      if (okumaHatalari.length > 0) {
        VERI_KILIDI.aktif = true;
        VERI_KILIDI_UYARI.bildir = () =>
          showToast("Kayıt yapılamadı — veriler eksik yüklendiği için kaydetme kapalı. Sayfayı yenileyin.");
        VERI_KILIDI.sebep = okumaHatalari.join(", ");
        setVeriKilidiSebep(okumaHatalari.join(", "));
      }
      yazmaGirisDurumuBildir(!!t.girisAktifMi);   // yazma kapısı (030): bulut yolu ile aynı — aşağıdaki göç yazmalarından önce
      // Yerel yüklemede de kimlik damgalaması yapılır — iki yolun davranışı ayrışmamalı.
      const yerelDamga = renkKimlikleriniDamgala(s, t.renkler || []);
      // ÖZEL KOD GÖÇÜ BURADA DA ÇALIŞMALI. Yalnızca bulut yoluna konsaydı, internetsiz açılan
      // bir cihazda eski biçim taşınmadan kalır ve kodlar ekranda hiç görünmezdi — tam olarak
      // yukarıdaki yorumun uyardığı ayrışma.
      // TABAN GÖÇTEN ÖNCE (v1.569.0, denetim): aşağıdaki göç yazmaları (özel kod, cari kodu) fark tabanı kurulmadan
      // kuyruğa giriyordu; araya `await` girince boş tabana karşı çalışıp BÜTÜN kayıtları "eklenen" sayıyor, yazma
      // düşünce tablonun tamamı bekleyen deftere giriyordu. Taban burada kurulur (aşağıdaki kurulum aynı değerle tekrar).
      tabloBaslangicTam("urunler", yerelDamga.urunler);
      tabloBaslangicTam("cariler", c);
      const yerelKodGoc = ozelKodGoc(t, yerelDamga.urunler, () => uid("oka"));
      if (yerelKodGoc.degisti) {
        t = yerelKodGoc.tanimlar;
        yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
        if (yerelKodGoc.degisenUrun > 0 && !fisKesYolu()) yazimiIzle(tabloYaz("stok:items", "urunler", yerelKodGoc.stok), "Stok kartları", yerelKodGoc.stok);
      }
      // ÇEK GÖRSELLERİ yerel yolda çek başına anahtarlardan toplanıyor.
      try {
        const cekler = ((mh && mh.cekler) || []);
        const gorseller = [];
        for (const cek of cekler) {
          const g = await cekGorselOku(cek.id);
          if (g && (g.on || g.arka)) gorseller.push({ id: cek.id, on: g.on || "", arka: g.arka || "" });
        }
        setCekGorselleri(gorseller);
      } catch (e) { console.error("Çek görselleri okunamadı:", e); }

      const yerelIkiz = fisKesYolu() ? { cariler: c, birlesen: 0 } : esIkizleriBirlestir(c);
      const yerelCariKod = cariKodlariAta(yerelIkiz.cariler, t);
      if (yerelCariKod.atanan > 0 || yerelIkiz.birlesen > 0) {
        if (yerelCariKod.atanan > 0) {
          t = yerelCariKod.tanimlar;
          yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", t, { tetikleyen: "açılış göçü" }), "Tanımlar", t);
        }
        yazimiIzle(tabloYaz("cari:data", "cariler", yerelCariKod.cariler), "Cari kartları", yerelCariKod.cariler);
      }
      setTanimlar(t);
      setStok(acilisGocuUygula(yerelKodGoc.stok, t));
      setUretim(u);
      setCariler(yerelCariKod.cariler);
      setSiparisler(sp);
      setOnaylar(oy);
      setMuhasebe(mh);
      setStokRezervasyonlari(Array.isArray(srez) ? srez : []);
      setCop(copuBuda(cp));
      try {
        const okumaMd = await guvenliOku("model:data", anahtarKumesi);
        if (okumaMd.deger) { try { setModeller(JSON.parse(okumaMd.deger)); } catch (e) { /* bozuksa boş */ } }
        const okumaFt = await guvenliOku("fatura:data", anahtarKumesi);
        if (okumaFt.deger) { try { setFaturalar(JSON.parse(okumaFt.deger)); } catch (e) { /* bozuksa boş */ } }
        const okumaTk = await guvenliOku("teklif:data", anahtarKumesi);
        if (okumaTk.deger && setTeklifler) { try { setTeklifler(JSON.parse(okumaTk.deger)); } catch (e) { /* bozuksa boş */ } }
        const okumaF = await guvenliOku("fisdefter:data", anahtarKumesi);
        if (okumaF.deger) { try { setFisDefteri(JSON.parse(okumaF.deger)); } catch (e) { /* bozuksa boş */ } }
        const okumaG = await guvenliOku("gorev:data", anahtarKumesi);
        if (okumaG.deger) { try { setGorevler(JSON.parse(okumaG.deger)); } catch (e) { /* bozuksa boş */ } }
        const okumaM = await guvenliOku("mesaj:data", anahtarKumesi);
        if (okumaM.deger) { try { setMesajlar(JSON.parse(okumaM.deger)); } catch (e) { /* bozuksa boş */ } }
        try { const oo = await guvenliOku("mesaj:okuma", anahtarKumesi); if (oo.deger) setMesajOkumalari(JSON.parse(oo.deger)); } catch (e) { /* */ }

        const okuma = await guvenliOku("koli:data", anahtarKumesi);
        if (okuma.hata) okumaHatalari.push("koli:data");
        else if (okuma.supheli) supheliler.push("koli:data");
        else basariliOkuma++;
        setKoliler(okuma.deger ? JSON.parse(okuma.deger) : []);
      } catch (e) { okumaHatalari.push("koli:data"); }

      // VERİ KATMANI BAŞLANGICI — diskten okunan hâl "bilinen son hâl" olarak işaretlenir.
      // Bu yapılmazsa ilk kayıtta her satır "yeni eklendi" görünür; Supabase'e geçildiğinde
      // bütün tablo gereksiz yere yeniden yazılırdı.
      tabloBaslangicTam("urunler", yerelDamga.urunler);
      tabloBaslangicTam("siparisler", sp);
      tabloBaslangicTam("uretim", u);
      tabloBaslangicTam("cariler", c);
      // İNTERNETSİZ AÇILIŞ (v1.556.0): taban yerel kopya; önceki oturumda buluta GİDEMEYEN kayıtlar
      // defterden tabandan düşülür ki internet gelince ilk yazmada gitsinler.
      // SIRA (v1.568.0, denetim): defter, tabanı KURULMUŞ tabloya uygulanmalı. Rezervasyon/onay/çöp tabanı defterden
      // SONRA kuruluyor ve defterin etkisini siliyordu — o tablolardan düşen yazma bir sonraki yazmada gitmiyor,
      // başarılı yazma da defteri temizlediği için kayıt kalıcı kayboluyordu.
      tabloBaslangicTam("stok_rezervasyonlari", Array.isArray(srez) ? srez : []);
      tabloBaslangicTam("onaylar", oy);
      tabloBaslangicTam("cop", cp);
      ["urunler", "siparisler", "uretim", "cariler", "stok_rezervasyonlari", "onaylar", "cop"].forEach((tb) => bekleyenKayitlariTabanaUygula(tb));
    } catch (e) {
      setStorageOk(false);
    } finally {
      setLoading(false);
    }
  })();
// Bulut ön girişinden sonra yeniden çalışır (bkz. yuklemeSayaci).
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [yuklemeSayaci]);
}
