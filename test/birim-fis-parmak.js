// BİRİM — PARMAK İZİ KALICI İŞ KİMLİKLERİNİ KORUR (aday 1.744.283). Kullanıcı (7 Aralık, 274 incelemesi): "İşlem tanımada kalıcı iş
// kimliklerini koru: cari, ürün, varyant, kasa/banka hesabı, sipariş, kalem ve atama. Yalnız bu gönderimde üretilen geçici hareket
// kimliklerini dışarıda bırak. Belirsiz işlem varken farklı müşteri, ürün veya hesapla aynı tutarlı ikinci işlemi sına. Aynı işlemin gerçek
// yeniden denemesi yine tek kayıt oluşturmalı."
// 274'te (`078 fisParmakIzi`) `uid()` biçimli ve UUID her değer "*" oluyordu: A müşterisine 100 ₺ tahsilat belirsiz kalmışken B müşterisine
// 100 ₺ tahsilatın izi aynı çıkıyor, B'nin kimliği A'nınkiyle değiştiriliyordu. Yükler GERÇEK kurucularla (078 `paraFisiYuku`,
// `fisKesCariSatiri`, `fisKesKasaHareketi`) kurulur; kimlikler uygulamanın `uid()` biçiminde ve UUID'dir (eski desenin yakaladığı biçim).
const depo = {};
global.window = { localStorage: { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } },
  __supabaseYenidenDenemeMs: [0, 0, 0], __fisDogrulamaMs: [0, 0] };
const E = require("./erp.cjs");
const { fisParmakIzi, fisIstegiYenidenKullan, fisKesGonder, fisDogrulamalariOku, paraFisiYuku } = E;
if (E.yazmaOturumuAyarla) E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "\n    çıkan   :", JSON.stringify(a)); } };
let sayac = 0;
// uygulamanın `uid()` biçimi (önek-zaman36-rastgele) — her çağrı YENİ değer: formun yeniden kurulması gibi
const yeniUid = (onek) => `${onek}-${(1765000000000 + (++sayac) * 7919).toString(36)}-${(sayac * 2654435761 % 1679616).toString(36).padStart(4, "0")}`;
const UUID = (n) => `${String(n).padStart(8, "0")}-1111-4222-8333-${String(n).padStart(12, "0")}`;

const CARI_A = "cari-mj3k2p1a-7xq2", CARI_B = "cari-mj3k2p9z-c41m";
const KASA = "kasa-mj1a0b2c-00aa", BANKA = "banka-mj1a0b9d-11bb";
// TAHSİLAT — 100-app `paraFisiKes` → `paraFisiYuku` çağrısıyla aynı biçim (fişte cari ADI yok, müşteriyi yalnız `cariId` taşır): cari satırı + kasa ayağı, ikisi de bu gönderimde üretilen kimlikle; muhasebe bağı
const tahsilat = ({ cari = CARI_A, hesap = KASA, tutar = 100, zaman = "2026-12-07T10:00:00.000Z", istek = yeniUid("fis") } = {}) => {
  const bag = yeniUid("mhbag");
  const h = { id: yeniUid("mhrk"), tarih: "2026-12-07", tip: "Tahsilat", tutar, paraBirimi: "TRY", aciklama: "Tahsilat", muhasebeBagId: bag };
  const kasaHareketi = { id: yeniUid("mhrk"), tarih: "2026-12-07", tip: "Giriş", tutar, paraBirimi: "TRY", muhasebeBagId: bag, cariId: cari, zaman };
  return paraFisiYuku({ fis: { tur: "Tahsilat", onek: "TH" }, cariId: cari, hareketler: [h],
    kasa: { hesapId: hesap, hesapTur: hesap === KASA ? "kasa" : "banka", hareket: kasaHareketi }, istek, zaman, kullaniciAd: "sınama" }).yuk;
};
// STOK satırı (038 `stokV2HareketSatiri` biçimi: satırın kendi kimliği bu gönderimde üretilir; ürün / varyant / renk / ölçü / sipariş /
// kalem / üretim / reçete kimlikleri kalıcı) + fiş kalemi (`hareketId` satırın kendi kimliğine bağlı)
const satis = ({ urun = "urun-mj0aa1b2-9k2l", varyant = UUID(1), renk = UUID(2), olcu = UUID(3), siparis = "sip-mj2b7c8d-4f4f", kalem = "kalem-mj2b7c9e-5g5g",
  atama = "atama-mj2c0d1e-6h6h", cari = CARI_A, miktar = -1, zaman = "2026-12-07T10:00:00.000Z" } = {}) => {
  const satirId = yeniUid("hrk"), cariSatirId = yeniUid("hrk");
  return { istek: yeniUid("fis"),
    fis: { aile: "stok", tur: "Satış", tarih: zaman, cariId: cari, siparisId: siparis, tutar: 250, ek: { atamaId: atama },
      kalemler: [{ urunId: urun, miktar, hareketId: satirId }] },
    stok: { satirlar: [{ id: satirId, fisId: "«FIS»", urunId: urun, varyantId: varyant, renkId: renk, olcuId: olcu, miktar, siparisId: siparis, kalemId: kalem,
      cariId: cari, uretimId: null, tarih: "2026-12-07", ek: { atamaId: atama } }] },
    cari: { satirlar: [E.fisKesCariSatiri(cari, { id: cariSatirId, tarih: "2026-12-07", zaman, tip: "Satış", tutar: 250, paraBirimi: "TRY",
      fisNo: "«FIS»", siparisId: siparis, kalemId: kalem, esId: null })] },
    alt: { siparis_kalemleri: { satirlar: [{ id: kalem, karsilanan: 3, miktar: 10 }], artis: [{ id: kalem, miktar: 1 }] } } };
};
const ayni = (a, b) => fisParmakIzi(a) === fisParmakIzi(b);

