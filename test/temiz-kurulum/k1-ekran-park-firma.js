// K-1 EKRAN ÖLÇÜMÜ — PARK / FİRMA DEĞİŞİMİ fazı (19 Aralık 2026; wplan 249 §10 (3), 964 firma engeli). Gerçek-pg-köprü + Chromium.
// Kullanıcı (19 Aralık): "Firma engeli eklenmiş son 964 paketiyle yalnız ilgili park/firma değişimi tarayıcı kontrolünü tamamla. Önceki 69/0
// koşusu bu son eklemeyi kapsamıyor." 964'te liste v2'nin kalıcı reddi artık yalnız `bekleyen:inceleme`de durur (tablo düzeyi bekleyen işaret
// bırakmaz); 032 `firmaDegisimEngeli` bu yüzden inceleme defterini de sayar. Bu faz o eklemeyi GERÇEK ekran yolundan ölçer:
//   PF1 Yönetici teklif kopyası (liste v2, yalnız yeni kayıt) kalıcı reddedilir → inceleme dolu, defterde teklif yok — engelin dayanağı inceleme.
//       (Koli silmesi seçilmedi: 964'te silmenin çöp yazması 403 alıp `bekleyen:yazma`da kalıyor ve engeli kendisi tetikliyor — ilk koşuda
//       ölçüldü; PF7'de sonda gözlem olarak yeniden ölçülür. 965 + M14 çöp yazmasını sunucu işlevine taşır.)
//   PF2 Tanımlar › Firma › Değiştir: engel kutusu; Gelişmiş ile BAŞKA proje adresi → "Geçilemedi", seçim değişmez, sayfa yenilenmez.
//   PF3 Çıkış → giriş ekranındaki firma satırı: demet henüz canlı (park yalnız başka kullanıcı girince) → engel yine var.
//   PF4 depo girer → Yönetici'nin incelemesi PARK edilir (canlı defter boş). depo çıkar → giriş ekranında engel YOK (canlı boş): başka projeye
//       geçiş SERBEST (tasarım: park kaydı firmaya bağlı anahtarda, `bekleyen:park@<firma>/<kişi>#`). Ölçülen: geçiş sonrası öteki projede
//       Yönetici girişi parkı GERİ KOYMAZ, reddedilen kimlik hiçbir istekte (hiçbir sunucuya) gitmez, park kaydı silinmez.
//   PF5 Ana projeye dönüş (Gelişmiş, ana adres) → Yönetici girer → inceleme geri; reddedilen kayıt yine gönderilmez; DB aynı.
//   PF6 tüm koşu: reddedilen kimliği taşıyan yazma yalnız PF1'in ret isteği; köprü dışı (makineden çıkacak) istek 0. PF7 koli gözlemi.
// Ret tetikleyicisi (KR990) yalnız PF1'de açıktır, hemen kaldırılır: istemci reddedileni sonra gönderirse sunucu KABUL eder ve DB'de görünür.
// Öteki proje ölçüm adresidir (`k1epfdiger…supabase.co`); köprü /rest|auth/v1 isteklerini adrese bakmadan YEREL veritabanına yanıtlar, yani
// "öteki projeye giden" yazma da bu DB'de görünür — sızıntı ölçümü buna dayanır. Makineden dışarı istek çıkmaz: köprünün yakalamadığı her
// *.supabase.co isteği kesilir (sayılır).
"use strict";
const DIGER = { url: "https://k1epfdigerproje0000.supabase.co", anahtar: "sb_publishable_k1epfOlcumAnahtari00" };
async function parkFirma(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, cikisGiris } = X;
  const KOLI = ["1", "2"].map((n) => ({ id: `kk-pf-${n}`, kod: `K-PF-00${n}`, durum: "Hazır", siparisId: null, cariId: null,
    kalemler: [{ urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", adet: 1 }] }));
  for (const k of KOLI) await c.query("insert into lst_kayit (tablo, id, veri) values ('koliler', $1, $2::jsonb)", [k.id, JSON.stringify(k)]);
  // Teklif: kopyası (yalnız YENİ kayıt eklemesi) kalıcı reddedilir — çöp yazması içermeyen liste v2 reddi (PF1).
  const TEKLIF = { id: "tkl-pf-1", teklifNo: "TKL-PF-1", cariId: "c-k1e-m", tarih: "2026-12-18", gecerlilikTarihi: "2027-01-17", durum: "Hazırlanıyor",
    kalemler: [{ id: "tk-pf-1", urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", miktar: 3, birim: "Adet", birimFiyat: 100, paraBirimi: "TRY" }] };
  await c.query("insert into lst_kayit (tablo, id, veri) values ('teklifler', $1, $2::jsonb)", [TEKLIF.id, JSON.stringify(TEKLIF)]);
  const teklifDb = () => deger("select string_agg(id, ',' order by id) from lst_kayit where tablo = 'teklifler' and not iptal");
  const koliDb = () => deger("select string_agg(veri->>'kod' || ':' || case when iptal then 'iptal' else 'var' end, ',' order by id) from lst_kayit where tablo = 'koliler' and id like 'kk-pf-%'");
  await c.query(`create or replace function public.k1e_olcum_ret() returns trigger language plpgsql as $f$
    declare gec record; begin
      if TG_OP = 'DELETE' then gec := old; else gec := new; end if;
      if TG_ARGV[2] <> '' and TG_OP <> TG_ARGV[2] then return gec; end if;
      if TG_ARGV[0] <> '' then if gec.tablo is distinct from TG_ARGV[0] then return gec; end if; end if;
      if TG_ARGV[1] <> '' then if gec.id is distinct from TG_ARGV[1] then return gec; end if; end if;
      raise exception 'Ölçüm reddi (k1e, geçici tetikleyici)' using errcode = 'KR990'; end $f$`);

  // Bütün bulut istekleri (GET dahil): sunucu (alan adı) + yol. Köprünün yakalamadığı supabase.co isteği kesilir ve `kesilen`e yazılır.
  const tum = []; const kesilen = [];
  const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html", oturumBirKez: true, mudahale: async (s) => {
    await s.addInitScript(KALICI);
    await s.route(/supabase\.co/, (r) => (/\/(rest|auth|functions)\/v1\//.test(r.request().url()) ? r.fallback() : (kesilen.push(r.request().url()), r.abort())));
  } });
  const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  let etiket = "Yönetici";
  izle(s, () => etiket);
  s.on("request", (q) => { if (/supabase\.co/.test(q.url())) { const u = new URL(q.url()); tum.push({ etiket, host: u.host.split(".")[0], yol: u.pathname, yontem: q.method(), govde: String(q.postData() || "") }); } });
  let gezinme = 0; s.on("framenavigated", (f) => { if (f === s.mainFrame()) gezinme++; });
  await bekle(s, 3000);
  // Paket kapsamındaki sabitler sayfadan okunamıyor (tek kapsam, pencere nesnesinde değil) → sürüm paketin kaynağından.
  const W = process.env.ISTEMCI_DIZIN || require("path").join(__dirname, "../..");
  const istemciSurum = (require("fs").readFileSync(require("path").join(W, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1] || "?";
  // Ana proje seçimi (düzenek tohumu, ortak.js): dönüşte Gelişmiş'e bu adres + anahtar yazılır.
  const ANA = await s.evaluate(() => { try { const f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return { url: f.url, anahtar: f.anahtar }; } catch (x) { return null; } });
  not(`istemci paketi: ${istemciSurum} (ISTEMCI_DIZIN=${process.env.ISTEMCI_DIZIN ? `…/${require("path").basename(process.env.ISTEMCI_DIZIN)} (ayrı çalışma ağacı)` : "(çalışma ağacı)"})`);

  const toast = () => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
  const ileti = async (kalip, sn = 10) => { for (let i = 0; i < sn * 2; i++) { const t = await toast(); if (kalip.test(t)) return t; await bekle(s, 500); } return `(beklenen ileti yok) ${await toast()}`; };
  // Engelin üç dayanağı (032 firmaDegisimEngeli ile aynı okuma) + firma seçimi + park anahtarları.
  const durum = () => s.evaluate(() => {
    const js = (a) => { try { return JSON.parse(localStorage.getItem(a) || "{}") || {}; } catch (x) { return { bozuk: 1 }; } };
    const n = (a) => Object.keys(js(a)).length; const ad = (a) => Object.keys(js(a)).sort().join("+");
    let secim = {}; try { secim = JSON.parse(localStorage.getItem("firma:secim") || "{}"); } catch (x) { /* */ }
    return { yazma: n("bekleyen:yazma"), kayit: n("bekleyen:kayitlar"), yazmaAd: ad("bekleyen:yazma"), kayitAd: ad("bekleyen:kayitlar"), inceleme: localStorage.getItem("bekleyen:inceleme") || "",
      secim: (String(secim.url || "").match(/^https:\/\/([a-z0-9]+)\./) || [])[1] || (secim.demo ? "demo" : "-"),
      park: Object.keys(localStorage).filter((k) => /^bekleyen:park@/.test(k)).map((k) => k.replace(/@([a-z0-9]+)\/([^#]+)#\d+/, "@$1/<$2>")).sort(),
      kutu: Object.keys(localStorage).filter((k) => /^firma:sakli:/.test(k)).sort() };
  }).catch((x) => ({ hata: String(x) }));
  const dz = (d) => `yazma ${d.yazma}${d.yazma ? `(${d.yazmaAd})` : ""} · kayıt ${d.kayit}${d.kayit ? `(${d.kayitAd})` : ""} · inceleme ${d.inceleme.includes(`"${RED}"`) ? `${RED} VAR` : `'${kisa(d.inceleme, 60)}'`} · seçim ${d.secim} · park [${(d.park || []).join(", ")}] · kutu [${(d.kutu || []).join(", ")}]`;
  // reddedilen kimliği taşıyan yazma (GET dışı) — hangi sunucuya.
  let RED = "(henüz yok)";   // PF1'de reddedilen teklif kopyasının kimliği (ret isteğinden okunur)
  const tasiyan = (i0) => tum.slice(i0).filter((r) => r.yontem !== "GET" && r.govde.includes(`"${RED}"`)).map((r) => `${r.etiket}@${r.host} ${r.yol}`);
  const anaRef = (await durum()).secim;
  const digerRef = DIGER.url.match(/^https:\/\/([a-z0-9]+)\./)[1];
  not(`başlangıç: ${dz(await durum())}`);

  const koliSil = async (kod) => {
    await O.modulAc(s, "Paketleme"); await bekle(s, 1200);
    const sil = s.locator(`xpath=//span[normalize-space(.)='${kod}']/ancestor::div[.//button[@data-sil-onay]][1]//button[@data-sil-onay]`).first();
    if (!(await sil.count())) { not(`koli ${kod}: Sil düğmesi bulunamadı`); return false; }
    await sil.click(); await bekle(s, 300);
    await s.locator("[data-sil-onayla]").first().click();
    return true;
  };
  // Tanımlar / Ayarlar › Yedek & Bulut sekmesi (130 SupabaseBolumu → 135 FirmaSatiri).
  const tanimlarAc = async () => {
    await s.locator('button[title="Tanımlar / Ayarlar"]').first().click(); await bekle(s, 1500);
    if (!(await s.locator("[data-firma-degistir]:visible").count())) { await s.locator('[data-tanim-sekme="yedek"]').first().click().catch(() => {}); await bekle(s, 1200); }
    return s.locator("[data-firma-degistir]:visible").count();
  };
  const teklifKopyala = async (no) => {
    await O.modulAc(s, "Sipariş"); await bekle(s, 1000);
    await s.locator('[data-ust-sekme="teklif"]').first().click().catch(() => {}); await bekle(s, 900);
    if (!(await s.locator(`[data-teklif-kart="${no}"]`).count())) { await s.locator("button").filter({ hasText: no }).first().click().catch(() => {}); await bekle(s, 900); }
    const d = s.locator(`[data-teklif-kart="${no}"]`).locator("xpath=following-sibling::div//button[@data-teklif-kopyala]").first();
    if (!(await d.count())) { not(`teklif ${no}: Kopyala düğmesi bulunamadı`); return false; }
    await d.click(); return true;
  };
  const RET = /SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti/;
  // Firma penceresi: açık değilse satırdaki "Değiştir". Gelişmiş: adres + anahtar → Bağlan; sonuç (hata kutusu / yeniden yükleme) beklenir.
  const pencereAc = async () => {
    if (!(await s.locator("[data-firma-penceresi]").count())) await s.locator("[data-firma-degistir]:visible").first().click().catch(() => {});
    await bekle(s, 600);
    return s.locator("[data-firma-penceresi]").count();
  };
  const pencere = () => s.evaluate(() => ({ engel: (document.querySelector("[data-firma-engel]") || {}).innerText || "",
    hata: (document.querySelector("[data-firma-hata]") || {}).innerText || "", aktif: (document.querySelector("[data-firma-aktif]") || {}).innerText || "" })).catch(() => ({}));
  const gelismisBaglan = async (f) => {
    if (!(await s.locator("[data-firma-adres]").count())) await s.locator("button").filter({ hasText: "Gelişmiş" }).first().click();
    await bekle(s, 300);
    await s.locator("[data-firma-adres]").fill(f.url); await s.locator("[data-firma-anahtar]").fill(f.anahtar);
    const g0 = gezinme;
    await s.locator("[data-firma-uygula]").click();
    for (let i = 0; i < 16 && gezinme === g0; i++) { const p = await pencere(); if (p.hata) break; await bekle(s, 500); }
    await bekle(s, 1500);
    return { yenilendi: gezinme !== g0, ...(await pencere()) };
  };
  const yuklenmeyiBekle = async (ad) => {
    for (let k = 0, g = 0; k < 50; k++) {
      await s.evaluate(() => { const r = document.getElementById("kok"); if (window.__App && r && !r.childElementCount) window.__ReactDOMClient.createRoot(r).render(window.__React.createElement(window.__App)); }).catch(() => {});
      if (await s.locator("[data-nav]").count()) break;
      if (ad && !g && (await s.locator('input[type="password"]:visible').count())) { g = 1; await X.girisYap(s, ad); }
      await bekle(s, 600);
    }
    await bekle(s, 4000);
  };
  const girisEkraniBekle = async () => {
    for (let k = 0; k < 40; k++) {
      await s.evaluate(() => { const r = document.getElementById("kok"); if (window.__App && r && !r.childElementCount) window.__ReactDOMClient.createRoot(r).render(window.__React.createElement(window.__App)); }).catch(() => {});
      if (await s.locator('input[type="password"]:visible').count()) return true;
      await bekle(s, 500);
    }
    return false;
  };
  const cikis = async () => {
    await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(s, 2500);
    return girisEkraniBekle();
  };

  // ── PF1 ret → yalnız inceleme (teklif kopyası: çöp yazması yok)
  const i1 = tum.length;
  await c.query("create trigger k1e_olcum_ret before insert or update or delete on public.lst_kayit for each row execute function public.k1e_olcum_ret('teklifler', '', 'INSERT')");
  let t;
  try { await teklifKopyala("TKL-PF-1"); t = await ileti(RET); } finally { await c.query("drop trigger if exists k1e_olcum_ret on public.lst_kayit"); }
  await bekle(s, 1500);
  const retIstek = tum.slice(i1).find((r) => /rpc\/lst_yaz/.test(r.yol) && r.govde.includes('"teklifler"'));
  try { RED = JSON.parse(retIstek.govde).p.kayitlar[0].id; } catch (x) { not("PF1: ret isteği gövdesi okunamadı"); }
  const d1 = await durum();
  olc("PARK-FIRMA PF1 teklif kopyası kalıcı ret — engelin dayanağı inceleme", "ret iletisi; DB yalnız tkl-pf-1; inceleme reddedilen kopya; yazma/kayıt defterinde teklif YOK",
    `${kisa(t, 100)} · reddedilen ${RED} · DB ${await teklifDb()} · ${dz(d1)}`,
    RET.test(t) && (await teklifDb()) === "tkl-pf-1" && d1.inceleme.includes(`"${RED}"`) && !/teklif/.test(d1.yazmaAd + d1.kayitAd));
  if (d1.yazma || d1.kayit) not(`PF1: defterde teklif dışı bekleyen var (${d1.yazmaAd} / ${d1.kayitAd}) — engel sayısına girer; ayrıca bkz. PF0`);
  await goruntu(s, "park-firma-pf1");

  // ── PF2 Tanımlar › Firma › Değiştir → başka proje
  await tanimlarAc();
  const ac2 = await pencereAc();
  const p2 = await pencere();
  olc("PARK-FIRMA PF2a Tanımlar firma penceresi — engel kutusu", "pencere açık; 'gönderilmemiş 1 kayıt grubu … firma değiştirilemez'",
    `pencere ${ac2} · engel '${kisa(p2.engel, 160)}'`, ac2 > 0 && /gönderilmemiş 1 kayıt grubu/.test(p2.engel) && /firma değiştirilemez/.test(p2.engel));
  const i2 = tum.length;
  const r2 = await gelismisBaglan(DIGER);
  const d2 = await durum();
  const ayar2 = tum.slice(i2).filter((r) => r.host === digerRef).map((r) => `${r.yontem} ${r.yol}`);
  olc("PARK-FIRMA PF2b başka projeye geçiş denemesi (Gelişmiş)", "'Geçilemedi — önce … gönderilmemiş kayıt'; yenileme yok; seçim ana proje; inceleme duruyor; öteki projeye yalnız auth/v1/settings (bağlantı sınaması)",
    `hata '${kisa(r2.hata, 120)}' · yenilendi ${r2.yenilendi} · ${dz(d2)} · öteki projeye [${ayar2.join(", ") || "yok"}]`,
    /Geçilemedi/.test(r2.hata) && !r2.yenilendi && d2.secim === anaRef && d2.inceleme.includes(`"${RED}"`) && ayar2.every((x) => /^GET \/auth\/v1\/settings$/.test(x)));
  await goruntu(s, "park-firma-pf2");
  await s.locator("[data-firma-penceresi] button").filter({ hasText: "Vazgeç" }).first().click().catch(() => {});
  await bekle(s, 500);

  // ── PF3 çıkış → giriş ekranı firma satırı (demet canlı)
  const g3 = await cikis();
  const ac3 = await pencereAc();
  const p3 = await pencere(); const d3 = await durum();
  olc("PARK-FIRMA PF3 çıkış sonrası giriş ekranı — engel", "giriş ekranı; demet canlı (inceleme reddedilen kopya); engel kutusu var",
    `giriş ekranı ${g3} · pencere ${ac3} · engel '${kisa(p3.engel, 90)}' · ${dz(d3)}`, g3 && ac3 > 0 && /gönderilmemiş 1 kayıt grubu/.test(p3.engel) && d3.inceleme.includes(`"${RED}"`));
  await s.locator("[data-firma-penceresi] button").filter({ hasText: "Vazgeç" }).first().click().catch(() => {});
  await bekle(s, 400);

  // ── PF4 depo girer (park) → çıkar → başka projeye geçiş → öteki projede Yönetici
  etiket = "depo";
  await X.girisYap(s, "depo"); await yuklenmeyiBekle("depo");
  const d4 = await durum();
  olc("PARK-FIRMA PF4a depo girişi — Yönetici'nin incelemesi parklandı", "canlı inceleme boş; park kaydı yonetici adına (ana proje); DB aynı",
    `${dz(d4)} · DB teklif ${await teklifDb()}`, !d4.inceleme.includes(`"${RED}"`) && d4.park.some((k) => k.includes(`@${anaRef}/<yonetici`)) && (await teklifDb()) === "tkl-pf-1");
  const g4 = await cikis();
  const ac4 = await pencereAc();
  const p4 = await pencere();
  olc("PARK-FIRMA PF4b depo çıkışı sonrası giriş ekranı — engel (gözlem)", "canlı demet boş → engel kutusu YOK (park firmaya bağlı anahtarda; tasarım)",
    `giriş ekranı ${g4} · pencere ${ac4} · engel '${kisa(p4.engel, 90) || "yok"}'`, g4 && ac4 > 0 && !p4.engel);
  const i4 = tum.length;
  const r4 = await gelismisBaglan(DIGER);
  etiket = "Yönetici@öteki";
  await yuklenmeyiBekle("Yönetici");
  const d4c = await durum();
  await bekle(s, 6000);
  const ek4 = await s.evaluate(() => document.body.innerText).catch(() => "");
  olc("PARK-FIRMA PF4c öteki projeye geçildi, Yönetici girdi — park geri KONMAZ, gönderim yok", "yenilendi; seçim öteki proje; canlı inceleme boş; ana proje parkı duruyor; reddedilen kopyayı taşıyan istek yok; DB teklif yalnız tkl-pf-1",
    `yenilendi ${r4.yenilendi} · hata '${kisa(r4.hata, 80) || "yok"}' · ${dz(d4c)} · taşıyan [${tasiyan(i4).join(", ") || "yok"}] · DB teklif ${await teklifDb()} · menü ${await s.locator("[data-nav]").count()}`,
    r4.yenilendi && d4c.secim === digerRef && !d4c.inceleme.includes(`"${RED}"`) && d4c.park.some((k) => k.includes(`@${anaRef}/<yonetici`)) && !tasiyan(i4).length && (await teklifDb()) === "tkl-pf-1");
  not(`PF4c öteki projede ekranda TKL-PF-1: ${ek4.includes("TKL-PF-1") ? "görünüyor (aynı yerel DB — köprü)" : "yok"} · öteki projeye istek sayısı ${tum.slice(i4).filter((r) => r.host === digerRef).length}`);
  await goruntu(s, "park-firma-pf4");

  // ── PF5 ana projeye dönüş (Gelişmiş, ana adres) → Yönetici → inceleme geri, gönderim yok
  await tanimlarAc();
  await pencereAc();
  const p5 = await pencere();
  const i5 = tum.length;
  const r5 = ANA ? await gelismisBaglan(ANA) : { yenilendi: false, hata: "ana seçim okunamadı" };
  await yuklenmeyiBekle("Yönetici");
  await bekle(s, 8000);
  let d5 = await durum();
  let yenidenYuk = false;
  if (!d5.inceleme.includes(`"${RED}"`)) {   // R5b' gözlemi (mali park ~CASU, aynı yüklemede): bir kez yenile
    yenidenYuk = true; await s.reload(); await bekle(s, 2500); await yuklenmeyiBekle("Yönetici"); await bekle(s, 6000); d5 = await durum();
  }
  olc("PARK-FIRMA PF5 ana projeye dönüş + Yönetici — inceleme geri, gönderim yok", "dönüşte engel yok (öteki projede canlı demet boş); seçim ana proje; inceleme reddedilen kopya geri; onu taşıyan istek yok; DB teklif yalnız tkl-pf-1",
    `engel '${kisa(p5.engel, 60) || "yok"}' · yenilendi ${r5.yenilendi} · hata '${kisa(r5.hata, 80) || "yok"}' · ${dz(d5)}${yenidenYuk ? " (bir kez yenilendi)" : ""} · taşıyan [${tasiyan(i5).join(", ") || "yok"}] · DB teklif ${await teklifDb()}`,
    !p5.engel && r5.yenilendi && d5.secim === anaRef && d5.inceleme.includes(`"${RED}"`) && !tasiyan(i5).length && (await teklifDb()) === "tkl-pf-1");
  await goruntu(s, "park-firma-pf5");
  // ── PF7 (gözlem, 964 — SONDA, PF1'in dayanağını maskelemesin): koli silmesi — çöp yazması 403 → bekleyen yazma (çöp) kalır; firma engelini o da tetikler. 965 + M14 bunu çözer.
  const i7 = tum.length;
  await koliSil("K-PF-002"); const t7 = await ileti(/Koli silindi: K-PF-002|SUNUCUYA KAYDEDİLMEDİ/);
  await bekle(s, 2500);
  const d7 = await durum();
  const cop7 = tum.slice(i7).filter((r) => /\/rest\/v1\/cop/.test(r.yol)).map((r) => `${r.yontem} ${r.yol}`);
  not(`PF7 koli K-PF-002 silmesi (kabul): '${kisa(t7, 60)}' · DB ${await koliDb()} · çöp istekleri [${cop7.join(", ") || "yok"}] · ${dz(d7)} · DB çöp (K-PF-002) ${await deger("select count(*) from cop where baslik like '%K-PF-002%'")}`);

  olc("PARK-FIRMA PF6 tüm koşu — reddedilen kimliği taşıyan yazma ve makineden çıkan istek", "PF1 ret isteği dışında reddedilen kopyayı taşıyan yazma yok; kesilen (köprü dışı) supabase.co isteği 0",
    `taşıyan (PF1 sonrası) [${tasiyan(i1).slice(1).join(", ") || "yok"}] · ilk: ${tasiyan(i1)[0] || "-"} · kesilen ${kesilen.length}${kesilen.length ? ` (${kisa(kesilen.join(" "), 120)})` : ""}`,
    tasiyan(i1).length <= 1 && kesilen.length === 0);
  const kalan = await deger("select count(*) from pg_trigger where tgname = 'k1e_olcum_ret'");
  olc("PARK-FIRMA temizlik — geçici ret tetikleyicisi", "0 (kaldırıldı)", String(kalan), String(kalan) === "0");
  await c.query("drop function if exists public.k1e_olcum_ret()");
  await e.tarayici.close().catch(() => {});
}
module.exports = { parkFirma };
