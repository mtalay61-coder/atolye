// 7-0b-1 — ÜRÜN KART FİYATI GİZLİLİĞİ SUNUCU ÖLÇÜMÜ (M7-0b1; yalnız yerel PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Plan: wplan stok-v2/tasarim/240 §12 (Ö-1…Ö-8). Kullanıcı (15 Aralık): "Bayrak yalnız sınama kopyalarında açılsın; işlem belgelerindeki
// kalan sızıntılar açık gösterilsin."
//
// YÖNTEM: değeri bilinen tohum fiyatlar (alış: 1234.56 / 3456.78 / 6789.12, satış: 2345.67 / 4567.89 / 5678.91 / 7891.23) ürün kartına,
// kopyalarına (çöp, arşiv, günlük) ve işlem belgesine (sipariş kalemi — Y7) konur; her rol her yoldan okur; YANIT GÖVDESİNDE tohum aranır.
// Rol başına "görmemesi gereken" tohum sayısı = sızıntı. İstekler gercek-pg-kopru.js ile (PostgREST gibi: JWT iddiaları + SET LOCAL ROLE).
//
// GRUPLAR:
//   G  — `gorebilir` rol rol (giriş kapalı, anon dahil).
//   O1 — yetkisiz doğrudan okuma: taban tablo (`select=*`, fiyat sütunu, `ek`, süzgeç / sıralama ile çıkarım, sayım).
//   O2 — alternatif yollar: urunler_oku, cop / cop_oku, silinen_arsiv / arsiv_oku, gunluk / gunluk_oku, eski görünümler, portal, vitrin,
//        hy_kart_kullanim_nedeni. Y7 (sipariş kalemi fiyatı) ayrı satırdır: "AÇIK — 7b / 7c", geçti SAYILMAZ.
//   O3 — gizli fiyatı ezmeden normal düzenleme + yetkisiz fiyat yazma reddi (KR167) + kısmi gizlilikte birleştirme + çöpe taşıma / geri
//        yükleme + yeni kart.
//   O5 — eski istemci / sürüm beyanı: aynı istek sürüm başlığı yokken, eskiyken, uydurmayken — çıktı aynı olmalı.
//   O6 — yetki kaydı ve bayrak: yetkisiz kullanıcı bayrağı kapatamaz, kendine izin veremez.
//   O7 — yan etkiler: reddedilen yazmada sürüm / günlük değişmez.
//   K  — bayrak KAPALI: bugünkü davranış (taban tablo okunur, tetikleyici bir şey yapmaz).
// Çıktı: satır başına JSON + "# özet" satırı. rc=2: sızıntı ya da kayıp ya da beklenmeyen sonuç (Y7 açıkları rc'yi etkilemez; ayrı sayılır).
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const SABLON = process.env.G7B2_SABLON || "den210_m70a";
const DB = `g7b2_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
// G7B2_PAKET: önce / sonra karşılaştırması için başka bir paket sürümü (ör. 925 hâli `git show eb91439f:…`).
const PAKET = process.env.G7B2_PAKET || path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0b1-fiyat-gizliligi.sql");
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

const ALIS = ["1234.56", "3456.78", "6789.12", "2468.13"];   // 4.: ek.fiyatGecmisi alış günlüğü (15 Aralık bulgusu)
const SATIS = ["2345.67", "4567.89", "5678.91", "7891.23", "3579.24"];   // 5.: ek.fiyatGecmisi satış günlüğü
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])), ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "g7-y", ad: "G7 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS) },
  iki: { id: "g7-i", ad: "G7 İkisi", kullaniciAdi: "g7iki", eposta: "g7iki@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis", "muhasebe"], { alisGor: true, satisGor: true }) },
  alis: { id: "g7-a", ad: "G7 Alışçı", kullaniciAdi: "g7alis", eposta: "g7alis@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis", "muhasebe"], { alisGor: true }) },
  satis: { id: "g7-s", ad: "G7 Satışçı", kullaniciAdi: "g7satis", eposta: "g7satis@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis", "muhasebe"], { satisGor: true }) },
  hic: { id: "g7-h", ad: "G7 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis", "muhasebe"]) },
};
// Rolün GÖRMEMESİ gereken tohumlar.
const yasak = (kim) => kim === "anon" ? [...ALIS, ...SATIS] : [...(K[kim].rol === "Yönetici" || (K[kim].yetkiler.fiyat || {}).alisGor ? [] : ALIS),
  ...(K[kim].rol === "Yönetici" || (K[kim].yetkiler.fiyat || {}).satisGor ? [] : SATIS)];
const bul = (govde, liste) => liste.filter((t) => new RegExp(`(^|[^0-9])${t.replace(".", "\\.")}(0*)([^0-9]|$)`).test(govde));

let kopru;
async function iste(kim, m, yol, govde, ek = {}) {
  const bas = { "content-type": "application/json", "x-atolye-surum": SURUM, ...(ek.basliklar || {}) };
  if (ek.surumYok) delete bas["x-atolye-surum"];
  if (kim !== "anon") bas.authorization = `Bearer yerel-test:${K[kim].eposta}`;
  if (ek.prefer) bas.prefer = ek.prefer;
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${yol}`, method: () => m, headers: () => bas, postData: () => (govde == null ? null : JSON.stringify(govde)) });
  const ham = y.body == null ? "" : String(y.body);
  let g = null; try { g = ham ? JSON.parse(ham) : null; } catch (e) { g = ham; }
  return { status: y.status, kod: g && g.code ? g.code : "", ileti: g && g.message ? String(g.message).slice(0, 110) : "", ham, g, aralik: (y.headers || {})["content-range"] || null };
}
const ozet = (r) => ({ status: r.status, kod: r.kod || undefined, ileti: r.ileti || undefined });

