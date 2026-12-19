// BİRİM TESTİ — ÇÖP KAYDI DAR SUNUCU İŞLEVİYLE (1.744.965, M14; plan 249 §11). YALNIZ YEREL.
// Kullanıcı (19 Aralık): "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla … Asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu
// incele. Gerekliyse ikisini aynı işlemde tamamla; ayrı istemci istekleriyle başarı varsayma." İstemci tarafı doğrulananlar (sahte sunucu
// M14'ün kararlarını taklit eder; sunucunun kendisi test/temiz-kurulum/k1-cop-m14.js ile gerçek PostgREST'te ölçülür):
//   U1 niyet önce: çöp yazması kaynak silmeden SONRA başlasa da silme isteği çöp niyetini bekler → istek sırası cop_yaz, DELETE; sunucu çöpü
//      silme işleminde yayınlar; silmeden sonra istemci yeniden sorar (`zaten`) ve bekleyen kayıt defteri kapanır. `POST cop` hiç gitmez.
//   U2 silme önce: cop_yaz `yayinlandi`.
//   U3 yetkisiz kayıt (CP001) aynı yazmadaki öteki kayıtla: o kayıt incelemede, öteki yayınlandı; sonuç başarı DEĞİL; sonraki yazma reddedileni
//      yeniden göndermez.
//   U4 yanıt kaybı (sunucu işledi, yanıt koptu): başarı denmez, bekleyen; yeniden gönderim aynı kimlik + aynı içerikle → tek çöp kaydı.
//   U5 kaynak silme reddedildi: çöp yayınlanmaz, kayıt defterde bekler (sahte "silindi" yok).
//   U6 güncellenen çöp kaydı gönderilmez.
//   U7 (ayrı süreç) M14 kurulu değilse (ya da geri alınmışsa) DUR (1.744.967): POST cop / DELETE cop GİTMEZ; kalıcı ret, kayıt incelemede,
//      çöp kutusu "reddedildi". (965/966 eski yola dönüyordu — 967 öncesi kod bu bölümde başarısız olmalı.)
// 1.744.966 (M14 2. tur — kullanıcı: "Çöp silme yetkisini daralt … Kaynak silmesi reddedildiğinde yerel çöp kaydını tamamlanmış silme gibi
// gösterme; bekleyen/reddedilen durumunu açık göster."):
//   U8 çöpten silme `rpc/cop_sil` ile gider; `DELETE cop` hiç gitmez.
//   U9 sunucu silmeyi reddeder (CS001): başarı denmez, kayıt incelemede, sunucuda durur; çöp kutusu "reddedildi" der.
//   U9b (967) reddedilen silmeden sonra kayıt listeye geri konur (077): sunucuya istek gitmez, inceleme ve "reddedildi" durumu kalır.
//   U10 bekleyen (kaynağı silinmemiş) çöp kaydı yerelden çıkarılınca niyet de iptal edilir (`cop_sil` → iptal).
//   U11 kaynak silmesi reddedilen çöp kaydı "silme-reddedildi" gösterir; bekleyen "bekliyor"; tamamlanmış silme durum göstermez.
// 1.744.968 (M14 4. tur — kullanıcı: "M14 kaldırıldığında çöp niyeti başarısızsa istemci kaynak silmesini göndermesin"):
//   U12 (U7 süreci, işlev yok biliniyor) ürün silmesi: DELETE urunler GİTMEZ; kalıcı ret, ürün sunucuda duruyor, ürün incelemede;
//       liste iptali (koli): lst_yaz GİTMEZ; üretim silme: uretim_sil GİTMEZ.
//   U13 (ayrı süreç, oturumda hiç çöp yazması yok) ilk iş silme: işlev bir kez yoklanır (boş cop_yaz), DELETE gitmez; yoklama ağda
//       düşerse silme geçici hatayla bekler (gitmez). M14 varken (U1–U11) yoklama yok, istek sırası değişmedi.
// 967 kodu U12/U13'te BAŞARISIZ olmalı (kaynak silme gidiyordu).
// Eski kod (1.744.964 / 965) bu testte BAŞARISIZ olmalı (ters denetim).
// 1.744.969: U13 (yoklama doğrulanamazsa inceleme, kendiliğinden gönderilmez), U13b (incelemedeki silme sonraki yazmayla gitmez), U14 (M14
// oturum ortasında geri alındı — önbellekteki «var» silmeye izin vermez). 968 kodunda bunlar başarısız (cikti/birim-cop-niyet-968-ters.txt).
const M14_YOK = process.argv.includes("--m14yok") || process.argv.includes("--m14yok-ilk");
const M14_YOK_ILK = process.argv.includes("--m14yok-ilk");
let yoklamaAgHatasi = false;     // U13: cop_yaz yoklaması ağda düşer
let m14Kaldirildi = false;       // U14 (969): M14 oturum ortasında geri alındı — cop_yaz artık 404
const bellek = {};
const depo = {};
global.window = { __supabaseYenidenDenemeMs: [0, 0, 0] };
const ls = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
global.window.localStorage = new Proxy(ls, { ownKeys: () => Object.keys(bellek),
  getOwnPropertyDescriptor: (t, k) => (k in bellek ? { enumerable: true, configurable: true, value: bellek[k] } : Object.getOwnPropertyDescriptor(t, k)) });
