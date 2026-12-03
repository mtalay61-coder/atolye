// =============================================================================================
// SİPARİŞ REÇETESİ — SONUÇ REÇETESİ ÇEKİRDEĞİ (145 tasarımı, Aşama 1; henüz hiçbir ekrana / akışa bağlı DEĞİL)
//
// Kullanıcı (3 Aralık): "Standart reçete + sipariş değişiklikleri + üretime bağlanınca sabitlenen reçete. MRP, rezervasyon ve tüketim
// aynı sonuç reçetesini kullanacak." Bu dosya o "sonuç reçetesini" hesaplayan SAF işlevleri taşır. Aynı hesabın satır satır karşılığı
// sunucuda `stok-v2/guvenlik/146-sonuc-recete-cekirdek.sql` (srec_*) içindedir; ikisi aynı girdide aynı satırları ve aynı ÖZETİ
// (SHA-256) üretmek zorundadır — `test/birim-sonuc-recete-esdeger.js` bunu rastgele kurgularla sınar.
//
// NEDEN SAF: hesap global `stok`'a, kimlik deposuna, tarihe, ekrana bakmaz. Bütün girdi parametrededir (standart reçete, kalem,
// sipariş geneli ambalaj kayıtları, kalem değişiklikleri, katalog). Böylece (1) istemci önizlemesi, (2) sunucunun kendi verisinden
// yeniden hesabı ve (3) birim testi AYNI kuralı çalıştırır; "istemci bir şey gösterdi, sunucu başka şey tüketti" olamaz.
//
// KİMLİKLE BAĞ (kullanıcı: "Hammadde, varyant, renk, ölçü ve birimler kimlikle bağlansın"): satırın hangi mamul rengine / bedenine ait
// olduğu `mamulRenkId` / `mamulOlcuId` ile, hangi varyantı tükettiği (hammadde, `renkId`, `olcuId`) üçlüsünün katalogdaki kaydıyla
// belirlenir. Ad karşılaştırması YOK (tek istisna: kartın bugün ADLA sakladığı `ambalajSecenekleri` izin listesi — kartın KENDİ
// varyantlarında birebir aynı adla eşlenir, belirsizlik "izinli" sayılmaz; kimlikli liste `ambalajSecenekRenkIdleri` varsa o geçerli).
// Kimliği eksik satır tahminle eşlenmez: hata olarak döner, sipariş onayını durdurur.
//
// ÇIKTI SATIRI = bugünkü reçete satırı biçimi + `durum` / `kaynak` / `degisiklikId` / `standartSatirId`. BEDEN BAŞINA açılır: kimlik
// `<kaynak kimlik>@<mamul ölçü kimliği>`; "Tüm Bedenler" satırı her bedende ayrı satır olur. Böylece emrin sabit reçetesinde her satır
// tek bir bedene aittir, tüketim bağı (`receteSatirId`) bedeni de söyler.
//   durum: "etkin" (tüketir) · "kaldirildi" (bilinçli yok; kapsam denetimi için iz) · "yok" (eklenen malzemenin kapsam dışı bedeni)
// =============================================================================================

const SREC_SURUM = 1;
const SREC_TUM_BEDENLER = "Tüm Bedenler";

// SAYI BİÇİMİ — özet her iki tarafta bayt bayt aynı olsun diye miktar 6 ondalığa yuvarlanır, sondaki sıfırlar atılır
// (Postgres: trim_scale(round(x, 6))::text). 0,084 → "0.084"; 2 → "2".
// Sayı olmayan girdi (metin "1e3", boş, nesne) 0 sayılır; yalnız düz ondalık metin kabul edilir (sunucu srec_sayi ile aynı kural).
function srecSayi(x) {
  const ham = typeof x === "number" ? x : (typeof x === "string" && /^-?[0-9]+(?:[.][0-9]+)?$/.test(x.trim()) ? Number(x.trim()) : 0);
  const n = Math.round(ham * 1e6) / 1e6;
  return Number.isFinite(n) && !Object.is(n, -0) ? n : 0;
}
function srecSayiMetni(x) {
  const s = srecSayi(x).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  return s === "-0" ? "0" : s;
}
const srecM = (x) => (x === null || x === undefined ? "" : String(x));