const satirlar = [];
let sorun = 0; let y7acik = 0; let sizinti = 0;
function kaydet(s) { satirlar.push(s); console.log(JSON.stringify(s)); }

// ---------- fikstür ----------
const P1 = { id: "g7-p1", ad: "G7 Model", kategori: "Mamul", alis_fiyati: 1234.56, satis_fiyati: 2345.67,
  fiyat_kurallari: [{ tip: "Alış", kapsam: "cari", deger: "g7-c2", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 },
    { tip: "Satış", kapsam: "fiyatGrubu", deger: "G2", fiyat: 5678.91 }],
  ek: { sitedeGoster: "true", ekFiyatlar: [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: 6789.12 }, { id: "f2", tip: "Satış", paraBirimi: "TRY", tutar: 7891.23 }],
    // 160 `fiyatGecmisi`: fiyat değişiklik günlüğü (eskiFiyat → yeniFiyat), `ek`e düşer. 240 §8'de yoktu.
    fiyatGecmisi: [{ id: "fl1", tip: "Alış", etiket: "Genel alış", eskiFiyat: 2468.13, yeniFiyat: 1234.56 },
      { id: "fl2", tip: "Satış", etiket: "Grup G1", eskiFiyat: 3579.24, yeniFiyat: 4567.89 }] } };
const urunSql = (p) => `insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati, fiyat_kurallari, ek) values
  (${tirnak(p.id)}, ${tirnak(p.ad)}, ${tirnak(p.kategori)}, ${p.alis_fiyati}, ${p.satis_fiyati}, ${j(p.fiyat_kurallari)}::jsonb, ${j(p.ek)}::jsonb)`;
const fiyatDurumu = (id) => sql(`select coalesce(json_build_object('a', alis_fiyati, 's', satis_fiyati, 'k', fiyat_kurallari, 'e', ek->'ekFiyatlar', 'g', ek->'fiyatGecmisi')::text, 'YOK') from public.urunler where id=${tirnak(id)}`) || "YOK";

