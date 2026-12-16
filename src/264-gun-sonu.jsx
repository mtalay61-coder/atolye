// ================= FİNANS › GÜN SONU RAPORU (v1.686.0) =================
//
// Kullanıcı: "Gün sonu raporu yapalım, her günün sonunda mail atsın ve indirilenler olsun. Gün içerisindeki
// hareketleri — alış, satış, kasa hareketleri, üretim hareketleri gibi — detaylı raporlasın; gün sonu cari bakiyeleri,
// eldeki çekler, kasada ve bankadaki paralar, stok miktarları vs."
//
// HESAP TEK YERDE (`gunSonuVerisi`, saf): ekran, PDF/yazdır, Excel ve e-posta aynı veriyi okur — biri ötekinden
// ayrışmasın. Kurallar ERP'nin geri kalanıyla aynı: cari bakiye `cariMutabakatBakiyesi` (263; tarih ≤ gün, deftere
// göre, para birimi başına), kasa/banka `defterKapsar` + tarih ≤ gün, stok = hareketlerin gün sonuna kadarki toplamı
// (hareketi olmayan ürün `variants`'tan — 012 `stokMiktarlariniHesapla` ile aynı istisna).
// ÇEKLER BUGÜNKÜ DURUMLA: çekin durum geçmişi tarih tarih tutulmuyor; geçmiş bir günün raporunda "portföy" şu anki
// portföydür (rapor bunu başlıkta yazar).
//
// OTOMATİK GÖNDERİM SUNUCUDA (v1.687.0 — kullanıcı: "sunucudan otomatik gönderilsin, uygulama açık olmasa da"):
// `supabase-gun-sonu-fonksiyonu.ts` (Edge Function `gun-sonu`), Supabase zamanlayıcısı (pg_cron, `gun-sonu.sql`) her 15
// dakikada çağırır. Ayarlar Tanımlar'da `firmaBilgileri.gunSonu` = { otomatik, saat, alicilar, defter }; fonksiyon
// İstanbul saatiyle saat geçmişse ve o günün raporu gönderilmemişse gönderir. Gönderim kaydı AYRI tabloda
// (`gun_sonu_gonderim`, gün birincil anahtar → aynı gün iki kez gitmez); Tanımlar'a yazılmaz, çünkü uygulama
// Tanımlar'ı bütün olarak yazıyor ve sunucunun işaretini ezerdi. FONKSİYON BU DOSYADAN ÜRETİLİR (`gun-sonu-sunucu.js`):
// hesap ve görünüm burada değişince sunucudaki de aynı kalsın — yalnız yeniden yapıştırılması gerekir. Bu yüzden
// `gunSonuVerisi`/`gunSonuHTML` ve kullandıkları SAF kalmalı (React/window/document yok; üretici denetler).

function gunSonuGun(t) { return String(t || "").slice(0, 10); }
// 7b-1 (17 Aralık, M7b1-fk): maskeli okumada tutarı GİZLİ kayıt (cari / kasa hareketi, çek, alış fiyatı) bu raporda NaN taşır.
// `Number(t) || 0` ve `stokYuvarla` NaN'ı 0 yapardı → yanlış ama inandırıcı toplam. Yalnız sayı türünde NaN gizli sayılır (ham veride
// NaN olamaz — JSON'da yok); gizli değer metinde "gizli", Excel'de "gizli" hücresi olur. Gizli kayıt yoksa yol aynen.
function gunSonuGizliMi(t) { return typeof t === "number" && Number.isNaN(t); }
function gunSonuYuv(t) { return gunSonuGizliMi(t) ? NaN : stokYuvarla(t); }
function gunSonuPara(t, pb) {
  if (gunSonuGizliMi(t)) return GIZLI_HUCRE;
  return `${(Number(t) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb || ""}`.trim();
}
function gunSonuPBToplam(liste, tutarAl, pbAl) {
  const m = {};
  // 7b-1: kapsamdaki tek bir gizli tutar o para biriminin toplamını gizler (240 S-2) — atlanmaz, 0 sayılmaz.
  liste.forEach((x) => { const pb = pbAl(x) || "TRY"; const t = tutarAl(x); m[pb] = gunSonuGizliMi(t) || gunSonuGizliMi(m[pb]) ? NaN : stokYuvarla((m[pb] || 0) + (Number(t) || 0)); });
  return m;
}
// 7b-1: Excel hücresi — gizli sayı "gizli" metni (NaN Excel'e sayı diye yazılmaz).
function gunSonuExcelHucre(t) { return gunSonuGizliMi(t) ? GIZLI_HUCRE : t; }

// ALIŞ FİYATI: ürünün gün sonuna kadarki EN SON alış fişi fiyatı (renk/beden ayırmadan; kalemin kendi birimi — çevrildiyse
// ham fiyat, 077 `alisDizini` ile aynı okuma); alış fişi yoksa kart alış fiyatı (`alisFiyati` + `alisPbKodu`).
// ÜRÜN KİMLİĞİYLE (v1.744.83, 074): anahtar ürün kimliği (satırdaki `urunId` ya da stok satırıyla ortak hareket kimliği). Eskiden ürün
// adıyla — kart adı değişince stok tutarı kart fiyatına düşüyor, aynı adlı iki kart aynı fiyatı alıyordu. Kimliksiz eski satır bağlanmaz.
function gunSonuSonAlislar(cariler, gun, stok) {
  const onEk = `${fisOnEki("Alış")}-`;
  const m = new Map();
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h || !h.fisNo || !String(h.fisNo).startsWith(onEk) || gunSonuGun(h.tarih) > gun) return;
    const ad = hareketUrunKimligi(h, stok);
    const cevrildi = h.hamBirimFiyat != null && h.kalemParaBirimi;
    // 7b-1 (17 Aralık, M7b1-fk): birim fiyatı gizli alış "en son alış" adayıdır (atlanırsa bir önceki görünen fiyat son alış sanılırdı);
    // fiyatı NaN, stok tutarı da gizli olur.
    const fiyatGizli = !cevrildi && (hareketEkAlanGizliMi(h, "birimFiyat") || hareketEkAlanGizliMi(h, "hamBirimFiyat"));
    const fiyat = fiyatGizli ? NaN : Number(cevrildi ? h.hamBirimFiyat : h.birimFiyat);
    if (!ad || (!fiyatGizli && !(fiyat > 0))) return;
    const anahtar = `${gunSonuGun(h.tarih)}${h.zaman || ""}`;
    const onceki = m.get(ad);
    if (!onceki || anahtar > onceki.anahtar) m.set(ad, { anahtar, fiyat, pb: cevrildi ? h.kalemParaBirimi : (h.paraBirimi || "TRY"), kaynak: `son alış ${tarihYaz(gunSonuGun(h.tarih))}` });
  }));
  return m;
}
function gunSonuAlisFiyati(urun, gun, sonAlislar) {
  const son = urun.id ? sonAlislar.get(String(urun.id)) : null;
  if (son) return son;
  // 7b-1: kart alış fiyatı gizli (7-0b-1 maskeli ürün okuması) → "fiyat yok" değil, gizli fiyat.
  if ((urun.alisFiyati === undefined || urun.alisFiyati === null) && ["alis_fiyati", "alisFiyati", "ek.alisFiyati"].some((a) => gizliAlanKumesi(urun).has(a))) {
    return { fiyat: NaN, pb: alisPbKodu(urun), kaynak: "kart" };
  }
  const f = Number(urun.alisFiyati) || 0;
  return f > 0 ? { fiyat: f, pb: alisPbKodu(urun), kaynak: "kart" } : null;
}

