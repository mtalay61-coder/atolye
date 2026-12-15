// KÖKEN DENETİMİ (16 Aralık, V-1/V-2 teşhisi — wplan 240 §18).
// Neden: Playwright Chromium'da file:// kökeninde, gezinmeden sonra belge başında çalışan başlangıç betiği bir depoya İLK
// eriştiğinde o depo (localStorage ya da sessionStorage) zaman zaman BOŞ görünür ve yenilemede de boş kalır. Ürün kodu olmadan
// yeniden üretildi (inceleme/k6-depo-koken.js); http(s) kökeninde görülmedi. Yenileme / gezinme yapıp kalıcı depoya bakan bir
// sınama file://'da açılırsa düzenek kaybını ürün kaybı sanabilir (k6'da V-1/V-2 böyle çıktı).
// Kural: `reload` ya da `.goto(` içeren YENİ sınama dosyası https test kökenini (ortak TEST_KOK = https://atolye-test.invalid/,
// `uygulamaAc(..., { adres: TEST_KOK + "test.html" })`) ya da yerel http sunucusunu kullanmalı.
// ESKİ dosyalar aşağıdaki listede: kural öncesi yazıldılar, file:// ile çalışıyorlar. Listede olmaları "sorunsuz" demek DEĞİL —
// aynı olguya açık olabilirler, ÖLÇÜLMEDİ; geçirilen dosya listeden çıkarılır (liste yalnız küçülür).
// Yalnız dosya metnine bakar (kaba süzgeç): yanlış uyarıda dosyaya `// kok-denetim: file-gerekli <neden>` yazılır.
const fs = require("fs");
const path = require("path");
const KOK = __dirname;
const ESKI = new Set([
  "senaryo-depo-koprusu.js", "senaryo-github-yayin.js", "senaryo-gorsel-depo.js", "senaryo-oturum.js", "senaryo-rapor-siparis.js",
  "senaryo-recete-genis.js", "senaryo-yenileme-ekran.js",
  "inceleme/ekran-b12-etkilesim.js", "inceleme/ekran-bildirim-alt-menu.js", "inceleme/ekran-gecis-1744-37.js",
  "inceleme/ekran-geri-al-ileti.js", "inceleme/ekran-sekme-gecis.js", "inceleme/ekran-surum-gecis-46.js",
  "inceleme/ekran-surum-gecis-48.js", "inceleme/ekran-surum-gecis.js", "inceleme/ekran-tanim-tazele.js",
  "inceleme/ekran-uretim-b4-ver.js", "inceleme/ekran-uretim-b4.js", "inceleme/yayin-ekran.js",
]);
const GEZINME = /\breload\b|\.goto\(/;
const HTTPS = /TEST_KOK|atolye-test\.invalid|http:\/\/(127\.0\.0\.1|localhost)/;
const ISTISNA = /\/\/ kok-denetim: file-gerekli \S/;
const dosyalar = [];
for (const d of ["", "inceleme"]) {
  for (const a of fs.readdirSync(path.join(KOK, d))) {
    if (/^(senaryo|birim)-.*\.js$/.test(a) || (d && a.endsWith(".js"))) dosyalar.push(d ? d + "/" + a : a);
  }
}
const ihlal = [], eskiKalan = [], eskiGecmis = [];
for (const f of dosyalar.sort()) {
  const t = fs.readFileSync(path.join(KOK, f), "utf8");
  const sorunlu = GEZINME.test(t) && !HTTPS.test(t) && !ISTISNA.test(t);
  if (ESKI.has(f)) (sorunlu ? eskiKalan : eskiGecmis).push(f);
  else if (sorunlu) ihlal.push(f);
}
for (const f of ESKI) if (!dosyalar.includes(f)) eskiGecmis.push(f + " (dosya yok)");
console.log(`köken denetimi: ${dosyalar.length} dosya; eski file:// listesi ${eskiKalan.length} (ÖLÇÜLMEDİ, çözülmüş sayılmaz)`);
if (eskiGecmis.length) console.log("  listeden çıkarılmalı (artık https / yok): " + eskiGecmis.join(", "));
if (ihlal.length) {
  console.log("  HATA — yenileme/gezinme yapan yeni sınama file:// kökeninde (TEST_KOK kullan):");
  for (const f of ihlal) console.log("   - " + f);
  process.exit(1);
}
if (eskiGecmis.length) process.exit(1);
