#!/usr/bin/env node
// K15 — GÜN SONU E-POSTASI ALICININ YETKİSİYLE (7b-1, 938 turu; YALNIZ YEREL). Plan: wplan stok-v2/tasarim/240 §27.
// Kullanıcı (17 Aralık): "Gün sonunu alıcının yetkisiyle süz; service_role kullanılması kullanıcıya maskesiz çıktı verme gerekçesi
// olmasın." 937'de bu yalnız birim testinde (sahte veritabanı) ölçülmüştü. Burada ÜRETİLEN `supabase-gun-sonu-fonksiyonu.ts` gerçekten
// çalıştırılır (TypeScript → JavaScript, birim testindeki gibi); Supabase istemcisi ise GERÇEK PostgreSQL'e gider: her okuma
// `service_role` rolüyle (Edge Function'ın anahtarıyla aynı hak), cari bayrağı AÇIK `den210y_m7f` kopyasında. SMTP taklit edilir; giden
// her e-postanın konusu, metni, HTML'i ve eki alıcı grubunun görme iznine göre gizli tohum için taranır; görmesi gerekenin görünmesi de
// ölçülür (maske fazla kapatmasın). Gece denetimi bölümü (`fis_gece_denetimi`, service_role → süzülmemiş) de tohumlanır:
// başlık / satır tutarı farkı ve iptal sebebi (serbest metin).
// Özet "Satış / Alış" satırı bu fikstürde tohumlanmadı (tüm gruplarda "—") — K15'te ÖLÇÜLMEDİ; birim testinde.
// Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban; canlıya hizalı sayılmaz. urunler bayrağı (M7-0b1) bu şablonda yok —
// ürün fiyatı maskesi burada ÖLÇÜLMEDİ.
// Kullanım: cd test && node inceleme/k15-gun-sonu-alici.js
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const ts = require("typescript");

const SABLON = process.env.K15_SABLON || "den210y_m7f";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const DB = `k15_${process.pid}`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
// Edge Function'ın hakkı: service_role (JWT iddiası da service_role — gorebilir() vb. aynı yolu görür).
const servis = (q) => sql(`begin; set local role service_role; set local request.jwt.claims = '{"role":"service_role"}'; ${q}; commit;`)
  .split("\n").filter((x) => x !== "" && !/^(BEGIN|SET|COMMIT)$/.test(x)).join("\n");

const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(new Date()).map((x) => [x.type, x.value]));
const BUGUN = `${p.year}-${p.month}-${p.day}`;

