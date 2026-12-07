// B1 — YANIT KAYBINDA DÜRÜST İLETİ, DÖRT YOL × ÜÇ KİP (7 Aralık 2026, kullanıcı: "Yanıt kaybolduğunda 'hiçbir değişiklik yapılmadı' deme.
// 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula. Tahsilat, fiş,
// üretim teslimi ve sipariş teslimi yollarını ayrı sına. Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır.")
//
// YOLLAR (gerçek ekran düğmeleri, dört ayrı Kullanıcı rolünde tarayıcı bağlamı; Yönetici "Ali" listede, kurulum için bir kez açar):
//   teslim   — Uretim: üretim kartı › Teslim Al (079, 178 kurulu → rpc/fis_kes_rez)
//   sevk     — Satis: sipariş kartı › Satış Fişi Oluştur › Siparişten seç (089, siparişe bağlı satış = sipariş teslimi; karşılanan yazar)
//   tahsilat — Muhasebe: sipariş kartı › Ödeme gir (100-app paraFisiKes)
//   alis     — Muhasebe: müşteri kartı › Alış fişi (089, siparişsiz; iade yolu)
//   (081 `siparisGerceklestir` ekrandan erişilemiyor: SiparisCard'ın üç bağlandığı yerin üçü de `onSatisFisiAc` veriyor, teslim formu
//   açılmıyor — kart "Satış Fişi Oluştur"da 089'u açar. 081'in hata metni aynı `fisKayitHataMetni`; kapsamı birim testinde.)
//
// KİPLER (yalnız fiş isteği `rpc/fis_kes(_rez)` ve doğrulama okuması `stk_fis?istek=eq.` bozulur; diğer istekler olağan):
//   ulasmadi — ilk fiş POST'u ve istemcinin kendi yeniden denemeleri sunucuya HİÇ iletilmez (connectionreset). Doğrulama okuması geçer
//              ve boş döner; istemcinin AYNI kimlikle yeniden gönderimi geçer. Beklenen (7 Aralık ikinci tur, kullanıcı: "'Bulunamadı'
//              sonucunu 'hiç ulaşmadı' diye yorumlamayın"): "ulaşmadı" / "hiçbir değişiklik" denmez, gönderilen bütün istekler AYNI
//              kimlik, TAM BİR kayıt.
//   ulasmadi-surer — ulasmadi + yeniden gönderim de ulaşmaz. Beklenen: kayıt yok, ileti "Sonuç doğrulanamadı" (kesin "ulaşmadı" değil),
//              "hiçbir değişiklik" yok; bağlantı gelir, kullanıcı yeniden dener → istek AYNI kimlikle gider, TAM BİR kayıt.
//   isleniyor — ilk POST sunucuda İŞLENMEYE başlar ama işlem uzun sürer (stk_fis'e eklenen ilk satırda tetik 25 sn `pg_sleep`; işlem
//              açık, kayıt görünmez). Yanıt düşer, istemcinin kendi denemeleri ulaşmaz. İki doğrulama okuması da BOŞ döner — kanıt:
//              okuma anında veritabanında o kimlikle kayıtlı fiş 0 ve `pg_sleep`'te bekleyen bağlantı var. Yeniden gönderim geçer, sunucuda
//              istek kilidinde ilk işlemin bitmesini bekler ve `zatenVar` alır. Beklenen: TAM BİR kayıt, işlem başarılı, bütün istekler aynı
//              kimlik, "ulaşmadı" / "hiçbir değişiklik" yok.
//   isleniyor-kayip — isleniyor + yeniden gönderimin yanıtı da düşer. Beklenen: "Sonuç doğrulanamadı", ertelenmiş listede bu işlem;
//              kullanıcı yeniden dener → aynı kimlik, sunucu zatenVar, TAM BİR kayıt, liste boşalır.
//   kayip    — fiş POST'u sunucuda İŞLENİR (köprü `__yanitla`), yanıt düşer; istemcinin kendi yeniden denemeleri de aynı (aynı istek
//              kimliği, sunucu zatenVar). Doğrulama okuması başlayınca bağlantı gelmiş sayılır. Beklenen: TAM BİR kayıt, işlem başarılı
//              biter, ekranda "hiçbir değişiklik yapılmadı" YOK, yeniden giriş gerekmez.
//   belirsiz — kayip + doğrulama okuması da düşer. Beklenen: TAM BİR kayıt (sunucuda), ileti "Sonuç doğrulanamadı; yeniden kayıt
//              girmeyin", "hiçbir değişiklik" YOK; bağlantı gelince (online olayı) ertelenmiş doğrulama "sunucuda KAYITLI → fiş <no>"
//              der, no veritabanındaki fişle aynı, kayıt hâlâ TEK (istemci kendiliğinden yeniden göndermedi).
// Beklentiler iş kuralından (kullanıcının cümlesi + fiş kuralı "çift kayıt yok"), istemci kodundan okunmadı.
//
// Koşu (yalnız yerel, canlıya dokunmaz): şablon `codex_four_template` → node test/inceleme/claude-yanit-kaybi-dort-yol.js
//   KIPLER=kayip,belirsiz ile kip seçilir. Eski istemciyle "önce" koşusu: aynı betik o sürümün test.html'iyle (ayrı çalışma ağacı).
const H = require("./codex-dort-yardimci");
const MODLAR = (process.env.KIPLER || "ulasmadi,ulasmadi-surer,kayip,belirsiz,isleniyor,isleniyor-kayip").split(",");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (n) => n === "Muhasebe" ? ["cari", "muhasebe", "fisler", "siparis"] : n === "Uretim" ? ["uretim", "stok", "siparis"] : ["siparis", "uretim", "stok"];
const users = ["Satis", "Planlama", "Uretim", "Muhasebe"].map((n, i) => ({ id: "codex-u" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(n).includes(m), kaydetme: izin(n).includes(m), silme: n === "Muhasebe" && m === "fisler" }])) }));
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };

