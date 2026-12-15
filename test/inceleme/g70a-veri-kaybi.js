// 7-0a VERİ KAYBI ÖLÇÜMÜ (238 2. sürüm, kullanıcı 15 Aralık: "Önce yalnız veri kaybı ölçümünü yap: normal kayıt, bekleyen yazmanın tekrarı
// ve Tanımlar birleştirmesinde gizli/eksik alanların etkisini göster … henüz okuma haklarını kapatma veya gizlilik kodunu uygulama").
//
// NE ÖLÇÜLÜR: model 1 istemcisinin GERÇEK yazma kodu (test/erp.cjs — `tabloYaz`, `tekilYaz`, açılıştaki bekleyen defter adımları) Node'da
// çalışır; istekleri `gercek-pg-kopru.js` (PostgREST alt kümesi) üzerinden canlıya hizalı yerel kopyaya (den210 → g70a_<pid>) gider —
// RLS, b3a / b3a2 alan korumaları, sürüm tetikleyicileri gerçek. İstemci nesnesindeki mali alan üç biçimde verilir:
//   tam   : bugünkü okuma (alan dolu)                           — denetim satırı
//   eksik : alan nesnede YOK (maskeli görünüm sütunu / anahtarı hiç vermezse)
//   null  : alan null (maskeli görünüm `case when … then sütun end` → null)
// Kullanıcı yalnız MALİ OLMAYAN bir değişiklik yapar (ürün / cari adı, personel adı, ara proses adı). Sonra sunucudaki değer okunur.
// Hiçbir gizlilik kodu yok, hiçbir okuma kapatılmadı: "eksik" ve "null" bugün henüz OLUŞMUYOR — maskeleme açılırsa ne olacağının ölçüsü.
// Yalnız yerel PostgreSQL; Supabase'e / canlıya bağlanılmaz.
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const ERP = path.join(__dirname, "..", "erp.cjs");
const SABLON = process.env.G70_SABLON || "den210";
const DB = `g70a_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;

// ---- tarayıcı ortamı taklidi: tek bellek (uygulama kapanıp açılınca localStorage KALIR, modül belleği ölür) ----
const bellek = {};
const depo = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window = global.window || {};
global.window.localStorage = depo; global.localStorage = depo;
global.window.__supabaseYenidenDenemeMs = [];
let ag = "var";
let kopru;
global.fetch = async (url, sec = {}) => {
  if (ag === "yok") throw new TypeError("Failed to fetch");
  const bas = {}; Object.entries(sec.headers || {}).forEach(([k, v]) => { bas[k.toLowerCase()] = v; });
  const y = await kopru.__yanitla({ url: () => String(url), method: () => sec.method || "GET", headers: () => bas, postData: () => (sec.body == null ? null : String(sec.body)) });
  const govde = y.body == null ? "" : String(y.body);
  const hb = Object.fromEntries(Object.entries(y.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  return { ok: y.status < 400, status: y.status, headers: { get: (k) => hb[String(k).toLowerCase()] ?? null }, json: async () => (govde ? JSON.parse(govde) : null), text: async () => govde };
};
let E;
const ac = (eposta) => {
  if (eposta) depo.setItem("atolye:oturum", JSON.stringify({ erisim: `yerel-test:${eposta}`, yenileme: `yerel-test:${eposta}`, sonaErme: Date.now() + 864e5, eposta }));
  delete require.cache[ERP]; E = require(ERP); E.yazmaOturumuAyarla("acik"); return E;
};
const temizle = () => Object.keys(bellek).forEach((k) => delete bellek[k]);

// ---- okuma tarafının dönüşümü (045 `alanAdi` + `ekiKokeAc`) ----
const ISTISNA = { not_metni: "not", fiyat: "birimFiyat", min_stok: "minStok" };
const alanAdi = (s) => ISTISNA[s] || s.replace(/_([a-z])/g, (_, h) => h.toUpperCase());
const nesne = (r) => { const k = {}; Object.entries(r).forEach(([s, v]) => { if (s !== "ek") k[alanAdi(s)] = v; });
  const ek = r.ek && typeof r.ek === "object" ? Object.fromEntries(Object.entries(r.ek).filter(([a]) => !a.startsWith("__"))) : {};
  return { ...ek, ...k }; };

const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const satirOku = (tablo, id) => JSON.parse(sql(`select row_to_json(t) from public.${tablo} t where id='${id}'`) || "null");

const KULLANICILAR = {
  // Yönetici OLMAYAN iki rol. "fiyatli": fiyat / cari / tanımlar düzenleme yetkisi var (bugün fiyatı görür ve değiştirebilir).
  // "stokcu": yalnız stok kaydetme + düzenleme (bugün fiyatı GÖRÜR — okuma açık — ama b3a2 fiyat değiştirmesini reddeder).
  fiyatli: { id: "g70-u1", ad: "G70 Fiyatlı", kullaniciAdi: "g70fiyatli", eposta: "g70fiyatli@atolye.local", rol: "Kullanıcı", moduller: ["stok", "siparis", "muhasebe", "cari", "tanimlar"] },
  stokcu: { id: "g70-u2", ad: "G70 Stokçu", kullaniciAdi: "g70stokcu", eposta: "g70stokcu@atolye.local", rol: "Kullanıcı", moduller: ["stok"] },
};
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "planlama", "depo", "rapor"];
const kayitli = (u) => ({ id: u.id, ad: u.ad, kullaniciAdi: u.kullaniciAdi, eposta: u.eposta, rol: u.rol,
  yetkiler: Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: u.moduller.includes(m), duzenleme: u.moduller.includes(m), silme: false }])) });

// ---- fikstür ----
const URUN0 = { alis_fiyati: 100, satis_fiyati: 150, proses_ucretleri: { Kesim: 12.5 }, ek: { araProsesUcretleri: { Boya: 3 }, notG70: "korunmalı" } };
const CARI0 = { fiyat_grubu: "FG-G70", ek: { fiyatGrubuId: "FG-G70", whatsapp: "x" } };
const MAAS0 = 45000, ARA_UCRET0 = 7.5;
function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', coalesce(veri->'kullanicilar','[]'::jsonb) || '${JSON.stringify(Object.values(KULLANICILAR).map(kayitli))}'::jsonb) where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, satis_fiyati, proses_ucretleri, ek, surum)
       values ('g70-urun', 'G70 Deri', 'Hammadde', 'adet', 'Serbest', 0, 0, '{}', '{}', 1)`);
  sql(`insert into public.cariler (id, unvan, tip, para_birimi, fiyat_grubu, ek, surum) values ('g70-cari', 'G70 Cari', 'Müşteri', 'TRY', null, '{}', 1)`);
  // Tanımlar: bir bölüm + maaşlı personel + ücretli ara proses (yoksa ekle; kimlikler sabit)
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bolumler}', coalesce(veri->'bolumler','[]'::jsonb) ||
         '[{"id":"g70-bolum","ad":"G70 Bölüm","personel":[{"id":"g70-p1","ad":"G70 Usta","maas":${MAAS0}}]}]'::jsonb),
         '{araProsesler}', coalesce(veri->'araProsesler','[]'::jsonb) || '[{"id":"g70-ap","ad":"G70 Boya","ucret":${ARA_UCRET0}}]'::jsonb) where id='tekil'`);
}
function urunSifirla() {
  sql(`update public.urunler set ad='G70 Deri', alis_fiyati=${URUN0.alis_fiyati}, satis_fiyati=${URUN0.satis_fiyati},
       proses_ucretleri='${JSON.stringify(URUN0.proses_ucretleri)}', ek='${JSON.stringify(URUN0.ek)}' where id='g70-urun'`);
}
function cariSifirla() { sql(`update public.cariler set unvan='G70 Cari', fiyat_grubu='${CARI0.fiyat_grubu}', ek='${JSON.stringify(CARI0.ek)}' where id='g70-cari'`); }
function tanimSifirla() {
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bolumler}', (select jsonb_agg(case when b->>'id'='g70-bolum'
         then '{"id":"g70-bolum","ad":"G70 Bölüm","personel":[{"id":"g70-p1","ad":"G70 Usta","maas":${MAAS0}}]}'::jsonb else b end) from jsonb_array_elements(veri->'bolumler') b)),
         '{araProsesler}', (select jsonb_agg(case when a->>'id'='g70-ap' then '{"id":"g70-ap","ad":"G70 Boya","ucret":${ARA_UCRET0}}'::jsonb else a end)
         from jsonb_array_elements(veri->'araProsesler') a)) where id='tekil'`);
}

