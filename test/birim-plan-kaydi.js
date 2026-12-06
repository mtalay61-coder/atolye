// BİRİM — PLAN KAYDI TEK SUNUCU İŞLEMİNİN İSTEMCİ YARDIMCILARI (v1.744.221, 078-fis-kes "PLAN KAYDI" + 078-planlama uretimPlaniKur).
// Sunucu tarafı (174) test/inceleme/plan-kaydi-sina.js'te gerçek PostgreSQL'de, ekran tarafı test/inceleme/plan-kaydi-ekran.js'te sınanır.
// Burada yükü kuran saf işlevler:
//   • yer tutucu (numarayı sunucu verir) → yanıttaki numarayla her yerde (emir, kalem bağı, rezervasyon) değiştirilir;
//   • kalem farkı yalnız DEĞİŞEN kalemleri taşır ve her birinin önceki hâlini (sunucu kilit altında karşılaştırır — KR131);
//   • yanıt geldiğinde kalem değişikliği GÜNCEL listeye uygulanır: bekleme sırasında başka kaleme gelen değişiklik ezilmez;
//   • ret iletisi üç ayrı durumu (paket yok / sonuç bilinmiyor / ret) açıkça söyler.
const E = require("./erp.cjs");
let hata = 0;
const ok = (k, m) => { console.log(`  ${k ? "✓" : "✗"} ${m}`); if (!k) hata = 1; };

// 1) Yer tutucu doldurma
{
  const x = { siparisNo: E.PLAN_YER(0), takip: E.PLAN_YER(0), ic: [{ ref: E.PLAN_YER(1) }], sayi: 3 };
  const d = E.planYerTutucuDoldur(x, { "«URT1»": "10007", "«URT2»": "10008" });
  ok(d.siparisNo === "10007" && d.takip === "10007" && d.ic[0].ref === "10008" && d.sayi === 3, "yer tutucular iç içe her yerde numarayla değişir, öteki alanlar aynı");
  ok(E.planYerTutucuDoldur(null, {}) === null && E.planYerTutucuDoldur(undefined, {}) === undefined, "boş değer olduğu gibi döner");
  ok(x.siparisNo === "«URT1»", "girdi değiştirilmez (kopya döner)");
}

// 2) Kalem farkı: planlanan kalem + bölünen yeni kalem + dokunulmayan kalem
const kalem = (id, miktar, ek) => ({ id, urunId: "u1", urunAd: "Bot", renk: "Siyah", beden: "40", miktar, karsilanan: 0, birim: "çift", ...(ek || {}) });
const eski = [{ id: "s1", siparisNo: "SAT-1", tip: "Satış", kalemler: [kalem("k1", 8), kalem("k2", 2)] }];
const yeni = [{ ...eski[0], kalemler: [kalem("k1", 3, { planlama: { tip: "Üretim", referansNo: "«URT1»" } }), kalem("k1b", 5), eski[0].kalemler[1]] }];
{
  const f = E.planKalemFarki(eski, yeni);
  // Bölünen kalem araya girince k2'nin SIRA'sı kayar: ham fark k2'yi de taşır (yalnız sıra farkıyla). Kanca (078 uretimPlaniSunucuyaKaydet)
  // farkı DOKUNULAN kalemlere (referanslar + yeni kalemler) süzer — sıra kayması sunucuya gitmez (başka bağlı kalemde KR132 olurdu).
  ok(JSON.stringify([...f.idler].sort()) === JSON.stringify(["k1", "k1b", "k2"]), `ham fark: değişen k1, eklenen k1b, sırası kayan k2 — ${JSON.stringify(f.idler)}`);
  const k2Satir = f.kalemSatirlari.find((x) => x.id === "k2");
  ok(k2Satir && k2Satir.miktar === 2 && !k2Satir.planlama && k2Satir.sira === 2, "k2 satırı içerikte aynı (2 çift, bağsız); yalnız sıra 1 → 2");
  const dokunulan = new Set(["k1", "k1b"]);
  const suzulen = { once: f.kalemOnce.filter((o) => dokunulan.has(o.id)), satir: f.kalemSatirlari.filter((x) => dokunulan.has(x.id)) };
  ok(suzulen.satir.map((x) => x.id).sort().join(",") === "k1,k1b" && suzulen.once.length === 1 && suzulen.once[0].id === "k1" && suzulen.once[0].miktar === 8
    && suzulen.once[0].referansNo === null, "süzülünce: k1 (öncesi 8 çift, planlanmamış) + k1b (yeni, öncesi yok)");
  ok(f.kalemSil.length === 0, "silinen kalem yok");
  ok(f.kalemSatirlari.every((s) => s.siparis_id === "s1") && f.kalemSatirlari.some((s) => s.id === "k1" && s.planlama && s.planlama.referansNo === "«URT1»"),
    "satırlar yazma biçiminde (siparis_id, planlama bağı yer tutucuyla)");
  const silinen = [{ ...eski[0], kalemler: [eski[0].kalemler[0]] }];
  const f2 = E.planKalemFarki(eski, silinen);
  ok(f2.kalemSil.length === 1 && f2.kalemSil[0] === "k2" && f2.kalemOnce[0].id === "k2", "silinen kalem kalemSil'de ve önceki hâliyle");
  ok(E.planKalemFarki(eski, eski).idler.length === 0, "değişmeyen sipariş fark üretmez");
}