const fisler = async (db) => (await H.q(db, "select id, tur, istek from public.stk_fis where not coalesce(iptal, false) order by olusturma"));
const butunluk = async (db, etiket) => { const st = (await H.q(db, H.OLCUM_SQL))[0];
  check(`${etiket} · bütünlük (fişsiz stok/cari/kasa, çift istek/stok/cari/kasa, eksi)`,
    [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]); };
const dogrulanacak = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem("fis:dogrulanacak") || "[]").map((g) => ({ etiket: g.etiket, ret: !!g.ret })); } catch (e) { return ["?"]; } });

// İstemcinin iletileri + ekrandaki görünür metin (079 teslim hatası aynı zamanda kartta yazabilir).
const ekranMetni = async (s) => `${await H.iletiler(s)} ‖ ${await s.evaluate(() => document.body.innerText.replace(/\s+/g, " ")).catch(() => "")}`;

// İŞLENİYOR KİPİ: stk_fis'e eklenen İLK satırda (bayrak tablosunda satır varken) tetik 25 sn uyur — işlem açık kalır, kayıt başka
// bağlantılara görünmez, istek kilidi (`fis_kes:<istek>`) tutulur. Bayrak her yoldan önce kurulur; tetik onu kendi işleminde siler
// (yeniden gönderim kilitte beklediği için ikinci ekleme zaten olmaz; `delete … returning` ikinci uykuyu da önler).
const BEKLE_SQL = `create table if not exists public._yk_bekle(n int);
create or replace function public._yk_bekle_f() returns trigger language plpgsql security definer set search_path = public as $$
declare v int; begin delete from public._yk_bekle returning n into v; if v is not null then perform pg_sleep(25); end if; return new; end $$;
drop trigger if exists _yk_bekle on public.stk_fis;
create trigger _yk_bekle after insert on public.stk_fis for each row execute function public._yk_bekle_f();`;

