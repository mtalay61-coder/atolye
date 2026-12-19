#!/usr/bin/env node
// M19 HEDEFLİ SINAMASI — GERÇEK PostgREST üstünden (19 Aralık 2026; 249 §16.14).
// Kullanıcı: "S-1 ve S-2 daraltılsın. İlişki … kullanıcının sunucuda erişmeye yetkili olduğu fiş/fatura/irsaliye/sevk veya siparişe dayansın.
// Siparişlerin bugün herkese okunabiliyor olması adres erişimi için yetki kanıtı sayılmasın. İlgisiz bir cari kimliği gönderilerek kişisel bilgi
// alınamadığı hedefli testle doğrulansın." + resmi unvan, S-7 (siparişsiz Satış fişi), hızlı cari (Cari kaydetme), eski stok hareketi (okuma
// yok), yeni stok hareketi (Stok ya da ilgili Üretim / Sipariş görüntüleme). Beklenen değerler aşağıda AÇIKÇA yazılı (kuraldan türetilmez).
// Düzenek: k26_k1 (K1_KAYNAK) kopyası + M12 … M18 (P-7 sırası) + fikstür + M19; PostgREST ikili dosyası PGRST_BIN; geçici bağlantı rolü.
// JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL. Fikstür: kullanıcı listesi Yönetici rol taklidiyle; belge / hareket satırları bakım
// bağlantısıyla `session_replication_role = replica` altında (tetik ve dış anahtar denetimi ATLANIR; CHECK kısıtları geçerli) — yalnız OKUMA
// kuralını ölçmek için kurulmuş en küçük satırlar, gerçek iş akışı DEĞİL (iş akışı takımları ayrı).
// K1M_M19=0 → ters kontrol (M19'suz taban; FARKLI çıkmalı).
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const MD = path.join(KOK, "stok-v2/model2");
const PAKET = ["M12-mali-fis-yetkisi", "M13-okuma-yetkisi", "M14-cop-yazma", "M15-onay-cek-erisim", "M16-tanim-silme-hakki", "M17-eski-tablo-haklari",
  "M18-onay-uygula"].map((a) => path.join(MD, `${a}.sql`));
const M19 = path.join(MD, "M19-belge-bagli-okuma.sql");
const M19_KUR = process.env.K1M_M19 !== "0";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, M19_KUR ? "cikti/k1-belge-bagli-m19.txt" : "cikti/k1-belge-bagli-m19-ters.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1m_m19";
const DB_DUR = "k1m_m19_dur";
const ROL = "k1m19_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1M_PORT || 3919);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.975";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 160);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
// İzlenen kişisel değerler (birbirinin alt dizgisi DEĞİL; her caride aynı; sorgular tek cari kimliğiyle yapılır → hangi carinin bilgisi geldiği kesin).
const IZ = { telefon: "0555 191 91 91", vergiNo: "4646464646", adres: "M19 Sokak 19", tckn: "19191919191", eposta: "m19@ornek.invalid",
  vergiDairesi: "M19 Vergi Dairesi", whatsapp: "0555 919 19 19", subeAdres: "M19 Sube Adresi 9", resim: "M19RESIMVERISI", resmiUnvan: "M19 Resmi Unvan A.S." };
