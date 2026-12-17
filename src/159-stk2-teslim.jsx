// ═══════════════ 159 (teslim) — A3-E4: TESLİM AL (YALNIZ YEREL DAL) ═══════════════
// Kullanıcı (13 Aralık, A3 13. tur): "Yalnız A3-E4 Teslim Al ekranını uygula ve sına: sağlam/hurda adetleri, tüketim/fire, açık onaylı fiziksel
// iade ve son adımda mamul girişi bağlı belgelerle tek işlem olsun. Kısmi teslim ustada kalan malzemeyi korusun. Dar yetki, yanıt kaybı,
// yenileme ve iki cihaz durumlarını ölç." İşi Ver'i geri alma, bağımsız İade al, Aktar, Malzeme kapat ve A3-E5 BURADA YOK.
//
// TEK YAZMA YOLU: sunucu `stk2_teslim_al(p)` (M3) — tek veritabanı işlemi; biri reddedilirse hiçbir fiş / sayı kalmaz. Ekran yük kurar:
//   * adet = Σ beden sağlamı (KABUL edilen), hurda_adet = Σ beden hurdası; bedenler = beden başına işlenen (sağlam + hurda) — sunucu emrin
//     bedenleriyle ve beden tavanıyla denetler (M2279). Telafi işinde yalnız telafinin bedeni gösterilir.
//   * satirlar: TÜKETİM ÖNERİSİ sunucunun salt okur önizlemesinden (`stk2_teslim_tuketim`, teslimin sabit reçete hesabıyla AYNI formül)
//     gelir ve tüketim alanını DOLDURUR; kullanıcı FİİLÎ tüketimi düzeltebilir (A3 14. tur — 220 §1588 "reçete önerir, kullanıcı düzeltir").
//     Fiilî öneriden farklıysa o malzeme için GEREKÇE zorunlu → tuketim_farklari:[{ihtiyac_id, gerekce}] (sunucu gerekçesiz farkı M2278
//     ile reddeder; fark yokken gerekçe göndermez). Az tüketimde kalan USTADA KALIR; fazla tüketim fire SAYILMAZ — fire ayrı alan, ayrı
//     karar. Öneri değişince (sağlam / hurda / beden) girilmiş fiilî tüketim ve gerekçesi sıfırlanır: eski öneriye göre yazılmış sayı yeni
//     adetle sessizce gitmesin. Öneri, fiilî ve fark tabloda ayrı sütunlarda görünür.
//   * iade: varsayılan YOK. "Malzeme fiziksel olarak geri geldi" kutusu AÇIKÇA işaretlenince iade satırları (miktar + depo + hedef, hepsi
//     açık seçim) girilir → iade_geldi: true + iade_satirlar → ayrı İAD fişi (M2212 / M2015 sunucuda da).
//   * mamul: yalnız SON adımın NORMAL işinde, sağlam > 0 iken: beden başına mamul varyantı KİMLİKLE ve depo AÇIKÇA seçilir (depo önerilmez,
//     varsayılan yalnız etiketle belirtilir). Varyant kendiliğinden yalnız sunucu görünümü `stk2_uretim_mamul_aday_v` kimlikli kapsamdan
//     (ürün + beden ölçüsü + emrin renk KİMLİĞİ) TEK aday verdiğinde seçilir; emrin rengi yalnız adla yazılıysa (kimliksiz) tek aday görünse
//     de seçilmez — A3 13. tur kuralı, ad eşleşmesine dayanılmaz. Hurda bedenleri aynı beden varyantına bağlanır.
//   * hurda > 0: gerekçe + Tanımlar'daki etkin durum (kimlik) zorunlu; durum konum istiyorsa konum deposu (kimlik), istemiyorsa konum yazılmaz.
// KISMİ TESLİM: yalnız bu teslimin işlenen adedinin tüketimi düşer; ustadaki kalan malzeme USTADA KALIR (iade kutusu işaretlenmedikçe
// depoya dönüş yazılmaz). Ekran "teslimden sonra ustada kalacak"ı satır satır gösterir.
// Ekrandaki sayılar ÖN BİLGİDİR: iki cihaz aynı işin aynı kalanını teslim almak isterse ikincisi açık kalanı aşarsa sunucuda reddedilir
// (M2213) ve ekran yenilenir; ustada yetmeyen malzeme sunucuda reddedilir.
// YANIT KAYBI: modülün ortak `gonder`i (istek kimliği + gövde ÖNCE tarayıcıya yazılır); belirsiz sonuçta üstte "Durumu doğrula / Aynı işlemi
// yeniden gönder" (aynı kimlik — ikinci teslim / fiş açılmaz). Belirsiz çözülene kadar yeni işlem yapılamaz (yazilabilir = false).
// YETKİ: yalnız `uretim.teslim_al` (sunucu da aynı); İşi Ver yetkisi (malzeme_ver) yetmez ve gerekmez.
// GİZLİLİK: ücret / tutar / maliyet okunmaz ve gösterilmez; usta yalnız adıyla (cari ünvanı).
// KAYNAK SİPARİŞ (K-3, 1.744.952; sunucu M10). Kullanıcı (17 Aralık): "Teslim Al ekranında kaynak sipariş ve kalem gösterilsin. Kullanıcı «bu
// miktarı kaynak siparişe ayır» seçimini açıkça yapsın. Seçilirse mamul girişi ve tahsis aynı sunucu işleminde yazılsın; tahsis başarısızsa
// teslim de yazılmasın. … Fazla üretim serbest stokta kalsın; sessizce başka kaleme aktarılmasın. Seçim yapılmazsa malın serbest stoğa
// gireceği açıkça gösterilsin." Emrin kökeni (D1 planlamasının yazdığı "bu emir şu kalem için açıldı" bağı) `stk2_uretim_koken_v`'den okunur
// ve emrin başlığında gösterilir. Köken TAHSİS DEĞİLDİR: mal kendiliğinden siparişe ayrılmaz. Son adımda sağlam mamul girerken kutu
// varsayılan KAPALI; işaretlenirse kalem + depo + miktar açıkça seçilir ve gönderim `stk2_teslim_al_ayir` olur (teslim + AYR tek işlem;
// biri reddedilirse ikisi de yazılmaz). Sınırlar (bu teslimde o depoya giren mamul, siparişin açık ihtiyacı) ekranda ÖN BİLGİ; karar
// sunucunun (M2612 / M2613 / M2611). Ayırma yetkisi (stok · ayirma) yoksa kutu kapalı — teslim yetkisi ayırma vermez (sunucu da 42501).
// Köken paketi kurulu değilse (görünüm yok) bölüm hiç çizilmez; teslim bugünkü yoldan (stk2_teslim_al) gider.

const STK2_TESLIM_SATIR_TUR = { ust: "ayrılandan verildi", ust_fazla: "FAZLA (serbestten)", akt_giris: "aktarımla geldi", tuketim: "tüketim", fire: "fire", iade: "iade", akt_cikis: "aktarımla gitti" };
const STK2_TESLIM_FIS_AD = { TUK: "Tüketim (TÜK)", IAD: "İade (İAD)", MAM: "Mamul girişi (MAM)" };

// ─────────────── A3 15. tur: fire nedeni KİMLİKLE (Teslim Al + malzeme hesabını Kapat ortak) ───────────────
// Kullanıcı (15. tur): "Fire nedenlerini Tanımlar'dan kimlikle seçtir; ek açıklama serbest kalsın." Fire satırı Tanımlar'da «Üretim firesi»
// türüyle (FIRE) açılmış ETKİN bir nedenin kimliğini taşır; ad yazılmaz, adla eşleme yapılmaz. Sunucu (stk2_a3_usta_satirlari) nedensiz /
// pasif / fire türlü olmayan nedeni M2285 ile reddeder — ekran aynı kuralı önceden gösterir ama son karar sunucunun. Açıklama isteğe bağlı.
function useStk2FireNedenler(yenile) {
  const [nedenler, setNedenler] = useState(null);   // null: okunmadı; [] : etkin fire nedeni yok
  useEffect(() => {
    let iptal = false;
    // Süzme istemcide (Tanımlar ekranıyla aynı): dizi "içerir" işleci her okuma yolunda yok; liste küçük.
    stk2Oku("stk2_neden?aktif=is.true&select=id,ad,turler&order=ad")
      .then((r) => { if (!iptal) setNedenler((r || []).filter((x) => (x.turler || []).includes("FIRE"))); }).catch(() => { if (!iptal) setNedenler([]); });
    return () => { iptal = true; };
  }, [yenile]);
  return nedenler;
}
// Fire girildiyse neden seçimi + serbest açıklama. `anahtar` data-* öznitelikleri için (ihtiyac_id ya da atama|ihtiyac).
function Stk2FireNedenSec({ anahtar, nedenler, deger, setDeger, aciklama, setAciklama, kapali }) {
  return (
    <div style={{ marginTop: 2 }}>
      <select data-stk2-fire-neden={anahtar} value={deger || ""} disabled={kapali} style={{ padding: 3, maxWidth: 170 }} onChange={(e) => setDeger(e.target.value)}>
        <option value="">Fire nedeni…</option>
        {(nedenler || []).map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}
      </select><br />
      <input data-stk2-fire-aciklama={anahtar} placeholder="Ek açıklama (isteğe bağlı)" value={aciklama || ""} disabled={kapali} style={{ width: 170, padding: 3, marginTop: 2 }}
        onChange={(e) => setAciklama(e.target.value)} />
    </div>
  );
}
// Sorun listesi için: fire > 0 satırında neden yoksa ne yazılacağı.
const stk2FireNedenSorunu = (ad, nedenler) => (nedenler && !nedenler.length
  ? `${ad}: fire nedeni seçilemez — etkin «Üretim firesi» nedeni yok (Stok › Tanımlar › Stok fişi nedenleri)`
  : `${ad}: fire nedeni seçilmeli (Tanımlar'daki üretim firesi nedenlerinden)`);

