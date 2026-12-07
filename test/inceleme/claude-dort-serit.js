// DÖRT KULLANICI — AÇILIŞ ŞERİDİ AYRIŞTIRMASI (6 Aralık, Codex raporu "sonraki işler" madde 1: "açılıştaki tanım/cari reddini mevcut test
// fikstüründen ayır"). Gözlem: yönetici olmayan dört hesap açılışta "Buluta gönderilemeyen kayıt var: Cari kartları / Tanımlar — inceleme
// gerekiyor" görüyor. Kaynak (090 bulut açılışı): kodu olmayan cari kartına `cariKodlariAta` kod atar → `cariler` + `tanimlar.kodSayaclari`
// yazılır ("açılış göçü"); cari / tanım yazma yetkisi olmayan hesapta sunucu reddeder. Fikstürde 3 / 3 cari kodsuz.
// Sınama: AYNI şablonun iki kopyası, aynı dört hesap. (A) olduğu gibi → şerit beklenir; (B) cari kodları önceden atanmış (kodSayaclari.cari
// eşit) → göç yazması OLMAMALI, şerit çıkmamalı. Ayrıca açılışta sunucuya giden yazma istekleri ve redleri köprü günlüğünden sayılır.
// Koşu (yalnız yerel): şablon `codex_four_template` → node test/inceleme/claude-dort-serit.js
const H = require("./codex-dort-yardimci");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); };
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (name) => name === "Muhasebe" ? ["cari", "muhasebe", "fisler", "siparis"] : name === "Uretim" ? ["uretim", "stok", "siparis"] : ["siparis", "uretim", "stok"];
const users = ["Satis", "Planlama", "Uretim", "Muhasebe"].map((name, i) => ({ id: "codex-u" + i, ad: name, kullaniciAdi: name, eposta: name.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(name).includes(m), kaydetme: izin(name).includes(m), silme: name === "Muhasebe" && m === "fisler" }])) }));

async function koş(db, kodlu, yoneticili = true, yoneticiOnce = false) {
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  // Giriş yapmayan Yönetici her iki kopyada da var (canlıdaki gibi) — yoksa "yöneticisiz liste kilidi" ayrı bir Tanımlar yazması yapar (aşağıda C).
  const liste = yoneticili ? [{ id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" }, ...users] : users;
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify(liste)]);
  if (kodlu) {
    await H.q(db, "set session_replication_role = replica; update public.cariler c set kod = s.n from (select id, row_number() over (order by id)::int n from public.cariler) s where s.id = c.id");
    await H.q(db, "set session_replication_role = replica; update public.tanimlar set veri = jsonb_set(veri, '{kodSayaclari,cari}', to_jsonb((select max(kod) from public.cariler))) where id = 'tekil'");
  }
  const kodsuz = (await H.q(db, "select count(*)::int n from public.cariler where kod is null or kod <= 0"))[0].n;
  const sonuc = {};
  if (yoneticiOnce) {   // canlıdaki sıra: Yönetici uygulamayı daha önce açmış, bir kerelik kurulum yazmaları (gider kartları, satış grubu, cari kodu) yapılmış
    const y = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000);
    sonuc.Ali = { yazmalar: (y.k.gunluk || []).filter((x) => x.m !== "GET").map((x) => `${x.m} ${x.yol} ${x.durum}${x.kod ? " " + x.kod : ""}`) };
    await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y);
  }
  for (const u of users) {   // sırayla: her hesap kendi tarayıcı bağlamında açılır, şerit + açılış yazmaları okunur, kapanır
    const a = await H.ac(db, { ...H.yeniDurum(), kullanici: u.kullaniciAdi });
    await a.sayfa.waitForTimeout(2500);
    const serit = await a.sayfa.evaluate(() => { const m = document.body.innerText.match(/Buluta gönderilemeyen kayıt var:[^\n]*\n[^\n]*/); return m ? m[0].replace(/\n/g, " ") : "yok"; });
    const yazmalar = (a.k.gunluk || []).filter((x) => x.m !== "GET").map((x) => `${x.m} ${x.yol} ${x.durum}${x.kod ? " " + x.kod : ""}${x.mesaj ? " · " + String(x.mesaj).slice(0, 160) : ""}`);
    const otomatik = await a.sayfa.evaluate(() => document.body.innerText.split("\n").filter((l) => /açılıp proseslere bağlandı|Yönetici yapıldı|kodları atandı/.test(l)).slice(0, 3));
    const yukseltme = await a.sayfa.evaluate(() => /Yönetici yapıldı/.test(document.body.innerText));
    sonuc[u.kullaniciAdi] = { serit, yazmalar, yukseltme, otomatik };
    await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {});
    H.ACIK.delete(a);
  }
  const sonKodsuz = (await H.q(db, "select count(*)::int n from public.cariler where kod is null or kod <= 0"))[0].n;
  const roller = (await H.q(db, "select string_agg(k->>'rol', ',' order by k->>'kullaniciAdi') r from public.tanimlar, jsonb_array_elements(veri->'kullanicilar') k where id = 'tekil' and k->>'id' like 'codex-u%'"))[0].r;
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  return { kodsuz, sonKodsuz, roller, sonuc };
}

