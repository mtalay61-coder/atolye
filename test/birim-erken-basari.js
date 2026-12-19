// BİRİM TESTİ — KALAN ERKEN BAŞARI İLETİLERİ (1.744.960 devamı; kullanıcı: "sunucunun reddettiği veya henüz onaylamadığı işlemler başarılı
// gösterilmesin"). 960 sipariş / fiyat grubu iletisini sunucu sonucuna bağlamıştı; aynı türden 11 ileti yazmayı beklemeden "oluşturuldu"
// diyordu: hammadde alış (078), koli (092), model rengi + asorti (100), asorti barkodu (160 → 152 urunGuncelle), üretim siparişi (300),
// teklif (326), model (390), birim eşitleme + satır birimi (157).
// Yöntem: (1) 040 `tekilYazimSonucu` gerçek tekilYaz + sahte fetch ile (403 / 42501 → kalıcı ret; ağ hatası → bekliyor; kabul → ok; eksik
// yükleme kilidi → kaydedilmedi). (2) Her ileti yerindeki GERÇEK işleyici kaynaktan kesilip (birim-yedek-fis-kilidi deseni) vm'de koşulur:
// çağrı anında hiçbir başarı iletisi çıkmamalı; yazma sonucu gelince kabulde eskisiyle AYNI metin, retde "SUNUCUYA KAYDEDİLMEDİ" + inceleme,
// geçicide "SAYILMAZ" — "oluşturuldu" yok. (3) Kaydediciler (saveKoliler / saveTeklifler / saveModeller / saveUretim) gerçek tabloYaz /
// tekilYaz ve sahte fetch'le sonucu döndürür.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const depo = {};
global.window = {
  localStorage: { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } },
  storage: { set: async () => ({ ok: true }), get: async () => null, list: async () => ({ keys: [] }) },
};
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");
console.error = () => {};   // beklenen sunucu ret / ağ hatası günlükleri (030 / 040) çıktıyı boğmasın
E.yazmaOturumuAyarla("acik");
E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "dar@atolye.local" });

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const bosalt = () => new Promise((c) => setTimeout(c, 0));
const yanit = (status, govde) => ({ ok: status < 300, status, json: async () => govde, text: async () => JSON.stringify(govde) });
const RED = { code: "42501", message: "Bu işlem için yetkiniz yok: hesap ERP kullanıcı listesinde değil ya da hiçbir modülde yazma yetkisi yok" };
// tablo yazması (GET dışı) için seçilen davranış: "kabul" | "red" | "ag"
const sahteFetch = (tablo, davranis) => async (url, p) => {
  if (new RegExp(`/${tablo}`).test(url) && p && p.method && p.method !== "GET") {
    if (davranis === "red") return yanit(403, RED);
    if (davranis === "ag") throw new TypeError("Failed to fetch");
    return yanit(201, []);
  }
  return yanit(200, []);
};
const defterTemizle = () => { Object.keys(depo).forEach((k) => delete depo[k]); };

// Kaynaktan işleyici kesme: [bas, son) — son işaretin başlangıcına kadar.
const kaynak = (d) => fs.readFileSync(path.join(__dirname, "..", "src", d), "utf8");
function kes(dosya, bas, son) {
  const s = kaynak(dosya);
  const i = s.indexOf(bas);
  const j = s.indexOf(son, i + bas.length);
  if (i < 0 || j < 0) throw new Error(`${dosya}: işaret bulunamadı (${bas.slice(0, 40)} / ${son.slice(0, 40)})`);
  return s.slice(i, j);
}
function kos(kod, kapsam, disa) {
  const k = { useCallback: (f) => f, yazimSonucIletisi: E.yazimSonucIletisi, Promise, console, setTimeout, showToast: () => {}, ...kapsam };
  vm.createContext(k);
  vm.runInContext(`${kod}\n;globalThis.__d = { ${disa.join(", ")} };`, k);
  return k.__d;
}
const SONUC = {
  kabul: { ok: true, bulut: true },
  red: { ok: false, bulut: true, kaliciRet: true, hata: "Bu işlem için yetkiniz yok" },
  bekliyor: { ok: false, bulut: true, hata: "Failed to fetch" },
};
// Ortak sınama: çağrı anında başarı yok; sonuçtan sonra kabul = basari, ret/bekliyor = başarı yok + doğru açıklama.
async function iletiSina(ad, kur, basari) {
  for (const tur of ["kabul", "red", "bekliyor"]) {
    const mesajlar = [];
    const cagir = kur(SONUC[tur], (m) => mesajlar.push(m));
    const anlik = mesajlar.slice();
    await cagir;
    await bosalt(); await bosalt();
    const son = mesajlar[mesajlar.length - 1] || "";
    if (tur === "kabul") bekle(`${ad} · kabul: çağrı anında ileti yok, sonra "${basari}"`, [anlik.length, son], [0, basari]);
    else if (tur === "red") bekle(`${ad} · kalıcı ret: anlık başarı yok; "SUNUCUYA KAYDEDİLMEDİ" + inceleme, başarı metni yok`,
      [anlik.some((m) => m === basari), /SUNUCUYA KAYDEDİLMEDİ/.test(son), /inceleme/.test(son), mesajlar.includes(basari)], [false, true, true, false]);
    else bekle(`${ad} · bekliyor: başarı yok; "kaydedilmiş SAYILMAZ"`, [mesajlar.includes(basari), /SAYILMAZ/.test(son)], [false, true]);
  }
}

