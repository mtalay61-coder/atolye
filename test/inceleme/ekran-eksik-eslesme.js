#!/usr/bin/env node
// EKRAN · EKSİK EŞLEŞME: REÇETE KAYDI, ONAY, ÜRETİM AÇMA VE TESLİM (2 Aralık; istemci 1.744.100, Paket R sürüm 15).
// Kullanıcı: "Raporda eksik eşleşmeyle reçete kaydetme, üretim açma ve teslim davranışlarını açıkça belirt. Uyarı gözden kaçsa bile eksik
// eşleşme sessizce renksiz tüketimine dönüşmemeli; bunu testle göster. Mevcut hammadde kartlarının renk varyantlarını değiştirmeyi
// çözümün şartı yapma. Mevcut elle seçimler korunsun."
// Yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr15 = Paket R 15). Reçete ONAY kapısı AÇIK (test kancası kullanılmaz). Kurulum (canlı kurgu):
//   DENEME HAMMADDE (h-dh): Bej (r-bej) + renksiz varyant — kart DEĞİŞTİRİLMEZ. Stok: Bej 100, renksiz 100.
//   ASTAR (h-ast): Siyah + Beyaz — Siyah ve Taba'da hep Siyah kullanıldığı için "sabit malzeme" kuralıyla (değişmedi) yeni renge de Siyah gelir:
//   aynı adımda yeni renge bağlı BAŞKA bir hammadde — sunucunun adım (KR094) / ürün (KR095) kuralları bu durumda durmaz.
//   Ekran Bot reçetesi: Kesim → DENEME HAMMADDE (Siyah: Bej; Taba: kullanıcının ELLE seçtiği "Renksiz", kimliksiz) + ASTAR (Siyah, Taba: Siyah);
//   Dikim → yalnız DENEME HAMMADDE (Siyah: Bej; Taba: Renksiz).
//   O  reçete onaylanır (gerçek "Onayla")
//   R  ürün kartından "Beyaz" eklenir → DENEME HAMMADDE Beyaz için satır AÇILMAZ (Kesim, Dikim), ASTAR Beyaz açılır, eski satırlar AYNEN;
//      bildirim "DENEME HAMMADDE: eşleştirin"; reçete kaydedildi; onay "eksik"e düşer, "Onayla" pasif, eksik listesi DENEME HAMMADDE'yi söyler
//   U  Üretim › Yeni Üretim Siparişi · Ekran Bot · Beyaz → açılmaz (reçete tamamlanmadı), "Oluştur" pasif, kayıt yok
//   T1 UYARI GÖZDEN KAÇTI / KAPIDAN GEÇMİŞ ÜRETİM (doğrudan kayıt): Beyaz · Kesim 40×2 teslim → ASTAR Beyaz −2, mamul +2; DENEME HAMMADDE
//      HİÇ düşmez — renksiz varyant 100'de kalır (sessiz renksiz tüketim YOK). Kart bu hammaddeyi göstermez (reçetede satırı yok).
//   T2 aynı, Dikim 40×2 (adımın tek hammaddesi DENEME HAMMADDE, Beyaz satırı yok) → KR094 ile DURUR: fiş / stok yok.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr15", DB = "b12_eksikesl";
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
  yaz(`ekran-eksik-eslesme · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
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

  yaz(`\n■ R5 · Reçete sekmesi: kayıt, matris ve onay`);
  await receteSekmesi();
  op = await onayPaneli(); yaz(`  onay paneli: ${JSON.stringify(op)}`);
  const bosKutu = await s.evaluate(() => [...document.querySelectorAll('[data-recete-renk-kutu="bos"]')].filter((b) => b.offsetParent).length);
  const eksikBaslik = await s.evaluate(() => [...new Set((document.body.innerText.match(/\d+ renk eksik/g) || []))]);
  yaz(`  boş ("eşleştir…") hücre: ${bosKutu} · kart başlıkları: ${JSON.stringify(eksikBaslik)}`);
  k_("R5 · reçete KAYDEDİLDİ ama onay düştü: durum \"eksik\", \"Onayla\" pasif; eksik listesi DENEME HAMMADDE'nin Kesim ve Dikim'de Beyaz'ını söyler",
    [op && op.durum, op && op.onaylaPasif, (op ? op.eksikler : []).filter((t) => /DENEME HAMMADDE \((Kesim|Dikim)\): .*Beyaz rengi tanımsız/.test(t)).length], ["eksik", true, 2]);
  k_("R6 · matriste DENEME HAMMADDE'nin iki kartında Beyaz hücresi \"eşleştir…\"; başlık \"1 renk eksik\"", [bosKutu, eksikBaslik], [2, ["1 renk eksik"]]);

  yaz(`\n■ U · Üretim › Yeni Üretim Siparişi · Ekran Bot · ${beyazAdi} · 40 × 2`);
  const uretimSayisi = async () => Number((await c.query(`select count(*) n from public.uretim where urun_id = 'ekr-bot'`)).rows[0].n);
  const u0 = await uretimSayisi();
  // Test düzeneği (ortak.js) onay kapısını açık başlatır (eski senaryoların tohumları eksik); burada GERÇEK kapı ölçülür.
  await yenile(s); await s.waitForTimeout(1500); await s.evaluate(() => { window.__receteOnaySerbest = false; });
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.getByText("Yeni Üretim Siparişi").first().click(); await s.waitForTimeout(500);
  await s.locator("select:visible").first().selectOption("ekr-bot"); await s.waitForTimeout(400);
  await s.getByRole("button", { name: /Beyaz/ }).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(400);
  { const l = s.locator("label:visible", { has: s.locator(`span:text-is("40")`) }).locator("input[type=number]"); if (await l.count()) await l.first().fill("2"); }
  await s.waitForTimeout(300);
  const kapi = await s.evaluate(() => { const k = document.querySelector("[data-uretim-recete-kapisi]"); return k ? k.textContent.trim() : null; });
  const dug = s.locator("[data-uretim-olustur]:visible").first(); const pasif = await dug.isDisabled().catch(() => null);
  await dug.click({ force: true, timeout: 3000 }).catch(() => {}); await s.waitForTimeout(3000);
  yaz(`  kapı: ${JSON.stringify(kapi)} · Oluştur pasif: ${pasif}`);
  k_("U · üretim AÇILMADI: kapı reçetenin tamamlanmadığını ve DENEME HAMMADDE'nin Beyaz'ını söyler; \"Oluştur\" pasif; kayıt yok",
    [/reçete tamamlanmadan üretim açılamaz — DENEME HAMMADDE \((Kesim|Dikim)\): .*Beyaz rengi tanımsız/.test(kapi || ""), pasif, (await uretimSayisi()) - u0], [true, true, 0]);

  // T · UYARI GÖZDEN KAÇTI: açılış kapısından geçmiş bir Beyaz üretimi (doğrudan kayıt — onay kapısının dışındaki yollar: hurda telafisi,
  // modelhane numunesi, eski sürümle açılmış iş). Ölçülen: teslimde ne yazılır.
  const sw = new Client({ host: "localhost", database: DB, user: "postgres" }); await sw.connect();
  const olcu = (await sw.query(`select v.olcu_id from public.stk_varyant v where v.urun_id = 'ekr-bot' and v.renk_id = $1 order by 1`, [beyazId])).rows.map((x) => x.olcu_id);
  yaz(`\n  (Beyaz mamul varyantları ölçü: ${JSON.stringify(olcu)})`);
  await sw.query("begin"); await sw.query("set local session_replication_role = replica");
  for (const [no, proses] of [["BK", "Kesim"], ["BD", "Dikim"]]) { const id = `ub-${no.toLowerCase()}`;
    await sw.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', $3, $4::jsonb, $5, 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb, $6::jsonb, '2026-12-02T08:00:00.000Z')`,
      [id, no, proses, JSON.stringify({ renkId: beyazId, olcuIdleri: { 40: "b-40", 41: "b-41" } }), beyazAdi,
       JSON.stringify([{ proses, sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await sw.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, $3, null, '{"40": 2}'::jsonb, 2, true, '2026-12-02T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [`${id}-a`, id, proses]); }
  await sw.query("commit"); await sw.end();
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const uretimKartiAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const teslim = async (no, harita) => { await uretimKartiAc(no);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    if (!(await f.count())) { yaz(`  (${no}: teslim formu yok — ekranda: ${kisa(await s.evaluate(() => document.body.innerText), 300)})`); return ""; }
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { const b = basliklar[i]; await kutular.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(14); return gorulen.join(" ‖ "); };
  const uretimHareketi = async (no) => (await c.query(`select h.urun_id || ':' || coalesce(h.varyant_id, '?') || ' ' || sum(h.miktar)::float s from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where h.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by h.urun_id, h.varyant_id order by 1`, [`ub-${no.toLowerCase()}`])).rows.map((x) => x.s);
  const fisSayisi = async (no) => Number((await c.query(`select count(*) n from public.stk_fis where uretim_id = $1`, [`ub-${no.toLowerCase()}`])).rows[0].n);

  yaz(`\n■ T1 · kapıdan geçmiş Beyaz üretimi · Kesim 40 × 2 (adımda ASTAR Beyaz'a bağlı; DENEME HAMMADDE'nin Beyaz satırı YOK)`);
  const t1 = await teslim("BK", { 40: 2 }); yaz(`  teslim: ${kisa(t1, 300)}`);
  const h1 = await uretimHareketi("BK"); const st1 = await stokDurumu(); yaz(`  üretimin hareketleri: ${JSON.stringify(h1)} · hammadde stoğu: ${JSON.stringify(st1)}`);
  const mamul1 = h1.filter((x) => x.startsWith("ekr-bot:"));
  // Paket R sürüm 16 (KR098, AÇIK-8): adımın DENEME HAMMADDE grubu Beyaz'da eşleştirilmemiş → teslim (mamul, tüketim, atama) birlikte DURUR.
  // Sürüm 15'te kabul edilir ve DENEME HAMMADDE hiç düşmez (eksik tüketim — AÇIK-8'in kendisi).
  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  if (RS >= 16) k_("T1a · R16: teslim DURDU (KR098) — fiş / hareket yok; ekranda hammadde ve renk",
    [h1, await fisSayisi("BK"), /KR098: Reçetede "Kesim" adımında "DENEME HAMMADDE" için ".*Beyaz" rengi eşleştirilmemiş/.test(t1)], [[], 0, true]);
  else k_("T1a · R15: teslim kabul edildi (adımda Beyaz'a bağlı ASTAR satırı var): ASTAR −2, mamul +2 — DENEME HAMMADDE eksik tüketim (AÇIK-8)", [h1.filter((x) => x.startsWith("h-ast:")), mamul1.length === 1 && / 2$/.test(mamul1[0])], [["h-ast:v-ast-siyah -2"], true]);
  k_("T1b · DENEME HAMMADDE HİÇ düşmedi — renksiz varyant da Bej de başlangıçta (sessiz renksiz tüketim YOK)",
    [h1.filter((x) => x.startsWith("h-dh:")), st1["v-dh-rs"], st1["v-dh-bej"]], [[], stokOnce["v-dh-rs"], stokOnce["v-dh-bej"]]);

  yaz(`\n■ T2 · kapıdan geçmiş Beyaz üretimi · Dikim 40 × 2 (adımın tek hammaddesi DENEME HAMMADDE; Beyaz satırı YOK)`);
  const t2 = await teslim("BD", { 40: 2 }); yaz(`  teslim: ${kisa(t2, 400)}`);
  const h2 = await uretimHareketi("BD"); const st2 = await stokDurumu(); yaz(`  üretimin hareketleri: ${JSON.stringify(h2)} · fiş: ${await fisSayisi("BD")}`);
  k_("T2 · teslim DURDU (KR094): fiş yok, stok yok; renksiz varyant yine başlangıçta; ekranda neden",
    [h2, await fisSayisi("BD"), st2["v-dh-rs"], /KR094|adımının .*Beyaz.* rengine uyan satırı yok/.test(t2)], [[], 0, stokOnce["v-dh-rs"], true]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-eksik-eslesme-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
