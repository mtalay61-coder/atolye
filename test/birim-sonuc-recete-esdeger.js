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
psql(fs.readFileSync(process.env.SREC_SQL || path.join(__dirname, "..", "stok-v2", "guvenlik", "146-sonuc-recete-cekirdek.sql"), "utf8"));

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
    if (olasi(0.3)) r.renk = sec(["", " ", "Kırmızı", "Standart", "Renksiz", "\t"]);   // O15: adı yazılı / kimliksiz renk
    if (olasi(0.3)) r.beden = sec(["", "100", "Standart", " "]);
    // O18: açık işaret. Kimliği boş satırda çoğunlukla işaretli (geçerli renksiz/ölçüsüz yol da sınansın), arada çelişki ve
    // "true" metni / 1 / false gibi işaret SAYILMAYAN değerler (JS === true ile SQL = 'true'::jsonb aynı kararı vermeli).
    const isaret = (bos) => (bos ? (olasi(0.7) ? true : sec([undefined, "true", 1, false, null])) : (olasi(0.1) ? sec([true, "true", 1]) : undefined));
    { const x = isaret(r.renkId === ""); if (x !== undefined) r.renkYok = x; }
    { const x = isaret(r.olcuId === ""); if (x !== undefined) r.olcuYok = x; }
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

// ---- SİPARİŞ ONAY KAPISI (PO): JS srecSiparisOnayKapisi = SQL srec_siparis_onay_hatalari (değişiklik doğrulaması + standart kimlik +
// sipariş geneli + sonuç hataları + boş reçete). Sunucu onayı kendi hesabıyla verir (Aşama 2); bu iki tarafın aynı kararı verdiğini sınar.
// Kurgu başına bir sipariş: kurgunun kalemi + aynı ürünün öteki rengi (değişikliksiz) + standart reçetede geçmeyen ürün (RECETE_BOS).
const onayGirdi = kurgular.map((k) => ({ siparisGeneli: k.g.siparisGeneli, katalog: k.g.katalog, standartlar: { u: k.g.standart },
  kalemler: [{ urunId: "u", renkId: k.g.kalem.renkId, olcuIdleri: k.olcular, degisiklikler: k.g.degisiklikler },
             { urunId: "u", renkId: k.g.kalem.renkId === "m1" ? "m2" : "m1", olcuIdleri: k.olcular, degisiklikler: [] },
             { urunId: "u-bos", renkId: "m1", olcuIdleri: k.olcular, degisiklikler: [] }] }));
// Ek bozmalar (ayrı tohum: öteki bölümlerin kurguları değişmesin) — rastgele üreticinin üretmediği kodlar: geçersiz işlem / kimliksiz
// değişiklik, varyantla çelişen renk / ölçü kimliği, "kullanılmaz" satıra işlem, kartı olmayan sipariş geneli hammaddesi.
{ let t2 = 77; const r2 = () => { t2 = (t2 * 1103515245 + 12345) % 2147483648; return t2 / 2147483648; };
  onayGirdi.forEach((s, i) => { const k = s.kalemler[0], g = kurgular[i].g; const d = JSON.parse(JSON.stringify(k.degisiklikler));
    if (r2() < 0.15) d.push(r2() < 0.5 ? { id: `x${i}`, islem: "sil" } : { islem: "kaldir", hedefSatirId: (g.standart[0] || {}).id });
    if (r2() < 0.15) { const v = (g.katalog.varyantlar || [])[0]; if (v) d.push({ id: `vu${i}`, islem: "ekle", varyantId: v.id, renkId: v.renkId + "x", miktar: 1, proses: "Kesim" }); }
    if (r2() < 0.15) { const r = g.standart.find((x) => x.kullanilmaz && x.id); if (r) d.push({ id: `hk${i}`, islem: "kaldir", hedefSatirId: r.id }); }
    if (r2() < 0.1) s.siparisGeneli = (s.siparisGeneli || []).concat([{ id: `gy${i}`, hedefHammaddeId: "h-yok", renkId: "r1" }]);
    k.degisiklikler = d; }); }
