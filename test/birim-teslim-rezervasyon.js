// BİRİM TESTİ — TESLİMDE İADE MAHSUBU + GERİ ALMADA NET (v1.744.483, denetim 467 H2)
//
// Hata (yerel 467, test/inceleme/denetim-467-zincir EV1/EV2): 6 çift, stok rezervasyonu 3 m, ustaya elle 4 m, artan 1 m geri geldi.
// Tüketim 3 m rezervasyondan + 1 m rezervasyonsuz; iade 1 m doğrudan rezervasyona +1 → tüketilen 2, emir bitince 1 m "ayrılmış" kaldı.
// Düzeltme (020 `teslimRezervasyonHesapla`): iade önce AYNI teslimin rezervasyonsuz kısmına mahsup. Sunucu 204 (KR160) aynı formülü
// denetler; aşağıdaki "sunucu formülü" bloğu SQL'in birebir JS kopyasıdır ve 2000 rastgele durumda istemciyle karşılaştırılır.
// Geri alma (020 `geriAlRezervasyonHesapla`): satır sırasından bağımsız net. Beklentiler elle yazıldı.
const { teslimRezervasyonHesapla, oncekiRezervasyonsuzHesapla, geriAlRezervasyonHesapla, stokRezervasyonTuket, rezervasyonTuket } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
console.log("birim-teslim-rezervasyon");

const SID = "SAT-1";
const rez = (id, miktar, tuketilen, tarih = "2026-12-01", renk = "Siyah", beden = "Standart") =>
  ({ id, siparisId: SID, urunId: "DERI", renk, beden, miktar, tuketilen, tarih });
const tuk = (miktar, renk = "Siyah", beden = "Standart") => ({ hammaddeUrunId: "DERI", hammaddeAd: "Deri", renk, beden, miktar, birim: "m" });
const iad = (miktar, renk = "Siyah", beden = "Standart") => ({ urunId: "DERI", ad: "Deri", renk, beden, miktar, birim: "m" });
const tuketilenler = (d) => d.map((r) => r.tuketilen);
const alis = (miktar, tuketilen) => [{ id: "AL-1", siparisNo: "AL-1", tip: "Alış", tarih: "2026-11-01", durum: "Bekliyor",
  kalemler: [{ id: "k1", urunId: "DERI", renk: "Siyah", beden: "Standart", rezervasyonlar: [{ siparisId: SID, miktar, tuketilen }] }] }];
const alisTuk = (s) => s[0].kalemler[0].rezervasyonlar[0].tuketilen;

// Eski 079 (1.744.467) — iade doğrudan rezervasyona (kanıt için; düzeltmeden bağımsız yeniden üretim)
function eski079(defter, sip, tuketimler, iadeler) {
  const rs = [];
  tuketimler.forEach((d) => {
    const s = stokRezervasyonTuket(defter, SID, d.hammaddeUrunId, d.renk, d.beden, d.miktar, -1); defter = s.defter;
    if (s.kalanIhtiyac > 0.0001) { const a = rezervasyonTuket(sip, SID, d.hammaddeUrunId, d.renk, d.beden, s.kalanIhtiyac, -1); sip = a.yeniSiparisler; if (a.rezervasyonsuz > 0.0001) rs.push(a.rezervasyonsuz); }
  });
  iadeler.forEach((i) => {
    const s = stokRezervasyonTuket(defter, SID, i.urunId, i.renk, i.beden, i.miktar, +1); defter = s.defter;
    const k = i.miktar - s.dusulen; if (k > 0.0001) sip = rezervasyonTuket(sip, SID, i.urunId, i.renk, i.beden, k, +1).yeniSiparisler;
  });
  return { defter, sip, rs };
}

