// Reçete satırlarını hammadde+renk bazında gruplar; her grup içinde mamul bedeni <-> hammadde bedeni eşleşmesi listelenir.
// Reçete satırlarını sadece HAMMADDEYE göre gruplar (tek kart) — kart içinde tüm satırlar
// (farklı mamul renk/pozisyon/hammadde rengi olsa bile) düz bir liste olarak tutulur.
// Reçete satırlarını EKLEME İŞLEMİ bazında gruplar.
//
// Neden hammadde kimliği tek başına yetmiyor: aynı stok kalemi bir mamulde BİRDEN FAZLA amaçla
// kullanılabilir. "Deri Nubuk" hem yüz derisi hem astar olarak girilebilir; ikisinin miktarı,
// rengi ve prosesi farklıdır. Hepsini tek başlık altında toplamak bu ayrımı yok ediyor, farklı
// miktarları tek satıra sıkıştırıyor ve hangi eklemenin ne için yapıldığı anlaşılmaz hale geliyordu.
//
// Bu yüzden anahtar `eklemeId` içerir: her "Reçeteye Ekle" işlemi kendi grubunu oluşturur.
// GERİYE DÖNÜK UYUM: eklemeId'si olmayan eski satırlar, eskisi gibi hammadde+proses bazında
// gruplanır — mevcut reçeteler bozulmaz, sadece bundan sonraki eklemeler ayrışır.
// Kartın anahtarı TEK yerde (v1.744.487): kalıp sarfiyatı (158) parçayı bu anahtarla karta bağlar; ayrı bir kopya ekrandaki kartla
// ayrışırsa parça hiçbir satıra düşmezdi.
// Anahtar hammadde+prosesi DE içerir (v1.559.0): v1.558 şablonu 13 hammaddeye TEK eklemeId vermişti, hepsi
// ilk hammaddenin kartına sıkışıyordu. Normal eklemede bir eklemeId zaten tek hammadde+proses taşır.
function receteGrupAnahtari(r) {
  return r.eklemeId
    ? `e:${r.eklemeId}|${r.hammaddeUrunId}|${r.proses || ""}`
    : `h:${r.hammaddeUrunId}__${r.proses || ""}`;
}
function receteGrupla(recete) {
  const gruplar = [];
  const index = {};
  recete.forEach((r) => {
    const key = receteGrupAnahtari(r);
    if (!(key in index)) {
      index[key] = gruplar.length;
      gruplar.push({
        key,
        hammaddeAd: r.hammaddeAd,
        hammaddeUrunId: r.hammaddeUrunId,
        eklemeId: r.eklemeId || null,
        eklemeTarihi: r.eklemeTarihi || null,
        satirlar: [],
      });
    }
    gruplar[index[key]].satirlar.push(r);
  });
  return gruplar;
}

// Maliyet/yazdırma hesaplamaları için: hammadde+renk aynı olsa bile miktar farklıysa
// (yani ayrı bir ekleme/kullanım söz konusuysa) ayrı satır olarak tutar, hiçbiri kaybolmaz.
function receteMaliyetGrupla(recete) {
  const gruplar = [];
  const index = {};
  recete.forEach((r) => {
    // Ekleme kimliği de anahtarda (v1.639.0, denetim): aynı proseste aynı hammadde+renk+miktarlı iki AYRI kullanım
    // (Deri "Yüz" 2 desi + Deri "Astar" 2 desi) tek gruba çöküp maliyette bir kez sayılıyordu. Eski kayıtta (eklemeId yok) eski kural.
    const key = `${r.hammaddeUrunId}__${r.renk}__${r.miktar}__${r.eklemeId || ""}`;
    if (!(key in index)) {
      index[key] = gruplar.length;
      gruplar.push({ key, hammaddeAd: r.hammaddeAd, renk: r.renk, satirlar: [] });
    }
    gruplar[index[key]].satirlar.push(r);
  });
  return gruplar;
}

