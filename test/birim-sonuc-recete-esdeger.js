// EŞDEĞERLİK SINAMASI (P7) — istemci (src/056-siparis-recete.jsx, srec*) ile sunucu (stok-v2/guvenlik/146-sonuc-recete-cekirdek.sql,
// srec_*) AYNI girdide AYNI sonuç reçetesini, AYNI hataları ve AYNI özeti üretiyor mu?
//
// Neden ayrı ve neden rastgele: iki ayrı dilde yazılmış aynı kural ancak çok sayıda, köşe durumlarını da kapsayan girdiyle karşılaştırılarak
// güvenilir olur (eksik kimlik, pasif varyant, aynı üçlüye iki varyant, izinli liste adla / kimlikle, kullanılmaz, çakışan işlem, kapsam
// dışı beden, geçersiz varyant, sabit ambalaj satırı …). Tohum sabit: aynı koşu aynı kurguları üretir; hata çıkarsa yeniden üretilebilir.
//
// Gereken: yerel Postgres (srec_esdeger veritabanı, 146 yüklü). Bağlantı komutu SREC_PSQL ile değiştirilebilir.
// kosu.sh'ye EKLENMEDİ (veritabanı gerektirir); elle: `node test/birim-sonuc-recete-esdeger.js [kurgu sayısı]`.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const E = require("./erp.cjs");

const PSQL = process.env.SREC_PSQL || "su postgres -c 'psql -X -q -At -v ON_ERROR_STOP=1 -d srec_esdeger'";
const N = Number(process.argv[2] || 1000);
const psql = (girdi) => {
  const r = spawnSync("sh", ["-c", PSQL], { input: girdi, encoding: "utf8", maxBuffer: 1 << 30 });
  if (r.status !== 0) { console.error(r.stderr); process.exit(2); }
  return r.stdout;
};
// Her koşuda SQL dosyasının GÜNCEL hâli yüklenir (eski işlevle sınanmasın).
psql(fs.readFileSync(path.join(__dirname, "..", "stok-v2", "guvenlik", "146-sonuc-recete-cekirdek.sql"), "utf8"));

// ---- tohumlu rastgele ----
let tohum = Number(process.env.SREC_TOHUM || 20261203);
const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
const sec = (a) => a[Math.floor(rnd() * a.length)];
const olasi = (p) => rnd() < p;
const miktar = () => sec([0, 1, 2, 0.5, 0.084, 0.18, 1.5, 0.333333, 12, "2", "0.25", "1e3", "abc", null, undefined]);

