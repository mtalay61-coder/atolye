// Ham koşu çıktılarını depoya koymadan önce maskeler. Neden: çıktılar yerel yolları, olası e-posta / anahtar
// / oturum değerlerini taşıyabilir; depo paylaşılır. Kurallar bilerek geniş: yanlış pozitif zararsız (yalnız metin
// gizlenir), kaçan bir gizli değer zararlı. Kullanım: node maskele.js <girdi> <çıktı>  → stderr'e kural başına sayım.
const fs = require("fs");
const [, , girdi, cikti] = process.argv;
let t = fs.readFileSync(girdi, "utf8");
const kurallar = [
  ["yerel-yol", /(?:\/tmp|\/home|\/root|\/opt|[A-Z]:\\Users)[^\s"'`)\]]*/g, "<YEREL-YOL>"],
  ["e-posta", /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<E-POSTA>"],
  ["jwt", /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "<JWT>"],
  ["supabase-anahtar", /sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "<ANAHTAR>"],
  ["proje-adresi", /[a-z0-9]{20}\.supabase\.co/g, "<PROJE>.supabase.co"],
  ["kullanici-uuid", /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<UUID>"],
];
const sayim = {};
for (const [ad, re, yer] of kurallar) { t = t.replace(re, () => { sayim[ad] = (sayim[ad] || 0) + 1; return yer; }); }
fs.writeFileSync(cikti, t);
process.stderr.write(`${girdi.split("/").pop()}: ${JSON.stringify(sayim)}\n`);
