// 7-0a TAMAMLAMA SINAMASI (239 §6.8; kullanıcı 15 Aralık: "Gerçek iki istemci yarışı … T0 yanlış başarı … sürümsüz yanıtta ikinci yazma …
// tam tablo yolları"). g70b tek istemcinin yollarını ölçüyordu; bu sınama:
//   Y  — GERÇEK İKİ İSTEMCİ YARIŞI: iki ayrı Node süreci (g70c-istemci.js), her biri kendi deposu / belleği / köprü havuzuyla aynı yerel
//        veritabanına yazar. A mali olmayan alanı (ad), B fiyatı (alış) değiştirir. Sıralar: A→B, B→A, eşzamanlı (iki istek aynı anda yolda).
//        Sürümlü (normal) ve sürümsüz (sürümü bilinmeyen kayıt, 040 `yeniler` yolu). A: stokçu (maske tam / eksik / gizli) ya da fiyatlı (tam).
//        Çakışma alan istemci kaydı TAZELER (sunucudan yeniden okur) ve düzenlemesini yeniden uygular — uygulamanın çakışma sonrası yolu.
//        Ölçüt: son durumda gizli mali alanlar korunmuş, B'nin güncel fiyatı bayat yazmayla ezilmemiş, A'nın düzenlemesi kaybolmamış.
//        Ayrıca İLK turda bayat yazmanın sessizce kabul edilip edilmediği (ezme) ayrı kaydedilir.
//   YC / YU — 7-0a KAPANIŞI (kullanıcı: "Cari ve üretim kayıtlarında iki istemci yarışını hedefli ölç. Mali ve mali olmayan
//        değişiklikler birbirini ezmesin."): aynı düzenek cariler (telefon ↔ fiyat grubu) ve uretim (not ↔ ek.prosesUcretleri) için.
//   T0 — Tanımlar tabanı yokken yazma: "yazıldı" denmemeli; yerel kayıt korunmalı; sunucu okuması + uzlaştırma bitmeden başarı yok.
//   R  — yan etkiler: tek temiz yazma ile "yanıt koptu, aynı içerik yeniden yazıldı" (R sürümlü, R' sürümsüz) arasında sürüm, değişiklik
//        sayacı (degisiklik.sayaclar.urunler), günlük satırları ve TÜM tablo satır sayıları farkı. "Kayıp yok" ≠ "çift yan etki yok".
//   TT — tam tablo yolları (yedek geri yükleme, sıfırlama, birleştirmesiz tekil yazma, toplu silme izni): maskeleme etkinken kapalı mı.
// Yalnız yerel PostgreSQL (den210 kopyası + M7-0a). Okuma hakkı kapatılmaz; maske yalnız sınama köprüsünde.
const path = require("path");
const { fork, execSync } = require("child_process");
const SABLON = process.env.G70_SABLON || "den210";
const M70A = process.env.G70_M70A !== "0";
const M70A_SQL = process.env.G70_M70A_SQL || path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0a-yazma-korumasi.sql");
const DB = `g70c_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const satirOku = (tablo, id) => JSON.parse(sql(`select row_to_json(t) from public.${tablo} t where id='${id}'`) || "null");
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "planlama", "depo", "rapor"];
const KUL = {
  fiyatli: { id: "g70-u1", ad: "G70 Fiyatlı", kullaniciAdi: "g70fiyatli", eposta: "g70fiyatli@atolye.local", rol: "Kullanıcı", moduller: ["stok", "siparis", "muhasebe", "cari", "tanimlar"] },
  fiyatli2: { id: "g70-u4", ad: "G70 Fiyatlı 2", kullaniciAdi: "g70fiyatli2", eposta: "g70fiyatli2@atolye.local", rol: "Kullanıcı", moduller: ["stok", "siparis", "muhasebe", "cari", "tanimlar"] },
  stokcu: { id: "g70-u2", ad: "G70 Stokçu", kullaniciAdi: "g70stokcu", eposta: "g70stokcu@atolye.local", rol: "Kullanıcı", moduller: ["stok"] },
  // 7-0a kapanışı (YC / YU): cari + üretim modülü olan, muhasebesiz kullanıcı (maskeli okuyabilecek taraf) ve tüm modüllü iki kullanıcı.
  cariUretimci: { id: "g70-u5", ad: "G70 Cari Üretim", kullaniciAdi: "g70cariuretim", eposta: "g70cariuretim@atolye.local", rol: "Kullanıcı", moduller: ["cari", "uretim", "siparis"] },
  genis: { id: "g70-u6", ad: "G70 Geniş", kullaniciAdi: "g70genis", eposta: "g70genis@atolye.local", rol: "Kullanıcı", moduller: MODS },
  genis2: { id: "g70-u7", ad: "G70 Geniş 2", kullaniciAdi: "g70genis2", eposta: "g70genis2@atolye.local", rol: "Kullanıcı", moduller: MODS },
};
const kayitli = (u) => ({ id: u.id, ad: u.ad, kullaniciAdi: u.kullaniciAdi, eposta: u.eposta, rol: u.rol,
  yetkiler: Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: u.moduller.includes(m), duzenleme: u.moduller.includes(m), silme: false }])) });
const URUN0 = { alis_fiyati: 100, satis_fiyati: 150, proses_ucretleri: { Kesim: 12.5 }, ek: { araProsesUcretleri: { Boya: 3 }, notG70: "korunmalı" } };

function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  if (M70A) execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${M70A_SQL}`);
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', coalesce(veri->'kullanicilar','[]'::jsonb) || '${JSON.stringify(Object.values(KUL).map(kayitli))}'::jsonb) where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, satis_fiyati, proses_ucretleri, ek, surum)
       values ('g70-urun', 'G70 Deri', 'Hammadde', 'adet', 'Serbest', 100, 150, '${JSON.stringify(URUN0.proses_ucretleri)}', '${JSON.stringify(URUN0.ek)}', 1)`);
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{bolumler}', coalesce(veri->'bolumler','[]'::jsonb) || '[{"id":"g70-bolum","ad":"G70 Bölüm","personel":[{"cariId":"g70-cari-p","maas":45000}]}]'::jsonb) where id='tekil'`);
  sql(`insert into public.cariler (id, unvan, tip, para_birimi, fiyat_grubu, ek, surum) values ('g70-cari', 'G70 Cari', 'Müşteri', 'TRY', 'FG-G70', '${JSON.stringify(CARI0_EK)}', 1)`);
  sql(`insert into public.uretim (id, siparis_no, urun_id, model, adet, proses_ilerleme, ek, surum)
       values ('g70-uretim', 'G70-1', 'g70-urun', 'G70 Model', 1, '[{"proses":"Kesim"}]', '${JSON.stringify(URETIM0_EK)}', 1)`);
  sql(`insert into public.uretim_atamalari (id, uretim_id, proses, miktar, tamir_ucret) values ('g70-atama', 'g70-uretim', 'Kesim', 1, 25)`);
}
const CARI0_EK = { fiyatGrubuId: "FG-G70", whatsapp: "x" };
const URETIM0_EK = { bolumTahakkuklari: { "g70-bolum": { tutar: 100 } }, prosesUcretleri: { Kesim: 5 }, notG70: "korunmalı" };
const urunSifirla = () => sql(`update public.urunler set ad='G70 Deri', alis_fiyati=100, satis_fiyati=150, fiyat_kurallari='[]',
  proses_ucretleri='${JSON.stringify(URUN0.proses_ucretleri)}', ek='${JSON.stringify(URUN0.ek)}' where id='g70-urun'`);
