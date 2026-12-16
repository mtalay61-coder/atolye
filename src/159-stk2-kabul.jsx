// ═══════════════ 159 — YENİ STOK MODELİ A2-E EKRANLARI (12 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (224 + kullanıcı, 12 Aralık: "A2-E'de mal kabulü, tartım, bekleyen satırlar, depo durumu ve gerekli yetki ekranlarına
// odaklanılsın; ayırma ekranı A3-E'de olsun"):
//  * Mal kabul (A2-E1): siparişli / siparişsiz; satır satır sayım / ambalaj / tartım. Eski alış kaleminde eşleme adımı (A2-E3).
//  * Bekleyenler (A2-E2): tartım sapmasıyla bekleyen satırda yeniden tartım, sayımla doğrulama, sapma onayı / reddi (gerekçeli).
//  * Tartım kartı (A2-E7): ürün / varyant net ağırlığı ve sapma sınırı, ambalaj darası; değişiklik geçmişi (yalnız sapma onayı yetkisiyle).
//  * Yetki düzenleyicisine yeni stok anahtarları (A2-E8) — yalnız A2 kurulu veritabanında görünür.
// Depo durumu (A2-E4) ve fiş türleri (A2-E6) 158'de. Ayırma / çözme / devir / yolda bağı / ayrılmış transfer ekranı 159-stk2-ihtiyac (A3-E1).
// Alış Siparişi kalem formunda kimlik seçimi (224 §3 "A2-E1 / A1") bu turda YAPILMADI; kimliksiz kalem burada doğrulamayla eşlenir.
//
// KURALLAR (222 / 224 aynen):
//  * Kimlik esas. Eski kalemde varyant / birim için ÖNERİ, ön seçim, addan seçim YOK (S-A2-1). Kalemin renk / ölçü kimliği varsa yalnız
//    bilgi olarak gösterilir; çelişkiyi sunucu reddeder (M2112).
//  * Tartımda tahmini miktar kabul alanına KENDİLİĞİNDEN yazılmaz; kullanıcı girer. Beklenen ve tahmini, sunucunun karşılaştırması için
//    (bayat kart koruması, M2121) KESİN ondalıkla hesaplanıp gönderilir (`stk2Bol`); ekran kararı vermez.
//  * Mali alan yok (fiyat / tutar okunmaz, gösterilmez). Kişi adı yok; tartım geçmişinde yalnız oturum e-postası (yetki anahtarı) görünür.
//  * Her yazma tek RPC + istek kimliği; belirsiz sonuç 158'deki ortak kayıtla (`STK2_A2_ISLEM`) çözülür.

// Kesin ondalık bölme: a / b, k basamağa yarım-yukarı (sıfırdan uzağa) yuvarlanmış dize. Sunucu `round(x, 6)` ile karşılaştırır;
// kayan noktalı bölme sınırda farklı yuvarlayıp yanlış "kart değişmiş olabilir" reddi üretirdi.
function stk2Ondalik(x) {
  const m = String(x == null ? "" : x).trim().match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!m) return null;
  return { n: (m[1] ? -1n : 1n) * BigInt(m[2] + (m[3] || "")), k: (m[3] || "").length };
}
function stk2Bol(a, b, k = 6) {
  const x = stk2Ondalik(a), y = stk2Ondalik(b);
  if (!x || !y || y.n === 0n) return null;
  let pay = x.n * 10n ** BigInt(y.k + k), payda = y.n * 10n ** BigInt(x.k);
  if (payda < 0n) { pay = -pay; payda = -payda; }
  const eksi = pay < 0n; if (eksi) pay = -pay;
  let q = pay / payda; if ((pay % payda) * 2n >= payda) q += 1n;
  const s = q.toString().padStart(k + 1, "0");
  let r = k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
  if (r.includes(".")) r = r.replace(/0+$/, "").replace(/\.$/, "");
  return (eksi && r !== "0" ? "-" : "") + r;
}
const stk2Metin = (x) => (x == null ? "" : String(x));
const stk2Pozitif = (x) => { const o = stk2Ondalik(String(x).replace(",", ".")); return !!o && o.n > 0n; };
const stk2Nokta = (x) => String(x == null ? "" : x).trim().replace(",", ".");

// Tartım hesabı (ÖNİZLEME; sunucu `stk2_a2_tartim_hesap` ile aynı formül): tahmini = (brüt − adet × dara) / net; sapma = (tahmini −
// beklenen) / beklenen × 100. Sınır tanımsızsa "aşıldı" bilinmez (null).
function stk2TartimOnizle({ brut, adet, dara, net, beklenen, sinir }) {
  if (!stk2Pozitif(brut) || net == null || dara == null || adet == null || beklenen == null) return null;
  const toplamDara = stk2Carp(stk2Metin(adet), stk2Metin(dara));
  if (toplamDara == null) return null;
  const netToplam = stk2Topla(stk2Nokta(brut), `-${toplamDara}`.replace("--", ""));
  const tahmini = stk2Bol(netToplam, stk2Metin(net), 6);
  if (tahmini == null) return null;
  const sapma = (Number(tahmini) - Number(beklenen)) / Number(beklenen) * 100;
  return { tahmini, beklenen: stk2Metin(beklenen), sapma, asildi: sinir == null ? null : Math.abs(sapma) > Number(sinir) };
}

// Ürün bilgisi (birim, varyant, tartım kartı) — kabul ve eşleme ortak. Okuma hatası çağırana fırlar.
async function stk2UrunBilgiOku(urunId) {
  const q = stk2Q(urunId);
  const [ayar, ub, vr, ta, dr] = await Promise.all([
    stk2Oku(`urun_stok_ayar?urun_id=eq.${q}&select=urun_id,ana_birim_id,varsayilan_depo_id`),
    stk2Oku(`urun_birim?urun_id=eq.${q}&aktif=is.true&select=birim_id,katsayi,kullanim`),
    stk2Oku(`stk2_varyant_v?urun_id=eq.${q}&aktif=is.true&select=varyant_id,urun_id,urun_ad,renk_id,renk_ad,renk_kod,olcu_id,olcu_ad`),
    stk2Oku(`stk2_tartim_ayar?urun_id=eq.${q}&select=varyant_id,net_agirlik_g,sapma_yuzde`),
    stk2Oku(`stk2_ambalaj_dara?urun_id=eq.${q}&select=birim_id,dara_g`),
  ]);
  // Varyant etiketi: renk adı (aynı adlı iki renk varsa kodla) / ölçü. Aynı etiketi taşıyan iki kimlik AYIRT EDİLEMEZ → seçilemez.
  const etiketler = vr.map((v) => {
    const ayniAd = vr.filter((x) => x.renk_id !== v.renk_id && kimlikAdAnahtari(x.renk_ad) === kimlikAdAnahtari(v.renk_ad)).length > 0;
    return `${v.renk_id ? v.renk_ad : "Renksiz"}${ayniAd ? ` (${v.renk_kod || "kodsuz"})` : ""} / ${v.olcu_id ? v.olcu_ad : "—"}`;
  });
  const varyantlar = vr.map((v, i) => ({ ...v, etiket: etiketler[i], ayirtEdilemez: etiketler.filter((e) => kimlikAdAnahtari(e) === kimlikAdAnahtari(etiketler[i])).length > 1 }));
  const ad = (varyantlar[0] && varyantlar[0].urun_ad) || "";
  return { ayar: ayar[0] || null, ub, varyantlar, tartim: ta, dara: dr, ad };
}
// İzinli alış birimleri: ana birim (katsayı 1) + `alis` kullanımlı aktif ürün birimleri.
// kullanim: "alis" (alış kalemi / kabul) ya da "satis" (A5: satış kalemi / sevk). Ana birim her ikisinde de izinli (sunucu kuralı aynı).
function stk2AlisBirimleri(u, birimler, kullanim = "alis") {
  if (!u || !u.ayar) return [];
  const l = [{ birim_id: u.ayar.ana_birim_id, katsayi: "1" }];
  u.ub.forEach((x) => { if ((x.kullanim || []).includes(kullanim) && x.birim_id !== u.ayar.ana_birim_id && (birimler.find((b) => b.id === x.birim_id) || {}).aktif) l.push({ birim_id: x.birim_id, katsayi: stk2Metin(x.katsayi) }); });
  return l;
}
// Tartım kartı (kopya alınacak değerler, sunucuyla aynı sıra): net / sınır önce varyant satırından, eksikse ürün satırından; dara: ambalaj
// ana birimse 0, değilse ürün × ambalaj darası.
function stk2TartimKart(u, varyantId, ambBirim) {
  if (!u) return {};
  const v = u.tartim.find((x) => x.varyant_id === varyantId) || {};
  const ur = u.tartim.find((x) => !x.varyant_id) || {};
  const net = v.net_agirlik_g != null ? v.net_agirlik_g : ur.net_agirlik_g;
  const sinir = v.sapma_yuzde != null ? v.sapma_yuzde : ur.sapma_yuzde;
  const dara = u.ayar && ambBirim === u.ayar.ana_birim_id ? 0 : (u.dara.find((d) => d.birim_id === ambBirim) || {}).dara_g;
  return { net: net == null ? null : net, netKaynak: v.net_agirlik_g != null ? "varyant" : ur.net_agirlik_g != null ? "ürün" : null,
    sinir: sinir == null ? null : sinir, dara: dara == null ? null : dara };
}