function gunSonuVerisi({ gun, defter = "Tümü", cariler, muhasebe, stok, uretim }) {
  const cariAd = {}; (cariler || []).forEach((c) => { cariAd[c.id] = c.unvan; });
  const urunAd = {}; (stok || []).forEach((p) => { urunAd[p.id] = p.ad; });
  const defterUyar = (d) => defter === "Tümü" || defterKapsar(d, defter);

  // ---- 1) ALIŞ / SATIŞ FİŞLERİ: ürünlü cari hareketleri fiş numarasıyla gruplanır (fiş kalem kalem yazılıyor) ----
  const fisMap = new Map();
  const cariHareketleri = [];
  (cariler || []).forEach((c) => {
    cariDefterHareketleri(c.hareketler || [], defter === "Tümü" ? "Tümü" : defter)
      .filter((h) => gunSonuGun(h.tarih) === gun)
      .forEach((h) => {
        if (h.urunAd && h.fisNo) {
          const a = `${c.id}|${h.fisNo}`;
          if (!fisMap.has(a)) fisMap.set(a, { fisNo: h.fisNo, cari: c.unvan, cariTip: c.tip || "", tur: h.yon === "Borç" ? "Satış" : "Alış", kalemler: [], toplam: {}, defter: h.defter || "Genel" });
          const f = fisMap.get(a);
          // GÜNCEL AD KİMLİKTEN (v1.744.83, 074): kalem adı cari satırına işlem anında kopyalanmıştı; kart adı değişince rapor eski adı
          // gösteriyordu. Kimlik (satırdaki `urunId` ya da stok satırıyla ortak hareket kimliği) çözülürse kartın bugünkü adı; çözülmezse
          // satırdaki ad. İşlem anındaki ad `islemAdi`nda korunur (kayıt değiştirilmez).
          const ua = hareketUrunAdi(h, stok);
          // ÜRÜN BAĞI DOĞRULANAMADI (v1.744.90): kimlik çözülemediyse (satırda urunId yok, aynı kimlikli stok satırı yok) ürün TAHMİN
          // EDİLMEZ; görünen ad işlem anındaki ad + işaret, satır kendi hareket kimliğiyle ayrı tutulur (`gunSonuMatris`).
          // 7b-1 (17 Aralık, M7b1-fk): gizli tutar / birim fiyat NaN (0 değil); fişin o para birimindeki toplamı da gizli.
          const tutarGizli = cariTutarGizliMi(h);
          f.kalemler.push({ urun: ua.urunId ? ua.ad : `${ua.ad} (ürün bağı doğrulanamadı)`, islemAdi: ua.islemAdi, urunId: ua.urunId, hareketId: h.id != null ? String(h.id) : null, urunBagiDogrulanamadi: !ua.urunId, renk: h.renk || "", beden: h.beden || "", miktar: h.miktar || 0, birim: h.birim || "", birimFiyat: hareketEkAlanGizliMi(h, "birimFiyat") ? NaN : (h.birimFiyat || 0), tutar: tutarGizli ? NaN : (h.tutar || 0), pb: h.paraBirimi || "TRY" });
          const pb = h.paraBirimi || "TRY";
          f.toplam[pb] = tutarGizli || gunSonuGizliMi(f.toplam[pb]) ? NaN : stokYuvarla((f.toplam[pb] || 0) + (h.tutar || 0));
        } else {
          // 7b-1: gizli tutar NaN, gizli açıklama "gizli" (boş açıklama sanılmasın).
          cariHareketleri.push({ cari: c.unvan, tip: h.islemTipi || (h.yon === "Borç" ? "Borç" : "Alacak"), yon: h.yon, aciklama: alanGizliMi(h, "aciklama") ? GIZLI_HUCRE : (h.aciklama || ""), fisNo: h.fisNo || "", tutar: cariTutarGizliMi(h) ? NaN : (h.tutar || 0), pb: h.paraBirimi || "TRY", defter: h.defter || "Genel" });
        }
      });
  });
  const fisler = [...fisMap.values()].sort((a, b) => a.tur.localeCompare(b.tur) || a.fisNo.localeCompare(b.fisNo));

  // ---- 2) KASA / BANKA: günün hareketleri + gün sonu bakiyesi ----
  const hesaplar = [
    ...((muhasebe && muhasebe.kasalar) || []).map((h) => ({ ...h, tur: "Kasa" })),
    ...((muhasebe && muhasebe.bankalar) || []).map((h) => ({ ...h, tur: "Banka" })),
  ];
  const kasaHareketleri = [];
  const hesapBakiyeleri = hesaplar.map((h) => {
    const pb = h.paraBirimi || "TRY";
    let bakiye = 0, giris = 0, cikis = 0;
    (h.hareketler || []).filter((x) => defterUyar(x.defter)).forEach((x) => {
      const g = gunSonuGun(x.tarih);
      if (g > gun) return;
      // 7b-1 (17 Aralık, M7b1-fk): maskeli kasa / banka hareketinin tutarı NaN → gün sonu bakiyesi ve günün giriş / çıkışı gizli.
      const t = alanGizliMi(x, "tutar") ? NaN : (Number(x.tutar) || 0);
      bakiye += x.yon === "Giriş" ? t : -t;
      if (g === gun) {
        if (x.yon === "Giriş") giris += t; else cikis += t;
        kasaHareketleri.push({ hesap: `${h.tur}: ${h.ad}`, yon: x.yon, tutar: t, pb, karsi: x.cariId ? (cariAd[x.cariId] || "") : (x.giderKartAd || (x.virmanMi ? "virman" : "")), aciklama: alanGizliMi(x, "aciklama") ? GIZLI_HUCRE : (x.aciklama || ""), fisNo: x.fisNo || "" });
      }
    });
    return { hesap: `${h.tur}: ${h.ad}`, tur: h.tur, pb, giris: gunSonuYuv(giris), cikis: gunSonuYuv(cikis), bakiye: gunSonuYuv(bakiye) };
  });

  // ---- 3) STOK: günün hareketleri (üretim ayrı başlıkta) + gün sonu miktarları ----
  const stokHareketleri = [];
  const uretimHareketleri = [];
  const sonAlislar = gunSonuSonAlislar(cariler, gun, stok);
  const stokMiktarlari = [];
  (stok || []).forEach((p) => {
    if (!p || p.kategori === "Hizmet") return;
    const hareketler = p.hareketler || [];
    hareketler.filter((x) => gunSonuGun(x.tarih) === gun).forEach((x) => {
      // `urunId` (v1.744.89): bölümler (HTML / e-posta, Excel, ekran) satırları ÜRÜN KİMLİĞİYLE gruplar (`gunSonuMatris`); `urun` görünen addır.
      const satir = { urun: p.ad, urunId: p.id, kategori: p.kategori || "", renk: x.renk || "", beden: x.beden || "", miktar: x.miktar || 0, birim: p.birim || "", kaynak: x.kaynak || "", fisNo: x.fisNo || "", cari: x.cariId ? (cariAd[x.cariId] || "") : "", siparisNo: x.siparisNo || "" };
      (x.kaynak === "Üretim" ? uretimHareketleri : stokHareketleri).push(satir);
    });
    // ÜRÜN BAŞINA TEK SATIR (v1.687.0 — kullanıcı: "stok miktarları detaysız olsun; stok miktarı, alış fiyatı ve stok
    // tutarı yeterli, renk beden gerek yok"). Miktar = renk/beden toplamı.
    const miktar = stokYuvarla(hareketler.length
      ? hareketler.filter((x) => gunSonuGun(x.tarih) <= gun).reduce((t, x) => t + (Number(x.miktar) || 0), 0)
      : (p.variants || []).reduce((t, v) => t + (Number(v.miktar) || 0), 0));
    if (!miktar) return;
    const fiyat = gunSonuAlisFiyati(p, gun, sonAlislar);
    stokMiktarlari.push({ urun: p.ad, urunId: p.id, kategori: p.kategori || "", miktar, birim: p.birim || "",
      fiyat: fiyat ? fiyat.fiyat : null, pb: fiyat ? fiyat.pb : "", kaynak: fiyat ? fiyat.kaynak : "",
      tutar: fiyat ? gunSonuYuv(miktar * fiyat.fiyat) : null });   // 7b-1: gizli fiyat → gizli tutar
  });
  stokMiktarlari.sort((a, b) => a.kategori.localeCompare(b.kategori, "tr") || a.urun.localeCompare(b.urun, "tr") || String(a.urunId).localeCompare(String(b.urunId)));   // aynı adlı kartlar: sıra kararlı

  // ---- 4) ÜRETİM AŞAMALARI: o gün verilen / tamamlanan proses atamaları ----
  // Model adı ÜRÜN KİMLİĞİNDEN güncel ad (v1.744.89); üretim kaydındaki `model` (oluşturulduğu andaki ad kopyası) yalnız kart bulunamazsa.
  const uretimAsamalari = [];
  (uretim || []).forEach((u) => (u.prosesIlerleme || []).forEach((pr) => (pr.atamalar || []).forEach((at) => {
    const kim = cariAd[at.personelId] || "";
    if (gunSonuGun(at.verilmeTarihi) === gun) uretimAsamalari.push({ siparisNo: u.takipKodu || u.siparisNo || "", model: urunAd[u.urunId] || u.model || "", renk: u.renk || "", proses: pr.proses, olay: "Verildi", personel: kim, miktar: at.miktar || 0 });
    if (at.tamamlandiMi && gunSonuGun(at.tamamlanmaTarihi) === gun) uretimAsamalari.push({ siparisNo: u.takipKodu || u.siparisNo || "", model: urunAd[u.urunId] || u.model || "", renk: u.renk || "", proses: pr.proses, olay: "Tamamlandı", personel: kim, miktar: at.miktar || 0 });
  })));

  // ---- 5) CARİ BAKİYELERİ ve ÇEKLER ----
  const bakiyeDefter = defter === "Tümü" ? "Genel" : defter;
  const cariBakiyeListesi = (cariler || [])
    .map((c) => ({ cari: c.unvan, tip: c.tip || "", bakiye: cariMutabakatBakiyesi(c, gun, bakiyeDefter) }))
    // 7b-1 (17 Aralık, M7b1-fk): gizli bakiye (263 → 200 `gizliBakiye`) sayılan anahtar taşımaz; listeden düşmesin.
    .filter((x) => Object.keys(x.bakiye).length > 0 || bakiyeGizliMi(x.bakiye))
    .sort((a, b) => a.tip.localeCompare(b.tip, "tr") || a.cari.localeCompare(b.cari, "tr"));
  const cekler = ((muhasebe && muhasebe.cekler) || [])
    .filter((c) => (c.durum || "Portföyde") === "Portföyde" && defterUyar(c.defter))
    // 7b-1: maskeli çekin tutarı NaN (portföy toplamı gizli olur).
    .map((c) => ({ cekNo: c.cekNo || "", banka: c.banka || "", cari: cariAd[c.cariId] || "", vade: c.vadeTarihi || "", tutar: alanGizliMi(c, "tutar") ? NaN : (Number(c.tutar) || 0), pb: c.paraBirimi || "TRY" }))
    .sort((a, b) => String(a.vade).localeCompare(String(b.vade)));

  return {
    gun, defter, bakiyeDefter,
    fisler, cariHareketleri, kasaHareketleri, hesapBakiyeleri, stokHareketleri, uretimHareketleri, uretimAsamalari,
    stokMiktarlari, cariBakiyeListesi, cekler,
    ozet: {
      satis: gunSonuPBToplam(fisler.filter((f) => f.tur === "Satış").flatMap((f) => Object.entries(f.toplam)), (x) => x[1], (x) => x[0]),
      alis: gunSonuPBToplam(fisler.filter((f) => f.tur === "Alış").flatMap((f) => Object.entries(f.toplam)), (x) => x[1], (x) => x[0]),
      kasaGiris: gunSonuPBToplam(kasaHareketleri.filter((x) => x.yon === "Giriş"), (x) => x.tutar, (x) => x.pb),
      kasaCikis: gunSonuPBToplam(kasaHareketleri.filter((x) => x.yon !== "Giriş"), (x) => x.tutar, (x) => x.pb),
      kasaBakiye: gunSonuPBToplam(hesapBakiyeleri, (x) => x.bakiye, (x) => x.pb),
      cekToplam: gunSonuPBToplam(cekler, (x) => x.tutar, (x) => x.pb),
      stokTutar: gunSonuPBToplam(stokMiktarlari.filter((x) => x.tutar != null), (x) => x.tutar, (x) => x.pb),
      uretimGiris: stokYuvarla(uretimHareketleri.filter((x) => x.miktar > 0).reduce((t, x) => t + x.miktar, 0)),
    },
  };
}

