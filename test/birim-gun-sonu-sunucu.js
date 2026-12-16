// BİRİM TESTİ — GÜN SONU RAPORU SUNUCU FONKSİYONU (v1.687.0)
//
// Kullanıcı: "Sunucudan otomatik gönderilsin, uygulama açık olmasa da; stok miktarları detaysız olsun — stok miktarı,
// alış fiyatı ve stok tutarı yeterli, renk beden gerek yok."
// Üretilen `supabase-gun-sonu-fonksiyonu.ts` gerçekten çalıştırılır: TypeScript'ten JavaScript'e çevrilir, Supabase
// istemcisi (veritabanı satırları snake_case + `ek`, uygulamadaki gibi) ve SMTP taklit edilir.
// İddialar:
//   • Çekirdek çıkarımı tam: fonksiyon tanımsız ad hatası vermeden raporu kurar.
//   • Zamanlayıcı: saat geçmişse gönderir, gönderim satırını yazar; ikinci çağrı aynı gün GÖNDERMEZ.
//   • Saat gelmediyse / otomatik kapalıysa göndermez; yanlış anahtar ve jetonsuz çağrı 401.
//   • Rapor: alış/satış fişi, kasa hareketi, cari bakiye; stok ürün başına TEK satır (renk/beden toplamı),
//     alış fiyatı son alış fişinden (yoksa kart), stok tutarı = miktar × fiyat.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};

// İstanbul bugünü (fonksiyonla aynı hesap) — test verisi bugüne yazılır.
const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(new Date()).map((x) => [x.type, x.value]));
const BUGUN = `${p.year}-${p.month}-${p.day}`;

