// SENARYO — FİŞLER: KAYNAK DURUMU AYRI, FİŞİN GEÇERLİLİĞİ AYRI, İPTAL ETKİSİ AÇIK (v1.744.126; canlı SF-261203001 incelemesi)
//
// Kullanıcının yolu: Fişler › fişin başlığına sağ tık › menü (git / Sil öğeleri) › Sil › onay kutusu.
// Satış fişleri cari kartından kesilmiş gibi: sipariş bağı başlıkta değil, kalem başına stok VE cari satırında.
//   SF-M  tek sipariş, MEVCUT (Kısmi Teslim)
//   SF-I  tek sipariş, İPTALDE BAĞI ÇÖZÜLMÜŞ (kimlik yok, numara " (iptal)" ekli; sipariş "İptal" durumunda duruyor)
//   SF-S  tek sipariş, SİLİNMİŞ (kimlik var, bu cihazda kayıt yok)
//   SF-K  KARIŞIK: ilk satır siparişsiz, sonra mevcut + iptal + silinmiş — eski ekran yalnız ilk satırın (boş) bağına bakıyordu
//   SF-Y  sipariş bağı hiç yok (yalnız cari)
// Ölçülen: menüdeki git / silme öğeleri, onay kutusunun metni; sonra SF-S "Evet" ile iptal edilir — silme kuralı değişmedi:
// siparişi bulunamayan fiş öncekiyle AYNI yoldan, aynı sonuçla gider (hareketleri düşer, başka fişe dokunulmaz).
// ÖNCE / SONRA: aynı dosya main (1.744.122) derlemesinde de koşar; yeni işaretler yoksa metin okunur.
const { uygulamaAc, depoOku, modulAc, sagTikAc } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const EKRAN = process.env.FIS_KAYNAK_EKRAN || null;   // verilirse SF-K onay kutusunun ekran görüntüsü buraya

