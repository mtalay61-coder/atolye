#!/usr/bin/env node
// EKRAN SINAMASI — "BELİRLE" SONRASI SÜRÜM ÇAKIŞMASI (4 Aralık, canlı 1.744.118).
// Kullanıcı: "1.744.118'de 'Belirle' sonrası sürüm çakışması çıkıyor: beklenen 11, sunucuda 12, 'muhtemelen bu bilgisayar'. RPC başarılı
// olduktan sonra onUrunGuncelle çağrılıyor. Bunun eski sürümle ikinci ürün yazmasını tetikleyip tetiklemediğini gerçek sunucuyla yerelde
// yeniden üret … Tek cihazda belirleme, ardından normal kart düzenleme ve iki cihazdan gerçek eşzamanlı değişikliği test et."
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156 = taban + Y + R17 + 156; `urunler_surum` tetikleyicisi her UPDATE'te sürümü 1 artırır —
// `hy_kart_kullanim_degistir`in yaptığı UPDATE dahil). Uygulama gerçek-pg-kopru ile yazar (sahte yanıt YOK). Kartların sürümü 11'den başlar
// (canlıdaki ileti: beklenen 11).
//   1   TEK CİHAZ · KART-T › Belirle (renksiz / ölçüsüz)  → kaç ürün PATCH'i, çakışma şeridi, sürüm, ekrandaki değer
//   2   AYNI CİHAZ · KART-T › Düzenle › stok kodu          → yazma geçer mi (çakışmasız, sürüm +1)
//   3   İKİ CİHAZ · KART-C: B Belirle yapar, A (bayat) hemen stok kodunu düzenler → A'da GERÇEK çakışma şeridi korunur, sunucuda B'nin
//       değeri ezilmez
//   4   İKİ CİHAZ AYNI ANDA · KART-C: A ve B (ikisi de güncel) aynı anda stok kodu yazar → biri geçer, öteki çakışma şeridi; ezme yok
//   5   İKİ CİHAZ AYNI ANDA · KART-B (varyantsız): A ve B aynı anda farklı Belirle → biri geçer, öteki sunucu reddi (KR124); şerit yok
//   6   YOKLAMA · KART-Y: B Belirle; A hiçbir şey yapmadan bekler → A'nın ekranına değişiklik yoklamasıyla gelir, A'dan yazma çıkmaz
// Koşu: ISTEMCI_DIZIN=<test/test.html derlenmiş ağaç> KOPRU_PG=<pg modülü> node test/inceleme/ekran-hammadde-yapi-surum.js
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_156", DB = "hy_surum_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const CAKISMA = /Bu kaydı başka bir bilgisayar değiştirdi/;

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  const hy = (await c.query("select public.hy_surum() s")).rows[0].s;
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, surum) values
     ('h-t', 'KART-T', 'Hammadde', null, 'Boyut', 'adet', 991, 11), ('h-c', 'KART-C', 'Hammadde', null, 'Boyut', 'adet', 992, 11),
     ('h-b', 'KART-B', 'Hammadde', null, 'Boyut', 'adet', 993, 11), ('h-y', 'KART-Y', 'Hammadde', null, 'Boyut', 'adet', 994, 11)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-t-0', 'h-t', null, null), ('v-c-0', 'h-c', null, null), ('v-y-0', 'h-y', null, null)`);
  await c.query("commit");
  const durum = async (u) => (await c.query(`select surum, coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') alan, coalesce(ek ->> 'stokKodu', '') kod
     from public.urunler where id = $1`, [u])).rows[0];
  // Kart açma (Stok › Hammadde › ad) ve kartın kendi düğmeleri (data-urun-karti kapsamı; yoksa görünen ilk).
  const kartAc = async (sf, ad) => { await O.modulAc(sf, "Stok"); await sf.waitForTimeout(900);
    const tikla = () => sf.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sf.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(700); await tikla(); }
    await sf.waitForTimeout(1000); };
  const kapsam = (sf, id) => sf.locator(`[data-urun-karti="${id}"]`);
  const belirleHazirla = async (sf, id, rk, ok) => { const k = kapsam(sf, id); await k.locator("[data-hy-ac]").first().click(); await sf.waitForTimeout(300);
    await k.locator('[data-hy-secim="renk"]').first().selectOption(rk); await k.locator('[data-hy-secim="olcu"]').first().selectOption(ok); };
  const belirleTikla = (sf, id) => kapsam(sf, id).locator("[data-hy-kaydet]").first().click();
  const kodHazirla = async (sf, id, kod) => { const k = kapsam(sf, id); await k.locator('[data-kart-eylem="duzenle"]').first().click(); await sf.waitForTimeout(400);
    await k.locator("[data-stok-kodu]").first().fill(kod); };
  const kodKaydet = (sf, id) => kapsam(sf, id).locator('[data-kart-eylem="kaydet"]').first().click();
  const ekranYapi = (sf, id) => sf.evaluate((i) => { const d = document.querySelector(`[data-urun-karti="${i}"] [data-hammadde-yapi]`); return d ? d.getAttribute("data-hammadde-yapi") : null; }, id);
  const cakismaVar = async (sf) => CAKISMA.test(await sf.evaluate(() => document.body.innerText));
  const cakismaTeshis = (sf) => sf.evaluate(() => { const m = document.body.innerText.match(/[^\n]*beklenen \d+ · sunucuda \d+[^\n]*/g); return m ? m.map((x) => x.trim()) : []; });
  // Ağ gözlemi (sayfanın kendi istekleri — köprü günlüğü sorgu dizesini tutmuyor): ürün PATCH'leri (hangi kart, hangi koşul sürümüyle,
  // kaç satır döndü: 0 = sürüm koşulu tutmadı) ve hy_kart_kullanim_degistir çağrıları (durum + KR kodu). Okunan dilim tekrar sayılmaz.
  const izle = (a) => { a.istek = []; a.sayfa.on("requestfinished", async (r) => { const u = r.url();
    if (!/\/rest\/v1\/(urunler\?|rpc\/hy_kart_kullanim_degistir)/.test(u)) return;
    let durum = 0, govde = ""; try { const y = await r.response(); durum = y ? y.status() : 0; govde = y ? await y.text() : ""; } catch (_) { /* gövde yok */ }
    a.istek.push({ m: r.method(), u: decodeURIComponent(u), durum, govde }); }); };
  const gunlukDilim = (a) => { const d = a.istek.slice(a.okunan || 0); a.okunan = a.istek.length; return d; };
  const satirSayisi = (g) => { try { const j = JSON.parse(g); return Array.isArray(j) ? j.length : "?"; } catch (_) { return "?"; } };
  const ozet = (dilim) => ({
    urunPatch: dilim.filter((x) => x.m === "PATCH" && /\/urunler\?/.test(x.u)).map((x) => `${(x.u.match(/id=eq\.([^&]+)/) || [])[1]}@${(x.u.match(/surum=eq\.(\d+)/) || [])[1]}→${x.durum === 200 ? satirSayisi(x.govde) + " satır" : x.durum}`),
    rpc: dilim.filter((x) => /rpc\/hy_kart_kullanim_degistir/.test(x.u)).map((x) => `${x.durum}${(x.govde.match(/KR\d{3}/) || [""])[0] ? " " + x.govde.match(/KR\d{3}/)[0] : ""}`),
  });

  yaz(`ekran-hammadde-yapi-surum · istemci ${surum()} · şablon ${SABLON} · hy_surum() = ${hy} · gerçek yerel PostgreSQL (sahte yanıt yok)`);
  const A = await ekranAc(DB); izle(A); const sa = A.sayfa; sa.on("dialog", (d) => d.accept().catch(() => {}));

  // ─── 1 · TEK CİHAZ BELİRLE ───
  yaz(`\n■ 1 · TEK CİHAZ · KART-T › Belirle › Renksiz / Ölçüsüz`);
  const d10 = await durum("h-t"); yaz(`  SUNUCU önce · ${JSON.stringify(d10)}`);
  await kartAc(sa, "KART-T"); gunlukDilim(A);
  await belirleHazirla(sa, "h-t", "renksiz", "olcusuz"); await belirleTikla(sa, "h-t"); await sa.waitForTimeout(5000);
  const o1 = ozet(gunlukDilim(A)), d11 = await durum("h-t");
  yaz(`  AĞ · RPC ${JSON.stringify(o1.rpc)} · ürün PATCH ${JSON.stringify(o1.urunPatch)}`);
  yaz(`  EKRAN · yapı ${await ekranYapi(sa, "h-t")} · çakışma şeridi ${await cakismaVar(sa)} ${JSON.stringify(await cakismaTeshis(sa))} · bildirim: ${kisa(await toastlar(sa))}`);
  yaz(`  SUNUCU sonra · ${JSON.stringify(d11)}`);
  k_("1a · sunucu işlevi bir kez çağrıldı ve kabul etti; alan sunucuda renksiz/olcusuz, sürüm 11→12", [o1.rpc, d11.alan, d11.surum], [["200"], "renksiz/olcusuz", 12]);
  k_("1b · Belirle sonrası İKİNCİ ürün yazması YOK (PATCH sayısı 0)", o1.urunPatch, []);
  k_("1c · çakışma şeridi yok; ekran sunucudaki değeri gösteriyor", [await cakismaVar(sa), await ekranYapi(sa, "h-t")], [false, "renksiz/olcusuz"]);
  k_("1d · 'Başka cihazdan güncellendi' denmedi (değişikliği bu cihaz yaptı)", /Başka cihazdan/.test(await toastlar(sa)), false);

  // ─── 2 · AYNI CİHAZ NORMAL DÜZENLEME ───
  yaz(`\n■ 2 · AYNI CİHAZ · KART-T › Düzenle › stok kodu "T-01" › Kaydet`);
  await kodHazirla(sa, "h-t", "T-01"); await kodKaydet(sa, "h-t"); await sa.waitForTimeout(4000);
  const o2 = ozet(gunlukDilim(A)), d2 = await durum("h-t");
  yaz(`  AĞ · ürün PATCH ${JSON.stringify(o2.urunPatch)} · EKRAN · çakışma şeridi ${await cakismaVar(sa)} ${JSON.stringify(await cakismaTeshis(sa))} · bildirim: ${kisa(await toastlar(sa))}`);
  yaz(`  SUNUCU · ${JSON.stringify(d2)}`);
  k_("2a · düzenleme tek PATCH ile, güncel sürümle (12) gitti ve kabul edildi", o2.urunPatch, ["h-t@12→1 satır"]);
  k_("2b · sunucuda stok kodu T-01, alan korunuyor, sürüm 13; çakışma şeridi yok", [d2.kod, d2.alan, d2.surum, await cakismaVar(sa)], ["T-01", "renksiz/olcusuz", 13, false]);

  // ─── 3 · İKİ CİHAZ: B Belirle, A bayat düzenleme ───
  yaz(`\n■ 3 · İKİ CİHAZ · KART-C: B Belirle (renksiz / ölçüsüz); A, B'nin değişikliğini görmeden stok kodu "A-01" yazar`);
  const B = await ekranAc(DB); izle(B); const sb = B.sayfa; sb.on("dialog", (d) => d.accept().catch(() => {}));
  await kartAc(sa, "KART-C"); await kartAc(sb, "KART-C"); gunlukDilim(A); gunlukDilim(B);
  await kodHazirla(sa, "h-c", "A-01");                     // A formu açtı (bayat sürüm 11'i biliyor)
  await belirleHazirla(sb, "h-c", "renksiz", "olcusuz"); await belirleTikla(sb, "h-c"); await sb.waitForTimeout(2500);
  const ob3 = ozet(gunlukDilim(B)); const dB3 = await durum("h-c");
  await kodKaydet(sa, "h-c"); await sa.waitForTimeout(4000);  // yoklama (8 sn) gelmeden
  const oa3 = ozet(gunlukDilim(A)), d3 = await durum("h-c");
  yaz(`  B · RPC ${JSON.stringify(ob3.rpc)} · ürün PATCH ${JSON.stringify(ob3.urunPatch)} · çakışma ${await cakismaVar(sb)} · SUNUCU ${JSON.stringify(dB3)}`);
  yaz(`  A · ürün PATCH ${JSON.stringify(oa3.urunPatch)} · çakışma ${await cakismaVar(sa)} ${JSON.stringify(await cakismaTeshis(sa))}`);
  yaz(`  SUNUCU sonra · ${JSON.stringify(d3)}`);
  k_("3a · B: işlev kabul etti, B'den ikinci ürün yazması yok, B'de şerit yok", [ob3.rpc, ob3.urunPatch, await cakismaVar(sb)], [["200"], [], false]);
  k_("3b · A: bayat sürümle (11) giden yazma reddedildi ve GERÇEK çakışma şeridi gösterildi (koruma yerinde)", [oa3.urunPatch, await cakismaVar(sa)], [["h-c@11→0 satır"], true]);
  k_("3c · sunucuda B'nin değeri duruyor, A'nın bayat yazması işlemedi", [d3.alan, d3.kod, d3.surum], ["renksiz/olcusuz", "", 12]);

  // ─── 4 · İKİ CİHAZ AYNI ANDA NORMAL DÜZENLEME ───
  yaz(`\n■ 4 · İKİ CİHAZ AYNI ANDA · KART-C (ikisi de sayfayı yeniledi, güncel): A "A-02", B "B-02" aynı anda Kaydet`);
  const { yenile } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
  for (const s of [sa, sb]) { await yenile(s); await s.waitForTimeout(1000); }
  await kartAc(sa, "KART-C"); await kartAc(sb, "KART-C"); gunlukDilim(A); gunlukDilim(B);
  const d40 = await durum("h-c"); yaz(`  SUNUCU önce · ${JSON.stringify(d40)} · A şerit ${await cakismaVar(sa)} · B şerit ${await cakismaVar(sb)}`);
  await kodHazirla(sa, "h-c", "A-02"); await kodHazirla(sb, "h-c", "B-02");
  await Promise.all([kodKaydet(sa, "h-c"), kodKaydet(sb, "h-c")]); await sa.waitForTimeout(4000);
  const oa4 = ozet(gunlukDilim(A)), ob4 = ozet(gunlukDilim(B)), d4 = await durum("h-c");
  const ca4 = await cakismaVar(sa), cb4 = await cakismaVar(sb);
  yaz(`  A · ürün PATCH ${JSON.stringify(oa4.urunPatch)} · şerit ${ca4} · B · ürün PATCH ${JSON.stringify(ob4.urunPatch)} · şerit ${cb4}`);
  yaz(`  SUNUCU sonra · ${JSON.stringify(d4)}`);
  const kazanan4 = d4.kod === "A-02" ? "A" : d4.kod === "B-02" ? "B" : "?";
  k_("4a · iki yazma da aynı sürümle (12) gitti; tam biri geçti, kaybeden çakışma şeridi aldı", [oa4.urunPatch.length, ob4.urunPatch.length, [ca4, cb4].filter(Boolean).length,
    kazanan4 === "A" ? [ca4, cb4] : [cb4, ca4]], [1, 1, 1, [false, true]]);
  k_("4b · sunucuda kazananın değeri, alan korunuyor, sürüm 13 (ezme yok)", [kazanan4 !== "?", d4.alan, d4.surum], [true, "renksiz/olcusuz", 13]);

  // ─── 5 · İKİ CİHAZ AYNI ANDA BELİRLE ───
  yaz(`\n■ 5 · İKİ CİHAZ AYNI ANDA · KART-B (varyantsız): A Renksiz/Ölçüsüz, B Renkli/Beden — aynı anda Kaydet`);
  for (const s of [sa, sb]) { await yenile(s); await s.waitForTimeout(1000); }   // 4. adımın kaybeden şeridi temizlensin
  await kartAc(sa, "KART-B"); await kartAc(sb, "KART-B"); gunlukDilim(A); gunlukDilim(B);
  yaz(`  önce · A şerit ${await cakismaVar(sa)} · B şerit ${await cakismaVar(sb)}`);
  await belirleHazirla(sa, "h-b", "renksiz", "olcusuz"); await belirleHazirla(sb, "h-b", "renkli", "beden");
  await Promise.all([belirleTikla(sa, "h-b"), belirleTikla(sb, "h-b")]); await sa.waitForTimeout(5000);
  const oa5 = ozet(gunlukDilim(A)), ob5 = ozet(gunlukDilim(B)), d5 = await durum("h-b");
  const ta5 = await toastlar(sa), tb5 = await toastlar(sb);
  yaz(`  A · RPC ${JSON.stringify(oa5.rpc)} · ürün PATCH ${JSON.stringify(oa5.urunPatch)} · yapı ${await ekranYapi(sa, "h-b")} · şerit ${await cakismaVar(sa)} · bildirim: ${kisa(ta5, 200)}`);
  yaz(`  B · RPC ${JSON.stringify(ob5.rpc)} · ürün PATCH ${JSON.stringify(ob5.urunPatch)} · yapı ${await ekranYapi(sb, "h-b")} · şerit ${await cakismaVar(sb)} · bildirim: ${kisa(tb5, 200)}`);
  yaz(`  SUNUCU sonra · ${JSON.stringify(d5)}`);
  const kabul5 = [oa5.rpc[0], ob5.rpc[0]].filter((x) => x === "200").length;
  const kazanan5 = d5.alan === "renksiz/olcusuz" ? "A" : d5.alan === "renkli/beden" ? "B" : "?";
  const kaybedenT = kazanan5 === "A" ? tb5 : ta5, kaybedenRpc = kazanan5 === "A" ? ob5.rpc : oa5.rpc;
  k_("5a · tam biri kabul edildi; öteki sunucu reddi (KR124) ve ekranda sebebiyle", [kabul5, /KR124/.test(kaybedenRpc.join(" ")), /açıldıktan sonra değişmiş/.test(kaybedenT)], [1, true, true]);
  k_("5b · iki cihazdan da ikinci ürün yazması yok; iki cihazda da çakışma şeridi yok", [oa5.urunPatch, ob5.urunPatch, await cakismaVar(sa), await cakismaVar(sb)], [[], [], false, false]);
  k_("5c · kazanan cihazın ekranı sunucudaki değeri gösteriyor; sürüm 11→12", [await ekranYapi(kazanan5 === "A" ? sa : sb, "h-b"), d5.surum], [d5.alan, 12]);
  k_("5d · kaybeden cihazın ekranı da sunucudaki değere geldi (bayat seçimle tekrar denenmez)", await ekranYapi(kazanan5 === "A" ? sb : sa, "h-b"), d5.alan);

  // ─── 6 · YOKLAMA: başka cihazın Belirle'si ekrana kendiliğinden gelir ───
  yaz(`\n■ 6 · YOKLAMA · KART-Y: B Belirle (renksiz / ölçüsüz); A kartı açık, dokunmadan bekler (yoklama 8 sn, kendi yazma ertelemesi 12 sn)`);
  await kartAc(sa, "KART-Y"); await kartAc(sb, "KART-Y"); gunlukDilim(A); gunlukDilim(B);
  const a60 = await ekranYapi(sa, "h-y");
  await belirleHazirla(sb, "h-y", "renksiz", "olcusuz"); await belirleTikla(sb, "h-y");
  let a6 = a60; for (let i = 0; i < 30 && a6 !== "renksiz/olcusuz"; i += 1) { await sa.waitForTimeout(1000); a6 = await ekranYapi(sa, "h-y"); }
  const oa6 = ozet(gunlukDilim(A)), ob6 = ozet(gunlukDilim(B)), d6 = await durum("h-y");
  yaz(`  A · önce ${a60} → sonra ${a6} · ürün PATCH ${JSON.stringify(oa6.urunPatch)} · şerit ${await cakismaVar(sa)} · bildirim: ${kisa(await toastlar(sa), 120)}`);
  yaz(`  B · RPC ${JSON.stringify(ob6.rpc)} · ürün PATCH ${JSON.stringify(ob6.urunPatch)} · SUNUCU ${JSON.stringify(d6)}`);
  k_("6a · A'nın ekranına B'nin değeri yoklamayla geldi; A'dan yazma yok, şerit yok", [a60, a6, oa6.urunPatch, await cakismaVar(sa)], ["belirlenmemis", "renksiz/olcusuz", [], false]);
  // Ardından A aynı kartta normal düzenleme: yoklamanın öğrettiği sürümle (12) çakışmasız gider.
  await kodHazirla(sa, "h-y", "Y-01"); await kodKaydet(sa, "h-y"); await sa.waitForTimeout(4000);
  const oa6b = ozet(gunlukDilim(A)), d6b = await durum("h-y");
  yaz(`  A · stok kodu "Y-01" › ürün PATCH ${JSON.stringify(oa6b.urunPatch)} · şerit ${await cakismaVar(sa)} · SUNUCU ${JSON.stringify(d6b)}`);
  k_("6b · A'nın sonraki düzenlemesi güncel sürümle gitti; alan korunuyor", [oa6b.urunPatch, d6b.kod, d6b.alan, d6b.surum, await cakismaVar(sa)], [["h-y@12→1 satır"], "Y-01", "renksiz/olcusuz", 13, false]);

  const hata = [...A.hatalar, ...B.hatalar];
  k_("sayfa hatası yok", hata, []);
  await A.tarayici.close().catch(() => {}); await B.tarayici.close().catch(() => {}); await A.k.kapat().catch(() => {}); await B.k.kapat().catch(() => {}); await c.end();
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
