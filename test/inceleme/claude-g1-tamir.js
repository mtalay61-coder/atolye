// G1 — AÇIK TAMİR VARKEN EMİR "TAMAMLANDI" OLMASIN (7 Aralık 2026, kullanıcı: "Açık tamir varken durum 'Tamamlandı' olmasın. Tamir teslimi,
// iptali ve geri almayı da sınayın; stok ve işçilik değişmesin.")
//
// Üç senaryo, her biri ayrı veritabanında (şablon `codex_four_template`, tek proses "Üretim"), Yönetici hesabıyla gerçek ekran düğmeleri:
//   teslim — plan 6 → İşi Ver 6 → teslim SAĞLAM 5 / TAMİR 1 (tamir aynı prosese döner) → tamir işini teslim al (SAĞLAM 1)
//   iptal  — plan 6 → İşi Ver 6 → teslim 5 / 1 → tamir işini "Geri Al" (verilmiş, teslim alınmamış atama; stok / cari etkisi yok)
//   gerial — plan 6 → İşi Ver 6 → teslim 5 / 1 → ilk teslimi "Geri Al" (fiş iptali; doğan tamir işi de kalkar)
// Her adımdan sonra ölçülür: emrin aşaması + üretim kapandı işareti (stoga_eklendi_mi) + adımın tamamlanması, açık tamir ataması,
// mamul stoğu, deri, işçilik (cari), bütünlük. Beklentiler kuraldan:
//   • açık tamir varken aşama "Tamamlandı" DEĞİL ve üretim kapanmış sayılmaz;
//   • tamir teslim alınınca (ya da geri alınıp açık iş kalmayınca) emir "Tamamlandı";
//   • stok ve işçilik bu düzeltmeden ETKİLENMEZ — aynı betik eski istemciyle (265, ÖNCE=1 ile ayrı test.html) de koşulur, sayılar karşılaştırılır.
// Koşu: node test/inceleme/claude-g1-tamir.js   (SENARYO=teslim,iptal,gerial; ÖNCE koşusu ayrı çalışma ağacının test.html'iyle)
const H = require("./codex-dort-yardimci");
const SENARYOLAR = (process.env.SENARYO || "teslim,iptal,gerial").split(",");
const ONCE = process.env.ONCE === "1";
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };

// Teslim formu: SAĞLAM / TAMİR / HURDA kutuları; tamir hedef prosesi ve tamir personeli seçicilerinde ilk gerçek seçenek (claude-dort-ek ile aynı).
async function teslimSonuclu(s, no, { saglam = 0, tamir = 0, hurda = 0 }, bekleMs = 6000) {
  await H.uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  for (const [etiket, n] of [["SAĞLAM", saglam], ["TAMİR", tamir], ["HURDA", hurda]]) {
    if (!n) continue;
    const kutu = f.locator("tr", { hasText: etiket }).locator("input").first();
    if (!(await kutu.count())) return `${etiket} kutusu yok`;
    await kutu.fill(String(n)); await kutu.blur().catch(() => {}); await s.waitForTimeout(250);
  }
  const sec = f.locator("select:visible");
  for (let i = 0; i < await sec.count(); i++) {
    const v = await sec.nth(i).evaluate((x) => { const o = [...x.options].find((y) => y.value && !/seçin/i.test(y.textContent)); return o ? o.value : null; });
    if (v) await sec.nth(i).selectOption(v).catch(() => {});
  }
  if (await dug.evaluate((x) => x.disabled).catch(() => false)) return "Teslim Al DEVRE DIŞI";
  await dug.click(); await s.waitForTimeout(800);
  const ev = s.getByRole("button", { name: /^(Evet|Onayla|Tamam|Devam)/ }).filter({ visible: true }); if (await ev.count()) await ev.first().click().catch(() => {});
  await s.waitForTimeout(bekleMs);
  return "Teslim Al tıklandı";
}
// Kartta başlığına (title) göre "Geri Al" düğmesi: `ver` = verilmiş atamayı geri al (100 uretimProsesVerGeriAl), `teslim` = teslimi geri al (fiş iptali).
async function geriAl(s, no, tur) {
  await H.uretimKartiAc(s, no);
  const baslik = tur === "ver" ? "Yanlış personele/miktarla verildiyse" : "Yanlış personele verilip teslim alınmışsa";
  const d = s.locator(`button[title^="${baslik}"]:visible`);
  const n = await d.count(); if (!n) return `"${baslik}" düğmesi yok`;
  await d.first().click(); await s.waitForTimeout(900);
  // Onay yalnız açık bir pencerede aranır: "Geri Al" onay sormuyor; ilk koşuda (7 Aralık) bu satır adı "Geri Al" olan İKİNCİ düğmeye
  // (teslimi geri al) basıp tamir iptalini teslim iptaline çevirmişti — 265'teki "stok geri gitti" ölçümü bu yüzdendi, uygulamadan değil.
  const ev = s.locator('[role="dialog"] button, .modal button').filter({ hasText: /^(Evet|Onayla|Tamam|Devam)$/ }).filter({ visible: true });
  if (await ev.count()) await ev.first().click().catch(() => {});
  await s.waitForTimeout(6000);
  return `Geri Al tıklandı (${n} düğme vardı)`;
}

