// B2 ÖNERİSİ (186) — SUNUCU DÜZEYİ: K3 "Ürünsüz kayıt" (cari kartı, stoksuz Alış / Satış satırı, aile para) ve kasa ayaklı tahsilat.
// İkinci tur (kullanıcı, 7 Aralık): K2'de yalnız üretim yetkisi yetmesin ("YalnizUretim" = uretim + stok); siparişe bağlı muafiyette bağ
// SUNUCUDA doğrulansın — uydurma sipariş kimliği, iptal sipariş, başka carinin siparişi, başka siparişin kalemi muafiyet getirmez; gerçek
// bağ (aynı carinin açık siparişi + o siparişin kalemi) getirir. Doğrudan `car_yaz` (fişsiz cari satırı) da denenir.
// Ekranın kurduğu yük (`paraFisiYuku`, erp.cjs) doğrudan `fis_kes`e, hesap JWT'siyle, her deneme kendi işleminde ve GERİ ALINARAK.
// Yalnız yerel: B2_DB (186 kurulu kopya) ve B2_ONCE_DB (kurulu değil). Kullanıcılar claude-b2-yetki-ekran.js ile aynı izinlerde.
const { Client } = require(process.env.KOPRU_PG || "pg"); const E = require("../erp.cjs");
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (n) => ({ Muhasebe: ["cari", "muhasebe", "fisler", "siparis"], Uretim: ["uretim", "stok", "siparis"], Stokcu: ["stok"], YalnizUretim: ["uretim", "stok"] })[n] || ["siparis", "uretim", "stok"];
const users = ["Satis", "Uretim", "Muhasebe", "Stokcu", "YalnizUretim"].map((n, i) => ({ id: "codex-u" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(n).includes(m), kaydetme: izin(n).includes(m), silme: false }])) }));
// İstemci sürümü (başlık + yük): varsayılan ilk turun 1.744.265'i; canlıya hizalı koşuda (kapı 1.744.293) B2_SURUM=1.744.293 verilir —
// kapının altındaki sürüm fis_kes'te yetkiden önce reddedilir ve sınama anlamını yitirir.
const SURUM = process.env.B2_SURUM || "1.744.265";
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); };
const yukler = {
  "Ürünsüz Alış": () => E.paraFisiYuku({ fis: { tur: "Alış", onek: "AF", kaynak: "Cari" }, cariId: "inc-musteri", hareketler: [{ tarih: "2026-12-07", yon: "Alacak", tutar: 10, paraBirimi: "TRY", defter: "Genel", aciklama: "B2 sınaması" }], istek: "b2-" + Math.random(), zaman: new Date().toISOString(), kullaniciAd: "x" }).yuk,
  "Ürünsüz Satış": () => E.paraFisiYuku({ fis: { tur: "Satış", onek: "SF", kaynak: "Cari" }, cariId: "inc-musteri", hareketler: [{ tarih: "2026-12-07", yon: "Borç", tutar: 10, paraBirimi: "TRY", defter: "Genel", aciklama: "B2 sınaması" }], istek: "b2-" + Math.random(), zaman: new Date().toISOString(), kullaniciAd: "x" }).yuk,
  "Tahsilat (kasa ayaklı)": () => E.paraFisiYuku({ fis: { tur: "Tahsilat", onek: "TH", kaynak: "Cari" }, cariId: "inc-musteri", hareketler: [{ tarih: "2026-12-07", yon: "Alacak", tutar: 10, paraBirimi: "TRY", defter: "Genel", aciklama: "B2 sınaması" }],
    kasa: { hesapId: "K1", hareket: { id: "b2-kasa-" + Math.random(), tarih: "2026-12-07", yon: "Giriş", tutar: 10, paraBirimi: "TRY", aciklama: "B2" } }, istek: "b2-" + Math.random(), zaman: new Date().toISOString(), kullaniciAd: "x" }).yuk,
};
// Beklenen (kural): K3 Ürünsüz Alış → muhasebe/fişler/cari; Ürünsüz Satış → + sipariş; Tahsilat → kas_yaz (bugünkü kural, değişmez).
const bekle = (oneri, kul, tur) => { const m = izin(kul); const var_ = (l) => l.some((x) => m.includes(x));
  if (tur === "Tahsilat (kasa ayaklı)") return var_(["muhasebe", "fisler", "cari"]);
  if (!oneri) return true;   // bugün: car_yaz yedi modülden herhangi biri → dört hesabın dördü de kaydetme sahibi
  return tur === "Ürünsüz Alış" ? var_(["muhasebe", "fisler", "cari"]) : var_(["muhasebe", "fisler", "cari", "siparis"]); };
