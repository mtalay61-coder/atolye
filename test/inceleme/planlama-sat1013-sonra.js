// İNCELEME (SONRA, 1.744.132) — SAT-1013 biçimli sipariş: sipariş kartı (055 → 340), Planlama / MRP (230 → 235) ve rezervasyon
// deposu (020 stokDurumu) AYNI çekirdekten (056) okuyor mu? Kurgu birim testiyle aynı (canlı 165 sonucunun biçimi, adlar genelleştirildi):
// emir tamamlandı, 8 çift, her hammaddenin stoğu tüketiminin eksisi, Koli beden beden 0,125 (canlıda 1,01 düştü).
// Kabul (kullanıcı): kalan ihtiyaç 0, net tedarik 0; gerçekleşen tüketim ve eksi stok ayrı; Koli 0,01 farkı gizlenmez.
const { siparisHammaddeIhtiyaci, mrpHesapla, ortakIhtiyacHesapla, uretimGerceklesen, stokDurumu, ihtiyacAnahtari } = require("../erp.cjs");
// ---- SAT-1013 biçimli kurgu (canlı 165 sonucunun biçimi; adlar genelleştirildi) ----
const B = { "36": 1, "37": 2, "38": 2, "39": 2, "40": 1 };
const sat = (h, ad, renk, beden, miktar, proses, ek) => ({ id: `r-${h}`, eklemeId: `e-${h}`, mamulRenk: "Kahve", mamulBeden: "Tüm Bedenler",
  hammaddeUrunId: h, hammaddeAd: ad, renk, beden, miktar, proses, ...(ek || {}) });
const recete = [
  sat("deri1", "Deri", "Süet", "Standart", 15, "Kesim"), sat("deri2", "Deri", "Napa", "Standart", 5, "Kesim"),
  sat("astar", "Astar", "Kahve", "Standart", 22, "Kesim"), sat("aks", "Aksesuar", "Gold", "Standart", 1, "Saya"),
  sat("kutu", "Kutu", "Varsayilan", "AYAKKABI", 1, "Temizleme", { ambalajDegisken: true }),
  sat("koli", "Koli", "Varsayilan", "BOT", 0.125, "Temizleme", { ambalajDegisken: true, mamulBeden: "36" }),
];
// Koli beden beden (36..40) — canlıda olduğu gibi her bedene ayrı satır (0,125): 36 ve 40'ta 1 çift → 0,13 + 0,13 yazılmıştı.
const koliSatirlari = Object.keys(B).map((b) => sat("koli", "Koli", "Varsayilan", "BOT", 0.125, "Temizleme", { id: `r-koli-${b}`, ambalajDegisken: true, mamulBeden: b }));
const recete1013 = [...recete.filter((r) => r.hammaddeUrunId !== "koli"), ...koliSatirlari];
const hm = (id, ad, renk, beden, miktar, tip, hareketler) => ({ id, ad, kategori: "Hammadde", malzemeTipi: tip || "", birim: "Adet", variants: [{ renk, beden, miktar }], hareketler: hareketler || [] });
const hrk = (miktar, renk, beden, ek) => ({ id: `h${Math.random()}`, miktar, renk, beden, uretimId: "u1", receteSatirId: "x", ...(ek || {}) });
const mamul = (rc) => ({ id: "mamul", ad: "Model", kategori: "Mamul", recete: rc, variants: Object.keys(B).map((b) => ({ renk: "Kahve", beden: b, miktar: 0 })) });
const teslimli = (proses, bedenler, ek) => ({ id: `a-${proses}`, bedenMiktarlari: { ...bedenler }, miktar: Object.values(bedenler).reduce((t, x) => t + x, 0), tamamlandiMi: true, fisNo: `F-${proses}`,
  sonuc: { saglam: { ...bedenler }, tamir: [], hurda: [] }, ...(ek || {}) });
