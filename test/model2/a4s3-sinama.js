// A4 DİLİM 5 — S-3 TAM BÜTÜNLÜĞÜ: ORTAK SUNUCU ALTYAPISI SINAMASI ("ALTYAPI SINAMASI") — YALNIZ YEREL PostgreSQL. Canlıya bağlanmaz.
// Kapsam: stok-v2/tasarim/237-A4-5-S3-BUTUNLUK-KAPSAMI.md (2. sürüm) + 15 Aralık kararları; paket stok-v2/model2/M4-5-s3-butunluk.sql.
//
// BU BİR ALTYAPI SINAMASIDIR: gerçek satış sevkiyatı (A5) ve gerçek satış / alış faturası yazıcısı (dilim 8) YOKTUR. Onların yerine, ortak
// güvencenin bir yazıcı tarafından nasıl kullanılacağını göstermek için YALNIZ BU DOSYANIN kurduğu "sinama5" şemasında sınama yazıcıları
// vardır (sevk + fatura + isteğe bağlı tahsilat birlikte; ayrı mali yarı; sonradan fatura; kaynağa bağlı iade; bekleyen bağı çözüp geri alma).
// Bu yazıcılar kurulum paketinde YOKTUR, hiçbir uygulama rolüne (anon / authenticated / service_role) açılmaz: yalnız sınamanın kendi
// NOLOGIN rolü (sinama5_rol) çağırır (K grubu bunu ölçer). Gerçek satış / fatura bütünlüğü A5 ve dilim 8'de AYRICA ölçülecek.
//
// Fikstür: A3 fikstürü (D1 + M4) + M4-2 + M4-3 + M4-4; M4-5'siz kopya (K grubu için) ayrılır, sonra M4-5 kurulur.
// "YARIM KAYIT YOK" kanıtı: başarısız her işlemden önce ve sonra BÜTÜN public tabloları + sinama5.mali_belge (satır sayısı + içerik md5'i) aynı.
// Gruplar: K (kurulum / geri alma / erişim), A (atomiklik), S (S-3 kapısı: ayrı mali yarı), Y (yetki / sahiplik), T (tekrar gönderim),
//          E (eşzamanlılık), B (bağımsız mali işlemler), D (sonradan fatura), G (geri alma / iade / bekleyen), M (MB-7 denetimi),
//          H (hakediş cari kaydı: eski görünüm / ekstre / bakiye tek kez), C (aynı kaynağa eşzamanlı iki geri alma),
//          R (ret nedenlerinde bütün grubun değişmezliği; pasif varyant M4-5b kurulu kopyada), P / U (pasif varyant kuralı M4-5b: fiş / sevk /
//          iade / geri alma / eşzamanlılık; ayırma / ustaya verme / aktarma / teslim / mal kabul / iade / çözme).
// Tek tek seçilir: node a4s3-sinama.js A,S
process.env.A3_M4 = "1";
const path = require("path");
const fs = require("fs");
const O = require("./ortak");
const A3 = require("./a3-sinama");
const A4D = require("./a4d-sinama");
const { psql, psqlDene, semaOzet, baglan, dene, deneTx, ikili, degismezlik, tablolar, farklar } = O;
const { deger, tek, kodu, ist, PER, KUL, V, subOf } = A3;

const KOK = path.join(__dirname, "../..");
const M45 = path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk.sql");
const M45G = path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk-geri-al.sql");
const SECIM = (process.argv[2] || "K,A,S,Y,T,E,B,D,G,M,H,C,R,P,U").split(",");
const M44_IZ = "0804273908275a4a110e88861a2697e9";
const IZ_SQL = (haric) => `select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%'${haric ? " and p.proname not like 'stk2\\_s3\\_%'" : ""}`;

let gec = 0, kal = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
// Bulgu: davranış ÖLÇÜLDÜ ve kayda geçti, ama beklenen davranış henüz karara bağlı değil (geçti / kaldı sayılmaz; ⚠ olarak raporlanır).
let uyari = 0; const bulgular = [];
function bulgu(kod, olcum, ayrinti = "") { uyari++; bulgular.push(kod.split(" ")[0]); yaz(`⚠ ${kod} — ölçüm: ${olcum ? "kabul edildi" : "reddedildi"}${ayrinti ? " · " + ayrinti : ""}`); }
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/psql:[^ ]*: /g, "").replace(/\s+/g, " ").slice(0, n);
const kd = (r) => `${kodu(r)}${r.ok ? "" : " «" + kisa(r.ileti, 110) + "»"}`;
const N = (x) => Number(x);
let M44DB; // M4-5'siz kopya

// ───── sınama kullanıcıları (uydurma e-postalar; kişi adı yok) ─────
const U = { h: "s5hepsi@atolye.local", h2: "s5hepsi2@atolye.local", s: "s5stok@atolye.local", c: "s5cari@atolye.local", yon: "s5yon@atolye.local" };
const UY = {
  h: { stok: { kaydetme: true, silme: true }, cari: { kaydetme: true } },
  h2: { stok: { kaydetme: true, silme: true }, cari: { kaydetme: true } },
  s: { stok: { kaydetme: true, silme: true } },
  c: { cari: { kaydetme: true } },
};
async function kullanicilar(c) {
  const k = Object.keys(U).map((a) => ({ id: "s5-" + a, kullaniciAdi: U[a].split("@")[0], eposta: U[a], rol: a === "yon" ? "Yönetici" : "Personel", ...(UY[a] ? { yetkiler: UY[a] } : {}) }));
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
}
const claims = (e) => JSON.stringify({ role: "authenticated", email: e, sub: subOf(e) });

// ───── SINAMA YAZICILARI (yalnız bu dosya kurar; kurulum paketinde yok) ─────
// Gerçek A5 / dilim 8 yazıcısının yerine geçmez; ortak güvencenin (grup isteği → stok fişi → kapı → bağ) doğru sırayla kullanıldığında
// ne sağladığını ve yanlış kullanıldığında (ayrı mali yarı, sahte işaret, başka kullanıcının fişi…) neyi reddettiğini ölçmek içindir.
const SINAMA5 = `
create schema sinama5;
revoke all on schema sinama5 from public;
do $$ begin if not exists (select 1 from pg_roles where rolname = 'sinama5_rol') then create role sinama5_rol nologin; end if; end $$;
grant usage on schema sinama5 to sinama5_rol;
create table sinama5.mali_belge (
  id text primary key, tur text not null, cari_id text, tutar numeric not null check (tutar > 0), islem_grubu text,
  durum text not null default 'kesin', olusturan uuid, olusturma timestamptz not null default now());
revoke all on sinama5.mali_belge from public;

-- Sevk (ÇIK) + isteğe bağlı satış faturası (birlikte bağ) + isteğe bağlı peşin tahsilat (bağsız) — tek işlem, tek grup, tek istek.
create function sinama5.sevk_fatura_yaz(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_istek text := p ->> 'istek'; v_r jsonb; v_grup text; v_fis jsonb; v_hid bigint; v_m numeric; v_belge text; v_tah text; v_d text;
begin
  v_r := public.stk2_s3_grup_istek_bak(v_istek, p);
  if v_r is not null then return v_r; end if;
  v_grup := 'sg:' || v_istek;
  v_fis := public.stk2_fis_yaz(jsonb_build_object('istek', v_istek || ':stok', 'tur', 'CIK', 'neden_id', p -> 'neden_id', 'islem_grubu', v_grup,
    'satirlar', p -> 'satirlar'));
  select id, -miktar into v_hid, v_m from public.stk2_hareket where fis_id = v_fis ->> 'fis_id' order by satir_no limit 1;
  if p ? 'fatura' then
    perform public.stk2_yetki(array['cari'], 'kaydetme');
    if not exists (select 1 from public.cariler where id = p -> 'fatura' ->> 'cari_id' and not coalesce(pasif, false)) then
      raise exception 'Sınama yazıcısı: cari yok ya da pasif' using errcode = 'S5001';
    end if;
    v_belge := 'sf:' || v_istek; v_d := coalesce(p -> 'fatura' ->> 'durum', 'kesin');
    insert into sinama5.mali_belge (id, tur, cari_id, tutar, islem_grubu, durum, olusturan)
      values (v_belge, 'satis_faturasi', p -> 'fatura' ->> 'cari_id', (p -> 'fatura' ->> 'tutar')::numeric, v_grup, v_d, auth.uid());
    perform public.stk2_s3_bagla(jsonb_build_object('mali_belge_tur', 'satis_faturasi', 'mali_belge_id', v_belge, 'bag_turu', 'birlikte',
      'islem_grubu', v_grup, 'durum', v_d, 'satirlar', jsonb_build_array(jsonb_build_object('mali_satir_no', 1, 'stok_hareket_id', v_hid,
      'miktar', coalesce((p -> 'fatura' ->> 'miktar')::numeric, v_m)))));
  end if;
  if p ? 'tahsilat' then
    perform public.stk2_yetki(array['cari'], 'kaydetme');
    v_tah := 'th:' || v_istek;
    insert into sinama5.mali_belge (id, tur, cari_id, tutar, islem_grubu, olusturan)
      values (v_tah, 'tahsilat', p -> 'tahsilat' ->> 'cari_id', (p -> 'tahsilat' ->> 'tutar')::numeric, v_grup, auth.uid());
  end if;
  v_r := jsonb_build_object('fis_id', v_fis ->> 'fis_id', 'hareket_id', v_hid, 'fatura_id', v_belge, 'tahsilat_id', v_tah, 'islem_grubu', v_grup);
  perform public.stk2_s3_grup_istek_kaydet(v_istek, p, v_r);
  return v_r;
end $f$;

-- Mali yarıyı AYRICA gönderen (saldırgan / yanlış istemci) yazıcı: {belge, islem_grubu, hareket_id, miktar, sahte_isaret?, stok?}
-- stok verilirse önce BU işlemde başka bir grubun stok fişini yazar (stok.islem_grubu ile).
create function sinama5.mali_yari_yaz(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if p ? 'stok' then perform public.stk2_fis_yaz(p -> 'stok'); end if;
  if coalesce((p ->> 'sahte_isaret')::boolean, false) then
    perform set_config('stk2.grup_yazildi', coalesce(current_setting('stk2.grup_yazildi', true), '') || '|' || (p ->> 'islem_grubu') || '|', true);
  end if;
  perform public.stk2_yetki(array['cari'], 'kaydetme');
  insert into sinama5.mali_belge (id, tur, cari_id, tutar, islem_grubu, olusturan)
    values (p ->> 'belge', 'satis_faturasi', 'inc-musteri', 1, p ->> 'islem_grubu', auth.uid());
  return public.stk2_s3_bagla(jsonb_build_object('mali_belge_tur', coalesce(p ->> 'tur', 'satis_faturasi'), 'mali_belge_id', p ->> 'belge',
    'bag_turu', coalesce(p ->> 'bag_turu', 'birlikte'), 'islem_grubu', p -> 'islem_grubu', 'durum', 'kesin',
    'satirlar', jsonb_build_array(jsonb_build_object('mali_satir_no', 1, 'stok_hareket_id', (p ->> 'hareket_id')::bigint, 'miktar', (p ->> 'miktar')::numeric))));
end $f$;

-- Sonradan fatura (önceki irsaliye / kabul satırlarına): {tur, belge, durum, satirlar:[{stok_hareket_id, miktar}]}. Stok yazmaz.
create function sinama5.sonradan_fatura(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  perform public.stk2_yetki(array['cari'], 'kaydetme');
  insert into sinama5.mali_belge (id, tur, cari_id, tutar, durum, olusturan)
    values (p ->> 'belge', p ->> 'tur', 'inc-musteri', 1, coalesce(p ->> 'durum', 'kesin'), auth.uid());
  return public.stk2_s3_bagla(jsonb_build_object('mali_belge_tur', p ->> 'tur', 'mali_belge_id', p ->> 'belge', 'bag_turu', 'sonradan',
    'durum', coalesce(p ->> 'durum', 'kesin'), 'satirlar',
    (select jsonb_agg(jsonb_build_object('mali_satir_no', o, 'stok_hareket_id', (x ->> 'stok_hareket_id')::bigint, 'miktar', (x ->> 'miktar')::numeric) order by o)
       from jsonb_array_elements(p -> 'satirlar') with ordinality t(x, o))));
end $f$;

-- Kaynağa bağlı iade: GİR fişi + iade bağı, tek işlem. {istek, satirlar:[{kaynak_hareket_id, varyant_id, depo_id, miktar}]}
create function sinama5.iade_yaz(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_fis jsonb; v_bag jsonb;
begin
  v_fis := public.stk2_fis_yaz(jsonb_build_object('istek', p ->> 'istek', 'tur', 'GIR', 'satirlar',
    (select jsonb_agg(jsonb_build_object('varyant_id', x ->> 'varyant_id', 'depo_id', x ->> 'depo_id', 'girilen_miktar', (x ->> 'miktar')::numeric) order by o)
       from jsonb_array_elements(p -> 'satirlar') with ordinality t(x, o))));
  v_bag := public.stk2_s3_iade_bagla(jsonb_build_object('satirlar',
    (select jsonb_agg(jsonb_build_object('kaynak_hareket_id', (x ->> 'kaynak_hareket_id')::bigint, 'iade_hareket_id', h.id,
       'miktar', coalesce((x ->> 'bag_miktar')::numeric, (x ->> 'miktar')::numeric)) order by o)
       from jsonb_array_elements(p -> 'satirlar') with ordinality t(x, o) join public.stk2_hareket h on h.fis_id = v_fis ->> 'fis_id' and h.satir_no = o)));
  return jsonb_build_object('fis_id', v_fis ->> 'fis_id') || v_bag;
end $f$;

-- Kabul / sevk fişini geri alırken bekleyen fatura bağlarını AYNI işlemde çözer; etkilenen mali belgeler "yeniden_incele"ye düşer.
create function sinama5.bekleyen_coz_geri_al(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare v jsonb; g jsonb;
begin
  v := public.stk2_s3_bekleyen_coz_fis(p ->> 'fis_id', 'kaynak fiş geri alınıyor');
  update sinama5.mali_belge set durum = 'yeniden_incele' where id in (select x ->> 'mali_belge_id' from jsonb_array_elements(v) x);
  g := public.stk2_geri_al(jsonb_build_object('istek', p ->> 'istek', 'fis_id', p ->> 'fis_id'));
  return jsonb_build_object('cozulen', v, 'geri_al', g);
end $f$;

-- İki bağlantılı yarışlar için: oturum kimliğini işlem içinde verip bir yazıcıyı çağırır (yalnız sınama).
create function sinama5.olarak(p_claims jsonb, p_fn text, p_yuk jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', p_claims::text, true);
  execute format('select %s($1)', p_fn) into r using p_yuk;
  return r;
end $f$;

revoke all on all functions in schema sinama5 from public;
grant execute on all functions in schema sinama5 to sinama5_rol;
`;