const gunSonuPBMetni = (m) => (Object.keys(m || {}).length ? Object.entries(m).map(([pb, t]) => gunSonuPara(t, pb)).join(" · ") : "—");

// PDF / yazdır / e-posta gövdesi. Tablolar sade (PDF_CIKTI_STILI ile çizilir).
// BÖLÜMLER (v1.688.4): her bölüm { baslik, kolonlar: [[ad, sağaYaslı]], satirlar: [[hücre…]] } — e-posta/PDF (gunSonuHTML)
// ve ekran (GunSonuListe: süzgeç, kaydırma, çerçeve — kullanıcı: "her liste rapor mantığında olsun") AYNI listeden çizer.
// BEDEN MATRİSİ (v1.744.5 — kullanıcı, 3 Kasım: "matris şeklinde düzenler misin"; proje kuralı: düz ürün·beden listesi yerine
// matris). Satırlar `anahtar` alanlarına göre gruplanır (ürün + renk + fiş…); bedenler SÜTUN olur, sonda toplam. Bölümün bütün
// satırlarındaki bedenlerin birleşimi kullanılır (sayısal bedenler sayı sırasıyla, sonra XS…XL, sonra ötekiler); bedensiz satırın
// miktarı en sondaki "—" sütununa düşer. Saf. Döner: { bedenler, gruplar: [{ alanlar, hucre: { beden: miktar }, toplam, birim, tutar: { pb: t } }] }.
const GUN_SONU_HARF_BEDEN = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3XL", "4XL", "5XL"];
function gunSonuBedenSirala(liste) {
  // Sıra: sayısal bedenler (sayı sırası) → harfli bedenler (XS…XL) → ötekiler (alfabetik) → bedensiz "—" en sonda.
  const sinif = (x) => (x === "—" ? 3 : !isNaN(parseFloat(x)) ? 0 : GUN_SONU_HARF_BEDEN.includes(String(x).toUpperCase()) ? 1 : 2);
  return [...liste].sort((a, b) => {
    const sa = sinif(a), sb = sinif(b);
    if (sa !== sb) return sa - sb;
    if (sa === 0) return parseFloat(a) - parseFloat(b) || String(a).localeCompare(String(b), "tr");
    if (sa === 1) return GUN_SONU_HARF_BEDEN.indexOf(String(a).toUpperCase()) - GUN_SONU_HARF_BEDEN.indexOf(String(b).toUpperCase());
    return String(a).localeCompare(String(b), "tr");
  });
}
// GRUPLAMA ÜRÜN KİMLİĞİYLE (v1.744.89 — kullanıcı: "Gün sonunun HTML / e-posta ve Excel gruplamalarında ürün adını kimlik yerine kullanmayı
// kaldır. Görünen ad güncel ad olsun, gruplama ürün kimliğiyle yapılsın."). `anahtar(x)` yalnız GÖRÜNEN alanları verir (ad dahil); grubun
// anahtarı satırın `urunId`si + bu alanlardır. Eskiden anahtar yalnız görünen alanlardı: aynı adlı iki AYRI kart tek satırda toplanıyordu.
// Ad güncel karttan geldiği için (fiş kalemi 074 `hareketUrunAdi`, stok / üretim satırı kartın kendisi) yeniden adlandırma grupları bölmez.
// KİMLİĞİ ÇÖZÜLEMEYEN satır (v1.744.90 — kullanıcı: "kimliği çözülemeyen aynı adlı satırlar hâlâ birleşiyor. Bu satırlara ürün tahmin etme;
// ortak hareket / satır kimliğiyle ayrı tut, o da yoksa her kaynak satırı ayrı bırak."): anahtar satırın KENDİ hareket kimliği (stok satırıyla
// ortak kimlik), o da yoksa listedeki sırası — aynı adlı iki kimliksiz satır birleşmez, kimlikli bir karta da katılmaz. 1.744.89'da anahtar
// [null, görünen alanlar] olduğu için aynı adlı kimliksiz satırlar tek satırda toplanıyordu.
// HTML / e-posta (`gunSonuBolumleri` → `gunSonuHTML`, sunucu fonksiyonu dahil), ekran ve Excel (`gunSonuExcel`) hep buradan geçer.
function gunSonuMatris(liste, anahtar) {
  const m = new Map();
  const bedenler = new Set();
  (liste || []).forEach((x, sira) => {
    const alanlar = anahtar(x);
    // Kaynak satırına göre ayırma YALNIZ ürün bağı doğrulanamayan satırda (`urunBagiDogrulanamadi` — fiş kalemi, 264 gunSonuVerisi). Stok ve
    // üretim satırları kartın içinden gelir, hep `urunId` taşır. Ürün bilgisi taşımayan genel satır (matrisin kendi kullanımı / eski çağıran)
    // eskisi gibi görünen alanlarla toplanır — aynı ürün satırının bedenleri bir satırda sütun olur.
    const bag = x && x.urunId != null ? `urun:${x.urunId}`
      : x && x.urunBagiDogrulanamadi ? (x.hareketId != null ? `satir:${x.hareketId}` : `kaynak:${sira}`) : null;
    const k = JSON.stringify([bag, alanlar]);
    if (!m.has(k)) m.set(k, { alanlar, hucre: {}, toplam: 0, birim: x.birim || "", tutar: {} });
    const g = m.get(k);
    const beden = String(x.beden || "") || "—";
    bedenler.add(beden);
    g.hucre[beden] = stokYuvarla((g.hucre[beden] || 0) + (Number(x.miktar) || 0));
    g.toplam = stokYuvarla(g.toplam + (Number(x.miktar) || 0));
    // 7b-1: gizli kalem tutarı grubun o birimdeki tutarını gizler.
    if (x.tutar != null) { const pb = x.pb || "TRY"; g.tutar[pb] = gunSonuGizliMi(x.tutar) || gunSonuGizliMi(g.tutar[pb]) ? NaN : stokYuvarla((g.tutar[pb] || 0) + (Number(x.tutar) || 0)); }
  });
  return { bedenler: gunSonuBedenSirala([...bedenler]), gruplar: [...m.values()] };
}
// Matris bölümünün kolonları ve satırları: önce `basKolonlar` (alanlar), sonra bedenler (sağa yaslı), sonra Toplam (+ `sonKolonlar`).
function gunSonuMatrisBolumu(mx, basKolonlar, sonKolonlar = [], sonHucreler = () => []) {
  const say = (n) => (n ? Number(n).toLocaleString("tr-TR") : "");
  const kolonlar = [...basKolonlar, ...mx.bedenler.map((bd) => [bd, 1]), ["Toplam", 1], ...sonKolonlar];
  const satirlar = mx.gruplar.map((g) => [...g.alanlar, ...mx.bedenler.map((bd) => say(g.hucre[bd])),
    `${Number(g.toplam).toLocaleString("tr-TR")} ${g.birim}`.trim(), ...sonHucreler(g)]);
  return { kolonlar, satirlar };
}
function gunSonuBolumleri(v) {
  const sonuc = [];
  const b = (baslik, kolonlar, satirlar) => sonuc.push({ baslik, kolonlar, satirlar });
  const bm = (baslik, x) => b(baslik, x.kolonlar, x.satirlar);
  bm("Alış / Satış fişleri", gunSonuMatrisBolumu(
    gunSonuMatris(v.fisler.flatMap((f) => f.kalemler.map((k) => ({ ...k, f }))), (k) => [k.f.tur, k.f.fisNo, k.f.cari, k.urun, k.renk]),
    [["Tür"], ["Fiş No"], ["Cari"], ["Ürün"], ["Renk"]], [["Tutar", 1]], (g) => [gunSonuPBMetni(g.tutar)]));
  b("Tahsilat / ödeme ve diğer cari hareketleri", [["Cari"], ["İşlem"], ["Açıklama"], ["Borç", 1], ["Alacak", 1]],
    v.cariHareketleri.map((x) => [x.cari, x.tip, x.aciklama, x.yon === "Borç" ? gunSonuPara(x.tutar, x.pb) : "", x.yon !== "Borç" ? gunSonuPara(x.tutar, x.pb) : ""]));
  b("Kasa / banka hareketleri", [["Hesap"], ["Karşı taraf"], ["Açıklama"], ["Giriş", 1], ["Çıkış", 1]],
    v.kasaHareketleri.map((x) => [x.hesap, x.karsi, x.aciklama, x.yon === "Giriş" ? gunSonuPara(x.tutar, x.pb) : "", x.yon !== "Giriş" ? gunSonuPara(x.tutar, x.pb) : ""]));
  bm("Üretim — stok hareketleri", gunSonuMatrisBolumu(gunSonuMatris(v.uretimHareketleri, (x) => [x.urun, x.renk, x.siparisNo, x.fisNo]),
    [["Ürün"], ["Renk"], ["Sipariş"], ["Fiş"]]));
  b("Üretim — proses atamaları", [["Sipariş"], ["Model"], ["Proses"], ["Olay"], ["Personel"], ["Miktar", 1]],
    v.uretimAsamalari.map((x) => [x.siparisNo, `${x.model} ${x.renk}`.trim(), x.proses, x.olay, x.personel, x.miktar.toLocaleString("tr-TR")]));
  bm("Diğer stok hareketleri", gunSonuMatrisBolumu(gunSonuMatris(v.stokHareketleri, (x) => [x.urun, x.renk, x.kaynak, x.cari, x.fisNo]),
    [["Ürün"], ["Renk"], ["Kaynak"], ["Cari"], ["Fiş"]]));
  b("Kasa ve banka bakiyeleri (gün sonu)", [["Hesap"], ["Giriş", 1], ["Çıkış", 1], ["Bakiye", 1]],
    v.hesapBakiyeleri.map((x) => [x.hesap, gunSonuPara(x.giris, x.pb), gunSonuPara(x.cikis, x.pb), gunSonuPara(x.bakiye, x.pb)]));
  b("Portföydeki çekler (bugünkü durum)", [["Vade"], ["Çek No"], ["Banka"], ["Cari"], ["Tutar", 1]],
    v.cekler.map((x) => [x.vade ? tarihYaz(x.vade) : "", x.cekNo, x.banka, x.cari, gunSonuPara(x.tutar, x.pb)]));
  b(`Cari bakiyeleri (gün sonu, ${v.bakiyeDefter} defter)`, [["Cari"], ["Tip"], ["Bakiye (+ bize borçlu / − bizden alacaklı)", 1]],
    v.cariBakiyeListesi.map((x) => [x.cari, x.tip, bakiyeMetni(x.bakiye)]));
  b("Stok (gün sonu)", [["Kategori"], ["Ürün"], ["Miktar", 1], ["Alış fiyatı", 1], ["Stok tutarı", 1]],
    v.stokMiktarlari.map((x) => [x.kategori, x.urun, `${x.miktar.toLocaleString("tr-TR")} ${x.birim}`,
      x.fiyat != null ? `${gunSonuPara(x.fiyat, x.pb)} (${x.kaynak})` : "fiyat yok", x.tutar != null ? gunSonuPara(x.tutar, x.pb) : ""]));
  return sonuc;
}

