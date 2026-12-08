// B2 (186) — DOĞRUDAN SUNUCU ÇAĞRISI: teslim geri almanın işlevi `fis_iptal_toplu`, düğmeyi atlayan bir istemciyle (8 Aralık, kullanıcı:
// "düğmenin gizlenmesi tek başına yetki koruması sayılmaz; doğrudan sunucu çağrısının da reddedildiği ölçülmeli. Gerçek kullanıcı yetkisiyle,
// ertelenmiş denetimler de çalıştırılarak; ROLLBACK nedeniyle verinin değişmemesi yetki reddi sayılmaz").
// Yalnız yerel: claude-b2-yetki-ekran.js B2_CANLI=1 TUT=1 koşularının bıraktığı b2c_ekran_once (186 yok) ve b2c_ekran_sonra (186 kurulu).
// Her deneme kendi işleminde: kullanıcının JWT'si + `authenticated` rolü → fis_iptal_toplu → `set constraints all immediate` (ertelenmiş
// denetimler) → işlem İÇİNDE fişin iptal bayrağı okunur → ROLLBACK. Ret = çağrı ya da ertelenmiş denetim 42501 ile düşer (hata kodu ölçülür).
// Pozitif denetim: aynı çağrı fiş silme yetkili Muhasebe ile KABUL ve işlem içinde iptal = true olmalı (çağrının kendisi çalışıyor; YalnizUretim
// reddi yetkiden, yükten ya da başka bir hatadan değil).
const { Client } = require(process.env.KOPRU_PG || "pg");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); };
async function dene(db, kul, fisId) {
  const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
  const u = (await c.query("select k->>'eposta' e from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k where t.id='tekil' and k->>'kullaniciAdi'=$1", [kul])).rows[0];
  let sonuc, icIptal = null, asama = "çağrı";
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.e }), JSON.stringify({ "x-atolye-surum": "1.744.293" })]);
    await c.query("set local role authenticated");
    await c.query("select public.fis_iptal_toplu($1::jsonb)", [JSON.stringify({ fisler: [fisId], sebep: "B2 sınaması: düğmesiz doğrudan çağrı" })]);
    asama = "ertelenmiş denetimler"; await c.query("set constraints all immediate");
    asama = "okuma"; await c.query("reset role");
    icIptal = (await c.query("select coalesce(iptal,false) i from public.stk_fis where id=$1", [fisId])).rows[0].i;
    sonuc = "KABUL";
  } catch (e) { sonuc = `RET ${e.code} (${asama}) ${e.message.slice(0, 170)}`; }
  finally { await c.query("rollback").catch(() => {}); }
  const sonra = (await c.query("select coalesce(iptal,false) i from public.stk_fis where id=$1", [fisId])).rows[0].i;
  await c.end();
  return { sonuc, icIptal, sonra };
}
(async () => {
  for (const [db, etiket] of [["b2c_ekran_once", "186 yok"], ["b2c_ekran_sonra", "186 kurulu"]]) {
    const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
    const tg = Number((await c.query("select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'")).rows[0].n);
    const f = (await c.query("select id from public.stk_fis where tur='Üretim' and not coalesce(iptal,false) order by olusturma desc limit 1")).rows[0];
    await c.end();
    console.log(`== ${db} (${etiket}; tetik ${tg}) · etkin ÜRT fişi ${f ? f.id : "YOK"}`);
    if (!f) { fail++; console.log("BLOCKED etkin ÜRT fişi yok"); continue; }
    const y = await dene(db, "YalnizUretim", f.id);
    console.log(`  YalnizUretim (uretim/stok kaydetme, silme yok) → ${y.sonuc} · sonra iptal ${y.sonra}`);
    check(`${etiket} · YalnizUretim · doğrudan fis_iptal_toplu: 42501 ile ret (hata kodu)`, /^RET 42501 /.test(y.sonuc), true);
    check(`${etiket} · YalnizUretim · ret iletisi yetki reddi`, /yetkiniz yok/i.test(y.sonuc), true);
    check(`${etiket} · YalnizUretim · fiş iptal değil`, y.sonra, false);
    const m = await dene(db, "Muhasebe", f.id);
    console.log(`  Muhasebe (fişler silme) → ${m.sonuc} · işlem içinde iptal ${m.icIptal} · geri alındıktan sonra iptal ${m.sonra}`);
    check(`${etiket} · Muhasebe · pozitif denetim: aynı çağrı ertelenmiş denetimlerle KABUL`, m.sonuc, "KABUL");
    check(`${etiket} · Muhasebe · işlem içinde fiş iptal edildi`, m.icIptal, true);
    check(`${etiket} · Muhasebe · ROLLBACK sonrası fiş iptal değil (sınama verisi korunur)`, m.sonra, false);
  }
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(() => { console.log(`TOTAL ${pass} PASS ${fail} FAIL`); process.exitCode = fail ? 1 : 0; });
