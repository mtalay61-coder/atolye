// K-1 EKRAN ÖLÇÜMÜ — RET AYRIMI fazı (19 Aralık 2026, istemci 1.744.964; wplan 249 §10, K-249-6). Gerçek-pg-köprü + Chromium, Yönetici.
// Kullanıcı (19 Aralık): "K-249-6'yı yerelde düzelt. Kalıcı reddedilen değişiklik, aynı listedeki başka bir kayıt başarılı olduğunda
// gönderilmesin. … Sayfa yenileme ve kullanıcı değişiminden sonra reddedilen işlem gönderilmesin."
// 963 ileti fazının ilk koşusu (ret ÖNCE) hatayı göstermişti: reddedilen koli silmesi ve teklif kopyası bir sonraki kabul edilen yazmayla
// sunucuya gitti. Burada sıra bilerek RET → KABUL; ret tetikleyicisi ret adımından hemen sonra KALDIRILIR — istemci reddedilen değişikliği
// yeniden gönderirse sunucu bu kez KABUL eder ve DB'de görünür (yani "gitmedi" ölçümü sunucunun yine reddetmesine dayanmaz).
//   R1 koli: K-R-001 silmesi reddedilir → K-R-002 silmesi kabul → DB'de yalnız K-R-002 iptal; hiçbir istek gövdesinde kk-r-1 yok.
//   R2 teklif: TKL-R-1 kopyası reddedilir (yalnız yeni kayıt eklemesi) → ikinci kopya kabul → DB'de asıl + tek kopya; reddedilen kopyanın
//      kimliği sonraki gövdelerde yok.
//   R3 kategori: Ürün 3 (Hammadde → Yarı Mamul) reddedilir → Ürün 4 (Hammadde → Hizmet) kabul → DB u3 Hammadde, u4 Hizmet.
//   R4 sayfa yenileme: reddedilen değişiklikler ekranda yerel hâliyle (K-R-001 görünmez), inceleme kaydı duruyor; yenilemeden sonraki
//      kabul edilen yazmalar (K-R-003 silme, Ürün 4 kategori) reddedilenleri taşımıyor.
//   R5 kullanıcı değişimi (Yönetici → depo → Yönetici): depo oturumunda inceleme yok ve gönderim yok; Yönetici dönünce inceleme geri, yine
//      gönderim yok. DB her adımda aynı.
// Ret kodu ölçüm için üretilmiştir (KR990, geçici tetikleyici — gerçek kural değil); raporda ayrı yazılır.
"use strict";
async function retAyrimi(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, oturum, EP, izle, istekler, cikisGiris } = X;   // girisYap: X.girisYap
  const KOLI = ["1", "2", "3"].map((n) => ({ id: `kk-r-${n}`, kod: `K-R-00${n}`, durum: "Hazır", siparisId: null, cariId: null,
    kalemler: [{ urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", adet: 1 }] }));
  const TEKLIF = { id: "tkl-r-1", teklifNo: "TKL-R-1", cariId: "c-k1e-m", tarih: "2026-12-18", gecerlilikTarihi: "2027-01-17", durum: "Hazırlanıyor",
    kalemler: [{ id: "tk-r-1", urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", miktar: 3, birim: "Adet", birimFiyat: 100, paraBirimi: "TRY" }] };
  for (const k of KOLI) await c.query("insert into lst_kayit (tablo, id, veri) values ('koliler', $1, $2::jsonb)", [k.id, JSON.stringify(k)]);
  await c.query("insert into lst_kayit (tablo, id, veri) values ('teklifler', $1, $2::jsonb)", [TEKLIF.id, JSON.stringify(TEKLIF)]);
  // Stok listesinde ikinci ürün (Hammadde) — uygulamanın yazma işleviyle, Yönetici yetkisiyle.
  const u4 = await oturum(EP.yon, "select public.korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "u-k1e-4", ad: "K1E Ürün 4",
    kategori: "Hammadde", birim: "Adet", olcu_tipi: "Tek", alis_fiyati: 44.44, alis_para_birimi: "TRY", satis_fiyati: 55.55, satis_para_birimi: "TRY", kdv_orani: 20 } }])]);
  not(`fikstür: 3 koli, 1 teklif, Ürün 4 ${u4.ok ? "ok" : `HATA ${u4.kod} ${kisa(u4.ileti, 80)}`}`);
  const koliDb = () => deger("select string_agg(veri->>'kod' || ':' || case when iptal then 'iptal' else 'var' end, ',' order by id) from lst_kayit where tablo = 'koliler' and id like 'kk-r-%'");
  const teklifDb = () => deger("select string_agg(id || '=' || (veri->>'teklifNo'), ',' order by id) from lst_kayit where tablo = 'teklifler' and not iptal");
  const urunDb = () => deger("select string_agg(id || ':' || kategori, ',' order by id) from urunler where id in ('u-k1e-3', 'u-k1e-4')");
  // Geçici ret tetikleyicisi: argümanlar (mantıksal tablo | '', kayıt kimliği | '', işlem | ''). İç içe IF: plpgsql AND kısa devre etmez.
  await c.query(`create or replace function public.k1e_olcum_ret() returns trigger language plpgsql as $f$
    declare gec record; begin
      if TG_OP = 'DELETE' then gec := old; else gec := new; end if;
      if TG_ARGV[2] <> '' and TG_OP <> TG_ARGV[2] then return gec; end if;
      if TG_ARGV[0] <> '' then if gec.tablo is distinct from TG_ARGV[0] then return gec; end if; end if;
      if TG_ARGV[1] <> '' then if gec.id is distinct from TG_ARGV[1] then return gec; end if; end if;
      raise exception 'Ölçüm reddi (k1e, geçici tetikleyici)' using errcode = 'KR990'; end $f$`);
  const retAc = async (hedef, tablo, id, islem) => c.query(`create trigger k1e_olcum_ret before insert or update or delete on public.${hedef} for each row `
    + `execute function public.k1e_olcum_ret('${tablo}', '${id}', '${islem}')`);
  const retKapat = async (hedef) => c.query(`drop trigger if exists k1e_olcum_ret on public.${hedef}`);

  // oturumBirKez (b1 ile aynı): oturum tohumu yalnız ilk yüklemede — yoksa çıkış sonrası yeniden yükleme Yönetici'yi geri yazar (ilk koşuda
  // "depo" girişi hiç olmadı, iki oturum da Yönetici göründü).
  const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html", oturumBirKez: true, mudahale: async (s) => { await s.addInitScript(KALICI); } });
  const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  let etiket = "Yönetici";
  izle(s, () => etiket);
  await bekle(s, 3000);
  const toast = () => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
  const ileti = async (kalip, sn = 10) => { for (let i = 0; i < sn * 2; i++) { const t = await toast(); if (kalip.test(t)) return t; await bekle(s, 500); } return `(beklenen ileti yok) ${await toast()}`; };
  const incelemeDepo = () => s.evaluate(() => localStorage.getItem("bekleyen:inceleme") || "").catch(() => "");
  // Yazma isteği gövdelerinde reddedilen kimlikler var mı (i0'dan sonrası; GET dışı, /rest/v1/).
  const tasiyan = (i0, ids) => istekler.slice(i0).filter((r) => /^(rpc\/|koliler|teklifler|urunler)/.test(r.yol) && ids.some((id) => r.govde.includes(`"${id}"`)))
    .map((r) => `${r.etiket} ${r.yol}:${r.kod}`);
  const yazmalar = (i0) => istekler.slice(i0).filter((r) => /^(rpc\/lst_yaz|rpc\/korumali_yaz|urunler)/.test(r.yol)).map((r) => `${r.etiket} ${r.yol}:${r.kod}`);

  const koliSil = async (kod) => {
    await O.modulAc(s, "Paketleme"); await bekle(s, 1200);
    const sil = s.locator(`xpath=//span[normalize-space(.)='${kod}']/ancestor::div[.//button[@data-sil-onay]][1]//button[@data-sil-onay]`).first();
    if (!(await sil.count())) { not(`koli ${kod}: Sil düğmesi bulunamadı`); return false; }
    await sil.click(); await bekle(s, 300);
    await s.locator("[data-sil-onayla]").first().click();
    return true;
  };
  const koliGorunur = async (kod) => { await O.modulAc(s, "Paketleme"); await bekle(s, 1200); return s.locator(`xpath=//span[normalize-space(.)='${kod}']`).count(); };
  const teklifKopyala = async (no) => {
    await O.modulAc(s, "Sipariş"); await bekle(s, 1000);
    await s.locator('[data-ust-sekme="teklif"]').first().click().catch(() => {}); await bekle(s, 900);
    if (!(await s.locator(`[data-teklif-kart="${no}"]`).count())) { await s.locator("button").filter({ hasText: no }).first().click().catch(() => {}); await bekle(s, 900); }
    const d = s.locator(`[data-teklif-kart="${no}"]`).locator("xpath=following-sibling::div//button[@data-teklif-kopyala]").first();
    if (!(await d.count())) { not(`teklif ${no}: Kopyala düğmesi bulunamadı`); return false; }
    await d.click(); return true;
  };
  const teklifMetni = async () => { await O.modulAc(s, "Sipariş"); await bekle(s, 1000); await s.locator('[data-ust-sekme="teklif"]').first().click().catch(() => {}); await bekle(s, 1200);
    return s.evaluate(() => document.body.innerText); };
  const kategoriSec = async (urunAd, yeni) => {
    await O.modulAc(s, "Stok"); await bekle(s, 1200);
    const acik = await s.locator('[data-urun-serit-ad]:visible').filter({ hasText: urunAd }).count();
    if (!acik) { await s.locator(`text=${urunAd}`).first().click().catch(() => {}); await bekle(s, 900); }
    const sec = s.locator('[data-urun-serit-ad]:visible').filter({ hasText: urunAd }).locator("xpath=following-sibling::div//select").first();
    if (!(await sec.count())) { not(`${urunAd}: kategori seçimi bulunamadı`); return false; }
    await sec.selectOption(yeni); return true;
  };
  const RET = /SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti/;

  // ── R1 KOLİ
  let i0 = istekler.length;
  await retAc("lst_kayit", "koliler", "kk-r-1", "");
  let t;
  try { await koliSil("K-R-001"); t = await ileti(RET); } finally { await retKapat("lst_kayit"); }
  const db1 = await koliDb();
  olc("RET-AYRIMI R1a koli K-R-001 silmesi — ret", "ret iletisi; DB K-R-001 var", `${kisa(t, 140)} · DB ${db1}`, RET.test(t) && /K-R-001:var/.test(db1));
  await goruntu(s, "ret-ayrimi-r1-ret");
  const i1 = istekler.length;
  await koliSil("K-R-002"); t = await ileti(/Koli silindi: K-R-002/);
  const db1b = await koliDb();
  olc("RET-AYRIMI R1b koli K-R-002 silmesi — kabul, reddedilen A gitmedi", "başarı; DB yalnız K-R-002 iptal (K-R-001 var); kabul isteğinde kk-r-1 yok",
    `${kisa(t, 120)} · DB ${db1b} · kk-r-1 taşıyan istek [${tasiyan(i1, ["kk-r-1"]).join(", ") || "yok"}]`,
    /Koli silindi: K-R-002/.test(t) && db1b === "K-R-001:var,K-R-002:iptal,K-R-003:var" && !tasiyan(i1, ["kk-r-1"]).length);
  const inc1 = await incelemeDepo();
  olc("RET-AYRIMI R1c inceleme kaydı + ekran", "kk-r-1 incelemede (liste: sil); K-R-001 ekranda yok (kullanıcının değişikliği)",
    `inceleme ${kisa(inc1, 200)} · K-R-001 ekranda ${await koliGorunur("K-R-001")}`, /"kk-r-1"/.test(inc1) && /"sil":true/.test(inc1) && (await koliGorunur("K-R-001")) === 0);
  await goruntu(s, "ret-ayrimi-r1-kabul");

  // ── R2 TEKLİF KOPYALAMA (yalnız yeni kayıt eklemesi reddedilir)
  const i2 = istekler.length;
  await retAc("lst_kayit", "teklifler", "", "INSERT");
  try { await teklifKopyala("TKL-R-1"); t = await ileti(RET); } finally { await retKapat("lst_kayit"); }
  // Reddedilen kopyanın kimliği: ret alan lst_yaz gövdesinden.
  const retIstek = istekler.slice(i2).find((r) => r.yol.startsWith("rpc/lst_yaz") && (r.kod || 0) >= 400 && r.govde.includes('"teklifler"'));
  let retId = null, retNo = null;
  try { const g = JSON.parse(retIstek.govde).p; retId = g.kayitlar[0].id; retNo = g.kayitlar[0].veri.teklifNo; } catch (x) { /* */ }
  const db2 = await teklifDb();
  olc("RET-AYRIMI R2a teklif kopyası — ret", "ret iletisi; DB yalnız tkl-r-1 (+ önceki fazdan kalan yok)", `${kisa(t, 140)} · reddedilen ${retId}=${retNo} · DB ${db2}`,
    RET.test(t) && !!retId && db2 === "tkl-r-1=TKL-R-1");
  const i2b = istekler.length;
  await teklifKopyala("TKL-R-1"); t = await ileti(/olarak kopyalandı/);
  const db2b = await teklifDb();
  const kabulIstek = istekler.slice(i2b).filter((r) => r.yol.startsWith("rpc/lst_yaz") && r.govde.includes('"teklifler"'));
  let kabulSayi = -1; try { kabulSayi = kabulIstek.reduce((n, r) => n + JSON.parse(r.govde).p.kayitlar.length, 0); } catch (x) { /* */ }
  olc("RET-AYRIMI R2b ikinci kopya — kabul, reddedilen kopya gitmedi", "başarı; DB asıl + TEK kopya (reddedilen kimlik yok); kabul isteği tek kayıt",
    `${kisa(t, 120)} · DB ${db2b} · kabul isteğindeki kayıt ${kabulSayi} · ${retId} taşıyan [${tasiyan(i2b, [retId || "-"]).join(", ") || "yok"}]`,
    /olarak kopyalandı/.test(t) && db2b.split(",").length === 2 && !db2b.includes(String(retId)) && kabulSayi === 1 && !tasiyan(i2b, [retId || "-"]).length);
  await goruntu(s, "ret-ayrimi-r2");

  // ── R3 KATEGORİ (satır tablosu)
  const i3 = istekler.length;
  await retAc("urunler", "", "u-k1e-3", "");
  try { await kategoriSec("K1E Ürün 3", "Yarı Mamul"); t = await ileti(RET); } finally { await retKapat("urunler"); }
  olc("RET-AYRIMI R3a Ürün 3 kategori — ret", "ret iletisi; DB u3 Hammadde", `${kisa(t, 140)} · DB ${await urunDb()}`, RET.test(t) && /u-k1e-3:Hammadde/.test(await urunDb()));
  const i3b = istekler.length;
  await kategoriSec("K1E Ürün 4", "Hizmet"); t = await ileti(/Kategori güncellendi/);
  const db3 = await urunDb();
  olc("RET-AYRIMI R3b Ürün 4 kategori — kabul, Ürün 3 gitmedi", "başarı; DB u3 Hammadde, u4 Hizmet; kabul isteğinde u-k1e-3 yok",
    `${kisa(t, 120)} · DB ${db3} · u-k1e-3 taşıyan [${tasiyan(i3b, ["u-k1e-3"]).join(", ") || "yok"}] · yazmalar [${yazmalar(i3).join(", ")}]`,
    /Kategori güncellendi/.test(t) && db3 === "u-k1e-3:Hammadde,u-k1e-4:Hizmet" && !tasiyan(i3b, ["u-k1e-3"]).length);
  await goruntu(s, "ret-ayrimi-r3");
  const RED_IDLER = ["kk-r-1", retId || "-", "u-k1e-3"];

  // ── R4 SAYFA YENİLEME
  const i4 = istekler.length;
  // Yenileme kalıbı k1-ekran-b1 ile aynı (düzenekte kök bazen boş kalır → elle bağlanır; oturum düşerse yeniden giriş).
  await s.reload(); await bekle(s, 2500);
  await s.evaluate(() => { const k = document.getElementById("kok"); if (window.__App && k && !k.childElementCount) window.__ReactDOMClient.createRoot(k).render(window.__React.createElement(window.__App)); }).catch(() => {});
  await bekle(s, 3000);
  if (await s.locator('input[type="password"]:visible').count()) { await X.girisYap(s, "Yönetici"); await bekle(s, 3000); not("yenileme: oturum yeniden açıldı"); }
  for (let k = 0; k < 30 && !(await s.locator('[data-nav="Sipariş"]').count()); k++) await bekle(s, 500);
  await bekle(s, 3000);
  const inc4 = await incelemeDepo();
  const tm = await teklifMetni();
  olc("RET-AYRIMI R4a yenileme sonrası", "inceleme kaydı duruyor (3 kayıt); K-R-001 ekranda yok; reddedilen kopya ekranda (yerel hâl); 8 sn içinde reddedilen kimliği taşıyan istek yok",
    `inceleme ${kisa(inc4, 220)} · K-R-001 ekranda ${await koliGorunur("K-R-001")} · ${retNo} ekranda ${tm.includes(String(retNo))} · taşıyan [${tasiyan(i4, RED_IDLER).join(", ") || "yok"}]`,
    RED_IDLER.every((id) => inc4.includes(`"${id}"`)) && (await koliGorunur("K-R-001")) === 0 && tm.includes(String(retNo)) && !tasiyan(i4, RED_IDLER).length);
  await goruntu(s, "ret-ayrimi-r4-yenileme");
  const i4b = istekler.length;
  await koliSil("K-R-003"); const tk = await ileti(/Koli silindi: K-R-003/);
  await kategoriSec("K1E Ürün 4", "Yarı Mamul"); const tu = await ileti(/Kategori güncellendi/);
  await bekle(s, 2000);
  const db4 = [await koliDb(), await teklifDb(), await urunDb()].join(" · ");
  olc("RET-AYRIMI R4b yenileme sonrası kabul edilen yazmalar", "ikisi de başarı; reddedilenler gönderilmedi; DB K-R-001 var, u3 Hammadde, teklif 2 kayıt",
    `${kisa(tk, 60)} / ${kisa(tu, 60)} · DB ${db4} · taşıyan [${tasiyan(i4b, RED_IDLER).join(", ") || "yok"}] · yazmalar [${yazmalar(i4b).join(", ")}]`,
    /Koli silindi/.test(tk) && /Kategori güncellendi/.test(tu) && /K-R-001:var/.test(db4) && /K-R-003:iptal/.test(db4) && /u-k1e-3:Hammadde,u-k1e-4:Yarı Mamul/.test(db4)
      && (await teklifDb()).split(",").length === 2 && !tasiyan(i4b, RED_IDLER).length);

  const dok0 = async (ad) => not(`${ad} anahtarlar: ${(await s.evaluate(() => [...Object.keys(localStorage).filter((k) => /park|inceleme|sahip|bekleyen/.test(k)).map((k) => `ls ${k}(${(localStorage.getItem(k) || "").length})`),
    ...Object.keys(window.__depo || {}).filter((k) => /park|inceleme|sahip|bekleyen/.test(k)).map((k) => `depo ${k}(${String(window.__depo[k]).length})`)]).catch(() => [])).join(", ")}`);
  await dok0("R5 öncesi");
  // ── R5 KULLANICI DEĞİŞİMİ
  const i5 = istekler.length;
  etiket = "depo"; not(`oturum: ${await cikisGiris(s, "depo")}`);
  await bekle(s, 6000);
  const inc5 = await incelemeDepo();
  await dok0("R5a");
  const db5 = [await koliDb(), await teklifDb(), await urunDb()].join(" · ");
  olc("RET-AYRIMI R5a depo oturumu", "inceleme YOK (parkta); reddedilenleri taşıyan istek yok; DB aynı",
    `inceleme '${kisa(inc5, 120)}' · taşıyan [${tasiyan(i5, RED_IDLER).join(", ") || "yok"}] · DB ${db5}`,
    !RED_IDLER.some((id) => inc5.includes(`"${id}"`)) && !tasiyan(i5, RED_IDLER).length && db5 === db4);
  const i5b = istekler.length;
  etiket = "Yönetici"; not(`oturum: ${await cikisGiris(s, "Yönetici")}`);
  await bekle(s, 8000);
  const inc5b = await incelemeDepo();
  // Teşhis dökümü: park / inceleme / sahip anahtarları (değerler kısaltılmış; kişisel bilgi yok — fikstür).
  const dok = async (ad) => not(`${ad} anahtarlar: ${(await s.evaluate(() => [...Object.keys(localStorage).filter((k) => /park|inceleme|sahip|bekleyen/.test(k)).map((k) => `ls ${k}(${(localStorage.getItem(k) || "").length})`),
    ...Object.keys(window.__depo || {}).filter((k) => /park|inceleme|sahip|bekleyen/.test(k)).map((k) => `depo ${k}(${String(window.__depo[k]).length})`)]).catch(() => [])).join(", ")}`);
  await dok("R5b");
  const db5b = [await koliDb(), await teklifDb(), await urunDb()].join(" · ");
  const k5b = await koliGorunur("K-R-001");
  olc("RET-AYRIMI R5b Yönetici döndü — gönderim", "reddedilenleri taşıyan istek yok (8 sn); DB aynı",
    `taşıyan [${tasiyan(i5b, RED_IDLER).join(", ") || "yok"}] · DB ${db5b}`, !tasiyan(i5b, RED_IDLER).length && db5b === db4);
  // Aynı yüklemede geri konma: girişte mali sahiplik kararı görme özeti okunmadan verilirse demet `~CASU` adıyla yeniden parklanır (049, 7b-1/K22
  // temkinli yönü — K-249-6 dışı). Gözlem olarak ölçülür; sonuç R5c'de (yenileme).
  olc("RET-AYRIMI R5b' aynı yüklemede inceleme geri konma (gözlem)", "inceleme geri (3 kayıt), K-R-001 ekranda yok — ya da ~CASU yeniden park (yenilemede geri: R5c)",
    `inceleme ${kisa(inc5b, 120) || "boş"} · K-R-001 ekranda ${k5b}`, RED_IDLER.every((id) => inc5b.includes(`"${id}"`)) && k5b === 0);
  await goruntu(s, "ret-ayrimi-r5");
  // R5c: girişte genel park geri konur, ama mali sahiplik kararı görme özeti okunmadan verilirse demet `<kullanıcı>~CASU` adıyla yeniden
  // park edilir (049 `maliParkSahibi`, 7b-1 / K22 temkinli yönü; K-249-6 değişikliği değil). Aynı kullanıcı sayfayı yenileyince (görme artık
  // biliniyor) geri gelmeli; yine gönderim olmamalı.
  const i5c = istekler.length;
  await s.reload(); await bekle(s, 2500);
  await s.evaluate(() => { const k = document.getElementById("kok"); if (window.__App && k && !k.childElementCount) window.__ReactDOMClient.createRoot(k).render(window.__React.createElement(window.__App)); }).catch(() => {});
  await bekle(s, 3000);
  for (let k = 0, g = 0; k < 40 && !(await s.locator('[data-nav="Sipariş"]').count()); k++) {
    if (!g && (await s.locator('input[type="password"]:visible').count())) { g = 1; await X.girisYap(s, "Yönetici"); not("R5c: giriş ekranı geldi — Yönetici yeniden giriş yaptı"); }
    await bekle(s, 500);
  }
  await bekle(s, 8000);
  await dok("R5c");
  await goruntu(s, "ret-ayrimi-r5c-acilis");
  not(`R5c ekran: ${kisa(await s.evaluate(() => document.body.innerText).catch(() => ""), 300)}`);
  const inc5c = await incelemeDepo();
  const db5c = [await koliDb(), await teklifDb(), await urunDb()].join(" · ");
  const tm5 = await teklifMetni();
  olc("RET-AYRIMI R5c Yönetici aynı sekmede yeniler", "inceleme geri (3 kayıt); K-R-001 ekranda yok; reddedilen kopya ekranda; gönderim yok; DB aynı",
    `inceleme ${kisa(inc5c, 200)} · K-R-001 ekranda ${await koliGorunur("K-R-001")} · ${retNo} ekranda ${tm5.includes(String(retNo))} · taşıyan [${tasiyan(i5c, RED_IDLER).join(", ") || "yok"}] · DB ${db5c}`,
    RED_IDLER.every((id) => inc5c.includes(`"${id}"`)) && (await koliGorunur("K-R-001")) === 0 && tm5.includes(String(retNo)) && !tasiyan(i5c, RED_IDLER).length && db5c === db4);
  await goruntu(s, "ret-ayrimi-r5c");
  const kalan = await deger("select count(*) from pg_trigger where tgname = 'k1e_olcum_ret'");
  olc("RET-AYRIMI temizlik — geçici ret tetikleyicisi", "0 (kaldırıldı)", String(kalan), String(kalan) === "0");
  await c.query("drop function if exists public.k1e_olcum_ret()");
  await e.tarayici.close().catch(() => {});
}
module.exports = { retAyrimi };
