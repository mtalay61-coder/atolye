#!/usr/bin/env node
// M20 SON PAKET ÜSTÜNDE İKİ EKSİK TEST (20 Aralık 2026; 249 §16.17) — GERÇEK Chromium + GERÇEK PostgREST.
// Kullanıcı: "Eksik iki testi de bu son paket üzerinde çalıştır: uygulama açılışındaki eski stok okuması ve üretim adımı geri alma. Boş eski
// tablo yanıtı, geri alma denetimini gevşetmesin."
// Düzenek: k26_k1 (pilotun yerel eşleniği; K1_KAYNAK) kopyası + M12 … M19 + M20; SONRA bakım bağlantısıyla replica kipinde eski stok satırı
// (stk_hareket, M19 önkoşulu doluyken kurulmayı durdurduğu için kurulumdan sonra) ve en küçük üretim fişleri. Uygulama: test/test.html
// (1.744.976). Tarayıcının `/rest/v1/` istekleri sayfa rotasıyla PostgREST 12'ye iletilir (yetki başlığı kullanıcının e-postasıyla yerel HS256
// JWT); giriş (`/auth/v1/`) gerçek-pg-köprünün yerel jetonuyla — gerçek GoTrue DEĞİL. Kullanıcılar k26_k1'deki pilot dar kullanıcıları.
//   A açılış: stok_hareketleri + varyantlar okumaları 200, eski tablodaki satır gelmez (0), açılışta hata / yazma / silme yok, veri aynı.
//   U üretim adımı geri alma denetimi (078 uretimAdimiSunucudaGecerliMi — uygulamanın kendi işlevi, sayfa içinde, gerçek supabaseIstek):
//     ur-x1 geçerli STOK fişi, satırı yalnız eski tabloda → null (doğrulanamadı; 975'te false = gevşeme — aynı sayfada 975 metniyle ölçülür)
//     ur-x2 geçerli para fişi + adın cari satırı → true · ur-x2 başka ad → false · ur-x3 fişi iptal → false.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync, spawn } = require("child_process");
const { Client } = require("pg");
const { ekranAc } = require("../ekran/ortak-ekran.js");
const KOK = path.resolve(__dirname, "../..");
const MD = path.join(KOK, "stok-v2/model2");
const PAKET = ["M12-mali-fis-yetkisi", "M13-okuma-yetkisi", "M14-cop-yazma", "M15-onay-cek-erisim", "M16-tanim-silme-hakki", "M17-eski-tablo-haklari",
  "M18-onay-uygula", "M19-belge-bagli-okuma", "M20-stok-okuma-daralt"].map((a) => path.join(MD, `${a}.sql`));
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1x_m20";
const ROL = "k1x20_authenticator";
const BIN = process.env.PGRST_BIN || "postgrest";
const PORT = Number(process.env.K1X_PORT || 3926);
const SIR = crypto.randomBytes(32).toString("hex");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-ekran-m20.txt");
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s, n = 170) => String(s || "").replace(/\s+/g, " ").slice(0, n);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(email) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ role: "authenticated", email, sub: sub(email), exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const KULLANICI = [["Yönetici", "yonetici@atolye.local"], ["planlama", "planlama@atolye.local"], ["depo", "depo@atolye.local"], ["ucretsiz", "ucretsiz@atolye.local"]];
// 975'in işlev metni — aynı sayfada eski davranışı ölçmek için (ters kontrol). SABİT commit (istemci 1.744.975, P-8): eskiden `git HEAD`
// okunuyordu; 976 commit'lendikten sonra HEAD 976'yı gösterdi ve ters kontrol 976'yı 976 ile karşılaştırdı (U1 FARKLI, 249 §16.19).
function islevMetni(kaynak, ad) {
  const i = kaynak.indexOf(`async function ${ad}(`); if (i < 0) throw new Error(`${ad} yok`);
  let d = 0, j = kaynak.indexOf("{", i);
  for (let k = j; k < kaynak.length; k++) { if (kaynak[k] === "{") d++; else if (kaynak[k] === "}") { d--; if (d === 0) return kaynak.slice(i, k + 1); } }
  throw new Error("kapanış yok");
}

