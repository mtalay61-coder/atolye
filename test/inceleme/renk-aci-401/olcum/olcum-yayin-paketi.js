// ÖLÇÜM — GERİ DÖNÜŞ YAYIN PAKETİ YEREL ÇALIŞMA (inceleme #421). YAYIN_HTML (ör. atolye-erp-v1.744.402.html) SHA'sı YAYIN_SHA ile
// denetlenir (test/inceleme/yayin-ekran.js; React vb. esm.sh'tan, başka dış istek kesilir). Veritabanı: atolye_ekran kopyası `olcum_aci`,
// urun-renk-gorselleri.sql KURULU + bir açı satırı DOLU (bu betik kurar). Beklenen (370 kodu): açılır, kart / katalog çalışır, açı
// tablosuna HİÇ istek gitmez, satırlar olduğu gibi kalır. GORUNTU_DIZIN verilirse kart / katalog ekran görüntüleri oraya.
// Kullanım (depo kökünden): YAYIN_HTML=atolye-erp-v1.744.402.html YAYIN_SHA=<sha256> node test/inceleme/renk-aci-401/olcum/olcum-yayin-paketi.js
const path = require("path"), fs = require("fs");
const R = path.join(__dirname, "../../../..");
const { execFileSync } = require("child_process");
const pg = (args, girdi) => execFileSync("sudo", ["-u", "postgres", ...args], girdi === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input: girdi }).toString();
const Y = require(path.join(R, "test/inceleme/yayin-ekran.js"));
const O = require(path.join(R, "test/ortak.js"));
const DB = "olcum_aci", URUN = "ekr-aci", AD = "Ekran Açı Model";
(async () => {
  pg(["dropdb", "--if-exists", DB]); pg(["createdb", "-T", process.env.EKRAN_DB || "atolye_ekran", DB]);
  pg(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB], fs.readFileSync(path.join(R, "urun-renk-gorselleri.sql"), "utf8"));
  { const { kopruKur } = require(path.join(R, "test/gercek-pg-kopru.js")); const f = kopruKur({ veritabani: DB });
    await f.sorgu(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, pasif, surum) values ($1,$2,'Mamul','çift','Beden',false,1)`, [URUN, AD]);
    await f.sorgu(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-aci',$1,public.stk_renk_coz(null,'Siyah'),public.stk_olcu_coz(null,'40'),0,true)`, [URUN]);
    await f.sorgu(`insert into public.urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) select 'urg-olcum-1', $1, renk_id, 'Siyah', 'Önden', 0, 'data:image/jpeg;base64,AA' from public.stk_varyant where id = 'vry-ekr-aci'`, [URUN]);
    await f.kapat(); }
  const c = await Y.ekranAc(DB);
  const { sayfa, k } = c;
  const GORUNTU = process.env.GORUNTU_DIZIN || "", NO = path.basename(process.env.YAYIN_HTML).replace(/\D+/g, "").slice(-3);
  const aciIstek = []; let restSayisi = 0;
  sayfa.on("request", (r) => { if (/\/rest\/v1\//.test(r.url())) restSayisi++; if (/urun_renk_gorselleri/.test(r.url())) aciIstek.push(r.method() + " " + r.url().slice(0, 100)); });
  const once = await k.sorgu(`select id, aci, md5(gorsel) g from public.urun_renk_gorselleri order by id`);
  console.log("başlık:", await sayfa.evaluate(() => document.title));
  console.log("SURUM (sayfa metninde/global):", await sayfa.evaluate(() => (typeof SURUM !== "undefined" ? SURUM : null) || (document.body.innerText.match(/1\.744\.\d+/) || [""])[0]));
  console.log("tablodaki açı satırları (önce):", once.length);
  await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(1200);
  const ara = sayfa.locator('input[placeholder^="Ara: ürün"]:visible').first();
  if (await ara.count()) { await ara.fill("Ekran Açı"); await sayfa.waitForTimeout(600); }
  await sayfa.evaluate((ad) => { const el = [...document.querySelectorAll("*")].find((x) => x.getBoundingClientRect().width > 0 && (x.textContent || "").trim() === ad && x.children.length === 0);
    let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } } }, AD);
  await sayfa.waitForTimeout(1200);
  await sayfa.locator('text="Renkler ve Bedenler"').first().click().catch(() => {}); await sayfa.waitForTimeout(1000);
  const kart = await sayfa.evaluate(() => ({ siyahSatiri: document.body.innerText.includes("Siyah"), aciDugmesi: document.querySelectorAll("[data-renk-aci-dugme]").length,
    kartAcik: document.body.innerText.includes("Ekran Açı Model") }));
  console.log("kart:", JSON.stringify(kart));
  if (GORUNTU) await sayfa.screenshot({ path: path.join(GORUNTU, `yayin-${NO}-kart.png`) });
  await sayfa.locator('button:has-text("Kapat"):visible').first().click().catch(() => {}); await sayfa.waitForTimeout(600);
  await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(700);
  await sayfa.locator('button:has-text("Katalog"):visible').first().click(); await sayfa.waitForTimeout(700);
  await sayfa.locator(`button:has-text("${AD}"):visible`).first().click(); await sayfa.waitForTimeout(1200);
  const kat = await sayfa.evaluate(() => ({ seritVar: !!document.querySelector("[data-katalog-aci-serit]"), yeniKutu: !!document.querySelector("[data-katalog-buyuk-gorsel]"),
    detayda: document.body.innerText.includes("Ekran Açı Model") }));
  console.log("katalog:", JSON.stringify(kat));
  if (GORUNTU) await sayfa.screenshot({ path: path.join(GORUNTU, `yayin-${NO}-katalog.png`) });
  const sonra = await k.sorgu(`select id, aci, md5(gorsel) g from public.urun_renk_gorselleri order by id`);
  console.log("açı tablosuna istek:", aciIstek.length, JSON.stringify(aciIstek), "| toplam REST isteği:", restSayisi);
  console.log("tablodaki satırlar değişmedi:", JSON.stringify(once) === JSON.stringify(sonra), `(${sonra.length} satır)`);
  console.log("sayfa hataları:", JSON.stringify(c.hatalar));
  console.log("canlı / deneme projesine dış istek:", JSON.stringify(Y.disIstekler));
  await c.tarayici.close(); await k.kapat(); pg(["dropdb", "--if-exists", DB]);
})().catch((h) => { console.error("HATA", h); process.exit(3); });
