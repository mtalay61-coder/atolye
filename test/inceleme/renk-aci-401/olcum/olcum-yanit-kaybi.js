// ÖLÇÜM — YANIT KAYBI / OKUMA YETKİSİ / SİLME ARŞİVİ (inceleme #421). Test paketi (test/test.html — `node derle.js && node paket-test.js`
// hangi kaynaktan derlendiyse o sürüm: önce 1.744.385, sonra 1.744.401), yerel PG (atolye_ekran kopyası `olcum_aci`, tablo KURULU).
//   Y1  ekleme: sunucu yazar, yanıt düşer, otomatik yeniden deneme ulaşır     Y1b ekleme: sunucu yazar, sonra bağlantı tamamen yok
//   Y2  silme : sunucu siler, yanıt düşer, yeniden deneme ulaşır              Y2b silme : sunucu siler, sonra bağlantı tamamen yok
//   Y3  silinen satırın görseli sunucu arşivinde mi                            Y4  REST okuma: farklı hesaplar (köprü, gerçek rol)
// Y1b / Y2b'de yalnız YAZMALAR düşer, doğrulama okuması (GET) geçer — "doğrulanabilir" durum. Okumanın da düştüğü "sonuç belirsiz"
// durumu test/ekran/ekran-renk-aci.js C2 / C6'da.
// Kullanım (depo kökünden): node test/inceleme/renk-aci-401/olcum/olcum-yanit-kaybi.js > çıktı.txt   (çıktıyı maskele.sh ile maskeleyin)
const R = require("path").join(__dirname, "../../../..");
const path = require("path"), fs = require("fs"), os = require("os");
const { execFileSync } = require("child_process");
const { ekranAc, O } = require(path.join(R, "test/ekran/ortak-ekran.js"));
const URUN = "ekr-aci", AD = "Ekran Açı Model", DB = "olcum_aci";
const pg = (args, girdi) => execFileSync("sudo", ["-u", "postgres", ...args], girdi === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input: girdi }).toString();
const PNG = path.join(os.tmpdir(), "olcum-yanit-kaybi.png");
const GORUNTU = process.env.GORUNTU_DIZIN || "";   // verilirse belirsiz iletinin ekran görüntüsü buraya
fs.writeFileSync(PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));
const yaz = (...a) => console.log(...a);
(async () => {
  pg(["dropdb", "--if-exists", DB]); pg(["createdb", "-T", "atolye_ekran", DB]);
  pg(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB], fs.readFileSync(path.join(R, "urun-renk-gorselleri.sql"), "utf8"));
  const { kopruKur } = require(path.join(R, "test/gercek-pg-kopru.js"));
  const f = kopruKur({ veritabani: DB });
  await f.sorgu(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, pasif, surum) values ($1,$2,'Mamul','çift','Beden',false,1)`, [URUN, AD]);
  await f.sorgu(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-aci',$1,public.stk_renk_coz(null,'Siyah'),public.stk_olcu_coz(null,'40'),0,true)`, [URUN]);
  await f.kapat();
  let mod = null; const kayit = [];
  const e = await ekranAc(DB, { mudahale: async (s, k) => {
    await s.route("**/rest/v1/urun_renk_gorselleri*", async (r) => {
      const q = r.request();
      if (!mod || q.method() !== mod.y) return r.fallback();
      if (mod.islendi) { kayit.push({ y: q.method(), yenidenDeneme: "ağ yok (düştü)" }); return r.abort("failed"); }
      if (mod.kesinti) mod.islendi = true; else mod = null;
      const sahte = { url: () => q.url(), method: () => q.method(), headers: () => q.headers(), postData: () => q.postData() };
      const bir = await k.__yanitla(sahte);
      kayit.push({ y: q.method(), sunucuDurum: bir.status });
      return r.abort("connectionreset");   // sunucu işledi, yanıt cihaza ulaşmadı
    });
  } });
  const { sayfa, k } = e;
  yaz("sayfa:", await sayfa.evaluate(() => document.title));
  const kartAc = async () => {
    await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(800);
    const ara = sayfa.locator('input[placeholder^="Ara: ürün"]:visible').first();
    if (await ara.count()) { await ara.fill("Ekran Açı"); await sayfa.waitForTimeout(500); }
    await sayfa.evaluate((ad) => { const el = [...document.querySelectorAll("*")].find((x) => x.getBoundingClientRect().width > 0 && (x.textContent || "").trim() === ad && x.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } } }, AD);
    await sayfa.waitForTimeout(800);
    if (!(await sayfa.locator("[data-renk-aci-dugme]").count())) await sayfa.locator('text="Renkler ve Bedenler"').first().click().catch(() => {});
    await sayfa.waitForSelector('[data-renk-aci-dugme="Siyah"]', { timeout: 8000 }); await sayfa.waitForTimeout(800);
  };
  const pencereAc = async () => { await sayfa.locator('[data-renk-aci-dugme="Siyah"]').first().click(); await sayfa.waitForSelector("[data-renk-aci-pencere]"); await sayfa.waitForTimeout(400); };
  const kapat = async () => { await sayfa.locator("[data-renk-aci-kapat]").click(); await sayfa.waitForTimeout(300); };
  const pencere = async () => sayfa.evaluate(() => { const p = document.querySelector("[data-renk-aci-pencere]"); if (!p) return null;
    const q = (s) => p.querySelector(s); return { kareler: [...p.querySelectorAll("[data-renk-aci-kare]")].map((x) => x.getAttribute("data-renk-aci-kare")),
      hata: q("[data-renk-aci-hata]") ? q("[data-renk-aci-hata]").textContent.trim() : "", bilgi: q("[data-renk-aci-bilgi]") ? q("[data-renk-aci-bilgi]").textContent.trim() : "" }; });
  const ekle = async (secim, serbest) => {
    if (secim) await sayfa.locator("[data-renk-aci-secim]").selectOption(secim);
    if (serbest !== undefined) await sayfa.locator("[data-renk-aci-serbest]").fill(serbest);
    await sayfa.locator('[data-renk-aci-dosya="galeri"]').setInputFiles(PNG);
    for (let i = 0; i < 60; i++) { if (!(await sayfa.locator("[data-renk-aci-mesgul]").count())) break; await sayfa.waitForTimeout(200); }
    await sayfa.waitForTimeout(500);
  };
  const sunucu = async () => (await k.sorgu(`select id, aci from public.urun_renk_gorselleri where urun_id=$1 order by sira, olusturuldu`, [URUN])).map((x) => x.aci);
  try {
    await kartAc(); await pencereAc();
    await ekle("Önden");
    yaz("başlangıç: sunucu", JSON.stringify(await sunucu()), "ekran", JSON.stringify((await pencere()).kareler));

    yaz("\n== Y1 EKLEME, yanıt kaybı (sunucu yazar, cihaz yanıt alamaz)");
    mod = { y: "POST" }; await ekle("Yandan");
    const p1 = await pencere();
    yaz("  sunucu durumu:", JSON.stringify(kayit.at(-1)), "| ekran hata:", JSON.stringify(p1.hata), "| ekran bilgi:", JSON.stringify(p1.bilgi), "| ekran kareler:", JSON.stringify(p1.kareler), "| sunucu:", JSON.stringify(await sunucu()));
    yaz("  bekleyen defterde tablo:", await sayfa.evaluate(() => JSON.stringify(localStorage.getItem("bekleyen:yazma") || "").includes("urun_renk_gorselleri")));
    yaz("  supabaseIstek yeniden deneme ayarı (__supabaseYenidenDenemeMs):", await sayfa.evaluate(() => JSON.stringify(window.__supabaseYenidenDenemeMs === undefined ? "varsayılan" : window.__supabaseYenidenDenemeMs)));
    yaz("  köprüye ulaşan istekler (bu tablo):", JSON.stringify(k.gunluk ? k.gunluk.filter((x) => /urun_renk_gorselleri/.test(JSON.stringify(x))).slice(-4) : "günlük yok"));
    yaz("\n== Y1b EKLEME, sunucu yazar + yanıt kaybı + ardından bağlantı yok (yeniden denemeler de düşer)");
    mod = { y: "POST", kesinti: true }; await ekle("Arkadan");
    const p1c = await pencere(); mod = null;
    if (GORUNTU) await sayfa.screenshot({ path: path.join(GORUNTU, `yanit-kaybi-Y1b-${process.env.GORUNTU_ETIKET || "istemci"}.png`) });
    yaz("  istekler:", JSON.stringify(kayit.slice(-4)), "| ekran hata:", JSON.stringify(p1c.hata), "| ekran bilgi:", JSON.stringify(p1c.bilgi), "| ekran kareler:", JSON.stringify(p1c.kareler), "| sunucu:", JSON.stringify(await sunucu()));
    await kapat(); await sayfa.locator('button:has-text("Kapat"):visible').first().click().catch(() => {}); await sayfa.waitForTimeout(500);
    await kartAc(); await pencereAc();
    yaz("  kart kapatılıp yeniden açılınca kareler:", JSON.stringify((await pencere()).kareler));

    yaz("\n== Y2 SİLME, yanıt kaybı (sunucu siler, cihaz yanıt alamaz)");
    mod = { y: "DELETE" };
    await sayfa.locator('[data-renk-aci-sil="Yandan"]').click(); await sayfa.waitForTimeout(200);
    await sayfa.locator('[data-renk-aci-sil="onay"]').click(); await sayfa.waitForTimeout(1000);
    const p2 = await pencere();
    yaz("  sunucu durumu:", JSON.stringify(kayit.at(-1)), "| ekran hata:", JSON.stringify(p2.hata), "| ekran bilgi:", JSON.stringify(p2.bilgi), "| ekran kareler:", JSON.stringify(p2.kareler), "| sunucu:", JSON.stringify(await sunucu()));
    yaz("\n== Y2b SİLME, sunucu siler + yanıt kaybı + ardından bağlantı yok");
    if (await sayfa.locator('[data-renk-aci-sil="Arkadan"]').count()) {
      mod = { y: "DELETE", kesinti: true };
      await sayfa.locator('[data-renk-aci-sil="Arkadan"]').click(); await sayfa.waitForTimeout(200);
      await sayfa.locator('[data-renk-aci-sil="onay"]').click(); await sayfa.waitForTimeout(7000);
      const p2c = await pencere(); mod = null;
      yaz("  istekler:", JSON.stringify(kayit.slice(-4)), "| ekran hata:", JSON.stringify(p2c.hata), "| ekran bilgi:", JSON.stringify(p2c.bilgi), "| ekran kareler:", JSON.stringify(p2c.kareler), "| sunucu:", JSON.stringify(await sunucu()));
      await kapat(); await pencereAc();
      yaz("  pencere yeniden açılınca kareler:", JSON.stringify((await pencere()).kareler));
    } else yaz("  Arkadan karesi ekranda yok — atlandı");
    yaz("  (Y2) aynı kareyi yeniden sil:");
    if (await sayfa.locator('[data-renk-aci-sil="Yandan"]').count()) {
      await sayfa.locator('[data-renk-aci-sil="Yandan"]').click(); await sayfa.waitForTimeout(200);
      await sayfa.locator('[data-renk-aci-sil="onay"]').click(); await sayfa.waitForTimeout(1000);
      const p2b = await pencere(); yaz("    ekran hata:", JSON.stringify(p2b.hata), "| kareler:", JSON.stringify(p2b.kareler));
    } else yaz("    kare zaten yok");
    const ar = await k.sorgu(`select satir_id, (veri ? 'gorsel') as gorsel_var, length(veri->>'gorsel') as gorsel_uzunluk from public.silinen_arsiv where tablo='urun_renk_gorselleri'`);
    yaz("\n== Y3 silme arşivi (silinen satırın görseli arşivde mi?):", JSON.stringify(ar));
  } finally { await e.tarayici.close(); }

  yaz("\n== Y4 okuma yetkisi (köprü üzerinden REST GET, farklı hesaplar)");
  const oku = async (eposta) => { const u = `https://x.supabase.co/rest/v1/urun_renk_gorselleri?select=id,aci,gorsel&urun_id=eq.${URUN}`;
    const h = { apikey: "sb_publishable_x", ...(eposta ? { authorization: `Bearer yerel-test:${eposta}` } : {}) };
    const r = await k.__yanitla({ url: () => u, method: () => "GET", headers: () => h, postData: () => null });
    let n = null; try { const b = JSON.parse(r.body); n = Array.isArray(b) ? `${b.length} satır, görsel ${b.every((x) => /^data:image/.test(x.gorsel)) ? "dolu" : "?"}` : b.message; } catch (x) { n = r.body.slice(0, 80); }
    return `${r.status} ${n}`; };
  for (const [ad, ep] of [["ali (Yönetici)", "ali@atolye.local"], ["can (yalnız üretim)", "can@atolye.local"], ["listede olmayan hesap", "yabanci@atolye.local"], ["anon (jetonsuz)", null]])
    yaz(`  ${ad}:`, await oku(ep));
  const roller = await k.sorgu(`select ad, rol from public.stk_kullanicilar where lower(ad) in ('can','ali','veli')`).catch((x) => [{ hata: x.message }]);
  yaz("  (fikstürdeki roller)", JSON.stringify(roller));
  await k.kapat();
})().catch((h) => { console.error("HATA", h); process.exit(3); });