// FİŞ DEFTERİ GECE DENETİMİ (v1.741.0, stok-v2/fis-gece-denetimi.sql — FIS-DEFTERI-PLAN § 6): sunucu fonksiyonu raporu kurarken
// `fis_gece_denetimi()` sonucunu `v.fisDenetimi`ne koyar; uygulamadaki rapor koymaz (bölüm çıkmaz). Denetim veritabanının KENDİSİNE
// bakıyor (başka cihazın, eski sürümün yazdığı da görünür). Saf: yalnız metin üretir.
//  Sorun (kırmızı): kurallar açıldıktan sonra yazılmış fişsiz satır, satırsız fiş, iptal edilmiş fişin geçerli satırı, başlık
//  tutarı ≠ cari satırları. Bilgi: kurallardan önceki fişsiz satırlar (eski veri), günün kesilen / iptal edilen fişleri.
function fisDenetimiSorunSayisi(d) {
  if (!d) return 0;
  const n = (x) => Number(x) || 0;
  return n(d.fissizCari && d.fissizCari.kuraldanSonra) + n(d.fissizKasa && d.fissizKasa.kuraldanSonra)
    + (d.satirsizFis || []).length + (d.iptalTutarsiz || []).length + (d.tutarFarki || []).length;
}
// KARŞILANAN (v1.743.0, F1 — kullanıcı kararları 1 Kasım): sipariş kaleminin karşılananı ↔ geçerli stok hareketleri. Hayalet
// (hareketsiz karşılanan) OTOMATİK SIFIRLANMAZ, burada açıkça raporlanır; fark (hareketle uyuşmayan) ve günün düzeltmeleri (bir fiş
// işleminin değiştirdiği önceden var olan fark) ayrı satırlar. Sorun sayısına katılmaz (eski veri her gün raporu kırmızı yapmasın)
// ama turuncu / kırmızı yazılır. Eski sunucu (bölüm yok) → hiçbir şey çıkmaz.
function karsilananHTML(k) {
  if (!k) return "";
  const e = htmlKacis;
  const n = (x) => Number(x && x.sayi) || 0;
  const liste = (x, bicim) => ((x && x.ornek) || []).map((o) => e(bicim(o))).join("<br/>");
  const bolum = (renk, baslik, x, bicim) => !n(x) ? "" :
    `<div style="margin-top:6px;font-size:11px"><b style="color:${renk}">${e(baslik)} (${e(n(x))})</b><br/>${liste(x, bicim)}${n(x) > ((x.ornek || []).length) ? `<br/>… ve ${e(n(x) - x.ornek.length)} tane daha` : ""}</div>`;
  return `<div style="margin-top:8px;font-size:11px"><b>Sipariş karşılananı</b> — hayalet ${e(n(k.hayalet))} · hareketle farklı ${e(n(k.fark))} · bugün düzeltilen ${e(n(k.duzeltme))}</div>`
    + bolum("#B3261E", "Karşılanan stok hareketleriyle uyuşmuyor", k.fark, (o) => `${o.siparisNo || "?"} · kalem ${o.kalem}: karşılanan ${o.karsilanan}, hareket ${o.hareket}`)
    + bolum("#B26A00", "Hareketi olmayan karşılanan (hayalet — sıfırlanmadı)", k.hayalet, (o) => `${o.siparisNo || "?"} · kalem ${o.kalem}: ${o.karsilanan}`)
    + bolum("#B26A00", "Bugün bir fiş işleminin değiştirdiği önceki fark", k.duzeltme, (o) => `${o.fisNo || "?"} · kalem ${o.kalem}: ${o.onceki} → ${o.yeni} (hareket ${o.hesap}${o.tur === "hayalet_korundu" ? ", hayalet korundu" : ""})${o.eden ? ` — ${o.eden}` : ""}`);
}
function fisDenetimiHTML(d) {
  if (!d) return "";
  const e = htmlKacis;
  const sorun = fisDenetimiSorunSayisi(d);
  const g = d.gun || {};
  const k = g.kesilen || {};
  const satir = (baslik, liste, bicim) => (liste || []).length === 0 ? "" :
    `<div style="margin-top:6px;font-size:11px"><b style="color:#B3261E">${e(baslik)} (${liste.length})</b><br/>${liste.map((x) => e(bicim(x))).join("<br/>")}</div>`;
  const fissiz = (ad, x) => !x || !Number(x.sayi) ? "" : `<div style="margin-top:6px;font-size:11px">${Number(x.kuraldanSonra) ? `<b style="color:#B3261E">` : "<span>"}Fişsiz ${e(ad)} satırı: ${e(x.sayi)}${Number(x.kuraldanSonra) ? ` — ${e(x.kuraldanSonra)} tanesi kurallar açıldıktan SONRA</b>` : " (kurallar açılmadan önceki eski kayıtlar)</span>"}</div>`;
  return `
    <h3 style="margin:18px 0 6px;font-size:14px;border-bottom:2px solid ${sorun ? "#B3261E" : "#2F6B4F"};padding-bottom:3px">Fiş defteri denetimi
      <span style="font-weight:700;font-size:11px;color:${sorun ? "#B3261E" : "#2F6B4F"}">${sorun ? `${sorun} sorun` : "temiz"}</span></h3>
    <div style="font-size:11px">Bugün kesilen: ${e(k.stok || 0)} stok fişi, ${e(k.para || 0)} para fişi · iptal edilen: ${e((g.iptal || []).length)}${d.kuralAcik ? "" : " · kurallar henüz kapalı"}</div>
    ${fissiz("cari", d.fissizCari)}${fissiz("kasa", d.fissizKasa)}
    ${satir("Satırsız fiş", d.satirsizFis, (x) => `${x.fisNo} · ${x.tur}`)}
    ${satir("İptal edilmiş fişin geçerli satırı", d.iptalTutarsiz, (x) => `${x.fisNo} · ${x.tur} (stok ${x.stok}, cari ${x.cari}, kasa ${x.kasa})`)}
    ${satir("Başlık tutarı satırlardan farklı", d.tutarFarki, (x) => `${x.fisNo} · ${x.tur}: başlık ${x.baslik}, satırlar ${x.satirlar}`)}
    ${karsilananHTML(d.karsilanan)}
    ${(g.iptal || []).length ? `<div style="margin-top:6px;font-size:11px;color:#555"><b>Bugün iptal edilen fişler</b><br/>${g.iptal.map((x) => e(`${x.fisNo} · ${x.tur}${x.sebep ? ` — ${x.sebep}` : ""}${x.eden ? ` (${x.eden})` : ""}`)).join("<br/>")}</div>` : ""}
  `;
}

