// ================= U1 — MEVCUT EKRANLARIN D1 OKUMASI YENİ STOK MODELİNDEN (yalnız okuma) =================
//
// Kullanıcı (21 Aralık): "İki paralel uygulama istemiyorum. Mevcut Stok, Üretim, Sipariş ve Muhasebe menülerini esas al."
// Plan 251 §3 U1: D1'de Stok, Ürün Stok, Depo, sipariş "ayrılan / sevk" ve alış "yolda" bilgisi yeni görünümlerden gösterilir.
// U0 ölçümü (251 §5.1): D1'de aynı mamul için yeni model 50 / ayrılmış 20 derken Ürün Stok 0, Depo "—" gösteriyordu —
// eski ekranlar donmuş eski kaydı (ürünün varyant miktarı, eski rezervasyon defteri) okuyordu.
//
// NE YAPAR:
//   * D1'de (açık dönem D0 değil) ve model kuruluyken sunucunun görünümlerinden TEK bir okuma deposu kurar:
//       stk2_depo_durum_v  → varyant başına depoda / ayrılmış / serbest (bütün depoların toplamı)
//       stk2_ihtiyac_v     → ihtiyaç başına miktar / ayrılan / yolda / eksik / sevk edilen (sahip: satış kalemi ya da üretim)
//       stk2_yolda_v       → alış kalemine bağlı yoldaki miktar
//     Ekran hesap YAPMAZ: üç sayı da görünümden gelir (158 `Stk2Bakiye` ile aynı ilke). Yalnız depolar arası toplama yapılır.
//   * Eski kayıt (ürün, renk adı, beden adı) varyant KİMLİĞİNE 045 `kimlikVaryantBul` ile çözülür — kalem eşlemesi (159-kabul) ile
//     aynı kural. Aynı adlı birden çok varyant ya da kimlik deposu yoksa eşleşme YOK sayılır; ad benzerliğiyle tahmin yapılmaz.
//
// NE YAPMAZ (bilerek):
//   * Hiçbir şey yazmaz. Sunucu, tetik, veri modeli değişmez.
//   * D0'da ya da model kurulu değilken hiçbir şey okumaz, hiçbir ekranı değiştirmez (depo "kapalı" kalır; bütün işlevler bugünkü
//     sonucu verir). Mevcut senaryoların AYNI kalmasının nedeni bu.
//   * Ürün nesnesine (state'e, yerel kopyaya) YENİ MODEL SAYISI KOYMAZ. Ürünün `variants[].miktar` alanı `varyantlar` tablosuna yazılan
//     bir sütun ve D1 tetiği o tabloyu korumuyor (stk2_eski_yol_koru yalnız stk_fis / stk_hareket / car_hareket / siparis_kalemleri /
//     stok_rezervasyonlari). Görünüm sayısı oraya sızsaydı eski kayıt sessizce değişirdi. Bunun için:
//       - ekranlara giden ürün listesi AYRI bir kopyadır (`stk2UrunGorunumu`), işaretli varyantlar taşır;
//       - ürün kaydının iki kapısında (100 `saveStok` başı, 035 `varyantlar` satır çıkarımı) işaret görülürse ASIL miktar geri konur,
//         görünümün eklediği varyant atılır (`stk2GorunumuSoy`, `stk2VaryantAsilMiktar`).
//
// Okunamazsa (ağ, yetki) depo "hata" durumuna geçer ve ekranlar ŞERİTLE bunu söyler; eski sayılar "yeni model" diye gösterilmez.

const STK2_OKUMA = {
  durum: "kapali",   // "kapali" | "yukleniyor" | "acik" | "hata"
  hata: "",
  zaman: null,
  varyant: new Map(),        // varyantId → { depoda, ayrilan, serbest }
  ihtiyacVaryant: new Map(), // varyantId → [{ id, sahipTur, sahipId, miktar, ayrilan, yolda, eksik, sevkEdilen }]
  ihtiyacSahip: new Map(),   // `${sahipTur}|${sahipId}` → [ihtiyaç]
  yoldaKalem: new Map(),     // alış kalemi kimliği → yolda toplamı
  yoldaVaryant: new Map(),   // varyantId → [{ alisKalemId, siparisId, yolda }]
  surum: 0,
};

