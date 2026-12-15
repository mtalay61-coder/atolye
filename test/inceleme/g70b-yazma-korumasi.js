// 7-0a YAZMA KORUMASI SINAMASI (239, kullanıcı 15 Aralık K-9…K-14: "yalnız 7-0a yazma korumasını yerelde uygula ve sına. Ölçülmeyen yazma
// yollarını da dahil et; eski ve yeni ölçümde kayıp sıfır, yetkili temizleme başarılı olsun. Okuma haklarını henüz kapatma.").
//
// NE ÖLÇÜLÜR: model 1 istemcisinin GERÇEK yazma kodu (G70_ERP, varsayılan test/erp.cjs) Node'da çalışır; istekler gercek-pg-kopru.js üzerinden
// canlıya hizalı yerel kopyaya (den210 → g70b_<pid>) gider. G70_M70A=1 ise stok-v2/model2/M7-0a-yazma-korumasi.sql kurulur.
// OKUMA MASKESİ TAKLİDİ: köprünün `ayar.okumaSuzgeci` kancası seçilen test kullanıcılarına giden GET yanıtından mali alanları çıkarır —
// Tanımlar dahil (eski g70a'da Tanımlar birleştirmesi buluttan MASKESİZ okuyordu; o ölçüm iyimserdi). Maskeleme biçimleri:
//   tam        : maskeleme yok (bugünkü okuma)
//   eksik      : alan / anahtar yanıtta YOK, gizli listesi yok
//   gizli      : alan yok + satırda `gizli_alanlar` listesi (önerilen 7-0b biçimi)
//   gizliNull  : alan null + `gizli_alanlar` listesi (null'lı maske biçimi — liste olmadan null "açık temizleme" sayılır)
// Tanımlar'da liste yok: maske anahtarı kaldırır (eksik); "gizli"/"gizliNull" Tanımlar'da "eksik" gibi uygulanır.
// Kullanıcı yalnız MALİ OLMAYAN değişiklik yapar; sonra sunucudaki mali değer okunur. Ayrıca: yetkili açık temizleme, yetkisiz açık
// değişiklik, uretim ek / atama tamir ücreti / kalem fiyatı (alt_yaz ve REST), K-9 karışık Tanımlar tabanı.
// Yalnız yerel PostgreSQL; Supabase'e / canlıya bağlanılmaz. Hiçbir okuma hakkı kapatılmaz (maske yalnız bu sınamanın köprüsünde).
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const ERP = process.env.G70_ERP || path.join(__dirname, "..", "erp.cjs");
const SABLON = process.env.G70_SABLON || "den210";
const M70A = process.env.G70_M70A !== "0";
// G70_COCUK_REST=1: canlıya hizalı tabanda çocuk tablolara (uretim_atamalari, siparis_kalemleri) authenticated'ın yalnız SELECT'i
// var; REST çocuk yolu orada reddedilir (kapalı yol). Bu bayrak YALNIZ sınama kopyasında INSERT/UPDATE/DELETE verir ki istemci
// süzgecinin REST paketlemesi de ölçülsün. Canlıyı temsil etmez (seçim).
const COCUK_REST = process.env.G70_COCUK_REST === "1";
const M70A_SQL = path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0a-yazma-korumasi.sql");
const DB = `g70b_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;

// ---- tarayıcı ortamı taklidi (g70a ile aynı) ----
const bellek = {};
const depo = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window = global.window || {};
global.window.localStorage = depo; global.localStorage = depo;
global.window.__supabaseYenidenDenemeMs = [];
let ag = "var";
// YANIT KAYBI (R): >0 iken sıradaki ana tablo yazması (rpc/korumali_yaz ya da urunler PATCH/POST) sunucuda İŞLENİR, yanıtı istemciye ulaşmaz.
let yanitKopar = 0;
let kopru;
const istekler = [];
global.fetch = async (url, sec = {}) => {
  if (ag === "yok") throw new TypeError("Failed to fetch");
  const bas = {}; Object.entries(sec.headers || {}).forEach(([k, v]) => { bas[k.toLowerCase()] = v; });
  if ((sec.method || "GET") !== "GET") istekler.push({ m: sec.method, yol: String(url).replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), govde: sec.body == null ? "" : String(sec.body) });
  const y = await kopru.__yanitla({ url: () => String(url), method: () => sec.method || "GET", headers: () => bas, postData: () => (sec.body == null ? null : String(sec.body)) });
  if (yanitKopar > 0 && y.status < 400 && (/\/rpc\/korumali_yaz/.test(String(url)) || (/\/urunler(\?|$)/.test(String(url)) && (sec.method || "GET") !== "GET"))) {
    yanitKopar--; throw new TypeError("Failed to fetch");   // işlendi, yanıt koptu
  }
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
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const satirOku = (tablo, id) => JSON.parse(sql(`select row_to_json(t) from public.${tablo} t where id='${id}'`) || "null");

// ---- kullanıcılar (test kimlikleri; gerçek kişi / e-posta yok) ----
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "planlama", "depo", "rapor"];
const KULLANICILAR = {
  fiyatli: { id: "g70-u1", ad: "G70 Fiyatlı", kullaniciAdi: "g70fiyatli", eposta: "g70fiyatli@atolye.local", rol: "Kullanıcı", moduller: ["stok", "siparis", "muhasebe", "cari", "tanimlar"] },
  stokcu: { id: "g70-u2", ad: "G70 Stokçu", kullaniciAdi: "g70stokcu", eposta: "g70stokcu@atolye.local", rol: "Kullanıcı", moduller: ["stok"] },
  genis: { id: "g70-u3", ad: "G70 Geniş", kullaniciAdi: "g70genis", eposta: "g70genis@atolye.local", rol: "Kullanıcı", moduller: MODS },
};
const kayitli = (u) => ({ id: u.id, ad: u.ad, kullaniciAdi: u.kullaniciAdi, eposta: u.eposta, rol: u.rol,
  yetkiler: Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: u.moduller.includes(m), duzenleme: u.moduller.includes(m), silme: false }])) });

// ---- okuma maskesi taklidi (köprü kancası) ----
const MASKE = { bicim: "tam", kime: new Set() };
const URUN_KOLON = ["alis_fiyati", "satis_fiyati", "fiyat_kurallari", "proses_ucretleri"], URUN_EK = ["araProsesUcretleri"];
const MASKE_TANIM = {
  urunler: { kolon: URUN_KOLON, ek: URUN_EK }, cariler: { kolon: ["fiyat_grubu"], ek: ["fiyatGrubuId"] },
  uretim: { kolon: [], ek: ["bolumTahakkuklari", "prosesUcretleri"] }, siparis_kalemleri: { kolon: ["fiyat"], ek: [] }, uretim_atamalari: { kolon: ["tamir_ucret"], ek: [] },
};
function okumaSuzgeci(eposta, tablo, satirlar) {
  if (MASKE.bicim === "tam" || !eposta || !MASKE.kime.has(eposta) || !Array.isArray(satirlar)) return satirlar;
  if (tablo === "tanimlar") return satirlar.map((r) => (r && r.veri ? { ...r, veri: tanimMaskele(r.veri) } : r));
  const t = MASKE_TANIM[tablo]; if (!t) return satirlar;
  const nullu = MASKE.bicim === "gizliNull", liste = MASKE.bicim !== "eksik";
  return satirlar.map((r) => {
    const k = { ...r }; const gizli = [];
    t.kolon.forEach((c) => { if (c in k) { if (nullu) k[c] = null; else delete k[c]; gizli.push(c); } });
    if (k.ek && typeof k.ek === "object") { const ek = { ...k.ek }; t.ek.forEach((a) => { if (a in ek) { if (nullu) ek[a] = null; else delete ek[a]; } gizli.push(`ek.${a}`); }); k.ek = ek; }
    if (liste) k.gizli_alanlar = gizli;
    return k;
  });
}
function tanimMaskele(v) { const k = JSON.parse(JSON.stringify(v));
  (k.bolumler || []).forEach((b) => (b.personel || []).forEach((p) => { delete p.maas; }));
  (k.araProsesler || []).forEach((a) => { delete a.ucret; });
  (k.fiyatGruplari || []).forEach((g) => { delete g.marj; });
  return k; }
const maskeAc = (bicim, kul) => { MASKE.bicim = bicim; MASKE.kime = new Set(kul ? [KULLANICILAR[kul].eposta] : []); };

// İstemci nesnesini KÖPRÜDEN (maskeli olabilir) okur — uygulamanın okuma dönüşümüyle (045 kayitaCevir + ekiKokeAc).
async function kopruOku(eposta, sorgu) {
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${sorgu}`, method: () => "GET", headers: () => ({ authorization: `Bearer yerel-test:${eposta}` }), postData: () => null });
  return JSON.parse(y.body);
}
const nesne = (r) => E.ekiKokeAc(E.kayitaCevir(r));
async function urunOku(kul) { const r = (await kopruOku(KULLANICILAR[kul].eposta, "urunler?id=eq.g70-urun&select=*"))[0]; return { o: { ...nesne(r), variants: [], hareketler: [] }, surum: satirOku("urunler", "g70-urun").surum }; }
async function cariOku(kul) { const r = (await kopruOku(KULLANICILAR[kul].eposta, "cariler?id=eq.g70-cari&select=*"))[0]; return { o: { ...nesne(r), hareketler: [] }, surum: satirOku("cariler", "g70-cari").surum }; }
async function uretimOku(kul) {
  const e = KULLANICILAR[kul].eposta;
  const u = (await kopruOku(e, "uretim?id=eq.g70-uretim&select=*"))[0];
  const at = await kopruOku(e, "uretim_atamalari?uretim_id=eq.g70-uretim&select=*");
  const o = nesne(u);
  o.prosesIlerleme = (o.prosesIlerleme || []).map((p) => ({ ...p, atamalar: at.filter((a) => a.proses === p.proses).map(nesne) }));
  return { o, surum: satirOku("uretim", "g70-uretim").surum };
}
async function siparisOku(kul) {
  const e = KULLANICILAR[kul].eposta;
  const s = (await kopruOku(e, "siparisler?id=eq.g70-sip&select=*"))[0];
  const kl = await kopruOku(e, "siparis_kalemleri?siparis_id=eq.g70-sip&select=*");
  return { o: { ...nesne(s), kalemler: kl.sort((a, b) => (a.sira || 0) - (b.sira || 0)).map(nesne) }, surum: satirOku("siparisler", "g70-sip").surum };
}

