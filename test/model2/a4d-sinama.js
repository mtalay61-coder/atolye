// A4 DİLİM 4 SINAMALARI — HAKEDİŞ DÜZELTME + TESLİM GERİ ALMA GRUBU + İPTAL TALEBİ (235; M4-4-hakedis-duzeltme.sql) — YALNIZ YEREL PostgreSQL.
// Canlıya bağlanmaz. Fikstür A3'ünkidir (A3_M4=1: D1 + M4); önce M4-3'süz (KB) ve M4-4'süz (KC) kopyalar ayrılır, sonra fikstüre M4-2 + M4-3 +
// M4-4 kurulur. Kişi adı yok: kullanıcılar uydurma e-postalar, ustalar "Sınama …" cari kayıtları (A3 fikstürü).
// "YARIM KAYIT YOK" kanıtı: başarısız her işlemden önce ve sonra veritabanının BÜTÜN public tabloları (satır sayısı + içerik md5'i) aynı.
// Gruplar: K (kurulum / geri alma / erişim), Y (yetki: S-1), S (kaynak sınırı), D (çift düzeltme / önceki düzeltmeler), M (mali: S-3, S-4, S-5,
//          hata enjeksiyonu), G (teslim geri alma grubu: S-6), T (talep: S-7), I (istek kimliği / yanıt kaybı), E (eşzamanlılık),
//          B (cari bakiyesi: yön sayısal örnekleri, defter / para birimi kapsamı, "hesaplanamıyor" — istemcinin bakiye kuralıyla çapraz).
// Tek tek seçilir: node a4d-sinama.js M,E
process.env.A3_M4 = "1";
const path = require("path");
const O = require("./ortak");
const A3 = require("./a3-sinama");
const { psql, psqlDene, semaOzet, baglan, deneTx } = O;
const { F_, BAS, VER, TES, GERI, malzemeVer, deger, tek, kodu, ist, adimlar, PER, KUL, subOf } = A3;

const KOK = path.join(__dirname, "../..");
const M42 = path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak.sql");
const M43 = path.join(KOK, "stok-v2/model2/M4-3-hakedis-onay.sql");
const M43G = path.join(KOK, "stok-v2/model2/M4-3-hakedis-onay-geri-al.sql");
const M44 = path.join(KOK, "stok-v2/model2/M4-4-hakedis-duzeltme.sql");
const M44G = path.join(KOK, "stok-v2/model2/M4-4-hakedis-duzeltme-geri-al.sql");
const SECIM = (process.argv[2] || "K,Y,S,D,M,G,T,I,E,B").split(",");
const M43_IZ = "a6861695fd71a99651b25a8479cda3b9";
const IZ_SQL = "select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%'";

let gec = 0, kal = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/psql:[^ ]*: /g, "").replace(/\s+/g, " ").slice(0, n);
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const kd = (r) => `${kodu(r)}${r.ok ? "" : " «" + kisa(r.ileti, 110) + "»"}`;
const N = (x) => Number(x);
const fs = require("fs");
// İSTEMCİNİN BAKİYE KURALI — kaynak dosyadan AYNEN alınır (kopya yazılmaz): src/200-cari-sabit.jsx cariBakiyeleri + cariDefterHareketleri +
// hareketDefterde + defterKapsar, src/050-tarih-proses.jsx stokYuvarla. Sunucunun stk2_a4d_bakiye sonucu bununla karşılaştırılır.
const ISTEMCI = (() => {
  const al = (dosya, ad) => { const m = fs.readFileSync(path.join(__dirname, "../../src", dosya), "utf8").match(new RegExp(`^function ${ad}\\([^]*?^\\}`, "m"));
    if (!m) throw new Error(`istemci işlevi bulunamadı: ${ad}`); return m[0]; };
  // Gizlilik yardımcıları (17 Aralık, E-10): cariBakiyeleri M7b1-fk'dan beri gizli tutarlı satırda gizliBakiye döndürüyor
  // (cariTutarGizliMi → gizliAlanKumesi). Kesilen parça bunları almayınca sınama ReferenceError verdi; tek satırlık tanımlar da kaynaktan AYNEN alınır.
  const tek = (dosya, desen) => { const m = fs.readFileSync(path.join(__dirname, "../../src", dosya), "utf8").match(new RegExp(desen, "m"));
    if (!m) throw new Error(`istemci tanımı bulunamadı: ${desen}`); return m[0]; };
  const kod = [tek("036-yazma-korumasi.jsx", "^const GIZLI_ALAN_ADI = .*$"), al("036-yazma-korumasi.jsx", "gizliAlanKumesi"),
    tek("200-cari-sabit.jsx", "^const GIZLI_BAKIYE = .*$"), ...["gizliBakiye", "cariTutarGizliMi"].map((a) => tek("200-cari-sabit.jsx", `^function ${a}\\(.*$`)),
    al("050-tarih-proses.jsx", "stokYuvarla"), ...["defterKapsar", "hareketDefterde", "cariDefterHareketleri", "cariBakiyeleri"].map((a) => al("200-cari-sabit.jsx", a))].join("\n");
  return new Function(`${kod}; return { cariBakiyeleri };`)();
})();

// Kullanıcılar. ISC = işçilik belgesi (Üretim + Cari görüntüleme). A3T = A3 teslim geri almasının yetkisi (stok.silme + uretim.teslim_al).
const ISC = { uretim: { goruntuleme: true }, cari: { goruntuleme: true } };
const ISC_A3T = { uretim: { goruntuleme: true, teslim_al: true }, cari: { goruntuleme: true }, stok: { silme: true } };
const K = { hz: "m44hazirla@atolye.local", on: "m44onay@atolye.local", on2: "m44onay2@atolye.local", onT: "m44onayt@atolye.local",
  dz: "m44duzelt@atolye.local", dz2: "m44duzelt2@atolye.local", dzon: "m44dzon@atolye.local", dzG: "m44dzg@atolye.local", dzB: "m44dzb@atolye.local",
  onG: "m44ong@atolye.local", tl: "m44talep@atolye.local" };
const YT = {
  hz: { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC },                   // hakediş taslağı hazırlar — düzeltme HAZIRLAYAMAZ
  on: { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC },                    // onay + görüntüleme (A3 geri alma yetkisi YOK)
  on2: { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC_A3T },
  onT: { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC_A3T },               // teslim düzeltmesini kesinleştirebilir
  dz: { hakedis: { duzelt: true }, ucret: { gor: true }, ...ISC },                    // S-1 ayrı düzeltme hazırlama yetkisi
  dz2: { hakedis: { duzelt: true }, ucret: { gor: true }, ...ISC },
  dzon: { hakedis: { duzelt: true, onayla: true }, ucret: { gor: true }, ...ISC_A3T }, // kendi hazırladığını kesinleştirebilir
  dzG: { hakedis: { duzelt: true }, ...ISC },                                          // ücret görmez
  dzB: { hakedis: { duzelt: true }, ucret: { gor: true }, cari: { goruntuleme: true } }, // Üretim görüntüleme yok → belge yok
  onG: { hakedis: { onayla: true }, ...ISC_A3T },                                      // ücret görmez
  tl: { uretim: { goruntuleme: true, teslim_al: true }, stok: { silme: true } },       // iptal talebi açar (A3 geri alma yetkisi)
};
const ID = Object.fromEntries(Object.keys(K).map((a) => [a, "m44-" + a]));
async function kullanicilar(c) {
  const k = Object.keys(K).map((a) => ({ id: ID[a], kullaniciAdi: K[a].split("@")[0], eposta: K[a], rol: "Personel", yetkiler: YT[a] }));
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
}
const defterAyari = (c, d) => c.query("update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', coalesce(veri -> 'firmaBilgileri', '{}'::jsonb) || jsonb_build_object('iscilikDefteri', $1::text)) where id = 'tekil'", [d]);

function oturumAc(c, eposta) {
  return (async () => {
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
    await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
    await c.query("set local role authenticated");
  })();
}
async function oturumSql(c, eposta, sql, p = [], { kesinlestir = true } = {}) {
  await c.query("begin");
  await oturumAc(c, eposta);
  const r = await deneTx(c, sql, p);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
const fn = (c, eposta, ad, yuk, o) => oturumSql(c, eposta, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)], o).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
const okuFn = (c, eposta, sql, p) => oturumSql(c, eposta, sql, p).then((r) => { if (r.ok) r.s = r.rows[0] && Object.values(r.rows[0])[0]; return r; });
const UT = (ek) => ({ istek: ist("uct"), kapsam: "genel", adim_turu: "proses", durum: "ucretli", ...ek });
const aynaOz = (db) => O.degismezlik(db, O.tablolar(db));
const IZIN_YAZMA = ["stk2_hakedis_duzeltme", "stk2_hakedis_duzeltme_kalem", "stk2_mali_duzeltme_fis", "stk2_hakedis_istek", "stk_fis", "car_hareket"];

