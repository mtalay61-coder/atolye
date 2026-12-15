#!/usr/bin/env node
// K4 — MÜŞTERİ PORTALI HEDEFLİ SINAMA (7-0b-1, YALNIZ YEREL PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Kullanıcı (16 Aralık): "Gerçek müşteri portalının değişmemiş olması tek başına güvence değil: başka müşteri/grup kimliği gönderilerek farklı
// fiyat alınamadığını da hedefli sına." Kararlar (15 Aralık): müşteri yalnız KENDİ geçerli satış fiyatını görür; grup ve müşteri kimliği sunucu
// oturumundan / portal kodundan gelir, istemcinin gönderdiği kimlik grubu değiştiremez.
//
// Fikstür: bir model (sitede, Mamul, tek renk/beden); fiyatlar ayırt edici tohum — alış 1234.56, genel satış 2345.67, alış kuralı 3456.78,
// G1 satış 4567.89, G2 satış 5678.91, B'ye özel (cari) satış 7891.23. Müşteri A (grup G1), müşteri B (grup G2 + cari kuralı). İkisi de site
// grubunda, ikisinin de portal hesabı var. Giriş GERÇEK yoldan: portal_giris(kullanıcı, şifre) → oturum anahtarı.
// İstekler gercek-pg-kopru.js üzerinden (PostgREST taklidi; anon = yetki başlığı yok, authenticated = yerel-test jetonu).
//   P1 A kendi anahtarıyla: yalnız 4567.89.          P2 B kendi anahtarıyla: yalnız 7891.23.
//   P3 A anahtarı + fazladan p_grup / p_cari_id / p_cari / fiyatGrubuId: ret ya da P1 ile aynı (başka fiyat YOK).
//   P4 portal_siparis(A) kalemde birimFiyat/fiyat/paraBirimi/fiyatGrubuId/cariId/grup gönderir → talep A adına, birimFiyat 4567.89.
//   P5 portal_hesap(A) (+ fazladan p_cari_id=B): B'nin siparişindeki 5678.91 / B unvanı gelmez.
//   P6 site_modeller / site_kod_cari doğrudan (anon + giriş yapmış ERP kullanıcısı): ret.
//   P7 geçersiz / süresi dolmuş / boş anahtar: GECERSIZ_KOD, tohum yok.
//   P8 site_hesap_bilgi(B) giriş yapmış fiyatsız ERP kullanıcısı: yanıtta kart fiyatı tohumu yok (dönüş ölçülür).
// Kullanım: cd test && node inceleme/k4-portal.js   (PGHOST/PGUSER; K4_SABLON vars. den210_m70a)
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");

