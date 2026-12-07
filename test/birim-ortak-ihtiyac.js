// BİRİM TESTİ — ORTAK HAMMADDE İHTİYAÇ ÇEKİRDEĞİ (056, Planlama bütünlüğü, 4 Aralık)
// Kullanıcı: "Sipariş kartı, MRP ve rezervasyon görünümü aynı temel hesabı kullansın … Yalnız 'tüketileni toplamdan çıkar' yöntemi
// kullanma … Fazla tüketim kalan üretimin ihtiyacını kapatmasın. SAT-1013 kabul ölçütü: kalan ihtiyaç 0, net tedarik ihtiyacı 0;
// gerçekleşen tüketim ve eksi stok ayrı görünmeli. Koli'nin 0,01 yuvarlama farkı gizlenmemeli. İki siparişin aynı stoğu paylaşması,
// stoktan mamul karşılama, kısmi alış, iptal ve geri alma … Kaynak fiş veya bağ eksikse 'hesap kesin değil' göster; sessizce sıfır verme."
const { uretimKalanIhtiyaci, uretimGerceklesen, ortakIhtiyacHesapla, ihtiyacAnahtari, siparisHammaddeIhtiyaci, mrpHesapla, hammaddeRezervasyonDagit, stokDurumu, ihtiyacNedenAyir, ihtiyacNedenMetni, koliStokDurumu, mamulDeposuDurumu } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const kopya = (x) => JSON.parse(JSON.stringify(x));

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