console.log(" teslim");
{ // EV1
  const e = eski079([rez("r1", 3, 0)], [], [tuk(4)], [iad(1)]);
  bekle("EV1 eski (467): 3 m rez, 4 m çıkış, 1 m iade → tüketilen 2 (hata, 1 m hayalet ayrılmış)", tuketilenler(e.defter), [2]);
  const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4)], [iad(1)]);
  bekle("EV1 yeni: tüketilen 3, rezervasyonsuz uyarı yok, mahsup 1", [tuketilenler(h.stokRez), h.rezervasyonsuzlar, h.mahsup], [[3], [], 1]);
}
{ const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4)], []);
  bekle("iadesiz aşım: tüketilen 3, uyarı 'Deri 1 m'", [tuketilenler(h.stokRez), h.rezervasyonsuzlar], [[3], ["Deri 1 m"]]); }
{ const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(3)], [iad(1)]);
  bekle("aşım yok, iade 1 → rezervasyona döner: tüketilen 2", [tuketilenler(h.stokRez), h.mahsup], [[2], 0]); }
{ const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(5)], [iad(1)]);
  bekle("aşım 2, iade 1 → tüketilen 3, uyarı 'Deri 1 m'", [tuketilenler(h.stokRez), h.rezervasyonsuzlar], [[3], ["Deri 1 m"]]); }
{ const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4)], [iad(2.5)]);
  bekle("aşım 1, iade 2,5 → 1 mahsup, 1,5 rezervasyona: tüketilen 1,5", [tuketilenler(h.stokRez), h.mahsup], [[1.5], 1]); }
{ // Kısmi teslim: 1. teslim 2 m (iade yok), 2. teslim 2 m + iade 1
  const h1 = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(2)], []);
  const h2 = teslimRezervasyonHesapla(h1.stokRez, [], SID, [tuk(2)], [iad(1)]);
  bekle("kısmi: 2 → 2; ikinci 2 + iade 1 → 3 (1 rez + 1 rezsiz, iade rezsize)", [tuketilenler(h1.stokRez), tuketilenler(h2.stokRez), h2.rezervasyonsuzlar], [[2], [3], []]);
}
{ // İade tüketimden AYRI teslimde (kapsam sınırı — iki tarafta aynı): önceki rezervasyonsuz izlenmez
  const h1 = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4)], []);
  const h2 = teslimRezervasyonHesapla(h1.stokRez, [], SID, [], [iad(1)]);
  bekle("ayrı teslimde iade (sınır): 3 → 2", [tuketilenler(h1.stokRez), tuketilenler(h2.stokRez)], [[3], [2]]);
}
{ // FIFO çok satır
  const h = teslimRezervasyonHesapla([rez("r2", 2, 0, "2026-12-02"), rez("r1", 2, 1, "2026-12-01")], [], SID, [tuk(4)], [iad(2)]);
  // kalan 1 (r1) + 2 (r2) = 3 → düş 3, rezsiz 1; iade 2: 1 mahsup, 1 stok +1 (FIFO: r1 önce: 2→1)
  bekle("FIFO iki satır: r2 2, r1 1 (iade kalanı en eski satıra)", tuketilenler(h.stokRez), [2, 1]);
}
{ // Alış rezervasyonu ile: stok 2 + alış 2, çıkış 5 → 1 rezsiz; iade 2 → 1 mahsup, 1 stoka
  const h = teslimRezervasyonHesapla([rez("r1", 2, 0)], alis(2, 0), SID, [tuk(5)], [iad(2)]);
  bekle("alış rezervasyonu: stok 1, alış 2, uyarı yok", [tuketilenler(h.stokRez), alisTuk(h.siparisler), h.rezervasyonsuzlar], [[1], 2, []]);
  const h2 = teslimRezervasyonHesapla([rez("r1", 2, 0)], alis(2, 0), SID, [tuk(3)], [iad(2)]);
  bekle("alış rezervasyonu aşımsız: iade önce stoka (2→0) — eski sıra", [tuketilenler(h2.stokRez), alisTuk(h2.siparisler)], [[0], 1]);
}
{ // Varyant eşleşmesi: "Standart" ve "" aynı; başka renk mahsup etmez
  const h = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4, "Siyah", "")], [iad(1, "Siyah", "Standart")]);
  bekle("'' ↔ 'Standart' aynı anahtar: mahsup 1", [tuketilenler(h.stokRez), h.mahsup], [[3], 1]);
  const h2 = teslimRezervasyonHesapla([rez("r1", 3, 0), rez("r9", 3, 0, "2026-12-01", "Taba")], [], SID, [tuk(4)], [iad(1, "Taba")]);
  bekle("başka renk iadesi mahsup etmez: Siyah 3, Taba 0 (tüketilen yok, iade sınırı)", [tuketilenler(h2.stokRez), h2.rezervasyonsuzlar], [[3, 0], ["Deri 1 m"]]);
}
{ // Siparişe bağlı değil
  const d = [rez("r1", 3, 0)];
  const h = teslimRezervasyonHesapla(d, [], null, [tuk(4)], [iad(1)]);
  bekle("rezervasyon siparişi yok → defter aynı nesne", h.stokRez === d, true);
}

