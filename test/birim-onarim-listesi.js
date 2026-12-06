// BİRİM TESTİ — ANA SATIR ONARIM LİSTESİ (Ç4) ve KALICI RETTE UÇUŞ İŞARETİ (2D) — v1.744.176, src/025 + 040 + 079 + 080.
// Kullanıcı (5 Aralık): "Veri kaybı, çift kayıt veya başka cihazın değişikliğini ezme ihtimali varsa kapat."
//   A · Liste: aynı atama için tek girdi; silme yalnız o girdiyi siler; deneme sayacı; boş liste anahtarı kaldırır.
//   B · araProsesAnaSatiriniUygula (080, saf): başka cihazın alanları (not) korunur; uygulanmışsa KAYDIN KENDİSİ döner (yazma yok);
//       tahakkuk proses + fiş adıyla tekilleşir (çift tahakkuk yok); adım yoksa null.
//   C · teslimAnaSatiriniUygula (079, saf): onarımın kullandığı teslim etkisi — sunucuda B'nin notu varken etki uygulanır, not korunur;
//       ikinci uygulama kaydın kendisini döndürür.
//   D · 2D: kalıcı retle düşen yazmada uçuş işareti KALIR (sekme kapanırsa açılış 090 tabloyu yazma defterine alır); ağ düşmesinde kalkar.
const path = require("path");
const ERP = process.env.ERP_CJS ? path.resolve(process.env.ERP_CJS) : path.join(__dirname, "erp.cjs");
const bellek = {};
global.window = global.window || {};
global.window.localStorage = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
const E = require(ERP);
let hata = 0;
const bekle = (ad, gercek, beklenen) => {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) console.log(`  ✓ ${ad}`); else { hata++; console.log(`  ✗ ${ad}\n      beklenen ${b}\n      gerçek   ${a}`); }
};
const yok = ["anaSatirOnarimEkle", "araProsesAnaSatiriniUygula", "_yazmaDustu"].filter((a) => typeof E[a] !== "function");
if (yok.length) { console.log(`yok (önce): ${yok.join(", ")}`); process.exit(0); }

console.log("A · onarım listesi");
E.anaSatirOnarimEkle({ uretimId: "u1", atamaId: "a1", prosesAdi: "Kesim", fisNo: "ÜRT-1" });
E.anaSatirOnarimEkle({ uretimId: "u1", atamaId: "a1", prosesAdi: "Kesim", fisNo: "ÜRT-1b" });
E.anaSatirOnarimEkle({ uretimId: "u2", atamaId: "a2", prosesAdi: "Saya", fisNo: "ÜRT-2" });
bekle("aynı atama tek girdi (son kazanır)", E.anaSatirOnarimlariOku().map((g) => `${g.uretimId}/${g.atamaId}/${g.fisNo}/${g.deneme}`), ["u1/a1/ÜRT-1b/0", "u2/a2/ÜRT-2/0"]);
E.anaSatirOnarimDenemeArtir("u2", "a2");
bekle("deneme sayacı", E.anaSatirOnarimlariOku().find((g) => g.uretimId === "u2").deneme, 1);
E.anaSatirOnarimSil("u1", "a1");
bekle("silme yalnız o girdi", E.anaSatirOnarimlariOku().map((g) => g.uretimId), ["u2"]);
E.anaSatirOnarimSil("u2", "a2");
bekle("boş liste anahtarı kaldırır", "bekleyen:anaSatirOnarim" in bellek, false);

console.log("B · ara proses etkisi (080)");
// Bağımsız inceleme (6 Aralık): "verildi" sunucudaki atamalardan doğrulanır → kayıt beden miktarı ve Kesim'den akan 5 çift taşır.
const sunucuKaydi = { id: "u1", notMetni: "B cihazı notu", bedenMiktarlari: [{ beden: "40", miktar: 5 }], prosesIlerleme: [
  { proses: "Kesim", tamamlandiMi: true, atamalar: [{ id: "a0", tamamlandiMi: true, bedenMiktarlari: { 40: 5 } }] }, { proses: "Boya", araProsesMi: true, tamamlandiMi: false, atamalar: [] },
  { proses: "Saya", tamamlandiMi: false, atamalar: [{ id: "a9", tamamlandiMi: false, bedenMiktarlari: { 40: 5 } }] }], bolumTahakkuklari: [{ proses: "Kesim", fisNo: "ÜRT-0-İşçilik", tutar: 5 }] };
const g = { araAdimlari: [{ proses: "Boya", personelId: "c-boya", tamamlanmaTarihi: "2026-12-05T10:00:00.000Z" }],
  tahakkuklar: [{ proses: "Boya", fisNo: "ÜRT-7-İşçilik", tutar: 12 }] };
