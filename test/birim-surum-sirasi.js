// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık; on birinci düzen 6 Aralık). Kullanıcı: "İki dalın aday / geri dönüş
// numaralarını yayın sırasına göre tek tabloda düzenle; eski sürüme otomatik dönüş sorunu oluşmasın." + (6 Aralık): "Geri dönüş numarası,
// cihazların gördüğü en yüksek sürümden büyük olmalı. Üst paketler yayınlandıktan sonra 189/194'e sırayla dönülebileceğini varsayma."
// NEDEN: açık uygulama yalnız surum.json'daki sürüm KENDİSİNDEN YENİYSE kendiliğinden geçer (030 `surumeOtomatikGec` →
// `surumDahaYeniMi`). Geri dönüş, herhangi bir cihazın o ana dek GÖRMÜŞ olabileceği en yüksek numaradan küçükse o cihaz geri dönüşe
// HİÇ geçmez. Bu yüzden:
//   - her paketin KENDİ geri dönüşü (189 / 194 / 198 / 200) yalnız o paketin adayı yayındaki en yüksek numarayken kullanılabilir;
//   - üst paket yayınlandıktan sonra daha eski bir koda dönmek için DERİN geri dönüş numaraları ayrılır: tablodaki bütün numaralardan
//     yüksek ve daha eski koda daha yüksek numara (geriye doğru her adım bir öncekinden yüksek kalsın).
// Tablo `stok-v2/guvenlik/167-YAYIN-SIRASI.md` ile aynıdır; dosya #401, Proses ve plan kaydı dallarında BİREBİR aynı tutulur.
const { surumDahaYeniMi } = require("./erp.cjs");
const YAYINDA = "1.744.186";   // 6 Aralık: #400 main'de, surum.json 186 (PR #402). Yayındaki geri dönüşü 187 (124 kodu).
const YAYIN_GERI = "1.744.187";
const SIRA = [
  { is: "#401 planlama bütünlüğü", aday: "1.744.188", geriDonus: "1.744.189", geriDonusKodu: "1.744.186" },
  { is: "proses planlama", aday: "1.744.193", geriDonus: "1.744.194", geriDonusKodu: "1.744.188" },
  { is: "plan kaydı tek işlem + plan bağı koruması (174)", aday: "1.744.197", geriDonus: "1.744.198", geriDonusKodu: "1.744.193" },
  { is: "ambalaj (ayrı dal)", aday: "1.744.199", geriDonus: "1.744.200", geriDonusKodu: "1.744.197" },
];
// DERİN GERİ DÖNÜŞ (on birinci düzen): üst paket yayınlandıktan sonra eski koda dönüş. Hiçbiri derlenmedi; gerektiğinde o kodla derlenir.
// Daha eski kod → daha yüksek numara: 193 kodu (201) → 188 kodu (202) → 186 kodu (203) → 124 kodu (204) zinciri her adımda yukarı.
const DERIN = [
  { kod: "1.744.193", no: "1.744.201" },
  { kod: "1.744.188", no: "1.744.202" },
  { kod: "1.744.186", no: "1.744.203" },
  { kod: "1.744.124", no: "1.744.204" },   // G2: #400'ün TAM geri dönüşü (eski adı G2 199 / 201)
];
let kaldi = 0;
const ok = (ad, k) => { console.log(`  ${k ? "✓" : "✗"} ${ad}`); if (!k) kaldi++; };
ok("otomatik geçiş yalnız yukarı: 1.744.129, 1.744.130'dan yeni DEĞİL (eski hazırlığın sorunu)", surumDahaYeniMi("1.744.129", "1.744.130") === false);
ok("sayı sayı karşılaştırma (1.744.131 > 1.744.130, 1.744.1000 > 1.744.999)", surumDahaYeniMi("1.744.131", "1.744.130") && surumDahaYeniMi("1.744.1000", "1.744.999"));
let onceki = YAYINDA;
SIRA.forEach((x, i) => {
  ok(`${x.is}: aday ${x.aday} yayındakinden / öncekinden yeni (${onceki})`, surumDahaYeniMi(x.aday, onceki));
  ok(`${x.is}: geri dönüş ${x.geriDonus} adaydan YENİ → adayı açmış cihazlar kendiliğinden geçer`, surumDahaYeniMi(x.geriDonus, x.aday));
  ok(`${x.is}: geri dönüş kodu ${x.geriDonusKodu} = bir önceki adım`, x.geriDonusKodu === (SIRA[i - 1] || { aday: YAYINDA }).aday);
  onceki = x.geriDonus;
});
const tum = [YAYINDA, YAYIN_GERI, ...SIRA.flatMap((x) => [x.aday, x.geriDonus])];
const derinNo = DERIN.map((d) => d.no);
ok("numaralar tekil (tablo + derin)", new Set([...tum, ...derinNo]).size === tum.length + derinNo.length);
ok("her derin numara tablodaki BÜTÜN numaralardan yüksek", DERIN.every((d) => tum.every((n) => surumDahaYeniMi(d.no, n))));
// Terk edilen numaralar: 129–185 (birinci–yedinci düzen), 190–192 (yalnız ayrılmış, derlenmedi), 195–196 (plan kaydı ilk derlemesi),
// 199 / 201 eski G2 ayırmaları yeniden anlam kazandı (199 ambalaj adayı, 201 derin geri dönüş) — ikisi de hiç derlenmedi.
const TERK = [...Array.from({ length: 57 }, (_, i) => `1.744.${129 + i}`), "1.744.190", "1.744.191", "1.744.192", "1.744.195", "1.744.196"];
ok("terk edilen numaralar tabloda / derinde yok", TERK.every((n) => !tum.includes(n) && !derinNo.includes(n)));
const DERLENMIS_TERK = TERK.filter((n) => !["1.744.190", "1.744.191", "1.744.192"].includes(n));
// Derlenmiş terk numarasını açmış (sınama) cihaz da sonraki her numaraya kendiliğinden geçmeli: 129–185 her adaydan küçük;
// 195 / 196 plan kaydı adayından (197) ve sonrakilerden küçük.
ok("129–185 her adaydan küçük", SIRA.every((x) => DERLENMIS_TERK.filter((n) => !["1.744.195", "1.744.196"].includes(n)).every((n) => surumDahaYeniMi(x.aday, n))));
ok("195 / 196 plan kaydı adayından (197) ve sonrakilerden küçük", SIRA.slice(2).every((x) => ["1.744.195", "1.744.196"].every((n) => surumDahaYeniMi(x.aday, n))));

