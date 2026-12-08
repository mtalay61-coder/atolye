// 196 SUNUCU SINAMASI — iş verme iptali tek işlem (stok-v2/guvenlik/196-is-verme-iptal-uygula.sql), yerel PostgreSQL.
// Her senaryo zincir anlık görüntüsünün (S3: atama B teslimli 4 adet, atama KISMI verilmiş 2 adet, teslim alınmamış) taze kopyasında koşar.
// Ölçülen her durumda: atamalar, adım işaretleri, emir aşaması / sürümü, dağıtılabilir kalan, ustadaki iş, stok hareketi toplamı, işçilik
// (cari) toplamı, açık rezervasyon (planlama ihtiyacı), öteki tabloların özeti (yan etki yok mu) ve istek defteri.
// Kullanım: KOPRU_PG=<pg modülü> node test/inceleme/claude-196-sunucu.js [SENARYO,...]   (ZINCIR_ONCEKI=zincir_3369 öntanımlı)
"use strict";
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");

const KOK = path.resolve(__dirname, "..", "..");
const ONCEKI = process.env.ZINCIR_ONCEKI || "zincir_3369";
// UYGULA196: önce / sonra ölçümü için başka bir 196 dosyası (ör. 9561fbb hâli) — öntanımlı depodaki dosya.
const UYGULA = process.env.UYGULA196 || path.join(KOK, "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql");
const GERI_AL = path.join(KOK, "stok-v2/guvenlik/196-is-verme-iptal-geri-al.sql");
const KORUMA_KALDIR = path.join(KOK, "stok-v2/guvenlik/196-is-verme-iptal-koruma-kaldir.sql");
const EMIR = "uretim-mxdozfcf-pxzk";
const B = "atama-mxdp06px-b1r2";      // teslimli 4
const KISMI = "atama-mxdp0rdz-n60z";  // verilmiş 2, teslim yok
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const SONUC = [];

function kopya(ad, kaynak, paket = true) {
  const db = `s196_${ad.toLowerCase()}`;
  psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  psql("postgres", ["-qc", `create database ${db} template ${ONCEKI}_g_${kaynak}`]);
  if (paket) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", UYGULA]);
  return db;
}
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
async function q(c, sql, deg) { return (await c.query(sql, deg)).rows; }

const OLCU_SQL = `
with a as (select * from public.uretim_atamalari where uretim_id = '${EMIR}'),
u as (select * from public.uretim where id = '${EMIR}')
select
  (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', miktar, 'v', verildi_mi, 't', tamamlandi_mi, 'tamir', tamir_mi) order by id), '[]') from a) atamalar,
  (select jsonb_agg(jsonb_build_object('proses', e->>'proses', 'verildi', e->'verildiMi', 'tamam', e->'tamamlandiMi', 'jsonAtama',
     coalesce(jsonb_array_length(case when jsonb_typeof(e->'atamalar')='array' then e->'atamalar' end), 0))) from u, jsonb_array_elements(u.proses_ilerleme) e) adim,
  (select asama from u) asama, (select stoga_eklendi_mi from u) stoga, (select surum from u) surum,
  (select adet from u) - (select coalesce(sum(miktar), 0) from a where not tamir_mi) kalan,
  (select coalesce(sum(miktar), 0) from a where personel_id = 'zc-usta' and verildi_mi and not tamamlandi_mi) ustada,
  (select coalesce(sum(miktar), 0) from public.stk_hareket where not iptal) stok,
  (select coalesce(sum(tutar), 0) from public.car_hareket where not iptal and cari_id = 'zc-usta') iscilik,
  (select coalesce(sum(miktar - coalesce(tuketilen, 0)), 0) from public.stok_rezervasyonlari where uretim_no = '10001') acik_rez,
  (select md5(coalesce(string_agg(x, '|' order by x), '')) from (
     select 'h' || id || iptal::text || miktar::text x from public.stk_hareket
     union all select 'c' || id || iptal::text || tutar::text from public.car_hareket
     union all select 'r' || id || miktar::text || coalesce(tuketilen, 0)::text from public.stok_rezervasyonlari
     union all select 'f' || id || iptal::text from public.stk_fis
     union all select 'k' || id || miktar::text || coalesce(planlama::text, '') from public.siparis_kalemleri) z) yan_etki,
  (select count(*) from public.uis_istek) istek_say`;