(async () => {
  // 1. KALICI KİMLİK FARKI → AYRI İŞLEM
  bekle("tahsilat: A ↔ B müşterisi, aynı tutar / kasa / gün → AYRI iz", ayni(tahsilat({ cari: CARI_A }), tahsilat({ cari: CARI_B })), false);
  bekle("tahsilat: aynı müşteri, kasa ↔ banka hesabı → AYRI iz", ayni(tahsilat({ hesap: KASA }), tahsilat({ hesap: BANKA })), false);
  bekle("tahsilat: aynı müşteri, 100 ↔ 101 ₺ → AYRI iz", ayni(tahsilat({ tutar: 100 }), tahsilat({ tutar: 101 })), false);
  const farkli = [["ürün", { urun: "urun-mj0aa1b3-0z0z" }], ["varyant", { varyant: UUID(11) }], ["renk", { renk: UUID(12) }], ["ölçü", { olcu: UUID(13) }],
    ["sipariş", { siparis: "sip-mj2b7c8d-9x9x" }], ["kalem", { kalem: "kalem-mj2b7c9e-0y0y" }], ["atama", { atama: "atama-mj2c0d1e-1w1w" }], ["cari", { cari: CARI_B }]];
  bekle(`satış: ${farkli.map((f) => f[0]).join(" / ")} kimliği farklı → her biri AYRI iz`,
    farkli.map(([ad, d]) => [ad, ayni(satis(), satis(d))]), farkli.map(([ad]) => [ad, false]));

  // 2. AYNI İŞLEMİN YENİDEN KURULMASI → AYNI İZ (yeni satır kimlikleri, yeni muhasebe bağı, yeni zaman damgası, yeni istek)
  bekle("tahsilat yeniden kuruldu (yeni hareket / kasa satırı / bağ kimliği, yeni zaman) → AYNI iz",
    ayni(tahsilat({ zaman: "2026-12-07T10:00:00.000Z" }), tahsilat({ zaman: "2026-12-07T10:07:31.000Z" })), true);
  bekle("satış yeniden kuruldu (yeni stok / cari satır kimliği, yeni zaman) → AYNI iz",
    ayni(satis({ zaman: "2026-12-07T10:00:00.000Z" }), satis({ zaman: "2026-12-07T10:09:00.000Z" })), true);
  const s2 = satis(); s2.alt.siparis_kalemleri.satirlar[0].karsilanan = 4;   // başka cihaz güncellemesi: kalemin son hâli değişti
  bekle("satış: kalemin karşılananı değişti (bağlı kaydın son hâli), artış aynı → AYNI iz", ayni(satis(), s2), true);
  // bağ YAPISI izde: fiş kalemi kendi satırına değil başka satıra bağlıysa ayrı
  const s3 = satis(); s3.fis.kalemler[0].hareketId = s3.cari.satirlar[0].id;
  bekle("satış: fiş kaleminin bağlı olduğu satır farklı → AYRI iz", ayni(satis(), s3), false);
  // çek: bu işlemde DOĞAN çekin kimliği geçici (yeniden kurulunca yeni); VAR OLAN çekin kimliği kalıcı
  const cekli = (cekId, onceki) => { const y = tahsilat(); y.kasa.cekler = [{ id: cekId, veri: { id: cekId, tutar: 100, cariId: CARI_A,
    hareketler: [{ id: yeniUid("cekh"), durum: "Ciro Edildi" }] }, onceki: onceki ? { id: cekId, tutar: 100, cariId: CARI_A, hareketler: [] } : null }]; return y; };
  bekle("yeni çek (önceki hâli yok) yeniden kuruldu, yeni çek kimliği → AYNI iz", ayni(cekli(yeniUid("cek"), false), cekli(yeniUid("cek"), false)), true);
  bekle("var olan çek X ↔ çek Y cirosu → AYRI iz", ayni(cekli("cek-mj00x0x0-xxxx", true), cekli("cek-mj00y0y0-yyyy", true)), false);

  // 3. KULLANICININ ÖLÇTÜĞÜ AKIŞ — gerçek `fisKesGonder`: A'nın tahsilatı belirsiz kalır; B'nin tahsilatı hazırlanır
  const govdeler = [];
  let sahte;
  global.fetch = async (url, o) => { const y = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, "")); return sahte(y, o); };
  const cevap = (status, g) => ({ ok: status < 300, status, json: async () => g, text: async () => JSON.stringify(g) });
  sahte = () => { throw new TypeError("Failed to fetch"); };   // gönderim de doğrulama okuması da düşer → belirsiz
  const A = tahsilat({ cari: CARI_A });
  const aIstek = A.istek;
  let hataA = null; try { await fisKesGonder(A); } catch (e) { hataA = e; }
  bekle("A (100 ₺) belirsiz kaldı, defterde", [!!(hataA && hataA.sonucBelirsiz), fisDogrulamalariOku().map((x) => x.istek)], [true, [aIstek]]);
  const B = tahsilat({ cari: CARI_B });
  const bIstek = B.istek;
  fisIstegiYenidenKullan(B);   // 079 / 080 gibi çağıran yükü kurunca hemen çağırır
  bekle("B (başka müşteri, 100 ₺) hazırlanınca kimliği DEĞİŞMEZ (A'nınki alınmaz)", [B.istek === bIstek, B.istek === aIstek], [true, false]);
  sahte = (y, o) => { if (y.startsWith("rpc/fis_kes")) { govdeler.push(JSON.parse(o.body).p.istek); return cevap(200, { fisNo: "TH-B", zatenVar: false, kalemler: [] }); } return cevap(200, []); };
  const rB = await fisKesGonder(B);
  bekle("B gönderildi: kendi kimliğiyle, yeni fiş (zatenVar değil); A'nın belirsiz girdisi duruyor",
    [govdeler, rB.fisNo, !!rB.zatenVar, fisDogrulamalariOku().map((x) => x.istek)], [[bIstek], "TH-B", false, [aIstek]]);
  // aynı müşteriye başka HESAPLA aynı tutar → yine yeni işlem
  govdeler.length = 0;
  const A2 = tahsilat({ cari: CARI_A, hesap: BANKA });
  await fisKesGonder(A2);
  bekle("A müşterisine bankaya 100 ₺ (A kasada belirsizken) → kendi kimliği", [govdeler.length === 1 && govdeler[0] === A2.istek, govdeler[0] === aIstek], [true, false]);
  // A'nın GERÇEK yeniden denemesi: form yeniden kuruldu (yeni hareket / bağ kimlikleri, yeni zaman, yeni istek) → A'nın kimliği; sunucu
  // ilkini işlemişti → zatenVar, TEK kayıt; girdi çözüldü
  govdeler.length = 0;
  sahte = (y, o) => { if (y.startsWith("rpc/fis_kes")) { govdeler.push(JSON.parse(o.body).p.istek); return cevap(200, { fisNo: "TH-A", zatenVar: true, kalemler: [] }); } return cevap(200, []); };
  const Ayeniden = tahsilat({ cari: CARI_A, zaman: "2026-12-07T10:12:00.000Z" });
  const rA = await fisKesGonder(Ayeniden);
  bekle("A'nın gerçek yeniden denemesi → A'nın kimliği gönderilir, zatenVar (tek kayıt), girdi çözüldü",
    [govdeler, rA.fisNo, !!rA.zatenVar, fisDogrulamalariOku().length], [[aIstek], "TH-A", true, 0]);

  console.log(`── fis-parmak: ${hata ? "KALDI" : "tamam"} ──`);
  process.exit(hata);
})().catch((e) => { console.log("BLOCKED", e && e.stack); process.exit(1); });