let sunucu = null;
(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# M20 son paket: açılış eski stok okuması + üretim adımı geri alma — uygulama ${SURUM}, ${execFileSync(BIN, ["--version"]).toString().trim()}; taban ${KAYNAK} + M12 … M20 (gerçek Chromium + gerçek PostgREST; giriş jetonu yerel, GoTrue DEĞİL)`);
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  for (const f of PAKET) psql(DB, ["-f", f]);
  psql(DB, ["-c", `
set session_replication_role = replica;
insert into stk_fis (id, tur, aile, uretim_id, tarih, iptal, ek) values
  ('FX-ST', 'Üretim', 'stok', 'ur-x1', '2026-12-20', false, '{"uretimFisAdi": "X-ADIM"}'),
  ('FX-PR', 'Ödeme', 'para', 'ur-x2', '2026-12-20', false, '{"uretimFisAdi": "Y-ADIM"}'),
  ('FX-IP', 'Üretim', 'stok', 'ur-x3', '2026-12-20', true, '{"uretimFisAdi": "Z-ADIM"}');
insert into stk_hareket (id, fis_id, varyant_id, urun_id, miktar, ek, iptal) values
  ('eh-x1', 'FX-ST', 'v-x', 'u-x', 4, '{"uretimFisAdi": "X-ADIM"}', false),
  ('eh-x3', 'FX-IP', 'v-x', 'u-x', 2, '{"uretimFisAdi": "Z-ADIM"}', true);
insert into cariler (id, unvan, tip, kod) values ('c-x20', 'X20 Usta', 'Tedarikçi', 2090);
insert into car_hareket (id, cari_id, fis_id, fis_no, yon, tutar, para_birimi, uretim_id, ek) values
  ('hx-pr', 'c-x20', 'FX-PR', 'FX-PR', 'Alacak', 7, 'TRY', 'ur-x2', '{"uretimFisAdi": "Y-ADIM"}');
`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  const c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await c.connect();
  const parmakIzi = async () => (await c.query(`select (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from stk_hareket x) a,
    (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from stk_fis x) b, (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from car_hareket x) c,
    (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from urunler x) d, (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from stk2_hareket x) e,
    (select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from siparisler x) f`)).rows[0];
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1x20-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`, `jwt-secret = "${SIR}"`,
    `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 4`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  for (let n = 0; n < 50; n++) { await new Promise((r) => setTimeout(r, 200)); try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).status < 500) break; } catch (_) { /* açılıyor */ } }

  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${gorulen}`); };
  const eski = islevMetni(execFileSync("git", ["-C", KOK, "show", "cbec5bb344d23f0bdd0a9609b406f9a272b7e06d:src/078-fis-kes.jsx"]).toString(), "uretimAdimiSunucudaGecerliMi")
    .replace("async function uretimAdimiSunucudaGecerliMi(", "async function (");
  const once = await parmakIzi();
  for (const [ad, eposta] of KULLANICI) {
    yaz(`── ${ad}`);
    const istek = [];
    const yonlendir = async (s) => {
      await s.route(/\/rest\/v1\//, async (r) => {
        const q = r.request(); const u = new URL(q.url()); const yol = u.pathname.replace(/^.*\/rest\/v1\//, "") + u.search;
        const bas = { "content-type": q.headers()["content-type"] || "application/json", authorization: `Bearer ${jwt(eposta)}` };
        for (const h of ["prefer", "range", "range-unit", "accept", "x-atolye-surum", "x-istemci-surum"]) if (q.headers()[h]) bas[h] = q.headers()[h];
        const y = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: q.method(), headers: bas, body: ["GET", "HEAD"].includes(q.method()) ? undefined : q.postData() });
        const govde = await y.text();
        istek.push({ yontem: q.method(), yol: decodeURIComponent(yol), durum: y.status, govde, giden: q.postData() || "" });
        const ybas = {}; for (const h of ["content-type", "content-range", "preference-applied"]) { const v = y.headers.get(h); if (v) ybas[h] = v; }
        await r.fulfill({ status: y.status, headers: ybas, body: govde });
      });
    };
    const e = await ekranAc(DB, { kullanici: ad, mudahale: yonlendir });
    const s = e.sayfa; const hatalar = e.hatalar;
    await s.waitForTimeout(4000);
    const metin = await s.evaluate(() => document.body.innerText).catch(() => "");
    const hataSatiri = (metin.match(/[^\n]*(okunamadı|yüklenemedi|permission denied|42501|bağlantı hatası)[^\n]*/gi) || []).join(" ; ");
    const sh = istek.filter((x) => x.yontem === "GET" && /^stok_hareketleri\?/.test(x.yol));
    const vr = istek.filter((x) => x.yontem === "GET" && /^varyantlar\?/.test(x.yol));
    const satirSay = (x) => { try { const j = JSON.parse(x.govde); return Array.isArray(j) ? j.length : -1; } catch (_) { return -1; } };
    olc("A1 açılış: stok_hareketleri okuması (eski tabloda 1 geçerli + 1 iptal satır var)", "≥1 istek, hepsi 200, 0 satır (eh-x1 gelmez)",
      sh.length > 0 && sh.every((x) => x.durum === 200 && satirSay(x) === 0 && !x.govde.includes("eh-x1")), `${sh.length} istek · ${sh.map((x) => `${x.durum}/${satirSay(x)}`).join(", ")}`);
    olc("A2 açılış: varyantlar okuması", "≥1 istek, hepsi 200", vr.length > 0 && vr.every((x) => x.durum === 200), `${vr.length} istek · ${vr.map((x) => `${x.durum}/${satirSay(x)}`).join(", ")}`);
    // gunluk: giriş / açılış etkinlik iz satırı (uygulamanın günlüğü; veri değil) — ayrı sayılır, içeriği gösterilir
    const gunluk = istek.filter((x) => x.yontem === "POST" && /^gunluk(\?|$)/.test(x.yol));
    const yazma = istek.filter((x) => (["PATCH", "DELETE", "PUT"].includes(x.yontem) || (x.yontem === "POST" && !/^rpc\//.test(x.yol))) && !gunluk.includes(x));
    const rpc = [...new Set(istek.filter((x) => x.yontem === "POST" && /^rpc\//.test(x.yol)).map((x) => x.yol.replace(/\?.*$/, "")))];
    const rpcYazma = rpc.filter((x) => !/_oku$|_okur$|_listesi$|^rpc\/(oturum_|iz_|surum|mg_|stk2_istek_sonuc|bekleyen|kullanici_|yetki|tanimlar_oku|gorebilir|stk2_a5_okur)/.test(x));
    olc("A3 açılış: yazma / silme isteği yok", "PATCH / DELETE / tabloya POST yok (gunluk iz satırı hariç, ayrıca gösterilir); rpc yalnız okuma", yazma.length === 0 && rpcYazma.length === 0,
      `gunluk ${gunluk.length} (${kisa(gunluk.map((x) => { let k = ""; try { const j = JSON.parse(x.giden); const o = Array.isArray(j) ? j[0] : j; k = `${o.kapsam || ""}: ${String(o.eylem || "").replace(/\S+@\S+/g, "<e-posta>").slice(0, 60)}`; } catch (_) { /* gövde yok */ } return `${x.durum} ${k}`; }).join(","), 140)}) · tablo yazması ${yazma.length}${yazma.length ? " (" + kisa(yazma.map((x) => `${x.yontem} ${x.yol}`).join(", "), 200) + ")" : ""} · rpc: ${kisa(rpc.map((x) => x.replace("rpc/", "")).join(", "), 260)}`);
    const red = istek.filter((x) => x.durum >= 400).map((x) => `${x.yontem} ${x.yol.replace(/\?.*$/, "")}:${x.durum}`);
    olc("A4 açılış: ekranda / sayfada hata yok", "sayfa hatası 0, okunamadı / 42501 iletisi yok", hatalar.length === 0 && !hataSatiri,
      `sayfa hatası ${hatalar.length}${hatalar.length ? " " + kisa(hatalar.join(" ; ")) : ""} · ileti «${kisa(hataSatiri, 120)}» · reddedilen istekler (bilgi): ${kisa([...new Set(red)].join(", "), 300) || "yok"}`);
    if (ad === "Yönetici" || ad === "planlama") {
      const tur = await s.evaluate(() => typeof (window.__erp && window.__erp.uretimAdimiSunucudaGecerliMi)).catch((x) => String(x));
      if (tur !== "function") { olc("U işlev erişimi", "function", false, tur); }
      else {
        const sonuc = await s.evaluate(async (m) => {
          const E = window.__erp;
          // 975 metni AYNI bağımlılıklarla (uygulamanın supabaseIstek / maskeliTumSatirlar'ı) kurulur
          const eskiUretimAdimi975 = new Function("supabaseIstek", "maskeliTumSatirlar", `return (${m});`)(E.supabaseIstek, E.maskeliTumSatirlar);
          const uretimAdimiSunucudaGecerliMi = E.uretimAdimiSunucudaGecerliMi;
          const d = {};
          for (const [k, u, a] of [["x1", "ur-x1", ["X-ADIM"]], ["x2", "ur-x2", ["Y-ADIM"]], ["x2b", "ur-x2", ["BASKA-ADIM"]], ["x3", "ur-x3", ["Z-ADIM"]]]) {
            d[k] = { yeni: await uretimAdimiSunucudaGecerliMi(u, a), eski: await eskiUretimAdimi975(u, a) };
          }
          return d;
        }, eski);
        const g = (k) => `976 ${JSON.stringify(sonuc[k].yeni)} · 975 ${JSON.stringify(sonuc[k].eski)}`;
        olc("U1 ur-x1: geçerli stok fişi, adın satırı yalnız eski tabloda (okunamaz)", "976 null (doğrulanamadı → değişiklik yok); 975 false (gevşeme kanıtı)",
          sonuc.x1.yeni === null && sonuc.x1.eski === false, g("x1"));
        olc("U2 ur-x2: geçerli para fişi + adın cari satırı (uretim_id dolu)", "true (ikisi de)", sonuc.x2.yeni === true && sonuc.x2.eski === true, g("x2"));
        olc("U3 ur-x2 başka ad: geçerli fiş var ama bu adımın değil", "false (gerçekten yok; ikisi de)", sonuc.x2b.yeni === false && sonuc.x2b.eski === false, g("x2b"));
        olc("U4 ur-x3: adımın tek fişi iptal", "false (geri alma yapılmış; ikisi de)", sonuc.x3.yeni === false && sonuc.x3.eski === false, g("x3"));
      }
    }
    await e.tarayici.close();
  }
  const sonra = await parmakIzi();
  olc("A5 veri: stk_hareket / stk_fis / car_hareket / urunler / stk2_hareket / siparisler aynı (4 kullanıcı açılışı + denetim)", "aynı",
    JSON.stringify(once) === JSON.stringify(sonra), Object.keys(once).filter((k) => once[k] !== sonra[k]).join(",") || "aynı");
  yaz(`M20 AÇILIŞ + GERİ ALMA: ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  yaz("# ÖLÇÜLMEDİ: gerçek GoTrue jetonu; gerçek teslim akışından oluşmuş eski model fişi (fikstür replica kipinde en küçük satır); 100 BAYAT geri alma yolunun düğmeden tetiklenmesi (yalnız denetim işlevi ölçüldü).");
  sunucu.kill("SIGTERM"); await c.end(); await new Promise((r) => setTimeout(r, 500));
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); if (sunucu) sunucu.kill("SIGTERM"); process.exit(2); });