const tanimSifirla = () => sql(`update public.tanimlar set veri = jsonb_set(veri, '{bolumler}', (select jsonb_agg(case when x->>'id'='g70-bolum' then
  '{"id":"g70-bolum","ad":"G70 Bölüm","personel":[{"cariId":"g70-cari-p","maas":45000}]}'::jsonb else x end) from jsonb_array_elements(veri->'bolumler') x)) where id='tekil'`);
const urunDurumu = () => { const r = satirOku("urunler", "g70-urun"); return { ad: r.ad, alis: Number(r.alis_fiyati), satis: Number(r.satis_fiyati), proses: JSON.stringify(r.proses_ucretleri),
  araProses: JSON.stringify((r.ek || {}).araProsesUcretleri ?? null), notG70: (r.ek || {}).notG70 ?? null, gizliEk: "gizliAlanlar" in (r.ek || {}), surum: r.surum }; };

// ---- çocuk süreç yönetimi ----
function istemciAc(ad) {
  const c = fork(path.join(__dirname, "g70c-istemci.js"), [], { env: { ...process.env, G70C_DB: DB }, stdio: ["ignore", "ignore", "inherit", "ipc"] });
  let no = 0; const bekleyen = new Map(); const olaylar = [];
  let hazir; const hazirP = new Promise((r) => { hazir = r; });
  c.on("message", (m) => {
    if (m.olay === "hazir") return hazir();
    if (m.olay) { olaylar.push(m.olay); (c.__olayDinle || []).forEach((f) => f(m.olay)); return; }
    const b = bekleyen.get(m.no); if (!b) return; bekleyen.delete(m.no);
    if (m.hata) b.ret(new Error(`${ad}: ${m.hata}`)); else b.coz(m.s);
  });
  const komut = (k, arg = {}) => new Promise((coz, ret) => { const n = ++no; bekleyen.set(n, { coz, ret }); c.send({ ...arg, komut: k, no: n }); });
  const olayBekle = (olay) => new Promise((r) => { c.__olayDinle = [...(c.__olayDinle || []), (o) => { if (o === olay) r(); }]; });
  return { ad, c, komut, olayBekle, hazirP, kapat: () => c.disconnect() };
}

