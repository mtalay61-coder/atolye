#!/usr/bin/env node
// JS ↔ PostgreSQL EŞİTLİĞİ — PLANLAMA REZERVASYONU (6 Aralık, kapanış 4; 174 KR143).
// Kullanıcı: "Reçete onayı, ürün/renk/beden uygunluğu ve rezervasyon miktarı sunucuda doğrulansın. İstemciden gelen hesap doğrudan doğru
// kabul edilmesin." Sunucu (174 pln_rez_beklenen) planlamada rezervasyonu reçeteden YENİDEN hesaplar ve istemcinin gönderdiğiyle birebir
// arar; tek fark planlamayı durdurur (KR143). Bu yüzden iki hesap her reçetede AYNI olmalı — aksi hâlde doğru planlama yanlış reddedilir.
// Yöntem: istemcinin GERÇEK işlevi (078 uretimPlaniKur, test/erp.cjs) rastgele reçetelerle (renk eşleşen / eşleşmeyen satır, Tüm Bedenler /
// beden satırı / olmayan beden, hammadde rengi tanımsız / boş / dolu, boy, kullanılmaz, değişken ambalaj işareti açık / kapalı / yok,
// ambalaj tipli hammadde, Mamul hammadde, ondalık ve yarım noktalı katsayılar) ve rastgele kutu tercihiyle (yok / renk / kutusuz / urunId'li
// eski kayıt) çalıştırılır; aynı reçete veritabanına yazılıp pln_rez_beklenen çağrılır, çoklu küme olarak karşılaştırılır.
// Kullanım: KOPRU_PG=<pg> TABAN=pk174 node inceleme/plan-rez-js-pg.js [adet]
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const { uretimPlaniKur } = require("../erp.cjs");
const TABAN = process.env.TABAN || "pk174";
const ADET = Number(process.argv[2] || 3000);
let tohum = 20261206;
const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
const sec = (a) => a[Math.floor(rnd() * a.length)];
const RENK = "1054 - Siyah/Vizon Yılan";
const HAM = [
  { id: "ekr-bot", ad: "Ekran Bot", kategori: "Mamul", malzemeTipi: "" },
  { id: "inc-ham", ad: "İnceleme Deri", kategori: "Hammadde", malzemeTipi: "Deri" },
  { id: "inc-kutu", ad: "İnceleme Kutu", kategori: "Hammadde", malzemeTipi: "Ambalaj" },
];
const katsayi = () => sec([() => (Math.floor(rnd() * 1000) / 1000), () => (Math.floor(rnd() * 1e7) / 1e7), () => Number(`0.${Math.floor(rnd() * 100000)}5`), () => 1 + Math.floor(rnd() * 4), () => 0.125])();
function receteUret() {
  const n = 1 + Math.floor(rnd() * 6), rec = [];
  for (let i = 0; i < n; i++) {
    const h = sec(HAM);
    const r = { id: `rs-${i}`, hammaddeUrunId: h.id, hammaddeAd: h.ad, mamulRenk: rnd() < 0.85 ? RENK : "Başka Renk", mamulBeden: sec(["Tüm Bedenler", "Tüm Bedenler", "40", "41", "42"]),
      miktar: katsayi(), birim: "Adet", proses: sec(["Kesim", "Saya", "Paketleme"]) };
    const renk = sec([undefined, "", "Beyaz", "Siyah"]); if (renk !== undefined) r.renk = renk;
    const boy = sec([undefined, undefined, "S", "M"]); if (boy !== undefined) r.beden = boy;
    if (rnd() < 0.1) r.kullanilmaz = true;
    const d = rnd(); if (d < 0.15) r.ambalajDegisken = true; else if (d < 0.25) r.ambalajDegisken = false;
    rec.push(r);
  }
  return rec;
}
const anahtar = (u, r, b, m) => `${u || ""}|${r || ""}|${b || ""}|${Number(m).toFixed(6)}`;