// Oturum: sınama rolü + uydurma kullanıcı; işlem kesinleşir ya da geri alınır.
async function S5(c, eposta, sql, p = [], { kesinlestir = true, rol = "sinama5_rol" } = {}) {
  await c.query("begin");
  if (eposta) await c.query("select set_config('request.jwt.claims', $1, true)", [claims(eposta)]);
  if (rol) await c.query(`set local role ${rol}`);
  let r = await deneTx(c, sql, p);
  // Ertelenmiş kısıt (M4-5b pasif varyant GİR denetimi) COMMIT anında hata verebilir: istemci bunu işlemin reddi olarak alır.
  if (r.ok && kesinlestir) { const k = await dene(c, "commit"); if (!k.ok) { r = k; await dene(c, "rollback"); } } else await c.query("rollback");
  if (r.ok) r.s = r.rows[0] && Object.values(r.rows[0])[0];
  return r;
}
const w = (c, e, fn, yuk, o) => S5(c, e, `select sinama5.${fn}($1::jsonb) r`, [JSON.stringify(yuk)], o);
let FXD; // depo / neden kimlikleri
const sevkYuk = (m, ek = {}) => ({ istek: ist("sv"), neden_id: FXD.N.fire, satirlar: [{ varyant_id: V.S40, depo_id: FXD.D.C, girilen_miktar: m }], ...ek });
const FAT = (ek = {}) => ({ cari_id: "inc-musteri", tutar: 100, ...ek });
const girYuk = (m, varyant = V.S40) => ({ istek: ist("gr"), tur: "GIR", satirlar: [{ varyant_id: varyant, depo_id: FXD.D.C, girilen_miktar: m }] });
const cikYuk = (m, varyant = V.S40) => ({ istek: ist("ck"), tur: "CIK", neden_id: FXD.N.fire, satirlar: [{ varyant_id: varyant, depo_id: FXD.D.C, girilen_miktar: m }] });
// Fiş (C sınıfı: yalnız stok) uygulama rolüyle — irsaliyeli sevk / kabul yerine.
const fisYaz = (c, e, yuk) => S5(c, e, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(yuk)], { rol: "authenticated" });
const geriAl = (c, e, fisId, o) => S5(c, e, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("ga"), fis_id: fisId })], { rol: "authenticated", ...o });
const hid = (c, fisId) => deger(c, "select id from stk2_hareket where fis_id = $1 order by satir_no limit 1", [fisId]);
const kalan = (c, h) => deger(c, "select trim_scale(stk2_s3_kalan($1))::text", [h]);
const ayna = (db) => ({ ...degismezlik(db, tablolar(db)), "sinama5.mali_belge": psql(db, ["-c", "select count(*) || ':' || md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from sinama5.mali_belge x"]).trim() });
const sayilar = (c) => tek(c, `select (select count(*) from stk2_fis)::int fis, (select count(*) from stk2_hareket)::int har, (select count(*) from stk2_s3_bag)::int bag,
  (select count(*) from stk2_s3_iade_bag)::int iade, (select count(*) from stk2_s3_grup_istek)::int gi, (select count(*) from sinama5.mali_belge)::int mb`);
const denetimTemiz = async (c) => { const r = (await c.query("select kod, sayi from stk2_s3_denetim_v where sayi <> 0")).rows; return { temiz: !r.length, d: JSON.stringify(r) }; };

// Fikstür kopyası: M4-5 kurulu; sınama şeması + kullanıcılar + Depo C'ye 200 + 50 (S40 / S41) stok.
async function kopya5(ad) {
  const k = await A3.kopya(ad);
  psql(k.db, ["-c", SINAMA5]);
  await kullanicilar(k.c);
  for (const [v, m] of [[V.S40, 200], [V.S41, 50]]) { const r = await fisYaz(k.c, U.h, girYuk(m, v)); if (!r.ok) throw new Error("fikstür stoğu: " + kd(r)); }
  return k;
}

// ════════════════ K — kurulum / geri alma / erişim ════════════════
async function grupK() {
  yaz("\n── K — kurulum önkoşulu, geri alma, erişim (sınama yazıcıları pakette ve uygulama rollerinde yok)");
  const t0 = psqlDene(A3.yeniDb("k0", A3.FIKS), ["-f", M45]);
  ok("5-K-1a M4-5 kuruluyken ikinci kurulum reddedilir (zaten var)", !t0.ok && /zaten var/.test(t0.hata), kisa(t0.hata, 120));
  const k1 = A3.yeniDb("k1", M44DB);
  psql(k1, ["-c", "create or replace function public.stk2_s3_yok() returns int language sql as $$ select 1 $$; create or replace function public.stk2_zz() returns int language sql as $$ select 1 $$"]);
  const sh1 = semaOzet(k1).ozet;
  const t1 = psqlDene(k1, ["-f", M45]);
  ok("5-K-1b stk2 işlevleri M4-4 hâlinde değilse (parmak izi) kurulmaz, şema aynı", !t1.ok && /parmak izi/.test(t1.hata) && semaOzet(k1).ozet === sh1, kisa(t1.hata, 120));
  const t1c = psqlDene(A3.yeniDb("k1c", A3.KURULU), ["-f", M45]);
  ok("5-K-1c M4-4 kurulu değilken kurulmaz", !t1c.ok && /M4-4/.test(t1c.hata), kisa(t1c.hata, 120));
  ok("5-K-1d kurulumdan sonra mevcut stk2 işlevlerinin parmak izi (stk2_s3_ hariç) M4-4'tekiyle aynı: hiçbir mevcut yazıcının gövdesi değişmedi",
    psql(A3.FIKS, ["-c", IZ_SQL(true)]).trim() === M44_IZ, psql(A3.FIKS, ["-c", IZ_SQL(true)]).trim());
  const s0 = semaOzet(M44DB).ozet;
  const bos = A3.yeniDb("k2", A3.FIKS);
  const g7 = O.m7GeriAl(bos); // M7_EK: M7-0b1 M4-5'ten SONRA kurulduğu için önce o geri alınır
  const g = g7.ok ? psqlDene(bos, ["-f", M45G]) : g7;
  ok("5-K-2a boş kopyada geri al: şema dökümü M4-5 öncesiyle birebir (sahiplik / yetki dahil), parmak izi M4-4", g.ok && semaOzet(bos).ozet === s0
    && psql(bos, ["-c", IZ_SQL(false)]).trim() === M44_IZ, `${g.ok ? "" : kisa(g.hata)} ${s0.slice(0, 10)} / ${semaOzet(bos).ozet.slice(0, 10)}`);
  const t2 = psqlDene(bos, ["-f", M45]);
  ok("5-K-2b geri alınmış kopyaya yeniden kurulum yapılabilir", t2.ok, kisa(t2.hata, 120));
  const { db, c } = await kopya5("k3");
  try {
    const r = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT() }));
    const sh = semaOzet(db).ozet;
    const t3 = psqlDene(db, ["-f", M45G]);
    ok("5-K-2c bağ / istek kaydı varken geri al YAPILMAZ, şema aynı", r.ok && !t3.ok && /kayıt/.test(t3.hata) && semaOzet(db).ozet === sh, kisa(t3.hata, 140));
    // Erişim: tablolar, görünüm, stk2_s3_ işlevleri ve sınama şeması hiçbir uygulama rolüne açık değil.
    const er = psql(db, ["-c", `select string_agg(x, ',' order by x) from (
      select r || ':' || t x from unnest(array['anon','authenticated','service_role']) r, unnest(array['stk2_s3_bag','stk2_s3_iade_bag','stk2_s3_grup_istek','stk2_s3_denetim_v']) t
        where has_table_privilege(r, 'public.' || t, 'select') or has_table_privilege(r, 'public.' || t, 'insert') or has_table_privilege(r, 'public.' || t, 'update')
      union all select r || ':' || p.oid::regprocedure::text from unnest(array['anon','authenticated','service_role']) r, pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname like 'stk2\\_s3\\_%' and has_function_privilege(r, p.oid, 'execute')
      union all select r || ':sinama5' from unnest(array['anon','authenticated','service_role']) r where has_schema_privilege(r, 'sinama5', 'usage')
      union all select r || ':' || p.oid::regprocedure::text from unnest(array['anon','authenticated','service_role']) r, pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'sinama5' and has_function_privilege(r, p.oid, 'execute')) q`]).trim();
    const ns = psql(db, ["-c", "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2\\_s3\\_%'"]).trim();
    ok("5-K-3a erişim: stk2_s3_ tabloları / görünümü / işlevleri ve sinama5 şeması anon / authenticated / service_role'e kapalı (hak yok)", er === "" && N(ns) >= 9, `açık: «${er}» · işlev ${ns}`);
    const a1 = await S5(c, U.h, "select stk2_s3_bagla('{}'::jsonb) r", [], { rol: "authenticated" });
    const a2 = await S5(c, U.h, "select count(*) r from stk2_s3_bag", [], { rol: "authenticated" });
    const a3 = await S5(c, U.h, "select sinama5.sevk_fatura_yaz('{}'::jsonb) r", [], { rol: "authenticated" });
    const a4 = await S5(c, U.h, "select count(*) r from stk2_s3_denetim_v", [], { rol: "anon" });
    ok("5-K-3b uygulama rolüyle doğrudan çağrı / okuma reddedilir (42501): stk2_s3_bagla, bağ tablosu, sınama yazıcısı (authenticated), denetim görünümü (anon)",
      [a1, a2, a3, a4].every((x) => kodu(x) === "42501"), [a1, a2, a3, a4].map(kodu).join(","));
    const pk = fs.readFileSync(M45, "utf8") + fs.readFileSync(M45G, "utf8");
    ok("5-K-3c kurulum ve geri alma dosyalarında sınama yazıcısı / rolü yok (sinama5 geçmiyor); paket grant içermiyor",
      !/sinama5/i.test(pk) && !/\bgrant\b/i.test(pk.replace(/--.*$/gm, "")), "");
    const rl = psql(db, ["-c", "select string_agg(c.relname || ':' || c.relrowsecurity, ',' order by c.relname) from pg_class c where c.relname in ('stk2_s3_bag','stk2_s3_iade_bag','stk2_s3_grup_istek')"]).trim();
    ok("5-K-3d üç tabloda satır güvenliği açık, ilke yok", rl === "stk2_s3_bag:true,stk2_s3_grup_istek:true,stk2_s3_iade_bag:true"
      && psql(db, ["-c", "select count(*) from pg_policies where tablename like 'stk2\\_s3\\_%'"]).trim() === "0", rl);
    // Doğrudan yazma (sahip rolüyle bile) işaretsiz reddedilir.
    const hd = await hid(c, r.s.fis_id);
    const d1 = await dene(c, "insert into stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id, miktar, bag_turu, durum) values ('satis_faturasi','x',1,$1,1,'sonradan','kesin')", [hd]);
    const d2 = await dene(c, "update stk2_s3_bag set miktar = 1");
    const d3 = await dene(c, "delete from stk2_s3_bag");
    const d4 = await dene(c, "delete from stk2_s3_grup_istek");
    ok("5-K-4 bağ defterine doğrudan ekleme / değiştirme / silme (işaretsiz) M2500", [d1, d2, d3, d4].every((x) => kodu(x) === "M2500"), [d1, d2, d3, d4].map(kodu).join(","));
    const d5 = await deneTx2(c, "select set_config('stk2.s3_yaz','1',true); update stk2_s3_bag set durum = 'cozuldu', cozulme_zamani = now(), cozulme_nedeni = 'x'");
    const d6 = await deneTx2(c, "select set_config('stk2.s3_yaz','1',true); update stk2_s3_bag set miktar = miktar - 1");
    ok("5-K-5 işaretle bile kesin bağ çözülemez, bağın miktarı değişemez (M2509)", kodu(d5) === "M2509" && kodu(d6) === "M2509", `${kd(d5)} ${kd(d6)}`);
  } finally { await c.end(); }
}
// İşlem içinde çok deyimli sınama (sonunda geri alınır).
async function deneTx2(c, sql) { await c.query("begin"); const r = await dene(c, sql); await c.query("rollback"); return r; }