function gunSonuHTML(v, firma, hazirlanma = new Date().toLocaleString("tr-TR"), yalnizUst = false) {
  const e = htmlKacis;
  const f = firma || {};
  const tablo = (baslik, kolonlar, satirlar, bosMetin = "Kayıt yok") => `
    <h3 style="margin:18px 0 6px;font-size:14px;border-bottom:2px solid #2F6B4F;padding-bottom:3px">${e(baslik)} <span style="font-weight:400;color:#777;font-size:11px">(${satirlar.length})</span></h3>
    ${satirlar.length === 0 ? `<div style="font-size:11px;color:#888">${e(bosMetin)}</div>` : `<table><thead><tr>${kolonlar.map(([k, sag]) => `<th style="border-bottom:1px solid #999;font-size:11px;${sag ? "text-align:right" : ""}">${e(k)}</th>`).join("")}</tr></thead><tbody>
    ${satirlar.map((s) => `<tr>${s.map((h, i) => `<td style="border-bottom:1px solid #eee;font-size:11px;${kolonlar[i][1] ? "text-align:right;white-space:nowrap" : ""}">${e(h)}</td>`).join("")}</tr>`).join("")}</tbody></table>`}`;
  const o = v.ozet;
  const kutu = (b, d) => `<td style="border:1px solid #ddd;padding:6px;vertical-align:top"><div style="font-size:10px;color:#777">${e(b)}</div><div style="font-weight:700;font-size:12px">${e(d)}</div></td>`;
  return `
    <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2F6B4F;padding-bottom:6px">
      <div><div style="font-size:18px;font-weight:800">${e(f.unvan || "")}</div><div style="font-size:15px">Gün Sonu Raporu — ${e(tarihYaz(v.gun))}</div></div>
      <div style="font-size:10px;color:#666;text-align:right">Defter: ${e(v.defter)}${v.defter === "Tümü" ? ` (bakiyeler ${e(v.bakiyeDefter)})` : ""}<br/>Hazırlanma: ${e(hazirlanma)}</div>
    </div>
    <table style="margin-top:10px"><tr>
      ${kutu("Satış", gunSonuPBMetni(o.satis))}${kutu("Alış", gunSonuPBMetni(o.alis))}${kutu("Kasa/Banka giriş", gunSonuPBMetni(o.kasaGiris))}${kutu("Kasa/Banka çıkış", gunSonuPBMetni(o.kasaCikis))}
    </tr><tr>
      ${kutu("Kasa + Banka gün sonu", gunSonuPBMetni(o.kasaBakiye))}${kutu("Portföydeki çekler", gunSonuPBMetni(o.cekToplam))}${kutu("Stok tutarı (alış fiyatıyla)", gunSonuPBMetni(o.stokTutar))}${kutu("Üretimden stoğa giriş", `${o.uretimGiris.toLocaleString("tr-TR")}`)}
    </tr></table>
    ${yalnizUst ? "" : gunSonuBolumleri(v).map((x) => tablo(x.baslik, x.kolonlar, x.satirlar)).join("")}
    ${yalnizUst ? "" : fisDenetimiHTML(v.fisDenetimi)}
  `;
}