console.log("1. SAT-1013 kabul ölçütü (kalan 0, net 0; gerçekleşen ve eksi stok ayrı; Koli 0,01 görünür)");
{
  const st = stok1013(), u = emir1013(), s = sip1013();
  const e = uretimKalanIhtiyaci(u, st);
  bekle("emir kesin, kalan ihtiyaç her hammaddede 0", [e.kesin, e.satirlar.map((r) => r.ihtiyac)], [true, [0, 0, 0, 0, 0, 0]]);
  const koli = e.satirlar.find((r) => r.hammaddeUrunId === "koli");
  bekle("Koli planlanan = yapılan (ortak kural) 1", [koli.planlanan, koli.yapilan, koli.renk], [1, 1, "Tanca"]);
  const g = uretimGerceklesen(u, st);
  bekle("Koli gerçekleşen tüketim 1,01 — yuvarlama farkı 0,01 GİZLENMEZ", g.get(ihtiyacAnahtari("koli", "Tanca", "BOT")).tuketilen, 1.01);
  const o = ortakIhtiyacHesapla([s], st, [u], []);
  const kart = o.siparis("s1");
  bekle("kart: kalan ihtiyaç 0, net 0 (her satır)", kart.satirlar.map((r) => [r.hammaddeAd, r.ihtiyac, r.net]), [["Deri", 0, 0], ["Deri", 0, 0], ["Astar", 0, 0], ["Aksesuar", 0, 0], ["Kutu", 0, 0], ["Koli", 0, 0]]);
  bekle("kart: eksi stok AYRI görünür (stokEksi, ham stok korunur)", kart.satirlar.map((r) => [r.stok, r.stokEksi]), [[-120, true], [-40, true], [-176, true], [-8, true], [-8, true], [-1.01, true]]);
  const eski = siparisHammaddeIhtiyaci(s, st, [s], [], {}, [u]);
  bekle("055 kart işlevi artık ortak çekirdekten: eksik 0 (önce 240 / 80 / 352 …)", eski.kalemler.map((r) => r.eksik), [0, 0, 0, 0, 0, 0]);
  const m = mrpHesapla([s], st, [u], false, {});
  bekle("MRP aynı çekirdekten: gereken 0, eksik 0", m.filter((r) => ["deri1", "deri2", "astar", "aks", "kutu", "koli"].includes(r.hammaddeUrunId)).map((r) => [r.gereken, r.eksikMiktar]), [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
}

// ---- Kısmi teslim: Kesim'de 36+37 (3 çift) teslim, 38 açık işte (2 çift, Deri Süet ELLE 40 verildi), 39+40 hiç verilmedi ----
const kismiEmir = () => {
  const u = emir1013();
  u.stogaEklendiMi = false;
  u.prosesIlerleme = [
    { proses: "Kesim", tamamlandiMi: false, atamalar: [
      teslimli("Kesim", { "36": 1, "37": 2 }),
      { id: "a-acik", bedenMiktarlari: { "38": 2 }, miktar: 2, tamamlandiMi: false, verilenHammaddeler: { "deri1|Süet|Standart": { urunId: "deri1", renk: "Süet", beden: "Standart", verilen: 40 } } }] },
    { proses: "Saya", tamamlandiMi: false, atamalar: [] },
    { proses: "Temizleme", tamamlandiMi: false, atamalar: [] }];
  return u;
};
console.log("2. Kısmi teslim — tamamlanan beden / açık iş / elle verilen / henüz verilmeyen ayrı");
{
  const st = stok1013(), e = uretimKalanIhtiyaci(kismiEmir(), st);
  const d1 = e.satirlar.find((r) => r.hammaddeUrunId === "deri1"), d2 = e.satirlar.find((r) => r.hammaddeUrunId === "deri2");
  bekle("Deri Süet: yapılan 3×15, yeni iş 3×15 (39+40), açık işte elle 40 (reçete 30 değil), ihtiyaç 85", [d1.yapilan, d1.yeniIs, d1.acikIs, d1.elleAcik, d1.ihtiyac], [45, 45, 0, 40, 85]);
  bekle("Deri Napa: açık iş reçeteden 2×5 (elle verilmedi), yeni iş 3×5", [d2.yapilan, d2.acikIs, d2.yeniIs, d2.ihtiyac], [15, 10, 15, 25]);
  bekle("Saya (Aksesuar) hiç başlamadı: 8", e.satirlar.find((r) => r.hammaddeUrunId === "aks").ihtiyac, 8);
  // Fazla tüketim: 36+37 teslimi elle 100 verilmiş gibi fazla tüketim yazılsa da kalan iş değişmez (tüketimden türetilmez).
  const st2 = stok1013(); st2.find((p) => p.id === "deri1").hareketler.push(hrk(-100, "Süet", "Standart"));
  bekle("fazla tüketim kalan ihtiyacı KAPATMAZ (85 kalır)", uretimKalanIhtiyaci(kismiEmir(), st2).satirlar.find((r) => r.hammaddeUrunId === "deri1").ihtiyac, 85);
  // Açık işin kısmi teslimi: 38'in 1 çifti teslim alındı, elle verilen 40 o teslimde düşüldü; kalan iş (1 çift) bu anahtarı düşülmüş taşır.
  const u = kismiEmir();
  u.prosesIlerleme[0].atamalar[1] = { ...teslimli("Kesim", { "38": 1 }), id: "a-acik" };
  u.prosesIlerleme[0].atamalar.push({ id: "a-kalan", bedenMiktarlari: { "38": 1 }, miktar: 1, tamamlandiMi: false, verilenHammaddeler: null,
    dusulenHammaddeler: ["deri1|Süet|Standart"], hammaddeDusuldu: true, kismiKalanKaynak: "a-acik" });
  const k = uretimKalanIhtiyaci(u, st);
  bekle("kısmi teslimin kalanı: elle verilen anahtar 0, diğerleri reçeteden 1 çift", [k.satirlar.find((r) => r.hammaddeUrunId === "deri1").acikIs, k.satirlar.find((r) => r.hammaddeUrunId === "deri1").elleAcik, k.satirlar.find((r) => r.hammaddeUrunId === "deri2").acikIs], [0, 0, 5]);
}

console.log("3. Fire / tamir ayrı");
{
  const u = kismiEmir();
  u.prosesIlerleme[0].atamalar[0].sonuc = { saglam: { "36": 0, "37": 2 }, tamir: [], hurda: [{ beden: "36", miktar: 1 }] };
  u.prosesIlerleme[1].atamalar = [{ ...teslimli("Saya", { "37": 2 }), sonuc: { saglam: { "37": 1 }, tamir: [{ beden: "37", miktar: 1, hedefProses: "Kesim" }], hurda: [] } }];
  const e = uretimKalanIhtiyaci(u, stok1013());
  const aks = e.satirlar.find((r) => r.hammaddeUrunId === "aks"), d1 = e.satirlar.find((r) => r.hammaddeUrunId === "deri1");
  bekle("Kesim'de hurda 1 (36): Saya hedefi küçülür — Aksesuar 36 için iş kalmaz; yeni iş 38+39+40 = 5", [aks.yeniIs, aks.yapilan], [5, 2]);
  bekle("fire adedi ayrı (1), Kesim'de hurda işlenmiş sayılır (malzemesi gitti)", [d1.fireAdet, d1.yapilan], [1, 45]);
  bekle("Saya'dan Kesim'e tamire dönen 1 çift: tamirde bekliyor, kesin değil", [d1.tamirBekleyenAdet, d1.kesin], [1, false]);
  u.prosesIlerleme[0].atamalar.push({ id: "a-tamir", tamirMi: true, tamirHammaddeler: ["deri1"], bedenMiktarlari: { "37": 1 }, miktar: 1, tamamlandiMi: false });
  const t = uretimKalanIhtiyaci(u, stok1013());
  const td1 = t.satirlar.find((r) => r.hammaddeUrunId === "deri1"), td2 = t.satirlar.find((r) => r.hammaddeUrunId === "deri2");
  bekle("tamir işi açılınca: yalnız seçili hammadde (Deri Süet 15), Napa'ya tamir ihtiyacı yok; bekleyen 0", [td1.tamirAcik, td2.tamirAcik, td1.tamirBekleyenAdet], [15, 0, 0]);
}

console.log("4. İki sipariş aynı stoğu paylaşır (tarih sırası, defter rezervasyonu ihtiyaçla sınırlı, fazla rezerve ayrı)");
{
  const st = stok1013(); st.find((p) => p.id === "deri1").variants[0].miktar = 100;
  const yeni = (id, no, tarih, adet) => ({ id, siparisNo: no, tip: "Satış", durum: "Bekliyor", tarih,
    kalemler: [{ id: `${id}k`, urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: "38", miktar: adet, karsilanan: 0 }] });
  const A = yeni("sa", "SAT-A", "2026-12-01", 8), Bs = yeni("sb", "SAT-B", "2026-12-02", 4);   // Deri Süet: A 120, B 60
  const o = ortakIhtiyacHesapla([A, Bs], st, [], []);
  const d = (oo, sid) => oo.siparis(sid).satirlar.find((r) => r.hammaddeUrunId === "deri1");
  bekle("rezervasyonsuz: önce A (100 serbest, net 20), B net 60", [d(o, "sa").serbesttenPay, d(o, "sa").net, d(o, "sb").serbesttenPay, d(o, "sb").net], [100, 20, 0, 60]);
  const rez = [{ id: "r1", siparisId: "sb", urunId: "deri1", renk: "Süet", beden: "Standart", miktar: 80, tuketilen: 0, tarih: "2026-11-30" }];
  const o2 = ortakIhtiyacHesapla([A, Bs], st, [], rez);
  bekle("B'nin defter kaydı (80) ihtiyacıyla (60) sınırlı ayrılır, 20 fazla rezerve; A kalan 40'tan", [d(o2, "sb").ayrilan, d(o2, "sb").fazlaRezerve, d(o2, "sa").serbesttenPay, d(o2, "sa").net], [60, 20, 40, 80]);
  const m = mrpHesapla([A, Bs], st, [], false, {}, rez).find((r) => r.hammaddeUrunId === "deri1");
  bekle("MRP aynı dağıtım: gereken 180, eksik 80 (= kart toplamı)", [m.gereken, m.eksikMiktar], [180, 80]);
}

console.log("5. Stoktan mamul karşılama (planlanmamış kalem; üretilmiş ama sevk edilmemiş mal başkasınındır)");
{
  const st = stok1013(); st.find((p) => p.id === "mamul").variants.find((v) => v.beden === "38").miktar = 3;
  const s = { id: "sx", siparisNo: "SAT-X", tip: "Satış", durum: "Bekliyor", tarih: "2026-12-03", kalemler: [{ id: "x1", urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: "38", miktar: 5, karsilanan: 0 }] };
  const o = ortakIhtiyacHesapla([s], st, [], []);
  bekle("ürün stoğu 3: yalnız 2 çift üretilecek (Deri Süet 30)", [o.siparis("sx").kalemDurumu[0].mamuldenKarsilanan, o.siparis("sx").satirlar.find((r) => r.hammaddeUrunId === "deri1").ihtiyac], [3, 30]);
  // Aynı 3 çift SAT-1013'ün emrinden üretilmiş ve henüz sevk edilmemişse SAT-X'e verilemez.
  const s13 = sip1013(), u = emir1013();
  const o2 = ortakIhtiyacHesapla([s13, s], st, [u], []);
  bekle("üretilmiş ama sevk edilmemiş 2 çift (38) SAT-1013'ün: SAT-X'e 1 kalır, 4 çift üretilecek", o2.siparis("sx").kalemDurumu[0].uretilecek, 4);
}

console.log("6. Kısmi alış (yoldaki = alış kaleminin gelmemiş kısmı, o siparişe)");
{
  const st = stok1013(); st.find((p) => p.id === "deri1").variants[0].miktar = 20;
  const s = { id: "sy", siparisNo: "SAT-Y", tip: "Satış", durum: "Bekliyor", tarih: "2026-12-03", kalemler: [{ id: "y1", urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: "38", miktar: 4, karsilanan: 0 }] };
  const alis = { id: "al1", siparisNo: "ALS-1", tip: "Alış", durum: "Bekliyor", kalemler: [{ id: "ak", urunId: "deri1", renk: "Süet", beden: "Standart", miktar: 50, karsilanan: 20,
    rezervasyonlar: [{ siparisId: "sy", siparisNo: "SAT-Y", miktar: 50, tuketilen: 0 }] }] };
  const d = ortakIhtiyacHesapla([s, alis], st, [], []).siparis("sy").satirlar.find((r) => r.hammaddeUrunId === "deri1");
  bekle("ihtiyaç 60: stoktan 20, yoldaki 30 (50 − gelen 20), net 10; eksik (yoldaki öncesi) 40", [d.ihtiyac, d.serbesttenPay, d.yoldaki, d.net, d.eksik], [60, 20, 30, 10, 40]);
}

console.log("7. İptal");
{
  const st = stok1013(), s = sip1013(); s.durum = "İptal";
  const u = kismiEmir(); u.rezervasyonSiparisId = "s1";
  const o = ortakIhtiyacHesapla([s], st, [u], []);
  bekle("iptal sipariş kartı yok", o.siparis("s1"), null);
  const t = o.talepler.find((x) => x.tur === "emir");
  bekle("iptal siparişin AÇIK emri sessizce düşmez: MRP'de ayrı kapsamla, nedeni yazılı", [!!t, t && t.kapsamNotu], [true, "bağlı sipariş SAT-1013 iptal — emir açık"]);
  const mt = [...o.toplam(false).values()].find((g) => g.kapsamNotlari.length);
  bekle("kapsam notu MRP satırına gider; tek başına 'kesin değil' yapmaz", [!!mt, mt && mt.kapsamNotlari[0]], [true, "üretim " + u.siparisNo + ": bağlı sipariş SAT-1013 iptal — emir açık"]);
  bekle("MRP'de o emrin Deri Süet ihtiyacı (85) görünür", mrpHesapla([s], st, [u], false, {}).find((r) => r.hammaddeUrunId === "deri1").gereken, 85);
  const s2 = sip1013(); s2.kalemler[0].planlama = { tip: "Satınalma", referansNo: "ALS-YOK" };
  bekle("satın almaya planlı kalemin alış siparişi yok/iptal → kesin değil", ortakIhtiyacHesapla([s2], st, [emir1013()], []).siparis("s1").kesin, false);
}

console.log("8. Geri alma (teslim geri alınınca iş yeniden açık sayılır)");
{
  const u = kismiEmir();
  const once = uretimKalanIhtiyaci(u, stok1013()).satirlar.find((r) => r.hammaddeUrunId === "deri2").ihtiyac;
  const g = kopya(u); const a = g.prosesIlerleme[0].atamalar[0]; a.tamamlandiMi = false; a.tamamlanmaTarihi = null;   // 079-fisgerial: sonuc / fisNo yerinde kalır, yalnız bayrak döner
  const sonra = uretimKalanIhtiyaci(g, stok1013()).satirlar.find((r) => r.hammaddeUrunId === "deri2");
  bekle("geri alınan 3 çift açık işe döner: Napa 25 → 40 (açık iş 25)", [once, sonra.ihtiyac, sonra.acikIs], [25, 40, 25]);
}

console.log("9. Eksik bağ → kesin değil (sıfır verilmez)");
{
  const st = stok1013(), s = sip1013();
  const o = ortakIhtiyacHesapla([s], st, [], []);
  const k = o.siparis("s1");
  bekle("bağlı emir bulunamadı: tam ihtiyaç (Deri Süet 120), kesin değil, nedeni yazılı",
    [k.satirlar.find((r) => r.hammaddeUrunId === "deri1").ihtiyac, k.kesin, k.nedenler.some((n) => n.includes("bağlı üretim emri 10001 bulunamadı"))], [120, false, true]);
  const u = emir1013(); u.prosesIlerleme[1].atamalar = [];   // Saya tamamlandı işaretli ama teslim kaydı yok
  const e = uretimKalanIhtiyaci(u, st), aks = e.satirlar.find((r) => r.hammaddeUrunId === "aks");
  bekle("adım tamamlandı ama teslim kaydı yok: ihtiyaç 0 (bayrak) AMA kesin değil + not", [aks.ihtiyac, aks.kesin, aks.notlar[0]], [0, false, "Saya: adım tamamlandı işaretli ama 8 çiftin teslim kaydı yok — işarete güvenildi, bu iş için ihtiyaç 0"]);
  const u2 = emir1013(); u2.prosesIlerleme[0].atamalar[0] = { id: "eski", bedenMiktarlari: B, miktar: 8, tamamlandiMi: true };
  bekle("teslim sonucu / fiş kaydı yok → kesin değil", uretimKalanIhtiyaci(u2, st).satirlar.find((r) => r.hammaddeUrunId === "deri1").kesin, false);
  const u3 = emir1013(); u3.ambalaj = null; u3.stogaEklendiMi = false; u3.prosesIlerleme[2] = { proses: "Temizleme", tamamlandiMi: false, atamalar: [] };
  const kt = uretimKalanIhtiyaci(u3, st).satirlar.find((r) => r.hammaddeUrunId === "kutu");
  bekle("kutu seçilmemiş: varsayılan renkte 8, kesin değil", [kt.renk, kt.ihtiyac, kt.kesin], ["Varsayilan", 8, false]);
  const st4 = stok1013(); st4.find((p) => p.id === "mamul").recete = [...recete1013, sat("tela", "Tela", "Beyaz", "Standart", 2, "Boyama")];
  st4.push(hm("tela", "Tela", "Beyaz", "Standart", 0));
  const u4 = emir1013(); u4.stogaEklendiMi = false; u4.prosesIlerleme[2].tamamlandiMi = false;
  const tl = uretimKalanIhtiyaci(u4, st4).satirlar.find((r) => r.hammaddeUrunId === "tela");
  bekle("prosesi akışta olmayan satır: tamamı (16) gösterilir, kesin değil", [tl.ihtiyac, tl.kesin], [16, false]);
}

console.log("10. Kaynak payı ve alış dağıtımı");
{
  // Siparişsiz emir (iptal / stoğa üretim) alış rezervasyonu ALMAZ; sipariş kaynağı kendi payı kadar alır, fazlası rezervesiz kalır.
  const d = hammaddeRezervasyonDagit([{ siparisId: null, siparissizEmir: true, hammaddeMiktar: 20 }, { siparisId: "s1", siparisNo: "SAT-1", hammaddeMiktar: 7.5 }], 30);
  bekle("siparişsiz emre rezervasyon yazılmaz; sipariş payı 7.5 (6 hane, ×100 yuvarlama yok)", d, [{ siparisId: "s1", siparisNo: "SAT-1", miktar: 7.5 }]);
  const d2 = hammaddeRezervasyonDagit([{ siparisId: "s1", siparisNo: "SAT-1", hammaddeMiktar: 0.125 }], 0.125);
  bekle("0,125 birim payı korunur (eski ×100 yuvarlama 0,13 yapardı)", d2.map((x) => x.miktar), [0.125]);
}

console.log("11. Bağ biçimleri");
{
  // Akışı kurulmamış emir: tamamı yapılacak iş, KESİN (bağ eksikliği değil).
  const st = stok1013(); const u = emir1013(); u.prosesIlerleme = []; u.stogaEklendiMi = false;
  const k = uretimKalanIhtiyaci(u, st);
  bekle("akışı kurulmamış emir: kalan = planlanan, kesin", [k.satirlar.every((r) => r.ihtiyac === r.planlanan), k.satirlar.every((r) => r.kesin)], [true, true]);
  // Kalemde plan yok, emir siparişe rezervasyonla bağlı: kalem emirle üretiliyor, ürün stoğundan / reçeteden ikinci kez sayılmaz.
  const s = sip1013(); s.kalemler.forEach((x) => { delete x.planlama; });
  const u2 = emir1013(); u2.rezervasyonSiparisId = s.id; u2.prosesIlerleme = []; u2.stogaEklendiMi = false;
  const o = ortakIhtiyacHesapla([s], st, [u2], []);
  bekle("rezervasyonla bağlı emir siparişin emri sayılır (siparişsiz emir talebi yok)", [o.talepler.length, o.talepler[0].tur, o.siparis(s.id).kalemDurumu.every((d) => d.durum === "üretimde")], [1, "siparis", true]);
}

console.log("12. POZİTİF STOK — serbest stok siparişler arasında bir kez paylaşılır; kendi kolisi gerçek ayırma; kart = MRP");
// Kullanıcı (4 Aralık): "Serbest mamul stoğunun ihtiyacı azaltması uygun; fakat bu hesaplanan karşılama, gerçek stok ayırma değildir …
// Aynı stok siparişler arasında yalnız bir kez paylaştırılsın … stok pozitifken yeni hesabın doğru çalıştığını ölçen testler de bulunsun."
{
  // Mamul 38: stokta 5 çift. A (1 Aralık) 3 çift, B (2 Aralık) 4 çift — planlanmamış. Deri Süet stokta 20 (pozitif).
  const pozStok = () => { const st = stok1013(); st.find((p) => p.id === "mamul").variants.find((v) => v.beden === "38").miktar = 5;
    const d = st.find((p) => p.id === "deri1"); d.variants[0].miktar = 20; d.hareketler = []; return st; };
  const yeni = (id, no, tarih, adet) => ({ id, siparisNo: no, tip: "Satış", durum: "Bekliyor", tarih,
    kalemler: [{ id: `${id}k`, urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: "38", miktar: adet, karsilanan: 0 }] });
  const A = yeni("sa", "SAT-A", "2026-12-01", 3), Bs = yeni("sb", "SAT-B", "2026-12-02", 4);
  const kd = (o, sid) => o.siparis(sid).kalemDurumu[0];
  const deri = (o, sid) => (o.siparis(sid).satirlar.find((r) => r.hammaddeUrunId === "deri1") || { ihtiyac: 0, net: 0 });

  const o = ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], []);
  bekle("12a A: 3 çift serbest stoktan karşılanabilir (ayrılmadı), üretilecek 0",
    [kd(o, "sa").durum, kd(o, "sa").serbesttenKarsilanabilir, kd(o, "sa").koliyeAyrilan, kd(o, "sa").uretilecek], ["serbest stoktan karşılanabilir", 3, 0, 0]);
  bekle("12a B: kalan 2 serbest çift (aynı çift İKİNCİ kez sayılmaz), 2 çift üretilecek",
    [kd(o, "sb").durum, kd(o, "sb").serbesttenKarsilanabilir, kd(o, "sb").uretilecek], ["planlanmadı", 2, 2]);
  bekle("12a toplam serbest pay = stok (5), fazlası değil", kd(o, "sa").serbesttenKarsilanabilir + kd(o, "sb").serbesttenKarsilanabilir, 5);
  // Sıra tersine: B önce gelirse B 4'ü alır, A'ya 1 kalır — paylaşım tarih sırasıyla, toplam yine 5.
  const Ao = yeni("sa", "SAT-A", "2026-12-05", 3);
  const or = ortakIhtiyacHesapla([Ao, Bs], pozStok(), [], [], []);
  bekle("12a' tarih sırası değişince pay da değişir: B 4, A 1 (toplam 5)", [kd(or, "sb").serbesttenKarsilanabilir, kd(or, "sa").serbesttenKarsilanabilir], [4, 1]);

  // Hammadde: B'nin 2 çifti × 15 = 30 Deri Süet; stok 20 → net 10. A hammadde istemez.
  bekle("12b hammadde pozitif stok: A ihtiyaç 0; B ihtiyaç 30, stoktan 20, net 10", [deri(o, "sa").ihtiyac, deri(o, "sb").ihtiyac, deri(o, "sb").serbesttenPay, deri(o, "sb").net], [0, 30, 20, 10]);
  const kartA = siparisHammaddeIhtiyaci(A, pozStok(), [A, Bs], [], {}, [], []), kartB = siparisHammaddeIhtiyaci(Bs, pozStok(), [A, Bs], [], {}, [], []);
  const m = mrpHesapla([A, Bs], pozStok(), [], false, {}, [], []).find((r) => r.hammaddeUrunId === "deri1");
  const kartDeri = (k) => (k.kalemler.find((r) => r.hammaddeUrunId === "deri1") || { gereken: 0, eksik: 0 });
  bekle("12b kart = MRP: kart A + kart B gereken = MRP gereken (30), kart B eksik = MRP eksik (10)",
    [kartDeri(kartA).gereken + kartDeri(kartB).gereken, m.gereken, kartDeri(kartB).eksik, m.eksikMiktar], [30, 30, 10, 10]);
  bekle("12b kartın kalem durumu çekirdekle aynı (A serbest stoktan karşılanabilir 3)", [kartA.kalemDurumu[0].durum, kartA.kalemDurumu[0].serbesttenKarsilanabilir], ["serbest stoktan karşılanabilir", 3]);

  // Kendi hazır kolisi = GERÇEK ayırma. B'nin kolisinde 2 çift 38 (stoktaki 5'in içinde). Serbest = 5 − 2 = 3.
  const koliB = [{ id: "ko1", durum: "Hazır", siparisId: "sb", kalemler: [{ urunId: "mamul", renk: "Kahve", beden: "38", adet: 2 }] }];
  const ok = ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], koliB);
  bekle("12c kendi kolisi: B 2 koliye ayrıldı, serbest 3 önce A'ya (3), B'ye serbest 0, B 2 üretilecek",
    [kd(ok, "sb").koliyeAyrilan, kd(ok, "sa").serbesttenKarsilanabilir, kd(ok, "sb").serbesttenKarsilanabilir, kd(ok, "sb").uretilecek], [2, 3, 0, 2]);
  const koliB4 = [{ ...koliB[0], kalemler: [{ urunId: "mamul", renk: "Kahve", beden: "38", adet: 4 }] }];
  bekle("12c B'nin tamamı kolide: durum 'koliye ayrıldı', hammadde ihtiyacı yok",
    [kd(ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], koliB4), "sb").durum, deri(ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], koliB4), "sb").ihtiyac], ["koliye ayrıldı", 0]);
  // Başka siparişin (A) kolisi B'ye verilmez; A kendi kolisinden 2, serbestten 1 alır; B serbestten 2 (5−2−1), 2 üretilecek.
  const koliA = [{ id: "ko2", durum: "Hazır", siparisId: "sa", kalemler: [{ urunId: "mamul", renk: "Kahve", beden: "38", adet: 2 }] }];
  const oa = ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], koliA);
  bekle("12d başka siparişin kolisi serbest değildir: A koli 2 + serbest 1; B serbest 2, üretilecek 2",
    [kd(oa, "sa").koliyeAyrilan, kd(oa, "sa").serbesttenKarsilanabilir, kd(oa, "sb").koliyeAyrilan, kd(oa, "sb").serbesttenKarsilanabilir, kd(oa, "sb").uretilecek], [2, 1, 0, 2, 2]);
  // Sevk edilmiş koli stoktan zaten düşmüştür; siparişi iptal olmuş, eşleşmeyen koli serbesttir (233 ile aynı).
  const sevk = [{ ...koliB[0], durum: "Sevk Edildi" }], iptal = [{ id: "ko3", durum: "Hazır", siparisId: null, iptalSiparisNo: "SAT-Z", kalemler: [{ urunId: "mamul", renk: "Kahve", beden: "38", adet: 2 }] }];
  bekle("12e sevk edilmiş ve iptal siparişin kolisi serbest payı azaltmaz (A 3 + B 2 = 5)",
    [kd(ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], sevk), "sb").serbesttenKarsilanabilir, kd(ortakIhtiyacHesapla([A, Bs], pozStok(), [], [], iptal), "sb").serbesttenKarsilanabilir], [2, 2]);
  // Sipariş iptal edilince payı bırakır: B tek başına 4'ü serbestten alır.
  const Aip = { ...A, durum: "İptal" };
  bekle("12f iptal edilen sipariş serbest paydan çıkar: B 4 serbest, üretilecek 0", [kd(ortakIhtiyacHesapla([Aip, Bs], pozStok(), [], [], []), "sb").serbesttenKarsilanabilir, kd(ortakIhtiyacHesapla([Aip, Bs], pozStok(), [], [], []), "sb").uretilecek], [4, 0]);
  // Kısmi sevk (karsilanan): A'nın 2'si sevk edildi → A 1 çift ister, B 4 alır.
  const Ak = { ...A, kalemler: [{ ...A.kalemler[0], karsilanan: 2 }] };
  bekle("12g kısmi sevk: A kalan 1, B 4 serbest (toplam 5)", [kd(ortakIhtiyacHesapla([Ak, Bs], pozStok(), [], [], []), "sa").serbesttenKarsilanabilir, kd(ortakIhtiyacHesapla([Ak, Bs], pozStok(), [], [], []), "sb").serbesttenKarsilanabilir], [1, 4]);
}