async function durum(db, no) {
  const u = (await H.q(db, "select id, asama, stoga_eklendi_mi, proses_ilerleme from public.uretim where siparis_no = $1", [no]))[0] || {};
  const ilerleme = (u.proses_ilerleme || []).map((p) => `${p.proses}:${p.tamamlandiMi ? "tamam" : "açık"}`);
  const tamir = (await H.q(db, "select count(*)::int n, coalesce(sum(miktar),0)::float m from public.uretim_atamalari where uretim_id = $1 and tamir_mi and not tamamlandi_mi", [u.id]))[0];
  const st = (await H.q(db, H.OLCUM_SQL))[0];
  return { asama: u.asama, kapandi: !!u.stoga_eklendi_mi, ilerleme, acikTamir: tamir.n, acikTamirCift: tamir.m,
    mamul: Number(st.mamul), deri: Number(st.deri), iscilik: Number(st.iscilik),
    butunluk: [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number) };
}
const kartMetni = async (s, no) => { await H.uretimKartiAc(s, no); return s.evaluate(() => document.body.innerText.replace(/\s+/g, " ")).catch(() => ""); };

async function senaryo(ad) {
  const db = `claude_g1_${ad}`;
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici])]);
  console.log(`\n■ SENARYO ${ad}${ONCE ? " (ÖNCE — eski istemci)" : ""}`);
  const a = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); const s = a.sayfa;
  console.log(`plan 6: ${await H.planla(s, [6, 0])}`);
  const no = ((await H.q(db, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  if (!no) throw new Error("planlama emir açmadı");
  console.log(`İşi Ver 6: ${await H.isiVer(s, no)}`);
  const d0 = await durum(db, no); olc(`[${ad}] işi verildi`, d0);

  await s.evaluate(() => { window.__iletiler = []; });
  console.log(`teslim SAĞLAM 5 / TAMİR 1: ${await teslimSonuclu(s, no, { saglam: 5, tamir: 1 })}`);
  console.log(`  ileti: ${(await s.evaluate(() => (window.__iletiler || []).join(" ‖ "))).slice(0, 500)}`);
  const d1 = await durum(db, no); olc(`[${ad}] teslim 5 + tamir 1`, d1);
  check(`[${ad}] teslim 5/1: açık tamir işi 1 (1 çift)`, [d1.acikTamir, d1.acikTamirCift], [1, 1]);
  check(`[${ad}] teslim 5/1: aşama "Tamamlandı" DEĞİL ve üretim kapanmış sayılmıyor (açık tamir var)`, [d1.asama !== "Tamamlandı", d1.kapandi], [true, false]);
  const k1 = await kartMetni(s, no);
  check(`[${ad}] teslim 5/1: üretim kartında "Tamamlandı" yazmıyor`, /Tamamlandı/.test(k1), false);
  check(`[${ad}] teslim 5/1: mamul +5 (yalnız sağlam), bütünlük temiz`, [d1.mamul - d0.mamul, d1.butunluk], [5, [0, 0, 0, 0, 0, 0, 0, 0]]);
  olc(`[${ad}] teslim 5/1: işçilik farkı`, d1.iscilik - d0.iscilik);

  let d2;
  if (ad === "teslim") {
    await s.evaluate(() => { window.__iletiler = []; });
    // Tamir işi personelsizse önce "Ver" (kartta tamir personeli seçici); teslim formu ancak verilmiş atamada çıkar.
    await H.uretimKartiAc(s, no);
    const ver = s.locator("[data-tamir-ver]:visible");
    if (await ver.count()) { const p = s.locator("[data-tamir-personel]:visible").first(); const v = await p.evaluate((x) => { const o = [...x.options].find((y) => y.value); return o ? o.value : null; }); if (v) await p.selectOption(v); await ver.first().click(); await s.waitForTimeout(4000); console.log("tamir işi personele verildi"); }
    console.log(`tamir teslimi SAĞLAM 1: ${await teslimSonuclu(s, no, { saglam: 1 })}`);
    console.log(`  ileti: ${(await s.evaluate(() => (window.__iletiler || []).join(" ‖ "))).slice(0, 500)}`);
    d2 = await durum(db, no); olc(`[${ad}] tamir teslim alındı`, d2);
    check(`[${ad}] tamir teslimi: açık tamir 0, emir "Tamamlandı", üretim kapandı`, [d2.acikTamir, d2.asama, d2.kapandi], [0, "Tamamlandı", true]);
    check(`[${ad}] tamir teslimi: mamul +1 (tamirden dönen sağlam), bütünlük temiz`, [d2.mamul - d1.mamul, d2.butunluk], [1, [0, 0, 0, 0, 0, 0, 0, 0]]);
    olc(`[${ad}] tamir teslimi: işçilik farkı`, d2.iscilik - d1.iscilik);
  } else if (ad === "iptal") {
    await s.evaluate(() => { window.__iletiler = []; });
    console.log(`tamir işini geri al: ${await geriAl(s, no, "ver")}`);
    console.log(`  ileti: ${(await s.evaluate(() => (window.__iletiler || []).join(" ‖ "))).slice(0, 500)}`);
    d2 = await durum(db, no); olc(`[${ad}] tamir işi geri alındı`, d2);
    check(`[${ad}] tamir iptali: açık tamir 0`, d2.acikTamir, 0);
    check(`[${ad}] tamir iptali: stok ve işçilik DEĞİŞMEDİ (geri alınan işin hareketi yoktu)`, [d2.mamul - d1.mamul, d2.deri - d1.deri, d2.iscilik - d1.iscilik, d2.butunluk], [0, 0, 0, [0, 0, 0, 0, 0, 0, 0, 0]]);
    check(`[${ad}] tamir iptali: açık iş kalmadı → adım tamam, emir "Tamamlandı", üretim kapandı`, [d2.ilerleme, d2.asama, d2.kapandi], [["Üretim:tamam"], "Tamamlandı", true]);
  } else {
    await s.evaluate(() => { window.__iletiler = []; });
    console.log(`ilk teslimi geri al: ${await geriAl(s, no, "teslim")}`);
    console.log(`  ileti: ${(await s.evaluate(() => (window.__iletiler || []).join(" ‖ "))).slice(0, 500)}`);
    d2 = await durum(db, no); olc(`[${ad}] teslim geri alındı`, d2);
    check(`[${ad}] teslim geri alındı: doğan tamir işi de kalktı (açık tamir 0)`, d2.acikTamir, 0);
    check(`[${ad}] teslim geri alındı: emir "Tamamlandı" değil, üretim kapalı sayılmıyor`, [d2.asama !== "Tamamlandı", d2.kapandi], [true, false]);
    check(`[${ad}] teslim geri alındı: mamul / deri / işçilik İŞİ VER anına döndü, bütünlük temiz`, [d2.mamul, d2.deri, d2.iscilik, d2.butunluk], [d0.mamul, d0.deri, d0.iscilik, [0, 0, 0, 0, 0, 0, 0, 0]]);
  }
  // Önce / sonra karşılaştırması için tek satır: her adımda stok ve işçilik (aşamadan bağımsız).
  console.log(`STOK-ISCILIK [${ad}] ${JSON.stringify([d0, d1, d2].map((d) => [d.mamul, d.deri, d.iscilik]))}`);
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a);
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
}

(async () => { for (const ad of SENARYOLAR) await senaryo(ad).catch((e) => { fail++; console.log(`BLOCKED ${ad} ${e.stack}`); }); })().finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