// Fikstür kopyası + yardımcılar.
async function kopyaH(ad, { birim = 12.5 } = {}) {
  const k = await A3.kopya(ad);
  const c = k.c;
  await kullanicilar(c);
  await defterAyari(c, "Genel");
  const bugun = await deger(c, "select ((now() at time zone 'Europe/Istanbul')::date)::text");
  let tanimli = false;
  const HAVUZ = ["ur-1", "ur-2", "ur-4"]; // her biri 20 adet
  let havuzNo = 0;
  const at = {}; // personel → { at, kalan }
  const X = {
    k, c, bugun, db: k.db,
    oz: () => aynaOz(k.db),
    tanim: async () => { if (tanimli) return; const r = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: birim })); if (!r.ok) throw new Error("tanım: " + r.ileti); tanimli = true; },
    // Teslim (personel başına 20'lik İşi Ver; havuzdaki sıradaki üretim başlatılır). Dönüş { islem, kayit }.
    tes: async (n, per = PER.fasonP) => {
      await X.tanim();
      const a = at[per];
      if (!a || a.kalan < n) {
        const ur = HAVUZ[havuzNo++]; if (!ur) throw new Error("üretim havuzu bitti");
        const b = await F_.bas(c, BAS(ur)); if (!b.ok) throw new Error(`${ur} başlatılamadı: ${b.ileti}`);
        const [adim] = await adimlar(c, ur);
        const v = await F_.ver(c, VER(adim, per, 20)); if (!v.ok) throw new Error(`İşi Ver: ${v.kod} ${v.ileti}`);
        const aid = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]); await malzemeVer(c, aid, 20);
        at[per] = { at: aid, kalan: 20 };
      }
      const r = await F_.tes(c, TES(at[per].at, n)); if (!r.ok) throw new Error(`Teslim: ${kodu(r)} ${r.ileti}`);
      at[per].kalan -= n;
      return { islem: r.s.islem_id, kayit: await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) };
    },
    ac: async (per = PER.fasonP) => { const r = await fn(c, K.hz, "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: per, donem_bas: bugun, donem_bit: bugun }); if (!r.ok) throw new Error("taslak aç: " + r.ileti); return r.s.hakedis_id; },
    surum: (id) => deger(c, "select surum from stk2_hakedis where id = $1", [id]),
    ekle: async (h, kayit, miktar) => fn(c, K.hz, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: h, surum: await X.surum(h), kayit_id: kayit, miktar }),
    gozden: async (h) => fn(c, K.hz, "stk2_hakedis_gozden_gecir", { istek: ist("hgg"), hakedis_id: h, surum: await X.surum(h) }),
    hOnayYuk: async (h, e = K.on) => { const o = await oturumSql(c, e, "select stk2_hakedis_onay_onizle($1) r", [h]); if (!o.ok) throw new Error("onay önizleme: " + o.ileti); const s = o.rows[0].r; return { istek: ist("hon"), hakedis_id: h, surum: s.surum, defter: s.defter, gorulen: s.gorulen }; },
    hOnayla: async (h, e = K.on) => fn(c, e, "stk2_hakedis_onayla", await X.hOnayYuk(h, e)),
    // Bir kayıttan taslak hakediş (gözden geçirilmiş) → { h, satir }.
    taslak: async (kayit, miktar, per = PER.fasonP) => {
      const h = await X.ac(per); const s = await X.ekle(h, kayit, miktar); if (!s.ok) throw new Error("ekle: " + s.ileti);
      const g = await X.gozden(h); if (!g.ok) throw new Error("gözden: " + g.ileti); return { h, satir: s.s.satir_id };
    },
    // Kesin hakediş payı: taslak + onay (defter seçilebilir).
    kesin: async (kayit, miktar, { defter = "Genel", per = PER.fasonP } = {}) => {
      await defterAyari(c, defter);
      const t = await X.taslak(kayit, miktar, per); const o = await X.hOnayla(t.h); if (!o.ok) throw new Error("onay: " + kd(o));
      await defterAyari(c, "Genel"); return t;
    },
    // n adet teslim + parçalar halinde kesin hakediş (her parça ayrı hakediş). Dönüş { islem, kayit, H: [{h, satir}] }.
    kesinTeslim: async (n, parcalar = [n], o = {}) => { const t = await X.tes(n, o.per); const H = []; for (const p of parcalar) H.push(await X.kesin(t.kayit, p, o)); return { ...t, H }; },
    // Düzeltme uçları.
    hazirla: (yuk, e = K.dz) => fn(c, e, "stk2_hakedis_duzeltme_hazirla", { istek: ist("hkzh"), gerekce: "yanlış hesap", ...yuk }),
    hzOk: async (yuk, e = K.dz) => { const r = await X.hazirla(yuk, e); if (!r.ok) throw new Error("hazırla: " + kd(r)); return r.s.duzeltme_id; },
    onizle: (id, e = K.on) => okuFn(c, e, "select stk2_hakedis_duzeltme_onizle($1) r", [id]),
    kYuk: async (id, e = K.on) => { const o = await X.onizle(id, e.startsWith("m44on") || e === K.dzon ? e : K.on); if (!o.ok) throw new Error("önizleme: " + o.ileti); return { istek: ist("hkzk"), duzeltme_id: id, surum: o.s.surum, gorulen: o.s.gorulen }; },
    kesinlestir: async (id, e = K.on, ek = {}) => fn(c, e, "stk2_hakedis_duzeltme_kesinlestir", { ...(await X.kYuk(id, e === K.onG ? K.on : e)), ...ek }),
    reddet: (id, e = K.on, ek = {}) => fn(c, e, "stk2_hakedis_duzeltme_reddet", { istek: ist("hkzr"), duzeltme_id: id, surum: 1, gerekce: "yanlış kalem", ...ek }),
    iptal: (id, e = K.dz, ek = {}) => fn(c, e, "stk2_hakedis_duzeltme_iptal", { istek: ist("hkzi"), duzeltme_id: id, surum: 1, gerekce: "yeniden hazırlanacak", ...ek }),
    talepAc: (islem, e = K.tl, ek = {}) => fn(c, e, "stk2_hakedis_duzeltme_talep_ac", { istek: ist("hdt"), islem_id: islem, gerekce: "teslim yanlış girildi", ...ek }),
    talepRed: (talep, e = K.on, ek = {}) => fn(c, e, "stk2_hakedis_duzeltme_talep_reddet", { istek: ist("hdr"), talep_id: talep, gerekce: "teslim doğru", ...ek }),
    sonuc: (istek, e = K.on) => okuFn(c, e, "select stk2_hakedis_duzeltme_sonuc($1) r", [istek]),
    net: (satir) => tek(c, "select trim_scale(net_miktar)::text m, trim_scale(net_tutar)::text t, trim_scale(birim_ucret)::text u from stk2_a4d_net($1)", [satir]),
    satirHam: (satir) => tek(c, "select to_jsonb(s) j from stk2_hakedis_satir s where id = $1", [satir]).then((r) => r.j),
    mdf: (id) => c.query(`select m.*, to_jsonb(f) fis, to_jsonb(ch) car, (select count(*)::int from car_hareket x where x.fis_id = m.stk_fis_id) car_n,
      (select count(*)::int from kas_hareket x where x.fis_id = m.stk_fis_id) kas_n from stk2_mali_duzeltme_fis m join stk_fis f on f.id = m.stk_fis_id
      join car_hareket ch on ch.id = m.car_hareket_id where m.duzeltme_id = $1 order by m.kaynak_hakedis_id`, [id]).then((r) => r.rows),
    kaynakHam: (h) => tek(c, `select to_jsonb(h) h, to_jsonb(m) m, to_jsonb(f) f, to_jsonb(ch) ch, (select jsonb_agg(to_jsonb(s) order by s.id) from stk2_hakedis_satir s where s.hakedis_id = h.id) s,
      (select jsonb_agg(to_jsonb(x) order by x.id) from stk2_mali_fis_satir x where x.mali_fis_id = m.id) ms
      from stk2_hakedis h join stk2_mali_fis m on m.id = h.mali_fis_id join stk_fis f on f.id = m.stk_fis_id join car_hareket ch on ch.id = m.car_hareket_id where h.id = $1`, [h]),
    // Sunucu bakiyesi (bakış başına): hesaplanırsa TRY tutarı metin olarak, değilse "hesaplanamiyor".
    bakiye: (bakis = "Genel") => deger(c, "select coalesce(trim_scale((stk2_a4d_bakiye($1, $2) ->> 'once')::numeric)::text, stk2_a4d_bakiye($1, $2) ->> 'durum')", [PER.fasonP, bakis]),
    bakiyeJ: (bakis = "Genel") => deger(c, "select stk2_a4d_bakiye($1, $2)", [PER.fasonP, bakis]),
    // İstemcinin gördüğü cari (car_eski_hareketler_g gibi iptal satırsız; ek kayıt köküne açılır) → cariBakiyeleri(cari, bakış).
    istemci: async (bakis) => {
      const r = await c.query("select yon, tutar::float8 tutar, para_birimi, defter, ek from car_hareket where cari_id = $1 and not coalesce(iptal, false) order by id", [PER.fasonP]);
      return ISTEMCI.cariBakiyeleri({ hareketler: r.rows.map((x) => ({ ...(x.ek || {}), yon: x.yon, tutar: x.tutar, paraBirimi: x.para_birimi, defter: x.defter })) }, bakis);
    },
    // Uydurma cari satırı (fikstür kurulumu; tetikleyiciler kapalı — yalnız bakiye için): açılış / avans / döviz / Resmi tutarlı / iptal.
    cariSatir: async ({ yon, tutar, pb = "TRY", defter = "Genel", ek = {}, iptal = false, aciklama = "sınama cari" }) => {
      await c.query("begin"); await c.query("set local session_replication_role = replica");
      await c.query(`insert into car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, iptal)
        values ($1, $2, $3, '09:00', $4, $5, $6, $7, $8, $9, $10)`, [`car-snm-${ist("cs")}`, PER.fasonP, bugun, yon, tutar, pb, defter, aciklama, ek, iptal]);
      await c.query("commit");
    },
    // Uydurma ödeme (fikstür kurulumu; tetikleyiciler kapalı — yalnız bakiye için): çalışana TRY ödeme = Borç satırı.
    odeme: async (tutar, defter = "Genel") => {
      await c.query("begin"); await c.query("set local session_replication_role = replica");
      await c.query(`insert into car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama)
        values ($1, $2, $3, '10:00', 'Borç', $4, 'TRY', $5, 'sınama ödeme')`, [`car-snm-odeme-${ist("o")}`, PER.fasonP, bugun, tutar, defter]);
      await c.query("commit");
    },
    islemIptal: (islem) => deger(c, "select iptal from stk2_uretim_islem where id = $1", [islem]),
    kayitIptal: (kayit) => deger(c, "select iptal from stk2_iscilik_kayit where id = $1", [kayit]),
    talep: (id) => tek(c, "select * from stk2_hakedis_duzeltme_talep where id = $1", [id]),
    hata: async (t, olay) => {
      await c.query(`create function public.zz_hata_${t}() returns trigger language plpgsql as $$ begin raise exception 'enjekte hata' using errcode = 'M2999'; end $$`);
      await c.query(`create trigger zz_hata after ${olay} on public.${t} for each row execute function public.zz_hata_${t}()`);
    },
    hataKaldir: (t) => c.query(`drop trigger zz_hata on public.${t}; drop function public.zz_hata_${t}()`),
  };
  return X;
}
async function son(X, onEk) {
  const d1 = (await X.c.query("select * from stk2_a4h_denetim_v")).rows, d2 = (await X.c.query("select * from stk2_mali_denetim_v")).rows;
  const d3 = (await X.c.query("select * from stk2_a4d_denetim_v")).rows;
  const tz = await A3.temizMi(X.c);
  ok(`${onEk} hakediş (dilim 2) + mali (dilim 3) + düzeltme (dilim 4) denetim görünümleri 0 satır; A1–A3 denetimleri temiz`, !d1.length && !d2.length && !d3.length && tz.temiz,
    `${JSON.stringify(d1).slice(0, 150)} ${JSON.stringify(d2).slice(0, 150)} ${JSON.stringify(d3).slice(0, 200)} ${tz.temiz ? "" : tz.d.slice(0, 200)}`);
}
// Anlık görüntüler tablo tablo karşılaştırılır: degismezlik sorgusu `union all` ile sırasız döner, JSON karşılaştırması anahtar
// sırasına duyarlıdır (ilk den210 koşusunda D-M10 hiçbir tablo değişmeden "farklı" dedi). Bu yalnız yanlış ✗ üretebilirdi, yanlış ✓ değil.
const ozEsit = (a, b) => O.farklar(a, b).length === 0;
async function yarimsiz(X, f) {
  const a = X.oz(); const r = await f(); const b = X.oz();
  r.ayni = ozEsit(a, b); r.fark = O.farklar(a, b);
  return r;
}
const yk = (r) => `${kd(r)}${r.ayni ? "" : " ≠" + r.fark.join("+")}`;

