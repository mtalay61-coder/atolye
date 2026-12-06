// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık; on birinci düzen 6 Aralık; on ikinci düzen 6 Aralık; on üçüncü düzen 6 Aralık; on dördüncü düzen 6 Aralık; on beşinci düzen 6 Aralık; on altıncı düzen 6 Aralık; on yedinci düzen 6 Aralık). Kullanıcı: "İki dalın aday / geri dönüş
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
  { is: "#401 planlama bütünlüğü", aday: "1.744.217", geriDonus: "1.744.218", geriDonusKodu: "1.744.186" },
  { is: "proses planlama", aday: "1.744.219", geriDonus: "1.744.220", geriDonusKodu: "1.744.217" },
  { is: "plan kaydı tek işlem + plan bağı koruması + sunucu doğrulamaları (174)", aday: "1.744.221", geriDonus: "1.744.222", geriDonusKodu: "1.744.219" },
  { is: "dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem — 178, peşin kur; 174 KR145)", aday: "1.744.256", geriDonus: "1.744.257", geriDonusKodu: "1.744.221" },
  { is: "ambalaj (ayrı dal)", aday: "1.744.258", geriDonus: "1.744.259", geriDonusKodu: "1.744.256" },
];
// ON YEDİNCİ DÜZEN (yayın öncesi üç madde, 6 Aralık): 178 kurulurken geri almada iade kaybı, iç 42883'ün "paket yok" sayılması (istemci) ve
// çok fişli geç tamamlamada satır başına izin (178 sunucu) düzeltildi. Derlenmiş 247 / 248 / 254 commit'li ve 247 hiç yayınlanmadı →
// yeni aday 256 / 257; ambalaj 258 / 259, derin 260–264 (186 kodu 263 derlendi); 247–255 terk. Eşik 4a = 256.
// ON ALTINCI DÜZEN (B-178, 6 Aralık): 178 oturum içinde kurulunca / geri alınınca tüketim kaybı kapatıldı (istemci her fişte sunucu işlevini
// yeniden dener; onarım kaydı yazma sunucuya ETKİLİ ulaşana dek silinmez; sunucu `rez_tuketim_tamamla` çift tüketmez). Derlenmiş 238 / 239
// commit'li → yeni aday 247 / 248; ambalaj 249 / 250, derin 251–255; 238–246 terk (238 / 239 derlenmişti, 240–246 hiç). Eşik 4a = 247.
// ON BEŞİNCİ DÜZEN (Z3, 6 Aralık): dört bölüm kapanışının istemcisi rezervasyon farkını fişle aynı sunucu işleminde göndermeye geçti
// (178). Derlenmiş 229 / 230 commit'li → yeni aday 238 / 239; 238 eski ambalaj (231 / 232) ve derin (233–237) numaralarından büyük →
// ambalaj 240 / 241, derin 242–246; 229–237 terk. Ayrıca sunucu eşiği (stk_ayar.min_istemci_surum): 163 öncesi 186, 178 öncesi 238.
// Eşik yükseldikten sonra kullanılacak her geri dönüş numarası eşikten büyük olmalı (yoksa AT001 — geri dönen cihaz yazamaz).
const ESIK = [{ adim: "0a (163 öncesi)", surum: "1.744.186", sonra: 0 }, { adim: "4a (178 öncesi)", surum: "1.744.256", sonra: 4 }];
// ON DÖRDÜNCÜ DÜZEN (dört bölüm kapanışı, 6 Aralık): 229 / 230 #404'ün üstüne eklendi. 229, eski ambalaj (223 / 224) ve derin (225–228)
// numaralarından büyük → yayın sırası ve "derin her şeyden yüksek" kuralı bozulmasın diye ambalaj 231 / 232'ye, derin 233–237'ye taşındı;
// 223–228 terk edildi (hiçbiri derlenmedi).
// ON ÜÇÜNCÜ DÜZEN (kapanış 5): ikinci bağımsız inceleme üç paketin kodunu yeniden değiştirdi; derlenmiş 205–210 commit'li → +12.
// DERİN GERİ DÖNÜŞ (on ikinci düzen): üst paket yayınlandıktan sonra eski koda dönüş. Hiçbiri derlenmedi; gerektiğinde o kodla derlenir.
// Daha eski kod → daha yüksek numara: 219 kodu (225) → 217 kodu (226) → 186 kodu (227) → 124 kodu (228) zinciri her adımda yukarı.
// ON İKİNCİ DÜZEN NEDENİ: bağımsız inceleme (6 Aralık) üç paketin kodunu değiştirdi; derlenmiş 188 / 193 / 197 (ve geri dönüşleri)
// commit'li olduğundan üstüne yazılmaz (yap.sh), yeni numara alınır. Yeni numaralar bugüne dek derlenen her numaradan (≤ 198) büyük.
const DERIN = [
  { kod: "1.744.221", no: "1.744.260" },
  { kod: "1.744.219", no: "1.744.261" },
  { kod: "1.744.217", no: "1.744.262" },
  { kod: "1.744.186", no: "1.744.263" },   // derlendi (6 Aralık, on yedinci düzen; 254'ün yerine)
  { kod: "1.744.124", no: "1.744.264" },   // G2: #400'ün TAM geri dönüşü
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
// Terk edilen numaralar: 129–185 (birinci–yedinci düzen), 188–204 (sekizinci–on birinci düzen: 188/189, 193/194, 195/196, 197/198
// derlenmişti — yalnız dallarda ve geçmişte; 190–192 ve 199–204 hiç derlenmedi), 205–216 (on ikinci düzen: 205–210 derlenmişti,
// 211–216 ayrılmıştı, hiç derlenmedi).
const TERK = [...Array.from({ length: 57 }, (_, i) => `1.744.${129 + i}`), ...Array.from({ length: 29 }, (_, i) => `1.744.${188 + i}`),
  ...Array.from({ length: 6 }, (_, i) => `1.744.${223 + i}`),   // on dördüncü düzen: 223–228 (eski ambalaj + derin; hiç derlenmedi)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${229 + i}`),   // on beşinci düzen: 229–237 (229 / 230 derlenmişti; 231–237 hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${238 + i}`),   // on altıncı düzen: 238–246 (238 / 239 derlenmişti; 240–246 hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${247 + i}`)];  // on yedinci düzen: 247–255 (247 / 248 / 254 derlenmişti; ötekiler hiç)
ok("terk edilen numaralar tabloda / derinde yok", TERK.every((n) => !tum.includes(n) && !derinNo.includes(n)));
// Derlenmiş terk numarasını açmış (sınama) cihaz da sonraki her numaraya kendiliğinden geçmeli: derlenen en yüksek terk 230.
const HIC_DERLENMEDI = ["1.744.190", "1.744.191", "1.744.192", ...Array.from({ length: 6 }, (_, i) => `1.744.${199 + i}`)];
const DERLENMIS_TERK = [...TERK.filter((n) => Number(n.split(".")[2]) <= 210 && !HIC_DERLENMEDI.includes(n)), "1.744.229", "1.744.230", "1.744.238", "1.744.239", "1.744.247", "1.744.248", "1.744.254"];
// 217 / 219 / 221, 229'dan önce derlendi ve 229'u açmış cihaz onlara geri GEÇMEZ — ama sıra gereği 229 ancak 221'den sonra yayınlanırdı;
// 229 / 230 / 238 / 239 / 247 / 248 / 254 hiç yayınlanmadı. Denetim: derlenmiş her terk numarası, kendisinden SONRA yayına çıkacak ilk aday olan 256'dan küçük.
ok("derlenmiş terk numaraları (129–185, 188–198, 205–210, 229–230, 238–239, 247–248, 254) 256'dan ve sonraki her adaydan küçük",
  SIRA.filter((x) => !surumDahaYeniMi("1.744.229", x.aday)).every((x) => DERLENMIS_TERK.every((n) => surumDahaYeniMi(x.aday, n))));
ok("210'a dek derlenmiş terk numaraları her adaydan küçük", SIRA.every((x) => DERLENMIS_TERK.filter((n) => Number(n.split(".")[2]) <= 210).every((n) => surumDahaYeniMi(x.aday, n))));
// EŞİK: eşik yükseldiği andan sonra kullanılabilecek her numara (o adımdan sonraki adayların kendi geri dönüşleri + bütün derin) eşikten
// büyük ya da eşit. Eşikten önceki paketlerin kendi geri dönüşleri (187 / 218 / 220 / 222) eşik 238'de kullanılmaz — zaten 238'den küçük.
ESIK.forEach((e) => {
  const kullanilir = [...adaylarIle().slice(e.sonra).map((x) => x.geriDonus), ...DERIN.map((d) => d.no)];
  ok(`eşik ${e.surum} (${e.adim}): sonra kullanılabilecek geri dönüşler (${kullanilir.map((n) => n.split(".")[2]).join(", ")}) eşikten küçük değil`,
    kullanilir.every((n) => !surumDahaYeniMi(e.surum, n)));
});
ok("eşik 256 öncesi geri dönüşler (187 / 218 / 220 / 222) 256'dan küçük → eşik 256'dan sonra zaten seçilmez", ["1.744.187", "1.744.218", "1.744.220", "1.744.222"].every((n) => surumDahaYeniMi("1.744.256", n)));
ok("eşik 186: 187 / 218 / 220 / 222 eşiğin üstünde (0a'dan sonra da geri dönüş olarak çalışır)", ["1.744.187", "1.744.218", "1.744.220", "1.744.222"].every((n) => surumDahaYeniMi(n, "1.744.186")));
function adaylarIle() { return [{ aday: YAYINDA, geriDonus: YAYIN_GERI }, ...SIRA]; }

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
ok("256 yayında → 221 koduna: 257 (kendi geri dönüşü)", sec(4, "1.744.221", ["1.744.186", "1.744.217", "1.744.219", "1.744.221", "1.744.256"]) === "1.744.257");
ok("256 yayında → 219 koduna: 222 DEĞİL, derin 261", sec(4, "1.744.219", ["1.744.256"]) === "1.744.261" && !surumDahaYeniMi("1.744.222", "1.744.256"));
ok("229 / 238 / 247'yi açmış sınama cihazı 256'ya geçer; 256 yayında → 221 koduna 257 (229 / 230 / 238 / 239 / 247 / 248 / 254'ten de yeni)", surumDahaYeniMi("1.744.256", "1.744.254") && sec(4, "1.744.221", ["1.744.229", "1.744.230", "1.744.238", "1.744.239", "1.744.247", "1.744.248", "1.744.254", "1.744.256"]) === "1.744.257");
ok("256 yayında → 186 koduna (174 geri alınacaksa): derin 263 (derlendi)", sec(4, "1.744.186", ["1.744.256"]) === "1.744.263");
ok("221 yayında → 219 koduna: 222 (kendi geri dönüşü)", sec(3, "1.744.219", ["1.744.186", "1.744.217", "1.744.219", "1.744.221"]) === "1.744.222");
ok("221 yayında → 217 koduna: 220 DEĞİL, derin 262", sec(3, "1.744.217", ["1.744.221"]) === "1.744.262" && !surumDahaYeniMi("1.744.220", "1.744.221"));
ok("221 yayında → 186 koduna: 263; 124 koduna: 264", sec(3, "1.744.186", ["1.744.221"]) === "1.744.263" && sec(3, "1.744.124", ["1.744.221"]) === "1.744.264");
ok("219 yayında → 186 koduna: 218 DEĞİL (218 < 219), derin 263", sec(2, "1.744.186", ["1.744.219"]) === "1.744.263");
ok("217 yayında → 186 koduna: 218; 124 koduna 187 DEĞİL, derin 264", sec(1, "1.744.186", ["1.744.217"]) === "1.744.218" && sec(1, "1.744.124", ["1.744.217"]) === "1.744.264");
ok("258 (ambalaj) yayında → 256 koduna: 259; 221 koduna: 257 DEĞİL, derin 260", sec(5, "1.744.256", ["1.744.258"]) === "1.744.259" && sec(5, "1.744.221", ["1.744.258"]) === "1.744.260");
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