console.log("13. Kesin değil: eksik bağ ve varsayım ayrı");
{
  bekle("neden 'eksik bağ — varsayım' olarak ayrılır", ihtiyacNedenAyir("SAT-1 Model 38: bağlı üretim emri 10001 bulunamadı — ihtiyaç planlanmamış gibi hesaplandı"),
    { bag: "SAT-1 Model 38: bağlı üretim emri 10001 bulunamadı", varsayim: "ihtiyaç planlanmamış gibi hesaplandı" });
  bekle("varsayımsız eski metin: 'belirtilmemiş' (boş bırakılmaz)", ihtiyacNedenMetni("x yok"), "eksik bağ: x yok · varsayım: belirtilmemiş");
  // Çekirdeğin ürettiği HER kesin-değil nedeni bir varsayım taşır.
  const st = stok1013(); st.find((p) => p.id === "mamul").recete = [...recete1013, sat("tela", "Tela", "Beyaz", "Standart", 2, "Boyama"), sat("yok", "Yok", "X", "Standart", 1, "Kesim")];
  const u = emir1013(); u.stogaEklendiMi = false; u.prosesIlerleme[2].tamamlandiMi = false; u.ambalaj = null; u.prosesIlerleme[1].atamalar = [];
  const s = sip1013(); s.kalemler[0].planlama = { tip: "Üretim", referansNo: "YOK-1" };
  const o = ortakIhtiyacHesapla([s], st, [u], [], []);
  const hepsi = [...o.siparis("s1").nedenler, ...o.siparis("s1").satirlar.flatMap((r) => r.notlar)];
  bekle("üretilen nedenler (bağ yok, kart yok, kutu yok, akışta yok, teslim kaydı yok) hepsi varsayımlı",
    [hepsi.length >= 5, hepsi.filter((n) => ihtiyacNedenAyir(n).varsayim === "belirtilmemiş")], [true, []]);
}