// Reçete satırlarını önce proses sırasına göre böler (proses tanımlanmış sırayla, ardından "Belirtilmemiş").
// Proseslerin sırası normalde Tanımlar'daki genel sıraya (p.sira) göre belirlenir. Ancak bazı
// istisnai ürünlerde bu genel sıra uygun olmayabilir — bu yüzden bir ürüne özel "sira override"
// (urunSiraOverride: {[prosesAdi]: özelSiraNo}) tanımlıysa, o proses için GENEL sıra yerine bu
// özel değer kullanılır. Böylece Tanımlar'daki genel sıralamaya dokunmadan, sadece bu ürünün
// reçetesinde belirli bir prosesi öne/geriye alabilirsiniz.
// HAMMADDESİZ PROSES (v1.593.0 — kullanıcı: "hammadde kullanmayan proses de ekleyebilelim"): `ekProsesler`
// (ürünün `receteEkProsesler` listesi) reçetede satırı olmasa da grup olarak çıkar (`bosMu`) — işçilik ücreti
// girilir, üretim adımı olur (080 uretimProsesAdimlari).
function receteProsesGrupla(recete, tanimlarProsesler, urunSiraOverride, ekProsesler) {
  const siraMap = {};
  (tanimlarProsesler || []).forEach((p) => { siraMap[p.ad] = p.sira ?? 0; });

  const gruplar = {};
  (recete || []).forEach((r) => {
    const key = r.proses || "Belirtilmemiş";
    if (!gruplar[key]) gruplar[key] = [];
    gruplar[key].push(r);
  });
  (ekProsesler || []).forEach((ad) => { if (ad && !gruplar[ad]) gruplar[ad] = []; });

  return Object.entries(gruplar)
    .map(([proses, satirlar]) => {
      const ozel = (urunSiraOverride || {})[proses];
      const genelSira = proses === "Belirtilmemiş" ? null : (siraMap[proses] ?? 999);
      return { proses, sira: ozel != null ? ozel : genelSira, ozelSiraMi: ozel != null, satirlar, bosMu: satirlar.length === 0 };
    })
    .sort((a, b) => {
      if (a.sira === null) return 1;
      if (b.sira === null) return -1;
      return a.sira - b.sira;
    });
}

// PROSES NUMARASI = REÇETEDEKİ YERİ (v1.744.304 — kullanıcı, 8 Aralık: "Proses bir olsun. Bir sonraki 2, 3, 4 diye gitsin …
// numaralar atlayarak gitmiş."). Kartta numara `sira + 1` idi: Tanımlar'daki genel sıra (ör. Kesim 0, Saya 1, Kalfa 4, Üste 6,
// Temizleme 7) bu üründe olmayan prosesleri de saydığı için 1, 2, 5, 7, 8 görünüyordu. Artık gösterilen numara grubun reçetedeki
// yeri (1, 2, 3 …); SIRALAMA aynı (`sira`), üretim adımları / maliyet / yazdırma etkilenmez.
// Numarayı elle yazınca (`yeniNo`, 1'den) proses o YERE taşınır. Yazılan değer TAM SAYI kalır: ara proses adımı asıl prosesin
// `sira + 0.5 + …` değerini alır (080), kesirli sıra (ör. 1,5) ara adımı sonraki prosesin arkasına itebilirdi. Yalnız değeri
// gerçekten değişen proseslere ürüne özel sıra (`receteProsesSirasiOverride`) yazılır — öbürleri Tanımlar'a bağlı kalır.
// Döner: yeni override nesnesi, değişiklik yoksa null. Saf.
function receteProsesYerineTasi(pgListesi, proses, yeniNo, mevcutOverride) {
  const numarali = (pgListesi || []).filter((pg) => pg.sira != null);
  const eskiYer = numarali.findIndex((pg) => pg.proses === proses);
  if (eskiYer < 0 || !(yeniNo >= 1)) return null;
  const hedefYer = Math.min(Math.floor(yeniNo), numarali.length) - 1;
  if (hedefYer === eskiYer) return null;
  const sirali = numarali.filter((pg) => pg.proses !== proses);
  sirali.splice(hedefYer, 0, numarali[eskiYer]);
  const yeni = { ...(mevcutOverride || {}) };
  let degisti = false;
  let onceki = null;
  sirali.forEach((pg) => {
    let deger;
    if (pg.proses === proses) {
      // Taşınan: öncekinin hemen arkası; en başa taşındıysa sonrakinin hemen önü.
      deger = onceki != null ? onceki + 1 : (sirali[1] ? Math.floor(sirali[1].sira) - 1 : 0);
    } else {
      deger = pg.sira;
    }
    if (onceki != null && !(deger > onceki)) deger = Math.floor(onceki) + 1;
    if (deger !== pg.sira) { yeni[pg.proses] = deger; degisti = true; }
    onceki = deger;
  });
  return degisti ? yeni : null;
}