async function arizali(db, a, kip, ad, fn) {
  const s = a.sayfa; const iz = { islendi: 0, ulasmadi: 0, gecti: 0, okumaKesildi: 0, okumaGecti: 0, sunucu: [], istekler: [], okumaKanit: [], bekleyen: null, elle: false };
  let dogrulamaBasladi = false, ilkGitti = false;
  const isle = async (istek, not) => { const y = await a.k.__yanitla(istek).catch((e) => ({ status: 0, body: String(e) })); iz.islendi++;
    iz.sunucu.push(`${not}${y.status} ${String(y.body).replace(/"fisNo":"[^"]*"/, '"fisNo":"…"').slice(0, 70)}`); return y; };
  const post = async (r) => {
    const istek = r.request(); if (istek.method() !== "POST") return r.fallback();
    let g = {}; try { g = JSON.parse(istek.postData() || "{}").p || {}; } catch (e) { /* gövdesiz */ }
    if (!g.fis) return r.fallback();   // yoklama
    iz.istekler.push(g.istek || "?"); iz.govdeler = [...(iz.govdeler || []), g];
    if (iz.elle) { iz.gecti++; return r.fallback(); }   // kullanıcının yeniden denemesi: bağlantı var
    if (!dogrulamaBasladi) {   // ilk gönderim + istemcinin kendi yazma denemeleri (0,7 / 1,5 / 3 sn)
      if (kip.startsWith("ulasmadi")) { iz.ulasmadi++; return r.abort("connectionreset"); }
      if (kip.startsWith("isleniyor")) {
        if (!ilkGitti) { ilkGitti = true; iz.bekleyen = isle(istek, "[ilk, uzun işlem] "); return r.abort("connectionreset"); }   // beklenmez
        iz.ulasmadi++; return r.abort("connectionreset");
      }
      await isle(istek, ""); return r.abort("connectionreset");   // kayip, belirsiz
    }
    // Doğrulama okumasından sonra istemcinin AYNI kimlikle yeniden gönderimi
    if (kip === "ulasmadi-surer") { iz.ulasmadi++; return r.abort("connectionreset"); }
    if (kip === "belirsiz" || kip === "isleniyor-kayip") { await isle(istek, "[yeniden gönderim] "); return r.abort("connectionreset"); }
    iz.gecti++; return r.fallback();
  };
  const oku = async (r) => {
    if (r.request().method() !== "GET") return r.fallback();
    if (kip === "belirsiz") { iz.okumaKesildi++; return r.abort("connectionreset"); }
    // Önceki adımdan kalan ertelenmiş doğrulama (dakikada bir) da bu adresi okur: "doğrulama başladı" yalnız bu adımın bozulan isteğinden SONRA.
    if (iz.ulasmadi + iz.islendi > 0 && !iz.elle) dogrulamaBasladi = true;
    iz.okumaGecti++;
    if (kip.startsWith("isleniyor") && dogrulamaBasladi && !iz.elle) {
      // Okuma anının kanıtı: o kimlikle KAYITLI (işlenmiş) fiş sayısı ve uykuda bekleyen bağlantı; ardından tarayıcının gördüğü yanıt.
      const ist = decodeURIComponent((r.request().url().match(/istek=eq\.([^&]+)/) || [])[1] || "");
      const k = (await H.q(db, "select (select count(*) from public.stk_fis where istek = $1)::int as kayitli, (select count(*) from pg_stat_activity where datname = current_database() and wait_event = 'PgSleep')::int as uyuyan", [ist]))[0];
      const y = await a.k.__yanitla(r.request());
      iz.okumaKanit.push({ kayitli: k.kayitli, uyuyan: k.uyuyan, yanit: String(y.body).slice(0, 40) });
      return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
    }
    return r.fallback();
  };
  const POST_YOL = /\/rest\/v1\/rpc\/fis_kes(_rez)?$/, OKU_YOL = /\/rest\/v1\/stk_fis\?[^#]*istek=eq\./;
  if (kip.startsWith("isleniyor")) await H.q(db, "delete from public._yk_bekle; insert into public._yk_bekle values (1)");
  await s.route(POST_YOL, post); await s.route(OKU_YOL, oku);
  await s.evaluate(() => { window.__iletiler = []; });
  const sonuc = await fn();
  // Doğrulama 1,5 + 3 sn bekler, istemcinin kendi yazma denemeleri 0,7 + 1,5 + 3 sn; işleniyor kipinde yeniden gönderim ilk işlemin
  // bitmesini (25 sn) bekler. Sonuç iletisi ya da başarı beklenir; en çok 60 sn.
  const bitti = /hiçbir değişiklik|doğrulanamadı|KAYDEDİLDİ|sunucuya ulaşmadı/;
  const basari = () => (kip === "kayip" || kip === "ulasmadi" || kip === "isleniyor") && iz.gecti > 0;
  for (let i = 0; i < 60; i++) { if (bitti.test(await H.iletiler(s)) || basari()) break; await s.waitForTimeout(1000); }
  if (iz.bekleyen) await iz.bekleyen;
  await s.waitForTimeout(3000);
  return { iz, kaldir: async () => { await s.unroute(POST_YOL, post); await s.unroute(OKU_YOL, oku); },
    yaz: () => {
      console.log(`  ${ad} [${kip}] ekran adımı: ${sonuc}`);
      console.log(`  ${ad} [${kip}] ağ: işlendi-yanıt-düştü ${iz.islendi} · ulaşmadı ${iz.ulasmadi} · doğrulama okuması geçti ${iz.okumaGecti} / düştü ${iz.okumaKesildi} · geçen gönderim ${iz.gecti}`);
      if (iz.sunucu.length) console.log(`  ${ad} [${kip}] tarayıcıya verilmeyen sunucu yanıtları: ${iz.sunucu.join(" | ")}`);
      if (iz.okumaKanit.length) console.log(`  ${ad} [${kip}] doğrulama okuması anı: ${JSON.stringify(iz.okumaKanit)}`);
    } };
}

// Bir yolu bir kipte sınar. `yap`: ekran adımı; `tur`: beklenen fiş türü (veritabanında sayılır).
// Ulaşmadı sonrası yeniden giriş: kaydedilmeyen form açık kalır (girilen değerler korunur) — kullanıcı aynı formda yeniden Kaydet'e basar.
// Form kapanmışsa ekran adımı baştan yapılır.
async function yenidenKaydet(s, yap) {
  const fis = s.locator("[data-fis-kaydet]:visible"), odeme = s.locator("[data-siparis-odeme-kaydet]:visible");
  if (await fis.count()) { await fis.first().click(); await s.waitForTimeout(900); const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click(); await s.waitForTimeout(3000); return "açık fişte yeniden Kaydet"; }
  if (await odeme.count()) { await odeme.first().click(); await s.waitForTimeout(3000); return "açık ödeme formunda yeniden Kaydet"; }
  return `form kapalı, baştan: ${await yap()}`;
}
async function yol(db, a, kip, ad, tur, yap) {
  const s = a.sayfa; const once = await fisler(db);
  const A = await arizali(db, a, kip, ad, yap); const iz = A.iz; A.yaz();
  // İletiler KESİLMEDEN okunur (yardımcı `H.iletiler` her iletiyi 220 karakterde keser; belirsiz iletisinin sonundaki "aynı işlem kimliği" notu
  // o sınırın ötesinde).
  const ileti = await s.evaluate(() => (window.__iletiler || []).join(" ‖ ")).catch(() => ""); const metin = await ekranMetni(s);
  console.log(`  ${ad} [${kip}] ileti: ${ileti.slice(0, 900)}`);
  const sonra = await fisler(db); const yeni = sonra.filter((f) => !once.some((o) => o.id === f.id));
  olc(`${ad} [${kip}] yeni fişler (tür)`, yeni.map((f) => f.tur));
  olc(`${ad} [${kip}] gönderilen fiş istekleri (kimlik)`, iz.istekler);
  const tekKimlik = (l) => l.length > 0 && new Set(l).size === 1;
  const hicbir = /hiçbir değişiklik yapılmadı/.test(metin);
  const ulasmadiDiyor = /sunucuya ulaşmadı|ULAŞMAMIŞ|ulaşmadığı/.test(ileti);
  check(`${ad} [${kip}]: ekranda "hiçbir değişiklik yapılmadı" YOK`, hicbir, false);
  check(`${ad} [${kip}]: "bulunamadı" "ulaşmadı" diye yorumlanmıyor`, ulasmadiDiyor, false);
  // Kullanıcının yeniden denemesi: bağlantı geldi; istek AYNI kimlikle gitmeli, sunucuda TAM BİR kayıt.
  const elleYeniden = async (beklenenKimlik) => {
    iz.elle = true; await s.evaluate(() => { window.__iletiler = []; });
    const n0 = iz.istekler.length;
    console.log(`  ${ad} [${kip}] bağlantı geldi, kullanıcı yeniden dener: ${await yenidenKaydet(s, yap)}`);
    for (let i = 0; i < 15 && iz.istekler.length === n0; i++) await s.waitForTimeout(1000);
    await s.waitForTimeout(2500);
    const yeniKimlikler = iz.istekler.slice(n0);
    olc(`${ad} [${kip}] yeniden denemede gönderilen kimlik(ler)`, yeniKimlikler);
    if (yeniKimlikler.some((x) => x !== beklenenKimlik) && iz.govdeler) {   // tanı: ilk yük ile yeniden deneme yükünün farkı (yol: eski → yeni)
      const fark = []; const gez = (a, b, yol) => { if (JSON.stringify(a) === JSON.stringify(b)) return;
        if (a && b && typeof a === "object" && typeof b === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) gez(a[k], b[k], `${yol}.${k}`); return; }
        fark.push(`${yol}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`.slice(0, 200)); };
      gez(iz.govdeler[0], iz.govdeler[n0], "yuk"); console.log(`  ${ad} [${kip}] TANI yük farkı:\n    ${fark.slice(0, 40).join("\n    ")}`);
    }
    console.log(`  ${ad} [${kip}] yeniden deneme iletisi: ${(await H.iletiler(s)).slice(0, 400)}`);
    check(`${ad} [${kip}]: yeniden deneme ilk işlemin kimliğiyle gitti (yeni kimlik yok)`, yeniKimlikler.length > 0 && yeniKimlikler.every((x) => x === beklenenKimlik), true);
    const y2 = (await fisler(db)).filter((f) => !once.some((o) => o.id === f.id));
    check(`${ad} [${kip}]: yeniden denemeden sonra TAM BİR ${tur} fişi (ikinci kayıt açılmadı)`, y2.map((f) => f.tur), [tur]);
    check(`${ad} [${kip}]: fişin kimliği ilk işlemin kimliği`, y2.map((f) => f.istek), [beklenenKimlik]);
    check(`${ad} [${kip}]: ertelenmiş doğrulama listesi boşaldı`, await dogrulanacak(s), []);
  };
  if (kip === "ulasmadi" || kip === "kayip" || kip === "isleniyor") {
    if (kip === "ulasmadi") check(`${ad} [ulaşmadı]: ilk gönderim + istemci denemeleri sunucuya gitmedi, okuma boş döndü, yeniden gönderim geçti`, [iz.islendi, iz.ulasmadi > 0, iz.okumaGecti > 0, iz.gecti > 0], [0, true, true, true]);
    else check(`${ad} [${kip}]: istek sunucuda İŞLENDİ, yanıt düştü; aynı kimlikle yeniden gönderim geçti`, [iz.islendi > 0, iz.okumaGecti > 0, iz.gecti > 0], [true, true, true]);
    if (kip === "isleniyor") {
      check(`${ad} [işleniyor]: iki doğrulama okuması da ilk işlem sürerken yapıldı ve BOŞ döndü (kayıtlı 0, uyuyan bağlantı var)`,
        [iz.okumaKanit.length >= 2, iz.okumaKanit.every((k) => k.kayitli === 0 && k.uyuyan > 0 && /^\[\]/.test(k.yanit))], [true, true]);
    }
    check(`${ad} [${kip}]: bütün gönderimler AYNI işlem kimliği`, tekKimlik(iz.istekler), true);
    check(`${ad} [${kip}]: sunucuda TAM BİR ${tur} fişi, kimliği gönderilen kimlik`, yeni.map((f) => [f.tur, f.istek]), [[tur, iz.istekler[0]]]);
    check(`${ad} [${kip}]: ertelenmiş doğrulama listesi boş (sonuç kesin)`, await dogrulanacak(s), []);
    check(`${ad} [${kip}]: "Sonuç doğrulanamadı" denmiyor (doğrulandı)`, /doğrulanamadı/.test(ileti), false);
  } else if (kip === "ulasmadi-surer" || kip === "isleniyor-kayip") {
    const ilkKimlik = iz.istekler[0];
    check(`${ad} [${kip}]: ileti "Sonuç doğrulanamadı; yeniden kayıt girmeyin"`, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(ileti), true);
    check(`${ad} [${kip}]: ileti aynı kimlikle yeniden denemenin ikinci kayıt açmadığını söylüyor`, /aynı işlem kimliğiyle/.test(ileti), true);
    check(`${ad} [${kip}]: bütün gönderimler AYNI işlem kimliği`, tekKimlik(iz.istekler), true);
    check(`${ad} [${kip}]: ertelenmiş doğrulama listesinde bu işlem`, (await dogrulanacak(s)).length, 1);
    if (kip === "ulasmadi-surer") check(`${ad} [ulaşmadı-sürer]: sunucuda kayıt YOK (hiçbir istek ulaşmadı)`, [iz.islendi, yeni.length], [0, 0]);
    else {
      check(`${ad} [işleniyor-kayıp]: okumalar ilk işlem sürerken boş döndü`, [iz.okumaKanit.length >= 2, iz.okumaKanit.every((k) => k.kayitli === 0 && k.uyuyan > 0)], [true, true]);
      check(`${ad} [işleniyor-kayıp]: sunucuda TAM BİR ${tur} fişi (ilk işlem)`, yeni.map((f) => [f.tur, f.istek]), [[tur, ilkKimlik]]);
    }
    if (ad.startsWith("Üretim teslimi") && kip === "isleniyor-kayip") {
      // TESLİM, form kapandıktan sonra baştan: ilk teslim sunucuda işlendi ve başka cihaz güncellemesi onu karta getirdi (atama teslim alındı,
      // kalan 3 çift ayrı atama). Kullanıcının "baştan" teslimi KALAN çiftlerin yeni teslimidir — ayrı işlem, ayrı kimlik doğru. Denetlenen:
      // aynı çiftler iki kez teslim alınmadı (her fiş ayrı atama, toplam teslim ≤ verilen 6; sunucu B4 aynı atamanın ikinci teslimini reddeder).
      iz.elle = true; await s.evaluate(() => { window.__iletiler = []; });
      console.log(`  ${ad} [${kip}] bağlantı geldi, kullanıcı baştan teslim eder: ${await yenidenKaydet(s, yap)}`);
      await s.waitForTimeout(4000);
      const tf = await H.q(db, "select f.istek, f.ek->>'uretimFisAdi' as atama, coalesce((select sum(h.miktar) from public.stk_hareket h where h.fis_id = f.id and h.miktar > 0 and not coalesce(h.iptal,false)),0)::float as giris from public.stk_fis f where f.tur = 'Üretim' and not coalesce(f.iptal,false) order by f.olusturma");
      olc(`${ad} [${kip}] üretim fişleri (kimlik / atama / mamul girişi)`, tf);
      check(`${ad} [${kip}]: ilk teslim tek fiş (ilk kimlik), her fiş ayrı atama, toplam mamul girişi ≤ verilen 6`,
        [tf.filter((x) => x.istek === ilkKimlik).length, new Set(tf.map((x) => x.atama)).size === tf.length, tf.reduce((t2, x) => t2 + x.giris, 0) <= 6], [1, true, true]);
      // İlk işlemin belirsiz girdisi: bağlantı gelince (online olayı) ya da dönemsel tur (sınamada kısa) ertelenmiş doğrulama onu sunucuda
      // bulur ve "KAYITLI" der. Dönemsel tur baştan teslim sırasında da çalışabilir → o aralığın iletileri de sayılır (ilk koşuda
      // ileti baştan teslim sırasında çıkmış, online olayından önce silinmişti: liste boş ama "KAYITLI" görülmedi).
      const baslangicIleti = await s.evaluate(() => (window.__iletiler || []).join(" ‖ "));
      console.log(`  ${ad} [${kip}] baştan teslim sırasındaki iletiler: ${baslangicIleti.slice(0, 400)}`);
      await s.evaluate(() => { window.__iletiler = []; window.dispatchEvent(new Event("online")); });
      let son = baslangicIleti; for (let i = 0; i < 15 && !/KAYITLI/.test(son); i++) { await s.waitForTimeout(1000); son = baslangicIleti + " ‖ " + await s.evaluate(() => (window.__iletiler || []).join(" ‖ ")); }
      console.log(`  ${ad} [${kip}] bağlantı geldikten sonra: ${son.slice(0, 300)}`);
      check(`${ad} [${kip}]: ilk işlem için "sunucuda KAYITLI" bildirildi, ertelenmiş liste boşaldı`, [/sunucuda KAYITLI/.test(son), await dogrulanacak(s)], [true, []]);
    } else await elleYeniden(ilkKimlik);
  } else {   // belirsiz
    check(`${ad} [belirsiz]: istek sunucuda İŞLENDİ, yanıt tarayıcıya ulaşmadı`, iz.islendi > 0, true);
    check(`${ad} [belirsiz]: sunucuda TAM BİR ${tur} fişi (çift kayıt yok)`, yeni.map((f) => f.tur), [tur]);
    check(`${ad} [belirsiz]: bütün gönderimler AYNI işlem kimliği`, tekKimlik(iz.istekler), true);
    check(`${ad} [belirsiz]: ileti "Sonuç doğrulanamadı; yeniden kayıt girmeyin"`, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(ileti), true);
    check(`${ad} [belirsiz]: ertelenmiş doğrulama listesinde bu işlem`, (await dogrulanacak(s)).length, 1);
    // Bağlantı geldi (rotalar kalkar): tarayıcının online olayı ertelenmiş doğrulamayı tetikler (ayrıca dakikada bir ve açılışta).
    await A.kaldir(); A.kaldir = async () => {};
    await s.evaluate(() => { window.__iletiler = []; window.dispatchEvent(new Event("online")); });
    let son = ""; for (let i = 0; i < 20 && !/KAYITLI|BULUNAMADI/.test(son); i++) { await s.waitForTimeout(1000); son = await H.iletiler(s); }
    console.log(`  ${ad} [belirsiz] bağlantı geldikten sonra: ${son.slice(0, 400)}`);
    const fisNo = (son.match(/→ fiş (\S+?)[.\s]/) || [])[1] || null;
    check(`${ad} [belirsiz]: bağlantı gelince "sunucuda KAYITLI → fiş <no>", no veritabanındaki fiş`, [/sunucuda KAYITLI/.test(son), fisNo], [true, yeni[0] ? yeni[0].id : "?"]);
    check(`${ad} [belirsiz]: ertelenmiş liste boşaldı`, await dogrulanacak(s), []);
    await s.waitForTimeout(3000);
    const y3 = (await fisler(db)).filter((f) => !once.some((o) => o.id === f.id));
    check(`${ad} [belirsiz]: sonda hâlâ TAM BİR ${tur} fişi (kendiliğinden yeniden gönderim yok)`, y3.map((f) => f.tur), [tur]);
  }
  await A.kaldir();
  await butunluk(db, `${ad} [${kip}]`);
}