(async () => {
  const A = await koş("claude_four_serit_a", false);
  console.log("A (fikstür olduğu gibi + giriş yapmayan Yönetici):", JSON.stringify(A, null, 1));
  check("A: fikstürde kodsuz cari var", A.kodsuz > 0, true);
  check("A: yönetici olmayan dört hesapta şerit görünür", users.map((u) => A.sonuc[u.kullaniciAdi].serit !== "yok"), [true, true, true, true]);
  check("A: açılışta reddedilen yazma var (KR040)", Object.values(A.sonuc).some((r) => r.yazmalar.some((y) => /KR040/.test(y))), true);
  const B = await koş("claude_four_serit_b", false, true, true);
  console.log("B (önce Yönetici açtı, sonra dört hesap):", JSON.stringify(B, null, 1));
  check("B: Yönetici açılışında reddedilen yazma yok", B.sonuc.Ali.yazmalar.some((y) => / 4\d\d/.test(y)), false);
  check("B: Yönetici açılışından sonra kodsuz cari yok", B.sonKodsuz, 0);
  check("B: dört hesapta da şerit YOK", users.map((u) => B.sonuc[u.kullaniciAdi].serit), ["yok", "yok", "yok", "yok"]);
  check("B: dört hesabın açılışında reddedilen yazma yok", users.every((u) => !B.sonuc[u.kullaniciAdi].yazmalar.some((y) => / 4\d\d/.test(y))), true);
  check("A / B: hiçbir hesap istemcide Yönetici'ye yükseltilmedi", [...Object.values(A.sonuc), ...users.map((u) => B.sonuc[u.kullaniciAdi])].some((r) => r.yukseltme), false);
  // C: Codex koşusunun listesi (Yönetici YOK) — 100-app "yöneticisiz liste kilidi" ilk hesabı Yönetici yapmayı dener
  const C = await koş("claude_four_serit_c", false, false);
  console.log("C (Yönetici yok — Codex listesi):", JSON.stringify(C, null, 1));
  check("C: yükseltme yazması sunucuda 42501 ile reddedildi", Object.values(C.sonuc).some((r) => r.yazmalar.some((y) => /PATCH tanimlar 403 42501/.test(y))), true);
  check("C: veritabanında dört hesap Kullanıcı kaldı", C.roller, "Kullanıcı,Kullanıcı,Kullanıcı,Kullanıcı");
  console.log("ÖLÇÜLDÜ C: istemcide 'Yönetici yapıldı' iletisi görülen hesaplar:", JSON.stringify(users.filter((u) => C.sonuc[u.kullaniciAdi].yukseltme).map((u) => u.kullaniciAdi)));
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
