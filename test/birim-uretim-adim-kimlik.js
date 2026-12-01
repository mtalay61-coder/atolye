// BİRİM TESTİ — AÇIK-4: ÜRETİM ADIMLARI KİMLİKLE + AÇILIŞ KAPISI (v1.744.94)
// Kullanıcı: "(c) Adım oluşturma, tüketimle aynı kimlik esaslı renk eşleştirme fonksiyonunu kullansın. (a) Üründe reçete varsa fakat
// seçilen renge uygun satır yoksa üretim açılışı engellensin; eksik bağlantı açıkça gösterilsin. Gerçekten reçetesiz ürünlerin mevcut
// akışı korunsun. … Renk adı değişikliği, aynı adlı farklı kimlikler, eşleşmeyen renk, gerçekten reçetesiz ürün ve meşru tüketimsiz
// proses senaryolarını sına."
// Kimlik deposu: mamul M'nin varyantları r-kom ("Kömür" — eski adı "Siyah"), r-sb (ikinci "Siyah" kaydı: düz renk listesindeki aynı
// adlı BAŞKA kayıt), r-taba ("Taba"). Hammadde DERİ.
const { uretimProsesAdimlari, uretimReceteRenkEksigi, kimlikDeposuKur, stokV2AktifAyarla } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const tanimlar = { prosesler: [{ ad: "Kesim", sira: 1 }, { ad: "Dikim", sira: 2 }, { ad: "Paketleme", sira: 3 }], araProsesler: [] };
const DERI = { id: "deri", ad: "DERİ", kategori: "Hammadde", variants: [] };
const satir = (id, proses, mamulRenk, mamulRenkId) => ({ id, hammaddeUrunId: "deri", hammaddeAd: "DERİ", renk: "Siyah", beden: "Standart", mamulRenk, mamulRenkId, mamulBeden: "Tüm Bedenler", proses, miktar: 1 });
const adimlar = (urun, renk, renkId) => uretimProsesAdimlari(urun, renk, tanimlar, renkId).map((a) => a.proses);
const kapi = (urun, renk, renkId) => uretimReceteRenkEksigi(urun, renk, renkId, [DERI, urun]);

