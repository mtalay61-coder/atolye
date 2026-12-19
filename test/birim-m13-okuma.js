// BİRİM TESTİ — M13 OKUMA YETKİSİ İSTEMCİ YOLU (1.744.961; kullanıcı 19 Aralık: "tam cari kartındaki kişisel bilgiler Cari görüntüleme yetkisi
// istesin; tam sipariş satırları Sipariş görüntüleme yetkisi istesin").
// (1) 036: sunucunun `gizli_alanlar` dediği sütun yüke GİRMEZ (şema satırı onu null'la doldurur — sunucudaki değeri silerdi); "ek" gizliyse
//     korumalı yazmada hiçbir ek anahtarı SİLİNMEZ, düz PATCH'te `ek` yükten çıkar. Gizli işaret yoksa (yetkili) eski davranış AYNEN: açık
//     temizleme silinir. (2) 045: cariler / siparisler / siparisler_okuma doğrudan okuması 42501 alınca işleve geçilir (gövde, durum hesabı).
// (3) 040 yanıt kaybı sorgusu ve 159 sevk carisi: doğrudan okuma 42501 → işlev (yazım kimliği ek.__yz ile karar aynı).
const assert = require("assert/strict");
const depo = {};
global.window = { localStorage: { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } } };
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");
E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const R = (status, govde) => ({ ok: status < 300, status, json: async () => govde, text: async () => JSON.stringify(govde), headers: { get: () => null } });
(async () => {
  console.log("036 yazma yükü (cariler, korumalı yazma)");
  const sema = E.TABLO_SEMA.cariler;
  const maskeli = { id: "c1", unvan: "Firma", tip: "Müşteri", altTip: "Bayi", surum: 3, gizliAlanlar: ["telefon", "vergi_no", "adres", "ek"] };
  const s1 = E.korunanAlanlariSuz("cariler", maskeli, sema.satir(maskeli)).satir;
  bekle("gizli telefon / vergi_no / adres yükte YOK (null da değil)", ["telefon", "vergi_no", "adres"].map((k) => k in s1), [false, false, false]);
  bekle("görünen alanlar yükte (unvan, tip, ek.altTip)", [s1.unvan, s1.tip, s1.ek && s1.ek.altTip], ["Firma", "Müşteri", "Bayi"]);
  const once = sema.satir({ ...maskeli, altTip: "Eski", resmiUnvan: "R" });
  const o1 = E.korumaliYazOgesi("cariler", maskeli, sema.satir(maskeli), once, 3, null);
  bekle("ek gizliyse ek_sil YOK (eksik anahtar gizlidir, silme değil)", [o1.ek_sil === undefined, "telefon" in o1.alanlar], [true, false]);
  const acik = { id: "c1", unvan: "Firma", tip: "Müşteri", telefon: "", altTip: "Bayi", surum: 3 };
  const o2 = E.korumaliYazOgesi("cariler", acik, sema.satir(acik), sema.satir({ ...acik, telefon: "0555", resmiUnvan: "R" }), 3, null);
  bekle("yetkili (gizli işaretsiz): telefon açık temizleme null gider, kaldırılan ek anahtarı silinir — eski davranış", [o2.alanlar.telefon, o2.ek_sil], [null, ["resmiUnvan"]]);

  console.log("036 yazma yükü (siparisler, düz PATCH)");
  const ss = E.TABLO_SEMA.siparisler;
  const sm = { id: "s1", siparisNo: "SAT-1", tip: "Satış", cariId: "c1", durum: "Bekliyor", kalemler: [], surum: 2, gizliAlanlar: ["musteri_kodu", "not_metni", "ek"] };
  const s2 = E.korunanAlanlariSuz("siparisler", sm, ss.satir(sm)).satir;
  bekle("gizli müşteri kodu / not / ek yükte YOK", ["musteri_kodu", "not_metni", "ek"].map((k) => k in s2), [false, false, false]);
  bekle("görünen alanlar yükte (durum, cari)", [s2.durum, s2.cari_id], ["Bekliyor", "c1"]);
  // `ek` boşsa şema onu zaten hiç koymaz (035, eski davranış) — yetkili yolu ölçmek için dolu bir ek anahtarı veriyoruz.
  const sa = { ...sm, gizliAlanlar: undefined, not: "", musteriKodu: "MK", teslimNotu: "kapıya" };
  const s3 = E.korunanAlanlariSuz("siparisler", sa, ss.satir(sa)).satir;
  bekle("yetkili: not / müşteri kodu / ek yükte (eski davranış)", ["musteri_kodu", "not_metni", "ek"].map((k) => k in s3), [true, true, true]);
  bekle("alt tablo adı genel kurala girmez", E.gizliSutunlariSuz("siparisler::siparis_kalemleri", { gizliAlanlar: ["miktar"] }, { miktar: 1 }).satir, { miktar: 1 });

  // Yazım kimliği (`ek.__yz`) yalnız ek'i gizli + düz PATCH tablosunda eklenmez; boş ekli kayıtta ve korumalı yazma tablosunda eklenir.
  bekle("yazım kimliği eklenmez: gizli ek + siparisler / eklenir: cariler (ek_yama), açık sipariş, boş ekli ürün",
    [E.gizliEkDuzYazma("siparisler", sm), E.gizliEkDuzYazma("cariler", maskeli), E.gizliEkDuzYazma("siparisler", sa), E.gizliEkDuzYazma("urunler", { id: "u1" })], [true, false, false, false]);
  console.log("045 okuma: 42501 → işlev");
  E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "dar@atolye.local" });
  bekle("cariler / siparisler / siparisler_okuma maskeli okuma listesinde", ["cariler", "siparisler", "siparisler_okuma"].map((t) => E.MASKELI_OKUMA_TABLOLARI.has(t)), [true, true, true]);
  for (const [tablo, islev, durum] of [["cariler", "cariler_oku", undefined], ["siparisler", "siparisler_oku", false], ["siparisler_okuma", "siparisler_oku", true]]) {
    E.maskeliOkumaSifirla();
    const istekler = [];
    global.fetch = async (url, p) => {
      istekler.push({ url: String(url).replace(/^.*\/rest\/v1\//, ""), govde: p && p.body ? JSON.parse(p.body) : null });
      if (!/rpc\//.test(url)) return R(403, { code: "42501", message: `permission denied for table ${tablo}` });
      return R(200, [{ id: "x1", gizli_alanlar: ["telefon"] }]);
    };
    const satir = await E.supabaseTumSatirlar(tablo, "select=*");
    const rpc = istekler.find((x) => /^rpc\//.test(x.url));
    bekle(`${tablo}: doğrudan 42501 → rpc/${islev} (sütun null = tümü, 1000'lik sayfa${durum === undefined ? "" : `, durum hesabı ${durum}`})`,
      [rpc && rpc.url, rpc && rpc.govde.p_sutunlar, rpc && rpc.govde.p_sinir, rpc && rpc.govde.p_durum_hesap, satir.length, E.maskeliOkumaKullaniliyorMu(tablo)],
      [`rpc/${islev}`, null, 1000, durum, 1, true]);
  }
  // Açılış okuması yazma oturumu AÇILMADAN yapılır: işlev çağrısı (POST) yazma kapısına takılmamalı (k1-ekran M13 fazının ilk koşusunda
  // cariler_oku / siparisler_oku "oturum kapalı" ile düştü, uygulama yerel kopyaya kaldı — 030 YAZMA_KAPISI_MUAF_RPC).
  E.yazmaOturumuAyarla("kapali");
  for (const tablo of ["cariler", "siparisler"]) {
    E.maskeliOkumaSifirla();
    global.fetch = async (url) => (/rpc\//.test(url) ? R(200, [{ id: "x1" }]) : R(403, { code: "42501", message: `permission denied for table ${tablo}` }));
    let sonuc; try { sonuc = (await E.supabaseTumSatirlar(tablo, "select=*")).length; } catch (e) { sonuc = `HATA ${e.message}`; }
    bekle(`${tablo}: yazma oturumu kapalıyken (açılış) işlev okuması geçer`, sonuc, 1);
  }
  E.yazmaOturumuAyarla("acik");
  E.maskeliOkumaSifirla();
  global.fetch = async () => R(200, [{ id: "c1", unvan: "A" }]);
  bekle("M13'süz sunucu: doğrudan okuma bugünkü gibi (işlev çağrılmaz)", [(await E.supabaseTumSatirlar("cariler", "select=*")).length, E.maskeliOkumaKullaniliyorMu("cariler")], [1, false]);

  console.log("040 yanıt kaybı sorgusu + 159 sevk carisi");
  for (const tablo of ["cariler", "siparisler"]) {
    const istekler = [];
    global.fetch = async (url, p) => {
      istekler.push({ url: String(url).replace(/^.*\/rest\/v1\//, ""), govde: p && p.body ? JSON.parse(p.body) : null });
      if (!/rpc\//.test(url)) return R(403, { code: "42501", message: `permission denied for table ${tablo}` });
      return R(200, [{ id: "k1", surum: 5, ek: { __yz: "yz-9" }, gizli_alanlar: ["ek"] }]);
    };
    const k = await E.yazimSonucunuSor(tablo, E.TABLO_SEMA[tablo], { id: "k1" }, 4, "yz-9", {});
    const rpc = istekler.find((x) => /^rpc\//.test(x.url));
    bekle(`${tablo}: ek okunamaz → işlev (id, surum, ek; tek kimlik) · kendi yazmamız tanınır`, [rpc && rpc.govde.p_sutunlar, rpc && rpc.govde.p_idler, k], [["id", "surum", "ek"], ["k1"], { kendi: true, okundu: true, sunucu: 5 }]);
  }
  global.fetch = async (url) => (/rpc\//.test(url) ? R(200, [{ id: "c1", unvan: "A", adres: "Merkez", ek: { subeler: [{ id: "s1", adres: "Ş" }] } }])
    : R(403, { code: "42501", message: "permission denied for table cariler" }));
  bekle("159 sevk carisi: 42501 → işlev; adres + şubeler", await E.stk2SevkCarisiOku("c1"), { id: "c1", unvan: "A", adres: "Merkez", subeler: [{ id: "s1", adres: "Ş" }] });
  global.fetch = async () => R(500, { code: "XX000", message: "başka hata" });
  let e = null; try { await E.stk2SevkCarisiOku("c1"); } catch (x) { e = x; }
  bekle("159: başka hata işleve geçmez, yukarı gider", !!e, true);
  console.log(hata ? "BİRİM M13 OKUMA: HATA" : "BİRİM M13 OKUMA: TEMİZ");
  process.exit(hata);
})().catch((e) => { console.error(e); process.exit(1); });