// ════════════════ K — kurulum / geri alma / erişim ════════════════
let KB, KC;
async function grupK() {
  yaz("\n── K — önkoşul, gidiş-dönüş, parmak izi, veri varken geri alma, erişim");
  const t0 = psqlDene(A3.yeniDb("dk0", KB), ["-f", M44]);
  ok("D-K1 M4-3 kurulu değilken M4-4 kurulmaz", !t0.ok && /M4-3 .* kurulu değil/.test(t0.hata), kisa(t0.hata, 120));
  const d1 = A3.yeniDb("dk1", KC);
  const s0 = semaOzet(d1).ozet, iz0 = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  const t1 = psqlDene(d1, ["-f", M44]), t2 = psqlDene(d1, ["-f", M44]);
  ok("D-K2 önkoşul parmak izi M4-3 hâli (a6861695…); kurulum geçer; ikinci kurulum reddedilir", iz0 === M43_IZ && t1.ok && !t2.ok && /zaten var/.test(t2.hata), `iz ${iz0} ${kisa(t1.hata || t2.hata, 120)}`);
  const v0 = psql(d1, ["-At", "-c", "select (select count(*) from stk2_a4h_denetim_v) || '/' || (select count(*) from stk2_a4d_denetim_v)"]).trim();
  const g = psqlDene(d1, ["-f", M44G]);
  const iz1 = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  ok("D-K3 boş kurulumda geri al: şema dökümü (sahiplik / yetki / görünüm metni dahil) M4-4 öncesiyle birebir; parmak izi M4-3 hâlinde; kuruluyken denetimler 0",
    g.ok && semaOzet(d1).ozet === s0 && iz1 === M43_IZ && v0 === "0/0", `${g.ok ? "" : kisa(g.hata, 160)} iz ${iz1} denetim ${v0}`);
  const d2 = A3.yeniDb("dk2", KC);
  psql(d2, ["-c", "create or replace function public.stk2_a4o_satirlar_x() returns int language sql as $$ select 1 $$"]);
  const t3 = psqlDene(d2, ["-f", M44]);
  ok("D-K4 stk2 işlevleri beklenen sürümde değilse (fazladan işlev) M4-4 kurulmaz", !t3.ok && /beklenen sürümde değil/.test(t3.hata), kisa(t3.hata, 140));
  const X = await kopyaH("dkv");
  try {
    const T = await X.kesinTeslim(2);
    const id = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    const r = await X.kesinlestir(id);
    const s1 = semaOzet(X.db).ozet, a1 = X.oz();
    const g1 = psqlDene(X.db, ["-f", M44G]), g2 = psqlDene(X.db, ["-f", M43G]);
    ok("D-K5 kesin düzeltme + fiş varken M4-4 geri al YAPILMAZ (sayar); M4-3 geri alması da durur; şema ve veri aynı", r.ok && !g1.ok && /geri alınamaz/.test(g1.hata) && !g2.ok
      && semaOzet(X.db).ozet === s1 && ozEsit(a1, X.oz()), `${kd(r)} | ${kisa(g1.hata, 140)} | ${kisa(g2.hata, 80)}`);
    const rr = [];
    for (const sql of ["select * from stk2_hakedis_duzeltme", "select * from stk2_hakedis_duzeltme_kalem", "select * from stk2_mali_duzeltme_fis",
      "select * from stk2_hakedis_duzeltme_talep", "select * from stk2_a4d_yedek", "select * from stk2_a4d_denetim_v", "select * from stk2_a4d_net('x')",
      "select * from stk2_a4d_hesap('miktar_eksi', 'x', 1, null)", "select stk2_a4d_bakiye('x', 'Genel')", "select * from stk2_a4d_engeller('x')",
      "select stk2_a4d_gorulen('x')", `select stk2_a4d_fis_yaz('{"defter":"Genel"}'::jsonb, '{"defter":"Genel","yon":"Borç"}'::jsonb, 'hakedis-duzeltme:x')`,
      "select stk2_a4d_kapat('{}'::jsonb, 'duzeltme_iptal', 'iptal')",
      "insert into stk2_hakedis_duzeltme (istek, tur, personel_id, gerekce) values ('x', 'fiyat_arti', 'x', 'x')"]) rr.push(await oturumSql(X.c, KUL.yon, sql, [], { kesinlestir: false }));
    const uc = (await X.c.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') a, has_function_privilege('anon', p.oid, 'execute') n
      from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and (p.proname like 'stk2_a4d%' or p.proname like 'stk2_hakedis_duzeltme%') order by 1`)).rows;
    const acik = uc.filter((x) => x.a).map((x) => x.proname);
    const BEK = ["stk2_hakedis_duzeltme_hazirla", "stk2_hakedis_duzeltme_iptal", "stk2_hakedis_duzeltme_kaynak", "stk2_hakedis_duzeltme_kesinlestir",
      "stk2_hakedis_duzeltme_listesi", "stk2_hakedis_duzeltme_onizle", "stk2_hakedis_duzeltme_reddet", "stk2_hakedis_duzeltme_sonuc",
      "stk2_hakedis_duzeltme_talep_ac", "stk2_hakedis_duzeltme_talep_reddet", "stk2_hakedis_duzeltme_talepleri", "stk2_hakedis_duzeltme_kaynaklari"].sort();
    ok("D-K6 Yönetici oturumu yeni tabloları / yedeği / denetim görünümünü / iç işlevleri (dar fiş yazıcı dahil) doğrudan kullanamaz (42501); authenticated'a yalnız 12 uç açık (kesin hakediş listesi dahil), anon'a hiçbiri",
      rr.every((x) => kodu(x) === "42501") && esit(acik, BEK) && uc.every((x) => !x.n), `${rr.map(kodu).join(" ")} | açık ${acik.length}: ${acik.filter((x) => !BEK.includes(x)).join(",")}`);
    // Doğrudan yazma (superuser, bayraksız) tetikleyiciyle durur: tablo koruması + ayrılmış fiş anahtarı + düzeltme fişi / cari satırı değişmez.
    const fis = (await X.mdf(id))[0];
    const dd = [];
    for (const sql of [`update stk2_hakedis_duzeltme set gerekce = 'x' where id = '${id}'`, `delete from stk2_hakedis_duzeltme_kalem where duzeltme_id = '${id}'`,
      `update stk_fis set aciklama = 'x' where id = '${fis.stk_fis_id}'`, `update car_hareket set iptal = true where id = '${fis.car_hareket_id}'`,
      `update car_hareket set ek = ek || '{"duzeltmeId":"x"}'::jsonb where id = (select car_hareket_id from stk2_mali_fis limit 1)`])
      dd.push(await O.dene(X.c, sql));
    ok("D-K7 bayraksız doğrudan yazma: düzeltme belgesi / kalem M2455; düzeltme fişi / cari satırı değişmez (M2457); kaynak hakediş cari satırına duzeltmeId yazılamaz (M4-3 / M4-4 koruması)",
      esit(dd.slice(0, 4).map(kodu), ["M2455", "M2455", "M2457", "M2457"]) && !dd[4].ok, dd.map(kd).join(" | "));
    await son(X, "D-K8");
  } finally { await X.c.end(); }
}

// ════════════════ Y — yetki (S-1) ════════════════
async function grupY() {
  yaz("\n── Y — S-1: ayrı hakedis.duzelt hazırlama; kesinleştirme onay + görüntüleme; kendi hazırladığını onaylama; teslimde A3 yetkisi");
  const X = await kopyaH("dy");
  try {
    const T = await X.kesinTeslim(4);
    const yk1 = { tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] };
    const r = [];
    for (const e of [K.hz, K.on, K.dzG, K.dzB]) r.push(await yarimsiz(X, () => X.hazirla(yk1, e)));
    ok("D-Y1 hazırlama yetkisi YALNIZ hakedis.duzelt (+ ücret + belge): hakediş hazırlayıcı, onaylayıcı, ücret görmeyen, belge görmeyen 42501; yarım kayıt yok",
      r.every((x) => kodu(x) === "42501" && x.ayni), r.map(yk).join(" | "));
    const id = await X.hzOk(yk1, K.dz);
    const k1 = await yarimsiz(X, () => X.kesinlestir(id, K.dz)), k2 = await yarimsiz(X, () => X.kesinlestir(id, K.onG));
    const k3 = await yarimsiz(X, () => X.reddet(id, K.dz)), k4 = await yarimsiz(X, () => X.iptal(id, K.on));
    ok("D-Y2 kesinleştirme / red onay + görüntüleme ister: duzelt'li kesinleştiremez / reddedemez, ücret görmeyen onaylayıcı kesinleştiremez; onaylayıcı hazırlayanın iptalini yapamaz (hepsi 42501, yarımsız)",
      [k1, k2, k3, k4].every((x) => kodu(x) === "42501" && x.ayni), [k1, k2, k3, k4].map(yk).join(" | "));
    const o1 = await X.onizle(id, K.dz), o2 = await X.onizle(id, K.onG), o3 = await X.onizle(id, K.hz);
    ok("D-Y3 önizleme: duzelt ya da onayla + ücret + belge — duzelt'li okur; ücret görmeyen onaylayıcı ve hakediş hazırlayıcı 42501", o1.ok && kodu(o2) === "42501" && kodu(o3) === "42501",
      `${kd(o1)} ${kd(o2)} ${kd(o3)}`);
    const k5 = await X.kesinlestir(id, K.on);
    ok("D-Y4 başkasının hazırladığını onaylayıcı kesinleştirir: hazirlayan_ayni false", k5.ok && k5.s.hazirlayan_ayni === false, kd(k5));
    const id2 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dzon);
    const k6 = await X.kesinlestir(id2, K.dzon);
    const d6 = await tek(X.c, "select olusturan::text o, onaylayan::text n from stk2_hakedis_duzeltme where id = $1", [id2]);
    ok("D-Y5 S-1: duzelt + onayla yetkilisi KENDİ hazırladığını kesinleştirebilir; sonuç hazirlayan_ayni true; olusturan = onaylayan (iz ayrı sütunlarda)",
      k6.ok && k6.s.hazirlayan_ayni === true && d6.o === subOf(K.dzon) && d6.n === subOf(K.dzon), kd(k6));
    // İptal (hazırlayan tarafı) ve red (onaylayıcı).
    const id3 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz);
    const i3 = await X.iptal(id3, K.dz2);
    const id4 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz);
    const r4 = await X.reddet(id4, K.on);
    ok("D-Y6 iptal hakedis.duzelt ile (başka duzelt yetkilisi de iptal edebilir — BENİM SEÇİMİM), red onaylayıcıyla; ikisi de yalnız belge durumunu değiştirir",
      i3.ok && i3.s.durum === "iptal" && r4.ok && r4.s.durum === "reddedildi", `${kd(i3)} ${kd(r4)}`);
    // Teslim türü: kesinleştirenin A3 geri alma yetkisi yoksa (on) düşer, yarımsız; onT geçer.
    const T2 = await X.kesinTeslim(2);
    const idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: T2.islem }, K.dz);
    const kt = await yarimsiz(X, () => X.kesinlestir(idT, K.on));
    ok("D-Y7 teslim geri alma düzeltmesini A3 geri alma yetkisi (stok.silme + uretim.teslim_al) olmayan onaylayıcı kesinleştiremez: 42501, hiçbir fiş / belge / istek kalmaz",
      kodu(kt) === "42501" && kt.ayni, yk(kt));
    const kt2 = await X.kesinlestir(idT, K.onT);
    ok("D-Y8 aynı belgeyi A3 yetkisi olan onaylayıcı kesinleştirir (teslim geri alındı)", kt2.ok && kt2.s.teslim_geri_alindi === true && (await X.islemIptal(T2.islem)) === true, kd(kt2));
    const T3 = await X.kesinTeslim(2);
    const t1 = await yarimsiz(X, () => X.talepAc(T3.islem, K.dz)), t2 = await yarimsiz(X, () => X.talepAc(T3.islem, K.on)), t3 = await X.talepAc(T3.islem, K.tl);
    ok("D-Y9 talep açma A3 geri alma yetkisiyle (stok.silme + uretim.teslim_al): duzelt'li ve A3 yetkisiz onaylayıcı 42501; talep yetkilisi açar",
      kodu(t1) === "42501" && t1.ayni && kodu(t2) === "42501" && t2.ayni && t3.ok, `${yk(t1)} ${yk(t2)} ${kd(t3)}`);
    const tr1 = await yarimsiz(X, () => X.talepRed(t3.s.talep_id, K.dz)), tr2 = await yarimsiz(X, () => X.talepRed(t3.s.talep_id, K.tl));
    ok("D-Y10 talep reddi onay yetkisiyle: duzelt'li ve talep açan 42501", kodu(tr1) === "42501" && tr1.ayni && kodu(tr2) === "42501" && tr2.ayni, `${yk(tr1)} ${yk(tr2)}`);
    // Kaldırılan yetki: hazırlayıcıdan duzelt alınır → hazırlayamaz.
    await X.c.query(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1 then jsonb_set(e, '{yetkiler,hakedis,duzelt}', 'false') else e end)
      from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [ID.dz2]);
    const kz = await yarimsiz(X, () => X.hazirla({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz2));
    ok("D-Y11 duzelt yetkisi kaldırılan kullanıcı artık hazırlayamaz (42501, yarımsız)", kodu(kz) === "42501" && kz.ayni, yk(kz));
    // Kesin hakediş listesi (236 §8.1; kullanıcı 14 Aralık): hazırlama yetkisi (duzelt + ücret + belge), onay GEREKMEZ, yalnız gerekli alanlar.
    const Tt = await X.tes(2); await X.taslak(Tt.kayit, 2);                     // kesinleşmemiş taslak — listede OLMAMALI
    const idT2 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz); // açık düzeltme taslağı
    const KL = (e, per = null) => oturumSql(X.c, e, "select * from stk2_hakedis_duzeltme_kaynaklari($1)", [per]);
    const ALAN = ["cari_tarih", "defter", "donem_bas", "donem_bit", "fis_no", "hakedis_id", "kesin_tutar", "net_satir_sayisi", "net_tutar", "personel_ad",
      "personel_id", "satir_sayisi", "taslak_duzeltme_sayisi"];
    const l1 = await yarimsiz(X, () => KL(K.dz));
    const bek = (await X.c.query(`select h.id, m.defter, m.stk_fis_id f, (select coalesce(sum(n.net_tutar), 0) from stk2_hakedis_satir s cross join lateral stk2_a4d_net(s.id) n
        where s.hakedis_id = h.id and s.durum = 'gecerli') nt, (select count(*) from stk2_hakedis_duzeltme_kalem k join stk2_hakedis_duzeltme d on d.id = k.duzeltme_id
        where k.kaynak_hakedis_id = h.id and d.durum = 'taslak')::int td
      from stk2_hakedis h join stk2_mali_fis m on m.id = h.mali_fis_id where h.durum = 'kesin' order by h.onay_zamani, h.id`)).rows;
    const tumH = (await X.c.query("select count(*)::int n, count(*) filter (where durum <> 'kesin')::int k from stk2_hakedis")).rows[0];
    const sat = (id) => l1.rows.find((x) => x.hakedis_id === id) || {};
    ok("D-Y13 kesin hakediş listesi (236 §8.1): yalnız hakedis.duzelt + ücret + belge yetkilisi okur, ONAY yetkisi gerekmez; yalnız KESİN hakedişler (taslak / kesin olmayan yok); alanlar yalnız kaynak seçimi için (kişi kimliği, iç mali fiş / cari satırı kimliği yok); yazma yok",
      l1.ok && l1.ayni && tumH.k > 0 && esit(l1.rows.map((x) => x.hakedis_id), bek.map((x) => x.id)) && esit(Object.keys(l1.rows[0] || {}).sort(), ALAN),
      `${kd(l1)} kesin ${l1.rows && l1.rows.length} / ${bek.length} (toplam ${tumH.n}, kesin olmayan ${tumH.k}) alanlar ${Object.keys((l1.rows || [])[0] || {}).join(",")}`);
    const tutar = l1.rows.every((x) => { const b = bek.find((y) => y.id === x.hakedis_id); return b && b.defter === x.defter && b.f === x.fis_no && Number(b.nt) === Number(x.net_tutar) && b.td === x.taslak_duzeltme_sayisi; });
    const h0 = sat(T.H[0].h), h2 = sat(T2.H[0].h);
    ok("D-Y14 liste değerleri sunucu net hesabıyla aynı: önceki kesin düzeltmeler düşülmüş net tutar, defter, fiş no, açık düzeltme taslağı sayısı; teslimi geri alınmış hakedişte net 0 / net satır 0",
      tutar && Number(h0.kesin_tutar) === 50 && Number(h0.net_tutar) < 50 && h0.taslak_duzeltme_sayisi >= 1 && Number(h2.net_tutar) === 0 && h2.net_satir_sayisi === 0,
      `H0 ${h0.kesin_tutar} → net ${h0.net_tutar} (net satır ${h0.net_satir_sayisi}, taslak ${h0.taslak_duzeltme_sayisi}) · teslimi geri alınan ${h2.kesin_tutar} → ${h2.net_tutar} / ${h2.net_satir_sayisi}`);
    const lp = await KL(K.dz, PER.fasonP), ly = await KL(K.dz, "yok-boyle-bir-cari");
    ok("D-Y15 çalışan süzgeci: verilen çalışanın kesin hakedişleri; bilinmeyen çalışan boş liste", lp.ok && lp.rows.length === l1.rows.filter((x) => x.personel_id === PER.fasonP).length && lp.rows.length > 0 && ly.ok && ly.rows.length === 0,
      `${lp.rows && lp.rows.length} / ${ly.rows && ly.rows.length}`);
    const ry = [];
    for (const e of [K.hz, K.on, K.onT, K.dzG, K.dzB, K.tl, K.dz2]) ry.push(await yarimsiz(X, () => KL(e)));
    ok("D-Y16 yetkisiz doğrudan çağrı 42501 ve satır dönmez: hakediş hazırlayıcı, onaylayıcı (duzelt yok), A3 yetkili onaylayıcı, ücret görmeyen / belge görmeyen duzelt'li, talep yetkilisi, duzelt yetkisi kaldırılan; yazma yok",
      ry.every((x) => kodu(x) === "42501" && x.ayni && !(x.rows && x.rows.length)), ry.map(yk).join(" | "));
    const ri = await X.iptal(idT2, K.dz); if (!ri.ok) throw new Error("iptal: " + kd(ri));
    await son(X, "D-Y12");
  } finally { await X.c.end(); }
}

// ════════════════ S — kaynak sınırı ════════════════
async function grupS() {
  yaz("\n── S — kaynak sınırı: net miktar, adım, fiyat yönü, net 0, yuvarlama, başka çalışan, taslak kaynak, biçim");
  const X = await kopyaH("ds");
  try {
    const T = await X.kesinTeslim(4);
    const s = T.H[0].satir;
    const h = (yuk) => yarimsiz(X, () => X.hazirla(yuk));
    const r1 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 5 }] });
    const r2 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 0.5 }] });
    const r3 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 0 }] });
    ok("D-S1 miktar eksi: net miktarı (4) aşan 5 → M2452; adım katı olmayan 0,5 → M2453; 0 → M2453; hepsi yarımsız",
      kodu(r1) === "M2452" && kodu(r2) === "M2453" && kodu(r3) === "M2453" && r1.ayni && r2.ayni && r3.ayni, [r1, r2, r3].map(yk).join(" | "));
    const f1 = await h({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 13 }] });
    const f2 = await h({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 12 }] });
    const f3 = await h({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 12.5 }] });
    const f4 = await h({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 12.499 }] });
    const f5 = await h({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 12.51234 }] });
    const f6 = await h({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: -1 }] });
    ok("D-S2 fiyat yönü: eksi türünde yüksek ücret, artı türünde düşük / aynı ücret, yuvarlamayla tutarı değişmeyen ücret (4 × 12,499 = 50,00), 4'ten çok ondalık, eksi ücret → M2453; yarımsız",
      [f1, f2, f3, f4, f5, f6].every((x) => kodu(x) === "M2453" && x.ayni), [f1, f2, f3, f4, f5, f6].map(yk).join(" | "));
    const b1 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1, fazla: 1 }] });
    const b2 = await h({ tur: "yanlis", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    const b3 = await h({ tur: "miktar_eksi", kalemler: [] });
    const b4 = await h({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    const b5 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: "1" }] });
    const b6 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }, { kaynak_satir_id: s, miktar: 1 }] });
    const b7 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }], tutar_fark: -12.5 });
    ok("D-S3 biçim: kalemde tanınmayan alan / türe uymayan alan / metin miktar M2420; tanınmayan tür M2453; boş kalem M2420; aynı satır iki kez M2453; yükte tutar M2420 (tutar istemciden gelmez); yarımsız",
      esit([b1, b2, b3, b4, b5, b6, b7].map(kodu), ["M2420", "M2453", "M2420", "M2420", "M2420", "M2453", "M2420"]) && [b1, b2, b3, b4, b5, b6, b7].every((x) => x.ayni),
      [b1, b2, b3, b4, b5, b6, b7].map(yk).join(" | "));
    // Taslak hakediş satırı kaynak olamaz; kesin olmayan teslim için teslim türü M2454.
    const T2 = await X.tes(2); const tsl = await X.taslak(T2.kayit, 2);
    const k1 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: tsl.satir, miktar: 1 }] });
    const k2 = await h({ tur: "teslim_geri_alma", islem_id: T2.islem });
    const k3 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: "hks-yok", miktar: 1 }] });
    ok("D-S4 taslak hakediş satırı / olmayan satır kaynak olamaz (M2450); kesin payı olmayan teslim için teslim düzeltmesi M2454 (olağan geri alma kullanılır); yarımsız",
      kodu(k1) === "M2450" && kodu(k2) === "M2454" && kodu(k3) === "M2450" && k1.ayni && k2.ayni && k3.ayni, [k1, k2, k3].map(yk).join(" | "));
    // Başka çalışan: fasonT'nin kesin satırı + fasonP satırı tek belgede → M2459.
    const TT = await X.kesinTeslim(2, [2], { per: PER.fasonT });
    const p1 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }, { kaynak_satir_id: TT.H[0].satir, miktar: 1 }] });
    ok("D-S5 bir düzeltme belgesi tek çalışan içindir: iki çalışanın satırı → M2459, yarımsız", kodu(p1) === "M2459" && p1.ayni, yk(p1));
    // Net 0 olan satıra fiyat farkı ve miktar eksi.
    const idA = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 4 }] });
    const ka = await X.kesinlestir(idA);
    const n0 = await h({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 20 }] });
    const n1 = await h({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    ok("D-S6 net miktarı kesin düzeltmeyle 0'a inmiş satıra fiyat farkı (yeni iş miktarı yaratılmaz) ve yeni miktar eksi M2452; yarımsız",
      ka.ok && kodu(n0) === "M2452" && kodu(n1) === "M2452" && n0.ayni && n1.ayni, `${kd(ka)} | ${yk(n0)} | ${yk(n1)}`);
    await son(X, "D-S7");
  } finally { await X.c.end(); }
}

// ════════════════ D — çift düzeltme / önceki düzeltmeler ════════════════
async function grupD() {
  yaz("\n── D — aynı satıra iki taslak, net hesapta önceki kesin düzeltmeler, aynı bedel iki kez ters yazılmaz");
  const X = await kopyaH("dd");
  try {
    let T = await X.kesinTeslim(4);
    let s = T.H[0].satir;
    const a = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 3 }] });
    const b = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 3 }] }, K.dz2);
    const ka = await X.kesinlestir(a);
    const ob = await X.onizle(b);
    const kb = await yarimsiz(X, () => X.kesinlestir(b));
    ok("D-D1 aynı satıra iki taslak (3 + 3 > 4): ilki kesinleşir; ikincinin önizlemesi engel M2451 gösterir, kesinleştirme M2451 + yarımsız; net 1 adet / 12,5",
      ka.ok && ob.ok && ob.s.kesinlestirilebilir === false && ob.s.engeller[0].kod === "M2451" && kodu(kb) === "M2451" && kb.ayni && esit(await X.net(s), { m: "1", t: "12.5", u: "12.5" }),
      `${kd(ka)} | ${JSON.stringify(ob.s && ob.s.engeller).slice(0, 160)} | ${yk(kb)}`);
    // Bayat taslak: önce kesinleşen DÜZELTMEDEN sonra miktarı hâlâ sığan ama tutar değişen taslak (fiyat sonrası) → M2451 (hesap değişti).
    T = await X.kesinTeslim(4); s = T.H[0].satir;
    const m1 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    const f1 = await X.hzOk({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 10 }] });
    const kf = await X.kesinlestir(f1);
    const km = await yarimsiz(X, () => X.kesinlestir(m1));
    ok("D-D2 fiyat düzeltmesi kesinleşince aynı satırdaki eski miktar taslağı bayat (12,5 ile hesaplanmıştı) → M2451, yarımsız", kf.ok && kodu(km) === "M2451" && km.ayni, `${kd(kf)} | ${yk(km)}`);
    // Yeniden hazırlanan miktar düzeltmesi GEÇERLİ ücretle (10) hesaplanır.
    const m2 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    const o2 = await X.onizle(m2);
    const km2 = await X.kesinlestir(m2);
    ok("D-D3 fiyat sonrası miktar eksi geçerli ücretle: 4 × 12,5 = 50 → fiyat 10 (−10) → 1 adet eksi −10 (12,5 değil); net 3 adet / 30",
      o2.ok && N(o2.s.kalemler[0].tutar_fark) === -10 && N(o2.s.kalemler[0].birim_ucret_once) === 10 && km2.ok && esit(await X.net(s), { m: "3", t: "30", u: "10" }),
      `${JSON.stringify(o2.s && o2.s.kalemler[0]).slice(0, 200)} ${kd(km2)}`);
    // Artı fiyat sonrası ikinci artı: geçerli ücret karşılaştırılır.
    const fa = await X.hzOk({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 15 }] });
    const kfa = await X.kesinlestir(fa);
    const fa2 = await yarimsiz(X, () => X.hazirla({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 14 }] }));
    ok("D-D4 artı fiyat (10 → 15, 3 adet: +15) kesinleşir; ardından 14'e 'artı' geçerli ücretten düşük → M2453; net 3 / 45 / 15",
      kfa.ok && kodu(fa2) === "M2453" && fa2.ayni && esit(await X.net(s), { m: "3", t: "45", u: "15" }), `${kd(kfa)} | ${yk(fa2)}`);
    // Önceki düzeltmeler sayılır → teslim düzeltmesi yalnız kalan neti ters yazar; Σ = kaynak tutarı (aynı bedel iki kez ters yazılmaz).
    const tg = await X.hzOk({ tur: "teslim_geri_alma", islem_id: T.islem });
    const otg = await X.onizle(tg);
    const ktg = await X.kesinlestir(tg, K.onT);
    const top = await tek(X.c, `select trim_scale(sum(k.tutar_fark))::text f, trim_scale(sum(k.miktar))::text m from stk2_hakedis_duzeltme_kalem k
      join stk2_hakedis_duzeltme d on d.id = k.duzeltme_id where d.durum = 'kesin' and k.kaynak_satir_id = $1`, [s]);
    const mtop = await deger(X.c, `select trim_scale(sum(case m.yon when 'Borç' then -m.tutar else m.tutar end))::text from stk2_mali_duzeltme_fis m
      join stk2_hakedis_duzeltme d on d.id = m.duzeltme_id where m.kaynak_hakedis_id = $1`, [T.H[0].h]);
    ok("D-D5 teslim düzeltmesi önceki 3 kesin düzeltmeden sonra YALNIZ kalan neti ters yazar (3 adet, −45); satırın kesin düzeltme toplamı −50 / 4 adet = kaynak tutarı / miktarı; mali düzeltme fişleri toplamı −50; net 0",
      otg.ok && N(otg.s.kalemler[0].miktar) === 3 && N(otg.s.kalemler[0].tutar_fark) === -45 && ktg.ok && top.f === "-50" && top.m === "4" && mtop === "-50" && esit(await X.net(s), { m: "0", t: "0", u: "15" }),
      `${JSON.stringify(otg.s && otg.s.kalemler[0]).slice(0, 160)} ${kd(ktg)} top ${JSON.stringify(top)} mali ${mtop}`);
    const tg2 = await yarimsiz(X, () => X.hazirla({ tur: "teslim_geri_alma", islem_id: T.islem }));
    const tg3 = await yarimsiz(X, () => X.hazirla({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 20 }] }));
    ok("D-D6 geri alınmış teslim için ikinci teslim düzeltmesi M2454; net 0 satıra fiyat M2452 — aynı bedel iki kez ters yazılamaz; yarımsız",
      kodu(tg2) === "M2454" && kodu(tg3) === "M2452" && tg2.ayni && tg3.ayni, `${yk(tg2)} | ${yk(tg3)}`);
    // Aynı belgenin ikinci kesinleştirmesi (farklı istek) M2450.
    const t2 = await yarimsiz(X, () => X.kesinlestir(tg));
    ok("D-D7 kesin belge ikinci kez (farklı istek) kesinleştirilemez: M2450, yarımsız", kodu(t2) === "M2450" && t2.ayni, yk(t2));
    await son(X, "D-D8");
  } finally { await X.c.end(); }
}

// ════════════════ B — cari bakiyesi: yön, kapsam, "hesaplanamıyor" (14 Aralık netleştirmesi) ════════════════
// Bakiye = Σ Borç − Σ Alacak (istemcinin cariBakiyeleri kuralı). > 0 → "çalışandan alacak", < 0 → "çalışana borç". Hakediş onayı Alacak,
// çalışana ödeme Borç, eksi düzeltme Borç, artı fiyat farkı Alacak yazar. Her ölçümde sunucu bakışı istemci kuralıyla (kaynak koddan) aynı.
async function grupB() {
  yaz("\n── B — cari bakiyesi: yön (sayısal örnek), defter / para birimi kapsamı, «hesaplanamıyor» (düzeltmeyi etkilemez)");
  const X = await kopyaH("db");
  const bak = (o, i = 0) => o && o.s && o.s.cari[i] && o.s.cari[i].bakiye;
  const tryI = async (bakis) => { const b = await X.istemci(bakis); return Object.keys(b).every((k) => k === "TRY") ? String(b.TRY || 0) : JSON.stringify(b); };
  try {
    const b0 = await X.bakiye();
    // B1 — başlangıç borcu (biz çalışana borçluyuz) + hakediş + kısmi ödeme + eksi düzeltme: bakiye eksi kalır → "çalışana borç".
    await X.cariSatir({ yon: "Alacak", tutar: 100, aciklama: "sınama açılış: çalışana borç" }); // −100
    const T = await X.kesinTeslim(4); // hakediş 4 × 12,5 = 50 Alacak → −150
    const bH = await X.bakiye();
    await X.odeme(120); // ödeme Borç 120 → −30
    const bO = await X.bakiye();
    const id1 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 2 }] }); // −25 → Borç 25
    const o1 = await X.onizle(id1);
    const b1 = bak(o1);
    const k1 = await X.kesinlestir(id1);
    const [m1] = await X.mdf(id1);
    const bS = await X.bakiye(), iS = await tryI("Genel");
    ok("D-B1 yön, örnek 1: açılış çalışana borç 100 (Alacak) → hakediş 50 (Alacak) −150 → ödeme 120 (Borç) −30 → eksi düzeltme 25 (Borç) −5: önizleme ve kayıt «önce −30 / sonra −5», metin «Cari bakiyeye göre çalışana borç: 5 TRY»; kesinleşince sunucu bakiyesi −5 = istemci kuralı −5",
      b0 === "0" && bH === "-150" && bO === "-30" && o1.ok && b1 && b1.length === 1 && b1[0].durum === "hesaplandi" && N(b1[0].once) === -30 && N(b1[0].sonra) === -5
      && b1[0].bakiye_metni === "Cari bakiyeye göre çalışana borç: 5 TRY" && o1.s.cari[0].yon === "Borç" && N(o1.s.cari[0].tutar_fark) === -25
      && k1.ok && m1.yon === "Borç" && N(m1.tutar) === 25 && N(m1.bakiye[0].once) === -30 && N(m1.bakiye[0].sonra) === -5 && bS === "-5" && iS === "-5",
      `${b0} → ${bH} → ${bO} → ${bS} (istemci ${iS}) · ${JSON.stringify(b1)}`);
    // B2 — çalışan bize borçlu hâle geçer (avans) + eksi düzeltme: bakiye artı büyür → "çalışandan alacak".
    await X.cariSatir({ yon: "Borç", tutar: 40, aciklama: "sınama avans" }); // −5 + 40 = 35
    const id2 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }); // −12,5 → Borç
    const o2 = await X.onizle(id2); const b2 = bak(o2);
    const k2 = await X.kesinlestir(id2);
    const bS2 = await X.bakiye(), iS2 = await tryI("Genel");
    ok("D-B2 yön, örnek 2: avans 40 (Borç) −5 → +35 (çalışan bize borçlu) → eksi düzeltme 12,5 (Borç) +47,5: metin «Cari bakiyeye göre çalışandan alacak: 47.5 TRY»; kesinleşince sunucu = istemci = 47,5",
      o2.ok && N(b2[0].once) === 35 && N(b2[0].sonra) === 47.5 && b2[0].bakiye_metni === "Cari bakiyeye göre çalışandan alacak: 47.5 TRY" && k2.ok && bS2 === "47.5" && iS2 === "47.5",
      `${JSON.stringify(b2)} · ${bS2} (istemci ${iS2})`);
    // B3 — kapsam (Genel bakışı): Resmi satırı girmez, iptal satırı girmez, Muhasebe satırı asıl tutarıyla girer. Resmi bakışı: Muhasebe
    // satırı resmiTutar / resmiPB ile, Genel satırı girmez.
    await X.cariSatir({ yon: "Borç", tutar: 1000, defter: "Resmi", aciklama: "sınama yalnız Resmi" });
    await X.cariSatir({ yon: "Borç", tutar: 500, iptal: true, aciklama: "sınama iptal satırı" });
    await X.cariSatir({ yon: "Alacak", tutar: 10, defter: "Muhasebe", ek: { resmiTutar: 7, resmiPB: "TRY" }, aciklama: "sınama Muhasebe" });
    const g3 = await X.bakiye("Genel"), r3 = await X.bakiye("Resmi"), gI3 = await tryI("Genel"), rI3 = await tryI("Resmi");
    ok("D-B3 kapsam: Genel bakışı = Genel + Muhasebe (asıl tutar), Resmi ve iptal satırı girmez (47,5 − 10 = 37,5); Resmi bakışı = Resmi + Muhasebe (resmiTutar 7) = 1000 − 7 = 993; ikisi de istemci kuralıyla aynı",
      g3 === "37.5" && r3 === "993" && gI3 === g3 && rI3 === r3, `Genel ${g3} (istemci ${gI3}) · Resmi ${r3} (istemci ${rI3})`);
    // B4 — Resmi kaynak defter: önizleme yalnız Resmi bakışını, Resmi kuralıyla gösterir.
    const TR = await X.kesinTeslim(2, [2], { defter: "Resmi" }); // Resmi hakediş 25 Alacak → Resmi 968
    const id4 = await X.hzOk({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: TR.H[0].satir, yeni_birim_ucret: 10 }] }); // −5 Borç
    const o4 = await X.onizle(id4); const b4 = bak(o4);
    const k4 = await X.kesinlestir(id4);
    const [m4] = await X.mdf(id4);
    ok("D-B4 Resmi kaynak defter: tek bakış (Resmi), önce 968 = istemci Resmi kuralı, sonra 973 (eksi 5 Borç); Genel bakışı değişmez (37,5)",
      o4.ok && b4.length === 1 && b4[0].bakis === "Resmi" && N(b4[0].once) === 968 && N(b4[0].sonra) === 973 && k4.ok && m4.defter === "Resmi"
      && (await X.bakiye("Resmi")) === "973" && (await tryI("Resmi")) === "973" && (await X.bakiye("Genel")) === "37.5",
      `${JSON.stringify(b4)} · ${kd(k4)}`);
    // B5 — TRY dışı bakiye: Genel bakışında USD satırı → "hesaplanamıyor"; TRY ile toplanmaz, sayı gösterilmez. Düzeltmenin kendisi
    // (tutar, yön, defter, net hesap, kesinleşme) etkilenmez. Resmi bakışı (USD yok) hesaplanır.
    await X.cariSatir({ yon: "Alacak", tutar: 100, pb: "USD", aciklama: "sınama döviz" });
    const id5 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }); // −12,5 Borç
    const o5 = await X.onizle(id5); const b5 = bak(o5);
    const net5a = await X.net(T.H[0].satir);
    const k5 = await X.kesinlestir(id5);
    const [m5] = await X.mdf(id5);
    const net5b = await X.net(T.H[0].satir);
    const i5 = await X.istemci("Genel");
    ok("D-B5 TRY dışı bakiye (Genel bakışında USD −100): bakış «hesaplanamiyor», önce / sonra YOK, metin «Bu kapsamda bakiye hesaplanamıyor: … TRY dışı bakiyesi var (USD) …»; TRY ile toplanmaz (istemci de TRY ve USD'yi ayrı gösterir: TRY 50 · USD −100); Resmi bakışı hesaplanır (973)",
      o5.ok && b5.length === 1 && b5[0].durum === "hesaplanamiyor" && !("once" in b5[0]) && !("sonra" in b5[0])
      && /^Bu kapsamda bakiye hesaplanamıyor: .*TRY dışı bakiyesi var \(USD\)/.test(b5[0].bakiye_metni) && !/\d/.test(b5[0].bakiye_metni)
      && (await X.bakiye("Genel")) === "hesaplanamiyor" && (await X.bakiye("Resmi")) === "973" && N(i5.TRY) === 50 && N(i5.USD) === -100,
      `${JSON.stringify(b5)} · istemci ${JSON.stringify(i5)}`);
    ok("D-B6 bakiye hesaplanamasa da düzeltme AYNI: kesinleşir, fiş Borç 12,5 Genel, kaynak satır net 1 → 0 adet / 12,5 → 0; kayıtlı bakış «hesaplanamiyor»; önizleme notu «bakiyeden bağımsız»",
      k5.ok && m5.yon === "Borç" && N(m5.tutar) === 12.5 && m5.defter === "Genel" && m5.bakiye.length === 1 && m5.bakiye[0].durum === "hesaplanamiyor"
      && esit(net5a, { m: "1", t: "12.5", u: "12.5" }) && N(net5b.m) === 0 && N(net5b.t) === 0
      && /bakiyeden bağımsızdır/.test(o5.s.bakiye_notu), `${kd(k5)} ${JSON.stringify(m5 && m5.bakiye)} net ${JSON.stringify(net5a)} → ${JSON.stringify(net5b)}`);
    // B7 — döviz bakiyesi sıfırlanınca (USD +100) yeniden hesaplanır: istemci sıfır para birimini düşürür, sunucu da.
    await X.cariSatir({ yon: "Borç", tutar: 100, pb: "USD", aciklama: "sınama döviz kapama" });
    const g7 = await X.bakiye("Genel"), gI7 = await tryI("Genel");
    ok("D-B7 USD bakiyesi sıfırlanınca Genel bakışı yeniden hesaplanır: 37,5 + 12,5 = 50 = istemci kuralı (sıfır para birimi düşer)", g7 === "50" && gI7 === "50", `${g7} (istemci ${gI7})`);
    // B8 — Muhasebe kaynak defter: düzeltme iki deftere de girer → iki bakış (Genel, Resmi), her biri kendi kuralıyla.
    const TM = await X.kesinTeslim(2, [2], { defter: "Muhasebe" }); // Muhasebe hakediş 25 Alacak → Genel 25, Resmi 948
    const id8 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: TM.H[0].satir, miktar: 1 }] }); // −12,5 Borç
    const o8 = await X.onizle(id8); const b8 = bak(o8);
    const k8 = await X.kesinlestir(id8);
    const [m8] = await X.mdf(id8);
    ok("D-B8 Muhasebe kaynak defter: iki bakış — Genel önce 25 / sonra 37,5, Resmi önce 948 / sonra 960,5 (her biri istemci kuralıyla); fiş Muhasebe defterinde; kayıtta iki bakış",
      o8.ok && b8.length === 2 && b8[0].bakis === "Genel" && N(b8[0].once) === 25 && N(b8[0].sonra) === 37.5 && b8[1].bakis === "Resmi" && N(b8[1].once) === 948 && N(b8[1].sonra) === 960.5
      && k8.ok && m8.defter === "Muhasebe" && m8.car.defter === "Muhasebe" && m8.bakiye.length === 2
      && (await tryI("Genel")) === "37.5" && (await tryI("Resmi")) === "960.5" && (await X.bakiye("Genel")) === "37.5" && (await X.bakiye("Resmi")) === "960.5",
      `${JSON.stringify(b8)} · ${kd(k8)}`);
    // B9 — Resmi tutarı sayı değilse (metin) Resmi bakışı hesaplanamıyor; Genel bakışı asıl tutarla hesaplanır. İstemci bunu metin olarak
    // toplardı (anlamsız sonuç) — sunucu sonuç üretmez.
    await X.cariSatir({ yon: "Alacak", tutar: 4, defter: "Muhasebe", ek: { resmiTutar: "3", resmiPB: "TRY" }, aciklama: "sınama bozuk Resmi tutar" });
    const r9 = await X.bakiyeJ("Resmi"), g9 = await X.bakiye("Genel");
    ok("D-B9 Resmi tutarı metin olan Muhasebe kaydı: Resmi bakışı «hesaplanamiyor» (Resmi tutarı okunamıyor), Genel bakışı asıl tutarla 37,5 − 4 = 33,5",
      r9.durum === "hesaplanamiyor" && /Resmi tutarı sayı olarak okunamayan/.test(r9.neden) && !("once" in r9) && g9 === "33.5" && (await tryI("Genel")) === "33.5",
      `${JSON.stringify(r9)} · Genel ${g9}`);
    await son(X, "D-B10");
  } finally { await X.c.end(); }
}

// ════════════════ M — mali (S-3, S-4, S-5) + hata enjeksiyonu ════════════════
async function grupM() {
  yaz("\n── M — S-3 kaynak defter / kendi tarihi / kaynak değişmez; S-4 bakiye metni; S-5 miktar düzeltmesi hakediş hakkı açmaz; hata enjeksiyonu");
  const X = await kopyaH("dm");
  try {
    const T = await X.kesinTeslim(4);
    const s = T.H[0].satir;
    await X.odeme(50); // hakediş 50 TL (Alacak) tamamen ödenmiş: bakiye 0
    const b0 = await X.bakiye();
    const kh0 = await X.kaynakHam(T.H[0].h);
    const id = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 2 }] });
    const o = await X.onizle(id);
    const oj = JSON.stringify(o.s || {});
    const cari = o.s && o.s.cari[0] && o.s.cari[0].bakiye.length === 1 && { yon: o.s.cari[0].yon, ...o.s.cari[0].bakiye[0] };
    ok("D-M1 S-4 önizleme: ödeme önceden yapılmış (bakiye 0) → eksi 25: yön Borç, bakiye önce 0 / sonra 25, metin «Cari bakiyeye göre çalışandan alacak: 25 TRY»; «fazla ödeme» / «ödendi» / «ödenmiş» geçmez; ödeme notu bakiye esaslı",
      b0 === "0" && o.ok && cari && cari.yon === "Borç" && cari.bakis === "Genel" && cari.durum === "hesaplandi" && N(cari.once) === 0 && N(cari.sonra) === 25 && cari.bakiye_metni === "Cari bakiyeye göre çalışandan alacak: 25 TRY"
      && !/fazla ödeme|ödendi|ödenmiş/i.test(oj) && /eşleştirmesi yoktur/.test(o.s.odeme_notu) && o.s.kdv_durumu === "hesaplanmadi" && o.s.odeme_sekli === null,
      `bakiye ${b0} ${JSON.stringify(cari)}`);
    const a = X.oz();
    const k = await X.kesinlestir(id);
    const b = X.oz();
    const fark = O.farklar(a, b);
    const izinsiz = fark.filter((t) => !IZIN_YAZMA.includes(t) && !/^(fis_no|fis_sayac|sayac|degisiklik|islem_gunlugu|audit)$/.test(t));
    ok("D-M2 kesinleştirme yalnız düzeltme belgesi / kalem / mali düzeltme fişi / istek / İŞ fişi / cari satırı (+ fiş no sayacı, değişiklik izi) yazar; hakediş, hakediş satırı, mali fiş, işçilik kaydı, üretim, stok, kasa DEĞİŞMEZ",
      k.ok && !izinsiz.length && ["stk2_hakedis_duzeltme", "stk2_mali_duzeltme_fis", "stk_fis", "car_hareket"].every((t) => fark.includes(t)), `${kd(k)} değişen: ${fark.join(",")}`);
    const kh1 = await X.kaynakHam(T.H[0].h);
    ok("D-M3 S-3 kaynak hakediş başlığı, satırları, kaynak mali fiş ve satırları, kaynak İŞ fişi ve kaynak cari satırı BAYT BAYT aynı", esit(kh0, kh1),
      esit(kh0, kh1) ? "" : JSON.stringify(kh1).slice(0, 200));
    const [m] = await X.mdf(id);
    const kayM = kh0.m;
    ok("D-M4 S-3 mali düzeltme fişi: kaynak hakedişe / kaynak mali fişe bağlı; defter = kaynak defteri; yön Borç; tutar 25; cari tarihi = kesinleştirme günü (kendi onay tarihi); İŞ fişi kaynak 'hakedis_duzeltme', tür İşçilik, KDV yok; cari satırı tek, ödeme şekli yok, kasa yok; olay anahtarı; bakiye 0 → 25",
      m && m.kaynak_hakedis_id === T.H[0].h && m.kaynak_mali_fis_id === kayM.id && m.defter === kayM.defter && m.yon === "Borç" && N(m.tutar) === 25
      && m.fis.defter === kayM.defter && m.fis.kaynak === "hakedis_duzeltme" && m.fis.tur === "İşçilik" && m.fis.kdv === null && N(m.fis.tutar) === 25 && m.fis.istek === `hakedis-duzeltme:${id}:${T.H[0].h}`
      && m.car_n === 1 && m.kas_n === 0 && m.car.yon === "Borç" && m.car.odeme_sekli === null && m.car.defter === kayM.defter && m.car.tarih === X.bugun
      && m.car.ek.duzeltmeId === id && m.car.ek.kaynakHakedisId === T.H[0].h && m.car.ek.kdvDurumu === "hesaplanmadi"
      && m.bakiye.length === 1 && N(m.bakiye[0].once) === 0 && N(m.bakiye[0].sonra) === 25 && (await X.bakiye()) === "25",
      m ? JSON.stringify({ d: m.defter, y: m.yon, t: m.tutar, f: m.fis.kaynak, c: m.car.tarih, b: m.bakiye }) : "fiş yok");
    // S-5: miktar eksi iş miktarını yeniden hakedişe AÇMAZ: kayıt yeni taslağa eklenemez; dilim 2 aday listesinde kalan yok.
    const h2 = await X.ac();
    const e2 = await yarimsiz(X, () => X.ekle(h2, T.kayit, 1));
    const aday = await oturumSql(X.c, K.hz, "select trim_scale(bekleyen)::text b, alinabilir from stk2_hakedis_adaylari($1, $2, $3) where kayit_id = $4", [PER.fasonP, X.bugun, X.bugun, T.kayit]);
    ok("D-M5 S-5 yalnız mali eksi düzeltme (2 adet düşüldü) iş miktarını hakedişe yeniden AÇMAZ: kayıt yeni taslağa eklenemez (dilim 2 kuralı), aday listesinde bekleyen 0 / alınamaz; net 2 adet",
      !e2.ok && e2.ayni && esit(await X.net(s), { m: "2", t: "25", u: "12.5" }) && aday.ok && (!aday.rows.length || (aday.rows[0].b === "0" && aday.rows[0].alinabilir === false)), `${yk(e2)} aday ${aday.ok ? JSON.stringify(aday.rows) : kisa(aday.ileti, 80)}`);
    // Artı fiyat farkı: Alacak, miktar değişmez, yeni hak yaratmaz; bakiye metni ters dönerse "çalışana borç".
    const fa = await X.hzOk({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 20 }] });
    const ofa = await X.onizle(fa);
    const kfa = await X.kesinlestir(fa);
    const [mfa] = await X.mdf(fa);
    ok("D-M6 S-2 artı fiyat farkı (2 adet 12,5 → 20: +15) kaynak satıra bağlı, gerekçeli; yön Alacak; miktar 0 (yeni iş miktarı yok); bakiye 25 → 10, metin «çalışandan alacak: 10»; net 2 / 40",
      ofa.ok && N(ofa.s.kalemler[0].miktar) === 0 && N(ofa.s.kalemler[0].tutar_fark) === 15 && ofa.s.cari[0].bakiye[0].bakiye_metni === "Cari bakiyeye göre çalışandan alacak: 10 TRY"
      && kfa.ok && mfa.yon === "Alacak" && N(mfa.tutar) === 15 && N(mfa.bakiye[0].once) === 25 && N(mfa.bakiye[0].sonra) === 10 && esit(await X.net(s), { m: "2", t: "40", u: "20" })
      && (await deger(X.c, "select gerekce from stk2_hakedis_duzeltme where id = $1", [fa])) === "yanlış hesap", `${kd(kfa)} ${JSON.stringify(ofa.s && ofa.s.cari)}`);
    const fa2 = await X.hzOk({ tur: "fiyat_arti", kalemler: [{ kaynak_satir_id: s, yeni_birim_ucret: 30 }] });
    const ofa2 = await X.onizle(fa2);
    ok("D-M7 artı fark bakiyeyi pozitiften negatife geçirirse (10 → 10 − 20 = −10; biz çalışana borçlu olduk) metin «Cari bakiyeye göre çalışana borç: 10 TRY» (S-4; kesin fazla ödeme hükmü yok)", ofa2.ok && ofa2.s.cari[0].bakiye[0].bakiye_metni === "Cari bakiyeye göre çalışana borç: 10 TRY",
      JSON.stringify(ofa2.s && ofa2.s.cari));
    await X.iptal(fa2);
    // Resmi defterli kaynak: düzeltme Resmi defterine.
    const TR = await X.kesinTeslim(2, [2], { defter: "Resmi" });
    const idR = await X.hzOk({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: TR.H[0].satir, yeni_birim_ucret: 10 }] });
    await defterAyari(X.c, "Genel"); // ayar Genel olsa da kaynak defteri esas
    const kR = await X.kesinlestir(idR);
    const [mR] = await X.mdf(idR);
    ok("D-M8 S-3 Resmi defterle onaylanmış kaynak: düzeltme fişi / cari satırı Resmi (ayar Genel olsa da); bakiye Resmi kapsamında", kR.ok && mR.defter === "Resmi" && mR.fis.defter === "Resmi" && mR.car.defter === "Resmi",
      `${kd(kR)} ${mR && mR.defter}`);
    // Hata enjeksiyonu: her yazma adımı düşerse bütün tablolar aynı; sonra hatasız geçer.
    const idH = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s, miktar: 1 }] });
    const ADIM = [["stk2_hakedis_duzeltme", "update"], ["stk_fis", "insert"], ["car_hareket", "insert"], ["stk2_mali_duzeltme_fis", "insert"], ["stk2_hakedis_istek", "insert or update"]];
    const enj = [];
    for (const [t, olay] of ADIM) {
      await X.hata(t, olay);
      const rr = await yarimsiz(X, () => X.kesinlestir(idH));
      await X.hataKaldir(t);
      enj.push({ t, kod: kodu(rr), ayni: rr.ayni, fark: rr.fark });
    }
    const sonra = await X.kesinlestir(idH);
    ok("D-M9 hata enjeksiyonu (belge durumu, İŞ fişi, cari satırı, mali düzeltme fişi, istek defteri): her biri M2999 ile düşer, BÜTÜN tablolar aynı; hatasız tekrar geçer",
      enj.every((x) => x.kod === "M2999" && x.ayni) && sonra.ok, `${enj.map((x) => `${x.t}:${x.kod}${x.ayni ? "" : "≠" + x.fark.join("+")}`).join(" ")} | ${kd(sonra)}`);
    // Görülen içerik: bakiye değişirse (araya ödeme) bayat.
    const idG = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: TR.H[0].satir, miktar: 1 }] });
    const yG = await X.kYuk(idG);
    await X.odeme(5, "Resmi");
    const kG = await yarimsiz(X, () => fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", yG));
    const kG2 = await yarimsiz(X, () => fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", { ...yG, istek: ist("hkzk"), gorulen: { ...yG.gorulen, toplam: 0 } }));
    const kG3 = await yarimsiz(X, () => fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", { ...yG, istek: ist("hkzk"), surum: 2 }));
    ok("D-M10 görülen içerik bayatsa (araya ödeme girip bakiye değişti / toplam farklı) M2451; sürüm farklı M2451; yarımsız", kodu(kG) === "M2451" && kodu(kG2) === "M2451" && kodu(kG3) === "M2451"
      && kG.ayni && kG2.ayni && kG3.ayni, [kG, kG2, kG3].map(yk).join(" | "));
    await son(X, "D-M11");
  } finally { await X.c.end(); }
}

// ════════════════ G — teslim geri alma grubu (S-6) ════════════════
async function grupG() {
  yaz("\n── G — S-6: bir teslim birden çok kesin hakedişe bölünmüşse tek belge, tek işlem; biri düşerse hiçbir şey; önceki düzeltmeler sayılır");
  const X = await kopyaH("dg");
  try {
    // 6 adet: H1 2 kesin (Genel), H2 2 kesin (Resmi), H3 2 taslak; açık talep.
    const t = await X.tes(6);
    const H1 = await X.kesin(t.kayit, 2), H2 = await X.kesin(t.kayit, 2, { defter: "Resmi" });
    const H3 = await X.taslak(t.kayit, 2);
    const ta = await X.talepAc(t.islem);
    const g0 = await yarimsiz(X, () => X.c.query("select 1").then(() => F_.geri(X.c, GERI(t.islem))));
    ok("D-G1 düzeltmesiz A3 geri alma kesin paylı teslimde M2437 (ileti düzeltme yolunu anar); yarımsız", kodu(g0) === "M2437" && /Düzeltme belgesi/.test(g0.ileti) && g0.ayni, yk(g0));
    const id = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const o = await X.onizle(id, K.onT);
    ok("D-G2 teslim düzeltmesi hazırlanınca kalemler İKİ kesin hakedişin payı (taslak pay kalem değil), defter başına iki satır; açık talep görünür; A3 notu malzemenin ustaya döndüğünü söyler",
      o.ok && o.s.kalemler.length === 2 && esit(o.s.kalemler.map((x) => x.kaynak_hakedis_id).sort(), [H1.h, H2.h].sort()) && o.s.cari.length === 2
      && esit(o.s.acik_talepler, [ta.s.talep_id]) && /ustanın hesabına döner/.test(o.s.teslim_geri_alma.not), JSON.stringify(o.s && o.s.cari));
    // A3 adımı düşerse (enjeksiyon: işlem güncellemesi) hiçbir şey kalmaz; talep açık kalır.
    await X.hata("stk2_uretim_islem", "update");
    const kh = await yarimsiz(X, () => X.kesinlestir(id, K.onT));
    await X.hataKaldir("stk2_uretim_islem");
    await X.hata("stk2_hakedis_satir", "update");
    const kh2 = await yarimsiz(X, () => X.kesinlestir(id, K.onT));
    await X.hataKaldir("stk2_hakedis_satir");
    await X.hata("stk2_hakedis_duzeltme_talep", "update");
    const kh3 = await yarimsiz(X, () => X.kesinlestir(id, K.onT));
    await X.hataKaldir("stk2_hakedis_duzeltme_talep");
    ok("D-G3 grup içinde A3 geri alması / taslak payın düşmesi / talebin karşılanması düşerse: M2999, BÜTÜN tablolar aynı (iki fiş de yok), talep açık",
      [kh, kh2, kh3].every((x) => kodu(x) === "M2999" && x.ayni) && (await X.talep(ta.s.talep_id)).durum === "acik", [kh, kh2, kh3].map(yk).join(" | "));
    const ac = X.oz();
    const k = await X.kesinlestir(id, K.onT);
    const fark = O.farklar(ac, X.oz());
    const ms = await X.mdf(id);
    const tl = await X.talep(ta.s.talep_id);
    const s3 = await tek(X.c, "select durum from stk2_hakedis_satir where id = $1", [H3.satir]);
    const s1 = await tek(X.c, "select durum from stk2_hakedis_satir where id = $1", [H1.satir]);
    ok("D-G4 tek kesinleştirme: iki mali düzeltme fişi (Genel −25, Resmi −25, Borç), A3 geri alma (işlem + kayıt iptal), taslak pay düştü (taslak değişti), kesin satırlar geçerli ve değişmedi, talep karşılandı (karsilanan_talep 1)",
      k.ok && k.s.teslim_geri_alindi && k.s.karsilanan_talep === 1 && ms.length === 2 && esit(ms.map((m) => m.defter).sort(), ["Genel", "Resmi"]) && ms.every((m) => m.yon === "Borç" && N(m.tutar) === 25)
      && (await X.islemIptal(t.islem)) === true && (await X.kayitIptal(t.kayit)) === true && s3.durum === "dustu" && s1.durum === "gecerli"
      && tl.durum === "karsilandi" && tl.karsilayan_duzeltme_id === id && (await deger(X.c, "select degisti from stk2_hakedis where id = $1", [H3.h])) === true,
      `${kd(k)} değişen: ${fark.join(",")}`);
    // Önceki düzeltme: H1 tam miktar eksi ile sıfırlanmış, H2 kısmen → teslim yalnız kalan neti; tek fiş (H1 net 0, kalem yok).
    const t2 = await X.tes(4);
    const J1 = await X.kesin(t2.kayit, 2), J2 = await X.kesin(t2.kayit, 2);
    const m1 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: J1.satir, miktar: 2 }, { kaynak_satir_id: J2.satir, miktar: 1 }] });
    const km1 = await X.kesinlestir(m1);
    const id2 = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t2.islem });
    const o2 = await X.onizle(id2, K.onT);
    const k2 = await X.kesinlestir(id2, K.onT);
    const ms2 = await X.mdf(id2);
    ok("D-G5 önceki düzeltmeler sayılır: H1 tamamen (−25), H2 1 adet (−12,5) düşülmüş → teslim düzeltmesi yalnız H2'nin kalan 1 adedini (−12,5) ters yazar; tek fiş; işlem / kayıt iptal; denetim (iptal kayıtta net payı 0 olan kesin satır) temiz",
      km1.ok && o2.ok && o2.s.kalemler.length === 1 && o2.s.kalemler[0].kaynak_hakedis_id === J2.h && N(o2.s.kalemler[0].tutar_fark) === -12.5 && k2.ok && ms2.length === 1
      && N(ms2[0].tutar) === 12.5 && (await X.kayitIptal(t2.kayit)) === true, `${kd(km1)} ${JSON.stringify(o2.s && o2.s.kalemler).slice(0, 160)} ${kd(k2)}`);
    // Bütün kesin payı miktar eksiyle sıfırlanmış teslim: teslim düzeltmesi gerekmez (M2454), olağan A3 geri alma geçer.
    const t3 = await X.tes(2); const L1 = await X.kesin(t3.kayit, 2);
    const m3 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: L1.satir, miktar: 2 }] }); await X.kesinlestir(m3);
    const h3 = await yarimsiz(X, () => X.hazirla({ tur: "teslim_geri_alma", islem_id: t3.islem }));
    const g3 = await F_.geri(X.c, GERI(t3.islem));
    ok("D-G6 kesin payının tamamı daha önce eksi düzeltmeyle ters yazılmış teslim: teslim düzeltmesi M2454 (gerekmez); olağan A3 geri alma geçer, kesin satır değişmez",
      kodu(h3) === "M2454" && h3.ayni && g3.ok && (await tek(X.c, "select durum from stk2_hakedis_satir where id = $1", [L1.satir])).durum === "gecerli", `${yk(h3)} ${kd(g3)}`);
    // Hazırlamadan sonra yeni kesin pay → bayat M2451.
    const t4 = await X.tes(4); await X.kesin(t4.kayit, 2);
    const id4 = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t4.islem });
    const y4 = await X.kYuk(id4, K.onT);
    await X.kesin(t4.kayit, 2);
    const k4 = await yarimsiz(X, () => fn(X.c, K.onT, "stk2_hakedis_duzeltme_kesinlestir", y4));
    const o4 = await X.onizle(id4, K.onT);
    ok("D-G7 hazırlamadan sonra aynı teslime yeni kesin hakediş payı girerse belge bayat: M2451 (kalem kümesi değişti), yarımsız; önizleme engel gösterir",
      kodu(k4) === "M2451" && k4.ayni && o4.ok && o4.s.kesinlestirilebilir === false, `${yk(k4)} ${JSON.stringify(o4.s && o4.s.engeller).slice(0, 160)}`);
    // A3 engeli (işlem başka yoldan geri alınmış gibi): işlem iptal → M2454 engeli.
    await son(X, "D-G8");
  } finally { await X.c.end(); }
}

// ════════════════ T — talep (S-7) ════════════════
async function grupT() {
  yaz("\n── T — S-7: talep yalnız talep kaydı yazar; ikinci açık talep yok; red; karşılandı yalnız başarılı kesinleştirmede");
  const X = await kopyaH("dt");
  try {
    const T = await X.kesinTeslim(2);
    const a = X.oz();
    const t1 = await X.talepAc(T.islem);
    const fark = O.farklar(a, X.oz());
    ok("D-T1 talep açılması YALNIZ talep + istek tablosunu değiştirir (stok, üretim, işçilik, hakediş, mali, cari aynı); durum acik",
      t1.ok && t1.s.durum === "acik" && esit(fark.filter((x) => !/^(degisiklik|islem_gunlugu|audit)/.test(x)).sort(), ["stk2_hakedis_duzeltme_talep", "stk2_hakedis_istek"]), `${kd(t1)} değişen: ${fark.join(",")}`);
    const t2 = await yarimsiz(X, () => X.talepAc(T.islem));
    const T2 = await X.tes(2);
    const t3 = await yarimsiz(X, () => X.talepAc(T2.islem));
    const t4 = await yarimsiz(X, () => X.talepAc("isl-yok"));
    ok("D-T2 aynı teslime ikinci açık talep M2458; kesin payı olmayan teslime talep M2458 (olağan geri alma); olmayan işlem M2458; yarımsız",
      [t2, t3, t4].every((x) => kodu(x) === "M2458" && x.ayni), [t2, t3, t4].map(yk).join(" | "));
    const r1 = await X.talepRed(t1.s.talep_id);
    const r2 = await yarimsiz(X, () => X.talepRed(t1.s.talep_id));
    const t5 = await X.talepAc(T.islem);
    ok("D-T3 talep reddi gerekçeli; reddedilen talep ikinci kez reddedilemez (M2458); reddedildikten sonra yeni talep açılabilir",
      r1.ok && (await X.talep(t1.s.talep_id)).durum === "reddedildi" && kodu(r2) === "M2458" && r2.ayni && t5.ok, `${kd(r1)} ${yk(r2)} ${kd(t5)}`);
    // Düzeltme reddedilir / iptal edilir → talep açık kalır; başarısız kesinleştirme → açık kalır; başarılı → karşılandı.
    const id = await X.hzOk({ tur: "teslim_geri_alma", islem_id: T.islem });
    const kx = await X.kesinlestir(id, K.on); // A3 yetkisi yok → düşer
    const rd = await X.reddet(id);
    const ac1 = (await X.talep(t5.s.talep_id)).durum;
    const id2 = await X.hzOk({ tur: "teslim_geri_alma", islem_id: T.islem });
    const k2 = await X.kesinlestir(id2, K.onT);
    const tl = await X.talep(t5.s.talep_id);
    ok("D-T4 «karşılandı» yalnız bağlı teslim düzeltmesi başarıyla kesinleşince: başarısız kesinleştirme ve reddedilen düzeltmeden sonra talep AÇIK; başarılı kesinleştirmede karsilandi + karşılayan belge",
      kodu(kx) === "42501" && rd.ok && ac1 === "acik" && k2.ok && k2.s.karsilanan_talep === 1 && tl.durum === "karsilandi" && tl.karsilayan_duzeltme_id === id2,
      `${kd(kx)} ${kd(rd)} ${ac1} ${kd(k2)} ${tl.durum}`);
    const rl = await oturumSql(X.c, K.on, "select id, durum from stk2_hakedis_duzeltme_talepleri(true) order by olusturma");
    const rl2 = await oturumSql(X.c, K.on, "select id from stk2_hakedis_duzeltme_talepleri(false)");
    ok("D-T5 talep listesi: kapalılar dahil 2 (reddedildi, karsilandi); yalnız açıklar 0", rl.ok && esit(rl.rows.map((x) => x.durum), ["reddedildi", "karsilandi"]) && rl2.ok && rl2.rows.length === 0,
      JSON.stringify(rl.rows));
    // Doğrudan talep yazma yok.
    const dz = await O.dene(X.c, `update stk2_hakedis_duzeltme_talep set durum = 'acik', kapanis_zamani = null, karsilayan_duzeltme_id = null where id = '${t5.s.talep_id}'`);
    ok("D-T6 talep kaydı doğrudan değiştirilemez (M2455)", kodu(dz) === "M2455", kd(dz));
    await son(X, "D-T7");
  } finally { await X.c.end(); }
}

// ════════════════ I — istek kimliği / yanıt kaybı ════════════════
async function grupI() {
  yaz("\n── I — aynı istek → ilk sonuç (tek belge / tek fiş / A3 bir kez); farklı içerik M2426; başkasının isteği; sonuç ucu; ulaşmadı");
  const X = await kopyaH("di");
  try {
    const T = await X.kesinTeslim(4);
    const yh = { istek: ist("hkzh"), tur: "miktar_eksi", gerekce: "yanlış hesap", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] };
    const h1 = await fn(X.c, K.dz, "stk2_hakedis_duzeltme_hazirla", yh);
    const h2 = await fn(X.c, K.dz, "stk2_hakedis_duzeltme_hazirla", yh);
    const h3 = await yarimsiz(X, () => fn(X.c, K.dz, "stk2_hakedis_duzeltme_hazirla", { ...yh, kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 2 }] }));
    const h4 = await yarimsiz(X, () => fn(X.c, K.dz2, "stk2_hakedis_duzeltme_hazirla", yh));
    ok("D-I1 hazırla: aynı istek yeniden → ilk sonuç (tek belge); aynı istek farklı içerik M2426; başka kullanıcı aynı istek M2426; yarımsız",
      h1.ok && h2.ok && esit(h1.s, h2.s) && (await deger(X.c, "select count(*)::int from stk2_hakedis_duzeltme where istek = $1", [yh.istek])) === 1
      && kodu(h3) === "M2426" && h3.ayni && kodu(h4) === "M2426" && h4.ayni, `${kd(h2)} ${yk(h3)} ${yk(h4)}`);
    const yk1 = await X.kYuk(h1.s.duzeltme_id);
    const k1 = await fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", yk1);
    const a = X.oz();
    const k2 = await fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", yk1);
    const ayni = ozEsit(a, X.oz());
    ok("D-I2 kesinleştir yanıtı kaybolup aynı istek yeniden gelir: İLK SONUÇ döner, hiçbir tablo değişmez (tek fiş)", k1.ok && k2.ok && esit(k1.s, k2.s) && ayni
      && (await X.mdf(h1.s.duzeltme_id)).length === 1, `${kd(k2)} aynı ${ayni}`);
    const s1 = await X.sonuc(yk1.istek), s2 = await X.sonuc(yk1.istek, K.on2), s3 = await X.sonuc("yok-istek"), s4 = await X.sonuc(yh.istek, K.dz);
    const s5 = await X.sonuc(yk1.istek, K.hz);
    ok("D-I3 sonuç ucu: sahibi sonucu okur (kesinleştir / hazırla); başka onaylayıcı null; bilinmeyen istek null; yetkisiz (hakediş hazırlayıcı) 42501",
      s1.ok && s1.s && s1.s.islem === "duzeltme_kesinlestir" && esit(s1.s.sonuc, k1.s) && s2.ok && s2.s == null && s3.ok && s3.s == null && s4.ok && s4.s.islem === "duzeltme_hazirla" && kodu(s5) === "42501",
      `${kd(s1)} ${JSON.stringify(s2.s)} ${JSON.stringify(s3.s)} ${kd(s5)}`);
    // Ulaşmadı: işlem geri alındı (rollback) → sonuç null, aynı istekle yeniden gönderim geçer.
    const id2 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    const y2 = await X.kYuk(id2);
    const u = await fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", y2, { kesinlestir: false });
    const su = await X.sonuc(y2.istek);
    const u2 = await fn(X.c, K.on, "stk2_hakedis_duzeltme_kesinlestir", y2);
    ok("D-I4 ulaşmadı (işlem sunucuda geri döndü): sonuç ucu null; aynı istekle yeniden gönderim geçer, tek fiş", u.ok && su.ok && su.s == null && u2.ok && (await X.mdf(id2)).length === 1,
      `${kd(u)} ${JSON.stringify(su.s)} ${kd(u2)}`);
    // Teslim türü yanıt kaybı: A3 bir kez.
    const T2 = await X.kesinTeslim(2);
    const idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: T2.islem });
    const yT = await X.kYuk(idT, K.onT);
    const kt1 = await fn(X.c, K.onT, "stk2_hakedis_duzeltme_kesinlestir", yT);
    const aT = X.oz();
    const kt2 = await fn(X.c, K.onT, "stk2_hakedis_duzeltme_kesinlestir", yT);
    const nGeri = await deger(X.c, "select count(*)::int from stk2_istek where istek = $1", [`hkz-geri:${idT}`]);
    ok("D-I5 teslim düzeltmesinde yanıt kaybı: aynı istek ilk sonucu döndürür, A3 geri alma BİR kez (A3 istek defterinde tek kayıt), tablolar değişmez",
      kt1.ok && kt2.ok && esit(kt1.s, kt2.s) && ozEsit(aT, X.oz()) && nGeri === 1, `${kd(kt2)} A3 istek ${nGeri}`);
    // Talep ve red / iptal isteği.
    const T3 = await X.kesinTeslim(2);
    const yt = { istek: ist("hdt"), islem_id: T3.islem, gerekce: "yanlış teslim" };
    const ta1 = await fn(X.c, K.tl, "stk2_hakedis_duzeltme_talep_ac", yt), ta2 = await fn(X.c, K.tl, "stk2_hakedis_duzeltme_talep_ac", yt);
    const sta = await X.sonuc(yt.istek, K.tl);
    ok("D-I6 talep açma aynı istek → ilk sonuç, tek talep; talep açan kendi isteğinin sonucunu okur (talep yetkisiyle)", ta1.ok && ta2.ok && esit(ta1.s, ta2.s) && sta.ok && sta.s.islem === "duzeltme_talep_ac"
      && (await deger(X.c, "select count(*)::int from stk2_hakedis_duzeltme_talep where islem_id = $1", [T3.islem])) === 1, `${kd(ta2)} ${kd(sta)}`);
    await son(X, "D-I7");
  } finally { await X.c.end(); }
}

// ════════════════ E — eşzamanlılık ════════════════
async function grupE() {
  yaz("\n── E — iki oturum: aynı belge, aynı satıra iki belge, teslim düzeltmesi ↔ yeni kesin pay / A3 geri alma / talep, kilitlenme sayımı");
  const X = await kopyaH("de");
  const c = X.c;
  const c1 = await baglan(X.db), c2 = await baglan(X.db);
  const tum = [];
  try {
    const ac = async (cl, e) => { await cl.query("begin"); await cl.query("set local lock_timeout = '15s'"); if (e) await oturumAc(cl, e); };
    const cagirTx = (cl, ad, yuk) => deneTx(cl, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const bekliyorMu = async (cl) => { for (let i = 0; i < 60; i++) { if ((await deger(c, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true; await O.uyu(50); } return false; };
    async function yaris(ea, fa, ya, eb, fb, yb, { aSonu = "commit" } = {}) {
      await ac(c1, ea); const ra = await cagirTx(c1, fa, ya);
      await ac(c2, eb); const pb = cagirTx(c2, fb, yb);
      const bekledi = await bekliyorMu(c2);
      await c1.query(ra.ok && aSonu === "commit" ? "commit" : "rollback");
      const rb = await pb;
      await c2.query(rb.ok ? "commit" : "rollback");
      tum.push(ra, rb);
      return { ra, rb, bekledi };
    }
    const oz = (y) => `A ${kd(y.ra)} · B ${kd(y.rb)} · bekledi ${y.bekledi}`;
    const KES = "stk2_hakedis_duzeltme_kesinlestir";
    let T = await X.kesinTeslim(4);
    // E1: aynı belge, farklı istek.
    let id = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    let y = await X.kYuk(id);
    const e1 = await yaris(K.on, KES, y, K.on2, KES, { ...y, istek: ist("hkzk") });
    ok("D-E1 iki onaylayıcı aynı belgeyi aynı anda (farklı istek): B bekler; A kesinleştirir; B M2450; tek mali düzeltme fişi", e1.bekledi && e1.ra.ok && kodu(e1.rb) === "M2450"
      && (await X.mdf(id)).length === 1, oz(e1));
    // E2: aynı istek.
    id = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }); y = await X.kYuk(id);
    const e2 = await yaris(K.on, KES, y, K.on, KES, y);
    ok("D-E2 aynı istek ilki sürerken yeniden gelir: ikinci bekler ve İLK SONUCU alır; tek fiş", e2.bekledi && e2.ra.ok && e2.rb.ok && esit(e2.ra.s, e2.rb.s) && (await X.mdf(id)).length === 1, oz(e2));
    // E3: aynı satıra iki FARKLI belge (1 + 2 > kalan 2): ikincisi kaynak hakediş kilidinde bekler → M2451.
    const a = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    const b = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 2 }] }, K.dz2);
    const ya = await X.kYuk(a), yb = await X.kYuk(b);
    const e3 = await yaris(K.on, KES, ya, K.on2, KES, yb);
    ok("D-E3 aynı kaynak satıra iki ayrı belge aynı anda: B kaynak hakediş kilidinde bekler; A kesinleşince B M2451 (net değişti); net 1 adet (çift düzeltme yok)",
      e3.bekledi && e3.ra.ok && kodu(e3.rb) === "M2451" && esit(await X.net(T.H[0].satir), { m: "1", t: "12.5", u: "12.5" }), oz(e3));
    // E4: ilki düşerse ikincisi geçer.
    const a4 = await X.hzOk({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, yeni_birim_ucret: 10 }] });
    const b4 = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz2);
    const e4 = await yaris(K.on, KES, await X.kYuk(a4), K.on2, KES, await X.kYuk(b4), { aSonu: "rollback" });
    ok("D-E4 ilk kesinleştirme düşerse bekleyen ikinci (aynı satır) geçer; A'dan belge durumu / fiş / istek kalmaz", e4.bekledi && e4.ra.ok && e4.rb.ok
      && (await deger(c, "select durum from stk2_hakedis_duzeltme where id = $1", [a4])) === "taslak" && (await X.mdf(a4)).length === 0, oz(e4));
    // E5/E6: teslim düzeltmesi ↔ aynı teslimin yeni payının onayı (iki sıra).
    let t = await X.tes(4); await X.kesin(t.kayit, 2); let tsl = await X.taslak(t.kayit, 2);
    let idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const e5 = await yaris(K.onT, KES, await X.kYuk(idT, K.onT), K.on2, "stk2_hakedis_onayla", await X.hOnayYuk(tsl.h, K.on2));
    ok("D-E5 teslim düzeltmesi açıkken aynı teslimin taslak payı onaylanmak istenir: onay bekler; düzeltme kesinleşince (taslak pay düştü) onay bayat (M2434 / M2441), kesin pay oluşmaz",
      e5.bekledi && e5.ra.ok && ["M2434", "M2441"].includes(kodu(e5.rb)) && (await deger(c, "select durum from stk2_hakedis where id = $1", [tsl.h])) === "taslak", oz(e5));
    t = await X.tes(4); await X.kesin(t.kayit, 2); tsl = await X.taslak(t.kayit, 2);
    idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const yT6 = await X.kYuk(idT, K.onT);
    const e6 = await yaris(K.on2, "stk2_hakedis_onayla", await X.hOnayYuk(tsl.h, K.on2), K.onT, KES, yT6);
    ok("D-E6 ters sıra: yeni pay onayı açıkken teslim düzeltmesi kesinleştirilir → bekler; onay kesinleşince M2451 (kalem kümesi değişti), hiçbir şey yazılmaz; teslim geri alınmadı",
      e6.bekledi && e6.ra.ok && kodu(e6.rb) === "M2451" && (await X.islemIptal(t.islem)) === false && (await X.mdf(idT)).length === 0, oz(e6));
    // E6b: aynı çalışanın İLGİSİZ bir hakedişinin onayı açıkken (aynı cariye Alacak yazıyor, fiş sayacını tutuyor) miktar düzeltmesi
    // kesinleştirilir → sayaçta bekler; onay kesinleşince geçer (ilgisiz cari hareketi iç denetimi düşürmez); bakiye_sonra = once − fark.
    const Tu = await X.kesinTeslim(2); const tu = await X.tes(2); const tsu = await X.taslak(tu.kayit, 2);
    const idu = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: Tu.H[0].satir, miktar: 1 }] });
    const yu = await X.kYuk(idu);
    const e6b = await yaris(K.on2, "stk2_hakedis_onayla", await X.hOnayYuk(tsu.h, K.on2), K.on, KES, yu);
    const mu = (await X.mdf(idu))[0];
    ok("D-E6b ilgisiz onay (aynı çalışan, başka kayıt) açıkken miktar düzeltmesi kesinleştirilir: bekler, onay kesinleşince GEÇER (yanlış iç denetim düşmesi yok); kayıtlı bakiye_sonra = bakiye_once − fark",
      e6b.ra.ok && e6b.rb.ok && mu && N(mu.bakiye[0].sonra) === N(mu.bakiye[0].once) + 12.5, `${oz(e6b)} ${mu ? JSON.stringify(mu.bakiye) : ""}`);
    // E7: teslim düzeltmesi ↔ düz A3 geri alma.
    t = await X.tes(2); await X.kesin(t.kayit, 2);
    idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const e7 = await yaris(K.onT, KES, await X.kYuk(idT, K.onT), null, "stk2_uretim_geri_al", GERI(t.islem));
    ok("D-E7 teslim düzeltmesi açıkken düz A3 geri alma: bekler; düzeltme kesinleşince (işlem zaten geri alındı) reddedilir; tek geri alma",
      e7.bekledi && e7.ra.ok && !e7.rb.ok && (await X.islemIptal(t.islem)) === true && (await X.mdf(idT)).length === 1, oz(e7));
    // E8/E9: teslim düzeltmesi ↔ talep açma (iki sıra).
    t = await X.tes(2); await X.kesin(t.kayit, 2);
    idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const yT8 = await X.kYuk(idT, K.onT);
    const e8 = await yaris(K.tl, "stk2_hakedis_duzeltme_talep_ac", { istek: ist("hdt"), islem_id: t.islem, gerekce: "yarış" }, K.onT, KES, yT8);
    const tl8 = await tek(c, "select durum, karsilayan_duzeltme_id from stk2_hakedis_duzeltme_talep where islem_id = $1", [t.islem]);
    ok("D-E8 talep açılırken teslim düzeltmesi kesinleştirilir: düzeltme işlem kilidinde bekler; talep kesinleşince düzeltme onu da karşılar (karsilanan_talep 1)",
      e8.bekledi && e8.ra.ok && e8.rb.ok && e8.rb.s.karsilanan_talep === 1 && tl8.durum === "karsilandi" && tl8.karsilayan_duzeltme_id === idT, oz(e8));
    t = await X.tes(2); await X.kesin(t.kayit, 2);
    idT = await X.hzOk({ tur: "teslim_geri_alma", islem_id: t.islem });
    const e9 = await yaris(K.onT, KES, await X.kYuk(idT, K.onT), K.tl, "stk2_hakedis_duzeltme_talep_ac", { istek: ist("hdt"), islem_id: t.islem, gerekce: "yarış" });
    ok("D-E9 ters sıra: düzeltme kesinleşirken talep açılır → bekler; sonra M2458 (teslim geri alınmış); açık talep kalmaz", e9.bekledi && e9.ra.ok && kodu(e9.rb) === "M2458"
      && (await deger(c, "select count(*)::int from stk2_hakedis_duzeltme_talep where islem_id = $1 and durum = 'acik'", [t.islem])) === 0, oz(e9));
    // E10: hazırla ↔ kesinleştir (aynı satır): hazırla kilit almaz → bayat taslak doğar, kesinleştirmede M2451.
    T = await X.kesinTeslim(2);
    const p = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 2 }] });
    const e10 = await yaris(K.on, KES, await X.kYuk(p), K.dz2, "stk2_hakedis_duzeltme_hazirla", { istek: ist("hkzh"), tur: "miktar_eksi", gerekce: "yarış", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    ok("D-E10 kesinleştirme açıkken aynı satıra hazırlama: hazırlama kendisi kilit istemez ama kalem yazarken kaynak hakediş bağında (yabancı anahtar) bekler; hesabı bekleme öncesinde yapıldığı için taslak bayat doğar ve sonra kesinleştirilemez (M2451 / M2452) — çift düzeltme yok",
      e10.ra.ok && e10.rb.ok && ["M2451", "M2452"].includes(kodu(await X.kesinlestir(e10.rb.s.duzeltme_id).catch((er) => ({ ok: false, kod: "THROW", ileti: er.message })))), oz(e10));
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("D-E11 bütün E yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length}`);
    await son(X, "D-E12");
  } finally { await c1.end().catch(() => {}); await c2.end().catch(() => {}); await X.c.end(); }
}