// ════════════════ A — birlikte yazımda atomiklik ════════════════
async function grupA() {
  yaz("\n── A — birlikte yazım (sevk + fatura [+ peşin tahsilat]): ya hepsi ya hiçbiri");
  const { db, c } = await kopya5("a");
  try {
    const s0 = await sayilar(c);
    const r = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(5, { fatura: FAT(), tahsilat: { cari_id: "inc-musteri", tutar: 40 } }));
    const s1 = await sayilar(c);
    const b = r.ok && (await tek(c, "select b.*, f.islem_grubu fg, f.olusturan fo from stk2_s3_bag b join stk2_hareket h on h.id = b.stok_hareket_id join stk2_fis f on f.id = h.fis_id where b.mali_belge_id = $1", [r.s.fatura_id]));
    ok("5-A-1 başarılı birlikte yazım: 1 fiş, 1 satır, 1 kesin birlikte bağ (5), fatura + tahsilat belgesi, 1 grup isteği; bağın grubu = fişin grubu, oluşturan = fişin oluşturanı = oturum",
      r.ok && s1.fis - s0.fis === 1 && s1.har - s0.har === 1 && s1.bag - s0.bag === 1 && s1.mb - s0.mb === 2 && s1.gi - s0.gi === 1 && b && b.bag_turu === "birlikte"
      && b.durum === "kesin" && N(b.miktar) === 5 && b.islem_grubu === b.fg && b.olusturan === b.fo && b.olusturan === subOf(U.h), `${kd(r)} ${JSON.stringify(s0)}→${JSON.stringify(s1)}`);
    const tb = await deger(c, "select count(*)::int from stk2_s3_bag where mali_belge_id = $1", [r.s.tahsilat_id]);
    ok("5-A-2 peşin tahsilat aynı işlemde yazılır ama stok satırına BAĞLANMAZ (bağımsız mali belge)", r.ok && tb === 0, `tahsilat bağ ${tb}`);
    const r0 = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(3, { fatura: FAT() }));
    ok("5-A-3 tahsilat seçilmeden sevk + fatura yazılır (tahsilat sevkiyatın zorunlu parçası değil)", r0.ok && !r0.s.tahsilat_id, kd(r0));
    const hata = [
      ["5-A-4 stok yarısı reddedilir (neden yok: M2016) → fatura / tahsilat / bağ / istek yazılmaz", sevkYuk(2, { neden_id: null, fatura: FAT(), tahsilat: { cari_id: "inc-musteri", tutar: 5 } }), "M2016"],
      ["5-A-5 stok yarısı reddedilir (varyant yok: M2040) → hiçbir şey", sevkYuk(2, { satirlar: [{ varyant_id: "vry-yok", depo_id: FXD.D.C, girilen_miktar: 2 }], fatura: FAT() }), "M2040"],
      ["5-A-6 mali yarı reddedilir (cari yok) → stok fişi de yazılmaz", sevkYuk(2, { fatura: FAT({ cari_id: "cari-yok" }) }), "S5001"],
      ["5-A-7 fatura miktarı sevkten büyük (M2505) → stok fişi de yazılmaz", sevkYuk(2, { fatura: FAT({ miktar: 3 }) }), "M2505"],
      ["5-A-8 peşin tahsilat reddedilir (tutar ≤ 0) → sevk ve fatura da yazılmaz", sevkYuk(2, { fatura: FAT(), tahsilat: { cari_id: "inc-musteri", tutar: 0 } }), "23514"],
    ];
    for (const [ad, yuk, beklenen] of hata) {
      const o0 = ayna(db);
      const x = await w(c, U.h, "sevk_fatura_yaz", yuk);
      const fk = farklar(o0, ayna(db));
      ok(ad + "; bütün tablolar aynı", kodu(x) === beklenen && fk.length === 0, `${kd(x)} fark: ${fk.join(",")}`);
    }
    // Hata enjeksiyonu: bağ yazıldıktan sonra (istek kaydından önce) beklenmeyen hata.
    await c.query("create function public.zz_hata() returns trigger language plpgsql as $$ begin raise exception 'enjekte hata' using errcode = 'M2999'; end $$");
    await c.query("create trigger zz_hata after insert on public.stk2_s3_grup_istek for each row execute function public.zz_hata()");
    const o1 = ayna(db);
    const x9 = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT(), tahsilat: { cari_id: "inc-musteri", tutar: 5 } }));
    const fk9 = farklar(o1, ayna(db));
    await c.query("drop trigger zz_hata on public.stk2_s3_grup_istek; drop function public.zz_hata()");
    ok("5-A-9 hata enjeksiyonu (son adımda, istek kaydında): stok fişi, fatura, tahsilat, bağ yazılmaz; bütün tablolar aynı", kodu(x9) === "M2999" && fk9.length === 0, `${kd(x9)} ${fk9.join(",")}`);
    const dt = await denetimTemiz(c);
    ok("5-A-10 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ S — ayrı gönderilen mali yarı korumayı aşamaz ════════════════
async function grupS() {
  yaz("\n── S — S-3 kapısı: mali yarı ayrıca / sahte işaretle / başka grupla gönderilemez");
  const { db, c } = await kopya5("s");
  try {
    const ilk = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(10)); // faturasız birlikte-grup sevki (yalnız stok yarısı kesinleşti)
    const h1 = ilk.s.hareket_id, g1 = ilk.s.islem_grubu;
    const vak = async (ad, yuk, beklenenler, e = U.h) => {
      const o0 = ayna(db);
      const x = await w(c, e, "mali_yari_yaz", { belge: ist("mb"), miktar: 1, ...yuk });
      const fk = farklar(o0, ayna(db));
      ok(ad + "; bütün tablolar aynı", beklenenler.includes(kodu(x)) && fk.length === 0, `${kd(x)} ${fk.join(",")}`);
    };
    await vak("5-S-1 önceki işlemde yazılmış grubun mali yarısı ayrıca gönderilir → M2080", { islem_grubu: g1, hareket_id: h1 }, ["M2080"]);
    await vak("5-S-2 sahte işlem işaretiyle (stk2.grup_yazildi elle) → M2080 (fiş bu işlemde yazılmadı)", { islem_grubu: g1, hareket_id: h1, sahte_isaret: true }, ["M2080"]);
    await vak("5-S-3 bu işlemde BAŞKA grubun fişi yazılıp eski grupla bağlanır → M2080", { islem_grubu: g1, hareket_id: h1, stok: { ...cikYuk(1), islem_grubu: "sx-1" } }, ["M2080"]);
    await vak("5-S-4 bu işlemde yeni grubun fişi yazılıp ESKİ satıra o grupla bağlanır → M2507", { islem_grubu: "sx-2", hareket_id: h1, stok: { ...cikYuk(1), islem_grubu: "sx-2" } }, ["M2507"]);
    await vak("5-S-5 işlem grubu boş → M2080", { islem_grubu: "", hareket_id: h1 }, ["M2080"]);
    // «sonradan» bağla kapıyı atlatma: aynı işlemde fiş + sonradan bağ (hareket kimliği işlem içinde bilinir).
    await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const f6 = await c.query("select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(cikYuk(1))]);
    const h6 = await hid(c, f6.rows[0].r.fis_id);
    const x6 = await deneTx(c, "select stk2_s3_bagla($1::jsonb)", [JSON.stringify({ mali_belge_tur: "satis_faturasi", mali_belge_id: "s6", bag_turu: "sonradan", durum: "kesin", satirlar: [{ mali_satir_no: 1, stok_hareket_id: h6, miktar: 1 }] })]);
    await c.query("rollback");
    ok("5-S-6b aynı işlemde yazılan satıra «sonradan» bağ kurulamaz (M2508)", kodu(x6) === "M2508", kd(x6));
    // Stok yarısı reddedildi (kayıt noktası geri döndü) → işaret de geri döner, mali yarı düşer.
    await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const x7a = await deneTx(c, "select stk2_fis_yaz($1::jsonb)", [JSON.stringify({ ...cikYuk(1), neden_id: null, islem_grubu: "sx-7" })]);
    const x7b = await deneTx(c, "select stk2_mali_grup_kapi('sx-7')");
    await c.query("rollback");
    ok("5-S-7 stok yarısı reddedildikten sonra aynı işlemde mali yarı → M2080 (işaret de geri döndü)", kodu(x7a) === "M2016" && kodu(x7b) === "M2080", `${kd(x7a)} ${kd(x7b)}`);
    // Fiş aynı işlemde yazılıp geri alınırsa kapı kapanır.
    await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const f8 = await c.query("select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ ...cikYuk(1), islem_grubu: "sx-8" })]);
    const h8 = await hid(c, f8.rows[0].r.fis_id);
    await c.query("select stk2_geri_al($1::jsonb)", [JSON.stringify({ istek: ist("ga"), fis_id: f8.rows[0].r.fis_id })]);
    const x8 = await deneTx(c, "select stk2_s3_bagla($1::jsonb)", [JSON.stringify({ mali_belge_tur: "satis_faturasi", mali_belge_id: "s8", bag_turu: "birlikte", islem_grubu: "sx-8", durum: "kesin", satirlar: [{ mali_satir_no: 1, stok_hareket_id: h8, miktar: 1 }] })]);
    await c.query("rollback");
    ok("5-S-8 aynı işlemde yazılıp geri alınan fişin grubuna mali yarı → M2080", kodu(x8) === "M2080", kd(x8));
    // Uygulama rolü iç işlevleri hiç çağıramaz (kapıyı kendisi taklit edemez).
    const x9 = await S5(c, U.h, "select stk2_mali_grup_kapi('x') r", [], { rol: "authenticated" });
    const x10 = await S5(c, U.h, "select stk2_s3_grup_istek_kaydet('x', '{}', '{}') r", [], { rol: "authenticated" });
    ok("5-S-9 uygulama rolü kapı / bağ / istek işlevlerini doğrudan çağıramaz (42501)", kodu(x9) === "42501" && kodu(x10) === "42501", `${kd(x9)} ${kd(x10)}`);
    const dt = await denetimTemiz(c);
    ok("5-S-10 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ Y — yetki / sahiplik ════════════════
async function grupY() {
  yaz("\n── Y — yetki ve sahiplik");
  const { db, c } = await kopya5("y");
  try {
    let o0 = ayna(db);
    const y1 = await w(c, U.s, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT() }));
    ok("5-Y-1 yalnız stok yetkili kullanıcı sevk + fatura: stok yazılabilir ama cari yetkisi yok (42501) → stok fişi de yazılmaz", kodu(y1) === "42501" && farklar(o0, ayna(db)).length === 0, kd(y1));
    const y2 = await w(c, U.c, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT() }));
    ok("5-Y-2 yalnız cari yetkili kullanıcı: stok yetkisi yok (42501) → hiçbir şey", kodu(y2) === "42501" && farklar(o0, ayna(db)).length === 0, kd(y2));
    const y2b = await w(c, U.s, "sevk_fatura_yaz", sevkYuk(2));
    ok("5-Y-3 yalnız stok yetkili kullanıcı FATURASIZ sevk yazabilir (stok yarısı tek başına cari yetkisi istemez)", y2b.ok, kd(y2b));
    const y3 = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT() }));
    ok("5-Y-4 iki yetkisi olan kullanıcı yazar", y3.ok, kd(y3));
    // Sahiplik: aynı işlemde oturum kimliği değiştirilerek başkasının fişine birlikte bağ.
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const f = await c.query("select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ ...cikYuk(1), islem_grubu: "yg-5" })]);
    const h = await hid(c, f.rows[0].r.fis_id);
    await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h2)]);
    const y5 = await deneTx(c, "select stk2_s3_bagla($1::jsonb)", [JSON.stringify({ mali_belge_tur: "satis_faturasi", mali_belge_id: "y5", bag_turu: "birlikte", islem_grubu: "yg-5", durum: "kesin", satirlar: [{ mali_satir_no: 1, stok_hareket_id: h, miktar: 1 }] })]);
    await c.query("rollback");
    ok("5-Y-5 başka kullanıcının yazdığı stok fişine birlikte bağ kurulamaz (M2507)", kodu(y5) === "M2507", kd(y5));
    // Başka kullanıcının isteğini yeniden göndermek.
    const yk = sevkYuk(1, { fatura: FAT() });
    const a = await w(c, U.h, "sevk_fatura_yaz", yk);
    o0 = ayna(db);
    const b = await w(c, U.h2, "sevk_fatura_yaz", yk);
    ok("5-Y-6 aynı grup isteğini başka kullanıcı (aynı içerikle) gönderirse kayıtlı sonuç ona verilmez (M2513), hiçbir şey yazılmaz", a.ok && kodu(b) === "M2513" && farklar(o0, ayna(db)).length === 0, kd(b));
    // İade sahipliği: kaynak sevk A'nın; iade fişi B'nin işleminde, ama iade bağını A adına kurmaya çalışmak.
    const sv = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(4));
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h2)]);
    const gf = await c.query("select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(girYuk(1))]);
    const gi = await hid(c, gf.rows[0].r.fis_id);
    await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const y7 = await deneTx(c, "select stk2_s3_iade_bagla($1::jsonb)", [JSON.stringify({ satirlar: [{ kaynak_hareket_id: sv.s.hareket_id, iade_hareket_id: gi, miktar: 1 }] })]);
    await c.query("rollback");
    ok("5-Y-7 başka kullanıcının işlemindeki giriş satırı iade olarak bağlanamaz (M2510)", kodu(y7) === "M2510", kd(y7));
    const y8 = await geriAl(c, U.c, y3.s.fis_id);
    ok("5-Y-8 stok silme yetkisi olmayan kullanıcı faturalı sevki geri alamaz (42501 — stok yetkisi M2501'den önce)", kodu(y8) === "42501", kd(y8));
  } finally { await c.end(); }
}

// ════════════════ T — tekrar gönderim ════════════════
async function grupT() {
  yaz("\n── T — tekrar gönderim (grup isteği)");
  const { db, c } = await kopya5("t");
  try {
    const yk = sevkYuk(3, { fatura: FAT(), tahsilat: { cari_id: "inc-musteri", tutar: 10 } });
    const a = await w(c, U.h, "sevk_fatura_yaz", yk);
    const o0 = ayna(db);
    const b = await w(c, U.h, "sevk_fatura_yaz", yk);
    ok("5-T-1 yanıt kaybı sonrası aynı istek + aynı içerik: kayıtlı sonuç + zaten_var; ikinci stok fişi / fatura / tahsilat / bağ YOK (bütün tablolar aynı)",
      a.ok && b.ok && b.s.zaten_var === true && b.s.fis_id === a.s.fis_id && b.s.fatura_id === a.s.fatura_id && farklar(o0, ayna(db)).length === 0, `${kd(b)} ${farklar(o0, ayna(db)).join(",")}`);
    const c2 = await w(c, U.h, "sevk_fatura_yaz", { ...yk, fatura: FAT({ tutar: 101 }) });
    ok("5-T-2 aynı istek, farklı içerik (tutar) → M2513, hiçbir şey", kodu(c2) === "M2513" && farklar(o0, ayna(db)).length === 0, kd(c2));
    const c3 = await w(c, U.h, "sevk_fatura_yaz", { ...yk, satirlar: [{ ...yk.satirlar[0], girilen_miktar: 4 }] });
    ok("5-T-3 aynı istek, farklı stok satırı → M2513, hiçbir şey", kodu(c3) === "M2513" && farklar(o0, ayna(db)).length === 0, kd(c3));
    // Neden grup isteği gerekli: yalnız stok isteği tekrarlanırsa stk2_fis_yaz kayıtlı sonucu döndürür ama işaret koymaz → mali yarı kapıda düşer.
    await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [claims(U.h)]);
    const t4a = await deneTx(c, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: yk.istek + ":stok", tur: "CIK", neden_id: FXD.N.fire, islem_grubu: a.s.islem_grubu, satirlar: yk.satirlar })]);
    const t4b = await deneTx(c, "select stk2_mali_grup_kapi($1)", [a.s.islem_grubu]);
    await c.query("rollback");
    ok("5-T-4 yalnız stok isteğinin tekrarı kayıtlı sonucu döndürür ama kapıyı AÇMAZ (M2080): bütün işlemin tekrarı grup isteğiyle yapılmalı",
      t4a.ok && t4a.rows[0].r.fis_id === a.s.fis_id && kodu(t4b) === "M2080", `${kd(t4a)} ${kd(t4b)}`);
    // Başarısız ilk deneme (kayıt yok) → aynı istekle yeniden deneme yazılır (istek kaydı da geri döndü).
    const yk5 = sevkYuk(2, { fatura: FAT({ cari_id: "cari-yok" }) });
    const t5a = await w(c, U.h, "sevk_fatura_yaz", yk5);
    const t5b = await w(c, U.h, "sevk_fatura_yaz", { ...yk5, fatura: FAT() });
    ok("5-T-5 reddedilen isteğin kimliği kayıtlı kalmaz: düzeltilmiş içerikle aynı kimlik yazılır", kodu(t5a) === "S5001" && t5b.ok && !t5b.s.zaten_var, `${kd(t5a)} ${kd(t5b)}`);
    const gi = await deger(c, "select count(*)::int from stk2_s3_grup_istek");
    ok("5-T-6 grup isteği defterinde yalnız başarılı işlemler (2)", gi === 2, String(gi));
  } finally { await c.end(); }
}

