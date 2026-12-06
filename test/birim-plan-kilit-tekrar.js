// BİRİM — PLAN KAYDINDA NADİR KİLİT ÇAKIŞMASI (kapanış, 6 Aralık). Kullanıcı: "Nadir kilit çakışmasında yeniden denemenin sınırlı olduğunu ve
// aynı işlem kimliğini koruduğunu doğrula."
// Gerçek istemci taşıma katmanı (030 supabaseIstek) + gerçek gönderici (078 uretimPlanlaGonder / uretimPlanGeriAlGonder); yalnız fetch taklit.
// 40P01 (kilitlenme) / 40001 (serileştirme): sunucu işlemi TAMAMEN geri almıştır → aynı gövdeyle (aynı `istek` kimliği) en çok 2 tekrar
// (toplam 3 istek), 40 / 80 ms aralıkla; sonra hata yukarı çıkar ve kullanıcıya "yapılmadı … Hiçbir kayıt değişmedi" denir. Ağ düşüşü
// (fetch atar) ayrı sayaçla 3 kez daha denenir (SUPABASE_YENIDEN_DENEME_MS; testte 0 ms) — iki sayaç iç içe olduğundan en kötü durum
// 3 × 4 = 12 istek, hepsi AYNI gövde. Kalıcı ret (KR131) hiç tekrarlanmaz. Kimlik aynı kaldığı için tekrarlardan biri sunucuda işlenmişse
// (yanıtı kaybolmuşsa) sonraki `zatenVar` döner — çift emir olmaz (sunucu tarafı: plan-kaydi-sina P2).
const assert = require("assert/strict");
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, __supabaseYenidenDenemeMs: [0, 0, 0] };
const E = require("./erp.cjs");
E.yazmaOturumuAyarla("acik");
let hata = 0;
const ok = (k, m) => { console.log(`  ${k ? "✓" : "✗"} ${m}`); if (!k) hata = 1; };
(async () => {
  let istekler = [];
  let plan = [];   // her istek için: "40P01" | "40001" | "AG" | "KR131" | "OK"
  const okYanit = { zatenVar: false, numaralar: { "«URT1»": "10001" }, silindi: true };
  global.fetch = async (url, p) => {
    istekler.push({ yol: String(url).replace(/^.*\/rest\/v1\//, ""), govde: p.body });
    const t = plan.length ? plan.shift() : "OK";
    if (t === "AG") throw new TypeError("Failed to fetch");
    const veri = t === "OK" ? okYanit : { code: t, message: `${t}: sınama reddi` };
    return { ok: t === "OK", status: t === "OK" ? 200 : 400, json: async () => veri, text: async () => JSON.stringify(veri) };
  };
  const yuk = { istek: "pln-sabit", siparisId: "s1", kalemOnce: [], kalemSatirlari: [], uretim: [], rezervasyonlar: [] };
  const istekKimlikleri = () => istekler.map((x) => JSON.parse(x.govde).p.istek);
  const ayniGovde = () => istekler.every((x) => x.govde === istekler[0].govde);

  istekler = []; plan = ["40P01", "OK"];
  const r1 = await E.uretimPlanlaGonder(yuk);
  ok(r1.numaralar["«URT1»"] === "10001" && istekler.length === 2 && ayniGovde() && istekKimlikleri().every((k) => k === "pln-sabit"),
    `uretim_planla 40P01 bir kez → aynı gövdeyle (istek pln-sabit) tekrar, başarı — ${istekler.length} istek`);

  istekler = []; plan = ["40P01", "40001", "40P01", "OK"];
  let e2 = null; try { await E.uretimPlanlaGonder(yuk); } catch (e) { e2 = e; }
  ok(e2 && istekler.length === 3 && ayniGovde(), `sürekli kilit çakışması: en çok 3 istek (2 tekrar), sonra hata — ${istekler.length} istek`);
  ok(e2 && /yapılmadı/.test(E.planKaydiHataMetni(e2, "Üretim açma")) && /Hiçbir kayıt değişmedi/.test(E.planKaydiHataMetni(e2, "Üretim açma")),
    `kullanıcı iletisi: ${E.planKaydiHataMetni(e2, "Üretim açma").slice(0, 120)}`);
  plan = [];

  istekler = []; plan = ["40001", "40001", "OK"];
  const r3 = await E.uretimPlanGeriAlGonder({ istek: "gal-sabit", id: "u1", uretimNo: "10001", kalemOnce: [], kalemSatirlari: [], kalemSil: [] });
  ok(r3.silindi === true && istekler.length === 3 && ayniGovde() && istekKimlikleri().every((k) => k === "gal-sabit"),
    `uretim_plan_geri_al 40001 iki kez → üçüncüde başarı, aynı istek kimliği — ${istekler.length} istek`);

  istekler = []; plan = ["KR131"];
  let e4 = null; try { await E.uretimPlanlaGonder(yuk); } catch (e) { e4 = e; }
  ok(e4 && istekler.length === 1, `kalıcı ret (KR131) tekrarlanmaz — ${istekler.length} istek`);

  // En kötü durum: her istek ağ düşüşü + kilit çakışması karışık — sınır 12, hepsi aynı gövde.
  istekler = []; plan = Array(40).fill(0).flatMap(() => ["AG", "AG", "AG", "40P01"]);
  let e5 = null; try { await E.uretimPlanlaGonder(yuk); } catch (e) { e5 = e; }
  ok(e5 && istekler.length <= 12 && ayniGovde(), `ağ + kilit iç içe: sınırlı (${istekler.length} ≤ 12), hepsi aynı gövde`);
  plan = [];
  istekler = []; plan = Array(20).fill("AG");
  let e6 = null; try { await E.uretimPlanlaGonder(yuk); } catch (e) { e6 = e; }
  ok(e6 && e6.agHatasi && istekler.length === 4 && ayniGovde() && /BİLİNMİYOR/.test(E.planKaydiHataMetni(e6, "Üretim açma")),
    `yalnız ağ düşüşü: 4 istek (1 + 3 tekrar), sonra "sonuç BİLİNMİYOR" — ${istekler.length} istek`);
  plan = [];
  console.log(hata ? "── plan kilit tekrarı: HATA ──" : "── plan kilit tekrarı: temiz ──");
  process.exit(hata);
})().catch((e) => { console.error(e); process.exit(1); });
