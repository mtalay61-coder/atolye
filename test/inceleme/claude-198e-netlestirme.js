#!/usr/bin/env node
// İNCELEME · 198e NETLEŞTİRME (8 Aralık 2026; 198e belgesi §e–g). İlk koşu (claude-198e-kabul-taslak.js U5,U0 → I3-sonuc-198e-kabul-taslak.txt,
// 362/44) DEĞİŞMEDİ; bu dosya aynı kurulum / ekran yardımcılarını oradan alır ve üç şey ölçer. Ölçer; src/ ve SQL paketlerine dokunmaz.
//   N  — aynı senaryo (ücretsiz, U0) her aşamada HAM KANITLA: atamanın `ek.verilenHammaddeler` / `ek.dusulenHammaddeler`, silinen atamanın
//        arşivdeki kopyası, ÜRT / MNL fişleri ve stk_hareket satırları (fiş no, ürün, beden, miktar, iptal, rezervasyon bağı), rezervasyon +
//        rez_tuketim_iz, stk_stok; ekrandan sipariş kartı › Hammadde İhtiyacı satırının açıklaması (kalan ihtiyaç / açık işte elle verilen /
//        gerçekleşen tüketim). A3 sonunda veritabanı ANLIK GÖRÜNTÜ olarak saklanır (k198e_n_a3).
//   K0 — olduğu gibi bırak: A3 kopyasında son bakiyeler + bütünlük.
//   K1 — olağan yolla tamamla: kalan 2 çift aynı personele yeniden "İşi Ver" + "Teslim Al". K1a "Verilen hammadde" = 0 (malzeme zaten
//        personelde: 6 m verilmiş, 4 m kullanılmıştı), K1b kutu BOŞ (uygulama reçete kadarını, 2 m, verilmiş sayar).
//   K2 — geri alma yolu: 4 çiftin teslimini geri al → üretimi sil → siparişi sil (uygulamanın olağan geri alma / silme düğmeleri).
// Her K için BEKLENEN SON BAKİYELER koşudan ÖNCE aşağıda (BEK_K) yazıldı; ölçüm onlarla karşılaştırılır, fark beklentiye yazılmaz.
// Bütünlük: 175-canli-durum-butunluk-salt-okur.sql (salt okur) + fis_gece_denetimi() (stok-v2/fis-gece-denetimi.sql kopyaya kurulur; salt okur
// işlev — şablonda yok) + doğrudan: fişsiz hareket, eksi stok, yetim rezervasyon, açık iş.
// Koşu: NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… ISTEMCI_DIZIN=<depo> node test/inceleme/claude-198e-netlestirme.js [N,K0,K1a,K1b,K2]
const path = require("path");
const T = require("./claude-198e-kabul-taslak.js");
const { dbKur, ac, iletiAl, menu, uid, tek, psql, kisa, yaz, kurulum, uretimKartiAc, isiVer, teslim, teslimGeriAl, iptalPanel, planlamaKalan, k197,
  MAM, HAM, PERSONEL, ISTEMCI, O } = T;
const SECIM = (process.argv[2] || "N,K0,K1a,K1b,K2").split(",");
const SQL175 = path.join(ISTEMCI, "stok-v2/guvenlik/175-canli-durum-butunluk-salt-okur.sql");
const GECE = path.join(ISTEMCI, "stok-v2/fis-gece-denetimi.sql");
const A3 = "k198e_n_a3";
let gecen = 0, kalan = 0; const SONUC = [];
const kopya = (ad, kaynak) => { psql("postgres", ["-qc", `drop database if exists ${ad}`]); psql("postgres", ["-qc", `create database ${ad} template ${kaynak}`]); return ad; };
const kisaId = (x) => String(x || "").replace(/^(stok|uretim|atama|srez|sip|vry)-/, "").slice(0, 10);