// Aynı fişteki (veya fiş yoksa aynı gün/işlemdeki) hareketleri gruplar; renk+beden liste halinde gösterilir.
// Bir MAMUL ürünün renk/bedeni için: henüz teslim edilmemiş (karşılanmamış) satış siparişi kalemlerinin
// toplamı kadar "rezerve" (taahhüt edilmiş ama fiziksel stoktan düşülmemiş) miktarı hesaplar.
// Bir MAMUL ürünün renk/bedeni için: hâlâ karşılanmamış Satış siparişi kalemlerinden doğan rezerve
// miktarı, HANGİ siparişten (id + siparisNo) ne kadar geldiğini de ayrı ayrı listeleyerek döndürür.
function mamulRezerveHesapla(urunId, renk, beden, siparisler) {
  const detay = [];
  (siparisler || []).forEach((s) => {
    if (s.tip !== "Satış" || s.durum === "İptal") return;
    s.kalemler.forEach((k) => {
      if (k.urunId !== urunId || k.renk !== renk || k.beden !== beden) return;
      const kalan = k.miktar - (k.karsilanan || 0);
      // Bu kalem için bir Tedarik Planlaması (Satınalma/Üretim) varsa, bu rezervasyonun HANGİ açık
      // sipariş tarafından karşılanmak üzere planlandığını da gösteririz — böylece stoktaki rezerve
      // detayına bakan biri, bu miktarın zaten yolda olup olmadığını görebilir.
      if (kalan > 0) detay.push({ siparisId: s.id, siparisNo: s.siparisNo, miktar: kalan, planlama: k.planlama || null });
    });
  });
  const toplam = detay.reduce((s, d) => s + d.miktar, 0);
  return { toplam, detay };
}

// Bir HAMMADDE ürünün renk/bedeni için: henüz tamamlanmamış proses adımlarında tüketilecek olan
// (ama henüz gerçek stoktan düşülmemiş) miktarı, ilgili mamulün reçetesi üzerinden hesaplar.
// Bir HAMMADDE ürünün renk/bedeni için: personele "verilmiş" ama henüz "teslim alınmamış" proses
// adımlarında tüketilecek olan (ama henüz gerçek stoktan düşülmemiş) miktarı, HANGİ üretim
// siparişinden (id + siparisNo) ne kadar geldiğini de ayrı ayrı listeleyerek hesaplar.
function hammaddeRezerveHesapla(urunId, renk, beden, uretim, tumUrunler) {
  const norm = (s) => (s || "").toString().trim().toLocaleLowerCase("tr-TR");
  const detay = [];
  (uretim || []).forEach((o) => {
    if (!o.prosesIlerleme || o.stogaEklendiMi) return;
    const urun = (tumUrunler || []).find((p) => p.id === o.urunId);
    if (!urun || !urun.recete) return;
    const toplamAdet = (o.bedenMiktarlari || []).reduce((s, bm) => s + bm.miktar, 0);
    let buUretimIcin = 0;
    // Üretim siparişi oluşturulup planlandığı andan itibaren (personele "verilmesi" beklenmeden),
    // henüz tamamlanmamış TÜM proses adımlarının hammaddesi rezerve edilir. Eşleştirme, boşluk/
    // büyük-küçük harf farklarına karşı normalize edilerek yapılır — aksi halde ufak bir yazım
    // farkı (örn. kopyala-yapıştırdan gelen fazladan boşluk) rezerveyi sessizce sıfırlayabilirdi.
    o.prosesIlerleme
      .filter((p) => !p.tamamlandiMi)
      .forEach((p) => {
        // TESLİM ALINMIŞ KISIM DÜŞÜLÜR (v1.639.0, denetim): kısmi teslimde çıkışı yapılmış hammadde rezervede de sayılıyordu
        // (çift). Kutu rengi siparişten gelebilir — reçetedeki değil ETKİN renk (`ambalajRengiUygula`) eşleştirilir.
        const teslimAlinan = {};
        (p.atamalar || []).filter((a) => a.tamamlandiMi).forEach((a) => {
          Object.entries(a.bedenMiktarlari || {}).forEach(([b, m]) => { teslimAlinan[norm(b)] = (teslimAlinan[norm(b)] || 0) + (m || 0); });
        });
        const teslimToplam = Object.values(teslimAlinan).reduce((t, m) => t + m, 0);
        urun.recete
          .filter((r) =>
            !r.kullanilmaz &&   // "bu renkte kullanılmaz" (v1.744.102)
            !ambalajKutusuzSatirMi(r, o, tumUrunler) &&   // kutusuz emir (v1.744.104)
            norm(r.proses) === norm(p.proses) &&
            norm(r.mamulRenk) === norm(o.renk) &&
            r.hammaddeUrunId === urunId &&
            norm(ambalajRengiUygula(r, o, tumUrunler)) === norm(renk) &&
            norm(r.beden) === norm(beden)
          )
          .forEach((r) => {
            const bm = (o.bedenMiktarlari || []).find((x) => norm(x.beden) === norm(r.mamulBeden));
            const uretilenMiktar = r.mamulBeden === "Tüm Bedenler"
              ? Math.max(0, toplamAdet - teslimToplam)
              : (bm ? Math.max(0, bm.miktar - (teslimAlinan[norm(bm.beden)] || 0)) : 0);
            buUretimIcin += r.miktar * uretilenMiktar;
          });
      });
    if (buUretimIcin > 0) detay.push({ uretimId: o.id, siparisNo: o.siparisNo, miktar: buUretimIcin });
  });
  const toplam = detay.reduce((s, d) => s + d.miktar, 0);
  return { toplam, detay };
}

