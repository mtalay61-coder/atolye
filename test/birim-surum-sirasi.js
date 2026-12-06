// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık). Kullanıcı: "İki dalın aday / geri dönüş numaralarını yayın sırasına göre
// tek tabloda düzenle; eski sürüme otomatik dönüş sorunu oluşmasın."
// NEDEN: açık uygulama yalnız surum.json'daki sürüm KENDİSİNDEN YENİYSE kendiliğinden geçer (030 `surumeOtomatikGec` →
// `surumDahaYeniMi`). Geri dönüş adaydan DÜŞÜK numaralıysa (eski hazırlık: aday 1.744.130, geri dönüş 1.744.129) adayı açmış cihazlar
// geri dönüşe HİÇ geçmez. Bu yüzden her geri dönüş, geri aldığı adaydan YÜKSEK numara taşır; tablo yayın sırasıyla artar.
// Tablo `stok-v2/guvenlik/167-YAYIN-SIRASI.md` ile aynıdır.
const { surumDahaYeniMi } = require("./erp.cjs");
// 6 Aralık: tablo onuncu düzen (167) — plan kaydı kapanışı 195 / 196 derlemelerini terk etti.
const YAYINDA = "1.744.186";   // 6 Aralık: #400 main'de, surum.json 186 (PR #402). Yayındaki geri dönüşü 187 (124 kodu).
const YAYIN_GERI = "1.744.187";
const SIRA = [
  // 6 Aralık (dokuzuncu düzen): 186 yayında. #401 numarasını korur (188 / 189, hiç derlenmemişti); sekizinci düzende yalnız AYRILMIŞ,
  // derlenmemiş 190 (ambalaj) / 191 / 192 (G2) terk; yeni paketler 192'nin üstünden.
  { is: "#401 planlama bütünlüğü", aday: "1.744.188", geriDonus: "1.744.189", geriDonusKodu: "1.744.186" },
  { is: "proses planlama (ayrı dal)", aday: "1.744.193", geriDonus: "1.744.194", geriDonusKodu: "1.744.188" },
  // Onuncu düzen (6 Aralık kapanış): plan kaydı 195 / 196 DERLENMİŞTİ (yalnız dalda, yayınlanmadı); bayat alan düzeltmesiyle 197 / 198'e
  // geçti. Ambalaj 199 / 200, G2 201.
  { is: "plan kaydı tek işlem (sunucu paketi + istemci)", aday: "1.744.197", geriDonus: "1.744.198", geriDonusKodu: "1.744.193" },
  { is: "ambalaj (ayrı dal)", aday: "1.744.199", geriDonus: "1.744.200", geriDonusKodu: "1.744.197" },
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
// Yayınlanmamış, terk edilmiş numaralar: 129–185 (birinci–yedinci düzen; ayrıntı 167) ve sekizinci düzenin yalnız ayrılmış 190–192'si.
const TERK = [...Array.from({ length: 57 }, (_, i) => `1.744.${129 + i}`), "1.744.190", "1.744.191", "1.744.192", "1.744.195", "1.744.196"];
ok(`terk edilen numaralar (129–185, 190–192, 195–196) tabloda yok`, TERK.every((n) => !tum.includes(n) && n !== YAYINDA && n !== YAYIN_GERI));
// 190–192 hiç derlenmedi (yalnız ayrılmıştı) → hiçbir cihaz onlarla açılmış olamaz; "her aday terk edilenlerden yeni" kuralı
// DERLENMİŞ terk numaralarına (129–185) uygulanır. Derlenmemişler yalnız tabloda tekrar kullanılmaz.
// 195 / 196 (derlenmiş) yalnız plan kaydı ve sonrasını ilgilendirir (#401 ve Proses onlardan önce) → aşağıda ayrı denetlenir.
const TERK_DERLENMIS = TERK.filter((n) => !["1.744.190", "1.744.191", "1.744.192", "1.744.195", "1.744.196"].includes(n));
ok("her aday derlenmiş terk numaralarından (129–185) yeni (eski bir derlemeyi açmış cihaz da yeni adaya kendiliğinden geçer)", SIRA.every((x) => TERK_DERLENMIS.every((n) => surumDahaYeniMi(x.aday, n))));
ok("190–192'den sonra gelen paketler (193+) onlardan da yeni", SIRA.slice(1).every((x) => ["1.744.190", "1.744.191", "1.744.192"].every((n) => surumDahaYeniMi(x.aday, n))));
// 195 / 196 DERLENDİ (dalda): onları açmış bir sınama cihazı plan kaydı adayına (197) ve sonrasına kendiliğinden geçmeli.
ok("195 / 196'yı açmış cihaz plan kaydı adayı 197'ye ve sonrakilere geçer", SIRA.slice(2).every((x) => ["1.744.195", "1.744.196"].every((n) => surumDahaYeniMi(x.aday, n))));
ok("yayındaki geri dönüş 187, 186'dan yeni (186'yı açmış cihaz geçer)", surumDahaYeniMi(YAYIN_GERI, YAYINDA));
ok("#401 adayı 188, yayındaki geri dönüş 187'den de yeni", surumDahaYeniMi("1.744.188", YAYIN_GERI));
// #400'ün TAM geri dönüşü (124 kodu) 188 yayınlandıktan sonra gerekirse: 187'ye kendiliğinden geçilmez → tablodaki her numaradan yüksek G2.
const G2 = "1.744.201";
ok("188 / 189'a geçmiş cihaz 187'ye kendiliğinden GEÇMEZ (187 yalnız 188'den önce geri dönüş)", !surumDahaYeniMi("1.744.187", "1.744.188") && !surumDahaYeniMi("1.744.187", "1.744.189"));
ok(`G2 ${G2} tablodaki bütün numaralardan yeni ve tekil`, tum.every((n) => surumDahaYeniMi(G2, n)) && !tum.includes(G2) && !TERK.includes(G2));
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
