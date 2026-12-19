// BİRİM TESTİ — PARK FARKI (1.744.963; 025 `bekleyenTabanKaydet`, 049 `parkFarkiKur` / `parkFarkiUygula`, 090 açılış). YALNIZ YEREL.
// Kullanıcı (19 Aralık): "Park B'yi yalnız yerelde uygula ve hedefli testlerle ölç: gönderilmemiş değişiklikler kaybolmasın; sahiplik,
// proje ayrımı, aynı istekle yeniden gönderme ve sürüm denetimi korunsun. Alan farkını değiştirilmeden önceki güvenilir sunucu kopyasına göre
// hesapla; yoksa tahminle alan çıkarma, kaydı koruyup incelemeye al. Birden fazla düzenleme, açıkça boşaltılan alan, yeni kayıt, silme,
// yanıt kaybı, sayfa yenileme ve kullanıcı değişimini sına. Eski park kayıtlarına dokunma."
// Gerçek yazma yolu (040 supabaseTabloEsitle / 030 tabloYaz) + sahte sunucu (cariler: sürüm koşullu PATCH, POST, DELETE, satır okuma):
//   A  çevrimdışı düzenlemeler düşer → taban defteri: c1 iki düzenleme (taban DEĞİŞMEZ), c2 boşaltılan + kaldırılan alan, c9 yeni, c3 silme;
//      c1'in ilk denemesi sunucuda işlenir ama yanıtı kopar (yanıt kaybı).
//   B  sayfa yenileme: fark belleği buluttan yeniden kurulur; c1'e üçüncü düzenleme — taban hâlâ ilk sunucu hâli; c5'in tabanı yok (eski sürüm
//      defteri benzetimi) → "bilinmiyor".
//   C  kullanıcı değişimi (A → B): park yalnız defterdeki kayıtların farkını taşır; dokunulmamış c4'ün kişisel alanı parkta YOK; taban defteri
//      silinir; B oturumunda defter / bekleyen fark yok; eski biçim park (C kullanıcısı) bit bit aynı.
//   D  sahibi döner (B → A): fark bekleyen depoya geri konur; bulut okunduktan sonra güncel sunucu satırı + fark; c1 yeniden kurulan satır ilk
//      yerel hâlle AYNI; c5 tam satır + inceleme (gönderilmez).
//   E  gönderim: c1 AYNI yazım kimliği ve beklenen sürümle gider, sunucu kendi yanıtı kaybolmuş yazmamızı tanır; c2 başka cihaz değiştirdi →
//      çakışma → inceleme, sunucu değeri ezilmez; c9 POST; c3 DELETE; c5 için istek yok.
const bellek = {};
const depo = {};
global.window = global.window || {};
global.window.__supabaseYenidenDenemeMs = [0, 0, 0];
const ls = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
global.window.localStorage = new Proxy(ls, { ownKeys: () => Object.keys(bellek),
  getOwnPropertyDescriptor: (t, k) => (k in bellek ? { enumerable: true, configurable: true, value: bellek[k] } : Object.getOwnPropertyDescriptor(t, k)) });
global.window.storage = {
  get: async (k) => (k in depo ? { key: k, value: depo[k] } : null), set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; }, list: async () => ({ keys: Object.keys(depo) }),
};
global.localStorage = global.window.localStorage;

