// 467 STOK–ÜRETİM ZİNCİRİ DENETİMİ — EK SENARYOLAR (10 Aralık). zincir-467-ek.js içine eval ile girer (aynı kapsam: dbKur, ac, olc, q, yaz…).
// BEKLENTİLER ELLE, fikstürden: SAT-9001 40:10 + 41:6 · reçete 0,5 m ZC Deri / çift (Tüm Bedenler) · işçilik 5 TRY/çift · ZC Deri açılış 20 m.
// Uygulamanın gösterdiği değer beklenti olarak KOPYALANMAZ; fark çıkarsa beklenti değiştirilmez, kanıt yazılır.

// ── Ek ölçümler ──
const ATAMA_SQL = `select a.id, a.beden_miktarlari b, a.miktar::float m, a.verildi_mi v, coalesce(a.tamamlandi_mi, false) t,
  a.ek -> 'verilenHammaddeler' ver, a.ek -> 'dusulenHammaddeler' dus, (a.ek ->> 'hammaddeDusuldu') hd, a.ek ->> 'kismiKalanKaynak' kaynak
  from public.uretim_atamalari a order by a.verilme_tarihi nulls last, a.id`;
const bedenTopla = (satirlar, kosul) => { const t = {}; for (const a of satirlar) if (kosul(a)) for (const [b, m] of Object.entries(a.b || {})) t[b] = r2((t[b] || 0) + (Number(m) || 0)); return t; };
const bedenTemiz = (o) => Object.fromEntries(Object.entries(o).filter(([, m]) => m !== 0).sort());
// Beden bazında: emir / verilen (tüm atamalar) / teslim alınan / ustada / yeniden dağıtılabilir (= emir − verilen). Sunucudan.
async function bedenDurumu(db) {
  const at = await q(db, ATAMA_SQL);
  const em = (await q(db, "select beden_miktarlari bm from public.uretim order by siparis_no limit 1"))[0];
  const emir = {}; for (const x of ((em && em.bm) || [])) emir[x.beden] = r2((emir[x.beden] || 0) + (Number(x.miktar) || 0));
  const verilen = bedenTopla(at, (a) => a.v), tamam = bedenTopla(at, (a) => a.v && a.t), ustada = bedenTopla(at, (a) => a.v && !a.t);
  const dagitilabilir = {}; for (const b of Object.keys(emir)) dagitilabilir[b] = r2(emir[b] - (verilen[b] || 0));
  return { emir: bedenTemiz(emir), verilen: bedenTemiz(verilen), tamam: bedenTemiz(tamam), ustada: bedenTemiz(ustada), dagitilabilir: Object.fromEntries(Object.entries(dagitilabilir).sort()), atama_say: at.length, at };
}
async function bedenDenet(db, ad, etiket, bek, notEk = []) {
  const d = await bedenDurumu(db);
  const sonuc = Object.entries(bek).map(([k, e]) => [k, d[k], e, JSON.stringify(d[k]) === JSON.stringify(e)]);
  const kotu = sonuc.filter((x) => !x[3]); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`  ▸ [${ad} · ${etiket} · BEDEN] emir ${JSON.stringify(d.emir)} verilen ${JSON.stringify(d.verilen)} tamam ${JSON.stringify(d.tamam)} ustada ${JSON.stringify(d.ustada)} dağıtılabilir ${JSON.stringify(d.dagitilabilir)} · atama ${d.atama_say}`);
  for (const a of d.at) yaz(`      atama ${a.id}: ${JSON.stringify(a.b)} m${a.m} verildi ${a.v} tamam ${a.t} · verilen ${kisa(JSON.stringify(a.ver), 160)} · düşülen ${JSON.stringify(a.dus)} · genel bayrak ${a.hd} · kaynak ${a.kaynak || "-"}`);
  yaz(`      ${kotu.length ? "✗" : "✓"} ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " — " + kotu.map(([k, g, e]) => `✗ ${k}: görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(e)}`).join(" ‖ ") : ""}`);
  for (const n of notEk) yaz(`      not: ${n}`);
  SONUC.push([ad, `${etiket} (beden)`, kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
  return d;
}
// Sahipsiz kayıt: emri olmayan atama / rezervasyon, adımı "verilmedi" iken açık atama, fiş satırı olmayan üretim fişi.
async function sahipsizDenet(db, ad, etiket) {
  const r = (await q(db, `select
    (select count(*) from public.uretim_atamalari a where not exists (select 1 from public.uretim u where u.id = a.uretim_id))::int atama_emirsiz,
    (select count(*) from public.stok_rezervasyonlari r where coalesce(r.uretim_no, '') <> '' and not exists (select 1 from public.uretim u where u.siparis_no = r.uretim_no))::int rez_emirsiz,
    (select count(*) from public.siparis_kalemleri k where planlama ->> 'tip' = 'Üretim' and not exists (select 1 from public.uretim u where u.siparis_no = k.planlama ->> 'referansNo'))::int kalem_bagsiz,
    (select count(*) from (select uretim_no, urun_id, renk, beden from public.stok_rezervasyonlari group by 1,2,3,4 having count(*) > 1) x)::int rez_cift`))[0];
  const ok = Object.values(r).every((x) => x === 0); if (ok) gecen += 1; else kalan += 1;
  yaz(`      ${ok ? "✓" : "✗"} sahipsiz / çift kayıt yok: ${JSON.stringify(r)}`);
  SONUC.push([ad, `${etiket} — sahipsiz/çift`, ok ? "✓ 1/1" : `✗ ${JSON.stringify(r)}`]);
}

// ── Ekran yardımcıları ──
// Planlama hücreleri: "kalan: N" + title "Elde: M" (mamul stoğu) — ekranın stoktan karşılanabilir / üretilecek bilgisi.
async function planlamaHucreleri(s) {
  await siparisKartiAc(s);
  const sel = () => s.locator("select:visible", { has: s.locator('option[value="Uretim"]') });
  if (!(await sel().count())) { await s.locator('[data-kart-bolum="planlama"]:visible').first().click().catch(() => {}); await s.waitForTimeout(600); }
  return s.evaluate(() => [...document.querySelectorAll('span[title^="Elde:"]')].filter((x) => x.offsetParent).map((x) => `${x.textContent.trim()} (${x.title})`).join(" · ") || "hücre yok");
}
async function planlaHazirla(s, miktarlar) {
  await siparisKartiAc(s);
  const sel = () => s.locator("select:visible", { has: s.locator('option[value="Uretim"]') });
  if (!(await sel().count())) { await s.locator('[data-kart-bolum="planlama"]:visible').first().click().catch(() => {}); await s.waitForTimeout(600); }
  if (!(await sel().count())) return null;
  await sel().first().selectOption("Uretim"); await s.waitForTimeout(400);
  const kutular = sel().first().locator("xpath=ancestor::tr[1]").locator('input[type="number"]');
  const n = await kutular.count(); for (let i = 0; i < n; i++) await kutular.nth(i).fill(String(miktarlar[i] ?? 0));
  await s.waitForTimeout(200);
  return s.locator("button:visible", { hasText: /^Onayla$/ }).first();
}
// İşi Ver, beden bazında + elle verilen (null: ekranın önerdiği kalır). Döner: önce görünen "kalan" etiketleri ve verilen kutusu değeri.
async function isiVerBeden(s, no, bedenler, verilen = null, personel = "zc-usta") {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  if (!(await sec.count())) return "personel seçici yok";
  const once = await s.evaluate(() => [...document.querySelectorAll('input[type="number"][max]')].filter((x) => x.offsetParent && x.closest("label"))
    .map((x) => { const l = x.closest("label"); return `${l.querySelector("span").textContent.trim()}=${x.value}/${(l.innerText.match(/kalan\s*([\d.,]+)/) || [])[1]}`; }).join(" "));
  if (bedenler) for (const [b, m] of Object.entries(bedenler)) {
    const kutu = s.locator("label", { has: s.locator(`span.mono:text-is("${b}")`) }).locator('input[type="number"][max]:visible').first();
    if (await kutu.count()) { await kutu.fill(String(m)); await kutu.blur().catch(() => {}); }
  }
  await sec.last().selectOption(personel); await s.waitForTimeout(400);
  const vk = s.locator("[data-verilen-kutusu]:visible");
  const verilenOnce = (await vk.count()) ? await vk.first().inputValue() : "kutu yok";
  if (verilen != null && (await vk.count())) { await vk.first().fill(String(verilen)); await vk.first().blur().catch(() => {}); await s.waitForTimeout(300); }
  const verilenSon = (await vk.count()) ? await vk.first().inputValue() : "kutu yok";
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3500);
  return `beden kutuları önce [${once}] → girilen ${JSON.stringify(bedenler || "hepsi")} · verilen kutusu önerisi ${verilenOnce} → ${verilenSon} · İşi Ver tıklandı`;
}
// İşi Ver formunda kalan (dağıtılabilir) etiketleri — kartı açıp yalnız okur.
async function isiVerKalanlari(s, no) {
  await uretimKartiAc(s, no);
  return s.evaluate(() => [...document.querySelectorAll('input[type="number"][max]')].filter((x) => x.offsetParent && x.closest("label"))
    .map((x) => { const l = x.closest("label"); return `${l.querySelector("span").textContent.trim()}:${(l.innerText.match(/kalan\s*([\d.,]+)/) || [])[1]}`; }).join(" ") || "İşi Ver formu yok");
}
// Teslim: ilk görünen teslim formunda SAĞLAM satırına beden bazında miktar (başlık sırasından).
async function teslimBeden(s, no, bedenler, bekleMs = 6000) {
  await uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const basliklar = (await f.locator("thead th").allInnerTexts()).map((x) => x.trim());
  const bedenSira = basliklar.slice(1).filter((x) => x !== "Σ");
  const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
  const n = await kutular.count();
  for (let i = 0; i < n && i < bedenSira.length; i++) { const m = bedenler[bedenSira[i]] ?? 0; await kutular.nth(i).fill(String(m)); await kutular.nth(i).blur().catch(() => {}); }
  await s.waitForTimeout(300); await dug.click(); await s.waitForTimeout(bekleMs);
  return `teslim formu bedenleri [${bedenSira.join(",")}] SAĞLAM kutusu ${n} → ${JSON.stringify(bedenler)} · Teslim Al tıklandı`;
}
// İş vermeyi iptal et (açık atama; sıra: kartta görünen ilk / ya da atama kimliği).
async function isVermeIptal(s, no, atamaId = null) {
  await uretimKartiAc(s, no);
  const sec = atamaId ? `[data-is-verme-iptal="${atamaId}"]:visible` : "[data-is-verme-iptal]:visible";
  for (let i = 0; i < 2 && !(await s.locator(sec).count()); i++) { const detay = s.getByText("detay / geri al"); if (await detay.count()) { await detay.last().click().catch(() => {}); await s.waitForTimeout(800); } }
  if (!(await s.locator(sec).count())) return "iş verme iptal düğmesi yok";
  const id = await s.locator(sec).first().getAttribute("data-is-verme-iptal");
  await s.locator(sec).first().click(); await s.waitForTimeout(600);
  const ozet = kisa(await s.locator(`[data-is-verme-iptal-onay="${id}"]`).innerText().catch(() => "onay kutusu yok"), 300);
  const ev = s.locator(`[data-is-verme-iptal-evet="${id}"]`); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(6000);
  return `atama ${id} · onay: "${ozet}"`;
}
const atamaIdleri = async (db) => (await q(db, "select id, beden_miktarlari b, verildi_mi v, coalesce(tamamlandi_mi,false) t from public.uretim_atamalari order by verilme_tarihi nulls last, id"));
const S0B = { ...BEK.S0, emir_say: 0, rez_say: 0, kalem_say: 2, plan: 0 };

