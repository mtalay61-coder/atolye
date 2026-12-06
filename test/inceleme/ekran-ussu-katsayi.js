#!/usr/bin/env node
// EKRAN · ÜSLÜ YAZILAN KÜÇÜK KATSAYI İLE GERÇEK TESLİM (5 Aralık, #400 bağımsız inceleme "kontrol edilemeyen": rct_sayi "5e-7" okuyor mu).
// JS 1e-6'dan küçük sayıyı üslü yazar (JSON.stringify(5e-7) = "5e-7"); reçete katsayısı istemciden sunucuya bu biçimde gider. Sunucu
// (`rct_sayi`, yerel şablondan okundu): jsonb SAYI "5e-7" → numeric 0.0000005 (doğru); METİN "5e-7" → null (desen üssü kabul etmez) →
// satır beklenmez. Bu sınama gerçek PostgreSQL + gerçek istemci ile barkod teslimi yapar ve yazılan stok hareketlerini okur:
//   U1 (S1) BANT 5e-7 (sayı, beden beden), IP 1.5e-7 (sayı, Tüm Bedenler), ETIKET 4.5e-7 (sayı) — R18: yuvarla6 → 0,000001 / 0 / 0
//   U2 (S2) BANT "5e-7" (METİN) — sunucu satırı beklemez, istemci tüketim yazar → ret beklenir (hiçbir şey yazılmaz; güvenli yön)
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg> [EKRAN_SABLON=b17_156_r18 | b17_156] node test/inceleme/ekran-ussu-katsayi.js
const path = require("path"), { execFileSync } = require("child_process"), fs = require("fs");
const { ekranAc, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b17_156_r18", DB = process.env.EKRAN_DB || `uk_${SABLON}`;
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };

(async () => {
  execFileSync("node", [path.join(__dirname, "ekran-tuketim-hassasiyet.js")], { env: { ...process.env, EKRAN_ASAMA: "hazirla", EKRAN_SABLON: SABLON, EKRAN_DB: DB }, stdio: "pipe" });
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("update public.cariler set barkod_kodu = 'PRS-T' where id = 'th-usta'");
  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  // Reçete: katsayılar jsonb içinde değiştirilir. Sayı olarak yazılan 5e-7 jsonb'de numeric saklanır; PostgREST istemciye JSON sayı verir.
  const kat = async (hid, deger) => c.query(`update public.urunler set recete = (select jsonb_agg(case when r ->> 'hammaddeUrunId' = $1 then jsonb_set(r, '{miktar}', $2::jsonb) else r end) from jsonb_array_elements(recete) r) where id = 'ekr-bot'`, [hid, deger]);
  console.log(`ekran-ussu-katsayi · istemci ${SURUM} · Paket R ${RS} · şablon ${SABLON}`);
  console.log(`  sunucu okuması: rct_sayi(5e-7 sayı) = ${(await c.query("select public.rct_sayi('5e-7'::jsonb)::text v")).rows[0].v} · rct_sayi("5e-7" metin) = ${(await c.query(`select coalesce(public.rct_sayi('"5e-7"'::jsonb)::text, 'null') v`)).rows[0].v}`);
  const hareket = async (no) => (await c.query(`select h.urun_id, h.miktar::text m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where f.uretim_id = $1 and not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and h.miktar < 0 order by h.urun_id, h.miktar`, [`th-${no.toLowerCase()}`])).rows;
  const tamam = async (no) => (await c.query("select count(*)::int n from public.uretim_atamalari where uretim_id = $1 and coalesce(tamamlandi_mi, false)", [`th-${no.toLowerCase()}`])).rows[0].n;
  const toplam = (rows, hid) => Math.round(rows.filter((r) => r.urun_id === hid).reduce((t, r) => t + Number(r.m), 0) * 1e6) / 1e6;

  const barkodTeslim = async (no) => {
    const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
    const kutu = s.locator('input[title="Barkod"]'); await kutu.fill("PRS-T"); await kutu.press("Enter"); await s.waitForTimeout(500);
    await kutu.fill(no); await kutu.press("Enter"); await s.waitForTimeout(6000);
    const g = await s.evaluate(() => { const k = document.querySelector("[data-barkod-gunluk]"); return k ? [...k.children].map((d) => d.textContent.replace(/\s+/g, " ").trim()) : []; });
    await a.tarayici.close(); return g;
  };

  // U1: sayı olarak üslü katsayılar
  await kat("h-bant", "5e-7"); await kat("h-ip", "1.5e-7"); await kat("h-etiket", "4.5e-7");
  console.log(`\n■ U1 · S1: BANT 5e-7 (beden beden), IP 1.5e-7 (Tüm Bedenler), ETIKET 4.5e-7 — sayı`);
  console.log(`  reçetede (jsonb): ${(await c.query(`select string_agg(distinct (r ->> 'hammaddeUrunId') || '=' || (r -> 'miktar')::text, ' ') v from public.urunler, jsonb_array_elements(recete) r where id = 'ekr-bot' and r ->> 'hammaddeUrunId' in ('h-bant','h-ip','h-etiket')`)).rows[0].v}`);
  const g1 = await barkodTeslim("S1"); const h1 = await hareket("S1");
  console.log(`  barkod: ${g1.slice(0, 2).join(" ‖ ")}`);
  console.log(`  yazılan tüketim: ${h1.map((r) => `${r.urun_id} ${r.m}`).join(" · ") || "yok"}`);
  const R18 = RS >= 18;
  k_("U1 teslim kaydedildi", await tamam("S1"), 1);
  // R18: BANT yuvarla6(5e-7) = 0,000001 × 8 çift = 0,000008 (beden beden 1+2+2+2+1); IP 1,5e-7 → 0 (satır yok); ETIKET 4,5e-7 → 0.
  // R17 (2 hane): üçü de 0 → satır yok. KOLI / TUTKAL / KUTU değişmedi (0,125 / 0,0416667 / 0,125).
  k_(`U1 BANT toplam (${R18 ? "0,000008" : "R17: 0"})`, toplam(h1, "h-bant"), R18 ? -0.000008 : 0);
  k_("U1 IP (1,5e-7) satırı yok", toplam(h1, "h-ip"), 0);
  k_("U1 ETIKET (4,5e-7) satırı yok", toplam(h1, "h-etiket"), 0);
  k_(`U1 KOLI 0,125 × 8 (${R18 ? "1" : "R17: 1,01"})`, toplam(h1, "h-koli"), R18 ? -1 : -1.01);
  if (R18) k_("U1 BANT beden satırları 0,000001 / 0,000002 (üs değil ondalık)", h1.filter((r) => r.urun_id === "h-bant").map((r) => r.m).sort(), ["-0.000001", "-0.000001", "-0.000002", "-0.000002", "-0.000002"].sort());

  // U2: METİN olarak üslü katsayı (sunucu okuyamaz → satırı beklemez; istemci Number("5e-7") ile tüketim yazar)
  await kat("h-bant", "\"5e-7\""); await kat("h-ip", "0.003"); await kat("h-etiket", "0.0625");
  console.log(`\n■ U2 · S2: BANT "5e-7" (METİN)`);
  const g2 = await barkodTeslim("S2"); const h2 = await hareket("S2");
  console.log(`  barkod: ${g2.slice(0, 2).join(" ‖ ")}`);
  console.log(`  yazılan tüketim: ${h2.map((r) => `${r.urun_id} ${r.m}`).join(" · ") || "yok"}`);
  if (R18) {
    k_("U2 sunucu reddetti: teslim YOK, hareket YOK, barkod \"KAYDEDİLMEDİ\"", [await tamam("S2"), h2.length, g2.some((x) => /KAYDEDİLMEDİ/.test(x))], [0, 0, true]);
  } else {
    // R17'de istemci 2 haneyle 5e-7 × adet = 0 → satır göndermez; sunucu da beklemez → teslim geçer.
    k_("U2 R17: teslim kaydedildi, BANT satırı yok", [await tamam("S2"), toplam(h2, "h-bant")], [1, 0]);
  }
  console.log(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(9); });
