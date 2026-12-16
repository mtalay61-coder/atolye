#!/usr/bin/env node
// K17 — SİPARİŞ KALEM FİYATI, GERÇEK İSTEMCİ (7b-2, 939; YALNIZ YEREL — canlıya bağlanmaz). Sunucu ölçümü K16'nın istemci tarafı.
// Kullanıcı (17 Aralık): "'Sipariş yazma koruması hazır' ifadesini yalnız istemci korumasına dayandırma. Doğrudan sunucu çağrısı, eksik/gizli
// fiyat, açık sıfır ve bekleyen yeniden gönderim yollarını ölç; okumayı kapatmadan veri kaybı olmadığını doğrula." + "Fiziksel sipariş/üretim
// işlemleri gizli fiyat yüzünden durmasın." Sunucu yolları K16'da (doğrudan çağrı, eksik / null / 0 / kâhin, yeniden gönderim, planlama,
// teslim). Burada UYGULAMANIN kendisi gerçek PG köprüsüyle (test/gercek-pg-kopru.js) açılır; ekran, yerel kopya, PDF içeriği ve formdan
// yazma ölçülür.
// Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban — SONRA: den210y_m7g (m7f + M7b2) + 'siparis' bayrağı AÇIK (yalnız bu
// kopyada); ÖNCE: den210y_m7f (paket yok; bugünkü davranış — gizlilik beklenmez, yalnız gözlem). Taban farkı: `tanim_ad_gecmisi` (K16 notu).
// ROLLER: cg (fiyat izni yok), s (yalnız satış fiyatı), yon (Yönetici).
// ÖLÇÜLEN (rol başına):
//   A açılış: uygulama açılır; sipariş kalemleri maskeli yoldan (rpc/siparis_kalemleri_oku) mı okundu; doğrudan okuma durumu.
//   B yerel kopya (`siparis:data`): görmemesi gereken fiyat tohumu yok; görmesi gereken var (maske fazla kapatmasın).
//   C sipariş listesi ve tam ekran kart: gizli tohum yok, "gizli" yazıyor (0 değil), NaN / undefined yok.
//   D PDF içeriği (html2canvas'a verilen gövde — K14 yöntemi; "PDF'e verilen içerik", dosya doğrulaması değil): gizli tohum yok.
//   E form düzenleme: kalem miktarı 10 → 12, kaydet → sunucuda miktar 12, FİYAT AYNEN (veri kaybı yok); KR168 yok.
//   F bekleyen yeniden gönderim: kaydın sunucu yazması ağda kesilir (bekleyen deftere düşer), sonra "online" olayıyla yeniden gönderilir →
//     sunucuda miktar 13, fiyat aynen.
//   G formdan ekleme → birleşme: aynı model / renk / beden (41) +2 → var olan kaleme katılır; miktar 12, fiyat aynen (gizli fiyat ezilmez).
// Ölçülmedi (bu betikte): formdan YENİ kalem (tabanda üçüncü beden yok; sunucu K16 A9), teslim ekran akışı (sunucu kapısı K16 T1'de), satın alma planlaması ekranı (sunucu planlama K16 P1'de; istemci
// `alisFiyatAlani` birim + derleme denetimiyle), Realtime (uygulama kullanmıyor; değişiklik sayacı yoklaması — K14 notu).
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k17-siparis-fiyat-istemci.js [once|sonra] [rol…]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const KIP = process.argv[2] === "once" ? "once" : "sonra";
const SABLON = process.env.K17_SABLON || (KIP === "once" ? "den210y_m7f" : "den210y_m7g");
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const K = {
  cg: { id: "k17-cg", ad: "K17 Depo", kullaniciAdi: "k17cg", eposta: "k17cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki(), bulutHesabi: true },
  s: { id: "k17-s", ad: "K17 Satış", kullaniciAdi: "k17s", eposta: "k17s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }), bulutHesabi: true },
  yon: { id: "k17-y", ad: "K17 Yönetici", kullaniciAdi: "k17yon", eposta: "k17yon@atolye.local", rol: "Yönetici", yetkiler: yetki(), bulutHesabi: true },
};
// Tohum fiyatlar. izin: görmek için gereken (Satış → s, Alış → a).
const KALEM = {
  "k17-ks1": { sip: "k17-sat", beden: "40", fiyat: 71717.17, izin: ["s"] },
  "k17-ks2": { sip: "k17-sat", beden: "41", fiyat: 72727.27, izin: ["s"] },
  "k17-ka1": { sip: "k17-als", beden: "40", fiyat: 73737.37, izin: ["a"] },
};
const SIPARIS = { "k17-sat": { no: "K17-SAT", tip: "Satış", cari: "inc-musteri" }, "k17-als": { no: "K17-ALS", tip: "Alış", cari: "k17-ted" } };
const izinler = (kim) => (K[kim].rol === "Yönetici" ? new Set(["c", "a", "s"]) : new Set(Object.entries(K[kim].yetkiler.fiyat || {}).filter(([, v]) => v).map(([k]) => k[0])));
// kural: 7b-2 kuralına göre görmeli mi (yasak tohum listesi bundan). gorur: bu kipte BEKLENEN görünürlük (ÖNCE: paket yok → herkes görür).
const kural = (kim, kalem) => KALEM[kalem].izin.every((i) => izinler(kim).has(i));
const gorur = (kim, kalem) => KIP === "once" || kural(kim, kalem);
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Ekranlar iki biçim kullanır: iki ondalık sabit (trSayi) ve "en çok 2 ondalık" (ör. 1.444.444,4) — ikisi de aranır; ham sayı da.
const bicimler = (x) => [...new Set([trSayi(x), Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 }), String(x)])];
// Satış siparişinin toplamı (10×71717.17 + 10×72727.27) de tohum: görmeyen rolde ekranda olmamalı.
const SAT_TOPLAM = 10 * 71717.17 + 10 * 72727.27;
// Satır tutarı (tohum miktarı 10 × fiyat) da tohumdur: PDF ve kart satırı tutarı basar (C / D, düzenlemeden ÖNCE ölçülür).
const yasak = (kim) => [...Object.keys(KALEM).filter((k) => !kural(kim, k)).flatMap((k) => [...bicimler(KALEM[k].fiyat), ...bicimler(Math.round(KALEM[k].fiyat * 1000) / 100)]),
  ...(kural(kim, "k17-ks1") ? [] : bicimler(SAT_TOPLAM))];
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => console.log(`  · [${ad}] ${JSON.stringify(g)}`);

