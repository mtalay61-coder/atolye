// SENARYO — TEK FİŞ DEFTERİ: KENDİLİĞİNDEN YAZMA YOK, MAAŞ TAHAKKUKU ONAYLI (v1.740.0, stok-v2/FIS-DEFTERI-PLAN.md
// "Kendiliğinden yazanlar"). Sahte sunucu: fiş defteri kurulu. Tohumda fişsiz bir stok hareketi ve maaşlı bir bölüm personeli var.
// Ölçülen: (1) açılışta fişsiz harekete numara VERİLMEZ, fiş defterine "otomatik" kayıt kurulmaz, fis_defteri listesine yazma
// gitmez (30 Ekim hatasının kaynağı); (2) maaş kendiliğinden YAZILMAZ — "Maaş tahakkuku bekliyor" şeridi çıkar; (3) Onayla →
// tek fis_kes (Maaş, MAŞ), cari satırında ay anahtarı; şerit kalkar; eski yoldan cari yazması (car_yaz) gitmez.
// 7a (1.744.955, sunucu M11): maaş tahakkuku SUNUCU işlevine taşındı. Bekleyenler `maas_tahakkuk_durumu`ndan, onay `maas_tahakkuk_kes`le;
// yük TUTARSIZ (tutarı sunucu koyar), istemcide hesaplanmış tutarla `fis_kes` artık GİTMEZ. Sahte sunucu bu iki işlevi yanıtlar (yazılınca
// durum "yazildi"). Ölçüm ekleri: tutar gönderilmediyse şerit "tutar gizli" der; maaşı tanımsız personel ayrı satırda adıyla (yazılmaz);
// "Onayla"ya yeniden basış AYNI istek kimliğini taşır (sunucu ay / kişi anahtarıyla tekil — ikinci fiş yok). Altın bu yüzden değişti.
const { uygulamaAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

async function calistir() {
  const t = { ...TOHUM };
  const stok = JSON.parse(t["stok:items"]);
  const bot = stok.find((u) => u.id === "u2");
  bot.hareketler = [{ id: "h-fissiz", tarih: "2026-10-30T09:00:00.000Z", renk: "Siyah", beden: "41", miktar: 1, kaynak: "Sayım" }, ...(bot.hareketler || [])];
  t["stok:items"] = JSON.stringify(stok);
  const tan = JSON.parse(t["tanimlar:data"]);
  tan.bolumler = [{ id: "b-kes", ad: "Kesimhane", personel: [{ cariId: "c1", maas: 30000 }, { cariId: "c2" }] }];
  t["tanimlar:data"] = JSON.stringify(tan);
  const istekler = [];
  let yazildi = false; let tutarGonder = true; let ilkiniDusur = true; const kesIstekleri = [];
  const onceRota = async (sayfa) => {
    await sayfa.route("**/rest/v1/rpc/maas_tahakkuk_durumu**", (r) => {
      const ay = (JSON.parse(r.request().postData() || "{}").p_ay) || "";
      const anahtar = `MAAS-${ay}-0001`;
      const l = [{ bolumId: "b-kes", cariId: "c1", maasAnahtari: anahtar, durum: yazildi ? "yazildi" : "bekliyor", ...(yazildi ? { fisNo: "MAŞ-261101001" } : {}), ...(tutarGonder ? { tutar: 30000 } : {}) },
        { bolumId: "b-kes", cariId: "c2", maasAnahtari: `MAAS-${ay}-0002`, durum: "eksik" }];
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(l) });
    });
    await sayfa.route("**/rest/v1/rpc/maas_tahakkuk_kes**", (r) => {
      const p = JSON.parse(r.request().postData() || "{}").p || {};
      const c = (((p.yuk || {}).cari || {}).satirlar || [])[0] || {};
      kesIstekleri.push(p.istek);
      const ft = ((p.yuk || {}).fis || {}).tutar;
      istekler.push(`maas_tahakkuk_kes:${(p.yuk || {}).fis && p.yuk.fis.tur}:${p.cariId}:${c.tutar != null ? "TUTARLI" : "tutarsiz"}:${ft != null ? "fisTUTARLI" : "fisTutarsiz"}`);
      // Yanıt kaybı benzetimi: ilk gönderim sunucuya ulaşmaz (ağ) → şerit kalır; ikinci basış AYNI istek kimliğini taşımalı.
      if (ilkiniDusur) { ilkiniDusur = false; return r.abort(); }
      const zaten = yazildi; yazildi = true;
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fisNo: "MAŞ-261101001", maasAnahtari: `MAAS-${p.ay}-0001`, ...(zaten ? { zatenVar: true } : {}) }) });
    });
    await sayfa.route("**/rest/v1/rpc/fis_kes**", (r) => {
      const p = JSON.parse(r.request().postData() || "{}").p;
      const c = ((p.cari || {}).satirlar || [])[0] || {};
      istekler.push(`fis_kes:${p.fis.tur}:${p.fis.onek}:${c.tutar}:${(c.ek || {}).maasAnahtari ? "anahtarli" : "anahtarsiz"}`);
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fisNo: `${p.fis.onek}-261101001`, bagliFisNo: null, zatenVar: false }) });
    });
    await sayfa.route("**/rest/v1/rpc/lst_yaz**", (r) => {
      const p = JSON.parse(r.request().postData() || "{}").p || {};
      if (p.tablo === "fis_defteri") istekler.push(`lst_yaz:fis_defteri:${(p.kayitlar || []).length}`);
      return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await sayfa.route("**/rest/v1/rpc/car_yaz**", (r) => { istekler.push("car_yaz"); return r.abort(); });
  };
  const stkAyar = { id: "tekil", aktif: true, cari_aktif: true, alt_aktif: true, kasa_aktif: true, liste_aktif: true,
    liste_tablolari: ["fis_defteri"], fis_aktif: false };
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false, onceRota, stkAyar });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(3500);
  const yerelStok = await depoOku(sayfa, "stok:items");
  const fissiz = ((yerelStok.find((u) => u.id === "u2") || {}).hareketler || []).find((h) => h.id === "h-fissiz") || {};
  const defter = await sayfa.evaluate(() => (window.__fisDefteriOku ? window.__fisDefteriOku() : []).filter((f) => f && f.otomatik).map((f) => f.fisNo));
  const acilis = {
    fissizNumarasi: fissiz.fisNo || null,
    otomatikDefterKaydi: defter,
    seritMaas: await sayfa.locator("[data-maas-bekliyor]").count() ? (await sayfa.locator("[data-maas-bekliyor]").innerText()).replace(/\s+/g, " ").trim() : null,
    cariMaasYazildi: ((await depoOku(sayfa, "cari:data")).find((c) => c.id === "c1").hareketler || []).some((h) => /MAAS|Maaş/.test(`${h.fisNo} ${h.aciklama}`)),
  };
  acilis.eksikSatiri = await sayfa.locator("[data-maas-bekliyor] [data-maas-eksik]").count() ? (await sayfa.locator("[data-maas-bekliyor] [data-maas-eksik]").innerText()).replace(/\s+/g, " ").trim() : null;
  // Aynı anda iki basış: ikincisi süren onayın kilidine takılır. İlk gönderim ağda düşer; taşıma katmanı (030 supabaseIstek) AYNI gövdeyle
  // yeniden dener → sunucuya iki istek, ikisi de aynı istek kimliğiyle (sunucu ay / kişi anahtarıyla zaten tekil). Ölçülen: 2 istek, 1 kimlik.
  await sayfa.evaluate(() => { const d = document.querySelector("[data-maas-onayla]"); d.click(); d.click(); });
  await sayfa.waitForTimeout(1500);
  const dusunce = { serit: await sayfa.locator("[data-maas-bekliyor]").count(), istekSayisi: kesIstekleri.length };
  const sonra = {
    serit: await sayfa.locator("[data-maas-bekliyor]").count(),
    eksikSerit: await sayfa.locator("[data-maas-eksik]").count() ? (await sayfa.locator("[data-maas-eksik]").first().innerText()).replace(/\s+/g, " ").trim() : null,
  };
  await tarayici.close();
  // Tutarı görmeyen oturum (ayrı açılış): sunucu tutar göndermez → şerit "tutar gizli"; 0 ₺ yazmaz.
  yazildi = false; tutarGonder = false;
  const ik = await uygulamaAc(t, { hataYaz: false, onceRota, stkAyar });
  await ik.sayfa.waitForTimeout(3500);
  const gizliSerit = await ik.sayfa.locator("[data-maas-bekliyor]").count() ? (await ik.sayfa.locator("[data-maas-bekliyor]").innerText()).replace(/\s+/g, " ").trim() : null;
  await ik.tarayici.close();
  return { hatalar, acilis: { ...acilis, seritMaas: acilis.seritMaas && acilis.seritMaas.replace(/— [^:]+:/, "— AY:") }, sonra,
    gizli: { serit: gizliSerit && gizliSerit.replace(/— [^:]+:/, "— AY:"), sifirTL: /\b0 ₺/.test(gizliSerit || "") }, istekler, dusunce, istekKimligiTek: kesIstekleri.length === 2 && new Set(kesIstekleri).size === 1 };
}

if (require.main === module) {
  calistir().then((s) => { if (s.hatalar.length) console.log("SAYFA HATASI:", s.hatalar.join(" | ")); console.log(normalles(s)); });
}
module.exports = { calistir };
