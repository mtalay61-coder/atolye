// 1.744.935 (7b-1, kullanıcı 16 Aralık: "240'taki yetki kurallarıyla cari tutarlarının yerel maskeli okumasını uygula… bakiye… çıktılar
// aynı kapsamda denetlensin"). Maskeli okumada (045 `cari_hareketleri_oku`) yetkisi olmayan satırın tutarı YOKTUR, `gizliAlanlar`ında
// "tutar" yazar. Bu sınama: gizli tutar hiçbir bakiye / toplam / metin yardımcısında SIFIR sayılmaz (S-2: kapsamda tek gizli satır →
// bakiye gizli), görünen satırlar eskisi gibi hesaplanır, yük (035) gizli açıklamayı göndermez. Sunucu tarafı: test/inceleme/k12-*.
global.window = global.window || { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
global.localStorage = global.window.localStorage;
const assert = require("assert/strict");
const E = require("./erp.cjs");
let n = 0; const ok = (ad, f) => { f(); n++; console.log("  ✓ " + ad); };
const gizli = (id, ek = {}) => ({ id, yon: "Borç", paraBirimi: "TRY", defter: "Genel", gizliAlanlar: ["tutar", "aciklama"], ...ek });
const acik = (id, tutar, ek = {}) => ({ id, yon: "Borç", paraBirimi: "TRY", defter: "Genel", tutar, ...ek });

ok("görünen satırlar: bakiye eskisi gibi (Borç +, Alacak −), işaret yok", () => {
  const b = E.cariBakiyeleri({ hareketler: [acik("a", 100), acik("b", 30, { yon: "Alacak" })] });
  assert.deepEqual({ ...b }, { TRY: 70 }); assert.equal(E.bakiyeGizliMi(b), false); assert.equal(E.bakiyeMetni(b), "+70 ₺");
});
ok("tek gizli satır → bakiye GİZLİ; sayı yok; metin 'gizli' (0 ₺ DEĞİL)", () => {
  const b = E.cariBakiyeleri({ hareketler: [acik("a", 100), gizli("g")] });
  assert.equal(E.bakiyeGizliMi(b), true); assert.deepEqual(Object.entries(b), []); assert.equal(E.bakiyeMetni(b), "gizli");
  assert.equal(E.bakiyeYonu(b), 0);
});
ok("gizli işareti: tutar null + liste → gizli; liste yokken eksik tutar gizli SAYILMAZ (eski kayıt — bugünkü davranış)", () => {
  assert.equal(E.cariTutarGizliMi(gizli("g", { tutar: null })), true);
  assert.equal(E.cariTutarGizliMi({ id: "x", yon: "Borç" }), false);
  assert.equal(E.cariTutarGizliMi(acik("a", 0)), false);
  assert.equal(E.cariTutarGizliMi({ ...acik("a", 5), gizliAlanlar: ["tutar"] }), false, "değer varsa (yetkili yerel düzenleme) gizli değil");
});
ok("defter kapsamı: gizli satır Resmi'deyse Genel bakiyesi hesaplanır, Resmi / Tümü gizli", () => {
  const c = { hareketler: [acik("a", 100), gizli("g", { defter: "Resmi" })] };
  assert.deepEqual({ ...E.cariBakiyeleri(c, "Genel") }, { TRY: 100 });
  assert.equal(E.bakiyeGizliMi(E.cariBakiyeleri(c, "Resmi")), true);
  assert.equal(E.bakiyeGizliMi(E.cariBakiyeleri(c)), true);
});
ok("yardımcılar işareti taşır: bakiyeAyir, bakiyeleriTopla, bakiyeEksi", () => {
  const g = E.gizliBakiye();
  const a = E.bakiyeAyir(g); assert.equal(E.bakiyeGizliMi(a.alacak), true); assert.equal(E.bakiyeGizliMi(a.borc), true);
  assert.equal(E.bakiyeGizliMi(E.bakiyeleriTopla([{ TRY: 5 }, g])), true);
  assert.deepEqual({ ...E.bakiyeleriTopla([{ TRY: 5 }, { TRY: 2.5 }]) }, { TRY: 7.5 });
  assert.equal(E.bakiyeGizliMi(E.bakiyeEksi(g)), true); assert.deepEqual(E.bakiyeEksi({ TRY: 5 }), { TRY: -5 });
});
ok("cariTutarMetni: NaN / yok → 'gizli'; sayı biçimli", () => {
  assert.equal(E.cariTutarMetni(NaN, "₺"), "gizli"); assert.equal(E.cariTutarMetni(undefined, "₺"), "gizli");
  assert.equal(E.cariTutarMetni(1234.5, "₺"), `${(1234.5).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`);
  assert.equal(E.cariTutarMetni(0, "₺"), "0 ₺");
});
ok("cari raporu: gizli bakiyede alacak / verecek de gizli (boş = 'bakiye 0' sanılmaz)", () => {
  const r = E.cariRaporu({ id: "c1", unvan: "X", tip: "Müşteri", hareketler: [acik("a", 100), gizli("g")] }, [], { bugun: "2026-12-16" });
  assert.equal(E.bakiyeGizliMi(r.bakiye), true); assert.equal(E.bakiyeGizliMi(r.alacak), true); assert.equal(E.bakiyeGizliMi(r.verecek), true);
});
ok("yük (035): gizli açıklama yüke GİRMEZ; gizli değilse eskisi gibi (boş → null)", () => {
  const cikar = (h) => E.TABLO_SEMA.cariler.cocuklar.find((c) => c.tablo === "cari_hareketleri").cikar({ id: "c1", hareketler: [h] })[0];
  assert.equal("aciklama" in cikar(gizli("g")), false);
  assert.equal(cikar(acik("a", 1)).aciklama, null);
  assert.equal(cikar(acik("a", 1, { aciklama: "not" })).aciklama, "not");
});
ok("maskeli okuma sırası: tarih azalan, kimlik artan (REST order=tarih.desc,id.asc ile aynı)", () => {
  const l = [{ id: "b", tarih: "2026-01-02" }, { id: "a", tarih: "2026-01-02" }, { id: "c", tarih: "2026-02-01" }, { id: "d", tarih: "" }];
  assert.deepEqual(l.sort(E.cariHareketSirasi).map((x) => x.id), ["c", "a", "b", "d"]);
});
// 17 Aralık (M7b1-fk): kasa / çek / fiş kaydı aynı sözleşmeyle maskelenir; genel yardımcı ve defter onarımı.
ok("alanGizliMi / cariMaliAlanGizliMi: değer yok + sunucu gizli dedi → gizli; değer varsa ya da liste yoksa gizli değil", () => {
  const kasa = { id: "k", yon: "Giriş", gizliAlanlar: ["aciklama", "karsiTutar", "tutar"] };
  assert.equal(E.alanGizliMi(kasa, "tutar"), true); assert.equal(E.alanGizliMi(kasa, "kur"), false);
  assert.equal(E.cariMaliAlanGizliMi(kasa, ["kur", "karsiTutar"]), true); assert.equal(E.cariMaliAlanGizliMi(kasa), true);
  assert.equal(E.alanGizliMi({ id: "k", tutar: 0, gizliAlanlar: ["tutar"] }, "tutar"), false, "açık sıfır gizli sayılmaz");
  assert.equal(E.alanGizliMi({ id: "k" }, "tutar"), false, "listesiz eksik tutar gizli sayılmaz (eski kayıt)");
});
ok("defter onarımı (077): maskeli hareket defter kopyasından DOLDURULMAZ; maskesiz hareket eskisi gibi onarılır", () => {
  const defter = [{ id: "F1", cariHareketleri: [{ id: "g", tutar: 500, kdvTutari: 90, islemTipi: "Satış" }, { id: "a", tutar: 7, islemTipi: "Alış" }] }];
  const cariler = [{ id: "c1", hareketler: [gizli("g", { gizliAlanlar: ["tutar", "ek.kdvTutari", "aciklama"] }), { id: "a", yon: "Borç", tutar: 7 }] }];
  const r = E.defterdenEksikAlanlariTamamla(cariler, [], defter);
  const g = r.cariler[0].hareketler[0]; const a = r.cariler[0].hareketler[1];
  assert.equal(g.tutar, undefined); assert.equal(g.kdvTutari, undefined); assert.equal(g.islemTipi, undefined, "maskeli satır hiç onarılmaz");
  assert.equal(a.islemTipi, "Alış", "maskesiz satır eskisi gibi");
  assert.equal(r.cariSayi, 1);
});
ok("defter onarımı: maskeli defter kopyasının gizliAlanlar listesi harekete TAŞINMAZ", () => {
  const defter = [{ id: "F1", cariHareketleri: [{ id: "a", yon: "Borç", gizliAlanlar: ["tutar"], islemTipi: "Satış" }] }];
  const cariler = [{ id: "c1", hareketler: [{ id: "a", yon: "Borç", tutar: 7 }] }];
  const h = E.defterdenEksikAlanlariTamamla(cariler, [], defter).cariler[0].hareketler[0];
  assert.equal(h.gizliAlanlar, undefined); assert.equal(h.islemTipi, "Satış"); assert.equal(h.tutar, 7);
});
// 7b-1 (17 Aralık, 937): gizli ≠ bozuk. Gizli değer toplamlara 0 olarak girmez; gerçek bozuk veri "hatalı veri" diye ayrı görünür.
ok("tutarDurumu: gizli / bozuk / tamam; boş (gizli değil) bugünkü gibi tamam", () => {
  assert.equal(E.tutarDurumu(gizli("g")), "gizli");
  assert.equal(E.tutarDurumu(acik("a", 12.5)), "tamam");
  assert.equal(E.tutarDurumu(acik("a", 0)), "tamam", "açık sıfır bozuk değil");
  assert.equal(E.tutarDurumu(acik("a", "abc")), "bozuk");
  assert.equal(E.tutarDurumu(acik("a", NaN)), "bozuk", "gizli işareti olmayan NaN gizli SAYILMAZ");
  assert.equal(E.tutarDurumu({ id: "x", yon: "Borç" }), "tamam", "listesiz eksik tutar: eski kayıt, bugünkü davranış");
  assert.equal(E.tutarDurumu({ id: "x", tutar: "" }), "tamam");
  assert.equal(E.tutarDurumu({ id: "k", karsiTutar: undefined, gizliAlanlar: ["karsiTutar"] }, "karsiTutar"), "gizli");
  assert.equal(E.tutarDurumu({ ...acik("a", 5), gizliAlanlar: ["tutar"] }), "tamam", "değer varsa gizli sayılmaz");
});
ok("durumBirlestir: gizli > bozuk > tamam", () => {
  assert.equal(E.durumBirlestir("tamam", "tamam"), "tamam");
  assert.equal(E.durumBirlestir("tamam", "bozuk"), "bozuk");
  assert.equal(E.durumBirlestir("bozuk", "gizli"), "gizli");
  assert.equal(E.durumBirlestir(undefined, "tamam"), "tamam");
});
ok("gizliToplamEkle: gizli / bozuk toplama girmez, kısmi toplam gösterilmez; gizli yoksa toplam aynen", () => {
  const l = (xs) => xs.reduce((acc, h) => E.gizliToplamEkle(acc, E.tutarDurumu(h), h.tutar), undefined);
  const bic = (v) => `${v} ₺`;
  assert.deepEqual(l([acik("a", 100), acik("b", 30)]), { toplam: 130, durum: "tamam" });
  assert.equal(E.gizliToplamMetni(l([acik("a", 100), acik("b", 30)]), bic), "130 ₺");
  const g = l([acik("a", 100), gizli("g")]);
  assert.equal(g.durum, "gizli"); assert.equal(E.gizliToplamMetni(g, bic), "gizli", "100 ₺ (kısmi) DEĞİL, 0 DEĞİL");
  const b = l([acik("a", 100), acik("b", "abc")]);
  assert.equal(b.durum, "bozuk"); assert.equal(E.gizliToplamMetni(b, bic), E.BOZUK_HUCRE);
  assert.equal(E.BOZUK_HUCRE, "hatalı veri");
  assert.equal(E.gizliToplamMetni(l([acik("b", "abc"), gizli("g")]), bic), "gizli", "ikisi birden: gizli öncelikli");
  assert.equal(E.gizliToplamMetni(undefined, bic), "0 ₺", "boş liste: 0 (eski davranış)");
  const once = { toplam: 5, durum: "tamam" }; E.gizliToplamEkle(once, "gizli"); assert.deepEqual(once, { toplam: 5, durum: "tamam" }, "saf: girdi değişmez");
});
ok("hesaplanamazMetni / kapsamTutarDurumu / cariTutarMetni: NaN tek başına 'gizli' demez — neden kaynaktan", () => {
  assert.equal(E.hesaplanamazMetni("gizli"), "gizli"); assert.equal(E.hesaplanamazMetni("bozuk"), "hatalı veri");
  assert.equal(E.kapsamTutarDurumu([acik("a", 1), acik("b", "x")]), "bozuk");
  assert.equal(E.kapsamTutarDurumu([acik("a", 1), gizli("g"), acik("b", "x")]), "gizli");
  assert.equal(E.kapsamTutarDurumu([]), "tamam");
  assert.equal(E.cariTutarMetni(NaN, "₺", "bozuk"), "hatalı veri"); assert.equal(E.cariTutarMetni(NaN, "₺", "gizli"), "gizli");
  assert.equal(E.cariTutarMetni(NaN, "₺"), "gizli", "durum verilmezse eski etiket");
});
ok("sayı süzgeci (245 raporKolonAra): gizli hücre 'bilinemez' — ne eşleşir ne elenir; gizli değilse eski süzgeç", () => {
  const sat = [{ k: 1, t: 50 }, { k: 2, t: 500 }, { k: 3, t: E.RAPOR_GIZLI_SAYI }, { k: 4, t: null }];
  const al = [{ anahtar: "t", tip: "sayi" }];
  assert.deepEqual(E.raporKolonAra(sat, al, { t: ">100" }).map((r) => r.k), [2, 3]);
  assert.deepEqual(E.raporKolonAra(sat, al, { t: "<100" }).map((r) => r.k), [1, 3, 4], "null eskisi gibi 0 sayılır; gizli 0 sayılmaz");
  assert.deepEqual(E.raporKolonAra(sat, al, { t: "" }).map((r) => r.k), [1, 2, 3, 4]);
});
ok("tumFisleriTopla: toplamDurumu tek kaynak — gizli kalemli fiş 'gizli', bozuk 'bozuk', gizli yoksa 'tamam' ve toplam aynen", () => {
  const c = (h) => [{ id: "c1", unvan: "X", tip: "Müşteri", hareketler: h }];
  const f1 = E.tumFisleriTopla(c([acik("a", 100, { fisNo: "SF-1" }), acik("b", 20, { fisNo: "SF-1" })]), [])[0];
  assert.equal(f1.toplam, 120); assert.equal(f1.toplamDurumu, "tamam");
  assert.equal(E.tumFisleriTopla(c([acik("a", 100, { fisNo: "SF-2" }), gizli("g", { fisNo: "SF-2" })]), [])[0].toplamDurumu, "gizli");
  assert.equal(E.tumFisleriTopla(c([acik("a", 100, { fisNo: "SF-3" }), acik("b", "x", { fisNo: "SF-3" })]), [])[0].toplamDurumu, "bozuk");
});
console.log(`birim-cari-bakiye-gizli: ${n}/${n}`);
