// B1 — YANIT KAYBINDA DÜRÜST İLETİ, DÖRT YOL × ÜÇ KİP (7 Aralık 2026, kullanıcı: "Yanıt kaybolduğunda 'hiçbir değişiklik yapılmadı' deme.
// 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula. Tahsilat, fiş,
// üretim teslimi ve sipariş teslimi yollarını ayrı sına. Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır.")
//
// YOLLAR (gerçek ekran düğmeleri, dört ayrı Kullanıcı rolünde tarayıcı bağlamı; Yönetici "Ali" listede, kurulum için bir kez açar):
//   teslim   — Uretim: üretim kartı › Teslim Al (079, 178 kurulu → rpc/fis_kes_rez)
//   sevk     — Satis: sipariş kartı › Satış Fişi Oluştur › Siparişten seç (089, siparişe bağlı satış = sipariş teslimi; karşılanan yazar)
//   tahsilat — Muhasebe: sipariş kartı › Ödeme gir (100-app paraFisiKes)
//   alis     — Muhasebe: müşteri kartı › Alış fişi (089, siparişsiz; iade yolu)
//   (081 `siparisGerceklestir` ekrandan erişilemiyor: SiparisCard'ın üç bağlandığı yerin üçü de `onSatisFisiAc` veriyor, teslim formu
//   açılmıyor — kart "Satış Fişi Oluştur"da 089'u açar. 081'in hata metni aynı `fisKayitHataMetni`; kapsamı birim testinde.)
//
// KİPLER (yalnız fiş isteği `rpc/fis_kes(_rez)` ve doğrulama okuması `stk_fis?istek=eq.` bozulur; diğer istekler olağan):
//   ulasmadi — fiş POST'ları sunucuya HİÇ iletilmez (connectionreset). Doğrulama okuması geçer. Beklenen: hiçbir kayıt yok, ileti
//              "istek sunucuya ulaşmadı (sunucuda doğrulandı)"; ardından bağlantı gelir, kullanıcı yeniden girer → TAM BİR kayıt.
//   kayip    — fiş POST'u sunucuda İŞLENİR (köprü `__yanitla`), yanıt düşer; istemcinin kendi yeniden denemeleri de aynı (aynı istek
//              kimliği, sunucu zatenVar). Doğrulama okuması başlayınca bağlantı gelmiş sayılır. Beklenen: TAM BİR kayıt, işlem başarılı
//              biter, ekranda "hiçbir değişiklik yapılmadı" YOK, yeniden giriş gerekmez.
//   belirsiz — kayip + doğrulama okuması da düşer. Beklenen: TAM BİR kayıt (sunucuda), ileti "Sonuç doğrulanamadı; yeniden kayıt
//              girmeyin", "hiçbir değişiklik" YOK; bağlantı gelince (online olayı) ertelenmiş doğrulama "sunucuda KAYITLI → fiş <no>"
//              der, no veritabanındaki fişle aynı, kayıt hâlâ TEK (istemci kendiliğinden yeniden göndermedi).
// Beklentiler iş kuralından (kullanıcının cümlesi + fiş kuralı "çift kayıt yok"), istemci kodundan okunmadı.
//
// Koşu (yalnız yerel, canlıya dokunmaz): şablon `codex_four_template` → node test/inceleme/claude-yanit-kaybi-dort-yol.js
//   KIPLER=kayip,belirsiz ile kip seçilir. Eski istemciyle "önce" koşusu: aynı betik o sürümün test.html'iyle (ayrı çalışma ağacı).
const H = require("./codex-dort-yardimci");
const MODLAR = (process.env.KIPLER || "ulasmadi,kayip,belirsiz").split(",");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (n) => n === "Muhasebe" ? ["cari", "muhasebe", "fisler", "siparis"] : n === "Uretim" ? ["uretim", "stok", "siparis"] : ["siparis", "uretim", "stok"];
const users = ["Satis", "Planlama", "Uretim", "Muhasebe"].map((n, i) => ({ id: "codex-u" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(n).includes(m), kaydetme: izin(n).includes(m), silme: n === "Muhasebe" && m === "fisler" }])) }));
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };

const fisler = async (db) => (await H.q(db, "select id, tur, istek from public.stk_fis where not coalesce(iptal, false) order by olusturma"));
const butunluk = async (db, etiket) => { const st = (await H.q(db, H.OLCUM_SQL))[0];
  check(`${etiket} · bütünlük (fişsiz stok/cari/kasa, çift istek/stok/cari/kasa, eksi)`,
    [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]); };
const dogrulanacak = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem("fis:dogrulanacak") || "[]").map((g) => ({ ulasmadi: !!g.ulasmadi, etiket: g.etiket })); } catch (e) { return ["?"]; } });

// İstemcinin iletileri + ekrandaki görünür metin (079 teslim hatası aynı zamanda kartta yazabilir).
const ekranMetni = async (s) => `${await H.iletiler(s)} ‖ ${await s.evaluate(() => document.body.innerText.replace(/\s+/g, " ")).catch(() => "")}`;

async function arizali(a, kip, ad, fn) {
  const s = a.sayfa; const iz = { islendi: 0, ulasmadi: 0, gecti: 0, okumaKesildi: 0, okumaGecti: 0, sunucu: [] }; let dogrulamaBasladi = false;
  const post = async (r) => {
    const istek = r.request(); if (istek.method() !== "POST") return r.fallback();
    let g = {}; try { g = JSON.parse(istek.postData() || "{}").p || {}; } catch (e) { /* gövdesiz */ }
    if (!g.fis) return r.fallback();   // yoklama
    if (kip === "ulasmadi" && !dogrulamaBasladi) { iz.ulasmadi++; return r.abort("connectionreset"); }
    if (kip === "belirsiz" || (kip === "kayip" && !dogrulamaBasladi)) {
      const y = await a.k.__yanitla(istek).catch((e) => ({ status: 0, body: String(e) })); iz.islendi++;
      iz.sunucu.push(`${y.status} ${String(y.body).replace(/"fisNo":"[^"]*"/, '"fisNo":"…"').slice(0, 70)}`);
      return r.abort("connectionreset");
    }
    iz.gecti++; return r.fallback();
  };
  const oku = async (r) => {
    if (r.request().method() !== "GET") return r.fallback();
    if (kip === "belirsiz") { iz.okumaKesildi++; return r.abort("connectionreset"); }
    // Önceki adımdan kalan ertelenmiş doğrulama (dakikada bir) da bu adresi okur: "doğrulama başladı" yalnız bu adımın bozulan isteğinden SONRA.
    if (iz.ulasmadi + iz.islendi > 0) dogrulamaBasladi = true;
    iz.okumaGecti++; return r.fallback();
  };
  const POST_YOL = /\/rest\/v1\/rpc\/fis_kes(_rez)?$/, OKU_YOL = /\/rest\/v1\/stk_fis\?[^#]*istek=eq\./;
  await s.route(POST_YOL, post); await s.route(OKU_YOL, oku);
  await s.evaluate(() => { window.__iletiler = []; });
  const sonuc = await fn();
  // Doğrulama 1,5 + 3 sn bekler, istemcinin kendi yazma denemeleri 0,7 + 1,5 + 3 sn: sonuç iletisi (ya da kayıpta yeniden gönderimin
  // geçmesi) beklenir; en çok 45 sn.
  const bitti = { ulasmadi: /sunucuya ulaşmadı|hiçbir değişiklik/, belirsiz: /doğrulanamadı|hiçbir değişiklik/, kayip: /hiçbir değişiklik|KAYDEDİLDİ/ }[kip];
  for (let i = 0; i < 45; i++) { if (bitti.test(await H.iletiler(s)) || (kip === "kayip" && iz.gecti > 0)) break; await s.waitForTimeout(1000); }
  await s.waitForTimeout(3000);
  await s.unroute(POST_YOL, post); await s.unroute(OKU_YOL, oku);
  console.log(`  ${ad} [${kip}] ekran adımı: ${sonuc}`);
  console.log(`  ${ad} [${kip}] ağ: işlendi-yanıt-düştü ${iz.islendi} · ulaşmadı ${iz.ulasmadi} · doğrulama okuması geçti ${iz.okumaGecti} / düştü ${iz.okumaKesildi} · geçen yeniden gönderim ${iz.gecti}`);
  if (iz.sunucu.length) console.log(`  ${ad} [${kip}] tarayıcıya verilmeyen sunucu yanıtları: ${iz.sunucu.join(" | ")}`);
  return iz;
}

// Bir yolu bir kipte sınar. `yap`: ekran adımı; `tur`: beklenen fiş türü (veritabanında sayılır).
// Ulaşmadı sonrası yeniden giriş: kaydedilmeyen form açık kalır (girilen değerler korunur) — kullanıcı aynı formda yeniden Kaydet'e basar.
// Form kapanmışsa ekran adımı baştan yapılır.
async function yenidenKaydet(s, yap) {
  const fis = s.locator("[data-fis-kaydet]:visible"), odeme = s.locator("[data-siparis-odeme-kaydet]:visible");
  if (await fis.count()) { await fis.first().click(); await s.waitForTimeout(900); const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click(); await s.waitForTimeout(3000); return "açık fişte yeniden Kaydet"; }
  if (await odeme.count()) { await odeme.first().click(); await s.waitForTimeout(3000); return "açık ödeme formunda yeniden Kaydet"; }
  return `form kapalı, baştan: ${await yap()}`;
}
async function yol(db, a, kip, ad, tur, yap) {
  const s = a.sayfa; const once = await fisler(db);
  const iz = await arizali(a, kip, ad, yap);
  const ileti = await H.iletiler(s); const metin = await ekranMetni(s);
  console.log(`  ${ad} [${kip}] ileti: ${ileti.slice(0, 600)}`);
  const sonra = await fisler(db); const yeni = sonra.filter((f) => !once.some((o) => o.id === f.id));
  olc(`${ad} [${kip}] yeni fişler (tür)`, yeni.map((f) => f.tur));
  const hicbir = /hiçbir değişiklik yapılmadı/.test(metin);
  if (kip === "ulasmadi") {
    check(`${ad} [ulaşmadı]: istek sunucuya gitmedi, doğrulama okuması yapıldı`, [iz.islendi, iz.ulasmadi > 0, iz.okumaGecti > 0], [0, true, true]);
    check(`${ad} [ulaşmadı]: sunucuda kayıt YOK`, yeni.length, 0);
    check(`${ad} [ulaşmadı]: ileti "sunucuya ulaşmadı (sunucuda doğrulandı)"`, /kaydedilmedi — istek sunucuya ulaşmadı \(sunucuda doğrulandı\)/.test(ileti), true);
    check(`${ad} [ulaşmadı]: ileti "Sonuç doğrulanamadı" DEMİYOR (sonuç biliniyor)`, /doğrulanamadı/.test(ileti), false);
    // Bağlantı geldi, kullanıcı yeniden girer (ileti buna izin veriyor) → tam bir kayıt.
    await s.evaluate(() => { window.__iletiler = []; });
    const o2 = await fisler(db);
    console.log(`  ${ad} [ulaşmadı] bağlantı geldi, elle yeniden giriş: ${await yenidenKaydet(s, yap)}`);
    await s.waitForTimeout(2000);
    const y2 = (await fisler(db)).filter((f) => !o2.some((o) => o.id === f.id));
    check(`${ad} [ulaşmadı]: yeniden giriş → TAM BİR ${tur} fişi`, y2.map((f) => f.tur), [tur]);
  } else {
    check(`${ad} [${kip}]: istek sunucuda İŞLENDİ, yanıt tarayıcıya ulaşmadı`, iz.islendi > 0, true);
    check(`${ad} [${kip}]: sunucuda TAM BİR ${tur} fişi (çift kayıt yok)`, yeni.map((f) => f.tur), [tur]);
    check(`${ad} [${kip}]: ekranda "hiçbir değişiklik yapılmadı" YOK`, hicbir, false);
    if (kip === "kayip") {
      check(`${ad} [kayıp]: aynı işlem kimliğiyle doğrulandı (okuma + yeniden gönderim geçti)`, [iz.okumaGecti > 0, iz.gecti > 0], [true, true]);
      check(`${ad} [kayıp]: ertelenmiş doğrulama listesi boş (sonuç kesin)`, await dogrulanacak(s), []);
      check(`${ad} [kayıp]: "Sonuç doğrulanamadı" denmiyor (doğrulandı)`, /doğrulanamadı/.test(ileti), false);
    } else {
      check(`${ad} [belirsiz]: ileti "Sonuç doğrulanamadı; yeniden kayıt girmeyin"`, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(ileti), true);
      check(`${ad} [belirsiz]: ertelenmiş doğrulama listesinde bu işlem`, (await dogrulanacak(s)).length, 1);
      // Bağlantı geldi: tarayıcının online olayı ertelenmiş doğrulamayı tetikler (ayrıca dakikada bir ve açılışta).
      await s.evaluate(() => { window.__iletiler = []; window.dispatchEvent(new Event("online")); });
      let son = ""; for (let i = 0; i < 20 && !/KAYITLI|ULAŞMAMIŞ/.test(son); i++) { await s.waitForTimeout(1000); son = await H.iletiler(s); }
      console.log(`  ${ad} [belirsiz] bağlantı geldikten sonra: ${son.slice(0, 400)}`);
      const fisNo = (son.match(/→ fiş (\S+?)[.\s]/) || [])[1] || null;
      check(`${ad} [belirsiz]: bağlantı gelince "sunucuda KAYITLI → fiş <no>", no veritabanındaki fiş`, [/sunucuda KAYITLI/.test(son), fisNo], [true, yeni[0] ? yeni[0].id : "?"]);
      check(`${ad} [belirsiz]: ertelenmiş liste boşaldı`, await dogrulanacak(s), []);
      await s.waitForTimeout(3000);
      const y3 = (await fisler(db)).filter((f) => !once.some((o) => o.id === f.id));
      check(`${ad} [belirsiz]: sonda hâlâ TAM BİR ${tur} fişi (kendiliğinden yeniden gönderim yok)`, y3.map((f) => f.tur), [tur]);
    }
  }
  await butunluk(db, `${ad} [${kip}]`);
}

async function iadeAlisFisi(s) {   // claude-dort-ek.js ile aynı: müşteri kartı › Alış fişi, 1 çift (40) × 100 TRY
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
  await s.waitForTimeout(2500);
  return `Alış fişi Kaydet (${satir} satır)`;
}

async function kip(k) {
  const db = `claude_yk_${k}`;
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, ...users])]);
  { const y = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  console.log(`\n■ KİP ${k}`);
  const A = {}; for (const u of users) A[u.kullaniciAdi] = await H.ac(db, { ...H.yeniDurum(), kullanici: u.kullaniciAdi });
  console.log(`Planlama · plan 6: ${await H.planla(A.Planlama.sayfa, [6, 0])}`);
  const no = ((await H.q(db, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  if (!no) throw new Error("planlama emir açmadı");
  console.log(`Uretim · İşi Ver 6: ${await H.isiVer(A.Uretim.sayfa, no)}`);
  await butunluk(db, `hazırlık [${k}]`);
  await yol(db, A.Uretim, k, "Üretim teslimi", "Üretim", () => H.teslim(A.Uretim.sayfa, no, 3, 2500)).catch(async (e) => { fail++; console.log(`BLOCKED teslim ${e.message}`); });
  await yol(db, A.Satis, k, "Sipariş teslimi (sevk)", "Satış", () => H.sevk(A.Satis.sayfa, 1)).catch(async (e) => { fail++; console.log(`BLOCKED sevk ${e.message}`); });
  await yol(db, A.Muhasebe, k, "Tahsilat", "Tahsilat", () => H.tahsilat(A.Muhasebe.sayfa, 100)).catch(async (e) => { fail++; console.log(`BLOCKED tahsilat ${e.message}`); });
  await yol(db, A.Muhasebe, k, "Fiş (cari kartından Alış)", "Alış", () => iadeAlisFisi(A.Muhasebe.sayfa)).catch(async (e) => { fail++; console.log(`BLOCKED alış ${e.message}`); });
  olc(`[${k}] son fiş listesi (tür)`, (await fisler(db)).map((f) => f.tur));
  for (const a of Object.values(A)) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a); }
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
}

(async () => { for (const k of MODLAR) await kip(k); })().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