const satirlar = [];
const kaydet = (o) => { satirlar.push(o); console.log(JSON.stringify(o)); };

// ===================== Y. Gerçek iki istemci yarışı =====================
const YENI_AD = "G70 Deri (A'nın adı)", YENI_ALIS = 130;
async function yaris(A, B, { aKul, aBicim, sira, surumlu }) {
  urunSifirla();
  await A.komut("basla", { kullanici: KUL[aKul].eposta, bicim: aBicim });
  await B.komut("basla", { kullanici: KUL.fiyatli.eposta, bicim: "tam" });
  const okA = await A.komut("oku", { surumlu }), okB = await B.komut("oku", { surumlu });
  const dA = { ad: YENI_AD }, dB = { alisFiyati: YENI_ALIS };
  let rA, rB;
  if (sira === "A→B") { rA = await A.komut("yaz", { degisim: dA }); rB = await B.komut("yaz", { degisim: dB }); }
  else if (sira === "B→A") { rB = await B.komut("yaz", { degisim: dB }); rA = await A.komut("yaz", { degisim: dA }); }
  else {
    const kA = A.olayBekle("yazmaKapisinda"), kB = B.olayBekle("yazmaKapisinda");
    const pA = A.komut("yaz", { degisim: dA, bekle: true }), pB = B.komut("yaz", { degisim: dB, bekle: true });
    await Promise.all([kA, kB]);          // iki istek de yolda, ikisi de aynı (eski) okumaya dayanıyor
    await Promise.all([A.komut("birak"), B.komut("birak")]);
    [rA, rB] = await Promise.all([pA, pB]);
  }
  const ilk = urunDurumu();
  // Bayat yazma sessiz kabul edildi mi: ilk turda HER İKİ istemci "yazıldı" aldıysa ve son durumda birinin düzenlemesi yoksa → ezme.
  const ilkEzme = [ilk.ad !== YENI_AD && rA.sonuc && rA.sonuc.ok && "A 'yazıldı' aldı ama adı yok (ezildi)",
    ilk.alis !== YENI_ALIS && rB.sonuc && rB.sonuc.ok && `B 'yazıldı' aldı ama güncel alış ${YENI_ALIS} → ${ilk.alis} (bayat yazma ezdi)`].filter(Boolean);
  // Tazele + yeniden uygula: yazamayan (çakışma / bekleyen / hata) istemci sunucudan okur, düzenlemesini yeniden yapar.
  const tazele = async (I, r, d) => { if (r.sonuc && r.sonuc.ok) return null; await I.komut("basla", { kullanici: I === A ? KUL[aKul].eposta : KUL.fiyatli.eposta, bicim: I === A ? aBicim : "tam" });
    await I.komut("oku", { surumlu }); return I.komut("yaz", { degisim: d }); };
  const tA = await tazele(A, rA, dA), tB = await tazele(B, rB, dB);
  const son = urunDurumu();
  const kayip = [son.ad !== YENI_AD && `A'nın adı yok (${son.ad})`, son.alis !== YENI_ALIS && `B'nin güncel alışı ${YENI_ALIS} → ${son.alis}`,
    son.satis !== 150 && `satış 150 → ${son.satis}`, son.proses !== JSON.stringify(URUN0.proses_ucretleri) && `proses_ucretleri → ${son.proses}`,
    son.araProses !== JSON.stringify(URUN0.ek.araProsesUcretleri) && `ek.araProsesUcretleri → ${son.araProses}`, son.notG70 !== "korunmalı" && `ek.notG70 → ${son.notG70}`,
    son.gizliEk && "gizli alan listesi ek'e yazıldı"].filter(Boolean);
  kaydet({ yol: "Y", A: `${aKul}/${aBicim}`, B: "fiyatli/tam", sira, surumlu, okunanSurum: [okA.surum, okB.surum], aGordu: { alis: okA.alis, gizli: okA.gizli },
    ilkTur: { A: rA.sonuc || rA.hata, B: rB.sonuc || rB.hata, durum: { ad: ilk.ad, alis: ilk.alis } }, ilkEzme,
    tazeleme: { A: tA ? (tA.sonuc || tA.hata) : "gerekmedi", B: tB ? (tB.sonuc || tB.hata) : "gerekmedi" }, son: { ad: son.ad, alis: son.alis, satis: son.satis, surum: son.surum }, kayip });
}

