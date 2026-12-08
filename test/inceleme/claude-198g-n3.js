#!/usr/bin/env node
// İNCELEME · 198g N3 (8 Aralık 2026). Canlı kabul testinde (198 §11.1 N3) iş verme iptalinden sonra adımın "verildi" işareti (verildiMi) false
// oldu; 4 çiftin teslimi geri alınınca ustada 4 çift açık iş varken de false kaldı. Bu dosya YALNIZ o durumun etkisini ölçer: açık atama
// varken yeniden iş verme ve Proses Planlama. Yeni test kampanyası DEĞİL: 198e provasının A3 anlık görüntüsünden (k198e_n_a3; ücretsiz,
// 293 + 196) başlar, src/ ve SQL paketlerine dokunmaz.
//   S0 — A3 hâli (canlı A3 ile aynı): 4 teslimli, 2 kalan, açık iş 0.
//   S1 — canlı K2-1 hâli: 4 çiftin teslimi geri alınır → açık iş 4, kalan 2, adım verildiMi false (canlıda görülen).
//   S2 — S1'de kalan 2 çift aynı personele yeniden "İşi Ver" (Verilen hammadde kutusu BOŞ = reçete kadar).
// Her durumda: 197 adım işareti / kalan / açık iş, Proses Planlama satırı (kalan, açık iş), Üretim › "Proses" özeti, İşi Ver formunun
// sunduğu kalan kutuları. Beklentiler koşudan ÖNCE (BEK) yazıldı; kaynak: 080 `hepsiDagitildi` (adım işareti = TÜM adet dağıtıldı),
// 274 `prosesAdimKalani` (atamalardan; işarete bakmaz), 310 İşi Ver formu (075 `adimBedenDurumu`, atamalardan), 300 Proses özeti (işarete bakar).
const T = require("./claude-198e-kabul-taslak.js");
const { ac, iletiAl, uid, tek, psql, kisa, yaz, uretimKartiAc, teslimGeriAl, planlamaKalan, k197, ek, MAM, PERSONEL, O } = T;
const PROSES = "Üretim";
let gecen = 0, kalan = 0; const SONUC = [];
const kopya = (ad, kaynak) => { psql("postgres", ["-qc", `drop database if exists ${ad}`]); psql("postgres", ["-qc", `create database ${ad} template ${kaynak}`]); return ad; };