// ---- maskeleme taklidi (istemci nesnesi) ----
const URUN_GIZLI = ["alisFiyati", "satisFiyati", "prosesUcretleri", "araProsesUcretleri"];
const maskele = (o, bicim, alanlar) => { const k = { ...o };
  alanlar.forEach((a) => { if (bicim === "eksik") delete k[a]; else if (bicim === "null") k[a] = null; }); return k; };
const urunDurumu = () => { const r = satirOku("urunler", "g70-urun");
  return { ad: r.ad, alis: Number(r.alis_fiyati), satis: Number(r.satis_fiyati), proses: JSON.stringify(r.proses_ucretleri), araProses: JSON.stringify((r.ek || {}).araProsesUcretleri ?? null), notG70: (r.ek || {}).notG70 ?? null }; };
const cariDurumu = () => { const r = satirOku("cariler", "g70-cari"); return { unvan: r.unvan, fiyat_grubu: r.fiyat_grubu, ekFG: (r.ek || {}).fiyatGrubuId ?? null }; };
const tanimDurumu = () => { const v = JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
  const p = ((v.bolumler || []).find((b) => b.id === "g70-bolum") || {}).personel || []; const a = (v.araProsesler || []).find((x) => x.id === "g70-ap") || {};
  return { personelAd: (p[0] || {}).ad, maas: (p[0] || {}).maas ?? null, apAd: a.ad, apUcret: a.ucret ?? null }; };