// ── HAM KANIT (madde 2) ──
function kanit(db, etiket) {
  const ham = uid(db, HAM), mam = uid(db, MAM);
  yaz(`  ▸ KANIT ${etiket}`);
  yaz(tek(db, `select coalesce(string_agg(x, E'\\n' order by s), '    (atama yok)') from (
    select 1 s, '    atama ' || a.id || ' · miktar ' || a.miktar || ' · verildi ' || a.verildi_mi || ' · teslim ' || a.tamamlandi_mi || ' · bedenler ' || coalesce(a.beden_miktarlari::text, '-') ||
      E'\\n      ek.verilenHammaddeler: ' || case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then coalesce((select string_agg(k || ' → verilen ' || (v ->> 'verilen') || ' / beklenen ' || (v ->> 'beklenen') || ' ' || (v ->> 'birim'), '; ') from jsonb_each(a.ek -> 'verilenHammaddeler') e(k, v)), '{} (boş)') else coalesce((a.ek -> 'verilenHammaddeler')::text, 'YOK') end ||
      E'\\n      ek.dusulenHammaddeler: ' || coalesce((a.ek -> 'dusulenHammaddeler')::text, 'YOK') || ' · ek.hammaddeDusuldu: ' || coalesce((a.ek -> 'hammaddeDusuldu')::text, 'YOK') x
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.urun_id = '${mam}'
    union all select 2, '    ARŞİV (silinen atama) ' || s.satir_id || ' · miktar ' || (s.veri ->> 'miktar') || ' · verildi ' || (s.veri ->> 'verildi_mi') || ' · teslim ' || (s.veri ->> 'tamamlandi_mi') ||
      E'\\n      ek.verilenHammaddeler: ' || coalesce((s.veri -> 'ek' -> 'verilenHammaddeler')::text, 'YOK') || E'\\n      ek.dusulenHammaddeler: ' || coalesce((s.veri -> 'ek' -> 'dusulenHammaddeler')::text, 'YOK')
    from public.silinen_arsiv s where s.tablo = 'uretim_atamalari') t`));
  yaz(tek(db, `select coalesce(string_agg('    fiş ' || f.id || ' · ' || f.tur || ' · iptal ' || coalesce(f.iptal::text, 'false') || ' | ' ||
      (select string_agg(case when h.urun_id = '${ham}' then 'HAM' else 'MAM ' || coalesce(st.olcu_ad, '?') end || ' ' || h.miktar || (case when h.iptal then ' (iptal)' else '' end) ||
        coalesce(' rez→' || h.rezervasyon_siparis_id, ''), ', ' order by h.id) from public.stk_hareket h left join public.stk_stok st on st.varyant_id = h.varyant_id where h.fis_id = f.id), E'\\n' order by f.olusturma), '    (fiş yok)')
    from public.stk_fis f where exists (select 1 from public.stk_hareket h where h.fis_id = f.id and h.urun_id in ('${ham}', '${mam}'))`));
  yaz(tek(db, `select '    depo stk_stok: HAM ' || coalesce((select sum(miktar) from public.stk_stok where urun_id = '${ham}'), 0) || ' · MAM 40 ' || coalesce((select sum(miktar) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '40'), 0) ||
    ' · MAM 41 ' || coalesce((select sum(miktar) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '41'), 0)`));
  yaz(tek(db, `select coalesce(string_agg('    rezervasyon ' || r.id || ' · miktar ' || r.miktar || ' · tüketilen ' || coalesce(r.tuketilen, 0) || ' · açık ' || (r.miktar - coalesce(r.tuketilen, 0)) || ' · emir ' || coalesce(r.uretim_no, '-'), E'\\n'), '    (rezervasyon yok)')
    from public.stok_rezervasyonlari r where r.urun_id = '${ham}'`));
  yaz(tek(db, `select coalesce(string_agg('    rez_tuketim_iz fiş ' || z.fis_id || ' · ' || z.yon || ' · artış ' || z.artis || ' · önce ' || coalesce(z.once::text, '-') || ' → sonra ' || coalesce(z.sonra::text, '-') || ' · geri alındı ' || coalesce(z.geri_alindi::text, '-'), E'\\n' order by z.id), '    (rez_tuketim_iz satırı yok)')
    from public.rez_tuketim_iz z where z.rez_id in (select id from public.stok_rezervasyonlari where urun_id = '${ham}') or z.fis_id in (select fis_id from public.stk_hareket where urun_id = '${ham}')`));
}
// Ekrandaki "personelde / açık işte malzeme" karşılığı: sipariş kartı › Hammadde İhtiyacı satırının açıklaması (340 hücre title).
async function ihtiyacEkran(s, sno) {
  await menu(s, "Siparişler", "Sipariş");
  const cip = s.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await s.waitForTimeout(400); }
  const k = s.locator(`[data-siparis-tam-ekran="${sno}"]`); if (!(await k.count())) return "sipariş listede yok";
  await k.first().click(); await s.waitForTimeout(1500);
  const b = s.locator('[data-kart-bolum="ihtiyac"]:visible'); if (await b.count()) { if ((await b.first().getAttribute("data-kart-bolum-acik")) !== "1") await b.first().click(); await s.waitForTimeout(900); }
  const t = await s.evaluate(() => [...document.querySelectorAll("span[title]")].map((x) => x.getAttribute("title")).filter((x) => /Kalan ihtiyaç/.test(x)));
  await s.keyboard.press("Escape").catch(() => {});
  return t.length ? t.map((x) => x.replace(/\n/g, " ⏎ ")).join(" ‖ ") : "Hammadde İhtiyacı satırı yok (ihtiyaç kalmadı ya da bölüm boş)";
}