const FATURA = ["telefon", "vergiNo", "adres", "tckn", "eposta", "vergiDairesi", "resmiUnvan"];
const SEVK = ["adres", "subeAdres"];
const TUM = Object.keys(IZ);
const g = { goruntuleme: true };
const K = (e, y) => [e, y];
const KUL = {
  yon: K("yonetici@atolye.local"),
  carigor: K("k19-carigor@atolye.local", { cari: g }),
  fisgor: K("k19-fisgor@atolye.local", { fisler: g }),
  fisfat: K("k19-fisfat@atolye.local", { fisler: g, fatura: { satis: true } }),
  fissip: K("k19-fissip@atolye.local", { fisler: g, siparis: g }),
  depogor: K("k19-depogor@atolye.local", { stok: g }),
  sipgor: K("k19-sipgor@atolye.local", { siparis: g }),
  uretgor: K("k19-uretgor@atolye.local", { uretim: g }),
  tanimci: K("k19-tanimci@atolye.local", { tanimlar: g }),
  cariduz: K("k19-cariduz@atolye.local", { cari: { kaydetme: true, duzenleme: true }, fisler: g }),
  carikay: K("k19-carikay@atolye.local", { cari: { kaydetme: true } }),
  stokkay: K("k19-stokkay@atolye.local", { stok: { goruntuleme: true, kaydetme: true } }),
  sipkay: K("k19-sipkay@atolye.local", { siparis: { goruntuleme: true, kaydetme: true } }),
};
// CARİLER ve bağlı belgeleri (fikstür):
//   c-fis     stk_fis Tahsilat (para; siparişsiz)          c-sat0   stk_fis Satış (para; siparis_id YOK)
//   c-sip     siparisler s-sip + stk_fis Satış (siparis_id s-sip)
//   c-sevk    stk2_sevk (fiş F-SV)                          c-fat    stk2_fatura satış (kesin, 0 tutar)
//   c-ilgisiz hiçbir belge yok
const CARILER = ["c-fis", "c-sat0", "c-sip", "c-sevk", "c-fat", "c-ilgisiz"];
// BEKLENEN cariler_oku kişisel değerleri (kullanıcı × cari), el ile:
const H = [...TUM]; const R = ["resim"]; const N = [];
const BEK = {
  yon:     { "c-fis": H, "c-sat0": H, "c-sip": H, "c-sevk": H, "c-fat": H, "c-ilgisiz": H },
  carigor: { "c-fis": H, "c-sat0": H, "c-sip": H, "c-sevk": H, "c-fat": H, "c-ilgisiz": H },
  fisgor:  { "c-fis": FATURA, "c-sat0": FATURA, "c-sip": FATURA, "c-sevk": N, "c-fat": N, "c-ilgisiz": N },   // c-sip: Satış fişi (para) Fişler'e açık
  fisfat:  { "c-fis": FATURA, "c-sat0": FATURA, "c-sip": FATURA, "c-sevk": N, "c-fat": FATURA, "c-ilgisiz": N },
  fissip:  { "c-fis": [...FATURA, ...R], "c-sat0": [...FATURA, ...R], "c-sip": [...FATURA, ...R], "c-sevk": [...FATURA, ...R], "c-fat": R, "c-ilgisiz": R },
  depogor: { "c-fis": N, "c-sat0": N, "c-sip": N, "c-sevk": SEVK, "c-fat": N, "c-ilgisiz": N },
  sipgor:  { "c-fis": R, "c-sat0": R, "c-sip": R, "c-sevk": R, "c-fat": R, "c-ilgisiz": R },
  uretgor: { "c-fis": R, "c-sat0": R, "c-sip": R, "c-sevk": R, "c-fat": R, "c-ilgisiz": R },
  tanimci: { "c-fis": N, "c-sat0": N, "c-sip": N, "c-sevk": N, "c-fat": N, "c-ilgisiz": N },
};
// BEKLENEN stk_fis başlıkları (S-7): F-TH (Tahsilat, c-fis), F-S0 (Satış siparişsiz, c-sat0), F-S1 (Satış, sipariş s-sip, c-sip).
const FIS = { yon: ["F-S0", "F-S1", "F-TH"], carigor: ["F-S0", "F-S1", "F-TH"], fisgor: ["F-S0", "F-S1", "F-TH"], sipgor: ["F-S1"],
  depogor: [], uretgor: [], tanimci: [] };
// BEKLENEN yeni stok hareketi: F-ST (stok girişi, bağsız), F-UR (üretime bağlı: stk2_uretim_islem_fis), F-SV (sevk: stk2_sevk).
const HAR = { yon: ["F-ST", "F-SV", "F-UR"], depogor: ["F-ST", "F-SV", "F-UR"], uretgor: ["F-UR"], sipgor: ["F-SV"], fissip: ["F-SV"],
  fisgor: [], tanimci: [], carigor: [] };

let c, sunucu; const KIMLIK = {};
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}) {
  const e = KUL[kim][0];
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: { "Content-Type": "application/json", "x-atolye-surum": SURUM,
    Authorization: `Bearer ${jwt({ role: "authenticated", email: e, sub: KIMLIK[e] })}`, ...ekBaslik }, body: yontem === "GET" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}
const icerir = (metin, ad) => String(metin).includes(IZ[ad]);