// 3) Güncel listeye uygulama: bekleme sırasında başka cihaz k2'yi değiştirdi ve k3 ekledi
{
  const guncel = [kalem("k1", 8), kalem("k2", 2, { not: "B cihazı" }), kalem("k3", 1)];
  const hedef = [kalem("k1", 3, { planlama: { tip: "Üretim", referansNo: "10001" } }), kalem("k1b", 5), kalem("k2", 2)];
  const s = E.planKalemleriUygula(guncel, hedef, ["k1", "k1b"]);
  ok(s.map((k) => k.id).join(",") === "k1,k1b,k2,k3", `bölünen kalem kendinden öncekinin ardına girer, sıra korunur — ${s.map((k) => k.id).join(",")}`);
  ok(s[0].miktar === 3 && s[0].planlama.referansNo === "10001", "planlanan kalem hedef hâline geçer");
  ok(s[2].not === "B cihazı" && s[3].id === "k3", "başka cihazın k2 değişikliği ve k3 eklemesi ezilmez");
  const s2 = E.planKalemleriUygula(guncel, [kalem("k2", 2)], ["k1"]);
  ok(s2.map((k) => k.id).join(",") === "k2,k3", "idlerde olup hedefte olmayan kalem silinir (geri alma)");
}

// 3b) YALNIZ PLAN ALANLARI (kapanış — bayat ekran): bekleme sırasında başka cihazın k1'e yazdığı fiyat / not ezilmez; bölünen yeni kalem
// güncel kaynağın kopyasıdır (yalnız kimlik, miktar, bağ hedeften).
{
  const guncel = [kalem("k1", 8, { birimFiyat: 99, not: "B notu", paraBirimi: "USD" }), kalem("k2", 2)];
  const hedef = [kalem("k1", 3, { birimFiyat: 0, planlama: { tip: "Üretim", referansNo: "10001" } }), kalem("k1b", 5, { birimFiyat: 0 }), kalem("k2", 2)];
  const s = E.planKalemleriUygula(guncel, hedef, ["k1", "k1b"], { k1b: "k1" });
  ok(s[0].miktar === 3 && s[0].planlama.referansNo === "10001" && s[0].birimFiyat === 99 && s[0].not === "B notu" && s[0].paraBirimi === "USD",
    `planlanan kalem: miktar + bağ hedeften, fiyat / not / para birimi güncelden — ${JSON.stringify(s[0])}`);
  ok(s[1].id === "k1b" && s[1].miktar === 5 && s[1].planlama === null && s[1].karsilanan === 0 && s[1].birimFiyat === 99 && s[1].not === "B notu",
    `bölünen kalem güncel kaynağın kopyası — ${JSON.stringify(s[1])}`);
  const geri = E.planKalemleriUygula([kalem("k1", 3, { birimFiyat: 77, planlama: { tip: "Üretim", referansNo: "10001" } }), kalem("k1b", 5)],
    [kalem("k1", 8, { birimFiyat: 0, planlama: null })], ["k1", "k1b"]);
  ok(geri.length === 1 && geri[0].miktar === 8 && geri[0].planlama === null && geri[0].birimFiyat === 77, "geri alma: birleşen kalemde fiyat güncel kalır, bağ boşalır");
}