async function formKalan(s, no) {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  if (!(await sec.count())) return "İşi Ver formu YOK";
  const kutular = await s.locator("label:visible", { hasText: /kalan/ }).allInnerTexts();
  return `İşi Ver formu var · ${kutular.map((x) => kisa(x, 20)).join(" · ")}`;
}
async function isiVer(s, no) {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  if (!(await sec.count())) return "personel seçici yok";
  await sec.last().selectOption(PERSONEL); await s.waitForTimeout(300);
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3500);
  return "İşi Ver (kutular dokunulmadı = kalan; Verilen hammadde BOŞ)";
}
async function prosesOzeti(s) {
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(800);
  // İlk koşuda okuyucu kartı bulamadı (düğme metni boşluklu; kart başlığı büyük harfle çiziliyor) — ölçüm aracı düzeltildi, beklentiye dokunulmadı.
  await s.locator("button:visible", { hasText: /^\s*Proses\s*$/ }).first().click().catch(() => {}); await s.waitForTimeout(900);
  return s.evaluate((p) => { const ust = (x) => x.toLocaleUpperCase("tr-TR");
    const kart = [...document.querySelectorAll("div")].filter((d) => d.getBoundingClientRect().width > 0 && /Verildi \(rezerve\)/.test(d.innerText) && ust(d.innerText.trim()).startsWith(ust(p)))
      .sort((a, b) => a.innerText.length - b.innerText.length)[0];
    return kart ? kart.innerText.replace(/\s+/g, " ").trim() : "Proses özeti kartı bulunamadı"; }, PROSES);
}
async function olc(db, s, no, etiket, bek) {
  const r = k197(db, no), e = ek(db, no), pl = await planlamaKalan(s, no), oz = await prosesOzeti(s), fk = await formKalan(s, no);
  const g = { adimVerildi: r.adimVerildi, basitKalan: r.basitKalan, acikIs: r.acikIs, teslimAlinan: r.teslimAlinan, atamalar: r.atamalar,
    planlama: pl.metin, ozetHenuz: (oz.match(/Henüz verilmedi: (\d+)/) || [])[1], ozetVerildi: (oz.match(/Verildi \(rezerve\): (\d+)/) || [])[1], form: fk,
    hamStok: e.hamStok, ayrilmis: e.hamAyrilmis };
  const sonuc = Object.entries(bek).map(([k, b]) => [k, g[k], b]);
  const kotu = sonuc.filter(([, x, b]) => String(x) !== String(b)); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`\n  ── ${etiket}: ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " ✗ " + kotu.map(([k, x, b]) => `${k}: ${x} (beklenen ${b})`).join(" · ") : " ✓"}`);
  yaz(`    197: adım verildiMi ${r.adimVerildi} / tamamlandiMi ${r.adimTamam} · atamalar ${r.atamalar} · basit kalan ${r.basitKalan} · açık iş ${r.acikIs} · teslim ${r.teslimAlinan} · rez ${r.rezMiktar}/${r.rezTuketilen}`);
  yaz(`    Proses Planlama: ${pl.metin}`);
  yaz(`    Üretim › Proses özeti: ${kisa(oz, 200)}`);
  yaz(`    İşi Ver formu: ${fk}`);
  yaz(`    ek: hammadde ${e.hamStok} · ayrılmış ${e.hamAyrilmis} · mamul ${e.m40}/${e.m41} · atama bedenleri ${e.bedenler}`);
  SONUC.push([etiket, kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
}
// BEKLENTİLER (koşudan önce). S2'de ayrılmış / hammadde: boş kutu = reçete kadar (2 m) verilmiş sayılır; rezervasyon 6/6 tüketilmiş, yeni ayırma yok.
const BEK = {
  S0: { adimVerildi: "false", basitKalan: 2, acikIs: 0, teslimAlinan: 4, planlama: "emir NO kalan 2 · açık iş 0", ozetHenuz: 1, ozetVerildi: 0, form: "İşi Ver formu var · 40 (kalan 1) · 41 (kalan 1)" },
  S1: { adimVerildi: "false", basitKalan: 2, acikIs: 4, teslimAlinan: 0, planlama: "emir NO kalan 2 · açık iş 4", ozetHenuz: 1, ozetVerildi: 0, form: "İşi Ver formu var · 40 (kalan 1) · 41 (kalan 1)" },
  S2: { adimVerildi: "true", basitKalan: 0, acikIs: 6, teslimAlinan: 0, planlama: "emir NO listede YOK (kalan 0)", ozetHenuz: 0, ozetVerildi: 1, form: "İşi Ver formu YOK" },
};
(async () => {
  yaz(`198g N3 · ${new Date().toISOString().slice(0, 16)} UTC · kaynak k198e_n_a3`);
  const db = kopya("k198g_n3", "k198e_n_a3");
  const no = tek(db, `select siparis_no from public.uretim where urun_id = '${uid(db, MAM)}'`);
  const bek = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === "string" ? v.replace("NO", no) : v]));
  const a = await ac(db); const s = a.sayfa;
  try {
    await olc(db, s, no, "S0 A3 hâli", bek(BEK.S0));
    const buyuk = tek(db, `select a.id from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.siparis_no = '${no}' and a.miktar = 4`);
    yaz(`\n  S1 adımı: 4 çiftin teslimini geri al: ${await teslimGeriAl(s, no, "" + buyuk)} → "${await iletiAl(s)}"`);
    await olc(db, s, no, "S1 canlı K2-1 hâli (açık iş 4)", bek(BEK.S1));
    yaz(`\n  S2 adımı: ${await isiVer(s, no)} → "${await iletiAl(s)}"`);
    await olc(db, s, no, "S2 kalan 2 yeniden verildi", bek(BEK.S2));
  } catch (e) { kalan++; SONUC.push(["HATA", kisa(e.message, 200)]); yaz(`  HATA: ${e.stack}`); }
  await a.tarayici.close(); await a.k.kapat();
  yaz(`\n══ ÖZET`); SONUC.forEach((x) => yaz(`  ${x[0]} · ${x[1]}`));
  yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})();
