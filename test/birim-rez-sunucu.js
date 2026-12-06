// BİRİM TESTİ — 178 (rezervasyon tüketimi fişle aynı işlemde): sunucunun döndürdüğü güncel rezervasyon satırlarının ekrandaki listeye
// birleştirilmesi (078 `rezSunucuSatirlariniBirlestir`) ve "işlev kurulu değil" ayrımı (`sunucuIslevYokMu` — istemci 1.744.229 yoluna döner).
// Neden: sunucu tuketilen'in tek yazarı; istemci kendi hesapladığı değeri DEĞİL sunucunun yazdığını göstermeli (arada başka cihaz düşmüş
// olabilir). Dönmeyen satırlar ve aynı içerik dokunulmamalı (gereksiz yeniden çizim / yazma olmasın).
const { rezSunucuSatirlariniBirlestir, sunucuIslevYokMu } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "\n    çıkan   :", JSON.stringify(a)); } };

const liste = [
  { id: "r1", siparisId: "s1", urunId: "u1", miktar: 3, tuketilen: 0, uretimNo: "10001" },
  { id: "r2", siparisId: "s1", urunId: "u2", miktar: 5, tuketilen: 1, uretimNo: "10001" },
];
// Sunucu satırı yılan_biçimli, `surum` taşır (altyapı sayacı — kayda girmez)
const s1 = rezSunucuSatirlariniBirlestir(liste, [{ id: "r1", siparis_id: "s1", urun_id: "u1", miktar: 3, tuketilen: 2.5, uretim_no: "10001", surum: 7 }]);
bekle("sunucunun tuketilen'i yazılır (2,5 — istemcinin hesabı değil)", s1[0].tuketilen, 2.5);
bekle("surum kayda sızmaz", "surum" in s1[0], false);
bekle("dönmeyen satır aynı nesne", s1[1] === liste[1], true);
bekle("giriş listesi değişmez", liste[0].tuketilen, 0);
const s2 = rezSunucuSatirlariniBirlestir(liste, [{ id: "r2", siparis_id: "s1", urun_id: "u2", miktar: 5, tuketilen: 1, uretim_no: "10001" }]);
bekle("aynı içerik → aynı liste (yeniden çizim yok)", s2 === liste, true);
bekle("boş / bozuk yanıt → aynı liste", [rezSunucuSatirlariniBirlestir(liste, []), rezSunucuSatirlariniBirlestir(liste, null), rezSunucuSatirlariniBirlestir(liste, [null, {}])].every((x) => x === liste), true);
bekle("listede olmayan satır eklenmez (silinmiş / başka cihazın)", rezSunucuSatirlariniBirlestir(liste, [{ id: "r9", tuketilen: 1 }]).length, 2);

bekle("PGRST202 → işlev yok (eski yola dön)", sunucuIslevYokMu({ code: "PGRST202", message: "Could not find the function public.fis_kes_rez(p) in the schema cache" }), true);
bekle("iletide 'Could not find the function' → işlev yok", sunucuIslevYokMu(new Error("Could not find the function public.fis_iptal_rez")), true);
bekle("KR148 (miktar) → işlev VAR, ret gerçek (eski yola DÖNÜLMEZ)", sunucuIslevYokMu({ code: "KR148", message: "KR148: Rezervasyon … aşıyor" }), false);
bekle("ağ hatası → işlev yok sayılmaz", sunucuIslevYokMu(new Error("Failed to fetch")), false);

console.log(hata ? "\n✗ birim-rez-sunucu: HATA" : "\n✓ birim-rez-sunucu: hepsi geçti");
process.exit(hata);