console.log("14. Koli durumu — sipariş iptali TEK BAŞINA stoğu serbestleştirmez (sevk, koli durumu, başka sipariş bağı korunur)");
// Kullanıcı (4 Aralık): "Siparişi iptal edilmiş kolinin serbest sayılması mevcut kuralla aynı olsa da fiziksel sevk, koli durumu ve
// başka sipariş bağlantısı kontrollerini koru; yalnız sipariş iptaline bakarak stoğu serbestleştirme."
{
  const icerik = [{ urunId: "mamul", renk: "Kahve", beden: "38", adet: 2 }];
  const Z = { id: "sz", siparisNo: "SAT-Z", tip: "Satış", durum: "İptal", tarih: "2026-11-01", cariId: "c9", kalemler: [{ id: "szk", urunId: "mamul", renk: "Kahve", beden: "38", miktar: 2, karsilanan: 0 }] };
  const A = { id: "sa", siparisNo: "SAT-A", tip: "Satış", durum: "Bekliyor", tarih: "2026-12-01", cariId: "c1", kalemler: [{ id: "sak", urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: "38", miktar: 3, karsilanan: 0 }] };
  const iptalKoli = (ek) => ({ id: "ko", durum: "Hazır", iptalSiparisNo: "SAT-Z", kalemler: icerik, ...(ek || {}) });
  const d = (ko, sip, ur) => koliStokDurumu(ko, sip || [Z, A], ur || []).durum;
  bekle("14a serbest YALNIZ hepsi doğruysa: Hazır, sevk izi yok, bağ yok, işaretli sipariş gerçekten İptal", d(iptalKoli()), "serbest");
  bekle("14b işaretli sipariş silinmişse de serbest (088 kuralı)", d(iptalKoli(), [A]), "serbest");
  bekle("14c koli durumu Hazır değil (sevk edildi / kapatıldı) → sevk, serbest değil", [d(iptalKoli({ durum: "Sevk Edildi" })), d(iptalKoli({ durum: "Kapatıldı" }))], ["sevk", "sevk"]);
  bekle("14d Hazır görünse de sevk fişi / sevk zamanı izi varsa → belirsiz", [d(iptalKoli({ sevkFisNo: "SVK-1" })), d(iptalKoli({ sevkZamani: "2026-11-20T10:00:00Z" }))], ["belirsiz", "belirsiz"]);
  bekle("14e işaretli sipariş aslında iptal değil → belirsiz", d(iptalKoli(), [{ ...Z, durum: "Bekliyor" }, A]), "belirsiz");
  bekle("14f iptal işaretli kolide hâlâ sipariş kimliği var (silinmiş sipariş) → belirsiz", d(iptalKoli({ siparisId: "silinmis" })), "belirsiz");
  bekle("14g iptal işareti yok, sipariş bulunamıyor → belirsiz (serbest değil)", d({ id: "ko", durum: "Hazır", siparisId: "yok", kalemler: icerik }), "belirsiz");
  // Başka sipariş bağlantısı: cari + içerik (237), üretim emri planlaması (237), üretim emrinin rezervasyonu → o siparişin kolisi.
  const r1 = koliStokDurumu(iptalKoli({ cariId: "c1" }), [Z, A], []);
  bekle("14h iptal kolisi carinin başka aktif siparişine içerikle eşleşiyor → o siparişin (serbest değil)", [r1.durum, r1.siparis && r1.siparis.id], ["siparisin", "sa"]);
  const Ap = { ...A, kalemler: [{ ...A.kalemler[0], planlama: { tip: "Üretim", referansNo: "E-7" } }] };
  const r2 = koliStokDurumu(iptalKoli({ uretimId: "u7" }), [Z, Ap], [{ id: "u7", siparisNo: "E-7" }]);
  bekle("14i kolinin üretim emri aktif siparişe planlı → o siparişin", [r2.durum, r2.siparis && r2.siparis.id], ["siparisin", "sa"]);
  const r3 = koliStokDurumu(iptalKoli({ uretimId: "u8" }), [Z, A], [{ id: "u8", siparisNo: "E-8", rezervasyonSiparisId: "sa" }]);
  bekle("14j kolinin üretim emri aktif siparişe REZERVASYONLA bağlı → o siparişin", [r3.durum, r3.siparis && r3.siparis.id], ["siparisin", "sa"]);
  const r4 = koliStokDurumu(iptalKoli({ uretimId: "u9" }), [Z, A], [{ id: "u9", siparisNo: "E-9", rezervasyonSiparisId: "sz" }]);
  bekle("14k rezervasyonun siparişi de iptal → bağ yok, öteki koşullar tutuyor → serbest", r4.durum, "serbest");
  bekle("14l her serbest-olmayan sonucun nedeni yazılı", [iptalKoli({ sevkFisNo: "S" }), iptalKoli({ siparisId: "x" }), { id: "k", durum: "Hazır", kalemler: icerik }].map((k) => !!koliStokDurumu(k, [Z, A], []).neden), [true, true, true]);
  // Çekirdekte etkisi: stokta 5; belirsiz koli (2) serbestten DÜŞÜLÜR ama A'ya ayrılmaz → A serbestten 3, koliye 0.
  const st = stok1013(); st.find((p) => p.id === "mamul").variants.find((v) => v.beden === "38").miktar = 5;
  const kd = (ko) => ortakIhtiyacHesapla([Z, A], st, [], [], [ko]).siparis("sa").kalemDurumu[0];
  bekle("14m çekirdek: serbest koli A'nın payını azaltmaz (3/0), belirsiz koli azaltır ama ayırmaz (3/0 → serbest 5−2=3 yeter)",
    [[kd(iptalKoli()).serbesttenKarsilanabilir, kd(iptalKoli()).koliyeAyrilan], [kd(iptalKoli({ sevkFisNo: "S" })).serbesttenKarsilanabilir, kd(iptalKoli({ sevkFisNo: "S" })).koliyeAyrilan]], [[3, 0], [3, 0]]);
  const A5 = { ...A, kalemler: [{ ...A.kalemler[0], miktar: 5 }] };
  const kd5 = (ko) => ortakIhtiyacHesapla([Z, A5], st, [], [], [ko]).siparis("sa").kalemDurumu[0];
  bekle("14n A 5 çift: serbest koli → serbest 5; belirsiz koli → serbest 3, üretilecek 2 (iptal işareti tek başına serbestleştirmez)",
    [[kd5(iptalKoli()).serbesttenKarsilanabilir, kd5(iptalKoli()).uretilecek], [kd5(iptalKoli({ sevkZamani: "x" })).serbesttenKarsilanabilir, kd5(iptalKoli({ sevkZamani: "x" })).uretilecek]], [[5, 0], [3, 2]]);
  // Mamul Deposu (233) aynı kuralı okur.
  const md = (ko) => { const h = mamulDeposuDurumu(st, [Z, A5], [], [ko])[0].hucreler["38"]; return [h.stok, h.kolide, h.belirsiz, h.serbest]; };
  bekle("14o Mamul Deposu [stok, kolide, belirsiz, serbest]: serbest koli hiçbirine girmez; belirsiz koli AYRI satırda, stok aynı",
    [md(iptalKoli()), md(iptalKoli({ sevkFisNo: "S" }))], [[5, 0, 0, 5], [5, 0, 2, 3]]);
}

