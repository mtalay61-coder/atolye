#!/usr/bin/env node
// TOPLU HAMMADDE BAĞ ONARIMI — GERÇEK İSTEMCİYLE SINAMA (28 Kasım). Canlıdaki kimliklerle kopya: 27181 reçetesi (114 satır; 7 ve 84–88
// "KAHVE" / Siyah kimliği), ASTAR DANA (ölçüsüz; Kahve varyantı pasif kayıtta), TERMO TABAN, TABAN ASTARI (ölçü tipi Boyut; 36–42 Beden kaydında).
// Sıra (önerilen canlı sıra): Paket Ö → toplu onarım (68) → Paket V. Sonra gerçek istemciyle: TÜKETİM (teslim), GİRİŞ (stok girişi),
// İPTAL (Geri Al) ve GERİ DÖNÜŞ (68 geri alma dosyası). Her adımda veri parmak izi (65) ile yalnız beklenen kesitlerin değiştiği ölçülür.
// Kipler: yerel Supabase (KOPRU_SUPABASE; giriş ekrandan, istekler gerçek API) ve yerel PostgreSQL (şablon b12_k_crlf).
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");
const GERCEK = !!process.env.KOPRU_SUPABASE; const SB_PG = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (GERCEK && !process.env.KOPRU_SUPABASE_DB) process.env.KOPRU_SUPABASE_DB = SB_PG;
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js")); const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, G = path.join(__dirname, "..", "..", "stok-v2", "guvenlik"), DB = "b12_toplu";
const URUN = "stok-mwnj9g21-nyx6", SIYAH = "renk-mw7p1ue2-b6wc", ETKIN = "renk-mwnqdfdn-lhy8", PASIF = "renk-mvwf90xm-d04e", AV = "vry-414c381d2808416ba7aec74c6d77680a";
const TA = [["36", "vry-f1afa0598d2f464baa37f9aca719726b", "olcu-mvwf90xm-f30d", "olcu-mwngldrp-j8oh"], ["37", "vry-ddd8cbcbbac3438d85252ef99d0282ab", "olcu-mvwf90xm-aamo", "olcu-mwngldrp-wkwq"],
  ["38", "vry-93fb8745f97b40de80f665067dc95252", "olcu-mvwf90xm-k59x", "olcu-mwngldrp-58si"], ["39", "vry-749aa48caf9547068e0342bb157bfa06", "olcu-mvwf90xm-hfpg", "olcu-mwngldrp-gt2k"],
  ["40", "vry-1666208574f949ecb5698881b6a31aed", "olcu-mvwf90xm-qpqw", "olcu-mwngldrp-nwtx"], ["41", "vry-b1fde0f1627748dab6ead09b66146a8f", "olcu-mvwf90xm-07tn", "olcu-mwngldrp-192w"],
  ["42", "vry-52e47db113c54cb39f60090faf9e55a6", "olcu-mwdd947i-1b8s", "olcu-mwngldrp-xm78"]];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const HEDEF = GERCEK ? [SB_PG] : ["-U", "postgres", "-h", "localhost", "-d", DB];