// SEÇİM KURALI + BÜTÜN GERİYE DÖNÜŞ ZİNCİRLERİ. Durum: yayınlanmış paket sayısı k (0 = yalnız 186) ve o ana dek görülen en yüksek numara.
// Hedef kod istenince: hedef, en son yayınlanan adayın geri dönüş koduysa ve o adayın KENDİ geri dönüşü görülen en yüksekten yeniyse
// kendi geri dönüş; değilse derin numara. Seçilen numara görülen en yüksekten yeni OLMALI (yoksa cihazlar geçmez).
const adaylar = [{ aday: YAYINDA, geriDonus: YAYIN_GERI, geriDonusKodu: "1.744.124" }, ...SIRA];
const enYuksek = (liste) => liste.reduce((a, b) => (surumDahaYeniMi(b, a) ? b : a));
function sec(k, hedefKod, gorulen) {
  const ust = adaylar[k];
  if (ust && ust.geriDonusKodu === hedefKod && surumDahaYeniMi(ust.geriDonus, enYuksek(gorulen))) return ust.geriDonus;
  const d = DERIN.find((x) => x.kod === hedefKod);
  return d ? d.no : null;
}
let zincir = 0, zincirHata = [];
for (let k = 0; k < adaylar.length; k++) {
  // k paketi yayınlandı: görülen = 186 … adaylar[k].aday (ara geri dönüşler kullanılmamış varsayılır; kullanılmışsa da hepsi bir sonraki adaydan küçük).
  const gorulen0 = adaylar.slice(0, k + 1).map((x) => x.aday);
  // geriye doğru her zincir: hedefler adaylar[k-1].aday, adaylar[k-2].aday, … , 124 kodu; her alt kümesi sırasıyla
  const hedefler = [...adaylar.slice(0, k).map((x) => x.aday).reverse(), "1.744.124"];
  const n = hedefler.length;
  for (let maske = 1; maske < (1 << n); maske++) {
    const yol = hedefler.filter((_, i) => maske & (1 << i));
    const gorulen = [...gorulen0];
    let simdiK = k;
    for (const h of yol) {
      const no = sec(simdiK, h, gorulen);
      zincir++;
      if (!no || !surumDahaYeniMi(no, enYuksek(gorulen))) { zincirHata.push(`${adaylar[k].aday} yayında → ${yol.join(" → ")}: ${h} için ${no || "numara yok"} (en yüksek ${enYuksek(gorulen)})`); break; }
      gorulen.push(no);
      simdiK = -1;   // bir geri dönüşten sonra artık "en son aday" kuralı yok → sonraki her adım derin numaradan
    }
  }
}
ok(`bütün geriye dönüş zincirleri (${zincir} adım) cihazların gördüğü en yüksek numaradan YENİ numarayla`, zincirHata.length === 0);
if (zincirHata.length) zincirHata.slice(0, 8).forEach((h) => console.log("     " + h));
// Somut örnekler (167'deki tablo):
ok("197 yayında → 193 koduna: 198 (kendi geri dönüşü)", sec(3, "1.744.193", ["1.744.186", "1.744.188", "1.744.193", "1.744.197"]) === "1.744.198");
ok("197 yayında → 188 koduna: 189 DEĞİL, derin 202", sec(3, "1.744.188", ["1.744.197"]) === "1.744.202" && !surumDahaYeniMi("1.744.194", "1.744.197"));
ok("197 yayında → 186 koduna: 203; 124 koduna: 204", sec(3, "1.744.186", ["1.744.197"]) === "1.744.203" && sec(3, "1.744.124", ["1.744.197"]) === "1.744.204");
ok("193 yayında → 186 koduna: 189 DEĞİL (189 < 193), derin 203", sec(2, "1.744.186", ["1.744.193"]) === "1.744.203");
ok("188 yayında → 186 koduna: 189; 124 koduna 187 DEĞİL, derin 204", sec(1, "1.744.186", ["1.744.188"]) === "1.744.189" && sec(1, "1.744.124", ["1.744.188"]) === "1.744.204");
ok("199 (ambalaj) yayında → 197 koduna: 200; 193 koduna: 198 DEĞİL, derin 201", sec(4, "1.744.197", ["1.744.199"]) === "1.744.200" && sec(4, "1.744.193", ["1.744.199"]) === "1.744.201");
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