// ===================== YC / YU. Cari ve üretim kayıtlarında gerçek iki istemci yarışı (7-0a kapanışı) =====================
// A mali olmayan alanı (cari telefonu / üretim notu), B mali alanı (cari fiyat grubu — sütun + ek.fiyatGrubuId birlikte / üretim
// ek.prosesUcretleri) değiştirir. Dokunulmayan mali alan (üretim ek.bolumTahakkuklari, atama tamir_ucret) ve mali olmayan ek anahtarı
// (cari ek.whatsapp, üretim ek.notG70) korunmalı. Sıralar, sürümlü / sürümsüz, tazele-yeniden uygula: Y ile aynı.
const CU = {
  cariler: { aKul: "cariUretimci", bKul: "fiyatli", dA: { telefon: "0500 000 00 70" }, dB: { fiyatGrubu: "FG-YENI", fiyatGrubuId: "FG-YENI" },
    sifirla: () => sql(`update public.cariler set unvan='G70 Cari', telefon=null, fiyat_grubu='FG-G70', ek='${JSON.stringify(CARI0_EK)}' where id='g70-cari'`),
    durum: () => { const r = satirOku("cariler", "g70-cari"); return { a: r.telefon, b: r.fiyat_grubu, bEk: (r.ek || {}).fiyatGrubuId ?? null, whatsapp: (r.ek || {}).whatsapp ?? null, gizliEk: "gizliAlanlar" in (r.ek || {}), surum: r.surum }; },
    kayip: (d) => [d.a !== "0500 000 00 70" && `A'nın telefonu yok (${d.a})`, d.b !== "FG-YENI" && `B'nin güncel fiyat grubu FG-YENI → ${d.b}`,
      d.bEk !== "FG-YENI" && `ek.fiyatGrubuId FG-YENI → ${d.bEk}`, d.whatsapp !== "x" && `ek.whatsapp (mali olmayan) → ${d.whatsapp}`, d.gizliEk && "gizli alan listesi ek'e yazıldı"].filter(Boolean),
    ilkA: (d) => d.a === "0500 000 00 70", ilkB: (d) => d.b === "FG-YENI" },
  uretim: { aKul: "cariUretimci", bKul: "genis", dA: { not: "G70 üretim notu (A)" }, dB: { prosesUcretleri: { Kesim: 7 } },
    sifirla: () => { sql(`update public.uretim set model='G70 Model', not_metni=null, ek='${JSON.stringify(URETIM0_EK)}' where id='g70-uretim'`); sql(`update public.uretim_atamalari set tamir_ucret=25, tamir_sebep=null, miktar=1 where id='g70-atama'`); },
    durum: () => { const r = satirOku("uretim", "g70-uretim"); const a = satirOku("uretim_atamalari", "g70-atama"); const ek = r.ek || {};
      return { a: r.not_metni, b: JSON.stringify(ek.prosesUcretleri ?? null), bolum: JSON.stringify(ek.bolumTahakkuklari ?? null), notG70: ek.notG70 ?? null, tamir: a ? Number(a.tamir_ucret) : "(atama yok)", gizliEk: "gizliAlanlar" in ek, surum: r.surum }; },
    kayip: (d) => [d.a !== "G70 üretim notu (A)" && `A'nın notu yok (${d.a})`, d.b !== JSON.stringify({ Kesim: 7 }) && `B'nin güncel ek.prosesUcretleri {Kesim:7} → ${d.b}`,
      d.bolum !== JSON.stringify(URETIM0_EK.bolumTahakkuklari) && `ek.bolumTahakkuklari → ${d.bolum}`, d.notG70 !== "korunmalı" && `ek.notG70 → ${d.notG70}`,
      d.tamir !== 25 && `atama tamir_ucret 25 → ${d.tamir}`, d.gizliEk && "gizli alan listesi ek'e yazıldı"].filter(Boolean),
    ilkA: (d) => d.a === "G70 üretim notu (A)", ilkB: (d) => d.b === JSON.stringify({ Kesim: 7 }) },
};
async function yarisCU(A, B, { tablo, aBicim, sira, surumlu }) {
  const C = CU[tablo];
  C.sifirla();
  await A.komut("basla", { kullanici: KUL[C.aKul].eposta, bicim: aBicim });
  await B.komut("basla", { kullanici: KUL[C.bKul].eposta, bicim: "tam" });
  const okA = await A.komut("oku", { tablo, surumlu }), okB = await B.komut("oku", { tablo, surumlu });
  let rA, rB;
  if (sira === "A→B") { rA = await A.komut("yaz", { degisim: C.dA }); rB = await B.komut("yaz", { degisim: C.dB }); }
  else if (sira === "B→A") { rB = await B.komut("yaz", { degisim: C.dB }); rA = await A.komut("yaz", { degisim: C.dA }); }
  else {
    const kA = A.olayBekle("yazmaKapisinda"), kB = B.olayBekle("yazmaKapisinda");
    const pA = A.komut("yaz", { degisim: C.dA, bekle: true }), pB = B.komut("yaz", { degisim: C.dB, bekle: true });
    await Promise.all([kA, kB]);
    await Promise.all([A.komut("birak"), B.komut("birak")]);
    [rA, rB] = await Promise.all([pA, pB]);
  }
  const ilk = C.durum();
  const ilkEzme = [!C.ilkA(ilk) && rA.sonuc && rA.sonuc.ok && "A 'yazıldı' aldı ama düzenlemesi yok (ezildi)",
    !C.ilkB(ilk) && rB.sonuc && rB.sonuc.ok && `B 'yazıldı' aldı ama güncel mali değer yok → ${ilk.b} (bayat yazma ezdi)`].filter(Boolean);
  const tazele = async (I, r, d, kul, bicim) => { if (r.sonuc && r.sonuc.ok) return null; await I.komut("basla", { kullanici: KUL[kul].eposta, bicim });
    await I.komut("oku", { tablo, surumlu }); return I.komut("yaz", { degisim: d }); };
  const tA = await tazele(A, rA, C.dA, C.aKul, aBicim), tB = await tazele(B, rB, C.dB, C.bKul, "tam");
  const son = C.durum();
  kaydet({ yol: tablo === "cariler" ? "YC" : "YU", A: `${C.aKul}/${aBicim}`, B: `${C.bKul}/tam`, sira, surumlu, okunanSurum: [okA.surum, okB.surum], aGordu: { mali: okA.mali, gizli: okA.gizli },
    ilkTur: { A: rA.sonuc || rA.hata, B: rB.sonuc || rB.hata, durum: { a: ilk.a, b: ilk.b } }, ilkEzme,
    tazeleme: { A: tA ? (tA.sonuc || tA.hata) : "gerekmedi", B: tB ? (tB.sonuc || tB.hata) : "gerekmedi" }, son, kayip: C.kayip(son) });
}

