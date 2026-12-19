#!/usr/bin/env node
// M14 ÇÖP YAZMA HEDEFLİ SINAMASI — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla … Kullanıcı ve silen bilgisi sunucudaki oturumdan alınsın. Kaynak kaydı
// silme yetkisi doğrulansın; başka kullanıcının çöp kaydı değiştirilemesin. Aynı isteğin tekrarı ikinci çöp kaydı oluşturmasın … Yetkili
// kullanıcıda başarı, yetkisizde ret, tekrar deneme ve hata durumunda veri bütünlüğünü hedefli testlerle doğrula."
// Düzenek: k26_k1 (K1_KAYNAK) kopyası + M12 + M13 (+ M14; K1C_M14=0 → M14'süz ters kontrol: eski yol 42501, cop_yaz yok). PostgREST ikili
// dosyası PGRST_BIN; bağlantı rolü geçici `k1c_authenticator` (sonda silinir). JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL.
// Fikstür Yönetici rol taklidiyle / bakım bağlantısıyla (yalnız hazırlık, ölçüm DEĞİL). Ölçümlerin hepsi HTTP isteği.
// 2. tur (19 Aralık): "1. Çöp silme yetkisini daralt … 2. “Kayıt yok” durumunu silme kanıtı sayma … 3. Üretim silme ve hareket yollarını ölç.
// Yetkili başarı, yetkisiz ret, tekrar deneme ve çöp yazma hatasında kaynak silmesinin geri alınmasını doğrula. … 6. Geri alma güvenliğini
// tamamla." → bölümler I (uretim_sil), J (tanım PATCH), L (fiş iptali / çek iptali / D1 stok hareketi), K (cop_sil), H (geri alınma), R.
// 3. tur (19 Aralık): "Kaydetme yetkisiyle iptal ile silme yetkisi isteyen çöp kaydı arasındaki tutarsızlığı gider; yetkiyi sessizce genişletme.
// Geri yükleme sonrası çöp kaydını kaldırırken … doğru kaydın başarıyla geri yüklendiğini doğrula. M14 kaldırılınca istemcinin eski güvensiz
// DELETE yoluna dönmesi yerine güvenli biçimde durmasını sağla" → G (iptal silme kapısı + kasa / banka türleri), V (geri yükleme izi), R3.
// 4. tur (19 Aralık): "Ürün, cari, sipariş, üretim ve liste kayıtlarında kaynağı silme yetkisi sunucuda doğrulansın … Görev silmede … görevi
// veren kişi veya Yönetici … Tanımlarda … silinen tanım türünün mevcut yetki kuralını kullan. Yeni daraltılan stok hareketi iptalini geçerli
// örnekle ölç; yetkili olumlu kontrolü de olsun." → D (satır / liste / görev / tanım kaynak + çöp), S (stok hareketi iptali, üç yapılandırma),
// R2b (geri alma liste kapısını da kaldırır — bakım sırası kanıtı).
// M15 turu (19 Aralık): R2c / R2d / R5 — M14'süz aralıkta sunucu tarafı bakım yazma engeli (doğrudan API de durur), M14'süz kaldırma durur,
// yeniden kurulumdan sonra haklar eski hâline döner.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const M14_VAR = process.env.K1C_M14 !== "0";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, M14_VAR ? "cikti/k1-cop-m14.txt" : "cikti/k1-cop-m14-oncesi.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1c_cop14";
const ROL = "k1c_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1C_PORT || 3921);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.968";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const tam = { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true };
const KUL = {
  yon: ["yonetici@atolye.local"],
  depo: ["depo@atolye.local"],                                                        // pilot kaydı: stok g + k — SİLME YOK
  stoksil: ["k1c-stoksil@atolye.local", { stok: tam }, "K1C Stok Silen"],
  stoksil2: ["k1c-stoksil2@atolye.local", { stok: tam }, "K1C Stok Silen 2"],
  carisil: ["k1c-carisil@atolye.local", { cari: tam }, "K1C Cari Silen"],
  fiyatsizsil: ["k1c-fiyatsizsil@atolye.local", { stok: tam }, "K1C Fiyatsiz Silen"],  // stok silme, alış / satış görme YOK
  uretimsil: ["k1c-uretimsil@atolye.local", { uretim: tam }, "K1C Uretim Silen"],
  uretimkay: ["k1c-uretimkay@atolye.local", { uretim: { goruntuleme: true, kaydetme: true, duzenleme: true } }, "K1C Uretim Kaydeden"],
  tanimsil: ["k1c-tanimsil@atolye.local", { tanimlar: tam }, "K1C Tanim Silen"],
  muhsil: ["k1c-muhsil@atolye.local", { muhasebe: tam, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Muhasebe Silen"],
  // 3. tur: kaydetmeli (silmesiz) muhasebe / cari / stok; yalnız fiş modülünde silme (fiş iptali altı modülünden biri).
  muhkay: ["k1c-muhkay@atolye.local", { muhasebe: { goruntuleme: true, kaydetme: true, duzenleme: true }, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Muhasebe Kaydeden"],
  carikay: ["k1c-carikay@atolye.local", { cari: { goruntuleme: true, kaydetme: true, duzenleme: true }, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Cari Kaydeden"],
  stokkay: ["k1c-stokkay@atolye.local", { stok: { goruntuleme: true, kaydetme: true, duzenleme: true } }, "K1C Stok Kaydeden"],
  fissil: ["k1c-fissil@atolye.local", { fisler: tam, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Fis Silen"],
  // 4. tur: sipariş kaydeden / silen; bütün modüllerde silme ama Yönetici DEĞİL (görev kuralı: modül yetkisi yetmez).
  sipkay: ["k1c-sipkay@atolye.local", { siparis: { goruntuleme: true, kaydetme: true, duzenleme: true }, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Siparis Kaydeden"],
  sipsil: ["k1c-sipsil@atolye.local", { siparis: tam, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Siparis Silen"],
  tumsil: ["k1c-tumsil@atolye.local", { tanimlar: tam, stok: tam, uretim: tam, siparis: tam, cari: tam, fisler: tam, muhasebe: tam, fiyat: { cariGor: true, alisGor: true, satisGor: true } }, "K1C Tum Moduller Silen"],
};
let c, sunucu, fisler = [];
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}) {
  const e = kim ? KUL[kim][0] : null;
  const bas = { "Content-Type": "application/json", "x-atolye-surum": SURUM, ...ekBaslik };
  if (e) {
    const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
    bas.Authorization = `Bearer ${jwt({ role: "authenticated", email: e, sub: s })}`;
  }
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: bas, body: yontem === "GET" || yontem === "DELETE" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}
const tek = async (sql, p) => (await c.query(sql, p)).rows;
const copSatiri = async (id) => (await tek("select id, tur, baslik, silen, veri, md5(veri::text) m from cop where id = $1", [id]))[0] || null;
const copSay = async (id) => Number((await tek("select count(*) n from cop where id = $1", [id]))[0].n);
const niyet = async (id) => (await tek("select sahip::text, kaynak_tablo, kaynak_id, yayin is not null yayin, cop_silindi is not null cop_silindi from cop_niyet where id = $1", [id]).catch(() => []))[0] || null;
// Deneme hatası: c14_red tablosundaki kimlikli çöp satırı yazılırken düşer (yayın hatası benzetimi). Fikstür (bakım bağlantısı); tablo
// kullanılır (ayar değil) — PostgREST'in açık bağlantıları da hemen görsün.
async function copHatasi(id, ac) {
  await c.query("create table if not exists public.c14_red (id text primary key)");
  await c.query(`create or replace function public.c14_cop_red() returns trigger language plpgsql security definer set search_path = public as $$ begin
    if exists (select 1 from public.c14_red r where r.id = new.id) then raise exception 'C14 deneme: çöp yazma hatası' using errcode = 'KR991'; end if;
    return new; end $$`);
  await c.query("drop trigger if exists c14_cop_red on cop");
  await c.query("create trigger c14_cop_red before insert on cop for each row execute function public.c14_cop_red()");
  if (ac) await c.query("insert into public.c14_red values ($1) on conflict do nothing", [id]); else await c.query("delete from public.c14_red where id = $1", [id]);
}
// İstemcinin çöp nesnesi (077 copaAt biçimi). Kimlik / zaman alanlarına SAHTE değer konur: sunucu oturumdan yazmalı.
const copNesne = (id, tur, baslik, veri, ek = {}) => ({ id, tur, baslik, ozet: "", veri, ustKayit: null, yanEtkiliMi: false, geriAlinabilirMi: true,
  silinmeTarihi: "2001-01-01T00:00:00.000Z", kullaniciAd: "SAHTE AD", kullaniciId: "u-sahte", ...ek });

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql(DB, ["-f", M("M12-mali-fis-yetkisi")]);
  psql(DB, ["-f", M("M13-okuma-yetkisi")]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1c-${k}`, kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  const yon = async (sql, p) => {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    try { const r = await c.query(sql, p); await c.query("commit"); return r; } catch (e) { await c.query("rollback"); throw e; }
  };
  await yon("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  for (const [id, ad] of [["u-c14-1", "C14 Urun 1"], ["u-c14-2", "C14 Urun 2"], ["u-c14-3", "C14 Urun 3"], ["u-c14-4", "C14 Urun 4"], ["u-c14-5", "C14 Urun 5"], ["u-c14-6", "C14 Urun 6"],
    ["u-c14-7", "C14 Urun 7"], ["u-c14-8", "C14 Urun 8"], ["u-c14-9", "C14 Urun 9"]]) {
    // u-c14-7/8 FİYATSIZ (V geri yükleme doğrulaması fiyat korumasına takılmasın); u-c14-9 fiyatlı: V5 fiyatlı ürünün geri yüklemesini ölçer.
    const fiyat = (id === "u-c14-7" || id === "u-c14-8") ? {} : { alis_fiyati: 77.5, satis_fiyati: 99.25 };
    await yon("select korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([{ alanlar: { id, ad, kategori: "Hammadde", birim: "Adet", ...fiyat } }])]);
  }
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-c14-1", unvan: "C14 Cari", tip: "Müşteri", kod: 1414 } }])]);
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "koliler", kayitlar: [{ id: "kk-c14-1", veri: { id: "kk-c14-1", kod: "K-C14-1", durum: "Hazır" } },
    { id: "kk-c14-2", veri: { id: "kk-c14-2", kod: "K-C14-2", durum: "Hazır" } }] })]);
  // 2. tur fikstürü: üretim emirleri (bakım bağlantısı — k1-uretim-yetki ile aynı), tanım öğeleri, ikinci cari, çek, cari hareketli fişler.
  for (const id of ["ur-c14-1", "ur-c14-2", "ur-c14-3"]) await c.query("insert into uretim (id, urun_id, adet) values ($1, 'u-c14-1', 2)", [id]);
  await yon("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{renkler}', coalesce((public.tanimlar_oku() -> 0 -> 'veri') -> 'renkler', '[]'::jsonb) || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "r-c14a", ad: "C14 Renk A" }, { id: "r-c14b", ad: "C14 Renk B" }, { id: "r-c14c", ad: "C14 Renk C" }])]);
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-c14-2", unvan: "C14 Cari 2", tip: "Müşteri", kod: 1415 } }])]);
  await yon("select kas_yaz($1::jsonb)", [JSON.stringify({ cekler: ["cek-c14-1", "cek-c14-2", "cek-c14-3"].map((id) => ({ id, veri: { id, cekNo: id, tip: "Alınan", tutar: 5, paraBirimi: "TRY", durum: "Portföyde" } })) })]);
  await yon("select kas_yaz($1::jsonb)", [JSON.stringify({ hesaplar: ["kh-c14-1", "kh-c14-2", "kh-c14-3"].map((id) => ({ id, tur: "kasa", veri: { id, ad: `C14 ${id}`, paraBirimi: "TRY" } })) })]);
  const YUK = require("../model2/eski-yol-yuk.json");
  fisler = [];
  for (let i = 1; i <= 5; i++) {
    const y = JSON.parse(JSON.stringify(YUK.odeme)); y.istek = `c14-fis-${process.pid}-${i}`; delete y.fis.kasaHesapId; delete y.kasa;
    Object.assign(y.fis, { tur: "Satış", onek: "SF", cariId: "c-c14-2", tutar: 10 + i, tarih: "2026-12-19", aciklama: `C14 ${i}`, kullanici: "x" });
    Object.assign(y.cari.satirlar[0], { id: `hrk-c14-${i}`, cari_id: "c-c14-2", tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon: "Borç", tutar: 10 + i, aciklama: `C14 ${i}` });
    Object.assign(y.cari.satirlar[0].ek, { islemTipi: "Satış", muhasebeBagId: `mhbag-c14-${i}`, hesapTutar: 10 + i });
    await yon("select fis_kes($1::jsonb)", [JSON.stringify(y)]);
    fisler.push({ hareket: `hrk-c14-${i}`, fis: (await c.query("select fis_id from car_hareket where id = $1", [`hrk-c14-${i}`])).rows[0].fis_id });
  }
  // 4. tur fikstürü: her satır tablosundan bir kayıt, üç liste kaydı, iki görev (veren: stoksil / carisil), renk + gider kartı.
  await yon("select korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "u-c14-d1", ad: "C14 D Urun", kategori: "Hammadde", birim: "Adet" } }])]);
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-c14-d1", unvan: "C14 D Cari", tip: "Müşteri", kod: 1416 } }])]);
  await c.query("insert into siparisler (id) values ('s-c14-d1')");
  await c.query("insert into uretim (id, urun_id, adet) values ('ur-c14-d1', 'u-c14-1', 1)");
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "koliler", kayitlar: [{ id: "kk-c14-d1", veri: { id: "kk-c14-d1", kod: "K-C14-D1", durum: "Hazır" } }] })]);
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "teklifler", kayitlar: [{ id: "tk-c14-d1", veri: { id: "tk-c14-d1", teklifNo: "TK-C14-D1", durum: "Hazırlanıyor", kalemler: [] } }] })]);
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "modeller", kayitlar: [{ id: "md-c14-d1", veri: { id: "md-c14-d1", kod: "MD-C14", ad: "C14 Model" } }] })]);
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "gorevler", kayitlar: [
    { id: "g-c14-1", veri: { id: "g-c14-1", baslik: "C14 Gorev 1", aciklama: "", atananId: "u-k1c-carisil", atayanId: "u-k1c-stoksil", durum: "Açık" } },
    { id: "g-c14-2", veri: { id: "g-c14-2", baslik: "C14 Gorev 2", aciklama: "", atananId: "u-k1c-stoksil", atayanId: "u-k1c-carisil", durum: "Açık" } }] })]);
  await yon("update tanimlar set veri = jsonb_set(jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{renkler}', coalesce((public.tanimlar_oku() -> 0 -> 'veri') -> 'renkler', '[]'::jsonb) || $1::jsonb), '{giderKartlari}', coalesce((public.tanimlar_oku() -> 0 -> 'veri') -> 'giderKartlari', '[]'::jsonb) || $2::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "r-c14d", ad: "C14 Renk D" }, { id: "r-c14e", ad: "C14 Renk E" }]), JSON.stringify([{ id: "gk-c14-1", ad: "C14 Gider" }])]);
  if (M14_VAR) psql(DB, ["-f", M("M14-cop-yazma")]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1c-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) return; } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

// Hak envanteri (çıktıya): cop / cop_niyet tablo ve sütun hakları, istemci rollerinin cop üstündeki her hakkı, M14 işlevlerinin EXECUTE
// hakları ve M14 tetikleri.
async function envanter() {
  const t = await tek(`select c.relname || ' ' || coalesce(array_to_string(c.relacl, ','), '(varsayılan)') s from pg_class c
                        where c.relname in ('cop', 'cop_niyet') and c.relnamespace = 'public'::regnamespace order by 1`);
  const s = await tek(`select a.attname || ' ' || array_to_string(a.attacl, ',') s from pg_attribute a where a.attrelid = 'public.cop'::regclass
                        and a.attnum > 0 and a.attacl is not null order by a.attnum`);
  const h = await tek(`select r || ': ' || coalesce(string_agg(case when has_table_privilege(r, 'public.cop', p) then p end, ',' order by p), '(yok)') s
                        from unnest(array['anon', 'authenticated']) r, unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p group by r order by r`);
  const f = await tek(`select p.proname || ' ' || coalesce(array_to_string(p.proacl, ','), '(varsayılan)') s from pg_proc p
                        where p.pronamespace = 'public'::regnamespace and (p.proname like 'm14%' or p.proname in ('cop_yaz', 'cop_sil')) order by 1`);
  const tg = await tek(`select c.relname || '.' || t.tgname s from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like 'm14_%' order by 1`);
  return { tablo: t.map((x) => x.s), sutun: s.map((x) => x.s), hak: h.map((x) => `cop hakkı ${x.s}`), islev: f.map((x) => x.s), tetik: tg.map((x) => x.s) };
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M14 çöp yazma — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 + M13${M14_VAR ? " + M14" : " (M14 YOK — ters kontrol)"}`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${kisa(gorulen)}`); };
  const durumu = (r, id) => (Array.isArray(r.j) ? (r.j.find((x) => x.id === id) || {}) : {});
  const copYaz = (kim, kayitlar) => istek(kim, "rpc/cop_yaz", { p: { kayitlar } });
  const env0 = await envanter();
  yaz("── Hak envanteri (kurulu hâl)"); [...env0.tablo, ...env0.sutun.map((x) => `cop.${x}`), ...env0.hak, ...env0.islev, ...env0.tetik].forEach((x) => yaz(`   ${x}`));

  yaz("── E. Eski yol (istemci ≤ 964): doğrudan tablo yazması");
  { const r = await istek("yon", "cop", [copNesne("cop-c14-eski", "urun", "Eski", { id: "u-yok" })].map((k) => ({ id: k.id, tur: k.tur, baslik: k.baslik, veri: k, silen: null })),
      "POST", { Prefer: "resolution=merge-duplicates,return=minimal" });
    olc("E1 POST cop merge-duplicates (Yönetici)", "42501 (M14 öncesi de 42501 — 249 §10.4)", r.durum === 403 || /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("yon", "cop", { id: "cop-c14-duz", tur: "urun", baslik: "Düz", veri: { id: "x" } }, "POST", { Prefer: "return=minimal" });
    olc("E2 düz POST cop (genel tablo yazması)", M14_VAR ? "42501 (INSERT hakkı kaldırıldı)" : "201 (M14 öncesi açık)", M14_VAR ? /42501/.test(String(r.kod)) : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`);
    if (!M14_VAR) await c.query("delete from cop where id = 'cop-c14-duz'"); }

  if (!M14_VAR) {
    const r = await copYaz("stoksil", [copNesne("cop-c14-1", "urun", "C14 Urun 1", { id: "u-c14-1" })]);
    olc("E3 rpc/cop_yaz", "yok (404 / PGRST202)", r.durum === 404, `HTTP ${r.durum} ${r.kod || ""}`);
    // Ters kontrolün asıl bulgusu: M14 öncesi başka kullanıcının çöp kaydı doğrudan PATCH ile değiştirilebiliyordu.
    await c.query("insert into cop (id, tur, baslik, veri) values ('cop-c14-baskasi', 'urun', 'Yöneticinin kaydı', '{}'::jsonb)");
    const r2 = await istek("depo", "cop?id=eq.cop-c14-baskasi", { baslik: "DEPO DEĞİŞTİRDİ" }, "PATCH", { Prefer: "return=minimal" });
    const b = (await tek("select baslik from cop where id = 'cop-c14-baskasi'"))[0].baslik;
    olc("E4 depo PATCH başkasının çöp kaydı", "M14 öncesi: değişir (bulgu)", r2.durum < 300 && b === "DEPO DEĞİŞTİRDİ", `HTTP ${r2.durum} · başlık ${b}`);
  } else {
    // A. NİYET ÖNCE → SİLME → AYNI İŞLEMDE YAYIN
    yaz("── A. Yetkili kullanıcı (stok silme), niyet silmeden ÖNCE");
    const kA = copNesne("cop-c14-1", "urun", "C14 Urun 1", { id: "u-c14-1", ad: "C14 Urun 1" });
    { const r = await copYaz("stoksil", [kA]); const d = durumu(r, kA.id);
      olc("A1 cop_yaz (kaynak duruyor)", "bekliyor; çöp kaydı YOK", r.durum === 200 && d.durum === "bekliyor" && (await copSay(kA.id)) === 0, `HTTP ${r.durum} · ${d.durum} · cop ${await copSay(kA.id)}`); }
    { const r = await istek("stoksil", "urunler?id=eq.u-c14-1", null, "DELETE");
      const s = await copSatiri(kA.id); const n = await niyet(kA.id);
      const iyi = r.durum < 300 && s && s.silen === "K1C Stok Silen" && s.veri.kullaniciAd === "K1C Stok Silen" && s.veri.kullaniciId === "u-k1c-stoksil"
        && s.veri.silinmeTarihi !== kA.silinmeTarihi && n && n.yayin;
      olc("A2 DELETE urunler (aynı işlemde yayın; kimlik oturumdan)", "silindi; cop 1 satır, silen + kullaniciAd + kullaniciId oturumdan, SAHTE değerler yok", iyi,
        `HTTP ${r.durum} · cop ${s ? 1 : 0} · silen ${s && s.silen} · kullaniciAd ${s && s.veri.kullaniciAd} · kullaniciId ${s && s.veri.kullaniciId} · zaman ${s && s.veri.silinmeTarihi}`); }
    { const once = await copSatiri(kA.id); const r = await copYaz("stoksil", [kA]); const d = durumu(r, kA.id); const sonra = await copSatiri(kA.id);
      olc("A3 aynı istek tekrarı (yanıt kaybı sonrası)", "zaten; tek satır, içerik değişmedi", d.durum === "zaten" && (await copSay(kA.id)) === 1 && once.m === sonra.m && d.kayit && d.kayit.kullaniciAd === "K1C Stok Silen",
        `${d.durum} · cop ${await copSay(kA.id)} · md5 ${once.m === sonra.m ? "aynı" : "DEĞİŞTİ"} · kayit ${JSON.stringify(d.kayit || null)}`); }

    // B. SİLME ÖNCE → NİYET SONRA (sıra kaçtı)
    yaz("── B. Yetkili kullanıcı (cari silme), silme ÖNCE");
    const kB = copNesne("cop-c14-2", "cari", "C14 Cari", { id: "c-c14-1", unvan: "C14 Cari" });
    { const r0 = await istek("carisil", "cariler?id=eq.c-c14-1", null, "DELETE");
      const r = await copYaz("carisil", [kB]); const d = durumu(r, kB.id); const s = await copSatiri(kB.id);
      olc("B1 DELETE cariler sonra cop_yaz", "yayinlandi; cop 1, silen oturumdan", r0.durum < 300 && d.durum === "yayinlandi" && s && s.silen === "K1C Cari Silen" && s.veri.kullaniciAd === "K1C Cari Silen",
        `HTTP ${r0.durum}/${r.durum} · ${d.durum} · silen ${s && s.silen}`); }
    { const r = await copYaz("carisil", [kB]); const d = durumu(r, kB.id);
      olc("B2 tekrar", "zaten; tek satır", d.durum === "zaten" && (await copSay(kB.id)) === 1, `${d.durum} · cop ${await copSay(kB.id)}`); }

    // C. YETKİSİZ
    yaz("── C. Yetkisiz kullanıcılar");
    const kC = copNesne("cop-c14-3", "urun", "C14 Urun 2", { id: "u-c14-2" });
    { const r = await copYaz("depo", [kC]); const d = durumu(r, kC.id);
      olc("C1 depo (stok silme yok)", "ret CP001; niyet yok, cop yok", d.durum === "ret" && d.kod === "CP001" && !(await niyet(kC.id)) && (await copSay(kC.id)) === 0, `${d.durum} ${d.kod || ""} · ${d.sebep || ""}`); }
    { const r = await copYaz("carisil", [kC]); const d = durumu(r, kC.id);
      olc("C2 cari silen, ürün çöpü", "ret CP001", d.durum === "ret" && d.kod === "CP001", `${d.durum} ${d.kod || ""}`); }
    { const r = await copYaz(null, [kC]);
      olc("C3 oturumsuz (anon)", "401 / 42501; hiçbir şey yazılmaz", r.durum === 401 || /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek("depo", "cop", { id: "cop-c14-zorla", tur: "urun", baslik: "Zorla", veri: {} }, "POST", { Prefer: "return=minimal" });
      olc("C4 depo doğrudan POST cop", "42501", /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }

    // D. BAŞKA KULLANICININ ÇÖP KAYDI
    yaz("── D. Başka kullanıcının çöp kaydı değiştirilemez");
    { const once = await copSatiri(kA.id);
      const r = await copYaz("stoksil2", [{ ...kA, baslik: "DEĞİŞTİRİLDİ", veri: { ...kA.veri, ad: "DEĞİŞTİRİLDİ" } }]); const d = durumu(r, kA.id);
      const sonra = await copSatiri(kA.id);
      olc("D1 cop_yaz başkasının yayınlanmış kaydı", "ret CP002; içerik aynı", d.durum === "ret" && d.kod === "CP002" && once.m === sonra.m, `${d.durum} ${d.kod || ""} · md5 ${once.m === sonra.m ? "aynı" : "DEĞİŞTİ"}`); }
    { const once = await copSatiri(kA.id);
      const r = await istek("stoksil2", `cop?id=eq.${kA.id}`, { baslik: "PATCH" }, "PATCH", { Prefer: "return=minimal" }); const sonra = await copSatiri(kA.id);
      olc("D2 PATCH cop başlığı (doğrudan)", "42501; değişmedi", /42501/.test(String(r.kod)) && once.baslik === sonra.baslik, `HTTP ${r.durum} ${r.kod || ""} · başlık ${sonra.baslik}`); }
    const kD = copNesne("cop-c14-4", "urun", "C14 Urun 3", { id: "u-c14-3" });
    { await copYaz("stoksil", [kD]);
      const r = await copYaz("stoksil2", [kD]); const d = durumu(r, kD.id); const n = await niyet(kD.id);
      olc("D3 başkasının bekleyen niyeti (aynı kimlik)", "ret CP002; niyet sahibi değişmedi", d.durum === "ret" && d.kod === "CP002" && n && n.sahip === sub(KUL.stoksil[0]), `${d.durum} ${d.kod || ""} · sahip ${n && n.sahip === sub(KUL.stoksil[0]) ? "aynı" : "DEĞİŞTİ"}`); }
    { const r = await copYaz("stoksil", [{ ...kD, baslik: "Başka içerik" }]); const d = durumu(r, kD.id);
      olc("D4 aynı kullanıcı, aynı kimlik, farklı içerik", "ret CP004", d.durum === "ret" && d.kod === "CP004", `${d.durum} ${d.kod || ""}`); }

    // F. KANITSIZ
    yaz("── F. Kaynak bu oturumda silinmedi");
    { await c.query("delete from urunler where id = 'u-c14-4'");   // bakım bağlantısı: arşivde silen = null (başkası)
      const k = copNesne("cop-c14-5", "urun", "C14 Urun 4", { id: "u-c14-4" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F1 başkasının sildiği kaynak", "ret CP003; niyet yok, cop yok", d.durum === "ret" && d.kod === "CP003" && !(await niyet(k.id)) && (await copSay(k.id)) === 0, `${d.durum} ${d.kod || ""}`); }
    { const k = copNesne("cop-c14-6", "urun", "Hayali", { id: "u-hic-yok" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F2 hiç olmayan kaynak", "ret CP003", d.durum === "ret" && d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }
    { const k = copNesne("cop-c14-7", "tur-yok", "X", { id: "x" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F3 tanınmayan tür", "ret CP000", d.durum === "ret" && d.kod === "CP000", `${d.durum} ${d.kod || ""}`); }

    // G. LİSTE (koli) — niyet önce, lst_yaz iptali aynı işlemde yayınlar
    yaz("── G. Liste kaydı (koli)");
    const kG = copNesne("cop-c14-8", "koli", "K-C14-1", { id: "kk-c14-1", kod: "K-C14-1" });
    { const r1 = await copYaz("stoksil", [kG]); const r2 = await istek("stoksil", "rpc/lst_yaz", { p: { tablo: "koliler", kayitlar: [], iptal: ["kk-c14-1"] } });
      const s = await copSatiri(kG.id);
      olc("G1 niyet → lst_yaz iptal", "bekliyor → iptal ile aynı işlemde cop 1, silen oturumdan", durumu(r1, kG.id).durum === "bekliyor" && r2.durum === 200 && s && s.silen === "K1C Stok Silen",
        `${durumu(r1, kG.id).durum} · HTTP ${r2.durum} · cop ${s ? 1 : 0} · silen ${s && s.silen}`); }
    { const k = copNesne("cop-c14-9", "koli", "K-C14-2", { id: "kk-c14-2" });
      await istek("yon", "rpc/lst_yaz", { p: { tablo: "koliler", kayitlar: [], iptal: ["kk-c14-2"] } });
      const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("G2 başkasının iptal ettiği koli", "ret CP003", d.durum === "ret" && d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }

    // H. HATA DURUMUNDA BÜTÜNLÜK
    yaz("── H. Hata durumunda veri bütünlüğü");
    const kH = copNesne("cop-c14-10", "urun", "C14 Urun 5", { id: "u-c14-5" });
    { await copYaz("stoksil", [kH]);
      await c.query(`create or replace function public.c14_silme_red() returns trigger language plpgsql as $$ begin
        if old.id = 'u-c14-5' then raise exception 'C14 deneme: silme reddi' using errcode = 'KR990'; end if; return old; end $$`);
      await c.query("create trigger c14_silme_red before delete on urunler for each row execute function public.c14_silme_red()");
      const r = await istek("stoksil", "urunler?id=eq.u-c14-5", null, "DELETE");
      await c.query("drop trigger c14_silme_red on urunler"); await c.query("drop function public.c14_silme_red()");
      const var_ = (await tek("select count(*) n from urunler where id = 'u-c14-5'"))[0].n === "1"; const n = await niyet(kH.id);
      olc("H1 silme reddedildi", "ürün duruyor; cop YOK; niyet bekliyor (yayınlanmadı)", r.durum >= 400 && var_ && (await copSay(kH.id)) === 0 && n && !n.yayin,
        `HTTP ${r.durum} ${r.kod || ""} · ürün ${var_ ? "duruyor" : "YOK"} · cop ${await copSay(kH.id)} · niyet ${n ? (n.yayin ? "yayınlandı" : "bekliyor") : "yok"}`); }
    { const r = await copYaz("stoksil", [kH]); const d = durumu(r, kH.id);
      olc("H2 silme reddinden sonra cop_yaz", "bekliyor (başarı denmez)", d.durum === "bekliyor" && (await copSay(kH.id)) === 0, `${d.durum} · cop ${await copSay(kH.id)}`); }
    const kH3 = copNesne("cop-c14-11", "urun", "C14 Urun 6", { id: "u-c14-6" });
    { await copYaz("stoksil", [kH3]); await copHatasi(kH3.id, true);
      const r = await istek("stoksil", "urunler?id=eq.u-c14-6", null, "DELETE");
      const var_ = (await tek("select count(*) n from urunler where id = 'u-c14-6'"))[0].n === "1"; const n = await niyet(kH3.id);
      olc("H3 silme tetiğinde yayın hatası", "CP005; ürün silmesi GERİ ALINIR (ürün duruyor); cop YOK; niyet bekliyor", r.durum >= 400 && r.kod === "CP005" && var_ && (await copSay(kH3.id)) === 0 && n && !n.yayin,
        `HTTP ${r.durum} ${r.kod || ""} · ürün ${var_ ? "duruyor" : "SİLİNDİ"} · cop ${await copSay(kH3.id)} · niyet ${n ? (n.yayin ? "yayınlandı" : "bekliyor") : "yok"} · ${kisa(r.ileti).slice(0, 90)}`);
      const r2 = await copYaz("stoksil", [kH3]); const d = durumu(r2, kH3.id);
      olc("H4 hata sürerken cop_yaz (kaynak duruyor)", "bekliyor (başarı denmez)", d.durum === "bekliyor" && (await copSay(kH3.id)) === 0, `${d.durum} · cop ${await copSay(kH3.id)}`);
      await copHatasi(kH3.id, false);
      const r3 = await istek("stoksil", "urunler?id=eq.u-c14-6", null, "DELETE"); const s = await copSatiri(kH3.id);
      const yok = (await tek("select count(*) n from urunler where id = 'u-c14-6'"))[0].n === "0";
      olc("H5 hata giderilince silme yeniden", "silindi; aynı işlemde tek çöp satırı, silen oturumdan", r3.durum < 300 && yok && (await copSay(kH3.id)) === 1 && s.silen === "K1C Stok Silen",
        `HTTP ${r3.durum} · ürün ${yok ? "silindi" : "duruyor"} · cop ${await copSay(kH3.id)} · silen ${s && s.silen}`); }
    { // Mali görme koruması niyette: fiyat görmeyen silen, kopyada alış fiyatıyla → niyette ret (silme tetiğinde değil).
      const k = copNesne("cop-c14-12", "urun", "C14 Urun 2", { id: "u-c14-2", alisFiyati: 77.5, satisFiyati: 99.25 });
      const r = await copYaz("fiyatsizsil", [k]); const d = durumu(r, k.id);
      olc("H6 fiyat görmeyen silen, kopyada fiyat", "ret KR167 niyette; niyet yok", d.durum === "ret" && d.kod === "KR167" && !(await niyet(k.id)), `${d.durum} ${d.kod || ""}`);
      const k2 = copNesne("cop-c14-13", "urun", "C14 Urun 2", { id: "u-c14-2", gizliAlanlar: ["alis_fiyati", "satis_fiyati"] });
      const r1 = await copYaz("fiyatsizsil", [k2]); const rs = await istek("fiyatsizsil", "urunler?id=eq.u-c14-2", null, "DELETE"); const s = await copSatiri(k2.id);
      const alis = s && (s.veri.veri || {}).alisFiyati;
      olc("H7 fiyatsız kopya → silme", "bekliyor → silindi; cop 1, alış fiyatı sunucudan geri konur (a0 kuralı)", durumu(r1, k2.id).durum === "bekliyor" && rs.durum < 300 && s && Number(alis) === 77.5,
        `${durumu(r1, k2.id).durum} · HTTP ${rs.durum} · cop ${s ? 1 : 0} · alış ${alis}`); }
    { const r = await istek("depo", "rpc/cop_oku", {}); const gor = Array.isArray(r.j) && r.j.some((x) => x.id === kA.id);
      olc("H8 cop_oku (başka kullanıcı)", "yayınlanan kayıt herkese görünür (okuma değişmedi)", r.durum === 200 && gor, `HTTP ${r.durum} · ${gor ? "görünür" : "YOK"}`); }
    { const r = await istek("stoksil", "cop_niyet?select=*", null, "GET");
      olc("H9 cop_niyet doğrudan okuma", "42501 (hak yok)", /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
    // I. ÜRETİM SİLME (rpc/uretim_sil — 078 yolu; niyet önce, istemci copNiyetleriBekle ile bekler)
    yaz("── I. Üretim silme (rpc/uretim_sil)");
    const kI = copNesne("cop-c14-u1", "uretim", "UR C14 1", { id: "ur-c14-1", urunId: "u-c14-1" });
    { const r1 = await copYaz("uretimsil", [kI]); const r2 = await istek("uretimsil", "rpc/uretim_sil", { p: { id: "ur-c14-1", sebep: "C14" } });
      const s = await copSatiri(kI.id); const yok = (await tek("select count(*) n from uretim where id = 'ur-c14-1'"))[0].n === "0";
      olc("I1 yetkili: niyet → uretim_sil", "bekliyor → silindi:true; aynı işlemde cop 1, silen oturumdan", durumu(r1, kI.id).durum === "bekliyor" && r2.durum === 200 && r2.j && r2.j.silindi === true && yok && s && s.silen === "K1C Uretim Silen" && s.veri.kullaniciId === "u-k1c-uretimsil",
        `${durumu(r1, kI.id).durum} · HTTP ${r2.durum} ${JSON.stringify(r2.j && { silindi: r2.j.silindi })} · üretim ${yok ? "silindi" : "duruyor"} · cop ${s ? 1 : 0} · silen ${s && s.silen}`); }
    { const r1 = await copYaz("uretimsil", [kI]); const r2 = await istek("uretimsil", "rpc/uretim_sil", { p: { id: "ur-c14-1" } });
      olc("I2 tekrar (cop_yaz + uretim_sil)", "zaten · zatenYok; tek çöp satırı", durumu(r1, kI.id).durum === "zaten" && r2.j && r2.j.zatenYok === true && (await copSay(kI.id)) === 1,
        `${durumu(r1, kI.id).durum} · ${JSON.stringify(r2.j)} · cop ${await copSay(kI.id)}`); }
    const kI3 = copNesne("cop-c14-u2", "uretim", "UR C14 2", { id: "ur-c14-2" });
    { const r1 = await copYaz("uretimkay", [kI3]); const r2 = await istek("uretimkay", "rpc/uretim_sil", { p: { id: "ur-c14-2" } });
      const var_ = (await tek("select count(*) n from uretim where id = 'ur-c14-2'"))[0].n === "1";
      olc("I3 yetkisiz (üretim kaydetme, silme yok)", "cop_yaz CP001 · uretim_sil 42501; üretim duruyor, cop yok", durumu(r1, kI3.id).kod === "CP001" && /42501/.test(String(r2.kod)) && var_ && (await copSay(kI3.id)) === 0,
        `${durumu(r1, kI3.id).durum} ${durumu(r1, kI3.id).kod || ""} · HTTP ${r2.durum} ${r2.kod || ""} · üretim ${var_ ? "duruyor" : "SİLİNDİ"}`); }
    { await copYaz("uretimsil", [kI3]); await copHatasi(kI3.id, true);
      const r = await istek("uretimsil", "rpc/uretim_sil", { p: { id: "ur-c14-2" } });
      const var_ = (await tek("select count(*) n from uretim where id = 'ur-c14-2'"))[0].n === "1"; const n = await niyet(kI3.id);
      olc("I4 uretim_sil içinde çöp yazma hatası", "CP005; üretim silmesi geri alınır (duruyor); cop yok; niyet bekliyor", r.kod === "CP005" && var_ && (await copSay(kI3.id)) === 0 && n && !n.yayin,
        `HTTP ${r.durum} ${r.kod || ""} · üretim ${var_ ? "duruyor" : "SİLİNDİ"} · cop ${await copSay(kI3.id)} · niyet ${n ? (n.yayin ? "yayınlandı" : "bekliyor") : "yok"}`);
      await copHatasi(kI3.id, false);
      const r2 = await istek("uretimsil", "rpc/uretim_sil", { p: { id: "ur-c14-2" } }); const s = await copSatiri(kI3.id);
      olc("I5 hata giderilince uretim_sil", "silindi:true; cop 1", r2.j && r2.j.silindi === true && s && s.silen === "K1C Uretim Silen", `HTTP ${r2.durum} · ${JSON.stringify(r2.j && { silindi: r2.j.silindi })} · cop ${s ? 1 : 0}`); }

    // J. TANIM (030 tanimSurumlu yolu: GET veri+sürüm, sürüm koşullu PATCH)
    yaz("── J. Tanım silme (rpc/tanimlar_oku + sürüm koşullu PATCH tanimlar — 030 tanimSurumlu / tanimlarIslevleOku yolu)");
    const tanimPatch = async (kim, cikar) => {
      const g = await istek(kim, "rpc/tanimlar_oku", {});
      const satir = Array.isArray(g.j) && g.j.find((x) => x.id === "tekil");
      if (!satir || !satir.veri) return { durum: g.durum, kod: g.kod || "OKUMA", ileti: g.ileti };
      const veri = { ...satir.veri, renkler: (satir.veri.renkler || []).filter((x) => !cikar.includes(x.id)) };
      return istek(kim, `tanimlar?id=eq.tekil&surum=eq.${satir.surum}&select=id,surum`, { veri }, "PATCH", { Prefer: "return=representation" });
    };
    const renkVar = async (id) => (await tek("select public.m14__tanimda(veri, $1) v from tanimlar where id = 'tekil'", [`renkler/${id}`]))[0].v;
    const kJ = (id, ad) => copNesne(`cop-c14-t-${id}`, "tanim", ad, { alan: "renkler", kayit: { id, ad } });
    { const k = kJ("r-c14a", "C14 Renk A"); const r1 = await copYaz("tanimsil", [k]); const r2 = await tanimPatch("tanimsil", ["r-c14a"]); const s = await copSatiri(k.id);
      if (r2.durum >= 400) yaz(`   (J1 PATCH yanıtı: ${r2.kod || ""} ${kisa(r2.ileti)})`);
      olc("J1 niyet → PATCH (öğe çıkar)", "bekliyor → PATCH 200; aynı işlemde cop 1, silen oturumdan", durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && !(await renkVar("r-c14a")) && s && s.silen === "K1C Tanim Silen",
        `${durumu(r1, k.id).durum} · HTTP ${r2.durum} ${r2.kod || ""} · öğe ${(await renkVar("r-c14a")) ? "duruyor" : "çıktı"} · cop ${s ? 1 : 0} · silen ${s && s.silen}`); }
    { const k = kJ("r-c14b", "C14 Renk B"); const r2 = await tanimPatch("tanimsil", ["r-c14b"]); const r1 = await copYaz("tanimsil", [k]); const d = durumu(r1, k.id);
      olc("J2 PATCH önce, niyet sonra (yokluk)", "ret CP003 — tanım silmesi sonradan kanıtlanamaz; cop yok, niyet yok", r2.durum === 200 && d.durum === "ret" && d.kod === "CP003" && (await copSay(k.id)) === 0 && !(await niyet(k.id)),
        `HTTP ${r2.durum} · ${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 80)}`); }
    { const k = kJ("r-c14c", "C14 Renk C"); await copYaz("tanimsil", [k]); await copHatasi(k.id, true);
      const s0 = (await tek("select surum from tanimlar where id = 'tekil'"))[0].surum;
      const r = await tanimPatch("tanimsil", ["r-c14c"]); const s1 = (await tek("select surum from tanimlar where id = 'tekil'"))[0].surum;
      olc("J3 PATCH içinde çöp yazma hatası", "CP005; tanım değişikliği geri alınır (öğe duruyor, sürüm aynı); cop yok", r.kod === "CP005" && (await renkVar("r-c14c")) && s0 === s1 && (await copSay(k.id)) === 0,
        `HTTP ${r.durum} ${r.kod || ""} · öğe ${(await renkVar("r-c14c")) ? "duruyor" : "ÇIKTI"} · sürüm ${s0}→${s1}`);
      await copHatasi(k.id, false);
      const r2 = await tanimPatch("tanimsil", ["r-c14c"]);
      olc("J4 hata giderilince PATCH", "200; cop 1", r2.durum === 200 && (await copSay(k.id)) === 1, `HTTP ${r2.durum} · cop ${await copSay(k.id)}`); }
    { const k = kJ("r-c14d", "C14 Renk D"); const r = await copYaz("depo", [k]); const d = durumu(r, k.id);
      olc("J5 yetkisiz (depo) tanım çöpü", "ret CP001", d.kod === "CP001", `${d.durum} ${d.kod || ""}`); }

    // L. HAREKET / ÇEK
    yaz("── L. Hareket ve çek yolları");
    { const k = copNesne("cop-c14-sh1", "stokHareketi", "C14 stok hareketi", { id: "hrk-stk-yok", miktar: 1 });
      const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("L1 stok hareketi (D1: stk_hareket'te satır yok)", "ret CP003 — yokluk kanıt değil", d.kod === "CP003" && (await copSay(k.id)) === 0, `${d.durum} ${d.kod || ""}`); }
    const kL = (i) => copNesne(`cop-c14-ch${i}`, "cariHareketi", "C14 Cari 2", { id: fisler[i - 1].hareket, tutar: 10 + i });
    { const k = kL(1); const r1 = await copYaz("yon", [k]); const r2 = await istek("yon", "rpc/fis_iptal", { p: { no: fisler[0].fis, sebep: "C14" } });
      const s = await copSatiri(k.id); const h = (await tek("select iptal, iptal_eden is not null e from car_hareket where id = $1", [fisler[0].hareket]))[0];
      olc("L2 cari hareketi: niyet → fis_iptal (Yönetici)", "bekliyor → iptal; aynı işlemde cop 1", durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && h.iptal && s && s.veri.kullaniciId,
        `${durumu(r1, k.id).durum} · HTTP ${r2.durum} ${r2.kod || ""} · hareket iptal ${h.iptal} · cop ${s ? 1 : 0}`); }
    { const r0 = await istek("yon", "rpc/fis_iptal", { p: { no: fisler[1].fis, sebep: "C14" } });
      const k = kL(2); const r = await copYaz("carisil", [k]); const d = durumu(r, k.id);
      olc("L3 başkasının iptal ettiği hareket", "ret CP003 (iptal_eden ≠ oturum)", r0.durum === 200 && d.kod === "CP003" && (await copSay(k.id)) === 0, `HTTP ${r0.durum} · ${d.durum} ${d.kod || ""}`);
      const r2 = await copYaz("yon", [kL(2)]); const d2 = durumu(r2, kL(2).id);
      olc("L4 kendi iptali, sonradan (iz 24 saat içinde)", "yayinlandi", d2.durum === "yayinlandi" && (await copSay(kL(2).id)) === 1, `${d2.durum}`); }
    { const r0 = await istek("yon", "rpc/fis_iptal", { p: { no: fisler[2].fis, sebep: "C14" } });
      await c.query("begin"); await c.query("set local session_replication_role = replica");   // fikstür: iz zamanını geriye al (fiş koruması atlanır)
      await c.query("update car_hareket set iptal_zamani = now() - interval '25 hours' where id = $1", [fisler[2].hareket]); await c.query("commit");
      const k = kL(3); const r = await copYaz("yon", [k]); const d = durumu(r, k.id);
      olc("L5 kendi iptali ama iz eski (25 saat)", "ret CP003", r0.durum === 200 && d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }
    { const k = kL(4); await copYaz("yon", [k]); await copHatasi(k.id, true);
      const r = await istek("yon", "rpc/fis_iptal", { p: { no: fisler[3].fis, sebep: "C14" } });
      const h = (await tek("select iptal from car_hareket where id = $1", [fisler[3].hareket]))[0]; const f = (await tek("select iptal from stk_fis where id = $1", [fisler[3].fis]))[0];
      olc("L6 fis_iptal içinde çöp yazma hatası", "CP005; fiş ve hareket iptali geri alınır", r.kod === "CP005" && !h.iptal && !f.iptal && (await copSay(k.id)) === 0,
        `HTTP ${r.durum} ${r.kod || ""} · fiş iptal ${f.iptal} · hareket iptal ${h.iptal}`);
      await copHatasi(k.id, false); }
    const cekOnceki = (id) => ({ [id]: { id, cekNo: id, tip: "Alınan", tutar: 5, paraBirimi: "TRY", durum: "Portföyde" } });   // 092 çek iptali yükü (kas_cek_kilitle beklenen hâl)
    const kC1 = copNesne("cop-c14-cek1", "cek", "cek-c14-1", { id: "cek-c14-1", tutar: 5 });
    { const r1 = await copYaz("muhsil", [kC1]); const r2 = await istek("muhsil", "rpc/kas_yaz", { p: { cekIptal: ["cek-c14-1"], cekOnceki: cekOnceki("cek-c14-1") } }); const s = await copSatiri(kC1.id);
      olc("L7 çek: niyet → kas_yaz cekIptal", "bekliyor → iptal; aynı işlemde cop 1, silen oturumdan", durumu(r1, kC1.id).durum === "bekliyor" && r2.durum === 200 && s && s.silen === "K1C Muhasebe Silen",
        `${durumu(r1, kC1.id).durum} · HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 60)} · cop ${s ? 1 : 0}`); }
    { const k = copNesne("cop-c14-cek2", "cek", "cek-c14-2", { id: "cek-c14-2" }); await copYaz("muhsil", [k]); await copHatasi(k.id, true);
      const r = await istek("muhsil", "rpc/kas_yaz", { p: { cekIptal: ["cek-c14-2"], cekOnceki: cekOnceki("cek-c14-2") } }); const ck = (await tek("select iptal from kas_cek where id = 'cek-c14-2'"))[0];
      olc("L8 kas_yaz içinde çöp yazma hatası", "CP005; çek iptali geri alınır", r.kod === "CP005" && !ck.iptal && (await copSay(k.id)) === 0, `HTTP ${r.durum} ${r.kod || ""} · çek iptal ${ck.iptal}`);
      await copHatasi(k.id, false);
      const r2 = await copYaz("depo", [k]);
      olc("L9 yetkisiz (depo) çek çöpü", "ret CP001", durumu(r2, k.id).kod === "CP001", `${durumu(r2, k.id).durum} ${durumu(r2, k.id).kod || ""}`); }

    const copSil = (kim, idler) => istek(kim, "rpc/cop_sil", { p: { idler } });
    const silD = (r, id) => durumu(r, id);
    // G. İPTAL SİLME KAPISI (3. tur) — kaynak iptali ve çöp kaydı AYNI yetkiyi ister (fiş iptali altı modülünden birinde silme).
    yaz("── G. İptal silme kapısı ve kasa / banka türleri (kaydetme ile iptal ↔ silme isteyen çöp kaydı)");
    const kG3 = copNesne("cop-c14-cek3", "cek", "cek-c14-3", { id: "cek-c14-3", tutar: 5 });
    { const r1 = await copYaz("muhkay", [kG3]); const r2 = await istek("muhkay", "rpc/kas_yaz", { p: { cekIptal: ["cek-c14-3"], cekOnceki: cekOnceki("cek-c14-3") } });
      const ck = (await tek("select iptal from kas_cek where id = 'cek-c14-3'"))[0];
      olc("G1 muhasebe KAYDETME (silme yok): çek iptali + çöp kaydı", "ikisi de ret: cop_yaz CP001 · kas_yaz cekIptal 42501; çek duruyor, cop yok",
        durumu(r1, kG3.id).kod === "CP001" && /42501/.test(String(r2.kod)) && !ck.iptal && (await copSay(kG3.id)) === 0,
        `cop_yaz ${durumu(r1, kG3.id).durum} ${durumu(r1, kG3.id).kod || ""} · kas_yaz HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 70)} · çek iptal ${ck.iptal}`); }
    { const r1 = await copYaz("fissil", [kG3]); const r2 = await istek("fissil", "rpc/kas_yaz", { p: { cekIptal: ["cek-c14-3"], cekOnceki: cekOnceki("cek-c14-3") } });
      const ck = (await tek("select iptal from kas_cek where id = 'cek-c14-3'"))[0]; const s = await copSatiri(kG3.id);
      olc("G2 yalnız FİŞ modülünde silme: çek iptali + çöp kaydı", "ikisi de geçer: bekliyor → kas_yaz 200, aynı işlemde cop 1 (fiş iptaliyle aynı altı modül)",
        durumu(r1, kG3.id).durum === "bekliyor" && r2.durum === 200 && ck.iptal && s && s.silen === "K1C Fis Silen",
        `cop_yaz ${durumu(r1, kG3.id).durum} · kas_yaz HTTP ${r2.durum} ${r2.kod || ""} · çek iptal ${ck.iptal} · cop ${s ? 1 : 0}`); }
    const kK = (id) => copNesne(`cop-c14-${id}`, "kasa", `C14 ${id}`, { id, ad: `C14 ${id}` });
    { const r1 = await copYaz("muhkay", [kK("kh-c14-1")]); const r2 = await istek("muhkay", "rpc/kas_yaz", { p: { hesapSil: ["kh-c14-1"] } });
      const h = (await tek("select aktif from kas_hesap where id = 'kh-c14-1'"))[0];
      olc("G3 muhasebe KAYDETME: kasa hesabı silme + çöp kaydı", "ikisi de ret: CP001 · 42501; hesap aktif", durumu(r1, kK("kh-c14-1").id).kod === "CP001" && /42501/.test(String(r2.kod)) && h.aktif,
        `cop_yaz ${durumu(r1, kK("kh-c14-1").id).kod || durumu(r1, kK("kh-c14-1").id).durum} · kas_yaz HTTP ${r2.durum} ${r2.kod || ""} · aktif ${h.aktif}`); }
    { const k = kK("kh-c14-1"); const r1 = await copYaz("muhsil", [k]); const r2 = await istek("muhsil", "rpc/kas_yaz", { p: { hesapSil: ["kh-c14-1"] } });
      const h = (await tek("select aktif from kas_hesap where id = 'kh-c14-1'"))[0]; const s = await copSatiri(k.id);
      olc("G4 muhasebe SİLME: kasa hesabı (yeni tür, pasif)", "bekliyor → kas_yaz 200; aynı işlemde cop 1", durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && !h.aktif && s && s.silen === "K1C Muhasebe Silen",
        `cop_yaz ${durumu(r1, k.id).durum} · HTTP ${r2.durum} · aktif ${h.aktif} · cop ${s ? 1 : 0}`); }
    { await istek("muhsil", "rpc/kas_yaz", { p: { hesapSil: ["kh-c14-2"] } });
      const k = kK("kh-c14-2"); const r = await copYaz("muhsil", [k]); const d = durumu(r, k.id);
      olc("G5 kasa hesabı ÖNCE pasif, çöp kaydı SONRA", "ret CP003 (pasife alma izi yok)", d.kod === "CP003" && (await copSay(k.id)) === 0, `${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 70)}`); }
    { const k = copNesne("cop-c14-kx1", "kasaHareketi", "C14 Kasa", { id: "kx-c14-yok", tutar: 5 }); const r = await copYaz("muhsil", [k]); const d = durumu(r, k.id);
      olc("G6 kasa hareketi türü tanınıyor (satır yok)", "ret CP003 (2. turda CP000 — tür eşlemede yoktu)", d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }
    { const r = await istek("fissil", "rpc/fis_iptal", { p: { no: fisler[4].fis, sebep: "C14" } });
      const h = (await tek("select iptal from car_hareket where id = $1", [fisler[4].hareket]))[0];
      olc("G7 fis_iptal yalnız fiş modülünde silme ile (kapı fiş iptalini bozmaz)", "200; fişin cari hareketi iptal", r.durum === 200 && h.iptal, `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 60)} · hareket iptal ${h.iptal}`); }
    { const hid = fisler[0].hareket;   // L2'de iptal edildi; iptal olmayan bir hareket: 5. fişten önceki fişlerin hepsi iptal → yeni fiş
      const YUK = require("../model2/eski-yol-yuk.json"); const y = JSON.parse(JSON.stringify(YUK.odeme)); y.istek = `c14-fis-${process.pid}-6`; delete y.fis.kasaHesapId; delete y.kasa;
      Object.assign(y.fis, { tur: "Satış", onek: "SF", cariId: "c-c14-2", tutar: 16, tarih: "2026-12-19", aciklama: "C14 6", kullanici: "x" });
      Object.assign(y.cari.satirlar[0], { id: "hrk-c14-6", cari_id: "c-c14-2", tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon: "Borç", tutar: 16, aciklama: "C14 6" });
      Object.assign(y.cari.satirlar[0].ek, { islemTipi: "Satış", muhasebeBagId: "mhbag-c14-6", hesapTutar: 16 });
      await istek("yon", "rpc/fis_kes", { p: y });
      const r1 = await istek("carikay", "rpc/car_yaz", { p: { iptal: ["hrk-c14-6"] } });
      const r2 = await istek("stokkay", "rpc/stk_yaz", { p: { iptal: ["hrk-stk-yok"] } });
      const h = (await tek("select iptal from car_hareket where id = 'hrk-c14-6'"))[0];
      // stk_yaz: bu fikstürde iptal edilebilecek stk_hareket satırı YOK (D1'de stok hareketi yalnız fişle yazılır) → stk_yaz iptali ÖLÇÜLMEDİ;
      // yalnız sonucu (0 satır) kayda geçer. Kapı stk_hareket'te de kurulu (R1 envanteri), ama gerçek satır üzerinde denenmedi.
      olc("G8 eski yol iptali kaydetme ile (car_yaz; stk_yaz satırsız → ölçülmedi)", "car_yaz ret; hareket iptal edilmez", r1.durum >= 400 && h && !h.iptal,
        `car_yaz HTTP ${r1.durum} ${r1.kod || ""} ${kisa(r1.ileti).slice(0, 60)} · stk_yaz HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 50)} · hareket ${h ? (h.iptal ? "İPTAL" : "duruyor") : "yok"}`);
      void hid; }

    // V. GERİ YÜKLEME DOĞRULAMASI (3. tur): kaynağın varlığı yetmez — eşleşen içerik + bu oturumun izi.
    yaz("── V. Geri yükleme doğrulaması (cop_sil geri_yukleme)");
    const geriYaz = (kim, id, ad) => istek(kim, "rpc/korumali_yaz", { p_tablo: "urunler", p_satirlar: [{ alanlar: { id, ad, kategori: "Hammadde", birim: "Adet" } }] });
    const kV = (n) => copNesne(`cop-c14-v${n}`, "urun", `C14 Urun ${n}`, { id: `u-c14-${n}`, ad: `C14 Urun ${n}` });
    const silV = [];
    for (const n of [7, 8, 9]) { await copYaz("stoksil", [kV(n)]); const rs = await istek("stoksil", `urunler?id=eq.u-c14-${n}`, null, "DELETE");
      silV.push(`${rs.durum}${rs.kod ? " " + rs.kod : ""}/${(await tek("select count(*) n from urunler where id = $1", [`u-c14-${n}`]))[0].n}`); }
    yaz(`   (V hazırlık: ürün silme HTTP/kalan satır: ${silV.join(", ")})`);
    { const yay = (await Promise.all([7, 8, 9].map((n) => copSay(kV(n).id)))).join(",");
      const rg = await geriYaz("stoksil", "u-c14-7", "BAŞKA AD"); const r = await copSil("stoksil", [kV(7).id]); const d = silD(r, kV(7).id);
      olc("V1 aynı kimlik, FARKLI içerikle geri yazıldı", "ret CS003 (eşleşmiyor); çöp kaydı duruyor", yay === "1,1,1" && rg.durum < 300 && d.kod === "CS003" && (await copSay(kV(7).id)) === 1,
        `yayın ${yay} · geri yazma HTTP ${rg.durum} ${rg.kod || ""} ${kisa(rg.ileti).slice(0, 90)} · ${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 80)}`); }
    { await geriYaz("stoksil", "u-c14-7", "C14 Urun 7"); const r = await copSil("stoksil", [kV(7).id]); const d = silD(r, kV(7).id);
      olc("V2 sonradan düzeltildi (güncelleme, geri yükleme değil)", "ret CS003 (geri yükleme izi yok)", d.kod === "CS003" && /iz/.test(d.sebep || "") && (await copSay(kV(7).id)) === 1, `${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 80)}`); }
    { const rg = await geriYaz("stoksil2", "u-c14-8", "C14 Urun 8"); const r = await copSil("stoksil", [kV(8).id]); const d = silD(r, kV(8).id);
      olc("V3 doğru içerik, geri yüklemeyi BAŞKA oturum yaptı", "ret CS003 (başka oturum)", rg.durum < 300 && d.kod === "CS003" && /başka oturum/.test(d.sebep || ""), `${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 70)}`);
      const r2 = await copSil("stoksil2", [kV(8).id]); const d2 = silD(r2, kV(8).id);
      olc("V4 geri yükleyen oturum (stok kaydetme var)", "silindi/geri_yukleme; iz silindi", d2.durum === "silindi" && d2.neden === "geri_yukleme" && (await copSay(kV(8).id)) === 0
        && Number((await tek("select count(*) n from m14_cop_geri where cop_id = $1", [kV(8).id]))[0].n) === 0, `${d2.durum}/${d2.neden || ""} ${d2.kod || ""}`); }
    { const rg = await geriYaz("depo", "u-c14-9", "C14 Urun 9"); const var_ = (await tek("select count(*) n from urunler where id = 'u-c14-9'"))[0].n === "1";
      const r = await copSil("depo", [kV(9).id]); const d = silD(r, kV(9).id);
      olc("V5 FİYATLI ürünün geri yüklemesi (depo: stok kaydetme var, fiyat görme/düzenleme yok)", "geri yazma sonucu kaydedilir; kaynak yoksa cop_sil CS001, kayıt çöpte", (var_ ? d.durum === "silindi" : d.kod === "CS001") && (var_ || (await copSay(kV(9).id)) === 1),
        `geri yazma HTTP ${rg.durum} ${rg.kod || ""} · ürün ${var_ ? "geldi" : "YOK"} · ${d.durum}/${d.neden || d.kod || ""}`); }
    { const rg = await istek("stoksil", "rpc/lst_yaz", { p: { tablo: "koliler", kayitlar: [{ id: "kk-c14-1", veri: { id: "kk-c14-1", kod: "K-C14-1", durum: "Hazır" } }] } });
      const r = await copSil("stoksil2", [kG.id]); const d = silD(r, kG.id);
      olc("V6 koli geri yazıldı (istemcide çöpten geri yüklenmeyen tür)", "ret CS003 (bu tür geri yüklenmez); kayıt duruyor", rg.durum < 300 && d.kod === "CS003" && (await copSay(kG.id)) === 1, `${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 60)}`); }
    { const g = await istek("tanimsil", "rpc/tanimlar_oku", {}); const satir = Array.isArray(g.j) && g.j.find((x) => x.id === "tekil");
      const veri = { ...satir.veri, renkler: [...(satir.veri.renkler || []), { id: "r-c14a", ad: "C14 Renk A" }] };
      const rp = await istek("tanimsil", `tanimlar?id=eq.tekil&surum=eq.${satir.surum}&select=id,surum`, { veri }, "PATCH", { Prefer: "return=representation" });
      const id = kJ("r-c14a", "C14 Renk A").id; const r0 = await copSil("depo", [id]); const r = await copSil("tanimsil", [id]); const d = silD(r, id);
      olc("V7 tanım öğesi geri eklendi (aynı kimlik + ad)", "geri yükleyen silindi/geri_yukleme; başka kullanıcı (depo) önce CS001/CS003", rp.durum === 200 && ["CS001", "CS003"].includes(silD(r0, id).kod) && d.durum === "silindi" && d.neden === "geri_yukleme",
        `PATCH ${rp.durum} · depo ${silD(r0, id).kod || silD(r0, id).durum} · tanimsil ${d.durum}/${d.neden || d.kod || ""}`); }

    // K. ÇÖP SİLME (rpc/cop_sil) — kimin, hangi koşulda
    yaz("── K. Çöp silme (rpc/cop_sil) ve doğrudan haklar");
    { const r = await copSil("stoksil2", [kA.id]); const d = silD(r, kA.id);
      olc("K1 başka kullanıcı (stok silme yetkili), 0 gün", "ret CS001; satır duruyor", d.kod === "CS001" && (await copSay(kA.id)) === 1, `${d.durum} ${d.kod || ""}`); }
    { const r = await copSil("stoksil", [kA.id]); const d = silD(r, kA.id);
      olc("K2 kaydın sahibi (silen), 0 gün", "ret CS001 (sahibin ek hakkı yok)", d.kod === "CS001" && (await copSay(kA.id)) === 1, `${d.durum} ${d.kod || ""}`); }
    { const r = await copSil("yon", [kA.id]); const d = silD(r, kA.id);
      olc("K3 Yönetici, 0 gün", "ret CS001 (30 gün dolmadı)", d.kod === "CS001" && (await copSay(kA.id)) === 1, `${d.durum} ${d.kod || ""} · ${kisa(d.sebep).slice(0, 70)}`); }
    { const r = await istek("yon", `cop?id=eq.${kA.id}`, null, "DELETE");
      olc("K4 doğrudan DELETE cop (Yönetici)", "42501; satır duruyor", /42501/.test(String(r.kod)) && (await copSay(kA.id)) === 1, `HTTP ${r.durum} ${r.kod || ""}`); }
    await c.query("update cop set olusturma = now() - interval '31 days' where id = $1", [kA.id]);
    { const r = await copSil("stoksil2", [kA.id]); const d = silD(r, kA.id);
      olc("K5 başka kullanıcı, 31 gün", "ret CS001 (yalnız yönetici)", d.kod === "CS001" && (await copSay(kA.id)) === 1, `${d.durum} ${d.kod || ""}`); }
    { const r = await copSil("yon", [kA.id]); const d = silD(r, kA.id); const n = await niyet(kA.id);
      olc("K6 Yönetici, 31 gün", "silindi/kalici; niyet cop_silindi", d.durum === "silindi" && d.neden === "kalici" && (await copSay(kA.id)) === 0 && n && n.cop_silindi,
        `${d.durum}/${d.neden || ""} · cop ${await copSay(kA.id)} · niyet cop_silindi ${n && n.cop_silindi}`);
      const r2 = await copYaz("stoksil", [kA]); const d2 = durumu(r2, kA.id);
      olc("K7 silinmiş çöp kaydının eski cop_yaz tekrarı", "zaten (copSilindi); kayıt yeniden AÇILMAZ", d2.durum === "zaten" && d2.copSilindi === true && (await copSay(kA.id)) === 0, `${d2.durum} · copSilindi ${d2.copSilindi} · cop ${await copSay(kA.id)}`);
      const r3 = await copSil("yon", [kA.id]);
      olc("K8 aynı silmenin tekrarı", "yok", silD(r3, kA.id).durum === "yok", silD(r3, kA.id).durum); }
    await c.query("update cop set olusturma = now() - interval '91 days' where id = $1", [kB.id]);
    { const r = await copSil("depo", [kB.id]); const d = silD(r, kB.id);
      olc("K9 90 günü dolmuş kayıt, herhangi ERP kullanıcısı (depo)", "silindi/sure (saklama süresi)", d.durum === "silindi" && d.neden === "sure" && (await copSay(kB.id)) === 0, `${d.durum}/${d.neden || ""}`); }
    { // K10 (3. tur): kaynağı duran çöp kaydı (V1/V2'deki u-c14-7) — stok kaydetme yetkisi olmayan kullanıcı. (Eski K11 koli geri yüklemesi → V6.)
      const r0 = await copSil("carisil", [kV(7).id]); const d0 = silD(r0, kV(7).id);
      olc("K10 kaynak duruyor, türde kaydetme YOK (cari silen)", "ret CS001", d0.kod === "CS001" && (await copSay(kV(7).id)) === 1, `${d0.durum} ${d0.kod || ""}`); }
    { const r = await copSil("stoksil2", [kD.id]); const d = silD(r, kD.id);
      olc("K12 başkasının BEKLEYEN niyeti", "ret CS002; niyet duruyor", d.kod === "CS002" && !!(await niyet(kD.id)), `${d.durum} ${d.kod || ""}`);
      const r2 = await copSil("stoksil", [kD.id]); const d2 = silD(r2, kD.id);
      olc("K13 kendi bekleyen niyeti (yerel çöpten çıkarma)", "iptal; niyet silindi", d2.durum === "iptal" && !(await niyet(kD.id)), `${d2.durum}`); }
    { const r = await copSil(null, ["x"]);
      olc("K14 oturumsuz (anon) cop_sil", "401 / 42501", r.durum === 401 || /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await tek(`select string_agg(r || ':' || p, ',' order by r, p) s from unnest(array['anon','authenticated']) r,
                            unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p where has_table_privilege(r, 'public.cop', p)`);
      olc("K15 cop yazma / silme / TRUNCATE hakları (anon, authenticated)", "hiçbiri yok", !r[0].s, r[0].s || "yok"); }

    // D. 4. TUR — KAYNAK SİLME KAPSAMI. Her satırda KAYNAK (gerçek silme isteği) ve ÇÖP KAYDI (cop_yaz) birlikte ölçülür; yetkisiz → ikisi de ret,
    // yetkili → ikisi de geçer (aynı işlemde yayın). Satır tablolarının kapısı M14'ün DEĞİL (silme_koruma); M14 önkoşulu onu denetler.
    yaz("── D. Kaynak silme kapsamı (4. tur): satır / liste / görev / tanım");
    const satirVar = async (t, id) => Number((await tek(`select count(*) n from ${t} where id::text = $1`, [id]))[0].n) === 1;
    const lstIptal = async (t, id) => (await tek("select iptal from lst_kayit where tablo = $1 and id = $2", [t, id]))[0].iptal;
    const satirlarD = [["urunler", "u-c14-d1", "urun", "stokkay", "stoksil", { ad: "C14 D Urun" }], ["cariler", "c-c14-d1", "cari", "carikay", "carisil", { unvan: "C14 D Cari" }],
      ["siparisler", "s-c14-d1", "siparis", "sipkay", "sipsil", {}], ["uretim", "ur-c14-d1", "uretim", "uretimkay", "uretimsil", { urunId: "u-c14-1" }]];
    let dn = 0;
    for (const [t, id, tur, kay, sil, ek] of satirlarD) {
      const k = copNesne(`cop-c14-d-${id}`, tur, `C14 D ${tur}`, { id, ...ek });
      const r1 = await copYaz(kay, [k]); const r2 = await istek(kay, `${t}?id=eq.${id}`, null, "DELETE");
      olc(`D${++dn} ${t}: kaydetmeli kullanıcı (${kay}) kaynak + çöp`, "çöp CP001 · DELETE 42501 (silme_koruma, modül silme); kayıt duruyor, cop yok",
        durumu(r1, k.id).kod === "CP001" && /42501/.test(String(r2.kod)) && (await satirVar(t, id)) && (await copSay(k.id)) === 0,
        `cop_yaz ${durumu(r1, k.id).durum} ${durumu(r1, k.id).kod || ""} · DELETE HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 50)} · kayıt ${(await satirVar(t, id)) ? "duruyor" : "SİLİNDİ"}`);
      const r3 = await copYaz(sil, [k]); const r4 = await istek(sil, `${t}?id=eq.${id}`, null, "DELETE"); const sc = await copSatiri(k.id);
      olc(`D${++dn} ${t}: silme yetkili (${sil}) kaynak + çöp`, "bekliyor → DELETE 2xx; kayıt yok; aynı işlemde cop 1",
        durumu(r3, k.id).durum === "bekliyor" && r4.durum < 300 && !(await satirVar(t, id)) && !!sc,
        `cop_yaz ${durumu(r3, k.id).durum} ${durumu(r3, k.id).kod || ""} · DELETE HTTP ${r4.durum} ${r4.kod || ""} ${kisa(r4.ileti).slice(0, 50)} · cop ${sc ? 1 : 0}`);
    }
    const lstSil = (kim, tablo, id) => istek(kim, "rpc/lst_yaz", { p: { tablo, kayitlar: [], iptal: [id] } });
    const listelerD = [["koliler", "kk-c14-d1", "koli", "stokkay", "stoksil", { kod: "K-C14-D1" }], ["teklifler", "tk-c14-d1", "teklif", "sipkay", "sipsil", { teklifNo: "TK-C14-D1" }],
      ["modeller", "md-c14-d1", "model", "uretimkay", "uretimsil", { kod: "MD-C14", ad: "C14 Model" }]];
    for (const [t, id, tur, kay, sil, ek] of listelerD) {
      const k = copNesne(`cop-c14-d-${id}`, tur, `C14 D ${tur}`, { id, ...ek });
      const r1 = await copYaz(kay, [k]); const r2 = await lstSil(kay, t, id);
      olc(`D${++dn} liste ${t}: kaydetmeli (${kay}) iptal + çöp`, "çöp CP001 · lst_yaz iptal 42501 (4. tur kapısı); kayıt iptal DEĞİL",
        durumu(r1, k.id).kod === "CP001" && /42501/.test(String(r2.kod)) && !(await lstIptal(t, id)) && (await copSay(k.id)) === 0,
        `cop_yaz ${durumu(r1, k.id).durum} ${durumu(r1, k.id).kod || ""} · lst_yaz HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 60)} · iptal ${await lstIptal(t, id)}`);
      const r3 = await copYaz(sil, [k]); const r4 = await lstSil(sil, t, id); const sc = await copSatiri(k.id);
      olc(`D${++dn} liste ${t}: silme yetkili (${sil}) iptal + çöp`, "bekliyor → lst_yaz 200, iptal; aynı işlemde cop 1",
        durumu(r3, k.id).durum === "bekliyor" && r4.durum === 200 && (await lstIptal(t, id)) && !!sc,
        `cop_yaz ${durumu(r3, k.id).durum} ${durumu(r3, k.id).kod || ""} · lst_yaz HTTP ${r4.durum} ${r4.kod || ""} ${kisa(r4.ileti).slice(0, 50)} · iptal ${await lstIptal(t, id)} · cop ${sc ? 1 : 0}`);
    }
    // Görev: veren = stoksil (g-c14-1), carisil (g-c14-2). Görevin ATANANI (carisil) ve bütün modüllerde silme yetkili Yönetici-olmayan (tumsil)
    // silemez; içerik taklidi (atayanId'yi kendine yazmak) işe yaramaz — veren sunucudaki satırdan okunur.
    const kGrv = (id, ek = {}) => copNesne(`cop-c14-d-${id}`, "gorev", `C14 ${id}`, { id, baslik: id === "g-c14-1" ? "C14 Gorev 1" : "C14 Gorev 2", ...ek });
    { const k = kGrv("g-c14-1", { atayanId: "u-k1c-carisil" }); const r1 = await copYaz("carisil", [k]); const r2 = await lstSil("carisil", "gorevler", "g-c14-1");
      olc(`D${++dn} görev: ATANAN kişi (carisil), içerikte veren kendisi yazılı (taklit)`, "çöp CP001 · lst_yaz 42501; görev duruyor",
        durumu(r1, k.id).kod === "CP001" && /42501/.test(String(r2.kod)) && !(await lstIptal("gorevler", "g-c14-1")),
        `cop_yaz ${durumu(r1, k.id).kod || durumu(r1, k.id).durum} · lst_yaz HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 60)}`); }
    { const k = kGrv("g-c14-1"); const r1 = await copYaz("tumsil", [k]); const r2 = await lstSil("tumsil", "gorevler", "g-c14-1");
      olc(`D${++dn} görev: yedi modülde SİLME yetkili ama veren değil, Yönetici değil (tumsil)`, "çöp CP001 · lst_yaz 42501 (3. turda ikisi de geçerdi)",
        durumu(r1, k.id).kod === "CP001" && /42501/.test(String(r2.kod)) && !(await lstIptal("gorevler", "g-c14-1")),
        `cop_yaz ${durumu(r1, k.id).kod || durumu(r1, k.id).durum} · lst_yaz HTTP ${r2.durum} ${r2.kod || ""}`); }
    { const k = kGrv("g-c14-1"); const r1 = await copYaz("stoksil", [k]); const r2 = await lstSil("stoksil", "gorevler", "g-c14-1"); const sc = await copSatiri(k.id);
      olc(`D${++dn} görev: VEREN kişi (stoksil)`, "bekliyor → lst_yaz 200, iptal; aynı işlemde cop 1",
        durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && (await lstIptal("gorevler", "g-c14-1")) && !!sc,
        `cop_yaz ${durumu(r1, k.id).durum} · lst_yaz HTTP ${r2.durum} ${r2.kod || ""} · cop ${sc ? 1 : 0}`); }
    { const k = kGrv("g-c14-2"); const r1 = await copYaz("yon", [k]); const r2 = await lstSil("yon", "gorevler", "g-c14-2"); const sc = await copSatiri(k.id);
      olc(`D${++dn} görev: Yönetici (veren başkası)`, "bekliyor → lst_yaz 200; cop 1",
        durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && (await lstIptal("gorevler", "g-c14-2")) && !!sc, `cop_yaz ${durumu(r1, k.id).durum} · lst_yaz HTTP ${r2.durum} · cop ${sc ? 1 : 0}`); }
    // Tanım: alan kuralı (b3a2_tanimlar ÇIKARMA dalı). Kaynak = sürüm koşullu PATCH (030 tanimSurumlu yolu).
    const tanimCikar = async (kim, alan, cikar) => {
      const g = await istek(kim, "rpc/tanimlar_oku", {}); const satir = Array.isArray(g.j) && g.j.find((x) => x.id === "tekil");
      if (!satir || !satir.veri) return { durum: g.durum, kod: g.kod || "OKUMA", ileti: g.ileti };
      const veri = { ...satir.veri, [alan]: (satir.veri[alan] || []).filter((x) => !cikar.includes(x.id)) };
      return istek(kim, `tanimlar?id=eq.tekil&surum=eq.${satir.surum}&select=id,surum`, { veri }, "PATCH", { Prefer: "return=representation" });
    };
    const ogeVar = async (alan, id) => (await tek("select public.m14__tanimda(veri, $1) v from tanimlar where id = 'tekil'", [`${alan}/${id}`]))[0].v;
    const kT = (alan, id, ad) => copNesne(`cop-c14-d-${alan}-${id}`, "tanim", ad, { alan, kayit: { id, ad } });
    { const k = kT("renkler", "r-c14d", "C14 Renk D"); const r1 = await copYaz("stoksil", [k]); const r2 = await tanimCikar("stoksil", "renkler", ["r-c14d"]);
      olc(`D${++dn} tanım renk: yalnız STOK silme (tanımlar silme yok)`, "çöp CP001 (3. turda bekliyor — geniş kural) · PATCH ret (b3a2: tanımlar: silme); renk duruyor",
        durumu(r1, k.id).kod === "CP001" && r2.durum >= 400 && (await ogeVar("renkler", "r-c14d")),
        `cop_yaz ${durumu(r1, k.id).kod || durumu(r1, k.id).durum} · PATCH HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 70)}`); }
    { const k = kT("renkler", "r-c14d", "C14 Renk D"); const r1 = await copYaz("tanimsil", [k]); const r2 = await tanimCikar("tanimsil", "renkler", ["r-c14d"]); const sc = await copSatiri(k.id);
      olc(`D${++dn} tanım renk: tanımlar SİLME`, "bekliyor → PATCH 200; renk çıktı; aynı işlemde cop 1",
        durumu(r1, k.id).durum === "bekliyor" && r2.durum === 200 && !(await ogeVar("renkler", "r-c14d")) && !!sc, `cop_yaz ${durumu(r1, k.id).durum} · PATCH HTTP ${r2.durum} · cop ${sc ? 1 : 0}`); }
    { const k = kT("giderKartlari", "gk-c14-1", "C14 Gider"); const r1 = await copYaz("muhsil", [k]); const r2 = await tanimCikar("muhsil", "giderKartlari", ["gk-c14-1"]);
      olc(`D${++dn} tanım gider kartı: muhasebe SİLME (tanımlar silme yok)`, "çöp CP001 · PATCH ret (b3a2: çıkarma tanımlar: silme ister); kart duruyor",
        durumu(r1, k.id).kod === "CP001" && r2.durum >= 400 && (await ogeVar("giderKartlari", "gk-c14-1")),
        `cop_yaz ${durumu(r1, k.id).kod || durumu(r1, k.id).durum} · PATCH HTTP ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 70)}`); }
    { const k = copNesne("cop-c14-d-kul", "tanim", "Kullanıcı: K1C Depo", { alan: "kullanicilar", kayit: { id: "u-k1c-stoksil2", ad: "K1C Stok Silen 2" } });
      const r1 = await copYaz("tanimsil", [k]); const r2 = await copYaz("tumsil", [k]);
      olc(`D${++dn} tanım kullanıcı: tanımlar silme (tanimsil) ve tüm modüller silme (tumsil)`, "ikisi de CP001 (kullanıcı listesi yalnız Yönetici)",
        durumu(r1, k.id).kod === "CP001" && durumu(r2, k.id).kod === "CP001", `${durumu(r1, k.id).kod || durumu(r1, k.id).durum} / ${durumu(r2, k.id).kod || durumu(r2, k.id).durum}`); }

    // S. STOK HAREKETİ İPTALİ (4. tur — kullanıcı: "Yeni daraltılan stok hareketi iptalini geçerli örnekle ölç; yetkili olumlu kontrolü de olsun").
    // Fikstür: fişli stok hareketi bakım bağlantısıyla (session_replication_role = replica — pilotta D1'de stk_hareket'e hiçbir yoldan
    // yazılamıyor, istemci yolu yok). Üç yapılandırma, her biri bakım bağlantısıyla ayarlanır ve sonda geri konur:
    //   P (pilot: D1 + fiş defteri etkin) · E1 (D0 + fiş defteri etkin) · E2 (D0 + fiş kuralı kapalı — en eski yapı; M14 kapısı tek başına karar verir).
    yaz("── S. Stok hareketi iptali (m14_silme_kapisi stk_hareket) — üç yapılandırma");
    const stkFikstur = async (fis, h) => { await c.query("begin"); await c.query("set local session_replication_role = replica");
      await c.query("insert into stk_fis (id, tur, kaynak) values ($1, 'Manuel', 'Manuel') on conflict do nothing", [fis]);
      await c.query("insert into stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak) values ($1, $2, 'v-c14', 'u-c14-1', 3, 'Manuel') on conflict do nothing", [h, fis]);
      await c.query("commit"); };
    const hIptal = async (h) => (await tek("select iptal, iptal_eden from stk_hareket where id = $1", [h]))[0];
    const ayar0 = (await tek("select (select acik_donem from stk2_ayar where id = 'tekil') d, (select fis_aktif from stk_ayar where id = 'tekil') f, (select min_istemci_surum from stk_ayar where id = 'tekil') m"))[0];
    // Fikstür ayarı tetiksiz (replica): dönem geçiş önkoşulları (stk2_a4_gecis_onkosul) ölçümün konusu değil.
    const ayarla = async (d, f, m) => { await c.query("begin"); await c.query("set local session_replication_role = replica");
      await c.query("update stk2_ayar set acik_donem = $1 where id = 'tekil'", [d]); await c.query("update stk_ayar set fis_aktif = $1, min_istemci_surum = $2 where id = 'tekil'", [f, m]); await c.query("commit"); };
    await stkFikstur("sf-c14-1", "sh-c14-1"); await stkFikstur("sf-c14-2", "sh-c14-2"); await stkFikstur("sf-c14-3", "sh-c14-3");
    yaz(`   (yapılandırma: başlangıç dönem ${ayar0.d} · fiş defteri ${ayar0.f} · min sürüm ${ayar0.m ? "dolu" : "boş"})`);
    { const r1 = await istek("stokkay", "rpc/stk_yaz", { p: { iptal: ["sh-c14-1"] } }); const r2 = await istek("stoksil", "rpc/stk_yaz", { p: { iptal: ["sh-c14-1"] } });
      const r3 = await istek("fissil", "rpc/fis_iptal", { p: { no: "sf-c14-1", sebep: "C14" } }); const h = await hIptal("sh-c14-1");
      olc("S1 P (pilot D1 + fiş defteri): stk_yaz iptali kaydetmeli / silmeli, fis_iptal fiş silmeli", "üçü de M14 kapısından ÖNCE ret (D1'de stk_hareket kapalı / fişsiz yazma kapalı); hareket iptal değil — M14 kapısına bu yapılandırmada istemci yolu ULAŞMAZ",
        r1.durum >= 400 && r2.durum >= 400 && r3.durum >= 400 && !h.iptal && ![r1, r2, r3].some((x) => /Stok hareketi silinemedi/.test(String(x.ileti))),
        `stk_yaz(kay) ${r1.durum} ${r1.kod || ""} ${kisa(r1.ileti).slice(0, 45)} · stk_yaz(sil) ${r2.durum} ${r2.kod || ""} · fis_iptal ${r3.durum} ${r3.kod || ""} ${kisa(r3.ileti).slice(0, 45)} · iptal ${h.iptal}`); }
    await ayarla("D0", ayar0.f, ayar0.m);
    { const r1 = await istek("stokkay", "rpc/stk_yaz", { p: { iptal: ["sh-c14-1"] } }); const r2 = await istek("stokkay", "rpc/fis_iptal", { p: { no: "sf-c14-1", sebep: "C14" } });
      const h0 = await hIptal("sh-c14-1");
      olc("S2 E1 (D0 + fiş defteri): kaydetmeli (stokkay) stk_yaz iptali ve fis_iptal", "stk_yaz fiş kuralıyla ret (KR009 / 42501) · fis_iptal 42501 (silme ister); hareket iptal değil",
        r1.durum >= 400 && /42501/.test(String(r2.kod)) && !h0.iptal, `stk_yaz ${r1.durum} ${r1.kod || ""} ${kisa(r1.ileti).slice(0, 50)} · fis_iptal ${r2.durum} ${r2.kod || ""} · iptal ${h0.iptal}`);
      const k = copNesne("cop-c14-sh-1", "stokHareketi", "C14 stok hareketi", { id: "sh-c14-1", miktar: 3 });
      const r3 = await copYaz("stoksil", [k]); const r4 = await istek("stoksil", "rpc/fis_iptal", { p: { no: "sf-c14-1", sebep: "C14" } }); const h = await hIptal("sh-c14-1"); const sc = await copSatiri(k.id);
      olc("S3 E1 OLUMLU: stok SİLME (stoksil) fiş iptali + çöp kaydı", "bekliyor → fis_iptal 200; hareket iptal (kapı fişi iptal satırı geçirir); aynı işlemde cop 1",
        durumu(r3, k.id).durum === "bekliyor" && r4.durum === 200 && h.iptal && !!sc,
        `cop_yaz ${durumu(r3, k.id).durum} ${durumu(r3, k.id).kod || ""} · fis_iptal ${r4.durum} ${r4.kod || ""} ${kisa(r4.ileti).slice(0, 50)} · iptal ${h.iptal} · cop ${sc ? 1 : 0}`); }
    await ayarla("D0", false, null);
    { const k = copNesne("cop-c14-sh-2", "stokHareketi", "C14 stok hareketi 2", { id: "sh-c14-2", miktar: 3 });
      const r1 = await copYaz("stokkay", [k]); const r2 = await istek("stokkay", "rpc/stk_yaz", { p: { iptal: ["sh-c14-2"] } }); const h0 = await hIptal("sh-c14-2");
      olc("S4 E2 (D0 + fiş kuralı kapalı): KAYDETMELİ (stokkay) stk_yaz iptali + çöp", "çöp CP001 · stk_yaz 42501 — M14 kapısı (\"Stok hareketi silinemedi … silme yetkisi ister\"); hareket iptal değil",
        durumu(r1, k.id).kod === "CP001" && /42501/.test(String(r2.kod)) && /Stok hareketi silinemedi/.test(String(r2.ileti)) && !h0.iptal,
        `cop_yaz ${durumu(r1, k.id).kod || durumu(r1, k.id).durum} · stk_yaz ${r2.durum} ${r2.kod || ""} ${kisa(r2.ileti).slice(0, 70)} · iptal ${h0.iptal}`);
      const r3 = await copYaz("stoksil", [k]); const r4 = await istek("stoksil", "rpc/stk_yaz", { p: { iptal: ["sh-c14-2"] } }); const h = await hIptal("sh-c14-2"); const sc = await copSatiri(k.id);
      olc("S5 E2 OLUMLU: stok SİLME (stoksil) stk_yaz iptali + çöp", "bekliyor → stk_yaz 200, iptal 1; aynı işlemde cop 1, silen oturumdan",
        durumu(r3, k.id).durum === "bekliyor" && r4.durum === 200 && h.iptal && sc && sc.silen === "K1C Stok Silen",
        `cop_yaz ${durumu(r3, k.id).durum} · stk_yaz ${r4.durum} ${r4.kod || ""} ${JSON.stringify(r4.j || "").slice(0, 60)} · iptal ${h.iptal} · cop ${sc ? 1 : 0}`);
      const r5 = await istek("fissil", "rpc/stk_yaz", { p: { iptal: ["sh-c14-3"] } }); const h3 = await hIptal("sh-c14-3");
      olc("S6 E2 OLUMLU: yalnız FİŞ modülünde silme (fissil) stk_yaz iptali", "200, iptal (fiş iptaliyle aynı altı modül)", r5.durum === 200 && h3.iptal, `stk_yaz ${r5.durum} ${r5.kod || ""} · iptal ${h3.iptal}`); }
    await ayarla(ayar0.d, ayar0.f, ayar0.m);

    // R. GERİ ALMA: bekleyen niyet varken DURUR; açık arşiv yoluyla sürer; 965/966'nın M14'süz göreceği HTTP yanıtları; yeniden kurma.
    yaz("── R. Geri alma güvenliği");
    const bekleyen = Number((await tek("select count(*) n from cop_niyet where yayin is null"))[0].n);
    { let hata = null; try { psql(DB, ["-f", M("M14-cop-yazma-geri-al")]); } catch (e) { hata = String(e.stderr || e.message); }
      const env = await envanter(); const b2 = Number((await tek("select count(*) n from cop_niyet where yayin is null"))[0].n);
      olc("R1 bekleyen niyet varken geri alma", `DURUR (55000); hiçbir şey değişmez (${bekleyen} bekleyen niyet)`,
        bekleyen > 0 && hata && /DURDU/.test(hata) && JSON.stringify(env) === JSON.stringify(env0) && b2 === bekleyen, `${hata ? kisa(hata.split("ERROR:")[1] || hata).slice(0, 110) : "DURMADI"} · niyet ${b2}`); }
    psql(DB, ["-c", "select set_config('m14.bekleyen_niyet', 'arsivle', false)", "-f", M("M14-cop-yazma-geri-al")]);
    const env1 = await envanter();
    yaz("── Hak envanteri (geri alma sonrası)"); [...env1.tablo, ...env1.hak, ...env1.islev, ...env1.tetik].forEach((x) => yaz(`   ${x}`));
    { const copAcl = env1.tablo.find((x) => x.startsWith("cop ")) || "";
      const arsiv = Number((await tek("select count(*) n from m14_cop_niyet_arsiv"))[0].n);
      const arsivHak = (await tek("select coalesce(array_to_string(relacl, ','), '(varsayılan)') a from pg_class where relname = 'm14_cop_niyet_arsiv'"))[0].a;
      olc("R2 açık arşiv yoluyla geri alma", "bekleyenler m14_cop_niyet_arsiv'de (istemci hakkı yok); cop: istemci rolüne yazma / silme hakkı GERİ VERİLMEZ; işlev / tetik / cop_niyet / m14_cop_geri yok; yayınlanmış satırlar duruyor",
        arsiv === bekleyen && !/authenticated|anon/.test(arsivHak) && !/authenticated=|anon=/.test(copAcl) && env1.islev.length === 0 && env1.tetik.length === 0 && !env1.tablo.some((x) => x.startsWith("cop_niyet"))
        && (await tek("select to_regclass('public.m14_cop_geri') r"))[0].r === null && (await copSay(kI.id)) === 1,
        `arşiv ${arsiv}/${bekleyen} · arşiv hakkı ${arsivHak} · ${copAcl} · işlev ${env1.islev.length} · tetik ${env1.tetik.length}`); }
    { const r = await lstSil("stokkay", "koliler", "kk-c14-2"); const i = await lstIptal("koliler", "kk-c14-2");
      olc("R2b geri alma sonrası liste kapısı da YOK (bakım sırası kanıtı)", "stok KAYDETMELİ kullanıcı koli iptali 200 (M14 öncesi davranış — bu yüzden geri almadan önce istemci 968 ve silme durur)",
        r.durum === 200 && i, `lst_yaz ${r.durum} ${r.kod || ""} · iptal ${i}`); }
    // R2c (19 Aralık, M15 turu — kullanıcı: "Bakım sırasında diğer istemciler ve doğrudan API erişimi de engellenmeli veya sunucu koruması
    // yerinde kalmalı."): M14'süz aralıkta sunucu tarafı yazma engeli (M14-bakim-yazma-engeli.sql). Ölçüm doğrudan API isteği (istemci kapısı yok).
    const hak = async () => (await tek(`select string_agg(x, ',' order by x) s from (
        select t || ':' || p x from unnest(array['urunler','cariler','siparisler','uretim','tanimlar']) t, unnest(array['DELETE','UPDATE']) p
          where has_table_privilege('authenticated', 'public.' || t, p)
        union all select f from unnest(array['lst_yaz(jsonb)','stk_yaz(jsonb)','car_yaz(jsonb)','kas_yaz(jsonb)','fis_iptal(jsonb)','uretim_sil(jsonb)']) f
          where has_function_privilege('authenticated', 'public.' || f, 'EXECUTE')) q`))[0].s;
    const hak0 = await hak();
    await c.query("insert into lst_kayit (tablo, id, veri) values ('koliler', 'kk-c14-r2c', '{\"id\":\"kk-c14-r2c\",\"kod\":\"K-R2C\",\"durum\":\"Hazır\"}'::jsonb)");
    await c.query("insert into urunler (id, ad) values ('u-c14-r2c', 'C14 R2C')");
    psql(DB, ["-f", M("M14-bakim-yazma-engeli")]); psql(DB, ["-f", M("M14-bakim-yazma-engeli")]);
    const hakE = await hak();   // engel anı: kapsamdaki DELETE / tanımlar UPDATE / altı işlev YOK, kapsam dışı haklar (ör. cariler UPDATE) durur
    const kapsam = /(urunler|cariler|siparisler|uretim):DELETE|tanimlar:UPDATE|(lst|stk|car|kas)_yaz|fis_iptal|uretim_sil/;
    { const r1 = await lstSil("stoksil", "koliler", "kk-c14-r2c"); const i = await lstIptal("koliler", "kk-c14-r2c");
      const r2 = await istek("stoksil", "urunler?id=eq.u-c14-r2c", null, "DELETE"); const u = (await tek("select count(*)::int n from urunler where id = 'u-c14-r2c'"))[0].n;
      const r3 = await istek("tanimsil", "tanimlar?id=eq.tekil", { veri: {} }, "PATCH", { Prefer: "return=minimal" });
      const r4 = await istek("tumsil", "rpc/stk_yaz", { p: { iptal: ["sh-yok"] } });
      olc("R2c M14'süz + BAKIM ENGELİ (iki kez kuruldu): doğrudan API — koli iptali, ürün DELETE, tanım PATCH, stk_yaz",
        "hepsi 42501; koli iptal değil, ürün duruyor (sürüm başlığından bağımsız — yetki veritabanında)",
        [r1, r2, r3, r4].every((x) => x.durum === 403 || /42501/.test(String(x.kod))) && !i && u === 1,
        `lst_yaz ${r1.durum} ${r1.kod || ""} · iptal ${i} · DELETE ${r2.durum} ${r2.kod || ""} · ürün ${u} · tanım PATCH ${r3.durum} ${r3.kod || ""} · stk_yaz ${r4.durum} ${r4.kod || ""}`); }
    { let hata = null; try { psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]); } catch (e) { hata = String(e.stderr || e.message); }
      const h = await hak();
      olc("R2d engeli M14 yokken kaldırma denemesi", "DURUR (55000); haklar engel anındakiyle aynı (kapsamdaki hiçbir hak geri gelmedi)",
        !!hata && /KALDIRILMADI/.test(hata) && h === hakE && !kapsam.test(String(h || "")),
        `${hata ? kisa(hata.split("ERROR:")[1] || hata).slice(0, 90) : "DURMADI"} · haklar ${h} · engel öncesi ${hak0}`); }
    { const r1 = await copYaz("stoksil", [copNesne("cop-c14-r", "urun", "R", { id: "u-c14-2" })]);
      const r2 = await istek("stoksil", "cop", [{ id: "cop-c14-r", tur: "urun", baslik: "R", veri: {}, silen: null }], "POST", { Prefer: "resolution=merge-duplicates,return=minimal" });
      const r3 = await istek("yon", `cop?id=eq.${kI.id}`, null, "DELETE");
      const r4 = await istek("depo", `cop?id=eq.${kI.id}`, { baslik: "DEPO" }, "PATCH", { Prefer: "return=minimal" });
      const r5 = await istek("yon", "rpc/cop_sil", { p: { idler: [kI.id] } });
      olc("R3 M14'süz sunucuda eski istemcinin (≤ 966) gördüğü", "cop_yaz / cop_sil 404 · eski upsert, DELETE, PATCH 42501 (güvenli duruş); çöp satırı duruyor",
        r1.durum === 404 && r5.durum === 404 && [r2, r3, r4].every((x) => x.durum === 403 || /42501/.test(String(x.kod))) && (await copSay(kI.id)) === 1,
        `cop_yaz ${r1.durum} · cop_sil ${r5.durum} · upsert ${r2.durum} ${r2.kod || ""} · DELETE ${r3.durum} ${r3.kod || ""} · PATCH ${r4.durum} ${r4.kod || ""} · cop ${await copSay(kI.id)}`); }
    psql(DB, ["-f", M("M14-cop-yazma")]); psql(DB, ["-f", M("M14-cop-yazma")]);
    const env2 = await envanter();
    olc("R4 yeniden kurma (iki kez)", "envanter ilk kurulumla aynı", JSON.stringify(env2) === JSON.stringify(env0), JSON.stringify(env2) === JSON.stringify(env0) ? "aynı" : "FARKLI");
    psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]);
    { const h = await hak(); const tb = (await tek("select to_regclass('public.m14_bakim_engeli') r"))[0].r;
      const r = await lstSil("stoksil", "koliler", "kk-c14-r2c"); const i = await lstIptal("koliler", "kk-c14-r2c");
      olc("R5 M14 yeniden kurulduktan sonra engel kaldırıldı", "haklar engel öncesiyle aynı; kayıt tablosu yok; yetkili (stok silme) koli iptali 200 + M14 kapısı",
        h === hak0 && tb === null && r.durum === 200 && i, `haklar ${h === hak0 ? "aynı" : `FARKLI ${h} / ${hak0}`} · tablo ${tb} · lst_yaz ${r.durum} ${r.kod || ""} · iptal ${i}`); }
  }
  yaz(`# SONUÇ: ${uygun} UYGUN · ${fark} FARKLI`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  sunucu.kill(); await c.end();
  psql("postgres", ["-c", `drop database if exists ${DB}`]); psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  process.exit(fark ? 1 : 0);
})().catch(async (e) => { console.error(e); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