// Excel: her bölüm ayrı sayfa (rakamlar sayı olarak — Excel'de toplanabilsin).
function gunSonuExcel(v) {
  if (typeof XLSX === "undefined" || !XLSX.utils || !XLSX.utils.book_new) return false;
  const wb = XLSX.utils.book_new();
  const sayfa = (ad, satirlar) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(satirlar.length ? satirlar : [{ Bilgi: "Kayıt yok" }]), ad);
  // BEDEN MATRİSİ (v1.744.6 — kullanıcı 3 Kasım: listeler matris olsun; rapordaki gunSonuMatris ile aynı gruplama). Sütun sırası
  // dizi ile verilir: "36" gibi beden adları nesne anahtarı olunca JavaScript onları öne alıyordu. Hücreler SAYI (Excel'de toplanabilsin).
  const matrisSayfasi = (ad, liste, anahtar, basliklar, tutarli) => {
    const mx = gunSonuMatris(liste, anahtar);
    if (!mx.gruplar.length) { sayfa(ad, []); return; }
    const pbler = [...new Set(mx.gruplar.flatMap((g) => Object.keys(g.tutar)))];
    const bas = [...basliklar, ...mx.bedenler, "Toplam", "Birim", ...(tutarli ? pbler.map((pb) => `Tutar ${pb}`) : [])];
    const satirlar = mx.gruplar.map((g) => [...g.alanlar, ...mx.bedenler.map((bd) => (g.hucre[bd] != null ? g.hucre[bd] : null)), g.toplam, g.birim,
      ...(tutarli ? pbler.map((pb) => (g.tutar[pb] != null ? gunSonuExcelHucre(g.tutar[pb]) : null)) : [])]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([bas, ...satirlar]), ad);
  };
  matrisSayfasi("Fişler", v.fisler.flatMap((f) => f.kalemler.map((k) => ({ ...k, f }))), (k) => [k.f.tur, k.f.fisNo, k.f.cari, k.urun, k.renk],
    ["Tür", "Fiş No", "Cari", "Ürün", "Renk"], true);
  // 7b-1 (17 Aralık, M7b1-fk): gizli tutar hücresi "gizli" metni (sayı değil) — `gunSonuExcelHucre`; gizli yoksa hücre aynen sayı.
  sayfa("Cari hareketleri", v.cariHareketleri.map((x) => ({ Cari: x.cari, İşlem: x.tip, Yön: x.yon, Açıklama: x.aciklama, "Fiş No": x.fisNo, Tutar: gunSonuExcelHucre(x.tutar), "P.B.": x.pb, Defter: x.defter })));
  sayfa("Kasa-Banka hareketleri", v.kasaHareketleri.map((x) => ({ Hesap: x.hesap, Yön: x.yon, "Karşı taraf": x.karsi, Açıklama: x.aciklama, "Fiş No": x.fisNo, Tutar: gunSonuExcelHucre(x.tutar), "P.B.": x.pb })));
  matrisSayfasi("Üretim stok hareketleri", v.uretimHareketleri, (x) => [x.urun, x.renk, x.siparisNo, x.fisNo], ["Ürün", "Renk", "Sipariş", "Fiş"]);
  sayfa("Proses atamaları", v.uretimAsamalari.map((x) => ({ Olay: x.olay, Ürün: x.model, Renk: x.renk, Sipariş: x.siparisNo, Proses: x.proses, Personel: x.personel, Miktar: x.miktar })));
  matrisSayfasi("Stok hareketleri", v.stokHareketleri, (x) => [x.urun, x.kategori, x.renk, x.kaynak, x.cari, x.fisNo], ["Ürün", "Kategori", "Renk", "Kaynak", "Cari", "Fiş No"]);
  sayfa("Kasa-Banka bakiyeleri", v.hesapBakiyeleri.map((x) => ({ Hesap: x.hesap, Giriş: gunSonuExcelHucre(x.giris), Çıkış: gunSonuExcelHucre(x.cikis), Bakiye: gunSonuExcelHucre(x.bakiye), "P.B.": x.pb })));
  sayfa("Çekler", v.cekler.map((x) => ({ Vade: x.vade, "Çek No": x.cekNo, Banka: x.banka, Cari: x.cari, Tutar: gunSonuExcelHucre(x.tutar), "P.B.": x.pb })));
  // 7b-1: gizli bakiyede para birimi de bilinmez (sayılan anahtar yok) — tek satır, Bakiye "gizli".
  sayfa("Cari bakiyeleri", v.cariBakiyeListesi.flatMap((x) => (bakiyeGizliMi(x.bakiye) ? [{ Cari: x.cari, Tip: x.tip, Bakiye: GIZLI_HUCRE, "P.B.": "" }]
    : Object.entries(x.bakiye).map(([pb, t]) => ({ Cari: x.cari, Tip: x.tip, Bakiye: stokYuvarla(t), "P.B.": pb })))));
  sayfa("Stok", v.stokMiktarlari.map((x) => ({ Kategori: x.kategori, Ürün: x.urun, Miktar: x.miktar, Birim: x.birim, "Alış fiyatı": gunSonuExcelHucre(x.fiyat), "P.B.": x.pb, "Fiyat kaynağı": x.kaynak, "Stok tutarı": gunSonuExcelHucre(x.tutar) })));
  XLSX.writeFile(wb, `gun-sonu-${v.gun}.xlsx`);
  return true;
}