function veritabani(gunSonuAyar, fisDenetimi) {
  const tablolar = {
    tanimlar: [{ id: "tekil", veri: { firmaBilgileri: { unvan: "Test Atölye", eposta: { sunucu: "smtp.test", kullanici: "a@test", port: 465 }, gunSonu: gunSonuAyar } } }],
    muhasebe: [{ id: "tekil", veri: { kasalar: [{ id: "k1", ad: "TL Kasa", paraBirimi: "TRY", hareketler: [
      { id: "kh0", tarih: "2026-01-01", yon: "Giriş", tutar: 1000, defter: "Genel" },
      { id: "kh1", tarih: BUGUN, yon: "Giriş", tutar: 300, cariId: "c2", defter: "Genel", aciklama: "Tahsilat" },
    ] }], bankalar: [], cekler: [] } }],
    cariler: [{ id: "c1", unvan: "Tedarikçi A", tip: "Tedarikçi", ek: null }, { id: "c2", unvan: "Müşteri B", tip: "Müşteri", ek: null }],
    cari_hareketleri: [
      // Alış fişi: kalemin birim fiyatı ve miktarı `ek`te (uygulamanın yazdığı gibi).
      { id: "a1", cari_id: "c1", tarih: BUGUN, yon: "Alacak", tutar: 1200, para_birimi: "TRY", fis_no: "AF-1", urun_ad: "Deri", renk: "Siyah", defter: "Genel", ek: { miktar: 10, birim: "metre", birimFiyat: 120 } },
      { id: "s1", cari_id: "c2", tarih: BUGUN, yon: "Borç", tutar: 500, para_birimi: "TRY", fis_no: "SF-1", urun_ad: "Bot", renk: "Siyah", defter: "Genel", ek: { beden: "41", miktar: 2, birim: "çift", birimFiyat: 250 } },
      { id: "t1", cari_id: "c2", tarih: BUGUN, yon: "Alacak", tutar: 300, para_birimi: "TRY", fis_no: "THS-1", aciklama: "Tahsilat (TL Kasa)", defter: "Genel", ek: { islemTipi: "Tahsilat" } },
    ],
    urunler: [
      { id: "u1", ad: "Deri", kategori: "Hammadde", birim: "metre", alis_fiyati: 90, alis_para_birimi: "₺", ek: null },
      { id: "u2", ad: "Bot", kategori: "Mamul", birim: "çift", alis_fiyati: 400, alis_para_birimi: "$", ek: null },
    ],
    varyantlar: [],
    stok_hareketleri: [
      // Kimlik cari satırıyla ORTAK ("a1"): gerçek fişte stok ve cari satırı aynı kimliği taşır (078 fisYaz). Son alış fiyatı ürüne bu bağla
      // bulunur (v1.744.83, ad değil kimlik); eskiden test farklı kimlik veriyor, eşleşme ürün adından geliyordu.
      { id: "a1", urun_id: "u1", renk: "Siyah", beden: "", miktar: 10, kaynak: "Satınalma", tarih: `${BUGUN}T08:00:00.000Z`, fis_no: "AF-1" },
      { id: "h2", urun_id: "u1", renk: "Taba", beden: "", miktar: 5, kaynak: "Açılış", tarih: "2026-01-01T08:00:00.000Z", fis_no: "AC-1" },
      { id: "h3", urun_id: "u2", renk: "Siyah", beden: "41", miktar: 6, kaynak: "Üretim", tarih: "2026-01-01T08:00:00.000Z", fis_no: "1001" },
      { id: "h4", urun_id: "u2", renk: "Siyah", beden: "42", miktar: 4, kaynak: "Üretim", tarih: "2026-01-01T08:00:00.000Z", fis_no: "1001" },
      { id: "h5", urun_id: "u2", renk: "Siyah", beden: "41", miktar: -2, kaynak: "Satış", tarih: `${BUGUN}T09:00:00.000Z`, fis_no: "SF-1" },
    ],
    uretim: [], uretim_atamalari: [], gun_sonu_gonderim: [],
  };
  const sorgu = (tablo) => {
    const s = { suzgec: null };
    const satirlar = () => (tablolar[tablo] || []).filter((r) => !s.suzgec || r[s.suzgec[0]] === s.suzgec[1]);
    const q = {
      select: () => q,
      eq: (a, d) => { s.suzgec = [a, d]; if (s.guncelle) { satirlar().forEach((r) => Object.assign(r, s.guncelle)); return Promise.resolve({ error: null }); } return q; },
      // 938: tabloya hata verdirilebilir (tablolar.__hata[tablo] = { code, message }) — bayrak okunamazsa rapor durmalı.
      range: (b, e) => Promise.resolve(tablolar.__hata && tablolar.__hata[tablo] ? { data: null, error: tablolar.__hata[tablo] } : { data: satirlar().slice(b, e + 1), error: null }),
      maybeSingle: () => Promise.resolve({ data: satirlar()[0] || null, error: null }),
      insert: (r) => {
        if (tablo === "gun_sonu_gonderim" && tablolar[tablo].some((x) => x.gun === r.gun)) return Promise.resolve({ error: { code: "23505", message: "duplicate" } });
        tablolar[tablo].push({ ...r }); return Promise.resolve({ error: null });
      },
      update: (r) => { s.guncelle = r; return q; },
      // Gerçek Supabase sorgusu `await` edilebilir (937: bayrak okuması `select(...)` sonucunu doğrudan bekler).
      then: (coz, red) => Promise.resolve(tablolar.__hata && tablolar.__hata[tablo] ? { data: null, error: tablolar.__hata[tablo] } : { data: satirlar(), error: null }).then(coz, red),
    };
    return q;
  };
  // Gece denetimi (v1.741.0): verilmezse istemcide `rpc` YOK — işlev kurulmamış Supabase gibi; rapor bölümsüz gitmeli.
  const rpc = fisDenetimi === undefined ? undefined : async (ad) => (ad === "fis_gece_denetimi" ? { data: fisDenetimi, error: null } : { data: null, error: { message: "yok" } });
  return { tablolar, istemci: { from: sorgu, ...(rpc ? { rpc } : {}), auth: { getUser: async (j) => (j === "gecerli" ? { data: { user: { id: "u" } }, error: null } : { data: null, error: { message: "x" } }) } } };
}