// ---- fikstür ----
const URUN0 = { alis_fiyati: 100, satis_fiyati: 150, proses_ucretleri: { Kesim: 12.5 }, ek: { araProsesUcretleri: { Boya: 3 }, notG70: "korunmalı" } };
const CARI0 = { fiyat_grubu: "FG-G70", ek: { fiyatGrubuId: "FG-G70", whatsapp: "x" } };
const URETIM0_EK = { bolumTahakkuklari: { "g70-bolum": { tutar: 100 } }, prosesUcretleri: { Kesim: 5 }, notG70: "korunmalı" };
const TAMIR0 = 25, FIYAT0 = 40;
const MAAS0 = 45000, ARA_UCRET0 = 7.5, MARJ0 = 20;
const TANIM0 = { bolum: { id: "g70-bolum", ad: "G70 Bölüm", personel: [{ cariId: "g70-cari-p", maas: MAAS0 }] },
  ap: { id: "g70-ap", ad: "G70 Boya", cariId: "g70-cari-f", ucret: ARA_UCRET0 }, fg: { id: "g70-fg", ad: "G70 FG", tip: "yuzde", paraBirimi: "TRY", marj: MARJ0 } };
function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  if (M70A) execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${M70A_SQL}`);
  if (COCUK_REST) execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1`, { input: "grant insert, update, delete on public.uretim_atamalari, public.siparis_kalemleri to authenticated;" });
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', coalesce(veri->'kullanicilar','[]'::jsonb) || '${JSON.stringify(Object.values(KULLANICILAR).map(kayitli))}'::jsonb) where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, satis_fiyati, proses_ucretleri, ek, surum)
       values ('g70-urun', 'G70 Deri', 'Hammadde', 'adet', 'Serbest', 0, 0, '{}', '{}', 1)`);
  sql(`insert into public.cariler (id, unvan, tip, para_birimi, fiyat_grubu, ek, surum) values ('g70-cari', 'G70 Cari', 'Müşteri', 'TRY', null, '{}', 1)`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri,
         '{bolumler}', coalesce(veri->'bolumler','[]'::jsonb) || '[${JSON.stringify(TANIM0.bolum)}]'::jsonb),
         '{araProsesler}', coalesce(veri->'araProsesler','[]'::jsonb) || '[${JSON.stringify(TANIM0.ap)}]'::jsonb),
         '{fiyatGruplari}', coalesce(veri->'fiyatGruplari','[]'::jsonb) || '[${JSON.stringify(TANIM0.fg)}]'::jsonb) where id='tekil'`);
  sql(`insert into public.uretim (id, siparis_no, urun_id, model, adet, proses_ilerleme, ek, surum)
       values ('g70-uretim', 'G70-1', 'g70-urun', 'G70 Model', 1, '[{"proses":"Kesim"}]', '{}', 1)`);
  sql(`insert into public.uretim_atamalari (id, uretim_id, proses, miktar, tamir_ucret) values ('g70-atama', 'g70-uretim', 'Kesim', 1, ${TAMIR0})`);
  sql(`insert into public.siparisler (id, siparis_no, tip, cari_id, durum, surum) values ('g70-sip', 'G70-S1', 'Satış', 'g70-cari', 'Bekliyor', 1)`);
  sql(`insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, miktar, karsilanan, fiyat, sira) values ('g70-kalem', 'g70-sip', 'g70-urun', 'G70 Deri', 5, 0, ${FIYAT0}, 0)`);
}
function urunSifirla() { sql(`update public.urunler set ad='G70 Deri', alis_fiyati=${URUN0.alis_fiyati}, satis_fiyati=${URUN0.satis_fiyati}, fiyat_kurallari='[]',
       proses_ucretleri='${JSON.stringify(URUN0.proses_ucretleri)}', ek='${JSON.stringify(URUN0.ek)}' where id='g70-urun'`); }