function stk2OkumaAcikMi() { return STK2_OKUMA.durum === "acik"; }
// D1 dalının devrede olup olmadığı (açık ya da yüklenemedi): ekranlar şeridi buna göre çizer.
function stk2OkumaD1Mi() { return STK2_OKUMA.durum !== "kapali"; }

const _s2n = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };

// Depoyu sunucudan kurar. `d1` false ise kapatır (okuma yok). Döner: yeni durum.
async function stk2OkumaYukle(d1) {
  if (!d1) {
    if (STK2_OKUMA.durum !== "kapali") { Object.assign(STK2_OKUMA, { durum: "kapali", hata: "", zaman: null }); STK2_OKUMA.surum++; }
    return STK2_OKUMA.durum;
  }
  try {
    const [durum, ihtiyac, yolda] = await Promise.all([
      supabaseTumSatirlar("stk2_depo_durum_v", "select=varyant_id,depoda,ayrilan,serbest&order=varyant_id,depo_id"),
      supabaseTumSatirlar("stk2_ihtiyac_v", "select=id,sahip_tur,sahip_id,varyant_id,miktar,ayrilan,yolda,eksik,sevk_edilen,iptal&order=id"),
      supabaseTumSatirlar("stk2_yolda_v", "select=alis_kalem_id,siparis_id,varyant_id,yolda&order=alis_kalem_id,sira"),
    ]);
    const varyant = new Map();
    (durum || []).forEach((r) => {
      const o = varyant.get(r.varyant_id) || { depoda: 0, ayrilan: 0, serbest: 0 };
      varyant.set(r.varyant_id, { depoda: stokYuvarla(o.depoda + _s2n(r.depoda)), ayrilan: stokYuvarla(o.ayrilan + _s2n(r.ayrilan)), serbest: stokYuvarla(o.serbest + _s2n(r.serbest)) });
    });
    const ihtiyacVaryant = new Map(), ihtiyacSahip = new Map();
    (ihtiyac || []).filter((r) => !r.iptal).forEach((r) => {
      const ih = { id: r.id, sahipTur: r.sahip_tur, sahipId: r.sahip_id, varyantId: r.varyant_id, miktar: _s2n(r.miktar), ayrilan: _s2n(r.ayrilan),
        yolda: _s2n(r.yolda), eksik: _s2n(r.eksik), sevkEdilen: _s2n(r.sevk_edilen) };
      if (!ihtiyacVaryant.has(r.varyant_id)) ihtiyacVaryant.set(r.varyant_id, []);
      ihtiyacVaryant.get(r.varyant_id).push(ih);
      const sk = `${r.sahip_tur}|${r.sahip_id}`;
      if (!ihtiyacSahip.has(sk)) ihtiyacSahip.set(sk, []);
      ihtiyacSahip.get(sk).push(ih);
    });
    const yoldaKalem = new Map(), yoldaVaryant = new Map();
    (yolda || []).forEach((r) => {
      yoldaKalem.set(r.alis_kalem_id, stokYuvarla((yoldaKalem.get(r.alis_kalem_id) || 0) + _s2n(r.yolda)));
      if (!yoldaVaryant.has(r.varyant_id)) yoldaVaryant.set(r.varyant_id, []);
      yoldaVaryant.get(r.varyant_id).push({ alisKalemId: r.alis_kalem_id, siparisId: r.siparis_id, yolda: _s2n(r.yolda) });
    });
    Object.assign(STK2_OKUMA, { durum: "acik", hata: "", zaman: new Date(), varyant, ihtiyacVaryant, ihtiyacSahip, yoldaKalem, yoldaVaryant });
  } catch (e) {
    // Eski sayılar "yeni model" diye gösterilmez: depo boşaltılır, ekranlar şeritte hatayı söyler.
    Object.assign(STK2_OKUMA, { durum: "hata", hata: String((e && e.message) || e).slice(0, 160), zaman: new Date(),
      varyant: new Map(), ihtiyacVaryant: new Map(), ihtiyacSahip: new Map(), yoldaKalem: new Map(), yoldaVaryant: new Map() });
  }
  STK2_OKUMA.surum++;
  return STK2_OKUMA.durum;
}