Object.assign(SENARYO, {
  // ── P1 · STOKTAN KARŞILANAN + ÜRETİLECEK ──
  // 40 bedeninde 4 çift mamul (Sayım). Elle: 40 sipariş 10 → 4 stoktan (sevk), 6 üretilecek. Rezervasyon yalnız 6 × 0,5 = 3 m.
  P1: async () => { yaz("\n══ P1 stoktan + üretilecek ══"); const db = dbKur("p1"); mamulAcilis(db);
    const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
    yaz(`  ekran planlama hücreleri (sevkten önce): ${await planlamaHucreleri(s)}`);
    await olc(db, "P1", "başlangıç (40'ta 4 çift mamul)", { ...S0B, mamul: 4 }, s);
    await iletiSifirla(s); yaz(`  stoktan sevk 40:4: ${await sevk(s, 4)} · ileti: ${kisa(await iletiler(s), 200)}`);
    await olc(db, "P1", "4 çift stoktan karşılandı", { sip: 16, kars: 4, sevk: -4, mamul: 0, musteri: 400, musteri_borc: 400, emir_say: 0, rez: 0, deri: 20, deri_ayr: 0 }, s);
    yaz(`  ekran planlama hücreleri (sevkten sonra): ${await planlamaHucreleri(s)}`);
    await iletiSifirla(s); yaz(`  kalan 6 üretime: ${await planla(s, [6, 0])} · ileti: ${kisa(await iletiler(s), 200)}`);
    await olc(db, "P1", "6 çift üretime planlandı", { kars: 4, mamul: 0, emir_say: 1, emir: 6, rez: 3, rez_tuk: 0, deri: 20, deri_ayr: 3, deriSerbest: 17, kalem_say: 2, rez_say: 1 }, s, [],
      { "emir adedi = planlanan": "ölçüm: plan alanı planlanmış kalemin TÜM miktarını (10 = 4 karşılanan + 6) sayar", "rezervasyon = planlanan": "aynı neden — beklenen rez elle 6 × 0,5 = 3" });
    yaz(`  ekran planlama hücreleri (plandan sonra): ${await planlamaHucreleri(s)}`);
    await sahipsizDenet(db, "P1", "son");
    await a.tarayici.close(); await a.k.kapat(); },

  // ── P2 · PLANLAMA YANITI KAYBOLUR + KULLANICI YENİDEN DENER ──
  P2: async () => { yaz("\n══ P2 planlama yanıt kaybı + yeniden deneme ══"); const db = dbKur("p2");
    const d = yeniDurum(); d.yolMud = { re: /^rpc\/uretim_planla$/, kip: "kayip", say: 1 }; const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6 (yanıt kaybolur): ${await planla(s, [6, 0])} · istekler ${d.iz.join(" | ")} · ileti: ${kisa(await iletiler(s), 300)}`);
    yaz(`  ekran hücreleri kayıptan sonra: ${await planlamaHucreleri(s)} · defterler ${JSON.stringify(await defterler(s))}`);
    // Kullanıcı ekranda 40'ı hâlâ bekleyen (kalan 10) görürse yeniden planlar.
    const h = await planlamaHucreleri(s);
    if (/kalan: 10/.test(h)) { await iletiSifirla(s); yaz(`  ekran 40'ı planlanmamış gösteriyor → kullanıcı yeniden planladı: ${await planla(s, [6, 0])} · istekler ${d.iz.join(" | ")} · ileti: ${kisa(await iletiler(s), 300)}`); }
    else yaz("  ekran planlamayı gösteriyor → yeniden deneme yok");
    await olc(db, "P2", "yanıt kaybı + yeniden deneme", { ...BEK.S1, emir_say: 1, rez_say: 1 }, s);
    await sahipsizDenet(db, "P2", "son");
    await yenileHazir(s); await s.waitForTimeout(3000);
    await olc(db, "P2", "yenileme sonrası (ekran = sunucu)", { ...BEK.S1, emir_say: 1, rez_say: 1 }, s);
    await a.tarayici.close(); await a.k.kapat(); },

  // ── P3 · İKİ CİHAZ AYNI KALEMİ AYNI ANDA PLANLAR ──
  P3: async () => { yaz("\n══ P3 iki cihaz aynı anda planlama ══"); const db = dbKur("p3");
    let birak; const kapi = new Promise((r) => { birak = r; });
    const dA = yeniDurum(), dB = yeniDurum(); dA.yolMud = { re: /^rpc\/uretim_planla$/, kip: "kapi", say: 1, kapi }; dB.yolMud = { re: /^rpc\/uretim_planla$/, kip: "kapi", say: 1, kapi };
    const A = await ac(db, dA), B = await ac(db, dB);
    const bA = await planlaHazirla(A.sayfa, [6, 0]), bB = await planlaHazirla(B.sayfa, [6, 0]);
    if (!bA || !bB) { yaz(`  hazırlanamadı A ${!!bA} B ${!!bB}`); SONUC.push(["P3", "-", "ölçülemedi: form"]); olculemeyen += 1; }
    else { await Promise.all([bA.click(), bB.click()]); await bekle(1500); birak(); await bekle(6000);
      yaz(`  A istekler ${dA.iz.join(" | ")} · ileti ${kisa(await iletiler(A.sayfa), 300)}`);
      yaz(`  B istekler ${dB.iz.join(" | ")} · ileti ${kisa(await iletiler(B.sayfa), 300)}`); }
    await olc(db, "P3", "iki cihaz aynı anda 40:6", { ...BEK.S1, emir_say: 1, rez_say: 1 }, [{ ad: "A", sayfa: A.sayfa }, { ad: "B", sayfa: B.sayfa }]);
    await sahipsizDenet(db, "P3", "son");
    yaz(`  A ekran hücreleri: ${await planlamaHucreleri(A.sayfa)} · B: ${await planlamaHucreleri(B.sayfa)}`);
    await A.tarayici.close(); await A.k.kapat(); await B.tarayici.close(); await B.k.kapat(); },

  // ── P4 / P5 · PLANLAMA İSTEĞİ YOLDA, TARAYICI KAPANIR ──
  // P4: sunucu işler, yanıt dönmez (asili). P5: istek sunucuya ulaşmaz (dus). Yeniden açılışta tek emir / hiç emir, sahipsiz rezervasyon yok.
  P4: async () => planKapanis("P4", "asili"),
  P5: async () => planKapanis("P5", "dus"),

  // ── V1 · ÇOK BEDEN İŞİ VER + KISMİ TESLİM + İPTAL + YENİDEN DAĞITIM ──
  V1: async () => { yaz("\n══ V1 çok beden İşi Ver ══"); const db = dbKur("v1");
    let d = yeniDurum(); let a = await ac(db, d); const s = () => a.sayfa;
    yaz(`  planla 40:6 41:4: ${await planla(s(), [6, 4])} · ileti: ${kisa(await iletiler(s()), 200)}`);
    await olc(db, "V1", "planlandı 10 (40:6 41:4)", { sip: 16, plan: 10, emir_say: 1, emir: 10, rez: 5, rez_tuk: 0, deri: 20, deri_ayr: 5, deriSerbest: 15, kalem_say: 4, rez_say: 1 }, s());
    const no = await emirNo(db);
    await iletiSifirla(s()); yaz(`  İşi Ver 40:4 41:2, verilen 3 m: ${await isiVerBeden(s(), no, { 40: 4, 41: 2 }, 3)} · ileti: ${kisa(await iletiler(s()), 200)}`);
    await olc(db, "V1", "iş verildi 6 (40:4 41:2)", { emir: 10, ustada: 6, tamam: 0, rez: 5, rez_tuk: 0, deri: 20, deri_ayr: 5 }, s());
    await bedenDenet(db, "V1", "iş verildi", { emir: { 40: 6, 41: 4 }, verilen: { 40: 4, 41: 2 }, ustada: { 40: 4, 41: 2 }, tamam: {}, dagitilabilir: { 40: 2, 41: 2 }, atama_say: 1 },
      [`ekran İşi Ver kalanları: ${await isiVerKalanlari(s(), no)}`]);
    await iletiSifirla(s()); yaz(`  teslim 40:3: ${await teslimBeden(s(), no, { 40: 3 })} · ileti: ${kisa(await iletiler(s()), 300)}`);
    // Elle: elle verilen 3 m İLK teslimde tamamı düşer (40:3 için reçete 1,5 m olurdu). Rezervasyon 5 → tüketilen 3, kalan ihtiyaç 2.
    await olc(db, "V1", "kısmi teslim 40:3", { tamam: 3, ustada: 3, giris: 3, mamul: 3, tuketim: -3, deri: 17, rez: 5, rez_tuk: 3, kalanIht: 2, deri_ayr: 2, deriSerbest: 15, iscilik: 15 }, s());
    await bedenDenet(db, "V1", "kısmi teslim", { verilen: { 40: 4, 41: 2 }, tamam: { 40: 3 }, ustada: { 40: 1, 41: 2 }, dagitilabilir: { 40: 2, 41: 2 }, atama_say: 2 },
      [`ekran İşi Ver kalanları: ${await isiVerKalanlari(s(), no)}`]);
    await iletiSifirla(s()); yaz(`  kalan dağıtım 40:2 41:2, verilen 2 m: ${await isiVerBeden(s(), no, { 40: 2, 41: 2 }, 2)} · ileti: ${kisa(await iletiler(s()), 200)}`);
    await olc(db, "V1", "kalan da verildi", { tamam: 3, ustada: 7, deri: 17, rez_tuk: 3, kalanIht: 2 }, s());
    const at = await atamaIdleri(db); const yeni = at.filter((x) => x.v && !x.t).find((x) => x.b && Number(x.b["41"]) === 2 && Number(x.b["40"]) === 2);
    await bedenDenet(db, "V1", "kalan verildi", { verilen: { 40: 6, 41: 4 }, ustada: { 40: 3, 41: 4 }, dagitilabilir: { 40: 0, 41: 0 }, atama_say: 3 });
    await iletiSifirla(s()); yaz(`  ikinci işin (40:2 41:2) iptali: ${await isVermeIptal(s(), no, yeni ? yeni.id : null)} · ileti: ${kisa(await iletiler(s()), 300)}`);
    // Elle: iptal stok yazmaz (verilen 2 m hiç düşülmemişti) → deri 17; dağıtılabilir 40:2 41:2 geri gelir.
    await olc(db, "V1", "ikinci iş iptal", { tamam: 3, ustada: 3, deri: 17, rez_tuk: 3, kalanIht: 2, tuketim: -3 }, s());
    await bedenDenet(db, "V1", "ikinci iş iptal", { verilen: { 40: 4, 41: 2 }, ustada: { 40: 1, 41: 2 }, dagitilabilir: { 40: 2, 41: 2 }, atama_say: 2 },
      [`ekran İşi Ver kalanları: ${await isiVerKalanlari(s(), no)}`]);
    await sahipsizDenet(db, "V1", "son");
    await a.tarayici.close(); await a.k.kapat(); },

  // ── E1 · ELLE VERİLEN ≠ REÇETE: tamamı İLK teslimde düşülür ──
  // 6 çift, reçete 3 m; ustaya elle 4 m verilir. Teslim 2 → 4 m düşer (reçete 2 × 0,5 = 1 m DEĞİL). Kalan 4 teslimde deri düşmez.
  EV1: async () => { yaz("\n══ EV1 elle verilen 4 m (reçete 3 m) ══"); const db = dbKur("ev1");
    const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
    await iletiSifirla(s); yaz(`  İşi Ver 6, elle verilen 4 m: ${await isiVerBeden(s, no, null, 4)} · ileti: ${kisa(await iletiler(s), 200)}`);
    await olc(db, "EV1", "iş verildi (verilen 4)", { ...BEK.S2 }, s);
    await bedenDenet(db, "EV1", "iş verildi", { ustada: { 40: 6 }, atama_say: 1 });
    await iletiSifirla(s); yaz(`  teslim 2: ${await teslimBeden(s, no, { 40: 2 })} · ileti: ${kisa(await iletiler(s), 300)}`);
    const atla = { "rezervasyonun tüketileni = emrin hammadde tüketimi": "elle fazla verilen 1 m: rezervasyon 3 m'yi aşamaz, fazlası serbest stoktan — beklenen rez_tuk 3, tüketim −4 ayrı ayrı denetlenir" };
    await olc(db, "EV1", "ilk teslim 2 (elle verilenin tamamı)", { tamam: 2, ustada: 4, giris: 2, mamul: 2, tuketim: -4, deri: 16, rez: 3, rez_tuk: 3, kalanIht: 0, deri_ayr: 0, deriSerbest: 16, iscilik: 10 }, s, [], atla);
    await bedenDenet(db, "EV1", "ilk teslim", { tamam: { 40: 2 }, ustada: { 40: 4 }, atama_say: 2 });
    await iletiSifirla(s); yaz(`  kalan 4 teslim: ${await teslimBeden(s, no, { 40: 4 })} · ileti: ${kisa(await iletiler(s), 300)}`);
    await olc(db, "EV1", "kalan 4 teslim (deri düşmez)", { tamam: 6, ustada: 0, giris: 6, mamul: 6, tuketim: -4, deri: 16, rez_tuk: 3, kalanIht: 0, iscilik: 30 }, s, [], atla);
    yaz(`  stok hareketleri (deri): ${JSON.stringify(await q(db, "select h.miktar::float m, f.id fis, h.ek ->> 'uretimFisAdi' ad from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where h.urun_id = 'zc-deri' and f.tur = 'Üretim' order by h.id"))}`);
    await sahipsizDenet(db, "EV1", "son");
    await a.tarayici.close(); await a.k.kapat(); },

  // ── G1 · TAM GERİ ALMA, sıra A: teslim geri al → iş verme iptal → plan geri al → başlangıç ──
  GA1: async () => tamGeriAlma("GA1", "A"),
  // ── G2 · sıra B: kısmi teslimin kalan işini iptal → teslim geri al → plan geri al ──
  GA2: async () => tamGeriAlma("GA2", "B"),

  // ── K1 · İŞİ VER YANITI KAYBOLUR (sunucu işler) → yenileme → kullanıcı ekrana göre davranır ──
  IK1: async () => isVerKesinti("IK1", "kayip"),
  // ── K2 · İKİ CİHAZ AYNI İŞİ AYNI ANDA VERİR ──
  IK2: async () => { yaz("\n══ IK2 iki cihaz aynı işi verir ══"); const db = dbKur("ik2");
    let d0 = yeniDurum(); let a0 = await ac(db, d0); yaz(`  planla 40:6: ${await planla(a0.sayfa, [6, 0])}`); const no = await emirNo(db); await a0.tarayici.close(); await a0.k.kapat();
    let birak; const kapi = new Promise((r) => { birak = r; });
    const dA = yeniDurum(), dB = yeniDurum(); dA.yolIzle = dB.yolIzle = /./;
    const A = await ac(db, dA), B = await ac(db, dB);
    // İki cihazda form doldurulur, düğmeler aynı anda basılır.
    const hazirla = async (s) => { await uretimKartiAc(s, no); const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
      if (!(await sec.count())) return null; await sec.last().selectOption("zc-usta"); await s.waitForTimeout(400); return s.locator('button:has-text("İşi Ver"):visible').last(); };
    const bA = await hazirla(A.sayfa), bB = await hazirla(B.sayfa);
    if (bA && bB) { await Promise.all([bA.click(), bB.click()]); await bekle(7000); }
    yaz(`  A istekler ${dA.iz.join(" | ").slice(0, 900)} · ileti ${kisa(await iletiler(A.sayfa), 300)}`);
    yaz(`  B istekler ${dB.iz.join(" | ").slice(0, 900)} · ileti ${kisa(await iletiler(B.sayfa), 300)}`);
    await olc(db, "IK2", "iki cihaz aynı anda İşi Ver 6", { ...BEK.S2, emir_say: 1 }, [{ ad: "A", sayfa: A.sayfa }, { ad: "B", sayfa: B.sayfa }]);
    await bedenDenet(db, "IK2", "iki cihaz", { verilen: { 40: 6 }, ustada: { 40: 6 }, dagitilabilir: { 40: 0 }, atama_say: 1 });
    await sahipsizDenet(db, "IK2", "son");
    await A.tarayici.close(); await A.k.kapat(); await B.tarayici.close(); await B.k.kapat(); },
});

async function planKapanis(ad, kip) {
  yaz(`\n══ ${ad} planlama isteği yolda, tarayıcı kapanır (${kip}) ══`); const db = dbKur(ad.toLowerCase());
  const d = yeniDurum(); d.yolMud = { re: /^rpc\/uretim_planla$/, kip, say: 1 }; const a = await ac(db, d);
  yaz(`  planla 40:6: ${await planla(a.sayfa, [6, 0])} · istekler ${d.iz.join(" | ")}`);
  const g = await a.sayfa.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); } return { ls, depo: { ...(window.__depo || {}) } }; });
  yaz(`  kapanış anı defterler ${JSON.stringify(await defterler(a.sayfa))}`);
  await a.tarayici.close(); await a.k.kapat();
  const bek = kip === "asili" ? { ...BEK.S1, emir_say: 1, rez_say: 1 } : { ...S0B };
  await olc(db, ad, "tarayıcı kapandı", bek);
  const d2 = yeniDurum(); d2.yolIzle = /^rpc\/uretim_planla$/; const b = await ac(db, d2, g); await b.sayfa.waitForTimeout(15000);
  yaz(`  yeniden açılış: defterler ${JSON.stringify(await defterler(b.sayfa))} · istekler ${d2.iz.join(" | ") || "-"} · ekran hücreleri ${await planlamaHucreleri(b.sayfa)}`);
  await olc(db, ad, "yeniden açılış (15 sn)", bek, b.sayfa);
  const h = await planlamaHucreleri(b.sayfa);
  if (/kalan: 10/.test(h)) { await iletiSifirla(b.sayfa); yaz(`  ekran 40'ı bekleyen gösteriyor → kullanıcı planladı: ${await planla(b.sayfa, [6, 0])} · ileti ${kisa(await iletiler(b.sayfa), 200)}`);
    await olc(db, ad, "kullanıcı yeniden planladı", { ...BEK.S1, emir_say: 1, rez_say: 1 }, b.sayfa); }
  await sahipsizDenet(db, ad, "son");
  await b.tarayici.close(); await b.k.kapat();
}

