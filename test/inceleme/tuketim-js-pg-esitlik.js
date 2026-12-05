// JS ↔ PostgreSQL EŞİTLİĞİ — tüketim ortak kuralı (v1.744.128 istemci ↔ Paket R 18 sunucu)
//
// İstemci receteTuketimi(k, a) ile sunucunun rct_teslim_fis_denetle içindeki ifadesi
// round(round(k,6) * round(a,6), 6) her girdide BİREBİR aynı olmalı: sunucu tolerans
// tanımıyor, tek hane farkı KR093 ile teslimi durdurur. Rastgele katsayılar özellikle
// yarım noktaları (…5 ile biten 7. hane), çok küçük değerleri ve kayan noktada temsil
// edilemeyen ondalıkları içerir. Ayrıca verilen/iade gibi tek değerler için stokOndalik ↔ round(x,6).
// Kullanım: KOPRU_PG=<pg modülü> node inceleme/tuketim-js-pg-esitlik.js  (yerel PG, -h localhost)
const { Client } = require(process.env.KOPRU_PG || "pg");
const { receteTuketimi, stokOndalik } = require("../erp.cjs");

let tohum = 20261204;
const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
const ondalik = (hane) => { const n = Math.floor(rnd() * 10 ** hane); return (n / 10 ** hane).toFixed(hane).replace(/0+$/, "").replace(/\.$/, "") || "0"; };

(async () => {
  const c = new Client({ host: "localhost", user: "postgres", database: "postgres" }); await c.connect();
  const ciftler = [];
  for (let i = 0; i < 20000; i++) {
    const tur = i % 5;
    let k = tur === 0 ? ondalik(7) : tur === 1 ? ondalik(6) : tur === 2 ? (Math.floor(rnd() * 100000) + "5").replace(/^/, "0.0") : tur === 3 ? ondalik(4) : String(Number((rnd() * 3).toFixed(9)));
    if (rnd() < 0.1) k = "-" + k;
    const a = rnd() < 0.8 ? String(1 + Math.floor(rnd() * 40)) : ondalik(3);
    ciftler.push([k, a]);
  }
  // Elle eklenen uç değerler
  ciftler.push(["0.125", "1"], ["0.004", "1"], ["0.0416667", "8"], ["0.0000005", "1"], ["0.0000004999", "1"], ["0.3333335", "3"], ["0.1", "3"], ["1.0000005", "7"], ["-0.0000005", "1"]);
  const r = await c.query(`select round(round(k::numeric,6) * round(a::numeric,6), 6)::text pg, round(k::numeric,6)::text pk
                            from unnest($1::text[], $2::text[]) with ordinality t(k, a, n) order by n`, [ciftler.map((x) => x[0]), ciftler.map((x) => x[1])]);
  let fark = 0, farkV = 0;
  r.rows.forEach((row, i) => {
    const [k, a] = ciftler[i];
    const js = receteTuketimi(Number(k), Number(a));
    if (js !== Number(row.pg)) { if (fark++ < 10) console.log("  FARK tüketim", k, a, "js", js, "pg", row.pg); }
    const jv = stokOndalik(Number(k));
    if (jv !== Number(row.pk)) { if (farkV++ < 10) console.log("  FARK tek değer", k, "js", jv, "pg", row.pk); }
  });
  console.log(`JS↔PG: ${ciftler.length} çift · tüketim farkı ${fark} · tek değer (verilen/iade) farkı ${farkV}`);
  await c.end(); process.exit(fark || farkV ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
