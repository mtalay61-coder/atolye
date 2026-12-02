#!/usr/bin/env node
// EKRAN · "BU RENKTE KULLANILMAZ" (2 Aralık; istemci 1.744.102 + Paket R sürüm 16, AÇIK-8).
// Kullanıcı: "Bilinçli 'bu renkte kullanılmaz' durumu gerekiyorsa bunu eksik eşleşmeden açıkça ayır; tahminle tüketim oluşturma."
// Kurgu `ekran-eksik-eslesme` ile aynı (DENEME HAMMADDE: Bej + renksiz kartı DEĞİŞTİRİLMEZ; Kesim: DH + ASTAR, Dikim: yalnız DH; reçete onaylı;
// karttan "Beyaz" eklenir → DH Beyaz hücreleri boş). Sonra:
//   K1 iki boş DH hücresinde "Bu renkte kullanılmaz" seçilir → satır kullanilmaz:true, renk boş, miktar 0; hücre "Kullanılmaz" (eşleştir… DEĞİL)
//   K2 onay: eksik kalmaz, "Onayla" açık → onaylanır
//   K3 Üretim › Yeni Üretim Siparişi · Beyaz (onay kapısı AÇIK) → açılır; adımlar Kesim, Dikim (kullanılmaz satırı adımı düşürmez)
//   K4 Kesim teslimi (R16) → kabul: ASTAR −2, DENEME HAMMADDE 0 (Bej de renksiz de başlangıçta) — tahminle tüketim YOK
//   K5 Dikim teslimi (adımın tek grubu kullanılmaz) → kabul, DENEME HAMMADDE 0 (KR094 / KR098 kullanılmaz satırını eksik saymaz)
//   K6 bir hücrede Kullanılmaz → Bej: işaret kalkar, miktar grubun tüketen satırından (1), renk Bej
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr16", DB = "b12_kullanilmaz";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const TABA = "srenk-b0f70f1be079";
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-dikim","ad":"Dikim","sira":2}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-bej', 'Bej', 'renk', true), ('r-beyaz', 'Beyaz', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Bej","id":"r-bej","barkodKodu":"13"},{"ad":"Beyaz","id":"r-beyaz","barkodKodu":"14"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-dh', 'DENEME HAMMADDE', 'Hammadde', 'Deri', 'Standart', 'ad', 930), ('h-ast', 'ASTAR', 'Hammadde', 'Astar', 'Standart', 'ad', 931)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-dh-bej', 'h-dh', 'r-bej', null), ('v-dh-rs', 'h-dh', null, null), ('v-ast-siyah', 'h-ast', 'r-siyah', null), ('v-ast-beyaz', 'h-ast', 'r-beyaz', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values
    ('a1', 'f-acilis', 'v-dh-bej', 'h-dh', 100, 'Sayım', now()), ('a2', 'f-acilis', 'v-dh-rs', 'h-dh', 100, 'Sayım', now()),
    ('a3', 'f-acilis', 'v-ast-siyah', 'h-ast', 100, 'Sayım', now()), ('a4', 'f-acilis', 'v-ast-beyaz', 'h-ast', 100, 'Sayım', now())`);
  const sat = (id, eklemeId, h, had, proses, mr, mrid, renk, rid) => ({ id, eklemeId, hammaddeUrunId: h, hammaddeAd: had, renk, ...(rid ? { renkId: rid } : {}), beden: "Standart",
    mamulRenk: mr, mamulRenkId: mrid, mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad" });
  const ilkRecete = [
    sat("k-dh-siyah", "e-k-dh", "h-dh", "DENEME HAMMADDE", "Kesim", "Siyah", "r-siyah", "Bej", "r-bej"),
    sat("k-dh-taba", "e-k-dh", "h-dh", "DENEME HAMMADDE", "Kesim", "Taba", TABA, "Standart", null),     // kullanıcının ELLE seçtiği Renksiz
    sat("k-ast-siyah", "e-k-ast", "h-ast", "ASTAR", "Kesim", "Siyah", "r-siyah", "Siyah", "r-siyah"),
    sat("k-ast-taba", "e-k-ast", "h-ast", "ASTAR", "Kesim", "Taba", TABA, "Siyah", "r-siyah"),
    sat("d-dh-siyah", "e-d-dh", "h-dh", "DENEME HAMMADDE", "Dikim", "Siyah", "r-siyah", "Bej", "r-bej"),
    sat("d-dh-taba", "e-d-dh", "h-dh", "DENEME HAMMADDE", "Dikim", "Taba", TABA, "Standart", null),
  ];
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify(ilkRecete)]);
  await c.query("commit");
  const recete = async () => (await c.query(`select x ->> 'id' id, x ->> 'hammaddeAd' h, x ->> 'proses' p, x ->> 'mamulRenk' mr, x ->> 'renk' renk, coalesce(x ->> 'renkId', '-') rid
      from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot' order by 3, 2, 4`)).rows;
  const stokDurumu = async () => Object.fromEntries((await c.query(`select h.varyant_id v, sum(h.miktar)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where h.urun_id in ('h-dh', 'h-ast') and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by 1 order by 1`)).rows.map((x) => [x.v, x.m]));
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-kullanilmaz · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  const kartAc = async () => {
    await yenile(s); await s.waitForTimeout(1500);
    await O.modulAc(s, "Ürün Stok"); await s.waitForTimeout(1200);
    if (!(await s.locator(`[data-urun-karti="ekr-bot"]:visible`).count())) { await s.locator(`text="Ekran Bot" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); }
  };
  const receteSekmesi = async () => { await kartAc(); await s.locator('button:has-text("Reçete"):visible').first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); };
  const onayPaneli = async () => s.evaluate(() => { const p = document.querySelector("[data-recete-onay]"); if (!p) return null;
    const d = p.querySelector("[data-recete-onayla]"); const l = p.querySelector("[data-recete-eksikleri]");
    return { durum: p.getAttribute("data-recete-onay"), onaylaPasif: d ? d.disabled : null, eksikler: l ? [...l.querySelectorAll("li")].map((x) => x.textContent.trim()) : [] }; });

  yaz(`\n■ O · reçete onaylanır (Beyaz eklenmeden önce tam reçete)`);
  await receteSekmesi();
  let op = await onayPaneli(); yaz(`  önce: ${JSON.stringify(op)}`);
  await s.locator("[data-recete-onayla]:visible").first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(3000);
  await receteSekmesi(); op = await onayPaneli(); yaz(`  sonra: ${JSON.stringify(op)}`);
  k_("O · reçete tam ve onaylandı", op && op.durum, "onayli");

  yaz(`\n■ R · Ekran Bot kartından "Beyaz" rengi eklenir (gerçek "Renk ekle" akışı)`);
  const once = await recete(); const stokOnce = await stokDurumu();
  await kartAc();
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^(Renkler|.*) ve (Bedenler|Boyutlar)/.test(x.textContent.trim()) && x.querySelector("[data-renk-baslik-sayim]")); if (b) b.click(); });
  await s.waitForTimeout(600);
  await s.locator("[data-kart-renk-ekle-ac]:visible").first().click({ timeout: 8000 }); await s.waitForTimeout(400);
  await s.locator("[data-kart-renk-arama]:visible").first().fill("Beyaz"); await s.waitForTimeout(300);
  await s.locator("[data-kart-renk-ekle]:visible").first().click({ timeout: 8000 });
  let toast = "";
  for (let i = 0; i < 50 && !toast; i++) { toast = await s.evaluate(() => (document.body.innerText.match(/[^\n]*eşleştirin[^\n]*/) || [""])[0]); if (!toast) await s.waitForTimeout(200); }
  yaz(`  bildirim: ${JSON.stringify(toast)}`);
  await s.waitForTimeout(2500);
  const sonra = await recete();
  const beyaz = sonra.filter((x) => /Beyaz$/.test(x.mr));
  const beyazAdi = (beyaz[0] || {}).mr || (await c.query(`select r.ad from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = 'ekr-bot' and r.ad like '%Beyaz' limit 1`)).rows.map((x) => x.ad)[0];
  const beyazId = (await c.query(`select v.renk_id from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = 'ekr-bot' and r.ad like '%Beyaz' limit 1`)).rows.map((x) => x.renk_id)[0] || null;
  yaz(`  yeni mamul rengi: ${beyazAdi} (${beyazId}) · Beyaz satırları: ${JSON.stringify(beyaz.map((x) => `${x.p}·${x.h}·${x.renk}/${x.rid}`))}`);
  k_("R1 · DENEME HAMMADDE için Beyaz satırı AÇILMADI (Kesim de Dikim de) — renksize kendiliğinden bağlanmadı; ASTAR sabit malzeme (Siyah) olarak açıldı",
    beyaz.map((x) => `${x.p}·${x.h}·${x.renk}/${x.rid}`), ["Kesim·ASTAR·Siyah/r-siyah"]);
  k_("R2 · mevcut satırlar (elle seçilen Taba → Renksiz dahil) AYNEN: id, ad, kimlik", sonra.filter((x) => !/Beyaz$/.test(x.mr)), once);
  // Bilinen görünüm kusuru (1.744.100): hammadde iki adımda boşsa adı iki kez yazılır ("DENEME HAMMADDE, DENEME HAMMADDE: eşleştirin").
  k_("R3 · uyarı: bildirim boş kalan hammaddeyi ADIYLA söyler", /DENEME HAMMADDE: eşleştirin/.test(toast), true);
  k_("R4 · hammadde kartları değişmedi (DENEME HAMMADDE hâlâ Bej + renksiz; varyant sayısı)",
    (await c.query(`select urun_id, count(*)::int n from public.stk_varyant where urun_id in ('h-dh','h-ast') group by 1 order by 1`)).rows.map((x) => `${x.urun_id}:${x.n}`), ["h-ast:2", "h-dh:2"]);

  const receteTam = async () => (await c.query(`select x ->> 'proses' p, x ->> 'mamulRenk' mr, coalesce(x ->> 'renk', '') renk, (x ->> 'miktar')::float m, coalesce(x ->> 'kullanilmaz', '-') k
      from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot' and x ->> 'hammaddeUrunId' = 'h-dh' and x ->> 'mamulRenk' like '%Beyaz' order by 1`)).rows.map((x) => `${x.p}|${x.renk}|${x.m}|${x.k}`);
  yaz(`\n■ K1 · DENEME HAMMADDE'nin iki boş Beyaz hücresinde "Bu renkte kullanılmaz"`);
  for (let i = 0; i < 2; i++) {
    await receteSekmesi();
    await s.locator('[data-recete-renk-kutu="bos"]:visible').first().click({ timeout: 8000 }); await s.waitForTimeout(400);
    await s.locator("[data-recete-kullanilmaz-sec]:visible").first().click({ timeout: 8000 }); await s.waitForTimeout(2500);
  }
  yaz(`  reçete (DH · Beyaz): ${JSON.stringify(await receteTam())}`);
  k_("K1a · iki satır işaretli: renk boş, miktar 0, kullanilmaz=true", await receteTam(), ["Dikim||0|true", "Kesim||0|true"]);
  await receteSekmesi();
  const kutular = await s.evaluate(() => [...document.querySelectorAll("[data-recete-renk-kutu]")].filter((b) => b.offsetParent).map((b) => `${b.getAttribute("data-recete-renk-kutu")}=${b.textContent.trim()}`));
  yaz(`  hücreler: ${JSON.stringify(kutular)}`);
  k_("K1b · hücre \"Kullanılmaz\" yazar, \"eşleştir…\" kalmadı", [kutular.filter((x) => x === "kullanilmaz=Kullanılmaz").length, kutular.filter((x) => x.startsWith("bos=")).length], [2, 0]);
  k_("K1c · DENEME HAMMADDE kartı değişmedi (Bej + renksiz)", (await c.query(`select count(*)::int n from public.stk_varyant where urun_id = 'h-dh'`)).rows[0].n, 2);

  yaz(`\n■ K2 · onay`);
  op = await onayPaneli(); yaz(`  önce: ${JSON.stringify(op)}`);
  k_("K2a · kullanılmaz hücre EKSİK sayılmaz: durum \"onaydan sonra değişti\" / \"onaysız\", Onayla açık", [["degisti", "onaysiz"].includes(op && op.durum), op && op.onaylaPasif], [true, false]);
  await s.locator("[data-recete-onayla]:visible").first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(3000);
  await receteSekmesi(); op = await onayPaneli();
  k_("K2b · reçete onaylandı", op && op.durum, "onayli");

  yaz(`\n■ K3 · Üretim › Yeni Üretim Siparişi · ${beyazAdi} · 40 × 2 (onay kapısı AÇIK)`);
  await yenile(s); await s.waitForTimeout(1500); await s.evaluate(() => { window.__receteOnaySerbest = false; });
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.getByText("Yeni Üretim Siparişi").first().click(); await s.waitForTimeout(500);
  await s.locator("select:visible").first().selectOption("ekr-bot"); await s.waitForTimeout(400);
  await s.getByRole("button", { name: /Beyaz/ }).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(400);
  { const l = s.locator("label:visible", { has: s.locator(`span:text-is("40")`) }).locator("input[type=number]"); if (await l.count()) await l.first().fill("2"); }
  await s.waitForTimeout(300);
  const kapi = await s.evaluate(() => { const k = document.querySelector("[data-uretim-recete-kapisi]"); return k ? k.textContent.trim() : null; });
  await s.locator("[data-uretim-olustur]:visible").first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(3500);
  const u = (await c.query(`select id, siparis_no, (select string_agg(y ->> 'proses', ',' order by (y ->> 'sira')::numeric) from jsonb_array_elements(proses_ilerleme) y) a
      from public.uretim where urun_id = 'ekr-bot' and renk like '%Beyaz' order by olusturuldu desc limit 1`)).rows[0] || {};
  yaz(`  kapı: ${JSON.stringify(kapi)} · üretim: ${JSON.stringify(u)}`);
  k_("K3 · üretim açıldı, kapı yok; adımlar Kesim, Dikim", [kapi, u.a || null], [null, "Kesim,Dikim"]);

  const sw = new Client({ host: "localhost", database: DB, user: "postgres" }); await sw.connect();
  await sw.query("begin"); await sw.query("set local session_replication_role = replica");
  for (const pr of ["Kesim", "Dikim"]) await sw.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, $3, null, '{"40": 2}'::jsonb, 2, true, now(), false, false, 0, '{}'::jsonb)`, [`${u.id}-${pr}`, u.id, pr]);
  await sw.query("commit"); await sw.end();
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const uretimKartiAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const teslim = async (no, harita) => { await uretimKartiAc(no);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    if (!(await f.count())) { yaz(`  (${no}: teslim formu yok — ekranda: ${kisa(await s.evaluate(() => document.body.innerText), 300)})`); return ""; }
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular2 = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular2.count()); i += 1) { const b = basliklar[i]; await kutular2.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular2.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(14); return gorulen.join(" ‖ "); };
  const hareket = async () => (await c.query(`select h.urun_id || ':' || coalesce(h.varyant_id, '?') || ' ' || sum(h.miktar)::float s from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where h.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) and h.urun_id like 'h-%' group by h.urun_id, h.varyant_id order by 1`, [u.id])).rows.map((x) => x.s);
  const tamam = async (pr) => (await c.query(`select tamamlandi_mi t from public.uretim_atamalari where id = $1`, [`${u.id}-${pr}`])).rows.map((x) => x.t)[0];

  yaz(`\n■ K4 · Kesim 40 × 2 teslimi (R16)`);
  const t4 = await teslim(u.siparis_no, { 40: 2 }); yaz(`  teslim: ${kisa(t4, 300)}`);
  const h4 = await hareket(); const st4 = await stokDurumu(); yaz(`  hareketler: ${JSON.stringify(h4)} · stok: ${JSON.stringify(st4)}`);
  k_("K4 · kabul; ASTAR −2, DENEME HAMMADDE HİÇ düşmedi (Bej / renksiz başlangıçta) — tahminle tüketim yok",
    [await tamam("Kesim"), h4, st4["v-dh-bej"], st4["v-dh-rs"]], [true, ["h-ast:v-ast-siyah -2"], stokOnce["v-dh-bej"], stokOnce["v-dh-rs"]]);
  yaz(`\n■ K5 · Dikim 40 × 2 teslimi (adımın tek grubu kullanılmaz)`);
  const t5 = await teslim(u.siparis_no, { 40: 2 }); yaz(`  teslim: ${kisa(t5, 300)}`);
  const st5 = await stokDurumu();
  k_("K5 · kabul (kullanılmaz satırı KR094 / KR098 için eksik değil); DENEME HAMMADDE yine 0", [await tamam("Dikim"), (await hareket()).filter((x) => x.startsWith("h-dh")), st5["v-dh-rs"]], [true, [], stokOnce["v-dh-rs"]]);

  yaz(`\n■ K6 · Kesim hücresinde Kullanılmaz → Bej`);
  await receteSekmesi();
  await s.locator('[data-recete-renk-kutu="kullanilmaz"]:visible').first().click({ timeout: 8000 }); await s.waitForTimeout(400);
  await s.locator('[data-recete-renk-secenek="Bej"]:visible').first().click({ timeout: 8000 }); await s.waitForTimeout(2500);
  const r6 = await receteTam(); yaz(`  reçete (DH · Beyaz): ${JSON.stringify(r6)}`);
  k_("K6 · bir hücre Bej'e döndü: işaret kalktı, miktar grubun tüketen satırından (1); öteki kullanılmaz kaldı",
    [r6.filter((x) => /\|Bej\|1\|-$/.test(x)).length, r6.filter((x) => /\|\|0\|true$/.test(x)).length], [1, 1]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kullanilmaz-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