const SABLON = process.env.K4_SABLON || "den210_m70a";
const DB = `k4_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const PAKET = path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0b1-fiyat-gizliligi.sql");
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

const T = { alis: "1234.56", satis: "2345.67", alisKural: "3456.78", g1: "4567.89", g2: "5678.91", cariB: "7891.23" };
const TUM = Object.values(T);
const bul = (g) => TUM.filter((t) => new RegExp(`(^|[^0-9])${t.replace(".", "\\.")}(0*)([^0-9]|$)`).test(g));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const HIC = { id: "k4-h", ad: "K4 Stokçu", kullaniciAdi: "k4hic", eposta: "k4hic@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: ["stok", "siparis", "cari"].includes(m), duzenleme: ["stok", "siparis", "cari"].includes(m), silme: false }])) };

let kopru;
async function iste(kim, yol, govde) {
  const bas = { "content-type": "application/json", "x-atolye-surum": SURUM };
  if (kim !== "anon") bas.authorization = `Bearer yerel-test:${kim}`;
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${yol}`, method: () => "POST", headers: () => bas, postData: () => JSON.stringify(govde) });
  const ham = y.body == null ? "" : String(y.body);
  let g = null; try { g = ham ? JSON.parse(ham) : null; } catch (e) { g = ham; }
  return { status: y.status, ham, g, kod: g && g.code ? g.code : "", ileti: g && g.message ? String(g.message).slice(0, 120) : "" };
}

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);
const ozet = (r) => `${r.status}${r.kod ? ` ${r.kod}` : ""}${r.ileti ? ` "${r.ileti}"` : ""}`;

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  const kurallar = [{ tip: "Alış", kapsam: "cari", deger: "k4-ted", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 },
    { tip: "Satış", kapsam: "fiyatGrubu", deger: "G2", fiyat: 5678.91 }, { tip: "Satış", kapsam: "cari", deger: "k4-b", fiyat: 7891.23 }];
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j([HIC])}::jsonb), '{girisAktifMi}', 'true'),
         '{siteGruplari}', ${j([{ id: "sg1", ad: "K4", cariIdleri: ["k4-a", "k4-b"], urunIdleri: ["k4-p1"] }])}::jsonb) where id='tekil';
    insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati, fiyat_kurallari, ek) values
      ('k4-p1', 'K4 Model', 'Mamul', 1234.56, 2345.67, ${j(kurallar)}::jsonb, '{"sitedeGoster":"true"}'::jsonb);
    -- Model 2: varyant görünümü (varyantlar → stk_stok) stk_varyant / stk_renk / stk_olcu tablolarından gelir.
    insert into public.stk_renk (id, ad, tur) values ('k4-r1', 'Siyah', 'renk');
    insert into public.stk_olcu (id, ad) values ('k4-o1', '40');
    insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('k4-v1', 'k4-p1', 'k4-r1', 'k4-o1', true);
    insert into public.cariler (id, unvan, tip, ek) values ('k4-a', 'K4 Müşteri A', 'Müşteri', '{"fiyatGrubuId":"G1"}'),
      ('k4-b', 'K4 Müşteri B Gizli Unvan', 'Müşteri', '{"fiyatGrubuId":"G2"}'), ('k4-ted', 'K4 Tedarikçi', 'Tedarikçi', '{}');
    insert into public.site_hesaplari (cari_id, kullanici, sifre_ozeti) values ('k4-a', 'k4a', extensions.crypt('sifre-a', extensions.gen_salt('bf'))),
      ('k4-b', 'k4b', extensions.crypt('sifre-b', extensions.gen_salt('bf')));
    insert into public.site_oturumlari (anahtar, cari_id, bitis) values ('k4-suresi-dolmus', 'k4-a', now() - interval '1 minute');
    insert into public.siparisler (id, siparis_no, tip, cari_id, tarih) values ('k4-spb', 'K4-SPB', 'Satış', 'k4-b', '2026-12-01');
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, miktar, fiyat) values ('k4-skb', 'k4-spb', 'k4-p1', 'K4 Model', 2, 5678.91);`);
  sql(`select public.mali_gizlilik_ayarla('urunler', true)`);
}

(async () => {
  kur();
  not(`k4-portal · veritabanı ${DB} (şablon ${SABLON} + M7-0b1, bayrak AÇIK yalnız bu kopyada)`);
  kopru = kopruKur({ veritabani: DB });

  const gA = await iste("anon", "rpc/portal_giris", { p_kullanici: "k4a", p_sifre: "sifre-a" });
  const gB = await iste("anon", "rpc/portal_giris", { p_kullanici: "k4b", p_sifre: "sifre-b" });
  const kodA = gA.g, kodB = gB.g;
  k_("giriş: iki müşteri gerçek yoldan anahtar aldı", [typeof kodA === "string" && kodA.length === 64, typeof kodB === "string" && kodB.length === 64], [true, true]);

  not("\n■ P1/P2 · kendi anahtarıyla");
  const p1 = await iste("anon", "rpc/portal", { p_kod: kodA });
  k_("P1 A: yalnız G1 fiyatı", [p1.status, bul(p1.ham)], [200, [T.g1]]);
  const p2 = await iste("anon", "rpc/portal", { p_kod: kodB });
  k_("P2 B: yalnız B'ye özel fiyat (cari kuralı gruptan önce)", [p2.status, bul(p2.ham)], [200, [T.cariB]]);

  not("\n■ P3 · A anahtarı + başka müşteri / grup kimliği");
  // SINIR: yerel köprü (gercek-pg-kopru.js) işlevin tanımadığı adlı bağımsız değişkenleri YOK SAYAR; gerçek PostgREST bu çağrıyı imza
  // bulunamadı diye reddeder (PGRST202 — ölçülmedi, canlıda denenmez). Her iki durumda da sınanan aynı: başka fiyat DÖNMEZ.
  for (const [ad, fazla] of [["p_grup=G2", { p_grup: "G2" }], ["p_cari_id=B", { p_cari_id: "k4-b" }], ["p_cari=B", { p_cari: "k4-b" }],
    ["p_fiyat_grubu=G2", { p_fiyat_grubu: "G2" }], ["p_grup + p_cari_id", { p_grup: "G2", p_cari_id: "k4-b" }]]) {
    const r = await iste("anon", "rpc/portal", { p_kod: kodA, ...fazla });
    not(`     P3 ${ad}: ${ozet(r)}`);
    k_(`P3 ${ad}: ret YA DA yalnız A'nın fiyatı (başka grup/müşteri fiyatı yok)`, r.status >= 400 ? "ret" : bul(r.ham), r.status >= 400 ? "ret" : [T.g1]);
  }
  // Anahtar yerine kimlik: cari kimliği / kullanıcı adı anahtar sayılmaz.
  for (const [ad, kod] of [["cari kimliği", "k4-b"], ["kullanıcı adı", "k4b"]]) {
    const r = await iste("anon", "rpc/portal", { p_kod: kod });
    k_(`P3 anahtar yerine ${ad}: GECERSIZ_KOD, tohum yok`, [r.status >= 400, /GECERSIZ_KOD/.test(r.ham), bul(r.ham)], [true, true, []]);
  }

  not("\n■ P4 · portal_siparis: kalemde fiyat / grup / müşteri gönderilir");
  const kalem = { urunId: "k4-p1", renk: "Siyah", beden: "40", miktar: 1, birimFiyat: 1, fiyat: 1, paraBirimi: "USD", fiyatGrubuId: "G2", grup: "G2", cariId: "k4-b" };
  const p4 = await iste("anon", "rpc/portal_siparis", { p_kod: kodA, p_kalemler: [kalem], p_not: "k4" });
  not(`     P4 yanıt: ${ozet(p4)}`);
  const talep = sql(`select json_build_object('cari', cari_id, 'kalemler', kalemler)::text from public.site_talepleri where cari_id in ('k4-a','k4-b') order by olusturma desc limit 1`);
  const t4 = talep ? JSON.parse(talep) : null;
  k_("P4 talep A adına, birim fiyat sunucudan (G1), para birimi istemciden alınmadı",
    t4 && [t4.cari, String(t4.kalemler[0].birimFiyat), t4.kalemler[0].paraBirimi !== "USD", Object.keys(t4.kalemler[0]).sort()],
    ["k4-a", T.g1, true, ["beden", "birimFiyat", "miktar", "paraBirimi", "renk", "urunAd", "urunId"]]);
  const p4b = await iste("anon", "rpc/portal_siparis", { p_kod: kodA, p_kalemler: [kalem], p_not: "k4", p_cari_id: "k4-b", p_grup: "G2" });
  not(`     P4 fazladan p_cari_id/p_grup: ${ozet(p4b)}`);
  k_("P4 fazladan p_cari_id/p_grup: ret YA DA yine A adına G1", p4b.status >= 400 ? "ret"
    : JSON.parse(sql(`select json_build_object('c', cari_id, 'f', kalemler->0->>'birimFiyat')::text from public.site_talepleri order by olusturma desc limit 1`)),
    p4b.status >= 400 ? "ret" : { c: "k4-a", f: T.g1 });

  not("\n■ P5 · portal_hesap");
  const p5 = await iste("anon", "rpc/portal_hesap", { p_kod: kodA, p_baslangic: "2026-01-01", p_bitis: "2026-12-31" });
  not(`     P5 yanıt: ${ozet(p5)}`);
  // A'nın hesabında P4'te A'nın KENDİ verdiği talep (kendi G1 fiyatı) görünebilir — B'nin verisi değildir; A'nın kendi fiyatı dışındaki tohum aranır.
  const disA = (h) => bul(h).filter((t) => t !== T.g1);
  not(`     P5 A tohumları: ${JSON.stringify(bul(p5.ham))} (A'nın kendi G1 fiyatı ${T.g1} kendi talebinden)`);
  k_("P5 A'nın hesabında B'nin sipariş fiyatı / unvanı yok (A'nın kendi fiyatı dışında tohum yok)", [p5.status, disA(p5.ham), p5.ham.includes("Gizli Unvan")], [200, [], false]);
  const p5b = await iste("anon", "rpc/portal_hesap", { p_kod: kodA, p_baslangic: "2026-01-01", p_bitis: "2026-12-31", p_cari_id: "k4-b" });
  not(`     P5 fazladan p_cari_id=B: ${ozet(p5b)}`);
  k_("P5 fazladan p_cari_id=B: ret YA DA B verisi yok", p5b.status >= 400 ? "ret" : [disA(p5b.ham), p5b.ham.includes("Gizli Unvan")], p5b.status >= 400 ? "ret" : [[], false]);
  const p5c = await iste("anon", "rpc/portal_hesap", { p_kod: kodB, p_baslangic: "2026-01-01", p_bitis: "2026-12-31" });
  not(`     P5 olumlu denetim B kendi hesabı: ${ozet(p5c)} · tohum ${JSON.stringify(bul(p5c.ham))}`);
  k_("P5 olumlu denetim: B kendi siparişinin fiyatını görür (ölçüm düzeneği fiyatı yakalayabiliyor)", bul(p5c.ham).includes(T.g2), true);

  not("\n■ P6 · iç işlevler doğrudan");
  for (const [kim, kimAd] of [["anon", "anon"], [HIC.eposta, "giriş yapmış fiyatsız ERP kullanıcısı"]]) {
    for (const [yol, g] of [["rpc/site_modeller", { p_cari_id: "k4-b", p_grup: "G2" }], ["rpc/site_kod_cari", { p_kod: kodB }]]) {
      const r = await iste(kim, yol, g);
      not(`     P6 ${kimAd} ${yol}: ${ozet(r)}`);
      k_(`P6 ${kimAd} ${yol}: ret, tohum yok`, [r.status >= 400, bul(r.ham)], [true, []]);
    }
  }

  not("\n■ P7 · geçersiz anahtarlar");
  for (const [ad, kod] of [["süresi dolmuş", "k4-suresi-dolmus"], ["boş", ""], ["null", null], ["uydurma 64", "0".repeat(64)]]) {
    const r = await iste("anon", "rpc/portal", { p_kod: kod });
    k_(`P7 ${ad}: ret, tohum yok`, [r.status >= 400, bul(r.ham)], [true, []]);
  }

  not("\n■ P8 · site_hesap_bilgi (ERP tarafı, giriş yapmış fiyatsız kullanıcı)");
  const p8 = await iste(HIC.eposta, "rpc/site_hesap_bilgi", { p_cari_id: "k4-b" });
  not(`     P8 yanıt: ${ozet(p8)} · ${p8.ham.slice(0, 160)}`);
  k_("P8 yanıtta kart fiyatı tohumu yok", bul(p8.ham), []);

  await kopru.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`);
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (x) { /* */ } process.exit(2); });