async function kur(gunSonuAyar, fisDenetimi, degistir) {
  const db = veritabani(gunSonuAyar, fisDenetimi);
  if (degistir) degistir(db.tablolar);
  const gonderilen = [];
  let isleyici = null;
  const kaynak = fs.readFileSync(path.join(__dirname, "..", "supabase-gun-sonu-fonksiyonu.ts"), "utf8")
    .replace(/^import .*$/gm, "");
  const js = ts.transpileModule(kaynak, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const Deno = { env: { get: (a) => ({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "s", SUPABASE_ANON_KEY: "a", SMTP_SIFRE: "p", GUN_SONU_ANAHTAR: "zaman-anahtari" })[a] }, serve: (f) => { isleyici = f; } };
  class SMTPClient { async send(m) { gonderilen.push(m); } async close() {} }
  new Function("Deno", "createClient", "SMTPClient", js)(Deno, () => db.istemci, SMTPClient);
  const cagir = async (basliklar, govde = {}) => (await isleyici(new Request("https://x/functions/v1/gun-sonu", { method: "POST", headers: basliklar, body: JSON.stringify(govde) }))).json();
  return { db, gonderilen, cagir };
}

(async () => {
  const zaman = { "x-gun-sonu-anahtar": "zaman-anahtari" };

  // 1) Zamanlayıcı, saat geçmiş → gönderir; ikinci çağrı göndermez.
  const a = await kur({ otomatik: true, saat: "00:00", alicilar: "patron@test, muhasebe@test", defter: "Tümü" });
  const y1 = await a.cagir(zaman);
  bekle("ilk çağrı gönderdi", [y1.tamam, a.gonderilen.length], [true, 1]);
  bekle("iki alıcı, tek e-posta", a.gonderilen[0] && a.gonderilen[0].to, ["patron@test", "muhasebe@test"]);
  bekle("gönderim kaydı yazıldı", a.db.tablolar.gun_sonu_gonderim.map((r) => [r.gun, /^gönderildi/.test(r.durum)]), [[BUGUN, true]]);
  const y2 = await a.cagir(zaman);
  bekle("ikinci çağrı aynı gün göndermez", [y2.mesaj, a.gonderilen.length], ["bugün gönderildi", 1]);

  const m = a.gonderilen[0] || {};
  const html = String(m.html || "");
  const metin = (bas) => { const i = html.indexOf(bas); return i < 0 ? "" : html.slice(i, html.indexOf("</table>", i)).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|"); };
  bekle("satış fişi raporda", /Satış\|SF-1\|Müşteri B/.test(metin("Alış / Satış fişleri")), true);
  bekle("kasa gün sonu bakiyesi", /TL Kasa\|300,00 ₺\|0,00 ₺\|1\.300,00 ₺/.test(metin("Kasa ve banka bakiyeleri")), true);
  bekle("cari bakiye (satış 500 − tahsilat 300)", /Müşteri B\|Müşteri\|\+200 ₺/.test(metin("Cari bakiyeleri")), true);
  const stok = metin("Stok (gün sonu)");
  // Deri: 10 + 5 = 15 metre (renkler toplanır), son alış 120 ₺ → 1.800 ₺. Bot: 6 + 4 − 2 = 8 çift, alış fişi yok → kart 400 $ → 3.200 $.
  bekle("Deri tek satır, son alış fiyatıyla", /Deri\|15 metre\|120,00 ₺ \(son alış [0-9.]+\)\|1\.800,00 ₺/.test(stok), true);
  bekle("Bot tek satır, kart fiyatıyla", /Bot\|8 çift\|400,00 \$ \(kart\)\|3\.200,00 \$/.test(stok), true);
  bekle("renk/beden sütunu yok", /Renk|Beden/.test(stok), false);
  bekle("ek dosya HTML", [m.attachments && m.attachments[0].filename, m.attachments && m.attachments[0].contentType], [`Gun-sonu-${BUGUN}.html`, "text/html; charset=utf-8"]);
  bekle("özet metinde stok tutarı", /Stok tutarı \(alış fiyatıyla\): .*1\.800,00 TRY.*3\.200,00 USD|Stok tutarı \(alış fiyatıyla\): .*3\.200,00 USD.*1\.800,00 TRY/.test(String(m.content)), true);

  // 2) Saat gelmedi / kapalı → göndermez.
  const b = await kur({ otomatik: true, saat: "23:59", alicilar: "p@test" });
  const yb = await b.cagir(zaman);
  const saatGecti = yb.mesaj !== "saat gelmedi";   // test 23:59'da koşarsa
  bekle("saat gelmeden göndermez", saatGecti || b.gonderilen.length === 0, true);
  const c = await kur({ otomatik: false, saat: "00:00", alicilar: "p@test" });
  bekle("otomatik kapalıyken göndermez", [(await c.cagir(zaman)).mesaj, c.gonderilen.length], ["otomatik gönderim kapalı", 0]);

  // 3) Yetki: yanlış anahtar / jeton yok → 401; giriş yapmış kullanıcı deneme gönderir ve kayıt YAZMAZ.
  const d = await kur({ otomatik: false, saat: "00:00", alicilar: "p@test" });
  bekle("yanlış anahtar reddedilir", (await d.cagir({ "x-gun-sonu-anahtar": "yanlis" })).tamam, false);
  const yd = await d.cagir({ Authorization: "Bearer gecerli" }, { deneme: true });
  bekle("deneme gönderir, kayıt yazmaz", [yd.tamam, d.gonderilen.length, d.db.tablolar.gun_sonu_gonderim.length], [true, 1, 0]);

  // 4) Fiş defteri gece denetimi (v1.741.0): işlev yoksa bölüm yok (1. durum); sorunluysa bölüm kırmızı, özet metinde sorun sayısı.
  bekle("denetim işlevi yokken bölüm yok", /Fiş defteri denetimi/.test(html), false);
  const den = { kuralAcik: true, temiz: false, fissizCari: { sayi: 3, kuraldanSonra: 1, ornek: [] }, fissizKasa: { sayi: 0, kuraldanSonra: 0, ornek: [] },
    satirsizFis: [{ fisNo: "AF-261031004", aile: "stok", tur: "Alış" }], iptalTutarsiz: [], tutarFarki: [{ fisNo: "SF-261031002", tur: "Satış", baslik: 507, satirlar: 500 }],
    gun: { tarih: BUGUN, kesilen: { stok: 4, para: 6 }, iptal: [{ fisNo: "TH-261031001", tur: "Tahsilat", sebep: "yanlış tutar", eden: "ali@test" }] } };
  const e = await kur({ otomatik: true, saat: "00:00", alicilar: "p@test" }, den);
  await e.cagir(zaman);
  const eh = String((e.gonderilen[0] || {}).html || "").replace(/<[^>]+>/g, "|").replace(/\s+/g, " ").replace(/\|+/g, "|");
  bekle("denetim bölümü: 3 sorun", /Fiş defteri denetimi \| ?3 sorun/.test(eh), true);
  bekle("kural sonrası fişsiz satır, satırsız fiş, tutar farkı, iptal listesi", [/Fişsiz cari satırı: 3 — 1 tanesi kurallar açıldıktan SONRA/.test(eh), /AF-261031004 · Alış/.test(eh),
    /SF-261031002 · Satış: başlık 507, satırlar 500/.test(eh), /TH-261031001 · Tahsilat — yanlış tutar \(ali@test\)/.test(eh), /4 stok fişi, 6 para fişi/.test(eh)], [true, true, true, true, true]);
  bekle("özet metinde sorun", /Fiş defteri denetimi: 3 SORUN/.test(String((e.gonderilen[0] || {}).content)), true);
  const f = await kur({ otomatik: true, saat: "00:00", alicilar: "p@test" }, { ...den, fissizCari: { sayi: 3, kuraldanSonra: 0 }, satirsizFis: [], tutarFarki: [], temiz: true });
  await f.cagir(zaman);
  bekle("temiz denetim: eski fişsiz satır sorun sayılmaz", [/Fiş defteri denetimi: temiz/.test(String((f.gonderilen[0] || {}).content)), /kurallar açılmadan önceki eski kayıtlar/.test(String((f.gonderilen[0] || {}).html))], [true, true]);

  // 937 — ALICININ YETKİSİ: 'cari' bayrağı açık; alıcılar Yönetici, mali görmesi olmayan kullanıcı, dış adres, cari + alış gören.
  // Beklenen: üç grup (CAS / boş / CA), her gruba kendi görmesiyle hesaplanmış ayrı rapor; görmeyene tutar gitmez.
  {
    const g = await kur({ otomatik: true, saat: "00:00", alicilar: "yon@test, cg@test, dis@test, ca@test", defter: "Tümü" }, undefined, (t) => {
      Object.assign(t.tanimlar[0].veri, { girisAktifMi: true, kullanicilar: [
        { id: "y", kullaniciAdi: "yon", eposta: "yon@test", rol: "Yönetici", yetkiler: {} },
        { id: "g", kullaniciAdi: "cg", eposta: "cg@test", rol: "Kullanıcı", yetkiler: {} },
        { id: "a", kullaniciAdi: "ca", eposta: "ca@test", rol: "Kullanıcı", yetkiler: { fiyat: { cariGor: true, alisGor: true } } },
      ] });
      t.mali_gizlilik = [{ tablo: "cari", etkin: true }, { tablo: "urunler", etkin: false }];
      t.stk_fis = [{ id: "AF-1", aile: "stok", onek: "AF", tur: "Alış" }, { id: "SF-1", aile: "stok", onek: "SF", tur: "Satış" }];
      // 938: fiş bağı GERÇEKTEKİ gibi `car_hareket`te (eski uyumluluk görünümü `cari_hareketleri` fis_id taşımaz; 937'de bağ sahte
      // görünüme konmuştu, sunucunun gerçekte bağı hiç görmediği bu yüzden yakalanmadı — K15).
      t.car_hareket = t.cari_hareketleri.filter((h) => h.fis_no === "AF-1" || h.fis_no === "SF-1").map((h) => ({ id: h.id, fis_id: h.fis_no }));
    });
    const yG = await g.cagir(zaman);
    const kime = (e) => g.gonderilen.find((m) => (m.to || []).includes(e));
    bekle("üç yetki grubu, üç ayrı e-posta", [yG.tamam, g.gonderilen.length, g.gonderilen.map((m) => m.to.join(",")).sort()], [true, 3, ["ca@test", "cg@test,dis@test", "yon@test"]]);
    const yon = kime("yon@test"); const cg = kime("cg@test"); const ca = kime("ca@test");
    const sayilar = ["1.200,00", "500,00", "1.300,00", "300,00"];
    bekle("Yönetici: alış / satış / kasa tutarları var", sayilar.map((x) => String(yon && yon.content).includes(x)), [true, true, true, true]);
    bekle("görmeyen (cg + dış adres): metinde hiçbir tutar yok", sayilar.filter((x) => String(cg && cg.content).includes(x)), []);
    bekle("görmeyen: HTML / ek dosyada tutar yok", sayilar.filter((x) => String(cg && cg.html).includes(x)), []);
    bekle("görmeyen: özet 'gizli' yazar (NaN değil)", [/Satış: gizli/.test(String(cg && cg.content)), /NaN/.test(String(cg && cg.content) + String(cg && cg.html))], [true, false]);
    bekle("cari + alış gören: alış görünür, satış gizli", [/Alış: 1\.200,00 TRY/.test(String(ca && ca.content)), /Satış: gizli/.test(String(ca && ca.content))], [true, true]);
  }
  // 938 — GECE DENETİMİ ALICIYA GÖRE + SATIR KURALI + BAYRAK OKUNAMAZSA DUR.
  {
    const kullanicilar = [
      { id: "y", kullaniciAdi: "yon", eposta: "yon@test", rol: "Yönetici", yetkiler: {} },
      { id: "g", kullaniciAdi: "cg", eposta: "cg@test", rol: "Kullanıcı", yetkiler: {} },
      { id: "c", kullaniciAdi: "c", eposta: "c@test", rol: "Kullanıcı", yetkiler: { fiyat: { cariGor: true } } },
    ];
    const den938 = { ...den, fissizCari: { sayi: 1, kuraldanSonra: 1, ornek: [{ id: "x", cariId: "c2", tarih: BUGUN, tutar: 4321.09, fisNo: null }] },
      tutarFarki: [{ fisNo: "SF-1", tur: "Satış", baslik: 5555.55, satirlar: 500 }],
      gun: { tarih: BUGUN, kesilen: { stok: 1, para: 0 }, iptal: [{ fisNo: "TH-9", tur: "Tahsilat", sebep: "GIZLI-SEBEP-938", eden: "yon@test" }] } };
    const hazirla = (ek) => (t) => {
      Object.assign(t.tanimlar[0].veri, { girisAktifMi: true, kullanicilar });
      t.mali_gizlilik = [{ tablo: "cari", etkin: true }, { tablo: "urunler", etkin: false }];
      t.stk_fis = [{ id: "AF-1", aile: "stok", onek: "AF", tur: "Alış" }, { id: "SF-1", aile: "stok", onek: "SF", tur: "Satış" }];
      t.car_hareket = t.cari_hareketleri.filter((h) => h.fis_no === "AF-1" || h.fis_no === "SF-1").map((h) => ({ id: h.id, fis_id: h.fis_no }));
      if (ek) ek(t);
    };
    const g = await kur({ otomatik: true, saat: "00:00", alicilar: "yon@test, cg@test, c@test", defter: "Tümü" }, den938, hazirla());
    await g.cagir(zaman);
    const kime = (e) => g.gonderilen.find((m) => (m.to || []).includes(e)) || {};
    const tum = (m) => [m.subject, m.content, m.html, ...(m.attachments || []).map((x) => Buffer.from(String(x.content || ""), "base64").toString("utf8"))].join("\n");
    const gizliD = ["5555.55", "4321.09", "4.321,09", "GIZLI-SEBEP-938"];
    // Fişsiz örneklerin tutarı bugün HTML'e basılmıyor (yalnız sayılar); süzme orada savunma derinliği.
    bekle("938 Yönetici: denetimde başlık tutarı ve iptal sebebi görünür", ["5555.55", "GIZLI-SEBEP-938"].map((x) => tum(kime("yon@test")).includes(x)), [true, true]);
    bekle("938 cg: denetimde tutar / sebep yok", gizliD.filter((x) => tum(kime("cg@test")).includes(x)), []);
    bekle("938 c: denetimde tutar / sebep yok (eşik c ∧ a ∧ s)", gizliD.filter((x) => tum(kime("c@test")).includes(x)), []);
    bekle("938 c: sorun sayısı düşmedi, tutar farkı 'tutar gizli' yazar", [/Fiş defteri denetimi: 3 SORUN/.test(String(kime("c@test").content)), /SF-1 · Satış: başlık ve satır tutarı farklı \(tutar gizli\)/.test(String(kime("c@test").html))], [true, true]);
    // Satır kuralı: c (yalnız cari) satış fişi satırını (500) ve alış fişi satırını (1.200) görmez; fişsiz tahsilat (300) görür.
    const cT = tum(kime("c@test"));
    bekle("938 c: satış / alış fişi satırı tutarı yok, fişsiz tahsilat var", [cT.includes("1.200,00"), /\b500,00/.test(cT), cT.includes("300,00")], [false, false, true]);
    // Bayrak okunamazsa (yetki hatası): kimseye gitmez, kayıt HATA.
    const h = await kur({ otomatik: true, saat: "00:00", alicilar: "yon@test, cg@test", defter: "Tümü" }, den938, hazirla((t) => { t.__hata = { mali_gizlilik: { code: "42501", message: "permission denied" } }; }));
    const yh = await h.cagir(zaman);
    bekle("938 bayrak okunamazsa gönderilmez", [yh.tamam, h.gonderilen.length, /^HATA: mali gizlilik bayrağı okunamadı/.test((h.db.tablolar.gun_sonu_gonderim[0] || {}).durum)], [false, 0, true]);
    // Fiş bağı okunamazsa da durur (bağsız fişli satır fişsiz gibi açılırdı).
    const hb = await kur({ otomatik: true, saat: "00:00", alicilar: "c@test", defter: "Tümü" }, den938, hazirla((t) => { t.__hata = { car_hareket: { code: "42501", message: "permission denied" } }; }));
    const yhb = await hb.cagir(zaman);
    bekle("938 fiş bağı okunamazsa gönderilmez", [yhb.tamam, hb.gonderilen.length], [false, 0]);
    // Tablo yok (paket kurulmamış, 42P01): bugünkü davranış — maskesiz tek e-posta.
    const ty = await kur({ otomatik: true, saat: "00:00", alicilar: "yon@test, cg@test", defter: "Tümü" }, den938, hazirla((t) => { delete t.mali_gizlilik; t.__hata = { mali_gizlilik: { code: "42P01", message: "relation does not exist" } }; }));
    await ty.cagir(zaman);
    bekle("938 bayrak tablosu yok (42P01): tek e-posta, denetim süzülmez", [ty.gonderilen.length, tum(ty.gonderilen[0] || {}).includes("5555.55")], [1, true]);
  }
  // Bayrak tablosu yoksa (paket kurulmamış): tek e-posta, bugünkü rapor (yukarıdaki 1. durumla aynı).
  {
    const b = await kur({ otomatik: true, saat: "00:00", alicilar: "x@test, z@test", defter: "Tümü" });
    await b.cagir(zaman);
    bekle("bayrak tablosu yok: tek e-posta, tutarlar var", [b.gonderilen.length, /1\.200,00/.test(String(b.gonderilen[0] && b.gonderilen[0].content))], [1, true]);
  }
  if (hata) { console.log("birim-gun-sonu-sunucu: HATA"); process.exit(1); }
  console.log("birim-gun-sonu-sunucu: tamam");
})().catch((e) => { console.error(e); process.exit(1); });