async function gunSonuEpostaGonder({ veri, firma, alicilar }) {
  const blob = await htmldenPdfBlob(gunSonuHTML(veri, firma));
  if (!blob) return { tamam: false, hata: "PDF hazırlanamadı" };
  const base64 = await new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(String(r.result).split(",")[1]); r.onerror = red; r.readAsDataURL(blob); });
  const o = veri.ozet;
  const metin = `${tarihYaz(veri.gun)} gün sonu özeti\n\n` +
    `Satış: ${gunSonuPBMetni(o.satis)}\nAlış: ${gunSonuPBMetni(o.alis)}\n` +
    `Kasa/Banka giriş: ${gunSonuPBMetni(o.kasaGiris)}\nKasa/Banka çıkış: ${gunSonuPBMetni(o.kasaCikis)}\n` +
    `Kasa + Banka gün sonu: ${gunSonuPBMetni(o.kasaBakiye)}\nPortföydeki çekler: ${gunSonuPBMetni(o.cekToplam)}\n` +
    `Stok tutarı (alış fiyatıyla): ${gunSonuPBMetni(o.stokTutar)}\n` +
    `Üretimden stoğa giriş: ${o.uretimGiris.toLocaleString("tr-TR")}\n\nAyrıntılı rapor ektedir.\n${(firma && firma.unvan) || ""}`;
  const hatalar = [];
  for (const kime of alicilar) {
    const s = await epostaGonder({ kime, konu: `Gün sonu raporu — ${tarihYaz(veri.gun)} — ${(firma && firma.unvan) || ""}`.trim(), metin, dosyaAdi: `Gun sonu ${veri.gun}.pdf`, pdfBase64: base64 });
    if (!s.tamam) hatalar.push(`${kime}: ${s.hata}`);
  }
  return hatalar.length ? { tamam: false, hata: hatalar.join("; ") } : { tamam: true };
}

