// SENARYO — BAŞKA STOKTAN REÇETE ÇEK: ürüne özel proses sırası + ara proses carisi (v1.744.306)
// Kullanıcı (8 Aralık): "Evet, ikisi de kopyada taşınsın." · "Hedefte dolu alanların korunduğunu, boş alanların kaynaktan geldiğini
// gerçek ekran üzerinden de doğrula. Özellikle 27162 → 27164 örneğinde hedefin mevcut özel proses sırası varsa korunacağını …"
// Kaynak "Bot": Kesim / Saya / Montaj (Tanımlar sırası 1 / 2 / 3), ürüne özel sıra Montaj → Kesim → Saya; Saya altında ara proses
// "Jut Dikim", Montaj altında "Haka"; ikisinin de ürüne özel carisi "Personel D" (genel cari "Personel C").
//   A · hedef boş (özel sıra yok, cari seçilmemiş) → kaynağın sırası ve iki cari gelir.
//   B · hedefin kendi özel sırası var (Saya başta) ve Jut Dikim'e "Personel C" seçili → sıra ve o cari KORUNUR, boş olan Haka'ya
//       kaynağın carisi gelir; bildirim "KORUNDU" der.
// Ölçülen ekrandan: reçetedeki proses sırası (numara kutuları), her ara prosesin cari kutusunun değeri, bildirim; kayıttan: alanlar.
// Şablon kapsam dışı.
const { uygulamaAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

async function kos(hedefEk) {
  const hatalar = [];
  const t = { ...TOHUM };
  const tanim = JSON.parse(TOHUM["tanimlar:data"]);
  tanim.prosesler = [{ id: "p1", ad: "Kesim", sira: 1 }, { id: "p2", ad: "Saya", sira: 2 }, { id: "p3", ad: "Montaj", sira: 3 }];
  tanim.araProsesler = [{ id: "ap1", ad: "Jut Dikim", cariId: "c3", ucret: 2 }, { id: "ap2", ad: "Haka", cariId: "c3", ucret: 1 }];
  t["tanimlar:data"] = JSON.stringify(tanim);
  const cari = JSON.parse(TOHUM["cari:data"]);
  cari.push({ ...cari.find((c) => c.id === "c3"), id: "c4", unvan: "Personel D" });
  t["cari:data"] = JSON.stringify(cari);
  const st = JSON.parse(TOHUM["stok:items"]);
  st.push({ ...st.find((p) => p.id === "u1"), id: "u8", ad: "Toka", variants: [{ renk: "Nikel", beden: "", miktar: 10 }], hareketler: [], recete: [] });
  const bot = st.find((p) => p.id === "u2");
  const sat = (eid, proses, m) => ({ id: `r-${eid}`, eklemeId: eid, proses, hammaddeUrunId: "u8", hammaddeAd: "Toka", renk: "Nikel", beden: "",
    mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: m, birim: "adet" });
  bot.recete = [sat("e1", "Kesim", 1), sat("e2", "Saya", 2), sat("e3", "Montaj", 3)];
  bot.receteProsesSirasiOverride = { Montaj: 0, Kesim: 1, Saya: 2 };
  bot.araProsesEklentileri = { Saya: ["ap1"], Montaj: ["ap2"] };
  bot.araProsesCariOverride = { ap1: "c4", ap2: "c4" };
  st.push({ ...bot, id: "u7", ad: "Çizme", variants: ["40", "41"].map((beden) => ({ renk: "Lacivert", beden, miktar: 0 })), hareketler: [], recete: [],
    receteEkProsesler: [], receteProsesSirasiOverride: undefined, araProsesEklentileri: undefined, araProsesCariOverride: undefined, ...hedefEk });
  t["stok:items"] = JSON.stringify(st);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2500);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Çizme" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(1100);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(700);
  const ekran = () => sayfa.evaluate(() => ({
    prosesSirasi: [...document.querySelectorAll("[data-recete-proses-no]")].map((i) => `${i.value}.${i.getAttribute("data-recete-proses-no")}`),
    araCari: [...document.querySelectorAll("[data-ara-proses]")].map((d) => {
      const s = d.querySelector("select"); const o = s && s.options[s.selectedIndex];
      return `${d.getAttribute("data-ara-proses")}=${s ? s.value || "(genel)" : "?"}:${o ? o.textContent.trim() : "?"}`;
    }),
  }));
  const once = await ekran();
  await sayfa.locator("[data-recete-araclar-ac]").click();
  await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => { const s = document.querySelector("[data-recete-kopya-kaynak]"); s.value = "u2"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await sayfa.waitForTimeout(300);
  await sayfa.locator("[data-recete-kopya-uygula]").click();
  await sayfa.waitForTimeout(1000);
  const toast = await sayfa.evaluate(() => { const m = document.body.innerText.match(/"Bot" reçetesinden[^\n]*/); return m ? m[0] : null; });
  const sonra = await ekran();
  const k = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u7");
  await tarayici.close();
  return { hatalar, toast, ekranOnce: once, ekranSonra: sonra,
    kayit: { receteProsesSirasiOverride: k.receteProsesSirasiOverride || null, araProsesCariOverride: k.araProsesCariOverride || null,
      araProsesEklentileri: k.araProsesEklentileri || null, satir: (k.recete || []).map((r) => `${r.proses}|${r.miktar}`).sort() } };
}

async function calistir() {
  const A = await kos({});
  const B = await kos({ receteProsesSirasiOverride: { Saya: 0 }, araProsesCariOverride: { ap1: "c3" } });
  return { A_hedefBos: A, B_hedefDolu: B };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