function cariSifirla() { sql(`update public.cariler set unvan='G70 Cari', telefon=null, fiyat_grubu='${CARI0.fiyat_grubu}', ek='${JSON.stringify(CARI0.ek)}' where id='g70-cari'`); }
function uretimSifirla() {
  sql(`update public.uretim set model='G70 Model', not_metni=null, ek='${JSON.stringify(URETIM0_EK)}' where id='g70-uretim'`);
  sql(`update public.uretim_atamalari set tamir_ucret=${TAMIR0}, tamir_sebep=null, miktar=1 where id='g70-atama'`);
  sql(`update public.siparisler set not_metni=null where id='g70-sip'`);
  sql(`update public.siparis_kalemleri set fiyat=${FIYAT0}, miktar=5, ek='{}' where id='g70-kalem'`);
}
function tanimSifirla() {
  const yerine = (alan, obj) => `'{${alan}}', (select jsonb_agg(case when x->>'id'='${obj.id}' then '${JSON.stringify(obj)}'::jsonb else x end) from jsonb_array_elements(veri->'${alan}') x)`;
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri, ${yerine("bolumler", TANIM0.bolum)}), ${yerine("araProsesler", TANIM0.ap)}), ${yerine("fiyatGruplari", TANIM0.fg)}) where id='tekil'`);
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{siparisSezonlari}', coalesce((select jsonb_agg(s) from jsonb_array_elements(veri->'siparisSezonlari') s where s <> '"G70 Sezon"'), '[]'::jsonb)) where id='tekil'`);
}

// ---- durum okuma ve kayıp ----
const urunDurumu = () => { const r = satirOku("urunler", "g70-urun"); return { ad: r.ad, alis: Number(r.alis_fiyati), satis: Number(r.satis_fiyati),
  proses: JSON.stringify(r.proses_ucretleri), araProses: JSON.stringify((r.ek || {}).araProsesUcretleri ?? null), notG70: (r.ek || {}).notG70 ?? null, gizliEk: "gizliAlanlar" in (r.ek || {}) }; };