console.log("15. Stok dökümü — toplam / siparişe ayrılmış / belirsiz / serbest ayrı; fiziksel stok ve hareketler DEĞİŞMEZ");
// Kullanıcı (5 Aralık): "'Belirsiz koli stoktan düşülüyor' ifadesini netleştir: yalnız kullanılabilir stok hesabından dışlanmalı; fiziksel
// stok miktarı veya hareketleri değiştirilmemeli. Toplam, ayrılmış, serbest ve belirsiz miktarlar ayrı gösterilsin."
{
  const st = stok1013(); const m38 = st.find((p) => p.id === "mamul").variants.find((v) => v.beden === "38"); m38.miktar = 5;
  st.find((p) => p.id === "mamul").hareketler = [{ id: "g1", tarih: "2026-11-01T09:00:00Z", renk: m38.renk, beden: "38", miktar: 5, kaynak: "Sayım" }];
  const A = { id: "sa", siparisNo: "SAT-A", tip: "Satış", durum: "Bekliyor", tarih: "2026-12-01", cariId: "c1", kalemler: [{ id: "sak", urunId: "mamul", urunAd: "Model", renk: m38.renk, beden: "38", miktar: 4, karsilanan: 0 }] };
  const koliler = [{ id: "kA", durum: "Hazır", siparisId: "sa", kalemler: [{ urunId: "mamul", renk: m38.renk, beden: "38", adet: 2 }] },
    { id: "kB", durum: "Hazır", siparisId: null, kalemler: [{ urunId: "mamul", renk: m38.renk, beden: "38", adet: 1 }] }];   // bağsız → belirsiz
  const once = JSON.stringify({ st, koliler, A });
  const o = ortakIhtiyacHesapla([A], st, [], [], koliler);
  bekle("15a döküm: toplam 5 = siparişe ayrılmış 2 + belirsiz 1 + serbest 2", o.mamulStokDokumu("mamul", m38.renk, "38"), { toplam: 5, ayrilmis: 2, belirsiz: 1, serbest: 2 });
  const kd = o.siparis("sa").kalemDurumu[0];
  bekle("15b kalem: koliye ayrıldı 2, serbestten 2, üretilecek 0; döküm kalemde de var", [kd.koliyeAyrilan, kd.serbesttenKarsilanabilir, kd.uretilecek, kd.stokDokumu.belirsiz], [2, 2, 0, 1]);
  mamulDeposuDurumu(st, [A], [], koliler);
  bekle("15c hesaplardan sonra stok kartı, varyant miktarı, hareketler ve koliler BİREBİR aynı (hiçbir şey yazılmadı)", JSON.stringify({ st, koliler, A }), once);
  const h = mamulDeposuDurumu(st, [A], [], koliler)[0].hucreler["38"];
  bekle("15d Mamul Deposu aynı döküm: stok 5 · kolide 2 · belirsiz 1 · serbest 2", [h.stok, h.kolide, h.belirsiz, h.serbest], [5, 2, 1, 2]);
}

