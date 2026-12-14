// BİRİM TESTİ — BELİRSİZ KAYIT SAHİPLİĞİ SABİT KİMLİKLE (1.744.918, yeni stok modeli, yalnız yerel dal).
// Kullanıcı: "sahiplik kaydında 'firma ve kullanıcı adına' yerine sabit kimlikler kullanılsın; ad değişikliği kayıt sahibini değiştirmemeli."
// Ölçülen: anahtar `<taban>@<firma>/<kullanıcı>`ta kullanıcı = erişim jetonundaki `sub` (auth.uid); e-posta değişince anahtar AYNI kalır,
// başka hesapta (başka sub) farklıdır; jeton JWT değilse (yalnız yerel sınama köprüsü) e-postaya düşülür. Firma kısmı Supabase proje
// kimliğinden gelir: firma adı / kodu değişince değişmez, başka projede farklıdır. Jeton gerçek imzalı DEĞİL (istemci imzayı denetlemez;
// sahipliği sunucu M2426 ile ayrıca uygular) — bu test yalnız istemcinin hangi alanı okuduğunu ölçer.
const depo = {};
global.localStorage = { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; },
  key: (i) => Object.keys(depo)[i], get length() { return Object.keys(depo).length; } };
global.atob = (s) => Buffer.from(s, "base64").toString("binary");
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (sub, email) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, email, role: "authenticated" })}.imza`;
const SUB_A = "0f3c1d2e-aaaa-4bbb-8ccc-111122223333", SUB_B = "9e8d7c6b-dddd-4eee-8fff-444455556666";
const anahtar = (erisim, email) => { E.oturumYaz({ erisim, yenileme: "y", sonaErme: Date.now() + 1e6, email }); return E.stk2SahipliAnahtar("stk2:ucret-belirsiz"); };

const k1 = anahtar(jwt(SUB_A, "eski@ornek.local"), "eski@ornek.local");
const k2 = anahtar(jwt(SUB_A, "yeni@ornek.local"), "yeni@ornek.local");
const k3 = anahtar(jwt(SUB_B, "eski@ornek.local"), "eski@ornek.local");
const k4 = anahtar("yerel-test:kopru@ornek.local", "kopru@ornek.local");
bekle("kullanıcı kısmı jetondaki sabit kimlik (sub:<auth.uid>), e-posta değil", k1.endsWith(`/sub:${SUB_A}`), true);
bekle("e-posta değişince anahtar aynı (kayıt sahibini kaybetmez)", k1 === k2, true);
bekle("aynı e-posta başka hesapta (başka sub) → farklı anahtar (kayıt başka kullanıcıya geçmez)", k1 !== k3, true);
bekle("JWT olmayan jeton (yalnız sınama köprüsü) → e-postaya düşer", k4.endsWith("/kopru@ornek.local"), true);
bekle("bozuk / boş sub kabul edilmez", E.stk2JetonSub(`${b64({})}.${b64({ sub: "a b;c" })}.x`), "");
E.oturumYaz(null);
bekle("oturum yoksa 'oturumsuz'", E.stk2SahipliAnahtar("stk2:belirsiz").endsWith("/oturumsuz"), true);
const P = "https://abcdefgh12.supabase.co";
bekle("firma kısmı proje kimliği: firma adı / kodu değişse de aynı", [E.firmaDepoKimligi({ url: P, ad: "Firma A", kod: "aaa" }), E.firmaDepoKimligi({ url: P, ad: "Yeni ad", kod: "bbb" })], ["abcdefgh12", "abcdefgh12"]);
bekle("başka proje → başka firma kısmı; demo ayrı", [E.firmaDepoKimligi({ url: "https://zyxwvuts98.supabase.co", ad: "Firma A" }), E.firmaDepoKimligi({ demo: true, ad: "Firma A" })], ["zyxwvuts98", "demo"]);
console.log(hata ? "── stk2 sahiplik testi BAŞARISIZ ──" : "── stk2 sahiplik testi temiz ──");
process.exit(hata);