const kayipUrun = (d) => [d.alis !== 100 && `alış 100→${d.alis}`, d.satis !== 150 && `satış 150→${d.satis}`,
  d.proses !== JSON.stringify(URUN0.proses_ucretleri) && `proses_ucretleri →${d.proses}`, d.araProses !== JSON.stringify(URUN0.ek.araProsesUcretleri) && `ek.araProsesUcretleri →${d.araProses}`,
  d.notG70 !== "korunmalı" && `ek.notG70 (mali olmayan) →${d.notG70}`, d.gizliEk && "gizli alan listesi ek'e yazıldı"].filter(Boolean);
const cariDurumu = () => { const r = satirOku("cariler", "g70-cari"); return { telefon: r.telefon, fiyat_grubu: r.fiyat_grubu, ekFG: (r.ek || {}).fiyatGrubuId ?? null, whatsapp: (r.ek || {}).whatsapp ?? null }; };
const kayipCari = (d) => [d.fiyat_grubu !== "FG-G70" && `fiyat_grubu →${d.fiyat_grubu}`, d.ekFG !== "FG-G70" && `ek.fiyatGrubuId →${d.ekFG}`, d.whatsapp !== "x" && `ek.whatsapp →${d.whatsapp}`].filter(Boolean);
const tanimVeri = () => JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
const tanimDurumu = () => { const v = tanimVeri(); const b = (v.bolumler || []).find((x) => x.id === "g70-bolum") || {}; const p = (b.personel || [])[0] || {};
  const a = (v.araProsesler || []).find((x) => x.id === "g70-ap") || {}; const g = (v.fiyatGruplari || []).find((x) => x.id === "g70-fg") || {};
  return { bolumAd: b.ad, maas: "maas" in p ? p.maas : "(yok)", apAd: a.ad, apUcret: "ucret" in a ? a.ucret : "(yok)", fgAd: g.ad, marj: "marj" in g ? g.marj : "(yok)",
    sezon: (v.siparisSezonlari || []).includes("G70 Sezon") }; };
const kayipTanim = (d) => [d.maas !== MAAS0 && `maaş ${MAAS0}→${d.maas}`, d.apUcret !== ARA_UCRET0 && `ara proses ücreti ${ARA_UCRET0}→${d.apUcret}`, d.marj !== MARJ0 && `fiyat grubu marjı ${MARJ0}→${d.marj}`].filter(Boolean);
const uretimDurumu = () => { const u = satirOku("uretim", "g70-uretim"); const a = satirOku("uretim_atamalari", "g70-atama"); const s = satirOku("siparisler", "g70-sip"); const k = satirOku("siparis_kalemleri", "g70-kalem");
  return { not: u.not_metni, ek: u.ek || {}, tamir: Number(a.tamir_ucret), sebep: a.tamir_sebep, sipNot: s.not_metni, fiyat: Number(k.fiyat), miktar: Number(k.miktar) }; };
const kayipUretim = (d) => [JSON.stringify(d.ek.bolumTahakkuklari ?? null) !== JSON.stringify(URETIM0_EK.bolumTahakkuklari) && `ek.bolumTahakkuklari →${JSON.stringify(d.ek.bolumTahakkuklari ?? null)}`,
  JSON.stringify(d.ek.prosesUcretleri ?? null) !== JSON.stringify(URETIM0_EK.prosesUcretleri) && `ek.prosesUcretleri →${JSON.stringify(d.ek.prosesUcretleri ?? null)}`,
  d.ek.notG70 !== "korunmalı" && `ek.notG70 →${d.ek.notG70}`, d.tamir !== TAMIR0 && `tamir_ucret ${TAMIR0}→${d.tamir}`, d.fiyat !== FIYAT0 && `kalem fiyatı ${FIYAT0}→${d.fiyat}`].filter(Boolean);

const satirlar = [];
const kaydet = (o) => { satirlar.push(o); console.log(JSON.stringify(o)); };
const sonuc = (r) => (r && r.ok ? "yazıldı" : `ret/bekliyor: ${String((r && r.hata) || "").slice(0, 110)}`);
const tanimSonuc = (hata, anahtar) => { const bek = E.bekleyenYazmalariOku()[anahtar]; return hata || (bek ? `bekliyor: ${String(bek.hata || "").slice(0, 110)}` : "yazıldı"); };
const yolGorulen = (bas) => [...new Set(istekler.slice(bas).map((i) => i.yol))].join(",");