// ---- SHA-256 (eşzamanlı, saf) --------------------------------------------------------------------
// Tarayıcının `crypto.subtle` işlevi eşzamansız; reçete hesabı ekranda eşzamanlı çağrılıyor. Küçük, bağımlılıksız bir uygulama:
// UTF-8 bayt dizisi üzerinde standart FIPS 180-4 akışı. Sınama: "abc" ve boş metnin bilinen özetleri (birim testinde).
function srecSha256(metin) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  // UTF-8 baytları (kod noktası başına 1–4 bayt). Eşleşmemiş vekil (surrogate) U+FFFD sayılır — Postgres convert_to ile aynı sonuç
  // için kimlik / ad metinlerinde böyle karakter beklenmez.
  const bayt = [];
  for (const ch of String(metin)) {
    let c = ch.codePointAt(0);
    if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) bayt.push(c);
    else if (c < 0x800) bayt.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bayt.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bayt.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  const bitUzunluk = bayt.length * 8;
  bayt.push(0x80);
  while (bayt.length % 64 !== 56) bayt.push(0);
  for (let i = 7; i >= 0; i--) bayt.push(i >= 4 ? 0 : (bitUzunluk >>> (i * 8)) & 0xff);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const W = new Array(64);
  for (let o = 0; o < bayt.length; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = (bayt[o + t * 4] << 24) | (bayt[o + t * 4 + 1] << 16) | (bayt[o + t * 4 + 2] << 8) | bayt[o + t * 4 + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + W[t]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

// ---- ÖZET -----------------------------------------------------------------------------------------
// Satırın HESABA GİREN alanları sabit sırayla; görüntü alanları (ad, renk adı, birim adı) özete girmez — ad değişikliği reçeteyi
// "değişmiş" göstermesin. Satırlar kimliğe göre sıralanır (girdi sırası özeti değiştirmez). Postgres karşılığı: srec_ozet.
const SREC_OZET_ALANLARI = ["id", "durum", "kaynak", "degisiklikId", "standartSatirId", "hammaddeUrunId", "varyantId", "renkId", "olcuId",
  "miktar", "birimId", "proses", "aciklama", "eklemeId", "mamulRenkId", "mamulOlcuId"];
function srecSatirMetni(r) {
  return SREC_OZET_ALANLARI.map((a) => (a === "miktar" ? srecSayiMetni(r.miktar) : srecM(r[a]))).join("\u001f");
}
function srecSirala(satirlar) {
  return [...satirlar].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function srecOzet(satirlar) {
  return srecSha256(srecSirala(satirlar || []).map(srecSatirMetni).join("\n"));
}

// ---- KATALOG --------------------------------------------------------------------------------------
// katalog: { varyantlar: [{ id, hammaddeId, renkId, renkAd, olcuId, olcuAd, aktif }],
//            hammaddeler: [{ id, ad, birimId, birim, ambalaj, siparisteDegisen, sipariseCikarilabilir }],
//            urunProsesleri: { [mamulUrunId]: ["Kesim", ...] } }
// Varyant kimliği = (hammadde, renk kimliği | boş, ölçü kimliği | boş). Boş renk = renksiz; boş ölçü = ölçüsüz. Eşleşme BİREBİR.
function srecVaryant(katalog, hammaddeId, renkId, olcuId) {
  return ((katalog && katalog.varyantlar) || []).find((v) => v.hammaddeId === hammaddeId && srecM(v.renkId) === srecM(renkId) && srecM(v.olcuId) === srecM(olcuId)) || null;
}
function srecVaryantKimlikle(katalog, varyantId) {
  return ((katalog && katalog.varyantlar) || []).find((v) => v.id === varyantId) || null;
}
function srecHammadde(katalog, id) {
  return ((katalog && katalog.hammaddeler) || []).find((h) => h.id === id) || null;
}

// Ambalaj değişken satır mı: satırdaki AÇIK işaret her şeyin önünde (055 `ambalajDegiskenSatirMi` ile aynı kural); işaret yoksa
// kartın ambalaj tipi. `false` = açıkça SABİT satır (142 D8): sipariş geneli / kalem ambalaj seçimi bu satıra uygulanmaz.
function srecAmbalajDegisken(r, katalog) {
  if (r.ambalajDegisken === true) return true;
  if (r.ambalajDegisken === false) return false;
  const h = srecHammadde(katalog, r.hammaddeUrunId);
  return !!(h && h.ambalaj);
}
// İzinli renk kimlikleri (null = sınırsız). Kimlikli liste varsa o; yoksa kartın ADLA saklanan listesi kartın kendi varyantlarında
// BİREBİR (kırpılmış) ad eşleşmesiyle kimliğe çevrilir. Eşleşmeyen ad izin vermez (tahmin yok).
function srecIzinliRenkler(r, katalog) {
  if (Array.isArray(r.ambalajSecenekRenkIdleri) && r.ambalajSecenekRenkIdleri.length) return [...new Set(r.ambalajSecenekRenkIdleri)].sort();
  if (!Array.isArray(r.ambalajSecenekleri) || !r.ambalajSecenekleri.length) return null;
  const adlar = new Set(r.ambalajSecenekleri.map((x) => String(x || "").trim()));
  const idler = ((katalog && katalog.varyantlar) || []).filter((v) => v.hammaddeId === r.hammaddeUrunId && v.renkId && adlar.has(String(v.renkAd || "").trim())).map((v) => v.renkId);
  return [...new Set(idler)].sort();
}

// Satır bu kalemin renginde mi / bu bedende mi — YALNIZ kimlikle. Kimliği olmayan satır hiçbir kaleme uygulanmaz; ayrıca hata olarak
// raporlanır (srecStandartKimlikHatalari) ki sessizce düşmesin.
function srecSatirKalemde(r, kalem) {
  return !!(r && r.mamulRenkId && kalem && kalem.renkId && r.mamulRenkId === kalem.renkId);
}
function srecSatirBedende(r, olcuId) {
  return r.mamulBeden === SREC_TUM_BEDENLER || (!!r.mamulOlcuId && r.mamulOlcuId === olcuId);
}
function srecKapsamda(d, olcuId) {
  return !Array.isArray(d.bedenOlcuIdleri) || d.bedenOlcuIdleri.includes(olcuId);
}

function srecHata(hatalar, kod, ref, ileti) {
  hatalar.push({ kod, ref: srecM(ref), ileti });
}

// Hammadde tarafı kimlik (O15 + O18, 3 Aralık). Renksiz / ölçüsüz malzeme VERİ MODELİNDE AÇIKTIR: satırda `renkYok: true` /
// `olcuYok: true` (tam olarak JSON true). Kullanıcı (O18): "'Standart' adından renksiz sonucu çıkarma. Gerçek renksiz malzeme ile kimliği
// eksik renk ayrımını veri modelinde açık kur." Bu yüzden AD HİÇBİR ŞEY İFADE ETMEZ — "Standart", "Renksiz", boş ya da yalnız boşluk:
//   · işaret yok + kimlik yok  → SATIR_RENK_KIMLIKSIZ / SATIR_OLCU_KIMLIKSIZ (yeni işlemleri durdurur; tahminle varyant aranmaz)
//   · işaret var + kimlik var  → SATIR_RENK_CELISKI / SATIR_OLCU_CELISKI (hangisi doğru belli değil)
//   · işaret var, kimlik yok   → renksiz / ölçüsüz varyant (kimliği boş varyant; yoksa VARYANT_YOK)
//   · kimlik var, işaret yok   → o kimlik
// Eski reçetelere işaret de kimlik de YAZILMAZ (kullanıcı: "eski reçetelere otomatik kimlik yazma"); yeni yapıda kullanılacak ürünün
// reçetesi kimlikli / işaretli yeniden girilir. Bugünkü (eski) akış bu alanları okumaz, etkilenmez.
const srecRenkYok = (r) => r.renkYok === true;
const srecOlcuYok = (r) => r.olcuYok === true;
function srecHammaddeKimlikHatalari(hatalar, r, renkDe) {
  if (renkDe) {
    if (srecRenkYok(r) && srecM(r.renkId) !== "") srecHata(hatalar, "SATIR_RENK_CELISKI", srecM(r.id), "Reçete satırı hem renksiz işaretli hem renk kimliği taşıyor");
    else if (!srecRenkYok(r) && srecM(r.renkId) === "") srecHata(hatalar, "SATIR_RENK_KIMLIKSIZ", srecM(r.id), `Reçete satırında hammadde renk kimliği yok ve renksiz işaretli değil${srecM(r.renk) ? ` ("${srecM(r.renk)}")` : ""}`);
  }
  if (srecOlcuYok(r) && srecM(r.olcuId) !== "") srecHata(hatalar, "SATIR_OLCU_CELISKI", srecM(r.id), "Reçete satırı hem ölçüsüz işaretli hem ölçü kimliği taşıyor");
  else if (!srecOlcuYok(r) && srecM(r.olcuId) === "") srecHata(hatalar, "SATIR_OLCU_KIMLIKSIZ", srecM(r.id), `Reçete satırında hammadde ölçü kimliği yok ve ölçüsüz işaretli değil${srecM(r.beden) ? ` ("${srecM(r.beden)}")` : ""}`);
}

// ---- TEK BEDEN İÇİN SONUÇ REÇETESİ ---------------------------------------------------------------
// g: { standart, kalem: { urunId, renkId }, siparisGeneli: [ambalaj kaydı], degisiklikler: [kalem değişikliği], katalog }
//   Sipariş geneli ambalaj kaydı: { id, hedefHammaddeId, renkId } ya da { id, hedefHammaddeId, kullanilmaz: true }
//   Kalem değişikliği:
//     { id, islem: "kaldir",   hedefSatirId, bedenOlcuIdleri? }
//     { id, islem: "degistir", hedefSatirId, varyantId, miktar?, birimId?, proses?, bedenOlcuIdleri? }
//     { id, islem: "ekle",     varyantId, miktar, birimId, proses, aciklama?, bedenOlcuIdleri? }
//     { id, islem: "ambalaj",  hedefHammaddeId, renkId | kullanilmaz: true }   — kalemde farklılaştırma; sipariş genelinin önüne geçer
// Öncelik: satıra yönelik kalem işlemi (kaldır / değiştir) > kalem ambalajı > sipariş geneli ambalaj > standart.
// Döner: { satirlar, hatalar }. Hata satırı değiştirmez: uygulanamayan seçimde satır STANDART kalır ve hata onayı durdurur.
function srecBedenSonucu(g, olcuId) {
  const katalog = g.katalog || {}, kalem = g.kalem || {};
  const hatalar = [], satirlar = [];
  const degisiklikler = g.degisiklikler || [];
  // KİMLİK DENETİMİ (O15, 3 Aralık): standart satırın mamul kimliği eksikse satır hiçbir kaleme TAHMİNLE bağlanmaz; ama sessizce de
  // düşmez — hata olur ve bu hata sonuç reçetesinin parçası olduğu için sipariş onayını, emir sabitlemeyi, onaylı güncellemeyi ve
  // (başlamamış emirde) iş vermeyi durdurur. Satır kimliği / mamul renk kimliği yoksa ürünün HER kalemi durur (hangi renge ait olduğu
  // bilinemez); bu kalemin renginde ama beden kimliği yoksa bu kalemin her bedeni durur.
  for (const r of g.standart || []) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !r.hammaddeUrunId) continue;
    if (!r.id) srecHata(hatalar, "SATIR_KIMLIKSIZ", srecM(r.hammaddeUrunId), "Reçete satırının kimliği yok");
    else if (!r.mamulRenkId) srecHata(hatalar, "SATIR_KIMLIKSIZ", srecM(r.id), "Reçete satırının mamul renk kimliği yok");
    else if (kalem.renkId && r.mamulRenkId === kalem.renkId && r.mamulBeden !== SREC_TUM_BEDENLER && !r.mamulOlcuId)
      srecHata(hatalar, "SATIR_KIMLIKSIZ", srecM(r.id), "Reçete satırının mamul beden kimliği yok");
  }
  const std = (g.standart || []).filter((r) => r && r.id && r.hammaddeUrunId && srecSatirKalemde(r, kalem) && srecSatirBedende(r, olcuId));
  std.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  for (const r of std) {
    const temel = {
      id: r.id, durum: "etkin", kaynak: "standart", degisiklikId: "", standartSatirId: r.id,
      hammaddeUrunId: r.hammaddeUrunId, varyantId: "", renkId: srecM(r.renkId), olcuId: srecM(r.olcuId),
      miktar: srecSayi(r.miktar), birimId: srecM(r.birimId || (srecHammadde(katalog, r.hammaddeUrunId) || {}).birimId),
      proses: srecM(r.proses), aciklama: srecM(r.aciklama), eklemeId: srecM(r.eklemeId), mamulRenkId: srecM(kalem.renkId), mamulOlcuId: srecM(olcuId),
    };
    if (r.kullanilmaz) { satirlar.push({ ...temel, durum: "kaldirildi", miktar: 0 }); continue; }   // standarttaki "bu renkte kullanılmaz"

    const satirIslem = degisiklikler.find((d) => (d.islem === "kaldir" || d.islem === "degistir") && d.hedefSatirId === r.id && srecKapsamda(d, olcuId));
    if (satirIslem && satirIslem.islem === "kaldir") {
      satirlar.push({ ...temel, id: `${r.id}~${satirIslem.id}`, durum: "kaldirildi", kaynak: "kalem", degisiklikId: satirIslem.id, miktar: 0 });
      continue;
    }
    if (satirIslem && satirIslem.islem === "degistir") {
      const v = srecVaryantKimlikle(katalog, satirIslem.varyantId);
      if (!v) { satirlar.push(temel); continue; }   // geçersiz değişiklik: hata kalem doğrulamasında; satır standart kalır
      satirlar.push({ ...temel, id: `${r.id}~${satirIslem.id}`, kaynak: "kalem", degisiklikId: satirIslem.id, hammaddeUrunId: v.hammaddeId,
        renkId: srecM(v.renkId), olcuId: srecM(v.olcuId),
        miktar: satirIslem.miktar !== undefined && satirIslem.miktar !== null ? srecSayi(satirIslem.miktar) : temel.miktar,
        birimId: srecM(satirIslem.birimId || (srecHammadde(katalog, v.hammaddeId) || {}).birimId),
        proses: satirIslem.proses ? String(satirIslem.proses) : temel.proses });
      continue;
    }

    // AMBALAJ: kalem seçimi > sipariş geneli. Yalnız değişken ambalaj satırına.
    const kalemAmb = degisiklikler.find((d) => d.islem === "ambalaj" && d.hedefHammaddeId === r.hammaddeUrunId);
    const sipAmb = (g.siparisGeneli || []).find((d) => d.hedefHammaddeId === r.hammaddeUrunId);
    const sec = kalemAmb || sipAmb;
    if (sec && srecAmbalajDegisken(r, katalog)) {
      const kaynak = kalemAmb ? "kalem" : "siparis";
      if (sec.kullanilmaz) {
        const h = srecHammadde(katalog, r.hammaddeUrunId);
        if (h && h.sipariseCikarilabilir) { satirlar.push({ ...temel, id: `${r.id}~${sec.id}`, durum: "kaldirildi", kaynak, degisiklikId: sec.id, miktar: 0 }); continue; }
        srecHata(hatalar, "AMBALAJ_CIKARILAMAZ", sec.id, `${(h && h.ad) || r.hammaddeUrunId}: kartı "Siparişte Çıkarılabilir" değil — kullanılmaz seçilemez`);
      } else if (sec.renkId) {
        const izinli = srecIzinliRenkler(r, katalog);
        const v = srecVaryant(katalog, r.hammaddeUrunId, sec.renkId, r.olcuId);
        if (izinli && !izinli.includes(sec.renkId)) {
          srecHata(hatalar, kalemAmb ? "AMBALAJ_IZINSIZ" : "AMBALAJ_IZINSIZ_KALEMDE_SEC", r.id, `${(srecHammadde(katalog, r.hammaddeUrunId) || {}).ad || r.hammaddeUrunId}: seçilen renk bu kalemin reçetesinde izinli değil${kalemAmb ? "" : " — kalemde seçim gerekli"}`);
        } else if (!v || !v.aktif) {
          srecHata(hatalar, "AMBALAJ_VARYANT_YOK", r.id, `${(srecHammadde(katalog, r.hammaddeUrunId) || {}).ad || r.hammaddeUrunId}: seçilen renk satırın ölçüsünde tanımlı / etkin değil`);
        } else {
          srecHammaddeKimlikHatalari(hatalar, r, false);   // renk seçimden geldi; ölçü hâlâ satırdan
          satirlar.push({ ...temel, id: `${r.id}~${sec.id}`, kaynak, degisiklikId: sec.id, renkId: srecM(v.renkId) });
          continue;
        }
      }
    }
    srecHammaddeKimlikHatalari(hatalar, r, true);
    satirlar.push(temel);
  }

  // EKLENEN MALZEME: kapsamdaki bedende etkin satır, kapsam dışında açık "yok" satırı (kapsam denetimi tahmin etmesin).
  for (const d of degisiklikler) {
    if (d.islem !== "ekle") continue;
    const v = srecVaryantKimlikle(katalog, d.varyantId);
    if (!v) continue;   // hata kalem doğrulamasında
    const ic = srecKapsamda(d, olcuId);
    satirlar.push({ id: d.id, durum: ic ? "etkin" : "yok", kaynak: "kalem", degisiklikId: d.id, standartSatirId: "",
      hammaddeUrunId: v.hammaddeId, varyantId: "", renkId: srecM(v.renkId), olcuId: srecM(v.olcuId), miktar: ic ? srecSayi(d.miktar) : 0,
      birimId: srecM(d.birimId || (srecHammadde(katalog, v.hammaddeId) || {}).birimId), proses: srecM(d.proses), aciklama: srecM(d.aciklama),
      eklemeId: d.id, mamulRenkId: srecM(kalem.renkId), mamulOlcuId: srecM(olcuId) });
  }

  // VARYANT ÇÖZÜMÜ ve BEDEN EKİ. Etkin satırın varyantı katalogda yok / pasifse "eksik": hata (onay durur), satır yine görünür.
  const sonuc = satirlar.map((s) => {
    const v = srecVaryant(katalog, s.hammaddeUrunId, s.renkId, s.olcuId);
    if (s.durum === "etkin" && (!v || !v.aktif)) srecHata(hatalar, "VARYANT_YOK", s.id, `${(srecHammadde(katalog, s.hammaddeUrunId) || {}).ad || s.hammaddeUrunId}: varyant tanımlı / etkin değil`);
    return { ...s, varyantId: v ? v.id : "", id: `${s.id}@${olcuId}` };
  });
  return { satirlar: srecSirala(sonuc), hatalar };
}

// ---- KALEM (ürün + renk grubu, ekrandaki satır) İÇİN, BİRDEN ÇOK BEDEN --------------------------
function srecKalemSonucu(g, olcuIdleri) {
  const satirlar = [], hatalar = [];
  [...new Set(olcuIdleri || [])].sort().forEach((o) => {
    const b = srecBedenSonucu(g, o);
    satirlar.push(...b.satirlar);
    hatalar.push(...b.hatalar);
  });
  const sirali = srecSirala(satirlar);
  return { satirlar: sirali, hatalar: srecHataTekil(hatalar), ozet: srecOzet(sirali) };
}
function srecHataTekil(hatalar) {
  const m = new Map();
  hatalar.forEach((h) => { const a = `${h.kod}|${h.ref}`; if (!m.has(a)) m.set(a, h); });
  return [...m.values()].sort((a, b) => (`${a.kod}|${a.ref}` < `${b.kod}|${b.ref}` ? -1 : 1));
}

// ---- DEĞİŞİKLİK DOĞRULAMASI (kayıt / onay) -----------------------------------------------------
// Beden hesabından bağımsız denetimler: işlem geçerli mi, hedef var mı, varyant / birim / proses / miktar / kapsam doğru mu,
// aynı hedefe iki işlem var mı. g: srecBedenSonucu ile aynı; olcuIdleri: kalemin bedenleri.
function srecDegisiklikHatalari(g, olcuIdleri) {
  const katalog = g.katalog || {}, kalem = g.kalem || {};
  const hatalar = [];
  const bedenler = new Set(olcuIdleri || []);
  const prosesler = ((katalog.urunProsesleri || {})[kalem.urunId]) || null;
  const std = (g.standart || []).filter((r) => r && r.id);
  const hedefSayaci = new Map(), ambSayaci = new Map();
  for (const d of g.degisiklikler || []) {
    if (!d || !d.id || !["kaldir", "degistir", "ekle", "ambalaj"].includes(d.islem)) { srecHata(hatalar, "ISLEM_GECERSIZ", d && d.id, "Değişiklik işlemi tanımsız"); continue; }
    if (Array.isArray(d.bedenOlcuIdleri) && (d.bedenOlcuIdleri.length === 0 || d.bedenOlcuIdleri.some((o) => !bedenler.has(o)))) srecHata(hatalar, "KAPSAM_GECERSIZ", d.id, "Değişikliğin beden kapsamı kalemin bedenleri dışında");
    if (d.islem === "ambalaj") {
      const n = (ambSayaci.get(d.hedefHammaddeId) || 0) + 1; ambSayaci.set(d.hedefHammaddeId, n);
      if (n > 1) srecHata(hatalar, "CAKISMA", d.id, "Aynı ambalaj malzemesine kalemde iki seçim");
      if (!d.kullanilmaz && !d.renkId) srecHata(hatalar, "AMBALAJ_SECIM_BOS", d.id, "Kalem ambalaj seçimi boş — \"Sipariş genelini kullan\" kaydı silmekle olur");
      continue;
    }
    if (d.islem === "kaldir" || d.islem === "degistir") {
      const n = (hedefSayaci.get(d.hedefSatirId) || 0) + 1; hedefSayaci.set(d.hedefSatirId, n);
      if (n > 1) srecHata(hatalar, "CAKISMA", d.id, "Aynı reçete satırına iki değişiklik");
      const r = std.find((x) => x.id === d.hedefSatirId);
      if (!r || !srecSatirKalemde(r, kalem)) { srecHata(hatalar, "HEDEF_YOK", d.id, "Hedef reçete satırı bu kalemin standart reçetesinde yok"); continue; }
      if (r.kullanilmaz) srecHata(hatalar, "HEDEF_KULLANILMAZ", d.id, "Hedef satır zaten \"bu renkte kullanılmaz\"");
      const kapsam = Array.isArray(d.bedenOlcuIdleri) ? d.bedenOlcuIdleri : [...bedenler];
      if (!kapsam.some((o) => srecSatirBedende(r, o))) srecHata(hatalar, "HEDEF_BEDEN_DISI", d.id, "Hedef satır seçilen bedenlerin hiçbirinde geçerli değil");
      if (d.islem === "kaldir") continue;
    }
    // degistir / ekle: varyant, birim, miktar, proses
    const v = srecVaryantKimlikle(katalog, d.varyantId);
    if (!v || !v.aktif) { srecHata(hatalar, "VARYANT_YOK", d.id, "Seçilen varyant tanımlı / etkin değil"); continue; }
    if ((d.renkId !== undefined && srecM(d.renkId) !== srecM(v.renkId)) || (d.olcuId !== undefined && srecM(d.olcuId) !== srecM(v.olcuId))) srecHata(hatalar, "VARYANT_UYUMSUZ", d.id, "Renk / ölçü kimliği seçilen varyantla uyuşmuyor");
    const h = srecHammadde(katalog, v.hammaddeId);
    if (!h) { srecHata(hatalar, "HAMMADDE_YOK", d.id, "Hammadde kartı bulunamadı"); continue; }
    if (d.birimId && d.birimId !== h.birimId) srecHata(hatalar, "BIRIM_UYUMSUZ", d.id, `${h.ad}: birim kartın birimi olmalı`);
    if (d.islem === "ekle" && !d.birimId && !h.birimId) srecHata(hatalar, "BIRIM_YOK", d.id, `${h.ad}: birim tanımsız`);
    if ((d.islem === "ekle" || (d.miktar !== undefined && d.miktar !== null)) && !(srecSayi(d.miktar) > 0)) srecHata(hatalar, "MIKTAR_GECERSIZ", d.id, `${h.ad}: miktar sıfırdan büyük olmalı`);
    if (d.islem === "ekle" && !d.proses) srecHata(hatalar, "PROSES_YOK", d.id, `${h.ad}: proses seçilmedi`);
    if (d.proses && prosesler && !prosesler.includes(d.proses)) srecHata(hatalar, "PROSES_YOK", d.id, `${h.ad}: "${d.proses}" bu ürünün adımlarında yok`);
    if (d.islem === "degistir") {
      const r = std.find((x) => x.id === d.hedefSatirId);
      if (r && v.hammaddeId === r.hammaddeUrunId && srecAmbalajDegisken(r, katalog)) {
        const izinli = srecIzinliRenkler(r, katalog);
        if (izinli && !izinli.includes(v.renkId)) srecHata(hatalar, "AMBALAJ_IZINSIZ", d.id, `${h.ad}: seçilen renk izinli değil`);
      }
    }
  }
  return srecHataTekil(hatalar);
}

// Standart reçetede kimliği eksik satırlar (bu kalemin ürününde): tahminle eşlenmez, onayı durdurur.
function srecStandartKimlikHatalari(standart) {
  const hatalar = [];
  (standart || []).forEach((r) => {
    if (!r || !r.hammaddeUrunId) return;
    if (!r.id) srecHata(hatalar, "SATIR_KIMLIKSIZ", r.hammaddeUrunId, "Reçete satırının kimliği yok");
    else if (!r.mamulRenkId) srecHata(hatalar, "SATIR_KIMLIKSIZ", r.id, "Reçete satırının mamul renk kimliği yok");
    else if (r.mamulBeden !== SREC_TUM_BEDENLER && !r.mamulOlcuId) srecHata(hatalar, "SATIR_KIMLIKSIZ", r.id, "Reçete satırının mamul beden kimliği yok");
  });
  return srecHataTekil(hatalar);
}

// ---- SİPARİŞ ONAY KAPISI ----------------------------------------------------------------------
// Kullanıcı (O12): "Ambalaj değiştirilmezse standart reçetedeki renkler kullanılır … Eksik veya geçersiz durumda sipariş onayı durur."
// s: { siparisGeneli, kalemler: [{ urunId, renkId, olcuIdleri, degisiklikler }], standartlar: { [urunId]: recete }, katalog }
// Döner: hatalar (boş = onaylanabilir). Her hata kalemi (ürün, renk) taşır ki ekran kırmızı ikonu doğru kaleme koysun.
function srecSiparisOnayKapisi(s) {
  const tum = [];
  for (const d of s.siparisGeneli || []) {
    const h = srecHammadde(s.katalog, d.hedefHammaddeId);
    if (!h) tum.push({ kod: "HAMMADDE_YOK", ref: d.id, ileti: "Sipariş geneli ambalaj: hammadde kartı yok", kalem: null });
    else if (d.kullanilmaz && !h.sipariseCikarilabilir) tum.push({ kod: "AMBALAJ_CIKARILAMAZ", ref: d.id, ileti: `${h.ad}: kullanılmaz seçilemez`, kalem: null });
    else if (!d.kullanilmaz && !d.renkId) tum.push({ kod: "AMBALAJ_SECIM_BOS", ref: d.id, ileti: `${h.ad}: sipariş geneli seçim boş`, kalem: null });
  }
  for (const k of s.kalemler || []) {
    const standart = (s.standartlar || {})[k.urunId] || [];
    const g = { standart, kalem: { urunId: k.urunId, renkId: k.renkId }, siparisGeneli: s.siparisGeneli, degisiklikler: k.degisiklikler, katalog: s.katalog };
    const etiket = { urunId: k.urunId, renkId: k.renkId };
    srecStandartKimlikHatalari(standart.filter((r) => !r.mamulRenkId || r.mamulRenkId === k.renkId)).forEach((h) => tum.push({ ...h, kalem: etiket }));
    srecDegisiklikHatalari(g, k.olcuIdleri).forEach((h) => tum.push({ ...h, kalem: etiket }));
    const ks = srecKalemSonucu(g, k.olcuIdleri);
    ks.hatalar.forEach((h) => tum.push({ ...h, kalem: etiket }));
    if (!ks.satirlar.length) tum.push({ kod: "RECETE_BOS", ref: `${k.urunId}|${k.renkId}`, ileti: "Bu kalemin renginde reçete satırı yok", kalem: etiket });
  }
  const m = new Map();
  tum.forEach((h) => { const a = `${h.kod}|${h.ref}|${h.kalem ? h.kalem.urunId + "|" + h.kalem.renkId : ""}`; if (!m.has(a)) m.set(a, h); });
  return [...m.values()];
}

// ---- SABİTLEME (planlama anı) ---------------------------------------------------------------------
// Emrin sabit reçetesi = emrin bedenleri için kalemin o anki ONAYLI sonuç reçetesi. Hata varsa sabitlenmez (onay kapısı zaten
// durdurmuş olmalı; burada ikinci kez). Sunucu bu hesabı KENDİ verisinden yapar; istemcinin gönderdiği yalnız "gördüğüm özet"tir
// (srec_sabitle_dogrula). Burada üretilen nesne istemcinin önizlemesi ve sunucunun yazacağı içerikle birebir aynıdır.
function srecSabitle(g, olcuIdleri, setSurumu) {
  const ks = srecKalemSonucu(g, olcuIdleri);
  if (ks.hatalar.length) return { hata: ks.hatalar };
  return { receteSabit: ks.satirlar, bilgi: { surum: SREC_SURUM, setSurumu: setSurumu || 0, ozet: ks.ozet } };
}

// ---- BAŞLAMIŞ EMİR ------------------------------------------------------------------------------
// Başlamış emir: verilen kaydı, geçerli tüketim fişi ya da tamamlanmış adım. Başlamış emrin reçetesi ve rezervasyonu DEĞİŞMEZ (Y8,
// kullanıcı 3 Aralık: "Başlamış emir değişmesin"). Başlamamışta yalnız kullanıcı onaylı güncelleme (srecEmirReceteGuncelle).
function srecEmirBaslamisMi(emir) {
  return !!(emir && ((emir.verilenSayisi || 0) > 0 || (emir.tuketimFisSayisi || 0) > 0 || (emir.tamamlananProsesler || []).length > 0));
}
function srecYenidenSabitlenebilirMi(emir) {
  return !!(emir && emir.receteSabit && emir.receteSabitBilgi && !emir.iptal && !srecEmirBaslamisMi(emir));
}

// ---- ÜRETİM – SİPARİŞ KALEMİ BAĞI (açık; kimlik + beden + miktar) ---------------------------------
// Kullanıcı (3 Aralık): "K-9'daki sırayla miktar dağıtımını yeni yapı için kullanma. Üretim–sipariş kalemi bağını kimlik ve beden
// miktarıyla açık kur." Eski yol (078) kalemi böler ve kaleme `planlama.referansNo` yazar; aynı ürün+renk+bedende iki kalem varsa
// hangi adedin hangi emirde olduğu SIRAYA göre çıkarılıyordu. Yeni yapıda bu çıkarım YOK: her bağ tek bir kayıttır.
//   Kalem: { id, urunId, renkId, bedenMiktarlari: { olcuId: n }, degisiklikler, iptal? }   — reçetenin sahibi kalemdir (kimlikle)
//   Emir:  { id, urunId, renkId, bedenMiktarlari, receteSabit, receteSabitBilgi, tamamlananProsesler, verilenSayisi, tuketimFisSayisi, iptal? }
//   Bağ:   { id, emirId, kalemId, olcuId, miktar, iptal? }   — "bu emrin şu bedenindeki şu kadar adet, şu kalemin siparişidir"
// Kurallar:
//   · Bir kalemin bir bedeninde planlanmamış = max(0, kalem miktarı − o kaleme / bedene AKTİF bağların toplamı). İptal kalemde 0.
//   · Aktif bağ: bağ iptal değil VE emri var, iptal değil. Emir / bağ iptal olunca miktar planlanmamışa kendiliğinden döner.
//   · Bağ, kalemin o bedendeki sipariş miktarını ve emrin o bedendeki üretim miktarını aşamaz (yeni bağ kurulurken durdurur).
//     Sipariş sonradan azaltılırsa aşım bağ silinmeden görünür (BAG_SIPARISI_ASIYOR): planlanmamış eksiye düşmez, emir tam sayılır.
const srecPozitifMiktar = (n) => typeof n === "number" && Number.isFinite(n) && n > 0 && srecSayi(n) === n;
const srecKalemMiktari = (k, o) => (k && !k.iptal ? srecSayi((k.bedenMiktarlari || {})[o]) : 0);
const srecEmirMiktari = (e, o) => (e && !e.iptal ? srecSayi((e.bedenMiktarlari || {})[o]) : 0);
const srecHarita = (liste) => new Map((liste || []).filter((x) => x && x.id).map((x) => [x.id, x]));

function srecAktifBaglar(m) {
  const emir = srecHarita(m.emirler);
  return (m.baglar || []).filter((b) => b && !b.iptal && emir.has(b.emirId) && !emir.get(b.emirId).iptal);
}

// Bağ doğrulaması. Planlamada (yeni / değişen bağ) BÜTÜN hatalar kaydı durdurur; MRP'de uyarı olarak listelenir.
function srecBagHatalari(m) {
  const hatalar = [], kalem = srecHarita(m.kalemler), emir = srecHarita(m.emirler);
  const gorulen = new Set(), kalemTop = new Map(), emirTop = new Map();
  for (const b of m.baglar || []) {
    if (!b || b.iptal) continue;
    if (!b.id || gorulen.has(b.id)) { srecHata(hatalar, "BAG_TEKRAR", srecM(b.id), "Bağ kimliği boş ya da iki kez kullanılmış"); continue; }
    gorulen.add(b.id);
    const e = emir.get(b.emirId), k = kalem.get(b.kalemId);
    if (!e) { srecHata(hatalar, "BAG_EMIR_YOK", b.id, "Bağın üretim emri bulunamadı"); continue; }
    if (e.iptal) continue;   // iptal emrin bağı hiçbir adet bağlamaz; adet planlanmamışa döner
    if (!k) { srecHata(hatalar, "BAG_KALEM_YOK", b.id, "Bağın sipariş kalemi bulunamadı"); continue; }
    if (k.urunId !== e.urunId || k.renkId !== e.renkId) { srecHata(hatalar, "BAG_URUN_UYUMSUZ", b.id, "Kalemin ürünü / rengi emrinkiyle aynı değil"); continue; }
    if (!srecPozitifMiktar(b.miktar)) { srecHata(hatalar, "BAG_MIKTAR", b.id, "Bağ miktarı pozitif sayı değil (en çok 6 ondalık)"); continue; }
    if (!(srecEmirMiktari(e, b.olcuId) > 0)) { srecHata(hatalar, "BAG_BEDEN_EMIRDE_YOK", b.id, "Emrin bu bedende üretimi yok"); continue; }
    if (k.iptal) srecHata(hatalar, "BAG_KALEM_IPTAL", b.id, "Kalem iptal edildi; emir bu bedende siparişsiz kaldı");
    else { const a = `${k.id}@${b.olcuId}`; kalemTop.set(a, srecSayi((kalemTop.get(a) || 0) + b.miktar)); }
    const ea = `${e.id}@${b.olcuId}`;
    emirTop.set(ea, srecSayi((emirTop.get(ea) || 0) + b.miktar));
  }
  for (const [a, n] of kalemTop) {
    const [kid, o] = a.split("@");
    if (n > srecKalemMiktari(kalem.get(kid), o)) srecHata(hatalar, "BAG_SIPARISI_ASIYOR", a, `Bağlanan ${n}, kalemin bu bedendeki sipariş miktarından fazla`);
  }
  for (const [a, n] of emirTop) {
    const [eid, o] = a.split("@");
    if (n > srecEmirMiktari(emir.get(eid), o)) srecHata(hatalar, "BAG_EMRI_ASIYOR", a, `Bağlanan ${n}, emrin bu bedendeki üretim miktarından fazla`);
  }
  return srecHataTekil(hatalar);
}

function srecKalemG(m, k) {
  return { standart: (m.standartlar || {})[k.urunId] || [], kalem: { urunId: k.urunId, renkId: k.renkId }, siparisGeneli: m.siparisGeneli || [],
    degisiklikler: k.degisiklikler || [], katalog: m.katalog };
}

// ---- EMRİN SONUÇ REÇETESİ (bağlı kalemlerden) ---------------------------------------------------------
// Çekirdek (sunucuda srec_emir_sonucu ile birebir): gler = { kalemId: g } (yalnız iptal olmayan, emrin ürün+rengindeki kalemler),
// baglar = emrin aktif bağları [{ kalemId, olcuId }], bedenler = emrin üretim miktarı olan bedenleri.
// Emrin her bedeni o bedende bağlı kalem(ler)in sonucundan gelir. Aynı bedende iki kalem bağlıysa sonuçları AYNI olmalı (145 §5.3:
// farklı reçete → ayrı emir): farklıysa EMIR_RECETE_CAKISMA. Bağı kalmamış bedende (kalem iptal / bağ kaldırıldı) güncel reçete
// türetilemez: EMIR_BEDEN_BAGSIZ. İkisi de tahminle çözülmez; emrin reçetesi güncellenmez, iş verme durur, karar kullanıcının.
function srecEmirSonucu(gler, baglar, emirId, bedenler) {
  const satirlar = [], hatalar = [];
  for (const o of [...new Set(bedenler || [])].sort()) {
    const kids = [...new Set((baglar || []).filter((b) => b.olcuId === o && gler[b.kalemId]).map((b) => b.kalemId))].sort();
    if (!kids.length) { srecHata(hatalar, "EMIR_BEDEN_BAGSIZ", `${emirId}@${o}`, "Bu bedende emre bağlı (iptal olmayan) sipariş kalemi yok"); continue; }
    const sonuclar = kids.map((id) => srecBedenSonucu(gler[id], o));
    sonuclar.forEach((s) => hatalar.push(...s.hatalar));
    const oz = sonuclar.map((s) => srecOzet(s.satirlar));
    if (oz.some((x) => x !== oz[0])) { srecHata(hatalar, "EMIR_RECETE_CAKISMA", `${emirId}@${o}`, `Bu bedende bağlı kalemlerin reçeteleri farklı (${kids.join(", ")}) — ayrı emir gerekir`); continue; }
    satirlar.push(...sonuclar[0].satirlar);
  }
  const sirali = srecSirala(satirlar);
  return { satirlar: sirali, hatalar: srecHataTekil(hatalar), ozet: srecOzet(sirali) };
}
// Uygulama tarafı: m'den çekirdeğin girdisini kurar (sunucu Aşama 2'de aynı girdiyi kendi tablolarından kurar).
function srecEmirGirdisi(m, emir) {
  const kalem = srecHarita(m.kalemler), gler = {};
  const baglar = srecAktifBaglar(m).filter((b) => b.emirId === emir.id).map((b) => ({ kalemId: b.kalemId, olcuId: b.olcuId }));
  baglar.forEach((b) => {
    const k = kalem.get(b.kalemId);
    if (k && !k.iptal && k.urunId === emir.urunId && k.renkId === emir.renkId) gler[k.id] = srecKalemG(m, k);
  });
  const bedenler = Object.keys(emir.bedenMiktarlari || {}).filter((o) => srecEmirMiktari(emir, o) > 0);
  return { gler, baglar, bedenler };
}
function srecEmirGuncelSonucu(m, emir) {
  const x = srecEmirGirdisi(m, emir);
  return srecEmirSonucu(x.gler, x.baglar, emir.id, x.bedenler);
}
// Emir ilk kez kurulurken sabitleme: bağlı kalemlerin o anki sonucu. Hata varsa sabitlenmez.
function srecEmirSabitle(m, emir, setSurumu) {
  const s = srecEmirGuncelSonucu(m, emir);
  if (s.hatalar.length) return { hata: s.hatalar };
  return { receteSabit: s.satirlar, bilgi: { surum: SREC_SURUM, setSurumu: setSurumu || 0, ozet: s.ozet } };
}

// ---- REÇETE FARKI (kullanıcıya gösterilen) ------------------------------------------------------------
// Satırlar (standart satır | eklenen malzeme) + mamul bedeni ile eşlenir: "toka değişti" çıkan + eklenen değil DEĞİŞEN görünür.
// Karşılaştırılan alanlar özete giren alanların hepsi (anahtardakiler hariç); böylece "fark boş" ⇔ "özet aynı" (birim testinde sınanır).
const SREC_FARK_ALANLARI = ["durum", "kaynak", "degisiklikId", "hammaddeUrunId", "varyantId", "renkId", "olcuId", "miktar", "birimId", "proses", "aciklama", "eklemeId", "mamulRenkId"];
const srecFarkAnahtari = (r) => `${r.standartSatirId || r.eklemeId || r.id}@${r.mamulOlcuId}`;
function srecReceteFarki(eski, yeni) {
  const a = new Map((eski || []).map((r) => [srecFarkAnahtari(r), r])), b = new Map((yeni || []).map((r) => [srecFarkAnahtari(r), r]));
  const eklenen = [], cikan = [], degisen = [];
  for (const [k, r] of b) if (!a.has(k)) eklenen.push({ anahtar: k, yeni: r });
  for (const [k, r] of a) {
    if (!b.has(k)) { cikan.push({ anahtar: k, eski: r }); continue; }
    const y = b.get(k), alanlar = {};
    SREC_FARK_ALANLARI.forEach((f) => {
      const x = f === "miktar" ? srecSayiMetni(r[f]) : srecM(r[f]), z = f === "miktar" ? srecSayiMetni(y[f]) : srecM(y[f]);
      if (x !== z) alanlar[f] = [r[f], y[f]];
    });
    if (Object.keys(alanlar).length) degisen.push({ anahtar: k, eski: r, yeni: y, alanlar });
  }
  const sir = (l) => l.sort((p, q) => (p.anahtar < q.anahtar ? -1 : p.anahtar > q.anahtar ? 1 : 0));
  sir(eklenen); sir(cikan); sir(degisen);
  return { eklenen, cikan, degisen, ayni: !eklenen.length && !cikan.length && !degisen.length };
}

// ---- REZERVASYON (sabit reçeteden) ---------------------------------------------------------------
// Etkin satır × emrin o bedendeki miktarı; varyant başına toplam. Sunucuda srec_emir_rezervasyon ile aynı.
function srecEmirRezervasyonlari(emir, satirlar) {
  const t = new Map();
  for (const r of satirlar || []) {
    if (r.durum !== "etkin") continue;
    const n = srecSayi((emir.bedenMiktarlari || {})[r.mamulOlcuId]);
    if (!(n > 0)) continue;
    if (!t.has(r.varyantId)) t.set(r.varyantId, { emirId: emir.id, varyantId: r.varyantId, hammaddeUrunId: r.hammaddeUrunId, renkId: r.renkId, olcuId: r.olcuId, birimId: r.birimId, miktar: 0 });
    const x = t.get(r.varyantId);
    x.miktar = srecSayi(x.miktar + srecSayi(srecSayi(r.miktar) * n));
  }
  return [...t.values()].sort((p, q) => (p.varyantId < q.varyantId ? -1 : p.varyantId > q.varyantId ? 1 : 0));
}

// ---- EMRİN DURUMU, İŞ VERME KAPISI, ONAYLI GÜNCELLEME (O14) --------------------------------------
// Kullanıcı (3 Aralık, O14): "Otomatik yeniden sabitleme yapma. Başlamamış emirde farkı göster; kullanıcı onayıyla reçete ve
// rezervasyonu tek işlemde güncelle. Güncellenene kadar o emirde iş verme dursun. Başlamış emir değişmesin."
// Eski kayıt (receteSabit / receteSabitBilgi yok): bu kurallar UYGULANMAZ, kayda dokunulmaz (Y9) — bugünkü akışta kalır.
function srecEmirDurumu(m, emir) {
  if (!emir || !emir.receteSabit || !emir.receteSabitBilgi) return { yeniYapi: false, isVermeEngeli: null };
  const baslamis = srecEmirBaslamisMi(emir);
  if (emir.iptal) return { yeniYapi: true, iptal: true, baslamis, isVermeEngeli: { kod: "EMIR_IPTAL", ileti: "Emir iptal edildi" } };
  if (baslamis) return { yeniYapi: true, baslamis: true, guncellemeBekliyor: false, isVermeEngeli: null };
  const guncel = srecEmirGuncelSonucu(m, emir);
  const guncellemeBekliyor = guncel.ozet !== emir.receteSabitBilgi.ozet;
  let isVermeEngeli = null;
  if (guncel.hatalar.length) isVermeEngeli = { kod: "RECETE_GUNCELLENEMEZ", ileti: "Emrin güncel reçetesi hesaplanamıyor (eksik / geçersiz) — iş verilemez", hatalar: guncel.hatalar };
  else if (guncellemeBekliyor) isVermeEngeli = { kod: "RECETE_GUNCELLEME_BEKLIYOR", ileti: "Sipariş reçetesi değişti; farkı onaylayıp emrin reçetesini güncelleyin — o zamana kadar iş verilemez" };
  return { yeniYapi: true, baslamis: false, guncel, fark: srecReceteFarki(emir.receteSabit, guncel.satirlar), guncellemeBekliyor, isVermeEngeli };
}
function srecIsVermeKapisi(m, emir) {
  return srecEmirDurumu(m, emir).isVermeEngeli;
}
// Tek işlem: yeni sabit reçete + bilgi + emrin rezervasyonlarının TAMAMI (eskilerin yerine). Sunucu (Aşama 2) aynı içeriği tek
// transaction'da yazar; istemci yalnız ekranda onayladığı farkın iki ucunun özetini gönderir (onay = { eskiOzet, yeniOzet }).
// Ret: ESKI_KAYIT · EMIR_IPTAL · EMIR_BASLAMIS · RECETE_GECERSIZ · DEGISIKLIK_YOK ·
//      GORULEN_FARK_ESKI (onaylanan farkın "eski" ucu artık emrin reçetesi değil: arada başka güncelleme oldu) ·
//      OZET_FARKLI (onaylanan "yeni" uç sunucunun hesapladığından farklı: sipariş arada yine değişti).
function srecEmirReceteGuncelle(m, emir, onay, setSurumu) {
  if (!emir || !emir.receteSabit || !emir.receteSabitBilgi) return { hata: "ESKI_KAYIT" };
  if (emir.iptal) return { hata: "EMIR_IPTAL" };
  if (srecEmirBaslamisMi(emir)) return { hata: "EMIR_BASLAMIS" };
  const guncel = srecEmirGuncelSonucu(m, emir);
  if (guncel.hatalar.length) return { hata: "RECETE_GECERSIZ", hatalar: guncel.hatalar };
  if (guncel.ozet === emir.receteSabitBilgi.ozet) return { hata: "DEGISIKLIK_YOK" };
  if (!onay || onay.eskiOzet !== emir.receteSabitBilgi.ozet) return { hata: "GORULEN_FARK_ESKI" };
  if (onay.yeniOzet !== guncel.ozet) return { hata: "OZET_FARKLI" };
  const yeni = { ...emir, receteSabit: guncel.satirlar,
    receteSabitBilgi: { surum: SREC_SURUM, setSurumu: setSurumu || emir.receteSabitBilgi.setSurumu || 0, ozet: guncel.ozet,
      oncekiOzet: emir.receteSabitBilgi.ozet, guncellemeSayisi: (emir.receteSabitBilgi.guncellemeSayisi || 0) + 1 } };
  return { emir: yeni, rezervasyonlar: srecEmirRezervasyonlari(yeni, guncel.satirlar), fark: srecReceteFarki(emir.receteSabit, guncel.satirlar) };
}

// ---- MRP: TEK SONUÇ REÇETESİYLE İHTİYAÇ (açık bağla) --------------------------------------------
// Kullanıcı (3 Aralık): "Sipariş değiştiğinde o MRP güncel olsun, üretim emrini beklemeye gerek yok." + O14 + açık bağ:
//   · planlanmamış (kalem, beden)   → KALEMİN kendi güncel onaylı sonucu × (kalem miktarı − aktif bağlar), eksiye düşmez;
//   · BAŞLAMAMIŞ emir                → emrin GÜNCEL sonucu (bağlı kalemlerden) × emrin beden miktarı. Sabit reçeteden farklıysa emir
//                                      `guncellemeBekleyen` listesinde (kendiliğinden değişmez; iş verme durur). Güncel sonuç
//                                      hesaplanamıyorsa (bağsız beden / çakışma / hata) sabit reçete sayılır, emir `guncellenemeyen`de;
//   · BAŞLAMIŞ emir                  → emrin SABİT reçetesi, tamamlanan adımlar düşülür;
//   · iptal emir                     → sayılmaz (bağları da düşer → adet planlanmamışa döner);
//   · eski kayıt (sabit reçetesiz)   → bu hesaba girmez, `kapsamDisi` (bugünkü MRP yolunda; dokunulmaz).
// Bir adet ya planlanmamışta ya emirde sayılır: bağ ≤ kalem miktarı olduğu sürece toplam = sipariş (+ emrin siparişsiz fazlası).
// m: { kalemler, emirler, baglar, standartlar, siparisGeneli, katalog }
function srecSiparisIhtiyaci(m) {
  const toplam = new Map();
  const ekle = (r, n, kaynak) => {
    if (!(n > 0) || r.durum !== "etkin") return;
    const a = r.varyantId || `${r.hammaddeUrunId}|${r.renkId}|${r.olcuId}`;
    if (!toplam.has(a)) toplam.set(a, { varyantId: r.varyantId, hammaddeUrunId: r.hammaddeUrunId, renkId: r.renkId, olcuId: r.olcuId, birimId: r.birimId, gereken: 0, planlanmamis: 0, emirden: {} });
    const t = toplam.get(a), x = srecSayi(srecSayi(r.miktar) * n);
    t.gereken = srecSayi(t.gereken + x);
    if (kaynak === null) t.planlanmamis = srecSayi(t.planlanmamis + x);
    else t.emirden[kaynak] = srecSayi((t.emirden[kaynak] || 0) + x);
  };
  const bagli = new Map();
  srecAktifBaglar(m).forEach((b) => { const a = `${b.kalemId}@${b.olcuId}`; bagli.set(a, srecSayi((bagli.get(a) || 0) + srecSayi(b.miktar))); });

  // Planlanmamış miktarın sonucu hatalıysa (kimliksiz satır, varyant yok …) ihtiyaç yine hesaplanır ama kalem `kalemHatalari`nda
  // listelenir: MRP eksik malzemeyi sessizce "yok" saymasın, ekran kalemi kırmızı göstersin (sipariş onayı zaten durur).
  const planlanmamislar = [], kalemHatalari = [];
  for (const k of m.kalemler || []) {
    const kh = [];
    for (const o of Object.keys(k.bedenMiktarlari || {}).sort()) {
      const siparis = srecKalemMiktari(k, o), bag = bagli.get(`${k.id}@${o}`) || 0;
      const kalan = srecSayi(Math.max(0, siparis - bag));
      planlanmamislar.push({ kalemId: k.id, olcuId: o, siparis, bagli: bag, planlanmamis: kalan });
      if (kalan > 0) { const b = srecBedenSonucu(srecKalemG(m, k), o); kh.push(...b.hatalar); b.satirlar.forEach((r) => ekle(r, kalan, null)); }
    }
    if (kh.length) kalemHatalari.push({ kalemId: k.id, hatalar: srecHataTekil(kh) });
  }
  const guncelKullanilan = [], guncellemeBekleyen = [], guncellenemeyen = [], kapsamDisi = [];
  for (const e of m.emirler || []) {
    if (e.iptal) continue;
    if (!e.receteSabit || !e.receteSabitBilgi) { kapsamDisi.push(e.id); continue; }
    const bitti = new Set(e.tamamlananProsesler || []);
    let satirlar = e.receteSabit;
    if (!srecEmirBaslamisMi(e)) {
      const gs = srecEmirGuncelSonucu(m, e);
      if (gs.hatalar.length) guncellenemeyen.push({ emirId: e.id, hatalar: gs.hatalar });
      else {
        satirlar = gs.satirlar;
        guncelKullanilan.push(e.id);
        if (gs.ozet !== e.receteSabitBilgi.ozet) guncellemeBekleyen.push(e.id);
      }
    }
    satirlar.forEach((r) => { if (!bitti.has(r.proses)) ekle(r, srecEmirMiktari(e, r.mamulOlcuId), e.id); });
  }
  const satirlar = [...toplam.values()].sort((a, b) => (`${a.hammaddeUrunId}|${a.varyantId}` < `${b.hammaddeUrunId}|${b.varyantId}` ? -1 : 1));
  return { satirlar, planlanmamislar, kalemHatalari, guncelKullanilan, guncellemeBekleyen, guncellenemeyen, kapsamDisi, bagUyarilari: srecBagHatalari(m) };
}
