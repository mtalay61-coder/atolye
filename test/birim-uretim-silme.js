// BİRİM TESTİ — ÜRETİM SİLME KURALI (v1.744.433, 076 uretimSilmeEngeli). Kullanıcı kararı (9 Aralık): gerçek firmada üretim YALNIZ hiç
// iş verilmemişse ve fişi / hareketi yoksa silinir (Yönetici dahil); verilmiş iş önce "İş vermeyi iptal et"; teslimi olan hiç silinmez;
// demo firma serbest. Sunucu 199 (KR158 / KR159) aynı ayrımı yapar — bu test ekranın ÖNCEDEN aynı cevabı verdiğini sınar.
const { uretimSilmeEngeli } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "\n    çıkan:   ", JSON.stringify(a)); } };
const tur = (e) => (e ? e.tur : null);
const U = (ek = {}) => ({ id: "u1", siparisNo: "10001", prosesIlerleme: [{ proses: "Kesim" }, { proses: "Saya" }], ...ek });
const adim = (proses, ek) => ({ proses, ...ek });

console.log("1) silinebilir");
bekle("hiç iş verilmemiş, hareket yok → engel yok", uretimSilmeEngeli(U(), { stok: [], cariler: [] }), null);
bekle("prosesIlerleme yok → engel yok", uretimSilmeEngeli({ id: "u2" }, {}), null);
bekle("başka üretimin hareketi sayılmaz", uretimSilmeEngeli(U(), { stok: [{ hareketler: [{ uretimId: "u9", kaynak: "Üretim" }] }], cariler: [{ hareketler: [{ uretimId: "u9" }] }] }), null);
bekle("boş atama listesi iş sayılmaz", uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { atamalar: [] })] }), {}), null);

console.log("2) verilmiş iş → isVerildi");
bekle("adımda atama var (verilmiş, teslim yok)", tur(uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { atamalar: [{ id: "a1", verildiMi: true, tamamlandiMi: false }] })] }), {})), "isVerildi");
bekle("eski JSON: adım verildiMi, atama yok", tur(uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { verildiMi: true })] }), {})), "isVerildi");
bekle("personelsiz (tamir) atama da verilmiş iş", tur(uretimSilmeEngeli(U({ prosesIlerleme: [adim("Saya", { atamalar: [{ id: "t1", verildiMi: false, tamirMi: true }] })] }), {})), "isVerildi");
const e1 = uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { atamalar: [{ id: "a1", verildiMi: true }] }), adim("Saya", { verildiMi: true })] }), {});
bekle("ileti adımları sayar ve 'İş vermeyi iptal et'i söyler", [e1.ayrinti, /İş vermeyi iptal et/.test(e1.metin)], [["Kesim", "Saya"], true]);

console.log("3) teslim izi → teslim (verilmiş işten önce gelir)");
bekle("tamamlanmış atama", tur(uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { atamalar: [{ id: "a1", verildiMi: true, tamamlandiMi: true }, { id: "a2", verildiMi: true }] })] }), {})), "teslim");
bekle("tamamlanmış adım (ara proses)", tur(uretimSilmeEngeli(U({ prosesIlerleme: [adim("Nakış", { araProsesMi: true, tamamlandiMi: true })] }), {})), "teslim");
bekle("mamul stoğa eklenmiş", tur(uretimSilmeEngeli(U({ stogaEklendiMi: true }), {})), "teslim");
bekle("bayraklar temiz ama stok hareketi var", tur(uretimSilmeEngeli(U(), { stok: [{ hareketler: [{ uretimId: "u1", kaynak: "Üretim" }] }] })), "teslim");
bekle("bayraklar temiz ama cari (işçilik) hareketi var", tur(uretimSilmeEngeli(U(), { cariler: [{ hareketler: [{ uretimId: "u1" }] }] })), "teslim");
bekle("ekran durumundaki her hareket sayılır, iptal alanına bakılmaz (ekran durumu yalnız geçerli hareketi tutar: bulut iptali okumaz, Teslimi geri al yerelden siler)", tur(uretimSilmeEngeli(U(), { stok: [{ hareketler: [{ uretimId: "u1", iptal: true }] }] })), "teslim");
const e2 = uretimSilmeEngeli(U({ stogaEklendiMi: true, prosesIlerleme: [adim("Kesim", { tamamlandiMi: true })] }), { stok: [{ hareketler: [{ uretimId: "u1" }, { uretimId: "u1" }] }], cariler: [{ hareketler: [{ uretimId: "u1" }] }] });
bekle("ileti: adım, stoğa ekleme, sayılar; 'Teslimi geri al' ipucu", [e2.ayrinti, /Teslimi geri al/.test(e2.metin)],
  [["tamamlanmış adım: Kesim", "mamul stoğa eklendi", "2 stok hareketi", "1 cari hareketi"], true]);

console.log("4) demo firma (deneme verisi) serbest");
bekle("demo: teslimli üretim → engel yok", uretimSilmeEngeli(U({ stogaEklendiMi: true }), { demo: true }), null);
bekle("demo: verilmiş iş → engel yok", uretimSilmeEngeli(U({ prosesIlerleme: [adim("Kesim", { verildiMi: true })] }), { demo: true }), null);
bekle("demo yalnız açıkça true iken ('true' metni değil)", tur(uretimSilmeEngeli(U({ stogaEklendiMi: true }), { demo: "true" })), "teslim");

console.log(hata ? "\nBİRİM ÜRETİM SİLME: KALDI" : "\nBİRİM ÜRETİM SİLME: geçti");
process.exit(hata);
