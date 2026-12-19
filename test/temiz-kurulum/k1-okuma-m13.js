#!/usr/bin/env node
// M13 OKUMA YETKİSİ HEDEFLİ SINAMASI — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "Müşteri seçimi için gereken kimlik, unvan, kod ve tür okunabilsin; tam cari kartındaki kişisel bilgiler Cari görüntüleme yetkisi
// istesin. Tam sipariş satırları Sipariş görüntüleme yetkisi istesin. Fiş ve kasa hareket bilgileri ilgili görüntüleme yetkisine bağlansın;
// mevcut tutar gizliliği korunsun." M13 kuralı (stok-v2/model2/M13-okuma-yetkisi.sql başlığı; S-1 … S-8 Claude seçimi) her kullanıcı için
// tablo (GET) ve okuma işlevi (rpc) yollarıyla ölçülür; yazma koruması (M1301 / M1302) aynı yoldan. Beklenen değerler aşağıdaki BEKLENEN
// tablosunda AÇIKÇA yazılı (kuraldan türetilmez — kural yanlışsa sınama yakalasın).
// Düzenek: k26_k1 (K1_KAYNAK) kopyası + M12 + M13; PostgREST ikili dosyası PGRST_BIN; bağlantı rolü geçici `k1m_authenticator` (sonda silinir).
// JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL. Fikstür Yönetici rol taklidiyle (yalnız hazırlık).
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M12 = path.join(KOK, "stok-v2/model2/M12-mali-fis-yetkisi.sql");
const M13 = path.join(KOK, "stok-v2/model2/M13-okuma-yetkisi.sql");
const YUK = require("../model2/eski-yol-yuk.json");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-okuma-m13.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1m_okuma13";
const ROL = "k1m_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1M_PORT || 3918);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.961";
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
// İzlenen fikstür değerleri (yanıtta geçiyorsa o bilgi okunuyor).
const IZ = {
  telefon: "0555 131 13 13", vergiNo: "9876543210", adres: "M13 Sokak 13", tckn: "13131313131", eposta: "m13-musteri@ornek.invalid",
  vergiDairesi: "M13 Vergi Dairesi", whatsapp: "0555 999 88 77", iban: "TR13M13IBAN", subeAdres: "M13 Sube Adresi 9", resim: "M13RESIMVERISI",
  sipNot: "M13 gizli siparis notu", musteriKodu: "M13-MK-77", sipEk: "M13 siparis ek bilgisi", tutar: "4321.98", kasaAd: "M13 Kasasi",
};
const g = { goruntuleme: true };
const K = (e, y) => [e, y];
const KUL = {
  yon: K("yonetici@atolye.local"),
  planlama: K("planlama@atolye.local"),                      // pilot: uretim g, siparis g
  depo: K("depo@atolye.local"),                              // pilot: stok g + k
  fiyatsiz: K("fiyatsiz@atolye.local"),                      // pilot: cari g + k (fiyat kutuları kapalı)
  carigor0: K("k1m-carigor0@atolye.local", { cari: g }),
  fisgor: K("k1m-fisgor@atolye.local", { fisler: g }),
  muhgor: K("k1m-muhgor@atolye.local", { muhasebe: g }),
  tanimci: K("k1m-tanimci@atolye.local", { tanimlar: g }),
  uretimci: K("k1m-uretimci@atolye.local", { uretim: g }),
  carikay0: K("k1m-carikay0@atolye.local", { cari: { kaydetme: true, duzenleme: true } }),
  sipkay0: K("k1m-sipkay0@atolye.local", { siparis: { kaydetme: true, duzenleme: true } }),
};
// BEKLENEN (kullanıcı kuralı + M13 seçimleri, el ile): cari = cariler_oku'da görünmesi gereken kişisel değerler; sip = siparisler_oku tam;
// kalem = sipariş kalemi satırı; car = car_hareket / cari_hareketleri_oku / cari_bakiye_oku / fiş defteri; kasa = kas_* + muhasebe_oku kasaları;
// fis = tahsilat fişi başlığı (stk_fis + fis_listesi_oku). Tutar (4321.98) Yönetici dışında HİÇ kimseye görünmez (fiyat.cariGor yok).
const TUM_KISISEL = ["telefon", "vergiNo", "adres", "tckn", "eposta", "vergiDairesi", "whatsapp", "iban", "subeAdres", "resim"];
const FATURA = ["telefon", "vergiNo", "adres", "tckn", "eposta", "vergiDairesi"];
const BEKLENEN = {
  yon:      { cari: TUM_KISISEL, sip: true,  kalem: true,  car: true,  kasa: true,  fis: true },
  planlama: { cari: ["resim"],   sip: true,  kalem: true,  car: false, kasa: false, fis: false },
  depo:     { cari: ["adres", "subeAdres"], sip: false, kalem: true, car: false, kasa: false, fis: false },
  fiyatsiz: { cari: TUM_KISISEL, sip: false, kalem: false, car: true,  kasa: false, fis: true },
  carigor0: { cari: TUM_KISISEL, sip: false, kalem: false, car: true,  kasa: false, fis: true },
  fisgor:   { cari: FATURA,      sip: false, kalem: true,  car: true,  kasa: true,  fis: true },
  muhgor:   { cari: [],          sip: false, kalem: false, car: true,  kasa: true,  fis: true },
  tanimci:  { cari: [],          sip: false, kalem: false, car: false, kasa: false, fis: false },
  uretimci: { cari: ["resim"],   sip: false, kalem: true,  car: false, kasa: false, fis: false },
  carikay0: { cari: [],          sip: false, kalem: false, car: false, kasa: false, fis: false },
  sipkay0:  { cari: [],          sip: false, kalem: false, car: false, kasa: false, fis: false },
};
let c, sunucu;
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}) {
  const e = KUL[kim][0];
  const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: { "Content-Type": "application/json", "x-atolye-surum": SURUM,
    Authorization: `Bearer ${jwt({ role: "authenticated", email: e, sub: s })}`, ...ekBaslik }, body: yontem === "GET" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}