// ── SON BAKİYE + BÜTÜNLÜK (madde 3) ──
function son(db) {
  const ham = uid(db, HAM), mam = uid(db, MAM);
  const r = JSON.parse(tek(db, `select json_build_object(
    'ham', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${ham}'),
    'm40', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '40'),
    'm41', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '41'),
    'rez', (select coalesce(string_agg(miktar::float || '/' || coalesce(tuketilen, 0)::float, ','), 'yok') from public.stok_rezervasyonlari where urun_id = '${ham}'),
    'emir', (select coalesce(string_agg(asama || ' stoğa ' || stoga_eklendi_mi, ','), 'yok') from public.uretim where urun_id = '${mam}'),
    'kalan', (select coalesce(sum(u.adet - coalesce((select sum(a.miktar) from public.uretim_atamalari a where a.uretim_id = u.id and not coalesce(a.tamir_mi, false)), 0)), 0) from public.uretim u where u.urun_id = '${mam}'),
    'acikIs', (select coalesce(sum(a.miktar), 0) from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.urun_id = '${mam}' and a.verildi_mi and not coalesce(a.tamamlandi_mi, false)),
    'siparis', (select coalesce(string_agg(p.durum || ' karşılanan ' || (select coalesce(sum(k.karsilanan), 0) from public.siparis_kalemleri k where k.siparis_id = p.id), ','), 'yok') from public.siparisler p join public.cariler c on c.id = p.cari_id where c.unvan ilike '%kabul 293%'),
    'copSiparis', (select count(*) from public.cop where tur = 'siparis' and veri::text ilike '%kabul 293%'),
    'personelCari', (select count(*) || ' satır Σ ' || coalesce(sum(tutar) filter (where not coalesce(iptal, false)), 0) from public.car_hareket where cari_id = '${PERSONEL}'),
    'urt', (select count(*) filter (where not coalesce(iptal, false)) || ' geçerli / ' || count(*) filter (where iptal) || ' iptal' from public.stk_fis where tur = 'Üretim'),
    'fissizHareket', (select count(*) from public.stk_hareket h where not exists (select 1 from public.stk_fis f where f.id = h.fis_id)),
    'eksiStok', (select count(*) from public.stk_stok where miktar < 0),
    'yetimRez', (select count(*) from public.stok_rezervasyonlari r where (r.uretim_no is not null and not exists (select 1 from public.uretim u where u.siparis_no = r.uretim_no))
       or (r.siparis_id is not null and not exists (select 1 from public.siparisler p where p.id = r.siparis_id))),
    'acikIsTum', (select coalesce(sum(miktar), 0) from public.uretim_atamalari where verildi_mi and not coalesce(tamamlandi_mi, false)))`));
  return r;
}
function butunluk(db) {
  if (!tek(db, "select to_regprocedure('public.fis_gece_denetimi(text)') is not null") .startsWith("t")) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", GECE]);
  const satir = psql(db, ["-At", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-f", SQL175]).split("\n").filter(Boolean).map((x) => x.split("\t"));
  const ozet = satir.filter((r) => /— ÖZET$/.test(r[1] || "")).map((r) => `${(r[1] || "").replace(/ — ÖZET$/, "").split(" ")[0]}(${r[4]})`);
  const sorun = ozet.filter((x) => !/kesin 0 · karar 0/.test(x));
  const g = JSON.parse(tek(db, "select public.fis_gece_denetimi()::text"));
  const gs = [];
  for (const k of ["fissizCari", "fissizKasa"]) if (g[k] && g[k].sayi) gs.push(`${k} ${g[k].sayi}`);
  for (const k of ["tutarFarki", "satirsizFis", "iptalTutarsiz"]) if ((g[k] || []).length) gs.push(`${k} ${g[k].length}`);
  for (const k of ["fark", "hayalet", "duzeltme"]) if (g.karsilanan && g.karsilanan[k] && g.karsilanan[k].sayi) gs.push(`karsilanan.${k} ${g.karsilanan[k].sayi}`);
  return { s175: sorun.length ? `SORUN ${sorun.join(" ")}` : `temiz (${ozet.length} sınıf)`, gece: g.temiz === true && !gs.length ? "temiz" : `KİRLİ ${gs.join(", ") || `temiz=${g.temiz}`}` };
}
function denet(db, ad, etiket, bek) {
  const r = { ...son(db), ...butunluk(db) };
  const sonuc = Object.entries(bek).map(([k, b]) => [k, r[k], b]);
  const kotu = sonuc.filter(([, x, b]) => String(x) !== String(b)); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`  ── ${etiket}: ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " ✗ " + kotu.map(([k, x, b]) => `${k}: ${x} (beklenen ${b})`).join(" · ") : " ✓"}`);
  yaz(`    son: ${JSON.stringify(r)}`);
  SONUC.push([ad, etiket, kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
  return r;
}

// ── BEKLENEN SON BAKİYELER (koşudan ÖNCE yazıldı; kaynak: 079 elle verilen kuralı, 310 İşi Ver boş kutu = reçete kadar, 310 "Üretimi sil",
// 340 sipariş sil; ilk koşunun A3 ölçümü: HAM 4, MAM 2/2, rez 6/6, ÜRT 1/1, kalan 2) ──
const TEMIZ = { fissizHareket: 0, eksiStok: 0, yetimRez: 0, acikIsTum: 0, gece: "temiz" };
const BEK_K = {
  K0: { ham: 4, m40: 2, m41: 2, rez: "6/6", emir: "Üretim stoğa false", kalan: 2, acikIs: 0, siparis: "Bekliyor karşılanan 0", personelCari: "0 satır Σ 0", urt: "1 geçerli / 1 iptal", ...TEMIZ },
  // K1a: verilen 0 → "verilen 0 ise tüketim de beklenmez" (079:806) — hammadde değişmez; mamul 3/3; emir Tamamlandı.
  K1a: { ham: 4, m40: 3, m41: 3, rez: "6/6", emir: "Tamamlandı stoğa true", kalan: 0, acikIs: 0, siparis: "Bekliyor karşılanan 0", personelCari: "0 satır Σ 0", urt: "2 geçerli / 1 iptal", ...TEMIZ },
  // K1b: kutu boş → reçete kadar (2 m) verilmiş sayılır, ilk (tek) teslimde düşer; rezervasyon zaten 6/6 (tamamı tüketildi), serbest stoktan.
  K1b: { ham: 2, m40: 3, m41: 3, rez: "6/6", emir: "Tamamlandı stoğa true", kalan: 0, acikIs: 0, siparis: "Bekliyor karşılanan 0", personelCari: "0 satır Σ 0", urt: "2 geçerli / 1 iptal", ...TEMIZ },
  // K2-1: 4 çiftin teslimi geri alınır → ÜRT-1 iptal: HAM +6 (10), MAM 0/0, rezervasyon tüketimi geri (6/0), 4'lük atama verildi-teslimsiz (açık iş 4).
  K2_1: { ham: 10, m40: 0, m41: 0, rez: "6/0", emir: "Üretim stoğa false", kalan: 2, acikIs: 4, siparis: "Bekliyor karşılanan 0", personelCari: "0 satır Σ 0", urt: "0 geçerli / 2 iptal",
    fissizHareket: 0, eksiStok: 0, yetimRez: 0, acikIsTum: 4, gece: "temiz" },
  // K2-2: üretimi sil (plan geri alma, 189 I4 ile aynı): emir, atama, rezervasyon kalkar; stok değişmez.
  K2_2: { ham: 10, m40: 0, m41: 0, rez: "yok", emir: "yok", kalan: 0, acikIs: 0, siparis: "Bekliyor karşılanan 0", personelCari: "0 satır Σ 0", urt: "0 geçerli / 2 iptal", ...TEMIZ },
  // K2-3: siparişi sil (fişsiz sipariş → Çöp Kutusu, 189 I5 ile aynı).
  K2_3: { ham: 10, m40: 0, m41: 0, rez: "yok", emir: "yok", siparis: "yok", copSiparis: 1, personelCari: "0 satır Σ 0", urt: "0 geçerli / 2 iptal", ...TEMIZ },
};

async function isiVerVerilen(s, no, verilen) {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  if (!(await sec.count())) return "personel seçici yok";
  const kutular = await s.locator("label:visible", { hasText: /kalan/ }).allInnerTexts();
  await sec.last().selectOption(PERSONEL); await s.waitForTimeout(300);
  const v = s.locator("[data-verilen-kutusu]:visible"); const ph = (await v.count()) ? await v.first().getAttribute("placeholder") : "-";
  if (verilen != null) { await v.first().fill(String(verilen)); await s.waitForTimeout(200); }
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000);
  return `kutular ${kutular.map((x) => kisa(x, 20)).join(" · ")} · Verilen hammadde kutusu (yer tutucu ${ph}) = ${verilen == null ? "BOŞ" : verilen}`;
}
async function emirSil(s, no) {
  await uretimKartiAc(s, no);
  const m = await O.sagTikSec(s, `[data-uretim-kart-serit="${no}"]`, "sil"); await s.waitForTimeout(500);
  const panel = kisa(await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent);
    return b ? b.parentElement.parentElement.innerText : ""; }), 300);
  const tik = await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) { const t = b.textContent.trim(); b.click(); return t; } return null; });
  await s.waitForTimeout(5000);
  return `sağ tık › "Üretimi sil": ${m} · panel "${panel}" · basılan "${tik}"`;
}
async function siparisSil(s, sno) {
  await menu(s, "Siparişler", "Sipariş");
  const cip = s.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await s.waitForTimeout(400); }
  await s.locator(`[data-siparis-tam-ekran="${sno}"]`).first().click(); await s.waitForTimeout(1500);
  await s.locator("[data-siparis-ust-serit]:visible").first().click({ button: "right", position: { x: 6, y: 6 } }); await s.waitForTimeout(300);
  const menuOge = await s.locator("[data-siparis-islem]:visible").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-siparis-islem")}${e.disabled ? "(kapalı)" : ""}`)).catch(() => []);
  await s.locator('[data-siparis-islem="sil"]').first().click().catch(() => {}); await s.waitForTimeout(500);
  const sil = s.getByRole("button", { name: "Sil", exact: true }).filter({ visible: true });
  if (await sil.count()) { await sil.first().click(); await s.waitForTimeout(600); }
  const onay = await s.evaluate(() => { const k = [...document.querySelectorAll("[data-siparis-kapat-onayi]")].find((x) => x.getBoundingClientRect().width > 0);
    return k ? `${k.getAttribute("data-siparis-kapat-onayi")}: ${k.innerText.replace(/\s+/g, " ").slice(0, 300)}` : "onay kutusu yok"; });
  const evet = s.getByRole("button", { name: /^Evet, (İptal Et|Sil)$/ }).filter({ visible: true });
  const n = await evet.count(); const ad = n ? await evet.first().innerText() : "-"; if (n) await evet.first().click();
  await s.waitForTimeout(5000);
  return `sipariş tam ekran › üst şerit sağ tık (menü: ${menuOge.join(", ")}) › "Sil" · onay: ${onay} · basılan "${ad}"`;
}
const bilgi = (db) => ({ no: tek(db, `select siparis_no from public.uretim where urun_id = '${uid(db, MAM)}'`),
  sno: tek(db, `select p.siparis_no from public.siparisler p join public.cariler c on c.id = p.cari_id where c.unvan ilike '%kabul 293%'`) });