(async () => {
  const db = `pkrez_${process.pid}`;
  const psql = (d, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", d], { input: sql, encoding: "utf8" });
  psql("postgres", `drop database if exists ${db}; create database ${db} template ${TABAN};`);
  psql(db, "insert into public.urunler (id, ad, kategori, malzeme_tipi) values ('inc-ham', 'İnceleme Deri', 'Hammadde', 'Deri'), ('inc-kutu', 'İnceleme Kutu', 'Hammadde', 'Ambalaj') on conflict (id) do nothing");
  const c = new Client({ host: "localhost", user: "postgres", database: db }); await c.connect();
  let fark = 0, bos = 0, dolu = 0; const turler = {};
  for (let i = 0; i < ADET; i++) {
    const recete = receteUret();
    const tercih = sec([null, null, { renk: "Siyah" }, { kutusuz: true }, { renk: "Kırmızı", urunId: "inc-kutu" }, { renk: "Kırmızı", urunId: "inc-ham" }]);
    const m40 = sec([0, 1, 2, 3]), m41 = sec([0, 1, 2, 5]); if (!m40 && !m41) { i--; continue; }
    const kalemler = [...(m40 ? [{ id: "k40", urunId: "inc-bot", urunAd: "İnceleme Bot", renk: RENK, beden: "40", miktar: m40, karsilanan: 0, ...(tercih ? { ambalaj: tercih } : {}) }] : []),
                      ...(m41 ? [{ id: "k41", urunId: "inc-bot", urunAd: "İnceleme Bot", renk: RENK, beden: "41", miktar: m41, karsilanan: 0, ...(tercih ? { ambalaj: tercih } : {}) }] : [])];
    const stok = [{ id: "inc-bot", ad: "İnceleme Bot", kategori: "Mamul", recete, variants: [{ renk: RENK, beden: "40" }, { renk: RENK, beden: "41" }] }, ...HAM.map((h) => ({ ...h, recete: [] }))];
    const plan = uretimPlaniKur({ satisSiparis: { id: "sp", siparisNo: "SAT-9001", kalemler }, satisSiparisId: "sp", girdiListesi: kalemler.map((k) => ({ kalemId: k.id })),
      uretim: [], stok, tanimlar: {}, siparisler: [], stokRezervasyonlari: [], numara: () => "«URT1»" });
    const u = plan.yeniUretimler[0];
    const js = plan.yeniStokRez.map((r) => anahtar(r.urunId, r.renk, r.beden, r.miktar)).sort();
    await c.query("update public.urunler set recete = $1::jsonb where id = 'inc-bot'", [JSON.stringify(recete)]);
    const pg = (await c.query("select public.pln_rez_beklenen('inc-bot', $1, $2::jsonb, $3::jsonb) b", [u.renk, JSON.stringify(u.bedenMiktarlari), JSON.stringify(u.ambalaj)])).rows[0].b
      .map((r) => anahtar(r.urun_id, r.renk, r.beden, r.miktar)).sort();
    if (js.length) dolu++; else bos++;
    const tk = `${tercih ? Object.keys(tercih).join("+") : "tercih yok"}`; turler[tk] = (turler[tk] || 0) + 1;
    if (JSON.stringify(js) !== JSON.stringify(pg)) {
      if (fark++ < 8) console.log(`  FARK #${i} tercih=${JSON.stringify(tercih)} bm=${JSON.stringify(u.bedenMiktarlari)}\n    reçete ${JSON.stringify(recete)}\n    js ${JSON.stringify(js)}\n    pg ${JSON.stringify(pg)}`);
    }
  }
  console.log(`JS↔PG rezervasyon: ${ADET} reçete · rezervasyonlu ${dolu} · rezervasyonsuz ${bos} · tercih dağılımı ${JSON.stringify(turler)} · FARK ${fark}`);
  await c.end(); psql("postgres", `drop database if exists ${db}`);
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(2); });
