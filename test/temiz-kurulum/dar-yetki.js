// DAR YETKİLİ KULLANICI İÇ İŞLEV ÖLÇÜMÜ (kullanıcı, 17 Aralık): "anon yalnız yonetici_mi" tek başına kanıt değil; girişli dar kullanıcı
// (yalnız stok görüntüleme) iç işlevi doğrudan çağırarak işlem yetkisini aşamamalı. Temiz zincir (kur.sh) üstünde, oturumlu.
// Ölçülen:
//   D-1 sıkılaştırma eşleniğinin kapattığı fonksiyonlar dar kullanıcıya 42501 (permission denied for function).
//   D-2 açık bırakılan 3 yardımcı (kullanıcı bağlamındaki tetikleyicilerin okuduğu) dar kullanıcı çağırınca hiçbir tabloyu değiştirmez.
//   D-3 oturumlu kullanıcının çalıştırabildiği VE gövdesinde yazma (insert / update / delete) geçen bütün fonksiyonlar dar kullanıcıyla
//       çağrılır (jsonb tek parametreliye {}, ötekine null): sonuç sınıflanır. 42501 / yetki iletisi = işlem yetkisi denetimi ÖLÇÜLDÜ;
//       başka hata = denetime varmadan durdu (yetki o çağrıda ölçülmedi, ama yazma da olmadı); kabul = ayrıca incelenir.
//   D-4 bütün çağrılardan sonra public şemasındaki hiçbir tabloda satır sayısı değişmedi.
// Çıktı: cikti/dar-yetki.txt. Kendi tabanı: TK_DAR_DB (varsayılan tk_dar), her koşuda silinip kurulur.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/dar-yetki.txt");
const DB = process.env.TK_DAR_DB || "tk_dar";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const YON = "tk-yonetici@atolye.local", DAR = "tk-dar@atolye.local";
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 140);

