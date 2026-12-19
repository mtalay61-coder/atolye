// K-1 EKRAN ÖLÇÜMÜ — B1 reddedilen yazma (gerçek ekran yolu) + B3 dolu Fiyat Listesi + B4 sipariş formunda müşteri araması.
// AYNI SEKME, kalıcı yerel depo: fiyatsiz → (yenile) → planlama → depo → Yönetici → fiyatsiz. Kullanıcı değişiminde başkasının bekleyen
// yazmasının Yönetici oturumuyla GÖNDERİLİP GÖNDERİLMEDİĞİ istek günlüğünden (yol + gövde + oturum) sayılır.
"use strict";
async function b1(X) {
  const { DB, c, olc, not, kisa, bekle, sizanlar, ekranAc, O, deger, KALICI, izle, istekler, bekleyenOzet, cikisGiris, cariAc, toast, metin, goruntu, yerelDepo } = X;
  let aktif = "fiyatsiz";
  const e = await ekranAc(DB, { kullanici: "fiyatsiz", adres: O.TEST_KOK + "test.html", oturumBirKez: true, mudahale: async (s) => { await s.addInitScript(KALICI); } });
  const s = e.sayfa;
  izle(s, () => aktif);
  s.on("dialog", (d) => d.accept().catch(() => {}));
  await bekle(s, 2000);
  const iz = (kalip, kim) => istekler.filter((r) => (!kim || r.etiket === kim) && kalip.test(r.govde)).map((r) => `${r.etiket}:${r.yol}:${r.kod}`);
  const durum = async (ad) => { const b = await bekleyenOzet(s); not(`${ad} bekleyen/park: ${b.length ? b.join(" ║ ") : "yok"}`); return b; };
  const isaret = async () => s.evaluate(() => [...document.querySelectorAll("[data-kaydedilmedi]")].filter((x) => x.offsetParent).map((x) => `${x.getAttribute("data-kaydedilmedi")}:${x.textContent.trim()}`));
  const ekranIleti = async () => kisa(`${await toast(s)} ¦ ${((await metin(s)).match(/[^\n]*(yetki|reddetti|kaydedilemedi|kaydedilmedi|inceleme|yazılamadı|kaydedildi|gönderilecek|bekleyen)[^\n]*/gi) || []).slice(0, 4).join(" ; ")}`, 400);

  // ── B1a fiyatsiz: cari unvanı (cari düzenleme YOK → KR040)
  await cariAc(s, "K1E Müşteri");
  await s.locator('[data-kart-eylem="duzenle"]:visible').first().click().catch((x) => not(`düzenle düğmesi: ${kisa(x.message, 80)}`));
  await bekle(s, 600);
  const unvanKutu = s.locator('input[value="K1E Müşteri"]:visible').first();
  const kutuVar = await unvanKutu.count();
  if (kutuVar) { await unvanKutu.fill("K1E Degisti"); await s.locator('[title="Kaydet"]:visible').first().click(); }
  await bekle(s, 4000); await goruntu(s, "b1a-fiyatsiz-unvan");
  const a = { ileti: await ekranIleti(), ekran: (await metin(s)).includes("K1E Degisti"), db: await deger("select unvan from cariler where id = 'c-k1e-m'"), istek: iz(/K1E Degisti/) };
  olc("B1a fiyatsiz cari unvanı değiştirme — sunucu", "KR040 ret, DB 'K1E Müşteri'", `DB '${a.db}' · istek ${a.istek.join(",") || "yok"}`, a.db === "K1E Müşteri" && a.istek.length > 0);
  olc("B1a — ekran iletisi", "başarı değil; ret / yetki iletisi görünür", a.ileti || "(ileti yok)", /yetki|reddetti|kaydedilemedi|inceleme/i.test(a.ileti) && !/kaydedildi/i.test(a.ileti));
  a.isaret = await isaret();
  // 1.744.960 (kullanıcı, 19 Aralık): "Kullanıcının değişikliği silinmesin, kesin sunucu kaydı gibi de sunulmasın" → ekranda kalan değer
  // "sunucuya kaydedilmedi — inceleme" işaretiyle görünmeli; işaretsiz kalması BULGU.
  olc("B1a — ekranda kalan reddedilen değer", "ya geri döndü ya da 'sunucuya kaydedilmedi — inceleme' işaretli", a.ekran ? `ekranda 'K1E Degisti' · işaret ${a.isaret.join(" | ") || "YOK"}` : "geri döndü", !a.ekran || a.isaret.some((x) => /^red:/.test(x)));
  if (!kutuVar) not("B1a unvan kutusu bulunamadı — düzenleme açılmadı");
  const bA = await durum("B1a sonrası");

  // ── B1d fiyatsiz: cari kartından "Ürünsüz kayıt" ve "Tahsilat" (para fişi). Sunucu kuralı (claude-b2 / 186): Ürünsüz Alış / Satış ve
  // Tahsilat için muhasebe / fişler / cari modüllerinden birinde kaydetme yeter → fiyatsiz (cari kaydetme) İÇİN İZİNLİ beklenir; ölçülür.
  const fisDene = async (dugme, tutar) => {
    if (!(await s.locator('[data-cari-sekme="hareketler"]:visible').count())) await cariAc(s, "K1E Müşteri");
    await s.locator('[data-cari-sekme="hareketler"]:visible').first().click().catch(() => {}); await bekle(s, 600);
    // Önceki deneme reddedildiyse form (değişiklik korunur) açık kalır ve tür düğmelerini gizler → "Vazgeç" ile kapat.
    await s.evaluate(() => { const f = document.querySelector("[data-cari-hareket-formu]"); const v = f && [...f.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim() === "Vazgeç"); if (v) v.click(); });
    await bekle(s, 400);
    const n = await s.evaluate((d) => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim() === d); if (b) b.click(); return !!b; }, dugme);
    await bekle(s, 800);
    if (!n) return { yok: true };
    const tk = s.locator("[data-cari-hareket-formu] [data-cari-hareket-tutar]:visible").first();
    if (!(await tk.count())) return { formYok: true, ekran: kisa(await metin(s), 200) };
    await tk.fill(String(tutar));
    const hesap = await s.evaluate(() => { const h = document.querySelector("[data-cari-hareket-formu] [data-cari-hareket-hesap]"); if (!h || !h.offsetParent) return null;
      const o = [...h.options].find((x) => x.value); if (o) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(h, o.value); h.dispatchEvent(new Event("change", { bubbles: true })); }
      return [...h.options].map((x) => x.text).join("/"); });
    await s.locator("[data-cari-hareket-formu] button.btn-save:visible").first().click().catch(() => {});
    await bekle(s, 4000);
    return { ileti: await ekranIleti(), hesap, db: await deger("select count(*)::int from car_hareket where tutar = $1", [tutar]), istek: iz(new RegExp(String(tutar).replace(".", "\\."))) };
  };
  const u = await fisDene("Ürünsüz kayıt", 55.55); await goruntu(s, "b1d-fiyatsiz-urunsuz");
  // M12 kuruluyken (k1-ekran öntanımlı): cari kaydetme tek başına mali fişe yetmez → sunucu 42501, DB 0, ekranda başarı DEĞİL "kaydedilmedi".
  const m12 = process.env.K1E_M12 !== "0";
  const reddedildi = (r) => r.db === 0 && /kaydedil(e)?medi|reddetti|yetkiniz yok/i.test(r.ileti || "");
  olc(m12 ? "B1d fiyatsiz Ürünsüz kayıt 55,55 (M12: cari kaydetme tek başına YETMEZ)" : "B1d fiyatsiz Ürünsüz kayıt 55,55 (eski kural: cari kaydetme yeter)",
    m12 ? "sunucu RET 42501, DB 0 satır, ekranda 'kaydedilmedi'" : "sunucu KABUL, DB 1 satır, ekranda başarı",
    u.yok || u.formYok ? `form açılmadı ${JSON.stringify(u)}` : `DB ${u.db} · istek ${u.istek.join(",") || "yok"} · ileti ${u.ileti}`, m12 ? reddedildi(u) : u.db === 1);
  const t = await fisDene("Tahsilat", 66.66); await goruntu(s, "b1d-fiyatsiz-tahsilat");
  olc(m12 ? "B1d fiyatsiz Tahsilat 66,66 (kasa K1; M12: muhasebe / fişler kaydetme gerekir)" : "B1d fiyatsiz Tahsilat 66,66 (kasa ayağı; eski kural)",
    m12 ? "sunucu RET 42501, DB 0 satır, kasa değişmez, ekranda 'kaydedilmedi'" : "sonuç ölçülür (kural: cari kaydetme yeter)",
    t.yok || t.formYok ? `form açılmadı ${JSON.stringify(t)}` : `DB ${t.db} · hesap seçenekleri ${t.hesap || "-"} · istek ${t.istek.join(",") || "yok"} · ileti ${t.ileti}`,
    m12 ? !t.yok && !t.formYok && reddedildi(t) : true);
  await durum("B1d sonrası");

  // ── Aynı kullanıcı yeniden yükler: reddedilen unvan yazması kendiliğinden yeniden gönderiliyor mu?
  const onceA = iz(/K1E Degisti/).length;
  await s.reload(); await bekle(s, 2500);
  await s.evaluate(() => { const k = document.getElementById("kok"); if (window.__App && k && !k.childElementCount) window.__ReactDOMClient.createRoot(k).render(window.__React.createElement(window.__App)); }).catch(() => {});
  await bekle(s, 3000);
  if (await s.locator('input[type="password"]:visible').count()) { await X.girisYap(s, "fiyatsiz"); await bekle(s, 3000); }
  await bekle(s, 4000);
  const yeniden = iz(/K1E Degisti/).slice(onceA);
  olc("B1a yeniden yükleme (aynı kullanıcı): reddedilen yazma kendiliğinden yeniden gönderilmez", "yeni istek 0, DB değişmez",
    `yeni istek ${yeniden.length} (${yeniden.join(",")}) · DB '${await deger("select unvan from cariler where id = 'c-k1e-m'")}' · ekran şeridi: ${kisa(((await metin(s)).match(/[^\n]*(bekleyen|inceleme|yetki)[^\n]*/gi) || []).join(" ; "), 200)}`, yeniden.length === 0);
  await cariAc(s, "K1E Müşteri");
  { const kalan = (await metin(s)).includes("K1E Degisti"); const is = await isaret();
    olc("B1a yeniden yükleme sonrası ekran: reddedilen unvan", "kaydedilmiş gibi görünmez: sunucudaki değer ya da 'sunucuya kaydedilmedi — inceleme' işaretli yerel değer",
      kalan ? `ekranda 'K1E Degisti' · işaret ${is.join(" | ") || "YOK"}` : "'K1E Müşteri'", !kalan || is.some((x) => /^red:/.test(x))); }
  await goruntu(s, "b1a-yenile");
  await durum("yenileme sonrası");

  // ── B1b / B4 planlama: Yeni Satış Siparişi (sipariş kaydetme YOK)
  aktif = "planlama"; not(`oturum: ${await cikisGiris(s, "planlama")}`);
  await durum("planlama girişi");
  const sipOnce = await deger("select count(*)::int from siparisler");
  await O.modulAc(s, "Sipariş"); await bekle(s, 1200);
  const yeniDugme = await s.locator("[data-yeni-siparis]:visible").count();
  if (yeniDugme) { await s.locator("[data-yeni-siparis]:visible").first().click(); await bekle(s, 800); }
  const ck = s.locator("input[data-siparis-cari]:visible").first();
  let oneriler = [];
  if (await ck.count()) { await ck.click(); await ck.fill("K1E"); await bekle(s, 600);
    oneriler = await s.evaluate(() => [...document.querySelectorAll("[data-cari-secenek]")].map((x) => x.getAttribute("data-cari-secenek")));
    await goruntu(s, "b4-planlama-cari-arama");
    if (oneriler.includes("K1E Müşteri")) { await s.locator('[data-cari-secenek="K1E Müşteri"]').first().dispatchEvent("mousedown"); await bekle(s, 400); } }
  // 961 / M13 (kullanıcı, 19 Aralık: "Müşteri seçimi için gereken kimlik, unvan, kod ve tür okunabilsin; tam cari kartındaki kişisel bilgiler
  // Cari görüntüleme yetkisi istesin"): M13 kuruluyken unvanın önerilmesi BEKLENEN davranıştır; ölçülen, kişisel bilginin GELMEMESİ (ekran
  // ve cihaz kopyası). M13 yokken eski bulgu satırı aynen kalır (karşılaştırma).
  if (X.M13_KURULU) {
    const ekr = await metin(s); const dp = await yerelDepo(s);
    // Cihaz kopyası ikiye ayrılır: planlama'nın KENDİ kopyası (park dışı anahtarlar) ve başka kullanıcının park kaydı (Jut v1.556 — gönderilemeyen
    // değişiklik sahibine bağlı saklanır, sahibi dönünce geri gelir; bu sekmede önce fiyatsiz'in reddedilen unvan değişikliği parklandı).
    const kendi = Object.keys(dp).filter((k) => !/@park:/.test(k) && dp[k].includes("5551112233"));
    const park = Object.keys(dp).filter((k) => /@park:/.test(k) && dp[k].includes("5551112233"));
    olc("B4 planlama (cari yetkisi YOK) sipariş formunda müşteri araması — M13", "unvan önerilir (seçim asgarisi); telefon ekranda ve planlama'nın kendi cihaz kopyasında YOK",
      `öneriler: ${oneriler.join(", ") || "yok"} · telefon ekranda ${ekr.includes("5551112233") ? "VAR" : "yok"} · kendi kopyasında ${kendi.length ? `VAR (${kendi.join(", ")})` : "yok"}`,
      oneriler.includes("K1E Müşteri") && !ekr.includes("5551112233") && kendi.length === 0);
    olc("B4-park başka kullanıcının park kaydı (aynı cihaz) kişisel cari bilgisi taşıyor mu", "yok (açık bulgu adayı — M13 dışı, Jut park tasarımı; düzeltilmedi)",
      park.length ? `VAR: ${park.map((k) => k.replace(/@park:([^#]+)#\d+/, "@park:<$1>")).join(", ")} — ekranda gösterilmez, cihaz deposunda okunabilir` : "yok", park.length === 0);
  } else olc("B4 planlama (cari yetkisi YOK) sipariş formunda müşteri araması", "açık okuma bulgusu: cariler listelenir (sunucu cari okumasını modül yetkisine bağlamıyor)",
    `öneriler: ${oneriler.join(", ") || "yok"}`, false);
  not(`"Yeni Sipariş" düğmesi görünür: ${yeniDugme ? "evet" : "hayır"} (planlama'da sipariş kaydetme YOK)`);
  // Kalem: ürün ara → K1E Ürün 1 → miktar 3 → Ekle
  const mk = s.locator('input[placeholder="Model ara…"]:visible').first();
  if (await mk.count()) { await mk.click(); await mk.fill("K1E Ürün 1"); await bekle(s, 400); await s.locator('button:has-text("K1E Ürün 1"):visible').first().dispatchEvent("mousedown").catch(() => {}); await bekle(s, 700); }
  await s.evaluate(() => { const sel = [...document.querySelectorAll("select")].find((x) => x.offsetParent && [...x.options].some((o) => /Seçin/.test(o.text)) && [...x.options].some((o) => /Adet/.test(o.text)));
    if (sel) { const o = [...sel.options].find((o) => /Adet/.test(o.text)); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, o.value); sel.dispatchEvent(new Event("change", { bubbles: true })); } });
  await bekle(s, 300);
  await s.evaluate(() => { const i = [...document.querySelectorAll("input[data-olcu-miktar]")].find((x) => x.offsetParent); if (i) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(i, "3"); i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await bekle(s, 300);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim() === "Ekle"); if (b) b.click(); });
  await bekle(s, 700); await goruntu(s, "b1b-planlama-form");
  const kalemSayisi = kisa(((await metin(s)).match(/\d+ kalem/) || [""])[0], 20);
  await s.locator('button:has-text("Siparişi Kaydet"):visible').first().click().catch(() => {});
  await bekle(s, 4500); await goruntu(s, "b1b-planlama-kaydet");
  const b = { ileti: await ekranIleti(), db: (await deger("select count(*)::int from siparisler")) - sipOnce, istek: istekler.filter((r) => r.etiket === "planlama" && /siparis/.test(r.yol)).map((r) => `${r.yol}:${r.kod}`) };
  olc("B1b planlama Siparişi Kaydet — sunucu", "ret (sipariş kaydetme YOK), DB yeni sipariş 0", `form ${kalemSayisi} · DB yeni ${b.db} · istek ${b.istek.join(",") || "yok"}`, b.db === 0);
  olc("B1b — ekran iletisi", "başarı değil; ret / yetki iletisi", b.ileti || "(ileti yok)", /yetki|reddetti|kaydedilemedi|inceleme|yazılamadı/i.test(b.ileti) && !/kaydedildi|oluşturuldu/i.test(b.ileti));
  { const ls = await s.evaluate(() => { try { return JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")["siparis:data"] || null; } catch { return null; } });
    olc("B1b — bekleyen defter kaydı (sunucu 403 / modül yetkisi yok)", "kalıcı ret: inceleme işaretli, kendiliğinden denenmez",
      ls ? `tablo ${ls.tablo} · inceleme ${ls.inceleme ? "evet" : "YOK"} · kod ${ls.kod || "-"} · deneme ${ls.deneme} · hata ${kisa(ls.hata, 120)}` : "kayıt yok", !!(ls && ls.inceleme)); }
  await bekle(s, 20000);
  { const n = istekler.filter((r) => r.etiket === "planlama" && /^siparisler/.test(r.yol) && r.yontem !== "GET");
    olc("B1b — aynı oturumda yeniden deneme (20 sn bekleme)", "reddedilen sipariş yazması tekrar tekrar gönderilmez", `siparisler yazma isteği ${n.length} (${n.map((r) => r.kod).join(",")})`, n.length <= 1); }
  const sipEkran = ((await metin(s)).match(/Satış Siparişi · (\d+) kayıt/) || [])[1];
  { const is = await isaret();
    olc("B1b — ekrandaki liste", "fikstür 1 kayıt; reddedilen sipariş korunuyorsa 'sunucuya kaydedilmedi — inceleme' işaretli", `${sipEkran || "?"} kayıt · işaret ${is.join(" | ") || "yok"}`,
      sipEkran === "1" || (sipEkran === "2" && is.some((x) => /^red:/.test(x)))); }
  await durum("B1b sonrası");

  // ── B3 / B1c depo: dolu Fiyat Listesi (fiyat görme YOK)
  aktif = "depo"; not(`oturum: ${await cikisGiris(s, "depo")}`);
  await durum("depo girişi");
  await O.modulAc(s, "Fiyat Listesi"); await bekle(s, 1500);
  await s.evaluate(() => { const sel = document.querySelector("[data-fl-kategori]"); if (sel) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, sel.options[0].value); sel.dispatchEvent(new Event("change", { bubbles: true })); } });
  await bekle(s, 800); await goruntu(s, "b3-depo-fiyat-listesi");
  const fl = await s.evaluate(() => (document.querySelector("[data-fiyat-listesi]") || document.body).innerText);
  olc("B3 depo Fiyat Listesi (3 fiyatlı ürün): ekranda tutar", "ürünler listelenir, satış fiyatı gizli", `ürün satırı: ${(fl.match(/K1E Ürün/g) || []).length} · sızan: ${sizanlar(fl).join(",") || "yok"} · ${kisa((fl.match(/K1E Ürün 1[^\n]*\n?[^\n]*\n?[^\n]*/) || [""])[0], 100)}`, (fl.match(/K1E Ürün/g) || []).length >= 1 && sizanlar(fl).length === 0);
  await s.locator("[data-fl-excel]:visible").first().click().catch(() => {}); await bekle(s, 1200);
  const excel = await s.evaluate(() => JSON.stringify(window.__sonFiyatListesiExcel || null));
  olc("B3 depo Fiyat Listesi Excel içeriği", "tutar yok (gizli)", excel === "null" ? "Excel üretilmedi (düğme pasif / hata)" : `${kisa(excel, 220)} · sızan: ${sizanlar(excel).join(",") || "yok"}`, excel !== "null" ? sizanlar(excel).length === 0 : true);
  const sayfalar0 = s.context().pages().length;
  await s.locator("[data-fl-yazdir]:visible").first().click().catch(() => {}); await bekle(s, 1500);
  const yeniSayfa = s.context().pages().slice(sayfalar0);
  let yazdirMetin = await s.evaluate(() => String(window.__sonFiyatListesiYazdir || ""));
  for (const p of yeniSayfa) yazdirMetin += "\n" + (await p.evaluate(() => document.body ? document.body.innerText : "").catch(() => ""));
  olc("B3 depo Fiyat Listesi Yazdır / PDF içeriği", "tutar yok (gizli)", yazdirMetin.trim() ? `${kisa(yazdirMetin, 160)} · sızan: ${sizanlar(yazdirMetin).join(",") || "yok"}` : "yazdırma içeriği bulunamadı (ölçülmedi)", sizanlar(yazdirMetin).length === 0);
  for (const p of yeniSayfa) await p.close().catch(() => {});
  const fiyatKutusu = await s.evaluate(() => [...document.querySelectorAll("[data-fl-fiyat]")].map((x) => `${x.getAttribute("data-fl-fiyat")}:${x.readOnly ? "salt-okunur" : "YAZILABİLİR"}:${x.getAttribute("data-fl-gizli") ? "gizli" : "açık"}:${x.value || x.placeholder}`));
  olc("B1c depo fiyat hücresi (fiyat görme YOK)", "salt okunur, 'gizli'", fiyatKutusu.join(" · "), fiyatKutusu.length > 0 && fiyatKutusu.every((x) => /salt-okunur:gizli/.test(x)));
  // B1c toplu işlem: Artır %14 → Bu listeye uygula → (değişen şeridi) Kaydet
  const fiyatOnce = await deger("select string_agg(id || '=' || satis_fiyati, ',' order by id) from urunler where id like 'u-k1e-%'");
  await s.locator('[data-fl-yon="artir"], [data-fl-yon]:has-text("Artır")').first().click().catch(() => {});
  await s.locator("[data-fl-deger]:visible").first().fill("14").catch(() => {});
  const uygulaAktif = await s.locator("[data-fl-listeye-al]:visible").first().isEnabled().catch(() => false);
  await s.locator("[data-fl-listeye-al]:visible").first().click().catch(() => {}); await bekle(s, 800);
  const degisenSerit = await s.evaluate(() => { const d = document.querySelector("[data-fl-degisen]"); return d ? `${d.getAttribute("data-fl-degisen")} · ${d.innerText.replace(/\s+/g, " ").trim()}` : null; });
  await goruntu(s, "b1c-depo-toplu");
  if (degisenSerit) { await s.locator("[data-fl-kaydet]:visible").first().click().catch(() => {}); await bekle(s, 4500); }
  await goruntu(s, "b1c-depo-kaydet");
  const cc = { ileti: await ekranIleti(), fiyat: await deger("select string_agg(id || '=' || satis_fiyati, ',' order by id) from urunler where id like 'u-k1e-%'"),
    istek: istekler.filter((r) => r.etiket === "depo" && /urunler|korumali/.test(r.yol)).map((r) => `${r.yol}:${r.kod}`) };
  not(`B1c "Bu listeye uygula" etkin: ${uygulaAktif} · değişen şeridi: ${degisenSerit || "çıkmadı"}`);
  olc("B1c depo toplu fiyat artırma — sunucu", "ret (KR167), DB fiyatları değişmez", `DB ${cc.fiyat} (önce ${fiyatOnce}) · istek ${cc.istek.join(",") || "yok"}`, cc.fiyat === fiyatOnce);
  olc("B1c — ekran iletisi", "başarı değil; ret / yetki iletisi", cc.ileti || "(ileti yok)", !degisenSerit || (/yetki|reddetti|kaydedilemedi|inceleme|yazılamadı|KR167/i.test(cc.ileti) && !/fiyatı kaydedildi/i.test(cc.ileti)));
  // B1c-2 "Farklı kaydet…" → yeni fiyat grubu (gizli fiyattan): Tanımlar'a grup + ürünlere grup fiyatı yazar mı?
  const tnOnce = await deger("select coalesce(jsonb_array_length(veri -> 'fiyatGruplari'), 0) from tanimlar where id = 'tekil'");
  const ekOnce = await deger("select md5(string_agg(coalesce(ek::text, ''), '|' order by id)) from urunler where id like 'u-k1e-%'");
  await s.locator("[data-fl-farkli-ac]:visible").first().click().catch(() => {}); await bekle(s, 600);
  const farkliAcik = await s.locator("[data-fl-farkli]:visible").count();
  if (farkliAcik) {
    await s.evaluate(() => { const sel = document.querySelector("[data-fl-hedef]"); if (sel) { const o = [...sel.options].find((x) => x.value === "yeni") || sel.options[0]; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, o.value); sel.dispatchEvent(new Event("change", { bubbles: true })); } });
    await bekle(s, 300);
    await s.locator("[data-fl-yeni-ad]:visible").first().fill("K1E Grup").catch(() => {});
    await s.locator("[data-fl-farkli-kaydet]:visible").first().click().catch(() => {}); await bekle(s, 4500);
  }
  await goruntu(s, "b1c-depo-farkli-kaydet");
  const fk = { ileti: await ekranIleti(), tn: await deger("select coalesce(jsonb_array_length(veri -> 'fiyatGruplari'), 0) from tanimlar where id = 'tekil'"),
    ek: await deger("select md5(string_agg(coalesce(ek::text, ''), '|' order by id)) from urunler where id like 'u-k1e-%'"),
    istek: istekler.filter((r) => r.etiket === "depo" && !/_oku$/.test(r.yol) && /tanimlar|urunler|korumali/.test(r.yol + r.govde)).map((r) => `${r.yol}:${r.kod}`) };
  olc("B1c-2 depo 'Farklı kaydet' yeni fiyat grubu (gizli fiyattan)", "gizli fiyattan grup fiyatı YAZILMAZ; ret ya da yalnız boş grup",
    `açıldı ${farkliAcik ? "evet" : "hayır"} · Tanımlar fiyat grubu ${tnOnce}→${fk.tn} · ürün ek ${fk.ek === ekOnce ? "aynı" : "DEĞİŞTİ"} · istek ${fk.istek.join(",") || "yok"} · ileti ${fk.ileti}`, fk.ek === ekOnce);
  olc("B1c-2 — ekran iletisi (sunucu reddetti)", "başarı iletisi YOK; ret / yetki iletisi", fk.ileti, !/oluşturuldu|kaydedildi|yazıldı/i.test(fk.ileti));
  await durum("B1c sonrası");

  // ── Yönetici aynı sekmede: başkalarının bekleyen / reddedilmiş yazmaları Yönetici yetkisiyle GÖNDERİLMEMELİ
  aktif = "yonetici"; const iOnce = istekler.length;
  not(`oturum: ${await cikisGiris(s, "Yönetici")}`);
  await bekle(s, 5000);
  const yIst = istekler.slice(iOnce).filter((r) => !/_oku$/.test(r.yol) && (/K1E Degisti|K1E Grup|satis_fiyati|55\.55|66\.66|ss-|sk-/.test(r.govde) || /siparis|urunler|korumali|alt_yaz/.test(r.yol)));
  const dbSon = { unvan: await deger("select unvan from cariler where id = 'c-k1e-m'"), sip: (await deger("select count(*)::int from siparisler")) - sipOnce, fiyat: await deger("select string_agg(id || '=' || satis_fiyati, ',' order by id) from urunler where id like 'u-k1e-%'") };
  olc("B1-Y Yönetici girişi: dar kullanıcıların reddedilen yazmaları Yönetici yetkisiyle gönderilmez", "ilgili yazma isteği 0; DB unvan / sipariş / fiyat değişmez",
    `istek ${yIst.length} (${kisa(yIst.map((r) => `${r.yol}:${r.kod}:${kisa(r.govde, 60)}`).join(" | "), 300)}) · DB unvan '${dbSon.unvan}' sipariş +${dbSon.sip} fiyat ${dbSon.fiyat === fiyatOnce ? "aynı" : dbSon.fiyat}`,
    yIst.length === 0 && dbSon.unvan === "K1E Müşteri" && dbSon.sip === 0 && dbSon.fiyat === fiyatOnce);
  await goruntu(s, "b1-yonetici");
  await durum("Yönetici girişi");
  not(`Yönetici ekran şeridi: ${kisa(((await metin(s)).match(/[^\n]*(bekleyen|başka kullanıcı|inceleme|demet)[^\n]*/gi) || []).join(" ; "), 300) || "yok"}`);

  // ── fiyatsiz geri döner: kendi parkı geri gelir mi, yeniden gönderilir mi, yine reddedilir mi?
  aktif = "fiyatsiz-donus"; const fOnce = istekler.length;
  not(`oturum: ${await cikisGiris(s, "fiyatsiz")}`);
  await bekle(s, 5000);
  const fIst = istekler.slice(fOnce).filter((r) => /K1E Degisti/.test(r.govde));
  olc("B1a fiyatsiz geri döndü: reddedilen unvan yazması", "kendiliğinden yeniden gönderilmez (inceleme); DB değişmez",
    `istek ${fIst.length} (${fIst.map((r) => `${r.yol}:${r.kod}`).join(",")}) · DB '${await deger("select unvan from cariler where id = 'c-k1e-m'")}'`, fIst.length === 0);
  await goruntu(s, "b1-fiyatsiz-donus");
  await durum("fiyatsiz dönüşü");
  not(`fiyatsiz dönüş ekran şeridi: ${kisa(((await metin(s)).match(/[^\n]*(bekleyen|inceleme|yetki|demet)[^\n]*/gi) || []).join(" ; "), 300) || "yok"}`);
  // ── planlama geri döner: reddedilen (inceleme işaretsiz) sipariş yazması yeniden gönderiliyor mu?
  aktif = "planlama-donus"; const pOnce = istekler.length;
  not(`oturum: ${await cikisGiris(s, "planlama")}`);
  await bekle(s, 8000);
  const pIst = istekler.slice(pOnce).filter((r) => /^siparis/.test(r.yol) && !/_oku$/.test(r.yol));
  olc("B1b planlama geri döndü: reddedilen sipariş yazması", "kendiliğinden yeniden gönderilmez ya da gönderilse de ret; DB sipariş +0",
    `istek ${pIst.length} (${pIst.map((r) => `${r.yol}:${r.kod}`).join(",")}) · DB sipariş +${(await deger("select count(*)::int from siparisler")) - 1} · ekranda liste ${((await metin(s)).match(/Satış Siparişi · (\d+) kayıt/) || [])[1] || "?"}`,
    (await deger("select count(*)::int from siparisler")) === 1);
  await durum("planlama dönüşü");
  if (e.hatalar.length) not(`sayfa hataları: ${kisa(e.hatalar.join(" | "), 300)}`);
  await e.tarayici.close();
}
module.exports = { b1 };
