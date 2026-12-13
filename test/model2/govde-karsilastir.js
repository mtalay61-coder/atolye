// A4-1 — canlı işlev gövdesi karşılaştırması (YEREL; canlıya bağlanmaz).
// Girdi: A4-1-canli-govde-salt-okur.sql'in canlı çıktısı (Supabase CSV dışa aktarımı: başlık bolum,islev,sira,deger) ya da psql
// "-A -F '|' -t" çıktısı. Aynı sorgu yerel tabanda koşulur ve işlev işlev sınıflanır:
//   AYNI               md5_ham eşit (satır sonu dahil birebir — A4-0 S7 ölçüsü)
//   YALNIZ_SATIR_SONU  md5_crsiz eşit, md5_ham farklı → kod aynı, yalnız CR / CRLF farkı
//   KOD_FARKI          md5_crsiz farklı → gerçek kod farkı; fis_iptal / fis_kes_rez için farklı satır numaraları verilir
//   CANLIDA_YOK / YERELDE_YOK
// Kullanım: node govde-karsilastir.js <canli-cikti> [yerel_db=den_hiza_a4]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function csvSatirlar(metin) {
  const satirlar = []; let alan = "", satir = [], tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const ch = metin[i];
    if (tirnak) {
      if (ch === '"' && metin[i + 1] === '"') { alan += '"'; i++; } else if (ch === '"') tirnak = false; else alan += ch;
    } else if (ch === '"') tirnak = true;
    else if (ch === ",") { satir.push(alan); alan = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && metin[i + 1] === "\n") i++; satir.push(alan); satirlar.push(satir); satir = []; alan = ""; }
    else alan += ch;
  }
  if (alan !== "" || satir.length) { satir.push(alan); satirlar.push(satir); }
  return satirlar.filter((s) => s.length >= 4);
}
function oku(metin) {
  const borulu = !/^\s*"?bolum"?,/.test(metin) && metin.includes("|");
  const satirlar = borulu
    ? metin.split(/\r?\n/).filter(Boolean).map((l) => { const p = l.split("|"); return [p[0], p[1], p[2], p.slice(3).join("|")]; })
    : csvSatirlar(metin).filter((s) => s[0] !== "bolum");
  const o = { OZET: {}, TETIK: {}, SATIR: {} };
  for (const [bolum, islev, sira, deger] of satirlar) {
    if (bolum === "SATIR") (o.SATIR[islev] = o.SATIR[islev] || [])[Number(sira) - 1] = deger;
    else if (bolum in o) o[bolum][islev] = deger === "YOK" ? null : JSON.parse(deger);
  }
  return o;
}
function satirFarki(a = [], b = []) {
  // Basit LCS'siz yaklaşım yeterli değil (satır kayması); en uzun ortak alt dizi ile eklenen / silinen satırlar.
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const yalnizCanli = [], yalnizYerel = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) yalnizCanli.push(++i); else yalnizYerel.push(++j); }
  while (i < n) yalnizCanli.push(++i); while (j < m) yalnizYerel.push(++j);
  return { yalnizCanli, yalnizYerel };
}
function karsilastir(canli, yerel) {
  const sonuc = [];
  for (const islev of [...new Set([...Object.keys(canli.OZET), ...Object.keys(yerel.OZET)])].sort()) {
    const c = canli.OZET[islev], y = yerel.OZET[islev];
    let sinif;
    if (!c && !y) sinif = "IKISINDE_YOK"; else if (!c) sinif = "CANLIDA_YOK"; else if (!y) sinif = "YERELDE_YOK";
    else if (c.md5_ham === y.md5_ham) sinif = "AYNI";
    else if (c.md5_crsiz === y.md5_crsiz) sinif = "YALNIZ_SATIR_SONU";
    else sinif = "KOD_FARKI";
    const r = { islev, sinif };
    if (c && y && sinif !== "AYNI") { r.cr = `${c.cr}↔${y.cr}`; if (c.imza !== y.imza) r.imza = `${c.imza}↔${y.imza}`; }
    if (sinif === "KOD_FARKI" && canli.SATIR[islev]) r.satir = satirFarki(canli.SATIR[islev], yerel.SATIR[islev]);
    sonuc.push(r);
  }
  for (const t of [...new Set([...Object.keys(canli.TETIK), ...Object.keys(yerel.TETIK)])].sort()) {
    const c = canli.TETIK[t], y = yerel.TETIK[t];
    sonuc.push({ islev: "tetik:" + t, sinif: !c ? "CANLIDA_YOK" : !y ? "YERELDE_YOK" : c.md5 === y.md5 && c.etkin === y.etkin ? "AYNI" : "FARKLI" });
  }
  return sonuc;
}
module.exports = { oku, karsilastir };

if (require.main === module) {
  const [dosya, db = "den_hiza_a4"] = process.argv.slice(2);
  if (!dosya) { console.error("kullanım: node govde-karsilastir.js <canli-cikti> [yerel_db]"); process.exit(2); }
  const sorgu = path.join(__dirname, "../../stok-v2/model2/A4-1-canli-govde-salt-okur.sql");
  const yerelMetin = execFileSync("psql", ["-X", "-A", "-F", "|", "-t", "-v", "ON_ERROR_STOP=1", "-d", db, "-f", sorgu], { encoding: "utf8" });
  const s = karsilastir(oku(fs.readFileSync(dosya, "utf8")), oku(yerelMetin));
  for (const r of s) console.log(`${r.sinif.padEnd(18)} ${r.islev}${r.cr ? "  CR " + r.cr : ""}${r.imza ? "  imza " + r.imza : ""}${r.satir ? `  yalnız canlıda satır ${JSON.stringify(r.satir.yalnizCanli)} / yalnız yerelde ${JSON.stringify(r.satir.yalnizYerel)}` : ""}`);
  const kod = s.filter((r) => r.sinif !== "AYNI" && r.sinif !== "YALNIZ_SATIR_SONU");
  console.log(`\nÖZET: ${s.length} öğe — AYNI ${s.filter((r) => r.sinif === "AYNI").length}, YALNIZ_SATIR_SONU ${s.filter((r) => r.sinif === "YALNIZ_SATIR_SONU").length}, kod / varlık farkı ${kod.length}`);
  process.exit(kod.length ? 1 : 0);
}
