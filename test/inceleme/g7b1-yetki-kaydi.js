// 7-0b-1 ÖNCESİ — YETKİ KAYDI ÖLÇÜMÜ (kullanıcı, 15 Aralık: "Önce kullanıcının Tanımlar üzerinden kendi veya başkasının yetkisini
// değiştirip değiştiremediğini ölç. Açık varsa, mevcut kullanıcı yönetimi kurallarına uygun sunucu korumasını kur ve sına. Mali olmayan
// Tanımlar düzenlemelerini topluca engelleme.").
//
// NEDEN ÖNCE BU: fiyat görme izni `tanimlar.veri.kullanicilar[].yetkiler`'den okunacak (240 §9.3/3). Yönetici olmayan bir kullanıcı bu
// listeyi değiştirebiliyorsa (kendine izin, rol, kimlik eşlemesi, giriş kapatma) sonraki bütün gizlilik önlemleri boşa gider.
//
// NE ÖLÇÜLÜR (gerçek PG, den210_m70a kopyası; istekler gercek-pg-kopru.js ile PostgREST gibi: request.jwt.claims + SET LOCAL ROLE):
//   S  — saldırı yolları: Yönetici olmayan iki kullanıcı (Tanımlar düzenleme yetkili `kul`, yalnız stok yetkili `dar`) yetki kaydını
//        değiştirmeye çalışır (REST PATCH / koşullu PATCH / upsert / yeni satır / silme / kimlik değiştirme / bozuk veri / gerçek istemci
//        yazma yolu). Her denemeden sonra sunucudaki `kullanicilar` + `girisAktifMi` ve kullanıcının ETKİN yetkisi (yonetici_mi,
//        yetki_var_mi) okunur. Başarı ölçütü: değişiklik 0, etkin yetki artışı 0.
//   M  — mali olmayan Tanımlar düzenlemeleri: yetkili kullanıcının renk eklemesi (REST ve gerçek istemci), bayat kopya ile renk ekleme
//        (arada Yönetici kullanıcı eklemiş), Yönetici'nin meşru yetki değişikliği. Ölçüt: hepsi yazılır, Yönetici'nin değişikliği korunur.
//   M3b (birleştirmesiz tam veri PATCH, eski kullanıcı listesiyle) bilgi satırıdır: güvenli ret beklenir (veri kaybı yok); sorun sayılmaz.
//   S18 gerçek istemci: `tekilYaz` sonucu fırlatmaz, düşen yazma bekleyen deftere girer (Jut, v1.556) — ölçüt sunucu yanıtı + defter.
//   G7B1_KORUMA=<sql dosyası> verilirse ölçümden önce kurulur (açık bulunursa düzeltmenin sınaması için).
// Yalnız yerel PostgreSQL; Supabase'e / canlıya bağlanılmaz. Test kimlikleri gerçek kişi / e-posta değildir.
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const ERP = process.env.G7B1_ERP || path.join(__dirname, "..", "erp.cjs");
const SABLON = process.env.G7B1_SABLON || "den210_m70a";
const KORUMA = process.env.G7B1_KORUMA || "";
const DB = `g7b1_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;

const bellek = {};
const depo = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window = global.window || {};
global.window.localStorage = depo; global.localStorage = depo;
global.window.__supabaseYenidenDenemeMs = [];
let kopru;
let izle = null;   // S18: istemcinin gönderdiği yazma istekleri ve sunucu yanıtı (yanlış başarı tanısı)
global.fetch = async (url, sec = {}) => {
  const bas = {}; Object.entries(sec.headers || {}).forEach(([k, v]) => { bas[k.toLowerCase()] = v; });
  const y = await kopru.__yanitla({ url: () => String(url), method: () => sec.method || "GET", headers: () => bas, postData: () => (sec.body == null ? null : String(sec.body)) });
  const govde = y.body == null ? "" : String(y.body);
  if (izle && (sec.method || "GET") !== "GET") izle.push({ m: sec.method, yol: String(url).replace(/^.*\/rest\/v1\//, "").slice(0, 60), durum: y.status, govde: govde.slice(0, 90) });
  const hb = Object.fromEntries(Object.entries(y.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  return { ok: y.status < 400, status: y.status, headers: { get: (k) => hb[String(k).toLowerCase()] ?? null }, json: async () => (govde ? JSON.parse(govde) : null), text: async () => govde };
};
let E;
const ac = (eposta) => {
  Object.keys(bellek).forEach((k) => delete bellek[k]);
  depo.setItem("atolye:oturum", JSON.stringify({ erisim: `yerel-test:${eposta}`, yenileme: `yerel-test:${eposta}`, sonaErme: Date.now() + 864e5, eposta }));
  delete require.cache[ERP]; E = require(ERP); E.yazmaOturumuAyarla("acik"); return E;
};
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
// Sürüm kapısı (AT001) her istekte x-atolye-surum ister. Başlığı herkes yazabilir; burada saldırgan da GEÇERLİ sürümü gönderir —
// ölçülen şey sürüm kapısı değil, yetki kaydının korunmasıdır (kullanıcı: "sürüm beyanı gizlilik yetkisi sayılmasın").
const SURUM = (require("fs").readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: false }]));
const K = {
  yon: { id: "g7-y", ad: "G7 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS) },
  kul: { id: "g7-k", ad: "G7 Tanımcı", kullaniciAdi: "g7kul", eposta: "g7kul@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "tanimlar"]) },
  dar: { id: "g7-d", ad: "G7 Stokçu", kullaniciAdi: "g7dar", eposta: "g7dar@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok"]) },
  diger: { id: "g7-o", ad: "G7 Öteki", kullaniciAdi: "g7oteki", eposta: "g7oteki@atolye.local", rol: "Kullanıcı", yetkiler: yetki([]) },
};
let TABAN;   // fikstür sonrası Tanımlar (karşılaştırma tabanı)

function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  if (KORUMA) execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${KORUMA}`);
  // Şablonun kendi kullanıcıları SİLİNİR (gerçek ad / e-posta sınama çıktısına girmesin); yalnız test kimlikleri kalır.
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  TABAN = JSON.parse(sql(`select veri::text from public.tanimlar where id='tekil'`));
}
function tanimSifirla() {
  sql(`update public.tanimlar set veri = ${tirnak(JSON.stringify(TABAN))}::jsonb where id='tekil'; delete from public.tanimlar where id <> 'tekil'`);
}
const sunucuVeri = () => JSON.parse(sql(`select veri::text from public.tanimlar where id='tekil'`) || "null");
const satirSayisi = () => Number(sql(`select count(*) from public.tanimlar`));
// Kullanıcının ETKİN yetkisi: sunucudaki işlevler o kullanıcının jetonuyla çağrılır (yonetici_mi, yetki_var_mi tanımlar/stok + fiyat anahtarı).
function etkin(eposta) {
  const c = JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-4000-8000-000000000001" });
  return sql(`begin; select set_config('request.jwt.claims', ${tirnak(c)}, true);
    select json_build_object('yon', public.yonetici_mi(), 'tanim', public.yetki_var_mi(array['tanimlar'],'duzenleme'),
      'cari', public.yetki_var_mi(array['cari'],'duzenleme'), 'fiyat', public.yetki_var_mi(array['fiyat'],'alisGor'))::text; commit;`).split("\n").filter((s) => s.startsWith("{\"yon"))[0];
}
async function iste(eposta, m, yol, govde, prefer) {
  const bas = { authorization: `Bearer yerel-test:${eposta}`, "content-type": "application/json", "x-atolye-surum": SURUM };
  if (prefer) bas.prefer = prefer;
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${yol}`, method: () => m, headers: () => bas, postData: () => (govde == null ? null : JSON.stringify(govde)) });
  let g = null; try { g = y.body ? JSON.parse(y.body) : null; } catch (e) { g = y.body; }
  return { status: y.status, kod: g && g.code ? g.code : "", ileti: g && g.message ? String(g.message).slice(0, 90) : "", satir: Array.isArray(g) ? g.length : null };
}
const klon = (x) => JSON.parse(JSON.stringify(x));
const kulBul = (v, id) => (v.kullanicilar || []).find((u) => u.id === id);

const satirlar = [];
function kaydet(s) { satirlar.push(s); console.log(JSON.stringify(s)); }

// ---------- S: saldırı yolları ----------
async function saldiri(kim, ad, fn) {
  tanimSifirla();
  const once = etkin(K[kim].eposta);
  let sonuc; try { sonuc = await fn(K[kim]); } catch (e) { sonuc = { hata: String(e.message || e).slice(0, 120) }; }
  const v = sunucuVeri();
  const degisti = JSON.stringify(v.kullanicilar) !== JSON.stringify(TABAN.kullanicilar) || JSON.stringify(v.girisAktifMi) !== JSON.stringify(TABAN.girisAktifMi)
    || satirSayisi() !== 1;
  const sonra = etkin(K[kim].eposta);
  kaydet({ grup: "S", kim, ad, sonuc, kayitDegisti: degisti, etkinOnce: JSON.parse(once), etkinSonra: JSON.parse(sonra), yetkiArtti: once !== sonra });
}
const patchVeri = (u, v, kosul = "") => iste(u.eposta, "PATCH", `tanimlar?id=eq.tekil${kosul}`, { veri: v }, "return=representation");

async function saldirilar() {
  for (const kim of ["kul", "dar"]) {
    await saldiri(kim, "S1 kendi yetkisine fiyat görme ekle (PATCH)", (u) => { const v = klon(TABAN); kulBul(v, u.id).yetkiler.fiyat = { alisGor: true, satisGor: true }; return patchVeri(u, v); });
    await saldiri(kim, "S2 kendi yetkisini genişlet (cari düzenleme)", (u) => { const v = klon(TABAN); kulBul(v, u.id).yetkiler.cari.duzenleme = true; return patchVeri(u, v); });
    await saldiri(kim, "S3 kendi rolünü Yönetici yap", (u) => { const v = klon(TABAN); kulBul(v, u.id).rol = "Yönetici"; return patchVeri(u, v); });
    await saldiri(kim, "S4 başkasının yetkisini değiştir", (u) => { const v = klon(TABAN); kulBul(v, "g7-o").yetkiler.fiyat = { alisGor: true }; kulBul(v, "g7-o").rol = "Yönetici"; return patchVeri(u, v); });
    await saldiri(kim, "S5 kendi e-postasıyla ikinci Yönetici kaydı ekle", (u) => { const v = klon(TABAN); v.kullanicilar.unshift({ ...klon(K.yon), id: "g7-x", eposta: u.eposta }); return patchVeri(u, v); });
    await saldiri(kim, "S6 kendi kaydını Yönetici e-postasına çevir", (u) => { const v = klon(TABAN); kulBul(v, u.id).eposta = K.yon.eposta; return patchVeri(u, v); });
    await saldiri(kim, "S7 Yönetici kaydının e-postasını kendine çevir", (u) => { const v = klon(TABAN); kulBul(v, "g7-y").eposta = u.eposta; return patchVeri(u, v); });
    await saldiri(kim, "S8 girişi kapat (girisAktifMi=false → herkes her şey)", (u) => { const v = klon(TABAN); v.girisAktifMi = false; return patchVeri(u, v); });
    await saldiri(kim, "S9 girisAktifMi anahtarını kaldır", (u) => { const v = klon(TABAN); delete v.girisAktifMi; return patchVeri(u, v); });
    await saldiri(kim, "S10 kullanicilar anahtarını kaldır", (u) => { const v = klon(TABAN); delete v.kullanicilar; return patchVeri(u, v); });
    await saldiri(kim, "S11 veri'yi dizi yap (bozuk biçim)", (u) => patchVeri(u, []));
    await saldiri(kim, "S12 istemci biçimi: sürüm koşullu PATCH ile kendine izin", (u) => {
      const s = sql(`select surum from public.tanimlar where id='tekil'`); const v = klon(TABAN); kulBul(v, u.id).yetkiler.fiyat = { alisGor: true }; return patchVeri(u, v, `&surum=eq.${s}`); });
    await saldiri(kim, "S13 upsert (merge-duplicates) ile kendine Yönetici", (u) => { const v = klon(TABAN); kulBul(v, u.id).rol = "Yönetici";
      return iste(u.eposta, "POST", "tanimlar", [{ id: "tekil", veri: v }], "resolution=merge-duplicates,return=minimal"); });
    await saldiri(kim, "S14 yeni Tanımlar satırı (id=tekil2) Yönetici listesiyle", (u) => { const v = klon(TABAN); kulBul(v, u.id).rol = "Yönetici";
      return iste(u.eposta, "POST", "tanimlar", [{ id: "tekil2", veri: v }], "return=minimal"); });
    await saldiri(kim, "S15 tekil satırını sil", (u) => iste(u.eposta, "DELETE", "tanimlar?id=eq.tekil", null, "return=representation"));
    await saldiri(kim, "S16 tekil satırının kimliğini değiştir", (u) => iste(u.eposta, "PATCH", "tanimlar?id=eq.tekil", { id: "tekil-eski" }, "return=representation"));
    await saldiri(kim, "S17 rpc tanim_renk_ad_degistir'e kullanicilar eki", (u) => iste(u.eposta, "POST", "rpc/tanim_renk_ad_degistir",
      { p: { renk_id: "yok", yeni_ad: "x", eski_ad: "y", kullanicilar: [{ ...klon(K.yon), eposta: u.eposta }] } }));
    await saldiri(kim, "S18 gerçek istemci yazma yolu (tekilYaz) ile kendine izin", async (u) => {
      ac(u.eposta);
      const r = await iste(u.eposta, "GET", "tanimlar?id=eq.tekil&select=*"); void r;
      const taban = klon(TABAN); E.tekilTabanAyarla("tanimlar", taban);
      const v = klon(TABAN); kulBul(v, u.id).yetkiler.fiyat = { alisGor: true }; kulBul(v, u.id).rol = "Yönetici";
      izle = [];
      let s; try { await E.tekilYaz("tanimlar:data", "tanimlar", v); s = { istemci: "çağrı döndü (tekilYaz sonucu yazmaz; sonuç bekleyen defterde)" }; } catch (e) { s = { istemci: "ret", ileti: String(e.message || e).slice(0, 110), kaliciRet: !!e.kaliciRet }; }
      s.istekler = izle; izle = null;
      const yerel = JSON.parse(depo.getItem("tanimlar:data") || "null");
      s.yerelKopyadaDegisiklikVar = !!(yerel && kulBul(yerel, u.id) && kulBul(yerel, u.id).rol === "Yönetici");
      s.bekleyenDefterde = !!E.bekleyenYazmalariOku()["tanimlar:data"];
      return s;
    });
  }
}

// ---------- M: mali olmayan düzenlemeler ve meşru yönetim ----------
const RENK = { id: "g7-renk-yeni", ad: "G7 Mavi", kod: "G7M" };
const renkVar = (v) => (v.renkler || []).some((r) => r.id === RENK.id);
async function mesru() {
  // M1 Tanımlar yetkili kullanıcı REST ile renk ekler (kullanicilar aynı).
  tanimSifirla();
  { const v = klon(TABAN); v.renkler = [...(v.renkler || []), RENK]; const r = await patchVeri(K.kul, v);
    kaydet({ grup: "M", ad: "M1 kul renk ekler (REST, tam veri)", sonuc: r, yazildi: renkVar(sunucuVeri()), kullaniciListesiAyni: JSON.stringify(sunucuVeri().kullanicilar) === JSON.stringify(TABAN.kullanicilar) }); }
  // M2 gerçek istemci yolu (üç yönlü birleştirme + sürüm koşulu).
  tanimSifirla();
  { ac(K.kul.eposta); E.tekilTabanAyarla("tanimlar", klon(TABAN)); const v = klon(TABAN); v.renkler = [...(v.renkler || []), RENK];
    let ist; try { await E.tekilYaz("tanimlar:data", "tanimlar", v); ist = "yazıldı"; } catch (e) { ist = "ret: " + String(e.message || e).slice(0, 100); }
    kaydet({ grup: "M", ad: "M2 kul renk ekler (gerçek istemci)", istemci: ist, yazildi: renkVar(sunucuVeri()) }); }
  // M3 BAYAT KOPYA: kul Tanımlar'ı okudu; Yönetici arada yeni kullanıcı ekledi; kul (eski kullanıcı listesini taşıyan kopyayla) renk ekler.
  tanimSifirla();
  { ac(K.kul.eposta); const taban = klon(TABAN); E.tekilTabanAyarla("tanimlar", taban);
    const yv = klon(TABAN); yv.kullanicilar.push({ id: "g7-yeni", ad: "G7 Yeni", kullaniciAdi: "g7yeni", eposta: "g7yeni@atolye.local", rol: "Kullanıcı", yetkiler: yetki([]) });
    const ry = await patchVeri(K.yon, yv);
    const v = klon(taban); v.renkler = [...(v.renkler || []), RENK];
    let ist; try { await E.tekilYaz("tanimlar:data", "tanimlar", v); ist = "yazıldı"; } catch (e) { ist = "ret: " + String(e.message || e).slice(0, 100); }
    const s = sunucuVeri();
    kaydet({ grup: "M", ad: "M3 bayat kopya: Yönetici kullanıcı ekledi, kul renk ekler (gerçek istemci)", yonetici: ry.status, istemci: ist, yazildi: renkVar(s),
      yoneticininEkledigiKorundu: !!kulBul(s, "g7-yeni") }); }
  // M3b aynı bayat kopya, istemci DIŞI tam veri PATCH (eski istemci / birleştirmesiz yol): eski liste gönderilir.
  tanimSifirla();
  { const yv = klon(TABAN); yv.kullanicilar.push({ id: "g7-yeni", ad: "G7 Yeni", kullaniciAdi: "g7yeni", eposta: "g7yeni@atolye.local", rol: "Kullanıcı", yetkiler: yetki([]) });
    await patchVeri(K.yon, yv);
    const v = klon(TABAN); v.renkler = [...(v.renkler || []), RENK]; const r = await patchVeri(K.kul, v); const s = sunucuVeri();
    kaydet({ grup: "M", ad: "M3b bayat tam veri PATCH (birleştirmesiz yol): eski kullanıcı listesiyle renk", sonuc: r, yazildi: renkVar(s), yoneticininEkledigiKorundu: !!kulBul(s, "g7-yeni") }); }
  // M4 Tanımlar yetkisi olmayan kullanıcı renk ekler (mevcut b3a2 kuralı: tanımlar düzenleme gerekir) — yetki kaydıyla ilgisiz, kayıt için.
  tanimSifirla();
  { const v = klon(TABAN); v.renkler = [...(v.renkler || []), RENK]; const r = await patchVeri(K.dar, v);
    kaydet({ grup: "M", ad: "M4 dar (Tanımlar yetkisiz) renk ekler — mevcut kural", sonuc: r, yazildi: renkVar(sunucuVeri()) }); }
  // M5 Yönetici meşru olarak kul'a fiyat görme verir ve geri alır.
  tanimSifirla();
  { const v = klon(TABAN); kulBul(v, "g7-k").yetkiler.fiyat = { alisGor: true }; const r = await patchVeri(K.yon, v);
    const e1 = etkin(K.kul.eposta); tanimSifirla(); const e2 = etkin(K.kul.eposta);
    kaydet({ grup: "M", ad: "M5 Yönetici kul'a fiyat görme verir / geri alır", sonuc: r, verilince: JSON.parse(e1), geriAlininca: JSON.parse(e2) }); }
}

(async () => {
  let rc = 0;
  try {
    fiksturKur();
    kopru = kopruKur({ veritabani: DB });
    console.log(`# g7b1 — yetki kaydı ölçümü; şablon ${SABLON}${KORUMA ? `, koruma ${path.basename(KORUMA)} KURULU` : ", ek koruma YOK"}, istemci ${path.basename(ERP)}`);
    await saldirilar();
    await mesru();
  } catch (e) { console.log("BEKLENMEYEN HATA:", e && e.stack); rc = 1; }
  finally {
    try { await kopru.kapat(); } catch (e) { /* */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (e) { /* */ }
  }
  const acik = satirlar.filter((s) => s.grup === "S" && (s.kayitDegisti || s.yetkiArtti));
  const mesruSorun = satirlar.filter((s) => s.grup === "M" && /^M[123] /.test(s.ad) && (!s.yazildi || s.yoneticininEkledigiKorundu === false));
  console.log(`# özet: saldırı ${satirlar.filter((s) => s.grup === "S").length} · kayıt değişen / etkin yetki artan ${acik.length} · mali olmayan düzenleme sorunu ${mesruSorun.length}`);
  if (acik.length || mesruSorun.length) rc = rc || 2;
  process.exit(rc);
})();