console.log("16. Rezervasyonsuz alım — oluşturma, teslim alma ve sonrasındaki paylaşım AYRI");
// Kullanıcı (5 Aralık): "Rezervasyonsuz alım siparişe tahsis oluşturmaz; ancak mal teslim alınıp serbest stoğa girince ihtiyacı
// karşılayabilir … Alış siparişi oluşturma, teslim alma ve sonrasındaki paylaşımı ayrı test et."
{
  const hm = (miktar) => ({ id: "h", ad: "Deri", kategori: "Hammadde", birim: "metre", variants: [{ renk: "Taba", beden: "", miktar }], hareketler: [] });
  const mm = { id: "m", ad: "Bot", kategori: "Mamul", birim: "çift", variants: [{ renk: "Siyah", beden: "42", miktar: 0 }], hareketler: [],
    recete: [{ id: "r1", proses: "Kesim", hammaddeUrunId: "h", hammaddeAd: "Deri", renk: "Taba", beden: "", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: 1, birim: "metre" }] };
  const sip = (id, no, tarih, adet) => ({ id, siparisNo: no, tip: "Satış", durum: "Bekliyor", tarih, cariId: "c", kalemler: [{ id: `${id}k`, urunId: "m", urunAd: "Bot", renk: "Siyah", beden: "42", miktar: adet, karsilanan: 0 }] });
  const alis = (karsilanan) => ({ id: "al", siparisNo: "ALS-1", tip: "Alış", durum: karsilanan >= 4 ? "Tamamlandı" : "Bekliyor", tarih: "2026-12-03", cariId: "t",
    kalemler: [{ id: "alk", urunId: "h", renk: "Taba", beden: "", miktar: 4, karsilanan, rezervasyonlar: [] }] });   // rezervasyonsuz
  const deri = (o, sid) => o.siparis(sid).satirlar.find((r) => r.hammaddeUrunId === "h");
  const R1 = sip("r1", "SAT-R1", "2026-12-01", 3), R2 = sip("r2", "SAT-R2", "2026-12-02", 3);
  // A) OLUŞTURMA: alış açık, stok 0 → tahsis yok, siparişin "yolda"sına sayılmaz, net = ihtiyaç.
  const oA = ortakIhtiyacHesapla([R1, R2, alis(0)], [hm(0), mm], [], [], []);
  bekle("16a oluşturma: R1 ihtiyaç 3, yoldaki 0, serbest pay 0, net 3 (tahsis yok, ihtiyaç açık)", [deri(oA, "r1").ihtiyac, deri(oA, "r1").yoldaki, deri(oA, "r1").serbesttenPay, deri(oA, "r1").net], [3, 0, 0, 3]);
  bekle("16a' oluşturma: R2 de net 3; alış kaleminde rezervasyon yok", [deri(oA, "r2").net, alis(0).kalemler[0].rezervasyonlar.length], [3, 0]);
  // B) TESLİM ALMA: 4 metre geldi (karşılanan 4, stok 0 → 4). Tahsis yine yok; mal serbest stokta.
  const oB = ortakIhtiyacHesapla([R1, alis(4)], [hm(4), mm], [], [], []);
  bekle("16b teslim: tek sipariş (R1) — serbest stoktan pay 3, net 0, ayrılan 0 (karşılanabilir, ayrılmadı)", [deri(oB, "r1").serbesttenPay, deri(oB, "r1").net, deri(oB, "r1").ayrilan], [3, 0, 0]);
  // C) PAYLAŞIM: iki sipariş 3 + 3, serbest 4 → tarih sırasıyla R1 3, R2 1; toplam pay = stok (aynı metre iki kez sayılmaz).
  const oC = ortakIhtiyacHesapla([R1, R2, alis(4)], [hm(4), mm], [], [], []);
  bekle("16c paylaşım: R1 pay 3 net 0; R2 pay 1 net 2; toplam pay 4 = stok", [deri(oC, "r1").serbesttenPay, deri(oC, "r1").net, deri(oC, "r2").serbesttenPay, deri(oC, "r2").net,
    deri(oC, "r1").serbesttenPay + deri(oC, "r2").serbesttenPay], [3, 0, 1, 2, 4]);
  // C') Önce gelen sipariş iptal edilirse pay ona değil R2'ye gider (tahsis olmadığı için kendiliğinden).
  const oC2 = ortakIhtiyacHesapla([{ ...R1, durum: "İptal" }, R2, alis(4)], [hm(4), mm], [], [], []);
  bekle("16c' R1 iptal → R2 pay 3, net 0 (tahsis yoktu, serbest stok yeniden paylaşılır)", [deri(oC2, "r2").serbesttenPay, deri(oC2, "r2").net], [3, 0]);
  // Karşılaştırma: REZERVASYONLU alış açıkken o siparişin yolda'sına sayılır (fark burada).
  const rezli = { ...alis(0), kalemler: [{ ...alis(0).kalemler[0], rezervasyonlar: [{ siparisId: "r2", siparisNo: "SAT-R2", miktar: 3, tuketilen: 0 }] }] };
  const oD = ortakIhtiyacHesapla([R1, R2, rezli], [hm(0), mm], [], [], []);
  bekle("16d karşılaştırma: rezervasyonlu açık alış R2'nin yolda'sı 3, net 0; R1 net 3", [deri(oD, "r2").yoldaki, deri(oD, "r2").net, deri(oD, "r1").net], [3, 0, 3]);
}

