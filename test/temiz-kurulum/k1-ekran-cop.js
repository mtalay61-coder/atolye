// K-1 EKRAN ÖLÇÜMÜ — ÇÖP KUTUSU fazı (19 Aralık 2026; M14 3. tur, istemci 1.744.967; 4. tur 1.744.968). Gerçek-pg-köprü + Chromium. YALNIZ YEREL.
// Kullanıcı (19 Aralık, M14 3. tur): "Yeni çöp silme ve durum etiketlerini son istemciyle kısa tarayıcı testinde doğrula." ve "M14
// kaldırılınca istemcinin eski güvensiz DELETE yoluna dönmesi yerine güvenli biçimde durmasını sağla veya zorunlu istemci geri dönüş
// sırasını belgeleyip sına." Ölçülenler (Yönetici, Tanımlar › Çöp Kutusu ve Paketleme):
//   CE1 30 günü dolmuş çöp kaydı → "Kalıcı olarak sil": istek `rpc/cop_sil`, `DELETE cop` YOK; sunucuda satır gitti; kart gitti.
//   CE2 istemcinin 30 gün saydığı ama SUNUCU kaydının yeni olduğu çöp kaydı (veri.silinmeTarihi eski, cop.olusturma şimdi) → düğme görünür,
//       sunucu CS001 ile reddeder: satır sunucuda DURUR; kart / şerit "Çöp kaydı reddedildi" — tamamlanmış silme gibi görünmez.
//   CE3 koli silme, kaynak yazması (lst_yaz) GECİKTİRİLMİŞ: çöp kartı "Silme bekliyor"; yazma bitince etiket kalkar, çöp kaydı sunucuda.
//   CE4 koli silme, kaynak yazması sunucuda REDDEDİLİR (geçici KR990 tetiği): kart "Silme reddedildi"; koli sunucuda duruyor; çöp kaydı
//       yayınlanmadı (yalnız niyet).
//   CE5 M14 geri alma dosyası, bekleyen niyet varken çalıştırılır → DURUR (hiçbir şey değişmez). Ölçüm niyeti bakım bağlantısıyla
//       temizlenip geri alma yeniden çalıştırılır (yalnız bu ölçüm için).
//   CE6 M14 GERİ ALINMIŞ sunucu + 967 (yeni sayfa oturumu): Kalıcı sil → `rpc/cop_sil` 404; `DELETE cop` GİTMEZ; satır durur; ret iletisi.
//       Koli silme → `rpc/cop_yaz` 404; `POST cop` GİTMEZ. 968 (M14 4. tur — kullanıcı: "M14 kaldırıldığında çöp niyeti başarısızsa istemci
//       kaynak silmesini göndermesin"): koli iptali (`lst_yaz`) de GİTMEZ, koli sunucuda durur (967'de gidiyordu — kaynak çöp kaydısız silindi).
// Tarayıcı dışına istek çıkmaz (köprü /rest|auth/v1'i yerel veritabanına yanıtlar).
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
async function copEkran(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, girisYap } = X;
  const GUN = 864e5;
  const eski = new Date(Date.now() - 40 * GUN).toISOString();
  const copKayit = (id, baslik, kaynak) => ({ id, tur: "koli", baslik, ozet: "", veri: { id: kaynak, kod: baslik }, ustKayit: null, yanEtkiliMi: false,
    geriAlinabilirMi: false, silinmeTarihi: eski, kullaniciAd: "Yönetici", kullaniciId: "u-yon" });
  // Bakım bağlantısı (fikstür): yayınlanmış çöp kayıtları doğrudan tabloya. CE1/CE6: sunucu kaydı 40 gün önce; CE2: sunucu kaydı şimdi.
  for (const [id, baslik, olus] of [["cop-ce-1", "CE ESKI 1", eski], ["cop-ce-2", "CE YENI 2", null], ["cop-ce-6", "CE ESKI 6", eski]]) {
    await c.query("insert into cop (id, tur, baslik, veri, silen, olusturma) values ($1, 'koli', $2, $3::jsonb, 'Yönetici', coalesce($4::timestamptz, now()))",
      [id, baslik, JSON.stringify(copKayit(id, baslik, `kk-yok-${id}`)), olus]);
  }
  const KOLI = ["3", "4", "6"].map((n) => ({ id: `kk-ce-${n}`, kod: `K-CE-00${n}`, durum: "Hazır", siparisId: null, cariId: null,
    kalemler: [{ urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", adet: 1 }] }));
  for (const k of KOLI) await c.query("insert into lst_kayit (tablo, id, veri) values ('koliler', $1, $2::jsonb)", [k.id, JSON.stringify(k)]);
  await c.query(`create or replace function public.k1e_ce_ret() returns trigger language plpgsql as $f$
    begin if new.id = 'kk-ce-4' and new.iptal and not old.iptal then raise exception 'Ölçüm reddi (k1e-ce, geçici tetikleyici)' using errcode = 'KR990'; end if;
    return new; end $f$`);
  await c.query("create trigger k1e_ce_ret before update on lst_kayit for each row execute function public.k1e_ce_ret()");
  const copDb = (id) => deger("select count(*)::int from cop where id = $1", [id]);
  const koliDb = (id) => deger("select case when iptal then 'iptal' else 'var' end from lst_kayit where tablo = 'koliler' and id = $1", [id]);
  const copKaynak = (kaynak) => deger("select count(*)::int from cop where (veri->'veri')->>'id' = $1", [kaynak]);
  const niyetKaynak = (kaynak) => deger("select count(*)::int from cop_niyet where kaynak_id = $1 and yayin is null", [kaynak]).catch((x) => `okunamadı (${kisa(x.message, 40)})`);

  // Kaynak yazmasını geciktiren müdahale (CE3): yalnız kk-ce-3 iptalini taşıyan lst_yaz isteği 6 sn bekletilir, sonra köprüye geçer.
  let geciktir = false;
  const ac = async (etiket) => {
    const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html", mudahale: async (s) => {
      await s.addInitScript(KALICI);
      await s.route(/\/rest\/v1\/rpc\/lst_yaz/, async (r) => {
        if (geciktir && String(r.request().postData() || "").includes("kk-ce-3")) await new Promise((z) => setTimeout(z, 6000));
        return r.fallback();
      });
    } });
    const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    izle(s, () => etiket);
    await bekle(s, 3000);
    return e;
  };
  // Sayfa yenileme: düzenek kökü boş kalabilir ve giriş ekranı gelebilir (k1-ekran-park-firma `yuklenmeyiBekle` ile aynı kalıp).
  const yenile = async (s) => {
    await s.reload();
    for (let k = 0, g = 0; k < 50; k++) {
      await s.evaluate(() => { const r = document.getElementById("kok"); if (window.__App && r && !r.childElementCount) window.__ReactDOMClient.createRoot(r).render(window.__React.createElement(window.__App)); }).catch(() => {});
      if (await s.locator("[data-nav]").count()) break;
      if (!g && (await s.locator('input[type="password"]:visible').count())) { g = 1; await girisYap(s, "Yönetici"); }
      await bekle(s, 600);
    }
    await bekle(s, 4000);
  };
  const toast = (s) => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
  const copAc = async (s) => {
    await s.locator('button[title="Tanımlar / Ayarlar"]').first().click(); await bekle(s, 1500);
    await s.locator('[data-tanim-sekme="cop"]').first().click(); await bekle(s, 1500);
  };
  const kart = (s, metin) => s.evaluate((m) => {
    const k = [...document.querySelectorAll("[data-cop-kart]")].find((x) => (x.getAttribute("data-cop-kart") || "").includes(m));
    if (!k) return { var: false };
    const d = k.querySelector("[data-cop-durum]");
    return { var: true, durum: d ? d.getAttribute("data-cop-durum") : null, ileti: d ? d.innerText.replace(/\s+/g, " ").trim() : "",
      silDugmesi: !!k.querySelector("[data-sil-onay]"), kilitli: !!k.querySelector("[data-cop-sil-kilitli]") };
  }, metin).catch((x) => ({ hata: String(x) }));
  const kd = (k) => (k.var ? `kart var · durum ${k.durum || "yok"}${k.ileti ? ` («${kisa(k.ileti, 70)}»)` : ""} · sil düğmesi ${k.silDugmesi ? "var" : k.kilitli ? "kilitli" : "yok"}` : "kart yok");
  const kaliciSil = async (s, metin) => {
    const d = s.locator(`[data-cop-kart*="${metin}"] [data-sil-onay]`).first();
    if (!(await d.count())) return false;
    await d.click(); await bekle(s, 300);
    await s.locator("[data-sil-onayla]").first().click();
    return true;
  };
  const koliSil = async (s, kod) => {
    await O.modulAc(s, "Paketleme"); await bekle(s, 1200);
    const sil = s.locator(`xpath=//span[normalize-space(.)='${kod}']/ancestor::div[.//button[@data-sil-onay]][1]//button[@data-sil-onay]`).first();
    if (!(await sil.count())) return false;
    await sil.click(); await bekle(s, 300);
    await s.locator("[data-sil-onayla]").first().click();
    return true;
  };
  const yollar = (i0, re) => istekler.slice(i0).filter((r) => !re || re.test(r.yol)).map((r) => `${r.etiket}:${r.q.method()} ${r.yol.replace(/\?.*$/, "")}${r.kod ? ` ${r.kod}` : ""}`);
  const copIstekleri = (i0) => yollar(i0, /^(cop\b|rpc\/cop_|rpc\/lst_yaz)/);
  const eskiYol = (i0) => istekler.slice(i0).filter((r) => /^cop\b/.test(r.yol)).length;   // doğrudan tabloya (POST / DELETE / PATCH cop)

  let e = await ac("967+M14");
  let s = e.sayfa;
  await copAc(s);
  not(`başlangıç: CE ESKI 1 → ${kd(await kart(s, "CE ESKI 1"))} · CE YENI 2 → ${kd(await kart(s, "CE YENI 2"))}`);

  // CE1
  { const i0 = istekler.length; const tik = await kaliciSil(s, "CE ESKI 1"); await bekle(s, 4000);
    const k = await kart(s, "CE ESKI 1"); const n = await copDb("cop-ce-1");
    olc("CE1 kalıcı silme (30 gün dolmuş, Yönetici)", "rpc/cop_sil; doğrudan cop isteği 0; sunucuda satır yok; kart yok",
      `tık ${tik} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)} · sunucu ${n} · ${kd(k)}`,
      tik && copIstekleri(i0).some((x) => /rpc\/cop_sil 200/.test(x)) && eskiYol(i0) === 0 && n === 0 && !k.var);
    await goruntu(s, "ce1-sonra"); }
  // CE2
  { const once = await kart(s, "CE YENI 2");
    const i0 = istekler.length; const tik = await kaliciSil(s, "CE YENI 2"); await bekle(s, 4000);
    const t = await toast(s); const k = await kart(s, "CE YENI 2"); const n = await copDb("cop-ce-2");
    const yerelOzet = () => s.evaluate(() => { const d = window.__depo || {}; let ids = "-"; try { ids = (JSON.parse(d["cop:data"] || "[]") || []).map((x) => x.id).join(","); } catch (x) { ids = "bozuk"; }
      return `yerel cop:data [${ids}] · inceleme ${(localStorage.getItem("bekleyen:inceleme") || "").slice(0, 120)} · yazma ${Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).join(",")}`; }).catch((x) => String(x));
    not(`CE2 yenileme öncesi: ${await yerelOzet()}`);
    await yenile(s); await copAc(s); const k2 = await kart(s, "CE YENI 2");
    not(`CE2 yenileme sonrası: ${await yerelOzet()} · kartlar [${await s.evaluate(() => [...document.querySelectorAll("[data-cop-kart]")].map((x) => x.getAttribute("data-cop-kart")).join(", ")).catch(() => "?")}] · sekme ${await s.locator('[data-tanim-sekme="cop"]').count()}`);
    olc("CE2 sunucu CS001 (sunucu kaydı yeni; istemci 30 gün sayıyor)", "rpc/cop_sil reddi; doğrudan cop 0; sunucuda satır DURUR; şerit «SUNUCUDA SİLİNMEDİ»; kart hemen ve yenilemeden sonra «reddedildi» (tamamlanmış silme gibi görünmez)",
      `önce ${kd(once)} · tık ${tik} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)} · sunucu ${n} · şerit «${kisa(t, 120)}» · hemen ${kd(k)} · yenileme sonrası ${kd(k2)}`,
      tik && eskiYol(i0) === 0 && n === 1 && k.durum === "reddedildi" && k2.durum === "reddedildi" && /SUNUCUDA SİLİNMEDİ/.test(t));
    await goruntu(s, "ce2-yenileme"); }
  // CE3
  { geciktir = true;
    const i0 = istekler.length; const tik = await koliSil(s, "K-CE-003"); await bekle(s, 1500);
    await copAc(s); const kSirada = await kart(s, "K-CE-003"); const nSirada = await copKaynak("kk-ce-3");
    await goruntu(s, "ce3-bekliyor");
    await bekle(s, 9000); geciktir = false;
    const kSonra = await kart(s, "K-CE-003"); const n = await copKaynak("kk-ce-3"); const koli = await koliDb("kk-ce-3");
    olc("CE3 koli silme, kaynak yazması gecikmeli", "yazma sürerken kart «bekliyor» ve sunucuda çöp yok; sonra etiket kalkar, çöp sunucuda, koli iptal; doğrudan cop 0",
      `tık ${tik} · sırada ${kd(kSirada)} / sunucu çöp ${nSirada} · sonra ${kd(kSonra)} / sunucu çöp ${n} · koli ${koli} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)}`,
      tik && kSirada.durum === "bekliyor" && nSirada === 0 && kSonra.var && !kSonra.durum && n === 1 && koli === "iptal" && eskiYol(i0) === 0); }
  // CE4
  { const i0 = istekler.length; const tik = await koliSil(s, "K-CE-004"); await bekle(s, 5000);
    const t = await toast(s); await copAc(s); const k = await kart(s, "K-CE-004");
    const n = await copKaynak("kk-ce-4"); const niy = await niyetKaynak("kk-ce-4"); const koli = await koliDb("kk-ce-4");
    olc("CE4 koli silme, kaynak yazması sunucuda reddedildi (KR990)", "kart «silme-reddedildi»; koli duruyor; çöp yayınlanmadı (niyet var); doğrudan cop 0",
      `tık ${tik} · şerit «${kisa(t, 110)}» · ${kd(k)} · koli ${koli} · sunucu çöp ${n} · niyet ${niy} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)}`,
      tik && k.durum === "silme-reddedildi" && koli === "var" && n === 0 && niy === 1 && eskiYol(i0) === 0);
    await goruntu(s, "ce4-silme-reddedildi"); }
  await e.tarayici.close().catch(() => {}); if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});

  // CE5: geri alma, bekleyen niyetle.
  const GERI = path.join(__dirname, "../../stok-v2/model2/M14-cop-yazma-geri-al.sql");
  const geriAl = () => { try { execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f", GERI], { stdio: ["ignore", "pipe", "pipe"] }); return "tamam"; }
    catch (x) { return `DURDU: ${kisa(String(x.stderr || x.message).replace(/\s+/g, " ").replace(/psql:\S*\//g, "psql:"), 160)}`; } };
  { const niy = await deger("select count(*)::int from cop_niyet"); const r1 = geriAl();
    const hala = await deger("select count(*)::int from pg_proc where proname in ('cop_yaz', 'cop_sil')");
    await c.query("delete from cop_niyet");   // yalnız ölçüm: bekleyen niyet bakım bağlantısıyla temizlenir
    const r2 = geriAl(); const sonra = await deger("select count(*)::int from pg_proc where proname in ('cop_yaz', 'cop_sil')");
    const acl = await deger("select coalesce(array_to_string(relacl, ' '), '') from pg_class where oid = 'public.cop'::regclass");
    olc("CE5 M14 geri alma (bekleyen niyetle → dur; temizlenince → tamam)", "1. çalıştırma DURUR, işlevler kalır; 2. tamam, işlevler gitti; cop'ta authenticated/anon hakkı yok",
      `niyet ${niy} · 1. ${r1} · işlev ${hala} · 2. ${r2} · işlev ${sonra} · cop ACL ${/authenticated=|anon=/.test(acl) ? "İSTEMCİ HAKKI VAR" : "istemci hakkı yok"}`,
      niy > 0 && /^DURDU/.test(r1) && hala === 2 && r2 === "tamam" && sonra === 0 && !/authenticated=|anon=/.test(acl)); }

  // CE6: M14'süz sunucu + 968 (yeni sayfa oturumu: işlev bilgisi sıfırdan).
  e = await ac("968-M14yok"); s = e.sayfa;
  await copAc(s);
  { const i0 = istekler.length; const tik = await kaliciSil(s, "CE ESKI 6"); await bekle(s, 4000);
    const t = await toast(s); const k = await kart(s, "CE ESKI 6"); const n = await copDb("cop-ce-6");
    olc("CE6a M14 yok: kalıcı silme", "rpc/cop_sil 404; DELETE cop GİTMEZ; sunucuda satır durur; şerit «işlevi yok»; kart «reddedildi»",
      `tık ${tik} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)} · sunucu ${n} · şerit «${kisa(t, 140)}» · ${kd(k)}`,
      tik && copIstekleri(i0).some((x) => /rpc\/cop_sil 404/.test(x)) && eskiYol(i0) === 0 && n === 1 && k.durum === "reddedildi" && /işlevi yok/.test(t));
    await goruntu(s, "ce6a"); }
  { const i0 = istekler.length; const tik = await koliSil(s, "K-CE-006"); await bekle(s, 5000);
    const t = await toast(s); const koli = await koliDb("kk-ce-6"); const n = await copKaynak("kk-ce-6");
    const lst = copIstekleri(i0).filter((x) => /rpc\/lst_yaz/.test(x)).length;
    olc("CE6b M14 yok: koli silme (968)", "rpc/cop_yaz 404; POST cop GİTMEZ; lst_yaz (koli iptali) GİTMEZ; sunucuda çöp kaydı yok; koli sunucuda DURUR",
      `tık ${tik} · istekler [${copIstekleri(i0).join(", ")}] · doğrudan cop ${eskiYol(i0)} · lst_yaz ${lst} · sunucu çöp ${n} · koli ${koli} · şerit «${kisa(t, 140)}»`,
      tik && copIstekleri(i0).some((x) => /rpc\/cop_yaz 404/.test(x)) && eskiYol(i0) === 0 && lst === 0 && n === 0 && koli === "var");
    await goruntu(s, "ce6b"); }
  await e.tarayici.close().catch(() => {}); if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
  await c.query("drop trigger if exists k1e_ce_ret on lst_kayit");
}
module.exports = { copEkran };
