#!/usr/bin/env node
// EKRAN · RENKSİZ BARKOD 0000 — GERÇEK OKUTMA EKRANI (v1.744.74, 30 Kasım). Kullanıcı: "Eski 0021 etiketinin ve yeni barkodun aynı varyant
// kimliğine ulaştığını gerçek okutma ekranında doğrula. 0000 kodunun başka varyantla çakışmadığını ve gerçek 'Standart' renk kaydına bağlı
// barkodların değişmediğini kontrol et. Yalnız birim testiyle tamamlandı sayma."
// PostgreSQL kipi (gerçek köprü, sunucu kimlikleri). Kurulum canlıya göre (88/89): Tanımlar'da gerçek "Standart" kaydı (kod 21); renksiz
// varyantlar kimliksiz. Okutma: Depo › Okut, kod kutuya yazılıp Enter (USB okuyucu da klavye gibi yazar). Ekranın işaretlediği satır
// (kalın) ürün + renk / ölçü olarak okunur; o satıra sunucuda TEK bir varyant kimliği karşılık geldiği ayrıca sorgulanır.
const fs = require("fs"), path = require("path");
const { ekranAc, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr11", DB = "b12_renksiz_barkod";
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
  // dh1 renksiz + Bej (DENEME HAMMADDE gibi) · dh5 ölçülü renksiz (FUSPET / SÜNGER gibi) · dh2 gerçek "Standart" kaydına KİMLİKLE bağlı
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no) values ('dh1', 'RENKSIZ HAMMADDE', 'Hammadde', 'Beden', 'çift', 969), ('dh5', 'OLCULU HAMMADDE', 'Hammadde', 'Beden', 'çift', 950), ('dh2', 'STANDART KAYITLI', 'Hammadde', 'Beden', 'çift', 970), ('dh7', 'IKILI HAMMADDE', 'Hammadde', 'Beden', 'çift', 973), ('dh6', 'YETIM KIMLIK', 'Hammadde', 'Beden', 'çift', 975)`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-std-yetim', 'Standart', 'renk', true) on conflict (id) do nothing`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('v1-r', 'dh1', null, null, true), ('v1-b', 'dh1', 'r-bej', null, true), ('v5-r36', 'dh5', null, 'ro-36', true), ('v2-std', 'dh2', 'r-std21', null, true), ('v7-r', 'dh7', null, null, true), ('v7-std', 'dh7', 'r-std21', null, true), ('v6-y', 'dh6', 'r-std-yetim', null, true)`);
  await c.query("commit");
  const varyantKimligi = async (urun, renksiz, renkId, olcuAd) => (await c.query(
    `select v.id from public.stk_varyant v left join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = $1 and v.aktif
       and (case when $2 then v.renk_id is null else v.renk_id = $3 end) and coalesce(o.ad, '') = $4`, [urun, renksiz, renkId, olcuAd || ""])).rows.map((r) => r.id);
  const iz = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_varyant)::int v, (select count(*) from public.stk_hareket)::int h, (select count(*) from public.stk_fis)::int f`)).rows[0]);

  const a = await ekranAc(DB, {});
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-renksiz-barkod-okut · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON})`);
  const i0 = await iz();
  await O.modulAc(s, "Depo"); await s.waitForTimeout(800);
  await s.locator('button:has-text("Okut"):visible').first().click(); await s.waitForTimeout(600);
  const okut = async (kod) => {
    const g = s.locator("[data-depo-okut-girdi]:visible").first(); await g.fill(kod); await g.press("Enter"); await s.waitForTimeout(700);
    return s.evaluate(() => {
      const sn = document.querySelector("[data-depo-okut-sonuc]"); const t = document.querySelector("[data-depo-okut-tanimsiz]");
      if (!sn) return { tanimsiz: t ? t.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "(sonuç yok)" };
      const isaretli = [...sn.querySelectorAll("[data-depo-okut-satir]")].filter((tr) => tr.querySelector("td") && tr.querySelector("td").style.fontWeight === "700")
        .map((tr) => `${(tr.closest("[data-depo-okut-tablo]") || { getAttribute: () => "?" }).getAttribute("data-depo-okut-tablo")}/${tr.getAttribute("data-depo-okut-satir")}`);
      return { urun: sn.querySelector("[data-depo-okut-urun]").textContent.trim(), isaretli };
    });
  };

  yaz(`\n■ 1 · RENKSIZ HAMMADDE (stok no 969, renksiz + Bej): yeni 0000 ve ESKİ 0021 etiketi`);
  const y1 = await okut("900969000000"), e1 = await okut("900969002100"), b1 = await okut("900969001500");
  yaz(`  yeni 900969000000 → ${JSON.stringify(y1)}`); yaz(`  eski 900969002100 → ${JSON.stringify(e1)}`); yaz(`  Bej  900969001500 → ${JSON.stringify(b1)}`);
  const vk1 = await varyantKimligi("dh1", true, null, "");
  yaz(`  sunucuda bu satırın (dh1 · renksiz · ölçüsüz) varyant kimliği: ${JSON.stringify(vk1)}`);
  k_("1 · yeni ve eski etiket AYNI ürün ve AYNI işaretli satıra çıkar; o satır sunucuda TEK varyant (v1-r); Bej ayrı satır",
     [y1.urun === e1.urun && y1.urun === "RENKSIZ HAMMADDE", JSON.stringify(y1.isaretli) === JSON.stringify(e1.isaretli) && y1.isaretli.length === 1, vk1, JSON.stringify(b1.isaretli) !== JSON.stringify(y1.isaretli)],
     [true, true, ["v1-r"], true]);

  yaz(`\n■ 2 · OLCULU HAMMADDE (stok no 950, renksiz · 36): yeni 0000·88 ve eski 0021·88`);
  const y2 = await okut("900950000088"), e2 = await okut("900950002188");
  yaz(`  yeni 900950000088 → ${JSON.stringify(y2)}`); yaz(`  eski 900950002188 → ${JSON.stringify(e2)}`);
  const vk2 = await varyantKimligi("dh5", true, null, "36");
  k_("2 · yeni ve eski etiket aynı ürün + aynı işaretli satır (36); sunucuda tek varyant (v5-r36)",
     [y2.urun === e2.urun && y2.urun === "OLCULU HAMMADDE", JSON.stringify(y2.isaretli) === JSON.stringify(e2.isaretli) && y2.isaretli.length === 1, vk2], [true, true, ["v5-r36"]]);

  yaz(`\n■ 3 · STANDART KAYITLI (stok no 970, gerçek "Standart" kaydına KİMLİKLE bağlı): 0021 barkodu değişmez, 0000 hiçbir varyanta çıkmaz`);
  const s3 = await okut("900970002100"), z3 = await okut("900970000000");
  yaz(`  0021 900970002100 → ${JSON.stringify(s3)}`); yaz(`  0000 900970000000 → ${JSON.stringify(z3)}`);
  const vk3 = await varyantKimligi("dh2", false, "r-std21", "");
  k_("3 · 0021 → STANDART KAYITLI (tek işaretli satır, sunucuda v2-std); 0000 → ürün sonucu YOK (tanımsız)", [s3.urun, (s3.isaretli || []).length, vk3, !!z3.tanimsiz], ["STANDART KAYITLI", 1, ["v2-std"], true]);

  yaz(`\n■ 4 · 0000 başka ürünün varyantına çıkmaz: var olmayan stok numarası ve renksizi olmayan ürün`);
  const z4 = await okut("900971000000");
  k_("4 · 900971000000 (stok no 971 yok) → tanımsız", [!!z4.tanimsiz], [true]);

  yaz(`\n■ 4b · IKILI HAMMADDE (stok no 973): aynı ürün + ölçüde renksiz VE gerçek "Standart" kaydına bağlı varyant. 1.744.73'e kadar ikisinin barkodu AYNIYDI (… 0021 …)`);
  const e7 = await okut("900973002100"), y7 = await okut("900973000000");
  yaz(`  eski 0021 900973002100 → ${JSON.stringify(e7)}`); yaz(`  yeni 0000 900973000000 → ${JSON.stringify(y7)}`);
  // GERÇEK VERİ YOLU: istemcinin okuduğu `varyantlar` görünümü ADLA gruplar → v7-r ve v7-std istemcide TEK satır (renk_id r-std21,
  // kimlik_sayisi 2, varyant_id boş). Renksiz ayrı satır olarak istemcide YOK; birim testindeki iki ayrı nesne gerçek yolda oluşmaz.
  const gorunum7 = (await c.query(`select renk, renk_id, kimlik_sayisi, varyant_id from public.varyantlar where urun_id = 'dh7'`)).rows;
  yaz(`  istemcinin okuduğu görünüm satırı: ${JSON.stringify(gorunum7)} · sunucu varyantları: ${JSON.stringify([...(await varyantKimligi("dh7", true, null, "")), ...(await varyantKimligi("dh7", false, "r-std21", ""))])}`);
  k_("4b · BEKLENEN (1.744.75): eski 0021 de yeni 0000 da ÇÖZÜLMEZ (ürün sonucu yok) — iki sunucu varyantından birine sessizce yönelmez; görünümde tek satır, kimlik_sayisi 2",
     [!!e7.tanimsiz, !!y7.tanimsiz, gorunum7.length, gorunum7[0] && gorunum7[0].kimlik_sayisi], [true, true, 1, 2]);

  yaz(`\n■ 4c · YETIM KIMLIK (stok no 975, renk kimliği dolu ama Tanımlar'da yok): 0000 ve 0021 okutması`);
  const y6 = await okut("900975000000"), e6 = await okut("900975002100");
  yaz(`  0000 900975000000 → ${JSON.stringify(y6)}`); yaz(`  0021 900975002100 → ${JSON.stringify(e6)}`);
  k_("4c · kimliği bulunamayan varyanta ne 0000 ne 0021 çözülür (sessiz geçiş yok)", [!!y6.tanimsiz, !!e6.tanimsiz], [true, true]);

  yaz(`\n■ 5 · Kartın Barkodlar sekmesi (etiketin basılacağı barkod): renksiz 0000, Bej 0015, Standart kaydına bağlı 0021`);
  const kartBarkodlari = async (ad, id) => {
    await s.locator('button:has-text("Kapat"):visible').first().click({ timeout: 2000 }).catch(() => {});
    await O.modulAc(s, "Stok"); await s.waitForTimeout(1200);
    if (!(await s.locator(`[data-urun-karti="${id}"]:visible`).count())) { await s.locator(`text="${ad}" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); }
    await s.locator('button:has-text("Barkodlar"):visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
    const t = await s.locator(`[data-urun-karti="${id}"]:visible`).first().innerText().catch(() => "");
    return [...new Set(t.match(/90\d{10}/g) || [])].sort();
  };
  const kb1 = await kartBarkodlari("RENKSIZ HAMMADDE", "dh1"), kb2 = await kartBarkodlari("STANDART KAYITLI", "dh2");
  const kb7 = await kartBarkodlari("IKILI HAMMADDE", "dh7");
  yaz(`  IKILI HAMMADDE: ${JSON.stringify(kb7)}`);
  k_("5b · ikili kartta (tek birleşik satır) barkod BASILMAZ — iki varyanttan hangisine ait olduğu belli olmayan etiket üretilmez", [kb7], [[]]);
  yaz(`  RENKSIZ HAMMADDE: ${JSON.stringify(kb1)} · STANDART KAYITLI: ${JSON.stringify(kb2)}`);
  k_("5 · kart: RENKSIZ HAMMADDE 900969000000 + 900969001500 (0021 yok); STANDART KAYITLI 900970002100 (değişmedi)",
     [kb1.includes("900969000000") && kb1.includes("900969001500") && !kb1.includes("900969002100"), kb2.includes("900970002100") && !kb2.includes("900970000000")], [true, true]);

  k_("6 · okutma salt okumadır: sunucuda varyant / hareket / fiş sayıları AYNI", [await iz()], [i0]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-renksiz-barkod-okut-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