// ── Sahte sunucu (DB sütun adlarıyla satırlar) ─────────────────────────────────────────────
const sunucu = new Map();
const istekler = [];
let ag = "var";          // "yok" → her istek düşer
let kayipSonraKes = 0;   // sıradaki PATCH işlenir, yanıtı kopar, ağ kesilir (yanıt kaybı + çevrimdışı)
global.fetch = async (url, sec = {}) => {
  if (String(url).includes("/rpc/korumali_yaz")) return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({ code: "PGRST202" }), text: async () => '{"code":"PGRST202"}' };
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  if (ag === "yok") throw new TypeError("Failed to fetch");
  istekler.push({ yontem, yol, govde: sec.body ? JSON.parse(sec.body) : null });
  const yanit = (j, st = 200) => ({ ok: true, status: st, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
  if (!/^cariler\b/.test(yol)) return yanit([]);
  const idm = yol.match(/id=eq\.([^&]+)/);
  const id = idm ? idm[1].replace(/^"|"$/g, "") : null;
  if (yontem === "PATCH") {
    const sm = yol.match(/surum=eq\.(\d+)/);
    const s = sunucu.get(id);
    if (!s || (sm && String(s.surum) !== sm[1])) return yanit([]);
    const g = JSON.parse(sec.body);
    sunucu.set(id, { ...s, ...g, surum: s.surum + 1 });
    if (kayipSonraKes > 0) { kayipSonraKes--; ag = "yok"; throw new TypeError("Failed to fetch"); }
    return yanit([{ id, surum: s.surum + 1 }]);
  }
  if (yontem === "POST") {
    const g = JSON.parse(sec.body);
    (Array.isArray(g) ? g : [g]).forEach((r) => sunucu.set(r.id, { ...r, surum: 1 }));
    return yanit([], 201);
  }
  if (yontem === "DELETE") { if (id) sunucu.delete(id); const inm = yol.match(/id=in\.\(([^)]*)\)/); if (inm) inm[1].split(",").forEach((x) => sunucu.delete(x.replace(/"/g, ""))); return yanit([]); }
  // GET: id=eq ya da id=in
  const inm = yol.match(/id=in\.\(([^)]*)\)/);
  const idler = id ? [id] : inm ? inm[1].split(",").map((x) => x.replace(/"/g, "")) : [...sunucu.keys()];
  return yanit(idler.filter((x) => sunucu.has(x)).map((x) => ({ id: x, ...sunucu.get(x) })));
};

const E = require("./erp.cjs");
E.yazmaOturumuAyarla("acik");
const { supabaseTabloEsitle, tabloBaslangicTam, tabloBaslangicBekleyen, surumleriYukle, bekleyenKayitlariOku, yazimKayitlariOku,
  bekleyenTabanOku, bekleyenSahiplikUygula, parkFarkiUygula, parkFarkiVarMi, yereliBulutlaBirlestir, incelemeOku, kayitAlanFarki,
  kayitAlanFarkiniUygula, PARK_FARK_ICERIK } = E;

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const sirali = (v) => (Array.isArray(v) ? v.map(sirali) : v && typeof v === "object" ? Object.keys(v).sort().reduce((o, k) => { o[k] = sirali(v[k]); return o; }, {}) : v);
const ayni = (a, b) => JSON.stringify(sirali(a)) === JSON.stringify(sirali(b));
const derin = (x) => JSON.parse(JSON.stringify(x));
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const etiketYaz = (kullanici) => { bellek[`bekleyen:sahip@${FIRMA}`] = JSON.stringify({ firma: FIRMA, kullanici, zaman: "t" }); };
const parkKayitlari = () => Object.keys(bellek).filter((k) => k.startsWith("bekleyen:park@"));

// Uygulama satırları (sunucunun okuma sonucuyla aynı biçim) ↔ sunucu satırı.
const cari = (id, ek = {}) => ({ id, unvan: `Cari ${id}`, tip: "Müşteri", paraBirimi: "TRY", hareketler: [], bagliProsesler: [], pasif: false, ...ek });
const bulutUyg = new Map();
const sunucuyaKoy = (c, surum) => { bulutUyg.set(c.id, derin(c)); sunucu.set(c.id, { surum, unvan: c.unvan, telefon: c.telefon || null, ek: {} }); };
const bulutListe = () => [...bulutUyg.values()].map(derin);
const bulutSurumleri = () => [...sunucu.entries()].map(([id, s]) => ({ id, surum: s.surum }));

(async () => {
  const C1 = cari("c1", { telefon: "0500 111 11 11", adres: "Eski adres 1" });
  const C2 = cari("c2", { vergiNo: "1234567890", notlar: "kaldırılacak not" });
  const C3 = cari("c3");
  const C4 = cari("c4", { telefon: "0555 444 44 44", adres: "Dokunulmayan kişisel adres", tckn: "11111111111" });
  const C5 = cari("c5", { telefon: "0500 555 55 55" });
  [[C1, 5], [C2, 3], [C3, 7], [C4, 2], [C5, 4]].forEach(([c, s]) => sunucuyaKoy(c, s));
  tabloBaslangicTam("cariler", bulutListe());
  surumleriYukle("cariler", bulutSurumleri());
  etiketYaz("kullaniciA");
  // Eski biçim park (başka kullanıcı C, sürüm 2, tam tablo) — hiçbir adımda değişmemeli.
  const ESKI_PARK = `bekleyen:park@${FIRMA}/kullaniciC#111`;
  bellek[ESKI_PARK] = JSON.stringify({ surum: 2, zaman: "2026-12-01T00:00:00.000Z", defter: { "bekleyen:kayitlar": '{"cariler":{"ana":{"c4":"yaz"},"cocuk":{}}}' }, icerik: ["cari:data"] });
  depo["cari:data@park:kullaniciC#111"] = JSON.stringify(bulutListe());
  const eskiParkOnce = [bellek[ESKI_PARK], depo["cari:data@park:kullaniciC#111"]];

  console.log("A — çevrimdışı düzenlemeler, taban defteri");
  // c1 ilk düzenleme: PATCH sunucuda işlenir, yanıt kopar, ağ kesilir (yeniden denemeler düşer) → bekleyen.
  let durum = bulutListe();
  const c1a = { ...C1, telefon: "0500 999 99 99" };
  durum = durum.map((c) => (c.id === "c1" ? c1a : c));
  kayipSonraKes = 1;
  let dustu = false;
  try { await supabaseTabloEsitle("cariler", durum); } catch (e) { dustu = true; }
  const yz1 = ((yazimKayitlariOku().cariler || {}).c1 || {}).yz;
  bekle("c1 ilk deneme: sunucuda işlendi (sürüm 6), yanıt koptu → yazma düştü, defterde 'yaz', yazım kimliği saklı",
    [dustu, sunucu.get("c1").surum, (bekleyenKayitlariOku().cariler || {}).ana.c1, /^yz-/.test(yz1 || "")], [true, 6, "yaz", true]);
  // c1 ikinci düzenleme + c2 boşaltma / kaldırma + c9 yeni + c3 silme (çevrimdışı).
  const c1b = { ...c1a, adres: "Yeni adres 1" };
  const c2b = { ...C2, vergiNo: "" }; delete c2b.notlar;
  const C9 = cari("c9", { telefon: "0500 909 09 09" });
  durum = durum.filter((c) => c.id !== "c3").map((c) => (c.id === "c1" ? c1b : c.id === "c2" ? c2b : c));
  durum.push(C9);
  try { await supabaseTabloEsitle("cariler", durum); } catch (e) { /* düşer */ }
  let tb = bekleyenTabanOku().cariler || {};
  bekle("taban: c1 ilk sunucu hâli (sürüm 5) — ikinci düzenlemede DEĞİŞMEDİ", [tb.c1 && tb.c1.b, tb.c1 && ayni(tb.c1.s, C1)], [5, true]);
  bekle("taban: c2 sürüm 3 sunucu hâli; c9 yeni; c3 (silme) tabanda yok", [tb.c2 && tb.c2.b, tb.c2 && ayni(tb.c2.s, C2), tb.c9, "c3" in tb], [3, true, { yeni: 1 }, false]);
  bekle("defter: c1 / c2 / c9 yaz, c3 sil", (({ c1, c2, c9, c3 }) => ({ c1, c2, c9, c3 }))(bekleyenKayitlariOku().cariler.ana), { c1: "yaz", c2: "yaz", c9: "yaz", c3: "sil" });
  const f2 = kayitAlanFarki(tb.c2.s, c2b);
  bekle("saf fark: açıkça boşaltılan alan 'alanlar'da \"\" ile, kaldırılan alan 'silinen'de; önceki değerler çakışma bilgisi",
    [f2.alanlar, f2.silinen, f2.onceki], [{ vergiNo: "" }, ["notlar"], { vergiNo: "1234567890", notlar: "kaldırılacak not" }]);
  bekle("saf fark uygulanınca yerel hâl birebir", ayni(kayitAlanFarkiniUygula(tb.c2.s, f2), c2b), true);

  console.log("B — sayfa yenileme (fark belleği ölür, buluttan yeniden kurulur)");
  // c5 çevrimdışı düzenlenir, sonra taban girdisi eski sürüm defteri gibi YOK edilir (bu sürümden önce düşmüş yazma benzetimi).
  const c5b = { ...C5, telefon: "0500 000 00 05" };
  durum = durum.map((c) => (c.id === "c5" ? c5b : c));
  try { await supabaseTabloEsitle("cariler", durum); } catch (e) { /* düşer */ }
  const t0 = bekleyenTabanOku(); delete t0.cariler.c5; bellek["bekleyen:taban"] = JSON.stringify(t0);
  // Yenileme: bulut (sunucu c1 = ilk denememiz işlenmiş hâli) + defter → taban; sürümler + beklenen geri.
  bulutUyg.set("c1", derin(c1a));
  const bulutYenileme = bulutListe();
  durum = yereliBulutlaBirlestir(durum, bulutYenileme, "cariler");
  tabloBaslangicBekleyen("cariler", bulutYenileme, durum);
  surumleriYukle("cariler", bulutSurumleri());
  const c1c = { ...c1b, unvan: "Cari c1 (yeni ünvan)" };
  durum = durum.map((c) => (c.id === "c1" ? c1c : c.id === "c5" ? { ...c5b, adres: "c5 yeni adres" } : c));
  const c5c = durum.find((c) => c.id === "c5");
  try { await supabaseTabloEsitle("cariler", durum); } catch (e) { /* düşer */ }
  tb = bekleyenTabanOku().cariler || {};
  bekle("yenileme sonrası üçüncü düzenleme: c1 tabanı hâlâ İLK sunucu hâli (sürüm 5)", [tb.c1.b, ayni(tb.c1.s, C1)], [5, true]);
  bekle("tabanı olmayan c5 → 'bilinmiyor' (tahmin yok)", tb.c5, { bilinmiyor: 1 });
  bekle("yazım kimliği yenilemede korundu (c1 aynı kimlik, beklenen 5)", [yazimKayitlariOku().cariler.c1.yz === yz1, yazimKayitlariOku().cariler.c1.beklenen], [true, 5]);
  // Canlı yerel kopya (cihaz deposu) — park bunu okur.
  depo["cari:data"] = JSON.stringify(durum);
  bellek["bekleyen:yazma"] = JSON.stringify({ "cari:data": { tablo: "cariler", zaman: "t" } });

  console.log("C — kullanıcı değişimi (A → B)");
  const rB = await bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciB" });
  const parkA = parkKayitlari().find((k) => k.includes("/kullaniciA#"));
  const pkA = parkA ? JSON.parse(bellek[parkA]) : null;
  const damga = parkA ? parkA.slice(parkA.lastIndexOf("#") + 1) : "";
  const icerikA = depo[`cari:data@park:kullaniciA#${damga}`] ? JSON.parse(depo[`cari:data@park:kullaniciA#${damga}`]) : null;
  bekle("A adına park (sürüm 3, cari:data fark biçiminde)", [rB.parklanan, pkA && pkA.surum, pkA && pkA.fark], ["kullaniciA", 3, ["cari:data"]]);
  bekle("park içeriği yalnız defterdeki kayıtlar (c1, c2, c3, c5, c9) — tablo kopyası değil", icerikA && Object.keys(icerikA.kayitlar).sort(), ["c1", "c2", "c3", "c5", "c9"]);
  const k = (icerikA && icerikA.kayitlar) || {};
  bekle("c1: fark (telefon, adres, ünvan) + beklenen 5 + önceki değerler", [k.c1.t, Object.keys(k.c1.alanlar).sort(), k.c1.b, k.c1.onceki.telefon, "hareketler" in k.c1.alanlar],
    ["fark", ["adres", "telefon", "unvan"], 5, "0500 111 11 11", false]);
  bekle("c2: boşaltılan + kaldırılan alan", [k.c2.t, k.c2.alanlar, k.c2.silinen], ["fark", { vergiNo: "" }, ["notlar"]]);
  bekle("c9 yeni (tam satır), c3 silme (içerik yok), c5 tabansız (tam satır)", [k.c9.t, !!k.c9.satir, k.c3, k.c5.t], ["yeni", true, { t: "sil" }, "tam"]);
  const parkMetni = JSON.stringify(icerikA);
  bekle("dokunulmamış c4'ün kişisel alanları parkta YOK", [parkMetni.includes("0555 444 44 44"), parkMetni.includes("Dokunulmayan"), parkMetni.includes("11111111111")], [false, false, false]);
  bekle("canlı defter, canlı cari kopyası ve sunucu tabanı defteri temizlendi (B'ye kalmadı)",
    [bellek["bekleyen:kayitlar"] || null, depo["cari:data"] || null, bellek["bekleyen:taban"] || null], [null, null, null]);
  bekle("B oturumunda bekleyen fark yok, kayıt defteri boş", [await parkFarkiVarMi("cariler"), Object.keys(bekleyenKayitlariOku())], [false, []]);
  bekle("eski biçim park (C) bit bit aynı", [bellek[ESKI_PARK], depo["cari:data@park:kullaniciC#111"]], eskiParkOnce);

  console.log("D — sahibi döner (B → A), bulut okunduktan sonra yeniden kurma");
  // Arada başka cihaz c2'yi değiştirdi (sürüm 4, başka yazım kimliği).
  const c2Baska = { ...C2, unvan: "Cari c2 (başka cihaz)" };
  bulutUyg.set("c2", derin(c2Baska));
  sunucu.set("c2", { ...sunucu.get("c2"), unvan: c2Baska.unvan, surum: 4, ek: { __yz: "yz-baska-cihaz" } });
  const rA = await bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciA" });
  bekle("A'nın parkı geri kondu; fark bekleyen depoda, canlı cari kopyası YAZILMADI (sunucu satırı henüz yok)",
    [rA.geriKonan, await parkFarkiVarMi("cariler"), depo["cari:data"] || null, parkKayitlari().filter((x) => x.includes("/kullaniciA#")).length], [true, true, null, 0]);
  bekle("defter ve yazım kaydı geri geldi (c1 aynı kimlik)", [bekleyenKayitlariOku().cariler.ana.c1, yazimKayitlariOku().cariler.c1.yz === yz1], ["yaz", true]);
  // 090 benzetimi: bulut okunur → sürümler (beklenenler geri konur) → park farkı → yerel kazanır → taban.
  const bulutAcilis = bulutListe();
  surumleriYukle("cariler", bulutSurumleri());
  const pf = await parkFarkiUygula("cari:data", "cariler", null, bulutAcilis);
  const yeniden = (id) => pf.liste.find((c) => c.id === id);
  bekle("c1 yeniden kurulan satır = A'nın son yerel hâli (alan alan)", ayni(yeniden("c1"), c1c), true);
  bekle("c2 = güncel sunucu satırı + A'nın farkı (başkasının ünvanı görünür; gönderim sürüm denetiminden geçecek)",
    [yeniden("c2").unvan, yeniden("c2").vergiNo, "notlar" in yeniden("c2")], ["Cari c2 (başka cihaz)", "", false]);
  bekle("c9 yeni satır, c5 tam satır (yerel hâl), c3 listede (sunucuda hâlâ var; silmeyi defter yürütür)",
    [ayni(yeniden("c9"), C9), ayni(yeniden("c5"), c5c), !!yeniden("c3")], [true, true, true]);
  const inc = incelemeOku().cariler || {};
  bekle("c5 incelemede (PARK_TABAN_YOK), tam satır yedekli", [inc.c5 && inc.c5.kod, inc.c5 && ayni(inc.c5.kayit, c5c)], ["PARK_TABAN_YOK", true]);
  bekle("bekleyen fark silindi, canlı kopya yazıldı, taban defteri yeniden kuruldu (c1: sunucu sürümü 6 ≠ beklenen 5 → bilinmiyor; c9 yeni)",
    [await parkFarkiVarMi("cariler"), !!depo["cari:data"], (bekleyenTabanOku().cariler || {}).c1, (bekleyenTabanOku().cariler || {}).c9], [false, true, { bilinmiyor: 1 }, { yeni: 1 }]);
  durum = yereliBulutlaBirlestir(pf.liste, bulutAcilis, "cariler");
  tabloBaslangicBekleyen("cariler", bulutAcilis, durum);

  console.log("E — gönderim (aynı yazım kimliği, beklenen sürüm)");
  ag = "var"; istekler.length = 0;
  let hataMetni = null;
  try { await E.tabloYaz("cari:data", "cariler", durum); } catch (e) { hataMetni = e.message; }
  // tabloYaz kalıcı rette (gerçek çakışma) aynı tabloyu bir kez daha dener; o yüzden ikinci tur da sayılır.
  const patch = (id) => istekler.filter((r) => r.yontem === "PATCH" && r.yol.includes(`id=eq.${id}`));
  const c1p = patch("c1")[0];
  bekle("c1 PATCH beklenen sürümle (surum=eq.5) ve AYNI yazım kimliğiyle gitti", [!!c1p && /surum=eq\.5/.test(c1p.yol), c1p && c1p.govde.ek && c1p.govde.ek.__yz === yz1], [true, true]);
  // 0 satır → sunucu satırı okunur: sürüm 6 = beklenen + 1 ve yazım kimliği bizim → kendi (yanıtı kaybolmuş) yazmamız; öz farklı (sonraki
  // düzenlemeler) → 040 kuralı: ana satır yeni sürüm koşuluyla (surum=eq.6) bir kez daha yazılır. Başkasının yazması sayılmaz, çakışma yok.
  // tabloYaz: c2'nin kalıcı reddinden (gerçek çakışma) sonra aynı tablo bir kez daha gönderilir (030 / 040 mevcut davranışı — zarf hata
  // verdiği için fark belleği geri alınmıştı); c1 o turda bilinen sürümle (eq.7) AYNI içerikle yazılır. Park farkından bağımsız.
  const c1ler = patch("c1");
  const surumKosulu = c1ler.map((r) => (r.yol.match(/surum=eq\.(\d+)/) || [])[1]);
  const icerik = (r) => { const g = JSON.parse(JSON.stringify(r.govde)); delete g.surum; if (g.ek) delete g.ek.__yz; return JSON.stringify(g); };
  bekle("c1: eq.5 (0 satır → kendi yazmamız tanındı) → eq.6 sonraki düzenlemeler → eq.7 yeniden deneme turunda aynı içerik; inceleme yok",
    [surumKosulu, c1ler.length === 3 && icerik(c1ler[1]) === icerik(c1ler[2]), !!(incelemeOku().cariler || {}).c1], [["5", "6", "7"], true, false]);
  bekle("sunucu c1 = A'nın son hâli (ünvan, telefon, adres)",
    [sunucu.get("c1").unvan, sunucu.get("c1").telefon, sunucu.get("c1").adres], ["Cari c1 (yeni ünvan)", "0500 999 99 99", "Yeni adres 1"]);
  bekle("c2: başka cihazın değişikliği EZİLMEDİ (sürüm 4, başka ünvan), c2 incelemede",
    [sunucu.get("c2").surum, sunucu.get("c2").unvan, !!(incelemeOku().cariler || {}).c2], [4, "Cari c2 (başka cihaz)", true]);
  bekle("c9 sunucuya eklendi, c3 silindi, c5 için istek YOK (inceleme)",
    [sunucu.has("c9"), sunucu.has("c3"), istekler.some((r) => r.yol.includes("c5") && r.yontem !== "GET")], [true, false, false]);
  console.log(`    (bilgi) tabloYaz sonucu: ${hataMetni ? `hata — ${hataMetni.slice(0, 140)}` : "hatasız"}`);
  bekle("eski biçim park (C) sonunda da bit bit aynı", [bellek[ESKI_PARK], depo["cari:data@park:kullaniciC#111"]], eskiParkOnce);

  console.log("F) Ürünler: yerel kopya görselsiz (062), taban görselli — fark sunucu görselini EZMEMELİ");
  {
    const tabanSatir = { id: "u1", ad: "Ürün 1", kapakResmi: "data:image/png;base64,AAAA", renkResimleri: { Kırmızı: "data:image/png;base64,BBBB" }, notlar: "eski" };
    const yerelSatir = { id: "u1", ad: "Ürün 1 (yeni ad)", kapakResmi: "", renkResimleri: {} };   // notlar açıkça kaldırıldı
    const k = E.parkFarkiKur("urunler", { ana: { u1: "yaz" } }, [yerelSatir], { u1: { b: 3, s: tabanSatir } });
    const g = k && k.u1;
    bekle("ürün farkı: yalnız ad değişti + notlar silindi; görsel alanı ne değer ne silinen ne önceki olarak taşınmadı",
      [g && g.t, g && Object.keys(g.alanlar), g && g.silinen, g && Object.keys(g.onceki).sort(), JSON.stringify(g).includes("base64")],
      ["fark", ["ad"], ["notlar"], ["ad", "notlar"], false]);
    const sunucuSatir = { ...tabanSatir, surum: 3 };
    const sonuc = E.kayitAlanFarkiniUygula(sunucuSatir, g);
    bekle("ürün farkı sunucu satırına uygulanınca görseller sunucudaki gibi kaldı",
      [sonuc.ad, sonuc.kapakResmi, sonuc.renkResimleri.Kırmızı, "notlar" in sonuc], ["Ürün 1 (yeni ad)", tabanSatir.kapakResmi, tabanSatir.renkResimleri.Kırmızı, false]);
  }
  process.exitCode = hata;
  console.log(hata ? "BAŞARISIZ" : "tamam");
})().catch((e) => { console.log(e); process.exitCode = 1; });