async function calistir() {
  const t = { ...TOHUM };
  const siparisler = JSON.parse(TOHUM["siparis:data"]).concat([
    { id: "sip-m", siparisNo: "SAT-1", tip: "Satış", cariId: "c2", durum: "Kısmi Teslim", tarih: "2026-12-01", teslimSayaci: 1,
      kalemler: [{ id: "k-m", urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "41", miktar: 10, karsilanan: 4, birim: "çift", birimFiyat: 900, paraBirimi: "TRY" }] },
    { id: "sip-i", siparisNo: "SAT-3", tip: "Satış", cariId: "c2", durum: "İptal", tarih: "2026-12-01", teslimSayaci: 1,
      kalemler: [{ id: "k-i", urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "42", miktar: 5, karsilanan: 0, birim: "çift", birimFiyat: 900, paraBirimi: "TRY" }] },
  ]);
  t["siparis:data"] = JSON.stringify(siparisler);
  const MEVCUT = { siparisId: "sip-m", siparisNo: "SAT-1" };
  const IPTAL = { siparisNo: "SAT-3 (iptal)" };
  const SILINMIS = { siparisId: "sip-silinmis", siparisNo: "SAT-4" };
  const fisler = {
    "SF-M": [[MEVCUT, "41", 2]],
    "SF-I": [[IPTAL, "42", 1]],
    "SF-S": [[SILINMIS, "40", 1]],
    "SF-K": [[{}, "40", 1], [MEVCUT, "41", 2], [IPTAL, "42", 1], [SILINMIS, "40", 3]],
    "SF-Y": [[{}, "41", 1]],
  };
  const stok = JSON.parse(TOHUM["stok:items"]);
  const bot = stok.find((u) => u.id === "u2");
  const cariler = JSON.parse(TOHUM["cari:data"]);
  const musteri = cariler.find((c) => c.id === "c2");
  let saat = 10;
  Object.entries(fisler).forEach(([fisNo, kalemler]) => {
    const zaman = `2026-12-03T${String(saat++).padStart(2, "0")}:00:00.000Z`;
    kalemler.forEach(([bag, beden, adet], i) => {
      const id = `${fisNo}-${i}`;
      bot.hareketler.push({ id, tarih: zaman, renk: "Siyah", beden, miktar: -adet, kaynak: "Satış", cariId: "c2", fisNo, ...bag });
      musteri.hareketler.push({ id, tarih: "2026-12-03", zaman, yon: "Borç", tutar: adet * 900, paraBirimi: "TRY", odemeSekli: "Nakit",
        fisNo, urunAd: "Bot", renk: "Siyah", beden, miktar: adet, birim: "çift", birimFiyat: 900, defter: "Genel", ...bag });
    });
  });
  t["stok:items"] = JSON.stringify(stok);
  t["cari:data"] = JSON.stringify(cariler);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2500);
  await modulAc(sayfa, "Fişler");
  await sayfa.waitForTimeout(800);

  const fisAc = async (fisNo) => {
    await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150);
    const acik = () => sayfa.evaluate((no) => !!document.querySelector(`[data-fis-kart="${no}"][data-fis-acik="1"]`), fisNo);
    if (!(await acik())) { await sayfa.getByText(fisNo, { exact: true }).filter({ visible: true }).first().click(); await sayfa.waitForTimeout(500); }
  };
  const menuOku = async (fisNo) => {
    await sagTikAc(sayfa, `[data-fis-kart="${fisNo}"]`);
    await sayfa.waitForTimeout(300);
    return sayfa.evaluate(() => {
      const m = [...document.querySelectorAll("[data-sag-tik-menusu]")].pop();
      if (!m) return null;
      return [...m.querySelectorAll("[data-sag-tik]")]
        .filter((o) => !["ac", "cari", "fatura"].includes(o.getAttribute("data-sag-tik")))
        .map((o) => ({ k: o.getAttribute("data-sag-tik"), etiket: (o.textContent || "").trim(), ipucu: o.getAttribute("title") || null,
          isaret: o.hasAttribute("data-fis-sil") ? "fis-sil" : o.hasAttribute("data-fis-temizle") ? "fis-temizle" : null }));
    });
  };
  const onayOku = async (fisNo) => {
    await sayfa.locator(`[data-sag-tik-menusu] [data-sag-tik="sil"]`).last().click();
    await sayfa.waitForTimeout(400);
    return sayfa.evaluate((no) => {
      const kart = document.querySelector(`[data-fis-kart="${no}"]`);
      const evet = kart && kart.querySelector("[data-evet-temizle]");
      if (!evet) return null;
      const kutu = evet.parentElement.parentElement;
      const metin = (el) => (el.innerText || "").split("\n").map((s) => s.trim()).filter(Boolean);
      const yeni = kutu.querySelector("[data-fis-iptal-onay]");
      return {
        metin: metin(yeni || kutu.firstElementChild),
        gecerlilik: yeni ? (yeni.querySelector("[data-fis-gecerlilik]") || {}).getAttribute?.("data-fis-gecerlilik") || null : null,
        kaynaklar: yeni ? [...yeni.querySelectorAll("[data-fis-kaynak]")].map((e) => [e.getAttribute("data-fis-kaynak"), e.getAttribute("data-fis-kaynak-durum")]) : null,
        dugme: (evet.textContent || "").trim(),
      };
    }, fisNo);
  };

  const sonuc = {};
  for (const fisNo of Object.keys(fisler)) {
    await fisAc(fisNo);
    const menu = await menuOku(fisNo);
    const onay = await onayOku(fisNo);
    if (fisNo === "SF-K" && EKRAN) {
      await sayfa.locator(`[data-fis-kart="SF-K"]`).screenshot({ path: EKRAN });
    }
    sonuc[fisNo] = { menu, onay };
    // Vazgeç
    await sayfa.evaluate((no) => {
      const kart = document.querySelector(`[data-fis-kart="${no}"]`);
      const b = kart && [...kart.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Vazgeç");
      if (b) b.click();
    }, fisNo);
    await sayfa.waitForTimeout(250);
  }

  // SİLME KURALI DEĞİŞMEDİ: siparişi bulunamayan SF-S, onayla iptal edilir; başka fişin satırına dokunulmaz.
  const fisSatirlari = (cs, ss) => {
    const say = {};
    (cs.find((c) => c.id === "c2") || { hareketler: [] }).hareketler.forEach((h) => { say[h.fisNo] = (say[h.fisNo] || 0) + 1; });
    (ss.find((u) => u.id === "u2") || { hareketler: [] }).hareketler.forEach((h) => { if (h.fisNo && h.fisNo.startsWith("SF-")) say[`${h.fisNo} stok`] = (say[`${h.fisNo} stok`] || 0) + 1; });
    return say;
  };
  const once = fisSatirlari(await depoOku(sayfa, "cari:data"), await depoOku(sayfa, "stok:items"));
  await fisAc("SF-S");
  await menuOku("SF-S");
  await onayOku("SF-S");
  await sayfa.locator(`[data-fis-kart="SF-S"] [data-evet-temizle]`).first().click();
  await sayfa.waitForTimeout(1500);
  const sonra = fisSatirlari(await depoOku(sayfa, "cari:data"), await depoOku(sayfa, "stok:items"));
  const siparisSonra = (await depoOku(sayfa, "siparis:data")).map((s) => [s.siparisNo, s.durum]);

  await tarayici.close();
  return { hatalar, ...sonuc, silmeOncesiSatirlar: once, silmeSonrasiSatirlar: sonra, siparislerDegismedi: siparisSonra };
}

if (require.main === module) {
  calistir().then((s) => {
    if (s.hatalar.length) console.log("SAYFA HATASI:", s.hatalar.join(" | "));
    console.log(normalles(s));
  });
}

module.exports = { calistir };