// ===================== A. g70a matrisi yeniden (eski ölçüm) — sunucu tarafı maskeli okuma ile =====================
async function normalKayit(kul, bicim, surumlu) {
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const { o, surum } = await urunOku(kul);
  E.tabloBaslangicTam("urunler", [o]);
  if (surumlu) E.surumleriYukle("urunler", [{ id: o.id, surum }]);
  const bas = istekler.length;
  const r = await E.tabloYaz("stok:items", "urunler", [{ ...o, ad: "G70 Deri (yeni ad)" }]);
  const d = urunDurumu();
  kaydet({ yol: surumlu ? "N" : "P", tablo: "urunler", kullanici: kul, bicim, degisiklik: "ad", istemci: sonuc(r), yazildi: d.ad === "G70 Deri (yeni ad)", kayip: kayipUrun(d), istek: yolGorulen(bas) });
}
async function bekleyenTekrar(kul, bicim) {
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const { o, surum } = await urunOku(kul);
  E.tabloBaslangicTam("urunler", [o]); E.surumleriYukle("urunler", [{ id: o.id, surum }]);
  const yeni = { ...o, ad: "G70 Deri (çevrimdışı ad)" };
  ag = "yok"; const r1 = await E.tabloYaz("stok:items", "urunler", [yeni]); ag = "var";
  const defterde = !!E.bekleyenYazmalariOku()["stok:items"];
  ac(KULLANICILAR[kul].eposta);
  const b = await urunOku(kul);
  const bulut = [b.o];
  const yerel = JSON.parse(depo.getItem("stok:items") || "null") || [yeni];
  const durum = E.yereliBulutlaBirlestir(yerel, bulut, "urunler");
  E.tabloBaslangicBekleyen("urunler", bulut, durum);
  E.surumleriYukle("urunler", [{ id: "g70-urun", surum: b.surum }]);
  const r2 = await E.tabloYaz("stok:items", "urunler", durum);
  const d = urunDurumu();
  kaydet({ yol: "B", tablo: "urunler", kullanici: kul, bicim, degisiklik: "ad (çevrimdışı)", ilkDeneme: sonuc(r1), defterde, istemci: sonuc(r2), yazildi: d.ad === "G70 Deri (çevrimdışı ad)", kayip: kayipUrun(d) });
}
async function bekleyenBayat(kul) {
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc("tam");
  const { o, surum } = await urunOku(kul);
  E.tabloBaslangicTam("urunler", [o]); E.surumleriYukle("urunler", [{ id: o.id, surum }]);
  const yeni = { ...o, ad: "G70 Deri (çevrimdışı ad)" };
  ag = "yok"; await E.tabloYaz("stok:items", "urunler", [yeni]); ag = "var";
  sql("update public.urunler set alis_fiyati = 120 where id='g70-urun'");
  ac(KULLANICILAR[kul].eposta);
  const b = await urunOku(kul);
  const yerel = JSON.parse(depo.getItem("stok:items") || "null") || [yeni];
  const durum = E.yereliBulutlaBirlestir(yerel, [b.o], "urunler");
  E.tabloBaslangicBekleyen("urunler", [b.o], durum);
  E.surumleriYukle("urunler", [{ id: "g70-urun", surum: b.surum }]);
  const r2 = await E.tabloYaz("stok:items", "urunler", durum);
  const d = urunDurumu();
  kaydet({ yol: "B'", tablo: "urunler", kullanici: kul, bicim: "tam", degisiklik: "ad; arada başkası alışı 120 yaptı", istemci: sonuc(r2), yazildi: d.ad === "G70 Deri (çevrimdışı ad)",
    kayip: d.alis === 120 ? [] : [`başkasının alış 120'si →${d.alis}`] });
}
async function cariKayit(kul, bicim) {
  cariSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const { o, surum } = await cariOku(kul);
  E.tabloBaslangicTam("cariler", [o]); E.surumleriYukle("cariler", [{ id: o.id, surum }]);
  const r = await E.tabloYaz("cari:data", "cariler", [{ ...o, telefon: "0500 000 00 00" }]);
  const d = cariDurumu();
  kaydet({ yol: "N", tablo: "cariler", kullanici: kul, bicim, degisiklik: "telefon", istemci: sonuc(r), yazildi: d.telefon === "0500 000 00 00", kayip: kayipCari(d) });
}
const tanimDegistir = (v, degisiklik) => {
  const k = JSON.parse(JSON.stringify(v));
  if (degisiklik === "bölüm adı") k.bolumler.find((b) => b.id === "g70-bolum").ad = "G70 Bölüm (yeni ad)";
  if (degisiklik === "ara proses adı") k.araProsesler.find((a) => a.id === "g70-ap").ad = "G70 Boya (yeni ad)";
  if (degisiklik === "fiyat grubu adı") k.fiyatGruplari.find((g) => g.id === "g70-fg").ad = "G70 FG (yeni ad)";
  if (degisiklik === "ilgisiz anahtar") k.siparisSezonlari = [...(k.siparisSezonlari || []), "G70 Sezon"];
  return k;
};
const tanimYazildiMi = (d, degisiklik) => (degisiklik === "bölüm adı" ? d.bolumAd === "G70 Bölüm (yeni ad)" : degisiklik === "ara proses adı" ? d.apAd === "G70 Boya (yeni ad)"
  : degisiklik === "fiyat grubu adı" ? d.fgAd === "G70 FG (yeni ad)" : d.sezon);