const psql = (dosya, crlf = true) => { let f = path.join(G, dosya); if (crlf) { f = path.join(os.tmpdir(), `${process.pid}-${dosya}`); fs.writeFileSync(f, fs.readFileSync(path.join(G, dosya), "utf8").replace(/\r?\n/g, "\r\n")); }
  try { return execFileSync("psql", ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", ...HEDEF, "-f", f], { stdio: ["ignore", "pipe", "pipe"], env: process.env }).toString().trim(); } catch (e) { return "HATA: " + kisa(String(e.stderr || e.message), 1600); } };
const iz = () => Object.fromEntries(psql("65-canli-veri-parmak-izi-salt-okur.sql", false).split("\n").map((x) => x.split("|")).map((x) => [x[0], `${x[2]}|${x[3]}`]));
const degisen = (a, b) => Object.keys(b).filter((k) => a[k] !== b[k]).map(Number).sort((x, y) => x - y);
(async () => {
  let c;
  if (GERCEK) { execFileSync("bash", [path.join(__dirname, "../sb/sb-sifirla.sh"), "paketli"], { stdio: ["ignore", "pipe", "pipe"] });
    psql("26-b1-uygula.sql", false); psql("52-k-uygula.sql", false); c = new Client({ connectionString: SB_PG });
  } else { const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect(); await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template b12_k_crlf`); await y.end(); c = new Client({ host: "localhost", database: DB, user: "postgres" }); }
  await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ($1, 'Siyah', 'renk', true, '101'), ($2, 'Kahve', 'renk', true, '166'), ($3, 'Kahve', 'renk', false, '103')`, [SIYAH, ETKIN, PASIF]);
  await c.query(`update public.stk_renk set ad = 'Siyah Eski', aktif = false where id = 'r-siyah'`);
  for (const [ad, , beden, boyut] of TA) await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ($1, $3, 'Beden', true), ($2, $3, 'Boyut', true)`, [beden, boyut, ad]);
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-mwbunija-1enz', 'JUT', 'Boyut', true)`); await c.query(`update public.stk_olcu set aktif = false, ad = ad || ' eski' where id in ('b-40', 'b-41')`);
  const B40 = "olcu-mvwf90xm-qpqw";   // canlıdaki 40 [Beden] kaydı: mamul ve taban bunu kullanır
  await c.query(`update public.stk_varyant set olcu_id = $1 where olcu_id = 'b-40'`, [B40]);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{renkler}', $1::jsonb), '{bedenler}', $2::jsonb) || '{"prosesler":[{"id":"p-dikim","ad":"Dikim","sira":1}]}'::jsonb where id = 'tekil'`,
    [JSON.stringify([{ id: SIYAH, ad: "Siyah", barkodKodu: "13" }, { id: ETKIN, ad: "Kahve", barkodKodu: "78" }]), JSON.stringify([...TA.flatMap(([ad, , beden, boyut]) => [{ id: beden, ad, tip: "Beden" }, { id: boyut, ad, tip: "Boyut" }]), { id: "olcu-mwbunija-1enz", ad: "JUT", tip: "Boyut" }])]);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-astar', 'ASTAR DANA', 'Hammadde', 'Deri', null, 'desi', 10), ('h-taban', 'LADY BOSS LIGHT TERMO TABAN', 'Hammadde', 'Taban', 'Beden', 'çift', 5), ('h-ta', 'TABAN ASTARI', 'Hammadde', 'Astar', 'Boyut', 'çift', 7)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ($1, 'h-astar', $2, null), ('v-astar-siyah', 'h-astar', $3, null), ('v-taban-kahve', 'h-taban', $4, $5), ('v-taban-siyah', 'h-taban', $3, $5), ('vry-f65548e06a9d46b6a60e34231e2532f2', 'h-ta', null, 'olcu-mwbunija-1enz')`, [AV, PASIF, SIYAH, ETKIN, B40]);
  for (const [, v, beden] of TA) await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ($1, 'h-ta', null, $2)`, [v, beden]);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  const ACILIS = [[AV, "h-astar"], ["v-astar-siyah", "h-astar"], ["v-taban-kahve", "h-taban"], ["v-taban-siyah", "h-taban"], [TA[0][1], "h-ta"], [TA[4][1], "h-ta"]];
  for (const [v, u] of ACILIS) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, $3, 100, 'Sayım', now())`, [`h-ac-${v}`, v, u]);
  const recete = []; for (let i = 1; i <= 114; i += 1) {
    if (i === 7) recete.push({ id: `rc-${i}`, hammaddeUrunId: "h-astar", hammaddeAd: "ASTAR DANA", renk: "KAHVE", renkId: SIYAH, beden: "Standart", mamulRenk: "Siyah", mamulBeden: "40", proses: "Dikim", miktar: 2, birim: "desi" });
    else if (i >= 84 && i <= 88) { const b = String(36 + (i - 84)); recete.push({ id: `rc-${i}`, hammaddeUrunId: "h-taban", hammaddeAd: "LADY BOSS LIGHT TERMO TABAN", renk: "KAHVE", renkId: SIYAH, beden: b, mamulRenk: "Siyah", mamulBeden: b, proses: "Dikim", miktar: 1, birim: "çift" }); }
    else if (i === 20) recete.push({ id: `rc-${i}`, hammaddeUrunId: "h-ta", hammaddeAd: "TABAN ASTARI", renk: "Standart", beden: "40", mamulRenk: "Siyah", mamulBeden: "40", proses: "Dikim", miktar: 1, birim: "çift" });
    else recete.push({ id: `rc-${i}`, hammaddeUrunId: "h-astar", hammaddeAd: "ASTAR DANA", renk: "Siyah", renkId: SIYAH, beden: "Standart", mamulRenk: "Başka Renk", mamulBeden: "40", proses: "Kesim", miktar: 1, birim: "desi" }); }
  await c.query(`insert into public.urunler (id, ad, kategori, mamul_tipi, olcu_tipi, birim, stok_no, recete) values ($1, '27181', 'Mamul', 'Ayakkabı', 'Beden', 'çift', 55, $2::jsonb)`, [URUN, JSON.stringify(recete)]);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-mamul-40', $1, $2, $3)`, [URUN, SIYAH, B40]);
  await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
    values ('to-1', 'TO1', 'TO1', $1, 'Dikim', '{}'::jsonb, 'Siyah', 10, '27181', '[{"beden": "40", "miktar": 10}]'::jsonb, $2::jsonb, '2026-11-28T08:00:00.000Z')`, [URUN, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false }])]);
  await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
    values ('to-1-a', 'to-1', 'Dikim', null, '{"40": 10}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`);
  await c.query("commit"); if (GERCEK) { execFileSync("psql", ["-X", "-q", SB_PG, "-c", "notify pgrst, 'reload schema'"]); await new Promise((r) => setTimeout(r, 1500)); }
  const AD = { [AV]: "ASTAR Kahve (mevcut varyant)", "v-astar-siyah": "ASTAR Siyah", "v-taban-kahve": "TABAN Kahve 40", "v-taban-siyah": "TABAN Siyah 40", [TA[0][1]]: "TABAN ASTARI 36", [TA[4][1]]: "TABAN ASTARI 40" };
  const stok = async () => { const r = (await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id in ('h-astar', 'h-taban', 'h-ta') group by v.id`)).rows;
    return Object.fromEntries(r.filter((x) => AD[x.id] || x.m !== 0).map((x) => [AD[x.id] || `YENİ VARYANT ${x.id}`, x.m]).sort((a, b) => (a[0] < b[0] ? -1 : 1))); };
  const vsay = async () => Number((await c.query(`select count(*)::int n from public.stk_varyant`)).rows[0].n);
  const baglar = async () => (await c.query(`select (select renk_id from public.stk_varyant where id = $1) astar, (select jsonb_agg(v.olcu_id order by v.id) from public.stk_varyant v where v.id = any ($2)) ta,
     (select jsonb_agg(t.r ->> 'renkId' order by t.sira) from public.urunler u, jsonb_array_elements(u.recete) with ordinality t(r, sira) where u.id = $3 and t.sira in (7, 84, 85, 86, 87, 88)) recete`, [AV, TA.map((x) => x[1]), URUN])).rows[0];
  yaz(`ekran-toplu-onarim · istemci ${(fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1]} · ${GERCEK ? "GERÇEK API KİPİ (yerel Supabase; giriş ekrandan)" : "PostgreSQL kipi"} · başlangıç: beş paket + Paket K`);
  const v0 = await vsay(), s0 = await stok(), b0 = await baglar(), i0 = iz(); yaz(`  başlangıç stok: ${JSON.stringify(s0)}`);
  yaz(`\n■ 1–3 · ÜÇ ADIM TEK İŞLEMDE (69-uc-adim-uygula.sql, CRLF, iki kez): Paket Ö + 14 satırlık toplu onarım + Paket V`);
  const plan = psql("68-toplu-onarim-onkosul-salt-okur.sql", false).split("\n"); k_("önkoşul: 14 değişikliğin 14'ü 'hazır', GENEL HAZIR", [plan.filter((x) => /\|hazır$/.test(x)).length, /\|HAZIR$/.test(plan[plan.length - 1])], [14, true]);
  const u1 = psql("69-uc-adim-uygula.sql"), u2 = psql("69-uc-adim-uygula.sql"); if (/HATA/.test(u1 + u2)) yaz(`  ${u1}\n  ${u2}`); const i2 = iz(), b2 = await baglar(); yaz(`  ${u1.split("\n").join(" · ")}`);
  k_("tek işlemde uygulandı: Ö KURULU, onarım UYGULANMIŞ, V KURULU (bu kopyada onarılan varyantlarda açılış stoku olduğu için geri dönüş baştan KAPALI)", [/\|KURULU/.test(u1.split("\n")[0]), /UYGULANMIŞ/.test(u1.split("\n")[1]), /\|KURULU/.test(u1.split("\n")[2]), /\|KAPALI/.test(u1.split("\n")[4])], [true, true, true, true]);
  k_("parmak izinde yalnız 21, 23, 25 (ürün / reçete / varyant TAM) ve 32, 33, 34 (Ö gövdesi, V fonksiyonu, tetikleyici) değişti; diğer alanlar, varyant kimlikleri, stok bakiyesi ve bütün diğer tablolar aynı", degisen(i0, i2), [21, 23, 25, 32, 33, 34]);
  k_("bağlar: astar varyantı etkin Kahve; altı reçete satırı etkin Kahve; yedi TABAN ASTARI varyantı Boyut kaydı", [b2.astar, b2.recete, b2.ta.slice().sort()], [ETKIN, Array(6).fill(ETKIN), TA.map((x) => x[3]).sort()]);
  k_("varyant sayısı ve stok miktarları değişmedi; ikinci çalıştırma hata vermedi", [await vsay(), await stok(), /HATA/.test(u2)], [v0, s0, false]);
  if (GERCEK) { execFileSync("psql", ["-X", "-q", SB_PG, "-c", "notify pgrst, 'reload schema'"]); await new Promise((r) => setTimeout(r, 1500)); }
  const a = await ekranAc(GERCEK ? undefined : DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`\n■ 4 · TÜKETİM (gerçek teslim, 10 çift): astar ×2, taban ×1, taban astarı ×1`);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.getByText("TO1", { exact: true }).last().click(); await s.waitForTimeout(1200);
  const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]"); await f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300);
  await s.locator("[data-teslim-al]:visible").first().click(); await s.waitForTimeout(5000); const s4 = await stok(); yaz(`  bildirim: ${kisa(await toastlar(s))}`); yaz(`  stok: ${JSON.stringify(s4)}`);
  k_("tüketim doğru MEVCUT varyantlardan düştü: astar Kahve 80, taban Kahve 90, taban astarı 40 → 90; Siyah'lar ve 36 değişmedi; yeni varyant yok",
    [s4, await vsay()], [{ ...s0, "ASTAR Kahve (mevcut varyant)": 80, "TABAN Kahve 40": 90, "TABAN ASTARI 40": 90 }, v0]);
  yaz(`\n■ 5 · İPTAL (ekrandan Geri Al)`);
  const GERI = 'span:has-text("Teslim Alındı") >> button:has-text("Geri Al")', TAMG = 'div:has-text("Atamalar:") >> button:has-text("Geri Al")'; let geri = null;
  for (let t = 0; t < 3 && !geri; t += 1) { if (await s.locator(GERI + ":visible").count()) geri = s.locator(GERI + ":visible"); else if (await s.locator(TAMG + ":visible").count()) geri = s.locator(TAMG + ":visible");
    else { const d = s.getByText("detay / geri al"); if ((await d.count()) && (await d.last().isVisible())) { await d.last().click(); await s.waitForTimeout(900); } else { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.getByText("TO1", { exact: true }).last().click().catch(() => {}); await s.waitForTimeout(1200); } } }
  if (geri) { await geri.first().click(); await s.waitForTimeout(6000); } const s5 = await stok(); yaz(`  bildirim: ${kisa(await toastlar(s))}`); yaz(`  stok: ${JSON.stringify(s5)}`);
  k_("iptal başlangıca döndürdü: bütün varyantlar teslim öncesindeki miktarda, atama bekliyor, yeni varyant yok", [s5, (await c.query(`select tamamlandi_mi t from public.uretim_atamalari where id = 'to-1-a'`)).rows[0].t, await vsay()], [s0, false, v0]);
  yaz(`\n■ 6 · GİRİŞ (ekrandan stok girişi): TABAN ASTARI · 36 → +12`);
  await O.modulAc(s, "Stok"); await s.waitForTimeout(800); if (!(await s.locator("[data-stok-giris-seridi]").count())) { await s.locator('button[title^="Bağımsız stok girişi"]').first().click(); await s.waitForTimeout(500); }
  await s.locator("[data-stok-giris-urun]").first().selectOption("h-ta"); await s.waitForTimeout(400); const n = await s.locator("[data-stok-giris-renk] option").count(); if (n > 1) await s.locator("[data-stok-giris-renk]").first().selectOption({ index: n - 1 }).catch(() => {}); await s.waitForTimeout(300);
  await s.locator('[data-stok-giris-miktar="36"]').first().fill("12"); await s.locator("[data-stok-giris-seridi] .btn-save").first().click(); await s.waitForTimeout(5000); const s6 = await stok();
  yaz(`  bildirim: ${kisa(await toastlar(s))}`); yaz(`  stok: ${JSON.stringify(s6)}`);
  k_("giriş MEVCUT 36 varyantına yazıldı (100 → 112); başka varyant değişmedi, yeni varyant yok", [s6, await vsay()], [{ ...s0, "TABAN ASTARI 36": 112 }, v0]);
  const red = (a.k.gunluk || []).filter((x) => !["GET", "HEAD", "OPTIONS"].includes(x.m) && x.durum >= 400).map((x) => `${x.m} ${x.yol.slice(0, 30)} ${x.durum} ${x.kod || ""}`);
  k_("reddedilen yazma ve sayfa hatası yok", [red, a.hatalar], [[], []]); await a.tarayici.close(); await a.k.kapat();
  yaz(`\n■ 7 · GERİ DÖNÜŞ — onarılan varyantlarda artık HAREKET VAR (açılış, teslim + iptal, giriş)`);
  const dur = psql("69-uc-adim-durum-salt-okur.sql", false).split("\n"); yaz(`  salt okur durum: ${dur.map((x) => x.split("|").slice(1).join(" → ")).join(" · ")}`);
  k_("salt okur kontrol: geri dönüş KAPALI, Ö ve V yerinde kalır", /\|KAPALI/.test(dur[dur.length - 1]), true);
  const i6 = iz(); const sonuc = {}; for (const d of ["69-uc-adim-geri-al.sql", "59-v-geri-al.sql", "68-toplu-onarim-geri-al.sql", "62-o-geri-al.sql"]) sonuc[d] = /Geri dönüş BAŞLATILMADI/.test(psql(d));
  const b7 = await baglar(), i7 = iz(), dur2 = psql("69-uc-adim-durum-salt-okur.sql", false).split("\n");
  k_("tek işlem dosyası ve üç ayrı geri alma dosyasının dördü de BAŞLAMADI", sonuc, { "69-uc-adim-geri-al.sql": true, "59-v-geri-al.sql": true, "68-toplu-onarim-geri-al.sql": true, "62-o-geri-al.sql": true });
  k_("hiçbir şey değişmedi: 14 bağ onarılmış hâlinde, parmak izinde değişen kesit yok, stok aynı; Paket Ö ve Paket V kurulu", [b7, degisen(i6, i7), await stok(), /\|KURULU/.test(dur2[0]), /\|KURULU/.test(dur2[2])], [b2, [], s6, true, true]);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-toplu-onarim${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  if (GERCEK) { await c.query("set session_replication_role = replica; delete from public.stk_hareket where varyant_id in (select id from public.stk_varyant where urun_id in ('h-astar', 'h-ta'))"); psql("69-uc-adim-geri-al.sql", false); }
  await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
