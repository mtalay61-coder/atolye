// BİRİM TESTİ — REÇETE KAYDINDA KİMLİK DAMGASI (A3-R, yalnız yerel dal, 1.744.903)
//
// Kullanıcı (12 Aralık): "Reçete doğrulaması zorunlu olsun ... İlgili alan değişirse yeni sürüm yeniden doğrulansın." ve kimlik kuralı
// "seçimler kimlik taşır, ad yalnız gösterim; belirsizlikte kayıt durur". Ürün kartındaki reçete düzenleyicisi prosesi ADLA seçer; sunucu
// (M2284) adıyla çelişen prosesId'yi reddeder. `receteKimlikDamgasi` kayıt sınırında yalnız DEĞİŞEN / YENİ satıra dokunur:
//   - proses adı Tanımlar'da TEK kayda çıkıyorsa onun kimliği yazılır; iki kayda çıkıyorsa (belirsiz) ya da hiç yoksa kimlik SİLİNİR —
//     kayıt sunucuda M2284 ile durur (belirsizlikte kayıt durur; tahmin yok);
//   - var olan prosesId hâlâ aynı adlı kayda gidiyorsa korunur (ad aynı iki kayıttan biri bilinçle seçilmişse bozulmaz);
//   - birim adı değişen satırın birimId'si silinir (eski kimlik yeni adla çelişmesin; sürüm yeniden doğrulanır);
//   - değişmeyen satıra dokunulmaz; hiçbir şey değişmezse aynı nesne döner.
const { receteKimlikDamgasi } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
console.log("Reçete kimlik damgası");
const P = [{ id: "p-kesim", ad: "Kesim" }, { id: "p-boya1", ad: "Boya" }, { id: "p-boya2", ad: "boya " }, { id: "p-saya", ad: "Saya" }];
const ARA = [{ id: "a-nakis", ad: "Nakış" }];
const eski = { id: "u", recete: [
  { id: "s1", proses: "Kesim", prosesId: "p-kesim", hammaddeUrunId: "h", miktar: 1, birim: "Metre", birimId: "b-m" },
  { id: "s2", proses: "Saya", hammaddeUrunId: "h", miktar: 2, birim: "Metre", birimId: "b-m" },
] };

bekle("değişiklik yok → aynı nesne", receteKimlikDamgasi(eski, eski, P, ARA) === eski, true);

let y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], miktar: 3 }] };
let r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("değişen satır: tek adlı proses → prosesId yazılır", r.recete[1].prosesId, "p-saya");
bekle("değişmeyen satır aynı nesne", r.recete[0] === eski.recete[0], true);
bekle("miktar değişince birimId korunur (birim adı aynı)", r.recete[1].birimId, "b-m");

y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], birim: "Santimetre" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("birim adı değişti → birimId silinir", "birimId" in r.recete[1], false);

y = { ...eski, recete: [...eski.recete, { id: "s3", proses: "Boya", hammaddeUrunId: "h", miktar: 1, birim: "Metre" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("yeni satır, adı aynı iki proses (Boya / 'boya ') → kimlik YOK (belirsiz; sunucu kaydı M2284 ile durdurur)", "prosesId" in r.recete[2], false);

y = { ...eski, recete: [...eski.recete, { id: "s3", proses: "Boya", prosesId: "p-boya2", hammaddeUrunId: "h", miktar: 1 }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("belirsiz adda bilinçli seçilmiş kimlik korunur", r.recete[2].prosesId, "p-boya2");

y = { ...eski, recete: [{ ...eski.recete[0], proses: "Saya" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("proses adı değişti → eski kimlik (Kesim) yerine yeni adın tek kaydı", r.recete[0].prosesId, "p-saya");

y = { ...eski, recete: [{ ...eski.recete[0], proses: "Yok böyle" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("Tanımlar'da olmayan ad → kimlik silinir (sunucu kaydı M2284 ile durdurur; bayat kimlik gönderilmez)", "prosesId" in r.recete[0], false);

y = { ...eski, recete: [{ ...eski.recete[0], proses: "" }, eski.recete[1]] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("proses boşaltıldı → kimlik silinir", "prosesId" in r.recete[0], false);

y = { ...eski, recete: [eski.recete[0], { ...eski.recete[1], proses: "Nakış" }] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("ara proses adı → ara proses kimliği (sunucu 'ara proses' diye durdurur)", r.recete[1].prosesId, "a-nakis");

y = { ...eski, receteEkProsesler: ["Kesim", "Boya"] };
r = receteKimlikDamgasi(y, eski, P, ARA);
bekle("hammaddesiz proses: tek adlı → eşlenir, belirsiz → eşlenmez", r.receteEkProsesKimlik, { Kesim: "p-kesim" });
const y2 = { ...y, receteEkProsesKimlik: { Kesim: "p-kesim", Boya: "p-boya1" } };
bekle("hammaddesiz proses: geçerli eşleme korunur → aynı nesne", receteKimlikDamgasi(y2, y2, P, ARA) === y2, true);

const yeniUrun = { id: "n", recete: [{ id: "t1", proses: "Kesim", hammaddeUrunId: "h", miktar: 1 }] };
bekle("yeni ürün (eski yok) → bütün satırlar damgalanır", receteKimlikDamgasi(yeniUrun, null, P, ARA).recete[0].prosesId, "p-kesim");
bekle("reçetesiz ürün aynen döner", receteKimlikDamgasi({ id: "z" }, null, P, ARA).id, "z");
process.exit(hata);