async function tanimOkuKopru(kul) { return (await kopruOku(KULLANICILAR[kul].eposta, "tanimlar?id=eq.tekil&select=*"))[0].veri; }
async function tanimKayit(kul, bicim, degisiklik) {
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const taban = await tanimOkuKopru(kul);
  E.tekilTabanAyarla("tanimlar", taban);
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", tanimDegistir(taban, degisiklik)); } catch (e) { hata = String(e.message || e).slice(0, 110); }
  const d = tanimDurumu();
  kaydet({ yol: "T", tablo: "tanimlar", kullanici: kul, bicim, degisiklik, istemci: tanimSonuc(hata, "tanimlar:data"), yazildi: tanimYazildiMi(d, degisiklik), kayip: kayipTanim(d) });
}
async function tanimTabansiz(kul, bicim) {
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const v = await tanimOkuKopru(kul);
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", tanimDegistir(v, "bölüm adı")); } catch (e) { hata = String(e.message || e).slice(0, 110); }
  const d = tanimDurumu();
  kaydet({ yol: "T0", tablo: "tanimlar", kullanici: kul, bicim, degisiklik: "bölüm adı (tabansız)", istemci: tanimSonuc(hata, "tanimlar:data"), yazildi: tanimYazildiMi(d, "bölüm adı"), kayip: kayipTanim(d),
    not: "T0: 'yazıldı' görünüp düzenleme uygulanmazsa AYRI HATA (v1.744.66 tanı 81) — koruma başarısı sayılmaz" });
}
// TB / K-9: bekleyen Tanımlar yazmasının açılışta tekrarı. `tabanBicim`: çevrimdışı düzenleme anındaki okuma (saklı taban + yerel kopya);
// `bulutBicim`: açılıştaki okuma. Karışık taban = biri maskeli, öteki değil (maskeleme açıldığı / yetki değiştiği an).
async function tanimBekleyen(kul, tabanBicim, bulutBicim, yol = "TB") {
  tanimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(tabanBicim, kul);
  const taban = await tanimOkuKopru(kul); E.tekilTabanAyarla("tanimlar", taban);
  const yeni = tanimDegistir(taban, "bölüm adı");
  ag = "yok"; try { await E.tekilYaz("tanimlar:data", "tanimlar", yeni); } catch (e) { /* düşen yazma */ } ag = "var";
  const defterde = !!E.bekleyenYazmalariOku()["tanimlar:data"];
  ac(KULLANICILAR[kul].eposta); maskeAc(bulutBicim, kul);
  const bulutT = await tanimOkuKopru(kul);
  E.tekilTabanAyarla("tanimlar", bulutT);
  const yerelT = JSON.parse(depo.getItem("tanimlar:data") || "null") || yeni;
  const sakli = E.tanimBekleyenTabanOku();
  const tb = sakli !== undefined ? sakli : (E.tanimTabanKayipMi() ? E.tanimKayipTaban(yerelT, bulutT) : E.tabansizTaban(yerelT, bulutT));
  const cak = E.tanimCakismalari(yerelT, bulutT, tb);
  let durum;
  if (cak.length > 0) { durum = yerelT; E.tekilTabanAyarla("tanimlar", tb); }
  else durum = E.tanimlarUzlastir(yerelT, bulutT, tb, E.tanimSilinenleriOku()).tanimlar;
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", durum, { tetikleyen: "yeniden deneme" }); } catch (e) { hata = String(e.message || e).slice(0, 110); }
  const d = tanimDurumu();
  kaydet({ yol, tablo: "tanimlar", kullanici: kul, bicim: tabanBicim === bulutBicim ? tabanBicim : `taban ${tabanBicim} / bulut ${bulutBicim}`, degisiklik: "bölüm adı (bekleyen)", defterde, sakliTaban: sakli !== undefined,
    cakisma: cak.length, istemci: tanimSonuc(hata, "tanimlar:data"), yazildi: tanimYazildiMi(d, "bölüm adı"), kayip: kayipTanim(d) });
}

// ===================== B. Yeni yollar: üretim ek, atama tamir ücreti, kalem fiyatı (alt_yaz ve REST) =====================
async function uretimKayit(kul, bicim, altKopru) {
  uretimSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  E.altV2AktifAyarla(altKopru);
  const { o, surum } = await uretimOku(kul);
  E.tabloBaslangicTam("uretim", [o]); E.surumleriYukle("uretim", [{ id: o.id, surum }]);
  const yeni = JSON.parse(JSON.stringify(o));
  yeni.not = "G70 not";
  yeni.prosesIlerleme[0].atamalar[0].tamirSebep = "G70 sebep";
  const bas = istekler.length;
  const r = await E.tabloYaz("uretim:siparisler", "uretim", [yeni]);
  const s = await siparisOku(kul);
  E.tabloBaslangicTam("siparisler", [s.o]); E.surumleriYukle("siparisler", [{ id: s.o.id, surum: s.surum }]);
  const ys = JSON.parse(JSON.stringify(s.o)); ys.not = "G70 sip not"; ys.kalemler[0].miktar = 6;
  const r2 = await E.tabloYaz("siparis:data", "siparisler", [ys]);
  const d = uretimDurumu();
  kaydet({ yol: altKopru ? "U (alt_yaz)" : "U (REST)", tablo: "uretim+siparisler", kullanici: kul, bicim, degisiklik: "üretim notu, atama tamir sebebi, sipariş notu, kalem miktarı",
    istemci: `${sonuc(r)} / ${sonuc(r2)}`, yazildi: d.not === "G70 not" && d.sebep === "G70 sebep" && d.sipNot === "G70 sip not" && d.miktar === 6,
    kayip: kayipUretim(d), istek: yolGorulen(bas) });
  E.altV2AktifAyarla(false);
}

