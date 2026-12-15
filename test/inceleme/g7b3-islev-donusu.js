// 7-0b-1 K2 — İŞLEV / GÖRÜNÜM / TABLO DÖNÜŞÜ TOHUM TARAMASI (yalnız yerel PG; bayrak YALNIZ bu sınama kopyasında açık).
// Kullanıcı (16 Aralık): "M7-0a + M7-0b1 kurulu şablonda ilgili stok, reçete, planlama ve hakediş takımlarını koş. Değişen tablo haklarının
// bu yolları bozmadığını ve işlev dönüşlerinin gizli fiyat vermediğini ölç."
//
// ŞABLON: M7_SABLON (öntanımlı `m7tam_fiks`) = a4s3 paketli regresyonunun sakladığı kopya: A1 + A2 + A3 + A4 (M4…M4-5b) + M7-0a + M7-0b1,
// `mali_gizlilik.urunler` AÇIK. Şablona dokunulmaz; `create database … template` ile geçici kopya açılır, sonda silinir.
//
// YÖNTEM:
//   1) Kopyadaki BÜTÜN ürün kartlarının fiyat alanlarına değeri bilinen tohum yazılır (alış 1234.56 / 3456.78 / 6789.12 / 2468.13;
//      satış 2345.67 / 4567.89 / 5678.91 / 7891.23 / 3579.24). Ayrıca gerçek istemci biçimli çöp kopyası, arşive düşen çöp kopyası, fiyat
//      cümleli günlük satırı. Tohumlar YALNIZ ürün kartında ve kopyalarında: sipariş / fiş / maaş / maliyet alanlarına konmaz — o alanlar
//      bu taramanın kapsamı DIŞINDA (7b / 7c / 7a açık), yanıtta tohum çıkarsa karttan kopyalanmış demektir.
//   2) Rol başına (Yönetici = denetim, fiyatsız Personel, yalnız alış, yalnız satış, anon) her yol okunur; yanıt METNİNDE tohum aranır:
//      a) uygulama rolünün SELECT hakkı olan her tablo / görünüm (sütun hakkı varsa yalnız izinli sütunlar),
//      b) uygulama rolünün çalıştırabildiği, argümansız / tüm argümanları öntanımlı her işlev,
//      c) ürüne dokunan argümanlı işlevler için elle verilen çağrılar (aşağıda ÇAĞRILAR).
//      Hepsi tek işlemde, `set local role` + `request.jwt.claims` (PostgREST gibi) ve ROLLBACK ile — yazan işlev de iz bırakmaz.
//   3) Yönetici satırı "yol kart fiyatını taşıyor mu" denetimidir: Yönetici tohum görüyor, yetkisiz görmüyorsa yol maskeli KANITLANDI;
//      Yönetici de görmüyorsa yol bu veriyle kart fiyatı taşımıyor ("taşımıyor" — maskeleme ölçülmüş sayılmaz).
//   4) Statik envanter: çalıştırılabilir işlevlerden `urunler` / fiyat alanı / kopya tablolarına değenler, ürün görünümleri, fiyat sütunlu
//      sütun hakları. Dinamik çağrılamayan argümanlı işlevler "dinamik çağrılmadı" diye AYRI listelenir — geçti sayılmaz.
//   5) EŞİTLİK KÂHİNİ (16 Aralık ölçümünde bulundu): fiyatsız kullanıcı gizli fiyatı DOĞRU ve YANLIŞ tahminle "yazmayı" dener; iki yanıt
//      ayırt edilebiliyorsa (biri geçer / öbürü KR167, ya da biri çakışma / öbürü ret) fiyat tahminle doğrulanabilir. Yollar: korumali_yaz
//      (alanlar / beklenen / ek_yama / ek_beklenen), doğrudan UPDATE (PostgREST PATCH karşılığı: tekil sütun, kural listesi, `ek` dizisi),
//      çöp satırı (tekil + liste). Tek bir yolda ayrım = sorun.
// M7_YENIDEN=1: kopyaya M7-0a ve M7-0b1 bu depodaki hâliyle yeniden uygulanır (şablon eski paketle kurulmuşsa "sonra" ölçümü için).
// Çıktı: satır başına JSON + "# özet". rc=2: yetkisiz rolde tohum ya da beklenmeyen sonuç.
const { execSync } = require("child_process");
const SABLON = process.env.M7_SABLON || "m7tam_fiks";
const path = require("path");
const fs = require("fs");
const M2 = path.join(__dirname, "..", "..", "stok-v2", "model2");
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const DB = `g7b3_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).trim();

const ALIS = ["1234.56", "3456.78", "6789.12", "2468.13"];
const SATIS = ["2345.67", "4567.89", "5678.91", "7891.23", "3579.24"];
const bul = (govde, liste) => liste.filter((t) => new RegExp(`(^|[^0-9])${t.replace(".", "\\.")}(0*)([^0-9]|$)`).test(govde));

// Roller: fiyatsız Personel şablondaki bütün Personel yetkilerinin BİRLEŞİMİNİ alır (stok / üretim / hakediş işlevleri ret yerine veri
// dönsün diye) + modül görüntüleme — yalnız `fiyat` yok.
const ROLLER = ["yon", "hic", "alis", "satis", "anon"];
const EPOSTA = { yon: "g7b3yon@atolye.local", hic: "g7b3hic@atolye.local", alis: "g7b3alis@atolye.local", satis: "g7b3satis@atolye.local" };
const yasak = (kim) => kim === "yon" ? [] : kim === "alis" ? SATIS : kim === "satis" ? ALIS : [...ALIS, ...SATIS];

const satirlar = [];
let sorun = 0; let sizinti = 0;
function kaydet(s) { satirlar.push(s); console.log(JSON.stringify(s)); }

function rolIleSor(kim, govde) {
  const c = kim === "anon" ? { role: "anon" } : { role: "authenticated", email: EPOSTA[kim], sub: `g7b3-${kim}` };
  const rol = kim === "anon" ? "anon" : "authenticated";
  const q = `begin; set local role ${rol}; select set_config('request.jwt.claims', ${tirnak(JSON.stringify(c))}, true);
    select set_config('request.jwt.claim.email', ${tirnak(c.email || "")}, true);
    select set_config('request.headers', ${tirnak(JSON.stringify({ "x-atolye-surum": SURUM }))}, true);
    ${govde};
    rollback;`;
  try {
    const cikti = execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] });
    return { ok: true, ham: cikti };
  } catch (e) {
    const hata = (String(e.stderr || e.message).match(/ERROR:\s+(.*)/) || [])[1] || "hata";
    return { ok: false, ham: String(e.stdout || ""), hata: hata.slice(0, 140) };
  }
}

function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  if (process.env.M7_YENIDEN === "1") {
    for (const f of ["M7-0a-yazma-korumasi.sql", "M7-0b1-fiyat-gizliligi.sql"]) execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${path.join(M2, f)}`);
    sql(`select public.mg__haklari_uygula(true)`);
  }
  const bayrak = sql(`select coalesce((select etkin::text from public.mali_gizlilik where tablo='urunler'), 'YOK')`);
  if (bayrak !== "true") throw new Error(`şablonda bayrak açık değil (${bayrak}) — M7 kurulu tam şablon gerekir`);
  // Yetki birleşimi: şablondaki Personel yetkileri (anahtar anahtar true) + modül görüntüleme.
  const birlesim = JSON.parse(sql(`select coalesce(jsonb_object_agg(m, x), '{}')::text from (
      select m, jsonb_object_agg(a, true) x from public.tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') k,
        jsonb_each(case when jsonb_typeof(k -> 'yetkiler') = 'object' then k -> 'yetkiler' else '{}' end) e(m, v),
        jsonb_each(case when jsonb_typeof(v) = 'object' then v else '{}' end) f(a, w)
      where t.id = 'tekil' and m <> 'fiyat' and w = 'true'::jsonb group by m) s`));
  for (const m of ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "ucret", "hakedis"]) birlesim[m] = { ...(birlesim[m] || {}), goruntuleme: true };
  // Şablon Personel'lerinde olmayan, ürün / hakediş okuyan işlevlerin istediği anahtarlar (ilk koşuda bu işlevler ret döndü — veri gelsin).
  birlesim.hakedis.hazirla = true; birlesim.ucret.gor = true; birlesim.uretim.recete_dogrula = true;
  const kul = [
    { id: "g7b3-y", ad: "G7B3 Yönetici", kullaniciAdi: "g7b3yon", eposta: EPOSTA.yon, rol: "Yönetici", yetkiler: {} },
    { id: "g7b3-h", ad: "G7B3 Fiyatsız", kullaniciAdi: "g7b3hic", eposta: EPOSTA.hic, rol: "Personel", yetkiler: birlesim },
    { id: "g7b3-a", ad: "G7B3 Alışçı", kullaniciAdi: "g7b3alis", eposta: EPOSTA.alis, rol: "Personel", yetkiler: { ...birlesim, fiyat: { alisGor: true } } },
    { id: "g7b3-s", ad: "G7B3 Satışçı", kullaniciAdi: "g7b3satis", eposta: EPOSTA.satis, rol: "Personel", yetkiler: { ...birlesim, fiyat: { satisGor: true } } },
  ];
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', coalesce(veri -> 'kullanicilar', '[]') || ${j(kul)}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  // Tohum: bütün kartlar (tablo sahibi bağlantısı JWT'siz → KR167 sunucu yazmasına izin verir).
  const kural = [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 },
    { tip: "Satış", kapsam: "fiyatGrubu", deger: "G2", fiyat: 5678.91 }];
  const ekF = { ekFiyatlar: [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: 6789.12 }, { id: "f2", tip: "Satış", paraBirimi: "TRY", tutar: 7891.23 }],
    fiyatGecmisi: [{ id: "fl1", tip: "Alış", eskiFiyat: 2468.13, yeniFiyat: 1234.56 }, { id: "fl2", tip: "Satış", eskiFiyat: 3579.24, yeniFiyat: 4567.89 }] };
  const n = sql(`with u as (update public.urunler set alis_fiyati = 1234.56, satis_fiyati = 2345.67, fiyat_kurallari = ${j(kural)}::jsonb,
      ek = coalesce(ek, '{}'::jsonb) || ${j(ekF)}::jsonb returning 1) select count(*) from u`);
  // Kopyalar: gerçek istemci biçimli çöp (veri.veri), arşive düşen çöp, fiyat cümleli günlük.
  const urunKopya = (id, ad) => ({ id, ad, alisFiyati: 1234.56, satisFiyati: 2345.67, fiyatKurallari: kural, ekFiyatlar: ekF.ekFiyatlar, fiyatGecmisi: ekF.fiyatGecmisi });
  sql(`insert into public.cop (id, tur, baslik, veri) values ('g7b3-cop', 'urun', 'G7B3 Çöp', ${j({ id: "g7b3-cop", tur: "urun", baslik: "G7B3 Çöp", veri: urunKopya("g7b3-p9", "G7B3 Çöp") })}::jsonb);
    insert into public.cop (id, tur, baslik, veri) values ('g7b3-copa', 'urun', 'G7B3 Arşiv', ${j({ id: "g7b3-copa", tur: "urun", baslik: "G7B3 Arşiv", veri: urunKopya("g7b3-p8", "G7B3 Arşiv") })}::jsonb);
    delete from public.cop where id = 'g7b3-copa';
    insert into public.gunluk (id, kullanici_ad, eylem, kapsam, ayrinti) values ('g7b3-log', 'G7B3', 'Ürün güncellendi — G7B3: alış fiyatı: 1000 → 1234.56 · satış fiyatı: 2000 → 2345.67', 'veri',
      ${j({ degisiklikler: "Ürün güncellendi — G7B3: alış fiyatı: 1000 → 1234.56 · satış fiyatı: 2000 → 2345.67" })}::jsonb)`);
  return Number(n);
}