async function tamGeriAlma(ad, sira) {
  yaz(`\n══ ${ad} tam geri alma (sıra ${sira}) ══`); const db = dbKur(ad.toLowerCase());
  let d = yeniDurum(); let a = await ac(db, d); const s = () => a.sayfa;
  yaz(`  planla 40:6: ${await planla(s(), [6, 0])}`); const no = await emirNo(db);
  yaz(`  İşi Ver 6, verilen 3 m: ${await isiVerBeden(s(), no, null, 3)}`);
  yaz(`  teslim 4: ${await teslimBeden(s(), no, { 40: 4 })} · ileti ${kisa(await iletiler(s()), 200)}`);
  await olc(db, ad, "kısmi teslim 4 (başlangıç noktası)", BEK.S3, s());
  const fisOnce = await fisDurumu(db);
  if (sira === "A") {
    await iletiSifirla(s()); yaz(`  1) teslim geri al: ${await geriAlAyniOturum(s(), no)} · ileti ${kisa(await iletiler(s()), 300)} · üretim fişi ${await fisDurumu(db)}`);
    // Elle: fiş iptali 3 m'yi, 4 mamulü, 20 TRY'yi ve rezervasyon tüketimini geri yazar; atama 6 çift ustada.
    await olc(db, ad, "1) teslim geri alındı", { ...BEK.S2, giris: 0, tuketim: 0, iscilik: 0, fis_iptal: 1 }, s());
    await bedenDenet(db, ad, "1) teslim geri alındı", { ustada: { 40: 6 }, tamam: {}, dagitilabilir: { 40: 0 } });
    await iletiSifirla(s()); yaz(`  2) iş verme iptal: ${await isVermeIptal(s(), no)} · ileti ${kisa(await iletiler(s()), 300)}`);
    await olc(db, ad, "2) iş verme iptal", { ...BEK.S1, ustada: 0, tamam: 0, giris: 0, tuketim: 0, iscilik: 0, fis_iptal: 1 }, s());
    await bedenDenet(db, ad, "2) iş verme iptal", { ustada: {}, dagitilabilir: { 40: 6 }, atama_say: 0 });
  } else {
    await iletiSifirla(s()); yaz(`  1) kalan işin (2 çift) iptali: ${await isVermeIptal(s(), no)} · ileti ${kisa(await iletiler(s()), 300)}`);
    // Elle: iptal stok yazmaz; elle verilen 3 m ilk teslimde düşüldü → deri 17 kalır (2 çiftlik malzeme personelde, kayıtsız).
    await olc(db, ad, "1) kalan iş iptal", { ...BEK.S3, ustada: 0, kalanUretim: 2 }, s());
    await bedenDenet(db, ad, "1) kalan iş iptal", { ustada: {}, tamam: { 40: 4 }, dagitilabilir: { 40: 2 }, atama_say: 1 });
    await iletiSifirla(s()); yaz(`  2) teslim geri al: ${await geriAlAyniOturum(s(), no)} · ileti ${kisa(await iletiler(s()), 300)} · üretim fişi ${await fisDurumu(db)}`);
    await olc(db, ad, "2) teslim geri alındı", { ...BEK.S1, ustada: 0, tamam: 0, giris: 0, tuketim: 0, iscilik: 0, fis_iptal: 1 }, s());
    await bedenDenet(db, ad, "2) teslim geri alındı", { ustada: {}, tamam: {} });
  }
  await iletiSifirla(s()); yaz(`  3) plan geri al (emir sil): ${await emirSil(s(), no)} · ileti ${kisa(await iletiler(s()), 300)}`);
  // Elle: başlangıç bakiyeleri; iptal edilmiş üretim fişi kayıtta kalır (fis_iptal 1), çöpte emir kaydı.
  const cop = (await q(db, "select count(*)::int n from public.cop where tur = 'uretim'"))[0].n;
  await olc(db, ad, "3) plan geri alındı → başlangıç", { ...S0B, fis_iptal: 1, ustada: 0, tamam: 0 }, s(), [`üretim fişleri önce ${fisOnce} → ${await fisDurumu(db)} · çöpte üretim kaydı ${cop}`]);
  await sahipsizDenet(db, ad, "son");
  await a.tarayici.close(); await a.k.kapat();
}

async function isVerKesinti(ad, kip) {
  yaz(`\n══ ${ad} İşi Ver yanıtı kaybolur (${kip}) ══`); const db = dbKur(ad.toLowerCase());
  const d0 = yeniDurum(); const a0 = await ac(db, d0); yaz(`  planla 40:6: ${await planla(a0.sayfa, [6, 0])}`); const no = await emirNo(db); await a0.tarayici.close(); await a0.k.kapat();
  // İşi Ver'in yazmaları önce izlenir; ilk yazma (hangi yol olursa) sunucuda işlenir, yanıtı kaybolur.
  const d = yeniDurum(); d.yolMud = { re: /^(uretim|uretim_atamalari|rpc\/[a-z_]*(alt|atama|uretim|is_ver)[a-z_]*)(\?|$)/, kip, say: 1 }; d.yolIzle = /./;
  const a = await ac(db, d); const s = a.sayfa;
  yaz(`  İşi Ver 6: ${await isiVerBeden(s, no, null, 3)} · istekler ${d.iz.join(" | ").slice(0, 900)} · ileti ${kisa(await iletiler(s), 300)} · defterler ${JSON.stringify(await defterler(s))}`);
  await bekle(15000);
  yaz(`  15 sn sonra istekler ${d.iz.slice(-6).join(" | ").slice(0, 900)} · defterler ${JSON.stringify(await defterler(s))}`);
  await olc(db, ad, "yanıt kaybından sonra (sunucu)", { ...BEK.S2, emir_say: 1 }, s);
  await bedenDenet(db, ad, "yanıt kaybı", { verilen: { 40: 6 }, ustada: { 40: 6 }, atama_say: 1 });
  await yenileHazir(s); await s.waitForTimeout(3000);
  const kalanlar = await isiVerKalanlari(s, no);
  yaz(`  yenileme sonrası ekran İşi Ver kalanları: ${kalanlar}`);
  if (!/İşi Ver formu yok/.test(kalanlar) && /40:6/.test(kalanlar)) { await iletiSifirla(s); yaz(`  ekran işi verilmemiş gösteriyor → kullanıcı yeniden verdi: ${await isiVerBeden(s, no, null, 3)} · ileti ${kisa(await iletiler(s), 300)}`); }
  await olc(db, ad, "son (yenileme + kullanıcı)", { ...BEK.S2, emir_say: 1 }, s);
  await bedenDenet(db, ad, "son", { verilen: { 40: 6 }, ustada: { 40: 6 }, atama_say: 1 });
  await sahipsizDenet(db, ad, "son");
  await a.tarayici.close(); await a.k.kapat();
}

// ════ 2. TUR (aynı gün): ilk turun ölçüm/araç açıkları kapatıldı ════
// Teslimi geri al 1.744.29x'ten beri ONAY ister ([data-teslim-geri-al] → [data-teslim-geri-al-evet]); ilk turdaki yardımcı (zincir-dort-bolum
// geriAlAyniOturum) onayı basmıyordu → GA1/GA2 geri alma hiç yapılmadı (araç açığı, uygulama hatası değil). Burada onay basılır.
async function teslimGeriAl(s, no, atamaId = null) {
  await uretimKartiAc(s, no);
  const sec = atamaId ? `[data-teslim-geri-al="${atamaId}"]:visible` : "[data-teslim-geri-al]:visible";
  for (let i = 0; i < 2 && !(await s.locator(sec).count()); i++) { const detay = s.getByText("detay / geri al"); if (await detay.count()) { await detay.last().click().catch(() => {}); await s.waitForTimeout(800); } }
  if (!(await s.locator(sec).count())) return "teslimi geri al düğmesi yok";
  const id = await s.locator(sec).first().getAttribute("data-teslim-geri-al");
  await s.locator(sec).first().click(); await s.waitForTimeout(600);
  const onay = kisa(await s.locator("[data-teslim-geri-al-onay]:visible").first().innerText().catch(() => "onay kutusu yok"), 300);
  const ev = s.locator("[data-teslim-geri-al-evet]:visible"); const n = await ev.count(); if (n) await ev.first().click();
  await s.waitForTimeout(7000);
  return `atama ${id} · onay "${onay}" · Evet ${n}`;
}
// Silmeyi dener ve panelde ne yazdığını okur (engel metni ya da "Evet, Sil").
async function emirSilDene(s, no) {
  await uretimKartiAc(s, no);
  const m = await O.sagTikSec(s, "[data-uretim-kart-serit]", "sil"); await s.waitForTimeout(800);
  const panel = kisa(await s.evaluate(() => { const x = [...document.querySelectorAll("div")].filter((d) => d.offsetParent && /silinemez|Evet, Sil|İş vermeyi iptal|silmek/i.test(d.innerText) && d.innerText.length < 700);
    x.sort((a, b) => a.innerText.length - b.innerText.length); return x.length ? x[0].innerText : "panel metni bulunamadı"; }), 500);
  const tik = await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); return !!b; });
  await s.waitForTimeout(5000);
  return { metin: `sağ tık sil: ${m} · panel: "${panel}" · Evet, Sil: ${tik}`, tik };
}
const fisIptalSay = async (db) => (await q(db, "select count(*) filter (where iptal)::int n from public.stk_fis where tur = 'Üretim'"))[0].n;

async function tamGeriAlma2(ad, sira) {
  yaz(`\n══ ${ad} tam geri alma (sıra ${sira}, onaylı) ══`); const db = dbKur(ad.toLowerCase());
  const d = yeniDurum(); const a = await ac(db, d); const s = () => a.sayfa;
  yaz(`  planla 40:6: ${await planla(s(), [6, 0])}`); const no = await emirNo(db);
  yaz(`  İşi Ver 6, verilen 3 m: ${await isiVerBeden(s(), no, null, 3)}`);
  yaz(`  teslim 4: ${await teslimBeden(s(), no, { 40: 4 })} · ileti ${kisa(await iletiler(s()), 200)}`);
  await olc(db, ad, "kısmi teslim 4 (başlangıç noktası)", BEK.S3, s());
  const silOnce = await emirSilDene(s(), no);
  yaz(`  0) teslim varken silme denemesi: ${silOnce.metin}`);
  await olc(db, ad, "0) teslim varken silme reddi (değişmez)", BEK.S3, s());
  // Elle: teslim geri alınınca 4 çiftin mamulü, 3 m (elle verilen tamamı), 20 TRY ve rezervasyon tüketimi geri döner; iş tekrar ustada sayılır.
  const geri = async (adim) => { await iletiSifirla(s()); yaz(`  ${adim} teslim geri al: ${await teslimGeriAl(s(), no)} · ileti ${kisa(await iletiler(s()), 300)} · üretim fişi ${await fisDurumu(db)}`); };
  const iptal = async (adim) => { await iletiSifirla(s()); yaz(`  ${adim} iş verme iptal: ${await isVermeIptal(s(), no)} · ileti ${kisa(await iletiler(s()), 300)}`); };
  const GERIDE = { giris: 0, tuketim: 0, iscilik: 0, mamul: 0, deri: 20, rez: 3, rez_tuk: 0, kalanIht: 3, deri_ayr: 3, deriSerbest: 17, tamam: 0, fis_iptal: 1 };
  if (sira === "A") {
    await geri("1)"); await olc(db, ad, "1) teslim geri alındı", { ...GERIDE, ustada: 6 }, s());
    await bedenDenet(db, ad, "1) teslim geri alındı", { ustada: { 40: 6 }, tamam: {}, dagitilabilir: { 40: 0 } });
    await iptal("2)"); await olc(db, ad, "2) iş verme iptal (kalan)", { ...GERIDE }, s());
    // ilk iptal kalan (açık) atamalardan birini kaldırır; ustada kalan varsa o da kaldırılır
    for (let i = 0; i < 2 && (await bedenDurumu(db)).at.some((x) => x.v && !x.t); i++) await iptal(`2${"bc"[i]})`);
    await olc(db, ad, "2) tüm işler iptal", { ...GERIDE, ustada: 0 }, s());
    await bedenDenet(db, ad, "2) tüm işler iptal", { ustada: {}, dagitilabilir: { 40: 6 }, atama_say: 0 });
  } else {
    await iptal("1)"); await olc(db, ad, "1) kalan iş (2) iptal — stok değişmez", { ...BEK.S3, ustada: 0 }, s());
    await bedenDenet(db, ad, "1) kalan iş iptal", { ustada: {}, tamam: { 40: 4 }, dagitilabilir: { 40: 2 }, atama_say: 1 });
    await geri("2)"); await olc(db, ad, "2) teslim geri alındı (iş tekrar ustada 4)", { ...GERIDE, ustada: 4 }, s());
    await bedenDenet(db, ad, "2) teslim geri alındı", { ustada: { 40: 4 }, tamam: {}, dagitilabilir: { 40: 2 }, atama_say: 1 });
    await iptal("3)"); await olc(db, ad, "3) iş verme iptal (4)", { ...GERIDE, ustada: 0 }, s());
  }
  const sil = await emirSilDene(s(), no);
  yaz(`  son) plan geri al (emir sil): ${sil.metin} · ileti ${kisa(await iletiler(s()), 300)}`);
  const cop = (await q(db, "select count(*)::int n from public.cop where tur = 'uretim'"))[0].n;
  await olc(db, ad, "son) plan geri alındı → başlangıç bakiyeleri", { ...S0B, fis_iptal: 1, ustada: 0, tamam: 0 }, s(), [`üretim fişleri ${await fisDurumu(db)} · çöpte üretim kaydı ${cop}`]);
  yaz(`  iptal izleri: ${JSON.stringify(await q(db, "select f.id, f.iptal, count(h.id)::int satir, count(h.id) filter (where h.iptal)::int iptal_satir from public.stk_fis f left join public.stk_hareket h on h.fis_id = f.id where f.tur = 'Üretim' group by 1,2 order by 1"))}`);
  await sahipsizDenet(db, ad, "son");
  await a.tarayici.close(); await a.k.kapat();
}