// Ekran sınaması (a4d-ekran.js) fikstür yardımcılarını buradan alır; doğrudan çalıştırılınca davranış aynı.
module.exports = { kopyaH, K, YT, ID, M42, M43, M44, kd, fn, okuFn, oturumSql };
if (require.main === module) (async () => {
  const bas = Date.now();
  yaz(`A4 dilim 4 (hakediş düzeltme + teslim geri alma grubu + iptal talebi) sınaması — gruplar ${SECIM.join(",")} (A3 fikstürü + M4 + M4-2 + M4-3 + M4-4; şablon ${process.env.M2_SABLON || "den210"})`);
  try {
    await A3.hazirla({ m7Ertele: true });
    psql(A3.FIKS, ["-f", M42]);
    KB = A3.yeniDb("kb", A3.FIKS);
    psql(A3.FIKS, ["-f", M43]);
    KC = A3.yeniDb("kc", A3.FIKS);
    psql(A3.FIKS, ["-f", M44]);
    // A4 dilim 5 regresyonu: A4_M45=1 M4-5'i de kurar (düzeltme / teslim geri alma yolları S-3 tetikleyicisiyle aynı mı).
    if (process.env.A4_M45) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk.sql")]);
    // Pasif varyant kuralı regresyonu: A4_M45B=1 (A4_M45 ile) M4-5b'yi de kurar.
    if (process.env.A4_M45 && process.env.A4_M45B) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant.sql")]);
    // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
    { const n = O.m7Kur(A3.FIKS); if (n) yaz(`#${n}`); }
    const G = { K: grupK, Y: grupY, S: grupS, D: grupD, M: grupM, G: grupG, T: grupT, I: grupI, E: grupE, B: grupB };
    for (const g of SECIM) if (G[g]) await G[g]();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A4_TUT) A3.temizle();
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