async function dene(db, oneri) {
  const c = new Client({ host: "127.0.0.1", database: db, user: "postgres" }); await c.connect();
  await c.query("update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([{ id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" }, ...users])]);
  for (const u of users) for (const [tur, yap] of Object.entries(yukler)) {
    await c.query("begin"); let sonuc;
    try {
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta, sub: "00000000-0000-0000-0000-00000000000" + users.indexOf(u) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await c.query("set local role authenticated");
      await c.query("select public.fis_kes($1::jsonb)", [JSON.stringify({ ...yap(), istemci: { surum: SURUM } })]);
      await c.query("set constraints all immediate"); sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 150)}`; }
    finally { await c.query("rollback"); }
    console.log(`  ${oneri ? "186 kurulu" : "bugün"} · ${u.ad} (${izin(u.ad).join("/")}) · ${tur} → ${sonuc}`);
    check(`${oneri ? "186" : "bugün"} · ${u.ad} · ${tur}`, sonuc === "KABUL", bekle(oneri, u.ad, tur));
    if (oneri && sonuc !== "KABUL" && tur !== "Tahsilat (kasa ayaklı)") check(`186 · ${u.ad} · ${tur}: ret 42501, gerekeni söylüyor`, /^RET 42501 .*siparişe bağlı olmayan/.test(sonuc), true);
  }
  await c.end();
}
// SİPARİŞ BAĞI: fikstürde `sp-inc-1` (inc-musteri, Bekliyor; kalem kl-inc-40 = İnceleme Bot 1054 - Siyah/Vizon Yılan 40). Her denemede aynı
// işlemin içinde (postgres olarak, sonra GERİ ALINIR) başka carinin siparişi `sp-b2-diger` (ekr-musteri, kalem kl-b2-diger aynı ürün / renk) ve
// iptal sipariş `sp-b2-iptal` (inc-musteri) açılır. Yük: ürünsüz Satış / Alış (inc-musteri) + isteğe bağlı başlık siparişi + isteğe bağlı stok satırı.
const satir = (siparisId, kalemId, miktar) => ({ id: "b2-sh-" + Math.random(), fisId: E.FIS_YER, urunId: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40",
  miktar, kaynak: "B2 sınaması", tarih: "2026-12-07T10:00:00Z", cariId: "inc-musteri", ...(siparisId ? { siparisId, siparisNo: siparisId } : {}), ...(kalemId ? { kalemId } : {}) });
const bagli = (tur, { baslik, stok }) => { const y = yukler[`Ürünsüz ${tur}`]();
  if (baslik) y.fis = { ...y.fis, siparisId: baslik, siparisNo: baslik };
  if (stok) y.stok = { satirlar: [satir(stok[0], stok[1], tur === "Satış" ? -1 : 1)] };
  return y; };
const BAG = [
  // [ad, tür, yük ayarı, gerçek bağ mı]
  ["gerçek bağ: başlık sp-inc-1 + kalem kl-inc-40", "Satış", { baslik: "sp-inc-1", stok: ["sp-inc-1", "kl-inc-40"] }, true],
  ["gerçek bağ: yalnız başlık sp-inc-1 (ürünsüz)", "Satış", { baslik: "sp-inc-1" }, true],
  ["gerçek bağ: yalnız stok satırı kalemi kl-inc-40 (siparişi kalemden)", "Satış", { stok: [null, "kl-inc-40"] }, true],
  ["uydurma başlık siparişi sp-yok", "Satış", { baslik: "sp-yok" }, false],
  ["uydurma stok satırı siparişi sp-yok", "Satış", { stok: ["sp-yok", null] }, false],
  ["başka carinin siparişi sp-b2-diger (başlık)", "Satış", { baslik: "sp-b2-diger" }, false],
  ["başka carinin siparişi + kalemi (stok satırı)", "Satış", { stok: ["sp-b2-diger", "kl-b2-diger"] }, false],
  ["gerçek sipariş sp-inc-1 + BAŞKA siparişin kalemi kl-b2-diger", "Satış", { baslik: "sp-inc-1", stok: ["sp-inc-1", "kl-b2-diger"] }, false],
  ["iptal sipariş sp-b2-iptal (başlık)", "Satış", { baslik: "sp-b2-iptal" }, false],
  ["Alış: uydurma başlık siparişi sp-yok", "Alış", { baslik: "sp-yok" }, false],
  ["Alış: başka carinin siparişi sp-b2-diger", "Alış", { baslik: "sp-b2-diger" }, false],
];
const HAZIRLIK = `insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum) values
  ('sp-b2-diger', 'B2-DIGER', 'Satış', 'ekr-musteri', '2026-12-07', 'Bekliyor'), ('sp-b2-iptal', 'B2-IPTAL', 'Satış', 'inc-musteri', '2026-12-07', 'İptal');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, sira) values
  ('kl-b2-diger', 'sp-b2-diger', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 5, 0, 1),
  ('kl-b2-iptal', 'sp-b2-iptal', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 5, 0, 1);`;
// SİPARİŞ TİPİ × FİŞ TÜRÜ (8 Aralık, kullanıcı: "siparişe bağlı Alış'ın yalnız stok yetkili kullanıcıya açık olması mevcut kuralla uyumu
// açıkça değerlendirilsin"). 186 bağ muafiyeti siparişin TİPİNE bakmaz. Ekran (255 "Siparişten seç") yalnız fiş türüyle AYNI tipteki açık
// siparişleri listeler; tip uyumsuz bağ yalnız doğrudan API ile kurulabilir. Aynı carinin (inc-musteri) Alış siparişi sp-b2-alis açılır.
// İkinci turda (8 Aralık) tip uyumsuz eşleşmeler yalnız ÖLÇÜLDÜ: 186'da herkes için KABUL (açık bulgu). Üçüncü tur kararı (kullanıcı, 8 Aralık):
// "Alış fişi yalnız geçerli Alış siparişinde, Satış fişi yalnız geçerli Satış siparişinde muaf olsun; uyumsuz bağ muafiyet sağlamasın, normal
// fiş yetkisi denetlensin" → beklenen: bugün herkes KABUL; 186'da uyumlu bağ herkes KABUL, uyumsuz bağ yalnız TÜR YETKİSİ olan KABUL
// (Alış: muhasebe / fişler / cari; Satış: + sipariş), diğerleri 42501 ve iletide tip nedeni.
const TIP_HAZIRLIK = `insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum) values ('sp-b2-alis', 'B2-ALIS', 'Alış', 'inc-musteri', '2026-12-08', 'Bekliyor');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, sira) values
  ('kl-b2-alis', 'sp-b2-alis', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 5, 0, 1);`;
const TIP = [
  // [ad, fiş türü, yük ayarı, meşru mu]
  ["Alış ↔ Alış siparişi sp-b2-alis + kalem (mal kabul)", "Alış", { baslik: "sp-b2-alis", stok: ["sp-b2-alis", "kl-b2-alis"] }, true],
  ["Satış ↔ Satış siparişi sp-inc-1 + kalem (sevk)", "Satış", { baslik: "sp-inc-1", stok: ["sp-inc-1", "kl-inc-40"] }, true],
  ["Alış ↔ SATIŞ siparişi sp-inc-1 + kalem (tip uyumsuz: siparişten iade)", "Alış", { baslik: "sp-inc-1", stok: ["sp-inc-1", "kl-inc-40"] }, false],
  ["Satış ↔ ALIŞ siparişi sp-b2-alis + kalem (tip uyumsuz)", "Satış", { baslik: "sp-b2-alis", stok: ["sp-b2-alis", "kl-b2-alis"] }, false],
];
const TIP_OZET = [];
async function tipDene(db, oneri) {
  const c = new Client({ host: "127.0.0.1", database: db, user: "postgres" }); await c.connect();
  for (const u of users) for (const [ad, tur, ayar, mesru] of TIP) {
    await c.query("begin"); let sonuc;
    try {
      await c.query(TIP_HAZIRLIK);
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta, sub: "00000000-0000-0000-0000-00000000000" + users.indexOf(u) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await c.query("set local role authenticated");
      await c.query("select public.fis_kes($1::jsonb)", [JSON.stringify({ ...bagli(tur, ayar), istemci: { surum: SURUM } })]);
      await c.query("set constraints all immediate"); sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 400)}`; }   // 400: tip nedeni iletinin sonunda (200'de kesiliyordu — ölçüm hatası)
    finally { await c.query("rollback"); }
    console.log(`  ${oneri ? "186 kurulu" : "bugün"} · ${u.ad} (${izin(u.ad).join("/")}) · ${ad} → ${sonuc}`);
    TIP_OZET.push([oneri ? "186" : "bugün", u.ad, ad, sonuc.slice(0, 9)]);
    const turYetkisi = (tur === "Alış" ? ["muhasebe", "fisler", "cari"] : ["muhasebe", "fisler", "cari", "siparis"]).some((x) => izin(u.ad).includes(x));
    const want = !oneri || mesru || turYetkisi;
    check(`${oneri ? "186" : "bugün"} · ${u.ad} · ${ad}: ${mesru ? "uyumlu bağ" : "uyumsuz bağ"} → ${want ? "KABUL" : "RET"}`, sonuc === "KABUL", want);
    if (!want) check(`${oneri ? "186" : "bugün"} · ${u.ad} · ${ad}: ret 42501 + tip nedeni iletide`, /^RET 42501 .*Sipariş bağı geçersiz: sipariş \S+ bir (Alış|Satış) siparişi \((Alış|Satış) fişi yalnız/.test(sonuc), true);
  }
  await c.end();
}
async function bagDene(db, oneri) {
  const c = new Client({ host: "127.0.0.1", database: db, user: "postgres" }); await c.connect();
  for (const u of users) for (const [ad, tur, ayar, gercek] of BAG) {
    await c.query("begin"); let sonuc;
    try {
      await c.query(HAZIRLIK);
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta, sub: "00000000-0000-0000-0000-00000000000" + users.indexOf(u) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await c.query("set local role authenticated");
      await c.query("select public.fis_kes($1::jsonb)", [JSON.stringify({ ...bagli(tur, ayar), istemci: { surum: SURUM } })]);
      await c.query("set constraints all immediate"); sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 220)}`; }
    finally { await c.query("rollback"); }
    console.log(`  ${oneri ? "186 kurulu" : "bugün"} · ${u.ad} (${izin(u.ad).join("/")}) · ${ad} → ${sonuc}`);
    const m = izin(u.ad); const turYetkisi = (tur === "Alış" ? ["muhasebe", "fisler", "cari"] : ["muhasebe", "fisler", "cari", "siparis"]).some((x) => m.includes(x));
    // Beklenen (kural): fis_kes'in kendi ret kodları (KR003 / KR005 / KR006) bağdan bağımsız iş kuralıdır, herkes için aynı; ölçülür, beklenmez.
    // Yetki kararı: bugün herkes geçer; 186'da gerçek bağ → herkes geçer, geçersiz bağ → yalnız tür yetkisi olan.
    const isKurali = /^RET KR0/.test(sonuc);
    if (isKurali) { console.log(`    (iş kuralı reddi, yetkiden önce: ${sonuc.slice(4, 9)})`); continue; }
    const want = !oneri ? true : (gercek || turYetkisi);
    check(`${oneri ? "186" : "bugün"} · ${u.ad} · ${ad}`, sonuc === "KABUL", want);
    if (oneri && !want) check(`186 · ${u.ad} · ${ad}: ret 42501 + geçersiz bağın nedeni iletide`, /^RET 42501 .*Sipariş bağı geçersiz: /.test(sonuc), true);
  }
  // Doğrudan car_yaz (fişsiz cari satırı) — tetik fişsiz satıra bakmaz; fişsiz yazmayı mevcut koruma mı durduruyor, ölçülür.
  for (const u of users.filter((x) => ["Stokcu", "YalnizUretim"].includes(x.ad))) {
    await c.query("begin"); let sonuc;
    try {
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta, sub: "x" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await c.query("set local role authenticated");
      await c.query("select public.car_yaz($1::jsonb)", [JSON.stringify({ satirlar: [{ id: "b2-car-" + Math.random(), cari_id: "inc-musteri", tarih: "2026-12-07", yon: "Alacak", tutar: 10, para_birimi: "TRY", defter: "Genel", aciklama: "B2 doğrudan" }] })]);
      sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 160)}`; }
    finally { await c.query("rollback"); }
    console.log(`  ${oneri ? "186 kurulu" : "bugün"} · ${u.ad} · doğrudan car_yaz (fişsiz) → ${sonuc}`);
    check(`${oneri ? "186" : "bugün"} · ${u.ad} · doğrudan car_yaz fişsiz cari satırı yazamaz`, sonuc === "KABUL", false);
  }
  // TETİĞİN KENDİ DALLARI (savunma derinliği): `fis_kes` iptal siparişi (KR006) ve başlıktaki başka carinin siparişini (KR056) tetikten ÖNCE
  // reddettiği için bu dallara fis_kes yolundan ulaşılmıyor. Burada fis_kes'in içi taklit edilir (postgres oturumu `fis.kapi = acik`; istemci
  // bu ayarı veremez): fiş başlığı doğrudan yazılır, ardından hesap JWT'siyle cari satırı eklenir. Yalnız 186 kurulu kopyada.
  if (oneri) for (const u of users.filter((x) => ["Stokcu", "YalnizUretim", "Muhasebe"].includes(x.ad))) for (const [ad, tur, sid, gercek] of [
    ["tetik: iptal sipariş", "Satış", "sp-b2-iptal", false], ["tetik: başka carinin siparişi", "Satış", "sp-b2-diger", false],
    ["tetik: uydurma sipariş", "Satış", "sp-yok", false], ["tetik: gerçek sipariş", "Satış", "sp-inc-1", true], ["tetik: Alış iptal sipariş", "Alış", "sp-b2-iptal", false]]) {
    await c.query("begin"); let sonuc;
    try {
      await c.query(HAZIRLIK);
      await c.query("select set_config('fis.kapi','acik',true)");
      await c.query("insert into public.stk_fis (id, tur, cari_id, siparis_id, istek, tarih) values ('b2-dogrudan', $1, 'inc-musteri', $2, 'b2-d-' || random(), now())", [tur, sid]);
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true), set_config('fis.aktif','b2-dogrudan',true)", [JSON.stringify({ role: "authenticated", email: u.eposta }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await c.query("insert into public.car_hareket (id, cari_id, tarih, yon, tutar) values ('b2-d-car', 'inc-musteri', '2026-12-07', 'Borç', 10)");
      sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 220)}`; }
    finally { await c.query("rollback"); }
    console.log(`  186 kurulu · ${u.ad} · ${ad} → ${sonuc}`);
    const turYetkisi = (tur === "Alış" ? ["muhasebe", "fisler", "cari"] : ["muhasebe", "fisler", "cari", "siparis"]).some((x) => izin(u.ad).includes(x));
    const want = gercek || turYetkisi;
    check(`186 · ${u.ad} · ${ad}`, sonuc === "KABUL", want);
    if (!want) check(`186 · ${u.ad} · ${ad}: ret 42501 + neden`, /^RET 42501 .*Sipariş bağı geçersiz: sipariş \S+ (iptal|bu carinin değil|sunucuda yok)/.test(sonuc), true);
  }
  await c.end();
}
(async () => { await dene(process.env.B2_ONCE_DB, false); await dene(process.env.B2_DB, true); await bagDene(process.env.B2_ONCE_DB, false); await bagDene(process.env.B2_DB, true);
  await tipDene(process.env.B2_ONCE_DB, false); await tipDene(process.env.B2_DB, true);
  console.log("ÖZET sipariş tipi × fiş türü (koşu · kullanıcı · eşleşme → sonuç):"); for (const r of TIP_OZET) console.log(`  ${r.join(" · ")}`); })()
  .catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(() => { console.log(`TOTAL ${pass} PASS ${fail} FAIL`); process.exitCode = fail ? 1 : 0; });