// ===================== T0. Tanımlar tabansız yazma =====================
async function t0(A, kul, bicim) {
  tanimSifirla();
  await A.komut("basla", { kullanici: KUL[kul].eposta, bicim });
  const r = await A.komut("tanimTabansiz", { degistir: "G70 Bölüm (T0 adı)" });
  const v = JSON.parse(sql("select veri from public.tanimlar where id='tekil'"));
  const b = v.bolumler.find((x) => x.id === "g70-bolum");
  const yazildi = b.ad === "G70 Bölüm (T0 adı)";
  const istemciBasari = !r.hata && !r.bekleyen;
  const ac2 = await A.komut("tanimBekleyenTaban");
  kaydet({ yol: "T0", kullanici: kul, bicim, istemci: istemciBasari ? "yazıldı" : (r.hata || `bekliyor: ${r.bekleyen.hata}`), sunucudaYazildi: yazildi,
    yanlisBasari: istemciBasari && !yazildi, yerelKorundu: r.yerelAd === "G70 Bölüm (T0 adı)", bekleyen: r.bekleyen, acilistaTaban: ac2, maas: "maas" in b.personel[0] ? b.personel[0].maas : "(yok)" });
}

// ===================== R. Yan etkiler: tek yazma ↔ yanıt kaybı sonrası ikinci yazma =====================
const satirSayilari = () => JSON.parse(sql(`select json_object_agg(table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text::bigint)
  from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`));