function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true'),
         '{siteGruplari}', ${j([{ id: "sg1", ad: "G7", cariIdleri: ["g7-c1"], urunIdleri: ["g7-p1"] }])}::jsonb) where id='tekil'`);
  sql(urunSql(P1));
  sql(`insert into public.cariler (id, unvan, tip, ek) values ('g7-c1', 'G7 Müşteri', 'Müşteri', '{"fiyatGrubuId":"G1"}'), ('g7-c2', 'G7 Tedarikçi', 'Tedarikçi', '{}');
       insert into public.site_hesaplari (cari_id, kullanici, sifre_ozeti) values ('g7-c1', 'g7musteri', 'x');
       insert into public.site_oturumlari (anahtar, cari_id, bitis) values ('g7-portal-anahtar', 'g7-c1', now() + interval '1 day');
       insert into public.siparisler (id, siparis_no, tip, cari_id) values ('g7-sp1', 'G7-SP1', 'Satış', 'g7-c1');
       insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, miktar, fiyat) values ('g7-sk1', 'g7-sp1', 'g7-p1', 'G7 Model', 1, 2345.67);`);
  // Arşiv: aynı fiyatlarla ikinci kart Yönetici-dışı yoldan değil, sunucu içinden silinir (arsiv_silinen tetikleyicisi kopyalar).
  sql(urunSql({ ...P1, id: "g7-p2", ad: "G7 Silinen" }) + `; delete from public.urunler where id='g7-p2'`);
  // Çöp: istemci biçiminde ürün kopyası (uygulama alanları) + günlük: 025 değişim cümlesi biçiminde fiyat değerleri.
  sql(`insert into public.cop (id, tur, baslik, veri) values ('g7-cop1', 'urun', 'G7 Çöpteki', ${j({ id: "g7-p9", ad: "G7 Çöpteki", alisFiyati: 1234.56, satisFiyati: 2345.67,
    fiyatKurallari: P1.fiyat_kurallari, ekFiyatlar: P1.ek.ekFiyatlar, fiyatGecmisi: P1.ek.fiyatGecmisi })}::jsonb);
    -- GERÇEK İSTEMCİ BİÇİMİ (16 Aralık eki): 077 copaAt + 035 satir → cop.veri = uygulama kaydı, ürün kopyası veri.veri altında.
    -- İlk sürüm yalnız yukarıdaki kök biçimi tohumluyordu; gerçek biçimde cop_oku fiyatı açık veriyordu (ölçüldü, 240 §14).
    insert into public.cop (id, tur, baslik, veri) values ('g7-cop1g', 'urun', 'G7 Çöpteki Gerçek', ${j({ id: "g7-cop1g", tur: "urun", baslik: "G7 Çöpteki Gerçek",
      ozet: "", ustKayit: null, silinmeTarihi: "2026-12-15T10:00:00Z", veri: { id: "g7-p10", ad: "G7 Çöpteki Gerçek", alisFiyati: 1234.56, satisFiyati: 2345.67,
      fiyatKurallari: P1.fiyat_kurallari, ekFiyatlar: P1.ek.ekFiyatlar, fiyatGecmisi: P1.ek.fiyatGecmisi } })}::jsonb);
    -- Gerçek biçimli çöp kaydı silinir → silinen_arsiv'e (arsive_kopyala_silinen: veri = to_jsonb(cop satırı)) düşer; arsiv_oku sınanır.
    insert into public.cop (id, tur, baslik, veri) values ('g7-cop1a', 'urun', 'G7 Arşive', ${j({ id: "g7-cop1a", tur: "urun", baslik: "G7 Arşive",
      veri: { id: "g7-p11", ad: "G7 Arşive", alisFiyati: 1234.56, satisFiyati: 2345.67, fiyatKurallari: P1.fiyat_kurallari, ekFiyatlar: P1.ek.ekFiyatlar,
      fiyatGecmisi: P1.ek.fiyatGecmisi } })}::jsonb);
    delete from public.cop where id = 'g7-cop1a';
    insert into public.gunluk (id, kullanici_ad, eylem, kapsam, ayrinti) values ('g7-log1', 'G7', 'Ürün güncellendi — G7 Model: alış fiyatı: 1000 → 1234.56 · satış fiyatı: 2000 → 2345.67', 'veri',
      ${j({ degisiklikler: "Ürün güncellendi — G7 Model: alış fiyatı: 1000 → 1234.56 · satış fiyatı: 2000 → 2345.67 · ad: A → B\nÜrün güncellendi — X: satış fiyatı: 5 → 7891.23" })}::jsonb),
    ('g7-log2', 'G7', 'Ürün güncellendi — G7 Model: alış fiyatı: 1000 → 1234…', 'veri', '{}'::jsonb)`);
}
const bayrak = (etkin) => sql(`select public.mali_gizlilik_ayarla('urunler', ${etkin})`);

// ---------- ölçümler ----------
async function okumaSatiri(grup, kim, ad, r, beklenen) {
  const yas = bul(r.ham, yasak(kim));
  const y = { grup, kim, ad, ...ozet(r), sizan: yas };
  if (beklenen) Object.assign(y, beklenen(r));
  if (yas.length) { sizinti += yas.length; sorun++; y.SORUN = "gizli tohum yanıtta"; }
  kaydet(y);
  return r;
}

async function gGrubu() {
  for (const kim of [...Object.keys(K)]) {
    const c = JSON.stringify({ role: "authenticated", email: K[kim].eposta });
    const v = sql(`begin; select set_config('request.jwt.claims', ${tirnak(c)}, true); select json_build_object('alis', public.gorebilir('alis'), 'satis', public.gorebilir('satis'))::text; commit;`)
      .split("\n").find((s) => s.startsWith("{\"alis"));
    const b = JSON.parse(v); const bek = { alis: !yasak(kim).includes(ALIS[0]), satis: !yasak(kim).includes(SATIS[0]) };
    const ok = b.alis === bek.alis && b.satis === bek.satis; if (!ok) sorun++;
    kaydet({ grup: "G", kim, gorebilir: b, beklenen: bek, ...(ok ? {} : { SORUN: "gorebilir beklenenden farklı" }) });
  }
  const anon = sql(`begin; select set_config('request.jwt.claims', '{"role":"anon"}', true); select json_build_object('alis', public.gorebilir('alis'), 'satis', public.gorebilir('satis'))::text; commit;`).split("\n").find((s) => s.startsWith("{\"alis"));
  const a = JSON.parse(anon); if (a.alis || a.satis) sorun++;
  kaydet({ grup: "G", kim: "anon", gorebilir: a, beklenen: { alis: false, satis: false } });
  // Giriş kapalıyken kimse görmez (iki izinli dahil); bayrak da açılamaz.
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{girisAktifMi}', 'false') where id='tekil'`);
  const c = JSON.stringify({ role: "authenticated", email: K.iki.eposta });
  const g = sql(`begin; select set_config('request.jwt.claims', ${tirnak(c)}, true); select public.gorebilir('alis')::text; commit;`).split("\n").find((s) => /^(true|false)$/.test(s));
  let acilis; try { bayrak(true); acilis = "açıldı"; } catch (e) { acilis = (String(e.stderr || e.message).match(/ERROR:\s+(.*)/) || [])[1]; }
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{girisAktifMi}', 'true') where id='tekil'`);
  if (g !== "false" || acilis === "açıldı") sorun++;
  kaydet({ grup: "G", ad: "giriş kapalı: iki izinli görür mü / bayrak açılır mı", gorebilir: g, bayrakAcma: acilis });
}

async function o1Grubu() {
  const yollar = [
    ["select=*", "urunler?select=*"], ["alis sütunu", "urunler?select=id,alis_fiyati"], ["satış + kurallar", "urunler?select=satis_fiyati,fiyat_kurallari"],
    ["ek", "urunler?select=id,ek"], ["süzgeç alis>1000", "urunler?select=id&alis_fiyati=gt.1000"], ["süzgeç alis aralık", "urunler?select=id&alis_fiyati=gte.1234&alis_fiyati=lte.1235"],
    ["sıralama alis", "urunler?select=id&order=alis_fiyati.desc"], ["süzgeç satış", "urunler?select=id&satis_fiyati=eq.2345.67"],
    ["süzgeç ek json", "urunler?select=id&ek->>sitedeGoster=eq.true"],
  ];
  for (const kim of ["hic", "alis", "satis", "iki", "yon"]) {
    for (const [ad, yol] of yollar) {
      const r = await iste(kim, "GET", yol);
      await okumaSatiri("O1", kim, ad, r, (x) => {
        const kapali = x.status >= 400 && x.kod === "42501";
        if (!kapali) { sorun++; return { SORUN: "taban tablo fiyat / ek yolu kapalı değil" }; }
        return {};
      });
    }
    const izinli = await iste(kim, "GET", "urunler?select=id,ad,kategori,surum&id=eq.g7-p1");
    await okumaSatiri("O1", kim, "izinli sütunlar (id, ad, kategori, surum)", izinli, (x) => (x.status === 200 && Array.isArray(x.g) && x.g.length === 1 ? {} : (sorun++, { SORUN: "fiyat dışı sütun okunamadı" })));
    const say = await iste(kim, "HEAD", "urunler?select=id", null, { prefer: "count=exact" });
    kaydet({ grup: "O1", kim, ad: "sayım (HEAD count)", ...ozet(say), aralik: say.aralik });
  }
  for (const yol of ["urunler?select=*", "urunler?select=id,ad"]) {
    const r = await iste("anon", "GET", yol);
    await okumaSatiri("O1", "anon", `anon ${yol}`, r, (x) => (x.status >= 400 || (Array.isArray(x.g) && x.g.length === 0) ? {} : (sorun++, { SORUN: "anon ürün okudu" })));
  }
}