// 4) Ret iletisi
{
  const paket = E.planKaydiHataMetni(new Error("Supabase 404: {\"code\":\"PGRST202\",\"message\":\"Could not find the function public.uretim_planla\"}"), "Üretim açma");
  ok(/174/.test(paket) && /kurulu değil/.test(paket) && /hiçbir şey yazılmadı/.test(paket), "paket yok: 174 kurulu değil, hiçbir şey yazılmadı");
  const ag = Object.assign(new Error("Failed to fetch"), { agHatasi: true });
  const agM = E.planKaydiHataMetni(ag, "Üretim açma");
  ok(/BİLİNMİYOR/.test(agM) && /çift emir oluşmaz/.test(agM), "ağ hatası: sonuç bilinmiyor, çift emir oluşmaz");
  const ret = E.planKaydiHataMetni(Object.assign(new Error("KR131: Kalemin planlaması başka cihazda değişmiş"), { kod: "KR131" }), "Üretim açma");
  ok(/KR131/.test(ret) && /Hiçbir kayıt değişmedi/.test(ret), "ret: sunucu nedeni + hiçbir kayıt değişmedi");
  ok(![paket, agM, ret].some((m) => /açılamadı yapılmadı/.test(m)), "iletide 'açılamadı yapılmadı' çift olumsuzluğu yok");
  // Ağ geçidi hatası: istek sunucuya ulaşmış olabilir — "hiçbir kayıt değişmedi" DENMEZ (bağımsız inceleme 11).
  ["502", "503", "504"].forEach((k) => {
    const g = E.planKaydiHataMetni(new Error(`Supabase ${k}: Bad Gateway`), "Üretim silme");
    ok(/BİLİNMİYOR/.test(g) && !/değişmedi|yazılmadı/.test(g), `${k}: sonuç bilinmiyor, "değişmedi" denmiyor`);
  });
  const d500 = E.planKaydiHataMetni(new Error("Supabase 500: KR131 başka cihaz"), "Üretim silme");
  ok(/Hiçbir kayıt değişmedi/.test(d500), "500 (işlev hatası, işlem geri alındı) ret sayılır");
}

// 5) Planın kurulması: yer tutucuyla numara, kısmi miktar bölünür, emir adedi = planlanan miktar
{
  global.window = global.window || {};
  const stok = [{ id: "u1", ad: "Bot", kategori: "Mamul", recete: [], variants: [{ renk: "Siyah", beden: "40", miktar: 0 }] }];
  const s = { id: "s1", siparisNo: "SAT-1", tip: "Satış", kalemler: [kalem("k1", 8)] };
  const p = E.uretimPlaniKur({ satisSiparis: s, satisSiparisId: "s1", girdiListesi: [{ kalemId: "k1", miktar: 3 }], uretim: [], stok, tanimlar: {},
    siparisler: [s], stokRezervasyonlari: [], numara: E.PLAN_YER });
  ok(p && p.yeniUretimler.length === 1 && p.yeniUretimler[0].siparisNo === "«URT1»", "emir numarası yer tutucu (numarayı sunucu verir)");
  const top = p ? (p.yeniUretimler[0].bedenMiktarlari || []).reduce((a, b) => a + (Number(b.miktar) || 0), 0) : 0;
  ok(top === 3, `emir yalnız planlanan 3 çift — ${top}`);
  const kl = p ? (p.yeniKalemler.find((x) => x.id === "s1") || {}).kalemler || p.yeniKalemler : [];
  const duz = Array.isArray(kl) ? kl : [];
  const planli = duz.find((k) => k.planlama && k.planlama.referansNo === "«URT1»");
  const kalanK = duz.find((k) => !k.planlama || !k.planlama.referansNo);
  ok(planli && planli.miktar === 3 && kalanK && kalanK.miktar === 5, `kısmi planlama kalemi böler: 3 planlı + 5 kuyrukta — ${JSON.stringify(duz.map((k) => [k.id, k.miktar, k.planlama && k.planlama.referansNo]))}`);
  ok(p && p.referanslar && Object.values(p.referanslar).every((v) => v === "«URT1»"), "referanslar yer tutucuyu gösterir");
  ok(p && kalanK && p.kaynaklar && p.kaynaklar[kalanK.id] === "k1", "bölünen kalemin kaynağı bildirilir (sunucu plan dışı alanları oradan kurar)");
}

console.log(hata ? "── plan kaydı birim: HATA ──" : "── plan kaydı birim: temiz ──");
process.exit(hata);