const icerir = (metin, ad) => String(metin).includes(IZ[ad]) || (ad === "tutar" && /4321\.98/.test(metin));

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql(DB, ["-f", M12]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1m-${k}`, kullaniciAdi: `k1m-${k}`, eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  const yon = async (sql, p) => {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    try { const r = await c.query(sql, p); await c.query("commit"); return r; } catch (e) { await c.query("rollback"); throw e; }
  };
  await yon("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-m13", unvan: "M13 Musteri", tip: "Müşteri", kod: 1313,
    telefon: IZ.telefon, vergi_no: IZ.vergiNo, adres: IZ.adres, resim: `data:image/png;base64,${IZ.resim}` },
    ek_yama: { tckn: IZ.tckn, eposta: IZ.eposta, vergiDairesi: IZ.vergiDairesi, whatsapp: IZ.whatsapp, iban: IZ.iban, il: "M13 Il", altTip: "Bayi",
      resmiUnvan: "M13 Resmi Unvan", subeler: [{ id: "sb1", ad: "M13 Sube", adres: IZ.subeAdres }] } }])]);
  await yon("select kas_yaz($1::jsonb)", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: IZ.kasaAd, paraBirimi: "TRY" } }] })]);
  const y = JSON.parse(JSON.stringify(YUK.odeme)); const i = `k1m-th-${process.pid}`; y.istek = i;
  Object.assign(y.fis, { tur: "Tahsilat", onek: "TH", cariId: "c-m13", tutar: 4321.98, tarih: "2026-12-19", aciklama: "M13 tahsilat", kullanici: "x", siparisId: null });
  Object.assign(y.cari.satirlar[0], { id: `hrk-${i}`, cari_id: "c-m13", tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon: "Alacak", tutar: 4321.98, aciklama: "M13 tahsilat", siparis_no: null });
  Object.assign(y.cari.satirlar[0].ek, { islemTipi: "Tahsilat", muhasebeBagId: `mhbag-${i}`, kullanici: "x", hesapTutar: 4321.98, siparisId: null });
  y.kasa.hareketler[0].id = `mhrk-${i}`;
  Object.assign(y.kasa.hareketler[0].veri, { id: `mhrk-${i}`, tarih: "2026-12-19", yon: "Giriş", tutar: 4321.98, cariId: "c-m13", muhasebeBagId: `mhbag-${i}`, aciklama: "M13 tahsilat" });
  await yon("select fis_kes($1::jsonb)", [JSON.stringify(y)]);
  // Sipariş + kalem: Yönetici olağan yazma yolu (PostgREST'in PATCH / POST'u ile aynı tablo yazması; rol taklidiyle).
  await yon(`insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih, musteri_kodu, not_metni, ek, surum)
             values ('s-m13', 'SAT-M13', 'Satış', 'c-m13', 'Bekliyor', '2026-12-19', $1, $2, $3::jsonb, 1)`, [IZ.musteriKodu, IZ.sipNot, JSON.stringify({ teslimNotu: IZ.sipEk, __yz: "yz-1" })]);
  // Kalem: istemci alt_yaz (definer) yolundan yazar; authenticated doğrudan INSERT hakkı yok → fikstür bakım bağlantısıyla.
  await c.query("insert into siparis_kalemleri (id, siparis_id, urun_ad, miktar, sira) values ('sk-m13', 's-m13', 'M13 Urun', 5, 0)");
  if (process.env.K1M_M13 !== "0") psql(DB, ["-f", M13]);   // K1M_M13=0: ters kontrol (M13'süz taban — FARKLI çıkmalı)
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1m-${process.pid}.conf`);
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
  yaz(`# M13 okuma yetkisi — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 + M13`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${gorulen}`); };
  const ret = (r) => r.durum >= 400 && /42501/.test(String(r.kod));
  const say = (r) => (Array.isArray(r.j) ? r.j.length : -1);
  for (const [kim, b] of Object.entries(BEKLENEN)) {
    yaz(`── ${kim} ${KUL[kim][1] ? JSON.stringify(KUL[kim][1]) : "(pilot kaydı)"}`);
    // CARİ
    { const r = await istek(kim, "cariler?select=id,unvan,kod,tip&id=eq.c-m13", null, "GET");
      olc("C1 cariler dar sütun (id, unvan, kod, tip)", "200, 1 satır, unvan", r.durum === 200 && say(r) === 1 && r.metin.includes("M13 Musteri"), `HTTP ${r.durum} · ${say(r)} satır`); }
    { const r = await istek(kim, "cariler?select=*&id=eq.c-m13", null, "GET");
      olc("C2 cariler select=* (doğrudan tam satır)", "42501 (herkes; tam satır işlevden)", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek(kim, "cariler?select=id,telefon&id=eq.c-m13", null, "GET");
      olc("C3 cariler select=telefon (doğrudan)", "42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek(kim, "rpc/cariler_oku", { p_idler: ["c-m13"] });
      const gorulen = TUM_KISISEL.filter((a) => icerir(r.metin, a));
      const iyi = r.durum === 200 && say(r) === 1 && r.metin.includes("M13 Musteri") && r.metin.includes("M13 Resmi Unvan")
        && JSON.stringify([...gorulen].sort()) === JSON.stringify([...b.cari].sort());
      const gizli = Array.isArray(r.j) && r.j[0] ? JSON.stringify(r.j[0].gizli_alanlar || []) : "-";
      olc("C4 cariler_oku kişisel alanlar", `unvan + resmiUnvan; kişisel: [${b.cari.join(", ")}]`, iyi, `HTTP ${r.durum} · kişisel: [${gorulen.join(", ")}] · gizli_alanlar ${gizli}`); }
    // SİPARİŞ
    { const r = await istek(kim, "siparisler?select=id,siparis_no,tip,cari_id,durum,surum&id=eq.s-m13", null, "GET");
      olc("S1 siparisler dar sütun", "200, 1 satır", r.durum === 200 && say(r) === 1, `HTTP ${r.durum} · ${say(r)} satır`); }
    { const r = await istek(kim, "siparisler?select=*&id=eq.s-m13", null, "GET");
      olc("S2 siparisler select=*", "42501 (herkes)", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek(kim, "siparisler_okuma?select=*&id=eq.s-m13", null, "GET");
      olc("S3 siparisler_okuma görünümü", "42501 (herkes; istemci işleve geçer)", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek(kim, "rpc/siparisler_oku", { p_idler: ["s-m13"], p_durum_hesap: true });
      const tam = ["sipNot", "musteriKodu", "sipEk"].filter((a) => icerir(r.metin, a));
      const yz = Array.isArray(r.j) && r.j[0] && r.j[0].ek && r.j[0].ek.__yz === "yz-1";
      const iyi = r.durum === 200 && say(r) === 1 && yz && (b.sip ? tam.length === 3 : tam.length === 0) && r.metin.includes("SAT-M13");
      olc("S4 siparisler_oku", b.sip ? "tam satır (not, müşteri kodu, ek)" : "dar satır; not / müşteri kodu / ek yok; ek.__yz var", iyi,
        `HTTP ${r.durum} · tam alan: [${tam.join(", ")}] · ek.__yz ${yz ? "var" : "YOK"} · gizli_alanlar ${Array.isArray(r.j) && r.j[0] ? JSON.stringify(r.j[0].gizli_alanlar || []) : "-"}`); }
    { const r1 = await istek(kim, "siparis_kalemleri?select=id&siparis_id=eq.s-m13", null, "GET");
      const r2 = await istek(kim, "rpc/siparis_kalemleri_oku", { p_siparis_idler: ["s-m13"] });
      olc("S5 sipariş kalemi (tablo + işlev)", b.kalem ? "1 + 1" : "0 + 0", r1.durum === 200 && r2.durum === 200 && say(r1) === (b.kalem ? 1 : 0) && say(r2) === (b.kalem ? 1 : 0),
        `HTTP ${r1.durum}/${r2.durum} · ${say(r1)} + ${say(r2)}`); }
    // FİŞ / CARİ HAREKETİ / KASA
    const n = b.car ? 1 : 0;
    { const r = await istek(kim, "car_hareket?select=id,yon,fis_no&cari_id=eq.c-m13", null, "GET");
      olc("H1 car_hareket (tutarsız sütunlar)", `${n} satır`, r.durum === 200 && say(r) === n, `HTTP ${r.durum} · ${say(r)} satır`); }
    { const r = await istek(kim, "rpc/cari_hareketleri_oku", { p_cari_idler: ["c-m13"] });
      olc("H2 cari_hareketleri_oku", `${n} satır, tutar ${kim === "yon" ? "görünür" : "yok"}`, r.durum === 200 && say(r) === n && icerir(r.metin, "tutar") === (kim === "yon"),
        `HTTP ${r.durum} · ${say(r)} satır · tutar ${icerir(r.metin, "tutar") ? "VAR" : "yok"}`); }
    { const r = await istek(kim, "rpc/cari_bakiye_oku", { p_cari_idler: ["c-m13"] });
      olc("H3 cari_bakiye_oku", `${n} satır, bakiye ${kim === "yon" ? "görünür" : "yok"}`, r.durum === 200 && say(r) === n && icerir(r.metin, "tutar") === (kim === "yon"),
        `HTTP ${r.durum} · ${say(r)} satır · tutar ${icerir(r.metin, "tutar") ? "VAR" : "yok"}`); }
    const nf = b.fis ? 1 : 0;
    { const r = await istek(kim, "stk_fis?select=id,tur&cari_id=eq.c-m13", null, "GET");
      olc("H4 stk_fis tahsilat başlığı", `${nf} satır`, r.durum === 200 && say(r) === nf, `HTTP ${r.durum} · ${say(r)} satır`); }
    { const r = await istek(kim, "rpc/fis_listesi_oku", { p_sinir: 100, p_atla: 0 });
      const th = Array.isArray(r.j) ? r.j.filter((x) => x.veri && x.veri.cariId === "c-m13").length : -1;
      olc("H5 fis_listesi_oku tahsilat", `${nf} satır, tutar ${kim === "yon" ? "görünür" : "yok"}`, r.durum === 200 && th === nf && icerir(r.metin, "tutar") === (kim === "yon"),
        `HTTP ${r.durum} · ${th} satır · tutar ${icerir(r.metin, "tutar") ? "VAR" : "yok"}`); }
    const nk = b.kasa ? 1 : 0;
    { const r1 = await istek(kim, "kas_hareket?select=id", null, "GET"); const r2 = await istek(kim, "kas_hesap?select=id", null, "GET");
      olc("K1 kas_hareket + kas_hesap (doğrudan)", b.kasa ? "≥1 + ≥1" : "0 + 0", r1.durum === 200 && r2.durum === 200 && (b.kasa ? say(r1) >= 1 && say(r2) >= 1 : say(r1) === 0 && say(r2) === 0),
        `HTTP ${r1.durum}/${r2.durum} · ${say(r1)} + ${say(r2)}`); }
    { const r = await istek(kim, "rpc/muhasebe_oku", {});
      const v = Array.isArray(r.j) && r.j[0] ? r.j[0].veri || {} : {};
      const kasaSay = (v.kasalar || []).length;
      olc("K2 muhasebe_oku kasalar", `${b.kasa ? "kasa listesi + ad" : "kasalar boş + gizliAlanlar"}; tutar ${kim === "yon" ? "görünür" : "yok"}`,
        r.durum === 200 && (b.kasa ? kasaSay >= nk && icerir(r.metin, "kasaAd") : kasaSay === 0 && !icerir(r.metin, "kasaAd") && JSON.stringify(v.gizliAlanlar || []).includes("kasalar"))
          && icerir(r.metin, "tutar") === (kim === "yon"),
        `HTTP ${r.durum} · kasalar ${kasaSay} · kasa adı ${icerir(r.metin, "kasaAd") ? "VAR" : "yok"} · tutar ${icerir(r.metin, "tutar") ? "VAR" : "yok"}`); }
    { const r = await istek(kim, "rpc/fis_defteri_oku", {});
      olc("K3 fis_defteri_oku", "200 (eski defter boş tabanda)", r.durum === 200, `HTTP ${r.durum}`); }
  }
  // YAZMA KORUMASI (M1301 / M1302) — görmediği alanı değiştiremez; gördüğü / dokunmadığı alanla yazma çalışır.
  yaz("── yazma koruması");
  const cari = async () => (await c.query("select telefon, unvan, surum, ek from cariler where id = 'c-m13'")).rows[0];
  const sip = async () => (await c.query("select not_metni, durum, surum, ek from siparisler where id = 's-m13'")).rows[0];
  { const once = await cari(); const r = await istek("carikay0", "cariler?id=eq.c-m13&select=id", { telefon: null }, "PATCH", { Prefer: "return=representation" }); const sonra = await cari();
    olc("Y1 carikay0 (cari kaydet, görmez) PATCH telefon=null", "42501 M1301, satır aynı", ret(r) && /M1301/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await cari(); const r = await istek("carikay0", "rpc/korumali_yaz", { p_tablo: "cariler", p_satirlar: [{ alanlar: { id: "c-m13", unvan: "M13 Musteri" }, ek_yama: { tckn: null } }] }); const sonra = await cari();
    olc("Y2 carikay0 korumali_yaz ek.tckn silme", "42501 M1301, satır aynı", ret(r) && /M1301/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await cari(); const r = await istek("carikay0", "rpc/korumali_yaz", { p_tablo: "cariler", p_satirlar: [{ alanlar: { id: "c-m13", unvan: "M13 Musteri B" }, ek_yama: { altTip: "Toptan" } }] }); const sonra = await cari();
    olc("Y3 carikay0 korumali_yaz unvan + ek.altTip (görünür alanlar)", "200; unvan değişir, telefon / gizli ek aynı",
      r.durum === 200 && sonra.unvan === "M13 Musteri B" && sonra.telefon === once.telefon && sonra.ek.tckn === once.ek.tckn && sonra.ek.altTip === "Toptan",
      `HTTP ${r.durum} · unvan ${sonra.unvan} · telefon ${sonra.telefon === once.telefon ? "aynı" : "DEĞİŞTİ"} · tckn ${sonra.ek.tckn === once.ek.tckn ? "aynı" : "DEĞİŞTİ"} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.s-m13&surum=eq.${once.surum}&select=id`, { not_metni: null, surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("Y4 sipkay0 (sipariş kaydet, görmez) PATCH not=null", "42501 M1302, satır aynı", ret(r) && /M1302/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.s-m13&surum=eq.${once.surum}&select=id`, { ek: { __yz: "yz-2" }, surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("Y5 sipkay0 PATCH ek={__yz} (maskeli ek'i geri yazmak)", "42501 M1302, gizli ek aynı", ret(r) && /M1302/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.s-m13&surum=eq.${once.surum}&select=id`, { durum: "Hazırlanıyor", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("Y6 sipkay0 PATCH yalnız durum (ek / not gönderilmez — 961 istemci yükü)", "200 1 satır; not ve gizli ek aynı",
      r.durum === 200 && say(r) === 1 && sonra.not_metni === once.not_metni && sonra.ek.teslimNotu === once.ek.teslimNotu,
      `HTTP ${r.durum} · ${say(r)} satır · durum ${sonra.durum} · not ${sonra.not_metni === once.not_metni ? "aynı" : "DEĞİŞTİ"} · ${kisa(r.ileti)}`); }
  { const r = await istek("depo", "rpc/siparisler_oku", { p_idler: ["s-m13"], p_sutunlar: ["id", "surum", "ek"] });
    const s = Array.isArray(r.j) && r.j[0];
    olc("Y7 depo yazım sonucu sorgusu (040 yazimSonucunuSor işlev yolu: id, surum, ek.__yz)", "200; surum + ek.__yz, gizli ek yok",
      r.durum === 200 && s && s.surum >= 1 && s.ek && "__yz" in s.ek && !icerir(r.metin, "sipEk"), `HTTP ${r.durum} · ${kisa(JSON.stringify(s))}`); }
  { const once = await sip(); const r = await istek("yon", `siparisler?id=eq.s-m13&surum=eq.${once.surum}&select=id`, { not_metni: "M13 yeni not", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("Y8 olumlu: Yönetici PATCH not", "200, not değişir", r.durum === 200 && sonra.not_metni === "M13 yeni not", `HTTP ${r.durum} · ${kisa(r.ileti)}`); }
  yaz(`M13 OKUMA YETKİSİ: ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  yaz("# ÖLÇÜLMEDİ: gerçek GoTrue jetonu; Supabase pg_graphql uç noktası (yerelde yok); Realtime (uygulama kullanmıyor).");
  sunucu.kill("SIGTERM"); await c.end();
  await new Promise((r) => setTimeout(r, 500));
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); if (sunucu) sunucu.kill("SIGTERM"); process.exit(2); });