global.window.storage = {
  get: async (k) => (k in depo ? { key: k, value: depo[k] } : null), set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; }, list: async (on = "") => ({ keys: Object.keys(depo).filter((k) => k.startsWith(on)) }),
};
global.localStorage = global.window.localStorage;

// ── Sahte sunucu (M14 kararları) ────────────────────────────────────────────────────────────────────────────
const urun = new Map();          // id → { surum }
const silinen = new Set();       // bu oturumun sildiği ürünler (silinen_arsiv.silen = oturum)
const niyet = new Map();         // çöp kimliği → { ozet, kaynak, yayin }
const cop = new Map();           // yayınlanmış çöp kaydı
const yetkiYok = new Set();      // CP001 verilecek çöp kimlikleri
const istekler = [];
let silmeReddi = null;           // (id) => true → DELETE 400 KR990
const copSilRed = new Set();     // cop_sil CS001 verilecek çöp kimlikleri
let agKes = null;                // (istek) => "sonra" (işlenir, yanıt kopar)
const yanit = (j, st = 200) => ({ ok: st < 300, status: st, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
const yayinla = (id) => { const n = niyet.get(id); if (n && !n.yayin) { n.yayin = true; cop.set(id, n.icerik); } };
global.fetch = async (url, sec = {}) => {
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  const govde = sec.body ? JSON.parse(sec.body) : null;
  const ist = { yontem, yol, govde };
  if (yontem !== "GET") istekler.push(ist);
  if (yol.startsWith("rpc/korumali_yaz")) return yanit({ code: "PGRST202" }, 404);
  if (yol.startsWith("rpc/cop_yaz")) {
    if (yoklamaAgHatasi) throw new TypeError("Failed to fetch");
    if (M14_YOK || m14Kaldirildi) return yanit({ code: "PGRST202", message: "Could not find the function public.cop_yaz" }, 404);
    const sonuc = (govde.p.kayitlar || []).map((k) => {
      const id = String(k.id); const ozet = JSON.stringify(k); const kaynak = k.veri && k.veri.id;
      if (yetkiYok.has(id)) return { id, durum: "ret", kod: "CP001", sebep: "CP001: bu kaydı silme yetkiniz yok (urun); çöp kaydı yazılmadı" };
      const n = niyet.get(id);
      if (n && n.ozet !== ozet) return { id, durum: "ret", kod: "CP004", sebep: "CP004: aynı kimlikle farklı içerik" };
      if (n && n.yayin) return { id, durum: "zaten" };
      if (urun.has(kaynak)) { if (!n) niyet.set(id, { ozet, kaynak, icerik: k, yayin: false }); return { id, durum: "bekliyor" }; }
      if (!silinen.has(kaynak)) return { id, durum: "ret", kod: "CP003", sebep: "CP003: kaynak kayıt bu oturumda silinmedi" };
      if (!n) niyet.set(id, { ozet, kaynak, icerik: k, yayin: false });
      yayinla(id); return { id, durum: "yayinlandi" };
    });
    if (agKes && agKes(ist) === "sonra") throw new TypeError("Failed to fetch");
    return yanit(sonuc);
  }
  if (yol.startsWith("rpc/cop_sil")) {
    if (M14_YOK) return yanit({ code: "PGRST202", message: "Could not find the function public.cop_sil" }, 404);
    return yanit((govde.p.idler || []).map((id) => {
      if (cop.has(id)) {
        if (copSilRed.has(id)) return { id, durum: "ret", kod: "CS001", sebep: "CS001: çöp kaydını yalnız yönetici (30 gün sonra) kalıcı siler; silinmedi" };
        cop.delete(id); return { id, durum: "silindi", neden: "kalici" };
      }
      const n = niyet.get(id);
      if (n && !n.yayin) { niyet.delete(id); return { id, durum: "iptal" }; }
      return { id, durum: "yok" };
    }));
  }
  if (/^cop\b/.test(yol) && (yontem === "POST" || (yontem === "DELETE" && !M14_YOK))) return yanit({ code: "42501", message: "permission denied for table cop" }, 403);
  if (/^cop\b/.test(yol) && yontem === "DELETE") return yanit([]);
  if (/^urunler\b/.test(yol)) {
    if (yontem === "DELETE") {
      const ids = ((yol.match(/id=in\.\(([^)]*)\)/) || [])[1] || "").split(",").map((x) => x.replace(/^"|"$/g, "")).filter(Boolean);
      if (silmeReddi && ids.some(silmeReddi)) return yanit({ code: "KR990", message: "Ölçüm: silme reddi" }, 400);
      ids.forEach((id) => { if (urun.delete(id)) silinen.add(id); });
      // AYNI İŞLEM: bu oturumun bekleyen niyetleri yayınlanır (M14 silme tetiği).
      niyet.forEach((n, cid) => { if (ids.includes(n.kaynak)) yayinla(cid); });
      return yanit([]);
    }
    return yanit([]);
  }
  return yanit([]);
};

const E = require("./erp.cjs");
console.error = () => {};
E.yazmaOturumuAyarla("acik");
E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "yonetici@atolye.local" });

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const derin = (x) => JSON.parse(JSON.stringify(x));
const uyu = (ms) => new Promise((r) => setTimeout(r, ms));
const U = (id) => ({ id, ad: `Ürün ${id}`, kategori: "Hammadde", birim: "Adet", olcuTipi: "Tek", variants: [], hareketler: [] });
const K = (id, kaynak) => ({ id, tur: "urun", baslik: `Ürün ${kaynak}`, ozet: "", veri: U(kaynak), ustKayit: null, yanEtkiliMi: false,
  geriAlinabilirMi: true, silinmeTarihi: "2026-12-19T10:00:00.000Z", kullaniciAd: "Yönetici", kullaniciId: "u-yon" });
