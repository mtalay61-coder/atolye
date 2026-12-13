// ═══════════════ 159 (işi ver) — A3-E3: İŞİ VER (YALNIZ YEREL DAL) ═══════════════
// Kullanıcı (13 Aralık): "Usta, proses ve iş miktarı kimlikle seçilsin; dağıtılabilir adet açık gösterilsin. Reçete ihtiyacı, işe ayrılan,
// ustaya verilen ve ustada kalan ayrı görünsün. Fazla malzeme aynı deponun serbest stoğundan, gerekçeyle verilsin; başka işin ayırması
// sessizce kullanılmasın. UST belgesi ve bağlı hareketler görülsün." A3-E4 (Teslim Al), iade / aktarım / kapanış BURADA YOK.
//
// TEK YAZMA YOLU: sunucu `stk2_is_ver(p)` (M3). Ekran yalnız yük kurar ve sonucu gösterir; kurallar sunucudadır:
//   * iş: adım (kimlik) + usta (etkin Personel ya da Fason cari, kimlik — ad yalnız gösterim; A3 11. tur) + adet; normal işlerin Σ(adet − iptal) ≤ üretim adedi (M2217);
//   * malzeme satırı: (ihtiyaç, depo, girilen). Önce BU İHTİYACIN o depodaki ayrılmışından düşülür; kalan "fazla"dır: AYNI deponun
//     SERBEST stoğundan (depoda − bütün ayrılmışlar) ve GEREKÇEYLE verilir (M2210). Serbest yetmezse ret (M2211): başka işin ayrılmışı
//     yalnız yetkili devirle (DEV) kullanılır; başka depodan kendiliğinden düşülmez;
//   * yazılan belge UST fişi (depodan çıkış + usta defteri girişi); malzeme satırı yoksa fiş yazılmaz, yalnız iş açılır.
// Ekrandaki "verilebilir / serbest" sayıları ÖN BİLGİDİR (okuma anı); son kararı sunucu verir — iki cihaz aynı anda aynı serbesti
// kullanmak isterse ikincisi sunucuda reddedilir ve ekran yenilenir.
//
// YANIT KAYBI: gönderim modülün ortak `gonder`iyle gider (istek kimliği + gövde ÖNCE tarayıcıya yazılır). Yanıt gelmezse üstte "Durumu
// doğrula / Aynı işlemi yeniden gönder" çıkar; yeniden gönderim AYNI kimlikle gider (sunucu stk2_a2_istek: ikinci iş / fiş açılmaz).
// Belirsiz işlem çözülene kadar yeni işlem yapılamaz (yazilabilir = false).
//
// GİZLİLİK: ücret / tutar / maliyet okunmaz ve gösterilmez (bu görünümlerde yok); usta yalnız adıyla (cari unvanı) görünür.
//
// USTA LİSTESİ (A3 11. tur, kullanıcı kararı): iş etkin PERSONEL ya da FASON cariye verilir; müşteri / tedarikçi / "Her İkisi" rolü tek
// başına yetmez. Liste sunucu görünümü `stk2_usta_aday_v`den okunur — sunucunun İşi Ver denetimiyle AYNI kural (stk2_usta_rol); ekranda
// ayrı bir tip süzgeci YOK (ayrışamasın). Fason, cari tipi Tedarikçi olsa da listededir ve "fason" etiketiyle görünür. Var olan işlerin
// ustası işe yazılmış rolle (stk2_atama_v.usta_rol) gösterilir; ad için yalnız kimlik + ünvan okunur (sonradan pasif olan usta da adıyla).
//
// KALANI İPTAL ET (A3 12. tur, kullanıcı kuralı): açık işin teslim alınmamış kalanı iptal edilir. Ekran GÖRDÜĞÜ kalanı gönderir
// (kalan_adet); sunucu iş satırını kilitleyip güncel kalanla karşılaştırır — arada teslim / iptal olduysa bayat ret (M2266), ekran
// yenilenir. Gerekçe zorunlu. İptal fiş yazmaz ve ustadaki malzemeyi depoya DÖNDÜRMEZ: malzeme ustada kalır, dönüş ayrı İade işlemidir.

// İŞ TÜRÜ (A3 15. tur, kullanıcı: "Telafi açma/verme … ilgili geri alma yollarıyla tamamla. Ara proses tamiri ile stoktaki mamul tamirini
// ayrı tut. Desteklenmeyen yollar açıkça reddedilsin"). Üç tür, üçü de AYNI sunucu işlevi (stk2_is_ver) — kurallar sunucuda:
//   * normal  — planlanan kova: Σ(adet − iptal) ≤ üretim adedi (M2217);
//   * telafi  — hurdanın yerine yeniden üretim: geçerli bir telafinin KİMLİĞİ (telafi_islem_id) gider; adım telafinin başlangıç adımı ile
//               hurda adımı arasında olmalı; kapasite başlangıç adımında telafi adedi, sonraki adımda önceki adımda bu telafiyle SAĞLAM
//               teslim alınan (stk2_a3_telafi_kapasite; ekran aynı hesabı ön bilgi olarak gösterir, aşımı sunucu M2217 / M2224 ile reddeder);
//   * tamir   — ARA PROSES tamiri: kaynak iş (bu üretimin geçerli normal işi) kimlikle seçilir; tamir adımı kaynağın adımında ya da öncesinde;
//               tamir adedi ≤ kaynağın teslim alınan − verilmiş tamir (M2218). Kaynak SON adımdaysa teslim alınan adet stoğa girmiş mamuldür:
//               STOKTAKİ MAMUL TAMİRİ bu turda YOK (bağlı çıkış / dönüş belgesi yolu yok) — ekran o kaynağı seçtirmez, açık ret iletisi gösterir;
//               sunucu da M2221 ile reddeder (ekran atlanırsa bile). Tamir işi tamamlanmış sayılmaz; teslimi Teslim Al'da yalnız sağlam adetle.
const STK2_IS_TURU_AD = { normal: "Normal iş", telafi: "Telafi işi (hurdanın yerine)", tamir: "Ara proses tamiri" };

const STK2_ISVER_SATIR_TUR = { ust: "ayrılandan verildi", ust_fazla: "FAZLA (serbestten)", akt_giris: "aktarımla geldi", tuketim: "tüketim", fire: "fire", iade: "iade", akt_cikis: "aktarımla gitti" };

