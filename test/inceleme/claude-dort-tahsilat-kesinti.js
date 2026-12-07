// DÖRT KULLANICI — KESİNTİDE TAHSİLAT: GECİKMELİ ÇİFT GÖNDERİM VAR MI (6 Aralık, Codex raporu sınırı). Codex koşusunda Muhasebe'nin
// 50 TRY tahsilatı ağ kopukken düştü (`rpc/fis_kes` POST'u connectionreset — sunucuya ULAŞMADI), bağlantı gelince elle yeniden girildi ve
// HEMEN ölçüldü: kasa 350. Açık soru: düşen ilk deneme istemcinin bekleyen kayıt defterinde kalıp SONRADAN (bekleyen yeniden deneme ≈ 1 dk,
// ya da yeniden açılışta) kendiliğinden gönderilirse elle girilenle birlikte İKİ tahsilat olur. Bu betik düşüşten sonra defteri okur, elle
// yeniden girer, 75 sn bekler, sayfayı yeniden açar, 20 sn daha bekler ve kasayı / tahsilat fişlerini ölçer.
// Ayrıca (B) aynı akış YANIT KAYBI ile: istek sunucuya ULAŞIR, işlenir, yanıt düşer — kullanıcı "kaydedilmedi" sanıp yeniden girerse ne olur.
// Koşu (yalnız yerel): şablon `codex_four_template` → node test/inceleme/claude-dort-tahsilat-kesinti.js
const H = require("./codex-dort-yardimci");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const muhasebe = { id: "codex-u3", ad: "Muhasebe", kullaniciAdi: "Muhasebe", eposta: "muhasebe@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: ["cari", "muhasebe", "fisler", "siparis"].includes(m), kaydetme: ["cari", "muhasebe", "fisler", "siparis"].includes(m), silme: m === "fisler" }])) };
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };
const durum = async (db) => (await H.q(db, `select (select coalesce(sum(case when veri ->> 'yon' in ('Giriş', 'giris', 'Gelir', 'Tahsilat') then (veri ->> 'tutar')::numeric else -(veri ->> 'tutar')::numeric end), 0)
    from public.kas_hareket where not coalesce(iptal, false))::float kasa,
  (select count(*)::int from public.stk_fis where tur = 'Tahsilat' and not coalesce(iptal, false)) th,
  (select coalesce(string_agg(tutar::text, ',' order by olusturma), '') from public.stk_fis where tur = 'Tahsilat' and not coalesce(iptal, false)) th_tutar`))[0];

