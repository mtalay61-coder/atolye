// BİRİM TESTİ — TANIM ÇIKARMA KAPISI (1.744.968 düzeltmesi, 030 `tanimSurumlu` + 040 `copKaynakSilmeKapisi`). YALNIZ YEREL.
// Kullanıcı (19 Aralık, M14 4. tur sonrası): "968'in tanım silme kapısını kapat: güvenilir başlangıç kopyası yoksa öğe silinmediğini varsayma.
// M14 yokken veya durumu belirsizken tanım çıkarma gönderilmesin. İlk yükleme, yenileme ve ağ hatasını hedefli test et."
// İlk 968 kapısı bu cihazın TABANINA bakıyordu; taban yoksa "çıkarma yok" sayıyordu. Düzeltilmiş kapı, sürüm koşullu PATCH'ten hemen önce
// sunucunun az önce okunan satırını gönderilecek hâlle karşılaştırır. Değişmez (her senaryoda denetlenir): M14 yok / belirsizken gönderilen
// hiçbir tanım yazması sunucudaki bir liste öğesini çıkarmaz.
//   T1 ilk yükleme (bellekte de cihazda da taban yok), çöp işlevi yoklaması AĞDA düşer → çıkaran PATCH yok; 969: inceleme (968'de geçici).
//   T2 ilk yükleme, M14 yok (yoklama 404) → çıkaran PATCH yok; kalıcı ret CP-YOK-KAYNAK (inceleme).
//   T3 yenileme (bellekteki taban yok; cihazda saklı bekleyen taban var — `tanimlar:bekleyen-taban`) → çıkaran PATCH yok, istek yok.
//   T4 çıkarmasız değişiklik (yeni renk) M14 yokken → gider (kapı yalnız çıkarmayı durdurur).
//   T6 (ayrı süreç) M14 var, yoklama ağda düşer → gitmez; 969: inceleme CP-BILINMIYOR-KAYNAK (kendiliğinden yeniden gönderilmez).
//   T7 (969) bağlantı gelince kullanıcı BAŞKA tanım değişikliği yapar → incelemedeki çıkarma onunla GİTMEZ (ölçüldü: 969 öncesi gidiyordu).
//   T5 şeritteki «Yeniden dene» (elle onay) → yoklama 200, çıkarma gider.
// Ters denetim: ilk 968 kapısı (taban tabanlı) T1/T2'de çıkaran PATCH gönderir.
// Ana süreç iki kipi ayrı süreçlerde koşar (çöp işlevinin varlık bilgisi oturum boyunca tutulur).
if (!process.argv.some((a) => a.startsWith("--mod="))) {
  const { execFileSync } = require("child_process");
  let h = 0;
  for (const m of ["yok", "var"]) {
    let out = "";
    try { out = execFileSync(process.execPath, [__filename, `--mod=${m}`], { cwd: __dirname }).toString(); } catch (e) { out = String(e.stdout || ""); h = 1; }
    process.stdout.write(out);
    if (/✗|ÇÖKTÜ/.test(out)) h = 1;
  }
  console.log(h ? "\nSONUÇ: HATA VAR" : "\nSONUÇ: hepsi geçti");
  process.exit(h);
}
const MOD = process.argv.find((a) => a.startsWith("--mod=")).slice(6);
const bellek = {};
global.window = global.window || {};
global.window.localStorage = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window.__supabaseYenidenDenemeMs = [1, 1, 1];
const istekler = [];
let bulut = null;        // sunucudaki tanımlar.veri
let surum = 1;
let copAg = false;       // cop_yaz yoklaması ağda düşer
const yan = (j, st = 200) => ({ ok: st < 300, status: st, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, sec = {}) => {
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  const govde = sec.body ? JSON.parse(sec.body) : null;
  if (yol.startsWith("rpc/korumali_yaz")) return yan({ code: "PGRST202", message: "Could not find the function public.korumali_yaz" }, 404);
  if (yol.startsWith("rpc/cop_yaz")) {
    istekler.push({ yontem, yol: "rpc/cop_yaz", govde });
    if (copAg) throw new TypeError("Failed to fetch");
    if (MOD === "yok") return yan({ code: "PGRST202", message: "Could not find the function public.cop_yaz" }, 404);
    return yan([]);
  }
  if (/^tanimlar\?/.test(yol) && yontem === "GET") { istekler.push({ yontem, yol: "tanimlar" }); return yan(bulut ? [{ veri: bulut, surum }] : []); }
  if (/^tanimlar\?/.test(yol) && yontem === "PATCH") {
    istekler.push({ yontem, yol: "tanimlar", govde });
    const m = yol.match(/surum=eq\.(\d+)/);
    if (m && Number(m[1]) !== surum) return yan([]);
    bulut = govde.veri; surum++;
    return yan([{ id: "tekil", surum }]);
  }
  if (yontem !== "GET") istekler.push({ yontem, yol: yol.split("?")[0], govde });
  return yan([]);
};
const E = require("./erp.cjs");
console.error = () => {}; console.info = () => {}; console.warn = () => {};
E.yazmaOturumuAyarla("acik");
E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "yonetici@atolye.local" });
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const R = (id, ad) => ({ id, ad, kod: id.toUpperCase() });
const SUNUCU = () => ({ renkler: [R("r1", "Siyah"), R("r2", "Beyaz")] });
const patchlar = (bas) => istekler.slice(bas).filter((r) => r.yontem === "PATCH");
// Değişmez: çıkaran PATCH = sunucudaki (o anki) bir renk gövdede yok.
const cikaranPatch = (bas, onceki) => patchlar(bas).filter((p) => onceki.renkler.some((x) => !(p.govde.veri.renkler || []).some((y) => y.id === x.id))).length;
const defter = () => E.bekleyenYazmalariOku()["tanimlar:data"] || null;
const tabanTemizle = () => { E.tekilTabanAyarla("tanimlar", undefined); delete bellek["tanimlar:bekleyen-taban"]; };
const yaz = async (veri, sec) => { try { await E.tekilYaz("tanimlar:data", "tanimlar", veri, sec); } catch (e) { /* tekilYaz hatayı defterle yutar */ } await new Promise((r) => setTimeout(r, 20)); };
const sifirlaDefter = () => { delete bellek["bekleyen:yazma"]; };
// Kullanıcının r2'yi silmesi: uygulama (100 `tanimSilinenleriCopeAt`) "bu cihazda silindi" defterine yazar (089); birleştirme bu yüzden r2'yi
// geri getirmez ve PATCH r2'yi çıkarır.
const r2Silindi = () => { bellek["tanim:silinenler"] = JSON.stringify({ r2: Date.now() }); };
const silinenTemizle = () => { delete bellek["tanim:silinenler"]; };