function Stk2TeslimAl({ urunler, tanimlar, depolar, birimler, yetkili, ayirmaYetkili, yazilabilir, formSifir, gonder, setIleti, yenile, setYenile }) {
  const [liste, setListe] = useState(null);
  const [cariAd, setCariAd] = useState({});
  const [secili, setSecili] = useState("");
  const [adimlar, setAdimlar] = useState([]);
  const [atamalar, setAtamalar] = useState([]);
  const [islemler, setIslemler] = useState([]);       // stk2_uretim_islem_v (teslim_al)
  const [islemFis, setIslemFis] = useState([]);       // stk2_uretim_islem_fis_v (bu üretim)
  const [bedenler, setBedenler] = useState([]);       // sabit kopyanın bedenleri [{olcu_id, adet}]
  const [adaylar, setAdaylar] = useState([]);         // stk2_uretim_mamul_aday_v
  const [telafiler, setTelafiler] = useState([]);     // stk2_uretim_telafi_v (telafi işinin bedeni)
  const [durumlar, setDurumlar] = useState([]);       // etkin hurda durumları
  const [mamulAyar, setMamulAyar] = useState(null);   // {ana_birim_id, varsayilan_depo_id} (mamul ürünü)
  const [atamaId, setAtamaId] = useState("");
  const fireNedenler = useStk2FireNedenler(yenile);
  const [ihtiyaclar, setIhtiyaclar] = useState([]);
  const [ustaBak, setUstaBak] = useState([]);
  const [anaBirim, setAnaBirim] = useState({});
  // Form
  const [saglam, setSaglam] = useState({});           // beden anahtarı → sağlam
  const [hurda, setHurda] = useState({});             // beden anahtarı → hurda
  const [varyant, setVaryant] = useState({});         // beden anahtarı → mamul varyant kimliği
  const [mDepo, setMDepo] = useState({});             // beden anahtarı → mamul deposu
  const [fire, setFire] = useState({});               // ihtiyac_id → fire
  const [fireNeden, setFireNeden] = useState({});     // ihtiyac_id → fire nedeni KİMLİĞİ (A3 15. tur)
  const [fireAcik, setFireAcik] = useState({});       // ihtiyac_id → fire ek açıklaması (serbest)
  const [tuk, setTuk] = useState({});                 // ihtiyac_id → kullanıcının yazdığı FİİLÎ tüketim (yoksa öneri)
  const [tukGerekce, setTukGerekce] = useState({});   // ihtiyac_id → öneriden farkın gerekçesi
  const [iadeGeldi, setIadeGeldi] = useState(false);
  const [iade, setIade] = useState({});               // ihtiyac_id → {m, depo, hedef}
  const [hGerekce, setHGerekce] = useState("");
  const [hDurum, setHDurum] = useState("");
  const [hKonum, setHKonum] = useState("");
  const [hAciklama, setHAciklama] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [onizleme, setOnizleme] = useState(null);     // {anahtar, satirlar} | {anahtar, hata}
  const [calisiyor, setCalisiyor] = useState(false);
  const [sonBelgeler, setSonBelgeler] = useState(null);
  const [acikBelge, setAcikBelge] = useState("");
  const [belgeDetay, setBelgeDetay] = useState(null);
  // K-3 kaynak sipariş: köken satırları (null: paket yok / okunamadı → bölüm yok), kalemin satış ihtiyacı (ön bilgi) ve açık seçim.
  const [koken, setKoken] = useState(null);
  const [kokenIh, setKokenIh] = useState({});         // kalem_id → {id, varyant_id, miktar, ayrilan, eksik} (ihtiyaç açılmadıysa yok)
  const [ayirSec, setAyirSec] = useState(false);
  const [ayirKalem, setAyirKalem] = useState("");
  const [ayirDepo, setAyirDepo] = useState("");
  const [ayirMiktar, setAyirMiktar] = useState("");

  const tumProsesler = [...(((tanimlar && tanimlar.prosesler) || [])), ...(((tanimlar && tanimlar.araProsesler) || []))];
  const prosesAd = (id) => (tumProsesler.find((p) => p && p.id === id) || {}).ad || id;
  const urunAd = (id) => ((urunler || []).find((u) => u.id === id) || {}).ad || id;
  const birimAd = (id) => { const b = (birimler || []).find((x) => x.id === id); return b ? (b.ad || b.kisa) : ""; };
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;
  const ustaEtiket = (id) => {
    const ad = cariAd[id];
    if (!ad) return id ? `kayıt ${id}` : "—";
    return Object.keys(cariAd).filter((k) => cariAd[k] === ad).length > 1 ? `${ad} (kayıt ${id})` : ad;
  };
  // Sayılar dize olarak taşınır (sunucu trim_scale ile döner); karşılaştırma ve fark stk2Topla ile (kayan nokta yok).
  const nrm = (v) => String(v == null ? "" : v).trim().replace(",", ".");
  const ters = (x) => { const s = nrm(x); return s.startsWith("-") ? s.slice(1) : `-${s}`; };
  const fark = (a, b) => stk2Topla(nrm(a || "0"), ters(b || "0"));
  const sifirdanBuyuk = (x) => { const s = nrm(x); return /^\d+(\.\d+)?$/.test(s) && !/^0+(\.0+)?$/.test(s); };
  const negatif = (x) => String(x || "").startsWith("-");
  const tamSayi = (v) => /^\d+$/.test(nrm(v));
  const bAnahtar = (olcu) => (olcu == null || olcu === "" ? "-" : olcu);
  const bOlcu = (k) => (k === "-" ? null : k);

  // ── Başlatılmış üretimler ──
  const oku = useCallback(async () => {
    try {
      const [v, ad] = await Promise.all([
        stk2Oku("stk2_uretim_v?select=uretim_id,uretim_durumu,malzeme_hesabi,uretim_adedi,saglam,hurda,olusturma&order=olusturma.desc"),
        stk2Oku("cariler?select=id,unvan&order=unvan"),
      ]);
      const ids = v.map((x) => x.uretim_id);
      const u = ids.length ? await stk2Oku(`uretim?id=in.(${ids.map(stk2Q).join(",")})&select=id,siparis_no,urun_id,renk,adet`) : [];
      setListe(v.map((x) => ({ ...x, ...(u.find((y) => y.id === x.uretim_id) || {}) })));
      setCariAd(Object.fromEntries(ad.map((x) => [x.id, x.unvan])));
    } catch (e) { setListe([]); setIleti({ tur: "ret", metin: `Üretimler okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile]);
  const u = liste && secili ? liste.find((x) => x.uretim_id === secili) : null;

  // ── Seçili üretim ──
  const uretimOku = useCallback(async (id, urunId) => {
    if (!id) { setAdimlar([]); setAtamalar([]); setIslemler([]); setIslemFis([]); setBedenler([]); setAdaylar([]); setTelafiler([]); setKoken(null); setKokenIh({}); return; }
    try {
      const [a, t, e, f, r, ad, tl, hd, ma] = await Promise.all([
        stk2Oku(`stk2_uretim_adim_v?uretim_id=eq.${stk2Q(id)}&select=adim_id,sira,proses_id,ara_proses,malzemesiz,uretim_adedi,verilen,teslim_alinan,hurda,acik_kalan&order=sira`),
        stk2Oku(`stk2_atama_v?uretim_id=eq.${stk2Q(id)}&select=atama_id,adim_id,adim_sira,proses_id,personel_id,usta_rol,tur,telafi_islem_id,adet,teslim_adet,iptal_adet,hurda_adet,acik_kalan,durum,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_islem_v?uretim_id=eq.${stk2Q(id)}&tur=eq.teslim_al&select=islem_id,atama_id,fis_id,fis_no,adet,hurda_adet,iptal,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_islem_fis_v?uretim_id=eq.${stk2Q(id)}&select=islem_id,sira,fis_id,fis_no,fis_tur,fis_iptal&order=sira`),
        stk2Oku(`stk2_uretim_recete_v?uretim_id=eq.${stk2Q(id)}&durum=eq.gecerli&select=bedenler&limit=1`),
        stk2Oku(`stk2_uretim_mamul_aday_v?uretim_id=eq.${stk2Q(id)}&select=olcu_id,olcu_ad,varyant_id,varyant_ad,aktif,kimlikli&order=varyant_ad`),
        stk2Oku(`stk2_uretim_telafi_v?uretim_id=eq.${stk2Q(id)}&select=telafi_islem_id,olcu_id,olcu_ad,varyant_id`),
        stk2Oku("stk2_hurda_durum?aktif=is.true&select=id,ad,konum_gerekli&order=sira,ad"),
        urunId ? stk2Oku(`urun_stok_ayar?urun_id=eq.${stk2Q(urunId)}&select=ana_birim_id,varsayilan_depo_id`) : Promise.resolve([]),
      ]);
      setAdimlar(a); setAtamalar(t); setIslemler(e); setIslemFis(f); setBedenler((r[0] && r[0].bedenler) || []); setAdaylar(ad); setTelafiler(tl);
      setDurumlar(hd); setMamulAyar(ma[0] || null);
    } catch (x) { setIleti({ tur: "ret", metin: `Üretim okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
    // Köken AYRI okunur: paket (M10) kurulu değilse görünüm yoktur — teslimin kendisi bundan etkilenmesin.
    try {
      const kk = await stk2Oku(`stk2_uretim_koken_v?uretim_id=eq.${stk2Q(id)}&iptal=is.false&select=kalem_id,siparis_id,siparis_no,urun_ad,renk,beden,miktar&order=kalem_id`);
      const kIds = kk.map((x) => x.kalem_id);
      const ih = kIds.length ? await stk2Oku(`stk2_ihtiyac_v?sahip_tur=eq.satis_kalem&sahip_id=in.(${kIds.map(stk2Q).join(",")})&iptal=is.false&select=id,sahip_id,varyant_id,miktar,ayrilan,eksik`) : [];
      setKoken(kk); setKokenIh(Object.fromEntries(ih.map((x) => [x.sahip_id, x])));
    } catch (x) { setKoken(null); setKokenIh({}); if (!stk2KuruluDegilMi(x)) setIleti({ tur: "ret", metin: `Kaynak sipariş bilgisi okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { uretimOku(secili, u && u.urun_id); }, [secili, u && u.urun_id, yenile]); // eslint-disable-line

  const atama = atamaId ? atamalar.find((x) => x.atama_id === atamaId) || null : null;
  const adim = atama ? adimlar.find((x) => x.adim_id === atama.adim_id) || null : null;
  const sonAdim = !!(adim && adimlar.length && adim.sira === Math.max(...adimlar.map((x) => x.sira)));
  const telafi = atama && atama.telafi_islem_id ? telafiler.find((x) => x.telafi_islem_id === atama.telafi_islem_id) || null : null;

  // ── Seçili iş: ihtiyaçlar ve ustadaki malzeme ──
  const atamaOku = useCallback(async (aid, adimId) => {
    if (!aid) { setIhtiyaclar([]); setUstaBak([]); return; }
    try {
      const [ih, ub] = await Promise.all([
        stk2Oku(`stk2_uretim_ihtiyac_v?adim_id=eq.${stk2Q(adimId)}&select=ihtiyac_id,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,ihtiyac,iptal&order=ihtiyac_id`),
        stk2Oku(`stk2_usta_v?atama_id=eq.${stk2Q(aid)}&select=ihtiyac_id,alinan,fazla_alinan,aktarim_giris,tuketim,fire,iade,aktarim_cikis,kalan`),
      ]);
      const uIds = [...new Set(ih.map((x) => x.urun_id))];
      const ab = uIds.length ? await stk2Oku(`urun_stok_ayar?urun_id=in.(${uIds.map(stk2Q).join(",")})&select=urun_id,ana_birim_id`) : [];
      setIhtiyaclar(ih); setUstaBak(ub); setAnaBirim(Object.fromEntries(ab.map((x) => [x.urun_id, x.ana_birim_id])));
    } catch (x) { setIleti({ tur: "ret", metin: `İşin malzeme durumu okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { atamaOku(atamaId, atama && atama.adim_id); }, [atamaId, atama && atama.adim_id, yenile]); // eslint-disable-line

  const formuSifirla = () => {
    setSaglam({}); setHurda({}); setVaryant({}); setMDepo({}); setFire({}); setFireNeden({}); setFireAcik({}); setTuk({}); setTukGerekce({}); setIadeGeldi(false); setIade({});
    setHGerekce(""); setHDurum(""); setHKonum(""); setHAciklama(""); setAciklama(""); setOnizleme(null);
    setAyirSec(false); setAyirKalem(""); setAyirDepo(""); setAyirMiktar("");
  };
  useEffect(() => { setAtamaId(""); formuSifirla(); setAcikBelge(""); setBelgeDetay(null); setSonBelgeler(null); }, [secili]);
  useEffect(() => { formuSifirla(); }, [atamaId]);
  useEffect(() => { if (formSifir) formuSifirla(); }, [formSifir]);

  // Bu işin bedenleri: telafi işi yalnız telafinin bedeni; normal iş emrin (sabit kopyanın) bedenleri. ARA PROSES TAMİRİ (A3 15. tur):
  // tek satır, beden dağılımı yok (sunucu tamir teslimine beden / hurda / tüketim farkı / mamul yazdırmaz: M2279 / M2222 / M2278) — yalnız
  // sağlam adet; tamir işi üretim adedine sayılmaz ve mamul girişi yapmaz (tamir adımı son adım olamaz: kaynağı son adımda olan tamir
  // zaten verilmez — stoktaki mamul tamiri bu turda YOK, İşi Ver M2221).
  const tamirIs = !!(atama && atama.tur === "tamir");
  const isBedenleri = !atama ? [] : tamirIs ? [{ olcu_id: null, olcu_ad: "Tamir (beden ayrımı yok)", tamir: true }] : telafi ? [{ olcu_id: telafi.olcu_id, olcu_ad: telafi.olcu_ad, kilitliVaryant: telafi.varyant_id }]
    : bedenler.map((b) => ({ olcu_id: b.olcu_id || null, olcu_ad: ((adaylar.find((x) => x.olcu_id === b.olcu_id) || {}).olcu_ad) || (b.olcu_id ? b.olcu_id : "Ölçüsüz"), emir: b.adet }));
  const bedenAdaylari = (olcu) => adaylar.filter((x) => (x.olcu_id || null) === (olcu || null));
  // Kendiliğinden seçim: yalnız kimlikli kapsamdan KESİN TEK aday (telafi işinde telafinin varyantı). Aksi hâlde kullanıcı seçer.
  const kendiliginden = (b) => {
    if (b.kilitliVaryant) return b.kilitliVaryant;
    const l = bedenAdaylari(b.olcu_id);
    return l.length === 1 && l[0].kimlikli ? l[0].varyant_id : "";
  };
  const seciliVaryant = (b) => varyant[bAnahtar(b.olcu_id)] || kendiliginden(b);
  const renkKimliksiz = adaylar.some((x) => !x.kimlikli);

  const sg = (b) => nrm(saglam[bAnahtar(b.olcu_id)] || "0") || "0";
  const hr = (b) => nrm(hurda[bAnahtar(b.olcu_id)] || "0") || "0";
  const toplamSaglam = isBedenleri.reduce((t, b) => (tamSayi(sg(b)) ? t + Number(sg(b)) : t), 0);
  const toplamHurda = isBedenleri.reduce((t, b) => (tamSayi(hr(b)) ? t + Number(hr(b)) : t), 0);
  const islenenDag = isBedenleri.map((b) => ({ olcu_id: b.olcu_id || null, adet: (tamSayi(sg(b)) ? Number(sg(b)) : 0) + (tamSayi(hr(b)) ? Number(hr(b)) : 0) })).filter((x) => x.adet > 0);
  const islenen = toplamSaglam + toplamHurda;
  const normalIs = !!(atama && atama.tur === "normal");

  // ── Tüketim önizlemesi (sunucu, salt okur; teslimin AYNI formülü) ──
  // Bağımlılıklar kararlı değerler: iş kimliği, işlenen (sayı) ve dağılımın JSON dizesi (dizi her çizimde yenidir; doğrudan bağımlılık
  // sonsuz okuma döngüsü yapardı). Etki içinde dağılım dizeden çözülür — bayat dağılım taşınmaz.
  const dagJson = JSON.stringify(islenenDag);
  const onizIs = atama && normalIs ? atama.atama_id : "";
  const onizAnahtar = atama ? `${atama.atama_id}|${islenen}|${dagJson}` : "";
  useEffect(() => {
    const k = onizIs ? `${onizIs}|${islenen}|${dagJson}` : "";
    if (!onizIs) { setOnizleme(null); return undefined; }
    if (!(islenen > 0)) { setOnizleme({ anahtar: k, satirlar: [] }); return undefined; }
    let iptal = false;
    (async () => {
      try {
        const r = await stk2Rpc("stk2_teslim_tuketim", { p_atama: onizIs, p_islenen: islenen, p_bedenler: JSON.parse(dagJson) });
        if (!iptal) setOnizleme(r && r.hata ? { anahtar: k, hata: r.hata } : { anahtar: k, satirlar: (r && r.satirlar) || [] });
      } catch (e) { if (!iptal) setOnizleme({ anahtar: k, hata: String(e.message || e).slice(0, 160) }); }
    })();
    return () => { iptal = true; };
  }, [onizIs, islenen, dagJson]);
  const onizGuncel = !!(onizleme && onizleme.anahtar === onizAnahtar && !onizleme.hata);
  // Öneri anahtarı (iş + işlenen + dağılım) değişince elle yazılmış fiilî tüketim ve gerekçe sıfırlanır (eski adede göre yazılmış sayı kalmasın).
  useEffect(() => { setTuk({}); setTukGerekce({}); }, [onizAnahtar]);
  const beklenen = (ihId) => { if (!onizGuncel) return "0"; const s = onizleme.satirlar.find((x) => x.ihtiyac_id === ihId); return s ? String(s.beklenen) : "0"; };
  const ustada = (ihId) => { const b = ustaBak.find((x) => x.ihtiyac_id === ihId); return b ? String(b.kalan) : "0"; };

  // ── Satır hesabı (ön bilgi) ──
  const satirlar = ihtiyaclar.map((x) => {
    const oneri = normalIs ? beklenen(x.ihtiyac_id) : "0";
    const elle = normalIs && Object.prototype.hasOwnProperty.call(tuk, x.ihtiyac_id);
    const tkHam = elle ? nrm(tuk[x.ihtiyac_id]) : oneri;
    const tkGecerli = /^\d+(\.\d+)?$/.test(tkHam);
    const tk = tkGecerli ? tkHam : "0";
    const tkFark = tkGecerli ? fark(tk, oneri) : null;
    const farkli = !!(tkFark && Number(tkFark) !== 0);
    const gerekce = (tukGerekce[x.ihtiyac_id] || "").trim();
    const fr = nrm(fire[x.ihtiyac_id] || "");
    const fn = fireNeden[x.ihtiyac_id] || "";
    const fa = (fireAcik[x.ihtiyac_id] || "").trim();
    const io = iade[x.ihtiyac_id] || {};
    const im = iadeGeldi ? nrm(io.m || "") : "";
    const dusen = stk2Topla(stk2Topla(tk, fr && sifirdanBuyuk(fr) ? fr : "0") || "0", im && sifirdanBuyuk(im) ? im : "0") || "0";
    const kalacak = fark(ustada(x.ihtiyac_id), dusen);
    return { x, oneri, tk, tkHam, tkGecerli, tkFark, farkli, gerekce, fr, fn, fa, im, io, dusen, kalacak, yetmez: kalacak == null || negatif(kalacak) };
  });

  // ── K-3: kaynak siparişe ayırma (ön bilgi; karar sunucunun) ──
  const mamulGiriyor = !!(sonAdim && normalIs && toplamSaglam > 0);
  const kokenVar = !!(koken && koken.length);
  const ayirK = kokenVar ? (koken.length === 1 ? koken[0] : koken.find((x) => x.kalem_id === ayirKalem) || null) : null;
  const ayirIh = ayirK ? kokenIh[ayirK.kalem_id] || null : null;
  // Bu teslimde seçilen depoya giren sağlam mamul (kalemin ihtiyacı açıksa yalnız onun varyantı; açılmadıysa sunucu kalemden açar ve denetler).
  const mamulDepolar = [...new Set(isBedenleri.filter((b) => Number(sg(b)) > 0).map((b) => mDepo[bAnahtar(b.olcu_id)]).filter(Boolean))];
  const ayirD = mamulDepolar.length === 1 ? mamulDepolar[0] : ayirDepo;
  const depoyaGiren = isBedenleri.filter((b) => Number(sg(b)) > 0 && mDepo[bAnahtar(b.olcu_id)] === ayirD && (!ayirIh || seciliVaryant(b) === ayirIh.varyant_id))
    .reduce((t, b) => t + Number(sg(b)), 0);
  const ayirSecili = !!(ayirSec && mamulGiriyor && kokenVar);
  const ayirSorunlari = [];
  if (ayirSecili) {
    if (!ayirmaYetkili) ayirSorunlari.push("kaynak siparişe ayırma için stok · ayirma yetkisi gerekir (teslim yetkisi yetmez) — işareti kaldırın; mal serbest stoğa girer");
    if (!ayirK) ayirSorunlari.push("ayrılacak sipariş kalemi seçilmeli");
    if (!ayirD) ayirSorunlari.push("ayırmanın yapılacağı mamul deposu seçilmeli");
    const m = nrm(ayirMiktar);
    if (!/^\d+(\.\d{1,6})?$/.test(m) || !sifirdanBuyuk(m)) ayirSorunlari.push("ayrılacak miktar sıfırdan büyük sayı olmalı");
    else {
      if (Number(m) > depoyaGiren) ayirSorunlari.push(`ayrılacak (${m}) bu teslimde seçilen depoya giren mamulü (${depoyaGiren}) aşıyor`);
      if (ayirIh && Number(m) > Number(ayirIh.eksik)) ayirSorunlari.push(`ayrılacak (${m}) siparişin açık ihtiyacını (${stk2Sayi(ayirIh.eksik)}) aşıyor — fazlası serbest stokta kalır, başka kaleme aktarılmaz`);
    }
  }

  const sorunlar = [];
  if (!yetkili) sorunlar.push("Teslim Al yetkisi yok (üretim · teslim_al)");
  if (!atama) sorunlar.push("iş seçilmedi");
  else {
    if (atama.durum !== "verildi" || !(Number(atama.acik_kalan) > 0)) sorunlar.push("seçilen işin açık kalanı yok");
    if (tamirIs && toplamHurda > 0) sorunlar.push("DESTEKLENMİYOR: tamir teslimi yalnız sağlam adetle — tamirde hurda bu yolda yazılmaz (sunucu M2222); bozulan adet tamir işinde açık kalır, kalanı iptal edilebilir");
    isBedenleri.forEach((b) => {
      if (!tamSayi(sg(b))) sorunlar.push(`${b.olcu_ad}: sağlam adedi tam sayı olmalı`);
      if (!tamSayi(hr(b))) sorunlar.push(`${b.olcu_ad}: hurda adedi tam sayı olmalı`);
    });
    if (islenen > Number(atama.acik_kalan)) sorunlar.push(`sağlam + hurda (${islenen}) işin açık kalanını (${stk2Sayi(atama.acik_kalan)}) aşıyor`);
    const fireVar = satirlar.some((s) => s.fr && sifirdanBuyuk(s.fr));
    if (!(islenen > 0) && !fireVar && !(iadeGeldi && satirlar.some((s) => s.im && sifirdanBuyuk(s.im)))) sorunlar.push("sağlam / hurda adedi, fire ya da iade girilmeli");
    if (normalIs && islenen > 0) {
      if (!onizleme || onizleme.anahtar !== onizAnahtar) sorunlar.push("tüketim hesaplanıyor…");
      else if (onizleme.hata) sorunlar.push(`tüketim hesaplanamadı: ${onizleme.hata}`);
    }
    satirlar.forEach((s) => {
      if (normalIs && !s.tkGecerli) sorunlar.push(`${s.x.urun_ad}: fiilî tüketim sıfır ya da pozitif sayı olmalı`);
      if (normalIs && s.farkli && !s.gerekce) sorunlar.push(`${s.x.urun_ad}: fiilî tüketim öneriden farklı (öneri ${stk2Sayi(s.oneri)}, fiilî ${stk2Sayi(s.tk)}) — farkın gerekçesi yazılmalı`);
      if (s.fr && !sifirdanBuyuk(s.fr)) sorunlar.push(`${s.x.urun_ad}: fire > 0 olmalı`);
      if (s.fr && sifirdanBuyuk(s.fr) && !(s.fn && (fireNedenler || []).some((n) => n.id === s.fn))) sorunlar.push(stk2FireNedenSorunu(s.x.urun_ad, fireNedenler));
      if (s.im && !sifirdanBuyuk(s.im)) sorunlar.push(`${s.x.urun_ad}: iade > 0 olmalı`);
      if (iadeGeldi && s.im && sifirdanBuyuk(s.im)) {
        if (!s.io.depo) sorunlar.push(`${s.x.urun_ad}: iade deposu seçilmeli`);
        if (!s.io.hedef) sorunlar.push(`${s.x.urun_ad}: iadenin hedefi seçilmeli (aynı işe yeniden ayrılır / serbest stok)`);
      }
      if (s.yetmez) sorunlar.push(`${s.x.urun_ad}: ustada ${stk2Sayi(ustada(s.x.ihtiyac_id))} var, bu teslimde ${stk2Sayi(s.dusen)} düşülüyor — eksik malzeme önce İşi Ver › Ek malzeme ile verilir`);
    });
    if (iadeGeldi && !satirlar.some((s) => s.im && sifirdanBuyuk(s.im))) sorunlar.push("«fiziksel olarak geri geldi» işaretli: en az bir iade miktarı girilmeli (gelmediyse işareti kaldırın)");
    if (toplamHurda > 0) {
      if (!hGerekce.trim()) sorunlar.push("hurda gerekçesi (neden bozuldu) yazılmalı");
      if (!hDurum) sorunlar.push("hurdanın akıbet durumu seçilmeli");
      const d = durumlar.find((x) => x.id === hDurum);
      if (d && d.konum_gerekli && !hKonum) sorunlar.push(`«${d.ad}» durumu konum ister — konum deposu seçilmeli`);
      if (!durumlar.length) sorunlar.push("etkin hurda durumu yok (Üretim tanımları › Hurda durumları)");
    }
    isBedenleri.forEach((b) => {
      const ihtiyacVar = (Number(hr(b)) > 0) || (sonAdim && normalIs && Number(sg(b)) > 0);
      if (ihtiyacVar && !seciliVaryant(b)) sorunlar.push(`${b.olcu_ad}: mamul varyantı kimlikle seçilmeli${renkKimliksiz ? " (emrin rengi kimliksiz — kendiliğinden seçilmez)" : ""}`);
      if (sonAdim && normalIs && Number(sg(b)) > 0 && !mDepo[bAnahtar(b.olcu_id)]) sorunlar.push(`${b.olcu_ad}: mamulün gireceği depo seçilmeli`);
    });
  }
  if (ayirSecili) sorunlar.push(...ayirSorunlari);
  const kapali = calisiyor || !yazilabilir || !yetkili || !u;

  const gonderTeslim = async () => {
    if (kapali || sorunlar.length || !atama) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2t");
      const p = { istek, atama_id: atama.atama_id, adet: toplamSaglam };
      if (aciklama.trim()) p.aciklama = aciklama.trim();
      const ts = [];
      satirlar.forEach((s) => {
        if (sifirdanBuyuk(s.tk)) ts.push({ ihtiyac_id: s.x.ihtiyac_id, tur: "tuketim", girilen_miktar: s.tk });
        if (s.fr && sifirdanBuyuk(s.fr)) ts.push({ ihtiyac_id: s.x.ihtiyac_id, tur: "fire", girilen_miktar: s.fr, neden_id: s.fn, ...(s.fa ? { aciklama: s.fa } : {}) });
      });
      if (ts.length) p.satirlar = ts;
      const fk = normalIs ? satirlar.filter((s) => s.farkli).map((s) => ({ ihtiyac_id: s.x.ihtiyac_id, gerekce: s.gerekce })) : [];
      if (fk.length) p.tuketim_farklari = fk;
      if (iadeGeldi) {
        p.iade_geldi = true;
        p.iade_satirlar = satirlar.filter((s) => s.im && sifirdanBuyuk(s.im)).map((s) => ({ ihtiyac_id: s.x.ihtiyac_id, girilen_miktar: s.im, depo_id: s.io.depo, hedef: s.io.hedef }));
      }
      if (normalIs && islenen > 0) p.bedenler = islenenDag;
      if (toplamHurda > 0) {
        p.hurda_adet = toplamHurda; p.hurda_gerekce = hGerekce.trim(); p.hurda_durum_id = hDurum;
        const d = durumlar.find((x) => x.id === hDurum);
        if (d && d.konum_gerekli) p.hurda_konum_depo_id = hKonum;
        if (hAciklama.trim()) p.hurda_aciklama = hAciklama.trim();
        p.hurda_bedenler = isBedenleri.filter((b) => Number(hr(b)) > 0).map((b) => ({ olcu_id: b.olcu_id || null, varyant_id: seciliVaryant(b), adet: Number(hr(b)) }));
      }
      if (sonAdim && normalIs && toplamSaglam > 0) {
        const m = {};
        isBedenleri.filter((b) => Number(sg(b)) > 0).forEach((b) => {
          const k = `${seciliVaryant(b)}|${mDepo[bAnahtar(b.olcu_id)]}`;
          m[k] = (m[k] || 0) + Number(sg(b));
        });
        p.mamul = Object.entries(m).map(([k, n]) => { const [v, d] = k.split("|"); return { varyant_id: v, depo_id: d, girilen_miktar: String(n) }; });
      }
      const kim = ustaEtiket(atama.personel_id), adimEt = `${atama.adim_sira}. ${prosesAd(atama.proses_id)}`;
      // K-3: ayırma SEÇİLDİYSE teslim + AYR tek sunucu işlemi (iç istekler '<istek>/teslim', '<istek>/ayir'); seçilmediyse bugünkü yol.
      let govdeP = p, tur = "teslim_al", ayirEt = "";
      const ayirM = nrm(ayirMiktar);   // bekleme öncesi değer (ileti de gönderilen miktarı söyler)
      if (ayirSecili) {
        const teslim = { ...p };
        delete teslim.istek;   // sarmalayıcı iç isteği kendisi kurar; teslim yükü kendi kimliğini taşırsa reddeder (M2012)
        govdeP = { istek, teslim, ayir: { kalem_id: ayirK.kalem_id, depo_id: ayirD, miktar: Number(ayirM) } };
        tur = "teslim_al_ayir";
        ayirEt = ` · ${stk2Sayi(ayirM)} → ${ayirK.siparis_no || ayirK.siparis_id}`;
      }
      const s = await gonder({ tur, istek, govde: JSON.stringify({ p: govdeP }), etiket: `${u.siparis_no || u.uretim_id} · ${adimEt} · ${kim}${ayirEt}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const ra = s.r || {};
        const r = tur === "teslim_al_ayir" ? ra.teslim || {} : ra;
        const fl = Array.isArray(r.fisler) ? r.fisler : [];
        setSonBelgeler({ islem_id: r.islem_id, fisler: fl });
        const kalanUsta = satirlar.filter((x) => !negatif(x.kalacak) && x.kalacak !== "0").length;
        setIleti({ tur: "ok", metin: `Teslim alındı: ${kim} · ${adimEt} · sağlam ${toplamSaglam}${toplamHurda ? ` · hurda ${toplamHurda}` : ""} · işlem ${r.islem_id || "—"} · `
          + `${fl.length ? `bağlı belgeler ${fl.map((f) => f.no).join(", ")}` : "fiş yazılmadı (malzemesiz / tüketimsiz)"}.`
          + `${kalanUsta ? " Kalan malzeme ustada kaldı." : ""}`
          + (tur === "teslim_al_ayir"
            ? ` Kaynak siparişe ayrıldı: ${stk2Sayi(ayirM)} (${ayirK.siparis_no || ayirK.siparis_id}${ra.ayir && ra.ayir.no ? ` · ${ra.ayir.no}` : ""}); kalan sağlam serbest stokta.`
            : mamulGiriyor ? ` Mamul SERBEST stoğa girdi${kokenVar ? " (kaynak siparişe ayrılmadı)" : ""}.` : "") });
        formuSifirla();
        if (r.fis_id) { setAcikBelge(r.fis_id); belgeAc(r.fis_id); }
        setYenile((n) => n + 1);
      } else if (!s.belirsiz) {
        // Kesin ret (bayat açık kalan, ustada yetmeyen malzeme…): girilenler korunur, sayılar yenilenir.
        setYenile((n) => n + 1);
      }
    } finally { setCalisiyor(false); }
  };

  // ── Bağlı belgeler ve hareketleri ──
  const belgeAc = async (fisId) => {
    if (!fisId) return;
    try {
      const [dh, uh] = await Promise.all([
        stk2Oku(`stk2_hareket_v?fis_id=eq.${stk2Q(fisId)}&select=satir_no,urun_ad,renk_ad,olcu_ad,depo_ad,girilen_miktar,miktar,ana_birim_ad,iptal&order=satir_no`),
        stk2Oku(`stk2_usta_hareket?fis_id=eq.${stk2Q(fisId)}&select=satir_no,atama_id,ihtiyac_id,urun_id,satir_turu,iade_depo_id,iade_hedef,miktar,iptal&order=satir_no`),
      ]);
      setBelgeDetay({ fis_id: fisId, depo: dh, usta: uh });
    } catch (e) { setBelgeDetay({ fis_id: fisId, hata: String(e.message || e).slice(0, 160) }); }
  };

  const H = stk2Hucre;
  const ihAd = (x) => `${x.urun_ad} / ${x.renk_ad || "Renksiz"}${x.olcu_ad ? ` / ${x.olcu_ad}` : ""}`;
  const bAd = (x) => birimAd(anaBirim[x.urun_id]);
  const acikIsler = atamalar.filter((a) => a.durum === "verildi" && Number(a.acik_kalan) > 0);
  const secHurdaDurum = durumlar.find((x) => x.id === hDurum) || null;

  return (
    <div data-stk2-teslim="1">
      {!yetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-wait)" }} data-stk2-teslim-yetki="yok">Teslim Al yetkiniz yok (üretim · teslim_al) — yalnız görüntüleme.</div>}
      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Yeni modelde başlatılmış üretimler</div>
        {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }}>Yeni modelde başlatılmış üretim yok.</div>}
        {liste && liste.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={H}>Üretim</th><th style={H}>Ürün / renk</th><th style={H}>Adet</th><th style={H}>Sağlam / hurda</th><th style={H}>Durum</th><th style={H}></th></tr></thead>
            <tbody>
              {liste.map((x) => (
                <tr key={x.uretim_id} data-stk2-teslim-uretim={x.uretim_id} style={{ background: secili === x.uretim_id ? "var(--erp-info-tint)" : undefined }}>
                  <td style={H}>{x.siparis_no || x.uretim_id}</td>
                  <td style={H}>{urunAd(x.urun_id)}{x.renk ? ` / ${x.renk}` : ""}</td>
                  <td style={H}>{stk2Sayi(x.uretim_adedi != null ? x.uretim_adedi : x.adet)}</td>
                  <td style={H}>{stk2Sayi(x.saglam)} / {stk2Sayi(x.hurda)}</td>
                  <td style={H}>{x.uretim_durumu === "suruyor" ? "sürüyor" : x.uretim_durumu}</td>
                  <td style={H}><button type="button" data-stk2="teslim-uretim-sec" style={stk2Dugme(secili === x.uretim_id, false)} onClick={() => setSecili(secili === x.uretim_id ? "" : x.uretim_id)}>{secili === x.uretim_id ? "Kapat" : "Aç"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {u && (
        <div style={stk2Kutu} data-stk2-teslim-isler={u.uretim_id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Üretim {u.siparis_no || u.uretim_id} — işler ve teslim belgeleri</div>
          {koken && (
            <div data-stk2-teslim-koken={koken.length ? koken.map((x) => x.kalem_id).join(",") : "yok"} style={{ fontSize: 12, marginBottom: 6 }}>
              {koken.length
                ? <>Kaynak sipariş: {koken.map((x) => (
                  <span key={x.kalem_id} data-stk2-teslim-koken-kalem={x.kalem_id} style={{ marginRight: 10 }}>
                    <b>{x.siparis_no || x.siparis_id}</b> · {x.urun_ad || "?"} / {x.renk || "Renksiz"}{x.beden ? ` / ${x.beden}` : ""} · planlanan {stk2Sayi(x.miktar)}
                    {kokenIh[x.kalem_id] ? ` · ayrılmış ${stk2Sayi(kokenIh[x.kalem_id].ayrilan)} / açık ${stk2Sayi(kokenIh[x.kalem_id].eksik)}` : " · siparişe henüz ayırma yok"}
                  </span>))}
                  <span style={{ color: "var(--erp-idle)" }}>(bu bağ ayırma değildir — mal siparişe yalnız açıkça ayrılınca ayrılır)</span></>
                : <span style={{ color: "var(--erp-idle)" }}>Kaynak sipariş yok — bu emir bir sipariş kalemi için açılmadı; mamulü serbest stoğa girer.</span>}
            </div>
          )}
          {!atamalar.length && <div style={{ color: "var(--erp-idle)" }}>Henüz iş verilmedi.</div>}
          {atamalar.length > 0 && (
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr><th style={H}>Adım</th><th style={H}>Usta</th><th style={H}>İş</th><th style={H}>Teslim / hurda / iptal</th><th style={H}>Açık</th><th style={H}>Teslim belgeleri</th><th style={H}></th></tr></thead>
              <tbody>
                {atamalar.map((a) => {
                  const tes = islemler.filter((e) => e.atama_id === a.atama_id);
                  return (
                    <tr key={a.atama_id} data-stk2-teslim-is={a.atama_id} style={{ background: atamaId === a.atama_id ? "var(--erp-info-tint)" : undefined }}>
                      <td style={H}>{a.adim_sira}. {prosesAd(a.proses_id)}{a.tur === "tamir" ? " (ara proses tamiri)" : ""}{a.telafi_islem_id ? " (telafi işi)" : ""}</td>
                      <td style={H}>{ustaEtiket(a.personel_id)}{a.usta_rol === "fason" ? " · fason" : ""}</td>
                      <td style={H}>{stk2Sayi(a.adet)}</td>
                      <td style={H} data-stk2-teslim-is-sayilar={`${a.teslim_adet}/${a.hurda_adet}/${a.iptal_adet}`}>{stk2Sayi(a.teslim_adet)} / {stk2Sayi(a.hurda_adet)} / {stk2Sayi(a.iptal_adet)}</td>
                      <td style={H} data-stk2-teslim-is-acik={String(a.acik_kalan)}>{stk2Sayi(a.acik_kalan)} · {a.durum}</td>
                      <td style={H}>{tes.map((e) => {
                        const fl = islemFis.filter((f) => f.islem_id === e.islem_id);
                        return (
                          <div key={e.islem_id} data-stk2-teslim-islem={e.islem_id} style={{ fontSize: 12 }}>
                            {stk2Sayi(e.adet)} sağlam{Number(e.hurda_adet) ? ` + ${stk2Sayi(e.hurda_adet)} hurda` : ""}{e.iptal ? " (geri alındı)" : ""}:{" "}
                            {fl.length ? fl.map((f) => (
                              <button key={f.fis_id} type="button" data-stk2="teslim-belge" data-stk2-teslim-belge={f.fis_no} style={{ ...stk2Dugme(acikBelge === f.fis_id, false), padding: "2px 6px", marginRight: 4 }}
                                onClick={() => { if (acikBelge === f.fis_id) { setAcikBelge(""); setBelgeDetay(null); } else { setAcikBelge(f.fis_id); belgeAc(f.fis_id); } }}>
                                {f.fis_no}{f.fis_iptal ? " (geri alındı)" : ""}</button>
                            )) : <span data-stk2-teslim-belgesiz={e.islem_id}>fişsiz</span>}
                          </div>
                        );
                      })}</td>
                      <td style={H}>{a.durum === "verildi" && Number(a.acik_kalan) > 0 && (a.tur === "normal" || a.tur === "tamir") && (
                        <button type="button" data-stk2="teslim-is-sec" style={stk2Dugme(atamaId === a.atama_id, false)} onClick={() => setAtamaId(atamaId === a.atama_id ? "" : a.atama_id)}>
                          {atamaId === a.atama_id ? "Formu kapat" : "Teslim al"}</button>
                      )}{a.tur === "tamir" && a.durum === "verildi" && <span style={{ fontSize: 11, color: "var(--erp-idle)" }}> ara proses tamiri: yalnız sağlam adet</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!acikIsler.length && atamalar.length > 0 && <div style={{ fontSize: 12, color: "var(--erp-idle)", marginTop: 4 }}>Açık iş yok.</div>}
          {sonBelgeler && sonBelgeler.fisler.length > 0 && (
            <div data-stk2-teslim-son={sonBelgeler.islem_id} style={{ marginTop: 8, fontSize: 12 }}>
              Son teslimin bağlı belgeleri (tek işlem {sonBelgeler.islem_id}): {sonBelgeler.fisler.map((f) => `${STK2_TESLIM_FIS_AD[f.tur] || f.tur} ${f.no}`).join(" · ")}
            </div>
          )}
          {belgeDetay && acikBelge === belgeDetay.fis_id && (
            <div data-stk2-teslim-belge-detay={belgeDetay.fis_id} style={{ marginTop: 8, fontSize: 12 }}>
              {belgeDetay.hata && <div style={{ color: "var(--erp-danger)" }}>Belge okunamadı: {belgeDetay.hata}</div>}
              {!belgeDetay.hata && (
                <div>
                  <div style={{ fontWeight: 700 }}>Depo hareketleri</div>
                  {!belgeDetay.depo.length && <div style={{ color: "var(--erp-idle)" }}>Depo hareketi yok (tüketim / fire yalnız usta defterinde).</div>}
                  <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 6 }}>
                    <tbody>{belgeDetay.depo.map((h, i) => (
                      <tr key={i} data-stk2-teslim-hareket="depo">
                        <td style={H}>{h.satir_no}</td><td style={H}>{h.urun_ad} / {h.renk_ad || "Renksiz"}{h.olcu_ad ? ` / ${h.olcu_ad}` : ""}</td>
                        <td style={H}>{h.depo_ad}</td><td style={H} data-stk2-teslim-hareket-miktar={String(h.miktar)}>{stk2Sayi(h.miktar)} {h.ana_birim_ad || ""}</td><td style={H}>{h.iptal ? "geri alındı" : ""}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  <div style={{ fontWeight: 700 }}>Usta defteri</div>
                  {!belgeDetay.usta.length && <div style={{ color: "var(--erp-idle)" }}>Usta defteri satırı yok.</div>}
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <tbody>{belgeDetay.usta.map((h, i) => (
                      <tr key={i} data-stk2-teslim-hareket={h.satir_turu}>
                        <td style={H}>{h.satir_no}</td><td style={H}>{ustaEtiket((atamalar.find((a) => a.atama_id === h.atama_id) || {}).personel_id)}</td>
                        <td style={H}>{urunAd(h.urun_id)}</td>
                        <td style={H}>{STK2_TESLIM_SATIR_TUR[h.satir_turu] || h.satir_turu}{h.iade_depo_id ? ` · ${depoAd(h.iade_depo_id)} · ${h.iade_hedef === "ihtiyac" ? "işe yeniden ayrıldı" : "serbest stoğa"}` : ""}</td>
                        <td style={H}>{stk2Sayi(h.miktar)}{h.iptal ? " · geri alındı" : ""}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {u && atama && (
        <div style={stk2Kutu} data-stk2-teslim-form={atama.atama_id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Teslim Al — {ustaEtiket(atama.personel_id)} · {atama.adim_sira}. {adim ? prosesAd(adim.proses_id) : ""}{sonAdim ? " (son adım: sağlam mamul stoğa girer)" : ""}</div>
          <div style={{ fontSize: 12, marginBottom: 8 }} data-stk2-teslim-acik={String(atama.acik_kalan)}>
            İş {stk2Sayi(atama.adet)} adet · önce teslim {stk2Sayi(atama.teslim_adet)} · hurda {stk2Sayi(atama.hurda_adet)} · iptal {stk2Sayi(atama.iptal_adet)} → <b>açık kalan {stk2Sayi(atama.acik_kalan)}</b>
            {telafi ? ` · telafi işi: yalnız ${telafi.olcu_ad || "telafinin bedeni"}` : ""}
          </div>

          <div style={{ fontWeight: 700, margin: "4px 0" }}>Adetler (beden beden)</div>
          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 8 }}>
            <thead><tr><th style={H}>Beden</th><th style={H}>Emir</th><th style={H}>Sağlam (kabul)</th><th style={H}>Hurda</th><th style={H}>Mamul varyantı</th>{sonAdim && <th style={H}>Mamul deposu</th>}</tr></thead>
            <tbody>
              {isBedenleri.map((b) => {
                const k = bAnahtar(b.olcu_id);
                const l = b.kilitliVaryant ? [] : bedenAdaylari(b.olcu_id);
                const oto = kendiliginden(b);
                return (
                  <tr key={k} data-stk2-teslim-beden={k}>
                    <td style={H}>{b.olcu_ad || "Ölçüsüz"}</td>
                    <td style={H}>{b.emir != null ? stk2Sayi(b.emir) : "—"}</td>
                    <td style={H}><input data-stk2-teslim-saglam={k} inputMode="numeric" value={saglam[k] || ""} style={{ width: 70, padding: 3 }} onChange={(e) => setSaglam((m) => ({ ...m, [k]: e.target.value }))} /></td>
                    <td style={H}><input data-stk2-teslim-hurda={k} inputMode="numeric" disabled={!!b.tamir} value={hurda[k] || ""} style={{ width: 70, padding: 3 }} onChange={(e) => setHurda((m) => ({ ...m, [k]: e.target.value }))} /></td>
                    <td style={H}>
                      {b.tamir ? <span data-stk2-teslim-tamir="1">tamir — mamul girişi / varyant yok</span> : b.kilitliVaryant ? <span data-stk2-teslim-varyant-kilit={b.kilitliVaryant}>telafinin varyantı (kayıt {b.kilitliVaryant})</span> : (
                        <select data-stk2-teslim-varyant={k} value={varyant[k] || oto} onChange={(e) => setVaryant((m) => ({ ...m, [k]: e.target.value }))} style={{ padding: 3 }}>
                          <option value="">Seçin…</option>
                          {l.map((x) => <option key={x.varyant_id} value={x.varyant_id}>{x.varyant_ad} (kayıt {x.varyant_id}){x.aktif === false ? " — pasif" : ""}</option>)}
                        </select>
                      )}
                      {!b.kilitliVaryant && !b.tamir && <span data-stk2-teslim-varyant-not={oto ? "kendiliginden" : l.length ? "secilmeli" : "aday-yok"} style={{ fontSize: 11, marginLeft: 4, color: "var(--erp-idle)" }}>
                        {oto ? "kimlikli tek aday" : !l.length ? "aday yok" : l.some((x) => !x.kimlikli) ? "emrin rengi kimliksiz — kimlikle seçin" : `${l.length} aday — kimlikle seçin`}</span>}
                    </td>
                    {sonAdim && (
                      <td style={H}>
                        <select data-stk2-teslim-mamul-depo={k} value={mDepo[k] || ""} onChange={(e) => setMDepo((m) => ({ ...m, [k]: e.target.value }))} style={{ padding: 3 }}>
                          <option value="">Seçin…</option>
                          {(depolar || []).filter((d) => d.aktif !== false).map((d) => <option key={d.id} value={d.id}>{d.ad}{mamulAyar && mamulAyar.varsayilan_depo_id === d.id ? " (ürünün varsayılan deposu)" : ""}</option>)}
                        </select>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!isBedenleri.length && <div style={{ fontSize: 12, color: "var(--erp-danger)" }} data-stk2-teslim-bedensiz="1">Üretimin sabit kopyasında beden yok — teslim yapılamaz (denetim çalıştırın).</div>}
          <div style={{ fontSize: 12, marginBottom: 8 }} data-stk2-teslim-toplam={`${toplamSaglam}+${toplamHurda}`}>Bu teslim: sağlam {toplamSaglam} + hurda {toplamHurda} = işlenen {islenen}; açık kalan {stk2Sayi(atama.acik_kalan)} → teslimden sonra {Math.max(Number(atama.acik_kalan) - islenen, 0)}.</div>

          {mamulGiriyor && koken && (
            <div data-stk2-teslim-ayir-bolum={kokenVar ? (ayirSecili ? "secili" : "secilmedi") : "kokensiz"} style={{ marginBottom: 8, padding: 8, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
              {!kokenVar && <div data-stk2-teslim-serbest="kokensiz">Mamul ({toplamSaglam}) <b>SERBEST stoğa</b> girer — emrin kaynak siparişi yok.</div>}
              {kokenVar && (
                <>
                  <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontWeight: 700 }}>
                    <input type="checkbox" data-stk2-teslim-ayir="1" checked={ayirSec} disabled={!ayirmaYetkili}
                      onChange={(e) => {
                        const ac = e.target.checked;
                        setAyirSec(ac);
                        // Açılınca miktar önerisi: bu teslimde depoya giren ile açık ihtiyacın küçüğü (görünür ve değiştirilebilir; kutu açık seçimdir).
                        if (ac && !ayirMiktar && ayirIh && depoyaGiren > 0) setAyirMiktar(String(Math.min(depoyaGiren, Number(ayirIh.eksik)) || ""));
                      }} />
                    Bu miktarı kaynak siparişe ayır
                  </label>
                  {!ayirmaYetkili && <div data-stk2-teslim-ayir-yetki="yok" style={{ fontSize: 11, color: "var(--erp-idle)" }}>Ayırma yetkiniz yok (stok · ayirma) — teslim yetkisi ayırma vermez. Mal serbest stoğa girer; ayırmayı yetkili kişi Satış › Ayırma'dan yapar.</div>}
                  {!ayirSecili && (
                    <div data-stk2-teslim-serbest="secilmedi" style={{ fontSize: 12, marginTop: 4 }}>
                      Seçilmedi: bu teslimdeki {toplamSaglam} sağlam mamul <b>SERBEST stoğa</b> girer, siparişe ayrılmaz (sonradan Satış › Ayırma ile ayrılabilir).
                    </div>
                  )}
                  {ayirSecili && (
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 6, fontSize: 12 }}>
                      {koken.length > 1 && (
                        <label style={{ display: "grid", gap: 2 }}>Sipariş kalemi
                          <select data-stk2-teslim-ayir-kalem="1" value={ayirKalem} onChange={(e) => setAyirKalem(e.target.value)} style={{ padding: 3 }}>
                            <option value="">Seçin…</option>
                            {koken.map((x) => <option key={x.kalem_id} value={x.kalem_id}>{x.siparis_no || x.siparis_id} · {x.renk || ""}{x.beden ? ` / ${x.beden}` : ""}</option>)}
                          </select>
                        </label>
                      )}
                      {mamulDepolar.length > 1 && (
                        <label style={{ display: "grid", gap: 2 }}>Depo
                          <select data-stk2-teslim-ayir-depo="1" value={ayirDepo} onChange={(e) => setAyirDepo(e.target.value)} style={{ padding: 3 }}>
                            <option value="">Seçin…</option>
                            {mamulDepolar.map((d) => <option key={d} value={d}>{depoAd(d)}</option>)}
                          </select>
                        </label>
                      )}
                      <label style={{ display: "grid", gap: 2 }}>Ayrılacak miktar
                        <input data-stk2-teslim-ayir-miktar="1" inputMode="decimal" value={ayirMiktar} onChange={(e) => setAyirMiktar(e.target.value)} style={{ width: 80, padding: 3 }} />
                      </label>
                      <div data-stk2-teslim-ayir-sinir={`${depoyaGiren}|${ayirIh ? String(ayirIh.eksik) : "?"}`} style={{ color: "var(--erp-text-2)" }}>
                        {ayirK ? <>→ <b>{ayirK.siparis_no || ayirK.siparis_id}</b> ({ayirK.renk || ""}{ayirK.beden ? ` / ${ayirK.beden}` : ""}) · </> : null}
                        {ayirD ? `${depoAd(ayirD)}'ya bu teslimde giren ${depoyaGiren}` : "depo seçilmedi"}
                        {ayirIh ? ` · siparişin açık ihtiyacı ${stk2Sayi(ayirIh.eksik)}` : " · siparişin ihtiyacı ilk ayırmada açılır (sunucu denetler)"}.
                        {" "}Ayrılmayan sağlam serbest stokta kalır; başka kaleme aktarılmaz. Teslim ve ayırma tek işlemdir — ayırma reddedilirse teslim de yazılmaz.
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {toplamHurda > 0 && (
            <div data-stk2-teslim-hurda-form="1" style={{ marginBottom: 8, padding: 8, border: "1px solid var(--erp-wait)", borderRadius: "var(--erp-r-md)" }}>
              <div style={{ fontWeight: 700 }}>Hurda ({toplamHurda}) — sağlamdan ayrı; stoğa girmez, kapasite açmaz</div>
              <label style={{ display: "grid", gap: 2, marginTop: 4 }}>Gerekçe (neden bozuldu, zorunlu)
                <input data-stk2-teslim-hurda-gerekce="1" value={hGerekce} onChange={(e) => setHGerekce(e.target.value)} style={{ padding: 4 }} />
              </label>
              <label style={{ display: "grid", gap: 2, marginTop: 4 }}>Akıbet durumu (Tanımlar)
                <select data-stk2-teslim-hurda-durum="1" value={hDurum} onChange={(e) => { setHDurum(e.target.value); setHKonum(""); }} style={{ padding: 4 }}>
                  <option value="">Seçin…</option>
                  {durumlar.map((d) => <option key={d.id} value={d.id}>{d.ad}{d.konum_gerekli ? " (konum ister)" : ""}</option>)}
                </select>
              </label>
              {secHurdaDurum && secHurdaDurum.konum_gerekli && (
                <label style={{ display: "grid", gap: 2, marginTop: 4 }}>Konum (yalnız yer bilgisi — stoğa karışmaz)
                  <select data-stk2-teslim-hurda-konum="1" value={hKonum} onChange={(e) => setHKonum(e.target.value)} style={{ padding: 4 }}>
                    <option value="">Seçin…</option>
                    {(depolar || []).filter((d) => d.aktif !== false).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
                  </select>
                </label>
              )}
              <label style={{ display: "grid", gap: 2, marginTop: 4 }}>Açıklama (isteğe bağlı)
                <input data-stk2-teslim-hurda-aciklama="1" value={hAciklama} onChange={(e) => setHAciklama(e.target.value)} style={{ padding: 4 }} />
              </label>
            </div>
          )}

          {adim && adim.malzemesiz && <div data-stk2-teslim-malzemesiz="1" style={{ fontSize: 12, marginBottom: 6 }}>Bu adım malzemesiz: tüketim satırı yok.</div>}
          {ihtiyaclar.length > 0 && (
            <div>
              <div style={{ fontWeight: 700, margin: "4px 0" }}>Malzeme (ana birimde) — reçete tüketimi ÖNERİR; fiilî tüketimi düzeltebilirsiniz (farkta gerekçe), fire ayrı</div>
              <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 6 }}>
                <thead><tr><th style={H}>Malzeme</th><th style={H}>Ustada (şimdi)</th><th style={H}>Öneri (sabit reçete)</th><th style={H}>Fiilî tüketim</th><th style={H}>Fire (ayrı)</th>{iadeGeldi && <th style={H}>İade (geri gelen)</th>}<th style={H}>Teslimden sonra ustada kalacak</th></tr></thead>
                <tbody>
                  {satirlar.map((s) => (
                    <tr key={s.x.ihtiyac_id} data-stk2-teslim-ihtiyac={s.x.varyant_id}>
                      <td style={H}>{ihAd(s.x)}{s.x.iptal ? " (ihtiyaç iptal)" : ""}</td>
                      <td style={H} data-stk2-teslim-ustada="1">{stk2Sayi(ustada(s.x.ihtiyac_id))} {bAd(s.x)}</td>
                      <td style={H} data-stk2-teslim-oneri={s.oneri}>{stk2Sayi(s.oneri)} {bAd(s.x)}</td>
                      <td style={H} data-stk2-teslim-tuketim={s.tk}>
                        <input data-stk2-teslim-tuketim-gir={s.x.ihtiyac_id} inputMode="decimal" disabled={!normalIs || !onizGuncel} value={s.tkHam} style={{ width: 70, padding: 3 }}
                          onChange={(e) => setTuk((m) => ({ ...m, [s.x.ihtiyac_id]: e.target.value }))} /> {bAd(s.x)}
                        {s.farkli && (
                          <div data-stk2-teslim-fark={s.x.ihtiyac_id} style={{ fontSize: 11, marginTop: 2 }}>
                            fark {negatif(s.tkFark) ? "" : "+"}{stk2Sayi(s.tkFark)} ({negatif(s.tkFark) ? "az kalan ustada kalır" : "fazla tüketim — fire sayılmaz"})<br />
                            <input data-stk2-teslim-fark-gerekce={s.x.ihtiyac_id} placeholder="Farkın gerekçesi (zorunlu)" value={tukGerekce[s.x.ihtiyac_id] || ""} style={{ width: 200, padding: 3, marginTop: 2 }}
                              onChange={(e) => setTukGerekce((m) => ({ ...m, [s.x.ihtiyac_id]: e.target.value }))} />
                          </div>
                        )}
                      </td>
                      <td style={H}><input data-stk2-teslim-fire={s.x.ihtiyac_id} inputMode="decimal" value={fire[s.x.ihtiyac_id] || ""} style={{ width: 70, padding: 3 }}
                        onChange={(e) => setFire((m) => ({ ...m, [s.x.ihtiyac_id]: e.target.value }))} />
                        {s.fr && sifirdanBuyuk(s.fr) && <Stk2FireNedenSec anahtar={s.x.ihtiyac_id} nedenler={fireNedenler} deger={s.fn} aciklama={fireAcik[s.x.ihtiyac_id]}
                          setDeger={(v) => setFireNeden((m) => ({ ...m, [s.x.ihtiyac_id]: v }))} setAciklama={(v) => setFireAcik((m) => ({ ...m, [s.x.ihtiyac_id]: v }))} />}</td>
                      {iadeGeldi && (
                        <td style={H} data-stk2-teslim-iade-satir={s.x.ihtiyac_id}>
                          <input data-stk2-teslim-iade-miktar={s.x.ihtiyac_id} inputMode="decimal" value={s.io.m || ""} style={{ width: 70, padding: 3 }}
                            onChange={(e) => setIade((m) => ({ ...m, [s.x.ihtiyac_id]: { ...(m[s.x.ihtiyac_id] || {}), m: e.target.value } }))} />{" "}
                          <select data-stk2-teslim-iade-depo={s.x.ihtiyac_id} value={s.io.depo || ""} style={{ padding: 3 }}
                            onChange={(e) => setIade((m) => ({ ...m, [s.x.ihtiyac_id]: { ...(m[s.x.ihtiyac_id] || {}), depo: e.target.value } }))}>
                            <option value="">Depo…</option>
                            {(depolar || []).filter((d) => d.aktif !== false).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
                          </select>{" "}
                          <select data-stk2-teslim-iade-hedef={s.x.ihtiyac_id} value={s.io.hedef || ""} style={{ padding: 3 }}
                            onChange={(e) => setIade((m) => ({ ...m, [s.x.ihtiyac_id]: { ...(m[s.x.ihtiyac_id] || {}), hedef: e.target.value } }))}>
                            <option value="">Hedef…</option>
                            {!s.x.iptal && <option value="ihtiyac">aynı işe yeniden ayrılır</option>}
                            <option value="serbest">serbest stoğa</option>
                          </select>
                        </td>
                      )}
                      <td style={{ ...H, color: s.yetmez ? "var(--erp-danger)" : undefined, fontWeight: 600 }} data-stk2-teslim-kalacak={s.kalacak == null ? "" : s.kalacak}>{s.kalacak == null ? "?" : stk2Sayi(s.kalacak)} {bAd(s.x)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <label style={{ display: "flex", gap: 6, alignItems: "center", margin: "6px 0" }}>
            <input type="checkbox" data-stk2-teslim-iade-geldi="1" checked={iadeGeldi} onChange={(e) => setIadeGeldi(e.target.checked)} />
            Malzeme fiziksel olarak geri geldi (işaretlenmezse iade yazılmaz; kalan malzeme ustada kalır)
          </label>
          <div style={{ color: "var(--erp-idle)", fontSize: 12, marginBottom: 6 }} data-stk2-teslim-kismi-not="1">
            Kısmi teslimde yalnız bu teslimin işlenen adedinin tüketimi düşer; ustadaki kalan malzeme ustada kalır. Depoya dönüş yalnız «fiziksel olarak geri geldi» işaretlenip miktar, depo ve hedef açıkça girilirse (ayrı İAD fişi).
            Tüketim / fire / iade / mamul ve hurda TEK işlemde yazılır: biri reddedilirse hiçbiri kalmaz. Sayılar ön bilgidir, son kararı sunucu verir.
          </div>
          <label style={{ display: "grid", gap: 2, marginBottom: 6 }}>Açıklama (isteğe bağlı)
            <input data-stk2-teslim-aciklama="1" value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ padding: 4 }} />
          </label>
          {sorunlar.length > 0 && <ul data-stk2-teslim-sorun={sorunlar.length} style={{ color: "var(--erp-danger)", fontSize: 12, margin: "6px 0", paddingLeft: 18 }}>{sorunlar.map((s, i) => <li key={i}>{s}</li>)}</ul>}
          <button type="button" data-stk2="teslim-gonder" disabled={kapali || sorunlar.length > 0} style={stk2Dugme(true, kapali || sorunlar.length > 0)} onClick={gonderTeslim}>
            {calisiyor ? "Gönderiliyor…" : "Teslim al"}
          </button>
        </div>
      )}
    </div>
  );
}