async function olc0(c) { return (await q(c, OLCU_SQL.replace("(select count(*) from public.uis_istek) istek_say", "0 istek_say")))[0]; }
async function olc(c) {
  const r = (await q(c, OLCU_SQL))[0];
  return r;
}
const kisa = (r) => `atamalar ${JSON.stringify(r.atamalar)} · adım ${JSON.stringify(r.adim)} · aşama ${r.asama} · stoğa ${r.stoga} · sürüm ${r.surum}`
  + ` · kalan ${r.kalan} · ustada ${r.ustada} · stok Σ ${r.stok} · işçilik Σ ${r.iscilik} · açık rez ${r.acik_rez} · yan etki ${String(r.yan_etki).slice(0, 8)} · istek ${r.istek_say}`;
const cagri = (c, p) => q(c, "select public.is_verme_iptal($1::jsonb) r", [JSON.stringify(p)]).then((x) => ({ ok: true, r: x[0].r }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
const sonucMetni = (s) => (s.ok ? `TAMAM ${JSON.stringify(s.r)}` : `RET ${s.kod}: ${s.ileti}`);
const yukKismi = (istek, once = { miktar: 2, personelId: "zc-usta", tamirMi: false }) => ({ istek, uretimId: EMIR, proses: "Üretim", atamaId: KISMI, once });
function denetle(ad, kosul, metin) { SONUC.push([ad, metin, kosul ? "GEÇTİ" : "KALDI"]); yaz(`  ${kosul ? "✓" : "✗"} ${metin}`); }
// Ret senaryosu: hiçbir şey değişmedi mi (ölçümün tamamı aynı)?
const ayni = (x, y) => JSON.stringify(x) === JSON.stringify(y);

const SENARYO = {
  // Olağan iptal: atama silinir, adım "verilmedi", stok / işçilik / rezervasyon / öteki tablolar değişmez, istek defterine yazılır.
  T1: async () => {
    const db = kopya("t1", "s3"); const c = await baglan(db);
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const s = await cagri(c, yukKismi("ist-t1")); yaz(`  çağrı: ${sonucMetni(s)}`);
    const sonra = await olc(c); yaz(`  sonra: ${kisa(sonra)}`);
    const arsiv = await q(c, "select count(*)::int n from public.silinen_arsiv where satir_id = $1", [KISMI]).catch(() => [{ n: "?" }]);
    yaz(`  arşivde silinen atama: ${arsiv[0].n}`);
    denetle("T1", s.ok && !sonra.atamalar.some((a) => a.id === KISMI) && sonra.adim[0].verildi === false, "atama silindi VE adım verilmedi — birlikte");
    denetle("T1", Number(sonra.kalan) === Number(once.kalan) + 2 && Number(sonra.ustada) === Number(once.ustada) - 2, "kalan +2, ustadaki iş −2");
    denetle("T1", sonra.stok === once.stok && sonra.iscilik === once.iscilik && sonra.acik_rez === once.acik_rez && sonra.yan_etki === once.yan_etki, "stok, işçilik, rezervasyon, öteki tablolar değişmedi");
    denetle("T1", Number(sonra.istek_say) === 1, "istek defterinde 1 kayıt");
    await c.end(); },
  // Aynı istek ikinci kez (yanıt kaybı sonrası yeniden gönderim): ilk sonuç döner, ikinci işlem yapılmaz.
  T2: async () => {
    const db = kopya("t2", "s3"); const c = await baglan(db);
    const s1 = await cagri(c, yukKismi("ist-t2")); const ara = await olc(c);
    const s2 = await cagri(c, yukKismi("ist-t2")); const son = await olc(c);
    yaz(`  1. çağrı: ${sonucMetni(s1)}`); yaz(`  2. çağrı (aynı istek): ${sonucMetni(s2)}`); yaz(`  sonra: ${kisa(son)}`);
    denetle("T2", s2.ok && s2.r.tekrar === true && ayni(ara, son), "aynı istek: ilk sonuç döndü (tekrar), hiçbir şey değişmedi (sürüm aynı)");
    const s3 = await cagri(c, { ...yukKismi("ist-t2"), once: { miktar: 3, personelId: "zc-usta", tamirMi: false } });
    yaz(`  3. çağrı (aynı istek, farklı içerik): ${sonucMetni(s3)}`);
    denetle("T2", !s3.ok && s3.kod === "KR151" && ayni(son, await olc(c)), "aynı istek farklı içerik → KR151, değişiklik yok");
    const s4 = await cagri(c, yukKismi("ist-t2b")); yaz(`  4. çağrı (yeni istek, aynı atama): ${sonucMetni(s4)}`);
    denetle("T2", !s4.ok && s4.kod === "KR153" && ayni(son, await olc(c)), "yeni istekle aynı atama → KR153 (zaten yok), değişiklik yok");
    await c.end(); },
  // İptal edilemez durumlar: teslimli, yok, bayat ekran, eksik kimlik — hepsinde hiçbir şey değişmez.
  T3: async () => {
    const db = kopya("t3", "s3"); const c = await baglan(db); const once = await olc(c);
    const deneme = async (ad, p, kod) => { const s = await cagri(c, p); yaz(`  ${ad}: ${sonucMetni(s)}`); denetle("T3", !s.ok && s.kod === kod && ayni(once, await olc(c)), `${ad} → ${kod}, değişiklik yok`); };
    await deneme("teslimli atama", { istek: "ist-t3a", uretimId: EMIR, proses: "Üretim", atamaId: B, once: { miktar: 4, personelId: "zc-usta", tamirMi: false } }, "KR154");
    await deneme("olmayan atama", { istek: "ist-t3b", uretimId: EMIR, proses: "Üretim", atamaId: "atama-yok", once: {} }, "KR153");
    await deneme("bayat ekran (miktar 3)", yukKismi("ist-t3c", { miktar: 3, personelId: "zc-usta", tamirMi: false }), "KR155");
    await deneme("bayat ekran (başka personel)", yukKismi("ist-t3d", { miktar: 2, personelId: "baska-usta", tamirMi: false }), "KR155");
    await deneme("başka emrin adımı", { istek: "ist-t3e", uretimId: EMIR, proses: "Kesim", atamaId: KISMI, once: {} }, "KR152");
    await deneme("istek kimliği yok", { uretimId: EMIR, proses: "Üretim", atamaId: KISMI }, "22023");
    await c.end(); },
  // Yetki: üretim kaydetme yetkisi olmayan hesap (yalnız stok yetkili Ayşe) → 42501; Yönetici → tamam. Oturum JWT + sürüm başlığıyla
  // (canlıdaki gibi: tetikleyiciler — stk_istemci_koru, b3a — da çalışır).
  T4: async () => {
    const db = kopya("t4", "s3"); const c = await baglan(db); const once = await olc(c);
    const oturum = async (eposta, surum, p) => {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ email: eposta, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": surum })]);
      const s = await cagri(c, p); await c.query(s.ok ? "commit" : "rollback"); return s; };
    const s1 = await oturum("ayse@atolye.local", "1.744.293", yukKismi("ist-t4a")); yaz(`  stok yetkili (üretim kaydetme yok): ${sonucMetni(s1)}`);
    denetle("T4", !s1.ok && s1.kod === "42501" && ayni(once, await olc(c)), "üretim yetkisiz → 42501, değişiklik yok");
    const s2 = await oturum("ali@atolye.local", "1.744.186", yukKismi("ist-t4b")); yaz(`  Yönetici, eski sürüm başlığı (kapı 1.744.247): ${sonucMetni(s2)}`);
    denetle("T4", !s2.ok && s2.kod === "AT001" && ayni(once, await olc(c)), "sürüm kapısı (AT001) → hiçbir şey değişmedi (atama silme de geri alındı)");
    const s3 = await oturum("ali@atolye.local", "1.744.293", yukKismi("ist-t4c")); yaz(`  Yönetici, güncel sürüm: ${sonucMetni(s3)}`);
    const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    const kim = await q(c, "select kullanici from public.uis_istek where istek = 'ist-t4c'");
    denetle("T4", s3.ok && !son.atamalar.some((a) => a.id === KISMI) && (kim[0] || {}).kullanici === "ali@atolye.local", "Yönetici → iptal; istek defterinde kullanıcı");
    await c.end(); },
  // HEP YA DA HİÇ: emir güncellemesi reddedilirse (geçici tetikleyici, kalıcı ret benzetimi) atama silmesi de geri alınır.
  T5: async () => {
    const db = kopya("t5", "s3"); const c = await baglan(db); const once = await olc(c);
    await c.query("create function public.t5_ret() returns trigger language plpgsql as 'begin raise exception ''KR999: sınama reddi'' using errcode = ''KR999''; end'");
    await c.query("create trigger t5_ret before update on public.uretim for each row execute function public.t5_ret()");
    const s = await cagri(c, yukKismi("ist-t5")); yaz(`  emir güncellemesi reddedilir: ${sonucMetni(s)}`);
    const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    denetle("T5", !s.ok && ayni(once, son), "emir reddedildi → atama DURUYOR, adım verildi, istek defteri boş (yarım kayıt yok)");
    await c.query("drop trigger t5_ret on public.uretim");
    await c.query("create trigger t5_ret before delete on public.uretim_atamalari for each row execute function public.t5_ret()");
    const s2 = await cagri(c, yukKismi("ist-t5b")); yaz(`  atama silmesi reddedilir: ${sonucMetni(s2)}`);
    denetle("T5", !s2.ok && ayni(once, await olc(c)), "atama silmesi reddedildi → emir de değişmedi");
    await c.query("drop trigger t5_ret on public.uretim_atamalari");
    const s3 = await cagri(c, yukKismi("ist-t5")); yaz(`  ret kalktıktan sonra AYNI istek: ${sonucMetni(s3)}`);
    denetle("T5", s3.ok && !s3.r.tekrar, "reddedilen istek deftere yazılmamıştı → aynı kimlikle yeniden gönderim işlenir");
    await c.end(); },
  // İKİ CİHAZ YARIŞI (iki oturum). (a) iki cihaz aynı işi iptal eder: ikincisi birincinin işlemini bekler, sonra KR153.
  // (b) aynı istek iki oturumdan eşzamanlı: ikincisi bekler, ilk sonucu alır (ikinci işlem yok).
  // (c) iptal sürerken öteki cihaz emir satırını PATCH'ler (eski istemci): bekler, iptalden SONRA yazar — iptalin etkisini görmeden
  //     bayat satır yazarsa sürüm koşulu (surum=eq.N) tutmaz.
  T6: async () => {
    const db = kopya("t6", "s3"); const a = await baglan(db); const b = await baglan(db);
    await a.query("begin"); const sa = await cagri(a, yukKismi("ist-t6a"));
    const bSoz = cagri(b, yukKismi("ist-t6b")); let bBitti = false; bSoz.then(() => { bBitti = true; });
    await new Promise((r) => setTimeout(r, 700)); yaz(`  (a) A işlemde (commit yok): ${sonucMetni(sa)} · B 700 ms sonra ${bBitti ? "BİTTİ (kilit yok!)" : "bekliyor"}`);
    const bekledi = !bBitti; await a.query("commit"); const sb = await bSoz; yaz(`  (a) A commit → B: ${sonucMetni(sb)}`);
    denetle("T6", bekledi && !sb.ok && sb.kod === "KR153", "iki cihaz aynı iş: ikincisi bekledi, KR153 — tek iptal");
    await a.end(); await b.end();
    const db2 = kopya("t6b", "s3"); const a2 = await baglan(db2); const b2 = await baglan(db2);
    await a2.query("begin"); const s1 = await cagri(a2, yukKismi("ist-t6c"));
    const s2Soz = cagri(b2, yukKismi("ist-t6c")); await new Promise((r) => setTimeout(r, 500)); await a2.query("commit");
    const s2 = await s2Soz; yaz(`  (b) aynı istek iki oturum: A ${sonucMetni(s1)} · B ${sonucMetni(s2)}`);
    const n = await q(a2, "select count(*)::int n from public.uis_istek");
    denetle("T6", s2.ok && s2.r.tekrar === true && n[0].n === 1, "aynı istek eşzamanlı: ikincisi ilk sonucu aldı, tek işlem");
    await a2.end(); await b2.end();
    const db3 = kopya("t6c", "s3"); const a3 = await baglan(db3); const b3 = await baglan(db3);
    const surum0 = (await q(a3, `select surum from public.uretim where id = '${EMIR}'`))[0].surum;
    await a3.query("begin"); await cagri(a3, yukKismi("ist-t6d"));
    const pSoz = q(b3, `update public.uretim set not_metni = 'bayat cihaz' where id = '${EMIR}' and surum = ${surum0} returning id`);
    await new Promise((r) => setTimeout(r, 500)); await a3.query("commit"); const p = await pSoz;
    const son = await olc(a3); yaz(`  (c) iptal sırasında bayat PATCH (surum=${surum0}): ${p.length} satır yazıldı · sonra: ${kisa(son)}`);
    denetle("T6", p.length === 0 && son.adim[0].verildi === false && !son.atamalar.some((x) => x.id === KISMI), "bayat PATCH sürüm koşuluna takıldı (0 satır), iptal ezilmedi");
    await a3.end(); await b3.end(); },
  // TAMİR: tamir işi iptal edilince kalan atamalar teslimliyse adım ve emir tamamlanır (079 tamirGeriAlinincaDurum).
  // Kurulum: S4 (6 adet teslimli) + açık tamir işi (1 adet, verilmiş) → adım / emir açık. Ayrıca teslimsiz atama varken tamamlanmaz.
  T7: async () => {
    const db = kopya("t7", "s4"); const c = await baglan(db);
    await c.query(`update public.uretim set asama = 'Üretim', stoga_eklendi_mi = false, proses_ilerleme = jsonb_set(proses_ilerleme, '{0}',
      (proses_ilerleme -> 0) || '{"tamamlandiMi": false, "tamamlanmaTarihi": null}') where id = '${EMIR}'`);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamir_mi, tamir_kaynak_proses, tamir_sebep)
      values ('atama-tamir-1', '${EMIR}', 'Üretim', 'zc-usta', '{"40": 1}', 1, true, now(), true, 'Üretim', 'sınama')`);
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const s = await cagri(c, { istek: "ist-t7", uretimId: EMIR, proses: "Üretim", atamaId: "atama-tamir-1", once: { miktar: 1, personelId: "zc-usta", tamirMi: true } });
    yaz(`  tamir işi iptali: ${sonucMetni(s)}`); const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    denetle("T7", s.ok && son.adim[0].tamam === true && son.asama === "Tamamlandı" && son.stoga === true && s.r.emirTamamlandi === true, "tamir iptali → adım ve emir tamamlandı");
    denetle("T7", son.stok === once.stok && son.iscilik === once.iscilik && son.yan_etki === once.yan_etki, "stok / işçilik / öteki tablolar değişmedi");
    await c.end();
    const db2 = kopya("t7b", "s3"); const c2 = await baglan(db2);
    await c2.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamir_mi, tamir_kaynak_proses)
      values ('atama-tamir-2', '${EMIR}', 'Üretim', 'zc-usta', '{"40": 1}', 1, true, now(), true, 'Üretim')`);
    const s2 = await cagri(c2, { istek: "ist-t7b", uretimId: EMIR, proses: "Üretim", atamaId: "atama-tamir-2", once: { miktar: 1, personelId: "zc-usta", tamirMi: true } });
    const son2 = await olc(c2); yaz(`  teslimsiz iş varken tamir iptali: ${sonucMetni(s2)} · sonra: ${kisa(son2)}`);
    denetle("T7", s2.ok && son2.adim[0].tamam !== true && son2.asama !== "Tamamlandı", "teslimsiz atama varken emir tamamlanmadı");
    const s3 = await cagri(c2, { istek: "ist-t7c", uretimId: EMIR, proses: "Üretim", atamaId: KISMI, once: { miktar: 2, personelId: "zc-usta", tamirMi: true } });
    yaz(`  olağan işi tamir diye iptal (bayat tamir işareti): ${sonucMetni(s3)}`);
    denetle("T7", !s3.ok && s3.kod === "KR155", "tamir işareti uyuşmuyor → KR155");
    await c2.end(); },
  // ESKİ YOL: atama yalnız emrin JSON listesinde (alt v2 öncesi kayıt) — JSON'dan çıkar, tablo satırı yok.
  T8: async () => {
    const db = kopya("t8", "s3"); const c = await baglan(db);
    await c.query(`update public.uretim set proses_ilerleme = jsonb_set(proses_ilerleme, '{0,atamalar}',
      '[{"id": "atama-json-1", "miktar": 1, "personelId": "zc-usta", "verildiMi": true, "tamamlandiMi": false}]') where id = '${EMIR}'`);
    const s = await cagri(c, { istek: "ist-t8", uretimId: EMIR, proses: "Üretim", atamaId: "atama-json-1", once: { miktar: 1, personelId: "zc-usta", tamirMi: false } });
    const son = await olc(c); yaz(`  JSON atama iptali: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("T8", s.ok && son.adim[0].jsonAtama === 0 && son.atamalar.some((a) => a.id === KISMI), "JSON atama çıktı, tablo atamalarına dokunulmadı");
    await c.end(); },
  // BAYAT CİHAZ ALT SATIRI GERİ YAZAR MI? İptalden sonra atamayı hâlâ ekranında gören cihaz teslim alırsa alt satırı alt_yaz ile upsert eder.
  // ÖNCE (196 yok, 292 yolu: alt_yaz sil): atama "teslimli" olarak geri gelir, adım "verilmedi" kalır. SONRA (196): KR156, atama yok.
  T10: async () => {
    const yukle = (c) => q(c, `select to_jsonb(a) r from public.uretim_atamalari a where id = '${KISMI}'`).then((x) => x[0].r);
    const diril = (c, satir) => q(c, "select public.alt_yaz($1::jsonb) r", [JSON.stringify({ uretim_atamalari: { satirlar: [{ ...satir, tamamlandi_mi: true }] } })])
      .then((x) => ({ ok: true, r: x[0].r }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
    const db0 = kopya("t10a", "s3", false); const c0 = await baglan(db0); const satir = await yukle(c0);
    await q(c0, `update public.uretim set proses_ilerleme = jsonb_set(proses_ilerleme, '{0,verildiMi}', 'false') where id = '${EMIR}'`);
    await q(c0, "select public.alt_yaz($1::jsonb)", [JSON.stringify({ uretim_atamalari: { sil: [KISMI] } })]);
    const s0 = await diril(c0, satir); const son0 = await olc0(c0);
    yaz(`  ÖNCE (196 yok, 292 iki istekli iptal sonrası bayat teslim yazması): ${sonucMetni(s0)} · ${kisa(son0)}`);
    denetle("T10", s0.ok && son0.atamalar.some((a) => a.id === KISMI && a.t) && son0.adim[0].verildi === false, "ÖNCE: iptal edilen atama teslimli olarak GERİ YAZILDI, adım verilmedi (kayık — ölçüldü)");
    await c0.end();
    const db = kopya("t10b", "s3"); const c = await baglan(db); const satir2 = await yukle(c);
    await cagri(c, yukKismi("ist-t10")); const ara = await olc(c);
    const s1 = await diril(c, satir2); const son = await olc(c);
    yaz(`  SONRA (196): ${sonucMetni(s1)} · ${kisa(son)}`);
    denetle("T10", !s1.ok && s1.kod === "KR156" && ayni(ara, son), "SONRA: bayat yazma KR156, atama geri gelmedi, hiçbir şey değişmedi");
    const satirB = (await q(c, `select to_jsonb(a) r from public.uretim_atamalari a where id = '${B}'`))[0].r;
    const s2 = await q(c, "select public.alt_yaz($1::jsonb) r", [JSON.stringify({ uretim_atamalari: { satirlar: [{ ...satirB, tamir_sebep: "sınama güncellemesi" }] } })])
      .then((x) => ({ ok: true, r: x[0].r }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
    yaz(`  var olan atamanın güncellenmesi: ${sonucMetni(s2)}`);
    denetle("T10", s2.ok, "var olan atamanın güncellenmesi engellenmedi (yalnız ekleme denetlenir)");
    const s3 = await q(c, `insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi) values ('atama-yeni-1', '${EMIR}', 'Üretim', 'zc-usta', '{"40": 2}', 2, true) returning id`)
      .then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code }));
    denetle("T10", s3.ok, "yeni kimlikle iş verme engellenmedi");
    await c.end(); },
  // GERİ ALMA: (1) olağan geri alma işlevi kaldırır, KR156 koruması ve istek defteri KALIR — iptal edilmiş atama yine geri yazılamaz,
  // 292 yolu (alt_yaz sil + yeni kimlikle iş verme) etkilenmez. (2) koruma kaldır dosyası (ayrı karar): koruma ve defter kalkar — bayat
  // yazma iptal edilmiş atamayı yeniden ekler (RİSK, ölçülür). (3) yeniden kurulum.
  // T11 — YETKİ YENİDEN GÖNDERİMDE DE (8 Aralık, inceleme #408). Önceki sürüm önceki sonucu yetki denetiminden ÖNCE döndürüyordu.
  // Ayşe'ye üretim kaydetme verilir → iptal (istek X) → yetkisi kaldırılır → aynı istek: (c) Ayşe'nin kendisi, (d) başka yetkili kullanıcı
  // (Ali, Yönetici), (e) defterde olmayan yetkisiz hesap. Beklenen (yeni): (c) 42501 + "İLK gönderim iptali YAPMIŞTI", sonuç verisi yok;
  // (d) KR157; (e) olağan 42501 (önceki gönderimden söz etmez). Hiçbirinde kayıt değişmez, defterde tek satır kalır.
  T11: async () => {
    const db = kopya("t11", "s3"); const c = await baglan(db);
    const oturum = async (eposta, p) => {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ email: eposta, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "1.744.293" })]);
      const s = await cagri(c, p); await c.query(s.ok ? "commit" : "rollback"); return s; };
    const uretimYetkisi = (v) => c.query(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'eposta' = 'ayse@atolye.local'
      then jsonb_set(k, '{yetkiler,uretim}', $1::jsonb, true) else k end order by o) from jsonb_array_elements(veri -> 'kullanicilar') with ordinality x(k, o))) where id = 'tekil'`,
      [JSON.stringify({ goruntuleme: true, kaydetme: v })]);
    await uretimYetkisi(true);
    const a = await oturum("ayse@atolye.local", yukKismi("ist-t11")); yaz(`  (a) Ayşe üretim kaydetme VAR, iptal: ${sonucMetni(a)}`);
    const b = await oturum("ayse@atolye.local", yukKismi("ist-t11")); yaz(`  (b) Ayşe aynı istek, yetkili: ${sonucMetni(b)}`);
    const sonra0 = await olc(c); yaz(`  iptal sonrası: ${kisa(sonra0)}`);
    await uretimYetkisi(false); yaz("  Ayşe'nin üretim kaydetme yetkisi KALDIRILDI");
    const cc = await oturum("ayse@atolye.local", yukKismi("ist-t11")); yaz(`  (c) Ayşe aynı istek, yetkisiz: ${sonucMetni(cc)}`);
    const d = await oturum("ali@atolye.local", yukKismi("ist-t11")); yaz(`  (d) Ali (Yönetici, başka kullanıcı) aynı istek: ${sonucMetni(d)}`);
    const e = await oturum("yok@atolye.local", yukKismi("ist-t11")); yaz(`  (e) tanımsız hesap (yetkisiz) aynı istek: ${sonucMetni(e)}`);
    const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    denetle("T11", a.ok && !a.r.tekrar && b.ok && b.r.tekrar === true, "yetkili kullanıcı: iptal + aynı isteğin yeniden gönderimi ilk sonucu döndürür (davranış korunur)");
    denetle("T11", !cc.ok && cc.kod === "42501" && /İLK gönderim iptali YAPMIŞTI/.test(cc.ileti), "yetkisi kaldırılan kullanıcının yeniden gönderimi → 42501, önceki sonuç DÖNMEZ, ileti ilk gönderimin yapıldığını söyler");
    denetle("T11", !d.ok && d.kod === "KR157", "başka (yetkili) kullanıcı aynı istek kimliğiyle → KR157, önceki sonuç DÖNMEZ");
    denetle("T11", !e.ok && e.kod === "42501" && !/İLK gönderim/.test(e.ileti), "başka yetkisiz hesap → olağan 42501 (önceki gönderimden söz etmez)");
    denetle("T11", ayni(sonra0, son) && Number(son.istek_say) === 1, "(c)–(e) hiçbir kaydı değiştirmedi; defterde tek satır");
    await c.end(); },
  T9: async () => {
    const db = kopya("t9", "s3"); const c = await baglan(db);
    const satir = (await q(c, `select to_jsonb(a) r from public.uretim_atamalari a where id = '${KISMI}'`))[0].r;
    await cagri(c, yukKismi("ist-t9")); const ara = await olc(c); await c.end();
    psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", GERI_AL]);
    const c2 = await baglan(db);
    const var1 = await q(c2, "select to_regprocedure('public.is_verme_iptal(jsonb)') is not null f, to_regclass('public.uis_istek') is not null t, exists (select 1 from pg_trigger where tgname = 'uis_iptal_atama_koru') k");
    const veri = await q(c2, `select count(*)::int n, (select proses_ilerleme -> 0 ->> 'verildiMi' from public.uretim where id = '${EMIR}') v from public.uretim_atamalari`);
    yaz(`  olağan geri alma sonrası: işlev ${var1[0].f} · defter ${var1[0].t} · koruma tetikleyicisi ${var1[0].k} · atama sayısı ${veri[0].n} · adım verildiMi ${veri[0].v}`);
    denetle("T9", !var1[0].f && var1[0].t && var1[0].k && veri[0].n === ara.atamalar.length && veri[0].v === "false", "olağan geri alma: işlev kalktı, koruma ve defter KALDI, veri yerinde");
    const diril = (cc) => q(cc, "select public.alt_yaz($1::jsonb) r", [JSON.stringify({ uretim_atamalari: { satirlar: [{ ...satir, tamamlandi_mi: true }] } })]).then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code }));
    const d1 = await diril(c2); yaz(`  geri almadan sonra bayat teslim yazması: ${d1.ok ? "YAZILDI" : `RET ${d1.kod}`}`);
    denetle("T9", !d1.ok && d1.kod === "KR156", "geri almadan sonra da iptal edilmiş atama geri yazılamıyor (KR156)");
    await q(c2, `update public.uretim_atamalari set verildi_mi = true where id = '${B}'`);
    const y292 = await q(c2, `insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi) values ('atama-292-yeni', '${EMIR}', 'Üretim', 'zc-usta', '{"40": 2}', 2, true) returning id`).then(() => true, () => false);
    const s292 = await q(c2, "select public.alt_yaz($1::jsonb)", [JSON.stringify({ uretim_atamalari: { sil: ["atama-292-yeni"] } })]).then(() => true, () => false);
    denetle("T9", y292 && s292, "geri almadan sonra 292 yolu (yeni iş verme + alt_yaz ile silme) engellenmedi");
    await c2.end();
    psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", KORUMA_KALDIR]);
    const c3 = await baglan(db);
    const var2 = await q(c3, "select to_regclass('public.uis_istek') is not null t, exists (select 1 from pg_trigger where tgname = 'uis_iptal_atama_koru') k");
    const d2 = await diril(c3); const son = await olc0(c3);
    yaz(`  koruma kaldırıldıktan sonra: defter ${var2[0].t} · tetikleyici ${var2[0].k} · bayat teslim yazması ${d2.ok ? "YAZILDI" : `RET ${d2.kod}`} · ${kisa(son)}`);
    denetle("T9", !var2[0].t && !var2[0].k && d2.ok && son.atamalar.some((x) => x.id === KISMI && x.t) && son.adim[0].verildi === false,
      "RİSK ölçüldü: koruma kalkınca iptal edilmiş atama teslimli olarak geri yazılıyor, adım 'verilmedi' (kayık)");
    await c3.end();
    psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", UYGULA]); yaz("  yeniden kurulum: tamam");
  },
};

(async () => {
  const sec = (process.argv[2] || Object.keys(SENARYO).join(",")).split(",");
  yaz(`196 sunucu sınaması · kaynak ${ONCEKI} · ${new Date().toISOString().slice(0, 10)}`);
  for (const ad of sec) {
    yaz(`\n══ ${ad} ══`);
    try { await SENARYO[ad](); } catch (e) { yaz(`  HATA ${e.message}`); SONUC.push([ad, "HATA", "KALDI"]); }
  }
  const dbs = psql("postgres", ["-Atc", "select datname from pg_database where datname like 's196_%'"]).split("\n").filter(Boolean);
  if (!process.env.TUT) for (const x of dbs) psql("postgres", ["-qc", `drop database if exists ${x} with (force)`]);
  const g = SONUC.filter((x) => x[2] === "GEÇTİ").length, k = SONUC.filter((x) => x[2] !== "GEÇTİ").length;
  yaz(`\nSONUÇ: ${g} geçti · ${k} kaldı`);
  if (process.env.CIKTI) fs.writeFileSync(process.env.CIKTI, satirlar.join("\n") + "\n");
  process.exit(k ? 1 : 0);
})();