function Stk2IsVer({ urunler, tanimlar, depolar, birimler, yetkili, yazilabilir, formSifir, gonder, setIleti, yenile, setYenile }) {
  const [liste, setListe] = useState(null);       // başlatılmış üretimler [{uretim_id, ...uretim}]
  const [ustalar, setUstalar] = useState([]);     // usta adayları (stk2_usta_aday_v: etkin personel + fason) [{id, unvan, rol}]
  const [cariAd, setCariAd] = useState({});       // kimlik → ünvan (yalnız gösterim: var olan işin ustası listeden çıkmış olabilir)
  const [secili, setSecili] = useState("");       // üretim kimliği
  const [adimlar, setAdimlar] = useState([]);     // stk2_uretim_adim_v
  const [atamalar, setAtamalar] = useState([]);   // stk2_atama_v (bu üretim)
  const [islemler, setIslemler] = useState([]);   // stk2_uretim_islem_v (is_ver)
  const [adimId, setAdimId] = useState("");
  const [mevcutAtama, setMevcutAtama] = useState("");   // doluysa: var olan işe ek malzeme (usta / adet sorulmaz)
  const [usta, setUsta] = useState("");
  const [adet, setAdet] = useState("");
  const [ihtiyaclar, setIhtiyaclar] = useState([]);     // stk2_uretim_ihtiyac_v (seçili adım)
  const [tahsis, setTahsis] = useState([]);             // stk2_tahsis_v (bu adımın ihtiyaçları, depo depo)
  const [oneri, setOneri] = useState([]);               // stk2_ayirma_oneri_v (varyant × depo: depoda / ayrılmış / serbest)
  const [ustaBak, setUstaBak] = useState([]);           // stk2_usta_v (bu adım, iş × ihtiyaç)
  const [anaBirim, setAnaBirim] = useState({});         // urun_id → ana birim kimliği
  const [miktar, setMiktar] = useState({});             // "ihtiyac_id|depo_id" → girilen (ana birim)
  const [gerekce, setGerekce] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  const [acikBelge, setAcikBelge] = useState("");       // hareketleri açık fiş kimliği
  const [belgeDetay, setBelgeDetay] = useState(null);   // {fis_id, depo: [...], usta: [...]}
  const [iptalIs, setIptalIs] = useState(null);         // {atama_id, kalan} — ekranın iptal formunu açtığı andaki kalan (sunucuya bu gider)
  const [iptalGerekce, setIptalGerekce] = useState("");
  const [isTuru, setIsTuru] = useState("normal");       // normal | telafi | tamir (A3 15. tur)
  const [telafiId, setTelafiId] = useState("");         // telafi işi: telafi işlem kimliği
  const [kaynakIs, setKaynakIs] = useState("");         // ara proses tamiri: kaynak iş (atama) kimliği
  const [telafiler, setTelafiler] = useState([]);       // stk2_uretim_telafi_v (bu üretim, geçerli)

  const tumProsesler = [...(((tanimlar && tanimlar.prosesler) || [])), ...(((tanimlar && tanimlar.araProsesler) || []))];
  const prosesAd = (id) => (tumProsesler.find((p) => p && p.id === id) || {}).ad || id;
  const urunAd = (id) => ((urunler || []).find((u) => u.id === id) || {}).ad || id;
  const birimAd = (id) => { const b = (birimler || []).find((x) => x.id === id); return b ? (b.ad || b.kisa) : ""; };   // öbür stk2 ekranlarıyla aynı: birimin ADI
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;
  // Usta etiketi: ad yalnız gösterim; aynı adlı iki cari kaydı kimliğiyle ayrılır (seçim kimlikle).
  const ustaEtiket = (id) => {
    const ad = cariAd[id];
    if (!ad) return id ? `kayıt ${id}` : "—";
    return Object.keys(cariAd).filter((k) => cariAd[k] === ad).length > 1 ? `${ad} (kayıt ${id})` : ad;
  };
  const rolEtiket = (r) => (r === "fason" ? "fason" : r === "personel" ? "personel" : "");
  const sayi = (v) => Number(String(v == null ? "" : v).replace(",", "."));

  // ── Başlatılmış üretimler + ustalar ──
  const oku = useCallback(async () => {
    try {
      const [v, c, ad] = await Promise.all([
        stk2Oku("stk2_uretim_v?select=uretim_id,uretim_durumu,malzeme_hesabi,adim_sayisi,uretim_adedi,olusturma&order=olusturma.desc"),
        stk2Oku("stk2_usta_aday_v?select=id,unvan,rol&order=unvan"),
        stk2Oku("cariler?select=id,unvan&order=unvan"),
      ]);
      const ids = v.map((x) => x.uretim_id);
      const u = ids.length ? await stk2Oku(`uretim?id=in.(${ids.map(stk2Q).join(",")})&select=id,siparis_no,urun_id,renk,adet`) : [];
      setListe(v.map((x) => ({ ...x, ...(u.find((y) => y.id === x.uretim_id) || {}) })));
      setUstalar(c);
      setCariAd(Object.fromEntries(ad.map((x) => [x.id, x.unvan])));
    } catch (e) { setListe([]); setIleti({ tur: "ret", metin: `Üretimler okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile]);
  const u = liste && secili ? liste.find((x) => x.uretim_id === secili) : null;

  // ── Seçili üretim: adımlar, işler, İşi Ver işlemleri ──
  const uretimOku = useCallback(async (id) => {
    if (!id) { setAdimlar([]); setAtamalar([]); setIslemler([]); setTelafiler([]); return; }
    try {
      const [a, t, e, tf] = await Promise.all([
        stk2Oku(`stk2_uretim_adim_v?uretim_id=eq.${stk2Q(id)}&select=adim_id,sira,proses_id,ara_proses,malzemesiz,malzemesiz_neden,uretim_adedi,verilen,verilebilir,teslim_alinan,acik_kalan,malzeme_hesabi&order=sira`),
        stk2Oku(`stk2_atama_v?uretim_id=eq.${stk2Q(id)}&select=atama_id,adim_id,adim_sira,proses_id,personel_id,usta_rol,tur,kaynak_atama_id,telafi_islem_id,adet,teslim_adet,iptal_adet,hurda_adet,acik_kalan,durum,malzeme_hesabi,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_islem_v?uretim_id=eq.${stk2Q(id)}&tur=eq.is_ver&select=islem_id,atama_id,fis_id,fis_no,fis_tur,iptal,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_telafi_v?uretim_id=eq.${stk2Q(id)}&gecerli=is.true&select=telafi_islem_id,hurda_islem_id,hurda_adim_id,hurda_adim_sira,baslangic_adim_id,baslangic_adim_sira,olcu_ad,varyant_ad,adet,verilen,tamamlanan&order=olusturma`),
      ]);
      setAdimlar(a); setAtamalar(t); setIslemler(e); setTelafiler(tf);
    } catch (x) { setIleti({ tur: "ret", metin: `Üretim okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { uretimOku(secili); }, [secili, yenile]); // eslint-disable-line

  // ── Seçili adım: ihtiyaçlar ve depo depo durum ──
  const adimOku = useCallback(async (aid) => {
    if (!aid) { setIhtiyaclar([]); setTahsis([]); setOneri([]); setUstaBak([]); return; }
    try {
      const [ih, ub] = await Promise.all([
        stk2Oku(`stk2_uretim_ihtiyac_v?adim_id=eq.${stk2Q(aid)}&select=ihtiyac_id,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,ihtiyac,ayrilan,yolda,tahsisten_verilen,fazla_verilen,ustada,tuketilen,fire,iade_edilen,eksik,iptal&order=ihtiyac_id`),
        stk2Oku(`stk2_usta_v?adim_id=eq.${stk2Q(aid)}&select=atama_id,ihtiyac_id,alinan,fazla_alinan,tuketim,fire,iade,aktarim_giris,aktarim_cikis,kalan`),
      ]);
      const ihIds = ih.map((x) => x.ihtiyac_id), vIds = [...new Set(ih.map((x) => x.varyant_id))], uIds = [...new Set(ih.map((x) => x.urun_id))];
      const [ta, on, ab] = await Promise.all([
        ihIds.length ? stk2Oku(`stk2_tahsis_v?ihtiyac_id=in.(${ihIds.map(stk2Q).join(",")})&select=ihtiyac_id,depo_id,depo_ad,ayrilan`) : Promise.resolve([]),
        vIds.length ? stk2Oku(`stk2_ayirma_oneri_v?varyant_id=in.(${vIds.map(stk2Q).join(",")})&select=varyant_id,depo_id,depo_ad,depoda,ayrilan,serbest,varsayilan&order=depo_ad`) : Promise.resolve([]),
        uIds.length ? stk2Oku(`urun_stok_ayar?urun_id=in.(${uIds.map(stk2Q).join(",")})&select=urun_id,ana_birim_id`) : Promise.resolve([]),
      ]);
      setIhtiyaclar(ih.filter((x) => !x.iptal)); setUstaBak(ub); setTahsis(ta); setOneri(on);
      setAnaBirim(Object.fromEntries(ab.map((x) => [x.urun_id, x.ana_birim_id])));
    } catch (x) { setIleti({ tur: "ret", metin: `Adımın malzeme durumu okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  const etkinAdim = mevcutAtama ? ((atamalar.find((x) => x.atama_id === mevcutAtama) || {}).adim_id || "") : adimId;
  useEffect(() => { adimOku(etkinAdim); }, [etkinAdim, yenile]); // eslint-disable-line

  const formuSifirla = () => { setMiktar({}); setGerekce(""); setAdet(""); setUsta(""); setMevcutAtama(""); setIsTuru("normal"); setTelafiId(""); setKaynakIs(""); };
  useEffect(() => { setAdimId(""); formuSifirla(); setAcikBelge(""); setBelgeDetay(null); setIptalIs(null); setIptalGerekce(""); }, [secili]);
  useEffect(() => { setMiktar({}); setGerekce(""); }, [adimId, mevcutAtama]);
  useEffect(() => { if (formSifir) formuSifirla(); }, [formSifir]);

  const adim = adimlar.find((x) => x.adim_id === etkinAdim) || null;
  const atama = mevcutAtama ? atamalar.find((x) => x.atama_id === mevcutAtama) : null;

  // ── Satır hesabı (ön bilgi): girilen = bu ihtiyacın o depodaki ayrılmışından + fazla (serbestten). ──
  const depoSatirlari = (x) => {
    const depoIds = new Set([...tahsis.filter((t) => t.ihtiyac_id === x.ihtiyac_id).map((t) => t.depo_id), ...oneri.filter((o) => o.varyant_id === x.varyant_id).map((o) => o.depo_id)]);
    return [...depoIds].map((d) => {
      const o = oneri.find((y) => y.varyant_id === x.varyant_id && y.depo_id === d) || { depoda: 0, ayrilan: 0, serbest: 0 };
      const bu = sayi((tahsis.find((t) => t.ihtiyac_id === x.ihtiyac_id && t.depo_id === d) || {}).ayrilan || 0);
      const g = miktar[`${x.ihtiyac_id}|${d}`];
      const gs = g == null || g === "" ? 0 : sayi(g);
      const tahsisten = Math.min(bu, gs), fazla = Math.max(gs - bu, 0);
      return { depo_id: d, depo_ad: o.depo_ad || depoAd(d), depoda: sayi(o.depoda), buIs: bu, baska: Math.max(sayi(o.ayrilan) - bu, 0), serbest: sayi(o.serbest),
        girilen: g, gs, tahsisten, fazla, gecersiz: g != null && g !== "" && !(gs > 0), asim: fazla > sayi(o.serbest) };
    }).sort((a, b) => (b.buIs - a.buIs) || String(a.depo_ad).localeCompare(String(b.depo_ad), "tr"));
  };
  const satirlar = ihtiyaclar.flatMap((x) => depoSatirlari(x).filter((s) => s.gs > 0).map((s) => ({ x, s })));
  const fazlaVar = satirlar.some(({ s }) => s.fazla > 0);
  const dagitilabilir = adim ? sayi(adim.verilebilir) : 0;
  // Telafi / tamir ön bilgisi (sunucu hesabının aynısı; son karar sunucuda).
  const sonSira = adimlar.length ? Math.max(...adimlar.map((a) => a.sira)) : null;
  const telafi = telafiId ? telafiler.find((t) => t.telafi_islem_id === telafiId) || null : null;
  const telafiKapasite = (() => {
    if (!telafi || !adim) return null;
    if (adim.sira < telafi.baslangic_adim_sira || adim.sira > telafi.hurda_adim_sira) return null;   // bu adım telafiden iş alamaz
    let kap;
    if (adim.sira === telafi.baslangic_adim_sira) kap = sayi(telafi.adet);
    else {
      const onceki = adimlar.filter((a) => a.sira < adim.sira).sort((a, b) => b.sira - a.sira)[0];
      kap = atamalar.filter((a) => onceki && a.adim_id === onceki.adim_id && a.telafi_islem_id === telafiId && a.tur === "normal" && a.durum !== "iptal").reduce((t, a) => t + sayi(a.teslim_adet), 0);
    }
    const verilen = atamalar.filter((a) => a.adim_id === adim.adim_id && a.telafi_islem_id === telafiId && a.tur === "normal" && a.durum !== "iptal").reduce((t, a) => t + sayi(a.adet) - sayi(a.iptal_adet), 0);
    return { kap, verilen, kalan: Math.max(kap - verilen, 0) };
  })();
  const kaynak = kaynakIs ? atamalar.find((a) => a.atama_id === kaynakIs) || null : null;
  const kaynakSonAdim = !!(kaynak && sonSira != null && kaynak.adim_sira === sonSira);
  const tamirKalan = kaynak ? Math.max(sayi(kaynak.teslim_adet) - atamalar.filter((a) => a.kaynak_atama_id === kaynak.atama_id && a.durum !== "iptal").reduce((t, a) => t + sayi(a.adet) - sayi(a.iptal_adet), 0), 0) : 0;
  // Tamir kaynağı adayları: bu üretimin geçerli normal işleri, teslim alınmış adedi olan; adım seçiliyse kaynak adımı ≥ seçilen adım.
  const kaynakAdaylari = atamalar.filter((a) => a.tur === "normal" && a.durum !== "iptal" && sayi(a.teslim_adet) > 0 && (!adim || a.adim_sira >= adim.sira));
  const sorunlar = [];
  if (!yetkili) sorunlar.push("İşi Ver yetkisi yok (üretim · malzeme_ver)");
  if (!mevcutAtama) {
    if (!adim) sorunlar.push("proses (adım) seçilmedi");
    else if (adim.malzeme_hesabi === "kapali") sorunlar.push("adımın malzeme hesabı kapalı — yeni iş verilemez");
    if (!usta) sorunlar.push("usta seçilmedi");
    if (!(sayi(adet) > 0)) sorunlar.push("iş adedi > 0 olmalı");
    else if (isTuru === "normal" && adim && sayi(adet) > dagitilabilir) sorunlar.push(`iş adedi dağıtılabilir adedi (${stk2Sayi(dagitilabilir)}) aşıyor`);
    if (isTuru === "telafi") {
      if (!telafi) sorunlar.push("telafi seçilmedi (Hurda / telafi bölümünde açılmış geçerli telafi)");
      else if (adim && !telafiKapasite) sorunlar.push(`bu adım (${adim.sira}) telafiden iş alamaz — telafi adım ${telafi.baslangic_adim_sira} ile adım ${telafi.hurda_adim_sira} arasında`);
      else if (telafiKapasite && sayi(adet) > telafiKapasite.kalan) sorunlar.push(`telafi işi adedi bu adımın telafi kalanını (${stk2Sayi(telafiKapasite.kalan)}) aşıyor`);
    }
    if (isTuru === "tamir") {
      if (!kaynak) sorunlar.push("tamir kaynağı (teslim alınmış normal iş) seçilmedi");
      else if (kaynakSonAdim) sorunlar.push("DESTEKLENMİYOR: kaynak iş son adımda — teslim alınan adet stoğa girmiş mamuldür; stoktaki mamul tamiri bu ekranda yok (bağlı çıkış / dönüş belgesi yolu yok). Ara proses tamiri yalnız son adımdan önceki bir işten");
      else if (adim && adim.sira > kaynak.adim_sira) sorunlar.push("tamir yalnız kaynak işin adımında ya da önceki bir adımda yapılır");
      else if (sayi(adet) > tamirKalan) sorunlar.push(`tamir adedi kaynağın teslim alınan − verilmiş tamir kalanını (${stk2Sayi(tamirKalan)}) aşıyor`);
    }
  } else {
    if (!atama || atama.durum !== "verildi") sorunlar.push("seçilen iş açık değil (ek malzeme yalnız açık işe)");
    if (!satirlar.length) sorunlar.push("ek malzeme satırı girilmedi");
  }
  ihtiyaclar.forEach((x) => depoSatirlari(x).forEach((s) => {
    if (s.gecersiz) sorunlar.push(`${x.urun_ad} / ${s.depo_ad}: miktar > 0 olmalı`);
    if (s.asim) sorunlar.push(`${x.urun_ad} / ${s.depo_ad}: fazla ${stk2Sayi(s.fazla)} bu deponun serbestini (${stk2Sayi(s.serbest)}) aşıyor — başka işin ayrılmışı kullanılmaz (yetkili devir gerekir)`);
  }));
  if (fazlaVar && !gerekce.trim()) sorunlar.push("fazla malzeme için gerekçe yazılmalı");
  if (!fazlaVar && gerekce.trim()) sorunlar.push("gerekçe yalnız fazla verilen malzeme için yazılır");
  const kapali = calisiyor || !yazilabilir || !yetkili || !u;

  const gonderIs = async () => {
    if (kapali || sorunlar.length) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2v");
      const p = { istek, ...(mevcutAtama ? { atama_id: mevcutAtama } : { adim_id: adim.adim_id, personel_id: usta, adet: String(adet).replace(",", "."),
        ...(isTuru === "telafi" ? { telafi_islem_id: telafiId } : isTuru === "tamir" ? { tamir_kaynak_atama_id: kaynakIs } : {}) }) };
      const ss = satirlar.map(({ x, s }) => ({ ihtiyac_id: x.ihtiyac_id, depo_id: s.depo_id, girilen_miktar: String(s.girilen).replace(",", ".") }));
      if (ss.length) p.satirlar = ss;
      if (fazlaVar) p.gerekce = gerekce.trim();
      // İleti metni gönderim ÖNCESİ değerlerle kurulur (await sonrası durum başka bir tıklamayla değişmiş olabilir).
      const ek = !!mevcutAtama;
      const kim = ek ? ustaEtiket(atama && atama.personel_id) : ustaEtiket(usta);
      const adimEt = adim ? `${adim.sira}. ${prosesAd(adim.proses_id)}` : "";
      const s = await gonder({ tur: "is_ver", istek, govde: JSON.stringify({ p }), etiket: `${u.siparis_no || u.uretim_id} · ${adimEt} · ${kim}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `${ek ? "Ek malzeme verildi" : "İş verildi"}: ${kim} · ${adimEt}${ek ? "" : ` · ${stk2Sayi(p.adet)} adet`} · işlem ${r.islem_id || "—"} · `
          + `${r.no ? `UST fişi ${r.no}` : "malzeme satırı yok, fiş yazılmadı"}.` });
        formuSifirla();
        if (r.fis_id) { setAcikBelge(r.fis_id); belgeAc(r.fis_id); }
        setYenile((n) => n + 1);
      } else if (!s.belirsiz) {
        // Kesin ret: girilenler korunur (kullanıcı düzeltir); sayılar yenilenir (başka cihaz aynı serbesti kullanmış olabilir).
        setYenile((n) => n + 1);
      }
    } finally { setCalisiyor(false); }
  };

  // ── Kalanı iptal et: ekranın gördüğü kalan + zorunlu gerekçe (sunucu kilit altında doğrular). Kısmi iptal YOK — açık kalanın tamamı
  //    (A3 13. tur, kullanıcı: düğme ve onay metni bunu açıkça söyler). ──
  const iptalAc = (a) => { if (iptalIs && iptalIs.atama_id === a.atama_id) { setIptalIs(null); setIptalGerekce(""); return; } setIptalIs({ atama_id: a.atama_id, kalan: a.acik_kalan }); setIptalGerekce(""); };
  const iptalAtama = iptalIs ? atamalar.find((x) => x.atama_id === iptalIs.atama_id) : null;
  // Form açıkken liste yenilendi ve kalan değiştiyse: kullanıcı GÜNCEL kalanı görmeden gönderemez (eski sayı sunucuda zaten reddedilir).
  const iptalDegisti = !!(iptalIs && iptalAtama && sayi(iptalAtama.acik_kalan) !== sayi(iptalIs.kalan));
  const iptalSorun = !iptalIs ? "" : !iptalAtama ? "iş listede yok" : iptalAtama.durum !== "verildi" || !(sayi(iptalIs.kalan) > 0) ? "işin açık kalanı yok"
    : iptalDegisti ? `kalan değişti (${stk2Sayi(iptalIs.kalan)} → ${stk2Sayi(iptalAtama.acik_kalan)}) — formu kapatıp yeniden açın` : !iptalGerekce.trim() ? "iptal gerekçesi yazılmalı" : "";
  const gonderIptal = async () => {
    if (!iptalIs || iptalSorun || calisiyor || !yazilabilir || !yetkili) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2i");
      const p = { istek, atama_id: iptalIs.atama_id, kalan_adet: sayi(iptalIs.kalan), gerekce: iptalGerekce.trim() };
      const kim = ustaEtiket(iptalAtama.personel_id), adimEt = `${iptalAtama.adim_sira}. ${prosesAd(iptalAtama.proses_id)}`;
      const s = await gonder({ tur: "is_iptal", istek, govde: JSON.stringify({ p }), etiket: `${u.siparis_no || u.uretim_id} · ${adimEt} · ${kim} · kalan ${stk2Sayi(p.kalan_adet)}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `İşin kalanı iptal edildi: ${kim} · ${adimEt} · ${stk2Sayi(r.iptal_adet != null ? r.iptal_adet : p.kalan_adet)} adet · işlem ${r.islem_id || "—"}. Ustadaki malzeme ustada kaldı (depoya dönüş ayrı İade işlemiyle).` });
        setIptalIs(null); setIptalGerekce("");
        setYenile((n) => n + 1);
      } else if (!s.belirsiz) {
        // Kesin ret (bayat kalan dahil): form kapanır, liste yenilenir — kullanıcı güncel kalanla yeniden açar.
        setIptalIs(null);
        setYenile((n) => n + 1);
      }
    } finally { setCalisiyor(false); }
  };

  // ── UST belgesi ve bağlı hareketler ──
  const belgeAc = async (fisId) => {
    if (!fisId) return;
    try {
      const [dh, uh] = await Promise.all([
        stk2Oku(`stk2_hareket_v?fis_id=eq.${stk2Q(fisId)}&select=satir_no,urun_ad,renk_ad,olcu_ad,depo_ad,girilen_miktar,girilen_birim_ad,miktar,ana_birim_ad,iptal&order=satir_no`),
        stk2Oku(`stk2_usta_hareket?fis_id=eq.${stk2Q(fisId)}&select=satir_no,atama_id,ihtiyac_id,varyant_id,urun_id,satir_turu,kaynak_depo_id,fazla_gerekce,miktar,iptal&order=satir_no`),
      ]);
      setBelgeDetay({ fis_id: fisId, depo: dh, usta: uh });
    } catch (e) { setBelgeDetay({ fis_id: fisId, hata: String(e.message || e).slice(0, 160) }); }
  };

  const H = stk2Hucre;
  const ihAd = (x) => `${x.urun_ad} / ${x.renk_ad || "Renksiz"}${x.olcu_ad ? ` / ${x.olcu_ad}` : ""}`;
  const bAd = (x) => birimAd(anaBirim[x.urun_id]);

  return (
    <div data-stk2-isver="1">
      {!yetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-wait)" }} data-stk2-isver-yetki="yok">İşi Ver yetkiniz yok (üretim · malzeme_ver) — yalnız görüntüleme.</div>}
      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Yeni modelde başlatılmış üretimler</div>
        {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }}>Yeni modelde başlatılmış üretim yok (önce «Üretime başlat»).</div>}
        {liste && liste.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={H}>Üretim</th><th style={H}>Ürün / renk</th><th style={H}>Adet</th><th style={H}>Durum</th><th style={H}></th></tr></thead>
            <tbody>
              {liste.map((x) => (
                <tr key={x.uretim_id} data-stk2-isver-uretim={x.uretim_id} style={{ background: secili === x.uretim_id ? "var(--erp-info-tint)" : undefined }}>
                  <td style={H}>{x.siparis_no || x.uretim_id}</td>
                  <td style={H}>{urunAd(x.urun_id)}{x.renk ? ` / ${x.renk}` : ""}</td>
                  <td style={H}>{stk2Sayi(x.uretim_adedi != null ? x.uretim_adedi : x.adet)}</td>
                  <td style={H}>{x.uretim_durumu === "suruyor" ? "sürüyor" : x.uretim_durumu}{x.malzeme_hesabi === "kapali" ? " · malzeme hesabı kapalı" : ""}</td>
                  <td style={H}><button type="button" data-stk2="isver-uretim-sec" style={stk2Dugme(secili === x.uretim_id, false)} onClick={() => setSecili(secili === x.uretim_id ? "" : x.uretim_id)}>{secili === x.uretim_id ? "Kapat" : "Aç"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {u && (
        <div style={stk2Kutu} data-stk2-isver-adimlar={u.uretim_id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Üretim {u.siparis_no || u.uretim_id} — adımlar ve dağıtılabilir adet</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={H}>Adım</th><th style={H}>Üretim adedi</th><th style={H}>Verilen</th><th style={H}>Dağıtılabilir</th><th style={H}>Teslim alınan</th><th style={H}>Ustada açık</th><th style={H}>Malzeme</th></tr></thead>
            <tbody>
              {adimlar.map((a) => (
                <tr key={a.adim_id} data-stk2-isver-adim-satir={a.proses_id}>
                  <td style={H}>{a.sira}. {prosesAd(a.proses_id)}{a.ara_proses ? " (ara)" : ""}</td>
                  <td style={H}>{stk2Sayi(a.uretim_adedi)}</td>
                  <td style={H}>{stk2Sayi(a.verilen)}</td>
                  <td style={{ ...H, fontWeight: 700 }} data-stk2-isver-adim-dagitilabilir="1">{stk2Sayi(a.verilebilir)}</td>
                  <td style={H}>{stk2Sayi(a.teslim_alinan)}</td>
                  <td style={H}>{stk2Sayi(a.acik_kalan)}</td>
                  <td style={H}>{a.malzemesiz ? `malzemesiz (${STK2_MALZEMESIZ_NEDEN[a.malzemesiz_neden] || a.malzemesiz_neden || "—"})` : "malzemeli"}{a.malzeme_hesabi === "kapali" ? " · hesap kapalı" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {u && (
        <div style={stk2Kutu} data-stk2-isver-form={mevcutAtama ? "ek" : "yeni"}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{mevcutAtama ? "Açık işe ek malzeme" : "İşi Ver"}</div>
          {mevcutAtama && atama ? (
            <div style={{ marginBottom: 8 }} data-stk2-isver-mevcut={mevcutAtama}>
              İş: {ustaEtiket(atama.personel_id)} · {atama.adim_sira}. {prosesAd(atama.proses_id)} · {stk2Sayi(atama.adet)} adet (açık {stk2Sayi(atama.acik_kalan)}){" "}
              <button type="button" data-stk2="isver-yeni-is" style={stk2Dugme(false, false)} onClick={() => setMevcutAtama("")}>Yeni iş ver</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 8 }}>
              <label style={{ display: "grid", gap: 2 }}>İş türü
                <select data-stk2-isver-tur="1" value={isTuru} onChange={(e) => { setIsTuru(e.target.value); setTelafiId(""); setKaynakIs(""); }} style={{ padding: 4 }}>
                  {Object.entries(STK2_IS_TURU_AD).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
                </select>
              </label>
              {isTuru === "telafi" && (
                <label style={{ display: "grid", gap: 2 }}>Telafi
                  <select data-stk2-isver-telafi="1" value={telafiId} onChange={(e) => setTelafiId(e.target.value)} style={{ padding: 4 }}>
                    <option value="">{telafiler.length ? "Seçin…" : "geçerli telafi yok"}</option>
                    {telafiler.map((t) => <option key={t.telafi_islem_id} value={t.telafi_islem_id}>{t.varyant_ad || t.olcu_ad} · {stk2Sayi(t.adet)} adet · adım {t.baslangic_adim_sira}→{t.hurda_adim_sira} · hurda {t.hurda_islem_id}</option>)}
                  </select>
                </label>
              )}
              {isTuru === "tamir" && (
                <label style={{ display: "grid", gap: 2 }}>Tamir kaynağı (teslim alınmış iş)
                  <select data-stk2-isver-kaynak="1" value={kaynakIs} onChange={(e) => setKaynakIs(e.target.value)} style={{ padding: 4 }}>
                    <option value="">{kaynakAdaylari.length ? "Seçin…" : "teslim alınmış normal iş yok"}</option>
                    {kaynakAdaylari.map((a) => <option key={a.atama_id} value={a.atama_id} data-stk2-isver-kaynak-son={String(a.adim_sira === sonSira)}>{a.adim_sira}. {prosesAd(a.proses_id)} · {ustaEtiket(a.personel_id)} · teslim {stk2Sayi(a.teslim_adet)}{a.adim_sira === sonSira ? " — son adım: stoktaki mamul, tamir YOK" : ""}</option>)}
                  </select>
                </label>
              )}
              <label style={{ display: "grid", gap: 2 }}>Proses (adım)
                <select data-stk2-isver-adim="1" value={adimId} onChange={(e) => setAdimId(e.target.value)} style={{ padding: 4 }}>
                  <option value="">Seçin…</option>
                  {adimlar.map((a) => <option key={a.adim_id} value={a.adim_id} disabled={a.malzeme_hesabi === "kapali"}>{a.sira}. {prosesAd(a.proses_id)}{a.ara_proses ? " (ara)" : ""} — dağıtılabilir {stk2Sayi(a.verilebilir)}</option>)}
                </select>
              </label>
              <label style={{ display: "grid", gap: 2 }}>Usta
                <select data-stk2-isver-usta="1" value={usta} onChange={(e) => setUsta(e.target.value)} style={{ padding: 4 }}>
                  <option value="">Seçin…</option>
                  {ustalar.map((c) => <option key={c.id} value={c.id} data-stk2-isver-usta-rol={c.rol}>{ustaEtiket(c.id)}{c.rol === "fason" ? " — fason" : ""}</option>)}
                </select>
              </label>
              <label style={{ display: "grid", gap: 2 }}>İş adedi
                <input data-stk2-isver-adet="1" inputMode="decimal" value={adet} onChange={(e) => setAdet(e.target.value)} style={{ width: 90, padding: 4 }} />
              </label>
              {adim && isTuru === "normal" && <div data-stk2-isver-dagitilabilir={String(adim.verilebilir)} style={{ fontSize: 12 }}>Dağıtılabilir: <b>{stk2Sayi(adim.verilebilir)}</b> (üretim adedi {stk2Sayi(adim.uretim_adedi)} − verilen {stk2Sayi(adim.verilen)})</div>}
              {adim && isTuru === "telafi" && telafi && (telafiKapasite
                ? <div data-stk2-isver-telafi-kalan={String(telafiKapasite.kalan)} style={{ fontSize: 12 }}>Telafi kalanı bu adımda: <b>{stk2Sayi(telafiKapasite.kalan)}</b> (kapasite {stk2Sayi(telafiKapasite.kap)}{adim.sira === telafi.baslangic_adim_sira ? " = telafi adedi" : " = önceki adımda bu telafiyle sağlam teslim"} − verilen {stk2Sayi(telafiKapasite.verilen)}) · planlanan kovadan düşmez</div>
                : <div data-stk2-isver-telafi-kalan="yok" style={{ fontSize: 12, color: "var(--erp-void)" }}>Bu adım telafiden iş alamaz (adım {telafi.baslangic_adim_sira}–{telafi.hurda_adim_sira}).</div>)}
              {isTuru === "tamir" && kaynak && (kaynakSonAdim
                ? <div data-stk2-isver-tamir-ret="M2221" style={{ fontSize: 12, color: "var(--erp-void)" }}>Stoktaki mamul tamiri desteklenmiyor: kaynak iş son adımda, teslim alınanı stoğa girdi. Bu iş verilmez.</div>
                : <div data-stk2-isver-tamir-kalan={String(tamirKalan)} style={{ fontSize: 12 }}>Ara proses tamiri · üst sınır: <b>{stk2Sayi(tamirKalan)}</b> (kaynağın teslim alınan {stk2Sayi(kaynak.teslim_adet)} − verilmiş tamir) · sonraki adımlardan geçip STOĞA GİRMİŞ adet bu sınırdan sunucuda ayrıca düşülür; aşan istek M2221 ile reddedilir · tamir işi üretim adedine sayılmaz</div>)}
            </div>
          )}

          {adim && adim.malzemesiz && <div data-stk2-isver-malzemesiz={adim.malzemesiz_neden || "1"} style={{ fontSize: 12, marginBottom: 6 }}>Bu adım malzemesiz ({STK2_MALZEMESIZ_NEDEN[adim.malzemesiz_neden] || adim.malzemesiz_neden || "—"}): malzeme satırı yok, iş malzemesiz verilir.</div>}
          {adim && !adim.malzemesiz && ihtiyaclar.length > 0 && (
            <div>
              <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 6 }}>
                <thead><tr><th style={H}>Malzeme</th><th style={H}>Reçete ihtiyacı (adım)</th><th style={H}>İşe ayrılan (depo depo)</th><th style={H}>Ustaya verilen</th><th style={H}>Ustada kalan</th><th style={H}>Tüketilen / fire / iade</th></tr></thead>
                <tbody>
                  {ihtiyaclar.map((x) => {
                    const t = tahsis.filter((y) => y.ihtiyac_id === x.ihtiyac_id && sayi(y.ayrilan) !== 0);
                    return (
                      <tr key={x.ihtiyac_id} data-stk2-isver-ihtiyac={x.varyant_id}>
                        <td style={H}>{ihAd(x)}</td>
                        <td style={H} data-stk2-isver-recete="1">{stk2Sayi(x.ihtiyac)} {bAd(x)}</td>
                        <td style={H} data-stk2-isver-ayrilan="1">{stk2Sayi(x.ayrilan)}{t.length ? ` (${t.map((y) => `${y.depo_ad}: ${stk2Sayi(y.ayrilan)}`).join(", ")})` : ""}</td>
                        <td style={H} data-stk2-isver-verilen="1">{stk2Sayi(stk2Topla(String(x.tahsisten_verilen), String(x.fazla_verilen)) || "0")}{sayi(x.fazla_verilen) ? ` (ayrılandan ${stk2Sayi(x.tahsisten_verilen)} + fazla ${stk2Sayi(x.fazla_verilen)})` : ""}</td>
                        <td style={H} data-stk2-isver-ustada="1">{stk2Sayi(x.ustada)}</td>
                        <td style={H}>{stk2Sayi(x.tuketilen)} / {stk2Sayi(x.fire)} / {stk2Sayi(x.iade_edilen)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div style={{ fontWeight: 700, margin: "8px 0 4px" }}>Bu işle ustaya verilecek malzeme (ana birimde, depo depo)</div>
              {ihtiyaclar.map((x) => (
                <div key={x.ihtiyac_id} style={{ marginBottom: 8 }} data-stk2-isver-giris={x.varyant_id}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{ihAd(x)}</div>
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <thead><tr><th style={H}>Depo</th><th style={H}>Bu işe ayrılan</th><th style={H}>Depoda</th><th style={H}>Başka işlere ayrılmış</th><th style={H}>Serbest</th><th style={H}>Verilecek</th><th style={H}>Nereden</th></tr></thead>
                    <tbody>
                      {depoSatirlari(x).map((s) => (
                        <tr key={s.depo_id} data-stk2-isver-depo={`${x.varyant_id}|${s.depo_id}`}>
                          <td style={H}>{s.depo_ad}</td>
                          <td style={H}>{stk2Sayi(s.buIs)}</td>
                          <td style={H}>{stk2Sayi(s.depoda)}</td>
                          <td style={H} data-stk2-isver-baska="1">{stk2Sayi(s.baska)}</td>
                          <td style={H} data-stk2-isver-serbest="1">{stk2Sayi(s.serbest)}</td>
                          <td style={H}><input data-stk2-isver-miktar={`${x.ihtiyac_id}|${s.depo_id}`} inputMode="decimal" value={s.girilen || ""} style={{ width: 80, padding: 3 }}
                            onChange={(e) => setMiktar((m) => ({ ...m, [`${x.ihtiyac_id}|${s.depo_id}`]: e.target.value }))} /> {bAd(x)}</td>
                          <td style={{ ...H, color: s.asim ? "var(--erp-danger)" : s.fazla > 0 ? "var(--erp-warn)" : undefined }} data-stk2-isver-bolum={s.gs > 0 ? `${s.tahsisten}+${s.fazla}` : ""}>
                            {s.gs > 0 ? `ayrılandan ${stk2Sayi(s.tahsisten)}${s.fazla > 0 ? ` + FAZLA ${stk2Sayi(s.fazla)} (serbestten)` : ""}${s.asim ? " — serbest yetmiyor" : ""}` : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
              {fazlaVar && (
                <label style={{ display: "grid", gap: 2, marginBottom: 6 }}>Fazla malzemenin gerekçesi (zorunlu)
                  <textarea data-stk2-isver-gerekce="1" rows={2} value={gerekce} onChange={(e) => setGerekce(e.target.value)} style={{ padding: 4 }} />
                </label>
              )}
              <div style={{ color: "var(--erp-idle)", fontSize: 12 }}>Önce bu işe ayrılmış stoktan düşülür; fazlası yalnız AYNI deponun serbest stoğundan, gerekçeyle verilir. Başka işe ayrılmış stok kullanılmaz (yetkili devir gerekir); başka depodan kendiliğinden düşülmez. Sayılar ön bilgidir, son kararı sunucu verir.</div>
            </div>
          )}
          {adim && !adim.malzemesiz && !ihtiyaclar.length && <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Bu adımın ihtiyacı okunuyor ya da yok.</div>}

          {sorunlar.length > 0 && <ul data-stk2-isver-sorun={sorunlar.length} style={{ color: "var(--erp-danger)", fontSize: 12, margin: "6px 0", paddingLeft: 18 }}>{sorunlar.map((s, i) => <li key={i}>{s}</li>)}</ul>}
          <button type="button" data-stk2="isver-gonder" disabled={kapali || sorunlar.length > 0} style={stk2Dugme(true, kapali || sorunlar.length > 0)} onClick={gonderIs}>
            {calisiyor ? "Gönderiliyor…" : mevcutAtama ? "Ek malzemeyi ver" : "İşi ver"}
          </button>
        </div>
      )}

      {u && (
        <div style={stk2Kutu} data-stk2-isver-isler={u.uretim_id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Verilen işler ve belgeleri</div>
          {!atamalar.length && <div style={{ color: "var(--erp-idle)" }}>Henüz iş verilmedi.</div>}
          {atamalar.length > 0 && (
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr><th style={H}>Adım</th><th style={H}>Usta</th><th style={H}>Adet</th><th style={H}>Teslim / hurda / iptal</th><th style={H}>Açık</th><th style={H}>Ustada kalan malzeme</th><th style={H}>UST belgeleri</th><th style={H}></th></tr></thead>
              <tbody>
                {atamalar.map((a) => {
                  const kal = ustaBak.filter((b) => b.atama_id === a.atama_id && sayi(b.kalan) !== 0);
                  const bel = islemler.filter((e) => e.atama_id === a.atama_id);
                  return (
                    <tr key={a.atama_id} data-stk2-isver-is={a.atama_id} style={{ background: mevcutAtama === a.atama_id ? "var(--erp-info-tint)" : undefined }}>
                      <td style={H}>{a.adim_sira}. {prosesAd(a.proses_id)}{a.tur === "tamir" ? " (ara proses tamiri)" : a.telafi_islem_id ? " (telafi işi)" : ""}</td>
                      <td style={H} data-stk2-isver-is-usta="1">{ustaEtiket(a.personel_id)}{a.usta_rol === "fason" ? <span data-stk2-isver-is-fason="1" style={{ marginLeft: 4, fontSize: 11, padding: "0 4px", border: "1px solid var(--border, #ccc)", borderRadius: 4 }}>{rolEtiket(a.usta_rol)}</span> : null}</td>
                      <td style={H}>{stk2Sayi(a.adet)}</td>
                      <td style={H}>{stk2Sayi(a.teslim_adet)} / {stk2Sayi(a.hurda_adet)} / {stk2Sayi(a.iptal_adet)}</td>
                      <td style={H}>{stk2Sayi(a.acik_kalan)} · {a.durum}</td>
                      <td style={H} data-stk2-isver-is-ustada="1">{a.adim_id === etkinAdim ? (kal.length ? kal.map((b) => {
                        const x = ihtiyaclar.find((y) => y.ihtiyac_id === b.ihtiyac_id); return `${x ? ihAd(x) : b.ihtiyac_id}: ${stk2Sayi(b.kalan)}`; }).join(", ") : "yok") : "adımı seçin"}</td>
                      <td style={H}>{bel.map((e) => e.fis_no ? (
                        <button key={e.islem_id} type="button" data-stk2="isver-hareket" data-stk2-isver-belge={e.fis_no} style={stk2Dugme(acikBelge === e.fis_id, false)}
                          onClick={() => { if (acikBelge === e.fis_id) { setAcikBelge(""); setBelgeDetay(null); } else { setAcikBelge(e.fis_id); belgeAc(e.fis_id); } }}>
                          {e.fis_no}{e.iptal ? " (geri alındı)" : ""}</button>
                      ) : <span key={e.islem_id} data-stk2-isver-belgesiz={e.islem_id}>fişsiz iş ({e.islem_id}) </span>)}</td>
                      <td style={H}>{a.durum === "verildi" && yetkili && (
                        <button type="button" data-stk2="isver-ek-malzeme" style={stk2Dugme(mevcutAtama === a.atama_id, false)} onClick={() => setMevcutAtama(mevcutAtama === a.atama_id ? "" : a.atama_id)}>Ek malzeme</button>
                      )}{a.durum === "verildi" && yetkili && sayi(a.acik_kalan) > 0 && (
                        <button type="button" data-stk2="isver-iptal-ac" style={{ ...stk2Dugme(!!(iptalIs && iptalIs.atama_id === a.atama_id), false), marginLeft: 4 }} onClick={() => iptalAc(a)}>Kalanın tamamını iptal et</button>
                      )}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {iptalIs && iptalAtama && (
            <div data-stk2-isver-iptal={iptalIs.atama_id} style={{ marginTop: 8, padding: 8, border: "1px solid var(--erp-wait)", borderRadius: "var(--erp-r-md)" }}>
              <div style={{ fontWeight: 700 }}>Açık kalanın TAMAMINI iptal et — {ustaEtiket(iptalAtama.personel_id)} · {iptalAtama.adim_sira}. {prosesAd(iptalAtama.proses_id)}</div>
              <div style={{ fontSize: 12, margin: "4px 0" }} data-stk2-isver-iptal-kalan={String(iptalIs.kalan)}>
                İş {stk2Sayi(iptalAtama.adet)} adet · teslim {stk2Sayi(iptalAtama.teslim_adet)} · hurda {stk2Sayi(iptalAtama.hurda_adet)} · önceki iptal {stk2Sayi(iptalAtama.iptal_adet)} →
                <b> iptal edilecek kalan {stk2Sayi(iptalIs.kalan)}</b> — kısmi iptal yok: açık kalanın tamamı iptal edilir, teslim alınan ve hurda değişmez
                (sunucu bu sayıyı güncel kalanla karşılaştırır; arada teslim olduysa reddeder).
              </div>
              <div style={{ fontSize: 12, marginBottom: 4 }} data-stk2-isver-iptal-malzeme="1">Ustadaki malzeme ustada KALIR — iptal depoya iade yazmaz; dönüş ayrı İade işlemiyle yapılır.</div>
              <label style={{ display: "grid", gap: 2, marginBottom: 4 }}>İptal gerekçesi (zorunlu)
                <textarea data-stk2-isver-iptal-gerekce="1" rows={2} value={iptalGerekce} onChange={(e) => setIptalGerekce(e.target.value)} style={{ padding: 4 }} />
              </label>
              {iptalSorun && <div data-stk2-isver-iptal-sorun="1" style={{ color: "var(--erp-danger)", fontSize: 12 }}>{iptalSorun}</div>}
              <button type="button" data-stk2="isver-iptal-gonder" disabled={!!iptalSorun || calisiyor || !yazilabilir} style={stk2Dugme(true, !!iptalSorun || calisiyor || !yazilabilir)} onClick={gonderIptal}>
                {calisiyor ? "Gönderiliyor…" : `Açık kalanın tamamını (${stk2Sayi(iptalIs.kalan)} adet) iptal et`}</button>{" "}
              <button type="button" data-stk2="isver-iptal-kapat" style={stk2Dugme(false, false)} onClick={() => { setIptalIs(null); setIptalGerekce(""); }}>Vazgeç</button>
            </div>
          )}
          {belgeDetay && acikBelge === belgeDetay.fis_id && (
            <div data-stk2-isver-belge-detay={belgeDetay.fis_id} style={{ marginTop: 8, fontSize: 12 }}>
              {belgeDetay.hata && <div style={{ color: "var(--erp-danger)" }}>Belge okunamadı: {belgeDetay.hata}</div>}
              {!belgeDetay.hata && (
                <div>
                  <div style={{ fontWeight: 700 }}>Depodan çıkış (stok hareketleri)</div>
                  <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 6 }}>
                    <tbody>{belgeDetay.depo.map((h, i) => (
                      <tr key={i} data-stk2-isver-hareket="depo">
                        <td style={H}>{h.satir_no}</td><td style={H}>{h.urun_ad} / {h.renk_ad || "Renksiz"}{h.olcu_ad ? ` / ${h.olcu_ad}` : ""}</td>
                        <td style={H}>{h.depo_ad}</td><td style={H} data-stk2-isver-hareket-miktar={String(h.miktar)}>{stk2Sayi(h.miktar)} {h.ana_birim_ad || ""}</td><td style={H}>{h.iptal ? "geri alındı" : ""}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  <div style={{ fontWeight: 700 }}>Usta defteri (ustaya giriş)</div>
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <tbody>{belgeDetay.usta.map((h, i) => (
                      <tr key={i} data-stk2-isver-hareket={h.satir_turu}>
                        <td style={H}>{h.satir_no}</td><td style={H}>{ustaEtiket((atamalar.find((a) => a.atama_id === h.atama_id) || {}).personel_id)}</td>
                        <td style={H}>{urunAd(h.urun_id)}</td><td style={H}>{STK2_ISVER_SATIR_TUR[h.satir_turu] || h.satir_turu}{h.kaynak_depo_id ? ` · ${depoAd(h.kaynak_depo_id)}` : ""}</td>
                        <td style={H}>{stk2Sayi(h.miktar)}</td><td style={H} data-stk2-isver-hareket-gerekce={h.fazla_gerekce || ""}>{h.fazla_gerekce ? `gerekçe: ${h.fazla_gerekce}` : ""}{h.iptal ? " · geri alındı" : ""}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