async function iadeAlisFisi(s) {   // claude-dort-ek.js ile aynı: müşteri kartı › Alış fişi, 1 çift (40) × 100 TRY
  await H.yenileHazir(s);
  const O = require("../ekran/ortak-ekran");
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  for (let i = 0; i < 3 && !(await s.locator('[data-cari-fis-ac="Alış"]:visible').count()); i++) {
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /İnceleme Müşteri/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await s.waitForTimeout(1000);
  }
  const ac_ = s.locator('[data-cari-fis-ac="Alış"]:visible'); if (!(await ac_.count())) return "Alış fişi düğmesi yok";
  await ac_.first().click(); await s.waitForTimeout(1200);
  const urun = s.locator("[data-urun-arama]:visible").first(); await urun.click(); await urun.fill("İnceleme Bot"); await s.waitForTimeout(600);
  const oneri = s.locator("[data-urun-secenek], [data-aramali-oneri]").filter({ hasText: "İnceleme Bot" });
  if (await oneri.count()) await oneri.first().dispatchEvent("mousedown"); else await urun.press("Enter");
  await s.waitForTimeout(800);
  const renk = s.locator("[data-renk-arama]:visible").first(); if (await renk.count()) { await renk.fill("1054 - Siyah/Vizon Yılan"); await s.waitForTimeout(500); }
  const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
  const fiyat = s.locator("[data-kalem-fiyat]:visible"); if (await fiyat.count()) await fiyat.first().fill("100");
  const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  const satir = await s.locator("[data-fis-miktar]:visible").count(); if (!satir) return "fiş satırı oluşmadı";
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(2500);
  return `Alış fişi Kaydet (${satir} satır)`;
}

