#!/usr/bin/env node
// EKRAN · AÇIK-9 — MODELHANE NUMUNESİ SUNUCUDA NE OLUYOR (3 Aralık, inceleme; uygulama kodu DEĞİŞMEDİ). Ölçüm, sunucu kayıtlarıyla.
// İki numune yolu (DEVAM-NOTU "Modelhane 3. tur"):
//   H  hızlı üret   — numune turundaki "Numune üret — hammadde düş" (100-app `numuneUret`): stok fişi (NUM), reçete bağı TAŞIMAZ.
//   A  atölye emri  — "Atölyede numune emri aç" (100-app `numuneUretimiAc`): ürün kartı YOK (urun_id boş), reçete emre kopyalanır;
//                     üretim modülü `uretimUrunu()` ile SANAL ürün görür (id = model kimliği). Teslimde tüketim satırı reçete bağı taşır:
//                     receteUrunId = model kimliği, receteSatirId = model reçetesinin satırı (`mr-…`).
// Kurgu: iki model. M-901 reçetesi "Kesim" adımına bağlı (proses seçili); M-902 reçetesi proses SEÇİLMEMİŞ (modelhane reçete ekranının
// varsayılanı) → emir tek "Üretim" adımıyla açılır. İkisinde de tek hammadde: NUMUNE DERİ (Siyah), çift başına 2.
// Ölçülen: emir sunucuya nasıl yazılıyor; iş verme; teslimin sonucu (ileti, fiş, hareket, atama, cari); hızlı üret yolu.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b12_vosyr17", DB = "b12_numune";
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek) values ('nm-usta', 'Numune Usta', 'Personel', '{}'::jsonb)`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, alis_fiyati) values ('h-nderi', 'NUMUNE DERİ', 'Hammadde', 'Deri', 'Standart', 'dm', 961, 10)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-nderi', 'h-nderi', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-nacilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('na1', 'f-nacilis', 'v-nderi', 'h-nderi', 100, 'Sayım', now())`);
  // Modeller sunucuda `lst_kayit` (tablo 'modeller'; `modeller` bunun görünümü). Model reçete satırı modelhane ekranının yazdığı biçimde (390: id "mr-…", renk / beden serbest metin, mamulRenk boş)
  const model = (id, kod, proses, x) => ({ id, kod, ad: `Numune Bot ${kod}`, asama: "numune", bedenSerisi: "40", sezon: "", modelci: "",
    recete: [{ id: `mr-${kod}`, hammaddeUrunId: "h-nderi", hammaddeAd: "NUMUNE DERİ", mamulRenk: "", renk: "Siyah", beden: "", miktar: 2, birim: "dm", proses, ...(x || {}) }],
    numuneler: [{ id: `nm-${kod}`, no: 1, tur: "proto", tarih: "2026-12-03", uretimMiktar: "1" }], gecmis: [] });
  await c.query(`insert into public.lst_kayit (tablo, id, veri) values ('modeller', 'm-901', $1::jsonb), ('modeller', 'm-902', $2::jsonb), ('modeller', 'm-903', $3::jsonb)`,
    [JSON.stringify(model("m-901", "M-901", "Kesim")), JSON.stringify(model("m-902", "M-902", "")),
     // M-903 KURGU (ekranın yazamadığı satır): mamulBeden "Tüm Bedenler" elle eklenir — satır tüketime girerse sunucuya ne olur (bağ = model kimliği)
     JSON.stringify(model("m-903", "M-903", "Kesim", { mamulBeden: "Tüm Bedenler" }))]);
  await c.query("commit");

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-numune-emri · istemci ${SURUM} · Paket R sürüm ${RS} · şablon ${SABLON}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 500); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const deri = async () => Number((await c.query(`select coalesce(sum(h.miktar), 0)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where h.varyant_id = 'v-nderi' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)`)).rows[0].m);
  const modelAc = async (kod) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Modelhane"); await s.waitForTimeout(900);
    await s.locator(`[data-model-ac="${kod}"]`).first().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(900);
    await s.locator('[data-model-sekme="numune"]').first().click({ timeout: 4000 }).catch(() => {}); await s.waitForTimeout(700); };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const isiVer = async (no) => { await kartAc(no);
    const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last();
    if (!(await sec.count())) return "(personel seçimi yok)";
    await sec.selectOption("nm-usta"); await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await izle(8); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  const teslim = async (no) => { await kartAc(no);
    const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "(teslim formu yok)";
    const f = dug.locator("xpath=ancestor::div[.//table][1]");
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill("1"); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await dug.click(); await izle(12); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  const emir = async (kod) => (await c.query(`select id, siparis_no, urun_id, renk, ek ->> 'numuneMi' nm, ek ->> 'modelId' mid, jsonb_array_length(coalesce(ek -> 'recete', '[]'::jsonb)) rs,
      (select string_agg(p ->> 'proses', ',') from jsonb_array_elements(proses_ilerleme) p) adim, beden_miktarlari::text bm from public.uretim where ek ->> 'modelKod' = $1`, [kod])).rows[0];
  const kayit = async (id) => { const n = (await c.query(`select (select count(*) from public.stk_fis where uretim_id = $1)::int fis,
      (select coalesce(string_agg(h.urun_id || ' ' || h.miktar::float || '@' || coalesce(h.ek ->> 'receteUrunId', '-') || '/' || coalesce(h.ek ->> 'receteSatirId', 'bağsız'), ' + '), '-') from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and not coalesce(h.iptal, false)) har,
      (select count(*) filter (where verildi_mi) || ' verildi / ' || count(*) filter (where tamamlandi_mi) || ' tamam / ' || count(*) from public.uretim_atamalari where uretim_id = $1) at,
      (select coalesce(sum(tutar), 0) from public.car_hareket where uretim_id = $1 and not coalesce(iptal, false))::float cari`, [id])).rows[0];
    return `fiş ${n.fis} · hareket ${n.har} · iş ${n.at} · cari ${n.cari}`; };

  const d0 = await deri(); yaz(`\nNUMUNE DERİ başlangıç: ${d0}`);

  yaz(`\n■ H · HIZLI ÜRET (M-901, 1. tur, 1 çift) — numune turundaki "Numune üret — hammadde düş"`);
  await modelAc("M-901");
  await s.locator('[data-model-numune-uret="1"]').first().click({ timeout: 5000 }).catch((e) => yaz(`  (düğme: ${kisa(e.message, 120)})`)); await izle(10);
  yaz(`  ileti: ${kisa(gorulen.join(" ‖ "), 300) || "(yok)"}`);
  const hf = (await c.query(`select f.tur, f.id, (select string_agg(h.miktar::float || '@' || coalesce(h.ek ->> 'receteSatirId', 'bağsız'), ' + ') from public.stk_hareket h where h.fis_id = f.id) h
      from public.stk_fis f where f.tur = 'Numune' or coalesce(f.onek, '') = 'NUM'`)).rows;
  yaz(`  sunucu: numune fişleri ${JSON.stringify(hf)} · NUMUNE DERİ ${d0} → ${await deri()}`);

  for (const kod of ["M-901", "M-902", "M-903"]) {
    yaz(`\n■ A · ATÖLYE NUMUNE EMRİ (${kod}; ${({ "M-901": 'reçete adımı "Kesim", mamul bedeni YOK (modelhane ekranı yazmaz)', "M-902": "reçete adımı SEÇİLMEMİŞ", "M-903": 'KURGU: adım "Kesim" + mamulBeden "Tüm Bedenler" elle' })[kod]})`);
    const dOnce = await deri();
    await modelAc(kod);
    await s.locator("[data-model-numune-emir]").first().click({ timeout: 5000 }).catch((e) => yaz(`  (düğme: ${kisa(e.message, 120)})`)); await izle(8);
    yaz(`  ileti: ${kisa(gorulen.join(" ‖ "), 200)}`);
    const e = await emir(kod);
    if (!e) { yaz("  sunucuda emir YOK"); continue; }
    yaz(`  sunucuda emir: no ${e.siparis_no} · urun_id ${e.urun_id === null ? "BOŞ" : e.urun_id} · renk ${e.renk} · numuneMi ${e.nm} · modelId ${e.mid} · reçete satırı ${e.rs} · adımlar ${e.adim} · bedenler ${e.bm}`);
    const v = await isiVer(e.siparis_no); yaz(`  iş verme: ${kisa(v, 200)} → ${await kayit(e.id)}`);
    const t = await teslim(e.siparis_no); yaz(`  teslim: ${kisa(t, 500)}`);
    const at = (await c.query(`select a.ek -> 'verilenHammaddeler' v from public.uretim_atamalari a where a.uretim_id = $1`, [e.id])).rows.map((x) => JSON.stringify(x.v)); yaz(`  işin verilen hammaddeleri: ${at.join(" ; ")}`);
    yaz(`  sunucuda: ${await kayit(e.id)} · NUMUNE DERİ ${dOnce} → ${await deri()}`);
  }
  yaz(`\nsayfa hatası: ${JSON.stringify(a.hatalar)}`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-numune-emri-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