function hareketleriGrupla(hareketler) {
  const gruplar = [];
  const index = {};
  hareketler.forEach((h) => {
    const gun = h.tarih ? h.tarih.slice(0, 10) : "";
    const key = h.fisNo
      ? `fis__${h.fisNo}`
      : `${gun}__${h.kaynak}__${h.siparisNo || ""}__${h.cariId || ""}__${h.renk}`;
    if (!(key in index)) {
      index[key] = gruplar.length;
      gruplar.push({ key, tarih: h.tarih, kaynak: h.kaynak, cariId: h.cariId, siparisNo: h.siparisNo, fisNo: h.fisNo, hareketler: [] });
    }
    gruplar[index[key]].hareketler.push(h);
  });
  return gruplar;
}


// STOK HAREKETİ KAYNAĞININ EKRAN ETİKETİ.
//
// Kullanıcının altını çizdiği ayrım: SİPARİŞ ile FİŞ ayrı şeyler.
//   satış siparişi / alış siparişi → henüz olmamış, sözleşilmiş iş
//   satış fişi / alış fişi         → fiilen olmuş, stoğu ve cariyi hareket ettiren belge
//
// Stok hareketinin kaynağı kayıtta "Satınalma" yazıyor ve ekranda da öyle görünüyordu; oysa o
// satır bir ALIŞ FİŞİDİR. "Satınalma" kelimesi işi hâlâ sipariş aşamasındaymış gibi gösteriyordu.
//
// KAYITTAKİ DEĞER DEĞİŞTİRİLMEDİ, yalnızca ekran adı eşleniyor: `kaynak` alanı bütün geçmiş
// kayıtlarda ve süzgeç karşılaştırmalarında kullanılıyor; onu değiştirmek veri göçü gerektirirdi
// ve eski kayıtlar süzgeçlerin dışında kalırdı.
function kaynakEtiketi(kaynak, gruplar) {
  if (kaynak === "Üretim") return uretimKaynakEtiketi(gruplar);
  if (kaynak === "Satınalma") return "Alış Fişi";
  if (kaynak === "Satış") return "Satış Fişi";
  return kaynak;
}

