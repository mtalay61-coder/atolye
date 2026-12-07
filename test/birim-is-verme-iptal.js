// BİRİM TESTİ — İŞ VERMEYİ İPTAL ET ONAY ÖZETİ (v1.744.292, I3 atama kaybı; 193 / 194 / 195). Onay penceresi personel ve miktarın yanında
// atamayla birlikte kalkacak malzeme kaydını gösterir: elle VERİLEN malzeme (stoktan düşülmemiş, personeldeyse geri alınmalı) ile önceki
// kısmi teslimde DÜŞÜLMÜŞ malzeme (iptal stoğa geri koymaz) ayrı listelenir. Kayıt yoksa iki liste de boş — pencere "kayıtlı malzeme yok" der.
const { isVermeIptalOzeti } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const ad = (id) => ({ "zc-deri": "ZC Deri" })[id] || null;
console.log("iş verme iptal özeti");
const ana = { id: "a1", miktar: 4, bedenMiktarlari: { 40: 4, 41: 0 }, verilenHammaddeler: { "zc-deri|Siyah|Standart": { ad: "ZC Deri", birim: "metre", verilen: 3, beklenen: 2 } } };
const o1 = isVermeIptalOzeti(ana, ad);
bekle("miktar ve sıfır olmayan bedenler", [o1.miktar, o1.bedenler], [4, "40: 4"]);
bekle("verilen malzeme: ad · renk, gerçekte verilen miktar ve birim (Standart boy yazılmaz)", o1.verilen.map((v) => v.metin), ["ZC Deri · Siyah: 3 metre"]);
bekle("düşülmüş malzeme yok", o1.dusulmus, []);
const kalan = { id: "a2", miktar: 2, bedenMiktarlari: { 40: 2 }, verilenHammaddeler: null, hammaddeDusuldu: true, dusulenHammaddeler: ["zc-deri|Siyah|Standart", "x-ip|Beyaz|L"] };
const o2 = isVermeIptalOzeti(kalan, ad);
bekle("kısmi kalan: verilen yok", o2.verilen, []);
bekle("kısmi kalan: düşülmüş anahtarlar addan (bilinmeyen ürün kimliğiyle), boy yazılır", o2.dusulmus.map((v) => v.metin), ["ZC Deri · Siyah", "x-ip · Beyaz / L"]);
const bos = isVermeIptalOzeti({ id: "a3", miktar: 5 }, ad);
bekle("kayıtsız atama: iki liste boş, beden metni boş", [bos.verilen, bos.dusulmus, bos.bedenler, bos.tamirMi], [[], [], "", false]);
bekle("tamir işi işaretlenir", isVermeIptalOzeti({ id: "t", miktar: 1, tamirMi: true }, ad).tamirMi, true);
bekle("verilen girilmemişse beklenen yazılır", isVermeIptalOzeti({ miktar: 1, verilenHammaddeler: { "zc-deri|Siyah|Standart": { birim: "metre", beklenen: 0.5 } } }, ad).verilen.map((v) => v.metin), ["ZC Deri · Siyah: 0,5 metre"]);
console.log(hata ? "\n── İŞ VERME İPTAL TESTİ BAŞARISIZ ──" : "\n── iş verme iptal testi temiz ──");
process.exit(hata);
