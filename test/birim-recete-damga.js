// BİRİM TESTİ — REÇETE KAYDINDA KİMLİK TEMİZLİĞİ (A3-R2, yalnız yerel dal, 1.744.904; 1.744.903'teki "ad → kimlik damgası" KALDIRILDI)
//
// Kullanıcı (12 Aralık, A3-R2): "Yeni satırda proses ve birim kimlikle seçilsin. Addan proses kimliği bulma kalıcı yöntem olmasın. Ürün kartı
// ve Modelhane aynı doğrulamayı kullansın. Eksik kimlikli kayıt taslak olarak tutulabilir; fakat doğrulanmış reçete gibi gösterilmesin ve
// üretimde kullanılamasın." 903'te `receteKimlikDamgasi` değişen satıra proses ADINDAN tek kaydın kimliğini yazıyordu; artık kimlik yalnız
// SEÇİCİDEN gelir (ürün kartı / Modelhane / doğrulama ekranı). Bu işlev kayıt sınırında yalnız BAYAT kimliği temizler:
//   - proses boşsa, kimlik Tanımlar'da yoksa ya da kimliğin adı satırdaki adla tutmuyorsa prosesId SİLİNİR (taslak; sunucu kabul eder,
//     doğrulama ekranı adaylarıyla seçtirir, üretimde kullanılamaz);
//   - kimliksiz satıra ad ne olursa olsun kimlik YAZILMAZ (tek adaylı ad dahil);
//   - birim adı değişen satırın birimId'si silinir;
//   - hammaddesiz proses / ara proses bağı eşlemelerinde geçersiz girdi silinir, yeni eşleme türetilmez;
//   - değişmeyen satıra dokunulmaz; hiçbir şey değişmezse aynı nesne döner.
const { receteKimlikDamgasi } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
console.log("Reçete kimlik temizliği (ad → kimlik türetmesi yok)");
const P = [{ id: "p-kesim", ad: "Kesim" }, { id: "p-boya1", ad: "Boya" }, { id: "p-boya2", ad: "boya " }, { id: "p-saya", ad: "Saya" }];
const ARA = [{ id: "a-nakis", ad: "Nakış" }];
const eski = { id: "u", recete: [
  { id: "s1", proses: "Kesim", prosesId: "p-kesim", hammaddeUrunId: "h", miktar: 1, birim: "Metre", birimId: "b-m" },
  { id: "s2", proses: "Saya", hammaddeUrunId: "h", miktar: 2, birim: "Metre", birimId: "b-m" },
] };

bekle("değişiklik yok → aynı nesne", receteKimlikDamgasi(eski, eski, P, ARA) === eski, true);

let y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], miktar: 3 }] };
let r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("değişen kimliksiz satır, adı TEK kayda çıksa da → kimlik YAZILMAZ (taslak kalır)", "prosesId" in r.recete[1], false);
bekle("değişen satır yalnız miktar → hiçbir alan değişmez, aynı nesne", r === y, true);
bekle("miktar değişince birimId korunur (birim adı aynı)", r.recete[1].birimId, "b-m");

y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], birim: "Santimetre" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("birim adı değişti → birimId silinir", "birimId" in r.recete[1], false);

y = { ...eski, recete: [...eski.recete, { id: "s3", proses: "Kesim", hammaddeUrunId: "h", miktar: 1, birim: "Metre" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("yeni satır seçicisiz (yalnız ad) → kimlik YOK", "prosesId" in r.recete[2], false);

y = { ...eski, recete: [...eski.recete, { id: "s3", proses: "Kesim", prosesId: "p-kesim", hammaddeUrunId: "h", miktar: 1, birim: "Metre", birimId: "b-m" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("yeni satır seçiciden kimlikli → aynen (aynı nesne)", r === y, true);

y = { ...eski, recete: [...eski.recete, { id: "s3", proses: "Boya", prosesId: "p-boya2", hammaddeUrunId: "h", miktar: 1 }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("adı aynı iki kayıttan bilinçle seçilmiş kimlik korunur", r.recete[2].prosesId, "p-boya2");

y = { ...eski, recete: [{ ...eski.recete[0], proses: "Saya" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("proses adı değişti, kimlik eski kayıtta (Kesim) → kimlik SİLİNİR, yeni adın kimliği türetilmez", "prosesId" in r.recete[0], false);

y = { ...eski, recete: [{ ...eski.recete[0], proses: "Saya", prosesId: "p-saya" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("seçici ad + kimliği birlikte değiştirdi → korunur", r.recete[0].prosesId, "p-saya");

y = { ...eski, recete: [{ ...eski.recete[0], prosesId: "p-yok" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("Tanımlar'da olmayan kimlik → silinir (bayat kimlik gönderilmez)", "prosesId" in r.recete[0], false);

y = { ...eski, recete: [{ ...eski.recete[0], proses: "" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("proses boşaltıldı → kimlik silinir", "prosesId" in r.recete[0], false);

y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], proses: "Nakış" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("ara proses adı, kimliksiz → kimlik türetilmez", "prosesId" in r.recete[1], false);
y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], proses: "Nakış", prosesId: "a-nakis" }] };
bekle("ara proses seçiciden kimlikli → korunur (sunucu ayrıca karar verir)", receteKimlikDamgasi(y, eski, P, ARA).recete[1].prosesId, "a-nakis");

y = { ...eski, receteEkProsesler: ["Kesim", "Boya"] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("hammaddesiz proses yalnız adla → eşleme TÜRETİLMEZ (aynı nesne; taslak)", r === y, true);
const y2 = { ...y, receteEkProsesKimlik: { Kesim: "p-kesim", Boya: "p-boya1" } };
bekle("hammaddesiz proses: geçerli eşleme korunur → aynı nesne", receteKimlikDamgasi(y2, y2, P, ARA) === y2, true);
const y3 = { ...y, receteEkProsesKimlik: { Kesim: "p-saya", Boya: "p-boya1", Eski: "p-kesim" } };
bekle("hammaddesiz proses: adıyla tutmayan / listede olmayan eşleme silinir", receteKimlikDamgasi(y3, y3, P, ARA).receteEkProsesKimlik, { Boya: "p-boya1" });

const yA = { ...eski, araProsesEklentileri: { Kesim: ["a-nakis"] }, araProsesAsilKimlik: { Kesim: "p-kesim", Saya: "p-saya" } };
bekle("ara proses bağı: bağı kalmayan asıl kimlik girdisi silinir, bağlı olan korunur", receteKimlikDamgasi(yA, yA, P, ARA).araProsesAsilKimlik, { Kesim: "p-kesim" });

const yeniUrun = { id: "n", recete: [{ id: "t1", proses: "Kesim", hammaddeUrunId: "h", miktar: 1 }, { id: "t2", proses: "Saya", prosesId: "p-saya", hammaddeUrunId: "h", miktar: 1 }] };
r = receteKimlikDamgasi(yeniUrun, null, P, ARA);
bekle("yeni ürün (eski yok): kimliksiz satır kimliksiz kalır, kimlikli satır korunur", [("prosesId" in r.recete[0]), r.recete[1].prosesId], [false, "p-saya"]);
bekle("reçetesiz ürün aynen döner", receteKimlikDamgasi({ id: "z" }, null, P, ARA).id, "z");
process.exit(hata);
