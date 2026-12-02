#!/usr/bin/env node
// EKRAN · BARKOD / ATÖLYE EKRANINDA BAŞARISIZ TESLİM (2 Aralık) — önce (1.744.106) / sonra (1.744.110).
// Kullanıcı: "barkod ekranında bütün başarısız teslimlerde yanlış başarı mesajını kaldırma düzeltmesi … yayın öncesinde test sonuçlarını görmek
// istiyorum." Önceden barkodlu atölye ekranı okutur okutmaz "… teslim edildi" yazıp işi "teslim edilenler"e ekliyordu; atölye ekranı teslim
// ekranını kapatıyordu — sunucu reddetse de. Kutu dışı nedenler sınanır:
//   R1 barkod · KR098 (Kesim adımında ASTAR kartı emrin rengine eşleştirilmemiş)   R2 barkod · ağ hatası (fis_kes isteği düşer)
//   R3 barkod · BAŞARILI teslim (geri uyum: "teslim edildi" yalnız burada)          R4 atölye · KR098 (teslim ekranı açık kalmalı)
// Her retten sonra stok, cari, atama, fiş sayısı AYNI olmalı (sunucu tek işlemde reddeder).
// Çalıştırma: ISTEMCI_DIZIN (test/test.html o sürümden), EKRAN_SABLON (vars. b12_vosyr17), PG ortamı.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b12_vosyr17", DB = "b12_bret";
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
// Beklenti KODDAN (geri dönüş 1.744.111 = 1.744.106 kodu, numarası adaydan büyük): teslim sonucu ekranlara taşınıyor mu
const YENI = fs.readFileSync(path.join(ISTEMCI, "src/079-uretim-teslim.jsx"), "utf8").includes("let sonTeslimHatasi");
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
let agKes = false, yanitKaybi = false;   // agKes: istek sunucuya ULAŞMAZ · yanitKaybi: sunucu işler, yanıt istemciye ulaşmaz
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-paket","ad":"Paket","sira":2}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"New Diamond","id":"r-nd","barkodKodu":"62"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek, barkod_kodu) values ('br-brk', 'Barkod Usta', 'Personel', '{}'::jsonb, 'P-BRK'), ('br-atl', 'Atolye Usta', 'Personel', '{}'::jsonb, 'P-ATL')`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 950),
    ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Standart', 'ad', 951), ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 952)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null), ('v-astar', 'h-astar', 'r-siyah', null), ('v-nd', 'h-kutu', 'r-nd', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-deri', 'h-deri', 100, 'Sayım', now()),
    ('a2', 'f-acilis', 'v-astar', 'h-astar', 100, 'Sayım', now()), ('a5', 'f-acilis', 'v-nd', 'h-kutu', 100, 'Sayım', now())`);
  const sat = (id, eklemeId, h, had, proses, renk, rid, mr, mrid, ek) => ({ id, eklemeId, hammaddeUrunId: h, hammaddeAd: had, renk, renkId: rid, beden: "Standart", mamulRenk: mr, mamulRenkId: mrid,
    mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad", ...(ek || {}) });
  // Kesim: DERİ Siyah'a eşleşmiş; ASTAR kartı YALNIZ Taba'ya eşleşmiş → Siyah emrin Kesim teslimi KR098 (kart açığı). Paket: KUTU (ND seçili emirde).
  await c.query(`update public.urunler set proses_ucretleri = '{"Kesim":4,"Paket":3}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    sat("d-s", "e-d", "h-deri", "DERİ", "Kesim", "Siyah", "r-siyah", "Siyah", "r-siyah"), sat("as-t", "e-a", "h-astar", "ASTAR", "Kesim", "Siyah", "r-siyah", "Taba", "srenk-b0f70f1be079"),
    sat("k-s", "e-k", "h-kutu", "KUTU", "Paket", "New Diamond", "r-nd", "Siyah", "r-siyah", { ambalajDegisken: true })])]);
  const URETIM = [["BR1", "Kesim", "br-brk"], ["BR2", "Paket", "br-brk"], ["BR3", "Paket", "br-brk"], ["AT1", "Kesim", "br-atl"], ["BR4", "Paket", "br-brk"], ["BR5", "Paket", "br-brk"]];
  for (const [no, adim, kisi] of URETIM) { const id = `br-${no.toLowerCase()}`;
    const pi = [{ proses: "Kesim", sira: 1, verildiMi: true, tamamlandiMi: adim === "Paket" }, { proses: "Paket", sira: 2, verildiMi: adim === "Paket", tamamlandiMi: false }];
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu, ambalaj)
      values ($1, $2, $2, 'ekr-bot', $3, '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb, $4::jsonb, '2026-12-02T08:00:00.000Z', '{"renk":"New Diamond"}'::jsonb)`,
      [id, no, adim, JSON.stringify(pi)]);
    if (adim === "Paket") await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, 'Kesim', $3, '{"40": 2}'::jsonb, 2, true, now(), true, false, 0, $4, '{}'::jsonb)`, [`${id}-k`, id, kisi, no]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, $3, $4, '{"40": 2}'::jsonb, 2, true, now(), false, false, 0, $5, '{}'::jsonb)`, [`${id}-a`, id, adim, kisi, no]); }
  await c.query("commit");

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, { mudahale: async (s, k) => { await s.route("**/rpc/fis_kes**", async (r) => {
    if (agKes) return r.abort("failed");
    if (!yanitKaybi) return r.fallback();
    yanitKaybi = false; const q = r.request();   // tek seferlik: sunucu (köprü) işler, yanıt düşer
    await k.__yanitla({ url: () => q.url(), method: () => q.method(), headers: () => q.headers(), postData: () => q.postData() });
    return r.abort("connectionreset"); }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-barkod-ret · istemci ${SURUM} (kod: ${YENI ? "düzeltilmiş — teslim sonucu ekrana taşınıyor" : "eski — sonuç beklenmiyor"}) · Paket R sürüm ${RS} · şablon ${SABLON}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const uretimAc = async () => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); };
  const durum = async (no) => { const id = `br-${no.toLowerCase()}`;
    const st = (await c.query(`select coalesce(string_agg(h.varyant_id || ':' || h.m, ',' order by h.varyant_id), '') x from (select h.varyant_id, sum(h.miktar)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by 1) h`)).rows[0].x;
    const ca = (await c.query(`select count(*)::int n, coalesce(sum(tutar), 0)::float t from public.car_hareket where not coalesce(iptal, false)`)).rows[0];
    const at = (await c.query(`select md5(string_agg(to_jsonb(a)::text, '' order by id)) h, count(*) filter (where tamamlandi_mi)::int t from public.uretim_atamalari a where uretim_id = $1`, [id])).rows[0];
    const fis = Number((await c.query(`select count(*) n from public.stk_fis`)).rows[0].n);
    return { st, cari: `${ca.n}:${ca.t}`, at: at.h, tamam: at.t, fis }; };
  const ayni = (o, n) => o.st === n.st && o.cari === n.cari && o.at === n.at && o.fis === n.fis;
  // BARKOD: personel barkodu → iş barkodu; ekran günlüğündeki satırlar ve "teslim edilenler" listesi okunur
  const barkod = async (isKod, { ayniEkran = false } = {}) => {
    if (!ayniEkran) { await uretimAc(); await s.locator('button:has-text("Barkod Okut"):visible').first().click(); await s.waitForTimeout(1200); }
    const kutu = s.locator('input[title="Barkod"]:visible').first();
    if (!ayniEkran) { await kutu.fill("P-BRK"); await kutu.press("Enter"); await s.waitForTimeout(700); }
    await kutu.fill(isKod); await kutu.press("Enter"); await izle(14);
    const metin = await s.evaluate(() => document.body.innerText);
    const satir = metin.split("\n").map((x) => x.trim()).filter((x) => x.startsWith(isKod + " · ") || x.startsWith(isKod + ":"));
    return { basari: satir.some((x) => /teslim edildi/.test(x)), basariSayisi: satir.filter((x) => /teslim edildi/.test(x)).length, ret: satir.find((x) => /KAYDEDİLMEDİ/.test(x)) || null, satir, toast: gorulen.join(" ‖ ") }; };
  // Bu üretimin GEÇERLİ fiş sayısı, ND kutu tüketimi, mamul girişi ve Paket işinin teslim durumu (çift teslim / tüketim ölçüsü)
  const cift = async (no) => { const id = `br-${no.toLowerCase()}`;
    const r_ = (await c.query(`select (select count(*) from public.stk_fis f where f.uretim_id = $1 and not coalesce(f.iptal, false))::int fis,
        (select coalesce(sum(h.miktar), 0) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and h.varyant_id = 'v-nd' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false))::float kutu,
        (select coalesce(sum(h.miktar), 0) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and h.urun_id = 'ekr-bot' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false))::float mamul,
        (select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari where uretim_id = $1 and proses = 'Paket')::int teslim,
        (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false))::int satir,
        (select count(*) from public.stk_fis f where f.uretim_id = $1)::int fis_tum,
        (select count(*) from public.car_hareket where uretim_id = $1 and not coalesce(iptal, false))::int cari`, [id])).rows[0];
    return `fiş ${r_.fis} (iptal dahil ${r_.fis_tum}) · stok satırı ${r_.satir} · ND ${r_.kutu} · mamul ${r_.mamul} · teslimli iş ${r_.teslim} · işçilik satırı ${r_.cari}`; };
  const TEK = "fiş 1 (iptal dahil 1) · stok satırı 2 · ND -2 · mamul 2 · teslimli iş 1 · işçilik satırı 1";
  const SIFIR = "fiş 0 (iptal dahil 0) · stok satırı 0 · ND 0 · mamul 0 · teslimli iş 0 · işçilik satırı 0";
  const atolye = async (unvan) => { await uretimAc(); await s.locator('button:has-text("Atölye Ekranı"):visible').first().click(); await s.waitForTimeout(1200);
    const ov = s.locator('div[style*="position: fixed"][style*="z-index: 200"]').last();
    await ov.locator("button", { hasText: unvan }).first().click(); await s.waitForTimeout(1000);
    await ov.locator("xpath=.//span[normalize-space(text())='Teslim Et']/ancestor::div[2]//button[contains(., 'Kesim')]").first().click(); await s.waitForTimeout(1000);
    await ov.locator("button", { hasText: "Bitti" }).last().click(); await izle(14);
    return { acik: (await ov.locator("button", { hasText: "Bitti" }).count()) > 0, toast: gorulen.join(" ‖ ") }; };

  yaz(`\n■ R1 · barkod · KR098 (Kesim'de ASTAR kartı Siyah'a eşleştirilmemiş)`);
  let o = await durum("BR1"); let r = await barkod("BR1"); let n = await durum("BR1");
  yaz(`  ekran günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 200)))}`); yaz(`  bildirim: ${kisa(r.toast, 220)}`);
  k_("R1 · sunucu reddetti (KR098); stok, cari, atama, fiş AYNI", [/KR098/.test(r.toast), ayni(o, n)], [true, true]);
  k_(YENI ? "R1 · SONRA: \"teslim edildi\" YOK; \"TESLİM KAYDEDİLMEDİ\" + KR098 nedeni" : "R1 · ÖNCE (kusur): ret olduğu hâlde \"teslim edildi\" yazdı", [r.basari, !!(r.ret && /KR098/.test(r.ret))], YENI ? [false, true] : [true, false]);

  yaz(`\n■ R2 · barkod · AĞ HATASI (fis_kes isteği düşürülür)`);
  agKes = true; o = await durum("BR2"); r = await barkod("BR2"); n = await durum("BR2"); agKes = false;
  yaz(`  ekran günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 200)))}`); yaz(`  bildirim: ${kisa(r.toast, 220)}`);
  k_("R2 · kaydedilmedi; stok, cari, atama, fiş AYNI; bu üretimde fiş / stok satırı / cari satırı YOK", [/kaydedilemedi/i.test(r.toast), ayni(o, n), await cift("BR2")], [true, true, SIFIR]);
  k_(YENI ? "R2 · SONRA: \"teslim edildi\" YOK; \"TESLİM KAYDEDİLMEDİ\" yazıldı" : "R2 · ÖNCE (kusur): ağ hatasında \"teslim edildi\" yazdı", [r.basari, !!r.ret], YENI ? [false, true] : [true, false]);

  yaz(`\n■ R2b · barkod · bağlantı DÜZELDİKTEN sonra aynı işi yeniden okutma (aynı ekran)`);
  r = await barkod("BR2", { ayniEkran: true }); yaz(`  ekran günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 160)))}`);
  k_(`R2b · tek teslim: 1 fiş, ND −2, mamul +2, iş teslim alındı, 1 işçilik satırı; "teslim edildi" ${YENI ? "bir kez" : "İKİ kez (biri R2'nin yanlış iletisi)"}`, [await cift("BR2"), r.basariSayisi], [TEK, YENI ? 1 : 2]);

  yaz(`\n■ R5 · barkod · YANIT KAYBI (sunucu kaydetti, yanıt istemciye ulaşmadı) → aynı ekranda yeniden okutma`);
  yanitKaybi = true; r = await barkod("BR4"); const r5a = await cift("BR4");
  yaz(`  1. okutma günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 200)))}`); yaz(`  bildirim: ${kisa(r.toast, 200)}`); yaz(`  sunucuda: ${r5a}`);
  // Yanıt düşünce uygulama AYNI istek anahtarıyla kendiliğinden yeniden dener; sunucu ikinci kez yazmaz, ilk fişi döndürür → başarı DOĞRULANMIŞTIR.
  k_("R5a · otomatik yeniden deneme (aynı istek anahtarı) sunucunun kaydını doğruladı: \"teslim edildi\" bir kez, sunucuda tek fiş", [r.basariSayisi, r5a], [1, TEK]);
  const r5ekran = r; r = await barkod("BR4", { ayniEkran: true }); const r5b = await cift("BR4");
  yaz(`  2. okutma günlüğü (yeni satırlar): ${JSON.stringify(r.satir.slice(0, r.satir.length - r5ekran.satir.length).map((x) => kisa(x, 200)))}`);
  k_("R5c · ikinci okutma yeni \"teslim edildi\" YAZMADI", r.basariSayisi, r5ekran.basariSayisi); yaz(`  bildirim: ${kisa(r.toast, 220)}`); yaz(`  sunucuda: ${r5b}`);
  k_("R5b · yeniden okutmada ÇİFT TESLİM / TÜKETİM YOK: 1 fiş, ND −2, mamul +2, 1 işçilik satırı", r5b, TEK);

  yaz(`\n■ R6 · barkod · YANIT KAYBI → sayfa yenilenip yeniden okutma`);
  yanitKaybi = true; r = await barkod("BR5"); yaz(`  1. okutma günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 160)))}`);
  r = await barkod("BR5"); const r6 = await cift("BR5"); yaz(`  yenileme sonrası günlük: ${JSON.stringify(r.satir.map((x) => kisa(x, 200)))}`); yaz(`  sunucuda: ${r6}`);
  k_("R6 · yenilemeden sonra çift teslim / tüketim YOK; iş teslim alınmış görünür", r6, TEK);

  yaz(`\n■ R3 · barkod · BAŞARILI teslim (Paket, kutu New Diamond)`);
  o = await durum("BR3"); r = await barkod("BR3"); n = await durum("BR3");
  yaz(`  ekran günlüğü: ${JSON.stringify(r.satir.map((x) => kisa(x, 200)))}`); yaz(`  bildirim: ${kisa(r.toast, 220)}`);
  k_("R3 · kabul: \"teslim edildi\" yazıldı, ret satırı yok, iş teslim alındı, kayıt değişti", [r.basari, r.ret, n.tamam - o.tamam, ayni(o, n)], [true, null, 1, false]);

  yaz(`\n■ R4 · ATÖLYE ekranı · KR098`);
  o = await durum("AT1"); r = await atolye("Atolye Usta"); n = await durum("AT1"); yaz(`  bildirim: ${kisa(r.toast, 220)}`);
  k_("R4 · sunucu reddetti (KR098); kayıt AYNI", [/KR098/.test(r.toast), ayni(o, n)], [true, true]);
  k_(YENI ? "R4 · SONRA: teslim ekranı AÇIK kaldı (fiş basılmaz)" : "R4 · ÖNCE (kusur): ret olduğu hâlde teslim ekranı kapandı", r.acik, YENI);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-barkod-ret-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
