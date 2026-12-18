// BİRİM TESTİ — 7a ÜCRET / MAAŞ GİZLİLİĞİ İSTEMCİ YARDIMCILARI (1.744.955; YALNIZ YEREL; sunucu M11, plan wplan 247)
//
// Kullanıcı (17 Aralık): "Eksik/gizli maaş sıfıra dönüşmesin; tahakkuk tekrar gönderimde iki kez yazılmasın. Tanımlar, personel, arşiv/çöp,
// günlük, cihaz kopyaları ve çıktılardaki ilgili maaş/ücret yollarını koru."
//   G — gizli yol tanıma (Tanımlar `__gizliAlanlar`, ürün `gizliAlanlar`), giriş kutusu (boş → null, sayı değil → yazma yok; 0 DEĞİL).
//   T — bekleyen Tanımlar yazmasının yerel kopyası: sunucu ücreti gizliyorsa yerel kopyadaki maaş / ücret / işçilik atılır.
//   S — maaş şeridi (sunucu durum listesinden): yük TUTARSIZ, eksik / bozuk / sıfır ayrı liste, aynı ay / kişi için aynı istek kimliği.
//   H — hesaplar: ürün maliyeti ve finans mamul değeri gizli ücrette NaN / gizli (0 değil); şablon / reçete kopyalama gizli ücreti ezmez.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("G — gizli yol tanıma, giriş kutusu");
const tGizli = { bolumler: [{ id: "b1", personel: [{ cariId: "p1" }] }], araProsesler: [{ id: "a1", ad: "Kenar" }], receteSablonlari: [{ id: "s1" }],
  __gizliAlanlar: ["bolumler[b1].personel[p1].maas", "araProsesler[a1].ucret", "receteSablonlari[s1].iscilik"] };
bekle("maaş gizli (yol işaretli)", E.maasGizliMi(tGizli, "b1", "p1"), true);
bekle("başka kişi gizli değil", E.maasGizliMi(tGizli, "b1", "p2"), false);
bekle("ara proses ücreti gizli", E.araUcretGizliMi(tGizli, "a1"), true);
bekle("şablon işçiliği gizli", E.sablonIscilikGizliMi(tGizli, "s1"), true);
bekle("işaretsiz Tanımlar: hiçbiri gizli değil", [E.maasGizliMi({}, "b1", "p1"), E.araUcretGizliMi(null, "a1")], [false, false]);
bekle("ürün: proses_ucretleri işaretli → gizli", E.urunUcretGizliMi({ gizliAlanlar: ["proses_ucretleri", "ek.araProsesUcretleri"] }), true);
bekle("ürün: yalnız alış fiyatı işaretli → ücret gizli değil", E.urunUcretGizliMi({ gizliAlanlar: ["alis_fiyati"] }), false);
bekle("giriş: boş → null (açık temizleme, 0 DEĞİL)", E.ucretGirdisi("  "), null);
bekle("giriş: virgüllü sayı", E.ucretGirdisi("12500,5"), 12500.5);
bekle("giriş: 0 → 0 (bilinçli sıfır)", E.ucretGirdisi("0"), 0);
bekle("giriş: sayı değil → undefined (yazma yok)", E.ucretGirdisi("abc"), undefined);
bekle("giriş: eksi → undefined", E.ucretGirdisi("-5"), undefined);
const Y = (yet, rol = "Kullanıcı") => ({ girisAktifMi: true }, { rol, yetkiler: yet });
const tn = { girisAktifMi: true };
bekle("yazma: gor + tanimla → evet", E.ucretYazabilirMi(tn, { rol: "Kullanıcı", yetkiler: { ucret: { gor: true, tanimla: true } } }), true);
bekle("yazma: yalnız gor → hayır", E.ucretYazabilirMi(tn, { rol: "Kullanıcı", yetkiler: { ucret: { gor: true } } }), false);
bekle("yazma: yalnız tanimla → hayır", E.ucretYazabilirMi(tn, { rol: "Kullanıcı", yetkiler: { ucret: { tanimla: true } } }), false);
bekle("yazma: Yönetici → evet", E.ucretYazabilirMi(tn, { rol: "Yönetici" }), true);
void Y;

console.log("T — bekleyen Tanımlar yerel kopyası");
const yerel = { bolumler: [{ id: "b1", ad: "Kesim", personel: [{ cariId: "p1", maas: 15000 }, { cariId: "p9", maas: 1 }] }],
  araProsesler: [{ id: "a1", ad: "Kenar", ucret: 3 }], receteSablonlari: [{ id: "s1", iscilik: { prosesUcretleri: { K: 5 } } }], renkler: ["Siyah"] };
