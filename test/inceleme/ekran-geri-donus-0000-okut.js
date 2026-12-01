#!/usr/bin/env node
// EKRAN · GERİ DÖNÜŞ İSTEMCİSİ YENİ 0000 ETİKETLERİNİ OKUR MU (30 Kasım). Kullanıcı: "Geri dönüşü daha yüksek numarayla hazırla; yeni 0000
// etiketlerini okuyabildiğini gerçek okutma ekranında doğrula." Geri dönüş 1.744.77 = 1.744.48 kodu. Kullanım:
//   ISTEMCI_DIZIN=/home/user/atolye-g77 node test/inceleme/ekran-geri-donus-0000-okut.js
// Kurulum ekran-renksiz-barkod-okut ile aynı (canlıya göre: Tanımlar'da gerçek "Standart" kaydı, kod 21; renksiz varyantlar kimliksiz).
// Okutulan: aday 1.744.74+'nın bastığı YENİ renksiz etiketler (… 0000 …), geri dönüşün kendi bastığı ESKİ biçim (… 0021 …), Bej. Her işaretli
// satırın sunucuda TEK varyant kimliğine karşılık geldiği ayrıca sorgulanır. Kartın Barkodlar sekmesi geri dönüşün basacağı barkodu gösterir.
const fs = require("fs"), path = require("path");
const { ekranAc, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr11", DB = "b12_geri_donus_0000";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, kod, barkod_kodu, aktif) values ('r-std21', 'Standart', 'renk', '109', '21', true), ('r-bej', 'Bej', 'renk', '103', '15', true) on conflict (id) do nothing`);
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-36', '36', 'Beden', true) on conflict (id) do nothing`);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-std21","ad":"Standart","barkodKodu":"21","kod":"109"},{"id":"r-bej","ad":"Bej","barkodKodu":"15","kod":"103"}]'::jsonb),
    '{bedenler}', coalesce(veri -> 'bedenler', '[]'::jsonb) || '[{"id":"ro-36","ad":"36","tip":"Beden","barkodKodu":"88"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no) values ('dh1', 'RENKSIZ HAMMADDE', 'Hammadde', 'Beden', 'çift', 969), ('dh5', 'OLCULU HAMMADDE', 'Hammadde', 'Beden', 'çift', 950)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('v1-r', 'dh1', null, null, true), ('v1-b', 'dh1', 'r-bej', null, true), ('v5-r36', 'dh5', null, 'ro-36', true)`);
  await c.query("commit");
  const varyantKimligi = async (urun, olcuAd) => (await c.query(`select v.id from public.stk_varyant v left join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = $1 and v.aktif and v.renk_id is null and coalesce(o.ad, '') = $2`, [urun, olcuAd || ""])).rows.map((r) => r.id);
  const iz = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_varyant)::int v, (select count(*) from public.stk_hareket)::int h, (select count(*) from public.stk_fis)::int f`)).rows[0]);
  const a = await ekranAc(DB, {});
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-geri-donus-0000-okut · istemci ${surum()} (${ISTEMCI}) · PostgreSQL kipi (şablon ${SABLON})`);
  const i0 = await iz();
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
  yaz(`\n■ 1 · RENKSIZ HAMMADDE (stok no 969): YENİ 0000 etiketi (adayın basacağı) ve ESKİ 0021 (geri dönüşün bastığı)`);
  const y1 = await okut("900969000000"), e1 = await okut("900969002100"), b1 = await okut("900969001500");
  yaz(`  yeni 900969000000 → ${JSON.stringify(y1)}`); yaz(`  eski 900969002100 → ${JSON.stringify(e1)}`); yaz(`  Bej  900969001500 → ${JSON.stringify(b1)}`);
  k_("1 · yeni 0000 ve eski 0021 AYNI ürün + AYNI işaretli satır; sunucuda tek varyant (v1-r); Bej ayrı satır",
     [y1.urun, JSON.stringify(y1.isaretli) === JSON.stringify(e1.isaretli) && (y1.isaretli || []).length === 1, await varyantKimligi("dh1", ""), JSON.stringify(b1.isaretli) !== JSON.stringify(y1.isaretli)],
     ["RENKSIZ HAMMADDE", true, ["v1-r"], true]);
  yaz(`\n■ 2 · OLCULU HAMMADDE (stok no 950, renksiz · 36): yeni 0000·88 ve eski 0021·88`);
  const y2 = await okut("900950000088"), e2 = await okut("900950002188");
  yaz(`  yeni 900950000088 → ${JSON.stringify(y2)}`); yaz(`  eski 900950002188 → ${JSON.stringify(e2)}`);
  k_("2 · yeni ve eski etiket aynı ürün + aynı işaretli satır (36); sunucuda tek varyant (v5-r36)",
     [y2.urun, JSON.stringify(y2.isaretli) === JSON.stringify(e2.isaretli) && (y2.isaretli || []).length === 1, await varyantKimligi("dh5", "36")], ["OLCULU HAMMADDE", true, ["v5-r36"]]);
  yaz(`\n■ 3 · Geri dönüşün kartta basacağı barkod (ölçüm: 1.744.48 gibi renksizde Tanımlar'daki Standart kaydının kodu)`);
  await O.modulAc(s, "Stok"); await s.waitForTimeout(1200);
  await s.locator(`text="RENKSIZ HAMMADDE" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500);
  await s.locator('button:has-text("Barkodlar"):visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
  const kart = [...new Set(((await s.locator('[data-urun-karti="dh1"]:visible').first().innerText().catch(() => "")).match(/90\d{10}/g) || []))].sort();
  yaz(`  kart barkodları: ${JSON.stringify(kart)}`);
  // GERİ DÖNÜŞÜN KOD TABANI (1 Aralık): 1.744.77…1.744.91 geri dönüşleri 1.744.48 kodudur → renksizde 0021 basar. 1.744.93 ise 1.744.90
  // kodudur (yayındaki); 1.744.74+ renksizi 0000 basar. Taban, istemcinin SURUM_GECMISI'ndeki ilk kaydın "GERİ DÖNÜŞ … kod X ile aynıdır"
  // cümlesinden okunur; bulunamazsa eski beklenti (1.744.48).
  const gecmis = fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8");
  const taban = ((gecmis.match(/kod (1\.744\.\d+)(?: \(yayındaki\))? ile aynıdır/) || [])[1]) || "1.744.48";
  const yeniBasar = Number(taban.split(".")[2]) >= 74;
  yaz(`  geri dönüşün kod tabanı: ${taban} → renksizde ${yeniBasar ? "0000" : "0021"} basması beklenir`);
  k_(`3 · geri dönüş renksiz için ${yeniBasar ? "0000 basar (1.744.74+ davranışı, yayındaki 1.744.90 ile aynı)" : "0021 basar (1.744.48 davranışı)"}, Bej 0015`, [kart],
     [yeniBasar ? ["900969000000", "900969001500"] : ["900969001500", "900969002100"]]);
  k_("4 · okutma salt okumadır: sunucuda varyant / hareket / fiş sayıları AYNI", [await iz()], [i0]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-geri-donus-0000-okut-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
