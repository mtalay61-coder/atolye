// K-1 EKRAN ÖLÇÜMÜ — KASA SİLME fazı (21 Aralık 2026; M21, istemci 1.744.977). Gerçek-pg-köprü + Chromium. YALNIZ YEREL.
// Neden: pilotta iki kasa silindi; biri çöpsüz pasif kaldı, birinin çöp niyeti yayınlanmadı (249 §16.27). 976 istemcisi silmeyi iki ayrı
// yazmayla yapıyordu (cop_yaz + kas_yaz hesapSil). 977 tek sunucu işlemine (rpc/kasa_hesap_sil, M21) geçti. Sunucu tarafı gerçek PostgREST
// ile k6-kasa-sil-m21.js'te sınandı; burada EKRAN yolu: düğme → tek istek → sunucu kaydı, çöp kutusu, bekleyen kayıt ve yenileme tutarlı mı.
//   KE1 hareketsiz kasa ekrandan silinir: tek `rpc/kasa_hesap_sil` 200; eski iki yazma (POST cop / rpc/cop_yaz / kas_yaz) YOK; sunucuda
//       aktif=false, yayınlanmış çöp 1, bekleyen niyet 0; ekranda hesap yok; Çöp Kutusu'nda kart var; bekleyen yazma boş.
//   KE2 KE1 sonrası sayfa yenilenir: hesap yine yok, çöp kartı yine var (başarı iletisi tek başına kanıt sayılmaz).
//   KE3 çift tıklama: onay düğmesine art arda iki tık → sunucuda çöp 1, aktif=false; en çok bir yayinlandi.
//   KE4 sunucu reddi (geçici tetikleyici, KR990): hesap aktif kalır, çöp 0, niyet 0; ekranda hesap durur; ret iletisi var, başarı iletisi yok.
// Bekleyen: `bekleyen:sahip@<firma>` sahiplik işaretidir (yazma değil), sayılmaz.
// Tarayıcı dışına istek çıkmaz (köprü /rest|auth/v1'i yerel veritabanına yanıtlar). Düzenek K1E_M14=1 ister (M21 önkoşulu M14).
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
async function kasaEkran(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, girisYap, oturum, EP } = X;
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M21-kasa-sil-tek-islem.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  not("M21 kuruldu (bu fazda)");
  // Ölçüm kasaları uygulamanın kas_yaz yoluyla, Yönetici oturumuyla (k1-ekran.js hazırlığındaki K1 ile aynı yol).
  const KASA = [["K5T-1", "K5 Test Kasa 1"], ["K5T-2", "K5 Test Kasa 2"], ["K5T-3", "K5 Test Kasa 3"]];
  const y = await oturum(EP.yon, "select kas_yaz($1::jsonb)::text", [JSON.stringify({ hesaplar: KASA.map(([id, ad]) => ({ id, tur: "kasa", veri: { id, ad, paraBirimi: "TRY" } })) })]);
  not(`kasalar: ${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 100)}`}`);
  await c.query(`create or replace function public.k1e_ke_ret() returns trigger language plpgsql as $f$
    begin if new.id = 'K5T-3' and old.aktif and not new.aktif then raise exception 'Ölçüm reddi (k1e-ke, geçici tetikleyici)' using errcode = 'KR990'; end if;
    return new; end $f$`);
  await c.query("create trigger k1e_ke_ret before update on kas_hesap for each row execute function public.k1e_ke_ret()");

  const sunucu = async (id) => {
    const r = (await c.query(`select h.aktif,
        (select count(*)::int from cop where (veri->'veri')->>'id' = $1) cop,
        (select count(*)::int from cop_niyet where kaynak_id = $1 and yayin is null) niyet
      from kas_hesap h where h.id = $1`, [id])).rows[0];
    return r || { aktif: "satır yok", cop: "-", niyet: "-" };
  };
  const sd = (x) => `aktif ${x.aktif} · çöp ${x.cop} · bekleyen niyet ${x.niyet}`;
  const toast = (s) => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
  const bekleyen = (s) => s.evaluate(() => {
    const ls = Object.keys(localStorage).filter((k) => /^bekleyen/.test(k) && !/^bekleyen:sahip@/.test(k)).map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v && v !== "{}" && v !== "[]");
    const d = window.__depo || {}; const dp = Object.keys(d).filter((k) => /^bekleyen/.test(k) && d[k] && d[k] !== "{}" && d[k] !== "[]");
    return [...ls.map(([k, v]) => `ls ${k}=${v.slice(0, 160)}`), ...dp.map((k) => `depo ${k}=${String(d[k]).slice(0, 160)}`)];
  }).catch((x) => [`okunamadı ${x}`]);
  // cop_oku: yenileme okuması, yazma değil — sayılmaz.
  const yollar = (i0) => istekler.slice(i0).filter((r) => /^(cop\b|rpc\/cop_|rpc\/kas_yaz|rpc\/kasa_hesap_sil)/.test(r.yol) && !/^rpc\/cop_oku/.test(r.yol)).map((r) => `${r.q.method()} ${r.yol.replace(/\?.*$/, "")} ${r.kod || "?"}`);
  const eskiYol = (i0) => istekler.slice(i0).filter((r) => /^(cop\b|rpc\/cop_yaz|rpc\/kas_yaz)/.test(r.yol)).length;

  const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html", mudahale: async (s) => { await s.addInitScript(KALICI); } });
  const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  izle(s, () => "977");
  await bekle(s, 3000);
  const kasaAc = async () => { await O.modulAc(s, "Kasa & Banka"); await bekle(s, 1500); };
  const ekrandaVar = (id) => s.evaluate((i) => !!document.querySelector(`[data-hesap-satir="${i}"]`), id).catch(() => null);
  const silTik = async (id, cift) => {
    await kasaAc();
    const satir = s.locator(`[data-hesap-satir="${id}"]`).first();
    if (!(await satir.count())) return "satır yok";
    await satir.evaluate((x) => x.click()); await bekle(s, 800);
    const d = s.locator(`[data-hesap-ust-serit="${id}"] [data-sil-onay]`).first();
    if (!(await d.count())) return "sil düğmesi yok";
    await d.evaluate((x) => x.click()); await bekle(s, 300);
    const o = s.locator("[data-sil-onayla]").first();
    if (!(await o.count())) return "onay yok";
    // Çift tıklama: aynı olay döngüsünde iki tık (insan çift tıklamasından sıkı; düğme ilk tıkta kalksa da ikinci tık gönderilir).
    if (cift) await o.evaluate((x) => { x.click(); x.click(); }); else await o.evaluate((x) => x.click());
    return "tık";
  };
  const copAc = async () => {
    await s.locator('button[title="Tanımlar / Ayarlar"]').first().click(); await bekle(s, 1500);
    await s.locator('[data-tanim-sekme="cop"]').first().click(); await bekle(s, 1500);
  };
  const copKarti = (ad) => s.evaluate((m) => [...document.querySelectorAll("[data-cop-kart]")].some((x) => (x.getAttribute("data-cop-kart") || "").includes(m) || x.innerText.includes(m)), ad).catch(() => null);
  const yenile = async () => {
    await s.reload();
    for (let k = 0, g = 0; k < 50; k++) {
      await s.evaluate(() => { const r = document.getElementById("kok"); if (window.__App && r && !r.childElementCount) window.__ReactDOMClient.createRoot(r).render(window.__React.createElement(window.__App)); }).catch(() => {});
      if (await s.locator("[data-nav]").count()) break;
      if (!g && (await s.locator('input[type="password"]:visible').count())) { g = 1; await girisYap(s, "Yönetici"); }
      await bekle(s, 600);
    }
    await bekle(s, 4000);
  };

  // KE1
  { await kasaAc(); const once = await ekrandaVar("K5T-1");
    const i0 = istekler.length; const tik = await silTik("K5T-1"); await bekle(s, 4000);
    const t = await toast(s); const sv = await sunucu("K5T-1"); const ekran = await ekrandaVar("K5T-1"); const b = await bekleyen(s);
    await goruntu(s, "ke1-sonra");
    await copAc(); const kart = await copKarti("K5 Test Kasa 1");
    olc("KE1 hareketsiz kasa ekrandan silinir", "tek rpc/kasa_hesap_sil 200; eski yazma (cop / cop_yaz / kas_yaz) 0; sunucu aktif=false, çöp 1, niyet 0; ekranda yok; çöp kartı var; bekleyen boş",
      `önce ekranda ${once} · ${tik} · istekler [${yollar(i0).join(", ")}] · eski yazma ${eskiYol(i0)} · sunucu ${sd(sv)} · ekranda ${ekran} · çöp kartı ${kart} · bekleyen [${b.join(" ; ")}] · şerit «${kisa(t, 120)}»`,
      once === true && tik === "tık" && yollar(i0).length === 1 && /kasa_hesap_sil 200/.test(yollar(i0)[0]) && eskiYol(i0) === 0 && sv.aktif === false && sv.cop === 1 && sv.niyet === 0 && ekran === false && kart === true && b.length === 0); }
  // KE2
  { await yenile(); await kasaAc(); const ekran = await ekrandaVar("K5T-1"); await copAc(); const kart = await copKarti("K5 Test Kasa 1"); const sv = await sunucu("K5T-1"); const b = await bekleyen(s);
    olc("KE2 yenilemeden sonra", "hesap ekranda yok; çöp kartı var; sunucu aynı; bekleyen boş",
      `ekranda ${ekran} · çöp kartı ${kart} · sunucu ${sd(sv)} · bekleyen [${b.join(" ; ")}]`, ekran === false && kart === true && sv.aktif === false && sv.cop === 1 && b.length === 0); }
  // KE3
  { const i0 = istekler.length; const tik = await silTik("K5T-2", true); await bekle(s, 5000);
    const sv = await sunucu("K5T-2"); const y3 = yollar(i0); const yayin = istekler.slice(i0).filter((r) => /kasa_hesap_sil/.test(r.yol)).length;
    const ekran = await ekrandaVar("K5T-2");
    olc("KE3 onay düğmesine çift tıklama", "sunucu aktif=false, çöp 1, niyet 0; eski yazma 0; ekranda yok",
      `${tik} · istekler [${y3.join(", ")}] (kasa_hesap_sil ${yayin}) · eski yazma ${eskiYol(i0)} · sunucu ${sd(sv)} · ekranda ${ekran}`,
      tik === "tık" && sv.aktif === false && sv.cop === 1 && sv.niyet === 0 && eskiYol(i0) === 0 && ekran === false); }
  // KE4
  { const i0 = istekler.length; const tik = await silTik("K5T-3"); await bekle(s, 4000);
    const t = await toast(s); const sv = await sunucu("K5T-3"); await kasaAc(); const ekran = await ekrandaVar("K5T-3"); const b = await bekleyen(s);
    await goruntu(s, "ke4-ret");
    olc("KE4 sunucu reddi (geçici tetikleyici)", "kasa_hesap_sil 4xx; sunucu aktif=true, çöp 0, niyet 0; ekranda hesap DURUR; ret iletisi var, 'silindi' iletisi yok; bekleyen boş",
      `${tik} · istekler [${yollar(i0).join(", ")}] · sunucu ${sd(sv)} · ekranda ${ekran} · şerit «${kisa(t, 160)}» · bekleyen [${b.join(" ; ")}]`,
      tik === "tık" && yollar(i0).some((x) => /kasa_hesap_sil 4\d\d/.test(x)) && sv.aktif === true && sv.cop === 0 && sv.niyet === 0 && ekran === true && /SİLİNMEDİ|silinmedi/i.test(t) && !/silindi\b/i.test(t.replace(/SİLİNMEDİ|silinmedi/gi, "")) && b.length === 0); }
  await c.query("drop trigger k1e_ke_ret on kas_hesap; drop function public.k1e_ke_ret()");
  await e.tarayici.close();
}
module.exports = { kasaEkran };
