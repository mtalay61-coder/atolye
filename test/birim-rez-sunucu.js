// BİRİM TESTİ — 178 (rezervasyon tüketimi fişle aynı işlemde): sunucunun döndürdüğü güncel rezervasyon satırlarının ekrandaki listeye
// birleştirilmesi (078 `rezSunucuSatirlariniBirlestir`) ve "işlev kurulu değil" ayrımı (`sunucuIslevYokMu` — istemci 1.744.229 yoluna döner).
// Neden: sunucu tuketilen'in tek yazarı; istemci kendi hesapladığı değeri DEĞİL sunucunun yazdığını göstermeli (arada başka cihaz düşmüş
// olabilir). Dönmeyen satırlar ve aynı içerik dokunulmamalı (gereksiz yeniden çizim / yazma olmasın).
global.window = global.window || { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, __supabaseYenidenDenemeMs: [0, 0, 0] };
const E = require("./erp.cjs");
const { rezSunucuSatirlariniBirlestir, sunucuIslevYokMu, rezYazmasiEtkiliMi, eskiSurumKapisiReddiMi } = E;
if (E.yazmaOturumuAyarla) E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "\n    çıkan   :", JSON.stringify(a)); } };

const liste = [
  { id: "r1", siparisId: "s1", urunId: "u1", miktar: 3, tuketilen: 0, uretimNo: "10001" },
  { id: "r2", siparisId: "s1", urunId: "u2", miktar: 5, tuketilen: 1, uretimNo: "10001" },
];
// Sunucu satırı yılan_biçimli, `surum` taşır (altyapı sayacı — kayda girmez)
const s1 = rezSunucuSatirlariniBirlestir(liste, [{ id: "r1", siparis_id: "s1", urun_id: "u1", miktar: 3, tuketilen: 2.5, uretim_no: "10001", surum: 7 }]);
bekle("sunucunun tuketilen'i yazılır (2,5 — istemcinin hesabı değil)", s1[0].tuketilen, 2.5);
bekle("surum kayda sızmaz", "surum" in s1[0], false);
bekle("dönmeyen satır aynı nesne", s1[1] === liste[1], true);
bekle("giriş listesi değişmez", liste[0].tuketilen, 0);
const s2 = rezSunucuSatirlariniBirlestir(liste, [{ id: "r2", siparis_id: "s1", urun_id: "u2", miktar: 5, tuketilen: 1, uretim_no: "10001" }]);
bekle("aynı içerik → aynı liste (yeniden çizim yok)", s2 === liste, true);
bekle("boş / bozuk yanıt → aynı liste", [rezSunucuSatirlariniBirlestir(liste, []), rezSunucuSatirlariniBirlestir(liste, null), rezSunucuSatirlariniBirlestir(liste, [null, {}])].every((x) => x === liste), true);
bekle("listede olmayan satır eklenmez (silinmiş / başka cihazın)", rezSunucuSatirlariniBirlestir(liste, [{ id: "r9", tuketilen: 1 }]).length, 2);

bekle("PGRST202 → işlev yok (eski yola dön)", sunucuIslevYokMu({ code: "PGRST202", message: "Could not find the function public.fis_kes_rez(p) in the schema cache" }), true);
bekle("iletide 'Could not find the function' → işlev yok", sunucuIslevYokMu(new Error("Could not find the function public.fis_iptal_rez")), true);
bekle("KR148 (miktar) → işlev VAR, ret gerçek (eski yola DÖNÜLMEZ)", sunucuIslevYokMu({ code: "KR148", message: "KR148: Rezervasyon … aşıyor" }), false);
bekle("ağ hatası → işlev yok sayılmaz", sunucuIslevYokMu(new Error("Failed to fetch")), false);

// 1.744.247: paket geri alınırken PostgREST eski şemayla çağırır → PostgreSQL 42883 (PostgREST 404) — işlev yok sayılır, 178'siz yol
bekle("42883 (function … does not exist, geri alma penceresi) → işlev yok", sunucuIslevYokMu(new Error('Supabase 404: {"code":"42883","message":"function public.fis_kes_rez(jsonb) does not exist"}')), true);
bekle("içinde 42883 geçmeyen başka 4xxx kodu (428830) → işlev var", sunucuIslevYokMu({ code: "428830", message: "x" }), false);

