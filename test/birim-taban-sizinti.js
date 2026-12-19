// BİRİM TESTİ — TABAN DEPOSU KİŞİSEL BİLGİ (1.744.964; 963'te eklenen `bekleyen:taban` / `bekleyen:parkFark`). YALNIZ YEREL.
// Kullanıcı (19 Aralık): "Yeni sunucu tabanı deposunun da kullanıcı/proje değişiminde kişisel bilgi bırakıp bırakmadığını kontrol et."
// `bekleyen:taban` düşen yazmanın sunucu satırını TAM tutar (alan farkı için; 025) — canlı sahibin kendi cihaz verisidir. Ölçülen: sahibi
// değişince ya da proje değişince bu tam satır (değişmemiş kişisel alanlarıyla) cihazda başka kullanıcıya / projeye kalıyor mu.
//   T1 sahibi A, çevrimdışı c1 ünvan düzenlemesi düşer → taban c1'in tam sunucu satırı (telefon, adres) — canlı sahip, beklenen.
//   T2 gerçek BAŞKA projeye geçiş: bekleyen varken engellenir (032); taban yerinde, saklama kutusu açılmaz.
//   T3 kullanıcı değişimi A → B: taban silinir; tüm yerel depoda (localStorage + cihaz deposu) c1'in değişmemiş telefon / adresi ve hiç
//      dokunulmamış c2'nin kimlik no'su YOK; park farkı yalnız değişen alanı (unvan) taşır.
//   T4 A döner, gönderim başarılı → taban boşalır; sonra başka projeye geçiş serbest ve saklama kutusunda kişisel değer YOK.
//   T5 demo geçişi bekleyenle serbest (032 v1.645.3): taban ana projenin saklama kutusuna taşınır (aynı cihaz, aynı kullanıcının gönderilmemiş
//      demeti; ana projeye dönüşte geri gelir) — gözlem olarak ölçülür.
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