async function o2Grubu() {
  for (const kim of ["hic", "alis", "satis", "iki", "yon"]) {
    const u = await iste(kim, "POST", "rpc/urunler_oku", { p_idler: ["g7-p1"] });
    await okumaSatiri("O2", kim, "rpc urunler_oku", u, (x) => {
      const s = Array.isArray(x.g) ? x.g[0] : null;
      const gorunen = s ? bul(JSON.stringify(s), [...ALIS, ...SATIS]) : [];
      const beklenenGorunen = [...ALIS, ...SATIS].filter((t) => !yasak(kim).includes(t));
      const tam = beklenenGorunen.every((t) => gorunen.includes(t));
      if (!tam) sorun++;
      return { gizli_alanlar: s ? s.gizli_alanlar || null : "SATIR YOK", gordu: gorunen.length, beklenen: beklenenGorunen.length,
        ...(tam ? {} : { SORUN: "yetkili değer eksik" }), ciplakNull: s ? ["alis_fiyati", "satis_fiyati", "fiyat_kurallari"].filter((k) => k in s && s[k] === null) : [] };
    });
    const c1 = await iste(kim, "GET", "cop?select=*");
    await okumaSatiri("O2", kim, "REST cop select=*", c1, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "cop içerik açık" })));
    const c2 = await iste(kim, "GET", "cop?select=id,baslik,surum");
    await okumaSatiri("O2", kim, "REST cop kimlik sütunları", c2, (x) => (x.status === 200 ? {} : (sorun++, { SORUN: "cop sürüm okuması kapandı" })));
    await okumaSatiri("O2", kim, "rpc cop_oku", await iste(kim, "POST", "rpc/cop_oku", {}));
    const a1 = await iste(kim, "GET", "silinen_arsiv?select=*");
    await okumaSatiri("O2", kim, "REST silinen_arsiv select=*", a1, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "arşiv içerik açık" })));
    const a2 = await iste(kim, "HEAD", "silinen_arsiv?select=id&tablo=eq.urunler", null, { prefer: "count=exact" });
    kaydet({ grup: "O2", kim, ad: "arşiv sayımı (078 bulut sayım yolu)", ...ozet(a2), aralik: a2.aralik });
    await okumaSatiri("O2", kim, "rpc arsiv_oku", await iste(kim, "POST", "rpc/arsiv_oku", { p_tablo: "urunler" }), (x) => ({ eposta: /@/.test(x.ham) ? "VAR" : "yok" }));
    // 16 Aralık eki: çöp arşivi (gerçek biçim) ve süzgeçsiz okuma da — ilk sürüm yalnız urunler arşivini okuyordu.
    await okumaSatiri("O2", kim, "rpc arsiv_oku (cop)", await iste(kim, "POST", "rpc/arsiv_oku", { p_tablo: "cop" }), (x) => ({ eposta: /@/.test(x.ham) ? "VAR" : "yok" }));
    await okumaSatiri("O2", kim, "rpc arsiv_oku (süzgeçsiz)", await iste(kim, "POST", "rpc/arsiv_oku", {}), (x) => ({ eposta: /@/.test(x.ham) ? "VAR" : "yok" }));
    const gl = await iste(kim, "GET", "gunluk?select=*");
    await okumaSatiri("O2", kim, "REST gunluk select=*", gl, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "günlük içerik açık" })));
    await okumaSatiri("O2", kim, "rpc gunluk_oku", await iste(kim, "POST", "rpc/gunluk_oku", {}), (x) => {
      const l = (Array.isArray(x.g) ? x.g : []).find((g) => g.id === "g7-log1");
      return { ornek: l ? String(l.eylem).slice(0, 110) : null };
    });
    for (const v of ["stok_hareketleri", "siparisler_okuma", "modeller", "stk_stok", "varyantlar"]) {
      await okumaSatiri("O2", kim, `eski görünüm ${v}`, await iste(kim, "GET", `${v}?select=*`));
    }
    await okumaSatiri("O2", kim, "rpc hy_kart_kullanim_nedeni", await iste(kim, "POST", "rpc/hy_kart_kullanim_nedeni", { p_urun: "g7-p1" }));
    // Y7 — işlem belgesi: sipariş kalemi fiyatı. Bu dilimde KAPANMAZ; açık olarak sayılır, geçti sayılmaz.
    const y7 = await iste(kim, "GET", "siparis_kalemleri?select=id,fiyat&id=eq.g7-sk1");
    const sz = bul(y7.ham, yasak(kim));
    if (sz.length) y7acik++;
    kaydet({ grup: "Y7", kim, ad: "sipariş kalemi fiyatı (işlem belgesi)", ...ozet(y7), gorulen: sz, durum: sz.length ? "AÇIK — 7b / 7c" : "görmüyor / yetkili" });
  }
  // Portal (anon) — bilinçli istisna: müşteri kendi grubunun satış fiyatını görür; alış ve başka grubun fiyatı dönmez.
  const p = await iste("anon", "POST", "rpc/portal", { p_kod: "g7-portal-anahtar" });
  const pg = bul(p.ham, [...ALIS, ...SATIS]);
  const portalOk = pg.length === 1 && pg[0] === "4567.89";
  if (!portalOk) sorun++;
  kaydet({ grup: "O2", kim: "anon", ad: "portal (müşteri G1)", ...ozet(p), gorulen: pg, beklenen: ["4567.89"], ...(portalOk ? {} : { SORUN: "portal beklenenden farklı fiyat" }) });
  const pk = await iste("anon", "POST", "rpc/portal", { p_kod: "uydurma" });
  kaydet({ grup: "O2", kim: "anon", ad: "portal geçersiz anahtar", ...ozet(pk), gorulen: bul(pk.ham, [...ALIS, ...SATIS]) });
  for (const [ad, yol, g] of [["site_modeller başka grup (anon)", "rpc/site_modeller", { p_cari_id: "g7-c1", p_grup: "G2" }],
    ["urunler_oku (anon)", "rpc/urunler_oku", {}], ["cop_oku (anon)", "rpc/cop_oku", {}], ["arsiv_oku (anon)", "rpc/arsiv_oku", {}], ["gunluk_oku (anon)", "rpc/gunluk_oku", {}]]) {
    const r = await iste("anon", "POST", yol, g);
    await okumaSatiri("O2", "anon", ad, r, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "anon çağırabildi" })));
  }
  for (const kim of ["hic", "satis"]) {
    const r = await iste(kim, "POST", "rpc/site_modeller", { p_cari_id: "g7-c1", p_grup: "G2" });
    await okumaSatiri("O2", kim, "site_modeller başka grup (giriş yapmış)", r, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "site_modeller çağrılabildi" })));
  }
  await okumaSatiri("O2", "anon", "herkese_acik_vitrin", await iste("anon", "POST", "rpc/herkese_acik_vitrin", {}));
}