console.log(" sunucu formülü (204 KR160) = istemci");
{ // SQL: K = Σ max(0, miktar − tüketilen) · T0 = Σ tüketilen · düş = min(K, çıkış) · rz = çıkış − düş
  //      iadeR = min(T0 + düş, max(0, iade − rz)) · beklenen = round(düş − iadeR, 6)
  const sunucu = (satirlar, cikis, iade) => {
    const K = satirlar.reduce((t, r) => t + Math.max(0, r.miktar - r.tuketilen), 0);
    const T0 = satirlar.reduce((t, r) => t + r.tuketilen, 0);
    const dus = Math.min(K, cikis), rz = cikis - dus;
    const iadeR = Math.min(T0 + dus, Math.max(0, iade - rz));
    return Math.round((dus - iadeR) * 1e6) / 1e6;
  };
  let tohum = 467; const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
  const yuvarla = (x) => Math.round(x * 100) / 100;
  let uyusmayan = 0, ornek = null;
  for (let n = 0; n < 2000; n++) {
    const satirSay = 1 + Math.floor(rnd() * 3);
    const satirlar = Array.from({ length: satirSay }, (_, i) => { const m = yuvarla(rnd() * 5); return rez(`r${i}`, m, yuvarla(rnd() < 0.2 ? m + rnd() : rnd() * m), `2026-12-0${i + 1}`); });
    const cikislar = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => yuvarla(rnd() * 4));
    const iade = rnd() < 0.15 ? 0 : yuvarla(rnd() * 3);
    const h = teslimRezervasyonHesapla(satirlar, [], SID, cikislar.map((m) => tuk(m)), iade > 0 ? [iad(iade)] : []);
    const istemci = Math.round(h.stokRez.reduce((t, r, i) => t + (r.tuketilen - satirlar[i].tuketilen), 0) * 1e6) / 1e6;
    const bek = sunucu(satirlar, cikislar.reduce((t, x) => t + x, 0), iade);
    if (iade > 0 && Math.abs(istemci - bek) >= 1e-6) { uyusmayan++; if (!ornek) ornek = { satirlar, cikislar, iade, istemci, bek }; }
  }
  bekle("2000 rastgele durumda (çok satır, aşırı tüketilmiş satır dahil) istemci farkı = sunucu beklentisi", [uyusmayan, ornek], [0, null]);
  // Eski istemci EV1'de sunucuya +2 gönderir, sunucu +3 bekler → KR160 (bu yüzden 204 min_istemci_surum 1.744.483 ister)
  bekle("eski istemci EV1: gönderilen 2 ≠ beklenen 3", [tuketilenler(eski079([rez("r1", 3, 0)], [], [tuk(4)], [iad(1)]).defter)[0], sunucu([rez("r1", 3, 0)], 4, 1)], [2, 3]);
}