// ════════════════ E — eşzamanlılık ════════════════
async function grupE() {
  yaz("\n── E — eşzamanlılık (iki bağlantı, belirlenimci sıra)");
  const { db, c } = await kopya5("e");
  const tum = [];
  const OL = "select sinama5.olarak($1::jsonb, $2, $3::jsonb) r";
  const ol = (e, fn, yuk) => [claims(e), fn, JSON.stringify(yuk)];
  try {
    const yk = sevkYuk(2, { fatura: FAT() });
    const s0 = await sayilar(c);
    const e1 = await ikili(db, OL, ol(U.h, "sinama5.sevk_fatura_yaz", yk), OL, ol(U.h, "sinama5.sevk_fatura_yaz", yk)); tum.push(e1.a, e1.b);
    const s1 = await sayilar(c);
    ok("5-E-1 aynı istek iki bağlantıdan aynı anda: ikinci bekler, ilk kesinleşince kayıtlı sonucu alır (zaten_var); tek fiş / tek bağ / tek fatura",
      e1.bekledi && e1.a.ok && e1.b.ok && e1.b.rows[0].r.zaten_var === true && s1.fis - s0.fis === 1 && s1.bag - s0.bag === 1 && s1.mb - s0.mb === 1, `${kd(e1.b)} ${JSON.stringify(s1)}`);
    // İrsaliye 10; iki sonradan fatura 6 + 6.
    const irs = await fisYaz(c, U.h, cikYuk(10)); const hi = await hid(c, irs.s.fis_id);
    const F = (b, m) => ({ tur: "satis_faturasi", belge: b, satirlar: [{ stok_hareket_id: hi, miktar: m }] });
    const e2 = await ikili(db, OL, ol(U.h, "sinama5.sonradan_fatura", F("e2a", 6)), OL, ol(U.h2, "sinama5.sonradan_fatura", F("e2b", 6))); tum.push(e2.a, e2.b);
    ok("5-E-2 aynı irsaliye satırına iki sonradan fatura (6 + 6 > 10): ikinci satır kilidinde bekler, sonra M2505; kalan 4", e2.bekledi && e2.a.ok && kodu(e2.b) === "M2505"
      && (await kalan(c, hi)) === "4", `${kd(e2.b)} kalan ${await kalan(c, hi)}`);
    // Geri alma ↔ bağ (iki sıra).
    const irs3 = await fisYaz(c, U.h, cikYuk(5)); const h3 = await hid(c, irs3.s.fis_id);
    const GA = "select sinama5.olarak($1::jsonb, 'public.stk2_geri_al', $2::jsonb) r";
    const e3 = await ikili(db, OL, ol(U.h, "sinama5.sonradan_fatura", { tur: "satis_faturasi", belge: "e3", satirlar: [{ stok_hareket_id: h3, miktar: 1 }] }),
      GA, [claims(U.h), JSON.stringify({ istek: ist("ga"), fis_id: irs3.s.fis_id })]); tum.push(e3.a, e3.b);
    ok("5-E-3 fatura bağı açıkken irsaliye geri alınır: bekler, bağ kesinleşince M2501 (kısmen faturalanmış sevk geri alınamaz)", e3.bekledi && e3.a.ok && kodu(e3.b) === "M2501", kd(e3.b));
    const irs4 = await fisYaz(c, U.h, cikYuk(5)); const h4 = await hid(c, irs4.s.fis_id);
    const e4 = await ikili(db, GA, [claims(U.h), JSON.stringify({ istek: ist("ga"), fis_id: irs4.s.fis_id })],
      OL, ol(U.h, "sinama5.sonradan_fatura", { tur: "satis_faturasi", belge: "e4", satirlar: [{ stok_hareket_id: h4, miktar: 1 }] })); tum.push(e4.a, e4.b);
    ok("5-E-4 ters sıra: geri alma açıkken fatura bağı: bekler, geri alma kesinleşince M2506 (satır geri alınmış); bağ yok", e4.bekledi && e4.a.ok && kodu(e4.b) === "M2506"
      && (await deger(c, "select count(*)::int from stk2_s3_bag where stok_hareket_id = $1", [h4])) === 0, kd(e4.b));
    // İade ↔ fatura aynı kalan için.
    const irs5 = await fisYaz(c, U.h, cikYuk(4)); const h5 = await hid(c, irs5.s.fis_id);
    const e5 = await ikili(db, OL, ol(U.h, "sinama5.iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h5, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 3 }] }),
      OL, ol(U.h2, "sinama5.sonradan_fatura", { tur: "satis_faturasi", belge: "e5", satirlar: [{ stok_hareket_id: h5, miktar: 2 }] })); tum.push(e5.a, e5.b);
    ok("5-E-5 iade (3) açıkken aynı satıra fatura (2) > kalan 1: bekler, M2505; kalan 1", e5.bekledi && e5.a.ok && kodu(e5.b) === "M2505" && (await kalan(c, h5)) === "1", `${kd(e5.a)} ${kd(e5.b)}`);
    // Farklı istekler aynı stokta (birlikte yazım) — ikisi de geçer, kilit sırası kilitlenme üretmez.
    const e6 = await ikili(db, OL, ol(U.h, "sinama5.sevk_fatura_yaz", sevkYuk(1, { fatura: FAT() })), OL, ol(U.h2, "sinama5.sevk_fatura_yaz", sevkYuk(1, { fatura: FAT() }))); tum.push(e6.a, e6.b);
    ok("5-E-6 iki farklı birlikte yazım aynı varyant / depoda: ikisi de yazılır", e6.a.ok && e6.b.ok, `${kd(e6.a)} ${kd(e6.b)}`);
    // Bekleyen bağ çözme ↔ kesinleştirme.
    const kb = await fisYaz(c, U.h, girYuk(5)); const hk = await hid(c, kb.s.fis_id);
    const bk = await w(c, U.h, "sonradan_fatura", { tur: "alis_faturasi", belge: "e7", durum: "bekleyen", satirlar: [{ stok_hareket_id: hk, miktar: 5 }] });
    const KS = "select sinama5.olarak($1::jsonb, 'public.stk2_s3_bag_kesinlestir_j', $2::jsonb) r";
    psql(db, ["-c", "create function public.stk2_s3_bag_kesinlestir_j(p jsonb) returns jsonb language sql as $$ select to_jsonb(public.stk2_s3_bag_kesinlestir(p ->> 'tur', p ->> 'belge')) $$"]);
    const e7 = await ikili(db, KS, [claims(U.h), JSON.stringify({ tur: "alis_faturasi", belge: "e7" })],
      OL, ol(U.h, "sinama5.bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb.s.fis_id })); tum.push(e7.a, e7.b);
    ok("5-E-7 bekleyen fatura kesinleşirken kabul (bekleyen çözülerek) geri alınır: bekler, sonra M2501; fatura kesin, kabul yerinde",
      bk.ok && e7.bekledi && e7.a.ok && kodu(e7.b) === "M2501" && (await deger(c, "select durum from stk2_s3_bag where mali_belge_id = 'e7'")) === "kesin", `${kd(e7.a)} ${kd(e7.b)}`);
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("5-E-8 bütün E yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length}`);
    psql(db, ["-c", "drop function public.stk2_s3_bag_kesinlestir_j(jsonb)"]);
    const dt = await denetimTemiz(c);
    ok("5-E-9 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ B — bağımsız mali işlemler stok fişine zorlanmaz ════════════════
async function grupB() {
  yaz("\n── B — bağımsız mali işlemler (tahsilat, ödeme, hakediş …) stok fişi gerektirmez ve stok satırına bağlanamaz");
  const { db, c } = await kopya5("b");
  try {
    const sv = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(3));
    for (const tur of ["tahsilat", "odeme", "virman", "hakedis", "gider", "mesai", "maas", "cek"]) {
      const r = await S5(c, U.h, "select stk2_s3_bagla($1::jsonb) r", [JSON.stringify({ mali_belge_tur: tur, mali_belge_id: "b-" + tur, bag_turu: "sonradan", durum: "kesin", satirlar: [{ mali_satir_no: 1, stok_hareket_id: sv.s.hareket_id, miktar: 1 }] })], { rol: null });
      if (kodu(r) !== "M2504") { ok(`5-B-1 ${tur} bağı`, false, kd(r)); break; }
    }
    const r1 = await S5(c, U.h, "select stk2_s3_bagla($1::jsonb) r", [JSON.stringify({ mali_belge_tur: "hakedis", mali_belge_id: "h", bag_turu: "birlikte", islem_grubu: sv.s.islem_grubu, durum: "kesin", satirlar: [{ mali_satir_no: 1, stok_hareket_id: sv.s.hareket_id, miktar: 1 }] })], { rol: null });
    ok("5-B-1 bağımsız mali türler (tahsilat, ödeme, virman, hakediş, gider, mesai, maaş, çek) stok satırına bağlanamaz (M2504) — birlikte de, sonradan da", kodu(r1) === "M2504", kd(r1));
    // Eski yol (model 1) bağımsız mali fişler D1 açıkken sürer; stok fişi istenmez.
    const YUK = JSON.parse(fs.readFileSync(path.join(__dirname, "eski-yol-yuk.json"), "utf8"));
    const eski = (tur, n) => { const y = JSON.parse(JSON.stringify(YUK[tur]).split("«N»").join(String(n)));
      const ekle = (x) => { if (x) { x.id = `${x.id}-${n}`; if (x.veri && x.veri.id) x.veri.id = x.id; } };
      if (y.cari) y.cari.satirlar.forEach(ekle); if (y.kasa) y.kasa.hareketler.forEach(ekle); return y; };
    const fk = async (y) => { await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [claims(U.yon), JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
      const r = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(y)]); await c.query(r.ok ? "commit" : "rollback"); return r; };
    const fis0 = await deger(c, "select count(*)::int from stk2_fis");
    const p1 = await fk(eski("para", "b5a")), p2 = await fk(eski("odeme", "b5b"));
    ok("5-B-2 M4-5 kuruluyken eski yolun bağımsız mali fişleri (ürünsüz para fişi, kasa çıkışlı Ödeme) D1'de yazılır; stok fişi oluşmaz",
      p1.ok && p2.ok && (await deger(c, "select count(*)::int from stk2_fis")) === fis0, `${kd(p1)} ${kd(p2)}`);
    const g = await fk(eski("grup", "b5c"));
    const ayri = eski("para", "b5d"); ayri.cari = eski("grup", "b5d").cari;
    const g2 = await fk(ayri);
    ok("5-B-3 mal taşıyan eski grup D1'de hâlâ reddedilir (M2003) ve mal taşıyan cari satırı ayrı para fişiyle gönderilemez (M2080) — S-3 / A1 kuralı aynı",
      kodu(g) === "M2003" && kodu(g2) === "M2080", `${kd(g)} ${kd(g2)}`);
    const dt = await denetimTemiz(c);
    ok("5-B-4 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ D — sonradan fatura (irsaliye / kabul → fatura) ════════════════
async function grupD() {
  yaz("\n── D — sonradan fatura: kapı yok, kaynak satır bağı + miktar tekilliği; yeni stok / cari kaydı yok");
  const { db, c } = await kopya5("d");
  try {
    const i1 = await fisYaz(c, U.s, cikYuk(10)), i2 = await fisYaz(c, U.s, cikYuk(6));
    const h1 = await hid(c, i1.s.fis_id), h2 = await hid(c, i2.s.fis_id);
    const st0 = ayna(db);
    const d1 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d1", satirlar: [{ stok_hareket_id: h1, miktar: 4 }] });
    const deg = farklar(st0, ayna(db)).sort().join(",");
    ok("5-D-1 irsaliyeli sevke sonradan fatura (4 / 10): kapı aranmaz, yalnız cari yetkili kullanıcı yazar; değişen yalnız bağ + mali belge (yeni stok fişi / satırı / bakiye YOK)",
      d1.ok && deg === "sinama5.mali_belge,stk2_s3_bag" && (await kalan(c, h1)) === "6", `${kd(d1)} değişen: ${deg}`);
    const d2 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d2", satirlar: [{ stok_hareket_id: h1, miktar: 6 }, { stok_hareket_id: h2, miktar: 6 }] });
    ok("5-D-2 birden çok irsaliye tek faturada (6 + 6): yazılır, iki satırın kalanı 0", d2.ok && (await kalan(c, h1)) === "0" && (await kalan(c, h2)) === "0", kd(d2));
    let o0 = ayna(db);
    const d3 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d3", satirlar: [{ stok_hareket_id: h1, miktar: 1 }] });
    ok("5-D-3 aynı miktar iki kez faturalanamaz (M2505), hiçbir şey", kodu(d3) === "M2505" && farklar(o0, ayna(db)).length === 0, kd(d3));
    // Birlikte (kısmi) + sonradan kalan.
    const bw = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(10, { fatura: FAT({ miktar: 4 }) }));
    const d4 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d4", satirlar: [{ stok_hareket_id: bw.s.hareket_id, miktar: 6 }] });
    const d4b = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d4b", satirlar: [{ stok_hareket_id: bw.s.hareket_id, miktar: 1 }] });
    ok("5-D-4 birlikte kısmi fatura (4) + sonradan kalan (6) geçer, fazlası (1) M2505 — iki bağ türünün toplamı tek sınıra tabi", bw.ok && d4.ok && kodu(d4b) === "M2505", `${kd(d4)} ${kd(d4b)}`);
    // Alış: kabul (GİR) → sonradan alış faturası; yön denetimi.
    const kb = await fisYaz(c, U.s, girYuk(8)); const hk = await hid(c, kb.s.fis_id);
    const d5 = await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "d5", satirlar: [{ stok_hareket_id: hk, miktar: 8 }] });
    const d6 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d6", satirlar: [{ stok_hareket_id: hk, miktar: 1 }] });
    const i3 = await fisYaz(c, U.s, cikYuk(2)); const h3 = await hid(c, i3.s.fis_id);
    const d7 = await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "d7", satirlar: [{ stok_hareket_id: h3, miktar: 1 }] });
    ok("5-D-5 kabul satırına sonradan alış faturası yazılır; yön tutmayan bağ (satış faturası → giriş, alış faturası → çıkış) M2506", d5.ok && kodu(d6) === "M2506" && kodu(d7) === "M2506", `${kd(d5)} ${kd(d6)} ${kd(d7)}`);
    const ga = await geriAl(c, U.s, i3.s.fis_id);
    const d8 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d8", satirlar: [{ stok_hareket_id: h3, miktar: 1 }] });
    const d9 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d9", satirlar: [{ stok_hareket_id: 999999999, miktar: 1 }] });
    ok("5-D-6 geri alınmış ya da olmayan satıra bağ M2506", ga.ok && kodu(d8) === "M2506" && kodu(d9) === "M2506", `${kd(d8)} ${kd(d9)}`);
    const i4 = await fisYaz(c, U.s, cikYuk(5)); const h4 = await hid(c, i4.s.fis_id);
    const d10 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d10", satirlar: [{ stok_hareket_id: h4, miktar: 3 }, { stok_hareket_id: h4, miktar: 3 }] });
    const d11 = await w(c, U.c, "sonradan_fatura", { tur: "satis_faturasi", belge: "d11", satirlar: [{ stok_hareket_id: h4, miktar: 2 }, { stok_hareket_id: h4, miktar: 3 }] });
    ok("5-D-7 aynı faturada aynı satıra iki fatura satırı: toplam sınır aynı çağrıda da sayılır (3 + 3 > 5 → M2505; 2 + 3 = 5 geçer)", kodu(d10) === "M2505" && d11.ok && (await kalan(c, h4)) === "0", `${kd(d10)} ${kd(d11)}`);
    const sf = await deger(c, "select count(*)::int from stk2_fis f where exists (select 1 from stk2_hareket h join stk2_s3_bag b on b.stok_hareket_id = h.id where h.fis_id = f.id and b.bag_turu = 'sonradan' and b.olusturma = f.olusturma)");
    ok("5-D-8 hiçbir sonradan bağ kendi işleminde stok fişi doğurmadı", sf === 0, String(sf));
    const dt = await denetimTemiz(c);
    ok("5-D-9 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ G — geri alma, iade, bekleyen fatura ════════════════
async function grupG() {
  yaz("\n── G — kısmen faturalanmış sevk, kaynağa bağlı iade, bekleyen fatura");
  const { db, c } = await kopya5("g");
  try {
    const sv = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(10, { fatura: FAT({ miktar: 4 }) }));
    const h = sv.s.hareket_id;
    let o0 = ayna(db);
    const g1 = await geriAl(c, U.h, sv.s.fis_id);
    ok("5-G-1 kısmen faturalanmış (4 / 10) sevkin TAMAMI sıradan geri alınamaz (M2501), hiçbir şey değişmez", kodu(g1) === "M2501" && farklar(o0, ayna(db)).length === 0, kd(g1));
    await c.query("begin");
    await c.query("select set_config('stk2.yaz', '1', true)");
    const g1b = await dene(c, "update stk2_hareket set iptal = true, iptal_zamani = now() where id = $1", [h]);
    await c.query("rollback");
    ok("5-G-2 koruma yoldan bağımsız: satırı doğrudan iptal eden herhangi bir geri alma yolu da M2501", kodu(g1b) === "M2501", kd(g1b));
    const mb0 = await tek(c, "select to_jsonb(m) j from sinama5.mali_belge m where id = $1", [sv.s.fatura_id]);
    const bg0 = await tek(c, "select to_jsonb(b) j from stk2_s3_bag b where mali_belge_id = $1", [sv.s.fatura_id]);
    const g3 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 6 }] });
    const mb1 = await tek(c, "select to_jsonb(m) j from sinama5.mali_belge m where id = $1", [sv.s.fatura_id]);
    const bg1 = await tek(c, "select to_jsonb(b) j from stk2_s3_bag b where mali_belge_id = $1", [sv.s.fatura_id]);
    ok("5-G-3 faturalanmamış kısmın (6) fiziksel dönüşü kaynağa bağlı iade belgesiyle: GİR fişi + iade bağı; faturalanmış miktar (4) ve mali kayıt AYNEN",
      g3.ok && (await kalan(c, h)) === "0" && JSON.stringify(mb0) === JSON.stringify(mb1) && JSON.stringify(bg0) === JSON.stringify(bg1), `${kd(g3)} kalan ${await kalan(c, h)}`);
    o0 = ayna(db);
    const g4 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 1 }] });
    ok("5-G-4 faturalanmış miktar bu yolla iade edilemez (M2511), iade fişi de yazılmaz", kodu(g4) === "M2511" && farklar(o0, ayna(db)).length === 0, kd(g4));
    const g5 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h, varyant_id: V.S41, depo_id: FXD.D.C, miktar: 1 }] });
    const g5b = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 1, bag_miktar: 2 }] });
    ok("5-G-5 iade başka varyantta (M2510) ya da iade satırından fazla bağlanamaz (M2510)", kodu(g5) === "M2510" && kodu(g5b) === "M2510", `${kd(g5)} ${kd(g5b)}`);
    // Yalnız iadeli (faturasız) sevk: sıradan geri alınamaz; iade geri alınınca açılır.
    const s2 = await fisYaz(c, U.s, cikYuk(5)); const h2 = await hid(c, s2.s.fis_id);
    const ia2 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h2, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 2 }] });
    const g6 = await geriAl(c, U.h, s2.s.fis_id);
    ok("5-G-6 kaynağa bağlı iadesi yazılmış sevk sıradan geri alınamaz (M2503)", ia2.ok && kodu(g6) === "M2503", kd(g6));
    const g7a = await geriAl(c, U.h, ia2.s.fis_id);
    const g7 = await geriAl(c, U.h, s2.s.fis_id);
    ok("5-G-7 iade fişi geri alınınca iade bağı çözülür (kalan geri açılır) ve sevk geri alınabilir", g7a.ok && g7.ok
      && (await deger(c, "select bool_and(cozuldu) from stk2_s3_iade_bag where iade_hareket_id = (select id from stk2_hareket where fis_id = $1)", [ia2.s.fis_id])) === true, `${kd(g7a)} ${kd(g7)}`);
    const s3 = await fisYaz(c, U.s, cikYuk(3));
    const g8 = await geriAl(c, U.s, s3.s.fis_id);
    ok("5-G-8 faturasız, iadesiz sevk (irsaliye) sıradan geri alınır", g8.ok, kd(g8));
    // Bekleyen alış faturası (onay bekleyen — kesin mali kayıt DEĞİL).
    const kb = await fisYaz(c, U.s, girYuk(7)); const hk = await hid(c, kb.s.fis_id);
    const bf = await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "gb", durum: "bekleyen", satirlar: [{ stok_hareket_id: hk, miktar: 7 }] });
    o0 = ayna(db);
    const g9 = await geriAl(c, U.s, kb.s.fis_id);
    ok("5-G-9 bekleyen faturaya bağlı kabul, bağ çözülmeden geri alınamaz (M2502 — kesin faturanın M2501'i DEĞİL)", bf.ok && kodu(g9) === "M2502" && farklar(o0, ayna(db)).length === 0, kd(g9));
    const g10 = await w(c, U.h, "bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb.s.fis_id });
    const bd = await tek(c, "select b.durum, b.cozulme_nedeni, m.durum md from stk2_s3_bag b join sinama5.mali_belge m on m.id = b.mali_belge_id where b.mali_belge_id = 'gb'");
    ok("5-G-10 aynı işlemde bekleyen bağ çözülür + kabul geri alınır: belge listesi döner, fatura «yeniden_incele»ye düşer, bağ cozuldu (silinmez)",
      g10.ok && g10.s.cozulen.length === 1 && g10.s.cozulen[0].mali_belge_id === "gb" && bd.durum === "cozuldu" && bd.md === "yeniden_incele"
      && (await deger(c, "select iptal from stk2_fis where id = $1", [kb.s.fis_id])) === true, `${kd(g10)} ${JSON.stringify(bd)}`);
    // Kesin bağı olan fişte bekleyen çözme denemesi: hiçbir bağ çözülmez.
    const kb2 = await fisYaz(c, U.s, girYuk(4)); const hk2 = await hid(c, kb2.s.fis_id);
    await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "gk", satirlar: [{ stok_hareket_id: hk2, miktar: 2 }] });
    await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "gk2", durum: "bekleyen", satirlar: [{ stok_hareket_id: hk2, miktar: 2 }] });
    o0 = ayna(db);
    const g11 = await w(c, U.h, "bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb2.s.fis_id });
    ok("5-G-11 kesin faturası da olan kabul: bekleyen çözme + geri alma M2501, hiçbir bağ çözülmez (kesin kurallar bekleyene otomatik uygulanmaz ama kesin olan korunur)",
      kodu(g11) === "M2501" && farklar(o0, ayna(db)).length === 0, kd(g11));
    const g12 = await S5(c, null, "select stk2_s3_bag_coz('alis_faturasi', 'gk', 'deneme') r", [], { rol: null });
    const g13 = await S5(c, null, "select stk2_s3_bag_coz('alis_faturasi', 'gk2', 'fatura reddedildi') r", [], { rol: null });
    const g14 = await S5(c, null, "select stk2_s3_bag_kesinlestir('alis_faturasi', 'gk2') r", [], { rol: null });
    ok("5-G-12 kesin faturanın bağı çözülemez (M2509); bekleyen fatura reddedilince bağı çözülür (1), çözülmüş bağ kesinleşemez", kodu(g12) === "M2509" && g13.ok && g13.s === 1
      && !g14.ok, `${kd(g12)} ${kd(g13)} ${kd(g14)}`);
    const dt = await denetimTemiz(c);
    ok("5-G-13 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ M — MB-7 denetim görünümü bozulmayı yakalar ════════════════
async function grupM() {
  yaz("\n── M — MB-7: her bozulma türü adıyla sayılır (bozulma yalnız sahip rolüyle, işaret / tetikleyici atlanarak, işlem sonunda geri alınır)");
  const { db, c } = await kopya5("m");
  try {
    const sv = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(5, { fatura: FAT({ miktar: 2 }) }));
    const iv = await fisYaz(c, U.s, cikYuk(4)); const hi = await hid(c, iv.s.fis_id);
    const ia = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: hi, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 1 }] });
    const hiade = await hid(c, ia.s.fis_id);
    const kb = await fisYaz(c, U.s, girYuk(3)); const hk = await hid(c, kb.s.fis_id);
    const dt0 = await denetimTemiz(c);
    ok("5-M-0 temiz veride bütün MB-7 türleri 0", dt0.temiz && (await deger(c, "select count(*)::int from stk2_s3_denetim_v")) === 9, dt0.d);
    const boz = [
      ["etkin bağ geri alınmış satırda", `update stk2_hareket set iptal = true, iptal_zamani = now() where id = ${sv.s.hareket_id}`],
      ["birlikte bağın grubu stok fişinin grubu değil", `update stk2_s3_bag set islem_grubu = 'baska' where mali_belge_id = '${sv.s.fatura_id}'`],
      ["birlikte bağ fişle aynı işlemde yazılmamış", `update stk2_s3_bag set olusturma = olusturma + interval '1 hour' where mali_belge_id = '${sv.s.fatura_id}'`],
      ["sonradan bağ fişle aynı işlemde yazılmış", `insert into stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id, miktar, bag_turu, durum, kesinlesme_zamani, olusturma) select 'satis_faturasi', 'mb4', 1, ${hi}, 1, 'sonradan', 'kesin', now(), olusturma from stk2_fis where id = '${iv.s.fis_id}'`],
      ["bağ yönü belge türüne uymuyor", `insert into stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id, miktar, bag_turu, durum, kesinlesme_zamani) values ('satis_faturasi', 'mb5', 1, ${hk}, 1, 'sonradan', 'kesin', now())`],
      ["satırda faturalanan + iade > miktar", `insert into stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id, miktar, bag_turu, durum, kesinlesme_zamani) values ('satis_faturasi', 'mb6', 1, ${hi}, 9, 'sonradan', 'kesin', now())`],
      ["iade satırında bağlanan > miktar", `update stk2_s3_iade_bag set miktar = 5 where iade_hareket_id = ${hiade}`],
      ["etkin iade bağı geri alınmış kaynakta / iade satırında", `update stk2_hareket set iptal = true, iptal_zamani = now() where id = ${hiade}`],
      ["iade bağı varyant uyuşmazlığı", `update stk2_hareket set varyant_id = '${V.S41}' where id = ${hiade}`],
    ];
    const sonuc = [];
    for (const [kod, sql] of boz) {
      await c.query("begin");
      await c.query("set local session_replication_role = replica");
      const r = await dene(c, sql);
      const v = r.ok ? (await c.query("set local session_replication_role = origin").then(() => c.query("select kod, sayi from stk2_s3_denetim_v where sayi <> 0"))).rows : [];
      await c.query("rollback");
      sonuc.push(`${kod}: ${r.ok ? v.map((x) => x.kod + "=" + x.sayi).join("+") : "HATA " + kd(r)}`);
      ok(`5-M ${kod} → yakalanır`, r.ok && v.some((x) => x.kod === kod && x.sayi > 0), sonuc[sonuc.length - 1]);
    }
    const dt1 = await denetimTemiz(c);
    ok("5-M-10 bozulmalar geri alındıktan sonra yine temiz", dt1.temiz, dt1.d);
  } finally { await c.end(); }
}