for (const kip of ["stok v2 AÇIK (kimlikler okunmuş)", "stok v2 KAPALI (kimlik yok → ad)"]) {
  console.log(`\n${kip}`);
  const v2 = kip.startsWith("stok v2 AÇIK");
  stokV2AktifAyarla(v2);
  kimlikDeposuKur(v2 ? [{ id: "v1", urun_id: "M", renk_id: "r-kom" }, { id: "v2", urun_id: "M", renk_id: "r-taba" }, { id: "v3", urun_id: "N", renk_id: "r-sb" }] : [],
    v2 ? [{ id: "r-kom", ad: "Kömür", tur: "renk" }, { id: "r-sb", ad: "Siyah", tur: "renk" }, { id: "r-taba", ad: "Taba", tur: "renk" }] : [], []);

  // 1 · RENK ADI DEĞİŞİKLİĞİ: satır "Siyah" adıyla yazılmış, kimliği r-kom; renk kaydı sonradan "Kömür" oldu. Emir "Kömür".
  const M1 = { id: "M", ad: "MODEL", recete: [satir("k1", "Kesim", "Siyah", "r-kom"), satir("d1", "Dikim", "Siyah", "r-kom")] };
  if (v2) {
    bekle("1a renk adı değişti (satır 'Siyah'/r-kom, emir 'Kömür'): adımlar KİMLİKLE reçeteden — Kesim, Dikim (eskiden adla 'Üretim')", adimlar(M1, "Kömür", null), ["Kesim", "Dikim"]);
    bekle("1b aynı durum, açılış kapısı geçer (satır kimlikle uyuyor)", kapi(M1, "Kömür", null), null);
    bekle("1c emrin kimliği biliniyorsa (r-kom) aynı sonuç", adimlar(M1, "Kömür", "r-kom"), ["Kesim", "Dikim"]);
  } else {
    bekle("1a kimlik okunamıyor: ad karşılaştırması — 'Kömür' satırların adına ('Siyah') uymaz → kapı engeller (tahmin yok)", kapi(M1, "Kömür", null) !== null, true);
  }

  // 2 · AYNI ADLI FARKLI KİMLİK: satır "Siyah" adlı ama r-sb kaydına bağlı; ürünün kendi "Siyah"ı yok, emir "Kömür"/r-kom… daha keskin:
  // ürünün varyantı r-kom'un adı "Siyah" olsaydı adla eşleşirdi. Burada emir "Siyah" adıyla r-kom kimliğini taşır (telafi / planlama).
  const M2 = { id: "M", ad: "MODEL", recete: [satir("k2", "Kesim", "Siyah", "r-sb")] };
  if (v2) {
    const m = kapi(M2, "Siyah", "r-kom");
    bekle("2a aynı ad 'Siyah', farklı kimlik (satır r-sb, emir r-kom): adla eşleşmez sayılmaz — açılış ENGELLENİR", m !== null, true);
    bekle("2b ileti aynı adlı başka renk kaydını açıkça söyler", /aynı adlı BAŞKA bir renk kaydına bağlı \(kimlik farklı\)/.test(m || ""), true);
    bekle("2c adımlar da kimlikle: hiçbir satır uymaz → (kapı açılışı zaten engeller) adım kuralı 'Üretim'e düşer", adimlar(M2, "Siyah", "r-kom"), ["Üretim"]);
  }

  // 3 · EŞLEŞMEYEN RENK: satırlar yalnız Kömür/r-kom (ad "Kömür"), emir Taba.
  const M3 = { id: "M", ad: "MODEL", recete: [satir("k3", "Kesim", "Kömür", "r-kom")] };
  const m3 = kapi(M3, "Taba", v2 ? "r-taba" : null);
  bekle("3a eşleşmeyen renk (reçete yalnız Kömür, emir Taba): ENGELLENİR", m3 !== null, true);
  bekle("3b ileti seçilen rengi ve reçetedeki mamul renklerini gösterir", /reçetede "Taba" rengine bağlı satır yok — üretim açılamaz\. Reçetedeki mamul renkleri: Kömür\./.test(m3 || ""), true);
  bekle("3c mamul rengi BOŞ satır da renge uymaz ve iletide '(mamul rengi boş)' olarak görünür",
    /\(mamul rengi boş\)/.test(kapi({ id: "M", ad: "MODEL", recete: [satir("b1", "Kesim", "", null)] }, "Taba", null) || ""), true);

  // 4 · GERÇEKTEN REÇETESİZ ÜRÜN: hiç satır yok (ya da yalnız hammaddesi seçilmemiş / kayıtsız taslak satır) → kapı yok, adım "Üretim".
  bekle("4a reçetesiz ürün: kapı YOK (bugünkü akış), tek adım 'Üretim'", [kapi({ id: "M", ad: "MODEL", recete: [] }, "Taba", null), adimlar({ id: "M", recete: [] }, "Taba", null)], [null, ["Üretim"]]);
  bekle("4b yalnız taslak satır (hammaddesi seçilmemiş) ve silinmiş hammaddeli satır: reçetesiz sayılır, kapı YOK",
    kapi({ id: "M", ad: "MODEL", recete: [{ id: "t", hammaddeUrunId: "", mamulRenk: "Kömür", proses: "Kesim" }, { id: "s", hammaddeUrunId: "silinmis", mamulRenk: "Kömür", proses: "Kesim" }] }, "Taba", null), null);

  // 5 · MEŞRU TÜKETİMSİZ PROSES: hammaddesiz ek proses (receteEkProsesler) adım olarak gelir; renk uyuyorsa kapı geçer.
  const M5 = { id: "M", ad: "MODEL", recete: [satir("k5", "Kesim", v2 ? "Kömür" : "Taba", v2 ? "r-kom" : null)], receteEkProsesler: ["Paketleme"] };
  bekle("5a hammaddesiz ek proses (Paketleme) adım olur, kapı geçer", [adimlar(M5, v2 ? "Kömür" : "Taba", null), kapi(M5, v2 ? "Kömür" : "Taba", null)], [["Kesim", "Paketleme"], null]);
  bekle("5b yalnız hammaddesiz ek proses (reçete satırı yok): reçetesiz sayılır, kapı YOK, adım Paketleme",
    [kapi({ id: "M", ad: "MODEL", recete: [], receteEkProsesler: ["Paketleme"] }, "Taba", null), adimlar({ id: "M", recete: [], receteEkProsesler: ["Paketleme"] }, "Taba", null)], [null, ["Paketleme"]]);
}
console.log(hata ? "\n── üretim adımı kimlik testi HATALI ──" : "\n── üretim adımı kimlik testi temiz ──");
process.exit(hata);