async function senaryo(db, kip) {
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, muhasebe])]);
  { const y = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  const a = await H.ac(db, { ...H.yeniDurum(), kullanici: "Muhasebe" }); const s = a.sayfa;
  console.log(`\n■ ${kip === "kopuk" ? "A — istek sunucuya ULAŞMAZ (connectionreset)" : "B — istek işlenir, YANIT düşer"}`);
  console.log(`Muhasebe · tahsilat 100: ${await H.tahsilat(s, 100)}`);
  const d0 = await durum(db); check(`${kip}: başlangıç tahsilatı kasa 100, 1 fiş`, [d0.kasa, d0.th], [100, 1]);
  let dusen = 0; const sunucuYaniti = [];
  const kes = async (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    dusen++;
    if (kip === "kopuk") return r.abort("connectionreset");
    // Köprü üzerinden sunucuya gider ve işlenir; yanıt tarayıcıya VERİLMEZ. (İlk sürüm `r.fetch()` kullanıyordu: o, sayfanın köprü yönlendirmesini
    // atlayıp gerçek ağa gider — yerelde sunucu yok, istek işlenmedi; B o koşuda A'nın tekrarıydı.)
    const y = await a.k.__yanitla(r.request()).catch((e) => ({ status: 0, body: String(e) }));
    sunucuYaniti.push(`${y.status} ${String(y.body).slice(0, 160)}`);
    return r.abort("connectionreset");
  };
  await s.route(/\/rest\/v1\/rpc\/fis_kes$/, kes);
  console.log(`Muhasebe · tahsilat 50 (ağ sorunu): ${await H.tahsilat(s, 50)}`);
  // Sonuç iletisi beklenir (265: istemcinin yazma denemeleri 0,7 + 1,5 + 3 sn, ardından işlem kimliğiyle doğrulama); en çok 40 sn.
  for (let i = 0; i < 40 && !/kaydedilemedi|kaydedilmedi|KAYDEDİLDİ|doğrulanamadı/.test(await H.iletiler(s)); i++) await s.waitForTimeout(1000);
  const ileti = await H.iletiler(s);
  console.log(`  ileti: ${ileti.slice(0, 500)}`);
  olc(`${kip}: düşüşten sonra istemci defterleri`, await H.defterler(s));
  const d1 = await durum(db);
  check(`${kip}: ağ sorunu denendi`, dusen > 0, true);
  if (kip === "kopuk") check("kopuk: istek sunucuya ulaşmadı — kasa 100, 1 fiş", [d1.kasa, d1.th], [100, 1]);
  else {
    olc("yanıt kaybı: tarayıcıya verilmeyen sunucu yanıtı", sunucuYaniti);
    check("yanıt kaybı: istek sunucuda İŞLENDİ — kasa 150, 2 fiş", [d1.kasa, d1.th], [150, 2]);
    // İLETİ DÜRÜSTLÜĞÜ: istek sunucuda işlendi, yanıt gelmedi — istemci sonucu BİLEMEZ. "hiçbir değişiklik yapılmadı" kesin hükmü burada
    // yanlış; kullanıcı buna güvenip yeniden girerse (yeni istek kimliği) ikinci tahsilat oluşur. 100-app `paraFisiKes` / `stokFisiKes`,
    // 089, 079, 081 aynı metni ağ hatasında da veriyor (main 186'da da aynı). Beklenti iş kuralından: belirsiz sonuç belirsiz söylenmeli.
    // 1.744.256'da FAIL (B1); 1.744.265 düzeltmesi (078 `fisKesGonder`): yanıtsız istek aynı işlem kimliğiyle sunucudan okunur. Bu akışta okuma
    // geçer (kayıt VAR) ama yeniden gönderim de düşer (bağlantı hâlâ kopuk) → ileti "sunucuda KAYDEDİLDİ — yeniden girmeyin" (078 sunucudaVar).
    check("yanıt kaybı: ekran 'hiçbir değişiklik yapılmadı' DEMİYOR (sunucuda kaydedildi)", /kaydedilemedi — hiçbir değişiklik yapılmadı/.test(ileti), false);
    check("yanıt kaybı (265): ekran kaydın sunucuda olduğunu ve yeniden girilmemesini söylüyor", /sunucuda KAYDEDİLDİ — yeniden girmeyin|Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(ileti), true);
  }
  await s.unroute(/\/rest\/v1\/rpc\/fis_kes$/, kes);
  await H.yenileHazir(s);
  const d2 = await durum(db);
  olc(`${kip}: bağlantı geldi + yeniden açılış (kasa / fiş)`, [d2.kasa, d2.th, d2.th_tutar]);
  // Kullanıcı ekranda tahsilatı görmüyorsa yeniden girer (Codex'in adımı). Görüyorsa girmemesi gerekir — ölçülür.
  const ekrandaGorunen = await s.evaluate(() => document.body.innerText.includes("50"));
  const elleGirildi = d2.th === 1;
  if (elleGirildi) console.log(`Muhasebe · tahsilat 50 elle yeniden: ${await H.tahsilat(s, 50)}`);
  else olc(`${kip}: tahsilat sunucuda zaten var — elle yeniden GİRİLMEDİ`, { ekrandaGorunen });
  await s.waitForTimeout(75000);
  const d3 = await durum(db);
  await H.yenileHazir(s); await s.waitForTimeout(20000);
  const d4 = await durum(db);
  olc(`${kip}: 75 sn sonra / yeniden açılış + 20 sn sonra (kasa / fiş / tutarlar)`, [[d3.kasa, d3.th, d3.th_tutar], [d4.kasa, d4.th, d4.th_tutar]]);
  check(`${kip}: sonda TEK 50 — kasa 150, 2 geçerli tahsilat fişi (gecikmeli çift gönderim YOK)`, [d4.kasa, d4.th], [150, 2]);
  olc(`${kip}: son istemci defterleri`, await H.defterler(s));
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a);
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
}

(async () => {
  await senaryo("claude_four_kesinti_a", "kopuk");
  await senaryo("claude_four_kesinti_b", "yanit");
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