console.log("17. İade — atölyeden dönen malzeme stoğa girer, gerçekleşende AYRI görünür; kalan ihtiyacı DEĞİŞTİRMEZ");
{
  // Kısmi emir (2. bölüm): Deri Süet kalan ihtiyaç 85. Atölye fazla verilen 20 Süet'i iade etti: emre bağlı, reçete satırı yok, artı hareket.
  const st0 = stok1013(), st = stok1013();
  st.find((p) => p.id === "deri1").hareketler.push(hrk(20, "Süet", "Standart", { receteSatirId: null, aciklama: "İade" }));
  st.find((p) => p.id === "deri1").variants[0].miktar += 20;
  const k0 = uretimKalanIhtiyaci(kismiEmir(), st0).satirlar.find((r) => r.hammaddeUrunId === "deri1");
  const k1 = uretimKalanIhtiyaci(kismiEmir(), st).satirlar.find((r) => r.hammaddeUrunId === "deri1");
  bekle("iade kalan ihtiyacı değiştirmez (85 → 85; iş tüketimden değil, kalan işten)", [k0.ihtiyac, k1.ihtiyac], [85, 85]);
  const g0 = uretimGerceklesen(kismiEmir(), st0).get(ihtiyacAnahtari("deri1", "Süet", "Standart"));
  const g = uretimGerceklesen(kismiEmir(), st).get(ihtiyacAnahtari("deri1", "Süet", "Standart"));
  bekle("gerçekleşen: iade +20 ayrı alanda; tüketilen değişmez (120 → 120)", [g.iadeEk - g0.iadeEk, g0.tuketilen, g.tuketilen], [20, 120, 120]);
  const s1 = sip1013();
  const sat = (stk) => ortakIhtiyacHesapla([s1], stk, [kismiEmir()], []).siparis("s1").satirlar.find((r) => r.hammaddeUrunId === "deri1");
  const r0 = sat(st0), r1 = sat(st);
  bekle("eksi stokta iade: stok -120 → -100 görünür (kırpılmaz), kullanılabilir 0 kaldığı için net değişmez", [r0.stok, r1.stok, r1.stokEksi, r1.net === r0.net, r1.ihtiyac === r0.ihtiyac], [-120, -100, true, true, true]);
  // Pozitif stok: Süet 50 varken (tüketim yazılmamış) iade 20 → kullanılabilir 70; net 20 azalır, ihtiyaç aynı.
  const p0 = stok1013(), p1 = stok1013();
  [p0, p1].forEach((x) => { const d = x.find((q) => q.id === "deri1"); d.hareketler = []; d.variants[0].miktar = 50; });
  p1.find((q) => q.id === "deri1").variants[0].miktar += 20;
  p1.find((q) => q.id === "deri1").hareketler.push(hrk(20, "Süet", "Standart", { receteSatirId: null, aciklama: "İade" }));
  const q0 = sat(p0), q1 = sat(p1);
  bekle("pozitif stokta iade: stok 50 → 70, net tedarik 20 azalır (85−50=35 → 15), ihtiyaç 85 aynı", [q0.stok, q1.stok, q0.net, q1.net, q0.ihtiyac, q1.ihtiyac], [50, 70, 35, 15, 85, 85]);
}

// ---- BAĞIMSIZ İNCELEME (6 Aralık) 401-B1/B2/B3 — kart, MRP ve depo aynı sayı; alıştan sonra ikinci alım önerilmez ----
console.log("İ1-İ3. bağımsız inceleme bulguları");
{
  const { stokDurumu: SD } = require("./erp.cjs");
  const mamul = (m) => ({ id: "im", ad: "M", kategori: "Mamul", recete: [{ id: "r", mamulRenk: "S", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "ih", hammaddeAd: "Deri", renk: "S", beden: "Std", miktar: 10, proses: "Kesim" }], variants: [{ renk: "S", beden: "38", miktar: m }] });
  const hm = (m) => ({ id: "ih", ad: "Deri", kategori: "Hammadde", variants: [{ renk: "S", beden: "Std", miktar: m }], hareketler: [] });
  const sp = (id, tarih, ek) => ({ id, siparisNo: id, tip: "Satış", durum: "Bekliyor", tarih, kalemler: [{ id: id + "k", urunId: "im", urunAd: "M", renk: "S", beden: "38", miktar: 2, karsilanan: 0, ...(ek || {}) }] });
  // B2: defter tarihleri iç içe (A 01.11, B 02.11, A 03.11), stok 10 → depo ile kart aynı: A 5, B 5
  {
    const st = [mamul(0), hm(10)], S = [sp("A", "2026-12-01"), sp("B", "2026-12-02")];
    const rez = [{ id: 1, siparisId: "A", urunId: "ih", renk: "S", beden: "Std", miktar: 5, tarih: "2026-11-01" },
      { id: 2, siparisId: "B", urunId: "ih", renk: "S", beden: "Std", miktar: 5, tarih: "2026-11-02" },
      { id: 3, siparisId: "A", urunId: "ih", renk: "S", beden: "Std", miktar: 5, tarih: "2026-11-03" }];
    const o = ortakIhtiyacHesapla(S, st, [], rez, []);
    const depo = {}; SD("ih", "S", "Std", S, rez, st, o).talepler.forEach((t) => { depo[t.siparisId] = (depo[t.siparisId] || 0) + t.karsilanan; });
    const kart = ["A", "B"].map((x) => o.siparis(x).satirlar[0].ayrilan);
    const mrp = mrpHesapla(S, st, [], false, {}, rez, [])[0].ayrilan;
    bekle("İ2 iç içe defter: depo [A,B] = kart [A,B] = [5,5]; MRP ayrılan 10", [[depo.A, depo.B], kart, mrp], [[5, 5], [5, 5], 10]);
  }
  // B1: A defterden karşılanmış, açık B'de — alış rezervasyonu B'ye gider, alıştan sonra net 0
  {
    const st = [mamul(0), hm(20)], S = [sp("A", "2026-12-01"), sp("B", "2026-12-02")];
    const rez = [{ id: 1, siparisId: "A", urunId: "ih", renk: "S", beden: "Std", miktar: 20, tarih: "2026-11-01" }];
    const m = mrpHesapla(S, st, [], false, {}, rez, [])[0];
    const dag = hammaddeRezervasyonDagit(m.kaynaklar, m.net);
    bekle("İ1 net 20 → alış rezervasyonu B'ye 20 (A zaten defterden karşılandı)", dag.map((x) => [x.siparisId, x.miktar]), [["B", 20]]);
    const S2 = [...S, { id: "al", siparisNo: "ALS", tip: "Alış", durum: "Bekliyor", kalemler: [{ id: "x", urunId: "ih", renk: "S", beden: "Std", miktar: m.net, karsilanan: 0, rezervasyonlar: dag }] }];
    const m2 = mrpHesapla(S2, st, [], false, {}, rez, [])[0];
    bekle("İ1 alıştan sonra MRP net 0, B kartı net 0 (ikinci alım önerilmez)", [m2.net, ortakIhtiyacHesapla(S2, st, [], rez, []).siparis("B").satirlar[0].net], [0, 0]);
    bekle("İ1 eski çağıran (netMiktar yok) brüt payla aynen", hammaddeRezervasyonDagit([{ siparisId: "A", hammaddeMiktar: 20 }, { siparisId: "B", hammaddeMiktar: 20 }], 20).map((x) => [x.siparisId, x.miktar]), [["A", 20]]);
  }
  // B3: A'nın tamamlanan emrinden stoğa giren 4 çift A'nın hazır kolisinde → B serbest 4 çiftten karşılanır (koli olsun olmasın aynı)
  {
    const tes = { id: "aK", bedenMiktarlari: { "38": 4 }, miktar: 4, tamamlandiMi: true, fisNo: "F", sonuc: { saglam: { "38": 4 }, tamir: [], hurda: [] } };
    const u = { id: "u1", siparisNo: "1001", urunId: "im", renk: "S", adet: 4, stogaEklendiMi: true, bedenMiktarlari: [{ beden: "38", miktar: 4 }], prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: true, atamalar: [tes] }] };
    const A = { ...sp("A", "2026-12-01", { miktar: 4, planlama: { tip: "Üretim", referansNo: "1001" } }) };
    const B = { ...sp("B", "2026-12-02", { miktar: 4 }) };
    const koli = { id: "k1", durum: "Hazır", siparisId: "A", uretimId: "u1", kalemler: [{ urunId: "im", renk: "S", beden: "38", adet: 4 }] };
    const sonuc = (kl) => { const o = ortakIhtiyacHesapla([A, B], [mamul(8), hm(0)], [u], [], kl); const kd = o.siparis("B").kalemDurumu[0];
      return [kd.uretilecek, kd.stokDokumu.ayrilmis, kd.stokDokumu.serbest, (o.siparis("B").satirlar[0] || {}).ihtiyac || 0]; };
    bekle("İ3 koliyle de B üretilecek 0, döküm ayrılmış 4 / serbest 4, B Deri 0 (koli + stoğa giren iki kez düşülmez)", [sonuc([]), sonuc([koli])], [[0, 4, 4, 0], [0, 4, 4, 0]]);
  }
}