function kurgu(i) {
  const H = ["h1", "h2", "h3", "h4", "h5"], R = ["r1", "r2", "r3", ""], O = ["o-a", "o-b", ""], MR = ["m1", "m2"], MB = ["b36", "b37", "b38"];
  const renkAd = { r1: "Kırmızı", r2: "New Dıamond", r3: "Tanca", "": "" };
  const hammaddeler = H.map((id) => ({ id, ad: id.toUpperCase(), birimId: sec(["b-adet", "b-m", ""]), ambalaj: olasi(0.5), sipariseCikarilabilir: olasi(0.5) }));
  const varyantlar = [];
  let vs = 0;
  H.forEach((h) => R.forEach((r) => O.forEach((o) => { if (olasi(0.55)) varyantlar.push({ id: `v${++vs}`, hammaddeId: h, renkId: r, renkAd: renkAd[r], olcuId: o, aktif: olasi(0.85) }); })));
  if (varyantlar.length && olasi(0.3)) { const k = sec(varyantlar); varyantlar.push({ ...k, id: `v${++vs}`, aktif: !k.aktif }); }   // aynı üçlüye ikinci kayıt
  const katalog = { hammaddeler, varyantlar, urunProsesleri: { u: ["Kesim", "Saya", "Paketleme"] } };
  const standart = [];
  const ns = 1 + Math.floor(rnd() * 9);
  for (let k = 0; k < ns; k++) {
    const tum = olasi(0.5);
    const r = { id: olasi(0.95) ? `s${k}` : "", hammaddeUrunId: sec(H), renkId: sec(R), olcuId: sec(O), miktar: miktar(), proses: sec(["Kesim", "Saya", "Paketleme", ""]),
      mamulRenkId: olasi(0.92) ? sec(MR) : undefined, mamulBeden: tum ? "Tüm Bedenler" : "x", mamulOlcuId: tum ? undefined : (olasi(0.9) ? sec(MB) : undefined),
      aciklama: sec(["", "sol", "sağ"]), eklemeId: sec(["", "e1", "e2"]) };
    if (olasi(0.1)) r.kullanilmaz = true;
    if (olasi(0.4)) r.ambalajDegisken = sec([true, false, null]);
    if (olasi(0.25)) r.ambalajSecenekleri = [sec(["Kırmızı", "New Dıamond", " Tanca ", "Yok"])];
    if (olasi(0.15)) r.ambalajSecenekRenkIdleri = [sec(["r1", "r2", "r3"])];
    if (olasi(0.15)) r.birimId = sec(["b-adet", "b-m"]);
    standart.push(r);
  }
  const vid = () => (olasi(0.85) && varyantlar.length ? sec(varyantlar).id : "v-yok");
  const kapsam = () => (olasi(0.6) ? undefined : MB.filter(() => olasi(0.5)));
  const degisiklikler = [];
  const nd = Math.floor(rnd() * 5);
  for (let k = 0; k < nd; k++) {
    const islem = sec(["kaldir", "degistir", "ekle", "ambalaj"]);
    const d = { id: `d${k}`, islem };
    if (islem === "kaldir" || islem === "degistir") { d.hedefSatirId = sec([...standart.map((r) => r.id), "s-yok"]); d.bedenOlcuIdleri = kapsam(); }
    if (islem === "degistir") { d.varyantId = vid(); if (olasi(0.5)) d.miktar = miktar(); if (olasi(0.3)) d.birimId = sec(["b-adet", "b-m"]); if (olasi(0.3)) d.proses = sec(["Kesim", "Saya", "X"]); }
    if (islem === "ekle") { d.varyantId = vid(); d.miktar = miktar(); d.birimId = sec(["b-adet", "b-m", undefined]); d.proses = sec(["Kesim", "Paketleme", undefined]); d.aciklama = sec([undefined, "not"]); d.bedenOlcuIdleri = kapsam(); }
    if (islem === "ambalaj") { d.hedefHammaddeId = sec(H); if (olasi(0.25)) d.kullanilmaz = true; else d.renkId = sec(R); }
    if (d.bedenOlcuIdleri === undefined) delete d.bedenOlcuIdleri;
    degisiklikler.push(d);
  }
  const siparisGeneli = [];
  H.forEach((h) => { if (olasi(0.3)) siparisGeneli.push(olasi(0.2) ? { id: `g-${h}`, hedefHammaddeId: h, kullanilmaz: true } : { id: `g-${h}`, hedefHammaddeId: h, renkId: sec(R) }); });
  const g = { standart, kalem: { urunId: "u", renkId: sec(MR) }, degisiklikler, siparisGeneli, katalog };
  const olcular = MB.filter(() => olasi(0.7));
  return { i, g: JSON.parse(JSON.stringify(g)), olcular };   // JSON'dan geçir: undefined alanlar iki tarafta da yok
}

const kurgular = Array.from({ length: N }, (_, i) => kurgu(i));
const A = "\u0002";
const veri = kurgular.map((k) => `${k.i}${A}${JSON.stringify(k.g)}${A}${JSON.stringify(k.olcular)}`).join("\n");
const t0 = Date.now();
const cikti = psql(`create temp table k (i int, g jsonb, o jsonb);
copy k from stdin with (format csv, delimiter e'\\x02', quote e'\\x01');
${veri}
\\.
select i, srec_kalem_sonucu(g, o)::text from k order by i;
`);
const sure = Date.now() - t0;
const sunucu = new Map(cikti.split("\n").filter(Boolean).map((l) => { const p = l.indexOf("|"); return [Number(l.slice(0, p)), JSON.parse(l.slice(p + 1))]; }));

const satirMetni = (r) => ["id", "durum", "kaynak", "degisiklikId", "standartSatirId", "hammaddeUrunId", "varyantId", "renkId", "olcuId"].map((a) => (r[a] == null ? "" : String(r[a])))
  .concat([E.srecSayiMetni(r.miktar)]).concat(["birimId", "proses", "aciklama", "eklemeId", "mamulRenkId", "mamulOlcuId"].map((a) => (r[a] == null ? "" : String(r[a])))).join("|");
let farkli = 0, satirToplam = 0, hataliKurgu = 0;
const ornek = [];
for (const k of kurgular) {
  const js = E.srecKalemSonucu(k.g, k.olcular);
  const sq = sunucu.get(k.i);
  const a = { satir: js.satirlar.map(satirMetni), hata: js.hatalar.map((h) => `${h.kod}|${h.ref}`).sort(), ozet: js.ozet };
  const b = { satir: sq.satirlar.map(satirMetni), hata: sq.hatalar.map((h) => `${h.kod}|${h.ref}`).sort(), ozet: sq.ozet };
  satirToplam += a.satir.length;
  if (a.hata.length) hataliKurgu++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { farkli++; if (ornek.length < 3) ornek.push({ i: k.i, js: a, sql: b }); }
}
console.log(`  ${farkli === 0 ? "✓" : "✗"} P7 ${N} rastgele kurgu: satırlar + hatalar + özet istemci = sunucu (${satirToplam} satır, ${hataliKurgu} kurguda hata) — fark ${farkli}`);
console.log(`    sunucu hesap süresi: ${N} kurgu ${sure} ms (psql dahil)`);
if (ornek.length) console.log(JSON.stringify(ornek, null, 1).slice(0, 4000));