const onayCikti = psql(`create temp table po (i int, s jsonb);
copy po from stdin with (format csv, delimiter e'\\x02', quote e'\\x01');
${onayGirdi.map((s, i) => `${i}${A}${JSON.stringify(s)}`).join("\n")}
\\.
select i, srec_siparis_onay_hatalari(s)::text from po order by i;
`).split("\n").filter(Boolean).map((l) => JSON.parse(l.slice(l.indexOf("|") + 1)));
const onayMetni = (liste) => liste.map((h) => `${h.kod}|${h.ref}|${h.kalem ? h.kalem.urunId + "|" + h.kalem.renkId : ""}`).sort();
let onayFark = 0, onayHatali = 0; const onayKodlar = new Set(); const onayOrnek = [];
onayGirdi.forEach((s, i) => {
  const a = onayMetni(E.srecSiparisOnayKapisi(s)), b = onayMetni(onayCikti[i]);
  a.forEach((x) => onayKodlar.add(x.split("|")[0]));
  if (a.length) onayHatali++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { onayFark++; if (onayOrnek.length < 2) onayOrnek.push({ i, js: a, sql: b }); }
});
console.log(`  ${onayFark === 0 ? "✓" : "✗"} PO ${N} sipariş: onay kapısı hataları istemci = sunucu (${onayHatali} siparişte hata; ${onayKodlar.size} ayrı kod: ${[...onayKodlar].sort().join(" ")}) — fark ${onayFark}`);
if (onayOrnek.length) console.log(JSON.stringify(onayOrnek, null, 1).slice(0, 3000));
if (onayFark) farkli++;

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
// Sonuçta GERÇEKTEN etkin ve miktarı standarttan gelen bir satır seçilir (kaldırılmış / değiştirilmiş / kullanılmaz satırın miktarı
// sonucu değiştirmez; öyle bir seçim sınamayı boşa çıkarırdı — tohum 7'de oldu).
const etkinIdler = new Set(js.satirlar.filter((r) => r.durum === "etkin" && r.standartSatirId && r.degisiklikId === "").map((r) => r.standartSatirId));
const etkin = kurcali.standart.find((r) => etkinIdler.has(r.id) && typeof r.miktar === "number");
if (etkin) etkin.miktar = etkin.miktar + 1;
yaz("SD4 sunucunun verisi istemcinin gördüğünden farklı (miktar) → istemcinin özeti reddedilir (KR100)", !etkin || dene(q(kurcali, temiz.olcular, js.ozet)).hata === "KR100");
yaz("SD5 eksik / geçersiz sonuç (hata) → KR101, özet doğru olsa bile sabitlenmez",
  dene(q(hatali.g, hatali.olcular, E.srecKalemSonucu(hatali.g, hatali.olcular).ozet)).hata === "KR101");