console.log(" önceki teslimler (H3, 1.744.485 / sunucu 205)");
{ // Artan artık önceden dolmaz: fazla verilen malzeme ilk (kısmi) teslimde rezervasyonsuz tüketilir, SONRAKİ teslimde iade edilir.
  const har = (miktar, fisAdi, uretimId = "E1", renk = "Siyah") => ({ id: `h${Math.random()}`, renk, beden: "Standart", miktar, uretimId, uretimFisAdi: fisAdi });
  const stokH = (hareketler) => [{ id: "DERI", ad: "Deri", hareketler }];
  const emirler = [{ id: "E1", rezervasyonSiparisId: SID }, { id: "E2", rezervasyonSiparisId: SID }, { id: "X9", rezervasyonSiparisId: "SAT-2" }];
  const onc = (hareketler, defter, iade = 1, sip = []) => oncekiRezervasyonsuzHesapla(stokH(hareketler), emirler, defter, sip, SID, [iad(iade)]);
  // H3B: 6 çift, rezervasyon 3, elle 4. Teslim 1 (kısmi 2): çıkış 4, iade yok → tüketilen 3, 1 m rezervasyonsuz. Teslim 2 (kalan 4): iade 1.
  const t1 = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(4)], []);
  const o = onc([har(-4, "ÜRT-1")], t1.stokRez);
  bekle("önceki rezervasyonsuz = net 4 − tüketilen 3 = 1", o.map((x) => x.miktar), [1]);
  const t2 = teslimRezervasyonHesapla(t1.stokRez, [], SID, [], [iad(1)], o);
  const t2eski = teslimRezervasyonHesapla(t1.stokRez, [], SID, [], [iad(1)]);
  bekle("sonraki teslimde iade 1 → tüketilen 3 kalır (483 hesabı: 2, hayalet 1)", [tuketilenler(t2.stokRez), tuketilenler(t2eski.stokRez), t2.mahsup], [[3], [2], 1]);
  const t2b = teslimRezervasyonHesapla(t1.stokRez, [], SID, [], [iad(2)], onc([har(-4, "ÜRT-1")], t1.stokRez, 2));
  bekle("iade 2 (önceki 1): 1 mahsup, 1 rezervasyona → 2", tuketilenler(t2b.stokRez), [2]);
  // Teslim 3: önceki iade de net'e girer (4 − 1 = 3 = tüketilen) → yeni iade doğrudan rezervasyona
  const o3 = onc([har(-4, "ÜRT-1"), har(1, "ÜRT-2-İade")], t2.stokRez, 0.5);
  bekle("önceki iade net'i düşürür: net 3 = tüketilen 3 → önceki 0", o3, []);
  bekle("teslim 3 iade 0,5 → 2,5 (net tüketim 2,5)", tuketilenler(teslimRezervasyonHesapla(t2.stokRez, [], SID, [], [iad(0.5)], o3).stokRez), [2.5]);
  bekle("EkMalzeme ve başka siparişin emri sayılmaz; aynı siparişin diğer emri sayılır",
    onc([har(-3, "ÜRT-1"), har(-2, "ÜRT-1-EkMalzeme"), har(-5, "ÜRT-7", "X9"), har(-1, "ÜRT-4", "E2")], [rez("r1", 3, 3)]).map((x) => x.miktar), [1]);
  bekle("başka renk sayılmaz", onc([har(-4, "ÜRT-1"), har(-2, "ÜRT-1", "E1", "Kahve")], [rez("r1", 3, 3)]).map((x) => x.miktar), [1]);
  bekle("alış rezervasyonunun tüketileni T0'a girer", onc([har(-4, "ÜRT-1")], [rez("r1", 3, 3)], 1, alis(2, 1)), []);
  bekle("iade yoksa hesap yapılmaz", oncekiRezervasyonsuzHesapla(stokH([har(-4, "ÜRT-1")]), emirler, [rez("r1", 3, 3)], [], SID, []), []);
  bekle("uyarı yalnız bu teslimin aşımı (önceki teslimde bildirildi)", teslimRezervasyonHesapla([rez("r1", 3, 3)], [], SID, [], [iad(0.5)], [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: 1 }]).rezervasyonsuzlar, []);
  // Sunucu 205 = istemci: önceki = max(0, net − T0), rz = çıkış − düş + önceki
  const sunucu205 = (satirlar, cikis, iade, net) => {
    const K = satirlar.reduce((t, r) => t + Math.max(0, r.miktar - r.tuketilen), 0);
    const T0 = satirlar.reduce((t, r) => t + r.tuketilen, 0);
    const oncesi = Math.max(0, net - T0);
    const dus = Math.min(K, cikis), rz = cikis - dus + oncesi;
    const iadeR = Math.min(T0 + dus, Math.max(0, iade - rz));
    return Math.round((dus - iadeR) * 1e6) / 1e6;
  };
  let tohum = 485; const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
  const yuvarla = (x) => Math.round(x * 100) / 100;
  let uyusmayan = 0, ornek = null;
  for (let n = 0; n < 2000; n++) {
    const satirlar = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => { const m = yuvarla(rnd() * 5); return rez(`r${i}`, m, yuvarla(rnd() * m), `2026-12-0${i + 1}`); });
    const hareketler = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => rnd() < 0.7 ? har(-yuvarla(rnd() * 4), `ÜRT-${i}`, rnd() < 0.8 ? "E1" : "E2")
      : har(yuvarla(rnd() * 2), `ÜRT-${i}-İade`));
    const net = hareketler.reduce((t, h) => t + (h.miktar < 0 ? -h.miktar : -h.miktar), 0);
    const cikis = rnd() < 0.4 ? 0 : yuvarla(rnd() * 4);
    const iade = yuvarla(0.01 + rnd() * 3);
    const oo = oncekiRezervasyonsuzHesapla(stokH(hareketler), emirler, satirlar, [], SID, [iad(iade)]);
    const h = teslimRezervasyonHesapla(satirlar, [], SID, cikis > 0 ? [tuk(cikis)] : [], [iad(iade)], oo);
    const istemci = Math.round(h.stokRez.reduce((t, r, i) => t + (r.tuketilen - satirlar[i].tuketilen), 0) * 1e6) / 1e6;
    const bek = sunucu205(satirlar, cikis, iade, net);
    if (Math.abs(istemci - bek) >= 1e-6) { uyusmayan++; if (!ornek) ornek = { satirlar, hareketler, cikis, iade, istemci, bek }; }
  }
  bekle("2000 rastgele durumda (önceki çıkış/iade, iki emir, çıkışsız teslim dahil) istemci = sunucu 205", [uyusmayan, ornek], [0, null]);
  // 483 istemcisi sonraki teslimde −1 gönderir, 205 0 bekler → KR160 (bu yüzden 205 min_istemci_surum 1.744.485 ister)
  bekle("483 istemcisi H3B teslim 2: gönderilen −1 ≠ beklenen 0", [tuketilenler(t2eski.stokRez)[0] - 3, sunucu205([rez("r1", 3, 3)], 0, 1, 4)], [-1, 0]);
}

