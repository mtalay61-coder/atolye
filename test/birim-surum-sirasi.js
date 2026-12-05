// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık). Kullanıcı: "İki dalın aday / geri dönüş numaralarını yayın sırasına göre
// tek tabloda düzenle; eski sürüme otomatik dönüş sorunu oluşmasın."
// NEDEN: açık uygulama yalnız surum.json'daki sürüm KENDİSİNDEN YENİYSE kendiliğinden geçer (030 `surumeOtomatikGec` →
// `surumDahaYeniMi`). Geri dönüş adaydan DÜŞÜK numaralıysa (eski hazırlık: aday 1.744.130, geri dönüş 1.744.129) adayı açmış cihazlar
// geri dönüşe HİÇ geçmez. Bu yüzden her geri dönüş, geri aldığı adaydan YÜKSEK numara taşır; tablo yayın sırasıyla artar.
// Tablo `stok-v2/guvenlik/167-YAYIN-SIRASI.md` ile aynıdır.
const { surumDahaYeniMi } = require("./erp.cjs");
const YAYINDA = "1.744.124";
const SIRA = [
  { is: "#400 tüketim hassasiyeti", aday: "1.744.130", geriDonus: "1.744.131", geriDonusKodu: "1.744.124" },
  // #401 1.744.132'de derlendi ama yayınlanmadı; aynı numaraya yeni kod derlenmez (yap.sh koruması) → 1.744.134 (4 Aralık). 132 / 133 BOŞ kalır.
  // 5 Aralık: 134 de dalda derlendi (yayınlanmadı); dördüncü tur yeni kod → 1.744.136. 134 / 135 BOŞ kalır.
  { is: "#401 planlama bütünlüğü", aday: "1.744.136", geriDonus: "1.744.137", geriDonusKodu: "1.744.130" },
  { is: "ambalaj (ayrı dal)", aday: "1.744.138", geriDonus: "1.744.139", geriDonusKodu: "1.744.136" },
];
let kaldi = 0;
const ok = (ad, k) => { console.log(`  ${k ? "✓" : "✗"} ${ad}`); if (!k) kaldi++; };
ok("otomatik geçiş yalnız yukarı: 1.744.129, 1.744.130'dan yeni DEĞİL (eski hazırlığın sorunu)", surumDahaYeniMi("1.744.129", "1.744.130") === false);
ok("sayı sayı karşılaştırma (1.744.131 > 1.744.130, 1.744.1000 > 1.744.999)", surumDahaYeniMi("1.744.131", "1.744.130") && surumDahaYeniMi("1.744.1000", "1.744.999"));
let onceki = YAYINDA;
SIRA.forEach((x) => {
  ok(`${x.is}: aday ${x.aday} yayındakinden / öncekinden yeni (${onceki})`, surumDahaYeniMi(x.aday, onceki));
  ok(`${x.is}: geri dönüş ${x.geriDonus} adaydan YENİ → adayı açmış cihazlar kendiliğinden geçer`, surumDahaYeniMi(x.geriDonus, x.aday));
  ok(`${x.is}: geri dönüş kodu ${x.geriDonusKodu} = bir önceki adım`, x.geriDonusKodu === (SIRA[SIRA.indexOf(x) - 1] || { aday: YAYINDA }).aday);
  onceki = x.geriDonus;   // sonraki aday, önceki işin geri dönüş numarasından da yüksek olmalı (geri dönülmüş olsa bile ileri geçilir)
});
const tum = SIRA.flatMap((x) => [x.aday, x.geriDonus]);
ok("numaralar tekil", new Set(tum).size === tum.length);
// Yayınlanmamış, terk edilmiş derleme numaraları (1.744.129 eski geri dönüş, 1.744.132 / 1.744.134 #401'in önceki derlemeleri) tabloda YOK:
// kimse onlara yönlenmez.
ok("terk edilen numaralar (129, 132, 133, 134, 135) tabloda yok", ["1.744.129", "1.744.132", "1.744.133", "1.744.134", "1.744.135"].every((n) => !tum.includes(n)));
// #400'ün TAM geri dönüşü (124 kodu), surum.json 136'ya çevrildikten sonra (167 G2): 131 artık geri dönüş değil; hazırlık numarası 1.744.140.
const G2 = "1.744.140";
ok("136 / 137'ye geçmiş cihaz 131'e kendiliğinden GEÇMEZ (131, #400 geri dönüşü yalnız 136'dan önce)", !surumDahaYeniMi("1.744.131", "1.744.136") && !surumDahaYeniMi("1.744.131", "1.744.137"));
ok(`G2 ${G2} tablodaki bütün numaralardan yeni (ambalaj dahil) ve tekil`, tum.every((n) => surumDahaYeniMi(G2, n)) && !tum.includes(G2));
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
