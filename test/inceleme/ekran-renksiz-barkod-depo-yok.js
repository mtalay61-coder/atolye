#!/usr/bin/env node
// EKRAN · KİMLİK DEPOSU OKUNAMADI — RENKSİZ BARKOD KORUMASI (v1.744.76, 30 Kasım). Kullanıcı: "Kimlik deposu okunamadığında barkodun
// belirsizlik koruması kalkıyor … PostgreSQL kipinde kimlikler doğrulanamıyorsa belirsiz satıra barkod basılmamalı ve okutma tahminle
// çözülmemeli. Depo okunamaması durumunu gerçek ekranda sına."
// Uygulama sunucunun kimlik tablolarını (stk_varyant / stk_renk / stk_olcu) açılışta okur; burada stk_varyant isteği HTTP 500 ile düşürülür
// (köprüden sonra kaydedilen müdahale önce çalışır) → depo kurulamaz. Kurulum ekran-renksiz-barkod-okut ile aynı (canlıya göre: Tanımlar'da
// gerçek "Standart" kaydı, kod 21). Beklenen: renksiz ve "Standart" adlı satırlar DOĞRULANAMAZ → kartta barkod yok, yeni 0000 ve eski 0021
// okutması çözülmez; gerçek renkler (Bej) etkilenmez; hiçbir şey yazılmaz. Karşılaştırma için aynı kurulum depo okunarak da açılır.
const fs = require("fs"), path = require("path");
const { ekranAc, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr11", DB = "b12_renksiz_depoyok";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, kod, barkod_kodu, aktif) values ('r-std21', 'Standart', 'renk', '109', '21', true), ('r-bej', 'Bej', 'renk', '103', '15', true) on conflict (id) do nothing`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-std21","ad":"Standart","barkodKodu":"21","kod":"109"},{"id":"r-bej","ad":"Bej","barkodKodu":"15","kod":"103"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no) values ('dh1', 'RENKSIZ HAMMADDE', 'Hammadde', 'Beden', 'çift', 969), ('dh2', 'STANDART KAYITLI', 'Hammadde', 'Beden', 'çift', 970)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('v1-r', 'dh1', null, null, true), ('v1-b', 'dh1', 'r-bej', null, true), ('v2-std', 'dh2', 'r-std21', null, true)`);
  await c.query("commit");
  const iz = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_varyant)::int v, (select count(*) from public.stk_hareket)::int h, (select count(*) from public.stk_fis)::int f`)).rows[0]);
  yaz(`ekran-renksiz-barkod-depo-yok · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON})`);

  const kos = async (depoYok) => {
    let dusen = 0;
    const a = await ekranAc(DB, { mudahale: depoYok ? async (s) => { await s.route(/\/rest\/v1\/stk_varyant(\?|$)/, (r) => { dusen += 1; return r.fulfill({ status: 500, contentType: "application/json", body: '{"code":"XX000","message":"sinama: kimlik deposu okunamadi"}' }); }); } : null });
    const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    await O.modulAc(s, "Depo"); await s.waitForTimeout(800);
    await s.locator('button:has-text("Okut"):visible').first().click(); await s.waitForTimeout(600);
    const okut = async (kod) => {
      const g = s.locator("[data-depo-okut-girdi]:visible").first(); await g.fill(kod); await g.press("Enter"); await s.waitForTimeout(700);
      return s.evaluate(() => {
        const sn = document.querySelector("[data-depo-okut-sonuc]"); const t = document.querySelector("[data-depo-okut-tanimsiz]");
        if (!sn) return { tanimsiz: !!t };
        const isaretli = [...sn.querySelectorAll("[data-depo-okut-satir]")].filter((tr) => tr.querySelector("td") && tr.querySelector("td").style.fontWeight === "700")
          .map((tr) => `${(tr.closest("[data-depo-okut-tablo]") || { getAttribute: () => "?" }).getAttribute("data-depo-okut-tablo")}/${tr.getAttribute("data-depo-okut-satir")}`);
        return { urun: sn.querySelector("[data-depo-okut-urun]").textContent.trim(), isaretli };
      });
    };
    const sonuc = { yeni: await okut("900969000000"), eski: await okut("900969002100"), bej: await okut("900969001500"), std: await okut("900970002100") };
    const kartBarkodlari = async (ad, id) => {
      await s.locator('button:has-text("Kapat"):visible').first().click({ timeout: 2000 }).catch(() => {});
      await O.modulAc(s, "Stok"); await s.waitForTimeout(1200);
      if (!(await s.locator(`[data-urun-karti="${id}"]:visible`).count())) { await s.locator(`text="${ad}" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); }
      await s.locator('button:has-text("Barkodlar"):visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
      const t = await s.locator(`[data-urun-karti="${id}"]:visible`).first().innerText().catch(() => "");
      return [...new Set(t.match(/90\d{10}/g) || [])].sort();
    };
    sonuc.kart1 = await kartBarkodlari("RENKSIZ HAMMADDE", "dh1"); sonuc.kart2 = await kartBarkodlari("STANDART KAYITLI", "dh2");
    sonuc.dusen = dusen; sonuc.hatalar = a.hatalar;
    await a.tarayici.close(); await a.k.kapat();
    return sonuc;
  };

  const i0 = await iz();
  yaz(`\n■ A · kimlik deposu OKUNDU (karşılaştırma)`);
  const A = await kos(false); yaz(`  ${JSON.stringify(A)}`);
  k_("A · renksiz: yeni 0000 ve eski 0021 aynı satır; Bej çözülür; Standart kaydına bağlı 0021 çözülür; kart: renksiz 0000 + Bej, Standart 0021",
     [A.yeni.isaretli, A.eski.isaretli, A.bej.isaretli, A.std.urun, A.kart1, A.kart2],
     [["Standart/Standart"], ["Standart/Standart"], ["Bej/Standart"], "STANDART KAYITLI", ["900969000000", "900969001500"], ["900970002100"]]);

  yaz(`\n■ B · kimlik deposu OKUNAMADI (stk_varyant HTTP 500)`);
  const B = await kos(true); yaz(`  ${JSON.stringify(B)}`);
  k_("B · stk_varyant isteği gerçekten düştü (en az 1)", [B.dusen > 0], [true]);
  k_("B · renksiz: yeni 0000 ve eski 0021 ÇÖZÜLMEZ (tahmin yok); Standart adlı (kayda bağlı) 0021 de doğrulanamaz → çözülmez",
     [!!B.yeni.tanimsiz, !!B.eski.tanimsiz, !!B.std.tanimsiz], [true, true, true]);
  k_("B · gerçek renk etkilenmez: Bej etiketi çözülür, kartta Bej barkodu durur; renksiz ve Standart satırına barkod BASILMAZ",
     [B.bej.isaretli, B.kart1, B.kart2], [["Bej/Standart"], ["900969001500"], []]);
  k_("okutma ve kart açma salt okumadır: sunucuda varyant / hareket / fiş sayıları AYNI", [await iz()], [i0]);
  yaz(`\n  sayfa hatası: A ${JSON.stringify(A.hatalar)} · B ${JSON.stringify(B.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-renksiz-barkod-depo-yok-${surum()}.txt`), satirlar.join("\n") + "\n");
  await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