// Eski (ürün, renk adı, beden adı) → varyant kimliği. Eşleşme yoksa null (tahmin yok).
function stk2VaryantKimligi(urunId, renk, beden) {
  const k = typeof kimlikVaryantBul === "function" ? kimlikVaryantBul(urunId, olcuGoster(renk) || "Standart", olcuGoster(beden) || "Standart") : null;
  return k && k.varyantId ? k.varyantId : null;
}
// Varyantın yeni model sayıları; açık değilse ya da eşleşmezse null. Kayıtlı ama hiç hareketi olmayan varyant 0 / 0 / 0'dır (görünümde satırı yok).
function stk2VaryantDurumu(urunId, renk, beden) {
  if (!stk2OkumaAcikMi()) return null;
  const id = stk2VaryantKimligi(urunId, renk, beden);
  if (!id) return null;
  return { varyantId: id, ...(STK2_OKUMA.varyant.get(id) || { depoda: 0, ayrilan: 0, serbest: 0 }) };
}

// ─────────── Ekranlara giden ürün listesi (yalnız görünüm) ───────────
// D1 açıkken her stoklu ürünün varyant miktarı yeni modelin DEPODA toplamıdır. Eşleşmeyen varyantın miktarı 0 gösterilir ve işaretlenir
// (eski sayı "yeni model" diye gösterilmez); yeni modelde olup eski listede olmayan varyant (sunucuda açılmış renk / ölçü) görünüme eklenir.
// Her işaretli varyant `stk2Gorunum: { asil }` taşır: `asil` eski kayıttaki miktar (eklenen varyantta null → kayıtta atılır).
const _stk2GorunumAsli = new WeakMap();   // görünüm ürünü → asıl ürün (değişmeden geri gelirse aynı nesne döner)
function stk2UrunGorunumu(urunler) {
  if (!stk2OkumaAcikMi() || !Array.isArray(urunler)) return urunler;
  return urunler.map((p) => {
    if (!p || p.kategori === "Hizmet") return p;
    const kullanilan = new Set();
    const variants = (p.variants || []).map((v) => {
      const id = stk2VaryantKimligi(p.id, v.renk, v.beden);
      if (id) kullanilan.add(id);
      const d = id ? (STK2_OKUMA.varyant.get(id) || { depoda: 0 }) : null;
      return { ...v, miktar: d ? d.depoda : 0, stk2Gorunum: { asil: v.miktar ?? 0, eslesmedi: !id } };
    });
    const kimlikli = typeof urunKimlikVaryantlari === "function" ? (urunKimlikVaryantlari(p.id) || []) : [];
    kimlikli.forEach((k) => {
      if (kullanilan.has(k.varyantId)) return;
      const d = STK2_OKUMA.varyant.get(k.varyantId);
      if (!d || (!d.depoda && !d.ayrilan)) return;   // hareketsiz yeni varyant listeyi kalabalıklaştırmaz
      variants.push({ renk: k.renkAd, beden: k.olcuAd, miktar: d.depoda, minStok: 0, stk2Gorunum: { asil: null, eklendi: true } });
    });
    const g = { ...p, variants };
    _stk2GorunumAsli.set(g, p);
    return g;
  });
}
// Görünüm işaretli varyantın kayda gidecek miktarı (035 kapısı): asıl miktar. İşaretsizse kendi miktarı.
function stk2VaryantAsilMiktar(v) {
  return v && v.stk2Gorunum ? (v.stk2Gorunum.asil || 0) : ((v && v.miktar) || 0);
}
// Ürün listesinden görünüm izini siler (100 `saveStok` kapısı): değişmeden gelen görünüm ürünü asıl nesneye döner; düzenlenmiş kopyada
// işaretli varyantın miktarı asıl değerine geri konur, görünümün eklediği varyant atılır. İşaret yoksa liste aynen döner.
function stk2GorunumuSoy(liste) {
  if (!Array.isArray(liste)) return liste;
  let degisti = false;
  const sonuc = liste.map((p) => {
    if (!p) return p;
    const asil = _stk2GorunumAsli.get(p);
    if (asil) { degisti = true; return asil; }
    if (!(p.variants || []).some((v) => v && v.stk2Gorunum)) return p;
    degisti = true;
    const variants = [];
    (p.variants || []).forEach((v) => {
      if (!v || !v.stk2Gorunum) { variants.push(v); return; }
      if (v.stk2Gorunum.eklendi) return;
      const { stk2Gorunum, ...temiz } = v;
      variants.push({ ...temiz, miktar: stk2Gorunum.asil });
    });
    return { ...p, variants };
  });
  return degisti ? sonuc : liste;
}