// ════════════════ H — hakediş cari kaydı tek kez (eski görünüm / ekstre / bakiye) ════════════════
async function grupH() {
  yaz("\n── H — hakediş onayının cari kaydı: car_hareket, eski görünüm (car_eski_hareketler_g / cari_hareketleri), istemcinin ekstre ve bakiye kuralında TEK kez");
  const X = await A4D.kopyaH("h");
  const c = X.c;
  try {
    const ISTEMCI = (() => {
      const al = (dosya, ad) => fs.readFileSync(path.join(KOK, "src", dosya), "utf8").match(new RegExp(`^function ${ad}\\([^]*?^\\}`, "m"))[0];
      // Gizlilik yardımcıları (17 Aralık, E-10; a4d-sinama ile aynı neden): cariBakiyeleri cariTutarGizliMi / gizliBakiye çağırıyor.
      const tek = (dosya, desen) => fs.readFileSync(path.join(KOK, "src", dosya), "utf8").match(new RegExp(desen, "m"))[0];
      const giz = [tek("036-yazma-korumasi.jsx", "^const GIZLI_ALAN_ADI = .*$"), al("036-yazma-korumasi.jsx", "gizliAlanKumesi"),
        tek("200-cari-sabit.jsx", "^const GIZLI_BAKIYE = .*$"), ...["gizliBakiye", "cariTutarGizliMi"].map((a) => tek("200-cari-sabit.jsx", `^function ${a}\\(.*$`))];
      return new Function(`${[...giz, al("050-tarih-proses.jsx", "stokYuvarla"), ...["defterKapsar", "hareketDefterde", "cariDefterHareketleri", "cariBakiyeleri"].map((a) => al("200-cari-sabit.jsx", a))].join("\n")}; return { cariBakiyeleri, cariDefterHareketleri };`)();
    })();
    // Eski istemcinin okuma yolu: cari_hareketleri görünümünün satırları → hareket nesnesi (ek kökü + sütunlar).
    const gorunum = async () => (await c.query("select id, yon, tutar::float8 tutar, para_birimi, defter, ek from cari_hareketleri where cari_id = $1 order by id", [PER.fasonP])).rows
      .map((x) => ({ ...(x.ek || {}), id: x.id, yon: x.yon, tutar: x.tutar, paraBirimi: x.para_birimi, defter: x.defter }));
    const rel = await tek(c, "select (select relkind from pg_class where relname = 'cari_hareketleri')::text k, to_regclass('public.car_eski_hareketler_g')::text g");
    const once = await gorunum();
    const b0 = ISTEMCI.cariBakiyeleri({ hareketler: once }, "Genel");
    const T = await X.kesinTeslim(2);
    const kh = await X.kaynakHam(T.H[0].h);
    const chId = kh.ch.id, tutar = N(kh.ch.tutar);
    const sonra = await gorunum();
    const b1 = ISTEMCI.cariBakiyeleri({ hareketler: sonra }, "Genel");
    const ekstre = ISTEMCI.cariDefterHareketleri(sonra, "Genel").filter((x) => x.id === chId);
    const say = await tek(c, `select (select count(*) from car_hareket where id = $1)::int ch, (select count(*) from car_hareket where fis_id = $2)::int ch_fis,
      (select count(*) from car_eski_hareketler_g where id = $1)::int g, (select count(*) from cari_hareketleri where id = $1)::int v,
      (select count(*) from car_hareket where cari_id = $3 and not coalesce(iptal, false) and coalesce(ek ->> 'hakedisId', ek ->> 'hakedis_id', '') = $4)::int ek_h`, [chId, kh.m.stk_fis_id, PER.fasonP, T.H[0].h]);
    ok("5-H-1 eski okuma yolu fikstürde: cari_hareketleri bir görünüm (car_eski_hareketler_g üstünde)", rel.k === "v" && rel.g === "car_eski_hareketler_g", JSON.stringify(rel));
    ok("5-H-2 hakediş onayı tek car_hareket satırı yazar (kimlikle 1, fişle 1); eski görünümde (car_eski_hareketler_g) 1, cari_hareketleri görünümünde 1",
      say.ch === 1 && say.ch_fis === 1 && say.g === 1 && say.v === 1, JSON.stringify(say));
    ok("5-H-3 istemcinin ekstre kuralı (cariDefterHareketleri, Genel) bu kaydı bir kez listeler; görünümdeki satır sayısı tam 1 arttı",
      ekstre.length === 1 && sonra.length - once.length === 1, `ekstre ${ekstre.length} · satır ${once.length}→${sonra.length}`);
    const fark = (b1.TRY || 0) - (b0.TRY || 0);
    ok("5-H-4 istemcinin bakiye kuralı (cariBakiyeleri, Genel): fark = −tutar (çalışan lehine Alacak, bir kez)", kh.ch.yon === "Alacak" && Math.abs(fark + tutar) < 1e-9,
      `yön ${kh.ch.yon} tutar ${tutar} bakiye ${JSON.stringify(b0)}→${JSON.stringify(b1)}`);
    const sb = await X.bakiyeJ("Genel");
    ok("5-H-5 sunucunun bakiye hesabı (stk2_a4d_bakiye) istemcinin görünüm üstündeki hesabıyla aynı", N(sb.once) === (b1.TRY || 0), `${JSON.stringify(sb).slice(0, 120)} / ${JSON.stringify(b1)}`);
    const yeniden = await X.hOnayla(T.H[0].h).catch((er) => ({ ok: false, kod: "ONIZLEME", ileti: er.message }));
    const say2 = await deger(c, "select count(*)::int from cari_hareketleri where cari_id = $1", [PER.fasonP]);
    ok("5-H-6 aynı hakedişin yeniden onayı ikinci cari kaydı oluşturmaz (ret ya da kayıtlı sonuç); görünümdeki satır sayısı değişmez", say2 === sonra.length, `${kd(yeniden)} satır ${say2}`);
  } finally { await c.end(); }
}