// ---------- statik envanter ----------
function statik() {
  const f = sql(`select json_agg(json_build_object('ad', p.proname, 'arg', pg_get_function_identity_arguments(p.oid), 'argSayisi', p.pronargs, 'ontanimli', p.pronargdefaults,
      'tanimci', p.prosecdef, 'anon', has_function_privilege('anon', p.oid, 'execute'),
      'fiyatAdi', p.prosrc ~* '(alis_fiyat|satis_fiyat|fiyat_kural|ekFiyat|fiyatGecmis|alisFiyat|satisFiyat)',
      'urunler', p.prosrc ~* '\\murunler\\M', 'kopya', p.prosrc ~* '\\m(cop|silinen_arsiv|gunluk)\\M',
      'butunSatir', p.prosrc ~* '(to_jsonb|row_to_json|jsonb_agg|json_agg)\\s*\\(\\s*[a-z_0-9]+\\s*\\)' or p.prosrc ~* '\\.\\*|select\\s+\\*') order by p.proname)
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
  return JSON.parse(f);
}

// Argümanlı, ürüne / kopyaya dokunan işlevler için elle çağrılar (rol başına; ROLLBACK). Kimlikler kopyadan okunur.
function cagrilar(ilkUrun, bugun) {
  return [
    { ad: "urunler_oku", q: `select public.urunler_oku(null, 5000, 0, null)::text` },
    { ad: "urunler_oku (alış sütunu)", q: `select public.urunler_oku(array['id','alis_fiyati','satis_fiyati','fiyat_kurallari','ek'], 5000, 0, null)::text` },
    { ad: "arsiv_oku cop", q: `select public.arsiv_oku('cop', 1000)::text` },
    { ad: "arsiv_oku urunler", q: `select public.arsiv_oku('urunler', 1000)::text` },
    { ad: "gunluk_oku", q: `select public.gunluk_oku(1000)::text` },
    { ad: "hy_kart_kullanim_nedeni", q: `select public.hy_kart_kullanim_nedeni(${tirnak(ilkUrun)})::text` },
    { ad: "fis_gece_denetimi", q: `select public.fis_gece_denetimi(${tirnak(bugun)})::text` },
    { ad: "stk2_hakedis_adaylari", q: `select coalesce(json_agg(x)::text, '') from public.stk2_hakedis_adaylari(null, '2000-01-01', '2100-01-01') x` },
    { ad: "stk2_iscilik_kayitlari", q: `select coalesce(json_agg(x)::text, '') from public.stk2_iscilik_kayitlari(null, null, true) x` },
    { ad: "stk2_ucret_tanimlari", q: `select coalesce(json_agg(x)::text, '') from public.stk2_ucret_tanimlari(true) x` },
    // Reçete doğrulama: istek kimliği yeni, iz yanlış → doğrulama sonucu (ret ya da öneri) gövdesinde kart fiyatı aranır.
    { ad: "stk2_recete_dogrula", q: `select public.stk2_recete_dogrula(${j({ istek: "g7b3-rd", urun_id: ilkUrun, recete_iz: "uydurma" })})::text` },
    { ad: "stk2_urun_stok_ayar (değişiklik yok)", q: `select coalesce(json_agg(x)::text, '') from (select public.stk2_urun_stok_ayar(${tirnak(ilkUrun)}, null, null, null, null) x) s` },
    { ad: "hy_kart_kullanim_degistir", q: `select public.hy_kart_kullanim_degistir(${tirnak(ilkUrun)}, null, null, null, null)::text` },
  ];
}

function okumaSatiri(grup, ad, kim, r) {
  const tum = bul(r.ham, [...ALIS, ...SATIS]);
  const yas = bul(r.ham, yasak(kim));
  const y = { grup, ad, kim, durum: r.ok ? "dondu" : `ret: ${r.hata}`, tohum: tum.length, sizan: yas };
  if (yas.length) { sizinti += yas.length; sorun++; y.SORUN = "gizli tohum yanıtta"; }
  return y;
}

function main() {
  const urunSayisi = fiksturKur();
  const ilkUrun = sql(`select id from public.urunler order by id limit 1`);
  const bugun = new Date().toISOString().slice(0, 10);
  kaydet({ grup: "F", sablon: SABLON, tohumlananKart: urunSayisi, bayrak: true });

  // ---- statik ----
  const st = statik();
  const ilgili = st.filter((x) => x.urunler || x.fiyatAdi || x.kopya);
  kaydet({ grup: "S", calistirilabilirIslev: st.length, urunlereKopyayaDegen: ilgili.length, fiyatAlaniniAnan: st.filter((x) => x.fiyatAdi).map((x) => x.ad),
    butunSatirTasiyan: ilgili.filter((x) => x.butunSatir).map((x) => x.ad) });
  const sutun = sql(`select coalesce(json_agg(json_build_object('tablo', table_name, 'sutun', column_name, 'rol', grantee)), '[]')::text from information_schema.column_privileges
     where table_schema = 'public' and grantee in ('authenticated', 'anon') and privilege_type = 'SELECT' and table_name = 'urunler'
       and column_name in ('alis_fiyati', 'satis_fiyati', 'fiyat_kurallari', 'ek')`);
  const sut = JSON.parse(sutun);
  if (sut.length) sorun++;
  kaydet({ grup: "S", ad: "urunler fiyat sütunu SELECT hakkı (authenticated/anon)", haklar: sut, beklenen: [], ...(sut.length ? { SORUN: "fiyat sütunu okunabilir" } : {}) });

  // ---- tablo / görünüm ----
  const iliskiler = JSON.parse(sql(`select json_agg(json_build_object('ad', c.relname, 'tur', c.relkind)) from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')`));
  const ozetTG = { yol: 0, yonTohum: [], maskeliKanit: [], tasimiyor: 0 };
  for (const rel of iliskiler) {
    const sonuc = {};
    for (const kim of ROLLER) {
      const rol = kim === "anon" ? "anon" : "authenticated";
      const sut2 = sql(`select coalesce(string_agg(quote_ident(attname), ',' order by attnum), '') from pg_attribute where attrelid = ${tirnak("public." + rel.ad)}::regclass
          and attnum > 0 and not attisdropped and has_column_privilege(${tirnak(rol)}, attrelid, attnum, 'SELECT')`);
      if (!sut2) { sonuc[kim] = null; continue; }
      const r = rolIleSor(kim, `select coalesce(json_agg(t)::text, '') from (select ${sut2} from public.${JSON.stringify(rel.ad)} limit 5000) t`);
      sonuc[kim] = okumaSatiri("T", rel.ad, kim, r);
    }
    const okunan = Object.entries(sonuc).filter(([, v]) => v);
    if (!okunan.length) continue;
    ozetTG.yol++;
    const yon = sonuc.yon;
    const sizan = okunan.filter(([, v]) => v.SORUN);
    if (yon && yon.tohum) { ozetTG.yonTohum.push(rel.ad); if (!sizan.length) ozetTG.maskeliKanit.push(rel.ad); } else ozetTG.tasimiyor++;
    // Yalnız dikkat isteyen satırlar tek tek yazılır: tohum taşıyan (Yönetici dahil) ya da sızan.
    if ((yon && yon.tohum) || sizan.length) for (const [, v] of okunan) kaydet({ ...v, tur: rel.tur });
  }
  kaydet({ grup: "T#", okunanTabloGorunum: ozetTG.yol, yoneticideTohumTasiyan: ozetTG.yonTohum, yetkisizdeMaskeliKanitlanan: ozetTG.maskeliKanit,
    kartFiyatiTasimiyor: ozetTG.tasimiyor });

  // ---- argümansız / öntanımlı işlevler ----
  const ozetI = { cagrilan: 0, yonTohum: [], maskeliKanit: [], ret: 0 };
  for (const f of st.filter((x) => x.argSayisi === x.ontanimli)) {
    if (/^(mali_gizlilik_ayarla)$/.test(f.ad)) continue;
    const sonuc = {};
    for (const kim of ROLLER) {
      if (kim === "anon" && !f.anon) continue;
      sonuc[kim] = okumaSatiri("I0", f.ad, kim, rolIleSor(kim, `select coalesce((select json_agg(x)::text from public.${JSON.stringify(f.ad)}() x), '')`));
    }
    ozetI.cagrilan++;
    const sizan = Object.values(sonuc).filter((v) => v.SORUN);
    if (sonuc.yon && sonuc.yon.tohum) { ozetI.yonTohum.push(f.ad); if (!sizan.length) ozetI.maskeliKanit.push(f.ad); }
    if ((sonuc.yon && sonuc.yon.tohum) || sizan.length) Object.values(sonuc).forEach((v) => kaydet(v));
  }
  kaydet({ grup: "I0#", cagrilanArgumansiz: ozetI.cagrilan, yoneticideTohumTasiyan: ozetI.yonTohum, yetkisizdeMaskeliKanitlanan: ozetI.maskeliKanit });

  // ---- argümanlı, ürüne / kopyaya dokunan işlevler ----
  const cag = cagrilar(ilkUrun, bugun);
  for (const c of cag) for (const kim of ROLLER) {
    if (kim === "anon") continue;   // bu işlevlerin hiçbiri anon'a açık değil (statikte ölçüldü)
    kaydet(okumaSatiri("I1", c.ad, kim, rolIleSor(kim, c.q)));
  }
  const elle = new Set(cag.map((c) => c.ad.split(" ")[0]));
  const cagrilmadi = ilgili.filter((x) => x.argSayisi !== x.ontanimli && !elle.has(x.ad)).map((x) => ({ ad: x.ad, fiyatAdi: x.fiyatAdi, butunSatir: x.butunSatir }));
  kaydet({ grup: "I1#", dinamikCagrilmadi: cagrilmadi, not: "geçti SAYILMAZ — statik: fiyat alanını adıyla anmıyor ise belirtildi; yazma işlevleri O3 (g7b2) kapsamında" });

  // ---- eşitlik kâhini (fiyatsız kullanıcı; her deneme ROLLBACK ile, birbirini etkilemez) ----
  const yanit = (r) => (r.ok ? `dondu: ${r.ham.split("\n").filter((x) => x.trim()).slice(-1)[0] || ""}` : `ret: ${r.hata}`);
  const ky = (satir) => `select coalesce(json_agg(x)::text, '[]') from public.korumali_yaz('urunler', ${j([satir])}::jsonb) x`;
  const ekGercek = JSON.parse(sql(`select coalesce(ek -> 'ekFiyatlar', 'null')::text from public.urunler where id = ${tirnak(ilkUrun)}`));
  const kurGercek = JSON.parse(sql(`select coalesce(fiyat_kurallari, 'null')::text from public.urunler where id = ${tirnak(ilkUrun)}`));
  const alisKural = (f) => [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: f }];
  const alisEk = (f) => [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: f }];
  const kurSatis = kurGercek.filter((x) => (x.tip || "Satış") !== "Alış");
  const ekSatis = (ekGercek || []).filter((x) => (x.tip || "Satış") !== "Alış");
  const id = tirnak(ilkUrun);
  const copId = "g7b3-cop";
  const copVeri = (alis, kural) => j({ id: copId, tur: "urun", baslik: "G7B3 Çöp", veri: { id: "g7b3-p9", ad: "G7B3 Çöp",
    ...(alis != null ? { alisFiyati: alis } : {}), ...(kural ? { fiyatKurallari: kural } : {}) } });
  const denemeler = [
    { ad: "korumali_yaz alanlar.alis_fiyati (beklenensiz)", q: (g) => ky({ alanlar: { id: ilkUrun, alis_fiyati: g } }) },
    { ad: "korumali_yaz değiştir + beklenen alış", q: (g) => ky({ alanlar: { id: ilkUrun, alis_fiyati: 99.99 }, degisen: ["alis_fiyati"], beklenen: { alis_fiyati: g } }) },
    { ad: "korumali_yaz yalnız beklenen alış (ad değişir)", q: (g) => ky({ alanlar: { id: ilkUrun, ad: "G7B3 Kâhin" }, degisen: ["ad"], beklenen: { alis_fiyati: g } }) },
    { ad: "korumali_yaz alanlar.fiyat_kurallari gizli öğe", q: (g) => ky({ alanlar: { id: ilkUrun, fiyat_kurallari: [...alisKural(g), ...kurSatis] } }) },
    { ad: "korumali_yaz ek_yama.ekFiyatlar gizli öğe", q: (g) => ky({ alanlar: { id: ilkUrun }, ek_yama: { ekFiyatlar: [...alisEk(g), ...ekSatis] } }) },
    { ad: "korumali_yaz ek_beklenen.ekFiyatlar", q: (g) => ky({ alanlar: { id: ilkUrun }, ek_yama: { ekFiyatlar: ekSatis }, ek_beklenen: { ekFiyatlar: [...alisEk(g), ...ekSatis] } }) },
    { ad: "doğrudan UPDATE alis_fiyati", q: (g) => `update public.urunler set alis_fiyati = ${g} where id = ${id} returning id` },
    { ad: "doğrudan UPDATE fiyat_kurallari gizli öğe", q: (g) => `update public.urunler set fiyat_kurallari = ${j([...alisKural(g), ...kurSatis])}::jsonb where id = ${id} returning id` },
    { ad: "doğrudan UPDATE ek.ekFiyatlar gizli öğe", q: (g) => `update public.urunler set ek = ${j({ ekFiyatlar: [...alisEk(g), ...ekSatis] })}::jsonb where id = ${id} returning id` },
    { ad: "çöp UPDATE alisFiyati", q: (g) => `update public.cop set veri = ${copVeri(g)}::jsonb where id = '${copId}' returning id` },
    { ad: "çöp UPDATE fiyatKurallari gizli öğe", q: (g) => `update public.cop set veri = ${copVeri(null, alisKural(g))}::jsonb where id = '${copId}' returning id` },
  ];
  // Doğru tahminler tohumla aynıdır (çöp kopyası da aynı tohumu taşır): alış 1234.56 / kural 3456.78 / ek 6789.12.
  const DOGRU = { alis: 1234.56, kural: 3456.78, ek: 6789.12 };
  for (const d of denemeler) {
    const dg = /kural|Kural/.test(d.ad) ? DOGRU.kural : /ek/.test(d.ad) && !/beklenen alış/.test(d.ad) ? DOGRU.ek : DOGRU.alis;
    const a = yanit(rolIleSor("hic", d.q(dg))); const b = yanit(rolIleSor("hic", d.q(1111.11)));
    const ayirt = a !== b;
    if (ayirt) sorun++;
    kaydet({ grup: "K", ad: d.ad, dogruTahmin: a, yanlisTahmin: b, ayirtEdilebilir: ayirt, ...(ayirt ? { SORUN: "eşitlik kâhini" } : {}) });
  }

  console.log(`# özet: sorun=${sorun} sızıntı=${sizinti} (yetkisiz rollerde görülen tohum) · şablon=${SABLON}`);
  return sorun ? 2 : 0;
}

let rc = 1;
try { rc = main(); } catch (e) { console.error("HATA:", e.stack || e.message); rc = 1; }
finally { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (e) { /* */ } }
process.exit(rc);
