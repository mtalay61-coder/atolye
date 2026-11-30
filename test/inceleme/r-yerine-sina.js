#!/usr/bin/env node
// PAKET R SÜRÜM 10 — SATIR KİMLİĞİ DEĞİŞEN SATIRIN ESKİSİ (yerine koyma / kopyalama) — SUNUCU SINAMASI (30 Kasım). Yalnız yerel PostgreSQL.
// Kullanıcı: "Düzeltmede yalnız 'aynı hammadde + aynı eski renk kimliği' eşleşmesini yeterli sayma; birden fazla silinen / yeni satırda
// yanlış eşleştirme yapılmamalı. Belirsizlikte açıkça reddet. Gerçek çelişkili yeni satırların hâlâ reddedildiğini doğrula."
// Her durumda: temel reçete yönetim bağlantısıyla kurulur, değişiklik OTURUM AÇMIŞ KULLANICI olarak yazılır (tetikleyici yalnız o yolda
// çalışır). Reçete satırları canlıdaki gibi mamul rengi kimliği TAŞIMAZ (canlı: "mamul rengi kimliği dolu 0").
// Kullanım: node r-yerine-sina.js [şablon]  (şablon: S + Y + R kurulu; varsayılan b12_vosyr10)
const { Client } = require(process.env.KOPRU_PG || "pg");
const SABLON = process.argv[2] || "b12_vosyr10", DB = "r_yerine";
let gecen = 0, kalan = 0;
const k = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const S = (id, renk, renkId, mr, ek = {}) => ({ id, hammaddeUrunId: "h1", hammaddeAd: "DERİ", renk, renkId, beden: "Standart", mamulRenk: mr, mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 2, birim: "desi", ...ek });
const kimliksiz = ({ id, ...r }) => r;   // 1.744.48: `const { id, ...rest } = satir`
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("set session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true), ('r-bej', 'Bej', 'renk', true), ('r-mor', 'Mor', 'renk', true), ('r-taba', 'Taba', 'renk', true) on conflict (id) do nothing`);
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('m', 'MODEL', 'Mamul', 'Beden', 'çift'), ('h1', 'DERİ', 'Hammadde', 'Beden', 'desi')`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('v1', 'h1', 'r-siyah', null, true), ('v2', 'h1', 'r-kahve', null, true), ('v3', 'h1', 'r-bej', null, true), ('vm1', 'm', 'r-siyah', null, true), ('vm2', 'm', 'r-taba', null, true)`);
  await c.query("set session_replication_role = origin");
  const surum = (await c.query("select public.rct_surum() s")).rows[0].s;
  console.log(`r-yerine-sina · şablon ${SABLON} · Paket R sürüm ${surum}`);
  const kur = async (rec) => { await c.query("set session_replication_role = replica"); await c.query(`update public.urunler set recete = $1::jsonb where id = 'm'`, [JSON.stringify(rec)]); await c.query("set session_replication_role = origin"); };
  const yaz = async (rec) => {
    try {
      await c.query("begin");
      await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"ali@atolye.local"}', true), set_config('request.headers', '{"x-atolye-surum":"1.744.48"}', true)`);
      await c.query("set local role authenticated");
      await c.query(`update public.urunler set recete = $1::jsonb where id = 'm'`, [JSON.stringify(rec)]);
      await c.query("commit"); return { kod: "tamam", ileti: "" };
    } catch (e) { await c.query("rollback").catch(() => {}); return { kod: e.code || "?", ileti: e.message }; }
  };
  const durum = async () => (await c.query(`select x ->> 'mamulRenk' m, x ->> 'renk' r, coalesce(x ->> 'renkId', '-') i, x ->> 'miktar' q, x ->> 'proses' p from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm' order by 1, 2, 3, 4`)).rows.map((z) => `${z.m}:${z.r}:${z.i}${z.q !== "2" ? ":" + z.q : ""}${z.p !== "Kesim" ? ":" + z.p : ""}`);
  const iz = async () => JSON.stringify(await durum());

  console.log("— yerine koyma (1.744.48: satır silinir, kimliksiz kopyası eklenir)");
  const A = S("a", "Siyah", "r-siyah", "Siyah"), B = S("b", "Siyah", "r-siyah", "Taba");
  await kur([A, B]);
  let r = await yaz([{ ...kimliksiz(A), renk: "Kahve" }, B]);
  k("Y1 tek satır Siyah → Kahve (kopya r-siyah taşır): kabul; kimlik addan yeniden bulundu (r-kahve); öteki satır aynen", [r.kod, await durum()], ["tamam", ["Siyah:Kahve:r-kahve", "Taba:Siyah:r-siyah"]]);
  await kur([A, B]);
  r = await yaz([{ ...kimliksiz(A), renk: "Kahve" }, { ...kimliksiz(B), renk: "Bej" }]);
  k("Y2 iki satır birden, iki model rengi (mamul rengi kimliği yok, model adı eşleşir): her biri kendi silinen satırıyla eşleşti", [r.kod, await durum()], ["tamam", ["Siyah:Kahve:r-kahve", "Taba:Bej:r-bej"]]);
  await kur([S("a", "Standart", "r-siyah", "Siyah")]);
  r = await yaz([{ ...kimliksiz(S("a", "Standart", "r-siyah", "Siyah")), renk: "Bej" }]);
  k("Y3 yer tutucu adlı satır (Standart) → Bej (canlıdaki durum): kabul; r-bej", [r.kod, await durum()], ["tamam", ["Siyah:Bej:r-bej"]]);
  await kur([A]);
  r = await yaz([{ ...kimliksiz(A), renk: "Mor" }]);
  k("Y4 yeni ad hammaddenin varyantlarında yok (Mor): kabul, kimlik BOŞALTILDI (uydurma yok)", [r.kod, await durum()], ["tamam", ["Siyah:Mor:-"]]);

  console.log("— belirsizlik ve katılık (her retten sonra reçete AYNI)");
  const C1 = S("c1", "Siyah", "r-siyah", "Siyah"), C2 = S("c2", "Siyah", "r-siyah", "Siyah");   // ikiz satırlar (yalnız satır kimliği farklı)
  await kur([C1, C2]); let i0 = await iz();
  r = await yaz([{ ...kimliksiz(C1), renk: "Kahve" }, { ...kimliksiz(C2), renk: "Bej" }]);
  k("B1 iki İKİZ satır silindi, iki yeni satır farklı renklere (hangisi hangisinin yerine belli değil): KR081 'birden çok satırla eşleşiyor'", [r.kod, /birden çok satırla eşleşiyor/.test(r.ileti), await iz()], ["KR081", true, i0]);
  await kur([A]); i0 = await iz();
  r = await yaz([{ ...kimliksiz(A), renk: "Kahve" }, { ...kimliksiz(A), renk: "Bej" }]);
  k("B2 bir satır silindi, aynı anahtarlı İKİ yeni satır (Kahve, Bej): belirsiz → KR081, reçete aynı", [r.kod, /birden çok satırla eşleşiyor/.test(r.ileti), await iz()], ["KR081", true, i0]);
  await kur([A, B]); i0 = await iz();
  r = await yaz([{ ...kimliksiz(A), renk: "Kahve", miktar: 3 }, B]);
  k("B3 rengi ve MİKTARI birlikte değişen kopya (anahtar tutmaz → yeni satır): gerçek çelişki KR081 (eşleşme belirsiz iletisi değil)", [r.kod, /birden çok/.test(r.ileti), await iz()], ["KR081", false, i0]);
  r = await yaz([{ ...kimliksiz(A), renk: "Kahve", hammaddeUrunId: "h1", proses: "Dikim" }, B]);
  k("B4 rengi ve PROSESİ birlikte değişen kopya: eşleşmez, KR081", [r.kod, await iz()], ["KR081", i0]);
  r = await yaz([A, B, S("n1", "Kahve", "r-siyah", "Siyah", { miktar: 5 })]);
  k("B5 GERÇEK ÇELİŞKİLİ YENİ SATIR (hiçbir şey silinmedi, kaynak yok; ad Kahve + kimlik Siyah): KR081", [r.kod, await iz()], ["KR081", i0]);
  r = await yaz([A, S("n2", "Kahve", "r-siyah", "Taba")]);
  k("B6 b silindi, yerine aynı model (Taba) + aynı kimlik (r-siyah) + öteki alanları aynı, adı Kahve olan yeni satır: tek aday → eşleşir, kimlik yeniden bulunur", [r.kod, await durum()], ["tamam", ["Siyah:Siyah:r-siyah", "Taba:Kahve:r-kahve"]]);
  await kur([A, B]); i0 = await iz();
  r = await yaz([A, S("n3", "Kahve", "r-bej", "Taba")]);
  k("B7 silinen satırın kimliği (r-siyah) DEĞİL başka kimlik (r-bej) taşıyan çelişkili yeni satır: eşleşmez, KR081", [r.kod, await iz()], ["KR081", i0]);

  console.log("— kopyalama (1.744.48: eksik model rengi için satır silinmeden kopyalanır)");
  await kur([A]);
  r = await yaz([A, { ...kimliksiz(A), mamulRenk: "Taba", renk: "Kahve" }]);
  k("K1 kaynak değişmeden duruyor, kopya Taba modeline Kahve (r-siyah taşır): kabul, r-kahve; kaynak aynen", [r.kod, await durum()], ["tamam", ["Siyah:Siyah:r-siyah", "Taba:Kahve:r-kahve"]]);
  await kur([A, S("b2", "Siyah", "r-siyah", "Lacivert")]);
  r = await yaz([A, S("b2", "Siyah", "r-siyah", "Lacivert"), { ...kimliksiz(A), mamulRenk: "Taba", renk: "Bej" }]);
  k("K2 iki kaynak aday, ikisi de aynı renk adı + kimlik (Siyah / r-siyah): sonuç aynı, kabul (r-bej)", [r.kod, (await durum()).filter((x) => x.startsWith("Taba"))], ["tamam", ["Taba:Bej:r-bej"]]);
  const L1 = S("l1", "Siyah", "r-siyah", "Siyah"), L2 = S("l2", "Koyu Siyah", "r-siyah", "Lacivert");   // eski, çelişkili (adı farklı) satır
  await kur([L1, L2]); i0 = await iz();
  r = await yaz([L1, L2, { ...kimliksiz(L1), mamulRenk: "Taba", renk: "Kahve" }]);
  k("K3 iki kaynak aday FARKLI renk adı taşıyor (Siyah / Koyu Siyah, ikisi r-siyah): belirsiz → KR081, reçete aynı", [r.kod, /birden çok satırla eşleşiyor/.test(r.ileti), await iz()], ["KR081", true, i0]);

  await kur([S("k4", "Siyah", "r-siyah", "Taba", { mamulRenkId: "r-taba" })]); i0 = await iz();
  r = await yaz([S("k4", "Siyah", "r-siyah", "Taba", { mamulRenkId: "r-taba" }), S("k4n", "Siyah", "r-siyah", "Siyah", { mamulRenkId: "r-taba" })]);
  // K4: 1.744.71'in yazdığı (mamul rengi kimlikli) satırı geri dönüş istemcisi (1.744.72 = 1.744.48 kodu) eksik model rengi için kopyalar:
  // model rengi adı değişir, kimlik kaynaktan eski kalır. Veri "ad Siyah + kimlik Taba" görünür ama kaynak satır DEĞİŞMEDEN duruyor ve
  // tutarlı (Taba / r-taba): bu bayat kimliktir, ret değil — kimlik yeni addan (mamulün varyantlarından) yeniden bulunur.
  k("K4 geri dönüş istemcisinin kopyası, kaynak mamul rengi kimlikli (Taba / r-taba) → Siyah modeli: kabul, mamul rengi kimliği r-siyah (addan)",
    [r.kod, (await c.query(`select x ->> 'mamulRenkId' i from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm' and x ->> 'mamulRenk' = 'Siyah'`)).rows.map((z) => z.i)], ["tamam", ["r-siyah"]]);
  await kur([S("k5", "Siyah", "r-siyah", "Siyah", { mamulRenkId: "r-taba" })]); i0 = await iz();
  r = await yaz([S("k5", "Siyah", "r-siyah", "Siyah", { mamulRenkId: "r-taba" }), S("k5n", "Siyah", "r-siyah", "Siyah", { mamulRenkId: "r-taba", miktar: 2 })]);
  k("K5 ÇELİŞKİLİ kaynağın (mamul rengi adı Siyah + kimliği Taba) adı ve kimliği AYNEN kopyalandı: bayat değil → KR081, reçete aynı", [r.kod, await iz()], ["KR081", i0]);

  console.log("— değişmeyen davranış");
  await kur([A, B]);
  r = await yaz([{ ...A, renk: "Kahve" }, B]);
  k("D1 satır kimliği AYNI, ad değişti kimlik eski (sürüm 9'daki bayat yol): kabul, r-kahve", [r.kod, await durum()], ["tamam", ["Siyah:Kahve:r-kahve", "Taba:Siyah:r-siyah"]]);
  await kur([A, B]);
  r = await yaz([{ ...A, renk: "Kahve", renkId: "r-kahve" }, B, S("n4", "Bej", "r-bej", "Lacivert")]);
  k("D2 yeni istemci: tutarlı ad + kimlik ve tutarlı yeni satır: kabul, aynen", [r.kod, await durum()], ["tamam", ["Lacivert:Bej:r-bej", "Siyah:Kahve:r-kahve", "Taba:Siyah:r-siyah"]]);
  await kur([A, B]);
  r = await yaz([{ ...kimliksiz(A), proses: "Dikim" }, { ...kimliksiz(B), proses: "Dikim" }]);
  k("D3 1.744.48 proses değiştirme (satırlar kimliksiz yeniden eklenir, renk aynı): kabul", [r.kod, await durum()], ["tamam", ["Siyah:Siyah:r-siyah:Dikim", "Taba:Siyah:r-siyah:Dikim"]]);
  await kur([A, B]);
  r = await yaz([{ ...kimliksiz(A), miktar: 4 }, { ...kimliksiz(B), miktar: 4 }]);
  k("D4 1.744.48 miktar değiştirme (kimliksiz yeniden ekleme): kabul", [r.kod, await durum()], ["tamam", ["Siyah:Siyah:r-siyah:4", "Taba:Siyah:r-siyah:4"]]);
  console.log(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