// ===================== C. Yetkili açık temizleme / yetkisiz açık değişiklik (maskeleme yok) =====================
async function yetkiliTemizleme() {
  urunSifirla(); cariSifirla(); temizle(); ac(KULLANICILAR.fiyatli.eposta); maskeAc("tam");
  const u = await urunOku("fiyatli");
  E.tabloBaslangicTam("urunler", [u.o]); E.surumleriYukle("urunler", [{ id: u.o.id, surum: u.surum }]);
  const r = await E.tabloYaz("stok:items", "urunler", [{ ...u.o, alisFiyati: 0, satisFiyati: null, prosesUcretleri: {}, araProsesUcretleri: null }]);
  const du = urunDurumu();
  kaydet({ yol: "Y", tablo: "urunler", kullanici: "fiyatli", bicim: "tam", degisiklik: "alış 0, satış null, proses ücretleri {}, ek.araProsesUcretleri null (açık temizleme)",
    istemci: sonuc(r), temizlendi: du.alis === 0 && du.satis === 0 && du.proses === "{}" && du.araProses === "null", sonra: du, kayip: du.notG70 === "korunmalı" ? [] : ["ek.notG70 silindi"] });
  const c = await cariOku("fiyatli");
  E.tabloBaslangicTam("cariler", [c.o]); E.surumleriYukle("cariler", [{ id: c.o.id, surum: c.surum }]);
  const r2 = await E.tabloYaz("cari:data", "cariler", [{ ...c.o, fiyatGrubu: null, fiyatGrubuId: null }]);
  const dc = cariDurumu();
  kaydet({ yol: "Y", tablo: "cariler", kullanici: "fiyatli", bicim: "tam", degisiklik: "fiyat grubu null (açık temizleme)", istemci: sonuc(r2),
    temizlendi: dc.fiyat_grubu === null && dc.ekFG === null, sonra: dc, kayip: dc.whatsapp === "x" ? [] : ["ek.whatsapp silindi"] });
  // Tanımlar: maaş 0, ara proses ücreti null, marj 0 — açık değerler korunma tetikleyicisine takılmaz.
  tanimSifirla(); temizle(); ac(KULLANICILAR.fiyatli.eposta);
  const t = await tanimOkuKopru("fiyatli"); E.tekilTabanAyarla("tanimlar", t);
  const yt = JSON.parse(JSON.stringify(t));
  yt.bolumler.find((b) => b.id === "g70-bolum").personel[0].maas = 0; yt.araProsesler.find((a) => a.id === "g70-ap").ucret = null; yt.fiyatGruplari.find((g) => g.id === "g70-fg").marj = 0;
  let hata = ""; try { await E.tekilYaz("tanimlar:data", "tanimlar", yt); } catch (e) { hata = String(e.message || e).slice(0, 110); }
  const dt = tanimDurumu();
  kaydet({ yol: "Y", tablo: "tanimlar", kullanici: "fiyatli", bicim: "tam", degisiklik: "maaş 0, ara proses ücreti null, marj 0 (açık temizleme)", istemci: tanimSonuc(hata, "tanimlar:data"),
    temizlendi: dt.maas === 0 && dt.apUcret === null && dt.marj === 0, sonra: dt, kayip: [] });
  // Üretim / kalem: geniş yetkili kullanıcı ek.bolumTahakkuklari null, tamir ücreti 0, kalem fiyatı 0.
  uretimSifirla(); temizle(); ac(KULLANICILAR.genis.eposta); E.altV2AktifAyarla(true);
  const ur = await uretimOku("genis"); E.tabloBaslangicTam("uretim", [ur.o]); E.surumleriYukle("uretim", [{ id: ur.o.id, surum: ur.surum }]);
  const yu = JSON.parse(JSON.stringify(ur.o)); yu.bolumTahakkuklari = null; yu.prosesIlerleme[0].atamalar[0].tamirUcret = 0;
  const r3 = await E.tabloYaz("uretim:siparisler", "uretim", [yu]);
  const sp = await siparisOku("genis"); E.tabloBaslangicTam("siparisler", [sp.o]); E.surumleriYukle("siparisler", [{ id: sp.o.id, surum: sp.surum }]);
  const ys = JSON.parse(JSON.stringify(sp.o)); ys.kalemler[0].birimFiyat = 0;
  const r4 = await E.tabloYaz("siparis:data", "siparisler", [ys]);
  const dd = uretimDurumu();
  kaydet({ yol: "Y", tablo: "uretim+siparisler", kullanici: "genis", bicim: "tam", degisiklik: "ek.bolumTahakkuklari null, tamir ücreti 0, kalem fiyatı 0 (açık temizleme)", istemci: `${sonuc(r3)} / ${sonuc(r4)}`,
    // Ölçüt DEĞER düzeyinde: anahtarın silinmesi (yeni yol, korumali_ek null'ı atar) ile null değerle kalması (eski PATCH yolu) ikisi de
    // açık temizlemedir; hangisi olduğu ayrıca "ekAnahtari" ile kayda geçer.
    temizlendi: (dd.ek.bolumTahakkuklari ?? null) === null && dd.tamir === 0 && dd.fiyat === 0,
    ekAnahtari: "bolumTahakkuklari" in dd.ek ? "null değerle kaldı" : "silindi", sonra: { ek: dd.ek, tamir: dd.tamir, fiyat: dd.fiyat },
    kayip: JSON.stringify(dd.ek.prosesUcretleri) === JSON.stringify(URETIM0_EK.prosesUcretleri) && dd.ek.notG70 === "korunmalı" ? [] : ["temizlenmeyen ek anahtarı değişti"] });
  E.altV2AktifAyarla(false);
}
// ===================== R. Yanıt kaybı: yazma sunucuda işlenir, yanıt kopar; aynı oturumda yeniden yazma =====================
// Beklenen: kendi yazmamız tanınır (yazım kimliği) — çakışma yok, ikinci kez yazılmaz (sürüm TAM +1), kayıp yok.
async function yanitKaybi(kul, bicim, surumlu) {
  urunSifirla(); temizle(); ac(KULLANICILAR[kul].eposta); maskeAc(bicim, kul);
  const { o, surum } = await urunOku(kul);
  E.tabloBaslangicTam("urunler", [o]);
  if (surumlu) E.surumleriYukle("urunler", [{ id: o.id, surum }]);
  const yeni = { ...o, ad: "G70 Deri (yanıt kaybı)" };
  const bas = istekler.length;
  yanitKopar = 1; const r1 = await E.tabloYaz("stok:items", "urunler", [yeni]); const kaldi = yanitKopar; yanitKopar = 0;
  const r2 = await E.tabloYaz("stok:items", "urunler", [yeni]);
  const d = urunDurumu();
  const artis = satirOku("urunler", "g70-urun").surum - surum;
  kaydet({ yol: surumlu ? "R" : "R'", tablo: "urunler", kullanici: kul, bicim, degisiklik: "ad (ilk yanıt koptu, aynı oturumda yeniden)", ilkDeneme: sonuc(r1),
    kopmaGerceklesti: kaldi === 0, istemci: sonuc(r2), yazildi: d.ad === "G70 Deri (yanıt kaybı)", surumArtisi: artis,
    defterTemiz: !E.bekleyenYazmalariOku()["stok:items"], kayip: kayipUrun(d), istek: yolGorulen(bas) });
}
async function yetkisizDegisiklik(bicim) {
  urunSifirla(); temizle(); ac(KULLANICILAR.stokcu.eposta); maskeAc(bicim, "stokcu");
  const u = await urunOku("stokcu");
  E.tabloBaslangicTam("urunler", [u.o]); E.surumleriYukle("urunler", [{ id: u.o.id, surum: u.surum }]);
  const r = await E.tabloYaz("stok:items", "urunler", [{ ...u.o, alisFiyati: 999, gizliAlanlar: undefined }]);
  const d = urunDurumu();
  kaydet({ yol: "X", tablo: "urunler", kullanici: "stokcu", bicim, degisiklik: "alış 999 (yetkisiz açık değişiklik)", istemci: sonuc(r), reddedildi: !(r && r.ok), kayip: kayipUrun(d) });
}