// ════════════════ C — aynı kaynağa eşzamanlı iki geri alma (kabul öncesi hedefli, 15 Aralık) ════════════════
// İki bağlantı, iki AYRI istek kimliği (aynı istek tekrar gönderimi T grubunda): ilki fişi kilitler ve kesinleşir, ikincisi bekler, sonra
// kilitli satırın son hâlini görür. Beklenen: stok ve bağ değişikliği tam BİR kez.
async function grupC() {
  yaz("\n── C — aynı kaynağa eşzamanlı iki geri alma (iki bağlantı, iki ayrı istek)");
  const { db, c } = await kopya5("c");
  const tum = [];
  const GA = "select sinama5.olarak($1::jsonb, 'public.stk2_geri_al', $2::jsonb) r";
  const ga = (e, fis) => [claims(e), JSON.stringify({ istek: ist("ga"), fis_id: fis })];
  const OL = "select sinama5.olarak($1::jsonb, $2, $3::jsonb) r";
  const ol = (e, fn, yuk) => [claims(e), fn, JSON.stringify(yuk)];
  // Depo C'deki S40 net miktarı (iptal edilmemiş hareketlerin toplamı) — geri almanın stoğa kaç kez yansıdığını sayar.
  const net = () => deger(c, "select trim_scale(coalesce(sum(miktar), 0))::text from stk2_hareket where varyant_id = $1 and depo_id = $2 and not iptal", [V.S40, FXD.D.C]);
  try {
    // C-1 faturasız, iadesiz irsaliye (C sınıfı ÇIK).
    const s1 = await fisYaz(c, U.s, cikYuk(5));
    const n0 = await net();
    const c1 = await ikili(db, GA, ga(U.s, s1.s.fis_id), GA, ga(U.h, s1.s.fis_id)); tum.push(c1.a, c1.b);
    const n1 = await net();
    const ip1 = await tek(c, "select (select iptal from stk2_fis where id = $1) f, (select count(*) from stk2_hareket where fis_id = $1 and iptal)::int h", [s1.s.fis_id]);
    ok("5-C-1 faturasız irsaliyeye eşzamanlı iki geri alma: ikinci fiş kilidinde bekler, ilki kesinleşince M2072 (zaten geri alınmış); stok bir kez döner (+5)",
      c1.bekledi && c1.a.ok && kodu(c1.b) === "M2072" && ip1.f === true && Number(n1) - Number(n0) === 5, `${kd(c1.b)} net ${n0}→${n1} ${JSON.stringify(ip1)}`);
    // C-2 kesin faturalı sevk (birlikte bağ): ikisi de M2501, hiçbir şey değişmez.
    const sv = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(3, { fatura: FAT() }));
    let o0 = ayna(db);
    const c2 = await ikili(db, GA, ga(U.h, sv.s.fis_id), GA, ga(U.h2, sv.s.fis_id)); tum.push(c2.a, c2.b);
    ok("5-C-2 kesin faturalı sevke eşzamanlı iki geri alma: ikisi de M2501; bütün tablolar + mali belge aynı", sv.ok && kodu(c2.a) === "M2501" && kodu(c2.b) === "M2501"
      && farklar(o0, ayna(db)).length === 0, `${kd(c2.a)} ${kd(c2.b)}`);
    // C-3 kaynağa bağlı iade fişine eşzamanlı iki geri alma: iade bağı tam bir kez çözülür, kalan bir kez açılır.
    const s3 = await fisYaz(c, U.s, cikYuk(6)); const h3 = await hid(c, s3.s.fis_id);
    const ia = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h3, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 2 }] });
    const k0 = await kalan(c, h3), n2 = await net();
    const c3 = await ikili(db, GA, ga(U.h, ia.s.fis_id), GA, ga(U.h2, ia.s.fis_id)); tum.push(c3.a, c3.b);
    const ib = await tek(c, "select count(*)::int n, count(*) filter (where cozuldu)::int coz from stk2_s3_iade_bag where kaynak_hareket_id = $1", [h3]);
    const k1 = await kalan(c, h3), n3 = await net();
    ok("5-C-3 iade fişine eşzamanlı iki geri alma: biri geçer, öteki M2072; iade bağı tek satır, bir kez çözüldü; kaynak kalanı 4→6; stok bir kez düşer (−2)",
      ia.ok && c3.bekledi && c3.a.ok && kodu(c3.b) === "M2072" && ib.n === 1 && ib.coz === 1 && k0 === "4" && k1 === "6" && Number(n3) - Number(n2) === -2,
      `${kd(c3.b)} bag ${JSON.stringify(ib)} kalan ${k0}→${k1} net ${n2}→${n3}`);
    const c3b = await geriAl(c, U.s, s3.s.fis_id);
    ok("5-C-3b iadesi geri alınmış sevk artık sıradan geri alınır (koruma çözülmüş bağı saymaz)", c3b.ok, kd(c3b));
    // C-4 bekleyen faturalı kabul: iki "bekleyen çöz + geri al" aynı anda.
    const kb = await fisYaz(c, U.s, girYuk(4)); const hk = await hid(c, kb.s.fis_id);
    const bf = await w(c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "c4", durum: "bekleyen", satirlar: [{ stok_hareket_id: hk, miktar: 4 }] });
    const c4 = await ikili(db, OL, ol(U.h, "sinama5.bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb.s.fis_id }),
      OL, ol(U.h2, "sinama5.bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb.s.fis_id })); tum.push(c4.a, c4.b);
    const b4 = await tek(c, "select count(*)::int n, count(*) filter (where durum = 'cozuldu')::int coz, (select durum from sinama5.mali_belge where id = 'c4') md from stk2_s3_bag where mali_belge_id = 'c4'");
    ok("5-C-4 bekleyen faturalı kabule iki eşzamanlı «bekleyen çöz + geri al»: biri geçer (1 bağ çözülür), öteki bekler ve reddedilir (bütünüyle geri alınır); bağ tek satır, bir kez çözüldü; fatura yeniden_incele",
      bf.ok && c4.a.ok && c4.a.rows[0].r.cozulen.length === 1 && !c4.b.ok && b4.n === 1 && b4.coz === 1 && b4.md === "yeniden_incele"
      && (await deger(c, "select iptal from stk2_fis where id = $1", [kb.s.fis_id])) === true, `${kd(c4.b)} ${JSON.stringify(b4)}`);
    // C-5 faturasız irsaliye: geri alma ↔ kaynağa bağlı iade aynı anda (iki sıra).
    const s5 = await fisYaz(c, U.s, cikYuk(3)); const h5 = await hid(c, s5.s.fis_id);
    const IA5 = { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h5, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 1 }] };
    const c5 = await ikili(db, GA, ga(U.s, s5.s.fis_id), OL, ol(U.h, "sinama5.iade_yaz", IA5)); tum.push(c5.a, c5.b);
    // İade bağı yolunun bütün doğrulamaları M2510 (paket satır 393: «geri alınmamış sevk satırı olmalı»); fatura bağının karşılığı M2506.
    ok("5-C-5 geri alma açıkken aynı sevke kaynağa bağlı iade: bekler, sonra M2510 «geri alınmamış sevk satırı olmalı»; iade fişi de geri alınır",
      c5.bekledi && c5.a.ok && kodu(c5.b) === "M2510" && /geri alınmamış/.test(c5.b.ileti) && (await deger(c, "select count(*)::int from stk2_s3_iade_bag where kaynak_hareket_id = $1", [h5])) === 0, kd(c5.b));
    const s6 = await fisYaz(c, U.s, cikYuk(3)); const h6 = await hid(c, s6.s.fis_id);
    const c6 = await ikili(db, OL, ol(U.h, "sinama5.iade_yaz", { ...IA5, istek: ist("ia"), satirlar: [{ ...IA5.satirlar[0], kaynak_hareket_id: h6 }] }), GA, ga(U.s, s6.s.fis_id)); tum.push(c6.a, c6.b);
    ok("5-C-6 ters sıra: iade açıkken sevkin geri alınması: bekler, iade kesinleşince M2503; sevk yerinde", c6.bekledi && c6.a.ok && kodu(c6.b) === "M2503"
      && (await deger(c, "select iptal from stk2_fis where id = $1", [s6.s.fis_id])) === false, kd(c6.b));
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("5-C-7 bütün C yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length}`);
    const dt = await denetimTemiz(c);
    ok("5-C-8 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

// ════════════════ R — ret nedenlerinde BÜTÜN grup değişmeden kalır (kabul öncesi hedefli, 15 Aralık) ════════════════
// Birlikte yazımda stok fişi ÖNCE yazılır, mali yarı SONRA: mali yarıdaki ret (pasif cari) de stok fişini geri almalı. Her denemeden önce /
// sonra bütün public tabloları + sinama5.mali_belge aynı (ayna).
async function grupR() {
  yaz("\n── R — yetersiz stok / durdurulmuş yazma / kapalı dönem / pasif cari / pasif varyant: ret ve bütün grubun değişmezliği");
  const { db, c } = await kopyaP("r");
  const bos = (o) => farklar(o, ayna(db)).length === 0;
  try {
    let o = ayna(db);
    const r1 = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(100000, { fatura: FAT(), tahsilat: { tutar: 50 } }));
    ok("5-R-1 yetersiz stok: sevk + fatura + tahsilat grubu M2060; fiş, bağ, grup isteği, fatura, tahsilat yok — bütün tablolar aynı", kodu(r1) === "M2060" && bos(o), kd(r1));
    // Pasif cari: stok fişi işlem içinde yazıldıktan SONRA mali yarı reddedilir.
    await c.query("update cariler set pasif = true where id = 'inc-musteri'");
    o = ayna(db);
    const r2 = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(2, { fatura: FAT() }));
    ok("5-R-2 pasif cari: mali yarı stok fişinden SONRA reddedilir (S5001, sınama yazıcısının cari denetimi); işlem içinde yazılmış stok fişi de geri alınır — bütün tablolar aynı",
      kodu(r2) === "S5001" && bos(o), kd(r2));
    await c.query("update cariler set pasif = false where id = 'inc-musteri'");
    // Durdurulmuş stok yazması (kapı M2002) — birlikte yazım, sonradan fatura, kaynağa bağlı iade.
    const irs = await fisYaz(c, U.s, cikYuk(4)); const hi = await hid(c, irs.s.fis_id);
    const dr = await S5(c, U.yon, "select stk2_durdurma(true, 'sınama: durdurma') r", [], { rol: "authenticated" });
    o = ayna(db);
    const r3a = await w(c, U.h, "sevk_fatura_yaz", sevkYuk(1, { fatura: FAT() }));
    const r3b = await w(c, U.h, "sonradan_fatura", { tur: "satis_faturasi", belge: "r3", satirlar: [{ stok_hareket_id: hi, miktar: 1 }] });
    const r3c = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: hi, varyant_id: V.S40, depo_id: FXD.D.C, miktar: 1 }] });
    ok("5-R-3 stok yazmaları durdurulmuşken birlikte yazım, sonradan fatura ve kaynağa bağlı iade M2002; bütün tablolar aynı",
      dr.ok && kodu(r3a) === "M2002" && kodu(r3b) === "M2002" && kodu(r3c) === "M2002" && bos(o), `${kd(dr)} ${kd(r3a)} ${kd(r3b)} ${kd(r3c)}`);
    const ac = await S5(c, U.yon, "select stk2_durdurma(false) r", [], { rol: "authenticated" });
    const r3d = await w(c, U.h, "sonradan_fatura", { tur: "satis_faturasi", belge: "r3", satirlar: [{ stok_hareket_id: hi, miktar: 1 }] });
    ok("5-R-3b durdurma kaldırılınca aynı sonradan fatura yazılır (ret geçici durumdan; kalıcı iz bırakmadı)", ac.ok && r3d.ok, `${kd(ac)} ${kd(r3d)}`);
    // Pasif varyant (M4-5b kurulu; 15 Aralık kararı): yeni çıkış / giriş sunucuda reddedilir, BÜTÜN grup değişmeden kalır.
    await c.query("update stk_varyant set aktif = false where id = $1", [V.S41]);
    o = ayna(db);
    const r4a = await w(c, U.h, "sevk_fatura_yaz", { ...sevkYuk(1, { fatura: FAT(), tahsilat: { tutar: 10 } }), satirlar: [{ varyant_id: V.S41, depo_id: FXD.D.C, girilen_miktar: 1 }] });
    const r4b = await fisYaz(c, U.s, girYuk(1, V.S41));
    ok("5-R-4 pasif varyant (M4-5b): sevk + fatura + tahsilat grubu ve bağsız GİR M2043; fiş, bağ, grup isteği, fatura, tahsilat yok — bütün tablolar aynı",
      m43(r4a) && m43(r4b) && bos(o), `${kd(r4a)} ${kd(r4b)}`);
    await c.query("update stk_varyant set aktif = true where id = $1", [V.S41]);
    const dt = await denetimTemiz(c);
    ok("5-R-5 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
  // Kapalı dönem: dönem değişikliği bütün veritabanını etkiler → ayrı kopya.
  const k = await kopya5("rd");
  try {
    const sv = await fisYaz(k.c, U.s, cikYuk(3));
    const kb = await fisYaz(k.c, U.s, girYuk(4)); const hk = await hid(k.c, kb.s.fis_id);
    const bf = await w(k.c, U.c, "sonradan_fatura", { tur: "alis_faturasi", belge: "rd", durum: "bekleyen", satirlar: [{ stok_hareket_id: hk, miktar: 4 }] });
    const da = await dene(k.c, "select stk2_donem_ac('D2') r");
    const o = ayna(k.db);
    const r6a = await geriAl(k.c, U.s, sv.s.fis_id);
    const r6b = await w(k.c, U.h, "bekleyen_coz_geri_al", { istek: ist("ga"), fis_id: kb.s.fis_id });
    const bd = await tek(k.c, "select b.durum, m.durum md from stk2_s3_bag b join sinama5.mali_belge m on m.id = b.mali_belge_id where b.mali_belge_id = 'rd'");
    ok("5-R-6 kapalı dönem (D1 kapandı, D2 açık): D1 irsaliyesinin geri alınması M2071; bekleyen faturalı D1 kabulünde «bekleyen çöz + geri al» M2071 ve bekleyen bağ ÇÖZÜLMEMİŞ, fatura durumu aynı — bütün tablolar aynı",
      bf.ok && da.ok && kodu(r6a) === "M2071" && kodu(r6b) === "M2071" && bd.durum === "bekleyen" && bd.md === "bekleyen" && farklar(o, ayna(k.db)).length === 0,
      `${kd(da)} ${kd(r6a)} ${kd(r6b)} ${JSON.stringify(bd)}`);
    const d2g = await fisYaz(k.c, U.s, girYuk(3)); // D2 açılışta devirsiz: bu fikstürde stok sıfırdan başlar (R-7 için giriş)
    const r6c = await w(k.c, U.h, "sevk_fatura_yaz", sevkYuk(1, { fatura: FAT() }));
    const dn = r6c.ok ? await deger(k.c, "select donem_id from stk2_fis where id = $1", [r6c.s.fis_id]) : null;
    ok("5-R-7 yeni birlikte yazım açık döneme (D2) düşer — kapalı döneme yazılmaz", d2g.ok && r6c.ok && dn === "D2", `${kd(d2g)} ${kd(r6c)} dönem ${dn}`);
  } finally { await k.c.end(); }
}