const anlik = () => ({ surum: satirOku("urunler", "g70-urun").surum, sayac: Number(sql("select coalesce(sayaclar->>'urunler','0') from public.degisiklik where id='tekil'") || 0),
  gunlukUrun: Number(sql("select count(*) from public.gunluk where coalesce(ayrinti::text,'') like '%G70 Deri%' or coalesce(ayrinti::text,'') like '%g70-urun%'") || 0), sayilar: satirSayilari() });
const fark = (a, b) => ({ surum: b.surum - a.surum, sayac: b.sayac - a.sayac, gunlukUrun: b.gunlukUrun - a.gunlukUrun,
  tablolar: Object.fromEntries(Object.keys(b.sayilar).filter((t) => b.sayilar[t] !== a.sayilar[t]).map((t) => [t, b.sayilar[t] - (a.sayilar[t] || 0)])) });
async function yanEtki(A, tur, surumlu) {
  urunSifirla(); await bekle(150);
  await A.komut("basla", { kullanici: KUL.fiyatli.eposta, bicim: "tam" });
  await A.komut("oku", { surumlu });
  const once = anlik(); const gAn = sql("select clock_timestamp()::text");
  const ad = `G70 Deri (${tur} ${surumlu ? "sürümlü" : "sürümsüz"})`;
  let r1 = null, r2;
  if (tur === "tek") r2 = await A.komut("yaz", { degisim: { ad } });
  else if (tur === "kopma") { r1 = await A.komut("yaz", { degisim: { ad }, kopar: 1 }); r2 = await A.komut("yaz", { degisim: { ad } }); }
  else { r1 = await A.komut("yaz", { degisim: { ad } }); r2 = await A.komut("yaz", { degisim: { ad, ek_tekrar: undefined } }); }   // "ayni": yanıt alınmış, aynı içerik yeniden
  await bekle(400);   // istemcinin arka plan günlük yazması bitsin
  const sonra = anlik();
  // Ürünle ilgili yeni günlük satırlarının eylemi (kim yazdı: sunucu tetikleyicisi mi, istemcinin bilgi kaydı mı) — sayının nedenini göstermek için.
  const gEylem = sql(`select coalesce(string_agg(eylem, ' | ' order by zaman),'') from public.gunluk where zaman >= '${gAn}'::timestamptz and (coalesce(ayrinti::text,'') like '%G70 Deri%' or coalesce(ayrinti::text,'') like '%g70-urun%')`);
  kaydet({ yol: tur === "tek" ? "R0" : tur === "kopma" ? (surumlu ? "R" : "R'") : "R2", surumlu, ilk: r1 && (r1.sonuc || r1.hata), kopma: r1 ? r1.kopmaGerceklesti : undefined, ikinci: r2.sonuc || r2.hata,
    yazildi: urunDurumu().ad === ad, fark: fark(once, sonra), gunlukEylem: gEylem, istek: r2.istek });
}