(async () => {
  if (MOD === "yok") {
    console.log("M14 YOK / BELİRSİZ");
    console.log("T1 — ilk yükleme (taban yok), çöp işlevi yoklaması ağda düşer");
    bulut = SUNUCU(); tabanTemizle(); r2Silindi(); copAg = true;
    let bas = istekler.length; const once = JSON.parse(JSON.stringify(bulut));
    await yaz({ renkler: [R("r1", "Siyah")] });
    const d1 = defter();
    // 969: bilinmiyor = kalıcı ret (inceleme) — bekleyen defterde kendiliğinden yeniden gönderilmez (968'de geçiciydi).
    bekle("çıkaran PATCH yok; sunucuda r2 duruyor; inceleme CP-BILINMIYOR-KAYNAK (kendiliğinden gönderilmez)",
      [cikaranPatch(bas, once), bulut.renkler.map((x) => x.id), !!d1, !!(d1 && d1.inceleme), d1 && d1.kod], [0, ["r1", "r2"], true, true, "CP-BILINMIYOR-KAYNAK"]);
    const yk = istekler.slice(bas).filter((r) => r.yol === "rpc/cop_yaz");
    bekle("yoklama yapıldı: yalnız BOŞ cop_yaz (ağ hatasında olağan yeniden deneme kuralıyla birkaç kez)", [yk.length >= 1, yk.every((r) => (r.govde.p.kayitlar || []).length === 0)], [true, true]);

    console.log("T2 — ilk yükleme, M14 yok (yoklama 404)");
    copAg = false; sifirlaDefter(); tabanTemizle();
    bas = istekler.length;
    await yaz({ renkler: [R("r1", "Siyah")] });
    const d2 = defter();
    bekle("çıkaran PATCH yok; r2 duruyor; kalıcı ret CP-YOK-KAYNAK (inceleme)",
      [cikaranPatch(bas, once), bulut.renkler.map((x) => x.id), !!(d2 && d2.inceleme), d2 && d2.kod], [0, ["r1", "r2"], true, "CP-YOK-KAYNAK"]);

    console.log("T3 — yenileme: bellekte taban yok, cihazda saklı bekleyen taban var");
    sifirlaDefter(); E.tekilTabanAyarla("tanimlar", undefined); bellek["tanimlar:bekleyen-taban"] = JSON.stringify(SUNUCU());
    bas = istekler.length;
    await yaz({ renkler: [R("r1", "Siyah")] });
    const d3 = defter();
    // 969: kapı önbelleksiz — her çıkarmada bir yoklama.
    bekle("çıkaran PATCH yok; yoklama YENİDEN yapıldı (969 önbelleksiz); kalıcı ret CP-YOK-KAYNAK",
      [cikaranPatch(bas, once), istekler.slice(bas).filter((r) => r.yol === "rpc/cop_yaz").length, !!(d3 && d3.inceleme), d3 && d3.kod], [0, 1, true, "CP-YOK-KAYNAK"]);

    console.log("T4 — çıkarmasız değişiklik M14 yokken gider");
    sifirlaDefter(); tabanTemizle(); silinenTemizle(); E.tekilTabanAyarla("tanimlar", SUNUCU());
    bas = istekler.length;
    await yaz({ renkler: [R("r1", "Siyah"), R("r2", "Beyaz"), R("r3", "Kırmızı")] });
    bekle("PATCH gitti; r3 eklendi; r1 r2 duruyor; defter boş", [patchlar(bas).length, bulut.renkler.map((x) => x.id), defter()], [1, ["r1", "r2", "r3"], null]);
    process.exit(hata);
  }

  console.log("M14 VAR");
  console.log("T6 — M14 var, yoklama ağda düşer: çıkarma gitmez, incelemeye düşer");
  bulut = SUNUCU(); tabanTemizle(); bellek["tanimlar:bekleyen-taban"] = JSON.stringify(SUNUCU()); r2Silindi(); copAg = true;
  let bas = istekler.length; const once = JSON.parse(JSON.stringify(bulut));
  await yaz({ renkler: [R("r1", "Siyah")] });
  bekle("ağ hatası: çıkaran PATCH yok; inceleme CP-BILINMIYOR-KAYNAK (969 — kendiliğinden gönderilmez)", [cikaranPatch(bas, once), !!defter(), !!(defter() && defter().inceleme), defter() && defter().kod], [0, true, true, "CP-BILINMIYOR-KAYNAK"]);
  copAg = false;
  console.log("T7 — bağlantı geldi (M14 var), kullanıcı BAŞKA bir tanım değişikliği yapar (r3 ekler); incelemedeki çıkarma ne olur?");
  bas = istekler.length;
  await yaz({ renkler: [R("r1", "Siyah"), R("r3", "Kırmızı")] });
  // 969 öncesi (ölçüldü): PATCH 1, çıkaran 1, sunucu r1 r3 — incelemedeki çıkarma başka değişiklikle onaysız gidiyordu.
  bekle("çıkaran PATCH YOK (yoklama bile yok); sunucu r1 r2; hâlâ inceleme CP-BILINMIYOR-KAYNAK",
    [patchlar(bas).length, istekler.slice(bas).filter((r) => r.yol === "rpc/cop_yaz").length, bulut.renkler.map((x) => x.id), !!(defter() && defter().inceleme), defter() && defter().kod],
    [0, 0, ["r1", "r2"], true, "CP-BILINMIYOR-KAYNAK"]);
  console.log("T5 — kullanıcı şeritte «Yeniden dene» (elle onay) → çıkarma gider");
  bas = istekler.length;
  await yaz({ renkler: [R("r1", "Siyah")] }, { tetikleyen: "bekleyen kayıt yeniden gönderme", elleYenidenDeneme: true });
  bekle("yoklama 200 → PATCH gitti; r2 çıktı; defter boş", [istekler.slice(bas).filter((r) => r.yol === "rpc/cop_yaz").length, patchlar(bas).length, bulut.renkler.map((x) => x.id), defter()],
    [1, 1, ["r1"], null]);
  process.exit(hata);
})().then(() => {}, (e) => { console.log("ÇÖKTÜ:", e && e.stack); process.exit(2); });