let c;
async function oturum(e, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: e, sub: sub(e) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e2) { await c.query("rollback"); return { ok: false, kod: e2.code, ileti: e2.message }; }
}
const satirImzasi = async () => (await c.query(`select string_agg(tablename || '=' || (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', tablename), false, true, '')))[1]::text, ',' order by tablename) s
  from pg_tables where schemaname = 'public'`)).rows[0].s;

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# Dar yetkili kullanıcı iç işlev ölçümü — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh (sıkılaştırma eşleniği dahil)`);
  psql("postgres", `drop database if exists ${DB}`);
  const kurCikti = execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: YON }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).toString();
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const r0 = await oturum(YON, "update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "u-dar", kullaniciAdi: "Dar", eposta: DAR, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } }])]);
  ok("D-0 dar kullanıcı (yalnız stok görüntüleme) tanımlandı", r0.ok, r0.ok ? "" : `${r0.kod} ${kisa(r0.ileti)}`);

  // Sıkılaştırma eşleniğinin oturumlu kullanıcıya açık bıraktığı yardımcılar (dosyanın kuralıyla hesaplanan sonuç, 17 Aralık ölçümü;
  // kur.sh adım çıktısını göstermediği için burada adlarıyla sabitlenir — değişirse bu sınama KALDI der ve yeniden incelenir).
  const acikKalan = ["fis_kapi_acik", "fis_kural_aktif", "tanim_eksik_anahtar_koru"];
  void kurCikti;

  const imza0 = await satirImzasi();
  // Bütün public fonksiyonlar: imza, güvenlik, yazma içeriği, oturumlu kullanıcı hakkı.
  const fonk = (await c.query(`select p.oid::regprocedure::text imza, p.proname ad, p.prosecdef sd, p.prorettype = 'trigger'::regtype tetik,
      p.prosrc ~* '\\m(insert|update|delete)\\M' yazar, has_function_privilege('authenticated', p.oid, 'execute') auth,
      (select array_agg(format_type(t, null)) from unnest(p.proargtypes) t) tipler, p.pronargdefaults varsayilan, p.pronargs n
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by 1`)).rows;
  const cagir = async (f) => {
    const zorunlu = f.n - f.varsayilan;
    const arg = (f.tipler || []).slice(0, zorunlu).map((t) => (t === "jsonb" ? "'{}'::jsonb" : `null::${t}`));
    return oturum(DAR, `select ${f.ad}(${arg.join(", ")}) r`);
  };

  // D-1: kapalı olması gereken (oturumlu kullanıcı hakkı yok) tetikleyici olmayan fonksiyonlar — örnek değil hepsi: hakkı olmayan HER
  // fonksiyon dar kullanıcıya 42501 vermeli (has_function_privilege ile gerçek çağrının uyuştuğunun ölçümü).
  const kapali = fonk.filter((f) => !f.auth && !f.tetik);
  const d1 = { ret42501: 0, diger: [] };
  for (const f of kapali) {
    const r = await cagir(f);
    if (!r.ok && r.kod === "42501" && /permission denied for function/.test(r.ileti)) d1.ret42501++; else d1.diger.push(`${f.ad}:${r.ok ? "kabul" : r.kod}`);
  }
  ok(`D-1 oturumlu kullanıcı hakkı olmayan ${kapali.length} fonksiyonun hepsi dar kullanıcıya 42501 (fonksiyon hakkı yok)`, d1.diger.length === 0,
    d1.diger.length ? d1.diger.slice(0, 12).join(" · ") : `${d1.ret42501} / ${kapali.length}`);

  // D-2: açık kalan yardımcılar.
  const d2 = [];
  for (const ad of acikKalan) {
    const f = fonk.find((x) => x.ad === ad);
    const r = f ? await cagir(f) : { ok: false, kod: "yok" };
    d2.push(`${ad}:${r.ok ? `kabul (${JSON.stringify(r.d)})` : `${r.kod} ${kisa(r.ileti)}`}${f && f.yazar ? " [gövdede yazma]" : ""}`);
  }
  const imza2 = await satirImzasi();
  ok(`D-2 açık kalan ${acikKalan.length} yardımcı gövdesinde yazma yok ve dar çağrı hiçbir tabloyu değiştirmedi`,
    acikKalan.length === 3 && acikKalan.every((a) => !(fonk.find((x) => x.ad === a) || {}).yazar) && imza2 === imza0, d2.join(" · "));

  // D-3: oturumlu kullanıcının çalıştırabildiği yazan fonksiyonlar.
  const yazan = fonk.filter((f) => f.auth && !f.tetik && f.yazar);
  const sinif = { yetki: [], erken: [], kabul: [] };
  let sira = 0;
  for (const f of yazan) {
    let r = await cagir(f);
    // İstek kimliği isteyen model 2 uçları alan denetiminde (M2012) durur: ikinci geçiş yalnız istek kimliğiyle — yetki denetimine ulaşsın.
    if (!r.ok && r.kod === "M2012" && (f.tipler || [])[0] === "jsonb" && f.n === 1) r = await oturum(DAR, `select ${f.ad}($1::jsonb) r`, [JSON.stringify({ istek: `dar-${process.pid}-${++sira}` })]);
    if (r.ok) sinif.kabul.push(`${f.ad}→${kisa(JSON.stringify(r.d)).slice(0, 60)}`);
    else if (r.kod === "42501" || /yetki/i.test(r.ileti)) sinif.yetki.push(f.ad);
    else sinif.erken.push(`${f.ad}:${r.kod}`);
  }
  yaz(`BİLGİ D-3 yazan ve oturumlu kullanıcıya açık ${yazan.length} fonksiyon, dar kullanıcı çağrısı:`);
  yaz(`  yetki reddi (ölçüldü) ${sinif.yetki.length}: ${sinif.yetki.join(", ")}`);
  // Yetkiye varmayanlar için gövdede işlem yetkisi çağrısı var mı (statik; çağrı sırası ölçülmedi).
  const govde = async (ad) => (await c.query("select string_agg(prosrc, ' ') s from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [ad])).rows[0].s || "";
  const erkenAyr = [];
  for (const e of sinif.erken) { const ad = e.split(":")[0]; erkenAyr.push(`${e}${/stk2_yetki|yetki_var_mi|yonetici|stk_yetki|b2_fis_tur_yetki|stk2_yonetici/.test(await govde(ad)) ? "" : " [gövdede yetki çağrısı YOK]"}`); }
  yaz(`  yetki denetimine varmadan durdu (yetki bu çağrıda ölçülmedi; yazma da olmadı) ${sinif.erken.length}: ${erkenAyr.join(", ")}`);
  yaz(`  kabul ${sinif.kabul.length}: ${sinif.kabul.join(" · ")}`);
  const imza3 = await satirImzasi();
  ok("D-3 dar kullanıcının yazan fonksiyon çağrılarından hiçbiri kabul edilip yazmadı", sinif.kabul.length === 0 && imza3 === imza0,
    sinif.kabul.length ? sinif.kabul.join(" · ") : "kabul 0");
  ok("D-4 bütün çağrılardan sonra public tablolarının satır sayıları değişmedi", imza3 === imza0, imza3 === imza0 ? "aynı" : "FARKLI");

  // D-5 yetki denetimine ilk yükte varmayan uçlar: GEÇERLİ yükle (önce Yönetici aynı biçimle kabul alır = yük geçerli) dar kullanıcı.
  // fis_kes'in dar reddi sina.js M-2'de ölçülü (mali fiş yükü orada). Korumayı gövde değil tablo tetikleyicisi veriyorsa bu çağrı onu ölçer.
  const hz = [];
  const yon = async (ad, sql, p) => { const x = await oturum(YON, sql, p); hz.push(`${ad}:${x.ok ? "ok" : x.kod}`); return x; };
  await yon("ürün", `insert into urunler (id, ad, kategori, birim, olcu_tipi) values ('u-ham', 'Sınama Taban', 'Hammadde', 'Çift', 'Beden'), ('u-mam', 'Sınama Mamul', 'Mamul', 'Çift', 'Beden')`);
  const d5 = [];
  const cift = async (ad, sqlYon, pYon, sqlDar, pDar) => {
    const y = await oturum(YON, sqlYon, pYon), d = await oturum(DAR, sqlDar, pDar);
    const yetki = !d.ok && (d.kod === "42501" || /yetki/i.test(d.ileti));
    d5.push({ ad, y, d, yetki, gecerli: y.ok });
  };
  await cift("korumali_yaz urunler.ad", "select korumali_yaz('urunler', $1::jsonb) r", [JSON.stringify([{ alanlar: { id: "u-ham", ad: "Yönetici adı" } }])],
    "select korumali_yaz('urunler', $1::jsonb) r", [JSON.stringify([{ alanlar: { id: "u-ham", ad: "Dar adı" } }])]);
  await cift("hy_kart_kullanim_degistir", "select hy_kart_kullanim_degistir('u-ham', null, null, 'renkli', null) r", [],
    "select hy_kart_kullanim_degistir('u-ham', 'renkli', null, 'renkli', 'beden') r", []);
  const adSon = await (async () => (await c.query("select ad from urunler where id = 'u-ham'")).rows[0].ad)();
  for (const x of d5) yaz(`BİLGİ D-5 ${x.ad}: Yönetici ${x.y.ok ? "kabul" : `${x.y.kod} ${kisa(x.y.ileti)}`} · dar ${x.d.ok ? "KABUL" : `${x.d.kod} ${kisa(x.d.ileti)}`}`);
  ok("D-5 gövdesinde yetki çağrısı olmayan iki uç geçerli yükle de dar kullanıcıya yetki reddi verir (koruma tablo tetikleyicisinde); ürün adı Yönetici'nin",
    hz.every((h) => h.endsWith(":ok")) && d5.every((x) => x.gecerli && x.yetki) && adSon === "Yönetici adı", `${hz.join(" · ")} · ad ${adSon}`);
  // D-7 başka modülde yazma yetkisi olan kullanıcı (yalnız cari görüntüleme + kaydetme) aynı uçlardan ÜRÜN kartını değiştirebilir mi?
  const CAR = "tk-cari@atolye.local";
  await oturum(YON, "update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "u-cari", kullaniciAdi: "Cari", eposta: CAR, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true } } }])]);
  const k7 = await oturum(CAR, "select korumali_yaz('urunler', $1::jsonb) r", [JSON.stringify([{ alanlar: { id: "u-ham", ad: "Cari kullanıcının adı" } }])]);
  const h7 = await oturum(CAR, "select hy_kart_kullanim_degistir('u-ham', 'renkli', null, 'renkli', 'beden') r");
  const ad7 = (await c.query("select ad, olcu_kullanimi from urunler where id = 'u-ham'")).rows[0];
  const s7 = (x) => (x.ok ? "KABUL" : `${x.kod} ${kisa(x.ileti)}`);
  // BİLİNEN AÇIK (geçti / kaldı sayılmaz; karar kullanıcıda): B3a (canlıda kurulu) doğrudan yazmada "listede + herhangi bir modülde yazma"
  // ister; B3a-2 ürün kartında YALNIZ fiyat alanlarını modüle bağlar (29-b3a2-PAKET.md "Ürün — yalnız fiyat alanları"). Ad / kategori /
  // renk-ölçü kullanımı başka modülde yazma yetkisi olana açık — doğrudan REST yazması da aynı (ölçüldü). Bu turun değişikliği DEĞİL.
  yaz(`AÇIK D-7 yalnız cari yazma yetkisi olan kullanıcı ürün kartının fiyat dışı alanlarını değiştirebiliyor (B3a / B3a-2 tasarımı; karar gerekli) — korumali_yaz ${s7(k7)} · hy_kart ${s7(h7)} · kart ${JSON.stringify(ad7)}`);
  const ilk = [["is_verme_iptal", { istek: "dar-iv", uretimId: "uy-yok", proses: "Kesim", atamaId: "at-yok" }],
    ["uretim_planla", { istek: "dar-up", siparisId: "s-yok" }], ["uretim_plan_geri_al", { istek: "dar-upg", id: "uy-yok" }],
    ["stk2_tahsis_yaz", { istek: "dar-th", tur: "AYR", satirlar: [{ ihtiyac_id: "ihy-yok", depo_id: "dep-yok", girilen_miktar: 1 }] }]];
  const d6 = [];
  for (const [ad, yuk] of ilk) { const r = await oturum(DAR, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]); d6.push({ ad, r, yetki: !r.ok && (r.kod === "42501" || /yetki/i.test(r.ileti)) }); }
  ok("D-6 istek kimliği / tür isteyen dört uç, alanları dolu yükle dar kullanıcıya yetki reddi verir", d6.every((x) => x.yetki),
    d6.map((x) => `${x.ad}:${x.r.ok ? "KABUL" : x.r.kod}`).join(" · "));

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").replaceAll(KOK, "<depo>") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