// ===================== TT. Tam tablo yolları =====================
async function tamTablo(A, bicim) {
  urunSifirla(); tanimSifirla();
  await A.komut("basla", { kullanici: KUL.fiyatli.eposta, bicim });
  await A.komut("oku", { surumlu: true });
  const once = urunDurumu();
  for (const yol of ["yedek", "sifirla", "tekilBirlestirmesiz", "topluSilme"]) {
    const r = await A.komut("tamTablo", { yol });
    const s = urunDurumu();
    const v = JSON.parse(sql("select veri from public.tanimlar where id='tekil'")); const b = v.bolumler.find((x) => x.id === "g70-bolum");
    kaydet({ yol: "TT", bicim, tamYol: yol, sonuc: r.sonuc, hata: r.hata, kod: r.kod || null, kayip: [s.alis !== once.alis && `alış ${once.alis} → ${s.alis}`, s.satis !== once.satis && `satış → ${s.satis}`,
      s.proses !== once.proses && `proses_ucretleri → ${s.proses}`, !("maas" in b.personel[0]) && "maaş anahtarı silindi", b.personel[0].maas !== 45000 && "maas" in b.personel[0] && `maaş → ${b.personel[0].maas}`].filter(Boolean) });
  }
}

(async () => {
  let rc = 0; let A, B;
  try {
    fiksturKur();
    A = istemciAc("A"); B = istemciAc("B"); await Promise.all([A.hazirP, B.hazirP]);
    console.log(`# g70c — 7-0a tamamlama; şablon ${SABLON}, M7-0a ${M70A ? "KURULU" : "YOK"}, istemci ${path.basename(process.env.G70_ERP || "erp.cjs")}, sunucu paketi ${path.basename(path.dirname(M70A_SQL)) === "model2" ? "güncel" : path.basename(M70A_SQL)}, veritabanı ${DB}, iki ayrı süreç`);
    const SECIM = (process.env.G70C_BOLUM || "Y,YC,YU,T0,R,TT").split(",");
    if (SECIM.includes("Y")) for (const surumlu of [true, false]) for (const sira of ["A→B", "B→A", "eşzamanlı"])
      for (const [aKul, aBicim] of [["stokcu", "gizli"], ["stokcu", "eksik"], ["stokcu", "tam"], ["fiyatli2", "tam"]]) await yaris(A, B, { aKul, aBicim, sira, surumlu });
    for (const [bol, tablo] of [["YC", "cariler"], ["YU", "uretim"]]) if (SECIM.includes(bol))
      for (const surumlu of [true, false]) for (const sira of ["A→B", "B→A", "eşzamanlı"]) for (const aBicim of ["gizli", "eksik", "tam"])
        await yarisCU(A, B, { tablo, aBicim, sira, surumlu });
    if (SECIM.includes("T0")) for (const kul of ["fiyatli", "stokcu"]) for (const b of ["tam", "eksik"]) await t0(A, kul, b);
    if (SECIM.includes("R")) for (const surumlu of [true, false]) for (const tur of ["tek", "kopma", "ayni"]) await yanEtki(A, tur, surumlu);
    if (SECIM.includes("TT")) for (const b of ["tam", "gizli"]) await tamTablo(A, b);
  } catch (e) { console.log("BEKLENMEYEN HATA:", e && e.stack); rc = 1; }
  finally {
    try { A && A.kapat(); B && B.kapat(); } catch (e) { /* */ }
    await bekle(300);
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* */ }
  }
  const yaris_ = satirlar.filter((s) => s.yol === "Y");
  const t0_ = satirlar.filter((s) => s.yol === "T0");
  for (const y of ["YC", "YU"]) { const l = satirlar.filter((s) => s.yol === y); if (l.length) console.log(`# özet ${y}: ${l.length} yarış · son durumda kayıp ${l.filter((s) => s.kayip.length).length} · ilk turda sessiz ezme ${l.filter((s) => s.ilkEzme.length).length} · ilk turda iki taraf da yazıldı ${l.filter((s) => s.ilkTur.A && s.ilkTur.A.ok && s.ilkTur.B && s.ilkTur.B.ok).length}`); }
  const r_ = satirlar.filter((s) => /^R/.test(s.yol));
  const tt_ = satirlar.filter((s) => s.yol === "TT");
  console.log(`# özet Y: ${yaris_.length} yarış · son durumda kayıp ${yaris_.filter((s) => s.kayip.length).length} · ilk turda sessiz ezme ${yaris_.filter((s) => s.ilkEzme.length).length}`);
  console.log(`# özet T0: ${t0_.length} · yanlış "yazıldı" ${t0_.filter((s) => s.yanlisBasari).length} · yerel düzenleme kaybolan ${t0_.filter((s) => !s.yerelKorundu).length}`);
  const r0 = Object.fromEntries(r_.filter((s) => s.yol === "R0").map((s) => [String(s.surumlu), s.fark]));
  r_.filter((s) => s.yol !== "R0").forEach((s) => { const t = r0[String(s.surumlu)]; console.log(`# özet ${s.yol} (${s.surumlu ? "sürümlü" : "sürümsüz"}): sürüm +${s.fark.surum} (tek yazma +${t && t.surum}) · sayaç +${s.fark.sayac} (tek +${t && t.sayac}) · günlük +${s.fark.gunlukUrun} (tek +${t && t.gunlukUrun}; eylemler: ${s.gunlukEylem || '-'}) · tablo farkı ${JSON.stringify(s.fark.tablolar)} (tek ${JSON.stringify(t && t.tablolar)})`); });
  const kapali = (s) => s.kod === "KR165" || !!(s.hata && /KR165/.test(s.hata)) || (typeof s.sonuc === "string" && /KR165/.test(s.sonuc));
  console.log(`# özet TT: ${tt_.length} · kayıplı ${tt_.filter((s) => s.kayip.length).length} · maskeli (gizli listeli) iken KAPALI OLMAYAN ${tt_.filter((s) => s.bicim !== "tam" && !kapali(s)).length} · maskesiz iken kapanan ${tt_.filter((s) => s.bicim === "tam" && kapali(s)).length}`);
  process.exit(rc);
})();