// V2/V3: İşi Ver'de beden kutusu elle değiştirilince toplam adet METİN olarak toplanıyor mu (310 atamaHammaddeleri: t + (x || 0),
// bedenGirisleri e.target.value dizesi). Elle verilen kutusu BOŞ bırakılır (dokunulmayan hücrede reçete beklentisi gönderilir — en sık kullanım).
// Elle: V2 40:4 + 41:2 = 6 çift → 3 m; V3 40:4 (değişti) + 41:4 (dokunulmadı) = 8 çift → 4 m. İlk teslim (V2 40:3): elle verilenin tamamı düşer.
async function bedenDize(ad, girilen, bekVerilen, teslimB, bekDeri) {
  yaz(`\n══ ${ad} İşi Ver beden kutusu değişti, verilen kutusu boş ══`); const db = dbKur(ad.toLowerCase());
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
  yaz(`  planla 40:6 41:4: ${await planla(s, [6, 4])}`); const no = await emirNo(db);
  await uretimKartiAc(s, no);
  for (const [b, m] of Object.entries(girilen)) { const kutu = s.locator("label", { has: s.locator(`span.mono:text-is("${b}")`) }).locator('input[type="number"][max]:visible').first(); await kutu.fill(String(m)); await kutu.blur().catch(() => {}); }
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }); await sec.last().selectOption("zc-usta"); await s.waitForTimeout(500);
  const ekran = await s.evaluate(() => [...document.querySelectorAll("[data-verilen-kutusu]")].filter((x) => x.offsetParent).map((x) => `${x.getAttribute("data-verilen-kutusu")} placeholder=${x.placeholder} title="${x.title}" yan="${(x.parentElement.innerText || "").trim()}"`).join(" ; "));
  yaz(`  ekranda verilen kutusu (önce): ${ekran}`);
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3500);
  yaz(`  İşi Ver ${JSON.stringify(girilen)} · ileti ${kisa(await iletiler(s), 200)}`);
  const v = (await q(db, "select ek -> 'verilenHammaddeler' -> 'zc-deri|Siyah|Standart' v, beden_miktarlari b from public.uretim_atamalari order by verilme_tarihi limit 1"))[0] || {};
  const vv = v.v || {}; const ok = Math.abs((vv.verilen ?? -1) - bekVerilen) < 1e-6 && Math.abs((vv.beklenen ?? -1) - bekVerilen) < 1e-6;
  if (ok) gecen += 1; else kalan += 1;
  yaz(`      ${ok ? "✓" : "✗"} işe yazılan ZC Deri: verilen ${vv.verilen} beklenen ${vv.beklenen} · elle beklenen ${bekVerilen} (beden ${JSON.stringify(v.b)})`);
  SONUC.push([ad, "İşi Ver: verilen/beklenen = reçete", ok ? "✓ 1/1" : `✗ verilen ${vv.verilen} / beklenen ${vv.beklenen} (elle ${bekVerilen})`]);
  await iletiSifirla(s); yaz(`  teslim ${JSON.stringify(teslimB)}: ${await teslimBeden(s, no, teslimB)} · ileti ${kisa(await iletiler(s), 300)}`);
  await olc(db, ad, `ilk teslim ${JSON.stringify(teslimB)}`, { deri: bekDeri, tuketim: r2(bekDeri - 20) }, s);
  await a.tarayici.close(); await a.k.kapat();
}

Object.assign(SENARYO, {
  GB1: async () => tamGeriAlma2("GB1", "A"),
  GB2: async () => tamGeriAlma2("GB2", "B"),
  V2: async () => bedenDize("V2", { 40: 4, 41: 2 }, 3, { 40: 3 }, 17),
  V3: async () => bedenDize("V3", { 40: 4 }, 4, { 40: 4 }, 16),
});

// P1E · PLANLAMA EKRANI: matris hücreleri ("kalan: N", title "Elde: M") yalnız Tip seçilince çiziliyor olabilir (1. turda "hücre yok").
// Tip "Üretilecek" seçilir, hücre + kutular okunur, Onaylanmadan çıkılır. Elle: sevkten önce 40 kalan 10 / elde 4; sevkten sonra kalan 6 / elde 0.
async function planlamaEkrani(s) {
  await siparisKartiAc(s);
  const sel = () => s.locator("select:visible", { has: s.locator('option[value="Uretim"]') });
  if (!(await sel().count())) { await s.locator('[data-kart-bolum="planlama"]:visible').first().click().catch(() => {}); await s.waitForTimeout(600); }
  if (!(await sel().count())) return "tip seçici yok";
  const once = await s.evaluate(() => [...document.querySelectorAll('span[title^="Elde:"]')].filter((x) => x.offsetParent).map((x) => `${x.textContent.trim()} (${x.title})`).join(" · ") || "-");
  await sel().first().selectOption("Uretim"); await s.waitForTimeout(500);
  const sonra = await s.evaluate(() => [...document.querySelectorAll('span[title^="Elde:"]')].filter((x) => x.offsetParent).map((x) => `${x.textContent.trim()} (${x.title})`).join(" · ") || "-");
  const satir = kisa(await sel().first().locator("xpath=ancestor::tr[1]").innerText().catch(() => ""), 200);
  const kutular = await sel().first().locator("xpath=ancestor::tr[1]").locator('input[type="number"]').evaluateAll((x) => x.map((e) => `${e.value}/max ${e.max}`).join(" "));
  const tablo = kisa(await sel().first().locator("xpath=ancestor::table[1]").innerText().catch(() => ""), 500);
  await s.keyboard.press("Escape").catch(() => {});
  return `tip seçmeden: ${once} │ tip seçince: ${sonra} │ satır "${satir}" kutular [${kutular}] │ tablo "${tablo}"`;
}
Object.assign(SENARYO, {
  P1E: async () => { yaz("\n══ P1E planlama ekranı: elde / kalan ══"); const db = dbKur("p1e"); mamulAcilis(db);
    const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
    yaz(`  sevkten önce: ${await planlamaEkrani(s)}`);
    yaz(`  stoktan sevk 40:4: ${await sevk(s, 4)}`);
    yaz(`  sevkten sonra: ${await planlamaEkrani(s)}`);
    await olc(db, "P1E", "sevk sonrası (ekran ölçümü için)", { kars: 4, mamul: 0, emir_say: 0, rez: 0 }, s);
    await a.tarayici.close(); await a.k.kapat(); },
});

// EV2 · EV1'in kısa tekrarı + EKRANIN gördüğü rezervasyon (elle fazla verilen + önerilen artan iadesi sonrası, emir tamamlanınca).
// Elle: emir tamam → bu üretimin ZC Deri talebi kalmamalı (ayrılmış 0, serbest = fiziksel).
Object.assign(SENARYO, {
  EV2: async () => { yaz("\n══ EV2 elle 4 m + artan iadesi → emir tamam: ekranın rezervasyonu ══"); const db = dbKur("ev2");
    const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
    yaz(`  İşi Ver 6, elle 4 m: ${await isiVerBeden(s, no, null, 4)}`);
    await uretimKartiAc(s, no);
    const artan = await s.evaluate(() => [...document.querySelectorAll("[data-iade-kutusu]")].filter((x) => x.offsetParent).map((x) => `${x.getAttribute("data-iade-kutusu")}=${x.value} (${(x.title || "").slice(0, 120)})`).join(" ; "));
    yaz(`  teslim formunda ÖNERİLEN artan: ${artan || "kutu yok"}`);
    yaz(`  teslim 2 (öneri değiştirilmeden): ${await teslimBeden(s, no, { 40: 2 })} · ileti ${kisa(await iletiler(s), 300)}`);
    yaz(`  teslim 4: ${await teslimBeden(s, no, { 40: 4 })}`);
    await yenileHazir(s); await s.waitForTimeout(3000);
    const ekranRez = await s.evaluate(async () => { try { const v = await window.storage.get("stokrez:data"); const r = JSON.parse(v.value || "[]").filter((y) => y.urunId === "zc-deri");
      return r.map((y) => `${y.uretimNo}: miktar ${y.miktar} tüketilen ${y.tuketilen}`).join(" ; ") || "satır yok"; } catch (e) { return "okunamadı " + e.message; } });
    await O.modulAc(s, "Stok"); await s.waitForTimeout(1200);
    const kart = await s.evaluate(() => { const el = [...document.querySelectorAll("*")].find((x) => x.offsetParent && x.children.length < 40 && /ZC Deri/.test(x.innerText || "") && /(rezerve|ayrıl|serbest)/i.test(x.innerText || "") && (x.innerText || "").length < 400); return el ? el.innerText.replace(/\s+/g, " ") : "stok listesinde ZC Deri satırı (rezerve/serbest) bulunamadı"; });
    yaz(`  ekranın rezervasyon defteri (yerel): ${ekranRez}`);
    yaz(`  Stok ekranı ZC Deri: ${kisa(kart, 300)}`);
    await olc(db, "EV2", "emir tamam (hayalet ayrılmış var mı)", { tamam: 6, ustada: 0, deri_ayr: 0, kalanIht: 0 }, s, [], { "rezervasyonun tüketileni": "ayrı denetlendi (beklenen deri_ayr 0)" });
    await a.tarayici.close(); await a.k.kapat(); },
});

// ════════ H1 SONRASI EK SENARYOLAR (v1.744.483) ════════
// V4: beden kutuları değişti + elle verilen kutusuna REÇETEDEN FAZLA (5 m) yazıldı — meşru fazla verme yolu açık kalmalı.
//     Elle: 40:4 + 41:2 = 6 çift → beklenen 3 m; verilen 5 m; ilk teslim (40:3) elle verilenin tamamı → deri 20 − 5 = 15.
// V5: 40 = 4, 41 kutusu SİLİNDİ (boş) → yalnız 40:4 verilir. Elle: beklenen 4 × 0,5 = 2 m; teslim 40:4 → deri 18; atama {40:4}.
// V6: hiçbir kutuya dokunulmadı (regresyon) → 40:6 + 41:4 = 10 çift → 5 m; teslim 40:3 → deri 15.
async function bedenDize2(ad, girilen, elle, bekBeklenen, bekVerilen, bekBeden, teslimB, bekDeri, artan) {
  yaz(`\n══ ${ad} İşi Ver beden ${JSON.stringify(girilen)} · elle verilen ${elle == null ? "boş" : elle} ══`); const db = dbKur(ad.toLowerCase());
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
  yaz(`  planla 40:6 41:4: ${await planla(s, [6, 4])}`); const no = await emirNo(db);
  await uretimKartiAc(s, no);
  for (const [b, m] of Object.entries(girilen)) { const kutu = s.locator("label", { has: s.locator(`span.mono:text-is("${b}")`) }).locator('input[type="number"][max]:visible').first(); await kutu.fill(String(m)); await kutu.blur().catch(() => {}); }
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }); await sec.last().selectOption("zc-usta"); await s.waitForTimeout(500);
  const ekran = await s.evaluate(() => [...document.querySelectorAll("[data-verilen-kutusu]")].filter((x) => x.offsetParent).map((x) => `${x.getAttribute("data-verilen-kutusu")} placeholder=${x.placeholder}`).join(" ; "));
  yaz(`  ekranda verilen kutusu: ${ekran || "yok"}`);
  if (elle != null) { const vk = s.locator("[data-verilen-kutusu]:visible").first(); await vk.fill(String(elle)); await vk.blur().catch(() => {}); await s.waitForTimeout(300); }
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3500);
  yaz(`  İşi Ver · ileti ${kisa(await iletiler(s), 200)}`);
  const v = (await q(db, "select ek -> 'verilenHammaddeler' -> 'zc-deri|Siyah|Standart' v, beden_miktarlari b from public.uretim_atamalari order by verilme_tarihi limit 1"))[0] || {};
  const vv = v.v || {};
  const ok1 = Math.abs((vv.beklenen ?? -1) - bekBeklenen) < 1e-6, ok2 = Math.abs((vv.verilen ?? -1) - bekVerilen) < 1e-6, ok3 = JSON.stringify(v.b) === JSON.stringify(bekBeden);
  for (const ok of [ok1, ok2, ok3]) { if (ok) gecen += 1; else kalan += 1; }
  yaz(`      ${ok1 ? "✓" : "✗"} beklenen ${vv.beklenen} (elle ${bekBeklenen}) ‖ ${ok2 ? "✓" : "✗"} verilen ${vv.verilen} (elle ${bekVerilen}) ‖ ${ok3 ? "✓" : "✗"} atama bedenleri ${JSON.stringify(v.b)} (elle ${JSON.stringify(bekBeden)})`);
  SONUC.push([ad, "İşi Ver: beklenen / verilen / bedenler", ok1 && ok2 && ok3 ? "✓ 3/3" : `✗ beklenen ${vv.beklenen}/${bekBeklenen} verilen ${vv.verilen}/${bekVerilen} beden ${JSON.stringify(v.b)}`]);
  await iletiSifirla(s); yaz(`  teslim ${JSON.stringify(teslimB)}: ${artan === undefined ? await teslimBeden(s, no, teslimB) : await teslimArtan(s, no, teslimB, artan)} · ileti ${kisa(await iletiler(s), 300)}`);
  await olc(db, ad, `ilk teslim ${JSON.stringify(teslimB)}`, { deri: bekDeri, tuketim: r2(bekDeri - 20) }, s, [], { "rezervasyonun tüketileni = emrin hammadde tüketimi": "elle fazla verilen: rezervasyonu aşan kısım serbest stoktan (H2 kapsamı ayrı)" });
  await a.tarayici.close(); await a.k.kapat();
}
Object.assign(SENARYO, {
  V4: async () => bedenDize2("V4", { 40: 4, 41: 2 }, 5, 3, 5, { 40: 4, 41: 2 }, { 40: 3 }, 15),
  V5: async () => bedenDize2("V5", { 40: 4, 41: "" }, null, 2, 2, { 40: 4 }, { 40: 4 }, 18),
  V6: async () => bedenDize2("V6", {}, null, 5, 5, { 40: 6, 41: 4 }, { 40: 3 }, 15),
});