// ---- ÖZET SIRADAN BAĞIMSIZ: satırlar KARIŞIK sırayla verildiğinde de iki taraf aynı özeti üretir (sıralama özetin içinde) ----
const karisik = kurgular.slice(0, 300).map((k) => { const r = E.srecKalemSonucu(k.g, k.olcular).satirlar.slice(); for (let j = r.length - 1; j > 0; j--) { const x = Math.floor(rnd() * (j + 1)); [r[j], r[x]] = [r[x], r[j]]; } return r; });
const ozetCikti = psql(`create temp table z (i int, s jsonb);
copy z from stdin with (format csv, delimiter e'\\x02', quote e'\\x01');
${karisik.map((r, i) => `${i}${A}${JSON.stringify(r)}`).join("\n")}
\\.
select srec_ozet(s) from z order by i;
`).split("\n").filter(Boolean);
const ozetFark = karisik.filter((r, i) => E.srecOzet(r) !== ozetCikti[i] || E.srecOzet(r) !== E.srecOzet(E.srecKalemSonucu(kurgular[i].g, kurgular[i].olcular).satirlar)).length;
console.log(`  ${ozetFark === 0 ? "✓" : "✗"} OZ1 300 kurguda satırlar karıştırılınca özet değişmez ve iki tarafta aynı — fark ${ozetFark}`);
if (ozetFark) farkli++;

// ---- SABİTLEME DOĞRULAMASI: sunucu istemcinin özetine körü körüne güvenmez, satır kabul etmez ----
const temiz = kurgular.find((k) => { const r = E.srecKalemSonucu(k.g, k.olcular); return r.hatalar.length === 0 && r.satirlar.length > 0; });
const hatali = kurgular.find((k) => E.srecKalemSonucu(k.g, k.olcular).hatalar.length > 0);
const js = E.srecKalemSonucu(temiz.g, temiz.olcular);
const q = (g, o, ozet) => `select srec_sabitle_dogrula('${JSON.stringify(g).replace(/'/g, "''")}'::jsonb, '${JSON.stringify(o)}'::jsonb, ${ozet === null ? "null" : `'${ozet}'`})::text;`;
const dene = (sql) => { const r = spawnSync("sh", ["-c", PSQL], { input: sql, encoding: "utf8" }); return r.status === 0 ? { ok: JSON.parse(r.stdout.trim()) } : { hata: (r.stderr.match(/KR10[01]/) || ["?"])[0] }; };
const r1 = dene(q(temiz.g, temiz.olcular, js.ozet));
let bas = 0;
const yaz = (ad, kosul) => { console.log(`  ${kosul ? "✓" : "✗"} ${ad}`); if (!kosul) bas = 1; };
yaz("SD1 istemcinin özeti sunucununkiyle aynı → sunucu KENDİ hesapladığı satırları döndürür (istemcininkiyle birebir)",
  !!r1.ok && JSON.stringify(r1.ok.receteSabit.map(satirMetni)) === JSON.stringify(js.satirlar.map(satirMetni)) && r1.ok.bilgi.ozet === js.ozet);
yaz("SD2 özet yok → KR100 (sabitlenmez)", dene(q(temiz.g, temiz.olcular, null)).hata === "KR100");
yaz("SD3 bayat / değiştirilmiş özet → KR100", dene(q(temiz.g, temiz.olcular, "0".repeat(64))).hata === "KR100");
const kurcali = JSON.parse(JSON.stringify(temiz.g));   // istemci başka veri gördü: sunucudaki reçetede bir satırın miktarı farklı
const etkin = kurcali.standart.find((r) => r.id && r.mamulRenkId === kurcali.kalem.renkId && typeof r.miktar === "number");
if (etkin) etkin.miktar = etkin.miktar + 1;
yaz("SD4 sunucunun verisi istemcinin gördüğünden farklı (miktar) → istemcinin özeti reddedilir (KR100)", !etkin || dene(q(kurcali, temiz.olcular, js.ozet)).hata === "KR100");
yaz("SD5 eksik / geçersiz sonuç (hata) → KR101, özet doğru olsa bile sabitlenmez",
  dene(q(hatali.g, hatali.olcular, E.srecKalemSonucu(hatali.g, hatali.olcular).ozet)).hata === "KR101");
process.exit(farkli || bas ? 1 : 0);