const satirlar = [];
const kaydet = (o) => { satirlar.push(o); console.log(JSON.stringify(o)); };
const sonuc = (r) => (r && r.ok ? "yazıldı" : `ret/bekliyor: ${String((r && r.hata) || "").slice(0, 120)}`);
const kayipUrun = (d) => [d.alis !== 100 && `alış ${100}→${d.alis}`, d.satis !== 150 && `satış ${150}→${d.satis}`,
  d.proses !== JSON.stringify(URUN0.proses_ucretleri) && `proses_ucretleri ${JSON.stringify(URUN0.proses_ucretleri)}→${d.proses}`,
  d.araProses !== JSON.stringify(URUN0.ek.araProsesUcretleri) && `ek.araProsesUcretleri →${d.araProses}`].filter(Boolean);

async function normalKayit(kul, bicim, surumlu) {
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const r0 = satirOku("urunler", "g70-urun");
  const o = maskele(nesne(r0), bicim, URUN_GIZLI);
  E.tabloBaslangicTam("urunler", [o]);
  if (surumlu) E.surumleriYukle("urunler", [{ id: o.id, surum: r0.surum }]);
  const r = await E.tabloYaz("stok:items", "urunler", [{ ...o, ad: "G70 Deri (yeni ad)" }]);
  const d = urunDurumu();
  kaydet({ yol: surumlu ? "N normal kayıt (PATCH, sürüm koşullu)" : "P sürümü bilinmeyen kayıt (POST merge-duplicates)", tablo: "urunler", kullanici: kul, bicim,
    istemci: sonuc(r), adYazildi: d.ad === "G70 Deri (yeni ad)", kayip: kayipUrun(d), korunan_ek_notG70: d.notG70 });
}

