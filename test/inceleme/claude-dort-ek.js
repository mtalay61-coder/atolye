// DÖRT KULLANICI — EK KAPSAM (6 Aralık, Codex raporu "sonraki işler" madde 3). Codex'in dört kullanıcı koşusu (codex-dort-kullanici.js) iade,
// iptal, tamir / hurda, farklı döviz / defter ve fazla miktar retlerini ÖLÇMEDİ; önceki zincir testleri (tek yönetici hesabı) bunun yerine
// sayılmasın dendi. Bu betik aynı dört yönetici OLMAYAN hesabı (Satis / Planlama / Uretim / Muhasebe, Codex'teki izinlerle), dört ayrı Chromium
// bağlamında, aynı veritabanında çalıştırır. Gerçek PostgreSQL + RLS + sunucu işlevleri; Auth / REST taşıyıcısı deponun köprüsü (gerçek GoTrue /
// PostgREST DEĞİL — o sınır raporda açık).
//
// BEKLENENLER iş kuralından (075 "TESLİM SONUCU", 079 hurda ücreti, 180, fiş kuralları), istemci kodundan okunmadı. Kuralı belgede kesin
// olmayan değerler (tamir çiftinin o aşama ücreti) "ölçüldü" diye yazılır, geçti / kaldı sayılmaz. Her adımdan sonra bütünlük: fişsiz stok /
// cari / kasa 0, çift istek / stok / cari / kasa 0, eksi varyant 0.
// Koşu (yalnız yerel): şablon `codex_four_template` (bkz. raporda kurulum) → node test/inceleme/claude-dort-ek.js
const fs = require("fs"), path = require("path");
const H = require("./codex-dort-yardimci");
const DB = "claude_four_ek"; let fail = 0, pass = 0, olcum = 0;
const cikti = [];
const yaz = (s) => { console.log(s); cikti.push(s); };
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; yaz(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, deger) => { olcum++; yaz(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(deger)}`); };
const state = async () => (await H.q(DB, H.OLCUM_SQL))[0];
const butunluk = async (etiket) => {
  const st = await state();
  check(`${etiket} · bütünlük (fişsiz stok/cari/kasa, çift istek/stok/cari/kasa, eksi)`,
    [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]);
  return st;
};
const sql1 = async (s, d) => (await H.q(DB, s, d))[0] || {};

async function teslimSonuclu(s, no, { saglam = 0, tamir = 0, hurda = 0 }, bekleMs = 6000) {
  await H.uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const kapali = async () => dug.evaluate((x) => x.disabled).catch(() => false);
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  for (const [etiket, n] of [["SAĞLAM", saglam], ["TAMİR", tamir], ["HURDA", hurda]]) {
    if (!n) continue;
    const kutu = f.locator("tr", { hasText: etiket }).locator("input").first();
    if (!(await kutu.count())) return `${etiket} kutusu yok`;
    await kutu.fill(String(n)); await kutu.blur().catch(() => {}); await s.waitForTimeout(250);
  }
  // Tamir için hedef proses seçici çıkarsa ilk gerçek seçenek seçilir (tek proses: Üretim).
  const tamirSec = f.locator("select:visible");
  for (let i = 0; i < await tamirSec.count(); i++) {
    const v = await tamirSec.nth(i).evaluate((x) => { const o = [...x.options].find((y) => y.value && !/seçin/i.test(y.textContent)); return o ? o.value : null; });
    if (v) await tamirSec.nth(i).selectOption(v).catch(() => {});
  }
  if (await kapali()) return "Teslim Al DEVRE DIŞI (ekran reddetti — tıklanamadı)";
  await dug.click(); await s.waitForTimeout(800);
  const ev = s.getByRole("button", { name: /^(Evet|Onayla|Tamam|Devam)/ }).filter({ visible: true }); if (await ev.count()) await ev.first().click().catch(() => {});
  await s.waitForTimeout(bekleMs);
  return "Teslim Al tıklandı";
}

async function iadeAlisFisi(s) {   // müşteri kartından Alış fişi: müşteriden 1 çift (40) × 100 TRY geri alınır (iade ekran yolu, sipariş bağı yok)
  await H.yenileHazir(s);
  const O = require("../ekran/ortak-ekran");
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  for (let i = 0; i < 3 && !(await s.locator('[data-cari-fis-ac="Alış"]:visible').count()); i++) {
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /İnceleme Müşteri/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await s.waitForTimeout(1000);
  }
  const ac_ = s.locator('[data-cari-fis-ac="Alış"]:visible'); if (!(await ac_.count())) return "Alış fişi düğmesi yok";
  await ac_.first().click(); await s.waitForTimeout(1200);
  const urun = s.locator("[data-urun-arama]:visible").first(); await urun.click(); await urun.fill("İnceleme Bot"); await s.waitForTimeout(600);
  const oneri = s.locator("[data-urun-secenek], [data-aramali-oneri]").filter({ hasText: "İnceleme Bot" });
  if (await oneri.count()) await oneri.first().dispatchEvent("mousedown"); else await urun.press("Enter");
  await s.waitForTimeout(800);
  const renk = s.locator("[data-renk-arama]:visible").first(); if (await renk.count()) { await renk.fill("1054 - Siyah/Vizon Yılan"); await s.waitForTimeout(500); }
  const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
  const fiyat = s.locator("[data-kalem-fiyat]:visible"); if (await fiyat.count()) await fiyat.first().fill("100");
  const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  const satir = await s.locator("[data-fis-miktar]:visible").count(); if (!satir) return "fiş satırı oluşmadı";
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(4500);
  return `Alış fişi kaydedildi (${satir} satır)`;
}

// Sipariş kartından tahsilat: cari birimi `pb`, hesap Merkez Kasa (TRY), çevrimde kasaya işlenen TRY tutarı, defter.
async function tahsilatDoviz(s, { tutar, pb = "TRY", kasaTutar = null, defter = "Genel" }) {
  await H.siparisKartiAc(s);
  await s.locator("[data-siparis-odeme-gir]:visible").first().click(); await s.waitForTimeout(900);
  const form = s.locator("[data-siparis-odeme-formu]:visible").first();
  await s.locator("[data-siparis-odeme-tutar]:visible").first().fill(String(tutar));
  await s.locator("[data-siparis-odeme-pb]:visible").first().selectOption(pb); await s.waitForTimeout(200);
  const defterSec = form.locator("select", { has: s.locator('option[value="Resmi"]') }); if (await defterSec.count()) await defterSec.first().selectOption(defter);
  const hs = s.locator("[data-siparis-odeme-hesap]:visible").first();
  const deger = await hs.evaluate((x) => { const o = [...x.options].find((y) => /Merkez Kasa/.test(y.textContent)); return o ? o.value : null; });
  if (deger) await hs.selectOption(deger);
  await s.waitForTimeout(300);
  if (kasaTutar != null) { const ht = s.locator("[data-siparis-odeme-hesap-tutar]:visible"); if (await ht.count()) await ht.first().fill(String(kasaTutar)); else return "hesap tutarı kutusu çıkmadı"; }
  await s.locator("[data-siparis-odeme-kaydet]:visible").first().click(); await s.waitForTimeout(4500);
  return `tutar ${tutar} ${pb}, kasa ${kasaTutar ?? tutar} TRY, defter ${defter}`;
}

(async () => {
  H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); H.psql("postgres", ["-qc", `create database ${DB} template codex_four_template`]);
  const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
  const izin = (name) => name === "Muhasebe" ? ["cari", "muhasebe", "fisler", "siparis"] : name === "Uretim" ? ["uretim", "stok", "siparis"] : ["siparis", "uretim", "stok"];
  const users = ["Satis", "Planlama", "Uretim", "Muhasebe"].map((name, i) => ({ id: "codex-u" + i, ad: name, kullaniciAdi: name, eposta: name.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
    yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(name).includes(m), kaydetme: izin(name).includes(m), silme: name === "Muhasebe" && m === "fisler" }])) }));
  // Listede GİRİŞ YAPMAYAN bir Yönetici (canlıdaki gibi): yoksa 100-app "yöneticisiz liste kilidi" açılan ilk hesabı istemcide Yönetici yapar
  // (sunucu reddeder ama o oturumun ekranı yönetici gibi davranır) — Codex koşusunda bu oldu. `ad` alanı da gerçek kayıttaki gibi (130 kullaniciKaydi).
  const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };
  await H.q(DB, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, ...users])]);
  const actors = {};
  for (const u of users) { const d = { ...H.yeniDurum(), kullanici: u.kullaniciAdi }; actors[u.kullaniciAdi] = { a: await H.ac(DB, d), d }; }
  check("dört ayrı tarayıcı bağlamı, dördü de Kullanıcı rolünde", [new Set(Object.values(actors).map((x) => x.a.sayfa.context())).size, users.every((u) => u.rol === "Kullanıcı")], [4, true]);
  const rolEkran = {}; for (const [name, x] of Object.entries(actors)) rolEkran[name] = await x.a.sayfa.evaluate(() => /Yönetici yapıldı/.test(document.body.innerText));
  check("hiçbir oturum istemcide Yönetici'ye yükseltilmedi", Object.values(rolEkran).some(Boolean), false);
  for (const [name, x] of Object.entries(actors)) olc(`açılış şeridi (${name})`, await x.a.sayfa.evaluate(() => { const m = document.body.innerText.match(/Buluta gönderilemeyen kayıt var:[^\n]*\n[^\n]*/); return m ? m[0].replace(/\n/g, " ") : "yok"; }));

  // ── 1. Plan 6 + İşi Ver 6 ──
  yaz(`Planlama · plan 6: ${await H.planla(actors.Planlama.a.sayfa, [6, 0])}`);
  const no = ((await H.q(DB, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  if (!no) throw new Error("planlama emir açmadı");
  yaz(`Uretim · İşi Ver 6: ${await H.isiVer(actors.Uretim.a.sayfa, no)}`);
  let st = await state(); check("plan 6 / rezervasyon 3 / ustada 6", [st.plan, st.rez, st.ustada].map(Number), [6, 3, 6]);

  // ── 2. Teslim: SAĞLAM 4 · TAMİR 1 · HURDA 1 (075: sağlam mamule, tamir geri döner, hurda gider + yeni üretim; 079: hurdaya ücret yok) ──
  yaz(`Uretim · teslim sağlam 4 / tamir 1 / hurda 1: ${await teslimSonuclu(actors.Uretim.a.sayfa, no, { saglam: 4, tamir: 1, hurda: 1 })}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Uretim.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("tamir/hurda teslimi");
  check("mamul yalnız sağlam kadar arttı (4)", Number(st.mamul), 4);
  check("verilen hammadde (3 m) bir kez tüketildi: deri 17", Number(st.deri), 17);
  check("hurdaya ücret yok: işçilik ≤ 5 × (sağlam 4 + tamir 1) = 25", Number(st.iscilik) <= 25, true);
  olc("işçilik (sağlam 4 × 5 = 20; tamir çiftinin bu aşama ücreti kuralda 'değişken, elle' — ölçülen)", Number(st.iscilik));
  const uretimler = await H.q(DB, "select siparis_no, asama, adet, hurda_telafisi_mi, hurda_kaynak_uretim_no, (select count(*)::int from public.uretim_atamalari a where a.uretim_id = u.id) atama from public.uretim u order by siparis_no");
  olc("üretim kayıtları (teslimden hemen sonra)", uretimler);
  // HURDA TELAFİSİ (084 / 310): kendiliğinden AÇILMAZ — kartta "N çift hurda" uyarısı + "Telafi üretimi aç" düğmesi; kullanıcı basar.
  // (İlk koşuda "kendiliğinden açılır" beklenmişti — yanlış beklenti, ürün kodu değiştirilmedi.)
  check("teslimden sonra kendiliğinden telafi üretimi açılmadı (kullanıcı kararı)", uretimler.length, 1);
  await H.uretimKartiAc(actors.Uretim.a.sayfa, no);
  const uyari = await actors.Uretim.a.sayfa.evaluate(() => /1 çift hurda/.test(document.body.innerText));
  check("kartta '1 çift hurda' uyarısı", uyari, true);
  const telafiDug = actors.Uretim.a.sayfa.getByRole("button", { name: /Telafi üretimi aç/ }).filter({ visible: true });
  check("'Telafi üretimi aç' düğmesi görünür", await telafiDug.count() > 0, true);
  if (await telafiDug.count()) { await telafiDug.first().click(); await actors.Uretim.a.sayfa.waitForTimeout(5000); }
  yaz(`  ileti: ${(await H.iletiler(actors.Uretim.a.sayfa)).slice(0, 700)}`);
  const telafi = await H.q(DB, "select siparis_no, adet, hurda_telafisi_mi, hurda_kaynak_uretim_no from public.uretim where hurda_telafisi_mi order by siparis_no");
  olc("telafi üretimi", telafi);
  check("telafi: 1 üretim, 1 çift, kaynağa bağlı", telafi.map((x) => [Number(x.adet), x.hurda_kaynak_uretim_no]), [[1, no]]);
  await butunluk("hurda telafisi");
  const tamirAcik = await sql1("select count(*)::int n, coalesce(sum(miktar),0)::float m from public.uretim_atamalari where tamir_mi and not tamamlandi_mi").catch((e) => ({ hata: e.message }));
  olc("açık tamir ataması", tamirAcik);

  // ── 3. Fazla teslim reddi: tamir işi 1 çift — 5 sağlam girilir; sunucu / ekran reddetmeli, hiçbir şey değişmemeli ──
  const once3 = await state();
  yaz(`Uretim · fazla teslim (5 > açık): ${await teslimSonuclu(actors.Uretim.a.sayfa, no, { saglam: 5 })}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Uretim.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("fazla teslim denemesi");
  check("fazla teslim: mamul / deri / işçilik değişmedi", [st.mamul, st.deri, st.iscilik].map(Number), [once3.mamul, once3.deri, once3.iscilik].map(Number));

  // ── 4. Satış: sipariş 40 bedeni 10 — 12 çift sevk denemesi (sipariş miktarı aşımı) ──
  const once4 = await state();
  yaz(`Satis · fazla sevk 12 (sipariş 10, mamul 4): ${await H.sevk(actors.Satis.a.sayfa, 12)}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Satis.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("fazla sevk denemesi");
  olc("fazla sevk sonrası karşılanan / mamul / müşteri borcu", [st.kars, st.mamul, st.musteri_borc].map(Number));
  check("fazla sevk: karşılanan sipariş miktarını (10) aşmadı", Number(st.kars) <= 10, true);
  const fazlaSevkGecti = Number(st.kars) !== Number(once4.kars);
  if (fazlaSevkGecti) { olc("fazla sevk kaydedildi (bilgi — eksi stok kırpılmaz kuralı)", { kars: st.kars, mamul: st.mamul }); }

  // ── 5. Normal sevk 3 + tahsilat 300 (eşzamanlı, iki kullanıcı) ──
  await H.yenileHazir(actors.Satis.a.sayfa); await H.yenileHazir(actors.Muhasebe.a.sayfa);
  const once5 = await state();
  await Promise.all([H.sevk(actors.Satis.a.sayfa, 3).then((r) => yaz(`Satis · sevk 3: ${r}`)), H.tahsilat(actors.Muhasebe.a.sayfa, 300).then((r) => yaz(`Muhasebe · tahsilat 300: ${r}`))]);
  st = await butunluk("sevk 3 + tahsilat 300");
  check("sevk 3: karşılanan +3, mamul −3, müşteri borcu +300", [st.kars - once5.kars, st.mamul - once5.mamul, st.musteri_borc - once5.musteri_borc].map(Number), [3, -3, 300]);
  check("tahsilat 300: kasa +300", Number(st.kasa) - Number(once5.kasa), 300);

  // ── 6. Müşteri iadesi (Alış fişi 1 çift × 100). Satis'in cari / fiş yetkisi YOK → önce o dener (sonuç ölçülür, aşağıda); sonra Muhasebe
  // (cari + fiş yetkisi var, stok yetkisi yok — alış fişi mamul stoğu da yazar): kabul ya da ret ölçülür, ikisinde de yarım kayıt olmamalı.
  const once6 = await state();
  yaz(`Satis · müşteri iadesi denemesi: ${await iadeAlisFisi(actors.Satis.a.sayfa)}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Satis.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("Satis iade denemesi");
  // ÖLÇÜM (beklenti değil): cari kartındaki Alış / Satış Fişi düğmesi (265) ve kayıt kapısı (255 / 089) modül yetkisine BAKMAZ; sunucu
  // (b3a_yazma_koru) "herhangi bir modülde yazma yetkisi" arar. Satis'in stok / sipariş / üretim kaydetmesi var → kabul edilir. main (186) ile
  // aynı davranış; hangi yetkinin alış / iade fişi açabileceği KULLANICI KARARI (politika sorusu), hata diye düzeltilmedi.
  const satisIadeKabul = Number(st.fis_say) !== Number(once6.fis_say);
  olc("Satis (cari / fiş yetkisi yok, stok kaydetme var) iade fişi sunucuda", satisIadeKabul ? "KABUL — politika sorusu" : "RET");
  if (satisIadeKabul) check("Satis iadesi kabul: yarım kayıt yok — mamul +1, müşteri −100, fiş +1", [st.mamul - once6.mamul, st.musteri - once6.musteri, st.fis_say - once6.fis_say].map((x) => Math.round(Number(x) * 100) / 100), [1, -100, 1]);
  else check("Satis iadesi ret: hiçbir şey değişmedi", [st.mamul, st.musteri, st.fis_say].map(Number), [once6.mamul, once6.musteri, once6.fis_say].map(Number));
  await H.yenileHazir(actors.Muhasebe.a.sayfa);
  const once6b = await state();
  yaz(`Muhasebe · müşteri iadesi: ${await iadeAlisFisi(actors.Muhasebe.a.sayfa)}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Muhasebe.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("Muhasebe iade");
  const iadeKabul = Number(st.fis_say) !== Number(once6b.fis_say);
  olc("Muhasebe iadesi sunucuda", iadeKabul ? "KABUL" : "RET");
  if (iadeKabul) check("iade kabul: mamul +1, müşteri bakiyesi −100, karşılanan değişmez", [st.mamul - once6b.mamul, st.musteri - once6b.musteri, st.kars - once6b.kars].map((x) => Math.round(Number(x) * 100) / 100), [1, -100, 0]);
  else check("iade ret: hiçbir şey değişmedi (yarım kayıt yok)", [st.mamul, st.musteri, st.kasa].map(Number), [once6b.mamul, once6b.musteri, once6b.kasa].map(Number));

  // ── 7. Tahsilat iptali: Satis'in fiş silme yetkisi yok (önce o dener), sonra Muhasebe iptal eder ──
  const th = (await sql1("select id from public.stk_fis where tur = 'Tahsilat' and not iptal order by olusturma desc limit 1")).id;
  check("iptal edilecek tahsilat fişi bulundu", !!th, true);
  const once7 = await state();
  yaz(`Satis · tahsilat fişini silme denemesi: ${await H.fisSil(actors.Satis.a.sayfa, th)}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Satis.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("yetkisiz fiş silme denemesi");
  check("Satis silemedi: fiş geçerli, kasa / müşteri değişmedi", [(await sql1("select iptal from public.stk_fis where id = $1", [th])).iptal, Number(st.kasa), Number(st.musteri)], [false, Number(once7.kasa), Number(once7.musteri)]);
  yaz(`Muhasebe · tahsilat fişini iptal: ${await H.fisSil(actors.Muhasebe.a.sayfa, th)}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Muhasebe.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("tahsilat iptali");
  check("iptal: fiş iptal işaretli (silinmedi), kasa −300, müşteri bakiyesi +300", [(await sql1("select iptal from public.stk_fis where id = $1", [th])).iptal, Number(st.kasa) - Number(once7.kasa), Number(st.musteri) - Number(once7.musteri)], [true, -300, 300]);

  // ── 8. Döviz + Resmi defter: 10 USD tahsilat, Merkez Kasa'ya 350 TRY (kur 35) — Muhasebe ──
  await H.yenileHazir(actors.Muhasebe.a.sayfa);
  const once8 = await state();
  yaz(`Muhasebe · döviz tahsilat: ${await tahsilatDoviz(actors.Muhasebe.a.sayfa, { tutar: 10, pb: "USD", kasaTutar: 350, defter: "Resmi" })}`);
  yaz(`  ileti: ${(await H.iletiler(actors.Muhasebe.a.sayfa)).slice(0, 700)}`);
  st = await butunluk("döviz tahsilat");
  const usd = await H.q(DB, `select f.id, f.defter, f.para_birimi, f.kur::float, f.tutar::float, (select jsonb_agg(jsonb_build_object('pb', h.para_birimi, 'tutar', h.tutar, 'defter', h.defter, 'yon', h.yon, 'ek', h.ek)) from public.car_hareket h where h.fis_id = f.id) cari,
    (select jsonb_agg(k.veri) from public.kas_hareket k where k.fis_id = f.id) kasa
    from public.stk_fis f where f.tur = 'Tahsilat' and not f.iptal order by f.olusturma desc limit 1`).catch((e) => [{ hata: e.message }]);
  olc("döviz tahsilat fişi (başlık / cari / kasa satırları)", usd);
  check("döviz: kasa +350 TRY", Number(st.kasa) - Number(once8.kasa), 350);
  // Kur KASA satırında taşınır (338 `kur`, `cariTutar`, `cariPB`; 180 KUR kuralı: cariTutar × kur = kasa tutarı). Başlıktaki `kur` bu yolda
  // boş — cari ayağı USD olarak tutulur, çevrim yalnız kasa ayağında (182 §4 tablosu). İlk sürümdeki "başlık kur 35" beklentisi yanlıştı.
  const ks = usd[0] && usd[0].kasa && usd[0].kasa[0];
  check("döviz: fiş başlığı Resmi defter, USD 10", usd[0] && [usd[0].defter, usd[0].para_birimi, usd[0].tutar], ["Resmi", "USD", 10]);
  check("döviz: cari satırı USD 10 Alacak, Resmi", usd[0] && usd[0].cari && [usd[0].cari[0].pb, Number(usd[0].cari[0].tutar), usd[0].cari[0].yon, usd[0].cari[0].defter], ["USD", 10, "Alacak", "Resmi"]);
  check("döviz: kasa satırında kur 35, cariTutar 10 USD, 10 × 35 = 350 TRY", ks && [Number(ks.kur), Number(ks.cariTutar), ks.cariPB, Number(ks.tutar), Number(ks.cariTutar) * Number(ks.kur) === Number(ks.tutar)], [35, 10, "USD", 350, true]);
  olc("döviz: başlık kur alanı (bu yolda boş, kasa satırında taşınır)", usd[0] && usd[0].kur);

  // ── 9. Yetkisiz tahsilat: Uretim'in cari / muhasebe yetkisi yok ──
  await H.yenileHazir(actors.Uretim.a.sayfa);
  const once9 = await state();
  yaz(`Uretim · tahsilat 50 denemesi: ${await H.tahsilat(actors.Uretim.a.sayfa, 50)}`);
  const ileti9 = await H.iletiler(actors.Uretim.a.sayfa); yaz(`  ileti: ${ileti9.slice(0, 700)}`);
  st = await butunluk("yetkisiz tahsilat");
  check("Uretim tahsilat kaydedemedi: kasa / müşteri değişmedi", [Number(st.kasa), Number(st.musteri)], [Number(once9.kasa), Number(once9.musteri)]);
  olc("yetkisiz tahsilatta kullanıcıya görünen ileti / şerit", ileti9.slice(0, 200) || "(ileti yok)");

  // ── 10. Son: bütün kullanıcılarda bekleyen yazma şeridi ──
  for (const [name, x] of Object.entries(actors)) olc(`son şerit (${name})`, await x.a.sayfa.evaluate(() => { const m = document.body.innerText.match(/Buluta gönderilemeyen kayıt var:[^\n]*\n[^\n]*/); return m ? m[0].replace(/\n/g, " ") : "yok"; }));
  yaz(`SON ${JSON.stringify(await state())}`);
})().catch((e) => { fail++; yaz(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  yaz(`TOTAL ${pass} PASS ${fail} FAIL · ${olcum} ölçüm (geçti/kaldı sayılmaz)`);
  process.exitCode = fail ? 1 : 0;
});
