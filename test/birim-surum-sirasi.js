// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık). Kullanıcı: "İki dalın aday / geri dönüş numaralarını yayın sırasına göre
// tek tabloda düzenle; eski sürüme otomatik dönüş sorunu oluşmasın."
// NEDEN: açık uygulama yalnız surum.json'daki sürüm KENDİSİNDEN YENİYSE kendiliğinden geçer (030 `surumeOtomatikGec` →
// `surumDahaYeniMi`). Geri dönüş adaydan DÜŞÜK numaralıysa (eski hazırlık: aday 1.744.130, geri dönüş 1.744.129) adayı açmış cihazlar
// geri dönüşe HİÇ geçmez. Bu yüzden her geri dönüş, geri aldığı adaydan YÜKSEK numara taşır; tablo yayın sırasıyla artar.
// Tablo `stok-v2/guvenlik/167-YAYIN-SIRASI.md` ile aynıdır.
const { surumDahaYeniMi } = require("./erp.cjs");
const YAYINDA = "1.744.124";
const SIRA = [
  // 5 Aralık (altıncı düzen): beşinci düzenin adayı 165'te kesinti doğrulaması (171) kapanış / yanıt kaybı / kalıcı ret açıkları buldu (K, M, J,
  // L) → kod değişti (D1 ön kayıt, D2 içerik özü, D3a teslim yalnız fiş defterinden, M üretim durumu beklenir), 165 yayınlanmaz; numaralar en
  // yüksek ayrılmış numaranın (171, beşinci düzenin G2'si) üstünden.
  { is: "#400 tüketim hassasiyeti", aday: "1.744.172", geriDonus: "1.744.173", geriDonusKodu: "1.744.124" },
  // #401 #400'ün kodunu içerir → o da yeniden derlenir (167 terk).
  { is: "#401 planlama bütünlüğü", aday: "1.744.174", geriDonus: "1.744.175", geriDonusKodu: "1.744.172" },
  { is: "ambalaj (ayrı dal)", aday: "1.744.176", geriDonus: "1.744.177", geriDonusKodu: "1.744.174" },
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
// Yayınlanmamış, terk edilmiş numaralar (129 eski geri dönüş; 130–131 #400'ün bulgu öncesi derlemesi; 132–137 #401'in önceki derlemeleri ve
// ayrılmış geri dönüşü; 138–139 ambalajın eski ayrımı; 140 eski G2; 141–147 ikinci düzen: #400 141 / 142, #401 143 / 144, ambalaj 145 / 146,
// G2 147; 148–154 üçüncü düzen: #400 148 / 149, #401 150 / 151, ambalaj 152 / 153, G2 154; 155–161 dördüncü düzen: #400 155 / 156,
// #401 157 / 158, ambalaj 159 / 160, G2 161; 162–164 atlandı; 165–171 beşinci düzen: #400 165 / 166, #401 167 / 168, ambalaj 169 / 170,
// G2 171) tabloda YOK: kimse onlara yönlenmez.
const TERK = Array.from({ length: 43 }, (_, i) => `1.744.${129 + i}`);
ok(`terk edilen numaralar (${TERK[0]} … ${TERK[TERK.length - 1]}) tabloda yok`, TERK.every((n) => !tum.includes(n)));
ok("her aday terk edilen bütün numaralardan yeni (eski bir derlemeyi açmış cihaz da yeni adaya kendiliğinden geçer)", SIRA.every((x) => TERK.every((n) => surumDahaYeniMi(x.aday, n))));
// #400'ün TAM geri dönüşü (124 kodu), surum.json 174'e çevrildikten sonra (G2): 173 artık geri dönüş değil; hazırlık numarası 1.744.178.
const G2 = "1.744.178";
ok("174 / 175'e geçmiş cihaz 173'e kendiliğinden GEÇMEZ (173, #400 geri dönüşü yalnız 174'ten önce)", !surumDahaYeniMi("1.744.173", "1.744.174") && !surumDahaYeniMi("1.744.173", "1.744.175"));
ok(`G2 ${G2} tablodaki bütün numaralardan yeni (ambalaj dahil) ve tekil`, tum.every((n) => surumDahaYeniMi(G2, n)) && !tum.includes(G2));
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
