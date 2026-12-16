// 1.744.934 (k11 devamı, kullanıcı 16 Aralık: "Kullanıcının açıkça girdiği 0, boş/null tutardan ayrı olmalı. Boş mali tutar sessizce
// sıfıra dönüşmemeli. KDV ve diğer ek mali alanlarda gönderilmeyen alanla açık null ayrımı"). İstemcinin cari hareketi için sunucuya NE
// gönderdiğini sabitler: 035 `cari_hareketleri.cikar` (köprü 038, fiş kesme 078 ve fark tabanı aynı satırı kullanır) ve REST toplu yazımı
// (040 `supabasePostParcali` = `korunanImzayaGorePaketle` + `satirlariEsitle`). Sunucunun ret / kabul davranışı gerçek PG'de ölçülür
// (test/inceleme/k11-cari-eksik-alan-yeniden-gonderim.js).
global.window = global.window || { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
global.localStorage = global.window.localStorage;
const assert = require("assert/strict");
const E = require("./erp.cjs");
let n = 0; const ok = (ad, f) => { f(); n++; console.log("  ✓ " + ad); };
const MALI = ["birimFiyat", "hamBirimFiyat", "matrah", "kdvOrani", "kdvTutari", "hesapTutar"];
const satir = (h) => E.TABLO_SEMA.cariler.cocuklar.find((c) => c.tablo === "cari_hareketleri").cikar({ id: "c1", hareketler: [{ id: "h1", ...h }] })[0];
const deger = (o, a) => (a in o ? o[a] : "YOK");

ok("tutar YOK (okunmadı) → sütun yükte YOK; mali ek anahtarları YOK", () => {
  const s = satir({ yon: "Borç" });
  assert.equal(deger(s, "tutar"), "YOK");
  MALI.forEach((a) => assert.equal(deger(s.ek, a), "YOK", a));
});
ok("tutar / mali alanlar GİZLİ (listede, değer null) → YOK; gizli şema dışı anahtar (resmiTutar) da YOK; liste yüke girmez", () => {
  const s = satir({ tutar: null, kdvTutari: null, matrah: null, resmiTutar: null, gizliAlanlar: ["tutar", "ek.kdvTutari", "matrah", "resmiTutar"] });
  assert.equal(deger(s, "tutar"), "YOK");
  ["kdvTutari", "matrah", "resmiTutar"].forEach((a) => assert.equal(deger(s.ek, a), "YOK", a));
  assert.equal(JSON.stringify(s).includes("gizliAlanlar"), false);
});
ok("BOŞ (null) → null gider, 0 DEĞİL (sunucu KR010 ile reddeder)", () => {
  const s = satir({ tutar: null, kdvTutari: null, birimFiyat: null });
  assert.equal(s.tutar, null); assert.equal(s.ek.kdvTutari, null); assert.equal(s.ek.birimFiyat, null);
});
ok("BOŞ METİN (\"\") → null gider, 0 DEĞİL", () => {
  const s = satir({ tutar: "", kdvTutari: "", hesapTutar: "" });
  assert.equal(s.tutar, null); assert.equal(s.ek.kdvTutari, null); assert.equal(s.ek.hesapTutar, null);
});
ok("AÇIK SIFIR → 0 gider (kullanıcının değeri)", () => {
  const s = satir({ tutar: 0, kdvTutari: 0, kdvOrani: 0, matrah: 0 });
  assert.equal(s.tutar, 0); assert.equal(s.ek.kdvTutari, 0); assert.equal(s.ek.kdvOrani, 0); assert.equal(s.ek.matrah, 0);
});
ok("sayı aynen gider; gizli olmayan şema dışı mali anahtar (resmiTutar) aynen", () => {
  const s = satir({ tutar: 118, kdvTutari: 18, matrah: 100, resmiTutar: 100 });
  assert.equal(s.tutar, 118); assert.equal(s.ek.kdvTutari, 18); assert.equal(s.ek.matrah, 100); assert.equal(s.ek.resmiTutar, 100);
});
ok("fiş kesme satırı (078 fisKesCariSatiri) aynı kural: yok → YOK, null → null, 0 → 0", () => {
  assert.equal(deger(E.fisKesCariSatiri("c1", { id: "a" }), "tutar"), "YOK");
  assert.equal(E.fisKesCariSatiri("c1", { id: "b", tutar: null }).tutar, null);
  assert.equal(E.fisKesCariSatiri("c1", { id: "d", tutar: 0 }).tutar, 0);
});
ok("köprü yükü (038 cariV2Yuku) satırı değiştirmez: tutarsız satırda tutar YOK", () => {
  const y = E.cariV2Yuku({ eklenen: [{ ...satir({}), __k: "h1" }], guncellenen: [], silinen: [] });
  assert.equal(deger(y.satirlar[0], "tutar"), "YOK");
});
ok("REST toplu yazımı (036 kaydı + 040 paketleme): tutarı olan ve olmayan satır AYRI pakette, tutar null'la TAMAMLANMAZ", () => {
  const k = E.YAZMA_KORUNAN_ALANLAR["cariler::cari_hareketleri"];
  assert.deepEqual(Object.keys(k.kolon), ["tutar"]);
  const satirlar = [satir({ tutar: 5 }), { ...satir({}), id: "h2" }, { ...satir({ tutar: null }), id: "h3" }];
  const paketler = E.korunanImzayaGorePaketle(satirlar, Object.keys(k.kolon)).map((g) => E.satirlariEsitle(g));
  const h2 = paketler.flat().find((r) => r.id === "h2");
  assert.equal(deger(h2, "tutar"), "YOK");
  assert.equal(paketler.flat().find((r) => r.id === "h3").tutar, null);
  assert.equal(paketler.length, 2);
});
console.log(`BİRİM CARİ HAREKET TUTARI: ${n} geçti`);
