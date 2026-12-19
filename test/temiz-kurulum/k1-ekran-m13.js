// K-1 EKRAN ÖLÇÜMÜ — M13 fazı (19 Aralık 2026, istemci 1.744.961; wplan 248 §2.8). k1-ekran.js hazırlığı + M12 + M13 üstünde, gerçek-pg-köprü
// + Chromium. Kullanıcı (19 Aralık): "Müşteri seçimi için gereken kimlik, unvan, kod ve tür okunabilsin; tam cari kartındaki kişisel bilgiler
// Cari görüntüleme yetkisi istesin. Tam sipariş satırları Sipariş görüntüleme yetkisi istesin." + (kesik ileti "Sipariş g…": sipariş
// güncelleme ve Fiyat Listesi Kaydet ekran yolu olarak yorumlandı — rapor bunu ayrıca söyler).
// Ölçülen (her satır ÖLÇÜM — beklenen · görülen · UYGUN / BULGU):
//   M1 okuma kısıtı ekranda: planlama / depo / fiyatsiz / sipci (yeni: yalnız Sipariş g+k+d) uygulamayı açar — açılış hatası, sayfa hatası,
//      kendiliğinden yazma yok; sipariş ve cari listeleri dolu; YASAK gizli değerler ne ekranda ne cihaz kopyasında; İZİNLİ olanlardan biri
//      görünür (olumlu kontrol — boş ekran gizlilik kanıtı sayılmaz).
//   M2 sipariş güncelleme (gerçek düzenleme formu): sipci (cari kişisel bilgisini görmez) teslim tarihini değiştirir; Yönetici notu değiştirir.
//      DB: istenen alan değişti, siparişin gizli eki / müşteri kodu silinmedi, cari kişisel alanları aynı; ileti sunucu kabulünden sonra.
//   M3 Fiyat Listesi Kaydet (yetkili Yönetici): toplu %10 artış → Kaydet → DB fiyatları değişti, ileti başarı; depo (ret) yolu B1c'de.
"use strict";
async function m13(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, oturum, EP, sub, KALICI, izle, istekler, bekleyenOzet, toast, metin, goruntu, yerelDepo } = X;
  // ── Fikstür: ayırt edici gizli değerler (bakım bağlantısı — JWT yok → M13 tetikleyicisi bakım yazmasını engellemez; uygulama yolu değil).
  const CARI = { telefon: "5551112233", vergiNo: "9876543210", adres: "K1E Gizli Sokak 7", tckn: "13131313131", eposta: "k1e-gizli@ornek.invalid" };
  const SIP = { not: "K1E gizli sipariş notu", musteriKodu: "K1E-MK-77", teslimNotu: "K1E gizli teslim notu" };
  await c.query(`update cariler set vergi_no = $1, adres = $2, ek = coalesce(ek, '{}'::jsonb) || $3::jsonb where id = 'c-k1e-m'`,
    [CARI.vergiNo, CARI.adres, JSON.stringify({ tckn: CARI.tckn, eposta: CARI.eposta })]);
  await c.query(`update siparisler set not_metni = $1, musteri_kodu = $2, ek = coalesce(ek, '{}'::jsonb) || $3::jsonb where id = 'ss-k1e'`,
    [SIP.not, SIP.musteriKodu, JSON.stringify({ teslimNotu: SIP.teslimNotu })]);
  // Yeni dar kullanıcı sipci: yalnız Sipariş görüntüleme + kaydetme + düzenleme (cari görmez) — "sipariş güncelleme cari kişisel bilgisini
  // silmez / sızdırmaz" ölçümü için. Pilotta YOK (yalnız yerel ölçüm kullanıcısı).
  const sipci = { id: "u-k1e-sipci", kullaniciAdi: "sipci", eposta: "sipci@atolye.local", rol: "Personel",
    yetkiler: { siparis: { goruntuleme: true, kaydetme: true, duzenleme: true } } };
  await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(sipci.eposta), sipci.eposta]);
  const ky = await oturum(EP.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil' returning 1", [JSON.stringify([sipci])]);
  not(`M13 fikstür: gizli cari / sipariş değerleri yazıldı · sipci kullanıcısı ${ky.ok ? "eklendi" : `EKLENEMEDİ ${ky.kod} ${kisa(ky.ileti, 100)}`}`);
  // Kalem rengi: fikstür kalemi renksizdi → düzenleme formu "K1E Ürün 1: renk seçin" diyerek kaydı (doğru olarak) durduruyordu (ilk koşu).
  // Ürün "Tek" ölçü tipi, varyantı Standart / Standart (k1-ekran.js hazırlığı) — kalem aynı varyanta bağlanır.
  await c.query("update siparis_kalemleri set renk = 'Standart', beden = 'Standart' where id = 'sk-k1e'");
  const cariDb = () => deger("select md5(concat_ws('|', telefon, vergi_no, adres, ek::text, resim)) from cariler where id = 'c-k1e-m'");
  const sipDb = async () => (await c.query("select not_metni, musteri_kodu, ek, teslim_tarihi::text tt, surum from siparisler where id = 'ss-k1e'")).rows[0];
  const cariOnce = await cariDb();

  // Beklenen (el ile, M13 kuralı + seçimleri): görebileceği gizli değerler. Diğerleri YASAK.
  //   planlama (üretim g, sipariş g): sipariş tam; cari kişisel YOK.  depo (stok g+k): cari adresi (sevk, S-3 seçimi); sipariş tam YOK.
  //   fiyatsiz (cari g+k): cari kişisel tam; sipariş tam YOK.  sipci (sipariş g+k+d): sipariş tam; cari kişisel YOK.
  const IZIN = {
    planlama: ["not", "musteriKodu", "teslimNotu"],
    depo: ["adres"],
    fiyatsiz: ["telefon", "vergiNo", "adres", "tckn", "eposta"],
    sipci: ["not", "musteriKodu", "teslimNotu"],
  };
  const TUM = { ...CARI, ...SIP };
  const bul = (m) => Object.keys(TUM).filter((k) => String(m).includes(TUM[k]));

  async function bak(kim, { sipDuzenle = null } = {}) {
    let aktif = kim; const iOnce = istekler.length;
    const e = await ekranAc(X.DB, { kullanici: kim === "yonetici" ? "Yönetici" : kim, adres: O.TEST_KOK + "test.html", mudahale: async (s) => { await s.addInitScript(KALICI); } });
    const s = e.sayfa; izle(s, () => aktif); s.on("dialog", (d) => d.accept().catch(() => {}));
    const okRet = [];
    s.on("response", (y) => { const u = y.url(); if (/\/rest\/v1\//.test(u) && y.request().method() === "GET" && y.status() >= 400) okRet.push(`${new URL(u).pathname.replace(/^\/rest\/v1\//, "")}:${y.status()}`); });
    const rpcOk = [];
    s.on("response", (y) => { const u = y.url(); if (/rpc\/(cariler_oku|siparisler_oku)/.test(u)) rpcOk.push(`${new URL(u).pathname.replace(/^\/rest\/v1\//, "")}:${y.status()}`); });
    await bekle(s, 3000);
    const acilis = `${await toast(s)} ¦ ${kisa(((await metin(s)).match(/[^\n]*(okunamadı|yüklenemedi|permission denied|42501|bağlantı hatası)[^\n]*/gi) || []).join(" ; "), 200)}`;
    const gorulen = [];
    // Sipariş listesi + kart (menüde varsa)
    let sipListe = "menüde yok";
    try {
      await O.modulAc(s, "Sipariş"); await bekle(s, 1200);
      await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
      await bekle(s, 800);
      const t = await metin(s); gorulen.push(t); sipListe = t.includes("SS-K1E") ? "SS-K1E listede" : "SS-K1E YOK";
      await s.evaluate(() => { const d = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes("SS-K1E") && x.getBoundingClientRect().width > 0).pop(); if (d) d.click(); });
      await bekle(s, 900);
      await s.locator('button[title^="Tam ekran aç"]:visible').first().click({ timeout: 3000 }).catch(() => {});
      await bekle(s, 900); gorulen.push(await metin(s)); await goruntu(s, `m13-${kim}-siparis`);
    } catch (x) { sipListe = `menüde yok (${kisa(x.message, 60)})`; }
    // Sipariş düzenleme (M2)
    let duzen = null; let duzenBasi = null;
    if (sipDuzenle) {
      const once = await sipDb(); const iD = istekler.length; duzenBasi = iD;
      await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
      await bekle(s, 800);
      const formVar = await s.locator("[data-siparis-duzenleme]").count();
      const notKutusu = await s.evaluate(() => { const i = document.querySelector('[data-siparis-duzenleme] input[placeholder="Opsiyonel"]'); return i ? i.value : null; });
      if (formVar) { await sipDuzenle(s); await s.locator("[data-siparis-duzenle-kaydet]").first().click().catch(() => {}); }
      await bekle(s, 4500); await goruntu(s, `m13-${kim}-siparis-duzenle`);
      duzen = { formVar, notKutusu, once, sonra: await sipDb(), ileti: kisa(await toast(s), 300), istek: istekler.slice(iD).filter((r) => /^siparis/.test(r.yol)).map((r) => `${r.yol}:${r.kod}`),
        govde: istekler.slice(iD).filter((r) => /^siparisler/.test(r.yol)).map((r) => r.govde).join(" ") };
    }
    // Cari listesi + K1E Müşteri kartı (menüde varsa)
    let cariListe = "menüde yok";
    try {
      await O.modulAc(s, "Cari"); await bekle(s, 1200);
      const t = await metin(s); gorulen.push(t); cariListe = t.includes("K1E Müşteri") ? "K1E Müşteri listede" : "K1E Müşteri YOK";
      await s.locator('button:has-text("K1E Müşteri")').first().click({ timeout: 3000 }).catch(() => {}); await bekle(s, 1200);
      gorulen.push(await metin(s)); await goruntu(s, `m13-${kim}-cari`);
    } catch (x) { cariListe = `menüde yok (${kisa(x.message, 60)})`; }
    await bekle(s, 1500);
    const d = await yerelDepo(s); const cihaz = Object.values(d).join(" ");
    // `bekleyen:sahip@…` defterin sahip işaretidir (bekleyen yazma değil) — ölçüm dışı (ilk koşuda yanlışlıkla BULGU sayıldı).
    // Kendiliğinden yazma = kullanıcı eylemi (M2 düzenleme ve onun günlük kaydı) ÖNCESİ istekler.
    const yazma = istekler.slice(iOnce, duzenBasi == null ? undefined : duzenBasi).filter((r) => r.etiket === kim && !/_oku$|^rpc\/(cariler_oku|siparisler_oku|yetki|tanimlar_oku|kullanici)/.test(r.yol) && !/^auth\//.test(r.yol) && !/^siparis/.test(r.yol) && !/(^|\/)(site_|oturum|cihaz)/.test(r.yol));
    const sonuc = { acilis, sipListe, cariListe, ekran: bul(gorulen.join("\n")), cihaz: bul(cihaz), hatalar: e.hatalar.slice(), okRet, rpcOk, bekleyen: (await bekleyenOzet(s)).filter((x) => !/^ls bekleyen:sahip@/.test(x)), yazma: yazma.map((r) => `${r.yol}:${r.kod}`), duzen };
    aktif = "-";
    await e.tarayici.close();
    return sonuc;
  }

  const olcOkuma = (kim, r, { sipBeklenen, cariBeklenen }) => {
    const izin = new Set(IZIN[kim]); const yasakEkran = r.ekran.filter((k) => !izin.has(k)); const yasakCihaz = r.cihaz.filter((k) => !izin.has(k));
    olc(`M1 ${kim} açılış`, "açılış / okuma hatası iletisi yok, sayfa hatası yok", `ileti '${kisa(r.acilis, 160)}' · sayfa hatası ${r.hatalar.length ? kisa(r.hatalar.join(" | "), 200) : "yok"} · GET ret ${r.okRet.join(",") || "yok"} · işlev ${[...new Set(r.rpcOk)].join(",") || "çağrılmadı"}`,
      !/okunamadı|yüklenemedi|permission denied|42501|bağlantı hatası/i.test(r.acilis) && r.hatalar.length === 0);
    olc(`M1 ${kim} listeler`, `sipariş: ${sipBeklenen} · cari: ${cariBeklenen}`, `${r.sipListe} · ${r.cariListe}`,
      (sipBeklenen === "listede" ? /listede/.test(r.sipListe) : true) && (cariBeklenen === "listede" ? /listede/.test(r.cariListe) : true));
    olc(`M1 ${kim} yasak gizli değer — ekran`, `yok (izinli: ${[...izin].join(", ") || "hiçbiri"})`, yasakEkran.length ? `SIZAN ${yasakEkran.join(",")}` : `yok · görünen izinli: ${r.ekran.join(",") || "-"}`, yasakEkran.length === 0);
    olc(`M1 ${kim} yasak gizli değer — cihaz kopyası`, "yok", yasakCihaz.length ? `SIZAN ${yasakCihaz.join(",")}` : `yok · cihazdaki izinli: ${r.cihaz.join(",") || "-"}`, yasakCihaz.length === 0);
    olc(`M1 ${kim} kendiliğinden yazma / bekleyen`, "yok", `yazma ${r.yazma.join(",") || "yok"} · bekleyen ${r.bekleyen.length ? kisa(r.bekleyen.join(" ║ "), 200) : "yok"}`, r.yazma.length === 0 && r.bekleyen.length === 0);
  };

  // ── M1 okuma kısıtı
  const rp = await bak("planlama");
  olcOkuma("planlama", rp, { sipBeklenen: "listede", cariBeklenen: "menüde yoksa ölçülmez" });
  olc("M1 planlama olumlu kontrol (sipariş görüntüleme var)", "sipariş notu ya da müşteri kodu ekranda", `ekranda: ${rp.ekran.join(",") || "hiçbiri"}`, rp.ekran.some((k) => IZIN.planlama.includes(k)));
  const rd = await bak("depo");
  olcOkuma("depo", rd, { sipBeklenen: "menüde yoksa ölçülmez", cariBeklenen: "menüde yoksa ölçülmez" });
  const rf = await bak("fiyatsiz");
  olcOkuma("fiyatsiz", rf, { sipBeklenen: "menüde yoksa ölçülmez", cariBeklenen: "listede" });
  olc("M1 fiyatsiz olumlu kontrol (cari görüntüleme var)", "telefon / vergi no ekranda (kart)", `ekranda: ${rf.ekran.join(",") || "hiçbiri"}`, rf.ekran.includes("telefon") || rf.ekran.includes("vergiNo"));

  // ── M2 sipariş güncelleme: sipci teslim tarihini değiştirir (cari kişisel görmez)
  const rs = await bak("sipci", { sipDuzenle: async (s) => { await s.locator('[data-siparis-duzenleme] input[type="date"]').last().fill("2027-01-15").catch(() => {}); } });
  olcOkuma("sipci", rs, { sipBeklenen: "listede", cariBeklenen: "menüde yoksa ölçülmez" });
  {
    const d = rs.duzen; const ekKorundu = d && d.sonra.ek && d.sonra.ek.teslimNotu === SIP.teslimNotu;
    olc("M2 sipci sipariş düzenleme — sunucu", "teslim tarihi 2027-01-15; not / müşteri kodu / gizli ek aynı",
      d ? `form ${d.formVar ? "açıldı" : "AÇILMADI"} · teslim ${d.once.tt}→${d.sonra.tt} · not ${d.sonra.not_metni === SIP.not ? "aynı" : `'${d.sonra.not_metni}'`} · mk ${d.sonra.musteri_kodu === SIP.musteriKodu ? "aynı" : `'${d.sonra.musteri_kodu}'`} · ek.teslimNotu ${ekKorundu ? "aynı" : JSON.stringify(d.sonra.ek)} · istek ${d.istek.join(",") || "yok"}` : "ölçülmedi",
      !!d && d.formVar > 0 && d.sonra.tt === "2027-01-15" && d.sonra.not_metni === SIP.not && d.sonra.musteri_kodu === SIP.musteriKodu && ekKorundu);
    olc("M2 sipci — ekran iletisi", "sunucu kabulünden sonra başarı; ret / bekliyor iletisi yok", d ? d.ileti || "(ileti yok)" : "ölçülmedi", !!d && !/yetki|reddetti|kaydedilmedi|SAYILMAZ|inceleme/i.test(d.ileti));
    olc("M2 sipci — cari kişisel alanları", "değişmedi", (await cariDb()) === cariOnce ? "aynı" : "DEĞİŞTİ", (await cariDb()) === cariOnce);
  }
  // ── M2 Yönetici: notu değiştirir (tam görür) — gizli ek, müşteri kodu korunur
  const ry = await bak("yonetici", { sipDuzenle: async (s) => { await s.locator('[data-siparis-duzenleme] input[placeholder="Opsiyonel"]').first().fill("K1E Yönetici notu").catch(() => {}); } });
  {
    const d = ry.duzen; const ekKorundu = d && d.sonra.ek && d.sonra.ek.teslimNotu === SIP.teslimNotu;
    olc("M2 Yönetici sipariş düzenleme — sunucu", "not 'K1E Yönetici notu'; müşteri kodu / gizli ek / teslim tarihi aynı",
      d ? `form ${d.formVar ? "açıldı" : "AÇILMADI"} (form notu '${kisa(d.notKutusu, 40)}') · not '${d.sonra.not_metni}' · mk ${d.sonra.musteri_kodu === SIP.musteriKodu ? "aynı" : `'${d.sonra.musteri_kodu}'`} · ek.teslimNotu ${ekKorundu ? "aynı" : JSON.stringify(d.sonra.ek)} · teslim ${d.sonra.tt} · istek ${d.istek.join(",") || "yok"}` : "ölçülmedi",
      !!d && d.sonra.not_metni === "K1E Yönetici notu" && d.sonra.musteri_kodu === SIP.musteriKodu && ekKorundu && d.sonra.tt === "2027-01-15");
    olc("M2 Yönetici — ekran iletisi", "ret / bekliyor iletisi yok", d ? d.ileti || "(ileti yok)" : "ölçülmedi", !!d && !/yetki|reddetti|kaydedilmedi|SAYILMAZ|inceleme/i.test(d.ileti));
    olc("M2 Yönetici okuma (kontrol)", "tüm gizli değerler ekranda görülebilir (en az telefon ve sipariş notu)", `ekranda: ${ry.ekran.join(",") || "hiçbiri"} · ${ry.sipListe} · ${ry.cariListe}`, ry.ekran.includes("telefon") && ry.sipListe.includes("listede"));
  }

  // ── M3 Fiyat Listesi Kaydet (Yönetici, yetkili): toplu %10 artış → Bu listeye uygula → Kaydet
  {
    // "Genel satış fiyatı" listesi Hammadde'yi içermez (u-k1e-3 Hammadde) — beklenen yalnız iki mamul (ilk koşuda beklenti yanlıştı).
    const fiyat = () => deger("select string_agg(id || '=' || satis_fiyati, ',' order by id) from urunler where id like 'u-k1e-%' and kategori <> 'Hammadde'");
    const once = await fiyat();
    const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    const yIst = []; s.on("response", (y) => { if (y.request().method() !== "GET" && /\/rest\/v1\//.test(y.url())) yIst.push(`${new URL(y.url()).pathname.replace(/^\/rest\/v1\//, "")}:${y.status()}`); });
    await bekle(s, 2500);
    await O.modulAc(s, "Fiyat Listesi"); await bekle(s, 1500);
    await s.locator('[data-fl-yon="artir"], [data-fl-yon]:has-text("Artır")').first().click().catch(() => {});
    await s.locator("[data-fl-deger]:visible").first().fill("10").catch(() => {});
    await s.locator("[data-fl-listeye-al]:visible").first().click().catch(() => {}); await bekle(s, 800);
    const serit = await s.evaluate(() => { const d = document.querySelector("[data-fl-degisen]"); return d ? d.innerText.replace(/\s+/g, " ").trim() : null; });
    if (serit) { await s.locator("[data-fl-kaydet]:visible").first().click().catch(() => {}); await bekle(s, 4500); }
    await goruntu(s, "m13-yonetici-fiyat-listesi");
    const sonra = await fiyat(); const ileti = kisa(await toast(s), 300);
    const bek = once.split(",").map((p) => { const [id, v] = p.split("="); return `${id}=${(Math.round(Number(v) * 1.1 * 100) / 100).toFixed(2)}`; }).join(",");
    const esit = sonra.split(",").every((p, i) => { const [, v] = p.split("="); const [, b] = bek.split(",")[i].split("="); return Math.abs(Number(v) - Number(b)) < 0.006; });
    olc("M3 Yönetici Fiyat Listesi toplu %10 → Kaydet — sunucu", `DB ${bek}`, `DB ${sonra} (önce ${once}) · şerit ${kisa(serit, 80) || "çıkmadı"} · istek ${yIst.join(",") || "yok"}`, esit);
    olc("M3 — ekran iletisi", "başarı (ret / bekliyor iletisi yok)", ileti || "(ileti yok)", esit && !/yetki|reddetti|kaydedilmedi|SAYILMAZ|inceleme/i.test(ileti));
    if (e.hatalar.length) not(`M3 sayfa hataları: ${kisa(e.hatalar.join(" | "), 300)}`);
    await e.tarayici.close();
  }
}
module.exports = { m13 };