const fiyat = (c, a, s) => ({ ...(c ? { cariGor: true } : {}), ...(a ? { alisGor: true } : {}), ...(s ? { satisGor: true } : {}) });
const yetki = (f) => ({ cari: { goruntuleme: true }, muhasebe: { goruntuleme: true }, ...(f ? { fiyat: f } : {}) });
const K = {
  yon: { id: "k15-yon", ad: "K15 Yönetici", kullaniciAdi: "k15yon", eposta: "k15yon@atolye.local", rol: "Yönetici", yetkiler: yetki() },
  cg: { id: "k15-cg", ad: "K15 Görüntüleyen", kullaniciAdi: "k15cg", eposta: "k15cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki() },
  c: { id: "k15-c", ad: "K15 Cari", kullaniciAdi: "k15c", eposta: "k15c@atolye.local", rol: "Kullanıcı", yetkiler: yetki(fiyat(1, 0, 0)) },
  ca: { id: "k15-ca", ad: "K15 Cari Alış", kullaniciAdi: "k15ca", eposta: "k15ca@atolye.local", rol: "Kullanıcı", yetkiler: yetki(fiyat(1, 1, 0)) },
  cas: { id: "k15-cas", ad: "K15 Hepsi", kullaniciAdi: "k15cas", eposta: "k15cas@atolye.local", rol: "Kullanıcı", yetkiler: yetki(fiyat(1, 1, 1)) },
};
const DIS = "k15dis@atolye.local";   // kullanıcı listesinde olmayan alıcı → mali görmesi yok (937 seçimi)
const GOR = { yon: "cas", cg: "", c: "c", ca: "ca", cas: "cas", dis: "" };
const ALICI = { ...Object.fromEntries(Object.entries(K).map(([k, v]) => [v.eposta, k])), [DIS]: "dis" };

// Tohumlar (bugün tarihli). izin: görmek için gereken (c / a / s); "cas": üç izin (gece denetimi eşiği).
const T = {
  sf: { tutar: 7070.07, izin: "cs" },          // satış fişi satırı
  sfBaslik: { tutar: 7171.17, izin: "cas" },   // aynı fişin BAŞLIK tutarı (satırla farklı → gece denetimi tutarFarki)
  af: { tutar: 7272.27, izin: "ca" },          // alış fişi satırı
  th: { tutar: 7373.37, izin: "c" },           // tahsilat (para fişi) satırı + kasa hareketi
  fs: { tutar: 7474.74, izin: "c" },           // fişsiz cari satırı (gece denetimi fissizCari örneği)
  k3: { tutar: 7575.57, izin: "c" },           // fişsiz kasa hareketi
};
const METIN = { fsNot: { m: "K15-NOT-FISSIZ", izin: "c" }, sebep: { m: "K15-SEBEP-GIZLI", izin: "cas" } };
// Müşteri bakiyesi sf + fs − th: hepsini gören (c ∧ s) görür; kısmi görünürlükte bakiye gizli (S-2).
const BAKIYE_M = Math.round((T.sf.tutar + T.fs.tutar - T.th.tutar) * 100) / 100;
const trS = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bicim = (x) => [...new Set([trS(x), String(x), trS(x).replace(/\./g, "")])];
const izinli = (gor, izin) => [...izin].every((h) => gor.includes(h));

let gecen = 0; let kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  const firma = { unvan: "K15 Atölye", eposta: { sunucu: "smtp.k15.invalid", kullanici: "gonderen@atolye.local", port: 465 },
    gunSonu: { otomatik: true, saat: "00:00", defter: "Tümü", alicilar: [...Object.values(K).map((k) => k.eposta), DIS].join(", ") } };
  sql(`update public.tanimlar set veri = veri || jsonb_build_object('kullanicilar', ${j(Object.values(K))}::jsonb, 'girisAktifMi', true,
       'firmaBilgileri', coalesce(veri -> 'firmaBilgileri', '{}'::jsonb) || ${j(firma)}::jsonb) where id = 'tekil'`);
  const z = `'${BUGUN}T09:00:00+03:00'`;
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k15-m', 'K15 Müşteri', 'Müşteri', '{}'), ('k15-t', 'K15 Tedarikçi', 'Tedarikçi', '{}');
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, para_birimi, olusturma) values
      ('k15-SF1', 'Satış', 'Cari', ${z}, 'k15-m', 'stok', 'SF', ${T.sfBaslik.tutar}, 'TRY', ${z}),
      ('k15-AF1', 'Alış', 'Cari', ${z}, 'k15-t', 'stok', 'AF', ${T.af.tutar}, 'TRY', ${z}),
      ('k15-TH1', 'Tahsilat', 'Cari', ${z}, 'k15-m', 'para', 'TH', ${T.th.tutar}, 'TRY', ${z});
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, para_birimi, olusturma, iptal, iptal_zamani, iptal_eden, iptal_sebebi) values
      ('k15-IP1', 'Tahsilat', 'Cari', ${z}, 'k15-m', 'para', 'TH', 1.11, 'TRY', ${z}, true, now(), 'k15yon@atolye.local', ${tirnak(METIN.sebep.m)});
    insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, fis_no, fis_id) values
      ('k15-h-sf', 'k15-m', '${BUGUN}', ${z}, 'Borç', ${T.sf.tutar}, 'TRY', 'Genel', null, '{}', 'k15-SF1', 'k15-SF1'),
      ('k15-h-af', 'k15-t', '${BUGUN}', ${z}, 'Alacak', ${T.af.tutar}, 'TRY', 'Genel', null, '{}', 'k15-AF1', 'k15-AF1'),
      ('k15-h-th', 'k15-m', '${BUGUN}', ${z}, 'Alacak', ${T.th.tutar}, 'TRY', 'Genel', null, '{"islemTipi": "Tahsilat"}', 'k15-TH1', 'k15-TH1'),
      ('k15-h-fs', 'k15-m', '${BUGUN}', ${z}, 'Borç', ${T.fs.tutar}, 'TRY', 'Genel', ${tirnak(METIN.fsNot.m)}, '{}', null, null);
    insert into public.kas_hesap (id, tur, veri) values ('k15-kasa', 'kasa', '{"ad": "K15 Kasa", "paraBirimi": "TRY"}');
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values
      ('k15-k1', 'k15-kasa', ${j({ id: "k15-k1", tarih: BUGUN, yon: "Giriş", tutar: T.th.tutar, paraBirimi: "TRY", fisNo: "k15-TH1", cariId: "k15-m", defter: "Genel" })}::jsonb, 'k15-TH1'),
      ('k15-k3', 'k15-kasa', ${j({ id: "k15-k3", tarih: BUGUN, yon: "Giriş", tutar: T.k3.tutar, paraBirimi: "TRY", fisNo: null, defter: "Genel" })}::jsonb, null);
    set session_replication_role = origin;
    select public.mali_gizlilik_ayarla('cari', true);`);
  // Gönderim kaydı tablosu şablonda yok (gun-sonu.sql ayrı kurulur): yalnız tablo kısmı (zamanlayıcı / pg_cron kurulmaz).
  sql(`create table if not exists public.gun_sonu_gonderim (gun date primary key, durum text not null default '', zaman timestamptz not null default now());
    alter table public.gun_sonu_gonderim enable row level security; grant all on public.gun_sonu_gonderim to service_role;`);
  // YEREL TABAN FARKI: Supabase her public tabloda service_role'e varsayılan hak verir; depodan üretilen tabanda eski tabloların
  // bir kısmında bu hak yok (tanimlar, cariler, urunler, uretim, uretim_atamalari, mali_gizlilik). Yalnız bu kopyada SELECT verilir.
  sql(`grant select on public.tanimlar, public.cariler, public.urunler, public.uretim, public.uretim_atamalari, public.mali_gizlilik to service_role;`);
}

// Gerçek veritabanına giden Supabase istemcisi (yalnız işlevin kullandığı yüzey: from/select/eq/range/maybeSingle/insert/update, rpc).
function istemci() {
  const from = (tablo) => {
    const d = { sutun: "*", suzgec: [], islem: "select", deger: null };
    const nerede = () => (d.suzgec.length ? ` where ${d.suzgec.map(([a, v]) => `x.${a} = ${tirnak(v)}`).join(" and ")}` : "");
    const oku = (ofset, sinir) => {
      try {
        const r = servis(`select coalesce(jsonb_agg(to_jsonb(y) order by to_jsonb(y)::text), '[]'::jsonb) from (select ${d.sutun === "*" ? "x.*" : d.sutun.split(",").map((c) => `x.${c.trim()}`).join(", ")}
           from public.${tablo} x${nerede()} order by to_jsonb(x)::text offset ${ofset} limit ${sinir}) y`);
        return { data: JSON.parse(r || "[]"), error: null };
      } catch (e) {
        const m = String(e.stderr || e.message).split("\n").find((x) => /ERROR/.test(x)) || "hata";
        // PostgREST'in döndürdüğü SQLSTATE (işlev "tablo yok"u ötekilerden ayırır, 938).
        return { data: null, error: { code: /permission denied/.test(m) ? "42501" : /does not exist/.test(m) ? "42P01" : "XX000", message: m } };
      }
    };
    const yaz = () => {
      try {
        if (d.islem === "insert") { const c = Object.keys(d.deger).join(", "); servis(`insert into public.${tablo} (${c}) select ${c} from jsonb_populate_record(null::public.${tablo}, ${j(d.deger)}::jsonb)`); }
        else servis(`update public.${tablo} x set ${Object.keys(d.deger).map((a) => `${a} = ${tirnak(d.deger[a])}`).join(", ")}${nerede()}`);
        return { error: null };
      } catch (e) { const m = String(e.stderr || e.message); return { error: { code: /duplicate key/.test(m) ? "23505" : "XX000", message: m.split("\n")[0] } }; }
    };
    const q = {
      select: (s) => { d.sutun = s || "*"; return q; },
      eq: (a, v) => { d.suzgec.push([a, v]); if (d.islem === "update") return Promise.resolve(yaz()); return q; },
      range: (b, e) => Promise.resolve(oku(b, e - b + 1)),
      maybeSingle: () => { const r = oku(0, 1); return Promise.resolve({ data: r.data ? r.data[0] || null : null, error: r.error }); },
      insert: (r) => { d.islem = "insert"; d.deger = r; return Promise.resolve(yaz()); },
      update: (r) => { d.islem = "update"; d.deger = r; return q; },
      then: (coz, red) => Promise.resolve(oku(0, 100000)).then(coz, red),
    };
    return q;
  };
  const rpc = async (ad, arg) => {
    try { return { data: JSON.parse(servis(`select public.${ad}(${Object.entries(arg || {}).map(([a, v]) => `${a} => ${v == null ? "null" : tirnak(v)}`).join(", ")})`) || "null"), error: null }; }
    catch (e) { return { data: null, error: { message: "rpc hata" } }; }
  };
  return { from, rpc, auth: { getUser: async () => ({ data: null, error: { message: "yok" } }) } };
}

async function calistir() {
  const gonderilen = [];
  let isleyici = null;
  const kaynak = fs.readFileSync(path.join(__dirname, "..", "..", "supabase-gun-sonu-fonksiyonu.ts"), "utf8").replace(/^import .*$/gm, "");
  const js = ts.transpileModule(kaynak, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const Deno = { env: { get: (a) => ({ SUPABASE_URL: "https://yerel.invalid", SUPABASE_SERVICE_ROLE_KEY: "s", SUPABASE_ANON_KEY: "a", SMTP_SIFRE: "p", GUN_SONU_ANAHTAR: "zaman" })[a] },
    serve: (f) => { isleyici = f; } };
  class SMTPClient { async send(m) { gonderilen.push(m); } async close() {} }
  new Function("Deno", "createClient", "SMTPClient", js)(Deno, () => istemci(), SMTPClient);
  const y = await (await isleyici(new Request("https://yerel.invalid/functions/v1/gun-sonu", { method: "POST", headers: { "x-gun-sonu-anahtar": "zaman" }, body: "{}" }))).json();
  return { y, gonderilen };
}

(async () => {
  console.log(`# K15 — gün sonu e-postası alıcının yetkisiyle; üretilen sunucu işlevi, service_role ile GERÇEK PostgreSQL (şablon ${SABLON}, cari bayrağı açık yalnız bu kopyada); gün ${BUGUN}`);
  try {
    kur();
    // service_role gerçekten süzülmemiş okur mu (ölçümün anlamı: maske işlevin içinde olmalı, veritabanı yapmıyor)
    k_("service_role cari satırını süzülmemiş okur (tutar dolu)", servis(`select tutar::text from public.cari_hareketleri where id = 'k15-h-sf'`), String(T.sf.tutar));
    const den = JSON.parse(servis(`select public.fis_gece_denetimi(p_gun => null)`));
    k_("service_role gece denetimi süzülmemiş (tutarFarki başlık tutarı, iptal sebebi)", [((den.tutarFarki || [])[0] || {}).baslik, (((den.gun || {}).iptal || [])[0] || {}).sebep], [T.sfBaslik.tutar, METIN.sebep.m]);
    const { y, gonderilen } = await calistir();
    console.log(`     işlev yanıtı: ${JSON.stringify({ tamam: y.tamam, mesaj: y.mesaj })}`);
    k_("işlev gönderdi", y.tamam, true);
    // Gruplar: her alıcı TEK e-postada; aynı görmedekiler birlikte.
    const kimde = {};
    gonderilen.forEach((m, i) => (m.to || []).forEach((a) => { (kimde[a] = kimde[a] || []).push(i); }));
    k_("her alıcı tam bir e-postada", Object.keys(ALICI).map((a) => (kimde[a] || []).length), Object.keys(ALICI).map(() => 1));
    const grup = gonderilen.map((m) => [...new Set((m.to || []).map((a) => GOR[ALICI[a]]))]);
    k_("bir e-postadaki alıcıların görmesi aynı", grup.every((g) => g.length === 1), true);
    k_("grup sayısı (cas · boş · c · ca)", gonderilen.length, 4);
    for (const m of gonderilen) {
      const gor = GOR[ALICI[(m.to || [])[0]]];
      const ad = `grup '${gor || "∅"}' (${(m.to || []).map((a) => ALICI[a]).join(", ")})`;
      const ek = (m.attachments || []).map((x) => (x.encoding === "base64" ? Buffer.from(String(x.content || ""), "base64").toString("utf8") : String(x.content || ""))).join("\n");
      const govde = [m.subject, m.content, m.html, ek].map((x) => String(x || "")).join("\n");
      const yasak = [];
      Object.values(T).forEach((t) => { if (!izinli(gor, t.izin)) yasak.push(...bicim(t.tutar)); });
      Object.values(METIN).forEach((t) => { if (!izinli(gor, t.izin)) yasak.push(t.m); });
      if (!izinli(gor, "cs")) yasak.push(...bicim(BAKIYE_M));
      const gorunur = new Set(Object.values(T).filter((t) => izinli(gor, t.izin)).flatMap((t) => bicim(t.tutar)));
      const sizan = [...new Set(yasak)].filter((t) => !gorunur.has(t) && govde.includes(t));
      k_(`${ad}: gizli tohum yok (konu, metin, HTML, ek)`, sizan, []);
      k_(`${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(govde), false);
      const gerekli = Object.values(T).filter((t) => izinli(gor, t.izin) && t !== T.sfBaslik && t !== T.fs).map((t) => trS(t.tutar));
      k_(`${ad}: görmesi gereken tutarlar görünür`, gerekli.filter((t) => !govde.includes(t)), []);
      k_(`${ad}: gece denetimi bölümü var, sorun gizlenmedi`, /Fiş defteri denetimi/.test(govde) && /Başlık tutarı satırlardan farklı \(1\)/.test(govde), true);
      if (gor !== "cas") k_(`${ad}: tutar farkı tutarsız yazılır`, /başlık ve satır tutarı farklı \(tutar gizli\)/.test(govde), true);
      console.log(`     metin: ${JSON.stringify(String(m.content || "").split("\n").filter((x) => /^(Satış|Alış|Fiş defteri)/.test(x)))}`);
    }
    // Gönderim kaydı (service_role yazdı)
    k_("gönderim kaydı yazıldı", /^gönderildi/.test(servis(`select durum from public.gun_sonu_gonderim where gun = '${BUGUN}'`)), true);

    // BAYRAK OKUNAMAZSA GÖNDERİLMEZ (938): eskiden okuma hatası yutulup bayrak "kapalı" sayılıyor, rapor herkese maskesiz gidiyordu.
    console.log("\n## bayrak tablosu okunamıyor (service_role hakkı geri alındı) → rapor kimseye gitmemeli");
    sql(`revoke select on public.mali_gizlilik from service_role; delete from public.gun_sonu_gonderim;`);
    const r2 = await calistir();
    k_("bayrak okunamayınca e-posta yok", r2.gonderilen.length, 0);
    k_("işlev hata döndürdü", [r2.y.tamam, /mali gizlilik bayrağı okunamadı/.test(String(r2.y.hata || ""))], [false, true]);
    k_("gönderim kaydında HATA", /^HATA: mali gizlilik bayrağı okunamadı/.test(servis(`select durum from public.gun_sonu_gonderim where gun = '${BUGUN}'`)), true);
  } catch (e) {
    console.error(e); kalan += 1;
  } finally {
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* yok */ }
  }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