async function bekleyenTekrar(kul, bicim) {
  // 1. oturum: maskeli okuma → mali olmayan değişiklik → AĞ YOK → yazma düşer → bekleyen defter + yerel kopya
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const r0 = satirOku("urunler", "g70-urun");
  const o = maskele(nesne(r0), bicim, URUN_GIZLI);
  E.tabloBaslangicTam("urunler", [o]); E.surumleriYukle("urunler", [{ id: o.id, surum: r0.surum }]);
  const yeni = { ...o, ad: "G70 Deri (çevrimdışı ad)" };
  ag = "yok"; const r1 = await E.tabloYaz("stok:items", "urunler", [yeni]); ag = "var";
  const defterde = !!E.bekleyenYazmalariOku()["stok:items"];
  // 2. oturum (uygulama kapanıp açıldı: modül belleği ölü, localStorage + yerel kopya duruyor) — 090 açılış sırası:
  //    bulut okunur (maskeli okuma → aynı biçim), yerel kopya esas alınır (yereliBulutlaBirlestir), taban buluttan (tabloBaslangicBekleyen),
  //    sürümler yüklenir (bekleyenSurumleriUygula içinde), sonra dakikalık gönderim aynı tabloYaz'ı yerel durumla çağırır.
  ac(KULLANICILAR[kul].eposta);
  const rb = satirOku("urunler", "g70-urun");
  const bulut = [maskele(nesne(rb), bicim, URUN_GIZLI)];
  const yerel = JSON.parse(depo.getItem("stok:items") || "null") || [yeni];
  const durum = E.yereliBulutlaBirlestir(yerel, bulut, "urunler");
  E.tabloBaslangicBekleyen("urunler", bulut, durum);
  E.surumleriYukle("urunler", [{ id: rb.id, surum: rb.surum }]);
  const r2 = await E.tabloYaz("stok:items", "urunler", durum);
  const d = urunDurumu();
  kaydet({ yol: "B bekleyen yazmanın açılışta tekrarı", tablo: "urunler", kullanici: kul, bicim, ilkDeneme: sonuc(r1), defterde, tekrar: sonuc(r2),
    adYazildi: d.ad === "G70 Deri (çevrimdışı ad)", kayip: kayipUrun(d) });
}

async function bekleyenBayat(kul) {
  // Maskeleme YOK (bugün). Bekleyen kayıt alınırken (çevrimdışı ad değişikliği, yerel kopyada alış 100) Yönetici sunucuda alışı 120 yapar.
  // Açılışta bekleyen tekrar: eski 100 Yönetici'nin 120'sini ezer mi?
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const r0 = satirOku("urunler", "g70-urun");
  const o = nesne(r0);
  E.tabloBaslangicTam("urunler", [o]); E.surumleriYukle("urunler", [{ id: o.id, surum: r0.surum }]);
  const yeni = { ...o, ad: "G70 Deri (çevrimdışı ad)" };
  ag = "yok"; await E.tabloYaz("stok:items", "urunler", [yeni]); ag = "var";
  sql("update public.urunler set alis_fiyati = 120 where id='g70-urun'");   // başka cihaz / Yönetici (postgres = b3a2 serbest)
  ac(KULLANICILAR[kul].eposta);
  const rb = satirOku("urunler", "g70-urun");
  const bulut = [nesne(rb)];
  const yerel = JSON.parse(depo.getItem("stok:items") || "null") || [yeni];
  const durum = E.yereliBulutlaBirlestir(yerel, bulut, "urunler");
  E.tabloBaslangicBekleyen("urunler", bulut, durum);
  E.surumleriYukle("urunler", [{ id: rb.id, surum: rb.surum }]);
  const r2 = await E.tabloYaz("stok:items", "urunler", durum);
  const d = urunDurumu();
  kaydet({ yol: "B' bayat bekleyen kayıt, arada başkası fiyatı değiştirdi (maskeleme yok)", tablo: "urunler", kullanici: kul, bicim: "tam",
    tekrar: sonuc(r2), cakisma: !!(r2 && r2.cakisma), adYazildi: d.ad === "G70 Deri (çevrimdışı ad)", alisSonra: d.alis, beklenen: "120 korunur" });
}

async function cariKayit(kul, bicim) {
  cariSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const r0 = satirOku("cariler", "g70-cari");
  const o = { ...maskele(nesne(r0), bicim, ["fiyatGrubu", "fiyatGrubuId"]), hareketler: [] };
  E.tabloBaslangicTam("cariler", [o]); E.surumleriYukle("cariler", [{ id: o.id, surum: r0.surum }]);
  const r = await E.tabloYaz("cari:data", "cariler", [{ ...o, telefon: "0500 000 00 00" }]);
  const d = cariDurumu();
  kaydet({ yol: "N normal kayıt (PATCH)", tablo: "cariler", kullanici: kul, bicim, istemci: sonuc(r),
    degisiklikYazildi: !!satirOku("cariler", "g70-cari").telefon, kayip: [d.fiyat_grubu !== CARI0.fiyat_grubu && `fiyat_grubu FG-G70→${d.fiyat_grubu}`, d.ekFG !== "FG-G70" && `ek.fiyatGrubuId FG-G70→${d.ekFG}`].filter(Boolean) });
  sql("update public.cariler set telefon=null where id='g70-cari'");
}