// ---- EMİR DÜZEYİ (P8): açık bağlı emir sonucu + rezervasyon istemci = sunucu ----
// Aynı ürün + renkte 1–3 kalem: biri kurgunun değişiklikleri, biri ya AYNI ya FARKLI (alt küme) değişiklik, biri değişikliksiz. Bağlar
// beden başına rastgele kalem alt kümesi; bazı bağlar iptal kalemi (gler'de olmayan) gösterir. Beden miktarı tam sayı (sözleşme).
const emirKurgulari = kurgular.map((k) => {
  const d = k.g.degisiklikler, ks = { Ka: d, Kb: olasi(0.5) ? d : d.filter(() => olasi(0.5)), Kc: [] };
  const gler = {};
  Object.keys(ks).forEach((id) => { if (olasi(0.85)) gler[id] = { ...k.g, degisiklikler: ks[id] }; });
  const baglar = [];
  k.olcular.forEach((o) => ["Ka", "Kb", "Kc", "K-iptal"].forEach((id) => { if (olasi(0.4)) baglar.push({ kalemId: id, olcuId: o }); }));
  const bm = {};
  k.olcular.forEach((o) => { bm[o] = sec([1, 2, 7, 10, 25]); });
  return { i: k.i, gler, baglar, bedenler: k.olcular, bm };
});
const emirCikti = psql(`create temp table e (i int, gler jsonb, baglar jsonb, bedenler jsonb, bm jsonb);
copy e from stdin with (format csv, delimiter e'\\x02', quote e'\\x01');
${emirKurgulari.map((x) => [x.i, JSON.stringify(x.gler), JSON.stringify(x.baglar), JSON.stringify(x.bedenler), JSON.stringify(x.bm)].join(A)).join("\n")}
\\.
select i, (select jsonb_build_object('s', s, 'r', srec_emir_rezervasyon(s -> 'satirlar', bm, 'E')) from (select srec_emir_sonucu(gler, baglar, 'E', bedenler) as s) t)::text from e order by i;
`);
const emirSunucu = new Map(emirCikti.split("\n").filter(Boolean).map((l) => { const p = l.indexOf("|"); return [Number(l.slice(0, p)), JSON.parse(l.slice(p + 1))]; }));
const rezMetni = (r) => [r.emirId, r.varyantId, r.hammaddeUrunId, r.renkId, r.olcuId, r.birimId, E.srecSayiMetni(r.miktar)].map((x) => (x == null ? "" : String(x))).join("|");
let emirFark = 0, cakisma = 0, bagsiz = 0, temizEmir = 0;
const emirOrnek = [];
for (const x of emirKurgulari) {
  const js = E.srecEmirSonucu(x.gler, x.baglar, "E", x.bedenler), sq = emirSunucu.get(x.i).s;
  const jr = E.srecEmirRezervasyonlari({ id: "E", bedenMiktarlari: x.bm }, js.satirlar), sr = emirSunucu.get(x.i).r;
  const a = { satir: js.satirlar.map(satirMetni), hata: js.hatalar.map((h) => `${h.kod}|${h.ref}`), ozet: js.ozet, rez: jr.map(rezMetni) };
  const b = { satir: sq.satirlar.map(satirMetni), hata: sq.hatalar.map((h) => `${h.kod}|${h.ref}`), ozet: sq.ozet, rez: sr.map(rezMetni) };
  if (a.hata.some((h) => h.startsWith("EMIR_RECETE_CAKISMA"))) cakisma++;
  if (a.hata.some((h) => h.startsWith("EMIR_BEDEN_BAGSIZ"))) bagsiz++;
  if (!a.hata.length && a.rez.length) temizEmir++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { emirFark++; if (emirOrnek.length < 2) emirOrnek.push({ i: x.i, js: a, sql: b }); }
}
console.log(`  ${emirFark === 0 ? "✓" : "✗"} P8 ${N} emir kurgusu: satırlar + hatalar (sırası dahil) + özet + rezervasyon istemci = sunucu (${cakisma} çakışma, ${bagsiz} bağsız beden, ${temizEmir} temiz) — fark ${emirFark}`);
if (emirOrnek.length) console.log(JSON.stringify(emirOrnek, null, 1).slice(0, 4000));
if (emirFark) farkli++;