// ÜRETİM KAYNAKLI HAREKETLERİN ETİKETİ — yöne göre.
//
// Aynı kaynak ("Üretim") iki farklı anlama geliyor:
//   mamulde  → üretim bitti, mal stoğa GİRDİ
//   hammaddede → malzeme üretime ÇIKTI
// Sabit "Üretimden Giriş" yazmak, hammadde kartlarında yanlış bir cümle kuruyordu.
// Kategoriye bakmak yerine hareketlerin İŞARETİNE bakılıyor: kategori yanlış girilmiş olabilir,
// hareketin işareti ise fiilen ne olduğunu söyler.
function uretimKaynakEtiketi(gruplar) {
  let giris = 0;
  let cikis = 0;
  (gruplar || []).forEach((g) => {
    if (g.kaynak !== "Üretim") return;
    (g.hareketler || []).forEach((h) => {
      if ((h.miktar || 0) > 0) giris += 1;
      else if ((h.miktar || 0) < 0) cikis += 1;
    });
  });
  if (giris > 0 && cikis === 0) return "Üretimden Giriş";
  if (cikis > 0 && giris === 0) return "Üretime Çıkış";
  return "Üretim";   // karışıksa yön iddia edilmiyor
}

// ================= GEÇMİŞ RENK EŞLEŞTİRMELERİ (26 Eylül, v1.480.0) =================
//
// Kullanıcı: "Reçete renk eşleştirmede geçmişte yapılan eşleştirmeleri hatırlama olsun; hangi renk
// ile hangi renk eşleşiyorsa sonraki eşleştirmelerde otomatik eşleştirsin ama kırmızı uyarı versin
// kontrol için. Müdahale edilmeden kaydedilenler olsun, değişecekse zaten değişecek."
//
// Kaynak: BÜTÜN ürünlerin reçete satırları — bir satır bir karar: "mamulün şu rengi (kombinasyonda o
// POZİSYONUN rengi) → hammaddenin şu rengi". Ayrı bir hafıza tablosu tutulmuyor: reçete zaten kararın
// kendisi; satır silinince/değişince hafıza da kendiliğinden güncel kalıyor.
//
// Öneri sırası (`gecmisRenkOnerisi`):
//   1. AYNI hammaddede bu mamul rengi için verilmiş EN SON karar (eklemeTarihi),
//   2. yoksa BAŞKA hammaddelerdeki en son karar — yalnız bu hammaddede o renk varsa.
// Ambalajda değişken satır atlanıyor (rengi yer tutucu, siparişte seçiliyor).
// Satırın eşleştiği mamul rengi: kombinasyon satırında ("2. Renk") o pozisyonun gerçek rengi, değilse
// mamul renginin kendisi — reçete formu da eşleştirmeyi bu adla yapıyor (`kombinasyonRengiCoz || mr`).
function receteSatirPozisyonRengi(r) {
  const poz = parseInt((String((r && r.aciklama) || "").match(/^(\d+)\. Renk$/) || [])[1] || "", 10);
  return (poz && kombinasyonRengiCoz(r.mamulRenk, poz)) || r.mamulRenk;
}
function gecmisRenkEslesmeleri(urunler) {
  const nrm = (s) => String(s || "").trim().toLocaleLowerCase("tr-TR");
  const harita = new Map();   // nrm(mamul pozisyon rengi) → [{ hammaddeId, renk, tarih }]
  (urunler || []).forEach((u) => (u.recete || []).forEach((r) => {
    if (!r || !r.hammaddeUrunId || !r.renk || r.ambalajDegisken) return;
    const anahtar = nrm(receteSatirPozisyonRengi(r));
    if (!anahtar) return;
    const liste = harita.get(anahtar) || [];
    liste.push({ hammaddeId: r.hammaddeUrunId, renk: r.renk, tarih: String(r.eklemeTarihi || ""), proses: nrm(r.proses) });
    harita.set(anahtar, liste);
  }));
  return harita;
}
// PROSES ÖNCELİĞİ (v1.691, kullanıcı: "geçmişten kontrolde prosesi dikkate al — yapıştırıcı kalfa prosesinde sarı,
// üste ve temizlemede beyaz olur"). Aynı hammadde farklı proseste farklı renkte kullanılabiliyor; `proses` verilirse
// önce AYNI hammadde + AYNI proses, sonra aynı hammadde (herhangi proses), sonra başka hammadde aranır.
function gecmisRenkOnerisi(harita, mamulPozisyonRengi, hammaddeId, hammaddeRenkleri, proses) {
  const nrm = (s) => String(s || "").trim().toLocaleLowerCase("tr-TR");
  const liste = (harita && harita.get(nrm(mamulPozisyonRengi))) || [];
  const var_ = (r) => (hammaddeRenkleri || []).find((x) => nrm(x) === nrm(r));
  const enSon = (l) => l.reduce((m, x) => (m == null || x.tarih > m.tarih ? x : m), null);
  const pr = nrm(proses);
  const ayniProses = pr ? enSon(liste.filter((x) => x.hammaddeId === hammaddeId && x.proses === pr && var_(x.renk))) : null;
  if (ayniProses) return var_(ayniProses.renk);
  const ayni = enSon(liste.filter((x) => x.hammaddeId === hammaddeId && var_(x.renk)));
  if (ayni) return var_(ayni.renk);
  const baska = enSon(liste.filter((x) => x.hammaddeId !== hammaddeId && var_(x.renk)));
  return baska ? var_(baska.renk) : "";
}