function fikstur(db) {
  // Bakım bağlantısı, replica kipinde (tetik / dış anahtar atlanır; CHECK geçerli). Yalnız okuma kuralı için en küçük satırlar.
  const ek = JSON.stringify({ tckn: IZ.tckn, eposta: IZ.eposta, vergiDairesi: IZ.vergiDairesi, whatsapp: IZ.whatsapp, altTip: "Bayi", resmiUnvan: IZ.resmiUnvan,
    subeler: [{ id: "sb1", ad: "M19 Sube", adres: IZ.subeAdres }] }).replace(/'/g, "''");
  const cariSql = CARILER.map((id, i) => `('${id}', 'M19 ${id}', 'Müşteri', ${1900 + i}, '${IZ.telefon}', '${IZ.vergiNo}', '${IZ.adres}', 'data:image/png;base64,${IZ.resim}', '${ek}'::jsonb)`).join(",\n");
  psql(db, ["-c", `
set session_replication_role = replica;
insert into cariler (id, unvan, tip, kod, telefon, vergi_no, adres, resim, ek) values ${cariSql};
insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih, surum) values ('s-sip', 'SAT-M19', 'Satış', 'c-sip', 'Bekliyor', '2026-12-19', 1);
insert into stk_fis (id, tur, aile, cari_id, siparis_id, tarih) values
  ('F-TH', 'Tahsilat', 'para', 'c-fis', null, '2026-12-19'), ('F-S0', 'Satış', 'para', 'c-sat0', null, '2026-12-19'),
  ('F-S1', 'Satış', 'para', 'c-sip', 's-sip', '2026-12-19');
insert into stk_depo (id, ad) values ('dp-m19', 'M19 Depo');
insert into birim (id, ad) values ('br-m19', 'adet');
insert into stk2_fis (id, no, tur, donem_id, istek) values ('F-ST', 'GIR-M19', 'GIR', 'D1', 'i-st'), ('F-UR', 'UST-M19', 'UST', 'D1', 'i-ur'),
  ('F-SV', 'SEV-M19', 'SEV', 'D1', 'i-sv');
insert into stk2_hareket (id, fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar) overriding system value values
  (919001, 'F-ST', 'D1', 1, 'v-m19', 'u-m19', 'depo', 'dp-m19', 7, 'br-m19', 1, 7),
  (919002, 'F-UR', 'D1', 1, 'v-m19', 'u-m19', 'depo', 'dp-m19', 2, 'br-m19', 1, -2),
  (919003, 'F-SV', 'D1', 1, 'v-m19', 'u-m19', 'depo', 'dp-m19', 3, 'br-m19', 1, -3);
insert into stk_kaynak_bag (id, donem_id, cikis_hareket_id, giris_hareket_id, miktar) overriding system value values (919101, 'D1', 919003, 919001, 3);
insert into stk2_uretim_islem_fis (islem_id, fis_id, donem_id, sira) values ('isl-m19', 'F-UR', 'D1', 1);
insert into stk2_sevk (fis_id, donem_id, siparis_id, cari_id) values ('F-SV', 'D1', 's-sip-yok', 'c-sevk');
insert into stk2_fatura (id, no, tur, durum, donem_id, cari_id, fatura_tarihi, para_birimi, kur, kur_tarihi, defter, matrah, kdv_tutari, toplam, toplam_try, istek)
  values ('FT-M19', 'SF-M19', 'satis', 'kesin', 'D1', 'c-fat', '2026-12-19', 'TRY', 1, '2026-12-19', 'Genel', 0, 0, 0, 0, 'i-ft');
`]);
}

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  for (const f of PAKET) psql(DB, ["-f", f]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k19-${k}`, kullaniciAdi: `k19-${k}`, eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const [, v] of Object.entries(KUL)) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(v[0]), v[0]]);
  for (const [, v] of Object.entries(KUL)) KIMLIK[v[0]] = (await c.query("select id::text from auth.users where lower(email) = $1", [v[0]])).rows[0].id;
  const yonId = KIMLIK[KUL.yon[0]];
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: yonId }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await c.query("set local role authenticated");
  await c.query("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await c.query("commit");
  fikstur(DB);
  if (M19_KUR) psql(DB, ["-f", M19]);
  // Eski stok hareketi: M19 SONRASI bir satır (kural satır varken de okutmuyor mu?). Bakım bağlantısı, replica.
  psql(DB, ["-c", "set session_replication_role = replica; insert into stk_hareket (id, fis_id, varyant_id, urun_id, miktar, cari_id) values ('eh-m19', 'F-TH', 'v-m19', 'u-m19', 5, 'c-fis')"]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k19-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) return; } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M19 belge bağlı okuma — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 … M18${M19_KUR ? " + M19" : " (M19 YOK — ters kontrol)"}`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${gorulen}`); };
  const ret = (r) => r.durum >= 400 && /42501/.test(String(r.kod));
  const say = (r) => (Array.isArray(r.j) ? r.j.length : -1);
  const kume = (a) => JSON.stringify([...a].sort());

  // ── B: CARİ KİŞİSEL BİLGİSİ BELGE BAĞIYLA (cariler_oku, kimlik gönderilerek) ──
  for (const [kim, m] of Object.entries(BEK)) {
    yaz(`── B ${kim} ${KUL[kim][1] ? JSON.stringify(KUL[kim][1]) : "(pilot kaydı: Yönetici)"}`);
    for (const id of CARILER) {
      const r = await istek(kim, "rpc/cariler_oku", { p_idler: [id] });
      const gorulen = TUM.filter((a) => icerir(r.metin, a));
      olc(`B ${id}`, `[${m[id].join(", ")}]`, r.durum === 200 && say(r) === 1 && r.metin.includes(`M19 ${id}`) && kume(gorulen) === kume(m[id]),
        `HTTP ${r.durum} · [${gorulen.join(", ")}]`);
    }
    // Sevk ekranının yolu (159 stk2SevkCarisiOku geri dönüşü): sütun seçimiyle, ilgisiz cari.
    const r = await istek(kim, "rpc/cariler_oku", { p_sutunlar: ["id", "unvan", "adres", "ek"], p_sinir: 1, p_atla: 0, p_idler: ["c-ilgisiz"] });
    const bek = BEK[kim]["c-ilgisiz"].filter((a) => ["adres", "subeAdres", "resmiUnvan", "tckn", "eposta", "vergiDairesi", "whatsapp"].includes(a));
    olc("B ilgisiz cari, sevk ekranı sütunları (id, unvan, adres, ek)", `[${bek.join(", ")}]`,
      r.durum === 200 && kume(TUM.filter((a) => icerir(r.metin, a))) === kume(bek), `HTTP ${r.durum} · [${TUM.filter((a) => icerir(r.metin, a)).join(", ")}]`);
  }
  // Doğrudan tablo: kişisel sütun hâlâ kapalı (M13 sütun hakkı aynen).
  { const r = await istek("depogor", "cariler?select=id,adres&id=eq.c-ilgisiz", null, "GET");
    olc("B doğrudan cariler?select=adres (ilgisiz, depogor)", "42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
  // Liste (kimliksiz): resmi unvan yalnız bağlı carilerde.
  { const r = await istek("fisgor", "rpc/cariler_oku", {});
    const ru = Array.isArray(r.j) ? r.j.filter((x) => x.ek && x.ek.resmiUnvan).map((x) => x.id) : [];
    olc("B liste fisgor: resmiUnvan taşıyan cariler", kume(["c-fis", "c-sat0", "c-sip"]), r.durum === 200 && kume(ru) === kume(["c-fis", "c-sat0", "c-sip"]), kume(ru)); }
  { const r = await istek("sipgor", "rpc/cariler_oku", {});
    const ru = Array.isArray(r.j) ? r.j.filter((x) => x.ek && x.ek.resmiUnvan).map((x) => x.id) : [];
    olc("B liste sipgor: resmiUnvan taşıyan cariler", "[]", r.durum === 200 && ru.length === 0 && say(r) === CARILER.length, `${kume(ru)} · ${say(r)} cari (kısa unvan + kod)`); }

  // ── W: YAZMA KORUMASI belge bağıyla (cariduz: Cari kaydet + düzenle, Cari GÖRMEZ, Fişler görür) ──
  yaz("── W yazma koruması (M1301, belge bağı)");
  const cari = async (id) => (await c.query("select telefon, unvan, ek from cariler where id = $1", [id])).rows[0];
  { const once = await cari("c-fis"); const r = await istek("cariduz", "rpc/korumali_yaz", { p_tablo: "cariler", p_satirlar: [{ alanlar: { id: "c-fis", unvan: "M19 c-fis", telefon: "0555 000 00 01" } }] }); const sonra = await cari("c-fis");
    olc("W1 bağlı cari (c-fis) telefon değişikliği", "200; telefon değişir (Fişler + belge bağı → görünür alan)", r.durum === 200 && sonra.telefon === "0555 000 00 01" && once.telefon !== sonra.telefon, `HTTP ${r.durum} · ${kisa(r.ileti)}`); }
  { const once = await cari("c-ilgisiz"); const r = await istek("cariduz", "rpc/korumali_yaz", { p_tablo: "cariler", p_satirlar: [{ alanlar: { id: "c-ilgisiz", unvan: "M19 c-ilgisiz", telefon: "0555 000 00 02" } }] }); const sonra = await cari("c-ilgisiz");
    olc("W2 ilgisiz cari telefon değişikliği", "42501 M1301, satır aynı", ret(r) && /M1301/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await cari("c-ilgisiz"); const r = await istek("cariduz", "rpc/korumali_yaz", { p_tablo: "cariler", p_satirlar: [{ alanlar: { id: "c-ilgisiz", unvan: "M19 c-ilgisiz" }, ek_yama: { resmiUnvan: "Baska Unvan" } }] }); const sonra = await cari("c-ilgisiz");
    olc("W3 ilgisiz cari ek.resmiUnvan değişikliği", "42501 M1301, satır aynı", ret(r) && /M1301/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }

  // ── S7: para fişi başlığı ──
  yaz("── S7 stk_fis başlığı (Satış fişi siparişe bağlı değilse Sipariş görüntüleyene kapalı)");
  for (const [kim, bek] of Object.entries(FIS)) {
    const r = await istek(kim, "stk_fis?select=id&id=in.(F-TH,F-S0,F-S1)", null, "GET");
    olc(`S7 ${kim}`, kume(bek), r.durum === 200 && kume((r.j || []).map((x) => x.id)) === kume(bek), `HTTP ${r.durum} · ${kume((r.j || []).map((x) => x.id))}`);
  }

  // ── HC: hızlı cari ──
  yaz("── HC yeni cari kartı (Cari kaydetme)");
  const varMi = async (id) => (await c.query("select count(*)::int n from cariler where id = $1", [id])).rows[0].n;
  { const r = await istek("stokkay", "cariler", { id: "c-hc-stok", unvan: "M19 Hizli Tedarikci", tip: "Tedarikçi" }, "POST", { Prefer: "return=minimal" });
    olc("HC1 stokkay (Stok kaydetme) yalnız unvan + tip", "KR040 (gereken: cari: kaydetme), satır yok", r.durum >= 400 && r.kod === "KR040" && /cari: kaydetme/.test(r.ileti) && (await varMi("c-hc-stok")) === 0, `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const r = await istek("sipkay", "cariler", { id: "c-hc-sip", unvan: "M19 Hizli Musteri", tip: "Müşteri" }, "POST", { Prefer: "return=minimal" });
    olc("HC2 sipkay (Sipariş kaydetme) yalnız unvan + tip", "KR040, satır yok", r.durum >= 400 && r.kod === "KR040" && (await varMi("c-hc-sip")) === 0, `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const r = await istek("carikay", "cariler", { id: "c-hc-cari", unvan: "M19 Hizli Cari", tip: "Tedarikçi" }, "POST", { Prefer: "return=minimal" });
    olc("HC3 carikay (Cari kaydetme)", "201, satır var", r.durum === 201 && (await varMi("c-hc-cari")) === 1, `HTTP ${r.durum} · ${kisa(r.ileti)}`); }
  { const r = await istek("stokkay", "cariler", [{ id: "c-hc-cari", unvan: "M19 Hizli Cari", tip: "Tedarikçi" }], "POST", { Prefer: "resolution=merge-duplicates,return=minimal" });
    olc("HC4 stokkay mevcut satıra aynı değerlerle upsert (040 yolu)", "M19 reddi YOK (yeni kart değil)", !/yeni cari kartı/.test(r.ileti) && r.durum < 400, `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }

  // ── EH: eski stok hareketi (tabloda 1 satır var — M19 sonrası bakım bağlantısıyla eklendi) ──
  yaz("── EH eski stok hareketi (okuma yok; hata yok, boş liste)");
  for (const kim of ["yon", "depogor", "fisgor"]) {
    const r1 = await istek(kim, "stk_hareket?select=ek,iptal&fis_id=in.(F-TH)", null, "GET");
    const r2 = await istek(kim, "stok_hareketleri?select=*", null, "GET");
    const r3 = await istek(kim, "varyantlar?select=*&limit=5", null, "GET");
    olc(`EH ${kim} stk_hareket (078 yolu) + stok_hareketleri (045) + varyantlar`, "200 0 satır + 200 0 satır + 200",
      r1.durum === 200 && say(r1) === 0 && r2.durum === 200 && say(r2) === 0 && r3.durum === 200,
      `HTTP ${r1.durum}/${r2.durum}/${r3.durum} · ${say(r1)} + ${say(r2)} satır`);
  }
  { const r = await istek("depogor", "stk2_eski_bakiye_v?select=*", null, "GET");
    olc("EH stk2_eski_bakiye_v (kullanılmayan sahip-çalışır görünüm)", "42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }

  // ── YH: yeni stok hareketi ──
  yaz("── YH stk2 hareketi (Stok ya da ilgili Üretim / Sipariş görüntüleme)");
  for (const [kim, bek] of Object.entries(HAR)) {
    const r1 = await istek(kim, "stk2_hareket_v?select=fis_id,miktar,depo_ad&fis_id=in.(F-ST,F-UR,F-SV)", null, "GET");
    const r2 = await istek(kim, "stk2_hareket?select=fis_id,miktar,depo_id&fis_id=in.(F-ST,F-UR,F-SV)", null, "GET");
    const r3 = await istek(kim, "stk2_fis_v?select=id,satir_sayisi,depolar&id=in.(F-ST,F-UR,F-SV)", null, "GET");
    const r4 = await istek(kim, "stk2_fis_kullanim_v?select=*&giris_fis_id=eq.F-ST", null, "GET");
    const f1 = (r1.j || []).map((x) => x.fis_id); const f2 = (r2.j || []).map((x) => x.fis_id);
    const dolu = (r3.j || []).filter((x) => x.satir_sayisi != null || x.depolar != null).map((x) => x.id);
    const kul = bek.includes("F-ST") && bek.includes("F-SV") ? 1 : 0;
    olc(`YH ${kim}`, `görünüm ${kume(bek)} · tablo ${kume(bek)} · fiş listesi 3 başlık, sayı/depo dolu ${kume(bek)} · kullanım ${kul}`,
      r1.durum === 200 && r2.durum === 200 && r3.durum === 200 && r4.durum === 200 && kume(f1) === kume(bek) && kume(f2) === kume(bek)
        && say(r3) === 3 && kume(dolu) === kume(bek) && say(r4) === kul,
      `HTTP ${r1.durum}/${r2.durum}/${r3.durum}/${r4.durum} · ${kume(f1)} · ${kume(f2)} · ${say(r3)} başlık, dolu ${kume(dolu)} · kullanım ${say(r4)}`);
  }

  // ── G: kurulum koruması — stk_hareket doluysa M19 DURUR, hiçbir şey değişmez (bakım bağlantısı) ──
  if (M19_KUR) {
    yaz("── G kurulum koruması");
    psql("postgres", ["-c", `drop database if exists ${DB_DUR}`]);
    psql("postgres", ["-c", `create database ${DB_DUR} template ${KAYNAK}`]);
    for (const f of PAKET) psql(DB_DUR, ["-f", f]);
    psql(DB_DUR, ["-c", "set session_replication_role = replica; insert into stk_hareket (id, fis_id, varyant_id, urun_id, miktar) values ('eh-dur', 'F-X', 'v', 'u', 1)"]);
    let hata = "";
    try { psql(DB_DUR, ["-f", M19]); } catch (e) { hata = String(e.stderr || e.message); }
    const iz = psql(DB_DUR, ["-c", "select (to_regprocedure('public.m19__belge_carileri()') is null)::text || '/' || (select count(*) from pg_policy where polname = 'm19_okuma')::text"]);
    olc("G1 stk_hareket 1 satır → M19", "DUR (55000), nesne yok (true/0)", /M19 DUR: stk_hareket 1 satır/.test(hata) && iz === "true/0", `${kisa((hata.split("\n").find((x) => /DUR/.test(x)) || hata).replace(/^psql:\S*\/(M19-[^:]+:)/, "psql:$1"))} · ${iz}`);
    psql("postgres", ["-c", `drop database if exists ${DB_DUR} with (force)`]);
  }

  yaz(`M19 BELGE BAĞLI OKUMA: ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  yaz("# ÖLÇÜLMEDİ: gerçek GoTrue jetonu; gerçek iş akışıyla oluşmuş belge (fikstür replica kipinde en küçük satır); Supabase pg_graphql; Realtime.");
  sunucu.kill("SIGTERM"); await c.end();
  await new Promise((r) => setTimeout(r, 500));
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); if (sunucu) sunucu.kill("SIGTERM"); process.exit(2); });