// ════════════════ P / U — PASİF VARYANT KURALI (M4-5b, 15 Aralık kullanıcı kararı) ════════════════
// Yeni normal işlem (giriş, çıkış / sevk, transfer, ayırma, ustaya verme …) pasif varyantta sunucuda reddedilir ve HİÇBİR kayıt kalmaz
// (ayna: bütün public tablolar + sinama5.mali_belge). Geri alma, ayırma çözme ve gerçek malzeme iadesi (kaynağa bağlı, miktarla sınırlı)
// pasiflik nedeniyle engellenmez. Yeniden etkinleştirince normal işlem döner. Pasifleştirme ↔ yazma eşzamanlılığı iki sırada ölçülür.
const MPV = path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant.sql");
const MPVG = path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant-geri-al.sql");
const PASIF = "update stk_varyant set aktif = $2 where id = $1";
const pasif = (c, v, aktif = false) => c.query(PASIF, [v, aktif]);
async function kopyaP(ad) { const k = await kopya5(ad); psql(k.db, ["-f", MPV]); return k; }
const m43 = (r) => kodu(r) === "M2043" && /Varyant pasif/.test(r.ileti || "");

async function grupP() {
  yaz("\n── P — pasif varyant (M4-5b): fiş / sevk + fatura / satış iadesi / geri alma / yeniden etkinleştirme / eşzamanlılık");
  // Kurulum: M4-5 üstüne kurulur; geri al + yeniden kur; işlevler hiçbir uygulama rolüne açık değil; M4-5 geri alması M4-5b kuruluyken durur.
  const kk = await kopya5("pk");
  try {
    const t1 = psqlDene(kk.db, ["-f", MPV]);
    const t2 = psqlDene(kk.db, ["-f", MPV]);
    const g1 = psqlDene(kk.db, ["-f", M45G]);
    const tet = await deger(kk.c, "select string_agg(tgrelid::regclass::text || ':' || tgname, ',' order by tgrelid::regclass::text, tgname) from pg_trigger where tgname like 'stk2_pv%'");
    const izin = await deger(kk.c, "select count(*)::int from pg_proc p, unnest(array['anon','authenticated','service_role']) r where p.proname like 'stk2\\_pv\\_%' and has_function_privilege(r, p.oid, 'execute')");
    const g2 = psqlDene(kk.db, ["-f", MPVG]);
    const kalan = await deger(kk.c, "select count(*)::int from pg_trigger where tgname like 'stk2_pv%'");
    const t3 = psqlDene(kk.db, ["-f", MPV]);
    ok("5b-P-0 kurulum: M4-5 üstüne kurulur; ikinci kurulum önkoşulda durur; M4-5b kuruluyken M4-5 geri alması durur (işlev izi) ; beş tetikleyici (4 anında + 1 ertelenmiş); iç işlevler anon / authenticated / service_role'e kapalı; geri al temiz kaldırır; yeniden kurulur",
      t1.ok && !t2.ok && /zaten kurulu/.test(t2.hata || "") && !g1.ok && izin === 0 && g2.ok && kalan === 0 && t3.ok
      && tet === "stk2_hareket:stk2_pv_iade_denetle,stk2_hareket:stk2_pv_koru,stk2_usta_hareket:stk2_pv_koru,stk_tahsis:stk2_pv_koru,stk_yolda_bag:stk2_pv_koru",
      `t1 ${t1.ok} t2 ${t2.ok} g1 ${g1.ok} izin ${izin} g2 ${g2.ok} kalan ${kalan} t3 ${t3.ok} · ${tet}`);
  } finally { await kk.c.end(); }

  const { db, c } = await kopyaP("p");
  const bos = (o) => farklar(o, ayna(db)).length === 0;
  const net = (v) => deger(c, "select trim_scale(coalesce(sum(miktar), 0))::text from stk2_hareket where varyant_id = $1 and depo_id = $2 and not iptal", [v, FXD.D.C]);
  try {
    // Pasifleştirmeden ÖNCE yazılmış geçmiş: S41 sevk 10 (iade kaynağı), sevk 2 (geri alınacak).
    const sv = await fisYaz(c, U.s, cikYuk(10, V.S41)); const h1 = await hid(c, sv.s.fis_id);
    const gx = await fisYaz(c, U.s, cikYuk(2, V.S41));
    await pasif(c, V.S41);
    let o = ayna(db);
    const p1 = await fisYaz(c, U.s, girYuk(1, V.S41));
    ok("5b-P-1 pasif varyanta GİR (bağsız giriş) M2043; bütün tablolar aynı", sv.ok && gx.ok && m43(p1) && bos(o), kd(p1));
    const p2a = await fisYaz(c, U.s, cikYuk(1, V.S41));
    const p2b = await fisYaz(c, U.s, { istek: ist("tr"), tur: "TRF", kaynak_depo_id: FXD.D.C, hedef_depo_id: FXD.D.A, satirlar: [{ varyant_id: V.S41, girilen_miktar: 1 }] });
    const p2c = await w(c, U.h, "sevk_fatura_yaz", { ...sevkYuk(1, { fatura: FAT(), tahsilat: { tutar: 10 } }), satirlar: [{ varyant_id: V.S41, depo_id: FXD.D.C, girilen_miktar: 1 }] });
    ok("5b-P-2 pasif varyanta ÇIK, TRF ve sevk + fatura + tahsilat grubu M2043; fiş, bağ, fatura, tahsilat yok — bütün tablolar aynı",
      m43(p2a) && m43(p2b) && m43(p2c) && bos(o), `${kd(p2a)} ${kd(p2b)} ${kd(p2c)}`);
    const p3 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h1, varyant_id: V.S41, depo_id: FXD.D.C, miktar: 2, bag_miktar: 1 }] });
    ok("5b-P-3 pasif varyantta EKSİK bağlı iade (giriş 2, kaynağa bağlı 1): işlem sonunda M2043, iade fişi ve bağ geri döner — bütün tablolar aynı", m43(p3) && bos(o), kd(p3));
    const n0 = await net(V.S41), k0 = await kalan(c, h1);
    const p4 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h1, varyant_id: V.S41, depo_id: FXD.D.C, miktar: 3 }] });
    const n1 = await net(V.S41), k1 = await kalan(c, h1);
    ok("5b-P-4 pasif varyantta kaynak sevke bağlı satış iadesi (3) yazılır: iade bağı tam, kaynak kalanı 10→7, depo +3", p4.ok && k0 === "10" && k1 === "7"
      && Number(n1) - Number(n0) === 3, `${kd(p4)} kalan ${k0}→${k1} net ${n0}→${n1}`);
    o = ayna(db);
    const p5 = await w(c, U.h, "iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h1, varyant_id: V.S41, depo_id: FXD.D.C, miktar: 8 }] });
    ok("5b-P-5 iade miktarla sınırlı: kalan 7'yi aşan iade (8) M2511 — bütün tablolar aynı", kodu(p5) === "M2511" && bos(o), kd(p5));
    const p6a = await geriAl(c, U.s, gx.s.fis_id);
    const p6b = await geriAl(c, U.s, p4.s.fis_id);
    const k2 = await kalan(c, h1);
    const ib = await tek(c, "select count(*) filter (where cozuldu)::int coz, count(*)::int n from stk2_s3_iade_bag where kaynak_hareket_id = $1", [h1]);
    ok("5b-P-6 pasif varyantta geri alma serbest: önceki sevk (2) geri alınır; iade fişi geri alınır, iade bağı çözülür, kaynak kalanı 7→10",
      p6a.ok && p6b.ok && k2 === "10" && ib.n === 1 && ib.coz === 1, `${kd(p6a)} ${kd(p6b)} kalan ${k2} ${JSON.stringify(ib)}`);
    await pasif(c, V.S41, true);
    const p7a = await fisYaz(c, U.s, girYuk(1, V.S41)), p7b = await fisYaz(c, U.s, cikYuk(1, V.S41));
    ok("5b-P-7 yetkili açıkça yeniden etkinleştirince aynı GİR ve ÇIK yazılır (kural kalıcı iz bırakmadı)", p7a.ok && p7b.ok, `${kd(p7a)} ${kd(p7b)}`);

    // Eşzamanlılık: pasifleştirme (stk_varyant UPDATE) ↔ yazma, iki sıra. Yazıcı ayrı bağlantıda, oturum kimliği işlem içinde.
    const OL = "select sinama5.olarak($1::jsonb, $2, $3::jsonb) r";
    const ol = (e, fn, yuk) => [claims(e), fn, JSON.stringify(yuk)];
    const tum = [];
    const fisSay = (v) => deger(c, "select count(*)::int from stk2_hareket where varyant_id = $1", [v]);
    const aktif = (v) => deger(c, "select aktif from stk_varyant where id = $1", [v]);
    // E1: GİR (ertelenmiş denetimli) önce, pasifleştirme sonra.
    let f0 = await fisSay(V.S41);
    const e1 = await ikili(db, OL, ol(U.s, "public.stk2_fis_yaz", girYuk(2, V.S41)), PASIF, [V.S41, false]); tum.push(e1.a, e1.b);
    ok("5b-P-8 yazma önce (bağsız GİR, varyant etkin) ↔ pasifleştirme: pasifleştirme yazma kesinleşene kadar bekler; ikisi de geçer, giriş pasiflikten ÖNCE yazılmış",
      e1.bekledi && e1.a.ok && e1.b.ok && (await fisSay(V.S41)) - f0 === 1 && (await aktif(V.S41)) === false, `${kd(e1.a)} ${kd(e1.b)}`);
    await pasif(c, V.S41, true);
    f0 = await fisSay(V.S41);
    let oo = ayna(db);
    const e2 = await ikili(db, PASIF, [V.S41, false], OL, ol(U.s, "public.stk2_fis_yaz", cikYuk(1, V.S41))); tum.push(e2.a, e2.b);
    ok("5b-P-9 pasifleştirme önce ↔ yazma (ÇIK): yazma bekler, pasifleştirme kesinleşince M2043; hiçbir hareket eklenmez",
      e2.bekledi && e2.a.ok && m43(e2.b) && (await fisSay(V.S41)) === f0, `${kd(e2.a)} ${kd(e2.b)}`);
    await pasif(c, V.S41, true);
    f0 = await fisSay(V.S41);
    const e3 = await ikili(db, PASIF, [V.S41, false], OL, ol(U.s, "public.stk2_fis_yaz", girYuk(1, V.S41))); tum.push(e3.a, e3.b);
    ok("5b-P-10 pasifleştirme önce ↔ bağsız GİR: yazma bekler, işlem sonunda (ertelenmiş denetim) M2043; hiçbir hareket eklenmez",
      e3.bekledi && e3.a.ok && m43(e3.b) && (await fisSay(V.S41)) === f0, `${kd(e3.a)} ${kd(e3.b)}`);
    await pasif(c, V.S41, true);
    const sv2 = await fisYaz(c, U.s, cikYuk(4, V.S41)); const h2 = await hid(c, sv2.s.fis_id);
    const e4 = await ikili(db, PASIF, [V.S41, false], OL, ol(U.h, "sinama5.iade_yaz", { istek: ist("ia"), satirlar: [{ kaynak_hareket_id: h2, varyant_id: V.S41, depo_id: FXD.D.C, miktar: 1 }] })); tum.push(e4.a, e4.b);
    ok("5b-P-11 pasifleştirme önce ↔ kaynağa bağlı iade: iade bekler, sonra YAZILIR (pasiflik iadeyi engellemez); kaynak kalanı 4→3",
      e4.bekledi && e4.a.ok && e4.b.ok && (await kalan(c, h2)) === "3", `${kd(e4.a)} ${kd(e4.b)} kalan ${await kalan(c, h2)}`);
    await pasif(c, V.S41, true);
    f0 = await fisSay(V.S41);
    const e5 = await ikili(db, OL, ol(U.s, "public.stk2_fis_yaz", cikYuk(1, V.S41)), PASIF, [V.S41, false], { aSonu: "rollback" }); tum.push(e5.a, e5.b);
    ok("5b-P-12 yazma açıkken geri dönerse (yanıt kaybı / iptal): bekleyen pasifleştirme sonra geçer; yarım hareket yok",
      e5.bekledi && e5.a.ok && e5.b.ok && (await fisSay(V.S41)) === f0 && (await aktif(V.S41)) === false, `${kd(e5.a)} ${kd(e5.b)}`);
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("5b-P-13 P yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length}`);
    void oo;
    const dt = await denetimTemiz(c);
    ok("5b-P-14 MB-7 denetimi temiz", dt.temiz, dt.d);
  } finally { await c.end(); }
}

