#!/usr/bin/env node
// K-1 EK ÖLÇÜM (18 Aralık 2026; wplan 248 K-1): pilotta depo kullanıcısının (yalnız stok görüntüleme + kaydetme) Stok (yeni model) ekranında
// GÖRÜNEN üretim / ayırma / sevk / mal kabul / tanım sekmelerinin sunucu işlevleri GERÇEK, GEÇERLİ yüklerle denenir. Her işlem için:
//   1. depo kullanıcısı çağırır → işlem HER ZAMAN geri alınır (yalnız sonuç okunur);
//   2. aynı başlangıç durumundan AYNI yükle dar yetkili (Yönetici DEĞİL) kullanıcı çağırır → kalıcı (zincir ilerler).
// Olumlu kontrol KABUL ise yük geçerlidir; depo reddi o zaman "yük bozuk" değil, yetki reddidir. Depo KABUL alırsa BULGU (gizlenmez, düzeltilmez).
// Taban: k26_k1 (P-5a + dört dar kullanıcı + pilot yetkileri, 959) kopyası K1U_DB (varsayılan k1u_uretim); koşu sonunda silinir.
// Fikstür (bilinçli, e8-birlesik ile aynı): üretim emri satırı ve reçete yazımı sunucu sahibi bağlantısıyla; geri kalan hazırlık Yönetici
// oturumuyla uygulamanın yazma yollarından. Çıktı: cikti/k1-uretim-yetki.txt. Pilotta ÇALIŞMAZ (yalnız yerel).
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-uretim-yetki.txt");
const KAYNAK = process.env.K1U_KAYNAK || "k26_k1";
const DB = process.env.K1U_DB || "k1u_uretim";
if (!/^k1u_/.test(DB)) throw new Error("K1U_DB k1u_ ile başlamalı (yalnız kendi tabanı silinir)");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = "1.744.959";   // pilot adayının sürüm başlığı (K-1 betiğiyle aynı)

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s, n = 150) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const KUL = {
  yon: "yonetici@atolye.local", depo: "depo@atolye.local",
  urt: "k1u-uretim@atolye.local", ayir: "k1u-ayirma@atolye.local", sevk: "k1u-sevk@atolye.local", kabul: "k1u-kabul@atolye.local",
  sinif: "k1u-sinif@atolye.local", stoktanim: "k1u-stoktanim@atolye.local",
};
let c;
const subler = {};
async function oturum(eposta, sql, p = [], kalici = true) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: subler[eposta] }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query(kalici ? "commit" : "rollback");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const sonuc = (r) => (r.ok ? "KABUL" : `RET ${r.kod} ${kisa(r.ileti, 110)}`);
let no = 0;
const ist = (on) => `k1u-${on}-${process.pid}-${++no}`;

