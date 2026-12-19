// K-1 EKRAN ÖLÇÜMÜ — İLETİ fazı (19 Aralık 2026, istemci 1.744.963; wplan 249 §B). 962'de sunucu sonucuna bağlanan son üç ileti — koli silme
// (092), ürün kategorisi değişikliği (152 / 160 kart rozeti), teklif kopyalama (326) — gerçek ekran yolundan, gerçek-pg-köprü + Chromium.
// Kullanıcı (19 Aralık): "Üç ileti değişikliğini kısa, hedefli tarayıcı testleriyle de doğrula; tam regresyonu tekrar çalıştırma."
// Her işlem iki yoldan (Yönetici, yetkisi tam):
//   KABUL: yazma isteği 1,5 sn geciktirilir (sayfa rotası, istek sunucuya AYNEN gider) → yanıttan ÖNCE başarı iletisi çıkmamalı; yanıttan
//          sonra başarı iletisi çıkmalı; DB değişikliği taşımalı.
//   RET:   ölçüm tabanına GEÇİCİ tetikleyici (KR990 — yalnız bu kopyada, işlem bitince kaldırılır) → sunucu gerçekten reddeder; ileti
//          "SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti" olmalı, başarı iletisi hiç çıkmamalı, DB değişmemeli. Ret kodu ölçüm için üretilmiştir
//          (gerçek kural değil) — raporda ayrı yazılır. Kodlu kural reddi istemcide `kaliciRet` yolundan geçer (030 kuralReddiOku).
// Ölçüm satırı biçimi k1-ekran ile aynı (beklenen · görülen · UYGUN / BULGU).
"use strict";
async function ileti(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu } = X;
  // ── Fikstür (bakım bağlantısı): iki koli, bir teklif. Tekil tablolar (id = 'tekil', veri = dizi).
  const KOLI = [
    { id: "kk-k1e-1", kod: "K-K1E-001", durum: "Hazır", siparisId: null, cariId: null, kalemler: [{ urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", adet: 2 }] },
    { id: "kk-k1e-2", kod: "K-K1E-002", durum: "Hazır", siparisId: null, cariId: null, kalemler: [{ urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", adet: 1 }] },
  ];
  const TEKLIF = [{ id: "tkl-k1e-1", teklifNo: "TKL-K1E-1", cariId: "c-k1e-m", tarih: "2026-12-18", gecerlilikTarihi: "2027-01-17", durum: "Hazırlanıyor",
    kalemler: [{ id: "tk-k1e-1", urunId: "u-k1e-1", urunAd: "K1E Ürün 1", renk: "Standart", beden: "Standart", miktar: 3, birim: "Adet", birimFiyat: 100, paraBirimi: "TRY" }] }];
  // Model 2: koliler / teklifler `lst_kayit` üstünde görünüm (tablo, id, veri; silme = iptal işareti) — fikstür ve okuma oradan.
  for (const k of KOLI) await c.query("insert into lst_kayit (tablo, id, veri) values ('koliler', $1, $2::jsonb)", [k.id, JSON.stringify(k)]);
  for (const t of TEKLIF) await c.query("insert into lst_kayit (tablo, id, veri) values ('teklifler', $1, $2::jsonb)", [t.id, JSON.stringify(t)]);
  const lst = (tablo, alan) => deger(`select coalesce(string_agg(veri->>'${alan}', ',' order by veri->>'${alan}'), '') from lst_kayit where tablo = $1 and not iptal`, [tablo]);
  const koliKodlari = () => lst("koliler", "kod");
  const teklifNolari = () => lst("teklifler", "teklifNo");
  const kategori = async (id) => deger("select kategori from urunler where id = $1", [id]);
  // Geçici ret tetikleyicisi: yalnız ölçüm kopyasında; her adımdan sonra kaldırılır (kaldırılamazsa DUR).
  const retAc = async (tablo) => {
    // Koşul işlevin içinde (DELETE tetikleyicisinin WHEN'i NEW'e bakamaz): lst_kayit'ta yalnız istenen mantıksal tablo reddedilir.
    await c.query(`create or replace function public.k1e_olcum_ret() returns trigger language plpgsql as $f$ begin
      if TG_ARGV[0] <> '' then   -- iç içe: plpgsql AND'i kısa devre etmez; urunler'de new.tablo yok (ilk koşu 42703)
        if (case when TG_OP = 'DELETE' then old.tablo else new.tablo end) is distinct from TG_ARGV[0] then
          return case when TG_OP = 'DELETE' then old else new end; end if;
      end if;
      raise exception 'Ölçüm reddi (k1e, geçici tetikleyici)' using errcode = 'KR990'; end $f$`);
    if (tablo === "urunler") await c.query("create trigger k1e_olcum_ret before insert or update or delete on public.urunler for each row execute function public.k1e_olcum_ret('')");
    else await c.query(`create trigger k1e_olcum_ret before insert or update or delete on public.lst_kayit for each row execute function public.k1e_olcum_ret('${tablo}')`);
  };
  const retKapat = async (tablo) => { await c.query(`drop trigger if exists k1e_olcum_ret on public.${tablo === "urunler" ? "urunler" : "lst_kayit"}`); };
  const e = await ekranAc(X.DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html", mudahale: async (s) => {
    await s.addInitScript(KALICI);
  } });
  const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  await bekle(s, 3000);
  // Yazma isteklerinin (GET dışı /rest/v1/) yanıt zamanları; gecikme açıkken istek 1,5 sn bekletilip aynen sunucuya gider.
  let geciktir = false; const yanitlar = [];
  await s.route(/\/rest\/v1\//, async (r) => {
    const q = r.request();
    if (q.method() !== "GET" && geciktir) await new Promise((ok) => setTimeout(ok, 1500));
    return r.fallback();   // köprü rotasına devret (continue() köprüyü atlayıp dış ağa giderdi — ilk koşuda dış kapıda düştü)
  });
  s.on("response", (y) => { const q = y.request(); if (q.method() !== "GET" && /\/rest\/v1\//.test(q.url())) yanitlar.push({ yol: new URL(q.url()).pathname.replace(/^\/rest\/v1\//, ""), kod: y.status(), t: Date.now() }); });
  // İleti zaman çizelgesi: [data-toast] 100 ms'de bir yoklanır; her yeni metin ilk görüldüğü anla (Date.now) kaydedilir. (İlk sürüm sayfa içi
  // MutationObserver'dı; ileti hiç yakalanmadı — yeniden yüklemede gözlemci kurulumu güvenilir değildi. Yoklama sayfadan bağımsız.)
  const gorulenIleti = []; let yokla = true;
  (async () => { let son = ""; while (yokla) { const m = await s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
    if (m && m !== son) gorulenIleti.push({ m, t: Date.now() }); son = m; await new Promise((ok) => setTimeout(ok, 100)); } })();
  const iletiler = async () => gorulenIleti.slice();

  // Bir işlemi koşar: önce/sonra ileti ve yanıtlar; başarı iletisi kalıbı `basari`, ret kalıbı sabit.
  async function adim(ad, { yap, basari, dbOku, dbBeklenen, ret, yol }) {
    const i0 = (await iletiler()).length; const y0 = yanitlar.length; const t0 = Date.now();
    geciktir = !ret;
    await yap();
    for (let k = 0; k < 16; k++) { await bekle(s, 500); if ((await iletiler()).slice(i0).some((i) => basari.test(i.m) || /KAYDEDİLMEDİ|gönderilemedi/.test(i.m))) break; }
    await bekle(s, 800); geciktir = false;
    const il = (await iletiler()).slice(i0); const tum = yanitlar.slice(y0); const yn = tum.filter((x) => yol.test(x.yol));   // ölçüt yalnız işlemin kendi yazması
    const ilkYanit = yn.length ? Math.min(...yn.map((x) => x.t)) : null;
    const basariIleti = il.filter((i) => basari.test(i.m));
    const db = await dbOku();
    await goruntu(s, `ileti-${ad}`);
    const ozet = `iletiler [${il.map((i) => `${i.t - t0}ms ${kisa(i.m, 140)}`).join(" | ") || "yok"}] · yanıtlar [${tum.map((x) => `${x.t - t0}ms ${x.yol}:${x.kod}`).join(", ") || "yok"}] · DB ${db}`;
    if (!ret) {
      const erken = basariIleti.filter((i) => ilkYanit == null || i.t < ilkYanit);
      olc(`İLETİ ${ad} — kabul`, "yanıttan önce başarı yok; yanıttan sonra başarı; DB değişti",
        ozet, yn.length > 0 && yn.every((x) => x.kod < 300) && erken.length === 0 && basariIleti.length > 0 && db === dbBeklenen);
    } else {
      const retIleti = il.filter((i) => /SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti/.test(i.m));
      olc(`İLETİ ${ad} — ret (KR990 ölçüm tetikleyicisi)`, "başarı iletisi YOK; 'SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti'; DB değişmedi",
        ozet, yn.some((x) => x.kod >= 400) && basariIleti.length === 0 && retIleti.length > 0 && db === dbBeklenen);
    }
  }

  // ── 1. KOLİ SİLME (Paketleme › koli satırı › Sil → onay)
  const koliSil = (kod) => async () => {
    await O.modulAc(s, "Paketleme"); await bekle(s, 1200);
    const sil = s.locator(`xpath=//span[normalize-space(.)='${kod}']/ancestor::div[.//button[@data-sil-onay]][1]//button[@data-sil-onay]`).first();
    if (!(await sil.count())) { not(`koli ${kod}: Sil düğmesi bulunamadı`); return; }
    await sil.click(); await bekle(s, 300);
    await s.locator("[data-sil-onayla]").first().click();
  };
  // SIRA: kabul ÖNCE (ilk koşu — ret önce — reddedilen silmenin, liste farkı tabanı ilerlemediği için, sonraki kabul edilen yazmayla birlikte
  // sunucuya gittiğini gösterdi; o ayrı gözlem, raporda yazılır). Burada her yol temiz ölçülsün.
  await adim("koli-silme", { yap: koliSil("K-K1E-001"), basari: /Koli silindi: K-K1E-001/, yol: /^rpc\/lst_yaz/, dbOku: koliKodlari, dbBeklenen: "K-K1E-002" });
  await retAc("koliler");
  try { await adim("koli-silme", { ret: true, yap: koliSil("K-K1E-002"), basari: /Koli silindi/, yol: /^rpc\/lst_yaz/, dbOku: koliKodlari, dbBeklenen: "K-K1E-002" }); }
  finally { await retKapat("koliler"); }

  // ── 2. ÜRÜN KATEGORİSİ (Stok › ürün kartı › kategori rozeti seçimi)
  const kategoriSec = (urunAd, yeni) => async () => {
    await O.modulAc(s, "Stok"); await bekle(s, 1200);
    const acik = await s.locator('[data-urun-serit-ad]:visible').filter({ hasText: urunAd }).count();
    if (!acik) { await s.locator(`text=${urunAd}`).first().click().catch(() => {}); await bekle(s, 900); }
    const sec = s.locator('[data-urun-serit-ad]:visible').filter({ hasText: urunAd }).locator("xpath=following-sibling::div//select").first();
    if (!(await sec.count())) { not(`${urunAd}: kategori seçimi bulunamadı`); return; }
    await sec.selectOption(yeni);
  };
  // Depo › Stok listesi yalnız Hammadde / Yarı Mamul / Hizmet gösterir (Mamul ayrı ekranda; ilk koşuda Ürün 1-2 bulunamadı) → Ürün 3 (Hammadde).
  await adim("kategori", { yap: kategoriSec("K1E Ürün 3", "Yarı Mamul"), basari: /Kategori güncellendi/, yol: /^(rpc\/korumali_yaz|urunler)/, dbOku: () => kategori("u-k1e-3"), dbBeklenen: "Yarı Mamul" });
  await retAc("urunler");
  try { await adim("kategori", { ret: true, yap: kategoriSec("K1E Ürün 3", "Hammadde"), basari: /Kategori güncellendi/, yol: /^(rpc\/korumali_yaz|urunler)/, dbOku: () => kategori("u-k1e-3"), dbBeklenen: "Yarı Mamul" }); }
  finally { await retKapat("urunler"); }

  // ── 3. TEKLİF KOPYALAMA (Sipariş › Teklif sekmesi › teklif kartı › Kopyala)
  const teklifKopyala = (no) => async () => {
    await O.modulAc(s, "Sipariş"); await bekle(s, 1000);
    await s.locator('[data-ust-sekme="teklif"]').first().click().catch(() => {}); await bekle(s, 900);
    if (!(await s.locator(`[data-teklif-kart="${no}"]`).count())) { await s.locator("button").filter({ hasText: no }).first().click().catch(() => {}); await bekle(s, 900); }
    const d = s.locator(`[data-teklif-kart="${no}"]`).locator("xpath=following-sibling::div//button[@data-teklif-kopyala]").first();
    if (!(await d.count())) { not(`teklif ${no}: Kopyala düğmesi bulunamadı`); return; }
    await d.click();
  };
  await adim("teklif-kopyalama", { yap: teklifKopyala("TKL-K1E-1"), basari: /TKL-K1E-1 → .* olarak kopyalandı/, yol: /^rpc\/lst_yaz/, dbOku: teklifNolari, dbBeklenen: "TKL-1001,TKL-K1E-1" });
  await retAc("teklifler");
  try { await adim("teklif-kopyalama", { ret: true, yap: teklifKopyala("TKL-K1E-1"), basari: /olarak kopyalandı/, yol: /^rpc\/lst_yaz/, dbOku: teklifNolari, dbBeklenen: "TKL-1001,TKL-K1E-1" }); }
  finally { await retKapat("teklifler"); }
  const kalan = await deger("select count(*) from pg_trigger where tgname = 'k1e_olcum_ret'");
  olc("İLETİ temizlik — geçici ret tetikleyicisi", "0 (kaldırıldı)", String(kalan), String(kalan) === "0");
  await c.query("drop function if exists public.k1e_olcum_ret()");
  yokla = false; await bekle(s, 200);
  await e.tarayici.close().catch(() => {});
}
module.exports = { ileti };