// ─────────────── A2-E1 — Mal kabul ───────────────
const STK2_ALIS_TIP = "Alış";   // siparisler.tip (sunucu da yalnız bu türün kalemini kabul eder, M2110)
function Stk2MalKabul({ urunler, depolar, birimler, yetkili, yazilabilir, belirsiz, formSifir, gonder, setIleti, yenile, setYenile, ihtiyacEki }) {
  const bos = { tur: "siparisli", cariId: "", siparisId: "", depoId: "", aciklama: "", satirlar: [] };
  const geriYuklu = () => (belirsiz && belirsiz.tur === "kabul" && belirsiz.form ? belirsiz.form : null);
  const [form, setForm] = useState(() => geriYuklu() || bos);
  useEffect(() => { const g = geriYuklu(); if (g) setForm(g); }, [belirsiz && belirsiz.istek]); // eslint-disable-line
  // Belirsiz kabul kesinleşince (doğrulandı / aynı kimlikle yeniden gönderildi) form TEMİZLENİR: aksi hâlde aynı kabul yeni kimlikle
  // ikinci kez yazılabilirdi (A1-E E3-a4 dersi).
  useEffect(() => { if (formSifir) setForm((f) => ({ ...bos, tur: f.tur, depoId: f.depoId })); }, [formSifir]); // eslint-disable-line
  const kilitli = !!belirsiz;
  const [cariler, setCariler] = useState([]);
  const [siparisler, setSiparisler] = useState([]);
  const [kalemler, setKalemler] = useState([]);
  const [eslemeler, setEslemeler] = useState({});       // kalem_id → stk2_kalem_esleme_v (geçerli)
  const [bilgi, setBilgi] = useState({});               // urun_id → stk2UrunBilgiOku
  const [eslemeKalem, setEslemeKalem] = useState(null); // eşleme adımı açık kalem
  const [ssUrun, setSsUrun] = useState("");
  const [ssVaryant, setSsVaryant] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const aktifDepolar = depolar.filter((d) => d.aktif);
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";

  const bilgiYukle = useCallback(async (ids) => {
    const y = {};
    for (const id of Array.from(new Set(ids.filter(Boolean)))) y[id] = await stk2UrunBilgiOku(id);
    setBilgi((b) => ({ ...b, ...y }));
    return y;
  }, []);
  // Liste okumaları: cari (yalnız kimlik + unvan + kod), alış siparişleri (fiyat / tutar YOK).
  useEffect(() => {
    (async () => {
      try {
        const [c, s] = await Promise.all([
          stk2Oku("cariler?select=id,unvan,kod,tip,pasif&order=unvan"),
          // Sıralama `tarih` (17 Aralık, F8 ekran ölçümü): `olusturma` temiz kurulum şemasında YOK (241 YÖ-3 sınıfı) — 400 dönüyor, Promise.all
          // yüzünden cari listesi de boş kalıyordu; Mal kabul siparişli kabul hiç açılmıyordu. tarih iki şemada da var.
          stk2Oku(`siparisler?tip=eq.${stk2Q(STK2_ALIS_TIP)}&select=id,siparis_no,cari_id,durum&order=tarih.desc.nullslast,siparis_no.desc&limit=300`),
        ]);
        setCariler(c.filter((x) => !x.pasif)); setSiparisler(s);
      } catch (e) { setIleti({ tur: "ret", metin: `Cari / sipariş listesi okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
    })();
  }, [yenile]); // eslint-disable-line
  const kalemOku = useCallback(async (siparisId) => {
    if (!siparisId) { setKalemler([]); setEslemeler({}); return; }
    try {
      const [k, e] = await Promise.all([
        stk2Oku(`siparis_kalemleri?siparis_id=eq.${stk2Q(siparisId)}&select=id,siparis_id,urun_id,urun_ad,renk,beden,miktar,karsilanan,birim,ek,sira&order=sira`),
        stk2Oku(`stk2_kalem_esleme_v?siparis_id=eq.${stk2Q(siparisId)}&gecerli=is.true&select=esleme_id,kalem_id,varyant_id,birim_id,birim_ad,katsayi,kalem_miktar,ana_miktar,d0_karsilanan_ana,kabul_edilen,kabul_edilmemis,yolda,kaynak,bayat`),
      ]);
      setKalemler(k);
      const m = {}; e.forEach((x) => { m[x.kalem_id] = x; }); setEslemeler(m);
      await bilgiYukle(k.map((x) => x.urun_id));
    } catch (x) { setIleti({ tur: "ret", metin: `Sipariş kalemleri okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, [bilgiYukle]); // eslint-disable-line
  useEffect(() => { kalemOku(form.tur === "siparisli" ? form.siparisId : ""); }, [form.siparisId, form.tur, yenile]); // eslint-disable-line
  // Geri yüklenmiş formun ürün bilgisi (sayfa yenilenince).
  useEffect(() => { bilgiYukle(form.satirlar.map((s) => s.urun_id)).catch(() => {}); }, [form.satirlar.length]); // eslint-disable-line

  const kalemDurumu = (k) => {
    const e = eslemeler[k.id];
    const ks = k.ek && k.ek.stk2;
    if (e && !e.bayat) return { kod: "eslenmis", ad: `eşlenmiş (${e.kaynak === "kimlik" ? "kalem kimliğinden" : "kullanıcı doğrulamasıyla"})`, varyant: e.varyant_id };
    if (e && e.bayat) return { kod: "bayat", ad: "bayat — kalem eşlemeden sonra değişti, yeniden doğrulama gerekli" };
    if (ks && ks.varyant_id && ks.birim_id) return { kod: "kimlikli", ad: "kimlikli — ilk kabulde kendiliğinden eşlenir", varyant: ks.varyant_id };
    return { kod: "eslenmemis", ad: "eşlenmemiş — doğrulama gerekli" };
  };
  const varyantBul = (urunId, varyantId) => ((bilgi[urunId] || {}).varyantlar || []).find((v) => v.varyant_id === varyantId);
  const satirEkle = (s) => {
    const u = bilgi[s.urun_id];
    // Depo boşsa ürünün varsayılan deposu önerilir (aynı güncellemede; ayrı okuma bayat değer verirdi).
    setForm((f) => ({ ...f, depoId: f.depoId || (u && u.ayar && u.ayar.varsayilan_depo_id) || "",
      satirlar: [...f.satirlar, { anahtar: uid("ks"), kaynak: "sayim", kabulMiktar: "", kabulBirim: (u && u.ayar && u.ayar.ana_birim_id) || "",
        ambBirim: "", ambAdet: "", brut: "", ...s }] }));
  };
  const satirDegis = (anahtar, alan, deger) => setForm((f) => ({ ...f, satirlar: f.satirlar.map((s) => (s.anahtar === anahtar ? { ...s, [alan]: deger } : s)) }));
  const satirSil = (anahtar) => setForm((f) => ({ ...f, satirlar: f.satirlar.filter((s) => s.anahtar !== anahtar) }));

  // Satırın önizlemesi ve gönderilecek yükü. Hata metni varsa satır gönderilemez (yalnız boş / sıfır / biçim dışı alan denetlenir).
  const satirHesap = (s) => {
    const u = bilgi[s.urun_id];
    if (!u || !u.ayar) return { hata: "Ürünün ana birimi tanımlı değil (Tanımlar › Ürün stok ayarı)" };
    const izinli = stk2AlisBirimleri(u, birimler);
    const katsayi = (b) => (izinli.find((x) => x.birim_id === b) || {}).katsayi;
    const y = { varyant_id: s.varyant_id, kaynak: s.kaynak };
    if (form.tur === "siparisli") y.alis_kalem_id = s.alis_kalem_id;
    let beklenen = null, onizleme = null, kart = null;
    if (s.kaynak !== "sayim") {
      if (!s.ambBirim) return { hata: "Ambalaj birimi seçin" };
      if (!stk2Pozitif(s.ambAdet)) return { hata: "Ambalaj adedi sıfırdan büyük olmalı" };
      const k = katsayi(s.ambBirim);
      if (k == null) return { hata: "Ambalaj birimi alışta izinli değil" };
      beklenen = stk2Carp(stk2Nokta(s.ambAdet), k);
      y.ambalaj = { birim_id: s.ambBirim, adet: stk2Nokta(s.ambAdet) };
    }
    if (s.kaynak === "tartim") {
      kart = stk2TartimKart(u, s.varyant_id, s.ambBirim);
      if (!stk2Pozitif(s.brut)) return { hata: "Brüt ağırlık (g) girin", beklenen, kart };
      onizleme = stk2TartimOnizle({ brut: s.brut, adet: stk2Nokta(s.ambAdet), dara: kart.dara, net: kart.net, beklenen, sinir: kart.sinir });
      // Kart tanımsızsa tahmini hesaplanamaz; satır yine gönderilebilir — sunucu M2121 ile söyler (Tanımlar › Tartım kartı).
      y.tartim = onizleme ? { brut_g: stk2Nokta(s.brut), beklenen, tahmini: onizleme.tahmini } : { brut_g: stk2Nokta(s.brut) };
    }
    if (s.kaynak !== "ambalaj") {
      if (!stk2Pozitif(s.kabulMiktar)) return { hata: "Kabul miktarı girin (tartımda tahmini kendiliğinden yazılmaz)", beklenen, onizleme, kart };
      const k = katsayi(s.kabulBirim);
      if (k == null) return { hata: "Kabul birimi alışta izinli değil", beklenen, onizleme, kart };
      y.kabul = { girilen_miktar: stk2Nokta(s.kabulMiktar), birim_id: s.kabulBirim, ana_miktar: stk2Carp(stk2Nokta(s.kabulMiktar), k) };
    }
    return { yuk: y, beklenen, onizleme, kart, ana: s.kaynak === "ambalaj" ? beklenen : y.kabul && y.kabul.ana_miktar };
  };

  const kaydet = async () => {
    if (gonderiliyor || kilitli) return;
    // Gönderilen = doğrulanan: denetimden önceki form fotoğrafı (`fz`) kullanılır; bekleme sırasında yazılan değişiklik bu gönderime girmez.
    const fz = form;
    if (!fz.cariId) { setIleti({ tur: "ret", metin: "Tedarikçi (cari) seçin." }); return; }
    if (!fz.depoId) { setIleti({ tur: "ret", metin: "Kabul deposu seçin." }); return; }
    if (fz.tur === "siparisli" && !fz.siparisId) { setIleti({ tur: "ret", metin: "Siparişli kabulde alış siparişi seçin." }); return; }
    if (!fz.satirlar.length) { setIleti({ tur: "ret", metin: "En az bir satır ekleyin." }); return; }
    const hesaplar = fz.satirlar.map(satirHesap);
    const hatali = hesaplar.findIndex((h) => h.hata);
    if (hatali >= 0) { setIleti({ tur: "ret", metin: `Satır ${hatali + 1}: ${hesaplar[hatali].hata} — kayıt yapılmadı.` }); return; }
    setGonderiliyor(true);
    try {
      // KİMLİK KAPISI (A1-E kalıbı): seçilen varyantlar gönderimden hemen önce sunucudan yeniden okunur; yoksa / pasifse / başka ürüne
      // aitse kayıt DURUR. Sunucu ayrıca satırın varyantını kalem eşlemesiyle karşılaştırır (M2112).
      const ids = Array.from(new Set(fz.satirlar.map((s) => s.varyant_id)));
      let guncel = [];
      try { guncel = await stk2Oku(`stk2_varyant_v?varyant_id=in.(${ids.map(stk2Q).join(",")})&select=varyant_id,urun_id,aktif`); }
      catch (e) { setIleti({ tur: "ret", metin: `Varyantlar doğrulanamadı — kayıt yapılmadı (${String(e.message || e).slice(0, 120)}).` }); return; }
      const sorun = fz.satirlar.find((s) => { const g = guncel.find((x) => x.varyant_id === s.varyant_id); return !g || !g.aktif || g.urun_id !== s.urun_id; });
      if (sorun) { setIleti({ tur: "ret", metin: `Satırdaki varyant artık yok, pasif ya da başka ürüne ait — kayıt yapılmadı. Satırı silip yeniden seçin.` }); return; }
      const istek = uid("stk2k");
      const p = { istek, tur: fz.tur, cari_id: fz.cariId, depo_id: fz.depoId, satirlar: hesaplar.map((h) => h.yuk) };
      if (fz.tur === "siparisli") p.siparis_id = fz.siparisId;
      if (fz.aciklama.trim()) p.aciklama = fz.aciklama.trim();
      const sonuc = await gonder({ tur: "kabul", istek, govde: JSON.stringify({ p }), form: { ...fz }, etiket: `${fz.satirlar.length} satır`, zaman: new Date().toISOString() });
      if (sonuc.ok) {
        const r = sonuc.r || {};
        const bekleyen = (r.satirlar || []).filter((x) => x.durum === "bekliyor").length;
        setIleti({ tur: "ok", metin: `Kabul ${r.no} yazıldı${r.alg_no ? `; ALG fişi ${r.alg_no}` : " (kesin satır yok, ALG fişi açılmadı)"}`
          + `${bekleyen ? `; ${bekleyen} satır BEKLİYOR (tartım sapması — Bekleyenler)` : ""}.` });
        setForm((f) => ({ ...bos, tur: f.tur, depoId: f.depoId }));
        setYenile((n) => n + 1);
      }
    } finally { setGonderiliyor(false); }
  };

  const pasif = !yetkili || !yazilabilir || kilitli || gonderiliyor;
  const ssBilgi = bilgi[ssUrun];
  return (
    <div data-stk2-kabul="1">
      {!yetkili && <div data-stk2="kabul-yetki-yok" style={{ ...stk2Kutu, color: "var(--erp-idle)" }}>Mal kabul yetkiniz yok (Stok · Mal kabul). Liste görünür, kayıt yapılamaz.</div>}
      <div style={stk2Kutu}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {[["siparisli", "Siparişli"], ["siparissiz", "Siparişsiz"]].map(([k, ad]) => (
            <button key={k} type="button" data-stk2-kabul-tur={k} disabled={kilitli} style={stk2Dugme(form.tur === k, kilitli)}
              onClick={() => setForm((f) => ({ ...bos, tur: k, depoId: f.depoId, cariId: f.cariId }))}>{ad}</button>
          ))}
          <label>Tedarikçi <select data-stk2="kabul-cari" style={stk2Girdi} disabled={kilitli} value={form.cariId} onChange={(e) => setF("cariId", e.target.value)}>
            <option value="">— seçin —</option>{cariler.map((c) => <option key={c.id} value={c.id}>{c.unvan}{c.kod != null ? ` (${c.kod})` : ""}</option>)}</select></label>
          {form.tur === "siparisli" && (
            <label>Alış siparişi <select data-stk2="kabul-siparis" style={stk2Girdi} disabled={kilitli || form.satirlar.length > 0} value={form.siparisId}
              onChange={(e) => { const s = siparisler.find((x) => x.id === e.target.value); setForm((f) => ({ ...f, siparisId: e.target.value, cariId: f.cariId || (s && s.cari_id) || "" })); }}>
              <option value="">— seçin —</option>{siparisler.map((s) => <option key={s.id} value={s.id}>{s.siparis_no}{s.durum ? ` · ${s.durum}` : ""}</option>)}</select></label>
          )}
          <label>Depo <select data-stk2="kabul-depo" style={stk2Girdi} disabled={kilitli} value={form.depoId} onChange={(e) => setF("depoId", e.target.value)}>
            <option value="">— seçin —</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
          <input style={stk2Girdi} placeholder="Açıklama" disabled={kilitli} value={form.aciklama} onChange={(e) => setF("aciklama", e.target.value)} />
        </div>
        <div style={{ fontSize: 12, color: "var(--erp-idle)", marginTop: 6 }}>Fiyat / tutar bu ekranda yok; cari hesabına yazılmaz (mali kayıt ayrı aşamada).</div>
      </div>

      {form.tur === "siparisli" && form.siparisId && (
        <div style={stk2Kutu} data-stk2-kalemler="1">
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sipariş kalemleri</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={stk2Hucre}>Ürün / renk / beden (kalemde yazan)</th><th style={stk2Hucre}>Sipariş</th><th style={stk2Hucre}>Eşleme</th>
              <th style={stk2Hucre}>Kabul edilmemiş (ana)</th><th style={stk2Hucre}>Yolda (ana)</th><th style={stk2Hucre}></th></tr></thead>
            <tbody>{kalemler.map((k) => {
              const d = kalemDurumu(k), e = eslemeler[k.id], v = d.varyant && varyantBul(k.urun_id, d.varyant);
              return (
                <tr key={k.id} data-stk2-kalem={k.id} data-stk2-kalem-durum={d.kod}>
                  <td style={stk2Hucre}>{k.urun_ad} / {k.renk || "—"} / {k.beden || "—"}</td>
                  <td style={stk2Hucre}>{stk2Sayi(k.miktar)} {k.birim || ""}</td>
                  <td style={stk2Hucre}>{d.ad}{v ? <div style={{ fontSize: 12 }}>→ {v.etiket}{e ? ` · ${stk2Sayi(e.katsayi)} × ${e.birim_ad}` : ""}</div> : null}</td>
                  <td style={stk2Hucre} data-stk2-kabul-edilmemis="1">{e && !e.bayat ? stk2Sayi(e.kabul_edilmemis) : "—"}</td>
                  <td style={stk2Hucre}>{e && !e.bayat ? stk2Sayi(e.yolda) : "—"}</td>
                  <td style={stk2Hucre}>
                    {(d.kod === "eslenmis" || d.kod === "kimlikli") && v && !v.ayirtEdilemez && (
                      <button type="button" data-stk2="kalem-satir-ekle" disabled={pasif} style={stk2Dugme(false, pasif)}
                        onClick={() => satirEkle({ alis_kalem_id: k.id, urun_id: k.urun_id, varyant_id: d.varyant })}>Satır ekle</button>
                    )}
                    {(d.kod === "eslenmis" || d.kod === "kimlikli") && !v && <span style={{ color: "var(--erp-void)" }}>Eşlemedeki varyant pasif ya da yok</span>}
                    {(d.kod === "eslenmemis" || d.kod === "bayat") && (
                      <button type="button" data-stk2="kalem-esle" disabled={pasif} style={stk2Dugme(true, pasif)} onClick={() => setEslemeKalem(k)}>Doğrula ve eşle</button>
                    )}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
          {!kalemler.length && <div style={{ color: "var(--erp-idle)" }}>Kalem yok.</div>}
        </div>
      )}
      {eslemeKalem && (
        <Stk2EslemeAdimi kalem={eslemeKalem} bilgi={bilgi[eslemeKalem.urun_id]} birimler={birimler} pasif={pasif} gonder={gonder} setIleti={setIleti} ihtiyacEki={ihtiyacEki}
          kapat={() => setEslemeKalem(null)} bitti={() => { setEslemeKalem(null); kalemOku(form.siparisId); }} />
      )}

      {form.tur === "siparissiz" && (
        <div style={stk2Kutu} data-stk2-siparissiz="1">
          <label>Ürün <select data-stk2="ss-urun" style={stk2Girdi} disabled={pasif} value={ssUrun}
            onChange={(e) => { setSsUrun(e.target.value); setSsVaryant(""); if (e.target.value) bilgiYukle([e.target.value]).catch((x) => setIleti({ tur: "ret", metin: `Ürün bilgisi okunamadı: ${String(x.message || x).slice(0, 160)}` })); }}>
            <option value="">— ürün —</option>
            {(urunler || []).filter((u) => !u.pasif).slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr")).map((u) => <option key={u.id} value={u.id}>{u.ad}</option>)}</select></label>{" "}
          <label>Renk / ölçü <select data-stk2="ss-varyant" style={stk2Girdi} disabled={pasif || !ssBilgi} value={ssVaryant} onChange={(e) => setSsVaryant(e.target.value)}>
            <option value="">— seçin —</option>
            {(ssBilgi ? ssBilgi.varyantlar : []).map((v) => <option key={v.varyant_id} value={v.varyant_id} disabled={v.ayirtEdilemez}>{v.etiket}{v.ayirtEdilemez ? " (ayırt edilemiyor)" : ""}</option>)}</select></label>{" "}
          <button type="button" data-stk2="ss-satir-ekle" disabled={pasif || !ssVaryant} style={stk2Dugme(false, pasif || !ssVaryant)}
            onClick={() => { satirEkle({ urun_id: ssUrun, varyant_id: ssVaryant }); setSsVaryant(""); }}>Satır ekle</button>
          {ssBilgi && !ssBilgi.varyantlar.length && <div style={{ color: "var(--erp-void)" }}>Bu ürünün aktif varyantı yok.</div>}
        </div>
      )}

      {form.satirlar.length > 0 && (
        <div style={stk2Kutu} data-stk2-kabul-satirlar="1">
          {form.satirlar.map((s, i) => {
            const u = bilgi[s.urun_id], v = varyantBul(s.urun_id, s.varyant_id), h = satirHesap(s), izinli = stk2AlisBirimleri(u, birimler);
            const ana = u && u.ayar ? birimAd(u.ayar.ana_birim_id) : "";
            const bSec = (alan, deger) => (
              <select style={stk2Girdi} disabled={kilitli} value={deger} onChange={(e) => satirDegis(s.anahtar, alan, e.target.value)}>
                <option value="">birim</option>{izinli.map((b) => <option key={b.birim_id} value={b.birim_id}>{birimAd(b.birim_id)}{b.katsayi !== "1" ? ` (= ${stk2Sayi(b.katsayi)} ${ana})` : ""}</option>)}</select>
            );
            return (
              <div key={s.anahtar} data-stk2-kabul-satir={i + 1} style={{ borderBottom: "1px solid var(--erp-line-soft)", padding: "6px 0" }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <b>{i + 1}.</b><span>{(u && u.ad) || s.urun_id} / {v ? v.etiket : s.varyant_id}</span>
                  {[["sayim", "Sayım"], ["ambalaj", "Ambalaj"], ["tartim", "Tartım"]].map(([k, ad]) => (
                    <label key={k}><input type="radio" name={`kaynak-${s.anahtar}`} data-stk2-kaynak={k} disabled={kilitli} checked={s.kaynak === k} onChange={() => satirDegis(s.anahtar, "kaynak", k)} /> {ad}</label>
                  ))}
                  <button type="button" disabled={kilitli} style={stk2Dugme(false, kilitli)} onClick={() => satirSil(s.anahtar)}>Sil</button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
                  {s.kaynak !== "sayim" && <>Ambalaj {bSec("ambBirim", s.ambBirim)}
                    <input data-stk2="amb-adet" style={{ ...stk2Girdi, width: 70 }} placeholder="adet" disabled={kilitli} value={s.ambAdet} onChange={(e) => satirDegis(s.anahtar, "ambAdet", e.target.value)} /></>}
                  {s.kaynak === "tartim" && <input data-stk2="brut" style={{ ...stk2Girdi, width: 100 }} placeholder="brüt (g)" disabled={kilitli} value={s.brut} onChange={(e) => satirDegis(s.anahtar, "brut", e.target.value)} />}
                  {s.kaynak !== "ambalaj" && <>Kabul <input data-stk2="kabul-miktar" style={{ ...stk2Girdi, width: 80 }} placeholder="miktar" disabled={kilitli} value={s.kabulMiktar} onChange={(e) => satirDegis(s.anahtar, "kabulMiktar", e.target.value)} />
                    {bSec("kabulBirim", s.kabulBirim)}</>}
                </div>
                <div style={{ fontSize: 12, marginTop: 4 }} data-stk2-satir-bilgi="1">
                  {h.beklenen != null && <span>Beklenen {stk2Sayi(h.beklenen)} {ana}{s.kaynak === "ambalaj" ? " — kabul = beklenen (farklıysa sayım ya da tartım)" : ""} · </span>}
                  {s.kaynak === "tartim" && h.kart && (
                    <span>Kart: net {h.kart.net == null ? "TANIMSIZ" : `${stk2Sayi(h.kart.net)} g (${h.kart.netKaynak})`} · dara {h.kart.dara == null ? "TANIMSIZ" : `${stk2Sayi(h.kart.dara)} g`} · sınır {h.kart.sinir == null ? "tanımsız" : `%${stk2Sayi(h.kart.sinir)}`} · </span>
                  )}
                  {h.onizleme && (
                    <span data-stk2-tahmini={h.onizleme.tahmini} style={{ color: h.onizleme.asildi ? "var(--erp-wait)" : "inherit", fontWeight: h.onizleme.asildi ? 700 : 400 }}>
                      Tahmini {stk2Sayi(h.onizleme.tahmini)} {ana} · sapma %{h.onizleme.sapma.toLocaleString("tr-TR", { maximumFractionDigits: 3 })}
                      {h.onizleme.asildi ? " — SINIR AŞILDI: kaydedilirse satır BEKLER, stok girmez" : h.onizleme.asildi === false ? " — sınır içinde" : ""} · </span>
                  )}
                  {h.ana != null && !h.hata && <span>Kabul (ana) {stk2Sayi(h.ana)} {ana}</span>}
                  {h.hata && <span style={{ color: "var(--erp-void)" }}>{h.hata}</span>}
                </div>
              </div>
            );
          })}
          <div style={{ marginTop: 8 }}>
            <button type="button" data-stk2="kabul-kaydet" disabled={pasif} style={stk2Dugme(true, pasif)} onClick={kaydet}>{gonderiliyor ? "Gönderiliyor…" : "Kabulü kaydet"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────── A2-E3 — Alış kalemi eşlemesi (eski / bayat kalem; kullanıcı doğrulaması) ───────────────
// Liste BOŞ başlar: varyant ve birim için öneri / ön seçim / addan seçim YOK (S-A2-1). Kalemin renk / ölçü kimliği varsa bilgi olarak
// gösterilir; çelişen seçim kırmızıyla işaretlenir ama karar sunucunundur (M2112).
function Stk2EslemeAdimi({ kalem, bilgi, birimler, pasif, gonder, setIleti, kapat, bitti, ihtiyacEki }) {
  const [varyantId, setVaryantId] = useState("");
  const [birimId, setBirimId] = useState("");
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  // K-A3-5: eşleme değişikliği açık yolda bağı yüzünden reddedildiyse (M2113) bağ çözme bileşeni bu formun ALTINDA, bu kalemle süzülü
  // açılır; çözümden sonra kullanıcı aynı formda yeniden "Eşlemeyi kaydet"e basar (seçimler korunur).
  const [bagCoz, setBagCoz] = useState(false);
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  if (!bilgi) return <div style={stk2Kutu}>Ürün bilgisi okunuyor…</div>;
  const izinli = stk2AlisBirimleri(bilgi, birimler);
  const v = bilgi.varyantlar.find((x) => x.varyant_id === varyantId);
  const katsayi = (izinli.find((x) => x.birim_id === birimId) || {}).katsayi;
  const ana = katsayi != null ? stk2Carp(stk2Metin(kalem.miktar), katsayi) : null;
  const d0 = katsayi != null ? stk2Carp(stk2Metin(kalem.karsilanan || 0), katsayi) : null;
  const ek = kalem.ek || {};
  const renkKimlik = ek.renkId ? (bilgi.varyantlar.find((x) => x.renk_id === ek.renkId) || {}).renk_ad || ek.renkId : null;
  const olcuKimlik = ek.olcuId ? (bilgi.varyantlar.find((x) => x.olcu_id === ek.olcuId) || {}).olcu_ad || ek.olcuId : null;
  const celiski = v && ((ek.renkId && v.renk_id !== ek.renkId) || (ek.olcuId && v.olcu_id !== ek.olcuId));
  const ana0 = bilgi.ayar ? birimAd(bilgi.ayar.ana_birim_id) : "";
  const gonderEsle = async () => {
    if (calisiyor || !v || !birimId || !onay) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2e");
      const p = { istek, kalem_id: kalem.id, varyant_id: v.varyant_id, birim_id: birimId, kalem_miktar: stk2Metin(kalem.miktar), dogrulama: true };
      const s = await gonder({ tur: "esleme", istek, govde: JSON.stringify({ p }), etiket: `${kalem.urun_ad} / ${kalem.renk || "—"} / ${kalem.beden || "—"}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Kalem eşlendi: ${kalem.urun_ad} → ${v.etiket} · ${stk2Sayi((s.r || {}).ana_miktar)} ${ana0} (ana).` }); bitti(); }
      else if (/M2113/.test(s.hata || "")) setBagCoz(true);
    } finally { setCalisiyor(false); }
  };
  const kapali = pasif || calisiyor;
  return (
    <div style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }} data-stk2-esleme={kalem.id}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Alış kalemi eşlemesi — kullanıcı doğrulaması</div>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 600 }}>Kalemde yazan</div>
          <div>Ürün: {kalem.urun_ad}</div>
          <div>Renk: {kalem.renk || "—"}{renkKimlik ? ` · kalemin renk kimliği: ${renkKimlik}` : ""}</div>
          <div>Beden / ölçü: {kalem.beden || "—"}{olcuKimlik ? ` · kalemin ölçü kimliği: ${olcuKimlik}` : ""}</div>
          <div>Miktar: {stk2Sayi(kalem.miktar)} {kalem.birim || ""} · karşılanan (eski yol): {stk2Sayi(kalem.karsilanan || 0)}</div>
        </div>
        <div>
          <div style={{ fontWeight: 600 }}>Seçim (kimlikle)</div>
          <label>Varyant <select data-stk2="esle-varyant" style={stk2Girdi} disabled={kapali} value={varyantId} onChange={(e) => { setVaryantId(e.target.value); setOnay(false); }}>
            <option value="">— seçin —</option>
            {bilgi.varyantlar.map((x) => <option key={x.varyant_id} value={x.varyant_id} disabled={x.ayirtEdilemez}>{x.etiket}{x.ayirtEdilemez ? " (ayırt edilemiyor)" : ""}</option>)}</select></label>{" "}
          <label>Birim <select data-stk2="esle-birim" style={stk2Girdi} disabled={kapali} value={birimId} onChange={(e) => { setBirimId(e.target.value); setOnay(false); }}>
            <option value="">— seçin —</option>{izinli.map((b) => <option key={b.birim_id} value={b.birim_id}>{birimAd(b.birim_id)}</option>)}</select></label>
          {katsayi != null && <div>Katsayı {stk2Sayi(katsayi)} · ana miktar = {stk2Sayi(kalem.miktar)} × {stk2Sayi(katsayi)} = <b data-stk2-esle-ana={ana}>{stk2Sayi(ana)} {ana0}</b> · eski yolda karşılanan ≈ {stk2Sayi(d0)} {ana0}</div>}
          {celiski && <div style={{ color: "var(--erp-void)" }}>Seçilen varyant kalemin renk / ölçü kimliğiyle çelişiyor — sunucu reddeder.</div>}
        </div>
      </div>
      {v && birimId && (
        <label style={{ display: "block", marginTop: 8 }}><input type="checkbox" data-stk2="esle-onay" disabled={kapali} checked={onay} onChange={(e) => setOnay(e.target.checked)} />{" "}
          Kalemdeki «{kalem.renk || "—"} / {kalem.beden || "—"} / {kalem.birim || "—"}» bilgisinin {v.etiket} varyantına ve {birimAd(birimId)} birimine karşılık geldiğini doğruluyorum.</label>
      )}
      <div style={{ marginTop: 8 }}>
        <button type="button" data-stk2="esle-kaydet" disabled={kapali || !v || !birimId || !onay} style={stk2Dugme(true, kapali || !v || !birimId || !onay)} onClick={gonderEsle}>Eşlemeyi kaydet</button>{" "}
        <button type="button" style={stk2Dugme(false, false)} onClick={kapat}>Vazgeç</button>{" "}
        {ihtiyacEki && <button type="button" data-stk2="esle-bag-coz" style={stk2Dugme(false, false)} onClick={() => setBagCoz(!bagCoz)}>{bagCoz ? "Yolda bağlarını gizle" : "Bu kalemin yolda bağları"}</button>}
      </div>
      {bagCoz && ihtiyacEki && <div style={{ marginTop: 10 }}><Stk2Ihtiyaclar {...ihtiyacEki} odak={{ kalem_id: kalem.id }} gomulu /></div>}
    </div>
  );
}

// ─────────────── A2-E2 — Bekleyen kabul satırları ───────────────
// Liste `stk2_kabul_v` (durum bekliyor). Önceki tartımlar silinmez; her biri kendi KOPYA kart değerleriyle gösterilir (`stk2_tartim_v`).
// Onay / red düğmeleri yalnız sapma onayı yetkisinde görünür; görünmese de sunucu yetkiyi ayrıca denetler (42501).
function Stk2Bekleyenler({ birimler, kabulYetkili, onayYetkili, yazilabilir, formSifir, gonder, setIleti, yenile, setYenile }) {
  const [liste, setListe] = useState(null);
  const [adlar, setAdlar] = useState({});
  const [acik, setAcik] = useState(null);
  const [tartimlar, setTartimlar] = useState([]);
  const [eylem, setEylem] = useState(null);   // { tur: tartim|sayim|onay|red, brut, kabul, sayilan, gerekce }
  const [calisiyor, setCalisiyor] = useState(false);
  const oku = useCallback(async () => {
    try {
      const r = await stk2Oku("stk2_kabul_v?durum=eq.bekliyor&select=*&order=olusturma.desc,satir_no");
      const ids = Array.from(new Set(r.map((x) => x.varyant_id)));
      const ad = {};
      if (ids.length) (await stk2Oku(`stk2_varyant_v?varyant_id=in.(${ids.map(stk2Q).join(",")})&select=varyant_id,urun_ad,renk_id,renk_ad,renk_kod,olcu_id,olcu_ad`))
        .forEach((v) => { ad[v.varyant_id] = `${v.urun_ad} / ${v.renk_id ? v.renk_ad : "Renksiz"}${v.renk_kod ? ` (${v.renk_kod})` : ""} / ${v.olcu_id ? v.olcu_ad : "—"}`; });
      setListe(r); setAdlar(ad);
    } catch (e) { setListe([]); setIleti({ tur: "ret", metin: `Bekleyen satırlar okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile, formSifir]);
  const ac = async (id) => {
    if (acik === id) { setAcik(null); setEylem(null); return; }
    setAcik(id); setEylem(null); setTartimlar([]);
    try { setTartimlar(await stk2Oku(`stk2_tartim_v?kabul_satir_id=eq.${stk2Q(id)}&order=sira&select=*`)); }
    catch (e) { setIleti({ tur: "ret", metin: `Tartımlar okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  const s = liste && acik ? liste.find((x) => x.satir_id === acik) : null;
  const son = tartimlar.length ? tartimlar[tartimlar.length - 1] : null;
  const onizleme = s && eylem && eylem.tur === "tartim"
    ? stk2TartimOnizle({ brut: eylem.brut, adet: s.ambalaj_adet, dara: s.dara_g, net: s.net_agirlik_g, beklenen: s.beklenen, sinir: s.sapma_sinir_yuzde }) : null;
  const gonderEylem = async () => {
    if (!s || !eylem || calisiyor) return;
    const istek = uid("stk2b");
    const p = { istek, satir_id: s.satir_id };
    let tur;
    if (eylem.tur === "tartim") {
      if (!stk2Pozitif(eylem.brut)) { setIleti({ tur: "ret", metin: "Brüt ağırlık (g) girin." }); return; }
      tur = "kabul_tartim";
      p.tartim = onizleme ? { brut_g: stk2Nokta(eylem.brut), beklenen: stk2Metin(s.beklenen), tahmini: onizleme.tahmini } : { brut_g: stk2Nokta(eylem.brut) };
      if (String(eylem.kabul || "").trim()) p.kabul = { girilen_miktar: stk2Nokta(eylem.kabul) };
    } else if (eylem.tur === "sayim") {
      if (!stk2Pozitif(eylem.sayilan)) { setIleti({ tur: "ret", metin: "Sayılan miktarı girin." }); return; }
      tur = "kabul_sayim"; p.sayilan = stk2Nokta(eylem.sayilan);
    } else {
      if (!String(eylem.gerekce || "").trim()) { setIleti({ tur: "ret", metin: "Gerekçe zorunlu." }); return; }
      tur = "kabul_onay"; p.karar = eylem.tur; p.gerekce = eylem.gerekce.trim();
      if (eylem.tur === "onay" && String(eylem.kabul || "").trim()) p.kabul = { girilen_miktar: stk2Nokta(eylem.kabul) };
    }
    setCalisiyor(true);
    try {
      const r = await gonder({ tur, istek, govde: JSON.stringify({ p }), etiket: `${s.kabul_no} satır ${s.satir_no}`, zaman: new Date().toISOString() });
      if (r.ok) {
        const x = r.r || {};
        setIleti({ tur: "ok", metin: `${STK2_A2_ISLEM[tur].ad}: ${s.kabul_no} satır ${s.satir_no} → ${x.durum || ""}${x.alg_no ? ` · ALG fişi ${x.alg_no}` : ""}`
          + `${x.durum === "bekliyor" ? " (son tartım da sınır dışında ya da kabul miktarı verilmedi — satır beklemeye devam ediyor)" : ""}.` });
        setEylem(null); setAcik(null); setYenile((n) => n + 1);
      }
    } finally { setCalisiyor(false); }
  };
  const kapali = !yazilabilir || calisiyor;
  return (
    <div data-stk2-bekleyenler="1">
      <div style={{ marginBottom: 8 }}><b>Bekleyen kabul satırları</b> <span data-stk2-bekleyen-sayi={liste ? liste.length : ""}>({liste ? liste.length : "…"})</span>{" "}
        <button type="button" style={stk2Dugme(false, false)} onClick={oku}>Yenile</button></div>
      {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }}>Bekleyen satır yok.</div>}
      {liste && liste.map((x) => (
        <div key={x.satir_id} style={stk2Kutu} data-stk2-bekleyen={x.satir_id}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", cursor: "pointer" }} onClick={() => ac(x.satir_id)}>
            <b>{x.kabul_no} / {x.satir_no}</b><span>{x.depo_ad}</span><span>{adlar[x.varyant_id] || x.varyant_id}</span>
            <span>beklenen {stk2Sayi(x.beklenen)} · önerilen {stk2Sayi(x.onerilen)}</span>
            <span>sınır {x.sapma_sinir_yuzde == null ? "tanımsız" : `%${stk2Sayi(x.sapma_sinir_yuzde)}`}</span><span>{x.tartim_sayisi} tartım</span>
            {(x.isaret || []).length > 0 && <span>{x.isaret.join(", ")}</span>}
            <span>{new Date(x.olusturma).toLocaleString("tr-TR")}</span>
          </div>
          {acik === x.satir_id && (
            <div style={{ marginTop: 8 }}>
              <table style={{ borderCollapse: "collapse", width: "100%" }} data-stk2-tartimlar="1">
                <thead><tr><th style={stk2Hucre}>#</th><th style={stk2Hucre}>Brüt (g)</th><th style={stk2Hucre}>Net / dara (kopya)</th><th style={stk2Hucre}>Tahmini</th>
                  <th style={stk2Hucre}>Sapma</th><th style={stk2Hucre}>Sınır</th><th style={stk2Hucre}>Zaman</th></tr></thead>
                <tbody>{tartimlar.map((t) => (
                  <tr key={t.id} data-stk2-tartim={t.sira}><td style={stk2Hucre}>{t.sira}</td><td style={stk2Hucre}>{stk2Sayi(t.brut_g)}</td>
                    <td style={stk2Hucre}>{stk2Sayi(t.net_agirlik_g)} / {stk2Sayi(t.dara_g)} × {stk2Sayi(t.ambalaj_adet)}</td>
                    <td style={stk2Hucre}>{Number(t.tahmini).toLocaleString("tr-TR", { maximumFractionDigits: 6 })}</td>
                    <td style={{ ...stk2Hucre, color: t.asildi ? "var(--erp-wait)" : "inherit" }}>%{Number(t.sapma_yuzde).toLocaleString("tr-TR", { maximumFractionDigits: 3 })}{t.asildi ? " (aşıldı)" : ""}</td>
                    <td style={stk2Hucre}>{t.sinir_yuzde == null ? "—" : `%${stk2Sayi(t.sinir_yuzde)}`}</td><td style={stk2Hucre}>{new Date(t.zaman).toLocaleString("tr-TR")}</td></tr>
                ))}</tbody>
              </table>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {kabulYetkili && x.net_agirlik_g != null && <button type="button" data-stk2="b-tartim" disabled={kapali} style={stk2Dugme(eylem && eylem.tur === "tartim", kapali)} onClick={() => setEylem({ tur: "tartim", brut: "", kabul: "" })}>Yeniden tart</button>}
                {kabulYetkili && <button type="button" data-stk2="b-sayim" disabled={kapali} style={stk2Dugme(eylem && eylem.tur === "sayim", kapali)} onClick={() => setEylem({ tur: "sayim", sayilan: "" })}>Sayımla doğrula</button>}
                {onayYetkili && <button type="button" data-stk2="b-onay" disabled={kapali} style={stk2Dugme(eylem && eylem.tur === "onay", kapali)} onClick={() => setEylem({ tur: "onay", kabul: "", gerekce: "" })}>Sapmayı onayla</button>}
                {onayYetkili && <button type="button" data-stk2="b-red" disabled={kapali} style={stk2Dugme(eylem && eylem.tur === "red", kapali)} onClick={() => setEylem({ tur: "red", gerekce: "" })}>Reddet</button>}
                {!kabulYetkili && !onayYetkili && <span data-stk2="b-yetki-yok" style={{ color: "var(--erp-idle)" }}>Bu satırda işlem yetkiniz yok.</span>}
              </div>
              {eylem && (
                <div style={{ ...stk2Kutu, marginTop: 8 }} data-stk2-b-eylem={eylem.tur}>
                  {eylem.tur === "tartim" && (
                    <div>
                      <input data-stk2="b-brut" style={{ ...stk2Girdi, width: 110 }} placeholder="brüt (g)" value={eylem.brut} onChange={(e) => setEylem({ ...eylem, brut: e.target.value })} />{" "}
                      <input data-stk2="b-kabul" style={{ ...stk2Girdi, width: 110 }} placeholder="kabul (ana)" value={eylem.kabul} onChange={(e) => setEylem({ ...eylem, kabul: e.target.value })} />
                      {onizleme && <div data-stk2-tahmini={onizleme.tahmini} style={{ color: onizleme.asildi ? "var(--erp-wait)" : "inherit" }}>Tahmini {stk2Sayi(onizleme.tahmini)} · sapma %{onizleme.sapma.toLocaleString("tr-TR", { maximumFractionDigits: 3 })}{onizleme.asildi ? " — sınır yine aşılıyor: satır beklemeye devam eder" : onizleme.asildi === false ? " — sınır içinde: kesinleşmesi için kabul miktarını girin (tahmini kendiliğinden yazılmaz)" : ""}</div>}
                      {son && <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Önceki tartımlar belgede kalır; son tartım esas alınır.</div>}
                    </div>
                  )}
                  {eylem.tur === "sayim" && <div><input data-stk2="b-sayilan" style={{ ...stk2Girdi, width: 120 }} placeholder="sayılan (ana)" value={eylem.sayilan} onChange={(e) => setEylem({ ...eylem, sayilan: e.target.value })} /> Kabul = sayılan; satır kesinleşir.</div>}
                  {(eylem.tur === "onay" || eylem.tur === "red") && (
                    <div>
                      {eylem.tur === "onay" && <><input data-stk2="b-onay-kabul" style={{ ...stk2Girdi, width: 120 }} placeholder={`kabul (boş = önerilen ${stk2Sayi(s && s.onerilen)})`} value={eylem.kabul} onChange={(e) => setEylem({ ...eylem, kabul: e.target.value })} />{" "}</>}
                      <input data-stk2="b-gerekce" style={{ ...stk2Girdi, width: 280 }} placeholder="Gerekçe (zorunlu)" value={eylem.gerekce} onChange={(e) => setEylem({ ...eylem, gerekce: e.target.value })} />
                      <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>{eylem.tur === "onay" ? "Önerilen ve kesin miktar ayrı saklanır." : "Stok hareketi olmaz; satır reddedildi olarak kalır."}</div>
                    </div>
                  )}
                  <div style={{ marginTop: 6 }}>
                    <button type="button" data-stk2="b-gonder" disabled={kapali} style={stk2Dugme(true, kapali)} onClick={gonderEylem}>Gönder</button>{" "}
                    <button type="button" style={stk2Dugme(false, false)} onClick={() => setEylem(null)}>Vazgeç</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─────────────── A2-E7 — Tartım kartı (net ağırlık, sapma sınırı, ambalaj darası) + değişiklik geçmişi ───────────────
// Yazma: stok·düzenleme + stok·tartim_sapma_onay (ikisi birlikte; sunucu da ikisini arar). Her gerçek değişiklik sunucuda aynı işlemde
// geçmişe düşer (kim: oturum kimliği + e-posta, sunucu zamanı, eski / yeni). Geçmiş yalnız sapma onayı yetkisiyle okunur.
function Stk2TartimKarti({ urunId, ayar, ub, birimler, yetkili, gecmisYetkili, calistir, calisiyor, yenile, setIleti }) {
  const [u, setU] = useState(null);
  const [urunForm, setUrunForm] = useState({ net: "", sinir: "" });
  const [vForm, setVForm] = useState({ varyant: "", net: "", sinir: "" });
  const [dForm, setDForm] = useState({});
  const [gecmis, setGecmis] = useState(null);
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  const oku = useCallback(async () => {
    try {
      const b = await stk2UrunBilgiOku(urunId);
      setU(b);
      const ur = b.tartim.find((x) => !x.varyant_id) || {};
      setUrunForm({ net: stk2Metin(ur.net_agirlik_g), sinir: stk2Metin(ur.sapma_yuzde) });
      const d = {}; b.dara.forEach((x) => { d[x.birim_id] = stk2Metin(x.dara_g); }); setDForm(d);
    } catch (e) { setIleti({ tur: "ret", metin: `Tartım kartı okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, [urunId]); // eslint-disable-line
  useEffect(() => { oku(); setGecmis(null); }, [oku, yenile]);
  const gecmisOku = async () => {
    try { setGecmis(await stk2Rpc("stk2_tartim_gecmis_oku", { p_urun_id: urunId }) || []); }
    catch (e) { setGecmis(null); setIleti({ tur: "ret", metin: `Tartım geçmişi okunamadı.\n${String(e.message || e)}` }); }
  };
  const sayiYaDaBos = (x) => (String(x || "").trim() === "" ? null : Number(stk2Nokta(x)));
  const pasif = !yetkili || calisiyor;
  if (!u) return <div style={{ marginTop: 10 }}>Tartım kartı okunuyor…</div>;
  const vEtiket = (id) => (u.varyantlar.find((v) => v.varyant_id === id) || {}).etiket || id;
  const ambalajlar = ub.filter((x) => x.birim_id !== ayar.ana_birim_id);
  return (
    <div style={{ marginTop: 10, borderTop: "1px solid var(--erp-line-soft)", paddingTop: 8 }} data-stk2-tartim-karti="1">
      <div style={{ fontWeight: 600 }}>Tartım kartı</div>
      {!yetkili && <div data-stk2="tartim-yetki-yok" style={{ fontSize: 12, color: "var(--erp-idle)" }}>Değiştirmek için Stok · Düzenleme ve Stok · Tartım sapması onayı birlikte gerekir.</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
        Ürün geneli: net <input data-stk2="tk-net" style={{ ...stk2Girdi, width: 90 }} disabled={pasif} placeholder="g / birim" value={urunForm.net} onChange={(e) => setUrunForm({ ...urunForm, net: e.target.value })} />
        sınır % <input data-stk2="tk-sinir" style={{ ...stk2Girdi, width: 70 }} disabled={pasif} value={urunForm.sinir} onChange={(e) => setUrunForm({ ...urunForm, sinir: e.target.value })} />
        {yetkili && <button type="button" data-stk2="tk-kaydet" disabled={pasif} style={stk2Dugme(true, pasif)}
          onClick={async () => { if (await calistir("stk2_tartim_ayar_yaz", { p_urun_id: urunId, p_varyant_id: null, p_net_agirlik_g: sayiYaDaBos(urunForm.net), p_sapma_yuzde: sayiYaDaBos(urunForm.sinir) }, "Tartım kartı kaydedildi.")) await oku(); }}>Kaydet</button>}
      </div>
      {u.tartim.filter((x) => x.varyant_id).map((x) => <div key={x.varyant_id} data-stk2-tk-varyant={x.varyant_id}>{vEtiket(x.varyant_id)}: net {x.net_agirlik_g == null ? "üründen" : `${stk2Sayi(x.net_agirlik_g)} g`} · sınır {x.sapma_yuzde == null ? "üründen" : `%${stk2Sayi(x.sapma_yuzde)}`}</div>)}
      {yetkili && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
          Varyanta özel: <select style={stk2Girdi} disabled={pasif} value={vForm.varyant} onChange={(e) => setVForm({ ...vForm, varyant: e.target.value })}>
            <option value="">— varyant —</option>{u.varyantlar.map((v) => <option key={v.varyant_id} value={v.varyant_id} disabled={v.ayirtEdilemez}>{v.etiket}</option>)}</select>
          net <input style={{ ...stk2Girdi, width: 90 }} disabled={pasif} value={vForm.net} onChange={(e) => setVForm({ ...vForm, net: e.target.value })} />
          sınır % <input style={{ ...stk2Girdi, width: 70 }} disabled={pasif} value={vForm.sinir} onChange={(e) => setVForm({ ...vForm, sinir: e.target.value })} />
          <button type="button" disabled={pasif || !vForm.varyant} style={stk2Dugme(true, pasif || !vForm.varyant)}
            onClick={async () => { if (await calistir("stk2_tartim_ayar_yaz", { p_urun_id: urunId, p_varyant_id: vForm.varyant, p_net_agirlik_g: sayiYaDaBos(vForm.net), p_sapma_yuzde: sayiYaDaBos(vForm.sinir) }, "Varyant tartım değeri kaydedildi.")) { setVForm({ varyant: "", net: "", sinir: "" }); await oku(); } }}>Kaydet</button>
        </div>
      )}
      <div style={{ marginTop: 6 }}>Ambalaj darası (ürüne özgü ambalaj; ana birimde dara 0):</div>
      {!ambalajlar.length && <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Bu üründe ambalaj birimi yok.</div>}
      {ambalajlar.map((x) => (
        <div key={x.birim_id} style={{ display: "flex", gap: 8, alignItems: "center" }} data-stk2-tk-dara={birimAd(x.birim_id)}>
          <span style={{ minWidth: 120 }}>{birimAd(x.birim_id)}</span>
          <input style={{ ...stk2Girdi, width: 90 }} disabled={pasif} placeholder="dara (g)" value={dForm[x.birim_id] || ""} onChange={(e) => setDForm({ ...dForm, [x.birim_id]: e.target.value })} />
          {yetkili && <button type="button" data-stk2="tk-dara-kaydet" disabled={pasif || !String(dForm[x.birim_id] || "").trim()} style={stk2Dugme(true, pasif || !String(dForm[x.birim_id] || "").trim())}
            onClick={async () => { if (await calistir("stk2_ambalaj_dara_yaz", { p_urun_id: urunId, p_birim_id: x.birim_id, p_dara_g: Number(stk2Nokta(dForm[x.birim_id])) }, "Dara kaydedildi.")) await oku(); }}>Kaydet</button>}
        </div>
      ))}
      <div style={{ fontSize: 12, color: "var(--erp-idle)", marginTop: 4 }}>Kart değişikliği geçmiş kabulleri değiştirmez: kabul satırı değerleri kopya olarak saklar.</div>
      {gecmisYetkili && (
        <div style={{ marginTop: 6 }}>
          <button type="button" data-stk2="tk-gecmis" style={stk2Dugme(false, false)} onClick={() => (gecmis ? setGecmis(null) : gecmisOku())}>{gecmis ? "Geçmişi gizle" : "Değişiklik geçmişi"}</button>
          {gecmis && (
            <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 6 }} data-stk2-tk-gecmis={gecmis.length}>
              <thead><tr><th style={stk2Hucre}>Zaman (sunucu)</th><th style={stk2Hucre}>Tanım</th><th style={stk2Hucre}>Eski</th><th style={stk2Hucre}>Yeni</th><th style={stk2Hucre}>Değiştiren</th></tr></thead>
              <tbody>{gecmis.map((g) => {
                const yaz = (o) => (!o ? "— (yoktu)" : g.tanim === "dara" ? `dara ${stk2Sayi(o.dara_g)} g` : `net ${o.net_agirlik_g == null ? "—" : `${stk2Sayi(o.net_agirlik_g)} g`} · sınır ${o.sapma_yuzde == null ? "—" : `%${stk2Sayi(o.sapma_yuzde)}`}`);
                return (
                  <tr key={g.id} data-stk2-tk-gecmis-satir={g.id}>
                    <td style={stk2Hucre}>{new Date(g.zaman).toLocaleString("tr-TR")}</td>
                    <td style={stk2Hucre}>{g.tanim === "dara" ? `Dara · ${birimAd(g.birim_id)}` : g.varyant_id ? `Varyant · ${vEtiket(g.varyant_id)}` : "Ürün geneli"}</td>
                    <td style={stk2Hucre}>{yaz(g.eski)}</td><td style={stk2Hucre}>{yaz(g.yeni)}</td>
                    <td style={stk2Hucre}>{g.rol === "authenticated" ? (g.degistiren_eposta || g.degistiren) : g.rol === "yerel" ? "veritabanı yönetimi (oturumsuz)" : g.rol}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────── A2-E8 — Yetki düzenleyicisine yeni stok anahtarları ───────────────
// Tanımlar › Kullanıcılar tablosundaki dört genel işlem (görüntüleme / düzenleme / kaydetme / silme) A2 anahtarlarını kapsamaz; bu
// yüzden bugüne dek bu yetkiler yalnız Yönetici'deydi. Anahtarlar `kullanicilar[].yetkiler.stok.<anahtar>` olarak yazılır (sunucu
// `yetki_var_mi` aynı yerden okur). Yalnız A2 kurulu veritabanında görünür; başka hiçbir ekranı değiştirmez.
const STK2_YETKI_ANAHTARLARI = [
  { key: "mal_kabul", ad: "Mal kabul", aciklama: "Alış kabulü, yeniden tartım, sayımla doğrulama, alış kalemi eşlemesi. Kabul (ALG) fişini geri almak için ayrıca Stok · Silme." },
  { key: "tartim_sapma_onay", ad: "Tartım sapması onayı", aciklama: "Sınırı aşan tartımı gerekçeyle onaylama / reddetme, tartım geçmişini okuma. Tartım kartını değiştirmek için ayrıca Stok · Düzenleme." },
  { key: "ayirma", ad: "Ayırma", aciklama: "Ayırma / çözme / ayrılmış mal transferi (İhtiyaçlar sekmesi). Bu fişleri geri almak için ayrıca Stok · Silme." },
  { key: "devir", ad: "Devir", aciklama: "Ayrılmış stoğun ihtiyaçlar arası devri, neden zorunlu (İhtiyaçlar sekmesi). Geri almak için ayrıca Stok · Silme." },
];
// A5 (17 Aralık, K-T4 açık yetki): "sevk" anahtarı yalnız A5 kurulu veritabanında görünür. Fiyat görme izniyle ilgisi yok (sevk fiyatsız).
const STK2_SEVK_YETKI_ANAHTARI = { key: "sevk", ad: "Satış sevki (irsaliye)", aciklama: "Satış siparişinden depo seçerek kısmi / tam sevk, irsaliye bilgisi düzeltme, satış kalemi eşlemesi. Fiyat görme izni gerekmez. Ayırma için ayrıca Stok · Ayırma; irsaliyeyi geri almak için ayrıca Stok · Silme." };
let stk2A5KuruluBellek = false;
// A3-R (yalnız yerel dal): "Reçete doğrulama" anahtarı `kullanicilar[].yetkiler.uretim.recete_dogrula` (sunucu stk2_yetki aynı yerden
// okur). Yalnız A3 kurulu veritabanında (stk2_uretim_v okunabiliyorsa) görünür. A3-E3 (13 Aralık) "malzeme_ver" (İşi Ver)
// anahtarını ekledi: "yalnız gerekli yetkiyi taşıyan kullanıcıyla sınansın" isteği için. A3-E4 (A3 13. tur) "teslim_al" (Teslim Al) anahtarını
// ekledi (dar yetki ölçümü). A3 14. tur eksikle_kapat'ı ekledi. A3 15. tur (kullanıcı: "Üretime başlatma yetkisini yetki düzenleyicisine
// ekle") uretim_baslat'ı ekledi — sunucu stk2_uretim_baslat ve başlatmanın geri alınması aynı anahtarı okur; ayırma da yapılacaksa
// Stok · Ayırma ayrıca gerekir (sunucu ikisini ayrı denetler, bu anahtar ayırmayı SAĞLAMAZ).
const STK2_URETIM_YETKI_ANAHTARLARI = [
  { key: "uretim_baslat", ad: "Üretime başlat (yeni model)", aciklama: "Doğrulanmış sabit reçeteyle üretimi yeni modelde başlatma (adımlar + ihtiyaçlar). Başlatırken stok ayırmak için ayrıca Stok · Ayırma; başlatmayı geri almak için ayrıca Stok · Silme." },
  { key: "recete_dogrula", ad: "Reçete doğrulama", aciklama: "Yeni modelde reçete sürümünü doğrulama: boş proses / birim / renk / ölçü kimliklerini seçip yazma. Reçetenin kendisini düzenlemek için ürün kartı yetkisi ayrıca gerekir." },
  { key: "malzeme_ver", ad: "İşi Ver (yeni model)", aciklama: "Yeni modelde ustaya iş verme ve ayrılmış malzemeyi UST fişiyle verme; fazla malzeme yalnız aynı deponun serbest stoğundan, gerekçeyle. Başka işin ayrılmışını kullanamaz." },
  { key: "teslim_al", ad: "Teslim Al (yeni model)", aciklama: "Yeni modelde ustadan teslim alma: sağlam / hurda adedi, sabit reçeteden tüketim, fire, açıkça onaylanan fiziksel iade ve son adımda mamul girişi tek işlemde. İşi Ver yetkisi bunu sağlamaz." },
  // A3 11. tur: hurda telafisi kapasite açan bir karar — ayrı anahtar (Teslim Al / İşi Ver bunu SAĞLAMAZ). Telafiyle iş vermek için ayrıca malzeme_ver.
  // A3 14. tur (A3-E5): eksikle kapatma ayrı anahtar (Teslim Al / İşi Ver bunu SAĞLAMAZ; sunucu stk2_uretim_eksikle_kapat aynı anahtarı okur).
  { key: "eksikle_kapat", ad: "Eksikle kapat (yeni model)", aciklama: "Açık işi kalmamış üretimi gerekçeyle eksik adetle kapatma («Eksikle kapandı», Tamamlandı değil). Malzeme hesabını kapatmaz. Geri almak için ayrıca Stok · Silme." },
  { key: "hurda_telafi", ad: "Hurda telafisi (yeni model)", aciklama: "Kaydedilmiş bir hurdanın yerine yeniden üretim için kapasite açma (gerekçeyle; hurda adedini aşamaz, aynı hurda ikinci kez açılmaz). Telafi işini vermek için ayrıca İşi Ver, telafiyi geri almak için ayrıca Stok · Silme." },
];
// A4-1E kapanış turu (kullanıcı: "Ücret yetkilerini mevcut düzenleyiciye ekle. Görme, tanımlama, ücretsiz doğrulama ve tamamlama ayrı
// kalsın; sunucu denetimleri esas olsun." + "Yönetici dışındaki kullanıcıların bu izinleri yönetebilmesi kapsamın parçası"): dört AYRI
// anahtar `kullanicilar[].yetkiler.ucret.<anahtar>` (sunucu M4 stk2_a4_izin / stk2_yetki aynı yerden okur). Kutular yalnız ekranı açar /
// kapatır; asıl denetim her ücret işlevinde sunucudadır — bir anahtar başka bir anahtarı SAĞLAMAZ (açıklamalar sunucu kuralının aynısı).
// Yalnız M4 kurulu veritabanında görünür (stk2_ucret_gecmisi yoklaması; kurulu değilse bölüm çizilmez).
const STK2_UCRET_YETKI_ANAHTARLARI = [
  { key: "gor", ad: "Ücret görme", aciklama: "Ücret tanımlarını, işçilik kayıtlarındaki birim ücret ve tutarı, eski ücret önerilerini görme. Tek başına hiçbir şey yazmaz. Ücret geçmişi için ayrıca ilgili belgeyi görme yetkisi gerekir (tanım: Tanımlar; ürüne özelse Stok; kişiye özelse Cari · işçilik: Üretim ve Cari görüntüleme)." },
  { key: "tanimla", ad: "Ücret tanımlama", aciklama: "Ücretli tanım ekleme / değiştirme / kaldırma ve eski ücret önerisinin onayı. Sunucu ayrıca Ücret görme ister (görmediğini onaylayamaz / değiştiremez). «Ücretsiz» tanım için ayrıca Ücretsiz doğrulama." },
  { key: "ucretsiz_dogrula", ad: "Ücretsiz doğrulama", aciklama: "«Bu iş ücretsiz» tanımı ve tanımsız teslimin gerekçeyle ücretsiz doğrulanması. Ücret yazmaz. Tanım yazmak ve çakışma çözmek için ayrıca Ücret görme. Teslimi doğrulamak için ayrıca Üretim ve Cari görüntüleme." },
  { key: "tamamla", ad: "Ücret tamamlama", aciklama: "Tanımsız teslime gerekçeyle ücret yazma; çakışmalı teslimde ücretli adayı seçme (çakışma çözümü ayrıca Ücret görme ister). Ücret tanımı yazmaz. Teslim listesini görmek ve yazmak için ayrıca Üretim ve Cari görüntüleme." },
];
// Son tamamlama turu (kullanıcı: "Yetki düzenleyicisinde Üretim ve Cari görüntüleme gerekliliğini açıkla"): işçilik ekranları sunucuda
// stk2_a4_iscilik_belge() ile Üretim + Cari görüntüleme ister (M4-mali.sql). Kutular bunu SAĞLAMAZ; bölüm başında ayrıca yazılır ve
// kullanıcıda biri eksikse uyarı görünür (yalnız bilgi — karar sunucuda).
// A4-2E (kullanıcı, 14 Aralık 4. tur: "Hakediş hazırlama, sınıf yönetimi ve ücret görme yetkileri birbirini kendiliğinden vermesin."): iki
// AYRI anahtar `kullanicilar[].yetkiler.hakedis.<anahtar>` (sunucu M4-2 stk2_yetki(array['hakedis'], …) aynı yerden okur). Kutular yalnız
// ekranı açar; asıl denetim sunucuda. Yalnız M4 kurulu veritabanında görünür (M4-2 ayrıca yoklanmaz: kurulu değilse sekme "kurulu değil" yazar).
const STK2_HAKEDIS_YETKI_ANAHTARLARI = [
  { key: "hazirla", ad: "Hakediş taslağı hazırla", aciklama: "Hakediş adaylarını görme, taslak açma, pay ekleme / çıkarma, gözden geçirme, taslak iptali. Sunucu ayrıca Ücret görme ister (tutar gösterir); Ücret görme tek başına bunu SAĞLAMAZ. Onay, ödeme ya da cari / mali fiş YAZMAZ. Çalışan sınıfı tanımlayamaz / doğrulayamaz." },
  { key: "onayla", ad: "Hakediş onayı", aciklama: "Hakedişi kesinleştirir; çalışanın carisine tek alacak satırı yazar (ödeme, kasa, fatura oluşturmaz) ya da gerekçeyle reddeder. Ücret görme ve Üretim + Cari görüntüleme de gerekir; hiçbir modülde kaydetme gerekmez. Taslak hazırlamayı vermez; alış faturası onayı vermez." },
  { key: "duzelt", ad: "Hakediş düzeltme hazırla", aciklama: "Kesin hakediş için düzeltme belgesi hazırlar (miktar / fiyat düzeltmesi, teslim geri alma) ve kendi taslağını iptal eder. Kesinleştirme Hakediş onayı yetkisi ister. Ücret görme ve Üretim + Cari görüntüleme de gerekir. Kesin hakedişi değiştirmez; ödeme / kasa / fatura oluşturmaz." },
  { key: "sinif_yonet", ad: "Ücretlendirme sınıfı yönetimi", aciklama: "Çalışan sınıfı (fason / parça başı / maaşlı bölüm), bölüm–proses bağları ve teslim eki belirsiz kayıtların gerekçeli doğrulaması (bağlam dışı bölüm yalnız ayrı gerekçe ve izle). Tutar görmez; hakediş hazırlamaz. Hakediş hazırlama yetkisi bunu SAĞLAMAZ." },
];
const STK2_UCRET_BELGE_NOTU = "Ücretli / ücretsiz teslimlerin listesi (Ücreti açık teslimler, İşçilik kayıtları) ve oradaki her yazma (tamamlama, ücretsiz doğrulama, "
  + "çakışma çözümü) bu kutulara EK olarak Üretim · Görüntüleme ve Cari · Görüntüleme ister. Biri yoksa sunucu hiçbir teslim satırı, kişi adı ya da tutar döndürmez; "
  + "yalnız tutarı gizlemekle yetinilmez. Ücret tanımları listesi yalnız Ücret görme ister; adlar ilgili modülün görüntülemesiyle görünür (ürün: Stok, proses: Tanımlar, kişi: Cari).";
let stk2M4KuruluBellek = false;   // yalnız "kurulu" sonucu saklanır (geçici hata kalıcı "yok" sayılmasın)
let stk2A3KuruluBellek = false;
let stk2A2KuruluBellek = false;   // yalnız "kurulu" sonucu saklanır (geçici okuma hatası kalıcı "yok" sayılmasın)
async function stk2A2KuruluMu() {
  try {
    if (typeof supabaseAcikMi === "function" && !supabaseAcikMi()) return false;
    const y = await fetch(`${SUPABASE_URL}/rest/v1/stk2_kabul_v?select=satir_id&limit=1`, { headers: { ...(await yetkiBasliklari()), "x-atolye-surum": SURUM } });
    return y.ok;
  } catch (e) { return false; }
}
function Stk2YetkiEki({ kullanici, degistir }) {
  const [kurulu, setKurulu] = useState(stk2A2KuruluBellek);
  useEffect(() => {
    if (stk2A2KuruluBellek) return undefined;
    let iptal = false;
    stk2A2KuruluMu().then((v) => { if (v) stk2A2KuruluBellek = true; if (!iptal) setKurulu(v); });
    return () => { iptal = true; };
  }, []);
  const [a3, setA3] = useState(stk2A3KuruluBellek);
  useEffect(() => {
    if (!kurulu || stk2A3KuruluBellek) return undefined;
    let iptal = false;
    stk2Oku("stk2_uretim_v?select=uretim_id&limit=1").then(() => { stk2A3KuruluBellek = true; if (!iptal) setA3(true); }, () => {});
    return () => { iptal = true; };
  }, [kurulu]);
  const [m4, setM4] = useState(stk2M4KuruluBellek);
  useEffect(() => {
    if (!kurulu || stk2M4KuruluBellek) return undefined;
    let iptal = false;
    // Tür denetimi sunucuda yetkiden ÖNCE: "-" türü kurulu M4'te her oturuma M2420 döner (hiçbir şey okunmaz / yazılmaz); kurulu değilse 404.
    stk2Rpc("stk2_ucret_gecmisi", { p_tur: "-", p_kimlik: "" }).then(() => true, (e) => (stk2KuruluDegilMi(e) ? false : !!(e && e.kod)))
      .then((v) => { if (v) stk2M4KuruluBellek = true; if (!iptal) setM4(v); });
    return () => { iptal = true; };
  }, [kurulu]);
  const [a5, setA5] = useState(stk2A5KuruluBellek);
  useEffect(() => {
    if (!kurulu || stk2A5KuruluBellek) return undefined;
    let iptal = false;
    stk2Oku("stk2_sevk_v?select=fis_id&limit=1").then(() => { stk2A5KuruluBellek = true; if (!iptal) setA5(true); }, () => {});
    return () => { iptal = true; };
  }, [kurulu]);
  if (!kurulu) return null;
  const y = (kullanici.yetkiler || {}).stok || {};
  const yu = (kullanici.yetkiler || {}).uretim || {};
  const yc = (kullanici.yetkiler || {}).ucret || {};
  const yh = (kullanici.yetkiler || {}).hakedis || {};
  return (
    <div data-stk2-yetki-eki={kullanici.kullaniciAdi} style={{ marginTop: 8, background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Stok (yeni model) işlemleri</div>
      {[...STK2_YETKI_ANAHTARLARI, ...(a5 ? [STK2_SEVK_YETKI_ANAHTARI] : [])].map((a) => (
        <div key={a.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-yetki={a.key} data-stk2-yetki-kullanici={kullanici.kullaniciAdi} checked={!!y[a.key]}
            onChange={(e) => degistir(kullanici.id, "stok", a.key, e.target.checked)} style={{ cursor: "pointer", marginTop: 2 }} />
          <div><b>{a.ad}</b><div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{a.aciklama}</div></div>
        </div>
      ))}
      {a3 && <div style={{ fontSize: 12, fontWeight: 700, margin: "8px 0 6px" }}>Üretim (yeni model) işlemleri</div>}
      {a3 && STK2_URETIM_YETKI_ANAHTARLARI.map((a) => (
        <div key={a.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-yetki={`uretim.${a.key}`} data-stk2-yetki-kullanici={kullanici.kullaniciAdi} checked={!!yu[a.key]}
            onChange={(e) => degistir(kullanici.id, "uretim", a.key, e.target.checked)} style={{ cursor: "pointer", marginTop: 2 }} />
          <div><b>{a.ad}</b><div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{a.aciklama}</div></div>
        </div>
      ))}
      {m4 && <div data-stk2-yetki-ucret-bolum style={{ fontSize: 12, fontWeight: 700, margin: "8px 0 6px" }}>Ücret (yeni model) işlemleri</div>}
      {m4 && <div data-stk2-yetki-ucret-not="1" style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 6 }}>{STK2_UCRET_BELGE_NOTU}</div>}
      {m4 && Object.values(yc).some(Boolean) && !(((kullanici.yetkiler || {}).uretim || {}).goruntuleme && ((kullanici.yetkiler || {}).cari || {}).goruntuleme) && (
        <div data-stk2-yetki-ucret-eksik="1" style={{ fontSize: 11, marginBottom: 6, padding: "4px 6px", border: "1px solid var(--erp-wait)", background: "var(--erp-wait-tint)", borderRadius: 4 }}>
          Bu kullanıcıda ücret yetkisi var ama {[!((kullanici.yetkiler || {}).uretim || {}).goruntuleme && "Üretim · Görüntüleme", !((kullanici.yetkiler || {}).cari || {}).goruntuleme && "Cari · Görüntüleme"].filter(Boolean).join(" ve ")} yok:
          teslim listelerini göremez ve oradaki işlemleri yapamaz (sunucu reddeder).
        </div>
      )}
      {m4 && STK2_UCRET_YETKI_ANAHTARLARI.map((a) => (
        <div key={a.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-yetki={`ucret.${a.key}`} data-stk2-yetki-kullanici={kullanici.kullaniciAdi} checked={!!yc[a.key]}
            onChange={(e) => degistir(kullanici.id, "ucret", a.key, e.target.checked)} style={{ cursor: "pointer", marginTop: 2 }} />
          <div><b>{a.ad}</b><div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{a.aciklama}</div></div>
        </div>
      ))}
      {m4 && <div data-stk2-yetki-hakedis-bolum style={{ fontSize: 12, fontWeight: 700, margin: "8px 0 6px" }}>Hakediş (yeni model) işlemleri</div>}
      {m4 && <div data-stk2-yetki-hakedis-not="1" style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 6 }}>Kutular birbirini vermez. Hepsi ayrıca Üretim · Görüntüleme ve Cari · Görüntüleme ister; taslak hazırlama ve onay ayrıca Ücret görme ister.</div>}
      {m4 && Object.values(yh).some(Boolean) && !(((kullanici.yetkiler || {}).uretim || {}).goruntuleme && ((kullanici.yetkiler || {}).cari || {}).goruntuleme) && (
        <div data-stk2-yetki-hakedis-eksik="1" style={{ fontSize: 11, marginBottom: 6, padding: "4px 6px", border: "1px solid var(--erp-wait)", background: "var(--erp-wait-tint)", borderRadius: 4 }}>
          Bu kullanıcıda hakediş yetkisi var ama Üretim / Cari görüntüleme eksik: hakediş ekranlarını kullanamaz (sunucu reddeder).
        </div>
      )}
      {m4 && (yh.hazirla || yh.onayla) && !yc.gor && <div data-stk2-yetki-hakedis-gor-eksik="1" style={{ fontSize: 11, marginBottom: 6 }}>Taslak hazırlama ve hakediş onayı için ayrıca Ücret görme gerekir (kendiliğinden verilmez).</div>}
      {m4 && STK2_HAKEDIS_YETKI_ANAHTARLARI.map((a) => (
        <div key={a.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-yetki={`hakedis.${a.key}`} data-stk2-yetki-kullanici={kullanici.kullaniciAdi} checked={!!yh[a.key]}
            onChange={(e) => degistir(kullanici.id, "hakedis", a.key, e.target.checked)} style={{ cursor: "pointer", marginTop: 2 }} />
          <div><b>{a.ad}</b><div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{a.aciklama}</div></div>
        </div>
      ))}
      <Stk2FaturaYetkiEki kullanici={kullanici} degistir={degistir} />
    </div>
  );
}

// ─────────────── A2-E1/A1 — Alış Siparişi formunda yeni kalemin KİMLİKLE yazılması (S-A2-1) ───────────────
// Kullanıcı (S-A2-1): "Yeni kalemlerde varyant ve birim baştan kimlikle seçilsin." Bu yoksa model kurulu ortamda girilen HER yeni alış
// kalemi kabulde eski kalem doğrulamasına (A2-E3) düşer: kullanıcı kendi az önce seçtiği rengi / ölçüyü / birimi ikinci kez onaylar.
// Burada yalnız TEK şey eklenir: kalem kaydına `stk2: { varyant_id, birim_id }` (035 `semaDisiAlanlar` → `siparis_kalemleri.ek.stk2`).
// İlk YOL / kabulde sunucu eşlemeyi buradan kendisi kurar (kaynak 'kimlik', `stk2_a2_esleme_al`), çelişkiyi yine kendisi denetler (M2112).
//
// NE ZAMAN: yalnız sipariş türü Alış + A2 kurulu + açık dönem D0 DEĞİL (D1). Model yoksa (404) ya da D0'da form bugünkü gibidir; bu ek
// hiçbir şey çizmez, kaleme alan eklemez (mevcut senaryolar AYNI kalır). Durum okunamazsa (ağ / sunucu hatası) "bilinmiyor": kalem
// EKLENMEZ — sessizce kimliksiz kaleme düşmek, kullanıcının fark etmeyeceği bir eşleme işi doğururdu.
// KİMLİK KAYNAĞI: formun kendi seçimi. Renk / ölçü seçimi 045 `kimlikVaryantBul` ile varyant KİMLİĞİNE çözülür (aynı adlı iki varyantta
// kullanıcı `ikizVaryantSor` ile seçer; seçim yoksa null). Burada ad karşılaştırması YAPILMAZ: çözülen `varyantId` sunucudan o an okunan
// aktif varyant listesinde (`stk2_varyant_v`, aynı ürün) var mı diye bakılır. Yoksa kalem durur ("varyant tanımlı değil"); ekran varyant
// ya da birim YARATMAZ.
// BİRİM: ürünün `alis` izinli aktif birimleri (ana birim dahil, 159 `stk2AlisBirimleri`). Tek seçenek varsa o (tahmin değil: başka seçenek
// yok); birden çoksa kullanıcı seçer, seçmeden kalem eklenmez. Kalemin `birim` metni seçilen birimin ADI olur: metin "çift", kimlik "Koli"
// olsaydı aynı kalem iki ayrı miktar anlatırdı.
async function stk2AlisKalemKipiOku() {
  // { durum: "kapali" } | { durum: "acik" } | { durum: "hata", metin }
  // Bulut bağlantısı kullanılmıyorsa (yerel çalışma) yeni model yoktur — menü kapısıyla (stk2KuruluMu) aynı ölçüt.
  if (typeof supabaseAcikMi === "function" && !supabaseAcikMi()) return { durum: "kapali" };
  try {
    const d = await stk2Oku("stk2_acik_donem_v?select=acik_donem");
    if (!d.length || !d[0].acik_donem || d[0].acik_donem === "D0") return { durum: "kapali" };
    await stk2Oku("stk2_kabul_v?select=satir_id&limit=1");   // A2 kurulu mu (yalnız A1 kuruluysa kalem eşlemesi yok)
    return { durum: "acik" };
  } catch (e) {
    if (stk2KuruluDegilMi(e)) return { durum: "kapali" };
    return { durum: "hata", metin: String((e && e.message) || e).slice(0, 160) };
  }
}
// Ürünün kalemde kullanılacak bilgisi: aktif varyant kimlikleri + izinli alış birimleri (adlarıyla). Hata fırlatır (çağıran gösterir).
async function stk2AlisKalemUrunOku(urunId, kullanim = "alis") {
  const [u, br] = await Promise.all([stk2UrunBilgiOku(urunId), stk2Oku("birim?select=id,ad,aktif&order=ad")]);
  const birimler = stk2AlisBirimleri(u, br, kullanim).map((x) => ({ ...x, ad: (br.find((b) => b.id === x.birim_id) || {}).ad || x.birim_id }));
  return { urunId, kullanim, ayarVar: !!u.ayar, varyantIdler: new Set(u.varyantlar.map((v) => v.varyant_id)), birimler };
}
// Bir ekleme için kimlikler. bedenler: miktarı girilmiş ölçüler. Döner: { tamam, kimlikler: { [beden]: { varyant_id, birim_id } }, birimAd, hata }.
function stk2AlisKalemKimlikleri(bilgi, urunId, renk, bedenler, birimId) {
  if (!bilgi || bilgi.urunId !== urunId) return { tamam: false, hata: "Yeni stok modeli: ürün bilgisi henüz okunmadı — bir an sonra yeniden deneyin." };
  if (!bilgi.ayarVar) return { tamam: false, hata: "Yeni stok modeli: bu ürünün ana birimi tanımlı değil (Stok (yeni model) › Tanımlar). Kalem eklenmedi." };
  const b = bilgi.birimler.find((x) => x.birim_id === birimId);
  const satis = bilgi.kullanim === "satis";
  if (!b) return { tamam: false, hata: `Yeni stok modeli: ${satis ? "satış" : "alış"} birimini seçin (yalnız ürünün ${satis ? "satışta" : "alışta"} izinli birimleri). Kalem eklenmedi.` };
  const kimlikler = {};
  for (const beden of bedenler) {
    const kb = kimlikVaryantBul(urunId, renk, beden);
    const etiket = `${renk || "Renksiz"}${beden ? ` / ${beden}` : ""}`;
    if (!kb || !kb.varyantId) return { tamam: false, hata: `Yeni stok modeli: «${etiket}» için varyant kimliği belirlenemedi (tanımlı değil ya da aynı adlı birden çok kayıt seçilmedi). Kalem eklenmedi.` };
    if (!bilgi.varyantIdler.has(kb.varyantId)) return { tamam: false, hata: `Yeni stok modeli: «${etiket}» varyantı bu üründe aktif değil. Kalem eklenmedi.` };
    kimlikler[beden] = { varyant_id: kb.varyantId, birim_id: b.birim_id };
  }
  return { tamam: true, kimlikler, birimAd: b.ad };
}
// Formdaki birim seçicisi. Yalnız kip açıkken çizilir; kip "hata"da kalıcı uyarı.
function Stk2AlisKalemBirimi({ kip, bilgi, okuHata, deger, onChange, satis }) {
  if (!kip || kip.durum === "kapali") return null;
  if (kip.durum === "hata") return <div data-stk2-alis-kip="hata" style={{ fontSize: 12, color: "var(--erp-danger)" }}>Yeni stok modeli durumu okunamadı — {satis ? "satış" : "alış"} kalemi eklenemez ({kip.metin}). Bağlantıyı denetleyip formu yeniden açın.</div>;
  if (okuHata) return <div data-stk2-alis-kip="urun-hata" style={{ fontSize: 12, color: "var(--erp-danger)" }}>Ürünün stok bilgisi okunamadı: {okuHata}</div>;
  if (!bilgi) return null;
  return (
    <label data-stk2-alis-kip="acik" style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 2 }}>
      <span title={`Yeni stok modeli: kalem bu birimle ve renk/ölçünün kimliğiyle kaydedilir; ${satis ? "sevkte" : "kabulde"} ikinci kez doğrulanmaz.`}>{satis ? "Satış" : "Alış"} birimi (stok)</span>
      <select data-stk2-alis-birim="1" value={deger} onChange={(e) => onChange(e.target.value)} style={{ padding: "8px 4px", fontSize: 12 }}>
        {bilgi.birimler.length !== 1 && <option value="">Seçin…</option>}
        {bilgi.birimler.map((b) => <option key={b.birim_id} value={b.birim_id}>{b.ad}{String(b.katsayi) !== "1" ? ` (= ${b.katsayi} ana)` : ""}</option>)}
      </select>
    </label>
  );
}