// ---- ONAYLI GÜNCELLEME ve İŞ VERME KAPISI (sunucu): istemci satır göndermez, özetle onaylar ----
const ek = emirKurgulari.find((x) => { const r = E.srecEmirSonucu(x.gler, x.baglar, "E", x.bedenler); return !r.hatalar.length && r.satirlar.some((s) => s.durum === "etkin"); });
const ekJs = E.srecEmirSonucu(ek.gler, ek.baglar, "E", ek.bedenler);
const eskiOzet = "f".repeat(64);   // emrin sabit reçetesi bugünkü sonuçtan farklı (sipariş değişmiş gibi)
const sqlS = (v) => (v === null ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const gq = (o) => `select srec_emir_guncelle_dogrula(${sqlS(JSON.stringify(o.gler || ek.gler))}::jsonb, ${sqlS(JSON.stringify(ek.baglar))}::jsonb, 'E', ${sqlS(JSON.stringify(ek.bedenler))}::jsonb, ${sqlS(JSON.stringify(ek.bm))}::jsonb, ${o.baslamis || false}, ${o.iptal || false}, ${sqlS(o.sabit === undefined ? eskiOzet : o.sabit)}, ${sqlS(o.eski === undefined ? eskiOzet : o.eski)}, ${sqlS(o.yeni === undefined ? ekJs.ozet : o.yeni)})::text;`;
const kq = (o) => `select srec_is_verme_kapisi(${sqlS(JSON.stringify(ek.gler))}::jsonb, ${sqlS(JSON.stringify(ek.baglar))}::jsonb, 'E', ${sqlS(JSON.stringify(ek.bedenler))}::jsonb, ${o.baslamis || false}, ${o.iptal || false}, ${sqlS(o.sabit)})::text;`;
const kr = (sql) => { const r = spawnSync("sh", ["-c", PSQL], { input: sql, encoding: "utf8" }); return r.status === 0 ? { ok: r.stdout.trim() } : { hata: (r.stderr.match(/KR1[0-9]{2}/) || ["?"])[0] }; };
const g1 = kr(gq({}));
yaz("SG1 doğru onay → sunucu KENDİ satırlarını ve aynı satırlardan rezervasyonu döndürür (istemcininkiyle birebir)",
  !!g1.ok && (() => { const o = JSON.parse(g1.ok); return JSON.stringify(o.receteSabit.map(satirMetni)) === JSON.stringify(ekJs.satirlar.map(satirMetni)) && o.ozet === ekJs.ozet
    && JSON.stringify(o.rezervasyonlar.map(rezMetni)) === JSON.stringify(E.srecEmirRezervasyonlari({ id: "E", bedenMiktarlari: ek.bm }, ekJs.satirlar).map(rezMetni)); })());
yaz("SG2 başlamış emir → KR105 (doğru onayla bile değişmez)", kr(gq({ baslamis: true })).hata === "KR105");
yaz("SG3 iptal emir → KR105", kr(gq({ iptal: true })).hata === "KR105");
yaz("SG4 değişiklik yok (sabit = güncel) → KR106", kr(gq({ sabit: ekJs.ozet, eski: ekJs.ozet })).hata === "KR106");
yaz("SG5 onaylanan farkın eski ucu emrin reçetesi değil (arada güncellendi) → KR106", kr(gq({ eski: "e".repeat(64) })).hata === "KR106");
yaz("SG6 onaylanan yeni uç sunucununki değil (sipariş arada değişti) / yok → KR100", kr(gq({ yeni: "0".repeat(64) })).hata === "KR100" && kr(gq({ yeni: null })).hata === "KR100");
const bozuk = JSON.parse(JSON.stringify(ek.gler));
delete bozuk[Object.keys(bozuk)[0]];
const bozukJs = E.srecEmirSonucu(bozuk, ek.baglar, "E", ek.bedenler);
yaz("SG7 güncel sonuç hatalı (kalem iptal → bağsız / çakışma) → KR101 (istemci özeti doğru olsa bile)", !bozukJs.hatalar.length || kr(gq({ gler: bozuk, yeni: bozukJs.ozet })).hata === "KR101");
yaz("SG8 eski kayıt (sabit reçete yok) → KR106; kapı eski kayda takılmaz", kr(gq({ sabit: null })).hata === "KR106" && kr(kq({ sabit: null })).hata === undefined);
yaz("SK1 iş verme: sabit ≠ güncel → KR107; sabit = güncel → serbest; başlamış → serbest; iptal → KR107",
  kr(kq({ sabit: eskiOzet })).hata === "KR107" && kr(kq({ sabit: ekJs.ozet })).hata === undefined && kr(kq({ sabit: eskiOzet, baslamis: true })).hata === undefined && kr(kq({ sabit: ekJs.ozet, iptal: true })).hata === "KR107");
process.exit(farkli || bas ? 1 : 0);
