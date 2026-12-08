// B2 (186) ÜÇÜNCÜ TUR — ETKİ SORGUSU ile TETİĞİN TUTARLILIĞI (8 Aralık; kullanıcı: "SQL ile etki sorgusunu birlikte güncelle").
// Yalnız yerel. Şablondan (B2_SABLON, 186 YOK) bir kopyada, kullanıcıların JWT'siyle `fis_kes` üzerinden her bağ sınıfından fiş GERÇEKTEN
// kesilir (kalıcı; yalnız bu kopyada): tip uyumsuz (Stokcu: Alış ↔ Satış siparişi; Muhasebe: Satış ↔ Alış siparişi), geçerli bağ (Stokcu:
// Alış ↔ Alış siparişi), bağsız (Stokcu: Satış). Sonra 186-…-salt-okur.sql çalıştırılır: bağ sınıfı ve "kurulumdan sonra" tahmini okunur.
// Ardından 186 KURULUR ve aynı kullanıcı aynı yükü yeniden dener (ROLLBACK): tahmin "KURULUMDAN SONRA YAPAMAZ" ise tetik 42501 vermeli;
// "yetkisi yetiyor" / "muaf" ise KABUL. Tahmin ile gerçek karar aynı değilse sorgu yanıltıcıdır.
const { Client } = require(process.env.KOPRU_PG || "pg"); const E = require("../erp.cjs");
const { execFileSync } = require("child_process"); const path = require("path");
const SABLON = process.env.B2_SABLON || "b2c_sablon", DB = "b2c_etki", SURUM = "1.744.293";
const G = path.join(__dirname, "../../stok-v2/guvenlik");
const psql = (db, a) => execFileSync("psql", ["-h", "localhost", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", ...a], { encoding: "utf8" });
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); };
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = { Muhasebe: ["cari", "muhasebe", "fisler", "siparis"], Stokcu: ["stok"] };
const users = Object.keys(izin).map((n, i) => ({ id: "codex-e" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin[n].includes(m), kaydetme: izin[n].includes(m), silme: false }])) }));
const yuk = (tur, kul, sid, kid) => { const y = E.paraFisiYuku({ fis: { tur, onek: tur === "Alış" ? "AF" : "SF", kaynak: "Cari", ...(sid ? { siparisId: sid, siparisNo: sid } : {}) }, cariId: "inc-musteri",
    hareketler: [{ tarih: "2026-12-08", yon: tur === "Alış" ? "Alacak" : "Borç", tutar: 10, paraBirimi: "TRY", defter: "Genel", aciklama: "B2 etki" }],
    istek: "b2e-" + Math.random(), zaman: new Date().toISOString(), kullaniciAd: kul }).yuk;
  if (sid) y.stok = { satirlar: [{ id: "b2e-sh-" + Math.random(), fisId: E.FIS_YER, urunId: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: tur === "Satış" ? -1 : 1,
    kaynak: "B2 etki", tarih: "2026-12-08T10:00:00Z", cariId: "inc-musteri", siparisId: sid, siparisNo: sid, kalemId: kid }] };
  return y; };
const DENEME = [
  // [ad, kullanıcı, tür, sipariş, kalem, beklenen bağ sınıfı, beklenen tahmin]
  ["Alış ↔ SATIŞ siparişi", "Stokcu", "Alış", "sp-inc-1", "kl-inc-40", "tip uyumsuz bağ (sipariş tipi ≠ fiş türü)", "KURULUMDAN SONRA YAPAMAZ"],
  ["Satış ↔ ALIŞ siparişi", "Muhasebe", "Satış", "sp-b2-alis", "kl-b2-alis", "tip uyumsuz bağ (sipariş tipi ≠ fiş türü)", "yetkisi yetiyor"],
  ["Alış ↔ Alış siparişi", "Stokcu", "Alış", "sp-b2-alis", "kl-b2-alis", "geçerli bağ", "muaf — etkilenmez"],
  ["bağsız Satış", "Stokcu", "Satış", null, null, "bağsız", "KURULUMDAN SONRA YAPAMAZ"],
];
const sayim = async (c) => Object.values((await c.query(`select (select count(*) from public.fis_defteri)::int a, (select count(*) from public.stk_hareket)::int b,
  (select coalesce(sum(miktar),0) from public.stk_hareket)::float c, (select count(*) from public.car_hareket)::int d,
  (select coalesce(sum(case when yon='Borç' then tutar else -tutar end),0) from public.car_hareket where cari_id='inc-musteri')::float e`)).rows[0]);