const h1 = E.araProsesAnaSatiriniUygula(sunucuKaydi, g);
bekle("etki uygulandı, başka cihazın notu korundu", [h1.notMetni, h1.prosesIlerleme[1].tamamlandiMi, h1.prosesIlerleme[1].personelId, h1.bolumTahakkuklari.length], ["B cihazı notu", true, "c-boya", 2]);
bekle("öteki adımlar değişmedi", [h1.prosesIlerleme[0] === sunucuKaydi.prosesIlerleme[0], h1.prosesIlerleme[2] === sunucuKaydi.prosesIlerleme[2]], [true, true]);
bekle("ikinci uygulama: kaydın kendisi (yazma yok, çift tahakkuk yok)", E.araProsesAnaSatiriniUygula(h1, g) === h1, true);
bekle("adım yoksa null", E.araProsesAnaSatiriniUygula(sunucuKaydi, { araAdimlari: [{ proses: "Yok" }], tahakkuklar: [] }), null);
// 173 madde 14 (v1.744.186): iş verilen adımın "verildi" işareti de onarımda kurulur (Ç7: atama sunucuda, işaret eksik kalıyordu).
const gv = { ...g, verilenler: ["Saya"] };
const h2 = E.araProsesAnaSatiriniUygula(sunucuKaydi, gv);
bekle("verilen adım: Saya verildi, atamalar ve not korundu", [h2.prosesIlerleme[2].verildiMi, h2.prosesIlerleme[2].atamalar.length, h2.notMetni], [true, 1, "B cihazı notu"]);
bekle("verilenler ile ikinci uygulama: kaydın kendisi", E.araProsesAnaSatiriniUygula(h2, gv) === h2, true);
bekle("verilenler yokken (eski girdi) Saya işaretine dokunulmaz", !!h1.prosesIlerleme[2].verildiMi, false);
const tamam = { ...sunucuKaydi, prosesIlerleme: sunucuKaydi.prosesIlerleme.map((p) => (p.proses === "Saya" ? { ...p, tamamlandiMi: true, verildiMi: false } : p)) };
bekle("tamamlanmış adıma verildi yazılmaz", !!E.araProsesAnaSatiriniUygula(tamam, gv).prosesIlerleme[2].verildiMi, false);
// Atama sunucuda yoksa (iş geri alınmış) ya da eksikse verildi KURULMAZ (inceleme bulgusu 1: yerel "verildi" sunucuyu ezmesin).
const sayaAtamali = (atamalar) => ({ ...sunucuKaydi, prosesIlerleme: sunucuKaydi.prosesIlerleme.map((p) => (p.proses === "Saya" ? { ...p, atamalar } : p)) });
bekle("Saya ataması sunucuda yok: verildi kurulmaz", !!E.araProsesAnaSatiriniUygula(sayaAtamali([]), gv).prosesIlerleme[2].verildiMi, false);
bekle("Saya ataması eksik (3/5): verildi kurulmaz", !!E.araProsesAnaSatiriniUygula(sayaAtamali([{ id: "a9", tamamlandiMi: false, bedenMiktarlari: { 40: 3 } }]), gv).prosesIlerleme[2].verildiMi, false);

console.log("C · teslim etkisi (079) — sunucuda başka cihazın notu varken");
const t0 = { id: "u3", asama: "Kesim", notMetni: "B cihazı notu", bedenMiktarlari: [{ beden: "40", miktar: 5 }], stogaEklendiMi: false,
  prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: false, atamalar: [{ id: "a1", miktar: 5, tamamlandiMi: true, tamamlanmaTarihi: "2026-12-05T09:00:00.000Z" }] },
    { proses: "Saya", tamamlandiMi: false, atamalar: [] }] };
const t1 = E.teslimAnaSatiriniUygula(t0, { prosesAdi: "Kesim", atamaId: "a1" });
bekle("adım tamamlandı, aşama ilerledi, not korundu", [t1.prosesIlerleme[0].tamamlandiMi, t1.asama, t1.notMetni], [true, "Kesim", "B cihazı notu"]);
bekle("ikinci uygulama: kaydın kendisi", E.teslimAnaSatiriniUygula(t1, { prosesAdi: "Kesim", atamaId: "a1" }) === t1, true);
const tAcik = { ...t0, prosesIlerleme: [{ ...t0.prosesIlerleme[0], atamalar: [{ id: "a1", miktar: 5, tamamlandiMi: false }] }, t0.prosesIlerleme[1]] };
bekle("atama sunucuda tamam değilse (teslim geri alınmış) null — onarım bırakılır", E.teslimAnaSatiriniUygula(tAcik, { prosesAdi: "Kesim", atamaId: "a1" }), null);

console.log("D · 2D kalıcı ret / ağ düşmesi");
const y = () => ({ tablo: "urunler", fark: { eklenen: [], guncellenen: [{ id: "p1" }], silinen: [] }, cocukFarklari: [], bellegiGeriAl: () => {} });
E._yazmaDustu(y(), Object.assign(new Error("KR121"), { kaliciRet: true, tablo: "urunler" }));
bekle("kalıcı ret: uçuş işareti kaldı, kayıt defterde", [!!E.ucustakiTablolar().urunler, Object.keys(JSON.parse(bellek["bekleyen:kayitlar"]).urunler.ana)], [true, ["p1"]]);
E._yazmaDustu(y(), Object.assign(new Error("ağ"), {}));
bekle("ağ düşmesi: uçuş işareti kalktı (karar 030 yazma defterinde)", !!E.ucustakiTablolar().urunler, false);
E._yazmaDustu(y(), Object.assign(new Error("KR121"), { kaliciRet: true, tablo: "cariler" }));
bekle("başka tablonun kalıcı reddi: işaret kalkar", !!E.ucustakiTablolar().urunler, false);

console.log(hata ? `\n${hata} HATA` : "\nTAMAM");
process.exit(hata ? 1 : 0);
