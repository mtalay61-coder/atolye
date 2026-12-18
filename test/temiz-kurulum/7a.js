// 7a — ÜCRET / MAAŞ GİZLİLİĞİ HEDEFLİ SUNUCU SINAMASI (17 Aralık; plan wplan 247, paket M11). Temiz kurulum zinciri (kur.sh) üstünde TEK tabanda,
// dar yetkili kullanıcılarla, oturumlu (PostgREST benzetimi: request.jwt.claims + `authenticated` rolü — doğrudan REST / RPC denemesiyle aynı yol).
// Yalnız yerel: kendi tabanını (TK_7A_DB, varsayılan tk_7a) siler ve kurar. TK_7A_SABLON=<db>: kur.sh yerine şablon kopyası + M11 (geliştirme
// koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/7a.txt (kullanıcılar @atolye.local).
//
// ÖLÇÜLEN:
//   T  taban: Tanımlar satırında maaş / ücret / işçilik YOK (ayrı kapalı tabloda); bütün tablolarda yayılma taraması.
//   O  okuma: depo / sevk / mali olmayan Tanımlar kullanıcısı tanimlar_oku, urunler_oku, arsiv_oku (eski kopya), cop_oku (eski kopya) — tutar yok,
//      işaret var; ücret gören tutarı görür; taban tablo / ayrı tablo doğrudan okuması 42501.
//   Y  yazma (B6, doğrudan sunucu denemesi): yetkisiz farklı değer / null / boş / 0 → 42501, satır aynı; mali olmayan düzenleme (ad, personel /
//      bölüm / öğe silme ve geri ekleme) gizli değeri silmez; yeni öğeye değer veremez; ücret görüp tanımlayamayan değiştiremez; yetkili yazar
//      ve gerçekten temizler; ürün kartı eski ücret alanları aynı kural; üretim kaydı ücret alanları D1'de kapalı.
//   M  maaş tahakkuku sunucuda: durum listesi (tutar yalnız ücret görene), eksik maaşta DURUR (sıfır yok), tutar sunucudan (istemcinin tutarı
//      yok sayılır), aynı istek / aynı ay ikinci fiş yazmaz (eşzamanlı iki gönderim dahil), eski istemci yolu (istemcide hesaplanmış tutar) ret,
//      yetkisiz onaylayan (ücret görmeyen) doğru tutarı yazar ama göremez, cari yetkisi olmayan yazamaz.
//   Mİ (956) maaş fişi iptali → aynı ay / kişi yeniden tahakkuk: iptal yetkisi mevcut kurallar (silme + mali görme), iptal fişin eski istek
//      kimliği açık ret, yeni istekle tek aktif fiş, yeniden denemeler / eşzamanlı iki cihaz çift aktif fiş yazmaz.
// FİKSTÜR (sunucu sahibi bağlantısıyla, BİLİNÇLİ): göç ÖNCESİNDEN kalmış arşiv / çöp kopyası (değer taşıyan) — yalnız okuma maskesini ölçmek için.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const M11 = path.join(KOK, "stok-v2/model2/M11-ucret-maas-gizliligi.sql");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/7a.txt");
const DB = process.env.TK_7A_DB || "tk_7a";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 220);