const sunucu = new Map();
let ag = "yok";
const yanit = (j, st = 200) => ({ ok: st < 300, status: st, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, sec = {}) => {
  if (String(url).includes("/rpc/korumali_yaz")) return yanit({ code: "PGRST202" }, 404);
  if (ag === "yok") throw new TypeError("Failed to fetch");
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  if (!/^cariler\b/.test(yol)) return yanit([]);
  const id = ((yol.match(/id=eq\.([^&]+)/) || [])[1] || "").replace(/^"|"$/g, "");
  if (yontem === "PATCH") {
    const sm = yol.match(/surum=eq\.(\d+)/); const s = sunucu.get(id);
    if (!s || (sm && String(s.surum) !== sm[1])) return yanit([]);
    sunucu.set(id, { ...s, ...JSON.parse(sec.body), surum: s.surum + 1 });
    return yanit([{ id, surum: s.surum + 1 }]);
  }
  const idler = id ? [id] : [...sunucu.keys()];
  return yanit(idler.filter((x) => sunucu.has(x)).map((x) => ({ id: x, ...sunucu.get(x) })));
};

const E = require("./erp.cjs");
console.error = () => {}; console.warn = () => {};
E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const derin = (x) => JSON.parse(JSON.stringify(x));
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const etiketYaz = (kullanici) => { bellek[`bekleyen:sahip@${FIRMA}`] = JSON.stringify({ firma: FIRMA, kullanici, zaman: "t" }); };
// Kişisel değerler (fikstür): c1'in DEĞİŞMEYEN telefonu / adresi, hiç dokunulmayan c2'nin kimlik no'su.
const KISISEL = ["0500 111 11 11", "Kişisel adres c1", "11111111111"];
const tara = () => [...Object.entries(bellek).map(([k, v]) => [`ls ${k}`, v]), ...Object.entries(depo).map(([k, v]) => [`depo ${k}`, v])]
  .filter(([, v]) => KISISEL.some((d) => String(v).includes(d))).map(([k]) => k).sort();
const lsAdaptor = { getItem: (a) => (a in bellek ? bellek[a] : null), setItem: (a, d) => { bellek[a] = String(d); }, removeItem: (a) => { delete bellek[a]; } };
const BASKA = { kod: "Baska", url: "https://abcdefghij12.supabase.co", anahtar: "sb_publishable_ABCDEFGHIJ_123" };
const ANA = { kod: "nds", url: `https://${FIRMA}.supabase.co`, anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2" };

(async () => {
  const cari = (id, ek) => ({ id, unvan: `Cari ${id}`, tip: "Müşteri", paraBirimi: "TRY", hareketler: [], bagliProsesler: [], pasif: false, ...ek });
  const C1 = cari("c1", { telefon: "0500 111 11 11", adres: "Kişisel adres c1" });
  const C2 = cari("c2", { tckn: "11111111111" });
  sunucu.set("c1", { surum: 5, unvan: C1.unvan, telefon: C1.telefon, ek: {} });
  sunucu.set("c2", { surum: 2, unvan: C2.unvan, ek: {} });
  E.tabloBaslangicTam("cariler", derin([C1, C2]));
  E.surumleriYukle("cariler", [{ id: "c1", surum: 5 }, { id: "c2", surum: 2 }]);
  etiketYaz("kullaniciA");
  bellek["firma:secim"] = JSON.stringify({ kod: "nds", url: ANA.url, anahtar: ANA.anahtar });

  console.log("T1 — çevrimdışı düzenleme, taban");
  const durum = [{ ...C1, unvan: "Cari c1 (yeni)" }, C2];
  depo["cari:data"] = JSON.stringify(durum);   // canlı cihaz kopyası (tabloYaz'ın yerel yazması benzetimi)
  try { await E.supabaseTabloEsitle("cariler", durum); } catch (e) { /* düşer */ }
  const tb = (E.bekleyenTabanOku().cariler || {}).c1 || {};
  bekle("taban c1: tam sunucu satırı (telefon dahil) — canlı sahibin cihazında, beklenen", [tb.b, tb.s && tb.s.telefon], [5, "0500 111 11 11"]);

  console.log("T2 — başka projeye geçiş (bekleyen varken)");
  let engel = null;
  try { E.firmaSeciminiDegistir(BASKA, lsAdaptor, JSON.parse(bellek["firma:secim"])); } catch (e) { engel = e.message; }
  bekle("engellendi; taban yerinde; saklama kutusu açılmadı", [/gönderilmemiş/.test(engel || ""), !!bellek["bekleyen:taban"], Object.keys(bellek).filter((k) => k.startsWith("firma:sakli")).length],
    [true, true, 0]);

  console.log("T3 — kullanıcı değişimi A → B");
  const rB = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciB" });
  const pf = Object.entries(depo).filter(([k]) => /@park:/.test(k)).map(([, v]) => JSON.parse(v));
  // Park farkı biçimi (049 `parkFarkiKur`): { __parkFark, tablo, kayitlar: { id: { t: "fark", alanlar, silinen, onceki } } } — alan adları toplanır.
  const alanTopla = (o) => (!o || typeof o !== "object" ? [] : Object.entries(o).flatMap(([k, v]) => (k === "alanlar" && v && typeof v === "object" ? Object.keys(v) : alanTopla(v))));
  const parkAlanlari = pf.flatMap(alanTopla);
  bekle("park edildi; bekleyen:taban SİLİNDİ", [!!rB.parklanan, "bekleyen:taban" in bellek], [true, false]);
  bekle("tüm yerel depoda kişisel değer (c1 telefon / adres, c2 kimlik no) YOK", tara(), []);
  bekle("park farkı yalnız değişen alanı taşıyor (unvan)", [...new Set(parkAlanlari)], ["unvan"]);

  console.log("T4 — A döner, gönderim başarılı, sonra proje değişimi");
  const rA = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciA" });
  bekle("A: park geri konuldu", !!rA.geriKonan, true);
  // Açılış benzetimi: park farkı güncel sunucu satırına uygulanır (090), ardından gönderim.
  const bulut = [C1, C2].map(derin);
  const pfu = await E.parkFarkiUygula("cari:data", "cariler", null, bulut);
  const acilan = (pfu && pfu.liste) || bulut;
  E.tabloBaslangicBekleyen("cariler", bulut, acilan);
  E.surumleriYukle("cariler", [{ id: "c1", surum: 5 }, { id: "c2", surum: 2 }]);
  ag = "var";
  let r; try { r = await E.supabaseTabloEsitle("cariler", acilan); } catch (e) { r = e.message; }
  const tabanSonra = E.bekleyenTabanOku();
  bekle("gönderim: sunucuda c1 ünvanı yeni; taban defterinde cariler girdisi yok", [sunucu.get("c1").unvan, !!(tabanSonra.cariler && Object.keys(tabanSonra.cariler).length)], ["Cari c1 (yeni)", false]);
  // Gönderim sonrası tablo düzeyindeki bekleyen işaret (030 defteri) bu testte tabloYaz'dan geçmediği için yazılmadı; kayıt defteri boş olmalı.
  const yazmaDefteri = E.bekleyenYazmalariOku();
  let gecis = null;
  try { gecis = E.firmaSeciminiDegistir(BASKA, lsAdaptor, JSON.parse(bellek["firma:secim"])); } catch (e) { gecis = `engel: ${e.message.slice(0, 60)} (yazma ${Object.keys(yazmaDefteri).length}, kayıt ${Object.keys(E.bekleyenKayitlariOku()).length})`; }
  const kutu = bellek[`firma:sakli:${FIRMA}`] || "";
  bekle("başka projeye geçiş serbest; ana projenin saklama kutusunda kişisel değer YOK", [gecis, KISISEL.filter((d) => kutu.includes(d))], [true, []]);
  // Ana projeye geri (kutu geri açılır).
  delete bellek["firma:secim"];
  E.firmaSeciminiDegistir(ANA, lsAdaptor, null);

  console.log("T5 — demo geçişi bekleyenle (gözlem)");
  ag = "yok";
  E.tabloBaslangicTam("cariler", derin([{ ...C1, unvan: "Cari c1 (yeni)" }, C2]));
  E.surumleriYukle("cariler", [{ id: "c1", surum: 6 }, { id: "c2", surum: 2 }]);
  try { await E.supabaseTabloEsitle("cariler", [{ ...C1, unvan: "Cari c1 (üçüncü)" }, C2]); } catch (e) { /* düşer */ }
  bekle("taban yeniden dolu (c1 tam satırı)", !!((E.bekleyenTabanOku().cariler || {}).c1), true);
  bellek["firma:secim"] = JSON.stringify({ kod: "nds", url: ANA.url, anahtar: ANA.anahtar });
  E.firmaSeciminiDegistir({ kod: "demo", demo: true }, lsAdaptor, JSON.parse(bellek["firma:secim"]));
  const kutu2 = JSON.parse(bellek[`firma:sakli:${FIRMA}`] || "{}");
  bekle("demo: taban ortada YOK, ana projenin saklama kutusunda (aynı cihaz, dönüşte geri gelir — 032 tasarımı)",
    ["bekleyen:taban" in bellek, KISISEL.filter((d) => String(kutu2["bekleyen:taban"] || "").includes(d))], [false, ["0500 111 11 11", "Kişisel adres c1"]]);

  process.exitCode = hata;
  console.log(hata ? "BAŞARISIZ" : "tamam");
})().catch((e) => { console.log(e); process.exitCode = 1; });