(async () => {
  console.log("040 tekilYazimSonucu (gerçek tekilYaz + sahte fetch)");
  defterTemizle(); global.fetch = sahteFetch("koliler", "kabul");
  let r = await E.tekilYazimSonucu("koli:data", E.tekilYaz("koli:data", "koliler", [{ id: "k1", kod: "K-1" }]));
  bekle("sunucu kabul etti → ok", r && r.ok, true);
  defterTemizle(); global.fetch = sahteFetch("koliler", "red");
  r = await E.tekilYazimSonucu("koli:data", E.tekilYaz("koli:data", "koliler", [{ id: "k1", kod: "K-1" }]));
  const d = E.bekleyenYazmalariOku()["koli:data"];
  bekle("403 / 42501 → ok:false + kalıcı ret (defter: inceleme; kayıt silinmedi)", [r.ok, !!r.kaliciRet, !!(d && d.inceleme)], [false, true, true]);
  bekle("ileti: SUNUCUYA KAYDEDİLMEDİ", /SUNUCUYA KAYDEDİLMEDİ/.test(E.yazimSonucIletisi(r, "Koli oluşturuldu: K-1", "Koli K-1")), true);
  defterTemizle(); global.fetch = sahteFetch("koliler", "ag");
  r = await E.tekilYazimSonucu("koli:data", E.tekilYaz("koli:data", "koliler", [{ id: "k1", kod: "K-1" }]));
  bekle("ağ hatası → ok:false, kalıcı DEĞİL (bekliyor)", [r.ok, !!r.kaliciRet, !!E.bekleyenYazmalariOku()["koli:data"]], [false, false, true]);
  defterTemizle(); global.fetch = sahteFetch("koliler", "kabul");
  E.VERI_KILIDI.aktif = true;
  r = await E.tekilYazimSonucu("koli:data", E.tekilYaz("koli:data", "koliler", [{ id: "k1", kod: "K-1" }]));
  E.VERI_KILIDI.aktif = false;
  bekle("eksik yükleme kilidi (defter boş kalır) → başarı SAYILMAZ", [r.ok, /eksik yüklendi/.test(r.hata)], [false, true]);
  r = await E.tekilYazimSonucu("koli:data", Promise.resolve({ ok: false, yerel: true, hata: "BOYUT_ASIMI" }));
  bekle("yerel yazma reddi (yazimiIzle) aynen geçer", [r.ok, r.yerel], [false, true]);
  let ret = null;
  try { await E.tekilYazimSonucu("koli:data", Promise.reject(new Error("x"))); } catch (e) { ret = e.message; }
  bekle("söz reddi geçer (çağıranın kaydetmeHatasiBildir'i çalışsın)", ret, "x");

  console.log("kaydediciler sonucu döndürür (gerçek yazma yolu + 403)");
  {
    defterTemizle(); global.fetch = sahteFetch("koliler", "red");
    const hatalar = [];
    const { saveKoliler } = kos(kes("092-koliler.jsx", "const saveKoliler = useCallback(", "\nconst koliEkle"),
      { setKoliler: () => {}, tekilYaz: E.tekilYaz, tekilYazimSonucu: E.tekilYazimSonucu, kaydetmeHatasiBildir: (e) => hatalar.push(e) }, ["saveKoliler"]);
    const s = await saveKoliler([{ id: "k9", kod: "K-9" }]);
    bekle("092 saveKoliler: ret sonucu döner", [s && s.ok, !!(s && s.kaliciRet)], [false, true]);
  }
  {
    const app = kaynak("100-app.jsx");
    defterTemizle(); global.fetch = sahteFetch("teklifler", "red");
    const { saveTeklifler } = kos(kes("100-app.jsx", "const saveTeklifler = useCallback(", "\n  const teklifSil"),
      { teklifRef: {}, setTeklifler: () => {}, tekilYaz: E.tekilYaz, tekilYazimSonucu: E.tekilYazimSonucu, kaydetmeHatasiBildir: () => {} }, ["saveTeklifler"]);
    let s = await saveTeklifler([{ id: "t1", teklifNo: "TKL-1" }]);
    bekle("100 saveTeklifler: ret sonucu döner", [s && s.ok, !!(s && s.kaliciRet)], [false, true]);
    defterTemizle(); global.fetch = sahteFetch("modeller", "red");
    const { saveModeller } = kos(kes("100-app.jsx", "const saveModeller = useCallback(", "\n\n"),
      { yeniKayitAdlari: (_o, n) => n, modelRef: { current: [] }, guncelDurumRef: { current: { tanimlar: {} } }, copaAtRef: { current: null },
        listedenDusenler: () => [], setModeller: () => {}, yazimiIzle: E.yazimiIzle, tekilYaz: E.tekilYaz, tekilYazimSonucu: E.tekilYazimSonucu }, ["saveModeller"]);
    s = await saveModeller([{ id: "m1", kod: "M-1", ad: "Deneme" }]);
    bekle("100 saveModeller: ret sonucu döner", [s && s.ok, !!(s && s.kaliciRet)], [false, true]);
    defterTemizle(); global.fetch = sahteFetch("rpc/korumali_yaz", "red");   // üretim korumalı yazma işlevinden gider (030)
    const { saveUretim } = kos(kes("100-app.jsx", "const saveUretim = useCallback(", "\n\n"),
      { setUretim: () => {}, tabloYaz: E.tabloYaz, kaydetmeHatasiBildir: () => {} }, ["saveUretim"]);
    s = await saveUretim([{ id: "u1", siparisNo: "10001", model: "X", renk: "Siyah", bedenMiktarlari: [], asama: "Planlandı" }]);
    bekle("100 saveUretim: ret sonucu döner (önce undefined)", [s && s.ok, !!(s && s.kaliciRet)], [false, true]);
    bekle("100 saveTanimlar da 040 tekilYazimSonucu'na bağlı (eksik yükleme kilidi başarı sayılmaz)",
      /return await tekilYazimSonucu\("tanimlar:data", tanimYazimiIzle\(tekilYaz\("tanimlar:data"/.test(app), true);
  }

  console.log("ileti yerleri (gerçek işleyici, sonuç kabul / ret / bekliyor)");
  // 092 koliEkle + koliEkleCoklu
  {
    const kod = kes("092-koliler.jsx", "const koliEkle = useCallback(", "\nconst koliSil");
    const kur = (sonuc, toast, coklu) => {
      let soz;
      const { koliEkle, koliEkleCoklu } = kos(kod, { fisNoSiradaki: E.fisNoSiradaki, uid: (p) => `${p}-1`, koliler: [], aktifKullanici: { ad: "a" },
        saveKoliler: () => (soz = Promise.resolve(sonuc)), showToast: toast }, ["koliEkle", "koliEkleCoklu"]);
      if (coklu) koliEkleCoklu(3, { kalemler: [] }); else koliEkle({ kalemler: [] });
      return soz;
    };
    const ornek = []; kur(SONUC.kabul, (m) => ornek.push(m)); await bosalt();
    await iletiSina("092 koliEkle", (s, t) => kur(s, t), ornek[0]);
    bekle("092 koliEkle: başarı metni eskisiyle aynı biçim", /^Koli oluşturuldu: K/.test(ornek[0] || ""), true);
    await iletiSina("092 koliEkleCoklu", (s, t) => kur(s, t, true), "3 koli oluşturuldu");
  }
  // 100 kombinasyonOlusturGlobal (model rengi) + asortiOlustur
  {
    const app = kaynak("100-app.jsx");
    const kombi = kes("100-app.jsx", "const kombinasyonOlusturGlobal = useCallback(", "\n\n");
    const asorti = kes("100-app.jsx", "const asortiOlustur = useCallback(", "\n\n");
    const kur = (sonuc, toast, hangi) => {
      const ref = { current: null };
      const tanimlar = { renkler: [{ id: "r1", ad: "Siyah" }, { id: "r2", ad: "Beyaz" }], renkKombinasyonlari: [], asortiler: [] };
      const d = kos(`${kombi}\n${asorti}`, { tanimlar, kodluYazSonucRef: ref, tanimlarKodluYaz: () => { ref.current = Promise.resolve(sonuc); }, showToast: toast, uid: (p) => `${p}-1` },
        ["kombinasyonOlusturGlobal", "asortiOlustur"]);
      if (hangi === "kombi") { const etiket = d.kombinasyonOlusturGlobal(["Siyah", "Beyaz"]); bekle("  etiket hemen döner (değişiklik korunur)", etiket, "1001 - Siyah/Beyaz"); }
      else d.asortiOlustur("8 li", [{ beden: "40", oran: 1 }]);
      return ref.current;
    };
    await iletiSina("100 model rengi", (s, t) => kur(s, t, "kombi"), "Model rengi 1001 olarak oluşturuldu");
    await iletiSina("100 asorti", (s, t) => kur(s, t, "asorti"), "\"8 li\" asortisi oluşturuldu");
    bekle("100 tanimlarKodluYaz: sonucu kodluYazSonucRef'e koyar (040 tekilYazimSonucu)",
      /kodluYazSonucRef\.current = tekilYazimSonucu\("tanimlar:data", kodluYazSonRef\.current\)/.test(app), true);
  }
  // 152 urunGuncelle + 160 asorti barkodu (zincir: 160 → onUrunGuncelle = 152 urunGuncelle → saveStok sonucu)
  {
    const ug = kes("152-stok.jsx", "  function urunGuncelle(", "\n  function updateKategori");
    const ekle = kes("160-urunkarti.jsx", "const ekle = () => {", "\n            if (uygunAsortiler.length === 0");
    const kur = (sonuc, toast, yalnizUrun) => {
      let soz;
      const { urunGuncelle } = kos(ug, { items: [{ id: "p1", asortiBarkodlari: [] }], onSave: () => (soz = Promise.resolve(sonuc)), showToast: toast }, ["urunGuncelle"]);
      if (yalnizUrun) { urunGuncelle("p1", { ad: "Y" }); return soz; }
      const d = kos(ekle, { asortiForm: { renk: "__hepsi__", asortiId: "a1" }, urunRenkleri: ["Siyah", "Beyaz"], product: { id: "p1", asortiBarkodlari: [] },
        uid: (p) => `${p}-1`, onUrunGuncelle: urunGuncelle, asortiler: [{ id: "a1", barkodKodu: 3 }], barkodEksikMi: false, barkodTamamlaRef: { current: null },
        showToast: toast, setAsortiForm: () => {} }, ["ekle"]);
      d.ekle();
      return soz;
    };
    await iletiSina("152 urunGuncelle (Ürün güncellendi)", (s, t) => kur(s, t, true), "Ürün güncellendi");
    await iletiSina("160 asorti barkodu (son ileti)", (s, t) => kur(s, t, false), "2 asorti barkodu oluşturuldu");
  }
  // 300 addOrder
  {
    const kod = kes("300-uretim.jsx", "  function addOrder() {", "\n  return (");
    const kur = (sonuc, toast) => {
      let soz;
      const { addOrder } = kos(kod, { seciliUrun: { id: "p1", ad: "Model" }, uretimReceteKapisi: () => null, renk: "Siyah", uretimReceteRenkEksigi: () => null,
        bedenSecenekleri: ["40"], bedenMiktarlar: { 40: "5" }, olcuMiktarMetni: (b, m) => `${b}:${m}`, uid: (p) => `${p}-1`, enBuyukUretimNo: () => 10000,
        orders: [], cop: [], stok: [], termin: "", not: "", uretimIlkIlerleme: () => [], tanimlar: {}, onSave: () => (soz = Promise.resolve(sonuc)),
        resetForm: () => {}, setShowForm: () => {}, showToast: toast }, ["addOrder"]);
      addOrder();
      return soz;
    };
    await iletiSina("300 üretim siparişi", kur, "Üretim siparişi oluşturuldu");
  }
  // 326 formdanKaydet (yeni + düzenleme)
  {
    const kod = kes("326-teklif.jsx", "  function formdanKaydet(", "\n  function kopyala(");
    const kur = (sonuc, toast, duzen) => {
      let soz;
      const { formdanKaydet } = kos(kod, { teklifKalemHatasi: () => null, teklifler: [{ id: "t0", teklifNo: "TKL-0" }], onSave: () => (soz = Promise.resolve(sonuc)),
        showToast: toast, formuKapat: () => {}, uid: (p) => `${p}-1`, sonrakiTeklifNo: () => "TKL-1", cop: [], aktifKullanici: { ad: "a" } }, ["formdanKaydet"]);
      formdanKaydet({ cariId: "c1", tarih: "2026-12-19", kalemler: [] }, duzen ? "t0" : null);
      return soz;
    };
    await iletiSina("326 teklif oluşturma", (s, t) => kur(s, t, false), "TKL-1 oluşturuldu");
    await iletiSina("326 teklif güncelleme", (s, t) => kur(s, t, true), "TKL-0 güncellendi");
  }
  // 390 ilhamdanModelYap + modelEkle
  {
    const kod = kes("390-modelhane.jsx", "  function ilhamdanModelYap(", "\n  function asamaDegistir(");
    const kur = (sonuc, toast, ilham) => {
      let soz;
      const d = kos(kod, { sonrakiModelKodu: () => "M-7", kullaniciKaydi: E.kullaniciKaydi, uid: (p) => `${p}-1`, modeller: [], onSave: () => (soz = Promise.resolve(sonuc)),
        setAnaSekme: () => {}, setAcikModelId: () => {}, setYeni: () => {}, setYeniAcik: () => {}, yeni: { kod: "", ad: "Deneme", sezon: "", modelci: "" }, showToast: toast },
        ["ilhamdanModelYap", "modelEkle"]);
      if (ilham) d.ilhamdanModelYap({ id: "i1", modelAdi: "Deneme", gorsel: "g" }); else d.modelEkle();
      return soz;
    };
    const ad = E.kullaniciKaydi({ ad: "Deneme" }).ad;
    await iletiSina("390 model (resimden)", (s, t) => kur(s, t, true), `M-7 · ${ad} oluşturuldu`);
    await iletiSina("390 model (yeni)", (s, t) => kur(s, t, false), "M-7 açıldı");
  }
  // KALAN ÜÇ İLETİ (1.744.962): 092 koliSil, 152 updateKategori, 326 kopyala — aynı kural.
  {
    const kod = kes("092-koliler.jsx", "const koliSil = useCallback(", "\n\n  return { saveKoliler");
    const kur = (sonuc, toast) => {
      let soz;
      const { koliSil } = kos(kod, { koliler: [{ id: "k1", kod: "K-1", durum: "Hazır", kalemler: [] }], copaAt: () => {},
        saveKoliler: () => (soz = Promise.resolve(sonuc)), showToast: toast }, ["koliSil"]);
      koliSil("k1");
      return soz;
    };
    await iletiSina("092 koliSil", kur, "Koli silindi: K-1");
  }
  {
    const kod = kes("152-stok.jsx", "  function updateKategori(", "\n  function updateKapakResmi");
    const kur = (sonuc, toast) => {
      let soz;
      const { updateKategori } = kos(kod, { items: [{ id: "p1", kategori: "Hammadde" }], onSave: () => (soz = Promise.resolve(sonuc)), showToast: toast }, ["updateKategori"]);
      updateKategori("p1", "Mamul");
      return soz;
    };
    await iletiSina("152 updateKategori", kur, "Kategori güncellendi");
  }
  {
    const kod = kes("326-teklif.jsx", "  function kopyala(", "\n  function durumDegistir(");
    const kur = (sonuc, toast) => {
      let soz; const acik = [];
      const { kopyala } = kos(kod, { teklifMaskeliMi: () => false, TEKLIF_MASKELI_ISLEM_YOK: "x", uid: (p) => `${p}-1`, sonrakiTeklifNo: () => "TKL-2", teklifler: [], cop: [],
        bugun: "2026-12-19", teklifGecerlilikVarsayilani: () => "2027-01-18", aktifKullanici: { ad: "a" }, onSave: () => (soz = Promise.resolve(sonuc)),
        setDurumFiltre: () => {}, setAcikId: (i) => acik.push(i), showToast: toast, Date }, ["kopyala"]);
      kopyala({ id: "t1", teklifNo: "TKL-1", kalemler: [{ id: "k" }] });
      if (sonuc === SONUC.kabul) bekle("  326 kopya hemen açılır (değişiklik ekranda)", acik, ["tkl-1"]);
      return soz;
    };
    await iletiSina("326 teklif kopyala", kur, "TKL-1 → TKL-2 olarak kopyalandı");
  }
  // 078 planlaHammaddeSatinAlma
  {
    const kod = kes("078-planlama.jsx", "const planlaHammaddeSatinAlma = useCallback(", "\n  return { planlaUretim");
    const kur = (sonuc, toast) => {
      let soz;
      const { planlaHammaddeSatinAlma } = kos(kod, { stokOndalik: E.stokOndalik, showToast: toast, alisFiyatVeriHatasi: () => null, stok: [{ id: "h1", ad: "Deri", birim: "m" }],
        setSiparisler: (f) => f([]), sonrakiSiparisNo: () => "ALS-1", cop: [], uid: (p) => `${p}-1`, alisFiyatAlani: () => ({ birimFiyat: 5 }),
        bugunYerel: () => "2026-12-19", damgaKullaniciAdi: () => "a", yazimiIzle: E.yazimiIzle, tabloYaz: () => (soz = Promise.resolve(sonuc)) }, ["planlaHammaddeSatinAlma"]);
      planlaHammaddeSatinAlma([{ hammaddeUrunId: "h1", miktar: "10", rezervasyonlar: [{ siparisId: "s1", siparisNo: "SAT-1", miktar: 10 }] }], "c1");
      return soz;
    };
    await iletiSina("078 hammadde alış", kur, "ALS-1 hammadde alış siparişi oluşturuldu — 1 kalem");
  }
  // 157 birimiEsitle + satirBirimi
  {
    const kod = kes("157-fiyat-listesi.jsx", "  const birimiEsitle = (kurla) => {", "\n\n  // TOPLU İŞLEMİ");
    const kur = (sonuc, toast, satir) => {
      let soz;
      const d = kos(kod, { uyumsuz: [{ urunId: "p1", kayitli: 10, paraBirimi: "USD" }], kaynak: { key: "g1", ad: "Toptan", paraBirimi: "TRY" }, kurlar: {},
        fiyatlariHedefBirime: () => ({ fiyatlar: {}, paraBirimleri: {}, cevrilemeyen: 0 }), fiyatListesiYaz: () => ({ urunler: [], degisen: 1 }), stok: [], kim: "a",
        onStokKaydet: () => (soz = Promise.resolve(sonuc)), showToast: toast, pbSembol: (pb) => ({ TRY: "₺", USD: "$" }[pb] || pb) }, ["birimiEsitle", "satirBirimi"]);
      if (satir) d.satirBirimi({ urunId: "p1", kayitli: 10, paraBirimi: "TRY", urun: { ad: "Bot" } }, "USD"); else d.birimiEsitle(false);
      return soz;
    };
    await iletiSina("157 birim eşitle", (s, t) => kur(s, t, false), "1 fiyat ₺ yapıldı");
    // Satır birimi: başarı iletisi hiç yok (seçici sessizce değişir) — yalnız düşen yazma iletilir.
    for (const tur of ["kabul", "red", "bekliyor"]) {
      const m = []; await kur(SONUC[tur], (x) => m.push(x), true); await bosalt(); await bosalt();
      if (tur === "kabul") bekle("157 satır birimi · kabul: ileti yok (eskisi gibi)", m.length, 0);
      else bekle(`157 satır birimi · ${tur}: "Bot" fiyat birimi KAYDEDİLMEDİ / SAYILMAZ iletisi`, [m.length, /"Bot" fiyat birimi/.test(m[0] || ""), /KAYDEDİLMEDİ|SAYILMAZ/.test(m[0] || "")], [1, true, true]);
    }
  }
  process.exitCode = hata;
  console.log(hata ? "BAŞARISIZ" : "tamam");
})().catch((e) => { console.log(e); process.exitCode = 1; });