const m = E.tanimYerelUcretMaskele(yerel, tGizli);
bekle("sunucu gizliyor → yerel maaşlar (listede olmayan kişi dahil) atılır", m.bolumler[0].personel, [{ cariId: "p1" }, { cariId: "p9" }]);
bekle("ara proses ücreti / şablon işçiliği atılır; mali olmayan alan aynen", ["ucret" in m.araProsesler[0], "iscilik" in m.receteSablonlari[0], m.renkler], [false, false, ["Siyah"]]);
bekle("işaret listesi sunucununki", m.__gizliAlanlar, tGizli.__gizliAlanlar);
bekle("girdi değişmez", yerel.bolumler[0].personel[0].maas, 15000);
bekle("sunucu gizlemiyor (ücret gören) → aynen", E.tanimYerelUcretMaskele(yerel, { __gizliAlanlar: [] }), yerel);
bekle("sunucu yalnız kullanıcı alanını gizliyor → aynen", E.tanimYerelUcretMaskele(yerel, { __gizliAlanlar: ["kullanicilar[k1].eposta"] }), yerel);

console.log("S — maaş şeridi (sunucu durum listesi)");
const liste = [
  { bolumId: "b1", cariId: "p1", maasAnahtari: "MAAS-2026-12-0007", durum: "bekliyor" },
  { bolumId: "b1", cariId: "p2", maasAnahtari: "MAAS-2026-12-0008", durum: "bekliyor", tutar: 12500 },
  { bolumId: "b1", cariId: "p3", maasAnahtari: "MAAS-2026-12-0009", durum: "eksik" },
  { bolumId: "b1", cariId: "p4", maasAnahtari: "MAAS-2026-12-0010", durum: "sifir" },
  { bolumId: "b1", cariId: "p5", maasAnahtari: "MAAS-2026-12-0011", durum: "yazildi", fisNo: "MAŞ-1" },
];
const cariler = ["p1", "p2", "p3", "p4", "p5"].map((id) => ({ id, unvan: `Usta ${id}` }));
const tanimlar = { bolumler: [{ id: "b1", ad: "Kesimhane", personel: [] }], firmaBilgileri: {} };
const istekler = {};
const s1 = E.maasDurumundanSerit(liste, { ay: "2026-12", ayAdi: "Aralık 2026", cariler, tanimlar, istekler });
bekle("bekleyen: yalnız 'bekliyor' (yazılmış yok)", s1.bekleyen.map((x) => x.cariId), ["p1", "p2"]);
bekle("eksik: tanımsız ve sıfır adlarıyla (yazılmaz)", s1.eksik.map((x) => [x.ad, x.durum]), [["Usta p3", "eksik"], ["Usta p4", "sifir"]]);
bekle("cari satırında TUTAR YOK (sunucu koyar)", s1.bekleyen.map((x) => "tutar" in x.h), [false, false]);
bekle("tutar yalnız sunucu gönderdiyse (ücret gören) gösterim alanında", s1.bekleyen.map((x) => x.tutar), [undefined, 12500]);
bekle("fiş no = ay / kişi anahtarı", s1.bekleyen[0].h.fisNo, "MAAS-2026-12-0007");
const s2 = E.maasDurumundanSerit(liste, { ay: "2026-12", ayAdi: "Aralık 2026", cariler, tanimlar, istekler });
bekle("yeniden okumada aynı ay / kişi için AYNI istek kimliği", s2.bekleyen.map((x) => x.istek), s1.bekleyen.map((x) => x.istek));
bekle("yetkisizlik tanıma (42501)", [E.maasYetkisizMi({ kod: "42501" }), E.maasYetkisizMi(new Error("ağ"))], [true, false]);

console.log("H — hesaplar (gizli ≠ 0)");
const urunGizli = { id: "u", ad: "Bot", kategori: "Mamul", variants: [{ renk: "Siyah", beden: "40" }], recete: [{ mamulRenk: "Siyah", hammaddeUrunId: "h", miktar: 1, proses: "Kesim" }],
  gizliAlanlar: ["proses_ucretleri", "ek.araProsesUcretleri"] };
const hm = { id: "h", ad: "Deri", alisFiyati: 10, birim: "dm²" };
const r = E.urunMaliyetHesabi(urunGizli, { tumUrunler: [urunGizli, hm], tanimlarProsesler: [{ ad: "Kesim" }] });
bekle("maliyet: işçilik gizli → NaN, tam maliyet null, gizli işaretli, 'girilmemiş' YOK",
  [Number.isNaN(r.iscilik), r.tamTL, r.gizli, r.eksikler.includes("işçilik ücreti girilmemiş"), r.eksikler.includes("işçilik ücreti gizli")], [true, null, true, false, true]);