console.log(" geri alma");
{
  const satirlar = [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: -4, fisAdi: "ÜRT-1" },
                    { urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: 1, fisAdi: "ÜRT-1-İade" }];
  // Eski 100-app (satır satır) — sıra etkisi kanıtı
  const eskiGeri = (defter, sat) => { sat.forEach((h) => {
    if (h.miktar > 0) { defter = stokRezervasyonTuket(defter, SID, h.urunId, h.renk, h.beden, h.miktar, -1).defter; return; }
    defter = stokRezervasyonTuket(defter, SID, h.urunId, h.renk, h.beden, -h.miktar, +1).defter; }); return defter; };
  bekle("eski: çıkış önce → 3→0→1 (1 m tutulu kalır); iade önce → 3→3→0", [tuketilenler(eskiGeri([rez("r1", 3, 3)], satirlar)), tuketilenler(eskiGeri([rez("r1", 3, 3)], [...satirlar].reverse()))], [[1], [0]]);
  const g1 = geriAlRezervasyonHesapla([rez("r1", 3, 3)], [], SID, satirlar);
  const g2 = geriAlRezervasyonHesapla([rez("r1", 3, 3)], [], SID, [...satirlar].reverse());
  bekle("yeni: iki sırada da 0, iade edilen 3", [tuketilenler(g1.stokRez), tuketilenler(g2.stokRez), g1.iadeEdilen], [[0], [0], 3]);
  const g3 = geriAlRezervasyonHesapla([rez("r1", 3, 3)], [], SID, [...satirlar, { urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: -2, fisAdi: "ÜRT-1-EkMalzeme" }]);
  bekle("EkMalzeme rezervasyona girmez", tuketilenler(g3.stokRez), [0]);
  const g4 = geriAlRezervasyonHesapla([rez("r1", 3, 2)], [], SID, [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: 1, fisAdi: "ÜRT-2-İade" }]);
  bekle("yalnız iade satırı (ayrı teslim) geri alınır → yeniden tutulur 2→3", tuketilenler(g4.stokRez), [3]);
  const g5 = geriAlRezervasyonHesapla([rez("r1", 3, 3)], [], SID, [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: 5, fisAdi: "ÜRT-1" }]);
  bekle("iade olmayan giriş (mamul) yok sayılır", tuketilenler(g5.stokRez), [3]);
  // Gidiş-dönüş: başlangıç tüketileni 0 iken teslim (çıkış + iade) ve geri alma başlangıca döner
  let tohum = 483; const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
  let bozuk = 0;
  for (let n = 0; n < 500; n++) {
    const bas = [rez("r1", Math.round(rnd() * 400) / 100, 0, "2026-12-01"), rez("r2", Math.round(rnd() * 400) / 100, 0, "2026-12-02")];
    const cikis = Math.round(rnd() * 600) / 100, iade = Math.min(cikis, Math.round(rnd() * 200) / 100);   // iade ≤ çıkış (aşağıda sınır)
    const t = teslimRezervasyonHesapla(bas, [], SID, [tuk(cikis)], iade > 0 ? [iad(iade)] : []);
    const g = geriAlRezervasyonHesapla(t.stokRez, [], SID, [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: -cikis, fisAdi: "ÜRT-9" },
      ...(iade > 0 ? [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: iade, fisAdi: "ÜRT-9-İade" }] : [])]);
    if (g.stokRez.some((r) => Math.abs(r.tuketilen) > 1e-6)) bozuk++;
  }
  bekle("500 rastgele teslim → geri alma (başlangıç 0, iade ≤ çıkış): rezervasyon başlangıca döner", bozuk, 0);
  // SINIR (belgeli): iade AYNI teslimin çıkışından büyükse (form uyarıyla izin verir) teslimde iade tüketilenle sınırlanır; istemci geri
  // almada bunu bilemez ve fazlayı yeniden tutar. 178 kuruluysa stok rezervasyonunu sunucu izden TAM tersine çevirir, istemci hesabı
  // yazılmaz (100-app `rezSunucu`); istemci hesabı yalnız eski fiş yolunda ve alış rezervasyonunda yazılır.
  const t = teslimRezervasyonHesapla([rez("r1", 3, 0)], [], SID, [tuk(2)], [iad(2.5)]);
  const g = geriAlRezervasyonHesapla(t.stokRez, [], SID, [{ urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: -2, fisAdi: "ÜRT-9" },
    { urunId: "DERI", renk: "Siyah", beden: "Standart", miktar: 2.5, fisAdi: "ÜRT-9-İade" }]);
  bekle("sınır: çıkış 2, iade 2,5 → teslim 0, istemci geri alması 0,5 (sunucu izi 0'a döndürür)", [tuketilenler(t.stokRez), tuketilenler(g.stokRez)], [[0], [0.5]]);
}

if (hata) { console.log("birim-teslim-rezervasyon: HATA"); process.exit(1); }
console.log("birim-teslim-rezervasyon: tamam");
