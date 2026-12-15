// 7-0a tamamlama (1.744.924): korumaliYazOgesi alan düzeyi öğesi + tam tablo kapısı (036). Sunucu davranışı ayrıca gerçek PG'de
// sınanır (test/inceleme/g70c-iki-istemci.js); bu dosya yalnız istemcinin sunucuya ne gönderdiğini ve kapının kararını sabitler.
global.window = global.window || { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
global.localStorage = global.window.localStorage;
const assert = require("assert/strict");
const E = require("./erp.cjs");
let n = 0; const ok = (ad, f) => { f(); n++; console.log("  ✓ " + ad); };

const onceki = { id: "u1", ad: "Deri", alis_fiyati: 100, satis_fiyati: 150, ek: { notG70: "a", araProsesUcretleri: { Boya: 3 }, eskiAnahtar: 1 } };
ok("Sürümsüz + önceki hâl: yalnız değişen sütun/ek anahtarı aday, beklenen eski değer", () => {
  const yeni = { ...onceki, ad: "Deri 2", ek: { notG70: "b", araProsesUcretleri: { Boya: 3 } } };
  const o = E.korumaliYazOgesi("urunler", null, yeni, onceki, null, "yz-1");
  assert.deepEqual(o.degisen, ["ad"]);
  assert.deepEqual(o.beklenen, { ad: "Deri" });
  assert.deepEqual(o.ek_degisen, ["notG70"]);
  assert.deepEqual(o.ek_sil, ["eskiAnahtar"]);
  assert.deepEqual(o.ek_beklenen, { notG70: "a", eskiAnahtar: 1 });
  assert.equal(o.alanlar.ad, "Deri 2", "alanlar tam kalır (satır yoksa ekleme onunla)");
  // Kayıtta karşılığı olmayan (bu cihazın bilmediği / görmediği) korunan mali sütun GÖNDERİLMEZ — null da gönderilmez (K-10).
  assert(!("alis_fiyati" in o.alanlar) && !o.degisen.includes("alis_fiyati"));
  assert(!o.ek_degisen.includes("__yz") && !("kosul_surum" in o));
});
ok("Değişiklik yoksa aday listesi boş (sunucu dokunmaz, yan etki yok)", () => {
  const o = E.korumaliYazOgesi("urunler", null, JSON.parse(JSON.stringify(onceki)), onceki, null, null);
  assert.deepEqual(o.degisen, []); assert.deepEqual(o.ek_degisen, []);
});
ok("Sürümlü öğe: aday listesi gönderilmez (kosul_surum yeter)", () => {
  const o = E.korumaliYazOgesi("urunler", null, { ...onceki, ad: "X" }, onceki, 7, null);
  assert.equal(o.kosul_surum, 7); assert(!("degisen" in o) && !("beklenen" in o));
});
ok("Önceki hâl bilinmiyor: aday listesi yok (eski kural)", () => {
  const o = E.korumaliYazOgesi("urunler", null, { ...onceki, ad: "X" }, null, null, null);
  assert(!("degisen" in o));
});

E.gizlilikSifirla();
ok("Kapı: gizlilik görülmedi, veri işaretsiz → açık", () => { assert.equal(E.tamTabloYoluEngeli("yedek", [{ id: 1 }], { a: 1 }), null); });
ok("Kapı: veride gizli işaret (gizliAlanlar / gizli_alanlar / __gizliAlanlar, derin) → KR165", () => {
  for (const v of [[{ id: 1, gizliAlanlar: ["alis_fiyati"] }], [{ id: 1, gizli_alanlar: ["x"] }], { bolumler: [{ __gizliAlanlar: ["personel.0.maas"] }] }]) {
    const e = E.tamTabloYoluEngeli("sifirlama", v);
    assert(e instanceof Error); assert.equal(e.kod, "KR165"); assert.equal(e.kaliciRet, true); assert(/\[KR165\]/.test(e.message));
  }
  assert.equal(E.tamTabloYoluEngeli("yedek", [{ id: 1, gizliAlanlar: [] }]), null, "boş liste işaret değildir");
});
ok("Kapı: oturumda gizlilik görüldüyse işaretsiz veride de kapalı; sıfırlanınca açık", () => {
  E.gizlilikGorulduIsaretle(); assert.equal(E.gizlilikEtkinMi(), true);
  assert.equal(E.tamTabloYoluEngeli("topluSilme", [{ id: 1 }]).kod, "KR165");
  E.gizlilikSifirla(); assert.equal(E.gizlilikEtkinMi(), false);
  assert.equal(E.tamTabloYoluEngeli("topluSilme", [{ id: 1 }]), null);
});
ok("Okuma dönüşümü işaretler: gizli_alanlar dolu satır gizliliği etkinleştirir", () => {
  E.gizlilikSifirla(); E.kayitaCevir({ id: "u1", ad: "x", ek: {}, gizli_alanlar: ["alis_fiyati"] });
  assert.equal(E.gizlilikEtkinMi(), true); E.gizlilikSifirla();
  E.kayitaCevir({ id: "u1", ad: "x", ek: {} }); assert.equal(E.gizlilikEtkinMi(), false);
});
console.log(`── yazma korumasi 7-0a: ${n} geçti, 0 kaldı ──`);