// ─────────── 020 `stokDurumu` D1 dalı ───────────
// Eski hesap stoğu eski rezervasyon defterinin taleplerine FIFO dağıtıyordu. D1'de ayırma sunucuda açık bir kayıt (tahsis); burada
// yeniden dağıtılmaz. Dönen nesne `stokDurumu` ile AYNI BİÇİMDE (çağıranlar değişmesin) ve sayılar görünümden:
//   stok = depoda, rezerve = ayrılmış, serbest = serbest (sunucunun hesabı);
//   talepler = varyantın açık ihtiyaçları: kalan = ayrılan + yolda + eksik (sevk / tüketimle kapanmamış kısım), karşılanan = ayrılan.
//   yolda = yalnız ihtiyaca BAĞLI yoldaki alım (stk2_yolda_v). Bağsız bekleyen alış bu dalda sayılmaz (`yoldaBagsizSayilmadi`).
// Eşleşme yoksa null (çağıran eski hesaba DÖNMEZ; şerit eşleşmeyeni söyler — `stokDurumu` içinde).
function stk2StokDurumu(urunId, renk, beden, tumSiparisler) {
  const d = stk2VaryantDurumu(urunId, renk, beden);
  if (!d) return null;
  const kalemSiparis = new Map();
  (tumSiparisler || []).forEach((s) => (s.kalemler || []).forEach((k) => { if (k && k.id) kalemSiparis.set(k.id, s); }));
  const talepler = (STK2_OKUMA.ihtiyacVaryant.get(d.varyantId) || []).map((ih) => {
    const sp = ih.sahipTur === "satis_kalem" ? kalemSiparis.get(ih.sahipId) : null;
    const kalan = stokYuvarla(ih.ayrilan + ih.yolda + ih.eksik);
    return { id: ih.id, stk2IhtiyacId: ih.id, sahipTur: ih.sahipTur, siparisId: sp ? sp.id : null, siparisNo: sp ? sp.siparisNo : null,
      uretimId: ih.sahipTur === "uretim" ? ih.sahipId : null, urunId, renk, beden,
      miktar: ih.miktar, kalan, defterKalan: kalan, fazlaRezerve: 0, karsilanan: ih.ayrilan, yolda: ih.yolda, acik: ih.eksik };
  }).filter((t) => t.kalan > 0);
  const yoldaSatir = STK2_OKUMA.yoldaVaryant.get(d.varyantId) || [];
  const yoldaToplam = stokYuvarla(yoldaSatir.reduce((t, y) => t + y.yolda, 0));
  const alisSp = new Map((tumSiparisler || []).filter((s) => s.tip === "Alış").map((s) => [s.id, s]));
  return {
    stk2: true, varyantId: d.varyantId,
    stok: d.depoda, stokEksi: d.depoda < 0, ortakHesap: false, fazlaRezerveToplam: 0,
    talepler,
    toplamTalep: stokYuvarla(talepler.reduce((t, x) => t + x.kalan, 0)),
    stoktanKarsilanan: d.ayrilan,
    yoldaToplam,
    acikToplam: stokYuvarla(talepler.reduce((t, x) => t + x.acik, 0)),
    serbestStok: d.serbest,
    rezerve: d.ayrilan,
    serbest: d.serbest,
    yoldaRezerve: yoldaToplam,
    yoldaToplamAlim: yoldaToplam,
    yoldaRezerveliAlim: yoldaToplam,
    yoldaSerbest: 0,
    yoldaBagsizSayilmadi: true,
    beklenenSerbest: d.serbest,
    bekleyenAlislar: yoldaSatir.map((y) => { const s = alisSp.get(y.siparisId); return { alisId: y.siparisId, alisNo: s ? s.siparisNo : y.siparisId,
      cariId: s ? s.cariId : null, durum: s ? s.durum : "", miktar: y.yolda, rezerveliMi: true, rezervasyonlar: [] }; }),
  };
}