(async () => {
  let rc = 0;
  try {
    fiksturKur();
    kopru = kopruKur({ veritabani: DB });
    kopru.ayar.okumaSuzgeci = okumaSuzgeci;
    console.log(`# g70b — 7-0a yazma koruması; şablon ${SABLON}, M7-0a ${M70A ? "KURULU" : "YOK"}${COCUK_REST ? ", çocuk REST yazma izni SINAMADA AÇIK" : ""}, istemci ${path.basename(ERP)}, veritabanı ${DB}`);
    const BICIMLER = ["tam", "eksik", "gizli", "gizliNull"];
    for (const kul of ["fiyatli", "stokcu"]) for (const b of BICIMLER) await normalKayit(kul, b, true);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of BICIMLER) await normalKayit(kul, b, false);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of BICIMLER) await bekleyenTekrar(kul, b);
    for (const kul of ["fiyatli", "stokcu"]) await bekleyenBayat(kul);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of BICIMLER) await cariKayit(kul, b);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of ["tam", "eksik"])
      for (const deg of ["bölüm adı", "ara proses adı", "fiyat grubu adı", "ilgisiz anahtar"]) await tanimKayit(kul, b, deg);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of ["tam", "eksik"]) await tanimTabansiz(kul, b);
    for (const kul of ["fiyatli", "stokcu"]) for (const b of ["tam", "eksik"]) await tanimBekleyen(kul, b, b);
    for (const kul of ["fiyatli", "stokcu"]) { await tanimBekleyen(kul, "tam", "eksik", "K9"); await tanimBekleyen(kul, "eksik", "tam", "K9"); }
    for (const b of BICIMLER) { await uretimKayit("genis", b, true); await uretimKayit("genis", b, false); }
    for (const kul of ["fiyatli", "stokcu"]) for (const b of ["tam", "gizli"]) for (const surumlu of [true, false]) await yanitKaybi(kul, b, surumlu);
    await yetkiliTemizleme();
    for (const b of ["tam", "gizli"]) await yetkisizDegisiklik(b);
  } catch (e) { console.log("BEKLENMEYEN HATA:", e && e.stack); rc = 1; }
  finally {
    try { await kopru.kapat(); } catch (e) { /* */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (e) { /* */ }
  }
  const kayipli = satirlar.filter((s) => (s.kayip || []).length);
  const temizlemeBasarisiz = satirlar.filter((s) => s.yol === "Y" && !s.temizlendi);
  const yetkisizGecen = satirlar.filter((s) => s.yol === "X" && !s.reddedildi);
  // Yanıt kaybı sorunu: kopma gerçekleşmedi (sınama geçersiz), düzenleme yazılmadı, çift yazma (sürüm +1'den çok) ya da defter temizlenmedi.
  const yanitSorun = satirlar.filter((s) => (s.yol === "R" || s.yol === "R'") && (!s.kopmaGerceklesti || !s.yazildi || !s.defterTemiz || (s.yol === "R" && s.surumArtisi !== 1)));
  console.log(`# özet: ${satirlar.length} senaryo · mali / mali olmayan değer kaybı olan ${kayipli.length} · yetkili temizleme başarısız ${temizlemeBasarisiz.length} · yetkisiz değişiklik kabul edilen ${yetkisizGecen.length} · yanıt kaybında sorun ${yanitSorun.length}`);
  process.exit(rc);
})();