function dbKur() {
  const db = `k17_${KIP}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  // TABAN FARKI (K16 ile aynı, belgeli): pln_bag_koru'nun başvurduğu B1 defteri yalnız bu kopyada kurulur.
  sql(`create table if not exists public.tanim_ad_gecmisi (id bigserial primary key, renk_id text not null, eski_ad text not null,
    eski_nrm text not null, yeni_ad text not null, zaman timestamptz not null default now(), eposta text)`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k17-ted', 'K17 Tedarikçi', 'Tedarikçi', '{}') on conflict do nothing;
    insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values
      ${Object.entries(SIPARIS).map(([id, s]) => `(${tirnak(id)}, ${tirnak(s.no)}, ${tirnak(s.tip)}, ${tirnak(s.cari)}, 'Bekliyor', '2026-12-17')`).join(", ")};
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, fiyat, para_birimi, sira, ek) values
      ${Object.entries(KALEM).map(([id, k], i) => `(${tirnak(id)}, ${tirnak(k.sip)}, 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', ${tirnak(k.beden)}, 10, 0, 'çift', ${k.fiyat}, 'TRY', ${i}, '{}')`).join(", ")};
    set session_replication_role = origin;`);
  if (KIP === "sonra") sql("select public.mali_gizlilik_ayarla('siparis', true)");
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}
const kalemDb = (D, id) => { const r = D.sql(`select coalesce((miktar::float8)::text,'∅') || '|' || coalesce(fiyat::text,'null') from public.siparis_kalemleri where id = ${tirnak(id)}`); return r || "yok"; };

async function rolOlc(D, kim) {
  console.log(`\n── ${kim} (${[...izinler(kim)].join("+") || "fiyat izni yok"}) ──`);
  const k = kopruKur({ veritabani: D.db });
  const ag = { maskeli: 0, dogrudan: [], kr168: [], kesildi: 0 };
  let kes = false;
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      // F: sipariş kalemi yazmasını ağda kes (bağlantı kopması gibi) — köprüden ÖNCE kaydedilen rota önce çalışır? Playwright'ta SON
      // kaydedilen rota önce çalışır; bu yüzden köprüden SONRA kaydedilir ve kesmiyorsa köprüye devreder (fallback).
      await s.route(/\/rest\/v1\/(rpc\/alt_yaz|siparis_kalemleri|siparisler)/, (r) => {
        if (kes && r.request().method() !== "GET") { ag.kesildi += 1; return r.abort("internetdisconnected"); }
        return r.fallback();
      });
      const modul = (govde) => (r) => r.fulfill({ status: 200, contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: govde });
      await s.route(/^https:\/\/esm\.sh\/jspdf@/, modul(`export class jsPDF { constructor() { this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } }; }
        addPage() {} addImage() {} output() { return new Blob(["%PDF-k17"], { type: "application/pdf" }); } }`));
      await s.route(/^https:\/\/esm\.sh\/html2canvas@/, modul(`export default async function (el) {
        (window.top.__k17pdf = window.top.__k17pdf || []).push(String(el.innerText || el.textContent || "") + "\\n" + String(el.innerHTML || ""));
        const c = document.createElement("canvas"); c.width = 794; c.height = 1123; return c; }`));
      s.on("response", (y) => { const u = y.request().url();
        if (/rpc\/siparis_kalemleri_oku/.test(u)) ag.maskeli += 1;
        if (process.env.K17_TANI && /siparis|auth\/v1|rpc\/cop_oku|degisiklik/.test(u)) console.log(`     iz ${y.status()} ${y.request().method()} ${u.replace(/^.*\/(rest|auth)\/v1\//, "").slice(0, 80)} yetki=${String((y.request().headers()||{}).authorization||"").slice(0,40)}`);
        if (/\/rest\/v1\/siparis_kalemleri\?/.test(u) && y.request().method() === "GET") ag.dogrudan.push(y.status());
        if (y.status() >= 400) y.text().then((t) => { if (/KR168/.test(t)) ag.kr168.push(u.replace(/^.*\/rest\/v1\//, ""));
          if (process.env.K17_TANI) console.log(`     tanı ${y.status()} ${y.request().method()} ${u.replace(/^.*\/(rest|auth)\/v1\//, "").slice(0, 90)} ${t.slice(0, 160)}`); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  if (process.env.K17_TANI) sayfa.on("console", (m) => { const t = m.text(); if (/siparis|kalem|HTTP|hata|Hata|maskeli/i.test(t)) console.log(`     konsol ${t.slice(0, 220)}`); });
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const metin = () => sayfa.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const Y = yasak(kim);
  const tara = (ad, m, gizliBekle) => {
    const sizan = Y.filter((t) => String(m).includes(t));
    if (KIP === "once") gozlem(`${kim} ${ad}: görmemesi gereken tohum (ÖNCE — paket yok, gözlem)`, sizan);
    else k_(`${kim} ${ad}: gizli tohum yok`, sizan, []);
    k_(`${kim} ${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(String(m)), false);
    if (gizliBekle !== undefined) k_(`${kim} ${ad}: "gizli" yazıyor`, /gizli/i.test(String(m)), gizliBekle);
  };
  const gizliBekleniyor = KIP === "sonra" && !gorur(kim, "k17-ks1");
  const kartAc = async (no) => {
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    const liste = await metin();
    await sayfa.evaluate((n) => { const d = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes(n) && x.getBoundingClientRect().width > 0).pop(); if (d) d.click(); }, no);
    await sayfa.waitForTimeout(800);
    await sayfa.locator('button[title^="Tam ekran aç"]:visible').first().click().catch(() => {});
    await sayfa.waitForTimeout(900);
    return liste;
  };
  const kartKapat = async () => { await sayfa.keyboard.press("Escape").catch(() => {}); await sayfa.waitForTimeout(400); };
  const duzenleKaydet = async (yeniMiktar) => {
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    const form = await sayfa.locator('[data-siparis-duzenleme="k17-sat"]').count();
    if (!form) return { form: false };
    const kutu = sayfa.locator('tr[data-form-kalem-satiri="serbest"]').first().locator('input[type="number"]').first();
    await kutu.fill(String(yeniMiktar)); await kutu.blur(); await sayfa.waitForTimeout(300);
    const formMetni = await sayfa.evaluate(() => (document.querySelector("[data-siparis-duzenleme]") || {}).innerText || "");
    await sayfa.locator("[data-siparis-duzenle-kaydet]").click();
    await sayfa.waitForTimeout(2500);
    return { form: true, formMetni, kapandi: !(await sayfa.locator("[data-siparis-duzenleme]").count()) };
  };
  try {
    await basla();
    if (!(await bekle(sifreGorunur))) { k_(`${kim} giriş ekranı`, "yok", "var"); return; }
    await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
    await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
    await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
    for (let i = 0; i < 4 && !(await bekle(menuVar, 15000)); i++) await basla();
    await sayfa.waitForTimeout(3000);
    // A
    k_(`${kim} A açıldı`, await menuVar(), true);
    if (KIP === "sonra") {
      k_(`${kim} A sipariş kalemleri maskeli yoldan okundu`, ag.maskeli > 0, true);
      gozlem(`${kim} A doğrudan okuma durumları (42501 → maskeli yola geçiş)`, [...new Set(ag.dogrudan)]);
    } else gozlem(`${kim} A maskeli okuma sayısı (ÖNCE: işlev yok)`, ag.maskeli);
    // C
    const liste = await kartAc("K17-SAT");
    tara("C sipariş listesi", liste, gizliBekleniyor);
    const kartVar = (await sayfa.locator('[data-siparis-karti="k17-sat"]').count()) > 0;
    k_(`${kim} C tam ekran kart açıldı`, kartVar, true);
    const kart = await sayfa.evaluate(() => [...document.querySelectorAll('[data-siparis-karti="k17-sat"]')].map((d) => d.innerText).join("\n").replace(/\s+/g, " "));
    tara("C sipariş kartı", kart, gizliBekleniyor);
    if (process.env.K17_TANI) { const m = kart.match(/.{0,80}(NaN|undefined).{0,40}/); console.log(`     tanı kart: ${m ? m[0] : "-"} · paylaş şeridi ${await sayfa.locator("[data-paylas-seridi]").count()} · pdf ${await sayfa.locator("[data-paylas-pdf]").count()}`); }
    if (gorur(kim, "k17-ks1")) k_(`${kim} C kartta fiyat görünür (maske fazla kapatmıyor)`, kart.includes(trSayi(71717.17)), true);
    // D PDF içeriği
    await sayfa.evaluate(() => { window.__k17pdf = []; });
    // Paylaşım kartın sağ tık menüsünde (v1.636.0 "İşlemler" düğmesi kalktı): menü açılır, "PDF indir" seçilir.
    const acildi = await O.sagTikAc(sayfa, '[data-siparis-karti="k17-sat"] [data-siparis-urun]'); await sayfa.waitForTimeout(500);
    if (process.env.K17_TANI) console.log(`     tanı menü: sağ tık ${acildi} · menü ${await sayfa.locator("[data-siparis-islem-menusu]").count()} · sağ-tık-menüsü ${await sayfa.locator("[data-sag-tik-menusu]").count()} · satır ${await sayfa.locator("[data-siparis-satir]").count()} · pdf ${await sayfa.locator("[data-paylas-pdf]").count()}`);
    const pdfDugme = sayfa.locator("[data-siparis-islem-menusu] [data-paylas-pdf]");
    if (await pdfDugme.count()) {
      await pdfDugme.first().click().catch(() => {}); await sayfa.waitForTimeout(4000);
      const pdf = ((await sayfa.evaluate(() => (window.__k17pdf || []).join("\n"))) || "").replace(/<[^>]+>/g, " ");
      k_(`${kim} D PDF içeriği yakalandı (html2canvas'a verilen gövde)`, /K17-SAT/.test(pdf), true);
      if (pdf) tara("D PDF içeriği", pdf, gizliBekleniyor);
    } else console.log(`     ${kim} D: PDF düğmesi bulunamadı — ölçülmedi`);
    // E form düzenleme (miktar 10 → 12)
    const once = kalemDb(D, "k17-ks1");
    const e = await duzenleKaydet(12);
    k_(`${kim} E düzenleme formu açıldı`, e.form, true);
    if (e.form) {
      if (gizliBekleniyor) k_(`${kim} E formda fiyat "gizli" (kutu yok)`, /gizli/i.test(e.formMetni) && !Y.some((t) => e.formMetni.includes(t)), true);
      k_(`${kim} E form kapandı (kayıt kabul)`, e.kapandi, true);
      await sayfa.waitForTimeout(1500);
      k_(`${kim} E sunucuda miktar 12, fiyat aynen (önce ${once})`, kalemDb(D, "k17-ks1"), `12|${KALEM["k17-ks1"].fiyat}`);
      k_(`${kim} E öteki kalemin fiyatı aynen`, kalemDb(D, "k17-ks2"), `10|${KALEM["k17-ks2"].fiyat}`);
    }
    // F bekleyen yeniden gönderim (13)
    kes = true;
    const f = await duzenleKaydet(13);
    await sayfa.waitForTimeout(1500);
    const bekleyen = await sayfa.evaluate(() => { try { return Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")); } catch (e) { return ["?"]; } });
    k_(`${kim} F yazma kesildi`, ag.kesildi > 0, true);
    gozlem(`${kim} F kesinti sonrası bekleyen defter anahtarları`, bekleyen);
    k_(`${kim} F kesinti sırasında sunucu değişmedi`, kalemDb(D, "k17-ks1"), `12|${KALEM["k17-ks1"].fiyat}`);
    kes = false;
    await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    let sonF = ""; for (let i = 0; i < 30; i++) { await sayfa.waitForTimeout(500); sonF = kalemDb(D, "k17-ks1"); if (sonF.startsWith("13")) break; }
    k_(`${kim} F yeniden gönderim sonrası miktar 13, fiyat aynen`, sonF, `13|${KALEM["k17-ks1"].fiyat}`);
    k_(`${kim} F öteki kalemin fiyatı aynen`, kalemDb(D, "k17-ks2"), `10|${KALEM["k17-ks2"].fiyat}`);
    gozlem(`${kim} F form kaydı`, { form: f.form, kapandi: f.kapandi });
    // B (yerel kopya): açılışta mali kopya silinir (049 kararı, ilk maskeli oturum) ve uygulama kaydı ilk değişiklikte yazar — bu yüzden
    // düzenleme / yeniden gönderimden SONRA okunur.
    const yerel = await sayfa.evaluate(async () => { try { const o = await window.storage.get("siparis:data"); return o && o.value ? o.value : ""; } catch (e) { return ""; } });
    k_(`${kim} B yerel kopya okundu (K17 siparişleri var)`, ["K17-SAT", "K17-ALS"].every((t) => yerel.includes(t)), true);
    const yerelSizan = Object.keys(KALEM).filter((x) => !kural(kim, x) && yerel.includes(String(KALEM[x].fiyat)));
    if (KIP === "once") gozlem(`${kim} B yerel kopyada görmemesi gereken fiyat (ÖNCE, gözlem)`, yerelSizan);
    else k_(`${kim} B yerel kopyada görmemesi gereken fiyat yok`, yerelSizan, []);
    k_(`${kim} B yerel kopyada görmesi gereken fiyatlar var`, Object.keys(KALEM).filter((x) => gorur(kim, x) && !yerel.includes(String(KALEM[x].fiyat))), []);
    // G formdan ekleme → BİRLEŞME: aynı model / renk / beden 41 × 2 → var olan k17-ks2'ye katılır (325 birleştirme yolu, eski satır 722: gizli
    // fiyatta kalemin fiyatı formdaki kutuyla EZİLMEZ). Beklenen: miktar 12, fiyat aynen. (Yeni beden eklemek — yeni kalem, fiyat null — bu
    // tabanda ölçülemez: İnceleme Bot yalnız 40 / 41 varyantlı; o yol sunucuda K16 A9, istemcide 325 `fiyatAlani`.)
    let gSonuc = "ölçülmedi";
    try {
      await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
      await sayfa.waitForTimeout(700);
      await sayfa.locator('[data-siparis-duzenleme] input[placeholder="Model ara…"]').first().click(); await sayfa.waitForTimeout(300);
      await sayfa.locator("[data-siparis-duzenleme] button", { hasText: "İnceleme Bot" }).first().click({ timeout: 4000 }); await sayfa.waitForTimeout(400);
      const rk = sayfa.locator("[data-siparis-duzenleme] [data-siparis-renk-arama]").first();
      await rk.click(); await rk.fill("1054"); await sayfa.waitForTimeout(250);
      await sayfa.locator('[data-siparis-duzenleme] [data-aramali-oneri="1054 - Siyah/Vizon Yılan"]').first().dispatchEvent("mousedown", {}, { timeout: 4000 }); await sayfa.waitForTimeout(300);
      await sayfa.locator('[data-olcu-miktar="41"]').first().fill("2", { timeout: 4000 });
      await sayfa.locator("[data-kalemlere-ekle]:visible").first().click(); await sayfa.waitForTimeout(400);
      await sayfa.locator("[data-siparis-duzenle-kaydet]").click(); await sayfa.waitForTimeout(3000);
      gSonuc = D.sql("select coalesce(string_agg((miktar::float8)::text || '|' || coalesce(fiyat::text, 'null'), ',' order by id), 'yok') from public.siparis_kalemleri where siparis_id = 'k17-sat' and beden = '41'");
    } catch (e) { console.log(`     ${kim} G: form adımı yürümedi (${String(e.message || e).split("\n")[0].slice(0, 120)}) — ölçülmedi`); }
    if (gSonuc !== "ölçülmedi") {
      // Fiyatı GÖREN rolde birleşme formdaki birim fiyatı kaleme yazar (BUGÜNKÜ davranış, 325 `olcuFiyati` — değiştirilmedi); gizli
      // fiyatlı rolde fiyat ezilmez.
      if (KIP === "sonra" && !gorur(kim, "k17-ks2")) k_(`${kim} G birleşme: beden 41 tek kalem, miktar 12, gizli fiyat aynen`, gSonuc, `12|${KALEM["k17-ks2"].fiyat}`);
      else { k_(`${kim} G birleşme: beden 41 tek kalem, miktar 12`, gSonuc.split(",").length === 1 && gSonuc.startsWith("12|"), true);
        gozlem(`${kim} G birleşmede kaleme yazılan fiyat (fiyatı gören rol: formdaki fiyat — bugünkü davranış)`, gSonuc); }
    }
    k_(`${kim} KR168 reddi yok (fiziksel işlem durmadı)`, ag.kr168, []);
    k_(`${kim} sayfa hatası yok`, hatalar, []);
  } catch (e) { k_(`${kim} beklenmeyen hata`, String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    // Sonraki rol için tohumu geri koy (miktar 10; fiyat tohum).
    D.sql("set session_replication_role = replica; delete from public.siparis_kalemleri where siparis_id = 'k17-sat' and id not in ('k17-ks1', 'k17-ks2'); set session_replication_role = origin;");
    D.sql(`set session_replication_role = replica; update public.siparis_kalemleri set miktar = 10, fiyat = case id ${Object.entries(KALEM).map(([id, x]) => `when ${tirnak(id)} then ${x.fiyat}`).join(" ")} end where id in (${Object.keys(KALEM).map(tirnak).join(", ")}); set session_replication_role = origin;`);
  }
}

(async () => {
  const D = dbKur();
  console.log(`# K17 — sipariş kalem fiyatı, gerçek istemci; kip ${KIP.toUpperCase()}; şablon ${SABLON}${KIP === "sonra" ? "; 'siparis' bayrağı açık (yalnız k17_<pid> kopyası)" : "; paket yok"}`);
  try {
    const roller = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(K);
    for (const kim of roller) await rolOlc(D, kim);
  } catch (e) { console.error(e); kalan += 1; } finally { D.sil(); }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