const yollar = (bas) => istekler.slice(bas).filter((x) => !/^gunluk\b/.test(x.yol)).map((x) => (x.yol.startsWith("rpc/cop_yaz") ? `cop_yaz[${x.govde.p.kayitlar.map((k) => k.id).join(",")}]`
  : x.yol.startsWith("rpc/cop_sil") ? `cop_sil[${x.govde.p.idler.join(",")}]`
  : `${x.yontem} ${x.yol.replace(/\?.*$/, "")}`));
const copDefter = () => Object.keys(((E.bekleyenKayitlariOku().cop || {}).ana) || {}).sort();
const ince = () => Object.keys(E.incelemeOku().cop || {}).sort();

(async () => {
  ["u1", "u2", "u3", "u4", "u5", "u6", "u7"].forEach((id) => urun.set(id, { surum: 1 }));
  let stok = ["u1", "u2", "u3", "u4", "u5", "u6", "u7"].map(U);
  E.tabloBaslangicTam("urunler", derin(stok));
  E.surumleriYukle("urunler", [...urun.keys()].map((id) => ({ id, surum: 1 })));
  E.tabloBaslangicTam("cop", []);
  let copListe = [];
  const copaAt = (k) => { copListe = [k, ...copListe]; return E.tabloYaz("cop:data", "cop", derin(copListe)); };

  if (M14_YOK_ILK) {
    console.log("U13 — oturumda çöp yazması yokken ilk iş silme (M14 yok): yoklama, silme gitmez (968)");
    yoklamaAgHatasi = true;
    let bas = istekler.length;
    const r0 = await E.tabloYaz("stok:items", "urunler", derin(stok.filter((u) => u.id !== "u2")));
    // 969: yoklama doğrulanamazsa kalıcı ret CP-BILINMIYOR-KAYNAK (inceleme) — bekleyen deftere düşüp kendiliğinden yeniden gitmez (968'de geçiciydi).
    bekle("yoklama ağda düştü: DELETE GİTMEZ; başarı yok; ürün sunucuda; ürün İNCELEMEDE (CP-BILINMIYOR-KAYNAK — 969)",
      [yollar(bas).filter((x) => !x.startsWith("cop_yaz")), r0.ok, urun.has("u2"), Object.keys(E.incelemeOku().urunler || {}).includes("u2"),
        ((E.incelemeOku().urunler || {}).u2 || {}).kod],
      [[], false, true, true, "CP-BILINMIYOR-KAYNAK"]);
    yoklamaAgHatasi = false;
    // U13b (969): bağlantı geldi; kullanıcı BAŞKA bir ürünü değiştirir — incelemedeki u2 silmesi onunla birlikte gitmez.
    E.tabloBaslangicTam("urunler", derin(stok));
    let basB = istekler.length;
    const rB = await E.tabloYaz("stok:items", "urunler", derin(stok.filter((u) => u.id !== "u2").map((u) => (u.id === "u3" ? { ...u, ad: "U3 yeni ad" } : u))));
    bekle("U13b sonraki yazma: DELETE urunler YOK; u2 sunucuda ve hâlâ incelemede",
      [yollar(basB).filter((x) => x.startsWith("DELETE")), urun.has("u2"), Object.keys(E.incelemeOku().urunler || {}).includes("u2")], [[], true, true]);
    void rB;
    E.incelemeSil("urunler", "u2");   // şeritteki «Yeniden dene» inceleme kaydını kapatır (100 data-inceleme-yeniden) — elle onay
    E.tabloBaslangicTam("urunler", derin(stok));
    bas = istekler.length;
    const r1 = await E.tabloYaz("stok:items", "urunler", derin(stok.filter((u) => u.id !== "u2")));
    bekle("yoklama: boş cop_yaz 404 → DELETE GİTMEZ; kalıcı ret; ürün sunucuda ve incelemede",
      [yollar(bas), r1.ok, urun.has("u2"), Object.keys(E.incelemeOku().urunler || {}).includes("u2")], [["cop_yaz[]"], false, true, true]);
    process.exit(hata);
  }
  if (M14_YOK) {
    console.log("U7 — M14 kurulu değil: eski yola DÖNMEZ, durur (967)");
    const bas = istekler.length;
    const r = await copaAt(K("c7", "u7"));
    bekle("cop_yaz 404 → POST cop GİTMEZ; kalıcı ret (başarı yok); c7 incelemede; durum reddedildi",
      [yollar(bas), r.ok, ince().includes("c7"), (E.copKayitDurumu(K("c7", "u7")) || {}).durum], [["cop_yaz[c7]"], false, true, "reddedildi"]);
    const bas1 = istekler.length;
    const r1 = await copaAt(K("c9", "u7"));
    bekle("oturumun sonraki çöp yazması: hiç istek yok (işlev yok bilgisi), yine kalıcı ret", [yollar(bas1), r1.ok], [[], false]);
    E.tabloBaslangicTam("cop", [K("c8", "u8")]);
    const bas2 = istekler.length;
    const r2 = await E.tabloYaz("cop:data", "cop", []);
    bekle("silme: cop_sil 404 → DELETE cop GİTMEZ; kalıcı ret; c8 incelemede (sunucuda duruyor)", [yollar(bas2), r2.ok, ince().includes("c8")], [["cop_sil[c8]"], false, true]);
    E.tabloBaslangicTam("cop", [K("c10", "u8")]);
    const bas3 = istekler.length;
    const r3 = await E.tabloYaz("cop:data", "cop", []);
    bekle("oturumun sonraki silmesi: hiç istek yok, kalıcı ret", [yollar(bas3), r3.ok], [[], false]);
    console.log("U12 — M14 yok: kaynak silme de GİTMEZ (968)");
    const bas4 = istekler.length;
    const r4 = await E.tabloYaz("stok:items", "urunler", derin(stok.filter((u) => u.id !== "u7")));
    bekle("ürün silmesi: DELETE urunler GİTMEZ; başarı yok; u7 sunucuda; u7 incelemede (Silme gönderilmedi)",
      [yollar(bas4), r4.ok, urun.has("u7"), Object.keys(E.incelemeOku().urunler || {}).includes("u7"),
        /Silme gönderilmedi/.test(String(((E.incelemeOku().urunler || {}).u7 || {}).sebep || ""))], [["cop_yaz[]"], false, true, true, true]);   // 969: her silmede yoklama
    let h5 = null; const bas5 = istekler.length;
    try { await E.listeV2Gonder("koliler", { kayitlar: [], iptal: ["k1"] }); } catch (e) { h5 = e; }
    bekle("koli iptali: lst_yaz GİTMEZ (yalnız yoklama); kalıcı ret CP-YOK-KAYNAK", [yollar(bas5), !!(h5 && h5.kaliciRet), h5 && h5.kod], [["cop_yaz[]"], true, "CP-YOK-KAYNAK"]);
    let h6 = null; const bas6 = istekler.length;
    try { await E.uretimSilGonder({ id: "ur1", sebep: "ölçüm", stokIdler: [], cariIdler: [] }); } catch (e) { h6 = e; }
    bekle("üretim silme: uretim_sil GİTMEZ (yalnız yoklama); kalıcı ret CP-YOK-KAYNAK", [yollar(bas6), !!(h6 && h6.kaliciRet), h6 && h6.kod], [["cop_yaz[]"], true, "CP-YOK-KAYNAK"]);
    process.exit(hata);
  }

  console.log("U1 — niyet önce: çöp yazması silmeden sonra başlasa da silme bekler; aynı işlemde yayın");
  let bas = istekler.length;
  const bitir = typeof E.copNiyetIsaretle === "function" ? E.copNiyetIsaretle() : () => {};   // 077 copaAt eşzamanlı işaret
  stok = stok.filter((u) => u.id !== "u1");
  const silme = E.tabloYaz("stok:items", "urunler", derin(stok));
  await uyu(30);
  const c1 = copaAt(K("c1", "u1")).then((r) => { bitir(); return r; });
  const [rs, rc] = await Promise.all([silme, c1]);
  await uyu(30);   // silme sonrası tazeleme
  bekle("istek sırası: cop_yaz → yoklama (969: boş cop_yaz, her silmede) → DELETE urunler → cop_yaz (tazeleme); POST cop YOK", yollar(bas), ["cop_yaz[c1]", "cop_yaz[]", "DELETE urunler", "cop_yaz[c1]"]);
  bekle("silme + çöp sonucu başarı; sunucuda çöp kaydı c1 (silme işleminde yayınlandı)", [rs.ok, rc.ok, cop.has("c1"), urun.has("u1")], [true, true, true, false]);
  bekle("çöp bekleyen kayıt defteri kapandı", copDefter(), []);

  console.log("U2 — silme önce, çöp sonra");
  bas = istekler.length;
  stok = stok.filter((u) => u.id !== "u2");
  await E.tabloYaz("stok:items", "urunler", derin(stok));
  const r2 = await copaAt(K("c2", "u2"));
  bekle("cop_yaz yayinlandi; tek çöp isteği; defter boş (969: silmeden önce yoklama)", [yollar(bas), r2.ok, cop.has("c2"), copDefter()], [["cop_yaz[]", "DELETE urunler", "cop_yaz[c2]"], true, true, []]);

  console.log("U3 — yetkisiz kayıt (CP001) + aynı yazmadaki öteki kayıt");
  stok = stok.filter((u) => u.id !== "u3" && u.id !== "u4");
  await E.tabloYaz("stok:items", "urunler", derin(stok));
  yetkiYok.add("c3");
  copListe = [K("c3", "u3"), K("c4", "u4"), ...copListe];
  bas = istekler.length;
  const r3 = await E.tabloYaz("cop:data", "cop", derin(copListe));
  bekle("sonuç başarı DEĞİL (kalıcı ret); c3 incelemede; c4 yayınlandı, c3 yok", [r3.ok, !!r3.kaliciRet, ince(), cop.has("c4"), cop.has("c3")], [false, true, ["c3"], true, false]);
  bas = istekler.length;
  const r3b = await copaAt(K("c5", "u5"));
  const gonderilen = istekler.slice(bas).filter((x) => x.yol.startsWith("rpc/cop_yaz")).flatMap((x) => x.govde.p.kayitlar.map((k) => k.id));
  bekle("sonraki çöp yazması c3'ü yeniden GÖNDERMEZ", [gonderilen.includes("c3"), gonderilen.includes("c5")], [false, true]);
  bekle("c5: kaynak duruyor → bekliyor; çöp yok; defterde", [r3b.ok, cop.has("c5"), copDefter().includes("c5")], [true, false, true]);

  console.log("U4 — yanıt kaybı: sunucu işledi, yanıt koptu");
  stok = stok.filter((u) => u.id !== "u6");
  await E.tabloYaz("stok:items", "urunler", derin(stok));
  agKes = (x) => (x.yol.startsWith("rpc/cop_yaz") && x.govde.p.kayitlar.some((k) => k.id === "c6") ? "sonra" : null);
  const r4 = await copaAt(K("c6", "u6"));
  agKes = null;
  bekle("başarı denmez; sunucuda yayınlandı; defterde bekliyor", [r4.ok, cop.has("c6"), copDefter().includes("c6")], [false, true, true]);
  bas = istekler.length;
  const r4b = await E.tabloYaz("cop:data", "cop", derin(copListe));
  const c6Istek = istekler.slice(bas).filter((x) => x.yol.startsWith("rpc/cop_yaz")).flatMap((x) => x.govde.p.kayitlar.filter((k) => k.id === "c6"));
  bekle("yeniden gönderim aynı kimlik + aynı içerik → zaten; tek çöp kaydı; defterden çıktı",
    [r4b.ok, c6Istek.length, JSON.stringify(c6Istek[0]) === JSON.stringify(K("c6", "u6")), [...cop.keys()].filter((x) => x === "c6").length, copDefter().includes("c6")], [true, 1, true, 1, false]);

  console.log("U5 — kaynak silme reddedildi");
  bas = istekler.length;
  const bitir5 = typeof E.copNiyetIsaretle === "function" ? E.copNiyetIsaretle() : () => {};
  const c7 = copaAt(K("c7", "u7")).then((r) => { bitir5(); return r; });
  silmeReddi = (id) => id === "u7";
  stok = stok.filter((u) => u.id !== "u7");
  const [r5c, r5s] = await Promise.all([c7, E.tabloYaz("stok:items", "urunler", derin(stok))]);
  silmeReddi = null;
  bekle("silme reddi: ürün duruyor, çöp YAYINLANMADI, çöp kaydı defterde (gönderilmedi sayılır)", [r5s.ok, urun.has("u7"), cop.has("c7"), copDefter().includes("c7")], [false, true, false, true]);
  const y5 = yollar(bas);
  bekle("çöp niyeti (c7; bekleyen c5 de aynı pakette) silmeden önce gitti (969: ardından yoklama, sonra DELETE)", [/^cop_yaz\[.*c7/.test(y5[0] || ""), y5[1], y5[2]], [true, "cop_yaz[]", "DELETE urunler"]);

  console.log("U6 — güncellenen çöp kaydı gönderilmez");
  bas = istekler.length;
  copListe = copListe.map((k) => (k.id === "c2" ? { ...k, kullaniciAd: "Sunucudan gelen ad" } : k));
  await E.tabloYaz("cop:data", "cop", derin(copListe));
  const c2Gitti = istekler.slice(bas).some((x) => (x.yol.startsWith("rpc/cop_yaz") && x.govde.p.kayitlar.some((k) => k.id === "c2")) || /^cop\b/.test(x.yol));
  bekle("c2 için istek yok", c2Gitti, false);

  console.log("U8 — çöpten silme dar işlevle");
  bas = istekler.length;
  copListe = copListe.filter((k) => k.id !== "c2");
  const r8 = await E.tabloYaz("cop:data", "cop", derin(copListe));
  // Bekleyen niyetler (c7, c5) her çöp yazmasında yeniden gönderilir (U3/U5 davranışı); burada yalnız silme yolu ölçülür.
  bekle("istek cop_sil[c2]; DELETE cop YOK; sunucudan silindi; başarı",
    [yollar(bas).filter((x) => !x.startsWith("cop_yaz")), r8.ok, cop.has("c2")], [["cop_sil[c2]"], true, false]);

  console.log("U9 — sunucu çöp silmeyi reddeder (CS001)");
  copSilRed.add("c4");
  copListe = copListe.filter((k) => k.id !== "c4");
  const r9 = await E.tabloYaz("cop:data", "cop", derin(copListe));
  bekle("başarı DEĞİL (kalıcı ret); c4 incelemede; sunucuda duruyor", [r9.ok, !!r9.kaliciRet, ince().includes("c4"), cop.has("c4")], [false, true, true, true]);
  bekle("çöp kutusu durumu: reddedildi", (E.copKayitDurumu(K("c4", "u4")) || {}).durum, "reddedildi");
  // U9b (1.744.967, tarayıcı ölçümü CE2): reddedilen kalıcı silmede 077 kaydı çöp listesine GERİ KOYAR (kart "reddedildi" görünsün; yerel
  // kopya "esas" sayıldığında yenilemede de kaybolmasın). Geri koyma yazması sunucuya HİÇBİR istek göndermemeli (c4 sunucuda zaten var).
  { const bas9 = istekler.length; const once = cop.get("c4");
    copListe = [K("c4", "u4"), ...copListe];
    const r9b = await E.tabloYaz("cop:data", "cop", derin(copListe));
    // Bekleyen niyetler (c5, c7) her çöp yazmasında yeniden sorulur (U8 ile aynı) — ölçülen: c4'ü taşıyan istek yok.
    bekle("U9b geri koyma: c4'ü taşıyan istek yok; başarı; c4 hâlâ incelemede ve sunucuda aynı; durum reddedildi",
      [yollar(bas9).filter((x) => /c4\b/.test(x)), r9b.ok, ince().includes("c4"), JSON.stringify(cop.get("c4")) === JSON.stringify(once), (E.copKayitDurumu(K("c4", "u4")) || {}).durum],
      [[], true, true, true, "reddedildi"]); }

  console.log("U10 — bekleyen çöp kaydı yerelden çıkarılınca niyet iptal");
  bekle("c5 durumu önce: bekliyor (kaynak silinmedi)", [(E.copKayitDurumu(K("c5", "u5")) || {}).durum, niyet.has("c5")], ["bekliyor", true]);
  bas = istekler.length;
  copListe = copListe.filter((k) => k.id !== "c5");
  const r10 = await E.tabloYaz("cop:data", "cop", derin(copListe));
  bekle("istek cop_sil[c5]; sunucudaki niyet iptal; durum artık yok", [yollar(bas).filter((x) => x.startsWith("cop_sil")), r10.ok, niyet.has("c5"), E.copKayitDurumu(K("c5", "u5"))],
    [["cop_sil[c5]"], true, false, null]);

  console.log("U11 — kaynak silmesi reddedilen çöp kaydı tamamlanmış görünmez");
  bekle("c7 (ürün silmesi reddedildi): silme-reddedildi", (E.copKayitDurumu(K("c7", "u7")) || {}).durum, "silme-reddedildi");
  bekle("c6 (tamamlanmış silme): durum yok", E.copKayitDurumu(K("c6", "u6")), null);

  console.log("U14 — (969) M14 OTURUM ORTASINDA geri alındı: önceki «var» bilgisiyle kaynak silmesi gitmez");
  { m14Kaldirildi = true;
    const hedef = stok.find((u) => urun.has(u.id));
    E.tabloBaslangicTam("urunler", derin(stok));
    const bas14 = istekler.length;
    const r14 = await E.tabloYaz("stok:items", "urunler", derin(stok.filter((u) => u.id !== hedef.id)));
    const inc = (E.incelemeOku().urunler || {})[hedef.id] || {};
    bekle("yoklama 404 → DELETE GİTMEZ; kalıcı ret CP-YOK-KAYNAK; ürün sunucuda ve incelemede (968: önbellekteki «var» ile DELETE giderdi)",
      [yollar(bas14), r14.ok, urun.has(hedef.id), inc.kod], [["cop_yaz[]"], false, true, "CP-YOK-KAYNAK"]);
    m14Kaldirildi = false; }

  // U7 ayrı süreçte (oturum bayrağı sıfırdan).
  const { execFileSync } = require("child_process");
  let alt = "";
  try { alt = execFileSync(process.execPath, [__filename, "--m14yok"], { cwd: __dirname }).toString(); } catch (e) { alt = String(e.stdout || ""); hata = 1; }
  process.stdout.write(alt);
  if (/✗/.test(alt)) hata = 1;
  let alt2 = "";
  try { alt2 = execFileSync(process.execPath, [__filename, "--m14yok-ilk"], { cwd: __dirname }).toString(); } catch (e) { alt2 = String(e.stdout || ""); hata = 1; }
  process.stdout.write(alt2);
  if (/✗/.test(alt2)) hata = 1;
  console.log(hata ? "\nSONUÇ: HATA VAR" : "\nSONUÇ: hepsi geçti");
  process.exit(hata);
})().catch((e) => { console.log("ÇÖKTÜ:", e && e.stack); process.exit(2); });