// ---- KAPANIŞ 5 BAĞIMSIZ İNCELEMESİ (6 Aralık) 401-A/B/C/E — ölçülen yanlışların birim kanıtı ----
console.log("İ4-İ7. kapanış 5 inceleme bulguları");
{
  const mamul = (m) => ({ id: "im", ad: "M", kategori: "Mamul", recete: [{ id: "r", mamulRenk: "S", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "ih", hammaddeAd: "Deri", renk: "S", beden: "Std", miktar: 10, proses: "Kesim" }], variants: [{ renk: "S", beden: "38", miktar: m }] });
  const hm = (m) => ({ id: "ih", ad: "Deri", kategori: "Hammadde", variants: [{ renk: "S", beden: "Std", miktar: m }], hareketler: [] });
  const tes = { id: "aK", bedenMiktarlari: { "38": 4 }, miktar: 4, tamamlandiMi: true, fisNo: "F", sonuc: { saglam: { "38": 4 }, tamir: [], hurda: [] } };
  const u = { id: "u1", siparisNo: "1001", urunId: "im", renk: "S", adet: 4, stogaEklendiMi: true, bedenMiktarlari: [{ beden: "38", miktar: 4 }], prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: true, atamalar: [tes] }] };
  const kl = (id, beden, miktar, ek) => ({ id, urunId: "im", urunAd: "M", renk: "S", beden, miktar, karsilanan: 0, ...(ek || {}) });
  const sp = (id, tarih, kalemler) => ({ id, siparisNo: id, tip: "Satış", durum: "Bekliyor", tarih, kalemler });
  const plan = { planlama: { tip: "Üretim", referansNo: "1001" } };
  // 401-A: aynı siparişte k1 emirle (giren 4, A'nın hazır kolisinde), k2 planlanmamış 4. Eskiden koli payı kopyada azalıyor,
  // asıl harita dolu kalıyordu → k2'nin serbest payı ikinci kez düşülüp k2 "üretilecek 0", Deri 0 çıkıyordu (4 çift ve 40 m kayıp).
  {
    const A = sp("A", "2026-12-01", [kl("k1", "38", 4, plan), kl("k2", "38", 4)]);
    const koli = { id: "kx", durum: "Hazır", siparisId: "A", uretimId: "u1", kalemler: [{ urunId: "im", renk: "S", beden: "38", adet: 4 }] };
    const sonuc = (k) => { const s = ortakIhtiyacHesapla([A], [mamul(4), hm(0)], [u], [], k).siparis("A");
      return [s.kalemDurumu.find((x) => x.kalemId === "k2").uretilecek, (s.satirlar[0] || {}).ihtiyac || 0]; };
    bekle("İ4 401-A k2 üretilecek 4 / Deri 40 — kolisiz ve koliyle aynı", [sonuc([]), sonuc([koli])], [[4, 40], [4, 40]]);
  }
  // 401-B: yalnız üretim planlı MRP — eskiden oranla dağıtılan net her alıştan sonra yarıya iniyordu (10 → 5 → 2.5 …);
  // bir alış rezervasyonu ihtiyacı kapatınca ikinci turda net 0 olmalı.
  {
    const ub = { id: "ub", siparisNo: "1001", urunId: "im", renk: "S", adet: 1, bedenMiktarlari: [{ beden: "38", miktar: 1 }], prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: false, atamalar: [] }] };
    let S = [sp("A", "2026-12-01", [kl("k1", "38", 1, plan), kl("k2", "39", 1)])];
    const st = [{ ...mamul(0), variants: [] }, hm(0)];
    const netler = [];
    for (let tur = 1; tur <= 3; tur++) {
      const m = mrpHesapla(S, st, [ub], true, {}, [], []).find((r) => r.hammaddeUrunId === "ih");
      netler.push(m ? m.net : 0);
      if (!m || !(m.net > 0)) break;
      S = [...S, { id: "AL" + tur, tip: "Alış", durum: "Bekliyor", siparisNo: "AL" + tur, kalemler: [{ id: "x", urunId: "ih", renk: "S", beden: "Std", miktar: m.net, karsilanan: 0, rezervasyonlar: hammaddeRezervasyonDagit(m.kaynaklar, m.net) }] }];
    }
    bekle("İ5 401-B yalnız üretim planlı: net 10 → alış → net 0 (yarılanmaz)", netler, [10, 0]);
  }
  // 401-C: kalem net payları yuvarlanıp toplamı siparişin netinden sapıyordu; son kalem kalanı alır → toplam birebir.
  {
    const st = [{ ...mamul(0), variants: [] }, null];
    const sonuc = [];
    for (const stok of [20, 10, 25]) {
      st[1] = hm(stok);
      const S = [sp("A", "2026-12-01", ["38", "39", "40"].map((b, i) => kl("k" + i, b, 1)))];
      const m = mrpHesapla(S, st, [], false, {}, [], []).find((r) => r.hammaddeUrunId === "ih");
      const top = m.kaynaklar.reduce((t, k) => t + (k.netMiktar || 0), 0);
      const S2 = [...S, { id: "AL", tip: "Alış", durum: "Bekliyor", siparisNo: "AL", kalemler: [{ id: "x", urunId: "ih", renk: "S", beden: "Std", miktar: m.net, karsilanan: 0, rezervasyonlar: hammaddeRezervasyonDagit(m.kaynaklar, m.net) }] }];
      sonuc.push([m.net, Math.abs(top - m.net) < 1e-9, mrpHesapla(S2, st, [], false, {}, [], []).find((r) => r.hammaddeUrunId === "ih").net]);
    }
    bekle("İ6 401-C stok 20/10/25: kalem netMiktar toplamı = net, alıştan sonra net 0", sonuc, [[10, true, 0], [20, true, 0], [5, true, 0]]);
  }
  // 401-E: A ve B aynı emre (1001, giren 4) bağlı; eskiden emrin girişi her siparişte yeniden sayılıp 8 ayrılmış görünüyor,
  // C'nin serbest payı sıfırlanıyordu. Emir+beden başına tükenen sayaç → ayrılmış 4, C serbest 2.
  {
    const A = sp("A", "2026-12-01", [kl("a1", "38", 4, plan)]), B = sp("B", "2026-12-02", [kl("b1", "38", 4, plan)]), C = sp("C", "2026-12-03", [kl("c1", "38", 2)]);
    const kd = ortakIhtiyacHesapla([A, B, C], [mamul(6), hm(0)], [u], [], []).siparis("C").kalemDurumu[0];
    bekle("İ7 401-E paylaşılan emir: C döküm ayrılmış 4 / serbest 2, C üretilecek 0", [kd.stokDokumu.ayrilmis, kd.serbesttenKarsilanabilir, kd.uretilecek], [4, 2, 0]);
  }
}

process.exit(hata);