const emir1013 = () => ({ id: "u1", siparisNo: "10001", urunId: "mamul", renk: "Kahve", adet: 8, ambalaj: { renk: "Tanca" }, stogaEklendiMi: true,
  bedenMiktarlari: Object.keys(B).map((b) => ({ beden: b, miktar: B[b] })),
  prosesIlerleme: ["Kesim", "Saya", "Temizleme"].map((p) => ({ proses: p, tamamlandiMi: true, atamalar: [teslimli(p, B)] })) });
const stok1013 = () => [mamul(recete1013),
  hm("deri1", "Deri", "Süet", "Standart", -120, "", [hrk(-120, "Süet", "Standart")]), hm("deri2", "Deri", "Napa", "Standart", -40, "", [hrk(-40, "Napa", "Standart")]),
  hm("astar", "Astar", "Kahve", "Standart", -176, "", [hrk(-176, "Kahve", "Standart")]), hm("aks", "Aksesuar", "Gold", "Standart", -8, "", [hrk(-8, "Gold", "Standart")]),
  hm("kutu", "Kutu", "Tanca", "AYAKKABI", -8, "Ambalaj", [hrk(-8, "Tanca", "AYAKKABI")]),
  hm("koli", "Koli", "Tanca", "BOT", -1.01, "Ambalaj", [hrk(-0.13, "Tanca", "BOT"), hrk(-0.25, "Tanca", "BOT"), hrk(-0.25, "Tanca", "BOT"), hrk(-0.25, "Tanca", "BOT"), hrk(-0.13, "Tanca", "BOT")])];
const sip1013 = () => ({ id: "s1", siparisNo: "SAT-1013", tip: "Satış", durum: "Bekliyor", tarih: "2026-12-01", ambalaj: { renk: "Tanca" },
  kalemler: Object.keys(B).map((b) => ({ id: `k${b}`, urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: b, miktar: B[b], karsilanan: 0,
    ambalaj: { renk: "Tanca" }, planlama: { tip: "Üretim", referansNo: "10001" } })) });

const st = stok1013(), u = emir1013(), s = sip1013();
const kart = siparisHammaddeIhtiyaci(s, st, [s], [], {}, [u]);
const mrp = mrpHesapla([s], st, [u], false, {}, []);
const o = ortakIhtiyacHesapla([s], st, [u], []);
const gercek = uretimGerceklesen(u, st);
console.log("Kart kapsamı:", kart.kapsam, "· kesin:", kart.kesin);
console.log("hammadde/renk/beden    | KART kalan ihtiyaç / net / stok (eksi?) / gerçekleşen | MRP gereken / eksik | DEPO talep / açık");
kart.kalemler.forEach((g) => {
  const m = mrp.find((x) => x.hammaddeUrunId === g.hammaddeUrunId && x.renk === g.renk && x.beden === g.beden);
  const d = stokDurumu(g.hammaddeUrunId, g.renk, g.beden, [s], [], st, o);
  const gt = gercek.get(ihtiyacAnahtari(g.hammaddeUrunId, g.renk, g.beden)) || { tuketilen: 0 };
  console.log(`${(g.hammaddeAd + " " + g.renk + " " + g.beden).padEnd(22)} | ${g.gereken} / ${g.netEksik} / ${g.mevcutStok}${g.mevcutStok < 0 ? " (EKSİ — kayıt sorunu, ihtiyaca katılmaz)" : ""} / ${gt.tuketilen} | ${m ? `${m.gereken} / ${m.eksikMiktar}` : "satır yok (ihtiyaç 0)"} | ${d.toplamTalep} / ${d.acikToplam}`);
});
const koli = u && [...uretimGerceklesen(u, st).entries()].find(([a]) => a.startsWith("koli|"));
console.log(`Koli: planlanan 8 × 0,125 = 1 · gerçekleşen ${koli[1].tuketilen} → 0,01 fark GÖRÜNÜR (2 haneli eski satır yuvarlaması; 1.744.130 düzeltti, geçmiş hareket düzeltilmez)`);