const KUL = {
  yon: "tk-yonetici@atolye.local", ucret: "tk-ucret-tanim@atolye.local", ugor: "tk-ucret-gor@atolye.local", tanim: "tk-tanim@atolye.local",
  depo: "tk-depo@atolye.local", sevk: "tk-sevk@atolye.local", muh: "tk-muhasebe@atolye.local", stok: "tk-urun-kart@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c, c2;
async function oturumBaglanti(bag, eposta, sql, p = []) {
  await bag.query("begin");
  try {
    await bag.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await bag.query("set local role authenticated");
    const r = await bag.query(sql, p);
    await bag.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null, n: r.rowCount };
  } catch (e) { await bag.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const oturum = (e, sql, p) => oturumBaglanti(c, e, sql, p);
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const gizli = async () => Object.fromEntries((await c.query("select yol || ':' || oge || ':' || alt k, deger #>> '{}' d from tnm_ucret_gizli")).rows.map((r) => [r.k, r.d]));
let no = 0;
const ist = (on) => `7a-${on}-${process.pid}-${++no}`;

// Oturumun gördüğü Tanımlar (maskeli) — istemcinin tanimlar_oku → düzenle → geri yaz yolu.
const oku = async (e) => { const r = await oturum(e, "select public.tanimlar_oku() -> 0 -> 'veri' v"); return r.ok ? r.d : null; };
const yazTanim = (e, veri) => oturum(e, "update tanimlar set veri = $1::jsonb where id = 'tekil'", [JSON.stringify(veri)]);
const personelDegis = (v, bolumId, cariId, f) => ({ ...v, bolumler: v.bolumler.map((b) => (b.id !== bolumId ? b
  : { ...b, personel: b.personel.map((p) => (p.cariId === cariId ? f(p) : p)) })) });
const maasVarMi = (v) => JSON.stringify(v || {}).includes('"maas"');

// İstemcinin (100 maasTahakkukOnayla → 078 paraFisiYuku) kurduğu MAŞ fişi yükü — 955'te TUTARSIZ.
const maasYuku = (ay, bolumId, cariId, ek = {}) => ({
  fis: { aile: "para", tarih: `${ay}-01`, defter: "Genel", cariId, kasaHesapId: null, paraBirimi: null, tutar: null, aciklama: `Kesim — ${ay} maaşı`,
    kullanici: "Muhasebe", kalemler: [], tur: "Maaş", onek: "MAŞ", kaynak: "Maaş tahakkuku", ek: { bolumId } },
  cari: { satirlar: [{ id: `hrk-${crypto.randomUUID()}`, cari_id: cariId, tarih: `${ay}-01`, zaman: new Date().toISOString(), yon: "Alacak",
    para_birimi: "TRY", odeme_sekli: "Nakit", vade: null, defter: "Genel", fis_no: "«FIS»", aciklama: `Kesim — ${ay} maaşı`, ek: { bolumId }, ...ek }] },
});
const kes = (e, ay, bolumId, cariId, istek, ek, bag = c) => oturumBaglanti(bag, e, "select public.maas_tahakkuk_kes($1::jsonb) r",
  [JSON.stringify({ istek, ay, bolumId, cariId, yuk: maasYuku(ay, bolumId, cariId, ek) })]);

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# 7a ücret / maaş gizliliği (M11) — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_7A_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_7A_SABLON}`);
    execFileSync("psql", [...PG, "-d", DB, "-f", M11], { stdio: ["ignore", "pipe", "pipe"] });
    yaz("# taban: şablon kopyası + M11 (geliştirme koşusu)");
  } else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  c2 = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c2.connect();

  // ════════ H: HAZIRLIK (Yönetici, uygulamanın yazma yoluyla) ════════
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  const tanimYetki = { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-ucret", kullaniciAdi: "UcretTanim", eposta: KUL.ucret, rol: "Personel", yetkiler: { tanimlar: tanimYetki, ucret: { gor: true, tanimla: true } } },
    { id: "u-ugor", kullaniciAdi: "UcretGor", eposta: KUL.ugor, rol: "Personel", yetkiler: { tanimlar: tanimYetki, ucret: { gor: true } } },
    { id: "u-tanim", kullaniciAdi: "Tanim", eposta: KUL.tanim, rol: "Personel", yetkiler: { tanimlar: tanimYetki } },
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true, duzenleme: true }, muhasebe: { goruntuleme: true, kaydetme: true } } },
    { id: "u-stok", kullaniciAdi: "UrunKart", eposta: KUL.stok, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: true } } }])]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, kod, ek) values ('c-p1', 'Usta Bir', 'Personel', 7, '{}'::jsonb),
    ('c-p2', 'Usta İki', 'Personel', 8, '{}'::jsonb), ('c-p3', 'Usta Üç', 'Personel', 9, '{}'::jsonb), ('c-p4', 'Usta Dört', 'Personel', 10, '{}'::jsonb)`);
  await adim("bölüm + maaş + ücret + işçilik", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    prosesler: [{ id: "prs-dikim", ad: "Dikim", sira: 1 }],
    bolumler: [{ id: "bl-kesim", ad: "Kesim", personel: [{ cariId: "c-p1", maas: 15000 }, { cariId: "c-p2", maas: "12500" }, { cariId: "c-p3" }] }],
    araProsesler: [{ id: "ap-1", ad: "Kenar", ucret: 3 }],
    receteSablonlari: [{ id: "rs-1", ad: "Şablon", satirlar: [], iscilik: { prosesUcretleri: { "prs-dikim": 5 } } }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani, proses_ucretleri, ek)
    values ('u-1', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20, '{"prs-dikim": 7}'::jsonb, '{"araProsesUcretleri": {"ap-1": 2}, "not": "a", "maliyetOnay": {"tarih": "2026-12-01T10:00:00.000Z", "kim": "Yönetici", "tamTL": 321.5, "tur": "recete", "eksikSayisi": 0}}'::jsonb)`);
  yaz(`# hazırlık: ${hz.join(" · ")}`);
  ok("H hazırlık (Yönetici)", hz.every((x) => x.endsWith(":ok")), hz.filter((x) => !x.endsWith(":ok")).join(" | "));

  // ════════ T: TABAN ════════
  yaz("\n## T — taban tablo ve yayılma");
  const taban = await deger("select veri from tanimlar where id = 'tekil'");
  const tabanM = JSON.stringify(taban);
  ok("T-1 Tanımlar satırında maaş / ücret / işçilik yok", !maasVarMi(taban) && !/"ucret": ?[0-9"]/.test(tabanM) && !/"iscilik": ?\{/.test(tabanM));
  const g0 = await gizli();
  ok("T-2 ayrı tabloda 4 değer (15000, 12500, 3, işçilik)", g0["maas:bl-kesim:c-p1"] === "15000" && g0["maas:bl-kesim:c-p2"] === "12500"
    && g0["araProsesUcret:ap-1:"] === "3" && /prs-dikim/.test(g0["sablonIscilik:rs-1:"] || "") && Object.keys(g0).length === 4, JSON.stringify(g0));
  const yayilma = async () => (await c.query(`select string_agg(t, ', ') from (select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'tnm_ucret_gizli'
        and (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I x where to_jsonb(x)::text ~ %L', c.relname,
              '"maas": ?"?[0-9]|"ucret": ?[0-9]|"iscilik": ?\\{'), false, true, '')))[1]::text::int > 0) q`)).rows[0].string_agg;
  const y0 = await yayilma();
  ok("T-3 yayılma taraması: hiçbir tabloda (arşiv / görüntü kopyası, iz, ayna, günlük) değer yok", !y0, y0 || "yok");

  // ════════ O: OKUMA ════════
  yaz("\n## O — okuma (yetkisiz: depo, sevk, mali olmayan Tanımlar; yetkili: ücret gören)");
  for (const [ad, e] of [["depo", KUL.depo], ["sevk", KUL.sevk], ["Tanımlar", KUL.tanim], ["muhasebe", KUL.muh]]) {
    const v = await oku(e);
    const g = (v && v.__gizliAlanlar) || [];
    ok(`O-1 ${ad}: tanimlar_oku tutarsız + işaretli`, v && !maasVarMi(v) && !JSON.stringify(v).includes('"ucret"') && !JSON.stringify(v).includes('"iscilik"')
      && ["bolumler[bl-kesim].personel[c-p1].maas", "bolumler[bl-kesim].personel[c-p3].maas", "araProsesler[ap-1].ucret", "receteSablonlari[rs-1].iscilik"].every((x) => g.includes(x)),
    `işaret ${g.length}`);
  }
  const vg = await oku(KUL.ugor);
  ok("O-2 ücret gören: maaş 15000 / 12500, tanımsız personelde anahtar yok, ücret 3, işçilik var, işaret yok",
    vg && vg.bolumler[0].personel[0].maas === 15000 && vg.bolumler[0].personel[1].maas === "12500" && !("maas" in vg.bolumler[0].personel[2])
    && vg.araProsesler[0].ucret === 3 && vg.receteSablonlari[0].iscilik && !vg.__gizliAlanlar);
  const d1 = await oturum(KUL.depo, "select veri from tanimlar");
  const d2 = await oturum(KUL.depo, "select deger from tnm_ucret_gizli");
  const d3 = await oturum(KUL.ucret, "select deger from tnm_ucret_gizli");
  ok("O-3 doğrudan okuma (REST select): tanimlar ve ayrı tablo 42501 (ücret yetkilisine de)", ret(d1, "42501") && ret(d2, "42501") && ret(d3, "42501"),
    `${sonuc(d1)} | ${sonuc(d2)} | ${sonuc(d3)}`);
  const ud = await oturum(KUL.depo, "select public.urunler_oku(null, null, 0, array['u-1']) -> 0 r");
  const ug = await oturum(KUL.ugor, "select public.urunler_oku(null, null, 0, array['u-1']) -> 0 r");
  ok("O-4 urunler_oku depo: proses_ucretleri / ek.araProsesUcretleri yok + işaret; ek'in mali olmayan anahtarı duruyor",
    ud.ok && !("proses_ucretleri" in ud.d) && !("araProsesUcretleri" in (ud.d.ek || {})) && (ud.d.ek || {}).not === "a"
    && (ud.d.gizli_alanlar || []).includes("proses_ucretleri") && (ud.d.gizli_alanlar || []).includes("ek.araProsesUcretleri"), sonuc(ud));
  ok("O-5 urunler_oku ücret gören: iki alan var", ug.ok && ug.d.proses_ucretleri && ug.d.proses_ucretleri["prs-dikim"] === 7 && ug.d.ek.araProsesUcretleri["ap-1"] === 2);
  // 956: maliyet onayının tutarı (türetilmiş tam maliyet, işçilik dahil) ücret ya da alış görmeyene gitmez; tarih / kim kalır.
  const moD = ud.ok ? (ud.d.ek || {}).maliyetOnay : null;
  ok("O-5b urunler_oku depo: maliyet onayı tarihi var, TUTARI yok + işaret ek.maliyetOnay.tamTL", !!moD && moD.tarih === "2026-12-01T10:00:00.000Z"
    && !("tamTL" in moD) && (ud.d.gizli_alanlar || []).includes("ek.maliyetOnay.tamTL") && !JSON.stringify(ud.d).includes("321.5"), sonuc(ud));
  const moY = await oturum(KUL.yon, "select public.urunler_oku(null, null, 0, array['u-1']) -> 0 r");
  ok("O-5c Yönetici: maliyet onayı tutarı 321.5 görünür, işaret yok", moY.ok && moY.d.ek.maliyetOnay.tamTL === 321.5 && !(moY.d.gizli_alanlar || []).includes("ek.maliyetOnay.tamTL"), sonuc(moY));
  // Göç öncesinden kalmış kopyalar (fikstür): Tanımlar görüntüsü + çöpe atılmış ara proses / bölüm.
  await c.query(`insert into silinen_arsiv (tablo, islem, satir_id, veri) values ('tanimlar', 'GORUNTU', 'tekil', $1::jsonb)`,
    [JSON.stringify({ id: "tekil", veri: { bolumler: [{ id: "bl-eski", ad: "Eski", personel: [{ cariId: "c-p1", maas: 11111 }] }], araProsesler: [{ id: "ap-e", ucret: 4 }] } })]);
  await c.query(`insert into cop (id, tur, baslik, veri) values ('cop-7a-1', 'tanim', 'Ara proses: Eski', $1::jsonb), ('cop-7a-2', 'tanim', 'Bölüm: Eski', $2::jsonb)`,
    [JSON.stringify({ alan: "araProsesler", kayit: { id: "ap-e", ad: "Eski", ucret: 4 } }), JSON.stringify({ alan: "bolumler", kayit: { id: "bl-e", personel: [{ cariId: "c-p1", maas: 22222 }] } })])
    .catch((e) => yaz(`# fikstür çöp: ${kisa(e.message)}`));
  for (const [ad, e] of [["depo", KUL.depo], ["Tanımlar", KUL.tanim]]) {
    const a = await oturum(e, "select public.arsiv_oku('tanimlar', 50) r");
    const cp = await oturum(e, "select public.cop_oku() r");
    const at = a.ok ? JSON.stringify(a.d) : "", ct = cp.ok ? JSON.stringify(cp.d) : "";
    ok(`O-6 ${ad}: arşiv (eski Tanımlar görüntüsü) tutarsız`, !a.ok ? a.kod === "42501" : (!at.includes("11111") && !at.includes('"ucret"')),
      a.ok ? `kabul, ${(a.d || []).length} kopya` : sonuc(a));
    ok(`O-7 ${ad}: çöp (eski ara proses / bölüm öğesi) tutarsız`, !cp.ok ? cp.kod === "42501" : (!ct.includes("22222") && !/"ucret": ?4/.test(ct) && ct.includes("cop-7a-1")),
      cp.ok ? "kabul" : sonuc(cp));
  }
  const ay = await oturum(KUL.ugor, "select public.arsiv_oku('tanimlar', 50) r");
  ok("O-8 ücret gören: eski kopyada değer görünür (veri değiştirilmedi)", ay.ok && JSON.stringify(ay.d).includes("11111"), sonuc(ay));

  // ════════ Y: YAZMA (B6) ════════
  yaz("\n## Y — yazma koruması (doğrudan sunucu denemesi: update tanimlar / urunler, REST PATCH eşdeğeri)");
  let v = await oku(KUL.tanim);
  let r = await yazTanim(KUL.tanim, { ...v, bolumler: v.bolumler.map((b) => ({ ...b, ad: "Kesimhane" })) });
  let g = await gizli();
  ok("Y-1 Tanımlar (ücretsiz): maskeli veriyi geri yazıp bölüm adını değiştirir → kabul; maaşlar aynı", r.ok && g["maas:bl-kesim:c-p1"] === "15000" && g["maas:bl-kesim:c-p2"] === "12500", sonuc(r));
  for (const [etiket, yeni] of [["farklı değer 1", 1], ["null", null], ["boş metin", ""], ["0", 0]]) {
    v = await oku(KUL.tanim);
    r = await yazTanim(KUL.tanim, personelDegis(v, "bl-kesim", "c-p1", (p) => ({ ...p, maas: yeni })));
    g = await gizli();
    ok(`Y-2 Tanımlar (ücretsiz): maaşı ${etiket} yazar → 42501, maaş 15000`, ret(r, "42501") && g["maas:bl-kesim:c-p1"] === "15000", sonuc(r));
  }
  v = await oku(KUL.tanim);
  r = await yazTanim(KUL.tanim, { ...v, araProsesler: v.araProsesler.map((x) => ({ ...x, ucret: 9 })) });
  const r2 = await yazTanim(KUL.tanim, { ...v, receteSablonlari: v.receteSablonlari.map((x) => ({ ...x, iscilik: {} })) });
  g = await gizli();
  ok("Y-3 Tanımlar (ücretsiz): ara proses ücreti / şablon işçiliği değiştirme / boşaltma → 42501, değerler aynı",
    ret(r, "42501") && ret(r2, "42501") && g["araProsesUcret:ap-1:"] === "3" && /prs-dikim/.test(g["sablonIscilik:rs-1:"] || ""), `${sonuc(r)} | ${sonuc(r2)}`);
  // Mali olmayan silme: personel, bölüm, ara proses, şablon listeden çıkar — gizli değer silinmez; geri gelince değeri de gelir.
  v = await oku(KUL.tanim);
  r = await yazTanim(KUL.tanim, { ...v, bolumler: v.bolumler.map((b) => ({ ...b, personel: b.personel.filter((p) => p.cariId !== "c-p1") })) });
  g = await gizli();
  const vg2 = await oku(KUL.ugor);
  ok("Y-4 Tanımlar (ücretsiz): personeli bölümden çıkarır → kabul; ayrı tabloda maaş duruyor, ücret gören listede görmüyor", r.ok && g["maas:bl-kesim:c-p1"] === "15000"
    && !vg2.bolumler[0].personel.some((p) => p.cariId === "c-p1"), sonuc(r));
  v = await oku(KUL.tanim);
  r = await yazTanim(KUL.tanim, { ...v, bolumler: v.bolumler.map((b) => ({ ...b, personel: [{ cariId: "c-p1" }, ...b.personel] })) });
  const vg3 = await oku(KUL.ugor);
  ok("Y-5 aynı personel geri eklenir (maaşsız) → maaş 15000 geri görünür", r.ok && vg3.bolumler[0].personel.find((p) => p.cariId === "c-p1").maas === 15000, sonuc(r));
  v = await oku(KUL.tanim);
  const bolumYedek = v.bolumler;
  r = await yazTanim(KUL.tanim, { ...v, bolumler: [], araProsesler: [], receteSablonlari: [] });
  g = await gizli();
  ok("Y-6 Tanımlar (ücretsiz): bölüm, ara proses, şablon listeleri boşaltılır → kabul; 4 değer ayrı tabloda duruyor", r.ok && Object.keys(g).length === 4, sonuc(r));
  v = await oku(KUL.tanim);
  r = await yazTanim(KUL.tanim, { ...v, bolumler: bolumYedek.map((b) => ({ ...b, personel: b.personel.map(({ maas, ...p }) => p) })),
    araProsesler: [{ id: "ap-1", ad: "Kenar" }], receteSablonlari: [{ id: "rs-1", ad: "Şablon", satirlar: [] }] });
  const vg4 = await oku(KUL.ugor);
  ok("Y-7 geri eklenince (çöpten dönüş — değersiz öğe) değerler geri gelir", r.ok && vg4.bolumler[0].personel.find((p) => p.cariId === "c-p2").maas === "12500"
    && vg4.araProsesler[0].ucret === 3 && !!vg4.receteSablonlari[0].iscilik, sonuc(r));
  v = await oku(KUL.tanim);
  r = await yazTanim(KUL.tanim, { ...v, bolumler: v.bolumler.map((b) => ({ ...b, personel: [...b.personel, { cariId: "c-p4", maas: 9000 }] })) });
  const r3 = await yazTanim(KUL.tanim, { ...v, bolumler: v.bolumler.map((b) => ({ ...b, personel: [...b.personel, { cariId: "c-p4" }] })) });
  ok("Y-8 Tanımlar (ücretsiz): yeni personele maaş veremez (42501); maaşsız ekler (kabul)", ret(r, "42501") && r3.ok, `${sonuc(r)} | ${sonuc(r3)}`);
  for (const [ad, e] of [["depo", KUL.depo], ["sevk", KUL.sevk]]) {
    v = (await oku(KUL.ugor));
    r = await yazTanim(e, personelDegis(v, "bl-kesim", "c-p1", (p) => ({ ...p, maas: 1 })));
    const r4 = await oturum(e, "update tanimlar set veri = jsonb_set(veri, '{bolumler,0,personel,0,maas}', '1') where id = 'tekil'");
    g = await gizli();
    ok(`Y-9 ${ad}: doğrudan REST PATCH (tam veri / jsonb_set) ile maaş yazma → ret, maaş 15000`, !r.ok && !r4.ok && g["maas:bl-kesim:c-p1"] === "15000",
      `${sonuc(r)} | ${sonuc(r4)}`);
  }
  v = await oku(KUL.ugor);
  r = await yazTanim(KUL.ugor, personelDegis(v, "bl-kesim", "c-p1", (p) => ({ ...p, maas: 16000 })));
  ok("Y-10 ücret görüp tanımlayamayan: değiştiremez (42501)", ret(r, "42501"), sonuc(r));
  v = await oku(KUL.ucret);
  r = await yazTanim(KUL.ucret, personelDegis(v, "bl-kesim", "c-p2", (p) => ({ ...p, maas: 13000 })));
  g = await gizli();
  ok("Y-11 ücret tanımlayan (gor + tanimla): maaşı değiştirir", r.ok && g["maas:bl-kesim:c-p2"] === "13000", sonuc(r));
  v = await oku(KUL.ucret);
  r = await yazTanim(KUL.ucret, personelDegis(v, "bl-kesim", "c-p2", (p) => ({ ...p, maas: null })));
  g = await gizli();
  const vt = await oku(KUL.ucret);
  ok("Y-12 ücret tanımlayan: null yazar → GERÇEK temizleme (ayrı tabloda yok, okumada anahtar yok)", r.ok && !("maas:bl-kesim:c-p2" in g)
    && !("maas" in vt.bolumler[0].personel.find((p) => p.cariId === "c-p2")), sonuc(r));
  r = await yazTanim(KUL.ucret, personelDegis(vt, "bl-kesim", "c-p2", (p) => ({ ...p, maas: 12500 })));
  ok("Y-13 ücret tanımlayan: maaşı yeniden girer", r.ok && (await gizli())["maas:bl-kesim:c-p2"] === "12500", sonuc(r));
  const sb = await deger("select count(*) from silinen_arsiv where tablo = 'tanimlar' and veri::text ~ '\"maas\": ?[0-9]' and satir_id = 'tekil' and veri::text !~ '11111'");
  ok("Y-14 Y-1…Y-13 boyunca alınan Tanımlar görüntü kopyalarında değer yok", Number(sb) === 0, `değerli yeni kopya ${sb}`);
  // Ürün kartı eski ücret alanları
  // Uygulamanın ürün yazma yolu: 7-0a `korumali_yaz` (taban tabloyu doğrudan okuyamayan oturum `update … where` ile yazamaz — ayrıca ölçülür).
  const ky = (e, ogeler) => oturum(e, "select count(*) from public.korumali_yaz('urunler', $1::jsonb)", [JSON.stringify(ogeler)]);
  let u = await ky(KUL.stok, [{ alanlar: { id: "u-1", proses_ucretleri: { "prs-dikim": 1 } } }]);
  let u2 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { araProsesUcretleri: { "ap-1": 0 } } }]);
  let u3 = await ky(KUL.stok, [{ alanlar: { id: "u-1", proses_ucretleri: null } }]);
  const u4 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { araProsesUcretleri: null } }]);
  const u5 = await oturum(KUL.stok, "update urunler set proses_ucretleri = '{\"prs-dikim\": 1}'::jsonb where id = 'u-1'");
  let uc = await c.query("select proses_ucretleri p, ek from urunler where id = 'u-1'");
  ok("Y-15 ürün kartı (stok düzenleyen, ücretsiz): korumali_yaz ve doğrudan REST PATCH ile farklı ücret → 42501; korumali_yaz null'lama (sütun / ek anahtarı) → yazılmaz (7-0a), değer aynı",
    ret(u, "42501") && ret(u2, "42501") && (u3.ok || ret(u3, "42501")) && (u4.ok || ret(u4, "42501")) && ret(u5, "42501") && uc.rows[0].p["prs-dikim"] === 7 && uc.rows[0].ek.araProsesUcretleri["ap-1"] === 2,
    `${sonuc(u)} | ${sonuc(u2)} | ${sonuc(u3)} | ${sonuc(u4)} | ${sonuc(u5)}`);
  const um = await oturum(KUL.stok, "select public.urunler_oku(null, null, 0, array['u-1']) -> 0 r");
  u = await ky(KUL.stok, [{ alanlar: { id: "u-1", ad: "Sınama Ayakkabı 2" }, ek_yama: { ...um.d.ek, not: "b" } }]);
  uc = await c.query("select ad, proses_ucretleri p, ek from urunler where id = 'u-1'");
  ok("Y-16 ürün kartı (ücretsiz): ad + maskeli `ek` (ücret anahtarı yok) yazar → kabul; ücret alanları korunur", u.ok && uc.rows[0].ad === "Sınama Ayakkabı 2"
    && uc.rows[0].ek.not === "b" && uc.rows[0].ek.araProsesUcretleri["ap-1"] === 2 && uc.rows[0].p["prs-dikim"] === 7, sonuc(u));
  u = await oturum(KUL.stok, "insert into urunler (id, ad, kategori, birim, olcu_tipi, proses_ucretleri) values ('u-2', 'Yeni', 'Mamul', 'Çift', 'Beden', '{\"prs-dikim\": 3}'::jsonb)");
  u2 = await oturum(KUL.stok, "insert into urunler (id, ad, kategori, birim, olcu_tipi) values ('u-3', 'Yeni Ücretsiz', 'Mamul', 'Çift', 'Beden')");
  ok("Y-16b aynı yazmada maskeli maliyet onayı (tutarsız) geri yazıldı: tutar 321.5 korunur", Number((uc.rows[0].ek.maliyetOnay || {}).tamTL) === 321.5,
    JSON.stringify(uc.rows[0].ek.maliyetOnay || null));
  const moEsk = (await c.query("select ek -> 'maliyetOnay' m from urunler where id = 'u-1'")).rows[0].m;
  const moMask = Object.fromEntries(Object.entries(moEsk).filter(([k]) => k !== "tamTL"));
  const mo1 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { maliyetOnay: { ...moEsk, tamTL: 1 } } }]);
  const mo2 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { maliyetOnay: { tarih: "2026-12-18T00:00:00.000Z", kim: "x" } } }]);
  const mo3 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { maliyetOnay: null, not: "c" } }]);
  const mo4 = await ky(KUL.stok, [{ alanlar: { id: "u-1" }, ek_yama: { maliyetOnay: moMask, not: "c" } }]);
  const moS = (await c.query("select ek from urunler where id = 'u-1'")).rows[0].ek;
  ok("Y-16c ücret görmeyen doğrudan sunucu yazması (korumali_yaz): onay tutarını değiştirme / yeni onay → 42501; onayı null'lama → yazılmaz; maskeli onayı (tutarsız) geri yazma → kabul, tutar korunur (321.5)",
    ret(mo1, "42501") && ret(mo2, "42501") && (mo3.ok || ret(mo3, "42501")) && mo4.ok && moS.not === "c" && Number(moS.maliyetOnay.tamTL) === 321.5 && moS.maliyetOnay.tarih === "2026-12-01T10:00:00.000Z",
    `${sonuc(mo1)} | ${sonuc(mo2)} | ${sonuc(mo3)} | ${sonuc(mo4)} · ${JSON.stringify(moS.maliyetOnay)}`);
  const mo5 = await ky(KUL.yon, [{ alanlar: { id: "u-1" }, ek_yama: { maliyetOnay: { ...moEsk, tamTL: 330 } } }]);
  const mo5d = await deger("select ek -> 'maliyetOnay' ->> 'tamTL' from urunler where id = 'u-1'");
  await c.query("update urunler set ek = jsonb_set(ek, '{maliyetOnay,tamTL}', '321.5'::jsonb) where id = 'u-1'");
  ok("Y-16d Yönetici maliyet onayını değiştirir (330)", mo5.ok && Number(mo5d) === 330, sonuc(mo5));
  // Y-16e/f (957): yeni ürün yolunda maliyet onayı — tutarı görmeyen OLUŞTURAMAZ (doğrudan INSERT ve korumali_yaz), mali olmayan açma çalışır.
  const yo = (id, ek) => oturum(KUL.stok, "insert into urunler (id, ad, kategori, birim, olcu_tipi, ek) values ($1, 'Yeni Onaylı', 'Mamul', 'Çift', 'Beden', $2::jsonb)", [id, JSON.stringify(ek)]);
  const ni1 = await yo("u-mo1", { maliyetOnay: { tarih: "2026-12-18T00:00:00.000Z", kim: "x", tamTL: 1 } });
  const ni2 = await yo("u-mo2", { maliyetOnay: moMask });
  const ni3 = await ky(KUL.stok, [{ alanlar: { id: "u-mo3", ad: "Yeni Onaylı", kategori: "Mamul", birim: "Çift", olcu_tipi: "Beden" }, ek_yama: { maliyetOnay: { tarih: "2026-12-18T00:00:00.000Z", tamTL: 2 } } }]);
  const niVar = await deger("select count(*) from urunler where id in ('u-mo1', 'u-mo2', 'u-mo3')");
  ok("Y-16e ücret / alış görmeyen yeni üründe maliyet onayı oluşturamaz: doğrudan INSERT (tutarlı / maskeli onay) ve korumali_yaz → 42501; satır yok",
    ret(ni1, "42501") && ret(ni2, "42501") && ret(ni3, "42501") && Number(niVar) === 0, `${sonuc(ni1)} | ${sonuc(ni2)} | ${sonuc(ni3)} · satır ${niVar}`);
  const np1 = await yo("u-mo4", { not: "mali olmayan" });
  const np2 = await yo("u-mo5", { maliyetOnay: null, not: "boş onay" });
  const np3 = await oturum(KUL.yon, "insert into urunler (id, ad, kategori, birim, olcu_tipi, ek) values ('u-mo6', 'Yön Onaylı', 'Mamul', 'Çift', 'Beden', $1::jsonb)", [JSON.stringify({ maliyetOnay: { tarih: "2026-12-18T00:00:00.000Z", kim: "Yönetici", tamTL: 5 } })]);
  const npR = (await c.query("select id, ek from urunler where id in ('u-mo4', 'u-mo5', 'u-mo6') order by id")).rows;
  ok("Y-16f olumlu: mali olmayan yeni ürün (onaysız / onay null) açılır; Yönetici (ücret + alış görür) onaylı yeni ürün açar",
    np1.ok && np2.ok && np3.ok && npR.length === 3 && npR[0].ek.not === "mali olmayan" && Number(npR[2].ek.maliyetOnay.tamTL) === 5,
    `${sonuc(np1)} | ${sonuc(np2)} | ${sonuc(np3)}`);
  ok("Y-17 ürün kartı (ücretsiz): yeni ürüne ücret veremez (42501); ücretsiz açar", ret(u, "42501") && u2.ok, `${sonuc(u)} | ${sonuc(u2)}`);
  u = await oturum(KUL.yon, "update urunler set proses_ucretleri = '{\"prs-dikim\": 8}'::jsonb where id = 'u-1'");
  ok("Y-18 Yönetici: ürün ücretini değiştirir", u.ok, sonuc(u));
  const ub = await oturum(KUL.yon, "insert into uretim (id, siparis_no, urun_id, adet, ek) values ('ur-7a', 'UR-7A', 'u-1', 1, '{\"bolumTahakkuklari\": [{\"tutar\": 5}]}'::jsonb)");
  const ubd = await deger("select count(*) from uretim where coalesce(jsonb_array_length(case when jsonb_typeof(ek -> 'bolumTahakkuklari') = 'array' then ek -> 'bolumTahakkuklari' end), 0) > 0 or (ek ? 'prosesUcretleri' and ek -> 'prosesUcretleri' <> '{}'::jsonb)");
  const uta = await deger("select count(*) from uretim_atamalari where tamir_ucret is not null and tamir_ucret <> 0");
  ok("Y-19 üretim kaydı ücret alanları D1'de yazılamaz (M2403); tabanda dolu satır 0", !ub.ok && Number(ubd) === 0 && Number(uta) === 0, `${sonuc(ub)} · dolu ${ubd} / ${uta}`);

  // ════════ M: MAAŞ TAHAKKUKU ════════
  yaz("\n## M — maaş tahakkuku sunucuda");
  const AY = "2026-12";
  const dm = await oturum(KUL.muh, "select public.maas_tahakkuk_durumu($1) r", [AY]);
  const dur = (x, cid) => ((x.d || []).find((s) => s.cariId === cid) || {});
  ok("M-1 muhasebe (cari kaydetme, ücret görmez): durum listesi — p1/p2 bekliyor, p3/p4 eksik; TUTAR YOK",
    dm.ok && dur(dm, "c-p1").durum === "bekliyor" && dur(dm, "c-p2").durum === "bekliyor" && dur(dm, "c-p3").durum === "eksik" && dur(dm, "c-p4").durum === "eksik"
    && !JSON.stringify(dm.d).includes("tutar") && dur(dm, "c-p1").maasAnahtari === "MAAS-2026-12-0007", sonuc(dm));
  const dg = await oturum(KUL.ugor, "select public.maas_tahakkuk_durumu($1) r", [AY]);
  ok("M-2 ücret gören: tutarlar görünür", dg.ok && dur(dg, "c-p1").tutar === 15000 && dur(dg, "c-p2").tutar === 12500, sonuc(dg));
  const dd = await oturum(KUL.depo, "select public.maas_tahakkuk_durumu($1) r", [AY]);
  ok("M-3 depo: durum listesi 42501", ret(dd, "42501"), sonuc(dd));
  const i1 = ist("maas");
  let k = await kes(KUL.muh, AY, "bl-kesim", "c-p1", i1);
  const f1 = k.ok ? k.d.fisNo : null;
  const fr = f1 ? (await c.query("select f.tutar ft, f.tur, f.ek ->> 'maasAnahtari' a, h.tutar ht, h.yon from stk_fis f join car_hareket h on h.fis_id = f.id where f.id = $1", [f1])).rows : [];
  ok("M-4 muhasebe onaylar (yük TUTARSIZ): MAŞ fişi + cari satırı 15000 (sunucudan); yanıtta tutar YOK",
    k.ok && fr.length === 1 && Number(fr[0].ft) === 15000 && Number(fr[0].ht) === 15000 && fr[0].tur === "Maaş" && fr[0].a === "MAAS-2026-12-0007" && !("tutar" in k.d),
    k.ok ? `${f1} ${JSON.stringify(fr[0] || {})}` : sonuc(k));
  const k2 = await kes(KUL.muh, AY, "bl-kesim", "c-p1", i1);
  const k3 = await kes(KUL.muh, AY, "bl-kesim", "c-p1", ist("maas"));
  const say = await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = 'MAAS-2026-12-0007'");
  ok("M-5 aynı istekle yeniden gönderim ve yeni istekle ikinci onay: ikinci fiş YOK, ilk fiş döner", k2.ok && k2.d.zatenVar && k2.d.fisNo === f1
    && k3.ok && k3.d.zatenVar && k3.d.fisNo === f1 && Number(say) === 1, `${sonuc(k2)} ${k2.ok ? k2.d.fisNo : ""} | ${k3.ok ? k3.d.fisNo : sonuc(k3)} · fiş ${say}`);
  const k4 = await kes(KUL.muh, AY, "bl-kesim", "c-p3", ist("maas"));
  const say3 = await deger("select count(*) from car_hareket where cari_id = 'c-p3'");
  ok("M-6 maaşı tanımsız personel: M7A01 — sıfır yazılmaz, hiçbir satır yok", ret(k4, "M7A01") && Number(say3) === 0, sonuc(k4));
  const k5 = await kes(KUL.muh, AY, "bl-kesim", "c-p2", ist("maas"), { tutar: 1, ek: { bolumId: "bl-kesim", birimFiyat: 1, hesapTutar: 1 } });
  const t5 = k5.ok ? (await c.query("select h.tutar, h.ek from car_hareket h where h.fis_id = $1", [k5.d.fisNo])).rows[0] : {};
  ok("M-7 istemci tutar (1) gönderse de sunucu 12500 yazar; mali ek anahtarları düşer", k5.ok && Number(t5.tutar) === 12500 && !("birimFiyat" in (t5.ek || {})), k5.ok ? JSON.stringify(t5) : sonuc(k5));
  // Eşzamanlı iki onay (iki cihaz) — farklı istek kimlikleriyle aynı ay / kişi.
  await oturum(KUL.ucret, "update tanimlar set veri = jsonb_set(public.tanimlar_oku() -> 0 -> 'veri', '{bolumler,0,personel}', (public.tanimlar_oku() -> 0 -> 'veri' -> 'bolumler' -> 0 -> 'personel') || '[{\"cariId\": \"c-p4\", \"maas\": 9000}]'::jsonb) where id = 'tekil'");
  const [e1, e2] = await Promise.all([kes(KUL.muh, AY, "bl-kesim", "c-p4", ist("es"), {}, c), kes(KUL.muh, AY, "bl-kesim", "c-p4", ist("es"), {}, c2)]);
  const say4 = await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = 'MAAS-2026-12-0010' and not iptal");
  ok("M-8 eşzamanlı iki onay (iki cihaz): tek fiş", e1.ok && e2.ok && Number(say4) === 1 && (e1.d.zatenVar || e2.d.zatenVar), `${sonuc(e1)} | ${sonuc(e2)} · fiş ${say4}`);
  const kd = await kes(KUL.depo, "2026-11", "bl-kesim", "c-p1", ist("maas"));
  const kdS = await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = 'MAAS-2026-11-0007'");
  ok("M-9 depo (cari yetkisi yok) onaylayamaz; fiş yok", !kd.ok && Number(kdS) === 0, sonuc(kd));
  const eski = maasYuku("2026-11", "bl-kesim", "c-p1", { tutar: 15000, ek: { bolumId: "bl-kesim", maasAnahtari: "MAAS-2026-11-0007" } });
  eski.fis.tutar = 15000; eski.fis.ek.maasAnahtari = "MAAS-2026-11-0007";
  const ke = await oturum(KUL.muh, "select public.fis_kes($1::jsonb) r", [JSON.stringify({ istek: ist("eski"), ...eski })]);
  ok("M-10 eski istemci yolu (fis_kes, istemcide hesaplanmış maaş tutarı + ay anahtarı) → M7A04", ret(ke, "M7A04"), sonuc(ke));
  const kg = await kes(KUL.yon, "2026-11", "bl-kesim", "c-p1", ist("maas"));
  ok("M-11 Yönetici (ücret görür) onaylar: yanıtta tutar 15000", kg.ok && kg.d.tutar === 15000, sonuc(kg));
  const yb = await kes(KUL.muh, AY, "bl-yok", "c-p1", ist("maas"));
  const ya = await kes(KUL.muh, "2026-13", "bl-kesim", "c-p1", ist("maas"));
  ok("M-12 bölümde olmayan personel / geçersiz ay → açık ret", ret(yb, "M7A03") && ret(ya, "22023"), `${sonuc(yb)} | ${sonuc(ya)}`);
  const dm2 = await oturum(KUL.muh, "select public.maas_tahakkuk_durumu($1) r", [AY]);
  ok("M-13 durum listesi onaydan sonra: p1/p2/p4 yazıldı (fiş no), p3 eksik", dm2.ok && dur(dm2, "c-p1").durum === "yazildi" && dur(dm2, "c-p1").fisNo === f1
    && dur(dm2, "c-p2").durum === "yazildi" && dur(dm2, "c-p4").durum === "yazildi" && dur(dm2, "c-p3").durum === "eksik", sonuc(dm2));
  const y1 = await yayilma();
  ok("M-14 tahakkuktan sonra yayılma: değer yalnız ayrı tabloda ve fiş / cari satırında (tutar sütunu)", !y1 || y1 === "silinen_arsiv,cop" || y1 === "cop, silinen_arsiv"
    || y1.split(", ").every((t) => ["silinen_arsiv", "cop"].includes(t)), y1 || "yok");


  // ════════ Mİ: MAAŞ FİŞİ İPTALİ → AYNI AY / KİŞİ YENİDEN TAHAKKUK (956) ════════
  yaz("\n## Mİ — maaş fişi iptali sonrası yeniden tahakkuk");
  const AY2 = "2026-10", AN2 = "MAAS-2026-10-0007";
  const aktif2 = async () => Number(await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = $1 and not iptal", [AN2]));
  const iptal = (e, no) => oturum(e, "select public.fis_iptal($1::jsonb) r", [JSON.stringify({ no })]);
  const iA = ist("mi");
  const ma = await kes(KUL.muh, AY2, "bl-kesim", "c-p1", iA);
  const fA = ma.ok ? ma.d.fisNo : null;
  ok("Mİ-1 muhasebe ilk tahakkuk: tek aktif fiş", ma.ok && !!fA && (await aktif2()) === 1, sonuc(ma));
  // İptal yetkisi: mevcut kurallar (işlem: silme; mali etkili fiş: tutarı görme — 937 KR168). Ücret görme iptali AÇMAZ / KAPATMAZ (seçim:
  // maaş fişi bir cari fişidir; tutarını cari görme kuralı yönetir — 7a M-14'teki kabulle aynı).
  const yDepo = await iptal(KUL.depo, fA), ySevk = await iptal(KUL.sevk, fA), yUgor = await iptal(KUL.ugor, fA);
  ok("Mİ-2 depo / sevk / yalnız ücret gören iptal edemez (mevcut silme / mali görme kuralı); fiş aktif",
    !yDepo.ok && !ySevk.ok && !yUgor.ok && (await aktif2()) === 1, `depo ${sonuc(yDepo)} | sevk ${sonuc(ySevk)} | ücret-gör ${sonuc(yUgor)}`);
  const yMuh = await iptal(KUL.muh, fA);
  const yIpt = yMuh.ok ? yMuh : await iptal(KUL.yon, fA);
  const hA = (await c.query("select f.iptal fi, h.iptal hi from stk_fis f left join car_hareket h on h.fis_id = f.id where f.id = $1", [fA])).rows[0] || {};
  ok("Mİ-3 iptal (muhasebe; olmazsa Yönetici): fiş VE cari satırı iptal; anahtar boşa çıkar", yIpt.ok && hA.fi === true && hA.hi === true
    && (await deger("select public.m11_maas_yazilmis($1)", [AN2])) === null, `muhasebe ${sonuc(yMuh)}${yMuh.ok ? "" : ` · Yönetici ${sonuc(yIpt)}`} · ${JSON.stringify(hA)}`);
  const dmi = await oturum(KUL.muh, "select public.maas_tahakkuk_durumu($1) r", [AY2]);
  ok("Mİ-4 durum listesi: iptalden sonra p1 yeniden 'bekliyor' (fiş no yok)", dmi.ok && dur(dmi, "c-p1").durum === "bekliyor" && !dur(dmi, "c-p1").fisNo, sonuc(dmi));
  // İptal edilmiş fişin İSTEK KİMLİĞİYLE yeniden gönderim (bayat cihaz / yanıt kaybı tekrarı): sessizce iptal fişi "yazıldı" diye dönmez,
  // yeni fiş de yazmaz — açık ret (M7A06); istemci o kimliği bırakıp yenisiyle dener.
  const mOld = await kes(KUL.muh, AY2, "bl-kesim", "c-p1", iA);
  ok("Mİ-5 iptal fişin eski istek kimliğiyle yeniden gönderim → açık ret M7A06; aktif fiş 0", ret(mOld, "M7A06") && (await aktif2()) === 0, sonuc(mOld));
  const iB = ist("mi");
  const mb = await kes(KUL.muh, AY2, "bl-kesim", "c-p1", iB);
  const fB = mb.ok ? mb.d.fisNo : null;
  const tB = fB ? (await c.query("select f.tutar ft, h.tutar ht from stk_fis f join car_hareket h on h.fis_id = f.id where f.id = $1", [fB])).rows : [];
  ok("Mİ-6 yeni istekle yeniden tahakkuk: yeni fiş, tutar sunucudan 15000, tek aktif", mb.ok && !mb.d.zatenVar && fB && fB !== fA && tB.length === 1
    && Number(tB[0].ft) === 15000 && Number(tB[0].ht) === 15000 && (await aktif2()) === 1, mb.ok ? `${fB} ${JSON.stringify(tB[0] || {})}` : sonuc(mb));
  const mb2 = await kes(KUL.muh, AY2, "bl-kesim", "c-p1", iB), mb3 = await kes(KUL.muh, AY2, "bl-kesim", "c-p1", ist("mi"));
  ok("Mİ-7 yeniden denemeler (aynı istek / yeni istek): ikinci aktif fiş yok, yeni fiş döner", mb2.ok && mb2.d.fisNo === fB && mb3.ok && mb3.d.zatenVar && mb3.d.fisNo === fB
    && (await aktif2()) === 1, `${sonuc(mb2)} ${mb2.ok ? mb2.d.fisNo : ""} | ${mb3.ok ? mb3.d.fisNo : sonuc(mb3)}`);
  const yB = await iptal(KUL.muh, fB);
  const yB2 = yB.ok ? yB : await iptal(KUL.yon, fB);
  const [q1, q2] = await Promise.all([kes(KUL.muh, AY2, "bl-kesim", "c-p1", ist("mies"), {}, c), kes(KUL.muh, AY2, "bl-kesim", "c-p1", ist("mies"), {}, c2)]);
  ok("Mİ-8 ikinci iptalden sonra eşzamanlı iki yeniden tahakkuk (iki cihaz): tek aktif fiş", yB2.ok && q1.ok && q2.ok && (q1.d.zatenVar || q2.d.zatenVar)
    && q1.d.fisNo === q2.d.fisNo && (await aktif2()) === 1, `${sonuc(yB2)} | ${sonuc(q1)} ${q1.ok ? q1.d.fisNo : ""} | ${sonuc(q2)} ${q2.ok ? q2.d.fisNo : ""}`);
  // Başka bir ay / kişinin istek kimliği bu ay / kişi için kullanılırsa (istemci eşlemesi bozuk): o fiş "yazıldı" sayılmaz — açık ret.
  const mX = await kes(KUL.muh, "2026-09", "bl-kesim", "c-p1", iB);
  ok("Mİ-9 başka ay / kişinin istek kimliği → açık ret M7A06; o ay fiş yok", ret(mX, "M7A06")
    && Number(await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = 'MAAS-2026-09-0007'")) === 0, sonuc(mX));
  const tum2 = Number(await deger("select count(*) from stk_fis where ek ->> 'maasAnahtari' = $1", [AN2]));
  ok("Mİ-10 bu ay / kişi için toplam fiş 3 (2 iptal + 1 aktif); aktif cari satırı 1", tum2 === 3 && (await aktif2()) === 1
    && Number(await deger("select count(*) from car_hareket h join stk_fis f on f.id = h.fis_id where f.ek ->> 'maasAnahtari' = $1 and not coalesce(h.iptal, false)", [AN2])) === 1, `toplam ${tum2}`);


  // ── Tanımlar'dan ücret okuyan öteki sunucu yolları (M11 §6b) ──
  yaz("\n## E · öteki okuyucular");
  const apDeger = await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'araProsesUcret' and oge = 'ap-1'");
  const on = await oturum(KUL.yon, "select coalesce(jsonb_agg(jsonb_build_object('k', kaynak_anahtar, 'u', birim_ucret, 'd', deger)), '[]') r from public.stk2_ucret_tasima_onerileri() where kaynak = 'tanimlar.araProsesler.ucret'");
  const onT = on.ok ? on.d.find((x) => x.k === "ap-1") : null;
  ok("E-1 E1 ücret önerisi ara proses tanım ücretini ayrı tablodan görür (kaynak tanimlar.araProsesler.ucret, değer ayrı tablodakiyle aynı)",
    !!onT && apDeger != null && Number(onT.d) === Number(apDeger), `${sonuc(on)} · ayrı tablo ${apDeger}`);
  const onD = await oturum(KUL.depo, "select count(*) r from public.stk2_ucret_tasima_onerileri()");
  ok("E-2 depo E1 öneri listesini okuyamaz", ret(onD, "42501"), sonuc(onD));

  // Sıfırlama (yalnız SQL düzenleyicisi) ayrı tabloyu da boşaltır; oturumdan çağrı reddedilir. EN SON: taban boşalır.
  const vsO = await oturum(KUL.yon, "select public.veri_sifirla('SIFIRLA') r");
  ok("V-1 veri_sifirla oturumdan → 42501 (özgün denetim sarmalayıcıda da geçerli)", ret(vsO, "42501"), sonuc(vsO));
  let vsEk = [], vs = null;
  for (let i = 0; i < 6 && !vs; i++) {
    try { vs = (await c.query("select public.veri_sifirla('SIFIRLA', $1::text[]) r", [vsEk])).rows[0].r; }
    catch (e) { if (e.code !== "2BP01") throw e; vsEk = [...new Set([...vsEk, ...[...e.message.matchAll(/(\w+) \(\d+ satır\) →/g)].map((m) => m[1])])]; }
  }
  const vsKalan = await deger("select count(*) from tnm_ucret_gizli");
  ok("V-2 veri_sifirla (SQL düzenleyicisi) ayrı maaş / ücret tablosunu da boşaltır, sonuçta gösterir",
    !!vs && Number(vsKalan) === 0 && vs.bosaltilan.tnm_ucret_gizli > 0 && !(vs.veriKalanTablolar || {}).tnm_ucret_gizli,
    vs ? `boşaltılan ${vs.bosaltilan.tnm_ucret_gizli} · kalan ${vsKalan}` : "sonuç yok");

  yaz(`\n# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  await c.end(); await c2.end();
  process.exit(kalan ? 1 : 0);
}
main().catch(async (e) => { console.error(e); try { fs.writeFileSync(CIKTI, satirlar.join("\n") + `\nHATA ${e.message}\n`); } catch (x) { /* */ } process.exit(1); });