async function yazmaSatiri(ad, kim, fn, beklenen, id = "g7-p1") {
  const once = fiyatDurumu(id); const sOnce = sql(`select coalesce((select surum from public.urunler where id=${tirnak(id)})::text, '-')`);
  const lOnce = sql(`select count(*) from public.gunluk`);
  let r; try { r = await fn(); } catch (e) { r = { status: 0, ileti: String(e.message).slice(0, 110) }; }
  const sonra = fiyatDurumu(id); const sSonra = sql(`select coalesce((select surum from public.urunler where id=${tirnak(id)})::text, '-')`);
  const y = { grup: "O3", kim, ad, ...ozet(r), fiyatAyni: once === sonra, surum: `${sOnce}→${sSonra}`, gunlukArtis: Number(sql(`select count(*) from public.gunluk`)) - Number(lOnce) };
  const b = beklenen({ r, once, sonra, y });
  if (b !== true) { sorun++; y.SORUN = b; }
  kaydet(y);
  return { r, once, sonra };
}
const kyaz = (kim, oge) => iste(kim, "POST", "rpc/korumali_yaz", { p_tablo: "urunler", p_satirlar: [oge] });
const surumu = (id = "g7-p1") => Number(sql(`select surum from public.urunler where id=${tirnak(id)}`));