const urunAcik = { ...urunGizli, gizliAlanlar: [], prosesUcretleri: { Kesim: 2 } };
const r2 = E.urunMaliyetHesabi(urunAcik, { tumUrunler: [urunAcik, hm], tanimlarProsesler: [{ ad: "Kesim" }] });
bekle("maliyet: görünür ücret → aynen toplanır", [r2.iscilik, r2.gizli], [2, undefined]);
const urunUcretsiz = { ...urunGizli, gizliAlanlar: [] };
const r3 = E.urunMaliyetHesabi(urunUcretsiz, { tumUrunler: [urunUcretsiz, hm], tanimlarProsesler: [{ ad: "Kesim" }] });
bekle("maliyet: ücret gerçekten yok (gizli değil) → 'girilmemiş', gizli değil", [r3.eksikler.includes("işçilik ücreti girilmemiş"), r3.gizli], [true, undefined]);
const fd = E.finansMamulBirimDegeri(urunGizli, "Siyah", "40", "maliyet", [hm], { TRY: 1 }, [], {});
bekle("finans mamul değeri: işçilik gizli → NaN + gizli, 'işçilik yok' değil", [Number.isNaN(fd.tl), fd.gizli, fd.iscilikYok], [true, true, false]);
const sablon = { id: "s", satirlar: [], iscilik: { prosesUcretleri: { Kesim: 7 }, araProsesUcretleri: { a1: 1 } } };
const su = E.sablonuUruneUygula(sablon, { ...urunGizli, recete: [] }, {});
bekle("şablon: hedefin ücreti gizli → ücret KOPYALANMAZ (bilinmeyen değer ezilmez)", ["prosesUcretleri" in (su.ekAlanlar || {}), "araProsesUcretleri" in (su.ekAlanlar || {})], [false, false]);
const su2 = E.sablonuUruneUygula(sablon, { ...urunAcik, prosesUcretleri: {}, recete: [] }, {});
bekle("şablon: görünür + yetkili (tanımlar tabanı yok = girişsiz) → kopyalanır", (su2.ekAlanlar || {}).prosesUcretleri, { Kesim: 7 });

console.log("K — 956: kullanıcı geçişi, maliyet onayı, satış önerisi");
const tAcik = { bolumler: [{ id: "b1", personel: [{ cariId: "p1", maas: 17500 }, { cariId: "p2" }] }], araProsesler: [{ id: "a1", ucret: 3 }, { id: "a2" }],
  receteSablonlari: [{ id: "s1", iscilik: { prosesUcretleri: { K: 5 } } }], renkler: ["Siyah"] };
const tAt = E.tanimUcretDegerleriniAt(tAcik);
bekle("geçiş: maaş / ara ücret / şablon işçiliği atılır, öteki alanlar kalır",
  [tAt.bolumler[0].personel, tAt.araProsesler, tAt.receteSablonlari, tAt.renkler], [[{ cariId: "p1" }, { cariId: "p2" }], [{ id: "a1" }, { id: "a2" }], [{ id: "s1" }], ["Siyah"]]);
bekle("geçiş: kaynak nesne değişmez", tAcik.bolumler[0].personel[0].maas, 17500);
const tBos = { bolumler: [{ id: "b1", personel: [{ cariId: "p1" }] }] };
bekle("geçiş: atılacak değer yoksa aynı nesne döner (yazma tetiklenmez)", E.tanimUcretDegerleriniAt(tBos) === tBos, true);
bekle("geçiş: null / boş güvenli", [E.tanimUcretDegerleriniAt(null), E.tanimUcretDegerleriniAt(undefined)], [null, undefined]);
const onay = { tarih: "2026-12-01T10:00:00.000Z", kim: "Yönetici", tamTL: 321.5 };
bekle("onay: tutar sunucuda gizli (işaretli, tamTL yok) → 'gizli', 0 / eskidi DEĞİL",
  E.maliyetOnayDurumu({ maliyetOnay: { tarih: onay.tarih, kim: "Yönetici" }, gizliAlanlar: ["ek.maliyetOnay.tamTL"] }, null).durum, "gizli");
bekle("onay: hesap gizli (ücret gizli) → 'gizli', tutar dönmez",
  JSON.stringify(E.maliyetOnayDurumu({ maliyetOnay: onay }, { gizli: true, tamTL: NaN })).includes("321"), false);
bekle("onay: görünür ve aynı → ok", E.maliyetOnayDurumu({ maliyetOnay: onay }, { tamTL: 321.5 }).durum, "ok");
bekle("onay: tamTL yok ama işaret yok → gizli sayılmaz (eski kayıt; mevcut davranış korunur)", E.maliyetOnayDurumu({ maliyetOnay: { tarih: onay.tarih } }, { tamTL: 300 }).durum !== "gizli", true);
bekle("satış önerisi: gizli maliyet (NaN) → NaN, 0 DEĞİL", Number.isNaN(E.marjlaSatisFiyati(NaN, 30)), true);
bekle("satış önerisi: maliyet 0 / yok → 0 (eski davranış)", [E.marjlaSatisFiyati(0, 30), E.marjlaSatisFiyati(null, 30)], [0, 0]);
bekle("satış önerisi: görünür maliyet aynen", E.marjlaSatisFiyati(70, 30) > 70, true);

console.log(hata ? "BİRİM 7a-ucret: HATA" : "BİRİM 7a-ucret: TEMİZ");
process.exit(hata);
