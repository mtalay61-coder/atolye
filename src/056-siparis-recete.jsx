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
          satirlar.push({ ...temel, id: `${r.id}~${sec.id}`, kaynak, degisiklikId: sec.id, renkId: srecM(v.renkId) });
          continue;
        }
      }
    }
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
// Başlamış emir: verilen kaydı, geçerli tüketim fişi ya da tamamlanmış adım. Başlamış emir yeniden sabitlenmez (Y8); başlamamışta
// yalnız AÇIK işlemle — bu işlev karar vermez, yalnız izin verilip verilmediğini söyler.
function srecEmirBaslamisMi(emir) {
  return !!(emir && ((emir.verilenSayisi || 0) > 0 || (emir.tuketimFisSayisi || 0) > 0 || (emir.tamamlananProsesler || []).length > 0));
}
function srecYenidenSabitlenebilirMi(emir) {
  return !!(emir && emir.receteSabit && !srecEmirBaslamisMi(emir));
}

// ---- MRP: TEK SONUÇ REÇETESİYLE İHTİYAÇ ----------------------------------------------------------
// Kullanıcı (3 Aralık): "Sipariş değiştiğinde o MRP güncel olsun, üretim emrini beklemeye gerek yok." Bu yüzden:
//   · planlanmamış miktar            → kalemin GÜNCEL onaylı sonuç reçetesi;
//   · BAŞLAMAMIŞ emre bağlı miktar  → yine GÜNCEL onaylı sonuç (emrin bedenleri için). Emrin sabit reçetesi bundan farklıysa emir
//                                     "yeniden sabitleme bekliyor" listesine girer (sabit reçete KENDİLİĞİNDEN değişmez; Y8);
//   · BAŞLAMIŞ emre bağlı miktar    → EMRİN SABİT reçetesi (başlamış üretim sonraki değişikliklerden etkilenmez).
// Bir adet ya planlanmamışta ya emirde sayılır: kalem başına planlanmamış = max(0, sipariş − emirlere bağlanan). Emir siparişten fazla
// planlandıysa emrin ihtiyacı yine emrin tamamıdır (gerçekten üretilecek), planlanmamış 0 kalır (eksiye düşmez, iki kez sayılmaz).
// Emrin tamamlanmış adımlarının satırları ihtiyaçtan düşer (bugünkü MRP ile aynı kural).
// m: { kalemler: [{ urunId, renkId, olcuId, miktar, degisiklikler }], emirler: [{ id, urunId, renkId, bedenMiktarlari: { olcuId: n },
//      receteSabit, receteSabitBilgi, tamamlananProsesler, verilenSayisi, tuketimFisSayisi }], standartlar, siparisGeneli, katalog }
function srecSiparisIhtiyaci(m) {
  const plan = new Map();
  for (const e of m.emirler || []) {
    Object.entries(e.bedenMiktarlari || {}).forEach(([o, n]) => {
      const a = `${e.urunId}|${e.renkId}|${o}`;
      plan.set(a, srecSayi((plan.get(a) || 0) + Number(n || 0)));
    });
  }
  const toplam = new Map();
  const ekle = (r, n, kaynakAnahtari) => {
    if (!(n > 0) || r.durum !== "etkin") return;
    const a = r.varyantId || `${r.hammaddeUrunId}|${r.renkId}|${r.olcuId}`;
    if (!toplam.has(a)) toplam.set(a, { varyantId: r.varyantId, hammaddeUrunId: r.hammaddeUrunId, renkId: r.renkId, olcuId: r.olcuId, birimId: r.birimId, gereken: 0, planlanmamis: 0, emirden: {} });
    const t = toplam.get(a), x = srecSayi(r.miktar * n);
    t.gereken = srecSayi(t.gereken + x);
    if (kaynakAnahtari === null) t.planlanmamis = srecSayi(t.planlanmamis + x);
    else t.emirden[kaynakAnahtari] = srecSayi((t.emirden[kaynakAnahtari] || 0) + x);
  };
  // Kalemin (ürün + renk) değişiklikleri — aynı grubun beden satırları aynı değişiklik kümesini taşır; ilk dolu olan alınır.
  const grupDegisiklikleri = (urunId, renkId) => ((m.kalemler || []).find((k) => k.urunId === urunId && k.renkId === renkId && k.degisiklikler) || {}).degisiklikler || [];
  const gBul = (urunId, renkId) => ({ standart: (m.standartlar || {})[urunId] || [], kalem: { urunId, renkId }, siparisGeneli: m.siparisGeneli, degisiklikler: grupDegisiklikleri(urunId, renkId), katalog: m.katalog });

  const planlanmamislar = [];
  for (const k of m.kalemler || []) {
    const a = `${k.urunId}|${k.renkId}|${k.olcuId}`;
    const ayrilan = Math.min(Number(k.miktar || 0), plan.get(a) || 0);   // aynı ürün+renk+bedende birden çok kalem: sırayla düşülür
    plan.set(a, srecSayi((plan.get(a) || 0) - ayrilan));
    const kalan = srecSayi(Number(k.miktar || 0) - ayrilan);
    planlanmamislar.push({ urunId: k.urunId, renkId: k.renkId, olcuId: k.olcuId, planlanmamis: kalan });
    if (kalan <= 0) continue;
    srecBedenSonucu({ ...gBul(k.urunId, k.renkId), degisiklikler: k.degisiklikler || grupDegisiklikleri(k.urunId, k.renkId) }, k.olcuId).satirlar.forEach((r) => ekle(r, kalan, null));
  }
  const yenidenSabitlemeBekleyen = [], guncelKullanilan = [];
  for (const e of m.emirler || []) {
    const bitti = new Set(e.tamamlananProsesler || []);
    let satirlar = e.receteSabit || [];
    if (!srecEmirBaslamisMi(e)) {
      const ks = srecKalemSonucu(gBul(e.urunId, e.renkId), Object.keys(e.bedenMiktarlari || {}));
      satirlar = ks.satirlar;
      guncelKullanilan.push(e.id);
      if (!e.receteSabitBilgi || e.receteSabitBilgi.ozet !== ks.ozet) yenidenSabitlemeBekleyen.push(e.id);
    }
    satirlar.forEach((r) => {
      if (bitti.has(r.proses)) return;
      ekle(r, Number((e.bedenMiktarlari || {})[r.mamulOlcuId] || 0), e.id);
    });
  }
  const satirlar = [...toplam.values()].sort((a, b) => (`${a.hammaddeUrunId}|${a.varyantId}` < `${b.hammaddeUrunId}|${b.varyantId}` ? -1 : 1));
  return { satirlar, planlanmamislar, guncelKullanilan, yenidenSabitlemeBekleyen };
}