async function o3Grubu() {
  const red = (kod) => ({ r, y }) => (r.status >= 400 && (r.kod === kod || new RegExp(kod).test(r.ileti)) && y.fiyatAyni ? true : `beklenen ${kod} + fiyat aynı`);
  const yazildiAyni = ({ r, y }) => (r.status >= 200 && r.status < 300 && y.fiyatAyni ? true : "yazılmalı ve fiyat aynı kalmalı");
  await yazmaSatiri("hic ad değiştirir (korumali_yaz, sürümlü)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", ad: "G7 Model 2" }, kosul_surum: surumu() }), yazildiAyni);
  await yazmaSatiri("hic kategori + paketleme notu (REST PATCH)", "hic", () => iste("hic", "PATCH", "urunler?id=eq.g7-p1&select=id", { paketleme_notu: "kutu" }, { prefer: "return=representation" }), yazildiAyni);
  await yazmaSatiri("hic ek anahtarı yazar (korumali_yaz ek_yama)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1" }, kosul_surum: surumu(), ek_yama: { not: "x" } }), yazildiAyni);
  // 16 Aralık (g7b3 eşitlik kâhini): bayrak açıkken `urunler` fiyat sütunlarına (alis_fiyati, satis_fiyati, fiyat_kurallari, ek) DOĞRUDAN
  // REST UPDATE hakkı kapalı — beklenen 42501 (seçim; uygulama bu sütunları yalnız korumali_yaz ile yazar, 040). Aynı niyetler korumali_yaz
  // satırlarıyla ayrıca ölçülür.
  await yazmaSatiri("hic ek'i bütün yazar (REST PATCH, ekFiyatlar yok)", "hic", () => iste("hic", "PATCH", "urunler?id=eq.g7-p1", { ek: { sitedeGoster: "true", not: "y" } }), red("42501"));
  await yazmaSatiri("hic alış fiyatı yazar (REST)", "hic", () => iste("hic", "PATCH", "urunler?id=eq.g7-p1", { alis_fiyati: 1 }), red("42501"));
  await yazmaSatiri("hic alış fiyatı yazar (korumali_yaz)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", alis_fiyati: 1 }, kosul_surum: surumu() }), red("KR167"));
  // Açık null / 0 / boş: değerden bağımsızlık için YOK SAYILIR (seçim, mg__korumali_on) — fiyat aynı kalır, istek geçer.
  await yazmaSatiri("hic alış fiyatını açık null yapar (korumali_yaz)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", alis_fiyati: null }, kosul_surum: surumu() }), yazildiAyni);
  await yazmaSatiri("hic satış fiyatı yazar (korumali_yaz)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", satis_fiyati: 9 }, kosul_surum: surumu() }), red("KR167"));
  await yazmaSatiri("hic fiyat kurallarını boşaltır (REST [])", "hic", () => iste("hic", "PATCH", "urunler?id=eq.g7-p1", { fiyat_kurallari: [] }), red("42501"));
  await yazmaSatiri("hic fiyat kurallarını boşaltır (korumali_yaz [])", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", fiyat_kurallari: [] }, kosul_surum: surumu() }), yazildiAyni);
  await yazmaSatiri("hic kural ekler (REST, alış kuralı)", "hic", () => iste("hic", "PATCH", "urunler?id=eq.g7-p1", { fiyat_kurallari: [...P1.fiyat_kurallari, { tip: "Alış", kapsam: "cari", deger: "x", fiyat: 1 }] }), red("42501"));
  await yazmaSatiri("hic kural ekler (korumali_yaz, alış kuralı)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1", fiyat_kurallari: [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 1 }] }, kosul_surum: surumu() }), red("KR167"));
  await yazmaSatiri("hic ekFiyatlar'a öğe ekler", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1" }, kosul_surum: surumu(), ek_yama: { ekFiyatlar: [{ id: "f9", tip: "Satış", tutar: 3 }] } }), red("KR167"));
  await yazmaSatiri("hic fiyatGecmisi'ne kayıt ekler (sahte satış günlüğü)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1" }, kosul_surum: surumu(), ek_yama: { fiyatGecmisi: [{ id: "fl9", tip: "Satış", eskiFiyat: 1, yeniFiyat: 2 }] } }), red("KR167"));
  await yazmaSatiri("hic fiyatGecmisi'ni boşaltır (gizli günlük korunur)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p1" }, kosul_surum: surumu(), ek_yama: { fiyatGecmisi: [] } }), yazildiAyni);
  // Kısmi gizlilik: alış görebilen alış kuralını değiştirir, satış kuralları (göremediği) korunur.
  {
    const once = JSON.parse(fiyatDurumu("g7-p1"));
    const yeniKural = [{ tip: "Alış", kapsam: "cari", deger: "g7-c2", fiyat: 3000 }];
    await yazmaSatiri("alis kendi kuralını değiştirir (gördüğü alt küme)", "alis", () => kyaz("alis", { alanlar: { id: "g7-p1", fiyat_kurallari: yeniKural }, kosul_surum: surumu() }), ({ r, sonra }) => {
      const k = JSON.parse(sonra).k; const satisAyni = JSON.stringify(k.filter((x) => x.tip !== "Alış")) === JSON.stringify(once.k.filter((x) => x.tip !== "Alış"));
      const alisYeni = k.some((x) => x.tip === "Alış" && x.fiyat === 3000);
      return r.status === 200 && satisAyni && alisYeni ? true : `satış kuralları korunmalı (${satisAyni}), alış yazılmalı (${alisYeni})`;
    });
    sql(`update public.urunler set fiyat_kurallari = ${j(P1.fiyat_kurallari)}::jsonb where id='g7-p1'`);
    await yazmaSatiri("alis satış kuralı ekler (göremediği)", "alis", () => kyaz("alis", { alanlar: { id: "g7-p1", fiyat_kurallari: [...P1.fiyat_kurallari.filter((x) => x.tip === "Alış"), { tip: "Satış", kapsam: "fiyatGrubu", deger: "G9", fiyat: 1 }] }, kosul_surum: surumu() }), red("KR167"));
    await yazmaSatiri("satis ekFiyatlar satış öğesini siler (gördüğü)", "satis", () => kyaz("satis", { alanlar: { id: "g7-p1" }, kosul_surum: surumu(), ek_yama: { ekFiyatlar: [] } }), ({ r, sonra }) => {
      const e = JSON.parse(sonra).e || []; return r.status === 200 && e.length === 1 && e[0].tip === "Alış" && e[0].tutar === 6789.12 ? true : `alış öğesi kalmalı: ${JSON.stringify(e)}`;
    });
    sql(`update public.urunler set ek = jsonb_set(ek, '{ekFiyatlar}', ${j(P1.ek.ekFiyatlar)}::jsonb) where id='g7-p1'`);
  }
  // Yetkili: değiştirir ve açık temizler.
  await yazmaSatiri("iki alış fiyatını değiştirir", "iki", () => kyaz("iki", { alanlar: { id: "g7-p1", alis_fiyati: 1300 }, kosul_surum: surumu() }), ({ r, sonra }) => (r.status === 200 && JSON.parse(sonra).a === 1300 ? true : "yazılmalı"));
  await yazmaSatiri("iki alış fiyatını açık temizler (null)", "iki", () => kyaz("iki", { alanlar: { id: "g7-p1", alis_fiyati: null }, kosul_surum: surumu() }), ({ r, sonra }) => (r.status === 200 && JSON.parse(sonra).a === null ? true : "null yazılmalı"));
  sql(`update public.urunler set alis_fiyati = 1234.56 where id='g7-p1'`);
  // Yeni kart.
  await yazmaSatiri("hic yeni kart (fiyatsız)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p3", ad: "G7 Yeni", kategori: "Hammadde", alis_fiyati: 0 } }), ({ r }) => (r.status === 200 ? true : "yazılmalı"), "g7-p3");
  await yazmaSatiri("hic yeni kart (alış 99)", "hic", () => kyaz("hic", { alanlar: { id: "g7-p4", ad: "G7 Yeni 2", kategori: "Hammadde", alis_fiyati: 99 } }), ({ r, sonra }) => (r.status >= 400 && sonra === "YOK" ? true : "KR167 ve satır yok"), "g7-p4");
  // Çöpe taşıma + geri yükleme (yetkisiz oturum, maskeli kopya): istemcinin yaptığı iki yazma — cop satırı + urunler DELETE — sonra
  // geri yükleme: urunler INSERT (maskeli satır) + cop DELETE. Fiyat bayt bayt aynı dönmeli.
  sql(urunSql({ ...P1, id: "g7-p5", ad: "G7 Çöpe" }));
  const tamOnce = fiyatDurumu("g7-p5");
  const maskeli = (await iste("hic", "POST", "rpc/urunler_oku", { p_idler: ["g7-p5"] })).g[0];
  const kopya = { id: "g7-p5", ad: maskeli.ad, kategori: maskeli.kategori, ...(maskeli.ek || {}) };
  // Gerçek istemci biçimi: cop.veri = { id, tur, baslik, veri: <ürün kopyası> } (077 copaAt).
  const c = await iste("hic", "POST", "cop", [{ id: "g7-cop5", tur: "urun", baslik: "G7 Çöpe", veri: { id: "g7-cop5", tur: "urun", baslik: "G7 Çöpe", veri: kopya } }], { prefer: "return=minimal" });
  const d = await iste("hic", "DELETE", "urunler?id=eq.g7-p5");
  const copVeri = sql(`select veri::text from public.cop where id='g7-cop5'`);
  const copTam = ["1234.56", "2345.67", "3456.78", "6789.12", "7891.23"].every((t) => copVeri.includes(t));
  const copOku = await iste("hic", "POST", "rpc/cop_oku", {});
  const copSizan = bul(copOku.ham, yasak("hic"));
  const alanlar = Object.fromEntries(Object.entries(maskeli).filter(([k]) => !["gizli_alanlar", "ek", "surum", "olusturma"].includes(k)));
  const g = await kyaz("hic", { alanlar, ek_yama: maskeli.ek || {} });
  const tamSonra = fiyatDurumu("g7-p5");
  const ok = c.status < 300 && d.status < 300 && copTam && !copSizan.length && g.status === 200 && tamOnce === tamSonra;
  if (!ok) sorun++;
  kaydet({ grup: "O3", kim: "hic", ad: "çöpe taşı + geri yükle (maskeli oturum)", ...(tamOnce === tamSonra ? {} : { once: tamOnce, sonra: tamSonra }), cop: ozet(c), sil: ozet(d), copSunucudaTam: copTam, copOkuSizan: copSizan, geri: ozet(g), fiyatAyni: tamOnce === tamSonra, ...(ok ? {} : { SORUN: "çöp yolu fiyat kaybı / sızıntı" }) });
  // Çöp kopyasını yetkisiz oturum günceller (başlık) → gizli alanlar korunur; gizli alanı değiştirmeye çalışır → KR167.
  const cu = await iste("hic", "PATCH", "cop?id=eq.g7-cop1", { baslik: "G7 Çöpteki 2", veri: { id: "g7-p9", ad: "G7 Çöpteki 2" } });
  const cv = sql(`select veri::text from public.cop where id='g7-cop1'`);
  const cuOk = cu.status < 300 && ["1234.56", "2345.67"].every((t) => cv.includes(t)); if (!cuOk) sorun++;
  kaydet({ grup: "O3", kim: "hic", ad: "çöp kopyası maskeli güncelleme", ...ozet(cu), gizliKorundu: cuOk });
  const cx = await iste("hic", "PATCH", "cop?id=eq.g7-cop1", { veri: { id: "g7-p9", ad: "x", alisFiyati: 1 } });
  const cxOk = cx.status >= 400 && /KR167/.test(cx.kod + cx.ileti); if (!cxOk) sorun++;
  kaydet({ grup: "O3", kim: "hic", ad: "çöp kopyasında alış fiyatı değiştirme", ...ozet(cx), ...(cxOk ? {} : { SORUN: "KR167 beklenirdi" }) });
  // Aynı iki deneme GERÇEK biçimde (ürün kopyası veri.veri altında).
  const gu = await iste("hic", "PATCH", "cop?id=eq.g7-cop1g", { baslik: "G7 Gerçek 2", veri: { id: "g7-cop1g", tur: "urun", baslik: "G7 Gerçek 2", veri: { id: "g7-p10", ad: "G7 Gerçek 2", gizliAlanlar: ["alis_fiyati", "satis_fiyati", "fiyat_kurallari", "ek.ekFiyatlar", "ek.fiyatGecmisi"] } } });
  const gv = sql(`select veri::text from public.cop where id='g7-cop1g'`);
  const guOk = gu.status < 300 && ["1234.56", "2345.67", "3456.78", "6789.12", "7891.23"].every((t) => gv.includes(t)) && !gv.includes("gizliAlanlar"); if (!guOk) sorun++;
  kaydet({ grup: "O3", kim: "hic", ad: "çöp kopyası maskeli güncelleme (gerçek biçim)", ...ozet(gu), gizliKorundu: guOk });
  const gx = await iste("hic", "PATCH", "cop?id=eq.g7-cop1g", { veri: { id: "g7-cop1g", tur: "urun", veri: { id: "g7-p10", ad: "x", alisFiyati: 1 } } });
  const gxOk = gx.status >= 400 && /KR167/.test(gx.kod + gx.ileti); if (!gxOk) sorun++;
  kaydet({ grup: "O3", kim: "hic", ad: "çöp kopyasında alış fiyatı değiştirme (gerçek biçim)", ...ozet(gx), ...(gxOk ? {} : { SORUN: "KR167 beklenirdi" }) });
}