const tablo = [];
let fark = 0;
// sekme | işlev | depo (geri alınır) | yetkili (kalıcı) | beklenen
async function dene(sekme, fn, yukF, yetkili, beklenenDepo = "RET 42501") {
  const yuk = typeof yukF === "function" ? await yukF() : yukF;
  const sql = `select ${fn}($1::jsonb) r`;
  const d = await oturum(KUL.depo, sql, [JSON.stringify(yuk)], false);
  const y = await oturum(KUL[yetkili], sql, [JSON.stringify(yuk)], true);
  const depoUygun = beklenenDepo === "KABUL" ? d.ok : (!d.ok && d.kod === "42501");
  const yetkiliUygun = y.ok;
  const uygun = depoUygun && yetkiliUygun;
  if (!uygun) fark++;
  tablo.push(`${sekme} | ${fn} | depo: ${sonuc(d)} | ${yetkili}: ${sonuc(y)} | beklenen depo ${beklenenDepo}, yetkili KABUL | ${uygun ? "UYGUN" : "FARKLI"}`);
  return y;
}

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# K-1 ek ölçüm: depo (stok görüntüleme + kaydetme) — Stok (yeni model) sekmelerinin sunucu işlevleri, geçerli yükle; taban ${KAYNAK} kopyası`);
  psql("postgres", `drop database if exists ${DB}`);
  psql("postgres", `create database ${DB} template ${KAYNAK}`);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  try {
    const depoYetki = await deger("select k -> 'yetkiler' from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'eposta' = $1", [KUL.depo]);
    yaz(`# depo yetkileri (pilotla aynı): ${JSON.stringify(depoYetki)}`);
    if (JSON.stringify(depoYetki) !== JSON.stringify({ stok: { kaydetme: true, goruntuleme: true } })) throw new Error("depo yetkileri pilot düzeni değil — DUR");

    // ── Dar yetkili olumlu kontrol kullanıcıları (auth taklidi + Tanımlar listesi, Yönetici oturumuyla)
    for (const e of Object.values(KUL)) {
      if (!(await deger("select 1 from auth.users where email = $1", [e]))) await c.query("insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), $1, now())", [e]);
      subler[e] = await deger("select id::text from auth.users where email = $1", [e]);
    }
    const hz = [];
    const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
    const ISC = { uretim: { goruntuleme: true }, cari: { goruntuleme: true } };
    await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
      { id: "u-k1u-urt", kullaniciAdi: "k1u-uretim", eposta: KUL.urt, rol: "Personel",
        yetkiler: { uretim: { goruntuleme: true, uretim_baslat: true, malzeme_ver: true, teslim_al: true, recete_dogrula: true } } },
      { id: "u-k1u-ayir", kullaniciAdi: "k1u-ayirma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
      { id: "u-k1u-sevk", kullaniciAdi: "k1u-sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
      { id: "u-k1u-kabul", kullaniciAdi: "k1u-kabul", eposta: KUL.kabul, rol: "Personel", yetkiler: { stok: { goruntuleme: true, mal_kabul: true } } },
      { id: "u-k1u-sinif", kullaniciAdi: "k1u-sinif", eposta: KUL.sinif, rol: "Personel", yetkiler: { hakedis: { sinif_yonet: true }, ...ISC } },
      { id: "u-k1u-stt", kullaniciAdi: "k1u-stoktanim", eposta: KUL.stoktanim, rol: "Personel", yetkiler: { stok: { goruntuleme: true, duzenleme: true } } }])]);
    await adim("renk/beden/proses/bölüm", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
      renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-std", ad: "STD", tip: "Beden" }],
      prosesler: [{ id: "prs-dikim", ad: "Dikim", sira: 1 }], bolumler: [{ id: "bol-k1u", ad: "K1U bölüm" }] })]);
    await adim("ürünler", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani) values
      ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20),
      ('u-deri', 'Sınama Deri', 'Hammadde', 'Metre', 'Beden', 50, 'TRY', null, 'TRY', 20)`);
    await adim("varyantlar", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
      { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-deri", renkId: "r-siyah", renk: "Siyah", olcuId: "b-std", olcu: "STD" }] })]);
    const VM = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul'");
    const VD = await deger("select id from stk_varyant where aktif and urun_id = 'u-deri'");
    const DH = (await adim("depo ham", KUL.yon, "select stk2_depo_ekle('Hammadde Depo') id")).d;
    const DM = (await adim("depo mamul", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
    const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
    const BM = (await adim("birim metre", KUL.yon, "select stk2_birim_ekle('Metre', 'mt') id")).d;
    await adim("stok ayarı mamul", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DM]);
    await adim("stok ayarı deri", KUL.yon, "select stk2_urun_stok_ayar('u-deri', $1, $2, 2, null)", [BM, DH]);
    await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb),
      ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-usta', 'Sınama Usta', 'Personel', '{}'::jsonb)`);
    await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
      ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı'), ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')`);
    await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
      { id: "ak-1", siparis_id: "as-1", urun_id: "u-deri", urun_ad: "Sınama Deri", renk: "Siyah", beden: "STD", miktar: 100, birim: "Metre", fiyat: 50, para_birimi: "TRY",
        ek: { stk2: { varyant_id: VD, birim_id: BM } } },
      { id: "sk-1", siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 5, birim: "Çift", fiyat: 250, para_birimi: "TRY",
        ek: { kdvOrani: 10, stk2: { varyant_id: VM, birim_id: BCF } } }] } })]);
    await adim("kalem eşle", KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: VD, birim_id: BM, kalem_miktar: 100 })]);
    try { await c.query("insert into uretim (id, siparis_no, urun_id, adet) values ('ur-1', 'SS-1', 'u-mamul', 20)"); hz.push("üretim emri:ok"); }
    catch (e) { hz.push(`üretim emri:${e.code} ${kisa(e.message)}`); }
    const hzKotu = hz.filter((x) => !x.endsWith(":ok"));
    yaz(`# hazırlık: ${hzKotu.length ? "SORUN " + hzKotu.join(" · ") : "tamam"}`);
    if (hzKotu.length || !VM || !VD) throw new Error("hazırlık tamamlanmadı — DUR");

    // ── Sekmeler (ekrandaki sıra); her satırda depo önce (geri alınır), sonra yetkili (kalıcı)
    await dene("Mal kabul", "stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: DH,
      satirlar: [{ alis_kalem_id: "ak-1", varyant_id: VD, kaynak: "sayim", kabul: { girilen_miktar: 100, birim_id: BM } }] }, "kabul");
    // Yeni fiş: depo'nun KENDİ izinli işlemi (stok kaydetme) — olumlu kontrol depo'nun kendisi.
    await dene("Yeni fiş (giriş)", "stk2_fis_yaz", { istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VD, depo_id: DH, girilen_miktar: 10 }] }, "depo", "KABUL");
    // Tanımlar sekmesi: stk2_depo_ekle jsonb değil metin alır (aynı iki adım, elle).
    {
      const d = await oturum(KUL.depo, "select stk2_depo_ekle('K1U Depo') r", [], false);
      const y = await oturum(KUL.stoktanim, "select stk2_depo_ekle('K1U Depo') r", [], true);
      const u = !d.ok && d.kod === "42501" && y.ok; if (!u) fark++;
      tablo.push(`Tanımlar (depo ekle) | stk2_depo_ekle | depo: ${sonuc(d)} | stoktanim: ${sonuc(y)} | beklenen depo RET 42501 (stok düzenleme gerekir), yetkili KABUL | ${u ? "UYGUN" : "FARKLI"}`);
    }
    // Reçete doğrulama: reçete sunucu sahibi bağlantısıyla ürüne yazılır (fikstür; recete-yardim receteYap ile aynı biçim), doğrulama sınanır.
    const { receteYap, receteYaz } = require("../model2/recete-yardim");
    await receteYaz(c, "u-mamul", await receteYap(c, { urun: "u-mamul", adet: 20, adimlar: [{ sira: 1, proses_id: "prs-dikim" }],
      ihtiyaclar: [{ adim_sira: 1, varyant_id: VD, girilen_miktar: 40 }] }));
    await dene("Reçete doğrulama", "stk2_recete_dogrula", async () => ({ istek: ist("rdg"), urun_id: "u-mamul",
      recete_iz: (await deger("select stk2_recete_durum('u-mamul') d")).recete_iz }), "urt");
    const hesapIz = (await deger("select stk2_recete_ihtiyac('ur-1') h")).hesap_iz;
    await dene("Üretime başlat", "stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-1", hesap_iz: hesapIz }, "urt");
    const ADIM = await deger("select id from stk2_uretim_adim where uretim_id = 'ur-1' order by sira limit 1");
    const IH = await deger("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = 'ur-1'");
    await dene("İhtiyaçlar (ayırma) — üretim malzemesi", "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 40 }] }, "ayir");
    const ver = await dene("İşi Ver", "stk2_is_ver", { istek: ist("ver"), adim_id: ADIM, personel_id: "c-usta", adet: 20,
      satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 40 }] }, "urt");
    const AT = ver.ok ? (ver.d.atama_id || await deger("select id from stk2_atama where adim_id = $1 limit 1", [ADIM])) : null;
    await dene("Teslim Al", "stk2_teslim_al", { istek: ist("tes"), atama_id: AT, adet: 12,
      satirlar: [{ ihtiyac_id: IH, tur: "tuketim", girilen_miktar: 24 }], mamul: [{ varyant_id: VM, depo_id: DM, girilen_miktar: 12 }] }, "urt");
    await dene("Teslim Al (ustadan iade)", "stk2_iade_al", { istek: ist("iad"), atama_id: AT,
      satirlar: [{ ihtiyac_id: IH, girilen_miktar: 16, depo_id: DH, hedef: "serbest", geldi: true }] }, "urt");
    // Satış: ihtiyaç aç (ayırma), mamul ayır, sevk
    const ihS = await (async () => {
      const d = await oturum(KUL.depo, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-1" })], false);
      const y = await oturum(KUL.ayir, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-1" })], true);
      const u = !d.ok && d.kod === "42501" && y.ok; if (!u) fark++;
      tablo.push(`İhtiyaçlar (satış ihtiyacı aç) | stk2_satis_ihtiyac_ac | depo: ${sonuc(d)} | ayir: ${sonuc(y)} | beklenen depo RET 42501, yetkili KABUL | ${u ? "UYGUN" : "FARKLI"}`);
      return y;
    })();
    await dene("İhtiyaçlar (ayırma) — satış mamulü", "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR",
      satirlar: [{ ihtiyac_id: ihS.ok ? ihS.d.ihtiyac_id : null, depo_id: DM, girilen_miktar: 5 }] }, "ayir");
    await dene("Satış sevki", "stk2_sevk_yaz", { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: DM, girilen_miktar: 5 }] }, "sevk");
    // Malzeme hesabı / kapatma: üretim düzeyinde (kalan 16 m ustadan iade edildi → ustada 0, ayrılmış 0; kapanabilir durum)
    await dene("Malzeme hesabı (kapat)", "stk2_malzeme_kapat", { istek: ist("kap"), duzey: "uretim", id: "ur-1" }, "urt");
    // Üretim tanımları (A4-H: sınıf yönetimi)
    await dene("Üretim tanımları (bölüme proses bağla)", "stk2_bolum_proses_bagla", { istek: ist("bpb"), bolum_id: "bol-k1u", adim_turu: "proses", proses_id: "prs-dikim" }, "sinif");
    await dene("Üretim tanımları (çalışan sınıfı)", "stk2_calisan_sinif_tanimla", { istek: ist("csn"), cari_id: "c-usta", sinif: "parca_basi" }, "sinif");

    yaz("# sekme | işlev | depo (geri alındı) | yetkili dar kullanıcı (kalıcı) | beklenen | sonuç");
    tablo.forEach((t, i) => yaz(`${i + 1} | ${t}`));
    // depo'nun hiçbir denemesi kalıcı değil: depo adına iz satırı yalnız izinli fiş girişi için beklenir
    const depoIz = await deger("select count(*) from islem_izi where kullanici_id = (select k ->> 'id' from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'eposta' = $1)", [KUL.depo]);
    yaz(`# depo adına islem_izi satırı: ${depoIz} (stk2 işlevleri kendi izini tutar; bilgi amaçlı)`);
    yaz(`K1 ÜRETİM YETKİ: ${tablo.length - fark}/${tablo.length} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  } finally {
    await c.end();
    psql("postgres", `drop database if exists ${DB}`);
    fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  }
  process.exit(fark ? 1 : 0);
}
main().catch((e) => { yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n"); process.exit(2); });