// ════════ H2 SENARYOLARI (v1.744.483) — iade mahsubu, kısmi/tam teslim, geri alma, yeniden deneme ════════
// Başlangıç (fikstür): deri 20 m, plan 40:6 → stok rezervasyonu 3 m (reçete 0,5 m/çift). Ustaya ELLE 4 m (1 m rezervasyonu aşar).
// Teslim formunda artan kutusu AÇIKÇA yazılır: "1" = 1 m fiziksel olarak geri geldi; "" = geri gelen yok (H3: önerilen artan, fiziksel
// iade değildir — kutu boşaltılır). Elle hesap (artan 1): çıkış 4 (3 rez + 1 rezsiz) − iade 1 (rezsize mahsup) → deri 17, rez tük 3,
// kalan ihtiyaç 0, ayrılmış 0. 467'de iade rezervasyona yazılıyordu: rez tük 2, ayrılmış 1 (hayalet), serbest 16.
// Ayrı denetim: olc'nin iç kontrolü "rezervasyonun tüketileni = emrin hammadde tüketimi" rezervasyonu aşan tüketimde (−4 ≠ 3) geçerli değil.
const H2_ATLA = { "rezervasyonun tüketileni = emrin hammadde tüketimi": "elle 4 m > rezervasyon 3 m: fazlası rezervasyonsuz (beklenen rez_tuk ayrı denetlenir)" };
async function teslimArtan(s, no, bedenler, artan, bekleMs = 6000) {
  await uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const basliklar = (await f.locator("thead th").allInnerTexts()).map((x) => x.trim());
  const bedenSira = basliklar.slice(1).filter((x) => x !== "Σ");
  const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
  const n = await kutular.count();
  for (let i = 0; i < n && i < bedenSira.length; i++) { const m = bedenler[bedenSira[i]] ?? 0; await kutular.nth(i).fill(String(m)); await kutular.nth(i).blur().catch(() => {}); }
  const ik = s.locator("[data-iade-kutusu]:visible"); const ikSay = await ik.count();
  const onerilen = ikSay ? await ik.first().inputValue() : "kutu yok";
  if (ikSay) { await ik.first().fill(String(artan)); await ik.first().blur().catch(() => {}); }
  await s.waitForTimeout(300); await dug.click(); await s.waitForTimeout(bekleMs);
  return `SAĞLAM ${JSON.stringify(bedenler)} · artan kutusu önerilen "${onerilen}" → yazılan "${ikSay ? artan : "-"}" · Teslim Al tıklandı`;
}
// tuketim: ölçüm sorgusundaki NET üretim hareketi (çıkış −4 + "-İade" girişi +1 = −3); çıkış satırı ayrıca deri hareketleri dökümünde.
const H2_SON = { deri: 17, rez: 3, rez_tuk: 3, kalanIht: 0, deri_ayr: 0, deriSerbest: 17, tuketim: -3 };
async function h2Hazir(ad, d = yeniDurum()) {
  const db = dbKur(ad.toLowerCase()); const a = await ac(db, d); const s = a.sayfa;
  yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
  yaz(`  İşi Ver 6, elle 4 m: ${await isiVerBeden(s, no, null, 4)}`);
  return { db, a, s, no };
}
const derihar = async (db) => JSON.stringify(await q(db, "select h.miktar::float m, f.iptal, h.ek ->> 'uretimFisAdi' ad from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where h.urun_id = 'zc-deri' and f.tur = 'Üretim' order by h.id"));
const rezIz = async (db) => { try { return JSON.stringify(await q(db, "select fis_id, yon, artis::float, once::float, sonra::float from public.rez_tuketim_iz order by id")); } catch (e) { return "iz yok"; } };
Object.assign(SENARYO, {
  // Tam teslim 6, artan 1 fiziksel iade
  H2A: async () => { yaz("\n══ H2A tam teslim 6 · elle 4 m · artan 1 (fiziksel iade) ══"); const { db, a, s, no } = await h2Hazir("h2a");
    await iletiSifirla(s); yaz(`  teslim: ${await teslimArtan(s, no, { 40: 6 }, 1)} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2A", "tam teslim + iade 1", { ...H2_SON, tamam: 6, ustada: 0, giris: 6 }, s, [`deri hareketleri ${await derihar(db)}`, `iz ${await rezIz(db)}`], H2_ATLA);
    await sahipsizDenet(db, "H2A", "son"); await a.tarayici.close(); await a.k.kapat(); },
  // Kısmi 2 (artan 1) → kalan 4
  H2B: async () => { yaz("\n══ H2B kısmi teslim 2 (artan 1) → kalan 4 ══"); const { db, a, s, no } = await h2Hazir("h2b");
    await iletiSifirla(s); yaz(`  teslim 2: ${await teslimArtan(s, no, { 40: 2 }, 1)} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2B", "kısmi 2 + iade 1", { ...H2_SON, tamam: 2, ustada: 4 }, s, [`iz ${await rezIz(db)}`], H2_ATLA);
    await iletiSifirla(s); yaz(`  kalan 4: ${await teslimArtan(s, no, { 40: 4 }, "")} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2B", "kalan 4 (deri düşmez)", { ...H2_SON, tamam: 6, ustada: 0 }, s, [`deri hareketleri ${await derihar(db)}`], H2_ATLA);
    await sahipsizDenet(db, "H2B", "son"); await a.tarayici.close(); await a.k.kapat(); },
  // Kısmi 2, artan kutusu BOŞALTILDI (geri gelen yok — H3'ten bağımsız) → deri 16, rez tük 3, ayrılmış 0
  H2C: async () => { yaz("\n══ H2C kısmi teslim 2 · artan boşaltıldı (fiziksel iade yok) ══"); const { db, a, s, no } = await h2Hazir("h2c");
    await iletiSifirla(s); yaz(`  teslim 2: ${await teslimArtan(s, no, { 40: 2 }, "")} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2C", "kısmi 2, iade yok", { deri: 16, rez: 3, rez_tuk: 3, kalanIht: 0, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 2, ustada: 4 }, s, [`deri hareketleri ${await derihar(db)}`], H2_ATLA);
    await sahipsizDenet(db, "H2C", "son"); await a.tarayici.close(); await a.k.kapat(); },
  // Teslim geri al → yeniden teslim
  H2D: async () => { yaz("\n══ H2D tam teslim (artan 1) → teslim geri al → yeniden teslim ══"); const { db, a, s, no } = await h2Hazir("h2d");
    await iletiSifirla(s); yaz(`  teslim: ${await teslimArtan(s, no, { 40: 6 }, 1)} · ileti ${kisa(await iletiler(s), 200)}`);
    await olc(db, "H2D", "1) teslim + iade 1", { ...H2_SON, tamam: 6 }, s, [`iz ${await rezIz(db)}`], H2_ATLA);
    await iletiSifirla(s); yaz(`  geri al: ${await teslimGeriAl(s, no)} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2D", "2) teslim geri alındı → iş verildi hâli", { deri: 20, rez: 3, rez_tuk: 0, kalanIht: 3, deri_ayr: 3, deriSerbest: 17, tuketim: 0, tamam: 0, ustada: 6 }, s, [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`]);
    await yenileHazir(s); await s.waitForTimeout(2500);
    await iletiSifirla(s); yaz(`  yeniden teslim: ${await teslimArtan(s, no, { 40: 6 }, 1)} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "H2D", "3) yeniden teslim + iade 1", { ...H2_SON, tamam: 6 }, s, [`iz ${await rezIz(db)}`], H2_ATLA);
    await sahipsizDenet(db, "H2D", "son"); await a.tarayici.close(); await a.k.kapat(); },
  // Fiş yanıtı kaybolur (sunucu işler) → istemcinin yeniden denemesi çift yazmamalı
  H2E: async () => { yaz("\n══ H2E teslim (artan 1) · fiş yanıtı kaybolur → yeniden deneme ══"); const d = yeniDurum(); const { db, a, s, no } = await h2Hazir("h2e", d);
    d.fisKes = "kayip"; d.kayipSay = 1;
    await iletiSifirla(s); yaz(`  teslim: ${await teslimArtan(s, no, { 40: 6 }, 1, 20000)} · ileti ${kisa(await iletiler(s), 300)}`);
    yaz(`  ağ izi: ${kisa(d.iz.join(" | "), 600)}`);
    await olc(db, "H2E", "yanıt kaybı sonrası", { ...H2_SON, tamam: 6 }, s, [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], H2_ATLA);
    await yenileHazir(s); await s.waitForTimeout(3000);
    await olc(db, "H2E", "yenileme sonrası (bekleyen yok, çift yok)", { ...H2_SON, tamam: 6 }, s, [], H2_ATLA);
    await sahipsizDenet(db, "H2E", "son"); await a.tarayici.close(); await a.k.kapat(); },
  // V7: V4 (beden 40:4 41:2, elle 5 m) artan kutusu boşaltıldı — H1 + meşru fazla verme, H3 dışı: deri 15
  V7: async () => bedenDize2("V7", { 40: 4, 41: 2 }, 5, 3, 5, { 40: 4, 41: 2 }, { 40: 3 }, 15, ""),
});

// ════════ H3 SENARYOLARI (v1.744.485) — artan yalnız öneri; iade yok / kısmi / tam / sonraki teslim / geri alma / yeniden deneme ════════
// Kullanıcı (10 Aralık): "'Artan' miktar yalnız öneri olarak gösterilsin. Gerçekten iade alınan miktar kullanıcı tarafından açıkça girilmeden
// veya onaylanmadan stok artışı oluşmasın. İlk kısmi teslimde ustada kalan malzeme kendiliğinden iade sayılmasın."
// Başlangıç H2 ile aynı: deri 20, rezervasyon 3 m, ustaya elle 4 m (1 m fazla). mod: "dokunma" = artan kutusuna hiç dokunulmaz;
// "oneri" = öneri düğmesi tıklanır (yoksa — 467/483 — kutu olduğu gibi kalır); sayı/"" = kutuya yazılır.
async function teslimH3(s, no, bedenler, mod, bekleMs = 6000) {
  await uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const basliklar = (await f.locator("thead th").allInnerTexts()).map((x) => x.trim());
  const bedenSira = basliklar.slice(1).filter((x) => x !== "Σ");
  const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
  const n = await kutular.count();
  for (let i = 0; i < n && i < bedenSira.length; i++) { const m = bedenler[bedenSira[i]] ?? 0; await kutular.nth(i).fill(String(m)); await kutular.nth(i).blur().catch(() => {}); }
  await s.waitForTimeout(300);
  const ik = s.locator("[data-iade-kutusu]:visible"); const ikSay = await ik.count();
  const ilk = ikSay ? await ik.first().inputValue() : "kutu yok";
  const od = s.locator("[data-iade-oneri]:visible"); const odSay = await od.count();
  const oneriMetni = odSay ? (await od.first().innerText()).trim() : "öneri düğmesi yok";
  let islem = "dokunulmadı";
  if (mod === "oneri") { if (odSay) { await od.first().click(); islem = "öneri uygulandı"; } else islem = "öneri düğmesi yok — kutu olduğu gibi"; }
  else if (mod !== "dokunma" && ikSay) { await ik.first().fill(String(mod)); await ik.first().blur().catch(() => {}); islem = `yazıldı "${mod}"`; }
  await s.waitForTimeout(300);
  const son = ikSay ? await ik.first().inputValue() : "-";
  await dug.click(); await s.waitForTimeout(bekleMs);
  return `SAĞLAM ${JSON.stringify(bedenler)} · artan kutusu ilk "${ilk}" · ${oneriMetni} · ${islem} → gönderilen "${son}"`;
}
const H3_DENET = async (db, ad, etiket, bek, s, ek = []) => olc(db, ad, etiket, bek, s, [`deri hareketleri ${await derihar(db)}`, `iz ${await rezIz(db)}`, ...ek], H2_ATLA);
const h3Son = (deri, tuketim, ek = {}) => ({ deri, rez: 3, rez_tuk: 3, kalanIht: 0, deri_ayr: 0, deriSerbest: deri, tuketim, ...ek });
async function h3SonrakiTeslim(ad, d = yeniDurum(), bekleMs = 6000) {
  const { db, a, s, no } = await h2Hazir(ad.toLowerCase(), d);
  await iletiSifirla(s); yaz(`  1) kısmi 2, artana dokunulmadı: ${await teslimH3(s, no, { 40: 2 }, "dokunma")} · ileti ${kisa(await iletiler(s), 300)}`);
  await H3_DENET(db, ad, "1) kısmi 2, iade yok (usta 1 m fazlayı tutuyor)", h3Son(16, -4, { tamam: 2, ustada: 4 }), s);
  return { db, a, s, no };
}
Object.assign(SENARYO, {
  H3A: async () => { yaz("\n══ H3A tam teslim 6 · artan kutusuna DOKUNULMADI (iade yok) ══"); const { db, a, s, no } = await h2Hazir("h3a");
    await iletiSifirla(s); yaz(`  teslim: ${await teslimH3(s, no, { 40: 6 }, "dokunma")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3A", "iade yok", h3Son(16, -4, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3A", "son"); await a.tarayici.close(); await a.k.kapat(); },
  H3B: async () => { yaz("\n══ H3B tam teslim 6 · kısmi iade 0,5 (elle) ══"); const { db, a, s, no } = await h2Hazir("h3b");
    await iletiSifirla(s); yaz(`  teslim: ${await teslimH3(s, no, { 40: 6 }, "0.5")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3B", "kısmi iade 0,5", h3Son(16.5, -3.5, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3B", "son"); await a.tarayici.close(); await a.k.kapat(); },
  H3C: async () => { yaz("\n══ H3C tam teslim 6 · tam iade (öneri uygulandı) ══"); const { db, a, s, no } = await h2Hazir("h3c");
    await iletiSifirla(s); yaz(`  teslim: ${await teslimH3(s, no, { 40: 6 }, "oneri")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3C", "tam iade 1 (öneri onaylı)", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3C", "son"); await a.tarayici.close(); await a.k.kapat(); },
  H3D: async () => { yaz("\n══ H3D kısmi 2 (iade yok) → kalan 4 · artan 1 SONRAKİ teslimde ══"); const { db, a, s, no } = await h3SonrakiTeslim("H3D");
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1: ${await teslimH3(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3D", "2) kalan 4 + iade 1", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3D", "son"); await a.tarayici.close(); await a.k.kapat(); },
  H3E: async () => { yaz("\n══ H3E H3D → ikinci teslimi geri al → yeniden teslim (artan 1) ══"); const { db, a, s, no } = await h3SonrakiTeslim("H3E");
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1: ${await teslimH3(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 200)}`);
    await H3_DENET(db, "H3E", "2) kalan 4 + iade 1", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    const atId = (await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by tamamlanma_tarihi desc nulls last, id desc limit 1").catch(() => [{}]))[0] || {};
    await iletiSifirla(s); yaz(`  3) ikinci teslimi geri al: ${await teslimGeriAl(s, no, atId.id || null)} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3E", "3) ikinci teslim geri alındı", h3Son(16, -4, { tamam: 2, ustada: 4 }), s);
    await yenileHazir(s); await s.waitForTimeout(2500);
    await iletiSifirla(s); yaz(`  4) yeniden kalan 4, artan 1: ${await teslimH3(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3E", "4) yeniden teslim + iade 1", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3E", "son"); await a.tarayici.close(); await a.k.kapat(); },
  H3F: async () => { yaz("\n══ H3F H3D'nin ikinci teslimi · fiş yanıtı kaybolur → yeniden deneme ══"); const d = yeniDurum(); const { db, a, s, no } = await h3SonrakiTeslim("H3F", d);
    d.fisKes = "kayip"; d.kayipSay = 1;
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1 (yanıt kaybı): ${await teslimH3(s, no, { 40: 4 }, "1", 20000)} · ileti ${kisa(await iletiler(s), 300)}`);
    yaz(`  ağ izi: ${kisa(d.iz.join(" | "), 600)}`);
    await H3_DENET(db, "H3F", "2) yanıt kaybı sonrası", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await yenileHazir(s); await s.waitForTimeout(3000);
    await H3_DENET(db, "H3F", "3) yenileme sonrası (çift yok)", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3F", "son"); await a.tarayici.close(); await a.k.kapat(); },
});
// H3G: H3D ama ilk teslimde artan kutusu AÇIKÇA boşaltılır (467/483'te kutu önceden dolu — boşaltılmazsa iade ilk teslimde olur ve
// sonraki teslimdeki iade gerçekten rezervasyona döner; 205'in reddedeceği durum bu değildir). Eski istemci + 205 sınamasının asıl durumu.
Object.assign(SENARYO, {
  H3G: async () => { yaz("\n══ H3G kısmi 2 (artan kutusu boşaltıldı) → kalan 4 · artan 1 ══"); const { db, a, s, no } = await h2Hazir("h3g");
    await iletiSifirla(s); yaz(`  1) kısmi 2, artan "": ${await teslimH3(s, no, { 40: 2 }, "")} · ileti ${kisa(await iletiler(s), 300)}`);
    await H3_DENET(db, "H3G", "1) kısmi 2, iade yok", h3Son(16, -4, { tamam: 2, ustada: 4 }), s);
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1: ${await teslimH3(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 400)}`);
    await H3_DENET(db, "H3G", "2) kalan 4 + iade 1", h3Son(17, -3, { tamam: 6, ustada: 0 }), s);
    await sahipsizDenet(db, "H3G", "son"); await a.tarayici.close(); await a.k.kapat(); },
});

// ════════ İKİ CİHAZ (İC1 / İC2) + KARIŞIK STOK/ALIŞ REZERVASYONU (K) — 485 istemcisi, 10 Aralık ════════
// Kullanıcı: "İki cihazdan biri rezervasyonu değiştirsin; eski ekranlı diğeri teslim/iade yapsın. Aynı ihtiyacın alış ve stok
// rezervasyonlarıyla karşılandığı siparişte kısmi teslim, sonraki iade ve geri alma yapılsın. Her aşamada stok, tüketilen, ayrılmış ve
// serbest miktarı bağımsız beklentiyle karşılaştır. Sunucunun yanlış yükü kabul ettiği ölçümleri ayrı açık bulgu olarak koru."
// ESKİ EKRAN: B cihazının değişiklik yoklaması dondurulur (zincir-ek.js ac: d.degKayit / d.degDondur) ve B sayfa YENİLEMEDEN çalışır
// (uretimKartiAc yeniler, burada kullanılmaz). Teslim kodu (079) hesaptan önce rezervasyonu sunucudan okumaz; B bellekteki hâli kullanır.
// BEKLENTİLER ELLE (H3 kuralı, kullanıcı kararı): bu teslimin rezervasyona yazacağı = düş − iadeR; düş = min(çıkış, açık rezervasyon),
// önceki rezervasyonsuz = max(0, önceki net çıkış − önceki tüketim), iade önce rezervasyonsuz çıkışa (bu teslim + önceki) mahsup edilir.
const ACIK_BULGU = (globalThis.__ACIK_BULGU = []);   // sunucunun YANLIŞ yükü kabul ettiği ölçümler — geçti/kaldı sayımından ayrı da listelenir
const ALIS_SQL = `select coalesce(sum((r ->> 'miktar')::numeric), 0)::float m, coalesce(sum((r ->> 'tuketilen')::numeric), 0)::float t
  from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id, jsonb_array_elements(coalesce(k.rezervasyonlar, '[]'::jsonb)) r
  where s.tip = 'Alış' and r ->> 'siparisId' = 'sp-inc-1'`;
const sunucuRez = async (db) => { const st = (await q(db, "select coalesce(sum(miktar),0)::float m, coalesce(sum(tuketilen),0)::float t from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1'"))[0];
  const al = (await q(db, ALIS_SQL))[0]; return { stokM: st.m, stokT: st.t, alisM: al.m, alisT: al.t }; };
// Ekranın React durumundaki stok rezervasyonu ve alış siparişlerindeki rezervasyon (sp-inc-1 için). Birden çok aday farklıysa çelişki.
const istemciRez = async (sayfa) => sayfa.evaluate(() => {
  try {
    const fk = (el) => Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactContainer$"));
    let f = null; for (const el of [document.getElementById("root"), ...document.querySelectorAll("body *")]) { const k = el && fk(el); if (k) { f = el[k]; break; } }
    if (f && f.stateNode && f.stateNode.current) f = f.stateNode.current; while (f && f.return) f = f.return;
    const rezA = new Set(), sipA = new Set(); const yig = [f]; let say = 0;
    while (yig.length && say < 300000) { const x = yig.pop(); say++; if (!x) continue; let h = x.memoizedState, g = 0;
      while (h && typeof h === "object" && "next" in h && g < 1000) { g++; const v = h.memoizedState;
        if (h.queue && Array.isArray(v)) {
          if (v.some((u) => u && u.siparisId === "sp-inc-1" && "tuketilen" in u && u.urunId === "zc-deri")) rezA.add(v);
          if (v.some((u) => u && u.tip && Array.isArray(u.kalemler)) && v.some((u) => u && u.id === "sp-inc-1")) sipA.add(v);
        }
        h = h.next; }
      if (x.child) yig.push(x.child); if (x.sibling) yig.push(x.sibling); }
    const stok = [...rezA].map((v) => JSON.stringify(v.filter((u) => u.siparisId === "sp-inc-1" && u.urunId === "zc-deri").reduce((t, u) => [t[0] + (+u.miktar || 0), t[1] + (+u.tuketilen || 0)], [0, 0])));
    const alis = [...sipA].map((v) => JSON.stringify(v.filter((s) => s.tip === "Alış" && s.durum !== "İptal").flatMap((s) => s.kalemler || []).flatMap((k) => k.rezervasyonlar || [])
      .filter((r) => r.siparisId === "sp-inc-1").reduce((t, r) => [t[0] + (+r.miktar || 0), t[1] + (+r.tuketilen || 0)], [0, 0])));
    const tek = (a) => { const u = [...new Set(a)]; return u.length === 1 ? JSON.parse(u[0]) : u.length ? `çelişki ${u.join("/")}` : (a === stok ? [0, 0] : "yok"); };
    const st = tek(stok), al = tek(alis);
    if (typeof st === "string" || typeof al === "string") return { hata: `stok ${JSON.stringify(st)} · alış ${JSON.stringify(al)}` };
    return { stokM: st[0], stokT: st[1], alisM: al[0], alisT: al[1] };
  } catch (e) { return { hata: String(e.message).slice(0, 80) }; } }).catch((e) => ({ hata: String(e.message).slice(0, 80) }));
const ekranRezYaz = async (cihazlar) => { const p = []; for (const { ad, sayfa } of cihazlar) { const r = await istemciRez(sayfa); const st = await istemciStok(sayfa);
  p.push(`${ad}: ${r.hata ? "rez OKUNAMADI " + r.hata : `stok rez ${r.stokM}/tük ${r.stokT} · alış rez ${r.alisM}/tük ${r.alisT}`} · deri ${st && !st.hata ? st.deri : "?"}`); } return p.join(" ‖ "); };
// Ek ölçüm: alış rezervasyonu (olc yalnız stok rezervasyonunu ölçer) + ekran rezervasyonu = sunucu (dondurulmamış cihazlar).
async function rezDenet(db, ad, etiket, bek, cihazlar = []) {
  const r = await sunucuRez(db); const sonuc = [];
  for (const [k, e] of Object.entries(bek)) sonuc.push([`beklenen ${k}`, Math.abs(r[k] - e) < 1e-6, r[k], e]);
  for (const { ad: ca, sayfa, eski } of cihazlar) { if (eski) continue; const ir = await istemciRez(sayfa);
    if (ir.hata) { olculemeyen += 1; yaz(`      ? ÖLÇÜLEMEDİ (geçti sayılmadı): ekran ${ca} rezervasyonu ${ir.hata}`); continue; }
    sonuc.push([`ekran ${ca} rezervasyonu = sunucu (stok m/t, alış m/t)`, ["stokM", "stokT", "alisM", "alisT"].every((x) => Math.abs(ir[x] - r[x]) < 1e-6), [ir.stokM, ir.stokT, ir.alisM, ir.alisT], [r.stokM, r.stokT, r.alisM, r.alisT]]); }
  const kotu = sonuc.filter((x) => !x[1]); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`      REZ stok ${r.stokM}/tük ${r.stokT} · alış ${r.alisM}/tük ${r.alisT} → ${kotu.length ? "✗" : "✓"} ${sonuc.length - kotu.length}/${sonuc.length}${kotu.map((x) => ` ‖ ✗ ${x[0]}: görülen ${JSON.stringify(x[2])} · beklenen ${JSON.stringify(x[3])}`).join("")}`);
  SONUC.push([ad, `${etiket} (rez)`, kotu.length ? `✗ ${kotu.map((x) => x[0].replace(/^beklenen /, "")).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
  return r;
}
// Yenilemeden kart aç (eski ekran): başka modüle geçip Üretim'e dönülür, Tümü, emir numarası.
async function kartAcYenilemeden(s, no) {
  await O.modulAc(s, "Sipariş"); await s.waitForTimeout(500);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300);
}
// Teslim: `sira`. görünen teslim formu (atama sırası), artan kutusuna `artan` yazılır ("" = iade yok). yenile=false: eski ekran.
async function teslimSira(s, no, bedenler, artan, { sira = 0, yenile = true, bekleMs = 7000 } = {}) {
  if (yenile) await uretimKartiAc(s, no); else await kartAcYenilemeden(s, no);
  const dugler = s.locator("[data-teslim-al]:visible"); const n0 = await dugler.count();
  if (n0 <= sira) return `teslim formu yok (görünen ${n0})`;
  const dug = dugler.nth(sira); const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const basliklar = (await f.locator("thead th").allInnerTexts()).map((x) => x.trim());
  const bedenSira = basliklar.slice(1).filter((x) => x !== "Σ");
  const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input"); const n = await kutular.count();
  for (let i = 0; i < n && i < bedenSira.length; i++) { const m = bedenler[bedenSira[i]] ?? 0; await kutular.nth(i).fill(String(m)); await kutular.nth(i).blur().catch(() => {}); }
  await s.waitForTimeout(300);
  // Artan kutusu: formun kendi kutusu (aynı kapsayıcıda); yoksa görünen sıradaki.
  let ik = f.locator("[data-iade-kutusu]"); if (!(await ik.count())) ik = s.locator("[data-iade-kutusu]:visible").nth(sira);
  const ikVar = await ik.count(); const ilk = ikVar ? await ik.first().inputValue() : "kutu yok";
  if (ikVar) { await ik.first().fill(String(artan)); await ik.first().blur().catch(() => {}); }
  await s.waitForTimeout(300); await dug.click(); await s.waitForTimeout(bekleMs);
  return `görünen teslim formu ${n0}, ${sira + 1}. form · SAĞLAM ${JSON.stringify(bedenler)} · artan kutusu ilk "${ilk}" → "${artan}" · Teslim Al tıklandı`;
}
const atamaOzet = async (db) => JSON.stringify((await q(db, "select a.id, a.miktar::float m, a.verildi_mi v, coalesce(a.tamamlandi_mi,false) t, a.ek -> 'verilenHammaddeler' ver from public.uretim_atamalari a order by a.verilme_tarihi nulls last, a.id"))
  .map((a) => `${a.id}:${a.m}${a.t ? " teslim" : a.v ? " ustada" : ""} ver ${kisa(JSON.stringify(a.ver), 120)}`));
// Bulgu ölçümü: doğru (bağımsız) beklenti ile sunucunun kabul ettiği hâl. Doğru beklentiyle olc yapılır (✗ sayılır) ve ayrıca kaydedilir.
const bulguKaydet = (ad, etiket, kotu, aciklama) => { if (kotu && kotu.length) ACIK_BULGU.push(`${ad} · ${etiket}: ${aciklama} — ${kotu.map((x) => `${x[0].replace(/^beklenen /, "")} görülen ${JSON.stringify(x[2])} / doğru ${JSON.stringify(x[3])}`).join("; ")}`); };
const IC_ATLA = { ...H2_ATLA };
// İki atama: 40:3 elle 4 m (rezervasyonu 1 m aşar) + 40:3 elle 2 m. A tazedir; B ölçüm sırasında `eski: true` iken ekranı sunucuyla karşılaştırılmaz
// (eskiliği senaryonun kendisi) — stoğu yine yazılır.
async function icHazir(ad) {
  const db = dbKur(ad.toLowerCase()); const dA = yeniDurum(); dA.yukIzle = true; const a = await ac(db, dA); const sA = a.sayfa;
  yaz(`  A planla 40:6: ${await planla(sA, [6, 0])}`); const no = await emirNo(db);
  yaz(`  A İşi Ver 40:3, elle 4 m: ${await isiVerBeden(sA, no, { 40: 3 }, 4)}`);
  yaz(`  A İşi Ver 40:3, elle 2 m: ${await isiVerBeden(sA, no, { 40: 3 }, 2)}`);
  yaz(`  atamalar: ${await atamaOzet(db)}`);
  return { db, a, sA, no, dA };
}
async function bAc(db) { const dB = yeniDurum(); dB.degKayit = true; dB.yukIzle = true; const b = await ac(db, dB);
  for (let i = 0; i < 20 && !dB.degSon; i++) await b.sayfa.waitForTimeout(1000);   // ilk yoklama görülsün (dondurulacak yanıt)
  await b.sayfa.waitForTimeout(1500); return { b, dB }; }
const kapat = async (...x) => { for (const a of x) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); } };
Object.assign(SENARYO, {
  // İC1: A teslim ile rezervasyonu TÜKETİR; eski ekranlı B diğer atamayı teslim eder + iade 1.
  IC1: async () => { yaz("\n══ İC1 iki cihaz · A teslim (rez tüketir) · eski ekranlı B diğer atamayı teslim + iade 1 ══");
    const { db, a, sA, no } = await icHazir("ic1"); const { b, dB } = await bAc(db); const sB = b.sayfa;
    dB.degDondur = true; yaz(`  B açıldı, değişiklik yoklaması donduruldu · ekranlar: ${await ekranRezYaz([{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }])}`);
    const C = () => [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB, eski: true }];
    await iletiSifirla(sA); yaz(`  1) A teslim atama-1 (40:3), artan "": ${await teslimSira(sA, no, { 40: 3 }, "", { sira: 0 })} · ileti ${kisa(await iletiler(sA), 300)}`);
    yaz(`     atamalar: ${await atamaOzet(db)} · ekranlar: ${await ekranRezYaz(C())}`);
    await olc(db, "İC1", "1) A teslim atama-1", { deri: 16, rez: 3, rez_tuk: 3, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 3, ustada: 3 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`], IC_ATLA);
    await rezDenet(db, "İC1", "1) A teslim atama-1", { stokM: 3, stokT: 3, alisM: 0, alisT: 0 }, C());
    await iletiSifirla(sB); yaz(`  2) B (eski ekran, yoklama donuk ${dB.degDonduSay || 0} kez) teslim atama-2 (40:3), artan 1: ${await teslimSira(sB, no, { 40: 3 }, "1", { sira: 1, yenile: false })} · ileti ${kisa(await iletiler(sB), 400)}`);
    yaz(`     atamalar: ${await atamaOzet(db)} · ekranlar: ${await ekranRezYaz(C())}`);
    yaz(`     B ağ yükü: ${dB.iz.filter((x) => x.startsWith("[YÜK]")).join(" | ") || "fis_kes isteği görülmedi"}`);
    await olc(db, "İC1", "2) eski B teslim atama-2 + iade 1", { deri: 15, rez: 3, rez_tuk: 3, deri_ayr: 0, deriSerbest: 15, tuketim: -5, tamam: 6, ustada: 0 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], IC_ATLA);
    await rezDenet(db, "İC1", "2) eski B teslim", { stokM: 3, stokT: 3 }, C());
    { const yk = (dB.yukler || []).filter((x) => x.rez && x.rez.length); const sunOnce = 3;   // B tesliminden hemen önce sunucuda tüketilen (adım 1 ölçümü)
      const bayat = yk.flatMap((x) => x.rez).filter((r) => Math.abs((+r.once || 0) - sunOnce) > 1e-9);
      if (bayat.length && /206|210/.test(process.env.ZINCIR_SABLON || "")) yaz(`      bilgi: B bayat yük gönderdi (${bayat.map((r) => `önce ${r.once} → sonra ${r.sonra}`).join(", ")}; sunucuda önce ${sunOnce}) — 206 iadeli anahtarda istemci farkını YOK SAYAR, etkiyi kendisi hesaplar (iz satırı yukarıda)`);
      else if (bayat.length) ACIK_BULGU.push(`İC1 · 2) eski B teslim + iade: sunucu BAYAT rezervasyon yükünü (${bayat.map((r) => `önce ${r.once} → sonra ${r.sonra}`).join(", ")}; sunucudaki gerçek önce ${sunOnce}) hatasız KABUL etti — 205 'once' güncel olmadığı için denetimi atladı, 178 0..miktar sınırıyla +1'i kırptı; SONUÇ bu durumda doğru (tük 3 = miktar) ama yalnız kırpma sayesinde`); }
    dB.degDondur = false; await sA.waitForTimeout(12000);
    yaz(`  3) B yoklaması açıldı (12 sn) · ekranlar: ${await ekranRezYaz([{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }])}`);
    await olc(db, "İC1", "3) B yoklama açık — iki ekran = sunucu", { deri: 15, rez_tuk: 3, deri_ayr: 0 }, [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }], [], IC_ATLA);
    await rezDenet(db, "İC1", "3) iki ekran", { stokT: 3 }, [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }]);
    await sahipsizDenet(db, "İC1", "son"); await kapat(a, b); },
  // İC2: A, atama-1 teslimini GERİ ALIR (rezervasyon 3 → 0 tüketim); eski ekranlı B atama-2'yi teslim eder + iade 1 (B tüketimi 3 sanıyor).
  IC2: async () => { yaz("\n══ İC2 iki cihaz · A teslimi geri alır (rez serbest kalır) · eski ekranlı B diğer atamayı teslim + iade 1 ══");
    const { db, a, sA, no } = await icHazir("ic2");
    await iletiSifirla(sA); yaz(`  0) A teslim atama-1 (40:3), artan "": ${await teslimSira(sA, no, { 40: 3 }, "", { sira: 0 })} · ileti ${kisa(await iletiler(sA), 300)}`);
    await olc(db, "İC2", "0) A teslim atama-1", { deri: 16, rez: 3, rez_tuk: 3, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 3, ustada: 3 }, [{ ad: "A", sayfa: sA }], [], IC_ATLA);
    const { b, dB } = await bAc(db); const sB = b.sayfa; dB.degDondur = true;
    const C = () => [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB, eski: true }];
    yaz(`  B açıldı (atama-1 teslimini biliyor), yoklama donduruldu · ekranlar: ${await ekranRezYaz([{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }])}`);
    const at1 = ((await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by id limit 1"))[0] || {}).id;
    await iletiSifirla(sA); yaz(`  1) A teslimi geri al (${at1}): ${await teslimGeriAl(sA, no, at1)} · ileti ${kisa(await iletiler(sA), 300)}`);
    yaz(`     atamalar: ${await atamaOzet(db)} · ekranlar: ${await ekranRezYaz(C())}`);
    await olc(db, "İC2", "1) A geri aldı", { deri: 20, rez: 3, rez_tuk: 0, deri_ayr: 3, deriSerbest: 17, tuketim: 0, tamam: 0, ustada: 6 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`], IC_ATLA);
    await rezDenet(db, "İC2", "1) A geri aldı", { stokM: 3, stokT: 0 }, C());
    await iletiSifirla(sB); yaz(`  2) B (eski ekran, yoklama donuk ${dB.degDonduSay || 0} kez) teslim atama-2 (40:3), artan 1: ${await teslimSira(sB, no, { 40: 3 }, "1", { sira: 0, yenile: false })} · ileti ${kisa(await iletiler(sB), 400)}`);
    yaz(`     atamalar: ${await atamaOzet(db)} · ekranlar: ${await ekranRezYaz(C())}`);
    yaz(`     B ağ yükü: ${dB.iz.filter((x) => x.startsWith("[YÜK]")).join(" | ") || "fis_kes isteği görülmedi"}`);
    // DOĞRU (taze hesap): önceki net 0, tüketim 0 → düş min(2, 3) = 2, iade 1 bu teslimin rezervasyonlu çıkışına → rez +1: tük 1, ayrılmış 2, deri 19, serbest 17.
    const r2_ = await olc(db, "İC2", "2) eski B teslim atama-2 + iade 1", { deri: 19, rez: 3, rez_tuk: 1, deri_ayr: 2, deriSerbest: 17, tuketim: -1, tamam: 3, ustada: 3 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], IC_ATLA);
    bulguKaydet("İC2", "2) eski B teslim + iade", r2_.kotu.filter((x) => /rez_tuk|deri_ayr|deriSerbest/.test(x[0])), `eski ekran rezervasyonu hâlâ tükenmiş (tük 3) sandığı için rezervasyon farkı 0 hesapladı ve fişi REZERVASYON YÜKÜ OLMADAN (${(dB.yukler || []).map((x) => x.yol + (x.rez ? " rez " + JSON.stringify(x.rez) : " rez yok")).join(", ") || "yük görülmedi"}) gönderdi; sunucu kabul etti — denetlenecek rezervasyon yükü olmadığından ne 205 ne 178 devreye girer; stok hareketi (−2 +1) doğru, rezervasyon tüketimi eksik`);
    await rezDenet(db, "İC2", "2) eski B teslim", { stokM: 3, stokT: 1 }, C());
    dB.degDondur = false; await sA.waitForTimeout(12000);
    yaz(`  3) B yoklaması açıldı (12 sn) · ekranlar: ${await ekranRezYaz([{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }])}`);
    const r3_ = await olc(db, "İC2", "3) B yoklama açık — iki ekran = sunucu", { deri: 19, rez_tuk: 1, deri_ayr: 2 }, [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }], [], IC_ATLA);
    bulguKaydet("İC2", "3) eşitleme sonrası", r3_.kotu.filter((x) => /rez_tuk|deri_ayr/.test(x[0])), "yanlış tüketim kalıcı (eşitleme düzeltmez)");
    await rezDenet(db, "İC2", "3) iki ekran", { stokT: 1 }, [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }]);
    // 4) GERİ ALMA (206 kanıtı, 10 Aralık): eşitlenmiş A, B'nin teslimini geri alır → iki teslim de geri alınmış: rezervasyon başlangıca döner.
    //    206'da B teslimi iz yazdı (+1) ve iptal onu tersine çevirir; 205'te B teslimi rezervasyona hiç yazmamıştı (tük zaten 0).
    { const at2 = ((await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by id limit 1"))[0] || {}).id;
      await iletiSifirla(sA); yaz(`  4) A, B'nin teslimini geri al (${at2}): ${await teslimGeriAl(sA, no, at2)} · ileti ${kisa(await iletiler(sA), 300)}`);
      yaz(`     atamalar: ${await atamaOzet(db)} · ekranlar: ${await ekranRezYaz([{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB }])}`);
      await olc(db, "İC2", "4) A, B teslimini geri aldı", { deri: 20, rez: 3, rez_tuk: 0, deri_ayr: 3, deriSerbest: 17, tuketim: 0, tamam: 0, ustada: 6 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`], IC_ATLA);
      await rezDenet(db, "İC2", "4) geri alma", { stokM: 3, stokT: 0 }, [{ ad: "A", sayfa: sA }]); }
    await sahipsizDenet(db, "İC2", "son"); await kapat(a, b); },
  // K: ihtiyaç 3 m = stok rezervasyonu 2 m + alış rezervasyonu 1 m (FİKSTÜR: plan sonrası SQL ile; alış siparişi teslim alınmamış).
  K: async () => { yaz("\n══ K karışık rezervasyon (stok 2 + alış 1) · kısmi 2 → kalan 4 + iade 1 → geri al → yeniden ══");
    const db = dbKur("kar"); const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
    await q(db, `begin; select set_config('rez.kapi','acik',true);
      update public.stok_rezervasyonlari set miktar = 2 where siparis_id = 'sp-inc-1' and urun_id = 'zc-deri';
      insert into public.siparisler (id, siparis_no, tip, durum, tarih) values ('sp-alis-k', 'AL-K1', 'Alış', 'Bekliyor', current_date);
      insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, birim, miktar, rezervasyonlar)
        select 'kl-alis-k', 'sp-alis-k', 'zc-deri', r.urun_ad, r.renk, r.beden, r.birim, 1,
          jsonb_build_array(jsonb_build_object('siparisId', 'sp-inc-1', 'siparisNo', 'SAT-9001', 'miktar', 1, 'tuketilen', 0))
        from public.stok_rezervasyonlari r where r.siparis_id = 'sp-inc-1' and r.urun_id = 'zc-deri' limit 1;
      commit;`);
    yaz(`  FİKSTÜR (SQL): stok rez 3 → 2, alış AL-K1 kalem zc-deri 1 m rez sp-inc-1 · ${JSON.stringify(await sunucuRez(db))} · ${JSON.stringify(await q(db, "select renk, beden, birim from public.siparis_kalemleri where id = 'kl-alis-k'"))}`);
    yaz(`  İşi Ver 6, elle 4 m: ${await isiVerBeden(s, no, null, 4)}`);
    const C = [{ ad: "A", sayfa: s }];
    const K_ATLA = { ...H2_ATLA, "rezervasyon = planlanan": "ihtiyaç 3 m = stok 2 + alış 1 (alış ayrı ölçülür)" };
    yaz(`     ekran: ${await ekranRezYaz(C)}`);
    await olc(db, "K", "0) İşi Ver sonrası", { deri: 20, rez: 2, rez_tuk: 0, deri_ayr: 2, deriSerbest: 18, tuketim: 0, ustada: 6 }, s, [], K_ATLA);
    await rezDenet(db, "K", "0) İşi Ver sonrası", { stokM: 2, stokT: 0, alisM: 1, alisT: 0 }, C);
    // 1) kısmi 2, artan "": çıkış 4 → stok rez 2 (FIFO önce stok) + alış rez 1 + rezsiz 1. Deri 16, stok ayrılmış 0, serbest 16; alış kalan 0.
    await iletiSifirla(s); yaz(`  1) kısmi 2, artan "": ${await teslimSira(s, no, { 40: 2 }, "")} · ileti ${kisa(await iletiler(s), 300)} · ekran ${await ekranRezYaz(C)}`);
    await olc(db, "K", "1) kısmi 2, iade yok", { deri: 16, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 2, ustada: 4 }, s, [`iz ${await rezIz(db)}`], K_ATLA);
    await rezDenet(db, "K", "1) kısmi 2", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    // 2) kalan 4, artan 1: önceki rezsiz = 4 − 3 = 1 → iade 1 ona mahsup, rezervasyon değişmez. Deri 17.
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1: ${await teslimSira(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 300)} · ekran ${await ekranRezYaz(C)}`);
    await olc(db, "K", "2) kalan 4 + iade 1", { deri: 17, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 17, tuketim: -3, tamam: 6, ustada: 0 }, s, [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], K_ATLA);
    await rezDenet(db, "K", "2) kalan 4 + iade 1", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    // 3) ikinci teslimi geri al: iade (+1) geri alınır → deri 16; o teslim rezervasyona yazmadığı için rezervasyon değişmez.
    const atId = ((await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by tamamlanma_tarihi desc nulls last, id desc limit 1"))[0] || {}).id;
    await iletiSifirla(s); yaz(`  3) ikinci teslimi geri al (${atId}): ${await teslimGeriAl(s, no, atId)} · ileti ${kisa(await iletiler(s), 300)} · ekran ${await ekranRezYaz(C)}`);
    await olc(db, "K", "3) ikinci teslim geri alındı", { deri: 16, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 2, ustada: 4 }, s, [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], K_ATLA);
    await rezDenet(db, "K", "3) geri al", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    // 4) yeniden kalan 4, artan 1 → adım 2 ile aynı.
    await iletiSifirla(s); yaz(`  4) yeniden kalan 4, artan 1: ${await teslimSira(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 300)} · ekran ${await ekranRezYaz(C)}`);
    await olc(db, "K", "4) yeniden teslim + iade 1", { deri: 17, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 17, tuketim: -3, tamam: 6, ustada: 0 }, s, [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], K_ATLA);
    await rezDenet(db, "K", "4) yeniden teslim", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    await yenileHazir(s); await s.waitForTimeout(2500);
    await rezDenet(db, "K", "5) yenileme sonrası ekran = sunucu", { stokT: 2, alisT: 1 }, C);
    await sahipsizDenet(db, "K", "son"); await kapat(a); },
});

// ════════ 206 KANITI (10 Aralık): yanıt kaybı, alış + iade, iadesiz eski ekran ════════
// Kullanıcı: "İki cihaz yarışı, eksik yük, alış rezervasyonu, yeniden deneme ve geri alma için önce/sonra kanıtı hazırla."
// Aynı senaryo 205 (ZINCIR_SABLON=den485) ve 206 (den206) şablonunda koşar; beklentiler DOĞRU (bağımsız) değerlerdir.
const S206 = /206|210/.test(process.env.ZINCIR_SABLON || "");
Object.assign(SENARYO, {
  // İC2Y: İC2'nin 0–2. adımı, eski ekranlı B'nin fiş yanıtı KAYBOLUR (sunucu işler, bağlantı sıfırlanır) — istemci aynı istek kimliğiyle doğrular /
  // yeniden gönderir. Doğru: tek etki (tük 1, ayrılmış 2, deri 19), iz bir kez.
  IC2Y: async () => { yaz("\n══ İC2Y iki cihaz · A geri alır · eski ekranlı B teslim + iade 1 · B'nin fiş YANITI KAYBOLUR ══");
    const { db, a, sA, no } = await icHazir("ic2y");
    await iletiSifirla(sA); yaz(`  0) A teslim atama-1 (40:3), artan "": ${await teslimSira(sA, no, { 40: 3 }, "", { sira: 0 })} · ileti ${kisa(await iletiler(sA), 300)}`);
    const { b, dB } = await bAc(db); const sB = b.sayfa; dB.degDondur = true;
    const C = () => [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB, eski: true }];
    const at1 = ((await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by id limit 1"))[0] || {}).id;
    await iletiSifirla(sA); yaz(`  1) A teslimi geri al (${at1}): ${await teslimGeriAl(sA, no, at1)} · ileti ${kisa(await iletiler(sA), 300)}`);
    await olc(db, "İC2Y", "1) A geri aldı", { deri: 20, rez: 3, rez_tuk: 0, deri_ayr: 3, deriSerbest: 17, tuketim: 0, tamam: 0, ustada: 6 }, [{ ad: "A", sayfa: sA }], [], IC_ATLA);
    dB.yukIzle = false; dB.fisKes = "kayip"; dB.kayipSay = 1;
    await iletiSifirla(sB); yaz(`  2) B (eski ekran) teslim atama-2, artan 1, YANIT KAYBI: ${await teslimSira(sB, no, { 40: 3 }, "1", { sira: 0, yenile: false, bekleMs: 20000 })} · ileti ${kisa(await iletiler(sB), 400)}`);
    yaz(`     B ağ: ${dB.iz.filter((x) => /YANIT KAYBI|YÜK/.test(x)).join(" | ") || "-"} · fişler ${JSON.stringify(await q(db, "select count(*)::int n from public.stk_fis where tur = 'Üretim' and not iptal"))}`);
    yaz(`     atamalar: ${await atamaOzet(db)}`);
    await olc(db, "İC2Y", "2) eski B teslim + iade 1, yanıt kaybı", { deri: 19, rez: 3, rez_tuk: 1, deri_ayr: 2, deriSerbest: 17, tuketim: -1, tamam: 3, ustada: 3 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`, `deri hareketleri ${await derihar(db)}`], IC_ATLA);
    await rezDenet(db, "İC2Y", "2) yanıt kaybı", { stokM: 3, stokT: 1 }, C());
    await sahipsizDenet(db, "İC2Y", "son"); await kapat(a, b); },
  // İCİ: İC2'nin İADESİZ eşi — eski ekranlı B atama-2'yi artan "" ile teslim eder. Doğru: düş min(3, 2) = 2 → tük 2, ayrılmış 1, deri 18, serbest 17.
  // 206 iadesiz teslimi KAPSAMAZ (kullanıcı kapsamı "iadeli teslim"); sonuç olduğu gibi raporlanır.
  ICI: async () => { yaz("\n══ İCİ iki cihaz · A geri alır · eski ekranlı B teslim, İADE YOK ══");
    const { db, a, sA, no } = await icHazir("ici");
    await iletiSifirla(sA); yaz(`  0) A teslim atama-1 (40:3), artan "": ${await teslimSira(sA, no, { 40: 3 }, "", { sira: 0 })} · ileti ${kisa(await iletiler(sA), 300)}`);
    const { b, dB } = await bAc(db); const sB = b.sayfa; dB.degDondur = true;
    const C = () => [{ ad: "A", sayfa: sA }, { ad: "B", sayfa: sB, eski: true }];
    const at1 = ((await q(db, "select id from public.uretim_atamalari where tamamlandi_mi order by id limit 1"))[0] || {}).id;
    await iletiSifirla(sA); yaz(`  1) A teslimi geri al (${at1}): ${await teslimGeriAl(sA, no, at1)} · ileti ${kisa(await iletiler(sA), 300)}`);
    await olc(db, "İCİ", "1) A geri aldı", { deri: 20, rez: 3, rez_tuk: 0, deri_ayr: 3, deriSerbest: 17, tuketim: 0, tamam: 0, ustada: 6 }, [{ ad: "A", sayfa: sA }], [], IC_ATLA);
    await iletiSifirla(sB); yaz(`  2) B (eski ekran) teslim atama-2, artan "": ${await teslimSira(sB, no, { 40: 3 }, "", { sira: 0, yenile: false })} · ileti ${kisa(await iletiler(sB), 400)}`);
    yaz(`     B ağ yükü: ${dB.iz.filter((x) => x.startsWith("[YÜK]")).join(" | ") || "-"}`);
    const r2 = await olc(db, "İCİ", "2) eski B teslim, iade yok", { deri: 18, rez: 3, rez_tuk: 2, deri_ayr: 1, deriSerbest: 17, tuketim: -2, tamam: 3, ustada: 3 }, [{ ad: "A", sayfa: sA }], [`iz ${await rezIz(db)}`], IC_ATLA);
    bulguKaydet("İCİ", "2) eski B teslim, iade yok", r2.kotu.filter((x) => /rez_tuk|deri_ayr|deriSerbest/.test(x[0])), `İADESİZ eski ekran: B rezervasyonu tükenmiş sandı, yük ${(dB.yukler || []).map((x) => x.yol + (x.rez ? " rez " + JSON.stringify(x.rez) : " rez yok")).join(", ") || "görülmedi"}; ${S206 ? "206 sunucu hesabı bu durumu da kapsamalıydı" : "205 denetlemez"}`);
    await rezDenet(db, "İCİ", "2) iadesiz eski B", { stokM: 3, stokT: 2 }, C());
    await sahipsizDenet(db, "İCİ", "son"); await kapat(a, b); },
  // K6: K'nın ilk iki adımı — stok 2 + alış 1 rezervasyonlu siparişte iadeli teslim. 205: kaydedilir (K adım 2; alış payı doğrulanmadan).
  // 206: işlem atomik olarak reddedilir (KR161 — GEÇİCİ GÜVENLİ DURUŞ, kabul edilmiş iş kuralı değil; bu akış henüz desteklenmiyor),
  // HİÇBİR ŞEY yazılmaz (fiş, stok, atama, rezervasyon); ardından iadesiz teslim kaydedilir. Bu adım "geçti" SAYILMAZ (kullanıcı 10 Aralık).
  K6: async () => { yaz("\n══ K6 karışık rezervasyon (stok 2 + alış 1) · kısmi 2 → kalan 4 + iade 1 (206: red) → kalan 4 iadesiz ══");
    const db = dbKur("kar6"); const d = yeniDurum(); d.yukIzle = true; const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
    await q(db, `begin; select set_config('rez.kapi','acik',true);
      update public.stok_rezervasyonlari set miktar = 2 where siparis_id = 'sp-inc-1' and urun_id = 'zc-deri';
      insert into public.siparisler (id, siparis_no, tip, durum, tarih) values ('sp-alis-k', 'AL-K1', 'Alış', 'Bekliyor', current_date);
      insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, birim, miktar, rezervasyonlar)
        select 'kl-alis-k', 'sp-alis-k', 'zc-deri', r.urun_ad, r.renk, r.beden, r.birim, 1,
          jsonb_build_array(jsonb_build_object('siparisId', 'sp-inc-1', 'siparisNo', 'SAT-9001', 'miktar', 1, 'tuketilen', 0))
        from public.stok_rezervasyonlari r where r.siparis_id = 'sp-inc-1' and r.urun_id = 'zc-deri' limit 1;
      commit;`);
    yaz(`  İşi Ver 6, elle 4 m: ${await isiVerBeden(s, no, null, 4)}`);
    const C = [{ ad: "A", sayfa: s }];
    const K_ATLA = { ...H2_ATLA, "rezervasyon = planlanan": "ihtiyaç 3 m = stok 2 + alış 1 (alış ayrı ölçülür)" };
    await iletiSifirla(s); yaz(`  1) kısmi 2, artan "": ${await teslimSira(s, no, { 40: 2 }, "")} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "K6", "1) kısmi 2, iade yok", { deri: 16, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 2, ustada: 4 }, s, [`iz ${await rezIz(db)}`], K_ATLA);
    await rezDenet(db, "K6", "1) kısmi 2", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    const fis0 = (await q(db, "select count(*)::int n from public.stk_fis"))[0].n;
    await iletiSifirla(s); yaz(`  2) kalan 4, artan 1: ${await teslimSira(s, no, { 40: 4 }, "1")} · ileti ${kisa(await iletiler(s), 500)}`);
    yaz(`     ağ yükü: ${d.iz.filter((x) => x.startsWith("[YÜK]")).slice(-1).join(" | ") || "-"} · fiş sayısı ${fis0} → ${(await q(db, "select count(*)::int n from public.stk_fis"))[0].n}`);
    if (S206) {
      await olc(db, "K6", "2) kalan 4 + iade 1 → kayıtlar değişmedi (atomik ret denetimi)", { deri: 16, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 2, ustada: 4 }, s, [`iz ${await rezIz(db)}`], K_ATLA);
      // Sonuç "geçti" değil: akış desteklenmiyor. Ret iletisi kullanıcıya ulaşmadıysa ayrıca HATA sayılır.
      const red = /KR161/.test(await iletiler(s)) || d.iz.some((x) => /KR161/.test(x)); if (!red) kalan += 1;
      yaz(`      ${red ? "⊘ işlem atomik olarak reddedildi; bu akış henüz desteklenmiyor (KR161, geçici güvenli duruş — ileti kullanıcıya ulaştı)" : "✗ KR161 iletisi kullanıcıya / yanıta ulaşmadı"}`);
      SONUC.push(["K6", "2) stok + alış + iade", red ? "⊘ işlem atomik olarak reddedildi; bu akış henüz desteklenmiyor (KR161)" : "✗ ret iletisi görünmedi"]);
      await rezDenet(db, "K6", "2) red", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
      await iletiSifirla(s); yaz(`  3) kalan 4, artan "" (iadesiz): ${await teslimSira(s, no, { 40: 4 }, "")} · ileti ${kisa(await iletiler(s), 300)}`);
      await olc(db, "K6", "3) kalan 4 iadesiz kaydedildi", { deri: 16, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 16, tuketim: -4, tamam: 6, ustada: 0 }, s, [`iz ${await rezIz(db)}`], K_ATLA);
      await rezDenet(db, "K6", "3) iadesiz", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    } else {
      await olc(db, "K6", "2) kalan 4 + iade 1 (205: kaydedilir)", { deri: 17, rez: 2, rez_tuk: 2, deri_ayr: 0, deriSerbest: 17, tuketim: -3, tamam: 6, ustada: 0 }, s, [`iz ${await rezIz(db)}`], K_ATLA);
      await rezDenet(db, "K6", "2) kalan 4 + iade 1", { stokM: 2, stokT: 2, alisM: 1, alisT: 1 }, C);
    }
    await sahipsizDenet(db, "K6", "son"); await kapat(a); },
  // IV: İŞ VERME YOLU (kullanıcı: "İş verme yolunun etkilenip etkilenmediğini sınayarak göster"). Reçetede deri Kesim'in altındaki İKİ ara
  // proseste (Boya 0,25 + Temizleme 0,25 m/çift); Üretim işe verilince ikisi kendiliğinden tamamlanır: 080 Boya fişini SADE fis_kes ile,
  // Temizleme fişini fis_kes_rez + rezFisler [Boya] ile keser. 206'da Boya fişi kendi işleminde (ertelenmiş tetikleyici) hesaplanır, son çağrı
  // izli önceki fişi kabul etmeli (178'in KR147'si bu yolu kırardı). Doğru (205 ile aynı olmalı): deri 17, tük 3, ayrılmış 0, serbest 17.
  IV: async () => { yaz("\n══ IV iş verme · iki ara proses (Boya + Temizleme) deriyi tüketir · rezFisler yolu ══");
    const db = dbKur("iv"); const d = yeniDurum(); d.yukIzle = true;
    await q(db, `begin;
      update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-uretim","ad":"Üretim","sira":2}],
        "araProsesler":[{"id":"ap-boya","ad":"Boya","cariId":"zc-fason","ucret":1},{"id":"ap-tem","ad":"Temizleme","cariId":"zc-fason","ucret":1}]}'::jsonb where id = 'tekil';
      insert into public.cariler (id, unvan, tip, ek) values ('zc-fason', 'ZC Fason', 'Personel', '{}'::jsonb);
      update public.cariler set bagli_prosesler = '["Kesim", "Üretim"]'::jsonb where id = 'zc-usta';
      update public.urunler set proses_ucretleri = '{"Kesim":5,"Üretim":5}'::jsonb,
        recete = jsonb_build_array(
          jsonb_build_object('id', 'rs-zc-b', 'eklemeId', 'e-zc-b', 'hammaddeUrunId', 'zc-deri', 'hammaddeAd', 'ZC Deri', 'renk', 'Siyah', 'renkId', 'r-siyah',
            'beden', 'Standart', 'mamulRenk', '1054 - Siyah/Vizon Yılan', 'mamulRenkId', 'k-1054', 'mamulBeden', 'Tüm Bedenler', 'miktar', 0.25, 'birim', 'metre', 'proses', 'Boya'),
          jsonb_build_object('id', 'rs-zc-t', 'eklemeId', 'e-zc-t', 'hammaddeUrunId', 'zc-deri', 'hammaddeAd', 'ZC Deri', 'renk', 'Siyah', 'renkId', 'r-siyah',
            'beden', 'Standart', 'mamulRenk', '1054 - Siyah/Vizon Yılan', 'mamulRenkId', 'k-1054', 'mamulBeden', 'Tüm Bedenler', 'miktar', 0.25, 'birim', 'metre', 'proses', 'Temizleme')),
        ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteEkProsesler', jsonb_build_array('Kesim', 'Üretim'), 'araProsesEklentileri', jsonb_build_object('Kesim', jsonb_build_array('ap-boya', 'ap-tem')),
          'receteOnay', jsonb_build_object('imza', 'zincir-iv', 'onaylayan', 'Fikstür', 'tarih', '2026-12-10T09:00:00Z'))
       where id = 'inc-bot';
      commit;`);
    const a = await ac(db, d); const s = a.sayfa;
    yaz(`  planla 40:6: ${await planla(s, [6, 0])}`); const no = await emirNo(db);
    const IV_ATLA = { "mamul girişi = tamamlanan teslim": "yalnız Kesim teslim edildi (mamul girişi son proseste)", "işçilik = tamamlanan × 5 TRY": "ara proses işçiliği fason carisinde (ayrı denetlenir)" };
    yaz(`  1) İşi Ver Kesim: ${await isiVer(s, no)}`);
    await iletiSifirla(s); yaz(`  2) Kesim teslim 6: ${await teslim(s, no, 6, 7000)} · ileti ${kisa(await iletiler(s), 300)}`);
    await olc(db, "IV", "2) Kesim teslim (hammaddesiz)", { deri: 20, rez: 3, rez_tuk: 0, deri_ayr: 3, deriSerbest: 17, tuketim: 0 }, s, [`iz ${await rezIz(db)}`], IV_ATLA);
    await iletiSifirla(s); yaz(`  3) İşi Ver Üretim (Boya + Temizleme kendiliğinden): ${await isiVer(s, no)} · ileti ${kisa(await iletiler(s), 400)}`);
    await s.waitForTimeout(4000);
    yaz(`     ağ yükü: ${d.iz.filter((x) => x.startsWith("[YÜK]")).join(" | ") || "-"}`);
    const fis = await q(db, "select f.id, f.iptal, (select string_agg(h.miktar::float || ' ' || coalesce(h.ek ->> 'uretimFisAdi', ''), ', ') from public.stk_hareket h where h.fis_id = f.id and h.urun_id = 'zc-deri') deri from public.stk_fis f where f.tur = 'Üretim' order by f.olusturma, f.id");
    yaz(`     üretim fişleri: ${fis.map((f) => `${f.id}${f.iptal ? "(iptal)" : ""} [${f.deri || "-"}]`).join(" · ")}`);
    const fason = (await q(db, "select coalesce(sum(case when yon = 'Alacak' then tutar else -tutar end), 0)::float t, count(*)::int n from public.car_hareket where cari_id = 'zc-fason' and not coalesce(iptal, false)"))[0];
    const r3 = await olc(db, "IV", "3) iş verme: iki ara proses fişi", { deri: 17, rez: 3, rez_tuk: 3, deri_ayr: 0, deriSerbest: 17, tuketim: -3 }, s, [`iz ${await rezIz(db)}`, `fason ${fason.t} TRY (${fason.n} satır)`], IV_ATLA);
    const araFis = fis.filter((f) => /Boya|Temizleme/.test(f.deri || "")).length; const ok2 = araFis === 2; if (ok2) gecen += 1; else kalan += 1;
    yaz(`      ${ok2 ? "✓" : "✗"} iki ara proses fişi kesildi (${araFis})`); SONUC.push(["IV", "3) iki ara proses fişi", ok2 ? "✓" : `✗ ${araFis}`]);
    await rezDenet(db, "IV", "3) iş verme", { stokM: 3, stokT: 3 }, [{ ad: "A", sayfa: s }]);
    await sahipsizDenet(db, "IV", "son"); await kapat(a); },
});