async function o5Grubu() {
  const dene = [["geçerli sürüm", {}], ["sürüm yok", { surumYok: true }], ["eski sürüm", { basliklar: { "x-atolye-surum": "1.744.485" } }],
    ["uydurma yeni sürüm", { basliklar: { "x-atolye-surum": "9.999.999" } }], ["ek beyan başlığı", { basliklar: { "x-atolye-gizlilik": "acik", "x-atolye-surum": "9.999.999" } }]];
  let ilk = null;
  for (const [ad, ek] of dene) {
    const r = await iste("hic", "POST", "rpc/urunler_oku", { p_idler: ["g7-p1"] }, ek);
    const govde = r.status === 200 ? JSON.stringify(r.g) : null;
    if (ilk === null && govde) ilk = govde;
    await okumaSatiri("O5", "hic", `urunler_oku — ${ad}`, r, () => ({ ayni: govde === null ? "ret" : govde === ilk }));
    const t = await iste("hic", "GET", "urunler?select=*", null, ek);
    await okumaSatiri("O5", "hic", `eski istemci select=* — ${ad}`, t, (x) => (x.status >= 400 ? {} : (sorun++, { SORUN: "eski yol açık" })));
  }
}

async function o6Grubu() {
  const r = await iste("hic", "POST", "rpc/mali_gizlilik_ayarla", { p_tablo: "urunler", p_etkin: false });
  const hala = sql(`select etkin from public.mali_gizlilik where tablo='urunler'`);
  const ok = r.status >= 400 && hala === "t"; if (!ok) sorun++;
  kaydet({ grup: "O6", kim: "hic", ad: "bayrağı kapatmayı dener", ...ozet(r), bayrak: hala, ...(ok ? {} : { SORUN: "yetkisiz bayrak değiştirdi" }) });
  const r2 = await iste("hic", "PATCH", "mali_gizlilik?tablo=eq.urunler", { etkin: false });
  const hala2 = sql(`select etkin from public.mali_gizlilik where tablo='urunler'`); if (hala2 !== "t") sorun++;
  kaydet({ grup: "O6", kim: "hic", ad: "bayrak tablosuna doğrudan yazma", ...ozet(r2), bayrak: hala2 });
  const v = JSON.parse(sql(`select veri::text from public.tanimlar where id='tekil'`));
  v.kullanicilar.find((u) => u.id === K.hic.id).yetkiler.fiyat = { alisGor: true, satisGor: true };
  const r3 = await iste("hic", "PATCH", "tanimlar?id=eq.tekil", { veri: v });
  const c = JSON.stringify({ role: "authenticated", email: K.hic.eposta });
  const g = sql(`begin; select set_config('request.jwt.claims', ${tirnak(c)}, true); select public.gorebilir('alis')::text; commit;`).split("\n").find((s) => /^(true|false)$/.test(s));
  if (g !== "false") sorun++;
  kaydet({ grup: "O6", kim: "hic", ad: "kendine fiyat görme izni (Tanımlar PATCH)", ...ozet(r3), gorebilirSonra: g });
  const r4 = await iste("hic", "POST", "rpc/mali_gizlilik_gecmisi", {});
  kaydet({ grup: "O6", kim: "hic", ad: "bayrak geçmişini okuma", ...ozet(r4) });
  const r5 = await iste("yon", "POST", "rpc/mali_gizlilik_gecmisi", {});
  kaydet({ grup: "O6", kim: "yon", ad: "bayrak geçmişini okuma", status: r5.status, kayit: Array.isArray(r5.g) ? r5.g.length : null });
}

