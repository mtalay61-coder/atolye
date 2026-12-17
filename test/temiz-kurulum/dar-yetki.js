// DAR YETKİLİ KULLANICI İÇ İŞLEV ÖLÇÜMÜ (kullanıcı, 17 Aralık): "anon yalnız yonetici_mi" tek başına kanıt değil; girişli dar kullanıcı
// (yalnız stok görüntüleme) iç işlevi doğrudan çağırarak işlem yetkisini aşamamalı. Temiz zincir (kur.sh) üstünde, oturumlu.
// Ölçülen:
//   D-1 sıkılaştırma eşleniğinin kapattığı fonksiyonlar dar kullanıcıya 42501 (permission denied for function).
//   D-2 açık bırakılan 3 yardımcı (kullanıcı bağlamındaki tetikleyicilerin okuduğu) dar kullanıcı çağırınca hiçbir tabloyu değiştirmez.
//   D-3 oturumlu kullanıcının çalıştırabildiği VE gövdesinde yazma (insert / update / delete) geçen bütün fonksiyonlar dar kullanıcıyla
//       çağrılır (jsonb tek parametreliye {}, ötekine null): sonuç sınıflanır. 42501 / yetki iletisi = işlem yetkisi denetimi ÖLÇÜLDÜ;
//       başka hata = denetime varmadan durdu (yetki o çağrıda ölçülmedi, ama yazma da olmadı); kabul = ayrıca incelenir.
//   D-4 bütün çağrılardan sonra public şemasındaki hiçbir tabloda satır sayısı değişmedi.
//   D-7 ürün kartı yetkisi (d7-urun-karti-yetkisi.sql): yalnız cari yazma yetkilisi kartı değiştiremez; stok / tanımlar düzenleme değiştirir.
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
  const r0 = await oturum(YON, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "u-dar", kullaniciAdi: "Dar", eposta: DAR, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } }])]);
  ok("D-0 dar kullanıcı (yalnız stok görüntüleme) tanımlandı", r0.ok, r0.ok ? "" : `${r0.kod} ${kisa(r0.ileti)}`);

  // Sıkılaştırma eşleniğinin oturumlu kullanıcıya açık bıraktığı yardımcılar (dosyanın kuralıyla hesaplanan sonuç, 17 Aralık ölçümü;
  // kur.sh adım çıktısını göstermediği için burada adlarıyla sabitlenir — değişirse bu sınama KALDI der ve yeniden incelenir).
  const acikKalan = ["fis_kapi_acik", "fis_kural_aktif", "tanim_eksik_anahtar_koru"];
  void kurCikti;

  const imza0 = await satirImzasi();
  // Bütün public fonksiyonlar: imza, güvenlik, yazma içeriği, oturumlu kullanıcı hakkı.
  const fonk = (await c.query(`select p.oid::regprocedure::text imza, p.proname ad, p.prosecdef sd, p.prorettype = 'trigger'::regtype tetik,
      p.prosrc ~* '\\m(insert|update|delete)\\M' yazar,
      -- 948 D-3s: gövdesinde yazma sözcüğü olmayan ama yeniden adlandırılmış YAZAN asıl işlevi (ad__mN…) çağıran sarmalayıcı
      -- (M7b1 kas_yaz / alt_yaz, M7b4 mali_gizlilik_ayarla …). D-3 süzgeci bunları görmüyordu; ayrı ölçülür.
      exists (select 1 from pg_proc q where q.pronamespace = 'public'::regnamespace and q.proname ~ '__m[0-9]'
        and q.prosrc ~* '\\m(insert|update|delete)\\M' and p.prosrc ~ ('\\m' || q.proname || '\\(')) sarmalayici, has_function_privilege('authenticated', p.oid, 'execute') auth,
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
  // D-3s (948): yazan asıl işlevin sarmalayıcıları. Boş / varsayılan yükle "kabul" (ör. boş liste → {}) yazma değildir; ölçüt:
  // dar çağrıdan sonra public tablolarının satır imzası değişmez. Sonuç sınıfı bilgi olarak yazılır (yetki reddi mi, boş kabul mü).
  const sarm = fonk.filter((f) => f.auth && !f.tetik && !f.yazar && f.sarmalayici);
  const sOz = [];
  for (const f of sarm) { const r = await cagir(f); sOz.push(`${f.ad}→${r.ok ? "kabul " + JSON.stringify(r.d ?? null).slice(0, 40) : (r.kod || "ret")}`); }
  const imzaS = await satirImzasi();
  ok(`D-3s yazan asıl işlevi çağıran ${sarm.length} sarmalayıcının dar çağrısı hiçbir tabloyu değiştirmedi`, sarm.length > 0 && imzaS === imza0, sOz.join(" · "));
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
  await oturum(YON, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "u-cari", kullaniciAdi: "Cari", eposta: CAR, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true } } }])]);
  // D-7 KARARI (17 Aralık, 241 §10.5 YÖ-4): yalnız cari yazma yetkisi ürün kartını değiştirmeye yetmez; stok · düzenleme aranır (Tanımlar'ın
  // toplu kart işlemleri için tanımlar · düzenleme de — seçim, d7-urun-karti-yetkisi.sql başlığı). Yeni izin ailesi yok. Öncesi: iki uç KABUL.
  const EK = [["u-stk", "tk-stk@atolye.local", { stok: { goruntuleme: true, duzenleme: true } }],
    ["u-tan", "tk-tan@atolye.local", { tanimlar: { goruntuleme: true, duzenleme: true } }],
    ["u-kay", "tk-kay@atolye.local", { stok: { goruntuleme: true, kaydetme: true } }],
    ["u-urt", "tk-urt@atolye.local", { uretim: { goruntuleme: true, kaydetme: true, duzenleme: true } }]];
  await oturum(YON, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify(EK.map(([id, eposta, yetkiler]) => ({ id, kullaniciAdi: id, eposta, rol: "Personel", yetkiler })))]);
  const [STK, TAN, KAY, URT] = EK.map((x) => x[1]);
  const kart = async () => (await c.query("select ad, kategori, olcu_kullanimi, ozel_kodlar, satis_fiyati, recete_gerceklesme from urunler where id = 'u-ham'")).rows[0];
  const ky = (e, alanlar) => oturum(e, "select korumali_yaz('urunler', $1::jsonb) r", [JSON.stringify([{ alanlar }])]);
  const s7 = (x) => (x.ok ? "KABUL" : `${x.kod} ${kisa(x.ileti)}`);
  const red = (x) => !x.ok && x.kod === "KR040";
  const kart0 = await kart();
  const c1 = await ky(CAR, { id: "u-ham", ad: "Cari kullanıcının adı" });
  const c2 = await oturum(CAR, "select hy_kart_kullanim_degistir('u-ham', 'renkli', null, 'renkli', 'beden') r");
  const c3 = await oturum(CAR, "update urunler set kategori = 'Cari kategorisi' where id = 'u-ham'");
  const c4 = await ky(CAR, { id: "u-car-yeni", ad: "Cari ürünü", kategori: "Hammadde", birim: "Adet" });
  const c4v = (await c.query("select count(*)::int n from urunler where id = 'u-car-yeni'")).rows[0].n;
  const kart1 = await kart();
  ok("D-7a yalnız cari yazma yetkili kullanıcı ürün kartını değiştiremez: korumali_yaz ad, hy_kart_kullanim_degistir, doğrudan güncelleme, yeni ürün — dördü KR040, kart aynı, yeni satır yok",
    red(c1) && red(c2) && red(c3) && red(c4) && c4v === 0 && JSON.stringify(kart1) === JSON.stringify(kart0),
    `korumali_yaz ${s7(c1)} · hy_kart ${s7(c2)} · update ${s7(c3)} · yeni ${s7(c4)} (satır ${c4v})`);
  const c5 = await ky(CAR, { id: "u-ham", ad: kart0.ad });
  ok("D-7b değişmeyen değerin yeniden gönderimi (aynı ad) reddedilmez — kural yalnız DEĞİŞEN kart alanına bakar", c5.ok, s7(c5));
  const p1 = await ky(STK, { id: "u-ham", ad: "Stok düzenleyenin adı" });
  const p2 = await oturum(STK, "select hy_kart_kullanim_degistir('u-ham', 'renkli', null, 'renkli', 'beden') r");
  const kartS = await kart();
  ok("D-7c stok · düzenleme yetkili kullanıcı adı ve renk / ölçü kullanımını değiştirir", p1.ok && p2.ok && kartS.ad === "Stok düzenleyenin adı",
    `korumali_yaz ${s7(p1)} · hy_kart ${s7(p2)} · kart ${JSON.stringify({ ad: kartS.ad, olcu: kartS.olcu_kullanimi })}`);
  const p3 = await ky(STK, { id: "u-ham", satis_fiyati: 99 });
  ok("D-7d fiyat alanı D-7'den etkilenmez: stok · düzenleme yetkilisi satış fiyatını yine değiştiremez (B3a-2 / fiyat gizliliği reddi)",
    !p3.ok && (await kart()).satis_fiyati === kart0.satis_fiyati, s7(p3));
  // D-7e (17 Aralık 6. tur, kullanıcı: tanımlar · düzenleme YALNIZ Tanımlar işlemlerinin alanlarına — renk_resimleri, harici_barkodlar,
  // ozel_kodlar). Meşru toplu ad değişikliği: Tanımlar › renk adı değiştirme gerçek sunucu işlevi (tanim_renk_ad_degistir) ile.
  await c.query(`update tanimlar set veri = jsonb_set(veri, '{renkler}', coalesce(veri -> 'renkler', '[]'::jsonb) || '[{"id":"r-d7","ad":"D7 Kırmızı"}]'::jsonb) where id = 'tekil'`);
  await c.query(`update urunler set renk_resimleri = '{"D7 Kırmızı":"resim-d7"}'::jsonb, harici_barkodlar = '[{"kod":"8690000000017","renk":"D7 Kırmızı","beden":"M"}]'::jsonb where id = 'u-ham'`);
  const rk = (ad) => ({ p: { renk_id: "r-d7", yeni_ad: ad } });
  const tc = await oturum(CAR, "select tanim_renk_ad_degistir($1::jsonb) r", [JSON.stringify(rk("Cari Kırmızısı").p)]);
  const tcd = await oturum(CAR, `update urunler set renk_resimleri = '{"Cari":"x"}'::jsonb where id = 'u-ham'`);
  const tr = await oturum(TAN, "select tanim_renk_ad_degistir($1::jsonb) r", [JSON.stringify(rk("D7 Bordo").p)]);
  const kt = (await c.query("select renk_resimleri, harici_barkodlar from urunler where id = 'u-ham'")).rows[0];
  ok("D-7e Tanımlar yetkilisinin meşru toplu renk adı değişikliği (tanim_renk_ad_degistir) ürün kartında renk resmi + harici barkodu taşır; cari kullanıcı aynı işlevi (42501) ve doğrudan renk resmi yazmasını (KR040) yapamaz",
    tr.ok && kt.renk_resimleri && kt.renk_resimleri["D7 Bordo"] === "resim-d7" && kt.harici_barkodlar[0].renk === "D7 Bordo" && !tc.ok && tc.kod === "42501" && red(tcd),
    `tanımlar ${s7(tr)} → ${JSON.stringify(kt)} · cari işlev ${s7(tc)} · cari doğrudan ${s7(tcd)}`);
  const t1 = await ky(TAN, { id: "u-ham", ozel_kodlar: { "sezon": "Kış" } });
  const t2 = await ky(TAN, { id: "u-ham", harici_barkodlar: [{ kod: "8690000000017", renk: "D7 Bordo", beden: "L" }] });
  const t3 = await ky(TAN, { id: "u-ham", ad: "Tanımcının adı" });
  const t4 = await ky(TAN, { id: "u-ham", stok_no: 4321 });
  const t5 = await ky(TAN, { id: "u-ham", ozel_kodlar: { "sezon": "Yaz" }, kategori: "Tanımcının kategorisi" });
  const t6 = await ky(TAN, { id: "u-tan-yeni", ad: "Tanımcının ürünü", kategori: "Hammadde", birim: "Adet" });
  ok("D-7j tanımlar · düzenleme yalnız Tanımlar alanlarında geçer: özel kod + harici barkod (ölçü adı değiştirme yazması) KABUL; ad, stok no, Tanımlar alanıyla birlikte kategori ve yeni ürün KR040",
    t1.ok && t2.ok && red(t3) && red(t4) && red(t5) && red(t6),
    `ozel_kodlar ${s7(t1)} · harici_barkodlar ${s7(t2)} · ad ${s7(t3)} · stok_no ${s7(t4)} · ozel_kodlar+kategori ${s7(t5)} · yeni ${s7(t6)}`);
  const y1 = await ky(KAY, { id: "u-kay-yeni", ad: "Kaydedenin ürünü", kategori: "Hammadde", birim: "Adet" });
  const y2 = await ky(KAY, { id: "u-ham", ad: "Kaydedenin adı" });
  ok("D-7f stok · kaydetme yetkilisi yeni ürün açar, var olan kartın adını değiştiremez (düzenleme ister)", y1.ok && red(y2), `yeni ${s7(y1)} · var olan ${s7(y2)}`);
  const u1 = await ky(URT, { id: "u-ham", recete_gerceklesme: { "sinama": 1 } });
  const u2 = await ky(URT, { id: "u-ham", kategori: "Üretimin kategorisi" });
  ok("D-7g yalnız üretim yetkilisi: reçete gerçekleşmesi (üretim teslimi alanı, kart dışı) yazılır; kart alanı (kategori) KR040",
    u1.ok && red(u2), `recete_gerceklesme ${s7(u1)} · kategori ${s7(u2)}`);
  // D-7i tetikleyici sırası: hy_kart_koru var olan kartta gönderilen renk / ölçü kullanımını eskiye döndürür; D-7 ondan SONRA çalıştığı için
  // bayat cihazın (cari kullanıcı) zaten yok sayılan farklı değeri ret üretmez — yazma kabul, kart aynı.
  const once7 = (await kart()).olcu_kullanimi;
  const i7 = await oturum(CAR, "update urunler set olcu_kullanimi = 'renkli' where id = 'u-ham'");
  const sira7 = (await c.query("select string_agg(tgname, ',' order by tgname) s from pg_trigger where tgrelid = 'public.urunler'::regclass and tgname in ('hy_kart_koru', 'zz_d7_urun_kart_koru')")).rows[0].s;
  ok("D-7i yok sayılan renk / ölçü kullanımı (hy_kart_koru eskiye döndürür) ret üretmez; D-7 hy_kart_koru'dan sonra çalışır",
    i7.ok && (await kart()).olcu_kullanimi === once7 && sira7 === "hy_kart_koru,zz_d7_urun_kart_koru", `${s7(i7)} · ölçü ${once7} · sıra ${sira7}`);
  const v7 = await oturum(CAR, "delete from urunler where id = 'u-mam'");
  ok("D-7h silme mevcut silme_koruma'da (stok · silme) — cari kullanıcı silemez", !v7.ok && (await c.query("select count(*)::int n from urunler where id = 'u-mam'")).rows[0].n === 1, s7(v7));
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