// ================= BEDEN / BOY EŞLEŞMESİ DEĞİŞTİR (v1.564.0) =================
//
// Kullanıcı: "Boyutlarda beden gibi olsun. Beden değiştikçe boyut da değişebilir." Bağcık gibi "Tüm Bedenler"
// satırında boy (120 cm) bütün numaralar için tekti; 36–38 için 120, 39–42 için 140 cm demek mümkün değildi.
// Bir mamul bedeni için farklı boy seçilince "Tüm Bedenler" satırı (her renk için) ürünün BEDENLERİNE açılır —
// seçilen bedende yeni boy, öbürlerinde eski boy; miktar, renk, açıklama aynen. Bütün bedenler aynı boya
// getirilince ("Hepsi") satır açılmaz, "Tüm Bedenler" satırının boyu değişir.
// `satirlar`: tek grubun satırları; `mamulBedenleri`: değişecek mamul bedenleri; `urunBedenleri`: ürünün
// bedenleri (sıralı). Döner: { silinecekIdler, yeniSatirlar (id'siz) } — `onReceteGrubuGuncelle` girdisi.
function receteBedenDegistir(satirlar, mamulBedenleri, yeniBeden, urunBedenleri, varyantlar) {
  const hedef = new Set(mamulBedenleri || []);
  const tum = (urunBedenleri || []).filter((b) => b && b !== "Tüm Bedenler");
  const hepsi = tum.length > 0 && tum.every((b) => hedef.has(b));
  const silinecekIdler = [];
  const yeniSatirlar = [];
  // Kullanıcının seçtiği boy artık "hatırlanan" değil: kırmızı işaret (`bedenGecmisten`) düşer.
  const temizle = ({ id: _id, bedenGecmisten: _bg, ...rest }) => rest;
  (satirlar || []).forEach((r) => {
    const rest = temizle(r);
    const mb = r.mamulBeden || "Tüm Bedenler";
    if (mb === "Tüm Bedenler") {
      if (hedef.has("Tüm Bedenler") || hepsi || tum.length === 0) {
        if (r.beden === yeniBeden && !r.bedenGecmisten) return;
        silinecekIdler.push(r.id); yeniSatirlar.push({ ...rest, beden: yeniBeden });
        return;
      }
      if (!tum.some((b) => hedef.has(b))) return;
      silinecekIdler.push(r.id);
      tum.forEach((b) => yeniSatirlar.push({ ...rest, mamulBeden: b, beden: hedef.has(b) ? yeniBeden : (r.beden || "Standart") }));
      return;
    }
    if (!hedef.has(mb) || (r.beden === yeniBeden && !r.bedenGecmisten)) return;
    silinecekIdler.push(r.id); yeniSatirlar.push({ ...rest, beden: yeniBeden });
  });
  // KARŞILIĞI OLMAYAN BEDENİ AÇ (v1.570.0): `varyantlar` verilirse, hedef mamul bedeni için satırı OLMAYAN renklerde
  // satır açılır — en yakın bedenin satırından kopya (miktar, renk, açıklama aynen), boy = seçilen. Şerit bu
  // bedeni turuncu "eşleştir…" kutusuyla gösteriyor; seçim burada satıra dönüşür.
  if (varyantlar) {
    const renkler = Array.from(new Set((satirlar || []).map((r) => r.mamulRenk)));
    renkler.forEach((mr) => {
      const renkSatirlari = (satirlar || []).filter((r) => r.mamulRenk === mr);
      if (renkSatirlari.some((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler")) return;
      const renkBedenleri = new Set(varyantlar.filter((v) => v.renk === mr).map((v) => v.beden).filter(Boolean)); // sirasiz-tamam (üyelik)
      hedef.forEach((mb) => {
        if (mb === "Tüm Bedenler" || !renkBedenleri.has(mb)) return;
        if (renkSatirlari.some((r) => r.mamulBeden === mb)) return;
        const kaynakBeden = enYakinBeden(renkSatirlari.map((r) => r.mamulBeden), mb);
        const kaynak = renkSatirlari.find((r) => r.mamulBeden === kaynakBeden);
        if (!kaynak) return;
        yeniSatirlar.push({ ...temizle(kaynak), mamulBeden: mb, beden: yeniBeden });
      });
    });
  }
  return { silinecekIdler, yeniSatirlar };
}

// Bir bedenin listedeki EN YAKIN karşılığı: sayısal bedenlerde fark en küçük olan (eşitlikte küçük olan),
// sayısal değilse beden sırasındaki komşu; o da yoksa listenin sonuncusu. Eksik bedene miktar/boy kopyalarken.
function enYakinBeden(bedenler, mb) {
  const liste = bedenSirala(Array.from(new Set((bedenler || []).filter(Boolean))));
  if (liste.length === 0) return null;
  const sayi = (x) => { const n = parseFloat(String(x).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const m = sayi(mb);
  if (m != null && liste.every((b) => sayi(b) != null)) {
    return liste.reduce((en, b) => (Math.abs(sayi(b) - m) < Math.abs(sayi(en) - m) ? b : en), liste[0]);
  }
  const sirali = bedenSirala(liste.concat([mb]));
  const i = sirali.indexOf(mb);
  return sirali[i - 1] != null && sirali[i - 1] !== mb ? sirali[i - 1] : (sirali[i + 1] != null ? sirali[i + 1] : liste[liste.length - 1]);
}

// Mamul bedeninin satırı eksik olan renkleri ve bedenleri bul (beden eşleşme şeridindeki turuncu kutular).
// "Tüm Bedenler" satırı olan renk eksiksiz sayılır. Döner: sıralı eksik mamul bedenleri.
function receteGrupEksikBedenleri(satirlar, varyantlar) {
  const eksik = new Set();
  const renkler = Array.from(new Set((satirlar || []).map((r) => r.mamulRenk)));
  renkler.forEach((mr) => {
    const renkSatirlari = (satirlar || []).filter((r) => r.mamulRenk === mr);
    if (renkSatirlari.some((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler")) return;
    const var_ = new Set(renkSatirlari.map((r) => r.mamulBeden)); // sirasiz-tamam (üyelik)
    (varyantlar || []).filter((v) => v.renk === mr && v.beden && v.beden !== "Standart").forEach((v) => { if (!var_.has(v.beden)) eksik.add(v.beden); });
  });
  return bedenSirala(Array.from(eksik));
}

// ================= GEÇMİŞTEN BOY / BEDEN EŞLEŞMESİ (v1.570.0) =================
//
// Kullanıcı: "boyutlarda beden gibi olsun" — renkteki "hatırla" kuralının boy karşılığı. Bütün reçetelerde bu
// hammaddeye bu MAMUL BEDENİ için verilmiş boy (taban 43 → taban 43, bağcık 43 → 140 cm). En son eklenen kazanır.
// "Tüm Bedenler" satırları kanıt sayılmaz (bedene özgü karar değil); kendisi hatırlanmış (`bedenGecmisten`),
// henüz onaylanmamış satır da sayılmaz — tahmin tahmini doğurmasın.
function gecmisBedenEslesmeleri(urunler) {
  const harita = new Map();   // `${hammaddeId}|${mamulBeden}` → [{ beden, tarih }]
  (urunler || []).forEach((u) => (u.recete || []).forEach((r) => {
    if (!r || !r.hammaddeUrunId || r.bedenGecmisten) return;
    const mb = r.mamulBeden;
    if (!mb || mb === "Tüm Bedenler" || !r.beden || r.beden === "Standart") return;
    const k = `${r.hammaddeUrunId}|${mb}`;
    const liste = harita.get(k) || [];
    liste.push({ beden: r.beden, tarih: String(r.eklemeTarihi || "") });
    harita.set(k, liste);
  }));
  return harita;
}
function gecmisBedenOnerisi(harita, hammaddeId, mamulBeden) {
  const liste = (harita && harita.get(`${hammaddeId}|${mamulBeden}`)) || [];
  const enSon = liste.reduce((m, x) => (m == null || x.tarih > m.tarih ? x : m), null);
  return enSon ? enSon.beden : "";
}

// Hammaddenin boy/beden seçenekleri: stok kartındaki bedenler + reçetelerde kullanılmış bedenler (kart yoksa
// ya da kartta açılmamışsa şerit boş kalmasın — renkteki `hammaddeRenkSecenekleri` ile aynı mantık).
function hammaddeBedenSecenekleri(hammaddeId, tumUrunler) {
  const h = (tumUrunler || []).find((u) => u.id === hammaddeId);
  const kart = h ? (h.variants || []).map((v) => v.beden).filter((b) => b && b !== "Standart") : [];  // sirasiz-tamam (aşağıda sıralanıyor)
  const recetede = [];
  (tumUrunler || []).forEach((u) => (u.recete || []).forEach((r) => {
    if (r && r.hammaddeUrunId === hammaddeId && r.beden && r.beden !== "Standart") recetede.push(r.beden);
  }));
  return bedenSirala(Array.from(new Set([...kart, ...recetede])));
}

// ================= HAMMADDE RENK SEÇENEKLERİ (v1.566.0) =================
//
// Kullanıcı: "Rengi olan bazı stoklar görünmüyor" — reçete kartındaki "eşleştir…" listesi yalnız hammaddenin stok
// kartındaki varyant renklerinden kuruluyordu; hammadde stokta bulunamayınca (kayıp/silinmiş kart) ya da kartında
// renk açılmamışsa liste BOŞ açılıyor, eşleştirme yapılamıyordu. Seçenekler: kartın renkleri + bu hammaddenin
// BÜTÜN reçetelerde kullanılmış renkleri (sıralı, boşlar atılır). Kartta olmayan renk seçilirse hücre zaten
// "(stokta yok)" diye görünür.
function hammaddeRenkSecenekleri(hammaddeId, tumUrunler) {
  const h = (tumUrunler || []).find((u) => u.id === hammaddeId);
  const kart = h ? (h.variants || []).map((v) => v.renk).filter(Boolean) : [];
  const recetede = [];
  (tumUrunler || []).forEach((u) => (u.recete || []).forEach((r) => { if (r && r.hammaddeUrunId === hammaddeId && r.renk) recetede.push(r.renk); }));
  const ekler = Array.from(new Set(recetede.filter((r) => !kart.includes(r)))).sort((a, b) => String(a).localeCompare(String(b), "tr"));
  return [...Array.from(new Set(kart)), ...ekler];
}

// ================= MALİYET İÇİN TEMSİLİ BEDEN (v1.568.0) =================
//
// Denetim bulgusu: çift başı maliyet (ürün kartı Maliyet sekmesi, Maliyet OK, fiyat listesi "Maliyet" kaynağı, maliyet
// yazdır) bir rengin BÜTÜN reçete satırlarını topluyordu. Bedene göre satırı olan malzemede (taban 36→0,10, 37→0,11…)
// miktarlar farklıysa her beden ayrı grup olup TOPLANIYOR, maliyet beden sayısı kadar katlanıyordu; eşitse tek gruba
// çöküyordu (doğru, şans eseri). Kural: "Tüm Bedenler" satırları + TEK bir temsili mamul bedeninin satırları
// (rengin bedenlerinin ortancası — çift başı ortalama maliyete en yakın). `finansMamulBirimDegeri` zaten beden
// beden hesaplıyor; bu yalnız tek sayı gösteren yerler için.
function maliyetTemsiliSatirlar(satirlar) {
  const liste = satirlar || [];
  const ozel = bedenSirala(Array.from(new Set(liste.map((r) => r.mamulBeden).filter((b) => b && b !== "Tüm Bedenler"))));
  if (ozel.length <= 1) return liste;
  const temsili = ozel[Math.floor((ozel.length - 1) / 2)];
  return liste.filter((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler" || r.mamulBeden === temsili);
}