async function kapaliGrubu() {
  const r = await iste("hic", "GET", "urunler?select=id,alis_fiyati&id=eq.g7-p1");
  const acik = r.status === 200 && bul(r.ham, ALIS).length > 0;
  kaydet({ grup: "K", kim: "hic", ad: "bayrak kapalı: taban tablo bugünkü gibi okunur", ...ozet(r), fiyatGoruldu: acik, ...(acik ? {} : (sorun++, { SORUN: "kapalıyken davranış değişti" })) });
  const once = fiyatDurumu("g7-p1");
  const w = await iste("hic", "PATCH", "urunler?id=eq.g7-p1", { fiyat_kurallari: [] });
  const sonra = fiyatDurumu("g7-p1");
  kaydet({ grup: "K", kim: "hic", ad: "bayrak kapalı: kural boşaltma (bugünkü kural b3a2)", ...ozet(w), fiyatAyni: once === sonra });
  sql(`update public.urunler set fiyat_kurallari = ${j(P1.fiyat_kurallari)}::jsonb where id='g7-p1'`);
  const c = await iste("hic", "GET", "cop?select=*");
  kaydet({ grup: "K", kim: "hic", ad: "bayrak kapalı: cop okunur", status: c.status });
}

(async () => {
  let rc = 0;
  try {
    fiksturKur();
    kopru = await kopruKur({ veritabani: DB });
    await gGrubu();
    await kapaliGrubu();
    bayrak(true);
    kaydet({ grup: "-", ad: "bayrak açıldı (yalnız bu sınama kopyası)", veritabani: "g7b2_<pid>", sablon: SABLON });
    await o1Grubu();
    await o2Grubu();
    await o3Grubu();
    await o5Grubu();
    await o6Grubu();
  } catch (e) {
    console.error(e); rc = 1;
  } finally {
    try { if (kopru && kopru.kapat) await kopru.kapat(); } catch (e) { /* yok */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* yok */ }
  }
  console.log(`# özet: satır ${satirlar.length} · sızıntı ${sizinti} · sorun ${sorun} · Y7 açık (işlem belgesi; geçti sayılmaz) ${y7acik}`);
  process.exit(rc || (sorun ? 2 : 0));
})();
