#!/usr/bin/env node
// EKRAN · ESKİ İSTEMCİNİN (1.744.48 / 1.744.72) REÇETE RENGİ DEĞİŞTİRMESİ × PAKET R (30 Kasım; canlı gözlem bulgusu).
// Canlıda 1.744.48 + Paket R sürüm 9: Ürün kartı › Reçete'de bedensiz grubun hücresindeki hammadde rengi "Standart" → "Bej" değiştirilince
// stok kartı yazması KR081 ile reddedildi ("renk adı Bej ile kimliğin adı Standart çelişiyor"). Neden (160-urunkarti `bedensizRenkDegistir`):
// eski istemci satırı SİLİP kimliksiz kopyasını ekler ({...rest, renk: yeni}); kopya eski satırın renk kimliğini taşır. Sunucu yeni satırı
// eski satırla eşleştiremediği için "bayat kimlik" istisnası çalışmaz.
// Bu sınama eski istemcinin GERÇEK ekranıyla iki değişiklik yapar:
//   1 · "Standart" (yer tutucu adlı kayıt) → "Bej"      2 · "Siyah" → "Kahve" (yer tutucu olmayan, gerçek kayıt)
// Doğru davranış: kayıt kabul edilir; satırın renk kimliği YENİ ADDAN yeniden bulunur (Bej → r-bej, Kahve → r-kahve); öteki satırlar ve
// satır sayısı değişmez; "inceleme gerekiyor" kaydı oluşmaz.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_rcteski";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-standart', 'Standart', 'renk', true), ('r-bej', 'Bej', 'renk', true), ('r-kahve', 'Kahve', 'renk', true) on conflict (id) do nothing`);
  // Renk kayıtları Tanımlar'ın renk listesinde de olmalı: uygulama açılışta Tanımlar ile renk kayıtlarını eşitler, listede olmayanı pasife alır
  // (ilk koşuda sınama kurulumu bu yüzden Bej / Kahve'yi pasif bırakıp KR082 aldı — canlıda Bej Tanımlar'da tanımlı ve etkin).
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-standart","ad":"Standart","barkodKodu":"15"},{"id":"r-bej","ad":"Bej","barkodKodu":"16"},{"id":"r-kahve","ad":"Kahve","barkodKodu":"17"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Beden', 'desi', 920), ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Beden', 'desi', 921), ('h-tela', 'TELA', 'Hammadde', 'Deri', 'Beden', 'desi', 922)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri-std', 'h-deri', 'r-standart', null), ('v-deri-bej', 'h-deri', 'r-bej', null), ('v-astar-siyah', 'h-astar', 'r-siyah', null), ('v-astar-kahve', 'h-astar', 'r-kahve', null), ('v-tela-siyah', 'h-tela', 'r-siyah', null), ('v-tela-kahve', 'h-tela', 'r-kahve', null)`);
  // Mamulün iki rengi (Siyah, Taba) için de satır: ekran grubu "renk eksik" sormadan hücre seçicilerini çizer.
  // MAMUL_KIMLIKSIZ=1 (sürüm 11): satırlar CANLIDAKİ gibi mamul rengi kimliği TAŞIMAZ (canlı 83: 222 satırın 222'si M3, kimlik 0). Kimlikli
  // hâl (varsayılan) 1.744.71'in yazdığı satırı temsil eder; o satırı 1.744.48 / 1.744.72 eksik hücreye kopyalarsa sürüm 11'de yol 3
  // durur (r-yerine K4 ile aynı yol, kullanıcı kararıyla istisna genişletilmedi).
  // İLK DENEME (5de7526 koşusu) YETMEDİ: satırdan mamulRenkId çıkarılsa da 1.744.48 açılışta mamul rengi ADINI Tanımlar'ın düz renk
  // listesinde arayıp kimliği DAMGALIYOR (045-oku `renkKimlikleriniDamgala`) ve sonraki kayıtta yazıyor; model rengi "Siyah" düz bir renk
  // olduğu için kopya yine kaynağın kimliğini taşıdı. Canlıda model renkleri KOMBİNASYON ETİKETİDİR ("1068 - Siyah": stk_renk tur 'model',
  // Tanımlar renkKombinasyonlari) ve düz renk listesinde yoktur → damga tutmaz (canlı 83: mamul rengi kimliği dolu 0). Bu kip modeli öyle kurar.
  const MK = process.env.MAMUL_KIMLIKSIZ === "1";
  if (MK) {
    // Kombinasyonun renkleri Tanımlar'ın düz listesinde olmalı (yoksa uygulama etiketi "1058 - ?" yapar): Taba düz renk olarak eklenir.
    await c.query(`insert into public.stk_renk (id, ad, tur, kod, aktif) values ('k-1068', '1068 - Siyah', 'model', '1068', true), ('k-1058', '1058 - Taba', 'model', '1058', true), ('r-taba', 'Taba', 'renk', null, true) on conflict (id) do nothing`);
    await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-taba","ad":"Taba","barkodKodu":"18"}]'::jsonb) where id = 'tekil'`);
    await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkKombinasyonlari}', coalesce(veri -> 'renkKombinasyonlari', '[]'::jsonb) || '[{"id":"k-1068","kod":"1068","renkIdler":["r-siyah"]},{"id":"k-1058","kod":"1058","renkIdler":["r-taba"]}]'::jsonb) where id = 'tekil'`);
    await c.query(`update public.stk_varyant set renk_id = case renk_id when 'r-siyah' then 'k-1068' else 'k-1058' end where urun_id = 'ekr-bot' and renk_id in ('r-siyah', 'srenk-b0f70f1be079')`);
  }
  const MS = MK ? "1068 - Siyah" : "Siyah", MT = MK ? "1058 - Taba" : "Taba";
  const rs = (id, hid, had, renk, renkId, mr, mrId) => ({ id, hammaddeUrunId: hid, hammaddeAd: had, renk, renkId, beden: "Standart", mamulRenk: mr, ...(MK ? {} : { mamulRenkId: mrId }), mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 2, birim: "desi" });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    rs("rc-deri-s", "h-deri", "DERİ", "Standart", "r-standart", MS, "r-siyah"), rs("rc-deri-t", "h-deri", "DERİ", "Standart", "r-standart", MT, "srenk-b0f70f1be079"),
    rs("rc-astar-s", "h-astar", "ASTAR", "Siyah", "r-siyah", MS, "r-siyah"), rs("rc-astar-t", "h-astar", "ASTAR", "Siyah", "r-siyah", MT, "srenk-b0f70f1be079"),
    rs("rc-tela-s", "h-tela", "TELA", "Siyah", "r-siyah", MS, "r-siyah")])]);   // TELA yalnız Siyah model için: Taba hücresi eksik
  await c.query("commit");
  const recete = async () => (await c.query(`select x ->> 'hammaddeAd' h, x ->> 'mamulRenk' m, x ->> 'renk' renk, x ->> 'renkId' renk_id from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot' order by 1, 2`)).rows.map((r) => `${r.h}/${String(r.m).replace(/^[0-9]+ - /, "")}:${r.renk}:${r.renk_id}`).sort();
  const istekler = [];
  const a = await ekranAc(DB, { mudahale: async (s) => { s.on("response", async (r) => { const q = r.request(); if (!["GET", "HEAD", "OPTIONS"].includes(q.method()) && /rest\/v1\/urunler/.test(r.url())) { let g = ""; try { g = await r.text(); } catch (e) { /* */ } istekler.push({ durum: r.status(), kod: (g.match(/"code":"([^"]+)"/) || [])[1] || null, ileti: kisa(g, 260) }); } }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-recete-renk-eski-istemci · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  yaz(`  başlangıç reçete: ${JSON.stringify(await recete())}`);
  const kartAc = async () => {
    await O.modulAc(s, "Ürün Stok"); await s.waitForTimeout(1200);
    // Yenilemeden sonra kart sekmesi açık kalabilir: kart zaten görünüyorsa listeye tıklanmaz.
    if (!(await s.locator('[data-urun-karti="ekr-bot"]:visible').count())) { await s.getByText("Ekran Bot", { exact: false }).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1200); }
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); }); await s.waitForTimeout(1500);
  };
  // Bekleyen yazma, istekler dizisine yeni bir urunler yanıtı düşene kadar beklenir.
  const yanit = async (b) => { for (let i = 0; i < 40 && istekler.length === b; i += 1) await s.waitForTimeout(300); await s.waitForTimeout(1500); return istekler.slice(b); };
  // YOL 1 — "kartına sonradan renk eklendi" şeridi (160 `ata`): renksiz (Standart) satırlara mamul rengi başına hammadde rengi atanır.
  const eslemeyle = async (hammadde, mamulRengi, yeni) => {
    const sec = s.locator(`[data-recete-renk-eklendi="${hammadde}"] select[data-recete-renk-ata="${mamulRengi}"]`).first();
    if (!(await sec.count())) { yaz(`  (eşleme seçicisi yok: ${hammadde} / ${mamulRengi})`); return false; }
    const b = istekler.length; await sec.selectOption(yeni); return yanit(b);
  };
  // YOL 2 — reçete hücresindeki renk kutusu (ReceteRenkSecimi → `{...rest, renk}`): satır silinip kimliksiz kopyası eklenir.
  const kutuyla = async (eski, yeni) => {
    const kutu = s.locator(`[data-recete-renk-kutu="${eski}"]:visible`).first();
    if (!(await kutu.count())) { yaz(`  (renk kutusu yok: ${eski})`); return false; }
    await kutu.click(); await s.waitForTimeout(700);
    const b = istekler.length; await s.locator(`[data-recete-renk-secenek="${yeni}"]`).first().click(); return yanit(b);
  };
  // Gönderilemeyen / incelemedeki yazma: bekleyen defterindeki ve inceleme kaydındaki anahtarlar.
  const inceleme = () => s.evaluate(() => { const o = (k) => { try { return Object.keys(JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return ["?"]; } }; return [...o("bekleyen:yazma"), ...o("bekleyen:inceleme")].sort(); });
  // YOL 3 — eksik model renginin boş hücresi (160 satır 4249): başka model renginin satırı SİLİNMEDEN kopyalanır ({...rest, mamulRenk, renk}).
  const eksikHucreyle = async (hammadde, yeni) => {
    const ok = await s.evaluate((h) => { document.querySelectorAll("[data-sinama-hedef]").forEach((e) => e.removeAttribute("data-sinama-hedef"));
      const k = [...document.querySelectorAll('[data-recete-renk-kutu="bos"]')].filter((e) => e.offsetParent).find((e) => { let a = e; for (let i = 0; i < 14 && a; i += 1, a = a.parentElement) { const t = (a.textContent || "").trim(); if (t.startsWith(h)) return true; if (/^(DERİ|ASTAR|TELA)/.test(t) && !t.startsWith(h)) return false; } return false; });
      if (k) k.setAttribute("data-sinama-hedef", "1"); return !!k; }, hammadde);
    if (!ok) { yaz(`  (eksik hücre kutusu yok: ${hammadde})`); return false; }
    await s.locator("[data-sinama-hedef]").first().click(); await s.waitForTimeout(700);
    const b = istekler.length; await s.locator(`[data-recete-renk-secenek="${yeni}"]`).first().click(); return yanit(b);
  };

  yaz(`\n■ 1 · Ürün kartı › Reçete › DERİ şeridi "kartına sonradan renk eklendi": Siyah modeli için hammadde rengi "Bej" (Standart satır; canlıdaki durum)`);
  await kartAc(); const g1 = await eslemeyle("DERİ", MS, "Bej"); const r1 = await recete();
  yaz(`  giden: ${JSON.stringify(g1)} · bildirim: ${kisa(await toastlar(s), 200)}`); yaz(`  sunucudaki reçete: ${JSON.stringify(r1)} · inceleme kaydı: ${JSON.stringify(await inceleme())}`);
  k_("1 · kabul (HTTP 2xx, KR081 yok); DERİ/Siyah satırı Bej ve kimliği r-bej (yeni addan yeniden bulundu); DERİ/Taba ve ASTAR satırları değişmedi; inceleme kaydı yok",
     [!!g1 && g1.length > 0 && g1.every((x) => x.durum < 300), r1, await inceleme()],
     [true, ["ASTAR/Siyah:Siyah:r-siyah", "ASTAR/Taba:Siyah:r-siyah", "DERİ/Siyah:Bej:r-bej", "DERİ/Taba:Standart:r-standart", "TELA/Siyah:Siyah:r-siyah"], []]);

  yaz(`\n■ 2 · ASTAR hücresindeki renk kutusu: "Siyah" → "Kahve" (yer tutucu olmayan kayıt; kutu yalnız tıklanan hücreyi — Siyah modelinin satırını — değiştirir)`);
  await yenile(s); await s.waitForTimeout(1500); await kartAc(); const g2 = await kutuyla("Siyah", "Kahve"); const r2 = await recete();
  yaz(`  giden: ${JSON.stringify(g2)} · bildirim: ${kisa(await toastlar(s), 200)}`); yaz(`  sunucudaki reçete: ${JSON.stringify(r2)} · inceleme kaydı: ${JSON.stringify(await inceleme())}`);
  k_("2 · kabul; ASTAR/Siyah satırı Kahve ve kimliği r-kahve; ASTAR/Taba satırı (ekranda değiştirilmedi) aynen; satır sayısı 5; inceleme kaydı yok",
     // MAMUL_KIMLIKSIZ kipinde etiket sırası ("1058 - Taba" önce) değişir ve ilk görünen "Siyah" kutusu Taba modelinin hücresidir:
     // beklenti hangi sütunun tıklandığından bağımsızdır — iki ASTAR satırından TAM BİRİ Kahve / r-kahve, öteki aynen Siyah / r-siyah.
     [!!g2 && g2.length > 0 && g2.every((x) => x.durum < 300), MK ? r2.filter((x) => x.startsWith("ASTAR")).map((x) => x.split(":").slice(1).join(":")).sort() : r2.filter((x) => x.startsWith("ASTAR")), r2.length, await inceleme()],
     [true, MK ? ["Kahve:r-kahve", "Siyah:r-siyah"] : ["ASTAR/Siyah:Kahve:r-kahve", "ASTAR/Taba:Siyah:r-siyah"], 5, []]);

  yaz(`\n■ 3 · TELA'nın eksik Taba hücresi: hammadde rengi "Kahve" (Siyah model satırı silinmeden kopyalanır; kopya r-siyah kimliğini taşır)`);
  await yenile(s); await s.waitForTimeout(1500); await kartAc(); const g3 = await eksikHucreyle("TELA", "Kahve"); const r3 = await recete();
  yaz(`  giden: ${JSON.stringify(g3)} · bildirim: ${kisa(await toastlar(s), 200)}`); yaz(`  sunucudaki reçete: ${JSON.stringify(r3)} · inceleme kaydı: ${JSON.stringify(await inceleme())}`);
  k_("3 · kabul; yeni TELA/Taba satırı Kahve ve kimliği r-kahve; kaynak TELA/Siyah satırı değişmedi; satır sayısı 6; inceleme kaydı yok",
     [!!g3 && g3.length > 0 && g3.every((x) => x.durum < 300), r3.filter((x) => x.startsWith("TELA")), r3.length, await inceleme()], [true, ["TELA/Siyah:Siyah:r-siyah", "TELA/Taba:Kahve:r-kahve"], 6, []]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-recete-renk-eski-istemci-${surum()}-r${(await c.query("select public.rct_surum() s")).rows[0].s}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
