#!/usr/bin/env node
// SATIN ALMA PLANLAMASI TEK SUNUCU İŞLEMİ — hedefli ölçüm (M7b2b `satinalma_planla`; E-4 bulgusu B-1; YALNIZ YEREL — canlıya bağlanmaz).
// Kullanıcı (17 Aralık): "Kısmi ve tam planlama, farklı kullanıcı yetkileri, aynı istekle tekrar, eşzamanlı planlama ve hata durumunda
// bütünlük kontrollerini hedefli ölç."
// TABAN: taze kur.sh ('siparis' mali gizlilik bayrağı açık). Çağrılar OTURUMLU (request.jwt.claims + x-atolye-surum + role authenticated) —
// PostgREST'in yaptığıyla aynı. Hazırlık: Yönetici oturumuyla uygulama yolları (alt_yaz / stk_yaz / stk2_*); kullanıcı listesi ve iki sınama
// düzeneği (karşılanan > 0 kalem, ara yazmada patlayan geçici tetikleyici) sunucu sahibi bağlantısıyla (yalnız bu sınama tabanında).
// Her ret sonrası BÜTÜNLÜK: siparisler + siparis_kalemleri + pln_istek içeriğinin özeti ret öncesiyle aynı olmalı (kısmi yazma yok).
// B-1b (1.744.950) — §10: alış kalemi fiyatı yok / null / açık 0 / pozitif; çok kalemli, iki alışlı tek çağrı; aynı istekle tekrar;
// bir kalem bayatsa hiçbiri yazılmaz; fiyat görmeyen kullanıcı null gönderebilir, sayı (0 dahil) gönderemez (KR168, değişmedi); eksik fiyatlı
// alış kaleminde mal kabul yapılır (fiziksel akış durmaz) ama fatura hazırlanamaz (M8 K-8-1, M2804); fiyat girilince fatura hazırlanır;
// bekleyen faturanın kaynak fiyatı sonradan silinirse onay (kesinleştirme) reddedilir.
// Kullanım: node test/temiz-kurulum/satinalma-planla.js   (PGHOST/PGUSER; SP_TUT=1 tabanı bırakır)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync, execFileSync } = require("child_process");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "..", "..");
const KUR = path.join(KOK, "stok-v2", "temiz-kurulum", "kur.sh");
const DB = `tk_sp_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const CIKTI = path.join(__dirname, "cikti", "satinalma-planla.txt");

const F_A = 71717.17, F_B = 72727.27, ALIS = 61616.16;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat, ozel) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])),
  ...(ozel || {}), ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "sp-y", ad: "SP Yönetici", kullaniciAdi: "spyon", eposta: "spyon@atolye.local", rol: "Yönetici", yetkiler: yetki() },
  cg: { id: "sp-cg", ad: "SP Fiyatsız", kullaniciAdi: "spcg", eposta: "spcg@atolye.local", rol: "Kullanıcı", yetkiler: yetki() },
  s: { id: "sp-s", ad: "SP Satış", kullaniciAdi: "sps", eposta: "sps@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }) },
  a: { id: "sp-a", ad: "SP Alış", kullaniciAdi: "spa", eposta: "spa@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ alisGor: true }) },
  oku: { id: "sp-o", ad: "SP Okur", kullaniciAdi: "spo", eposta: "spo@atolye.local", rol: "Kullanıcı",
    yetkiler: yetki({ alisGor: true, satisGor: true }, { siparis: { goruntuleme: true, kaydetme: false, duzenleme: true, silme: false } }) },
};
Object.values(K).forEach((k) => { k.bulutHesabi = true; });

let gecen = 0, kalan = 0;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  yaz(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => yaz(`  · [${ad}] ${JSON.stringify(g)}`);

const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const yeniBag = async () => { const b = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await b.connect(); return b; };
async function oturumAc(b, kim) {
  await b.query("begin");
  await b.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: sub(K[kim].eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await b.query("set local role authenticated");
}
let c;
async function oturum(kim, q, p = [], b = c) {
  await oturumAc(b, kim);
  try { const r = await b.query(q, p); await b.query("commit"); return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null }; }
  catch (e) { await b.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const planla = (kim, p, b) => oturum(kim, "select public.satinalma_planla($1::jsonb) r", [JSON.stringify(p)], b);
const sonucKodu = (r) => (r.ok ? "ok" : r.kod);

// Bütünlük özeti: üç tablonun bütün satırları (sıra sabit).
const ozet = () => sql(`select md5(coalesce((select string_agg(to_jsonb(s)::text, '|' order by s.id) from public.siparisler s), '')
  || coalesce((select string_agg(to_jsonb(k)::text, '|' order by k.id) from public.siparis_kalemleri k), '')
  || coalesce((select string_agg(i.istek || i.islem || i.sonuc::text, '|' order by i.istek) from public.pln_istek i), ''))`);
const kalem = (id) => sql(`select coalesce((select json_build_object('miktar', miktar::float8, 'karsilanan', karsilanan::float8, 'fiyat', fiyat::float8,
  'pb', para_birimi, 'plan', planlama, 'ek', ek, 'sira', sira, 'birim', birim, 'siparis', siparis_id)::text from public.siparis_kalemleri where id = ${tirnak(id)}), 'yok')`);
const kalemJ = (id) => { const t = kalem(id); return t === "yok" ? null : JSON.parse(t); };
const sayilar = () => sql("select (select count(*) from siparisler) || '/' || (select count(*) from siparis_kalemleri) || '/' || (select count(*) from pln_istek)");
const once = (id) => { const k = kalemJ(id); return { miktar: k.miktar, karsilanan: k.karsilanan }; };
let sayac = 0;
const yeniIstek = () => `sp-istek-${process.pid}-${++sayac}`;
// Planlama yükü (istemcinin göndereceği biçim): kalemler = [{id, miktar, kalan?, fiyat?}]
function yuk({ istek, siparisId = "ss-1", cariId = "c-ted", kalemler, alis = "«ALS1»", alisId, noTaban }) {
  const n = ++sayac;
  return { istek: istek || yeniIstek(), siparisId, cariId, ...(noTaban ? { noTaban } : {}), tarih: "2026-12-17", olusturuldu: "2026-12-17T10:00:00.000Z", olusturan: "sınama",
    alislar: [{ yer: alis, id: alisId || `als-${n}` }],
    kalemler: kalemler.map((x, i) => ({ id: x.id, miktar: x.miktar, once: x.once || once(x.id), alis, alisKalemId: `ak-${n}-${i}`,
      ...(x.kalan ? { kalanKalemId: `kk-${n}-${i}`, kalanSira: 99 } : {}), ...(x.fiyat !== undefined ? { fiyat: x.fiyat } : {}) })) };
}
// Ret ölçümü: kod + iletinin başı + bütünlük (özet aynı).
async function retOlc(ad, kim, p, beklenenKod, b) {
  const o0 = ozet();
  const r = await planla(kim, p, b);
  k_(`${ad} — ret kodu`, sonucKodu(r), beklenenKod);
  if (!r.ok) gozlem(`${ad} — ileti`, String(r.ileti).slice(0, 150));
  k_(`${ad} — bütünlük (hiçbir satır değişmedi)`, ozet() === o0, true);
  return r;
}

async function hazirla() {
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: K.yon.eposta }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  c = await yeniBag();
  const hz = [];
  const adim = async (ad, q, p) => { const y = await oturum("yon", q, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${String(y.ileti).slice(0, 140)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: ["40", "41", "42", "43"].map((b) => ({ id: `b-${b}`, ad: b, tip: "Beden" })) })]);
  await adim("ürün", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani) values
    ('u-sp', 'SP Ayakkabı', 'Mamul', 'Çift', 'Beden', ${ALIS}, 'TRY', 50505.05, 'TRY', 20)`);
  await adim("varyantlar", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: ["40", "41", "42", "43"].map((b) =>
    ({ urunId: "u-sp", renkId: "r-siyah", renk: "Siyah", olcuId: `b-${b}`, olcu: b })) })]);
  const V = {}; for (const r of (await c.query("select v.id, o.ad from stk_varyant v join stk_olcu o on o.id = v.olcu_id where v.urun_id = 'u-sp' and v.aktif")).rows) V[r.ad] = r.id;
  const DM = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", "select stk2_urun_stok_ayar('u-sp', $1, $2, 0, null)", [BCF, DM]);
  await adim("cariler", `insert into cariler (id, unvan, tip, ek, pasif) values ('c-ted', 'SP Tedarikçi', 'Tedarikçi', '{}'::jsonb, false),
    ('c-her', 'SP Her İkisi', 'Her İkisi', '{}'::jsonb, false), ('c-pas', 'SP Pasif Tedarikçi', 'Tedarikçi', '{}'::jsonb, true),
    ('c-mus', 'SP Müşteri', 'Müşteri', '{}'::jsonb, false)`);
  await adim("siparişler", `insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih, defter_tercihi) values
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17', 'Resmi'), ('ss-2', 'SS-2', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17', null),
    ('ss-ip', 'SS-IP', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17', null), ('as-0', 'ALS-1003', 'Alış', 'c-ted', 'Bekliyor', '2026-12-17', null)`);
  const kal = (id, sid, beden, miktar, fiyat, sira, ek) => ({ id, siparis_id: sid, urun_id: "u-sp", urun_ad: "SP Ayakkabı", renk: "Siyah", beden, miktar, birim: "Çift",
    fiyat, para_birimi: "USD", sira, ambalaj: { koli: 12 }, ek: { stk2: { varyant_id: V[beden], birim_id: BCF }, ...(ek || {}) } });
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-a", "ss-1", "40", 10, F_A, 0, { kalemNotu: "not-a" }), kal("sk-b", "ss-1", "41", 10, F_B, 1), kal("sk-c", "ss-1", "42", 5, 0, 2),
    kal("sk-d", "ss-1", "43", 8, null, 3), kal("sk-e", "ss-1", "40", 6, F_A, 4), kal("sk-f", "ss-1", "41", 7, F_B, 5),
    kal("sk-j", "ss-1", "40", 6, F_A, 6), kal("sk-k", "ss-1", "41", 6, F_B, 7), kal("sk-l", "ss-1", "40", 6, F_A, 8), kal("sk-n", "ss-2", "40", 6, F_A, 2),
    kal("sk-g", "ss-2", "40", 4, F_A, 0), kal("sk-h", "ss-2", "41", 9, F_B, 1), kal("sk-i", "ss-ip", "40", 3, F_A, 0)] } })]);
  // İptal: uygulamada yalnız bağları çözen işlemle (KR006) — burada sınama düzeneği olarak sunucu sahibi bağlantısıyla (kalem önceden eklendi).
  sql("update public.siparisler set durum = 'İptal' where id = 'ss-ip'");
  // Karşılanan > 0 (sınama düzeneği — sunucu sahibi; tek yazarı fiş defteri olduğundan uygulama yolu yok): sk-f 7'nin 2'si karşılanmış.
  sql("begin; select set_config('fis.kalem', 'acik', true); update public.siparis_kalemleri set karsilanan = 2 where id = 'sk-f'; commit;");
  return { hz, V, BCF, DM };
}