async function kes(c, u, y, geriAl) {
  await c.query("begin"); let s;
  try {
    await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    await c.query("select public.fis_kes($1::jsonb)", [JSON.stringify({ ...y, istemci: { surum: SURUM } })]);
    await c.query("set constraints all immediate"); s = "KABUL";
  } catch (e) { s = `RET ${e.code} ${e.message.slice(0, 300)}`; }
  await c.query(geriAl || s !== "KABUL" ? "rollback" : "commit"); return s;
}
(async () => {
  psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); psql("postgres", ["-qc", `create database ${DB} template ${SABLON}`]);
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  check("başlangıç: 186 tetiği yok", Number((await c.query("select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'")).rows[0].n), 0);
  await c.query("update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([{ id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" }, ...users])]);
  await c.query(`insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum) values ('sp-b2-alis', 'B2-ALIS', 'Alış', 'inc-musteri', '2026-12-08', 'Bekliyor');
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, sira) values ('kl-b2-alis', 'sp-b2-alis', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 5, 0, 1);`);
  const yukler = DENEME.map((d) => yuk(d[2], d[1], d[3], d[4]));
  for (const [i, d] of DENEME.entries()) {
    const s = await kes(c, users.find((u) => u.ad === d[1]), yukler[i], false);
    console.log(`186 yok · ${d[1]} · ${d[0]} → ${s} (kalıcı)`); check(`186 yok · ${d[1]} · ${d[0]}: kesildi`, s, "KABUL");
  }
  await c.end();
  const so = psql(DB, ["-A", "-F", "|", "-f", path.join(G, "186-b2-fis-tur-yetkisi-salt-okur.sql")]);
  console.log("── salt okur (186 kurulmadan) ──\n" + so.trim());
  const satir = so.split("\n").filter((l) => l.startsWith("2-son-90-gun|")).map((l) => l.split("|"));
  for (const d of DENEME) {
    const r = satir.find((x) => x[1] === d[2] && x[2] === d[5] && x[3] === d[1]);
    check(`etki · ${d[1]} · ${d[0]}: bağ sınıfı + tahmin`, r ? [r[2], r[7]] : null, [d[5], d[6]]);
  }
  psql(DB, ["-qf", path.join(G, "186-b2-fis-tur-yetkisi-uygula.sql")]);
  const c2 = new Client({ host: "localhost", database: DB, user: "postgres" }); await c2.connect();
  check("186 kuruldu", Number((await c2.query("select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'")).rows[0].n), 1);
  for (const d of DENEME) {
    const y = yuk(d[2], d[1], d[3], d[4]);
    const once = await sayim(c2);
    const s = await kes(c2, users.find((u) => u.ad === d[1]), y, true);
    const bekl = d[6] === "KURULUMDAN SONRA YAPAMAZ" ? "RET 42501" : "KABUL";
    console.log(`186 kurulu · ${d[1]} · ${d[0]} → ${s} (geri alındı)`);
    check(`tutarlılık · ${d[1]} · ${d[0]}: tahmin "${d[6]}" ↔ tetik`, s.slice(0, bekl.length), bekl);
    // Ret, hata koduyla (42501) sayılır; aşağıdaki sıfır fark ayrıca istenen "fiş / stok / cari 0" ölçümüdür, ret kanıtı değildir.
    if (bekl !== "KABUL") { const son = await sayim(c2); check(`186 kurulu · ${d[1]} · ${d[0]}: fiş / stok satırı / stok toplamı / cari satırı / müşteri bakiyesi farkı`, son.map((v, i) => +(v - once[i]).toFixed(4)), [0, 0, 0, 0, 0]); }
  }
  await c2.end();
  if (process.env.TUT !== "1") psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(() => { console.log(`TOTAL ${pass} PASS ${fail} FAIL`); process.exitCode = fail ? 1 : 0; });