const tanimMaskele = (v, bicim) => { const k = JSON.parse(JSON.stringify(v));
  (k.bolumler || []).forEach((b) => (b.personel || []).forEach((p) => { if (bicim === "eksik") delete p.maas; else if (bicim === "null") p.maas = null; }));
  (k.araProsesler || []).forEach((a) => { if (bicim === "eksik") delete a.ucret; else if (bicim === "null") a.ucret = null; });
  return k; };
async function tanimKayit(kul, bicim, degisiklik) {
  // Taban (bu cihazın bildiği sunucu hâli) ve ekran AYNI biçimde (maskeli okumada ikisi de maskeli gelir).
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const v0 = JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
  const maskeliVeri = (v) => { const k = JSON.parse(JSON.stringify(v));
    (k.bolumler || []).forEach((b) => (b.personel || []).forEach((p) => { if (bicim === "eksik") delete p.maas; else if (bicim === "null") p.maas = null; }));
    (k.araProsesler || []).forEach((a) => { if (bicim === "eksik") delete a.ucret; else if (bicim === "null") a.ucret = null; });
    return k; };
  const taban = maskeliVeri(v0);
  E.tekilTabanAyarla("tanimlar", taban);
  const yeni = JSON.parse(JSON.stringify(taban));
  if (degisiklik === "personel adı") yeni.bolumler.find((b) => b.id === "g70-bolum").personel[0].ad = "G70 Usta (yeni ad)";
  if (degisiklik === "ara proses adı") yeni.araProsesler.find((a) => a.id === "g70-ap").ad = "G70 Boya (yeni ad)";
  if (degisiklik === "ilgisiz anahtar") yeni.siparisSezonlari = [...(yeni.siparisSezonlari || []), "G70 Sezon"];
  let hata = "";
  try { await E.tekilYaz("tanimlar:data", "tanimlar", yeni); } catch (e) { hata = String(e.message || e).slice(0, 120); }
  const d = tanimDurumu();
  const bek = E.bekleyenYazmalariOku()["tanimlar:data"];
  kaydet({ yol: "T Tanımlar üç yönlü birleştirme + sürüm koşullu yazma", tablo: "tanimlar", kullanici: kul, bicim, degisiklik,
    istemci: hata || (bek ? `bekliyor: ${String(bek.hata || "").slice(0, 120)}` : "yazıldı"),
    degisiklikYazildi: degisiklik === "personel adı" ? d.personelAd === "G70 Usta (yeni ad)" : degisiklik === "ara proses adı" ? d.apAd === "G70 Boya (yeni ad)"
      : JSON.parse(sql("select veri->'siparisSezonlari' from public.tanimlar where id='tekil'") || "[]").includes("G70 Sezon"),
    kayip: [d.maas !== MAAS0 && `maaş ${MAAS0}→${d.maas}`, d.apUcret !== ARA_UCRET0 && `ara proses ücreti ${ARA_UCRET0}→${d.apUcret}`].filter(Boolean) });
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{siparisSezonlari}', coalesce((select jsonb_agg(s) from jsonb_array_elements(veri->'siparisSezonlari') s where s <> '"G70 Sezon"'), '[]'::jsonb)) where id='tekil'`);
}