function gunSonuAlicilari(ayar) {
  return String((ayar && ayar.alicilar) || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /@/.test(x));
}
// EKRAN LİSTESİ (v1.688.4 — kullanıcı: "her liste rapor mantığında olsun: filtreleme, kayma ve çerçeve"): bölüm çerçeveli
// kutuda, sabit yükseklikte kayar (başlık ve süzgeç satırı üstte sabit), her sütunun altında arama kutusu (içerir; tutar
// sütununda da metin olarak arar — "20.000" yazmak yeter). E-posta/PDF bu bileşeni kullanmaz (gunSonuHTML).
function GunSonuListe({ baslik, kolonlar, satirlar }) {
  const [ara, setAra] = useState({});
  const q = (i) => String(ara[i] || "").toLocaleLowerCase("tr-TR").trim();
  const suzulen = satirlar.filter((s) => kolonlar.every((_, i) => !q(i) || String(s[i] == null ? "" : s[i]).toLocaleLowerCase("tr-TR").includes(q(i))));
  const suzgecVar = kolonlar.some((_, i) => q(i));
  return (
    <div data-gun-sonu-bolum={baslik} style={{ marginTop: 14 }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 14, display: "flex", alignItems: "baseline", gap: 6 }}>
        {baslik} <span style={{ fontWeight: 400, color: "var(--erp-text-3)", fontSize: 11 }}>({suzgecVar ? `${suzulen.length} / ` : ""}{satirlar.length})</span>
        {suzgecVar && <button type="button" className="btn-ghost" onClick={() => setAra({})} style={{ marginLeft: "auto", padding: "1px 8px", fontSize: 11 }}>Süzgeci temizle</button>}
      </h3>
      {satirlar.length === 0 ? <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Kayıt yok</div> : (
        <div data-gun-sonu-kutu="1" style={{ maxHeight: 340, overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
          <table style={{ width: "100%", minWidth: 640, borderCollapse: "collapse", fontSize: 12 }}>
            <thead style={{ position: "sticky", top: 0, background: "var(--erp-panel)", zIndex: 1 }}>
              <tr>{kolonlar.map(([k, sag]) => <th key={k} style={{ fontSize: 10, padding: "6px 8px", textAlign: sag ? "right" : "left", color: "var(--erp-text-2)" }}>{k}</th>)}</tr>
              <tr>{kolonlar.map(([k, sag], i) => (
                <th key={k} style={{ padding: "0 4px 5px" }}>
                  <input data-gun-sonu-ara={`${baslik}|${k}`} value={ara[i] || ""} onChange={(e) => setAra((o) => ({ ...o, [i]: e.target.value }))} placeholder="ara…"
                    style={{ width: "100%", minWidth: 50, boxSizing: "border-box", fontSize: 11, padding: "3px 5px", border: "1px solid var(--erp-line)", borderRadius: 4, fontWeight: 400, textAlign: sag ? "right" : "left" }} />
                </th>
              ))}</tr>
            </thead>
            <tbody>{suzulen.map((s, j) => (
              <tr key={j} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                {s.map((h, i) => <td key={i} style={{ padding: "5px 8px", textAlign: kolonlar[i][1] ? "right" : "left", whiteSpace: kolonlar[i][1] ? "nowrap" : undefined }}>{h}</td>)}
              </tr>
            ))}</tbody>
          </table>
          {suzulen.length === 0 && <div style={{ fontSize: 11, color: "var(--erp-text-3)", padding: 8 }}>Süzgece uyan kayıt yok.</div>}
        </div>
      )}
    </div>
  );
}

function GunSonuRaporu({ cariler, muhasebe, stok, uretim, tanimlar, saveTanimlar, aktifKullanici, showToast }) {
  const [gun, setGun] = useState(bugunYerel());
  const [defter, setDefter] = useState("Tümü");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const firma = (tanimlar && tanimlar.firmaBilgileri) || {};
  const ayar = firma.gunSonu || {};
  const smtp = firma.eposta || {};
  const smtpVar = !!(smtp.sunucu && smtp.kullanici);
  const yonetici = aktifKullanici && aktifKullanici.rol === "Yönetici";
  const veri = React.useMemo(() => gunSonuVerisi({ gun, defter, cariler, muhasebe, stok, uretim }), [gun, defter, cariler, muhasebe, stok, uretim]);
  const html = React.useMemo(() => gunSonuHTML(veri, firma), [veri, firma]);
  const ustHtml = React.useMemo(() => gunSonuHTML(veri, firma, undefined, true), [veri, firma]);

  // Sunucunun son gönderimi (`gun_sonu_gonderim` tablosu). Tablo yoksa ya da okunamazsa sessiz: bilgi amaçlı.
  const [sonGonderim, setSonGonderim] = useState(undefined);
  const sonGonderimOku = React.useCallback(() => {
    if (typeof supabaseIstek !== "function" || !supabaseAcikMi()) return;
    supabaseIstek("gun_sonu_gonderim?select=gun,durum,zaman&order=gun.desc&limit=1")
      .then((r) => setSonGonderim(Array.isArray(r) && r[0] ? r[0] : null)).catch(() => {});
  }, []);
  React.useEffect(() => { sonGonderimOku(); }, [sonGonderimOku]);
  const [sunucuDeneniyor, setSunucuDeneniyor] = useState(false);
  const sunucudanDene = React.useCallback(async () => {
    setSunucuDeneniyor(true);
    try {
      const yanit = await fetch(`${SUPABASE_URL}/functions/v1/gun-sonu`, {
        method: "POST", headers: { ...(await yetkiBasliklari()), "Content-Type": "application/json" },
        body: JSON.stringify({ deneme: true }),
      });
      const j = await yanit.json().catch(() => ({}));
      showToast(j.tamam ? `Sunucu raporu gönderdi: ${j.mesaj || ""}` : `Sunucu: ${j.hata || `HTTP ${yanit.status} — fonksiyon kurulu mu?`}`);
    } catch (e) {
      showToast(`Sunucuya ulaşılamadı: ${String((e && e.message) || e)}`);
    }
    setSunucuDeneniyor(false);
    sonGonderimOku();
  }, [showToast, sonGonderimOku]);
  const ayarYaz = (d) => saveTanimlar({ ...tanimlar, firmaBilgileri: { ...firma, gunSonu: { ...ayar, ...d } } });
  const yazdir = () => {
    const w = window.open("", "_blank");
    if (!w) { showToast("Açılır pencere engellendi"); return; }
    w.document.write(pdfCiktiBelgesi(html)); w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
  };
  const pdfIndir = async () => {
    const gGun = gun;   // dosya adı, PDF'i hazırlanan günün adı olsun
    const blob = await htmldenPdfBlob(html);
    if (!blob) { showToast("PDF hazırlanamadı (bağlantı?)"); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `gun-sonu-${gGun}.pdf`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const excelIndir = () => { if (!gunSonuExcel(veri)) showToast("Excel kütüphanesi yüklenemedi"); };
  const simdiGonder = React.useCallback(async () => {
    const alicilar = gunSonuAlicilari(ayar);
    if (alicilar.length === 0) { showToast("Önce alıcı e-posta adresi girin"); return; }
    const gVeri = veri;   // gönderim başladığındaki rapor — arada gün değişse de aynı rapor gider
    setGonderiliyor(true);
    const s = await gunSonuEpostaGonder({ veri: gVeri, firma, alicilar });
    setGonderiliyor(false);
    showToast(s.tamam ? `Gün sonu raporu gönderildi (${alicilar.length} alıcı)` : `Gönderilemedi: ${s.hata}`);
  }, [ayar, veri, firma, showToast]);

  const kutu = { border: "1.5px solid var(--hrk-renk)", borderRadius: 10, padding: 12, background: "#fff", marginBottom: 12 };
  const etiket = (m) => <span style={{ fontSize: 11, fontWeight: 700 }}>{m}</span>;
  return (
    <div data-gun-sonu="1" className="renkli-form" style={{ "--hrk-renk": "#2F6B4F" }}>
      <div style={{ ...kutu, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <label style={{ display: "grid", gap: 3 }}>{etiket("Gün")}<input type="date" data-gun-sonu-tarih="1" value={gun} onChange={(e) => setGun(e.target.value || bugunYerel())} /></label>
        <label style={{ display: "grid", gap: 3 }}>{etiket("Defter")}
          <select value={defter} data-gun-sonu-defter="1" onChange={(e) => setDefter(e.target.value)}>{["Tümü", "Genel", "Resmi"].map((d) => <option key={d}>{d}</option>)}</select></label>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button className="btn-ghost" onClick={yazdir}>Yazdır</button>
          <button className="btn-ghost" data-gun-sonu-pdf="1" onClick={pdfIndir}>PDF indir</button>
          <button className="btn-ghost" data-gun-sonu-excel="1" onClick={excelIndir}>Excel indir</button>
          <button className="btn-primary" data-gun-sonu-gonder="1" disabled={!smtpVar || gonderiliyor} onClick={simdiGonder}
            title={smtpVar ? "Raporu PDF ekli e-postayla şimdi gönder" : "Önce Tanımlar › Firma › E-posta gönderim ayarlarını girin"}>
            {gonderiliyor ? "Gönderiliyor…" : "E-posta gönder"}
          </button>
        </div>
      </div>
      <div style={{ ...kutu, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", fontSize: 12 }} data-gun-sonu-ayar="1">
        <b>Otomatik gönderim</b>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" data-gun-sonu-otomatik="1" disabled={!yonetici} checked={!!ayar.otomatik} onChange={(e) => ayarYaz({ otomatik: e.target.checked })} /> her gün
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>saat
          <input type="time" data-gun-sonu-saat="1" disabled={!yonetici} value={ayar.saat || "19:00"} onChange={(e) => ayarYaz({ saat: e.target.value || "19:00" })} />
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center", flex: "1 1 260px" }}>alıcılar
          <input data-gun-sonu-alicilar="1" disabled={!yonetici} defaultValue={ayar.alicilar || ""} key={ayar.alicilar || ""} placeholder="ornek@firma.com, ikinci@firma.com"
            onBlur={(e) => { if (e.target.value !== (ayar.alicilar || "")) ayarYaz({ alicilar: e.target.value }); }} style={{ flex: 1 }} />
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>defter
          <select disabled={!yonetici} value={ayar.defter || "Tümü"} onChange={(e) => ayarYaz({ defter: e.target.value })}>{["Tümü", "Genel", "Resmi"].map((d) => <option key={d}>{d}</option>)}</select>
        </label>
        <button className="btn-ghost" data-gun-sonu-sunucu-dene="1" disabled={sunucuDeneniyor} onClick={sunucudanDene}
          title="Sunucu fonksiyonunu şimdi çalıştırır: bugünün raporunu alıcılara gönderir (kurulumu sınamak için)">
          {sunucuDeneniyor ? "Sunucu çalışıyor…" : "Sunucudan şimdi gönder (deneme)"}
        </button>
        <div style={{ width: "100%", color: "var(--erp-text-2)" }}>
          Rapor SUNUCUDAN gider (uygulama kapalı olsa da): her gün belirlenen saatten sonra, o günün raporu e-postanın
          içinde ve ekinde (indirilip yazdırılabilir HTML). Kurulum: Supabase'de <span className="mono">gun-sonu</span> fonksiyonu ve <span className="mono">gun-sonu.sql</span>.
          {sonGonderim && <> Son sunucu gönderimi: <b data-gun-sonu-son="1">{tarihYaz(sonGonderim.gun)}</b> — {sonGonderim.durum}</>}
          {sonGonderim === null && <> Sunucudan henüz gönderim kaydı yok.</>}
          {!smtpVar && <span style={{ color: "var(--erp-warn)" }}> E-posta için Tanımlar › Firma › E-posta gönderim ayarları ve Supabase'de SMTP_SIFRE gerekli.</span>}
          {!yonetici && <span> Ayarları yalnız Yönetici değiştirebilir.</span>}
        </div>
      </div>
      <div style={{ ...kutu, overflowX: "auto" }} data-gun-sonu-icerik="1">
        <div dangerouslySetInnerHTML={{ __html: ustHtml }} />
        {gunSonuBolumleri(veri).map((b) => <GunSonuListe key={b.baslik} {...b} />)}
      </div>
    </div>
  );
}