async function kip(k) {
  const db = `claude_yk_${k.replace(/-/g, "_")}`;
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, ...users])]);
  if (k.startsWith("isleniyor")) H.psql(db, ["-qc", BEKLE_SQL]);
  { const y = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  console.log(`\n■ KİP ${k}`);
  const A = {}; for (const u of users) A[u.kullaniciAdi] = await H.ac(db, { ...H.yeniDurum(), kullanici: u.kullaniciAdi });
  console.log(`Planlama · plan 6: ${await H.planla(A.Planlama.sayfa, [6, 0])}`);
  const no = ((await H.q(db, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  if (!no) throw new Error("planlama emir açmadı");
  console.log(`Uretim · İşi Ver 6: ${await H.isiVer(A.Uretim.sayfa, no)}`);
  await butunluk(db, `hazırlık [${k}]`);
  const YOL = (process.env.YOLLAR || "teslim,sevk,tahsilat,alis").split(",");
  if (YOL.includes("teslim")) await yol(db, A.Uretim, k, "Üretim teslimi", "Üretim", () => H.teslim(A.Uretim.sayfa, no, 3, 2500)).catch(async (e) => { fail++; console.log(`BLOCKED teslim ${e.message}`); });
  if (YOL.includes("sevk")) await yol(db, A.Satis, k, "Sipariş teslimi (sevk)", "Satış", () => H.sevk(A.Satis.sayfa, 1)).catch(async (e) => { fail++; console.log(`BLOCKED sevk ${e.message}`); });
  if (YOL.includes("tahsilat")) await yol(db, A.Muhasebe, k, "Tahsilat", "Tahsilat", () => H.tahsilat(A.Muhasebe.sayfa, 100)).catch(async (e) => { fail++; console.log(`BLOCKED tahsilat ${e.message}`); });
  if (YOL.includes("alis")) await yol(db, A.Muhasebe, k, "Fiş (cari kartından Alış)", "Alış", () => iadeAlisFisi(A.Muhasebe.sayfa)).catch(async (e) => { fail++; console.log(`BLOCKED alış ${e.message}`); });
  olc(`[${k}] son fiş listesi (tür)`, (await fisler(db)).map((f) => f.tur));
  for (const a of Object.values(A)) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a); }
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
}

(async () => { for (const k of MODLAR) await kip(k); })().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
