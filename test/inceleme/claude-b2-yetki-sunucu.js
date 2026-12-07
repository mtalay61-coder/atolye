// B2 ÖNERİSİ (186) — SUNUCU DÜZEYİ: K3 "Ürünsüz kayıt" (cari kartı, stoksuz Alış / Satış satırı, aile para) ve kasa ayaklı tahsilat.
// Ekranın kurduğu yük (`paraFisiYuku`, erp.cjs) doğrudan `fis_kes`e, hesap JWT'siyle, her deneme kendi işleminde ve GERİ ALINARAK.
// Yalnız yerel: B2_DB (186 kurulu kopya) ve B2_ONCE_DB (kurulu değil). Kullanıcılar claude-b2-yetki-ekran.js ile aynı izinlerde.
const { Client } = require(process.env.KOPRU_PG || "pg"); const E = require("../erp.cjs");
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (n) => ({ Muhasebe: ["cari", "muhasebe", "fisler", "siparis"], Uretim: ["uretim", "stok", "siparis"], Stokcu: ["stok"] })[n] || ["siparis", "uretim", "stok"];
const users = ["Satis", "Uretim", "Muhasebe", "Stokcu"].map((n, i) => ({ id: "codex-u" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(n).includes(m), kaydetme: izin(n).includes(m), silme: false }])) }));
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
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta, sub: "00000000-0000-0000-0000-00000000000" + users.indexOf(u) }), JSON.stringify({ "x-atolye-surum": "1.744.265" })]);
      await c.query("set local role authenticated");
      await c.query("select public.fis_kes($1::jsonb)", [JSON.stringify({ ...yap(), istemci: { surum: "1.744.265" } })]);
      await c.query("set constraints all immediate"); sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 150)}`; }
    finally { await c.query("rollback"); }
    console.log(`  ${oneri ? "186 kurulu" : "bugün"} · ${u.ad} (${izin(u.ad).join("/")}) · ${tur} → ${sonuc}`);
    check(`${oneri ? "186" : "bugün"} · ${u.ad} · ${tur}`, sonuc === "KABUL", bekle(oneri, u.ad, tur));
    if (oneri && sonuc !== "KABUL" && tur !== "Tahsilat (kasa ayaklı)") check(`186 · ${u.ad} · ${tur}: ret 42501, gerekeni söylüyor`, /^RET 42501 .*siparişe bağlı olmayan/.test(sonuc), true);
  }
  await c.end();
}
(async () => { await dene(process.env.B2_ONCE_DB, false); await dene(process.env.B2_DB, true); })()
  .catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(() => { console.log(`TOTAL ${pass} PASS ${fail} FAIL`); process.exitCode = fail ? 1 : 0; });