async function N() {
  const db = dbKur("n");
  yaz(`\n══ N: ücretsiz senaryo, her aşamada ham kanıt · ${db}`);
  const a = await ac(db); const s = a.sayfa;
  const { sno, no } = await kurulum(s, db, 0);
  const asama = async (etiket) => { kanit(db, etiket); yaz(`    ekran (sipariş kartı › Hammadde İhtiyacı): ${await ihtiyacEkran(s, sno)}`); yaz(`    Proses Planlama: ${(await planlamaKalan(s, no)).metin}`); };
  await asama("T0 planlama sonrası");
  yaz(`  İşi Ver: ${await isiVerVerilen(s, no, null)} → "${await iletiAl(s)}"`); await asama("T1 İşi Ver 6");
  yaz(`  teslim 4: ${await teslim(s, no, 2, 2)} → "${await iletiAl(s)}"`); await asama("T2 teslim 4");
  yaz(`  teslim 2: ${await teslim(s, no, 1, 1)} → "${await iletiAl(s)}"`); await asama("A0 teslim 2");
  const kucuk = tek(db, `select a.id from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.siparis_no = '${no}' and a.miktar = 2`);
  yaz(`  A1 teslimi geri al (${kucuk}): ${await teslimGeriAl(s, no, kucuk)} → "${await iletiAl(s)}"`); await asama("A1 teslim geri alındı");
  const p = await iptalPanel(s, no, kucuk); yaz(`  A2 panel: ${p.durum} · "${p.panel}"`);
  await s.locator(`[data-is-verme-iptal-evet="${kucuk}"]`).click({ timeout: 4000 }); await s.waitForTimeout(6000);
  yaz(`  A3 Evet → "${await iletiAl(s)}"`); await asama("A3 iş verme iptal edildi");
  await a.tarayici.close(); await a.k.kapat();
  kopya(A3, db); yaz(`  A3 anlık görüntüsü: ${A3}`);
}
async function K0() {
  const db = kopya("k198e_k0", A3); yaz(`\n══ K0: olduğu gibi bırak · ${db}`);
  denet(db, "K0", "K0 son bakiyeler (A3 hâli)", BEK_K.K0);
}
async function K1(ad, verilen) {
  const db = kopya(`k198e_${ad.toLowerCase()}`, A3); const { no } = bilgi(db);
  yaz(`\n══ ${ad}: kalan 2 çifti yeniden ver + teslim al (Verilen hammadde ${verilen == null ? "BOŞ" : verilen}) · ${db} · emir ${no}`);
  const a = await ac(db); const s = a.sayfa;
  yaz(`  1 İşi Ver: ${await isiVerVerilen(s, no, verilen)} → "${await iletiAl(s)}"`); kanit(db, `${ad} İşi Ver sonrası`);
  yaz(`  2 Teslim: ${await teslim(s, no, 1, 1)} → "${await iletiAl(s)}"`); kanit(db, `${ad} teslim sonrası`);
  yaz(`    Proses Planlama: ${(await planlamaKalan(s, no)).metin}`);
  await a.tarayici.close(); await a.k.kapat();
  denet(db, ad, `${ad} son bakiyeler`, BEK_K[ad]);
}
async function K2() {
  const db = kopya("k198e_k2", A3); const { no, sno } = bilgi(db); yaz(`\n══ K2: geri alma yolu · ${db} · emir ${no} · sipariş ${sno}`);
  const a = await ac(db); const s = a.sayfa;
  const buyuk = tek(db, `select a.id from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.siparis_no = '${no}' and a.miktar = 4`);
  yaz(`  1 4 çiftin teslimini geri al (${buyuk}): ${await teslimGeriAl(s, no, buyuk)} → "${await iletiAl(s)}"`); kanit(db, "K2-1 teslim geri alındı");
  denet(db, "K2", "K2-1 4 çiftin teslimi geri alındı", BEK_K.K2_1);
  yaz(`  2 Üretimi sil: ${await emirSil(s, no)} → "${await iletiAl(s)}"`); kanit(db, "K2-2 üretim silindi");
  denet(db, "K2", "K2-2 üretim silindi", BEK_K.K2_2);
  yaz(`  3 Siparişi sil: ${await siparisSil(s, sno)} → "${await iletiAl(s)}"`);
  await a.tarayici.close(); await a.k.kapat();
  denet(db, "K2", "K2-3 sipariş silindi", BEK_K.K2_3);
}

(async () => {
  yaz(`198e netleştirme · ${new Date().toISOString().slice(0, 16)} UTC · senaryolar ${SECIM.join(",")}`);
  const ISLER = { N, K0, K1a: () => K1("K1a", 0), K1b: () => K1("K1b", null), K2 };
  for (const ad of SECIM) { try { await ISLER[ad](); } catch (e) { kalan++; SONUC.push([ad, "HATA", kisa(e.message, 200)]); yaz(`  HATA: ${e.stack}`); } }
  yaz(`\n══ ÖZET`); SONUC.forEach((x) => yaz(`  ${x[0]} · ${x[1]} · ${x[2]}`));
  yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})();