(async () => {
  yaz(`# satinalma_planla hedefli ölçüm (M7b2b); uygulama ${SURUM}; taban taze kur.sh`);
  const { hz, V, BCF, DM } = await hazirla();
  k_("H hazırlık (uygulama yolları, Yönetici oturumu)", hz.filter((x) => !x.endsWith(":ok")), []);
  k_("H 'siparis' mali gizlilik bayrağı açık", sql("select public.mali_gizlilik_etkin('siparis')"), "t");
  k_("H sk-f karşılanan 2 (düzenek)", kalemJ("sk-f").karsilanan, 2);
  k_("H işlev hakları: anon yok, authenticated var",
    sql("select has_function_privilege('anon', 'public.satinalma_planla(jsonb)', 'execute') || '/' || has_function_privilege('authenticated', 'public.satinalma_planla(jsonb)', 'execute')"), "false/true");
  const skaOnce = kalemJ("sk-a");

  yaz("## 1. Kısmi planlama — fiyat görmeyen kullanıcı (cg), satış kalemi bölünür");
  const p1 = yuk({ kalemler: [{ id: "sk-a", miktar: 4, kalan: true }] });
  const r1 = await planla("cg", p1);
  k_("1 sonuç", sonucKodu(r1), "ok");
  if (!r1.ok) gozlem("1 ileti", r1.ileti);
  const no1 = r1.ok ? r1.d.numaralar["«ALS1»"] : null;
  k_("1 numara (ALS-1003 var → en büyük + 1)", no1, "ALS-1004");
  k_("1 yanıtta fiyat / tutar yok", JSON.stringify(r1.d || {}).includes(String(F_A)) || /fiyat/i.test(JSON.stringify(r1.d || {})), false);
  const a1 = kalemJ("sk-a"), kk1 = kalemJ(p1.kalemler[0].kalanKalemId), ak1 = kalemJ(p1.kalemler[0].alisKalemId);
  k_("1 kaynak: miktar 4, bağ Satınalma + numara, fiyat / pb / ek / ambalaj aynen",
    [a1.miktar, a1.plan, a1.fiyat, a1.pb, a1.ek, a1.birim], [4, { tip: "Satınalma", referansNo: no1 }, F_A, "USD", skaOnce.ek, "Çift"]);
  k_("1 kalan parça: miktar 6, bağ yok, karşılanan 0, fiyat / pb / ek / birim KAYNAKTAN, sıra yükten",
    kk1 && [kk1.miktar, kk1.plan, kk1.karsilanan, kk1.fiyat, kk1.pb, kk1.ek, kk1.birim, kk1.siparis, kk1.sira], [6, null, 0, F_A, "USD", skaOnce.ek, "Çift", "ss-1", 99]);
  k_("1 kalan parça ambalajı kaynaktan", sql(`select ambalaj::text from siparis_kalemleri where id = ${tirnak(p1.kalemler[0].kalanKalemId)}`), '{"koli": 12}');
  // ek: yalnız tanım kimliği tetikleyicisinin (tanim_kimlik_koru) eklediği renk / ölçü kimlikleri — satış kaleminin stk2 / notu KOPYALANMAZ.
  k_("1 alış kalemi: 40 × 4, fiyat NULL (satış fiyatı türetilmedi), pb TRY, ek yalnız tanım kimlikleri, bağ yok, sıra 0",
    ak1 && [ak1.miktar, ak1.fiyat, ak1.pb, ak1.ek, ak1.plan, ak1.sira, ak1.siparis], [4, null, "TRY", { olcuId: "b-40", renkId: "r-siyah" }, null, 0, p1.alislar[0].id]);
  k_("1 alış kalemi ambalajı yok", sql(`select coalesce(ambalaj::text, 'null') from siparis_kalemleri where id = ${tirnak(p1.kalemler[0].alisKalemId)}`), "null");
  k_("1 alış başlığı (tür, cari, durum, defter = satışın, not, ek)", JSON.parse(sql(`select json_build_object('no', siparis_no, 'tip', tip, 'cari', cari_id, 'durum', durum,
    'defter', defter_tercihi, 'not', not_metni, 'ek', ek, 'tarih', tarih)::text from siparisler where id = ${tirnak(p1.alislar[0].id)}`)),
    ({ no: no1, tip: "Alış", cari: "c-ted", durum: "Bekliyor", defter: "Resmi", not: "Kaynak: SS-1",
      ek: { olusturan: "sınama", teslimSayaci: 0, rezervasyonSiparisId: "ss-1" }, tarih: "2026-12-17" }));
  k_("1 toplam miktar korunur (4 + 6 = 10)", a1.miktar + (kk1 ? kk1.miktar : 0), 10);
  gozlem("1 işlem izi (islem_izi) satırı", sql("select count(*) from public.islem_izi where tablolar ?| array['siparisler', 'siparis_kalemleri']"));

  yaz("## 2. Aynı istekle tekrar");
  const s2 = sayilar();
  const r2 = await planla("cg", p1);
  k_("2a aynı istek + aynı içerik → ilk sonuç (zatenVar), yeni satır yok", [sonucKodu(r2), r2.ok && r2.d.zatenVar, r2.ok && r2.d.numaralar["«ALS1»"], sayilar()], ["ok", true, no1, s2]);
  await retOlc("2b aynı istek + farklı içerik", "cg", { ...p1, kalemler: [{ ...p1.kalemler[0], miktar: 3 }] }, "KR132");
  await retOlc("2c aynı istek, başka kullanıcının yetkisiz denemesi (kayıtlı sonuç dönmez)", "oku", p1, "42501");

  yaz("## 3. Tam planlama — Yönetici, alış fiyatıyla");
  const bOnce = kalemJ("sk-b");
  const p3 = yuk({ kalemler: [{ id: "sk-b", miktar: 10, fiyat: ALIS }] });
  const r3 = await planla("yon", p3);
  k_("3 sonuç + numara", [sonucKodu(r3), r3.ok && r3.d.numaralar["«ALS1»"]], ["ok", "ALS-1005"]);
  const b3 = kalemJ("sk-b");
  k_("3 kaynak bölünmedi: miktar 10, bağ, fiyat / ek aynen", [b3.miktar, b3.plan, b3.fiyat, b3.ek], [10, { tip: "Satınalma", referansNo: "ALS-1005" }, F_B, bOnce.ek]);
  k_("3 ss-1 kalem sayısı (9 tohum + 1 bölme; bölme yok → +0)", sql("select count(*) from siparis_kalemleri where siparis_id = 'ss-1'"), "10");
  k_("3 alış kalemi fiyatı = gönderilen alış fiyatı", kalemJ(p3.kalemler[0].alisKalemId).fiyat, ALIS);

  yaz("## 4. Kullanıcı yetkileri");
  const p4a = yuk({ kalemler: [{ id: "sk-c", miktar: 2, kalan: true, fiyat: 123.45 }] });
  const r4a = await planla("a", p4a);
  k_("4a yalnız alış gören: fiyatlı planlama kabul", sonucKodu(r4a), "ok");
  k_("4a sk-c fiyatı 0 (gerçek sıfır) kalan parçada da 0", [kalemJ("sk-c").fiyat, r4a.ok && kalemJ(p4a.kalemler[0].kalanKalemId).fiyat], [0, 0]);
  await retOlc("4b yalnız satış gören fiyat gönderir", "s", yuk({ kalemler: [{ id: "sk-d", miktar: 2, kalan: true, fiyat: 10 }] }), "KR168");
  await retOlc("4c fiyat görmeyen fiyat gönderir (0 dahil — değer bağımsız)", "cg", yuk({ kalemler: [{ id: "sk-d", miktar: 2, kalan: true, fiyat: 0 }] }), "KR168");
  await retOlc("4d sipariş kaydetme yetkisi yok", "oku", yuk({ kalemler: [{ id: "sk-d", miktar: 2, kalan: true }] }), "42501");
  const p4e = yuk({ kalemler: [{ id: "sk-d", miktar: 2, kalan: true }] });
  const r4e = await planla("s", p4e);
  k_("4e yalnız satış gören, fiyatsız: kabul; NULL fiyat iki parçada da NULL (0'a dönmez)", [sonucKodu(r4e), kalemJ("sk-d").fiyat, r4e.ok && kalemJ(p4e.kalemler[0].kalanKalemId).fiyat], ["ok", null, null]);

  yaz("## 5. Bayat ekran / miktar / kaynak durumu (her biri: açık ret + bütünlük)");
  await retOlc("5a zaten planlanmış kalem (sk-b)", "yon", yuk({ kalemler: [{ id: "sk-b", miktar: 1, once: { miktar: 10, karsilanan: 0 } }] }), "KR131");
  await retOlc("5b önceki miktar bayat", "yon", yuk({ kalemler: [{ id: "sk-e", miktar: 2, kalan: true, once: { miktar: 7, karsilanan: 0 } }] }), "KR131");
  await retOlc("5c kalanı aşan miktar (kırpılmaz)", "yon", yuk({ kalemler: [{ id: "sk-e", miktar: 7 }] }), "KR132");
  await retOlc("5d kısmi ama kalan parça kimliği yok", "yon", yuk({ kalemler: [{ id: "sk-e", miktar: 2 }] }), "KR132");
  await retOlc("5e tam ama kalan parça kimliği var", "yon", yuk({ kalemler: [{ id: "sk-e", miktar: 6, kalan: true }] }), "KR132");
  await retOlc("5f karşılananı hesaba katmadan aşma (sk-f 7, karşılanan 2 → en çok 5)", "yon", yuk({ kalemler: [{ id: "sk-f", miktar: 6 }] }), "KR132");
  await retOlc("5g olmayan kalem", "yon", yuk({ kalemler: [{ id: "sk-yok", miktar: 1, once: { miktar: 1, karsilanan: 0 } }] }), "KR130");
  await retOlc("5h kalem başka siparişin (ss-2'nin kalemi ss-1 diye)", "yon", yuk({ kalemler: [{ id: "sk-h", miktar: 1, kalan: true }] }), "KR132");
  await retOlc("5i iptal edilmiş sipariş", "yon", yuk({ siparisId: "ss-ip", kalemler: [{ id: "sk-i", miktar: 1, kalan: true }] }), "KR006");
  await retOlc("5j alış siparişinden planlama", "yon", yuk({ siparisId: "as-0", kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), "KR132");
  await retOlc("5k pasif tedarikçi", "yon", yuk({ cariId: "c-pas", kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), "KR132");
  await retOlc("5l müşteri carisi", "yon", yuk({ cariId: "c-mus", kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), "KR132");
  await retOlc("5m olmayan cari", "yon", yuk({ cariId: "c-yok", kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), "KR130");
  await retOlc("5n yeni kimlik zaten var (alış kimliği = ss-2)", "yon", yuk({ alisId: "ss-2", kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), "KR132");
  await retOlc("5o miktar 7 ondalık", "yon", yuk({ kalemler: [{ id: "sk-e", miktar: 1.0000001, kalan: true }] }), "KR132");
  await retOlc("5p istek kimliği yok", "yon", { ...yuk({ kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }), istek: "" }, "22023");
  const r5q = await planla("yon", yuk({ cariId: "c-her", kalemler: [{ id: "sk-f", miktar: 5 }] }));
  k_("5q karşılananlı tam planlama (5 = 7 − 2), Her İkisi carisi: kabul, miktar 7 kalır", [sonucKodu(r5q), kalemJ("sk-f").miktar, kalemJ("sk-f").karsilanan], ["ok", 7, 2]);

  yaz("## 6. Ara yazmada ret → hepsi geri alınır (alış başlığı + alış kalemi + kaynak güncellemesi yazılmışken kalan parça reddedilir)");
  sql(`create function public.sinama_patlat() returns trigger language plpgsql as $f$ begin if new.id like 'kk-patla%' then raise exception 'SINAMA: kalan parça reddedildi'; end if; return new; end $f$;
       create trigger zz_sinama_patlat before insert on public.siparis_kalemleri for each row execute function public.sinama_patlat();`);
  const p6 = yuk({ kalemler: [{ id: "sk-e", miktar: 2, kalan: true }] });
  p6.kalemler[0].kalanKalemId = "kk-patla-1";
  await retOlc("6 tetikleyici reddi", "yon", p6, "P0001");
  k_("6 alış siparişi / alış kalemi / istek kaydı yok", sql(`select (select count(*) from siparisler where id = ${tirnak(p6.alislar[0].id)}) || '/' ||
    (select count(*) from siparis_kalemleri where id = ${tirnak(p6.kalemler[0].alisKalemId)}) || '/' || (select count(*) from pln_istek where istek = ${tirnak(p6.istek)})`), "0/0/0");
  sql("drop trigger zz_sinama_patlat on public.siparis_kalemleri; drop function public.sinama_patlat();");

  yaz("## 7. Numara: çöp ve istemci tabanı");
  sql("insert into public.cop (id, tur, baslik, veri) values ('cop-sp', 'siparis', 'ALS-1500', '{\"siparisNo\": \"ALS-1500\"}'::jsonb)");
  const r7a = await planla("yon", yuk({ kalemler: [{ id: "sk-e", miktar: 1, kalan: true }] }));
  k_("7a çöpteki ALS-1500 → ALS-1501", r7a.ok && r7a.d.numaralar["«ALS1»"], "ALS-1501");
  const r7c = await planla("yon", yuk({ kalemler: [{ id: "sk-l", miktar: 1, kalan: true }], noTaban: "2000" }));
  k_("7b istemci tabanı 2000 → ALS-2001", r7c.ok && r7c.d.numaralar["«ALS1»"], "ALS-2001");

  yaz("## 8. Eşzamanlı planlama (iki ayrı bağlantı)");
  const b1 = await yeniBag(), b2 = await yeniBag();
  // 8a aynı kalem, iki farklı istek: birincisi işlemi açık tutar; ikincisi bekler, birincinin işlemi bitince bayat önceki hâlle KR131.
  const gOnce = once("sk-g");
  const p8a = yuk({ siparisId: "ss-2", kalemler: [{ id: "sk-g", miktar: 1, kalan: true, once: gOnce }] });
  const p8b = yuk({ siparisId: "ss-2", kalemler: [{ id: "sk-g", miktar: 2, kalan: true, once: gOnce }] });
  await oturumAc(b1, "yon");
  const x1 = await b1.query("select public.satinalma_planla($1::jsonb) r", [JSON.stringify(p8a)]);
  let ikinciBitti = false;
  const ikinci = planla("cg", p8b, b2).then((r) => { ikinciBitti = true; return r; });
  await new Promise((r) => setTimeout(r, 1200));
  k_("8a ikinci çağrı birincinin işlemi açıkken bekliyor", ikinciBitti, false);
  await b1.query("commit");
  const y8 = await ikinci;
  k_("8a birinci kabul, ikinci KR131 (çift planlama yok)", [x1.rows[0].r.zatenVar, sonucKodu(y8)], [false, "KR131"]);
  k_("8a sk-g tek bağ, toplam miktar 4 korunur", sql(`select count(*) filter (where planlama is not null) || '/' || sum(miktar)::float8 from siparis_kalemleri where id in ('sk-g', ${tirnak(p8a.kalemler[0].kalanKalemId)}, ${tirnak(p8b.kalemler[0].kalanKalemId)})`), "1/4");
  // 8b farklı siparişler aynı anda: numaralar ayrı ve ardışık (numara kilidi).
  const p8c = yuk({ siparisId: "ss-2", kalemler: [{ id: "sk-n", miktar: 1, kalan: true }] });
  const p8d = yuk({ siparisId: "ss-1", kalemler: [{ id: "sk-j", miktar: 1, kalan: true }] });
  await oturumAc(b1, "yon");
  const x3 = await b1.query("select public.satinalma_planla($1::jsonb) r", [JSON.stringify(p8c)]);
  let dorduncuBitti = false;
  const dorduncu = planla("cg", p8d, b2).then((r) => { dorduncuBitti = true; return r; });
  await new Promise((r) => setTimeout(r, 1200));
  k_("8b farklı sipariş: numara kilidinde bekliyor", dorduncuBitti, false);
  await b1.query("commit");
  const y8d = await dorduncu;
  k_("8b iki numara ayrı ve ardışık", [x3.rows[0].r.numaralar["«ALS1»"], y8d.ok && y8d.d.numaralar["«ALS1»"]], ["ALS-2003", "ALS-2004"]);
  // 8c aynı istek iki bağlantıdan aynı anda: ikincisi birincinin sonucunu alır.
  const p8e = yuk({ siparisId: "ss-2", kalemler: [{ id: "sk-h", miktar: 1, kalan: true }] });
  await oturumAc(b1, "yon");
  const x5 = await b1.query("select public.satinalma_planla($1::jsonb) r", [JSON.stringify(p8e)]);
  const besinci = planla("yon", p8e, b2);
  await new Promise((r) => setTimeout(r, 800));
  await b1.query("commit");
  const y8e = await besinci;
  k_("8c aynı istek eşzamanlı: ikincisi zatenVar, aynı numara", [x5.rows[0].r.zatenVar, y8e.ok && y8e.d.zatenVar, y8e.ok && y8e.d.numaralar["«ALS1»"] === x5.rows[0].r.numaralar["«ALS1»"]], [false, true, true]);
  // 8d birinci geri alınırsa (rollback) ikinci kabul edilir — bekleyen istek kaybolmaz, yarım kayıt kalmaz.
  const kOnce = once("sk-k");
  const p8f = yuk({ kalemler: [{ id: "sk-k", miktar: 1, kalan: true, once: kOnce }] });
  const p8g = yuk({ kalemler: [{ id: "sk-k", miktar: 2, kalan: true, once: kOnce }] });
  await oturumAc(b1, "yon");
  await b1.query("select public.satinalma_planla($1::jsonb) r", [JSON.stringify(p8f)]);
  const yedinci = planla("yon", p8g, b2);
  await new Promise((r) => setTimeout(r, 800));
  await b1.query("rollback");
  const y8g = await yedinci;
  k_("8d birinci geri alındı → ikinci kabul; birincinin alışı yok", [sonucKodu(y8g), sql(`select count(*) from siparisler where id = ${tirnak(p8f.alislar[0].id)}`)], ["ok", "0"]);
  await b1.end(); await b2.end();


  yaz("## 10. B-1b — alış fiyatı yok / null / açık 0 / pozitif; çok kalemli iki alışlı tek çağrı; fatura eksik fiyatla kesinleşmez");
  const kal3 = (id, beden, miktar, fiyat, sira) => ({ id, siparis_id: "ss-3", urun_id: "u-sp", urun_ad: "SP Ayakkabı", renk: "Siyah", beden, miktar, birim: "Çift",
    fiyat, para_birimi: "USD", sira, ek: { stk2: { varyant_id: V[beden], birim_id: BCF } } });
  const h10 = [
    await oturum("yon", "insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('ss-3', 'SS-3', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17') returning id"),
    await oturum("yon", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [kal3("sk-p1", "40", 10, F_A, 0), kal3("sk-p2", "41", 10, F_B, 1),
      kal3("sk-p3", "42", 5, F_A, 2), kal3("sk-p4", "43", 8, F_B, 3), kal3("sk-p5", "40", 6, F_A, 4)] } })]) ];
  k_("10 hazırlık (ss-3, 5 kalem; Yönetici oturumu)", h10.map(sonucKodu), ["ok", "ok"]);
  const n10 = ++sayac;
  const p10 = { istek: yeniIstek(), siparisId: "ss-3", cariId: "c-ted", tarih: "2026-12-17", olusturuldu: "2026-12-17T11:00:00.000Z", olusturan: "sınama",
    alislar: [{ yer: "«ALS1»", id: `als10-${n10}-1` }, { yer: "«ALS2»", id: `als10-${n10}-2` }],
    kalemler: [
      { id: "sk-p1", miktar: 10, once: once("sk-p1"), alis: "«ALS1»", alisKalemId: "ak10-yok" },                                          // fiyat anahtarı YOK
      { id: "sk-p2", miktar: 4, once: once("sk-p2"), alis: "«ALS1»", alisKalemId: "ak10-null", kalanKalemId: "kk10-p2", kalanSira: 2, fiyat: null }, // açık null
      { id: "sk-p3", miktar: 5, once: once("sk-p3"), alis: "«ALS2»", alisKalemId: "ak10-sifir", fiyat: 0 },                                // açık 0
      { id: "sk-p4", miktar: 3, once: once("sk-p4"), alis: "«ALS2»", alisKalemId: "ak10-poz", kalanKalemId: "kk10-p4", kalanSira: 5, fiyat: 25.5 } ] }; // pozitif
  const s10 = sayilar();
  const r10 = await planla("yon", p10);
  k_("10a tek çağrı: 4 kalem, 2 alış — kabul", sonucKodu(r10), "ok");
  if (!r10.ok) gozlem("10a ileti", r10.ileti);
  const nA = r10.ok ? r10.d.numaralar["«ALS1»"] : null, nB = r10.ok ? r10.d.numaralar["«ALS2»"] : null;
  k_("10a iki ayrı ardışık numara", r10.ok && [nA, nB, Number(nB.slice(4)) - Number(nA.slice(4))], r10.ok && [nA, nB, 1]);
  k_("10a alış kalemi fiyatı: yok → NULL, açık null → NULL, açık 0 → 0, pozitif → 25.5 (sıfıra dönen yok)",
    ["ak10-yok", "ak10-null", "ak10-sifir", "ak10-poz"].map((id) => { const x = kalemJ(id); return x && x.fiyat; }), [null, null, 0, 25.5]);
  k_("10a alış kalemleri doğru alışta, alış içi sıra 0,1 / 0,1",
    ["ak10-yok", "ak10-null", "ak10-sifir", "ak10-poz"].map((id) => { const x = kalemJ(id); return x && `${x.siparis}#${x.sira}`; }),
    [`als10-${n10}-1#0`, `als10-${n10}-1#1`, `als10-${n10}-2#0`, `als10-${n10}-2#1`]);
  k_("10a satış bağları: p1 ALS1 tam, p2 ALS1 kısmi 4, p3 ALS2 tam, p4 ALS2 kısmi 3; p5 dokunulmadı",
    ["sk-p1", "sk-p2", "sk-p3", "sk-p4", "sk-p5"].map((id) => { const x = kalemJ(id); return `${x.miktar}|${x.plan ? x.plan.referansNo : "-"}`; }),
    [`10|${nA}`, `4|${nA}`, `5|${nB}`, `3|${nB}`, "6|-"]);
  k_("10a kalan parçalar: miktar ve SATIŞ fiyatı kaynaktan (p2 6 × F_B, p4 5 × F_B), bağ yok",
    ["kk10-p2", "kk10-p4"].map((id) => { const x = kalemJ(id); return x && [x.miktar, x.fiyat, x.plan]; }), [[6, F_B, null], [5, F_B, null]]);
  k_("10a satır sayısı: +2 alış, +4 alış kalemi, +2 kalan parça, +1 istek", (() => { const [a, b, c2] = s10.split("/").map(Number); return [a + 2, b + 6, c2 + 1].join("/"); })(), sayilar());
  yaz("### 10b aynı istekle tekrar (yanıt kaybı sonrası yeniden deneme)");
  const s10b = sayilar();
  const r10b = await planla("yon", p10);
  k_("10b zatenVar, aynı numaralar, yeni satır yok", [sonucKodu(r10b), r10b.ok && r10b.d.zatenVar, r10b.ok && r10b.d.numaralar["«ALS1»"], r10b.ok && r10b.d.numaralar["«ALS2»"], sayilar()],
    ["ok", true, nA, nB, s10b]);
  yaz("### 10c çok kalemli çağrıda bir kalem bayat → hiçbiri yazılmaz");
  await retOlc("10c p5 geçerli + p1 zaten planlanmış", "yon", { istek: yeniIstek(), siparisId: "ss-3", cariId: "c-ted", alislar: [{ yer: "«ALS1»", id: "als10c" }],
    kalemler: [{ id: "sk-p5", miktar: 2, once: once("sk-p5"), alis: "«ALS1»", alisKalemId: "ak10c-1", kalanKalemId: "kk10c-1", kalanSira: 9, fiyat: 1 },
      { id: "sk-p1", miktar: 1, once: { miktar: 10, karsilanan: 0 }, alis: "«ALS1»", alisKalemId: "ak10c-2" }] }, "KR131");
  k_("10c p5 dokunulmadı", (() => { const x = kalemJ("sk-p5"); return [x.miktar, x.plan]; })(), [6, null]);
  yaz("### 10d fiyat görmeyen kullanıcı: açık null kabul (NULL yazılır), sayı (0 dahil) KR168 — gizli fiyat gönderme yasağı değişmedi");
  await retOlc("10d cg fiyat 0", "cg", { istek: yeniIstek(), siparisId: "ss-3", cariId: "c-ted", alislar: [{ yer: "«ALS1»", id: "als10d0" }],
    kalemler: [{ id: "sk-p5", miktar: 2, once: once("sk-p5"), alis: "«ALS1»", alisKalemId: "ak10d0", kalanKalemId: "kk10d0", kalanSira: 9, fiyat: 0 }] }, "KR168");
  const r10d = await planla("cg", { istek: yeniIstek(), siparisId: "ss-3", cariId: "c-ted", alislar: [{ yer: "«ALS1»", id: "als10d" }],
    kalemler: [{ id: "sk-p5", miktar: 2, once: once("sk-p5"), alis: "«ALS1»", alisKalemId: "ak10d", kalanKalemId: "kk10d", kalanSira: 9, fiyat: null }] });
  k_("10d cg açık null: kabul, alış kalemi NULL, kalan parça satış fiyatı F_A", [sonucKodu(r10d), r10d.ok && kalemJ("ak10d").fiyat, r10d.ok && kalemJ("kk10d").fiyat], ["ok", null, F_A]);

  yaz("### 10e eksik fiyatlı alış kaleminde mal kabul yapılır; fatura hazırlanmaz; fiyat girilince hazırlanır; kaynak fiyat silinirse onay reddedilir");
  const ist10 = (o) => `sp10-${o}-${process.pid}-${++sayac}`;
  const kabulEt = async (alisId, alisKalemId, beden, miktar) => {
    const e = await oturum("yon", "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist10("esle"), kalem_id: alisKalemId, varyant_id: V[beden], birim_id: BCF, kalem_miktar: miktar,
      // Planlamanın açtığı alış kalemi varyant / birim kimliği (ek.stk2) TAŞIMAZ (istemci de taşımıyordu) → eşleme kullanıcı doğrulamalı yoldan
      // (M2 M2117 kuralı; uygulamada mal kabul ekranındaki "doğrula" adımı). Bu sınamanın konusu değil; mevcut kural.
      dogrulama: true })]);
    if (!e.ok) return { esle: e };
    const k2 = await oturum("yon", "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist10("kbl"), tur: "siparisli", siparis_id: alisId, cari_id: "c-ted", depo_id: DM,
      satirlar: [{ alis_kalem_id: alisKalemId, varyant_id: V[beden], kaynak: "sayim", kabul: { girilen_miktar: miktar, birim_id: BCF } }] })]);
    const hid = k2.ok ? (await c.query("select alg_hareket_id h from stk2_kabul_satir where alis_kalem_id = $1 order by id desc limit 1", [alisKalemId])).rows[0] : null;
    return { esle: e, kabul: k2, hid: hid && hid.h };
  };
  const onizle = (hid, miktar) => oturum("yon", "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "alis", satirlar: [{ stok_hareket_id: hid, miktar }], defter: "Genel" })]);
  const kbYok = await kabulEt(`als10-${n10}-1`, "ak10-yok", "40", 10);
  k_("10e eksik fiyatlı kalem (ak10-yok): eşleme + mal kabul KABUL (fiziksel akış durmadı)", [sonucKodu(kbYok.esle), kbYok.kabul && sonucKodu(kbYok.kabul), !!kbYok.hid], ["ok", "ok", true]);
  if (kbYok.kabul && !kbYok.kabul.ok) gozlem("10e kabul ileti", kbYok.kabul.ileti);
  const o10 = sayilar();
  const fYok = kbYok.hid ? await onizle(kbYok.hid, 10) : { ok: false, kod: "hazırlık" };
  k_("10e eksik fiyatla fatura önizleme reddedildi (M2804)", sonucKodu(fYok), "M2804");
  gozlem("10e ileti", String(fYok.ileti || "").slice(0, 160));
  const fYokYaz = kbYok.hid ? await oturum("yon", "select stk2_alis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist10("af"), satirlar: [{ stok_hareket_id: kbYok.hid, miktar: 10 }],
    onizleme_iz: "x", defter: "Genel", tedarikci_belge_no: "SP10-T0" })]) : { ok: false, kod: "hazırlık" };
  k_("10e önizlemesiz doğrudan yazım da reddedildi; fatura satırı yok", [fYokYaz.ok, sql("select count(*) from stk2_fatura")], [false, "0"]);
  gozlem("10e doğrudan yazım kodu", fYokYaz.kod);
  k_("10e ret sonrası sipariş tabloları değişmedi", sayilar(), o10);
  const kbSif = await kabulEt(`als10-${n10}-2`, "ak10-sifir", "42", 5);
  const fSif = kbSif.hid ? await onizle(kbSif.hid, 5) : { ok: false, kod: "hazırlık" };
  k_("10e açık 0 fiyatlı kalem: mal kabul + önizleme kabul, toplam 0 (gerçek sıfır)", [kbSif.kabul && sonucKodu(kbSif.kabul), sonucKodu(fSif), fSif.ok && Number(fSif.d.toplam)], ["ok", "ok", 0]);
  const kbPoz = await kabulEt(`als10-${n10}-2`, "ak10-poz", "43", 3);
  const fPoz = kbPoz.hid ? await onizle(kbPoz.hid, 3) : { ok: false, kod: "hazırlık" };
  k_("10e pozitif fiyatlı kalem: önizleme 3 × 25,5 = 76,5 + %20 = 91,8", [kbPoz.kabul && sonucKodu(kbPoz.kabul), sonucKodu(fPoz), fPoz.ok && Number(fPoz.d.toplam)], ["ok", "ok", 91.8]);
  // Fiyatı tamamla: uygulama yolu (alt_yaz, Yönetici oturumu) — satırın bugünkü hâli + fiyat.
  const fiyatYaz = async (id, f) => { const satir = JSON.parse(sql(`select to_jsonb(k)::text from public.siparis_kalemleri k where id = ${tirnak(id)}`));
    return oturum("yon", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ ...satir, fiyat: f }] } })]); };
  const fy = await fiyatYaz("ak10-yok", 30);
  k_("10e Yönetici eksik fiyatı tamamlar (30) — uygulama yolu", [sonucKodu(fy), kalemJ("ak10-yok").fiyat], ["ok", 30]);
  if (!fy.ok) gozlem("10e fiyat yazımı ileti", fy.ileti);
  const fTam = kbYok.hid ? await onizle(kbYok.hid, 10) : { ok: false, kod: "hazırlık" };
  k_("10e fiyat girilince önizleme kabul: 10 × 30 = 300 + %20 = 360", [sonucKodu(fTam), fTam.ok && Number(fTam.d.toplam)], ["ok", 360]);
  const fTamYaz = fTam.ok ? await oturum("yon", "select stk2_alis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist10("af"), satirlar: [{ stok_hareket_id: kbYok.hid, miktar: 10 }],
    onizleme_iz: fTam.d.iz, defter: "Genel", tedarikci_belge_no: "SP10-T1" })]) : fTam;
  const FID = fTamYaz.ok ? fTamYaz.d.fatura_id : null;
  k_("10e bekleyen alış faturası yazıldı", [sonucKodu(fTamYaz), FID ? sql(`select durum from stk2_fatura where id = ${tirnak(FID)}`) : null], ["ok", "bekleyen"]);
  if (!fTamYaz.ok) gozlem("10e fatura yazım ileti", fTamYaz.ileti);
  const fsil = await fiyatYaz("ak10-yok", null);
  gozlem("10e bekleyen faturası olan kalemin fiyatını silme (alt_yaz)", [sonucKodu(fsil), String(fsil.ileti || "").slice(0, 140), kalemJ("ak10-yok").fiyat]);
  const on10 = FID ? await oturum("yon", "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist10("on"), fatura_id: FID })]) : { ok: false, kod: "hazırlık" };
  if (!FID) k_("10e onay ölçümü (bekleyen fatura yok — hazırlık)", false, true);
  else if (fsil.ok && kalemJ("ak10-yok").fiyat === null) {
    k_("10e kaynak fiyat silindikten sonra onay (kesinleştirme) REDDEDİLDİ, fatura bekleyen", [on10.ok, sql(`select durum from stk2_fatura where id = ${tirnak(FID)}`)], [false, "bekleyen"]);
    gozlem("10e onay ret", [on10.kod, String(on10.ileti || "").slice(0, 160)]);
    const fg = await fiyatYaz("ak10-yok", 30);
    const on10b = await oturum("yon", "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist10("on"), fatura_id: FID })]);
    k_("10e fiyat geri girilince onay kabul → kesin", [sonucKodu(fg), sonucKodu(on10b), sql(`select durum from stk2_fatura where id = ${tirnak(FID)}`)], ["ok", "ok", "kesin"]);
  } else {
    k_("10e fiyat silinemediyse onay yine geçerli fiyatla (kaynak eksik değil)", [sonucKodu(on10), kalemJ("ak10-yok").fiyat], ["ok", 30]);
  }

  yaz("## 11. B-1c — istek SAHİPLİĞİ: kayıtlı sonuç yalnız isteği yazan kullanıcıya; başka kullanıcı aynı istekle ne sonuç alır ne kayıt yapar");
  const p11 = { istek: yeniIstek(), siparisId: "ss-3", cariId: "c-ted", alislar: [{ yer: "«ALS1»", id: "als11" }],
    kalemler: [{ id: "kk10d", miktar: 1, once: once("kk10d"), alis: "«ALS1»", alisKalemId: "ak11", kalanKalemId: "kk11", kalanSira: 12, fiyat: 4.5 }] };
  const s11 = sayilar();
  const r11 = await planla("a", p11);
  k_("11a alış gören kullanıcı (a) yazar", [sonucKodu(r11), r11.ok && r11.d.zatenVar], ["ok", false]);
  const n11 = r11.ok ? r11.d.numaralar["«ALS1»"] : null;
  k_("11a istek kaydının sahibi a (pln_istek.kullanici = a'nın sub'ı)", sql(`select kullanici::text from pln_istek where istek = ${tirnak(p11.istek)}`), sub(K.a.eposta));
  const s11a = sayilar();
  await retOlc("11b başka kullanıcı (s, sipariş kaydetme yetkili) AYNI istek + AYNI gövde", "s", p11, "M2426");
  await retOlc("11b Yönetici AYNI istek + AYNI gövde (yönetici de başkasının isteğini gönderemez)", "yon", p11, "M2426");
  await retOlc("11c başka kullanıcı aynı istek FARKLI gövde → yine M2426 (içerik farkı bile söylenmez)", "s", { ...p11, cariId: "c-yok" }, "M2426");
  k_("11b-c satır sayısı değişmedi", sayilar(), s11a);
  const r11d = await planla("a", p11);
  k_("11d sahibi aynı istekle yeniden gönderir → zatenVar, aynı numara, tek alış (yeni satır yok)",
    [sonucKodu(r11d), r11d.ok && r11d.d.zatenVar, r11d.ok && r11d.d.numaralar["«ALS1»"], sayilar()], ["ok", true, n11, s11a]);
  k_("11d toplam etki tek alış: +1 alış, +1 alış kalemi, +1 kalan parça, +1 istek",
    (() => { const [x, y, z] = s11.split("/").map(Number); return [x + 1, y + 2, z + 1].join("/"); })(), sayilar());
  k_("11d bu istekle açılmış alış siparişi sayısı 1", sql("select count(*) from siparisler where id = 'als11'"), "1");
  const r11e = await oturum("s", "select count(*) from pln_istek");
  k_("11e istek defteri istemciye kapalı (doğrudan okuma reddi)", sonucKodu(r11e), "42501");

  yaz("## 9. Son durum");
  const toplam = sql(`select string_agg(id || ':' || (miktar::float8)::text || '|' || coalesce(fiyat::text, 'null') || coalesce('|' || (planlama->>'referansNo'), ''), ',' order by id)
    from siparis_kalemleri where siparis_id in ('ss-1', 'ss-2')`);
  gozlem("9 satış kalemleri", toplam);
  k_("9 satış miktar toplamları korunur (ss-1: 10+10+5+8+6+7+6+6+6 = 64; ss-2: 4+9+6 = 19)",
    sql("select string_agg(siparis_id || '=' || (sum)::float8, ',' order by siparis_id) from (select siparis_id, sum(miktar) from siparis_kalemleri where siparis_id in ('ss-1','ss-2') group by 1) q"),
    "ss-1=64,ss-2=19");
  k_("9 fiyatlı kaynaktan bölünen her parçanın fiyatı kaynakla aynı (null'a / 0'a dönen yok)",
    sql(`select count(*) from siparis_kalemleri k where siparis_id in ('ss-1','ss-2') and urun_id = 'u-sp'
      and ((beden = '40' and fiyat is distinct from ${F_A}) or (beden = '41' and fiyat is distinct from ${F_B}))`), "0");
  k_("9 her alış kaleminin planlanan miktarı satış bağlarıyla eşleşir",
    sql(`select count(*) from (select s.planlama->>'referansNo' no, sum(s.miktar - coalesce(s.karsilanan,0)) m from siparis_kalemleri s where s.planlama->>'tip' = 'Satınalma' group by 1) a
      full join (select o.siparis_no no, sum(k.miktar) m from siparis_kalemleri k join siparisler o on o.id = k.siparis_id where o.tip = 'Alış' and o.id <> 'as-0' group by 1) b using (no)
      where a.m is distinct from b.m`), "0");

  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  fs.writeFileSync(CIKTI, satirlar.join("\n").replace(/tk_sp_[0-9]+/g, "tk_sp_<pid>") + "\n");
  await c.end();
  if (!process.env.SP_TUT) execSync(`${PSQL} -d postgres -c "drop database if exists ${DB}"`);
  process.exit(kalan ? 2 : 0);
})().catch(async (e) => { console.error("HATA:", e && e.stack || e); try { await c.end(); } catch (_) {} process.exit(1); });
