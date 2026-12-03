#!/usr/bin/env node
// EKRAN · KR083 — EMİRDEKİ TEK KUTU RENGİ PELUR KAĞIDINA DA UYGULANIYOR MU (3 Aralık; salt yerel yeniden üretim, canlıya dokunmaz).
// Canlı bulgu: 10001 / 26160 D, 10001-3 Temizleme teslimi KR083 ile reddedildi; istekte Pelur Kağıdı satırı "Tanca" rengiyle gönderildi.
// Kullanıcı: "Aynı kurguyu yerelde yeniden üret; veri hatası mı istemci/sunucu uyumsuzluğu mu olduğunu kanıtla. Reçeteye Tanca ekleme, renk
// değiştirme, işi geri alma veya KR083'ü gevşetme." Bu dosya YALNIZ yerel kopya veritabanında (EKRAN_SABLON'dan) çalışır.
// Kurgu: Ekran Bot (Siyah), tek adım Temizleme (son adım: mamul girer). Reçete Temizleme:
//   KUTU  Ambalaj, ambalajDegisken: true, izinli [Tanca]; kartında Tanca rengi var
//   PELUR Ambalaj, kartında YALNIZ Beyaz; reçete rengi Beyaz — bayrağı durumdan duruma değişir
//   KOLI  Ambalaj, ambalajDegisken: false (sabit), Kahve
// Emirde ambalaj tercihi {"renk":"Tanca"} (üretim kartındaki kutu seçicisinin yazdığı biçim), P0'da tercih yok.
//   P0 tercih YOK, Pelur bayraksız         → herkes reçete rengi; kabul (önceki başarılı teslimlerin olası durumu)
//   P1 tercih Tanca, Pelur BAYRAKSIZ (eski reçete: tipten değişken sayılır)   → istemci Pelur'u Tanca gönderir → sunucu KR083 (3)
//   P2 tercih Tanca, Pelur değişken, izinli [Beyaz]                         → istemci Pelur'u Tanca gönderir → sunucu KR083
//   P3 tercih Tanca, Pelur ambalajDegisken: false (sabit)                   → Pelur Beyaz, Kutu Tanca; kabul
// Her reddedilen denemede: fiş, stok hareketi, atama (teslim), cari satırı ve bölüm tahakkuku aynı kalmalı.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b12_vosyr17", DB = "b12_kr083";
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const istekler = [];   // fis_kes istek gövdesindeki ambalaj satırları (hammadde · renk · ambalajRengi işareti)
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-temiz","ad":"Temizleme","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-tanca', 'Tanca', 'renk', true), ('r-beyaz', 'Beyaz', 'renk', true), ('r-kahve', 'Kahve', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Tanca","id":"r-tanca","barkodKodu":"63"},{"ad":"Beyaz","id":"r-beyaz","barkodKodu":"64"},{"ad":"Kahve","id":"r-kahve","barkodKodu":"65"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek) values ('kr-usta', 'Temiz Usta', 'Personel', '{}'::jsonb)`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 961),
    ('h-pelur', 'PELUR KAĞIDI', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 962), ('h-koli', 'KOLİ', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 963)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-kutu-t', 'h-kutu', 'r-tanca', null), ('v-pelur-b', 'h-pelur', 'r-beyaz', null), ('v-koli-k', 'h-koli', 'r-kahve', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-kutu-t', 'h-kutu', 100, 'Sayım', now()),
    ('a2', 'f-acilis', 'v-pelur-b', 'h-pelur', 100, 'Sayım', now()), ('a3', 'f-acilis', 'v-koli-k', 'h-koli', 100, 'Sayım', now())`);
  await c.query("commit");
  const sat = (id, h, had, renk, rid, x) => ({ id, eklemeId: `e-${id}`, hammaddeUrunId: h, hammaddeAd: had, renk, renkId: rid, beden: "Standart",
    mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: "Tüm Bedenler", proses: "Temizleme", miktar: 1, birim: "ad", ...(x || {}) });
  const recete = (pelurEk) => [
    sat("kutu", "h-kutu", "KUTU", "Tanca", "r-tanca", { ambalajDegisken: true, ambalajSecenekleri: ["Tanca"] }),
    sat("pelur", "h-pelur", "PELUR KAĞIDI", "Beyaz", "r-beyaz", pelurEk),
    sat("koli", "h-koli", "KOLİ", "Kahve", "r-kahve", { ambalajDegisken: false })];
  // [kod, açıklama, Pelur satırının ek alanları, ÜRETİM KARTINDAKİ seçiciden seçilecek renk | doğrudan emre yazılacak tercih (eski urunId'li biçim)]
  const DURUMLAR = [
    ["P1", "Pelur BAYRAKSIZ (eski reçete, tipten değişken) · kartta Tanca seçilir", {}, "Tanca"],
    ["P1b", "Pelur BAYRAKSIZ · kartta Beyaz seçilir (Pelur'un kendi rengi)", {}, "Beyaz"],
    ["P2", "Pelur değişken, izinli [Beyaz] · kartta Tanca seçilir", { ambalajDegisken: true, ambalajSecenekleri: ["Beyaz"] }, "Tanca"],
    ["P3", "Pelur SABİT (ambalajDegisken: false) · kartta Tanca seçilir", { ambalajDegisken: false }, "Tanca"],
    ["P4", "Pelur BAYRAKSIZ · emirde HAMMADDE BAĞLI tercih {renk: Tanca, urunId: KUTU} (eski biçim)", {}, { renk: "Tanca", urunId: "h-kutu" }]];
  const emirKur = async (kod, amb) => { const id = `kr-${kod.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu, ambalaj)
      values ($1, $2, $2, 'ekr-bot', 'Temizleme', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb,
              '[{"proses":"Temizleme","sira":1,"verildiMi":false,"tamamlandiMi":false}]'::jsonb, '2026-12-03T08:00:00.000Z', $3::jsonb)`, [id, kod, amb ? JSON.stringify(amb) : null]); };

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, { mudahale: async (s) => { await s.route("**/rpc/fis_kes**", (r) => {
    try { const g = JSON.parse(r.request().postData() || "{}"); const y_ = g.p || g;
      istekler.push(((y_.stok || {}).satirlar || []).filter((x) => /kutu|pelur|koli/.test(String(x.urunId || x.hammaddeUrunId || "")))
        .map((x) => `${x.urunId || x.hammaddeUrunId}:${x.renk || "-"}${x.ambalajRengi ? "(amb)" : ""}@${x.receteSatirId || "-"}`).join(" ")); } catch (e) { istekler.push("(okunamadı)"); }
    return r.fallback(); }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-kr083-pelur · istemci ${SURUM} · Paket R sürüm ${RS} · şablon ${SABLON}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const isiVer = async (no) => { await kartAc(no);
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("kr-usta");
    await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000); };
  const teslim = async (no) => { await kartAc(no);
    const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "(teslim formu yok)";
    const f = dug.locator("xpath=ancestor::div[.//table][1]"); const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill("2"); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await dug.click(); await izle(12); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  // SUNUCU KAYDI: bu emrin geçerli ambalaj hareketleri, fiş sayısı, atama durumu, verilen anahtarları, cari ve bölüm tahakkuku
  const kayit = async (kod) => { const id = `kr-${kod.toLowerCase()}`;
    const r = (await c.query(`select
        (select coalesce(string_agg(x, ' + ' order by x), '-') from (select p.ad || '/' || coalesce(rr.ad, '-') || ' ' || sum(h.miktar)::float || '@' || coalesce(h.ek ->> 'receteSatirId', 'bağsız') x
           from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id
           left join public.stk_renk rr on rr.id = v.renk_id where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad, rr.ad, h.ek ->> 'receteSatirId') t) st,
        (select count(*) filter (where not coalesce(iptal, false)) || '/' || count(*) from public.stk_fis where uretim_id = $1) fis,
        (select count(*) filter (where tamamlandi_mi) || '/' || count(*) from public.uretim_atamalari where uretim_id = $1) at,
        (select coalesce(string_agg(k, ',' order by k), '') from public.uretim_atamalari a, jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) k where a.uretim_id = $1) ver,
        (select count(*) from public.car_hareket where uretim_id = $1)::int cari,
        (select coalesce(jsonb_array_length(case when jsonb_typeof(ek -> 'bolumTahakkuklari') = 'array' then ek -> 'bolumTahakkuklari' end), 0) from public.uretim where id = $1)::int tah,
        (select md5(coalesce(string_agg(h.id || ':' || h.miktar, ',' order by h.id), '')) from public.stk_hareket h) tum_hareket`, [id])).rows[0];
    return r; };

  const ozet = [];
  for (const [kod, aciklama, pelurEk, secim] of DURUMLAR) {
    yaz(`\n■ ${kod} · ${aciklama}`);
    await c.query("begin"); await c.query("set local session_replication_role = replica");
    await c.query(`update public.urunler set proses_ucretleri = '{"Temizleme":5}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify(recete(pelurEk))]);
    await emirKur(kod, typeof secim === "object" ? secim : null); await c.query("commit");
    await isiVer(kod); const o = await kayit(kod); yaz(`  iş verildi · atama ${o.at} · verilen anahtarları: ${o.ver || "(yok)"}`);
    if (typeof secim === "string") {
      await kartAc(kod);
      const kutu = s.locator("[data-uretim-kutu-secimi]:visible").first();
      const metin = (await kutu.count()) ? kisa(await kutu.innerText(), 200) : "(seçici yok)";
      const secenek = (await kutu.count()) ? (await kutu.locator("option").allInnerTexts()).map((x) => kisa(x, 30)) : [];
      const kilit = await s.locator("[data-teslim-al]:visible").first().getAttribute("title").catch(() => null);
      yaz(`  kart: "${metin.split("seçin…")[0].trim()}" · seçenekler [${secenek.join(", ")}] · Teslim Al: ${kilit || "açık"}`);
      if (kod === "P1") k_("P1 · seçici İKİ hammaddeyi tek listede soruyor (KUTU, PELUR KAĞIDI), seçenekler iki kartın renklerinin birleşimi; Teslim Al kilitli",
        [/KUTU, PELUR KAĞIDI/.test(metin), secenek, kilit], [true, ["seçin…", "Kutusuz", "Tanca", "Beyaz"], "Kutu seçilmeden teslim alınamaz"]);
      if (kod === "P3") k_("P3 · sabit Pelur seçicide YOK (yalnız KUTU)", [/PELUR/.test(metin), /KUTU/.test(metin)], [false, true]);
      await kutu.locator("select").selectOption(secim); await s.waitForTimeout(2500);
    }
    const emirAmb = (await c.query(`select ambalaj from public.uretim where id = $1`, [`kr-${kod.toLowerCase()}`])).rows[0].ambalaj;
    yaz(`  emirdeki ambalaj tercihi: ${JSON.stringify(emirAmb)}`);
    const n0 = istekler.length; const t = await teslim(kod); const n = await kayit(kod);
    const istek = istekler.slice(n0).join(" ‖ ") || "(istek gönderilmedi)";
    yaz(`  teslim iletisi: ${kisa(t, 320)}`); yaz(`  fis_kes isteğindeki ambalaj satırları: ${istek}`);
    yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · iş ${n.at} · cari ${n.cari} · tahakkuk ${n.tah}`);
    const ret = /KR083/.test(t);
    const reddedildi = (neden) => {
      k_(`${kod} · sunucu KR083 ile reddetti (${neden})`, ret, true);
      k_(`${kod} · reddedilen denemede hiçbir şey yazılmadı: fiş, stok (tüm hareketler), iş, cari, tahakkuk aynı`, [n.st, n.fis, n.at, n.cari, n.tah, n.tum_hareket === o.tum_hareket],
        ["-", "0/0", "0/1", 0, 0, true]); };
    const kabul = (ad) => k_(ad, [ret, n.fis, n.at, n.st], [false, "1/1", "1/1", "Ekran Bot/Siyah 2@bağsız + KOLİ/Kahve -2@koli + KUTU/Tanca -2@kutu + PELUR KAĞIDI/Beyaz -2@pelur"]);
    if (kod === "P1" || kod === "P2") { k_(`${kod} · emre tek renk yazıldı ve istemci PELUR'u da Tanca (ambalaj işaretli) gönderdi`, [emirAmb, /h-pelur:Tanca\(amb\)@pelur/.test(istek)], [{ renk: "Tanca" }, true]);
      reddedildi("PELUR KAĞIDI Tanca"); }
    else if (kod === "P1b") { k_("P1b · Beyaz seçilince istemci KUTU'yu Beyaz gönderdi", [emirAmb, /h-kutu:Beyaz\(amb\)@kutu/.test(istek)], [{ renk: "Beyaz" }, true]);
      reddedildi("KUTU Beyaz"); }
    else if (kod === "P3") kabul("P3 · kabul: PELUR Beyaz (sabit), KUTU Tanca (seçim), KOLİ Kahve, tek fiş, iş teslim");
    else kabul("P4 · kabul: hammadde bağlı tercih yalnız KUTU'ya uygulandı, PELUR reçete rengi (Beyaz) — sunucu bu biçimi bugün de kabul ediyor");
    ozet.push(`${kod} ${ret ? "KR083" : (n.fis === "1/1" ? "kabul" : "?")}`);
  }
  // CANLI KURGU (10001 / 26160 D salt okur sonucu, 3 Aralık): üç ambalaj da değişken; KUTU ve PELUR satırlarında izinli renk YALNIZ
  // New Diamond, KOLİ satırında liste yok. ÜÇ kartta da hem New Diamond hem Tanca VAR. Tercih sipariş KALEMİNDEN (planlama emre kopyalar).
  // Beklenen: sipariş ekranının renk listesi (ambalajRenkSecenekleri = satırların BİRLEŞİMİ) Tanca'yı sunar — yalnız KOLİ'den gelir;
  // teslimde istemci Tanca'yı KUTU ve PELUR'a da uygular; sunucu KR083 (4) "izinli seçenekler arasında değil"; hiçbir şey yazılmaz.
  yaz(`\n■ CANLI · 3 değişken ambalaj (KUTU [New Diamond], PELUR [New Diamond], KOLİ listesiz), kartların hepsinde Tanca var, emirde Tanca (kalemden)`);
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"New Diamond","id":"r-nd","barkodKodu":"66"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-kutu-nd', 'h-kutu', 'r-nd', null), ('v-pelur-nd', 'h-pelur', 'r-nd', null),
    ('v-pelur-t', 'h-pelur', 'r-tanca', null), ('v-koli-nd', 'h-koli', 'r-nd', null), ('v-koli-t', 'h-koli', 'r-tanca', null)`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('c1', 'f-acilis', 'v-kutu-nd', 'h-kutu', 100, 'Sayım', now()),
    ('c2', 'f-acilis', 'v-pelur-nd', 'h-pelur', 100, 'Sayım', now()), ('c3', 'f-acilis', 'v-pelur-t', 'h-pelur', 100, 'Sayım', now()),
    ('c4', 'f-acilis', 'v-koli-nd', 'h-koli', 100, 'Sayım', now()), ('c5', 'f-acilis', 'v-koli-t', 'h-koli', 100, 'Sayım', now())`);
  const CANLI_RECETE = [
    sat("kutu", "h-kutu", "KUTU", "New Diamond", "r-nd", { ambalajDegisken: true, ambalajSecenekleri: ["New Diamond"] }),
    sat("pelur", "h-pelur", "PELUR KAĞIDI", "New Diamond", "r-nd", { ambalajDegisken: true, ambalajSecenekleri: ["New Diamond"] }),
    sat("koli", "h-koli", "KOLİ", "New Diamond", "r-nd", { ambalajDegisken: true })];
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify(CANLI_RECETE)]);
  await emirKur("CN", { renk: "Tanca" }); await c.query("commit");
  {
    await yenile(s); await s.waitForTimeout(1500);
    // Sipariş ekranının renk listesi bu fonksiyondan gelir (325 kAmbalajRenkleri). Tek kapsamlı pakette fonksiyon sayfada erişilebilirse ölçülür.
    const secenek = await s.evaluate(() => { try { if (typeof ambalajRenkSecenekleri !== "function") return null;
      const st = (window.__stok || null); return st ? ambalajRenkSecenekleri(st.find((x) => x.id === "ekr-bot"), st) : "stok-yok"; } catch (e) { return null; } }).catch(() => null);
    yaz(`  sipariş ekranı renk listesi (ambalajRenkSecenekleri): ${secenek == null ? "sayfadan okunamadı — kodla: KUTU [New Diamond] ∪ PELUR [New Diamond] ∪ KOLİ (liste yok → kartın tüm renkleri: New Diamond, Tanca) = New Diamond, Tanca" : JSON.stringify(secenek)}`);
    await isiVer("CN"); const o = await kayit("CN"); yaz(`  iş verildi · atama ${o.at} · verilen anahtarları: ${o.ver || "(yok)"}`);
    const n0 = istekler.length; const t = await teslim("CN"); const n = await kayit("CN"); const istek = istekler.slice(n0).join(" ‖ ") || "(istek gönderilmedi)";
    yaz(`  teslim iletisi: ${kisa(t, 320)}`); yaz(`  fis_kes isteğindeki ambalaj satırları: ${istek}`);
    yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · iş ${n.at} · cari ${n.cari} · tahakkuk ${n.tah}`);
    k_("CANLI · istemci Tanca'yı ÜÇ değişken ambalaja da uyguladı (KUTU, PELUR, KOLİ ambalaj işaretli Tanca)",
      [/h-kutu:Tanca\(amb\)@kutu/.test(istek), /h-pelur:Tanca\(amb\)@pelur/.test(istek), /h-koli:Tanca\(amb\)@koli/.test(istek)], [true, true, true]);
    k_("CANLI · sunucu KR083 (4) — izinli seçenekler arasında değil (kart rengi VAR, satır listesi izin vermiyor)", [/KR083/.test(t), /izinli seçenekler arasında değil/.test(t)], [true, true]);
    k_("CANLI · reddedilen denemede hiçbir şey yazılmadı: fiş, stok (tüm hareketler), iş, cari, tahakkuk aynı", [n.st, n.fis, n.at, n.cari, n.tah, n.tum_hareket === o.tum_hareket],
      ["-", "0/0", "0/1", 0, 0, true]);
    ozet.push(`CANLI ${/KR083/.test(t) ? "KR083" : "?"}`);
  }
  yaz(`\n  özet: ${ozet.join(" · ")}`);
  yaz(`  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kr083-pelur-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