// Satış kalemi / alış kalemi özetleri (sipariş kartı).
function stk2SatisKalemOzeti(kalemId) {
  if (!stk2OkumaAcikMi() || !kalemId) return null;
  const l = STK2_OKUMA.ihtiyacSahip.get(`satis_kalem|${kalemId}`);
  if (!l || !l.length) return null;
  return l.reduce((t, ih) => ({ miktar: stokYuvarla(t.miktar + ih.miktar), ayrilan: stokYuvarla(t.ayrilan + ih.ayrilan), yolda: stokYuvarla(t.yolda + ih.yolda),
    eksik: stokYuvarla(t.eksik + ih.eksik), sevkEdilen: stokYuvarla(t.sevkEdilen + ih.sevkEdilen) }), { miktar: 0, ayrilan: 0, yolda: 0, eksik: 0, sevkEdilen: 0 });
}
function stk2AlisKalemYolda(kalemId) {
  if (!stk2OkumaAcikMi() || !kalemId) return null;
  return STK2_OKUMA.yoldaKalem.has(kalemId) ? STK2_OKUMA.yoldaKalem.get(kalemId) : 0;
}

// ─────────── Şerit: ekranın neyi gösterdiğini açıkça söyler ───────────
// D0 / model yok → hiçbir şey çizmez (ekran bugünkü gibi). `eslesmeyen`: ekranın bildiği, kimliğe çözülemeyen varyant sayısı.
function Stk2OkumaSeridi({ eslesmeyen = 0, onYenile, kapsam = "" }) {
  if (!stk2OkumaD1Mi()) return null;
  const hata = STK2_OKUMA.durum === "hata", yuk = STK2_OKUMA.durum === "yukleniyor";
  const saat = STK2_OKUMA.zaman ? STK2_OKUMA.zaman.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <div data-stk2-okuma-serit={STK2_OKUMA.durum} style={{ fontSize: 12, padding: "6px 10px", margin: "0 0 8px", borderRadius: "var(--erp-r-md)",
      border: `1px solid ${hata ? "var(--erp-danger)" : "var(--erp-border)"}`, background: hata ? "#fff4f2" : "var(--erp-panel, #f7f7f4)", color: hata ? "var(--erp-danger)" : "var(--erp-text-2)",
      display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      {hata
        ? <span>Yeni stok modeli okunamadı ({STK2_OKUMA.hata}). {kapsam || "Miktarlar"} gösterilemiyor — eski kayıt D1'de güncel değil.</span>
        : yuk ? <span>Yeni stok modeli okunuyor…</span>
          : <span>{kapsam || "Miktarlar"} yeni stok modelinden (bütün depoların toplamı{saat ? `, ${saat}` : ""}).
            {eslesmeyen > 0 && <b data-stk2-eslesmeyen={eslesmeyen} style={{ color: "var(--erp-warn)" }}> {eslesmeyen} renk / beden yeni modelde tek bir varyanta eşlenemedi — 0 gösteriliyor.</b>}</span>}
      {onYenile && <button type="button" data-stk2-okuma-yenile="1" onClick={onYenile} style={{ fontSize: 12, padding: "2px 8px", cursor: "pointer" }}>Yenile</button>}
    </div>
  );
}
function stk2GorunumEslesmeyenSayisi(urunler) {
  let n = 0;
  (urunler || []).forEach((p) => (p && p.variants || []).forEach((v) => { if (v && v.stk2Gorunum && v.stk2Gorunum.eslesmedi) n++; }));
  return n;
}

// D1'de eşleşmeyen / okunamayan varyant: sıfır ve işaretli (çağıranlar `stokDurumu` biçimini bekler).
function stk2EslesmeyenStokDurumu() {
  return { stk2: true, stk2Eslesmedi: true, stok: 0, stokEksi: false, ortakHesap: false, fazlaRezerveToplam: 0, talepler: [], toplamTalep: 0,
    stoktanKarsilanan: 0, yoldaToplam: 0, acikToplam: 0, serbestStok: 0, rezerve: 0, serbest: 0, yoldaRezerve: 0, yoldaToplamAlim: 0,
    yoldaRezerveliAlim: 0, yoldaSerbest: 0, yoldaBagsizSayilmadi: true, beklenenSerbest: 0, bekleyenAlislar: [] };
}

// ─────────── Sipariş listesi / kartı rozeti (U1) ───────────
// D1'de satış siparişinin kalemlerinde ayırma / sevk / eksik, alış siparişinin kalemlerinde ihtiyaca bağlı yoldaki miktar yeni modelden.
// Eski `karsilanan` sütunu D1'de güncellenmiyor (242 §5); onun yerine bu sayılar gösterilir, eski sütun silinmez.
// Hiçbir kalem yeni modelde değilse (eşlenmemiş eski sipariş) rozet çizilmez — "0" yanlış güven verirdi; okunamadıysa uyarı rozeti.
function Stk2SiparisRozeti({ siparis }) {
  if (!stk2OkumaD1Mi() || !siparis) return null;
  const stil = { fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "var(--erp-panel-2)", color: "var(--erp-text-2)" };
  if (STK2_OKUMA.durum === "hata") return <span data-stk2-siparis-rozet="hata" className="mono" style={{ ...stil, color: "var(--erp-danger)" }} title={STK2_OKUMA.hata}>yeni model okunamadı</span>;
  if (!stk2OkumaAcikMi()) return null;
  const kalemler = siparis.kalemler || [];
  if (siparis.tip === "Alış") {
    const l = kalemler.map((k) => (STK2_OKUMA.yoldaKalem.has(k.id) ? STK2_OKUMA.yoldaKalem.get(k.id) : null)).filter((x) => x != null);
    if (!l.length) return null;
    return <span data-stk2-siparis-rozet="alis" className="mono" style={stil} title="Yeni stok modeli: bu alışın ihtiyaçlara bağlı, henüz kabul edilmemiş miktarı">yolda (bağlı) {stokYuvarla(l.reduce((t, x) => t + x, 0))}</span>;
  }
  const oz = kalemler.map((k) => stk2SatisKalemOzeti(k.id)).filter(Boolean);
  if (!oz.length) return null;
  const t = oz.reduce((a, o) => ({ ayrilan: a.ayrilan + o.ayrilan, sevk: a.sevk + o.sevkEdilen, eksik: a.eksik + o.eksik, yolda: a.yolda + o.yolda }), { ayrilan: 0, sevk: 0, eksik: 0, yolda: 0 });
  return (
    <span data-stk2-siparis-rozet="satis" className="mono" style={stil}
      title={`Yeni stok modeli (${oz.length}/${kalemler.length} kalem eşli): depodan bu siparişe ayrılan, sevk edilen, yoldan beklenen ve karşılanmamış (eksik) miktar`}>
      ayrılan {stokYuvarla(t.ayrilan)} · sevk {stokYuvarla(t.sevk)}{t.yolda ? ` · yolda ${stokYuvarla(t.yolda)}` : ""} · eksik {stokYuvarla(t.eksik)}{oz.length < kalemler.length ? ` · ${kalemler.length - oz.length} kalem eşsiz` : ""}
    </span>
  );
}