async function tanimTabansiz(kul, bicim) {
  // Taban HİÇ kurulmamış (bu oturumda Tanımlar buluttan okunamadı / kurulmadı): tekilYaz tabansız üç yönlü birleştirme yapar.
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const v0 = JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
  const yeni = tanimMaskele(v0, bicim);
  yeni.bolumler.find((b) => b.id === "g70-bolum").personel[0].ad = "G70 Usta (yeni ad)";
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", yeni); } catch (e) { hata = String(e.message || e).slice(0, 120); }
  const d = tanimDurumu(); const bek = E.bekleyenYazmalariOku()["tanimlar:data"];
  kaydet({ yol: "T0 Tanımlar tabansız yazma", tablo: "tanimlar", kullanici: kul, bicim, degisiklik: "personel adı",
    istemci: hata || (bek ? `bekliyor: ${String(bek.hata || "").slice(0, 120)}` : "yazıldı"), degisiklikYazildi: d.personelAd === "G70 Usta (yeni ad)",
    kayip: [d.maas !== MAAS0 && `maaş ${MAAS0}→${d.maas}`, d.apUcret !== ARA_UCRET0 && `ara proses ücreti ${ARA_UCRET0}→${d.apUcret}`].filter(Boolean) });
}
async function tanimBekleyen(kul, bicim) {
  // Tanımlar yazması AĞ YOKKEN düşer → bekleyen + saklı taban. Açılış (090 Tanımlar dalı): yerel kopya + saklı taban + bulut (maskeli)
  // uzlaştırılır, sonra dakikalık gönderim tekilYaz'ı çağırır.
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta);
  const v0 = JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
  const taban = tanimMaskele(v0, bicim); E.tekilTabanAyarla("tanimlar", taban);
  const yeni = JSON.parse(JSON.stringify(taban)); yeni.bolumler.find((b) => b.id === "g70-bolum").personel[0].ad = "G70 Usta (çevrimdışı ad)";
  ag = "yok"; try { await E.tekilYaz("tanimlar:data", "tanimlar", yeni); } catch (e) { /* düşen yazma */ } ag = "var";
  const defterde = !!E.bekleyenYazmalariOku()["tanimlar:data"];
  ac(KULLANICILAR[kul].eposta);
  const bulutT = tanimMaskele(JSON.parse(sql("select veri from public.tanimlar where id='tekil'")), bicim);
  E.tekilTabanAyarla("tanimlar", bulutT);
  const yerelT = JSON.parse(depo.getItem("tanimlar:data") || "null") || yeni;
  const sakli = E.tanimBekleyenTabanOku();
  const tb = sakli !== undefined ? sakli : (E.tanimTabanKayipMi() ? E.tanimKayipTaban(yerelT, bulutT) : E.tabansizTaban(yerelT, bulutT));
  let durum;
  if (E.tanimCakismalari(yerelT, bulutT, tb).length > 0) { durum = yerelT; E.tekilTabanAyarla("tanimlar", tb); }
  else durum = E.tanimlarUzlastir(yerelT, bulutT, tb, E.tanimSilinenleriOku()).tanimlar;
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", durum, { tetikleyen: "yeniden deneme" }); } catch (e) { hata = String(e.message || e).slice(0, 120); }
  const d = tanimDurumu(); const bek = E.bekleyenYazmalariOku()["tanimlar:data"];
  kaydet({ yol: "TB Tanımlar bekleyen yazmanın açılışta tekrarı", tablo: "tanimlar", kullanici: kul, bicim, degisiklik: "personel adı", defterde, sakliTaban: sakli !== undefined,
    istemci: hata || (bek ? `bekliyor: ${String(bek.hata || "").slice(0, 120)}` : "yazıldı"), degisiklikYazildi: d.personelAd === "G70 Usta (çevrimdışı ad)",
    kayip: [d.maas !== MAAS0 && `maaş ${MAAS0}→${d.maas}`, d.apUcret !== ARA_UCRET0 && `ara proses ücreti ${ARA_UCRET0}→${d.apUcret}`].filter(Boolean) });
}

(async () => {
  let rc = 0;
  try {
    fiksturKur();
    kopru = kopruKur({ veritabani: DB });
    console.log(`# 7-0a veri kaybı ölçümü — şablon ${SABLON}, veritabanı ${DB}, istemci test/erp.cjs`);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"]) await normalKayit(kul, bicim, true);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik"]) await normalKayit(kul, bicim, false);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"]) await bekleyenTekrar(kul, bicim);
    for (const kul of ["fiyatli", "stokcu"]) await bekleyenBayat(kul);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"]) await cariKayit(kul, bicim);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"])
      for (const deg of ["personel adı", "ara proses adı", "ilgisiz anahtar"]) await tanimKayit(kul, bicim, deg);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"]) await tanimTabansiz(kul, bicim);
    for (const kul of ["fiyatli", "stokcu"]) for (const bicim of ["tam", "eksik", "null"]) await tanimBekleyen(kul, bicim);
  } catch (e) { console.log("BEKLENMEYEN HATA:", e && e.stack); rc = 1; }
  finally {
    try { await kopru.kapat(); } catch (e) { /* */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (e) { /* */ }
  }
  const kayipli = satirlar.filter((s) => (s.kayip || []).length);
  console.log(`# özet: ${satirlar.length} senaryo, mali değer kaybı olan ${kayipli.length}`);
  process.exit(rc);
})();