async function grupU() {
  yaz("\n── U — pasif varyant (M4-5b): ayırma / ustaya verme / aktarma / teslim tüketimi / mal kabul RET; iade / çözme / üretim geri alma SERBEST");
  const { db, c } = await kopyaP("u");
  const bos = (o) => farklar(o, ayna(db)).length === 0;
  const { D } = FXD;
  const { F_, BAS, VER, VER_EK, TES, GERI, ihler, adimlar, temizMi, UE, cagir } = A3;
  const usta = (at) => deger(c, "select trim_scale(coalesce(sum(miktar), 0))::text from stk2_usta_bakiye where atama_id = $1", [at]);
  const ayr = (ih) => deger(c, "select trim_scale(coalesce(sum(miktar), 0))::text from stk2_tahsis_bakiye where ihtiyac_id = $1", [ih]);
  const yol = (ih) => deger(c, "select trim_scale(coalesce(sum(miktar), 0))::text from stk2_yolda_bakiye where ihtiyac_id = $1", [ih]);
  const atOf = (r) => deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]);
  const tah = (y) => cagir(c, "stk2_tahsis_yaz", y);
  try {
    // Pasifleştirmeden ÖNCE (ihtiyaç 40): üretim başlat (S40 ayırma 30), iş 1'e 25 (ayrılmıştan), iş 2 (malzemesiz) + ek 2, alıştan yolda 5.
    const b = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1] = await ihler(c, "ur-1"); const [A1] = await adimlar(c, "ur-1");
    const v1 = await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 25 }]));
    const at1 = await atOf(v1);
    const v2 = await F_.ver(c, VER(A1, PER.u2, 4)); const at2 = await atOf(v2);
    const a5 = { ok: true };
    const v3 = await F_.ver(c, VER_EK(at2, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 2 }]));
    await c.query(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-pv', 'Alış', 'AS-PV-1', 'inc-musteri', 'Onaylandı') on conflict (id) do nothing`);
    await c.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, birim, ek) values ('kk-pv', 'as-pv', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 'Çift', $1::jsonb)`,
      [JSON.stringify({ stk2: { varyant_id: V.S40, birim_id: FXD.B.cf } })]);
    const y1 = await cagir(c, "stk2_yolda_yaz", { istek: ist("yol"), satirlar: [{ alis_kalem_id: "kk-pv", ihtiyac_id: I1, yon: "bagla", girilen_miktar: 5 }] });
    const b2 = await F_.bas(c, BAS("ur-2", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 10 }], adimlar: [{ sira: 1, proses_id: A3.PR.kesim }] }));
    const [J1] = await ihler(c, "ur-2");
    const hz = [b, v1, v2, a5, v3, y1, b2].map((r) => r.ok ? "+" : kd(r)).join(" ");
    ok("5b-U-0 hazırlık (varyant etkin): başlat + ayır 30, iş 1'e 25, iş 2 + ek 2 (kalan ayrılmış 3), alıştan yolda 5; ikinci üretim (ur-2) aynı varyantta ayırmasız ihtiyaç 10",
      [b, v1, v2, a5, v3, y1, b2].every((r) => r.ok) && (await usta(at1)) === "25" && (await usta(at2)) === "2" && (await ayr(I1)) === "3" && (await yol(I1)) === "5",
      `${hz} us ${await usta(at1)}/${await usta(at2)} ay ${await ayr(I1)} yol ${await yol(I1)}`);
    await pasif(c, V.S40);
    const o = ayna(db);
    const r1 = await tah({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }] });
    const r2 = await F_.ver(c, VER(A1, PER.u1, 1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]));
    const r3 = await F_.ver(c, VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]));
    const r4 = await F_.akt(c, { istek: ist("akt"), kaynak_atama_id: at1, hedef_atama_id: at2, satirlar: [{ ihtiyac_id: I1, hedef_ihtiyac_id: I1, girilen_miktar: 2 }] });
    const r5 = await F_.tes(c, TES(at1, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }]));
    const r6 = await cagir(c, "stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-pv", cari_id: "inc-musteri", depo_id: D.A,
      satirlar: [{ alis_kalem_id: "kk-pv", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: 5 } }] });
    const r7 = await tah({ istek: ist("dev"), tur: "DEV", neden_id: FXD.N.devir, satirlar: [{ ihtiyac_id: I1, hedef_ihtiyac_id: J1, depo_id: D.A, girilen_miktar: 1 }] });
    const kodlar = [r1, r2, r3, r4, r5, r6].map(kd).join(" ");
    ok("5b-U-1 pasif varyantta yeni normal işlem M2043: ayırma (AYR), ustaya verme (yeni iş + ek malzeme), ustadan ustaya aktarma, Teslim Al tüketimi, mal kabul (ALG) — bütün tablolar aynı",
      m43(r1) && m43(r2) && m43(r3) && m43(r4) && m43(r5) && m43(r6) && bos(o), kodlar);
    ok("5b-U-1b ayırma devri (DEV, nedenli, ur-1 → ur-2): kaynaktan çözme serbest ama hedefe yeni ayırma M2043 → bütün fiş geri döner; bütün tablolar aynı", m43(r7) && bos(o), kd(r7));
    const i1 = await F_.iad(c, { istek: ist("iad"), atama_id: at1, satirlar: [{ ihtiyac_id: I1, girilen_miktar: 2, depo_id: D.B, hedef: "serbest", geldi: true }] });
    const i2 = await F_.iad(c, { istek: ist("iad"), atama_id: at1, satirlar: [{ ihtiyac_id: I1, girilen_miktar: 1, depo_id: D.A, hedef: "ihtiyac", geldi: true }] });
    ok("5b-U-2 pasif varyantta ustadan gerçek malzeme iadesi serbest: 2 serbest depoya, 1 aynı ihtiyaca (yeniden ayrılır); ustada 25→22, ayrılmış 3→4",
      i1.ok && i2.ok && (await usta(at1)) === "22" && (await ayr(I1)) === "4", `${kd(i1)} ${kd(i2)} us ${await usta(at1)} ay ${await ayr(I1)}`);
    const i3 = await F_.iad(c, { istek: ist("iad"), atama_id: at1, satirlar: [{ ihtiyac_id: I1, girilen_miktar: 23, depo_id: D.B, hedef: "serbest", geldi: true }] });
    ok("5b-U-3 iade miktarla sınırlı: ustadaki 22'yi aşan iade reddedilir (pasiflik değil, mevcut sınır)", !i3.ok && !m43(i3) && (await usta(at1)) === "22", kd(i3));
    const c1 = await tah({ istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 4 }] });
    const c2 = await cagir(c, "stk2_yolda_yaz", { istek: ist("yol"), satirlar: [{ alis_kalem_id: "kk-pv", ihtiyac_id: I1, yon: "coz", girilen_miktar: 5 }] });
    ok("5b-U-4 pasif varyantta ayırma çözme serbest: depo ayırması 4→0 (ÇÖZ), alıştan yolda ayırma 5→0", c1.ok && c2.ok && (await ayr(I1)) === "0" && (await yol(I1)) === "0",
      `${kd(c1)} ${kd(c2)} ay ${await ayr(I1)} yol ${await yol(I1)}`);
    const g1 = await F_.geri(c, GERI(v3.s.islem_id));
    ok("5b-U-5 pasif varyantta üretim geri alma serbest: iş 2'ye ek malzeme (2) geri alınır, ustada 0", g1.ok && (await usta(at2)) === "0", `${kd(g1)} us ${await usta(at2)}`);
    await pasif(c, V.S40, true);
    const t2 = await tah({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 3 }] });
    const t1 = await F_.ver(c, VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]));
    ok("5b-U-6 yeniden etkinleştirince ayırma (3) ve ustaya verme (1, ayrılmıştan) yazılır; ustada 22→23", t1.ok && t2.ok && (await usta(at1)) === "23", `${kd(t1)} ${kd(t2)}`);
    // Ustaya verme ↔ pasifleştirme (iki sıra).
    const VS = "select stk2_is_ver($1::jsonb) r";
    const u1 = await ikili(db, VS, [JSON.stringify(VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]))], PASIF, [V.S40, false]);
    const us1 = await usta(at1);
    await pasif(c, V.S40, true);
    const u2 = await ikili(db, PASIF, [V.S40, false], VS, [JSON.stringify(VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]))]);
    const us2 = await usta(at1);
    ok("5b-U-7 ustaya verme ↔ pasifleştirme: verme önce → pasifleştirme bekler, ikisi geçer (ustada 23→24); pasifleştirme önce → verme bekler, M2043, ustada aynı (24)",
      u1.bekledi && u1.a.ok && u1.b.ok && us1 === "24" && u2.bekledi && u2.a.ok && m43(u2.b) && us2 === "24" && [u1.a, u1.b, u2.a, u2.b].every((r) => kodu(r) !== "40P01"),
      `${kd(u1.a)} ${kd(u1.b)} ${us1} · ${kd(u2.a)} ${kd(u2.b)} ${us2}`);
    const tz = await temizMi(c);
    ok("5b-U-8 A1–A3 denetimi temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

if (require.main === module) (async () => {
  const bas = Date.now();
  yaz(`A4 dilim 5 — S-3 bütünlük ALTYAPI SINAMASI (gerçek satış / fatura yazıcısı yok; sınama yazıcıları yalnız bu dosyada) — gruplar ${SECIM.join(",")} (A3 fikstürü + M4 + M4-2 + M4-3 + M4-4 + M4-5; şablon ${process.env.M2_SABLON || "den210"})`);
  try {
    await A3.hazirla({ m7Ertele: true });
    for (const f of [A4D.M42, A4D.M43, A4D.M44]) psql(A3.FIKS, ["-f", f]);
    M44DB = A3.yeniDb("m44", A3.FIKS);
    psql(A3.FIKS, ["-f", M45]);
    FXD = A3.FX;
    // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
    { const n = O.m7Kur(A3.FIKS); if (n) yaz(`#${n}`); }
    const G = { K: grupK, A: grupA, S: grupS, Y: grupY, T: grupT, E: grupE, B: grupB, D: grupD, G: grupG, M: grupM, H: grupH, C: grupC, R: grupR, P: grupP, U: grupU };
    for (const g of SECIM) if (G[g]) await G[g]();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A4_TUT) A3.temizle();
  }
  yaz(`\nSONUÇ (altyapı sınaması): ${gec} ✓ / ${kal} ✗ / ${uyari} ⚠ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  if (bulgular.length) yaz(`Bulgular (karar gerekiyor, geçti / kaldı sayılmadı): ${bulgular.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