// REZERVASYON YAZMASI ETKİLİ Mİ (078 `rezYazmasiEtkiliMi`, 1.744.247): açılış defteri girdisi yalnız sunucudaki değer artık "önce" değilse
// silinir. 178 kurulduğu an veritabanı koruması REST'le gelen tuketileni yok sayar ama API şeması yeni işlevleri henüz görmeyebilir.
(async () => {
  let yanit = null, sorgu = null, atsin = false;
  global.fetch = async (url) => { sorgu = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
    if (atsin) throw new TypeError("Failed to fetch");
    return { ok: true, status: 200, json: async () => yanit, text: async () => JSON.stringify(yanit) }; };
  const fark = [{ id: "r1", once: 0, sonra: 1 }, { id: "r2", once: 2, sonra: 2 }];
  yanit = [{ id: "r1", tuketilen: 0 }];
  bekle("sunucu hâlâ 'önce'de (koruma yok saydı) → ETKİSİZ, girdi kalır", await rezYazmasiEtkiliMi(fark), false);
  bekle("yalnız farkı olan satır sorulur (r2 önce = sonra)", /id=in\.\("r1"\)&select=id,tuketilen/.test(sorgu), true);
  yanit = [{ id: "r1", tuketilen: 1 }];
  bekle("sunucu 'sonra'da → etkili", await rezYazmasiEtkiliMi(fark), true);
  yanit = [{ id: "r1", tuketilen: 0.4 }];
  bekle("başka değer (başka cihaz değiştirdi) → etkili sayılır, ezilmez", await rezYazmasiEtkiliMi(fark), true);
  yanit = [];
  bekle("satır silinmiş (plan geri alma) → etkili sayılır (uygulanacak kayıt yok)", await rezYazmasiEtkiliMi(fark), true);
  atsin = true;
  bekle("okunamadı (ağ) → etkisiz sayılır, girdi kalır", await rezYazmasiEtkiliMi(fark), false);
  atsin = false; sorgu = null;
  bekle("farksız girdi → ağ yok, etkili", [await rezYazmasiEtkiliMi([{ id: "r2", once: 2, sonra: 2 }]), sorgu], [true, null]);
  // SÜRÜM KAPISI REDDİ (030 `eskiSurumKapisiReddiMi`, 1.744.247): eski sürümün AT001'i güncellemeden sonra kendiliğinden denenir; bugünkü
  // sürümün AT001'i denenmez (döngü yok); başka kalıcı retler (KRnnn) hiç denenmez.
  const at = (s) => ({ inceleme: true, kod: "AT001", hata: `AT001: Uygulama eski (${s}) — en az 1.744.247 gerekiyor; uygulamayı yenileyin [AT001]` });
  bekle("AT001 (1.744.221) + bugün 1.744.247 → kendiliğinden denenir", eskiSurumKapisiReddiMi(at("1.744.221"), "1.744.247"), true);
  bekle("AT001 (1.744.247) + bugün 1.744.247 → denenmez (bugünkü sürüm de reddedildi)", eskiSurumKapisiReddiMi(at("1.744.247"), "1.744.247"), false);
  bekle("AT001 (1.744.99) + bugün 1.744.247 → sayısal karşılaştırma (99 < 247)", eskiSurumKapisiReddiMi(at("1.744.99"), "1.744.247"), true);
  bekle("KR148 kalıcı ret → denenmez", eskiSurumKapisiReddiMi({ inceleme: true, kod: "KR148", hata: "Uygulama eski (1.744.1)" }, "1.744.247"), false);
  bekle("AT001 ama mesajda sürüm yok → denenmez", eskiSurumKapisiReddiMi({ inceleme: true, kod: "AT001", hata: "AT001" }, "1.744.247"), false);
  console.log(hata ? "\n✗ birim-rez-sunucu: HATA" : "\n✓ birim-rez-sunucu: hepsi geçti");
  process.exit(hata);
})();
