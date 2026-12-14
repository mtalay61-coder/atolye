// ═══════════════ 159 (malzeme) — A3-E5: MALZEME HESABI + İŞİ VER'İ GERİ AL (YALNIZ YEREL DAL) ═══════════════
// Kullanıcı (A3 14. tur): "yalnız A3-E5'i tamamla: bağımsız iade, aktarım, malzeme hesabını kapatma ve yetkili eksikle kapatma. İşi Ver'i
// geri alma ekranını da zorunlu kapsamda tamamla. Üretim kapanışıyla malzeme hesabı kapanışı ayrı görünsün."
//
// Bölümler (hepsi seçili üretimde; yazma yolları sunucu işlevleri, her biri TEK veritabanı işlemi — biri reddedilirse hiçbir şey yazılmaz):
//   * Durum      — ÜRETİM DURUMU (sürüyor / tamamlandı / eksikle kapandı / iptal; stk2_uretim_v.uretim_durumu) ile MALZEME HESABI
//                  (açık / kapalı; üretim, adım ve iş düzeyinde ayrı) AYRI satırlarda. Eksikle kapanış malzeme hesabını KAPATMAZ (220 §8:
//                  iki ayrı durum); ekran bunu açıkça yazar. Ustada kalan (iş × malzeme) ve sabit reçete önerisi ↔ fiilî tüketim geçmişi
//                  (stk2_uretim_tuketim_v; öneri / fiilî / fark / gerekçe) salt okunur gösterilir.
//   * İade al    — `stk2_iade_al`: ustadaki malzemenin FİZİKSEL dönüşü, tek İAD fişi. Her satırda "fiziksel olarak geri geldi" kutusu
//                  AÇIKÇA işaretlenir (varsayılan yok; sunucu M2212), depo ve hedef (aynı ihtiyaca yeniden ayrılır / serbest) açık seçim.
//   * Aktar      — `stk2_aktar`: ustadaki malzeme başka bir işe (aynı ya da başka üretim), tek AKT fişi. Hedef iş KİMLİKLE seçilir; hedef
//                  ihtiyaç hedef işin adımında AYNI VARYANT (kimlik) olanlardan: tek aday kendiliğinden, birden çoksa kullanıcı seçer, yoksa
//                  satır gönderilemez. Ad eşleşmesine dayanılmaz.
//   * Kapat      — `stk2_malzeme_kapat`: iş / adım / üretim düzeyinde malzeme hesabını kapatır. Kapsamdaki her ustada kalan satır için
//                  fire ve/veya iade (serbest; fiziksel geldi açık onayı) toplamı KALANA EŞİT olmalı (sunucu: ustada kalan varsa M2242);
//                  adım / üretim düzeyinde kalan ayırma «ayırmayı çöz» ile (ayrıca stok · ayirma), yolda bağı bu ekranda çözülmez (M2243).
//                  Eksikle kapanmış üretimde fire açıklama ister (M2264).
//   * Eksikle kapat — `stk2_uretim_eksikle_kapat`: ayrı yetki `uretim.eksikle_kapat`; gerekçe zorunlu; ekran GÖRDÜĞÜ sağlam / hurda /
//                  üretilmeyen sayılarını gönderir, sunucu aynı kilit altında yeniden hesaplar, farklıysa (bayat) M2263. Açık iş varken
//                  kapatılmaz (M2261). Malzeme hesabı AÇIK kalır.
//   * Geri al    — `stk2_uretim_geri_al`: İşi Ver (zorunlu kapsam) ve bu ekranın işlemleri (iade al, aktar, kapat, eksikle kapat). Engeller
//                  ÖNCEDEN `stk2_uretim_geri_v`'den (çağıranın haklarıyla; geri alma işleviyle aynı hesap) kod + belge + açıklamayla
//                  listelenir; engel varken düğme kapalı. Görünüm bayat olabilir — sunucu düğmede yine aynı hesapla denetler.
//                  Yetki (226 madde 21): stok · silme + işlemin kendi anahtarı (İşi Ver / iade / aktar / kapat: malzeme_ver; eksikle kapat:
//                  eksikle_kapat). A3 15. tur (kullanıcı: "Başlatma, Teslim Al ve iş verme iptali için bağlı belgeleri birlikte ele alan
//                  geri alma ekranlarını tamamla … telafi açma/verme ve hurda akıbet hareketi ekranlarını, ilgili geri alma yollarıyla
//                  tamamla") — artık ÜRETİMİN BÜTÜN İŞLEM TÜRLERİ burada: başlatma (uretim_baslat; ayırma fişi bağlıysa ayrıca
//                  stok · ayirma), Teslim Al (teslim_al), iş verme iptali (malzeme_ver), telafi (hurda_telafi), hurda akıbet hareketi
//                  (teslim_al). Her işlemin BAĞLI BELGELERİ (stk2_uretim_islem_fis_v: TÜK / İAD / MAM / AYR / KAP …) birlikte listelenir ve
//                  birlikte geri alınır; işlemler en yeniden eskiye sıralanır (bağımlılık: sonraki işlem önce geri alınır — engel sunucudan).
//   * Hurda / telafi (A3 15. tur) — hurda kayıtları (stk2_hurda_v: adet, gerekçe, güncel akıbet durumu / konumu, telafi edilen / kalan),
//                  akıbet geçmişi (stk2_hurda_hareket_v), AKIBET HAREKETİ (`stk2_hurda_akibet`, yetki teslim_al: ekranın gördüğü SON
//                  hareketin kimliği gider — arada başka hareket yazıldıysa sunucu bayat ret M2229), TELAFİ AÇ (`stk2_uretim_telafi`, ayrı
//                  yetki hurda_telafi: hurda + beden (kimlik) + tek başlangıç adımı + adet ≤ bedenin telafi edilmemişi + gerekçe) ve telafi
//                  listesi (verilen / tamamlanan). Telafi İŞİ İşi Ver'de «Telafi işi» türüyle verilir. Geri alma «İşlem geri al»da.
//   * M2243 (A3 15. tur): kapanışı durduran YOLDA bağı bu ekranda çözülmez; her ihtiyaç için «İhtiyaçlar'da aç» o ihtiyacın yolda bağları
//                  paneline götürür (YOL çözme / bayat kalem YCZ orada).
// YANIT KAYBI: modülün ortak `gonder`i (istek kimliği + gövde ÖNCE tarayıcıya yazılır); belirsiz sonuçta üstte "Durumu doğrula / Aynı
// işlemi yeniden gönder" (aynı kimlik — ikinci fiş açılmaz). Belirsiz çözülene kadar yeni işlem yapılamaz (yazilabilir = false).
// İKİ CİHAZ: ekrandaki kalanlar ön bilgidir; sunucu kilit altında yeniden ölçer (ustada yetmeyen M2220, kapalı hesap M2240 / M2244, bayat
// eksikle kapanış M2263); ret sonrası ekran yenilenir, girilenler korunur.
// GİZLİLİK: ücret / tutar / maliyet okunmaz ve gösterilmez; usta yalnız adıyla (cari ünvanı); oturum e-postası, kullanıcı kimliği
// (olusturan) okunmaz.

const STK2_URETIM_DURUM_AD = { suruyor: "Sürüyor", tamamlandi: "Tamamlandı", eksikle_kapandi: "Eksikle kapandı", iptal: "İptal" };
const STK2_ISLEM_TUR_AD = { baslat: "Üretime başlat", is_ver: "İşi Ver", teslim_al: "Teslim Al", iade_al: "İade al", aktar: "Aktar",
  kapat: "Malzeme hesabı kapat", is_iptal: "İş verme iptali", eksikle_kapat: "Eksikle kapat", telafi: "Hurda telafisi", hurda_akibet: "Hurda akıbeti" };
// Bu ekranda geri alınabilen işlem türleri ve işlemin kendi yetki anahtarı (sunucu stk2_uretim_geri_al ile aynı eşleme).
const STK2_GERI_TUR_YETKI = { baslat: "uretim_baslat", is_ver: "malzeme_ver", teslim_al: "teslim_al", iade_al: "malzeme_ver", aktar: "malzeme_ver", kapat: "malzeme_ver",
  is_iptal: "malzeme_ver", eksikle_kapat: "eksikle_kapat", telafi: "hurda_telafi", hurda_akibet: "teslim_al" };

function Stk2MalzemeHesabi({ depolar, tanimlar, nedenler, yetkiMalzeme, yetkiAyirma, yetkiEksikle, yetkiSilme, yetkiBaslat, yetkiTeslim, yetkiTelafi, ihtiyacAc, hkzDuzeltmeAc,
  yazilabilir, formSifir, gonder, setIleti, yenile, setYenile }) {
  const [liste, setListe] = useState(null);
  const [cariAd, setCariAd] = useState({});
  const [secili, setSecili] = useState("");
  const [bolum, setBolum] = useState("durum");
  const [veri, setVeri] = useState(null);           // seçili üretimin okumaları
  const [calisiyor, setCalisiyor] = useState(false);
  // A4-4E: Teslim geri alması M2437 ile reddedilen (kesin hakedişe bağlı) teslimin işlem kimliği → düzeltme / talep bağlantısı (236 §3 T1).
  const [kesinPayli, setKesinPayli] = useState(null);
  // Formlar
  const [iadeIs, setIadeIs] = useState("");
  const [iade, setIade] = useState({});             // ihtiyac_id → {m, depo, hedef, geldi}
  const [aktKaynak, setAktKaynak] = useState("");
  const [aktHedefUretim, setAktHedefUretim] = useState("");
  const [aktHedef, setAktHedef] = useState("");
  const [aktHedefVeri, setAktHedefVeri] = useState(null); // {atamalar, ihtiyaclar}
  const [akt, setAkt] = useState({});               // ihtiyac_id → {m, hedefIh}
  const [kDuzey, setKDuzey] = useState("atama");
  const [kId, setKId] = useState("");
  const [kSatir, setKSatir] = useState({});         // atama|ihtiyac → {fire, neden, fireAcik, iade, depo, geldi}
  const fireNedenler = useStk2FireNedenler(yenile);  // A3 15. tur: fire nedeni kimlikle (Tanımlar FIRE türü; 159-stk2-teslim)
  const [kCoz, setKCoz] = useState(false);
  const [eGerekce, setEGerekce] = useState("");
  const [geriNeden, setGeriNeden] = useState({});   // islem_id → neden_id
  const [aciklama, setAciklama] = useState("");
  // Hurda / telafi (A3 15. tur)
  const [hSec, setHSec] = useState("");             // seçili hurda işlem kimliği
  const [akb, setAkb] = useState({ durum: "", konum: "", aciklama: "" });
  const [tlf, setTlf] = useState({ olcu: "", adim: "", adet: "", gerekce: "" });

  const tumProsesler = [...(((tanimlar && tanimlar.prosesler) || [])), ...(((tanimlar && tanimlar.araProsesler) || []))];
  const prosesAd = (id) => (tumProsesler.find((p) => p && p.id === id) || {}).ad || id;
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;
  const ustaEtiket = (id) => {
    const ad = cariAd[id];
    if (!ad) return id ? `kayıt ${id}` : "—";
    return Object.keys(cariAd).filter((k) => cariAd[k] === ad).length > 1 ? `${ad} (kayıt ${id})` : ad;
  };
  const nrm = (v) => String(v == null ? "" : v).trim().replace(",", ".");
  const ters = (x) => { const s = nrm(x); return s.startsWith("-") ? s.slice(1) : `-${s}`; };
  const fark = (a, b) => stk2Topla(nrm(a || "0"), ters(b || "0"));
  const pozitif = (x) => { const s = nrm(x); return /^\d+(\.\d+)?$/.test(s) && !/^0+(\.0+)?$/.test(s); };
  const sifirMi = (x) => /^-?0*(\.0*)?$/.test(nrm(x)) || nrm(x) === "";
  const topla = (...l) => l.reduce((t, x) => stk2Topla(t, pozitif(x) ? nrm(x) : "0") || "0", "0");

  // ── Üretim listesi ──
  const oku = useCallback(async () => {
    try {
      const [v, ad] = await Promise.all([
        stk2Oku("stk2_uretim_v?select=uretim_id,uretim_durumu,malzeme_hesabi,tamamlanma,eksikle_kapanma,planlanan,saglam,hurda,telafi_bekleyen,son_adim_acik,eksik,uretilmeyen,olusturma&order=olusturma.desc"),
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
  const uretimEtiket = (x) => (x ? `${x.siparis_no || x.uretim_id} · ${x.renk || "renk yok"} · ${x.adet} adet` : "");

  // ── Seçili üretimin okumaları ──
  const uretimOku = useCallback(async (id) => {
    if (!id) { setVeri(null); return; }
    try {
      const q = stk2Q(id);
      const [adimlar, atamalar, usta, ihtiyaclar, islemler, geri, tuketim, kapanis, islemFis, hurdalar, hareketler, hBeden, telafiler, durumlar] = await Promise.all([
        stk2Oku(`stk2_uretim_adim_v?uretim_id=eq.${q}&select=adim_id,sira,proses_id,malzeme_hesabi,acik_kalan,tamamlanma&order=sira`),
        stk2Oku(`stk2_atama_v?uretim_id=eq.${q}&select=atama_id,adim_id,adim_sira,proses_id,personel_id,tur,adet,teslim_adet,iptal_adet,hurda_adet,acik_kalan,durum,malzeme_hesabi,olusturma&order=olusturma`),
        stk2Oku(`stk2_usta_v?uretim_id=eq.${q}&select=atama_id,adim_id,ihtiyac_id,varyant_id,alinan,fazla_alinan,aktarim_giris,tuketim,fire,iade,aktarim_cikis,kalan,malzeme_hesabi`),
        stk2Oku(`stk2_uretim_ihtiyac_v?uretim_id=eq.${q}&select=ihtiyac_id,adim_id,adim_sira,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,ihtiyac,ayrilan,yolda,ustada,iptal&order=adim_sira,ihtiyac_id`),
        stk2Oku(`stk2_uretim_islem_v?uretim_id=eq.${q}&select=islem_id,tur,atama_id,fis_id,fis_no,fis_tur,fis_sayisi,adet,olusturma,iptal&order=olusturma`),
        stk2Oku(`stk2_uretim_geri_v?uretim_id=eq.${q}&select=islem_id,geri_alinabilir,engeller`),
        stk2Oku(`stk2_uretim_tuketim_v?uretim_id=eq.${q}&select=islem_id,atama_id,ihtiyac_id,urun_ad,renk_ad,olcu_ad,oneri,tuketim,fire,fark,gerekce,gecerli,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_kapanis?uretim_id=eq.${q}&select=islem_id,planlanan,saglam,hurda,telafi_bekleyen,uretilmeyen,gerekce,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_islem_fis_v?uretim_id=eq.${q}&select=islem_id,sira,fis_id,fis_no,fis_tur,fis_iptal&order=islem_id,sira`),
        stk2Oku(`stk2_hurda_v?uretim_id=eq.${q}&select=hurda_islem_id,atama_id,adim_id,adim_sira,adet,gerekce,olusturma,gecerli,son_hareket_id,durum_id,durum_ad,konum_ad,son_aciklama,hareket_sayisi,telafi_edilen,telafi_kalan&order=olusturma`),
        stk2Oku(`stk2_hurda_hareket_v?uretim_id=eq.${q}&select=hareket_id,hurda_islem_id,islem_id,islem_tur,onceki_hareket_id,durum_ad,konum_ad,aciklama,olusturma,gecerli&order=olusturma`),
        stk2Oku(`stk2_hurda_beden_v?uretim_id=eq.${q}&gecerli=is.true&select=hurda_islem_id,olcu_id,olcu_ad,varyant_ad,adet,telafi_edilen`),
        stk2Oku(`stk2_uretim_telafi_v?uretim_id=eq.${q}&select=telafi_islem_id,hurda_islem_id,baslangic_adim_sira,hurda_adim_sira,olcu_ad,varyant_ad,adet,gerekce,olusturma,gecerli,verilen,tamamlanan,telafide_hurda&order=olusturma`),
        stk2Oku("stk2_hurda_durum?aktif=is.true&select=id,ad,konum_gerekli&order=sira"),
      ]);
      setVeri({ uretim_id: id, adimlar, atamalar, usta, ihtiyaclar, islemler, geri, tuketim, kapanis, islemFis, hurdalar, hareketler, hBeden, telafiler, durumlar });
    } catch (x) { setVeri(null); setIleti({ tur: "ret", metin: `Üretimin malzeme hesabı okunamadı: ${String(x.message || x).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { uretimOku(secili); }, [secili, yenile]); // eslint-disable-line

  const formlariSifirla = () => {
    setIadeIs(""); setIade({}); setAktKaynak(""); setAktHedefUretim(""); setAktHedef(""); setAktHedefVeri(null); setAkt({});
    setKDuzey("atama"); setKId(""); setKSatir({}); setKCoz(false); setEGerekce(""); setGeriNeden({}); setAciklama("");
    setHSec(""); setAkb({ durum: "", konum: "", aciklama: "" }); setTlf({ olcu: "", adim: "", adet: "", gerekce: "" });
  };
  useEffect(() => { formlariSifirla(); }, [secili]);
  useEffect(() => { if (formSifir) formlariSifirla(); }, [formSifir]);

  const V = veri && veri.uretim_id === secili ? veri : null;
  const ihBul = (id) => (V ? V.ihtiyaclar.find((x) => x.ihtiyac_id === id) : null) || {};
  const ihAd = (id) => { const i = ihBul(id); return i.urun_ad ? `${i.urun_ad} / ${i.renk_ad || "renksiz"} / ${i.olcu_ad || "ölçüsüz"}` : `ihtiyaç ${id}`; };
  const atamaBul = (id) => (V ? V.atamalar.find((x) => x.atama_id === id) : null);
  const atamaEtiket = (a) => (a ? `${a.adim_sira}. ${prosesAd(a.proses_id)} · ${ustaEtiket(a.personel_id)} · ${a.tur === "tamir" ? "tamir · " : ""}iş ${a.adet}` : "—");
  const ustadaKalan = (aid) => (V ? V.usta.filter((x) => x.atama_id === aid && !sifirMi(x.kalan)) : []);
  const durumAd = u ? STK2_URETIM_DURUM_AD[u.uretim_durumu] || u.uretim_durumu : "";
  const uretimAcik = !!(u && u.uretim_durumu !== "iptal");
  const kilit = calisiyor || !yazilabilir;

  const gonderIslem = async (tur, p, etiket, basari) => {
    setCalisiyor(true);
    try {
      const s = await gonder({ tur, istek: p.istek, govde: JSON.stringify({ p }), etiket, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `${basari}${r.no ? ` · belge ${r.no}` : ""}${r.islem_id ? ` · işlem ${r.islem_id}` : ""}.` });
        formlariSifirla();
      }
      // Kesin ret de, başarı da: sayılar sunucudan yeniden okunur (ret sonrası girilenler korunur — yalnız başarıda form sıfırlanır).
      if (s.ok || !s.belirsiz) setYenile((n) => n + 1);
      return s;
    } finally { setCalisiyor(false); }
  };

  // ══════════ İADE AL ══════════
  const iadeAtama = atamaBul(iadeIs);
  const iadeSatirlar = iadeAtama ? ustadaKalan(iadeIs).map((b) => {
    const o = iade[b.ihtiyac_id] || {};
    const m = nrm(o.m || "");
    return { b, o, m, kalacak: m && pozitif(m) ? fark(b.kalan, m) : String(b.kalan) };
  }) : [];
  const iadeSorun = [];
  if (!yetkiMalzeme) iadeSorun.push("İade al yetkisi yok (üretim · malzeme_ver)");
  if (!iadeAtama) iadeSorun.push("iş seçilmedi");
  else {
    if (iadeAtama.malzeme_hesabi === "kapali") iadeSorun.push("işin malzeme hesabı kapalı — önce kapanışı geri alın");
    const dolu = iadeSatirlar.filter((s) => s.m);
    if (!dolu.length) iadeSorun.push("en az bir iade miktarı girilmeli");
    dolu.forEach((s) => {
      const ad = ihAd(s.b.ihtiyac_id);
      if (!pozitif(s.m)) iadeSorun.push(`${ad}: iade > 0 olmalı`);
      else if (String(s.kalacak).startsWith("-")) iadeSorun.push(`${ad}: ustada ${stk2Sayi(s.b.kalan)} var, iade ${stk2Sayi(s.m)} — fazla`);
      if (!s.o.geldi) iadeSorun.push(`${ad}: «fiziksel olarak geri geldi» açıkça işaretlenmeli (gelmediyse iade yazılmaz)`);
      if (!s.o.depo) iadeSorun.push(`${ad}: iade deposu seçilmeli`);
      if (!s.o.hedef) iadeSorun.push(`${ad}: iadenin hedefi seçilmeli (aynı ihtiyaca yeniden ayrılır / serbest stok)`);
      if (s.o.hedef === "ihtiyac" && ihBul(s.b.ihtiyac_id).iptal) iadeSorun.push(`${ad}: ihtiyaç iptal — hedef serbest olmalı`);
    });
  }
  const iadeGonder = async () => {
    if (kilit || iadeSorun.length) return;
    const p = { istek: uid("stk2i"), atama_id: iadeIs,
      satirlar: iadeSatirlar.filter((s) => s.m).map((s) => ({ ihtiyac_id: s.b.ihtiyac_id, girilen_miktar: s.m, depo_id: s.o.depo, hedef: s.o.hedef, geldi: true })) };
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    await gonderIslem("iade_al", p, `${uretimEtiket(u)} · ${atamaEtiket(iadeAtama)}`, `İade alındı: ${atamaEtiket(iadeAtama)}`);
  };

  // ══════════ AKTAR ══════════
  const aktKaynakA = atamaBul(aktKaynak);
  const hedefUretim = aktHedefUretim || secili;
  useEffect(() => {
    let iptal = false;
    setAktHedefVeri(null);
    if (!hedefUretim || !aktKaynak) return undefined;
    (async () => {
      try {
        const q = stk2Q(hedefUretim);
        const [at, ih] = await Promise.all([
          stk2Oku(`stk2_atama_v?uretim_id=eq.${q}&select=atama_id,adim_id,adim_sira,proses_id,personel_id,tur,adet,durum,malzeme_hesabi,olusturma&order=olusturma`),
          stk2Oku(`stk2_uretim_ihtiyac_v?uretim_id=eq.${q}&select=ihtiyac_id,adim_id,varyant_id,urun_ad,renk_ad,olcu_ad,iptal&order=ihtiyac_id`),
        ]);
        if (!iptal) setAktHedefVeri({ uretim_id: hedefUretim, atamalar: at, ihtiyaclar: ih });
      } catch (e) { if (!iptal) setAktHedefVeri({ uretim_id: hedefUretim, hata: String(e.message || e).slice(0, 160), atamalar: [], ihtiyaclar: [] }); }
    })();
    return () => { iptal = true; };
  }, [hedefUretim, aktKaynak, yenile]);
  const hedefAtamalar = aktHedefVeri ? aktHedefVeri.atamalar.filter((a) => a.atama_id !== aktKaynak && a.durum !== "iptal" && a.malzeme_hesabi === "acik") : [];
  const aktHedefA = hedefAtamalar.find((a) => a.atama_id === aktHedef) || null;
  // Hedef ihtiyaç adayları: hedef işin adımında, iptal olmayan, AYNI VARYANT KİMLİĞİ.
  const hedefAdaylar = (varyantId) => (aktHedefA && aktHedefVeri ? aktHedefVeri.ihtiyaclar.filter((i) => i.adim_id === aktHedefA.adim_id && !i.iptal && i.varyant_id === varyantId) : []);
  const aktSatirlar = aktKaynakA ? ustadaKalan(aktKaynak).map((b) => {
    const o = akt[b.ihtiyac_id] || {};
    const ad = hedefAdaylar(b.varyant_id);
    const hedefIh = o.hedefIh || (ad.length === 1 ? ad[0].ihtiyac_id : "");
    return { b, m: nrm(o.m || ""), adaylar: ad, hedefIh };
  }) : [];
  const aktSorun = [];
  if (!yetkiMalzeme) aktSorun.push("Aktar yetkisi yok (üretim · malzeme_ver)");
  if (!aktKaynakA) aktSorun.push("kaynak iş seçilmedi");
  else if (aktKaynakA.malzeme_hesabi === "kapali") aktSorun.push("kaynak işin malzeme hesabı kapalı");
  if (aktKaynakA && !aktHedefA) aktSorun.push("hedef iş seçilmedi");
  if (aktKaynakA && aktHedefA) {
    const dolu = aktSatirlar.filter((s) => s.m);
    if (!dolu.length) aktSorun.push("en az bir aktarım miktarı girilmeli");
    dolu.forEach((s) => {
      const ad = ihAd(s.b.ihtiyac_id);
      if (!pozitif(s.m)) aktSorun.push(`${ad}: miktar > 0 olmalı`);
      else if (String(fark(s.b.kalan, s.m)).startsWith("-")) aktSorun.push(`${ad}: ustada ${stk2Sayi(s.b.kalan)} var, aktarım ${stk2Sayi(s.m)} — fazla`);
      if (!s.adaylar.length) aktSorun.push(`${ad}: hedef işin adımında aynı varyantta ihtiyaç yok — aktarılamaz`);
      else if (!s.hedefIh) aktSorun.push(`${ad}: hedef ihtiyaç kimlikle seçilmeli (${s.adaylar.length} aday)`);
    });
  }
  const aktGonder = async () => {
    if (kilit || aktSorun.length) return;
    const p = { istek: uid("stk2a"), kaynak_atama_id: aktKaynak, hedef_atama_id: aktHedef,
      satirlar: aktSatirlar.filter((s) => s.m).map((s) => ({ ihtiyac_id: s.b.ihtiyac_id, hedef_ihtiyac_id: s.hedefIh, girilen_miktar: s.m })) };
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    const hEt = `${aktHedefA.adim_sira}. ${prosesAd(aktHedefA.proses_id)} · ${ustaEtiket(aktHedefA.personel_id)}`;
    await gonderIslem("aktar", p, `${atamaEtiket(aktKaynakA)} → ${hEt}`, `Aktarıldı: ${atamaEtiket(aktKaynakA)} → ${hEt}`);
  };

  // ══════════ MALZEME HESABINI KAPAT ══════════
  const kAtamalar = !V || !kId ? [] : V.atamalar.filter((a) => a.durum !== "iptal" && a.malzeme_hesabi === "acik"
    && ((kDuzey === "atama" && a.atama_id === kId) || (kDuzey === "adim" && a.adim_id === kId) || kDuzey === "uretim"));
  const kAdimlar = !V || !kId || kDuzey === "atama" ? [] : V.adimlar.filter((d) => d.malzeme_hesabi === "acik" && (kDuzey === "uretim" || d.adim_id === kId));
  const kIhtiyaclar = V ? V.ihtiyaclar.filter((i) => kAdimlar.some((d) => d.adim_id === i.adim_id)) : [];
  const kAyrilan = kIhtiyaclar.filter((i) => !sifirMi(i.ayrilan));
  const kYolda = kIhtiyaclar.filter((i) => !sifirMi(i.yolda));
  const kSatirlar = kAtamalar.flatMap((a) => ustadaKalan(a.atama_id).map((b) => {
    const k = `${a.atama_id}|${b.ihtiyac_id}`;
    const o = kSatir[k] || {};
    const fr = nrm(o.fire || ""), ia = nrm(o.iade || "");
    return { k, a, b, o, fr, ia, kapanan: topla(fr, ia) };
  }));
  const kHedefKapali = !!(kId && V && ((kDuzey === "atama" && (atamaBul(kId) || {}).malzeme_hesabi === "kapali")
    || (kDuzey === "adim" && (V.adimlar.find((d) => d.adim_id === kId) || {}).malzeme_hesabi === "kapali")
    || (kDuzey === "uretim" && u && u.malzeme_hesabi === "kapali")));
  const eksikleKapandi = !!(u && u.uretim_durumu === "eksikle_kapandi");
  const kSorun = [];
  if (!yetkiMalzeme) kSorun.push("Malzeme hesabı kapatma yetkisi yok (üretim · malzeme_ver)");
  if (!kId) kSorun.push("kapatılacak iş / adım / üretim seçilmedi");
  else if (kHedefKapali) kSorun.push("seçilen düzeyin malzeme hesabı zaten kapalı");
  else {
    kSatirlar.forEach((s) => {
      const ad = `${atamaEtiket(s.a)} · ${ihAd(s.b.ihtiyac_id)}`;
      if (s.fr && !pozitif(s.fr)) kSorun.push(`${ad}: fire > 0 olmalı`);
      if (s.fr && pozitif(s.fr) && !(s.o.neden && (fireNedenler || []).some((n) => n.id === s.o.neden))) kSorun.push(stk2FireNedenSorunu(ad, fireNedenler));
      if (s.ia && !pozitif(s.ia)) kSorun.push(`${ad}: iade > 0 olmalı`);
      if (!stk2EsitSayi(s.kapanan, s.b.kalan)) kSorun.push(`${ad}: ustada ${stk2Sayi(s.b.kalan)} kalan — fire + iade (${stk2Sayi(s.kapanan)}) kalana eşit olmalı (aktarılacaksa önce Aktar)`);
      if (s.ia && pozitif(s.ia)) {
        if (!s.o.geldi) kSorun.push(`${ad}: iade için «fiziksel olarak geri geldi» açıkça işaretlenmeli`);
        if (!s.o.depo) kSorun.push(`${ad}: iade deposu seçilmeli`);
      }
    });
    if (kAyrilan.length && !kCoz) kSorun.push(`ayrılmış malzeme var (${kAyrilan.map((i) => `${ihAd(i.ihtiyac_id)} ${stk2Sayi(i.ayrilan)}`).join("; ")}) — «ayırmayı çöz» seçilmeli`);
    if (kCoz && !yetkiAyirma) kSorun.push("ayırmayı çözmek için stok · ayirma yetkisi gerekir");
    if (kYolda.length) kSorun.push(`yolda bağı var (${kYolda.map((i) => `${ihAd(i.ihtiyac_id)} ${stk2Sayi(i.yolda)}`).join("; ")}) — bu ekranda çözülmez: aşağıdaki «İhtiyaçlar'da aç» ile o ihtiyacın yolda bağlarını çözün (YOL)`);
    if (eksikleKapandi && kSatirlar.some((s) => s.fr && pozitif(s.fr)) && !aciklama.trim()) kSorun.push("üretim eksikle kapandı: fire ile kapanış açıklama (gerekçe) ister");
  }
  const kGonder = async () => {
    if (kilit || kSorun.length) return;
    const p = { istek: uid("stk2k"), duzey: kDuzey, id: kId };
    const st = [];
    kSatirlar.forEach((s) => {
      if (s.fr && pozitif(s.fr)) st.push({ atama_id: s.a.atama_id, ihtiyac_id: s.b.ihtiyac_id, tur: "fire", girilen_miktar: s.fr, neden_id: s.o.neden,
        ...((s.o.fireAcik || "").trim() ? { aciklama: s.o.fireAcik.trim() } : {}) });
      if (s.ia && pozitif(s.ia)) st.push({ atama_id: s.a.atama_id, ihtiyac_id: s.b.ihtiyac_id, tur: "iade", girilen_miktar: s.ia, depo_id: s.o.depo, hedef: "serbest", geldi: true });
    });
    if (st.length) p.satirlar = st;
    if (kCoz) p.coz = true;
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    const et = kDuzey === "atama" ? `iş ${atamaEtiket(atamaBul(kId))}` : kDuzey === "adim" ? `adım ${(V.adimlar.find((d) => d.adim_id === kId) || {}).sira}` : "üretim";
    await gonderIslem("malzeme_kapat", p, `${uretimEtiket(u)} · ${et}`, `Malzeme hesabı kapandı (${et})`);
  };

  // ══════════ EKSİKLE KAPAT ══════════
  const acikIsler = V ? V.atamalar.filter((a) => a.durum !== "iptal" && Number(a.acik_kalan) > 0) : [];
  const eSorun = [];
  if (!yetkiEksikle) eSorun.push("Eksikle kapatma yetkisi yok (üretim · eksikle_kapat)");
  if (u) {
    if (u.uretim_durumu !== "suruyor") eSorun.push(`üretim durumu «${durumAd}» — eksikle kapatılmaz`);
    else if (!(Number(u.eksik) > 0)) eSorun.push("eksik yok — eksikle kapatılmaz");
    if (acikIsler.length) eSorun.push(`ustada açık iş var: ${acikIsler.map((a) => `${atamaEtiket(a)} (açık ${stk2Sayi(a.acik_kalan)})`).join("; ")} — önce teslim alın / hurda yazın / kalanı iptal edin`);
  }
  if (!eGerekce.trim()) eSorun.push("gerekçe zorunlu");
  const eGonder = async () => {
    if (kilit || eSorun.length || !u) return;
    const p = { istek: uid("stk2e"), uretim_id: secili, gerekce: eGerekce.trim(), saglam_adet: Number(u.saglam), hurda_adet: Number(u.hurda), eksik_adet: Number(u.uretilmeyen) };
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    await gonderIslem("eksikle_kapat", p, uretimEtiket(u), `Üretim eksikle kapandı (sağlam ${stk2Sayi(u.saglam)}, hurda ${stk2Sayi(u.hurda)}, üretilmeyen ${stk2Sayi(u.uretilmeyen)}). Malzeme hesabı AÇIK kalır — ustada kalan / ayrılmış malzeme «Malzeme hesabını kapat» ile ayrıca sonuçlanır`);
  };

  // ══════════ GERİ AL ══════════
  // En yeni işlem önce (bağımlılık sırası: sonraki işlem geri alınmadan öncekinin geri alınmasını sunucu engelle durdurur).
  const geriListe = V ? V.islemler.filter((e) => !e.iptal && STK2_GERI_TUR_YETKI[e.tur]).slice().reverse()
    .map((e) => ({ e, g: V.geri.find((x) => x.islem_id === e.islem_id) || null, belgeler: V.islemFis.filter((f) => f.islem_id === e.islem_id) })) : [];
  const YETKI_VAR = { uretim_baslat: yetkiBaslat, malzeme_ver: yetkiMalzeme, teslim_al: yetkiTeslim, eksikle_kapat: yetkiEksikle, hurda_telafi: yetkiTelafi };
  const geriYetkiEksik = (tur, belgeler) => {
    const l = [];
    if (!yetkiSilme) l.push("stok · silme");
    const k = STK2_GERI_TUR_YETKI[tur];
    if (k && !YETKI_VAR[k]) l.push(`üretim · ${k}`);
    // Başlatmanın ayırma fişi (AYR) geri alınırken ayırma çözülür: sunucu ayrıca stok · ayirma ister (kapanıştaki «çöz» de — sunucu denetler).
    if (tur === "baslat" && (belgeler || []).some((f) => f.fis_tur === "AYR") && !yetkiAyirma) l.push("stok · ayirma (başlatmanın ayırma fişi)");
    return l;
  };
  const geriGonder = async (e) => {
    const g = V.geri.find((x) => x.islem_id === e.islem_id);
    if (kilit || !g || !g.geri_alinabilir || geriYetkiEksik(e.tur, V.islemFis.filter((f) => f.islem_id === e.islem_id)).length) return;
    const p = { istek: uid("stk2g"), islem_id: e.islem_id };
    if (geriNeden[e.islem_id]) p.neden_id = geriNeden[e.islem_id];
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    const et = `${STK2_ISLEM_TUR_AD[e.tur] || e.tur}${e.fis_no ? ` ${e.fis_no}` : ""}${e.atama_id ? ` · ${atamaEtiket(atamaBul(e.atama_id))}` : ""}`;
    const s = await gonderIslem("uretim_geri_al", p, `${uretimEtiket(u)} · ${et}`, `Geri alındı: ${et} (bütün bağlı fişleriyle)`);
    setKesinPayli(s && !s.ok && s.kod === "M2437" && e.tur === "teslim_al" ? e.islem_id : null);
  };

  // ══════════ HURDA / TELAFİ (A3 15. tur) ══════════
  const hurda = V && hSec ? V.hurdalar.find((h) => h.hurda_islem_id === hSec) || null : null;
  const hBedenleri = hurda ? V.hBeden.filter((b) => b.hurda_islem_id === hSec) : [];
  const akbDurum = V ? V.durumlar.find((d) => d.id === akb.durum) || null : null;
  const akbSorun = [];
  if (!yetkiTeslim) akbSorun.push("Akıbet hareketi yetkisi yok (üretim · teslim_al)");
  if (!hurda) akbSorun.push("hurda seçilmedi");
  else {
    if (!hurda.gecerli) akbSorun.push("hurda kaydı geçersiz (teslimi geri alınmış)");
    if (!akb.durum) akbSorun.push("yeni akıbet durumu seçilmeli");
    else if (akb.durum === hurda.durum_id && !akb.konum && !akb.aciklama.trim()) akbSorun.push("durum aynı — değişiklik yok (konum ya da açıklama girin, ya da başka durum seçin)");
    if (akbDurum && akbDurum.konum_gerekli && !akb.konum) akbSorun.push(`«${akbDurum.ad}» konum ister — konum deposu seçilmeli`);
  }
  const akbGonder = async () => {
    if (kilit || akbSorun.length) return;
    // Ekranın gördüğü SON hareket gider: arada başka cihaz hareket yazdıysa sunucu bayat ret verir (M2229), ekran yenilenir.
    const p = { istek: uid("stk2h"), hurda_islem_id: hurda.hurda_islem_id, onceki_hareket_id: hurda.son_hareket_id, durum_id: akb.durum };
    if (akb.konum) p.konum_depo_id = akb.konum;
    if (akb.aciklama.trim()) p.aciklama = akb.aciklama.trim();
    await gonderIslem("hurda_akibet", p, `${uretimEtiket(u)} · hurda ${hurda.hurda_islem_id}`, `Hurda akıbeti kaydedildi: ${akbDurum ? akbDurum.ad : ""}`);
  };
  const tlfBeden = hBedenleri.find((b) => (b.olcu_id || "") === tlf.olcu) || (hBedenleri.length === 1 ? hBedenleri[0] : null);
  const tlfKalan = tlfBeden ? Math.max(Number(tlfBeden.adet) - Number(tlfBeden.telafi_edilen || 0), 0) : 0;
  const tlfAdimlar = hurda ? V.adimlar.filter((d) => d.sira <= hurda.adim_sira) : [];
  const tlfSorun = [];
  if (!yetkiTelafi) tlfSorun.push("Telafi açma yetkisi yok (üretim · hurda_telafi)");
  if (!hurda) tlfSorun.push("hurda seçilmedi");
  else {
    if (!hurda.gecerli) tlfSorun.push("hurda kaydı geçersiz");
    if (!tlfBeden) tlfSorun.push("telafi edilecek beden seçilmeli");
    if (!tlf.adim) tlfSorun.push("başlangıç adımı seçilmeli (hurdanın adımı ya da önceki bir adım)");
    if (!/^\d+$/.test(String(tlf.adet).trim()) || !(Number(tlf.adet) > 0)) tlfSorun.push("telafi adedi pozitif tam sayı olmalı");
    else if (tlfBeden && Number(tlf.adet) > tlfKalan) tlfSorun.push(`telafi adedi bu bedenin telafi edilmemiş hurdasını (${tlfKalan}) aşıyor`);
    if (!tlf.gerekce.trim()) tlfSorun.push("telafi gerekçesi yazılmalı");
  }
  const tlfGonder = async () => {
    if (kilit || tlfSorun.length) return;
    const p = { istek: uid("stk2f"), hurda_islem_id: hurda.hurda_islem_id, baslangic_adim_id: tlf.adim, adet: Number(tlf.adet), gerekce: tlf.gerekce.trim() };
    if (tlfBeden && tlfBeden.olcu_id) p.olcu_id = tlfBeden.olcu_id;
    if (aciklama.trim()) p.aciklama = aciklama.trim();
    await gonderIslem("uretim_telafi", p, `${uretimEtiket(u)} · hurda ${hurda.hurda_islem_id}`, `Telafi açıldı (${p.adet} adet) — telafi işi İşi Ver'de «Telafi işi» türüyle verilir`);
  };

  // ══════════ ÇİZİM ══════════
  const sorunKutusu = (l, ad) => (l.length ? (
    <div data-stk2-mh-sorun={ad} style={{ color: "var(--erp-void)", fontSize: 12, margin: "6px 0" }}>{l.map((s, i) => <div key={i}>• {s}</div>)}</div>
  ) : null);
  const depoSec = (deger, degistir, veri) => (
    <select value={deger || ""} onChange={(e) => degistir(e.target.value)} style={stk2Girdi} {...veri}>
      <option value="">depo seçin</option>{(depolar || []).filter((d) => d.aktif !== false).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
    </select>
  );
  const bolumler = [["durum", "Durum"], ["iade", "İade al"], ["aktar", "Aktar"], ["kapat", "Malzeme hesabını kapat"], ["eksikle", "Eksikle kapat"], ["hurda", "Hurda / telafi"], ["geri", "İşlem geri al"]];

  return (
    <div data-stk2-malzeme="1">
      <div style={stk2Kutu}>
        <label>Üretim:{" "}
          <select data-stk2-mh-uretim="1" value={secili} onChange={(e) => setSecili(e.target.value)} style={stk2Girdi}>
            <option value="">seçin</option>
            {(liste || []).map((x) => <option key={x.uretim_id} value={x.uretim_id}>{uretimEtiket(x)} · {STK2_URETIM_DURUM_AD[x.uretim_durumu] || x.uretim_durumu} · malzeme {x.malzeme_hesabi === "kapali" ? "kapalı" : "açık"}</option>)}
          </select>
        </label>{" "}
        {/* Başka cihazın / ekranın değişikliği burada kendiliğinden görünmez: sayılar ön bilgidir, «Yenile» sunucudan yeniden okur (sunucu yine kilit altında ölçer). */}
        <button type="button" data-stk2-mh="yenile" style={stk2Dugme(false, false)} onClick={() => setYenile((n) => n + 1)}>Yenile</button>
        {liste && !liste.length && <div style={{ marginTop: 6 }}>Yeni modelde başlatılmış üretim yok.</div>}
      </div>
      {u && (
        <div style={stk2Kutu} data-stk2-mh-ozet={secili}>
          {/* Üretim kapanışı ile malzeme hesabı kapanışı AYRI satırlarda (220 §8). */}
          <div data-stk2-mh-uretim-durumu={u.uretim_durumu}><b>Üretim durumu:</b> {durumAd}
            {u.eksikle_kapanma ? ` (${new Date(u.eksikle_kapanma).toLocaleString("tr-TR")})` : ""}
            {" "}· planlanan {stk2Sayi(u.planlanan)} · sağlam {stk2Sayi(u.saglam)} · hurda {stk2Sayi(u.hurda)} · telafi bekleyen {stk2Sayi(u.telafi_bekleyen)} · üretilmeyen {stk2Sayi(u.uretilmeyen)}</div>
          <div data-stk2-mh-malzeme-hesabi={u.malzeme_hesabi} style={{ marginTop: 4 }}><b>Malzeme hesabı:</b> {u.malzeme_hesabi === "kapali" ? "Kapalı" : "Açık"}
            {u.uretim_durumu === "eksikle_kapandi" && u.malzeme_hesabi !== "kapali" ? " — üretim eksikle kapandı ama malzeme hesabı AÇIK: ustada kalan / ayrılmış malzeme ayrıca iade, aktarım ya da kapatma ile sonuçlanır" : ""}
            {u.uretim_durumu === "tamamlandi" && u.malzeme_hesabi !== "kapali" ? " — üretim tamamlandı, malzeme hesabı ayrıca kapatılır" : ""}</div>
        </div>
      )}
      {u && (
        <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
          {bolumler.map(([k, ad]) => <button key={k} type="button" data-stk2-mh-bolum={k} onClick={() => setBolum(k)} style={stk2Dugme(bolum === k, false)}>{ad}</button>)}
        </div>
      )}
      {u && !V && <div style={stk2Kutu}>Okunuyor…</div>}

      {u && V && bolum === "durum" && (
        <div style={stk2Kutu} data-stk2-mh-durum="1">
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Adımlar</div>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}><thead><tr>
            <th style={stk2Hucre}>Adım</th><th style={stk2Hucre}>Adım durumu</th><th style={stk2Hucre}>Malzeme hesabı</th></tr></thead>
            <tbody>{V.adimlar.map((d) => (
              <tr key={d.adim_id} data-stk2-mh-adim={d.adim_id}><td style={stk2Hucre}>{d.sira}. {prosesAd(d.proses_id)}</td>
                <td style={stk2Hucre}>{d.tamamlanma ? "tamamlandı" : `açık iş ${stk2Sayi(d.acik_kalan)}`}</td>
                <td style={stk2Hucre} data-stk2-mh-adim-hesap={d.malzeme_hesabi}>{d.malzeme_hesabi === "kapali" ? "kapalı" : "açık"}</td></tr>))}</tbody></table>
          <div style={{ fontWeight: 700, margin: "10px 0 6px" }}>İşler ve ustada kalan malzeme</div>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}><thead><tr>
            <th style={stk2Hucre}>İş</th><th style={stk2Hucre}>İş durumu</th><th style={stk2Hucre}>Malzeme hesabı</th><th style={stk2Hucre}>Ustada kalan</th></tr></thead>
            <tbody>{V.atamalar.filter((a) => a.durum !== "iptal").map((a) => (
              <tr key={a.atama_id} data-stk2-mh-is={a.atama_id}><td style={stk2Hucre}>{atamaEtiket(a)}</td>
                <td style={stk2Hucre}>teslim {stk2Sayi(a.teslim_adet)} · hurda {stk2Sayi(a.hurda_adet)} · iptal {stk2Sayi(a.iptal_adet)} · açık {stk2Sayi(a.acik_kalan)}</td>
                <td style={stk2Hucre} data-stk2-mh-is-hesap={a.malzeme_hesabi}>{a.malzeme_hesabi === "kapali" ? "kapalı" : "açık"}</td>
                <td style={stk2Hucre}>{ustadaKalan(a.atama_id).map((b) => <div key={b.ihtiyac_id} data-stk2-mh-ustada={`${a.atama_id}|${b.ihtiyac_id}`} data-stk2-mh-kalan={b.kalan}>{ihAd(b.ihtiyac_id)}: {stk2Sayi(b.kalan)}</div>)}
                  {!ustadaKalan(a.atama_id).length && "—"}</td></tr>))}</tbody></table>
          {V.kapanis.length > 0 && (
            <div style={{ marginTop: 10 }} data-stk2-mh-kapanis="1"><b>Eksikle kapanış kaydı:</b>{V.kapanis.map((k) => (
              <div key={k.islem_id}>{new Date(k.olusturma).toLocaleString("tr-TR")} · planlanan {stk2Sayi(k.planlanan)} · sağlam {stk2Sayi(k.saglam)} · hurda {stk2Sayi(k.hurda)} · üretilmeyen {stk2Sayi(k.uretilmeyen)} · gerekçe: {k.gerekce}</div>))}</div>
          )}
          <div style={{ fontWeight: 700, margin: "10px 0 6px" }}>Tüketim: sabit reçete önerisi ↔ fiilî</div>
          {!V.tuketim.length ? <div>Teslimde tüketim kaydı yok.</div> : (
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}><thead><tr>
              <th style={stk2Hucre}>Teslim</th><th style={stk2Hucre}>Malzeme</th><th style={stk2Hucre}>Öneri</th><th style={stk2Hucre}>Fiilî</th><th style={stk2Hucre}>Fark</th><th style={stk2Hucre}>Fire</th><th style={stk2Hucre}>Gerekçe</th></tr></thead>
              <tbody>{V.tuketim.map((t) => (
                <tr key={`${t.islem_id}|${t.ihtiyac_id}`} data-stk2-mh-tuketim={`${t.islem_id}|${t.ihtiyac_id}`} style={{ opacity: t.gecerli ? 1 : 0.5 }}>
                  <td style={stk2Hucre}>{atamaEtiket(atamaBul(t.atama_id))}{t.gecerli ? "" : " (geri alındı)"}</td>
                  <td style={stk2Hucre}>{t.urun_ad} / {t.renk_ad || "renksiz"} / {t.olcu_ad || "ölçüsüz"}</td>
                  <td style={stk2Hucre}>{stk2Sayi(t.oneri)}</td><td style={stk2Hucre}>{stk2Sayi(t.tuketim)}</td>
                  <td style={stk2Hucre} data-stk2-mh-tuketim-fark={t.fark}>{sifirMi(t.fark) ? "—" : stk2Sayi(t.fark)}</td><td style={stk2Hucre}>{stk2Sayi(t.fire)}</td>
                  <td style={stk2Hucre}>{t.gerekce || ""}</td></tr>))}</tbody></table>
          )}
        </div>
      )}

      {u && V && bolum === "iade" && (
        <div style={stk2Kutu} data-stk2-mh-iade="1">
          <div style={{ marginBottom: 6 }}>Ustadaki malzemenin FİZİKSEL dönüşü (tek İAD fişi). Gelmeyen malzeme için iade yazılmaz.</div>
          <label>İş:{" "}<select data-stk2-mh-iade-is="1" value={iadeIs} onChange={(e) => { setIadeIs(e.target.value); setIade({}); }} style={stk2Girdi}>
            <option value="">seçin</option>
            {V.atamalar.filter((a) => a.durum !== "iptal" && a.malzeme_hesabi === "acik" && ustadaKalan(a.atama_id).length).map((a) => <option key={a.atama_id} value={a.atama_id}>{atamaEtiket(a)}</option>)}
          </select></label>
          {iadeAtama && (
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginTop: 8 }}><thead><tr>
              <th style={stk2Hucre}>Malzeme</th><th style={stk2Hucre}>Ustada</th><th style={stk2Hucre}>İade</th><th style={stk2Hucre}>Fiziksel geldi</th><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Hedef</th><th style={stk2Hucre}>Ustada kalacak</th></tr></thead>
              <tbody>{iadeSatirlar.map((s) => {
                const yaz = (alan, d) => setIade({ ...iade, [s.b.ihtiyac_id]: { ...s.o, [alan]: d } });
                return (
                  <tr key={s.b.ihtiyac_id} data-stk2-mh-iade-satir={s.b.ihtiyac_id}>
                    <td style={stk2Hucre}>{ihAd(s.b.ihtiyac_id)}</td><td style={stk2Hucre}>{stk2Sayi(s.b.kalan)}</td>
                    <td style={stk2Hucre}><input data-stk2-mh-iade-m={s.b.ihtiyac_id} value={s.o.m || ""} onChange={(e) => yaz("m", e.target.value)} style={{ ...stk2Girdi, width: 80 }} /></td>
                    <td style={stk2Hucre}><input type="checkbox" data-stk2-mh-iade-geldi={s.b.ihtiyac_id} checked={!!s.o.geldi} onChange={(e) => yaz("geldi", e.target.checked)} /></td>
                    <td style={stk2Hucre}>{depoSec(s.o.depo, (d) => yaz("depo", d), { "data-stk2-mh-iade-depo": s.b.ihtiyac_id })}</td>
                    <td style={stk2Hucre}><select data-stk2-mh-iade-hedef={s.b.ihtiyac_id} value={s.o.hedef || ""} onChange={(e) => yaz("hedef", e.target.value)} style={stk2Girdi}>
                      <option value="">seçin</option><option value="ihtiyac">aynı ihtiyaca yeniden ayrılır</option><option value="serbest">serbest stok</option></select></td>
                    <td style={stk2Hucre}>{stk2Sayi(s.kalacak)}</td></tr>);
              })}</tbody></table>
          )}
          <div style={{ marginTop: 8 }}><label>Açıklama: <input value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ ...stk2Girdi, width: 320 }} /></label></div>
          {sorunKutusu(iadeSorun, "iade")}
          <button type="button" data-stk2-mh="iade-gonder" disabled={kilit || iadeSorun.length > 0} style={stk2Dugme(true, kilit || iadeSorun.length > 0)} onClick={iadeGonder}>İade al</button>
        </div>
      )}

      {u && V && bolum === "aktar" && (
        <div style={stk2Kutu} data-stk2-mh-aktar="1">
          <div style={{ marginBottom: 6 }}>Ustadaki malzemeyi başka bir işe aktarır (tek AKT fişi; depo değişmez). Hedef ihtiyaç aynı varyant kimliğiyle eşlenir.</div>
          <label>Kaynak iş:{" "}<select data-stk2-mh-akt-kaynak="1" value={aktKaynak} onChange={(e) => { setAktKaynak(e.target.value); setAkt({}); setAktHedef(""); }} style={stk2Girdi}>
            <option value="">seçin</option>
            {V.atamalar.filter((a) => a.durum !== "iptal" && a.malzeme_hesabi === "acik" && ustadaKalan(a.atama_id).length).map((a) => <option key={a.atama_id} value={a.atama_id}>{atamaEtiket(a)}</option>)}
          </select></label>{" "}
          {aktKaynakA && (<>
            <label>Hedef üretim:{" "}<select data-stk2-mh-akt-hedef-uretim="1" value={hedefUretim} onChange={(e) => { setAktHedefUretim(e.target.value); setAktHedef(""); setAkt({}); }} style={stk2Girdi}>
              {(liste || []).filter((x) => x.uretim_durumu !== "iptal").map((x) => <option key={x.uretim_id} value={x.uretim_id}>{uretimEtiket(x)}{x.uretim_id === secili ? " (bu üretim)" : ""}</option>)}
            </select></label>{" "}
            <label>Hedef iş:{" "}<select data-stk2-mh-akt-hedef="1" value={aktHedef} onChange={(e) => { setAktHedef(e.target.value); setAkt({}); }} style={stk2Girdi}>
              <option value="">seçin</option>
              {hedefAtamalar.map((a) => <option key={a.atama_id} value={a.atama_id}>{a.adim_sira}. {prosesAd(a.proses_id)} · {ustaEtiket(a.personel_id)} · {a.tur === "tamir" ? "tamir · " : ""}iş {a.adet}</option>)}
            </select></label>
            {aktHedefVeri && aktHedefVeri.hata && <div style={{ color: "var(--erp-void)" }}>Hedef okunamadı: {aktHedefVeri.hata}</div>}
          </>)}
          {aktKaynakA && aktHedefA && (
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginTop: 8 }}><thead><tr>
              <th style={stk2Hucre}>Malzeme</th><th style={stk2Hucre}>Ustada</th><th style={stk2Hucre}>Aktarılacak</th><th style={stk2Hucre}>Hedef ihtiyaç</th></tr></thead>
              <tbody>{aktSatirlar.map((s) => (
                <tr key={s.b.ihtiyac_id} data-stk2-mh-akt-satir={s.b.ihtiyac_id}>
                  <td style={stk2Hucre}>{ihAd(s.b.ihtiyac_id)}</td><td style={stk2Hucre}>{stk2Sayi(s.b.kalan)}</td>
                  <td style={stk2Hucre}><input data-stk2-mh-akt-m={s.b.ihtiyac_id} value={(akt[s.b.ihtiyac_id] || {}).m || ""}
                    onChange={(e) => setAkt({ ...akt, [s.b.ihtiyac_id]: { ...(akt[s.b.ihtiyac_id] || {}), m: e.target.value } })} style={{ ...stk2Girdi, width: 80 }} /></td>
                  <td style={stk2Hucre} data-stk2-mh-akt-hedef-ih={s.hedefIh}>{!s.adaylar.length ? "aynı varyantta ihtiyaç yok" : (
                    <select value={s.hedefIh} onChange={(e) => setAkt({ ...akt, [s.b.ihtiyac_id]: { ...(akt[s.b.ihtiyac_id] || {}), hedefIh: e.target.value } })} style={stk2Girdi}>
                      {s.adaylar.length > 1 && <option value="">seçin</option>}
                      {s.adaylar.map((i) => <option key={i.ihtiyac_id} value={i.ihtiyac_id}>{i.urun_ad} / {i.renk_ad || "renksiz"} / {i.olcu_ad || "ölçüsüz"} (ihtiyaç {i.ihtiyac_id})</option>)}
                    </select>)}</td></tr>))}</tbody></table>
          )}
          <div style={{ marginTop: 8 }}><label>Açıklama: <input value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ ...stk2Girdi, width: 320 }} /></label></div>
          {sorunKutusu(aktSorun, "aktar")}
          <button type="button" data-stk2-mh="aktar-gonder" disabled={kilit || aktSorun.length > 0} style={stk2Dugme(true, kilit || aktSorun.length > 0)} onClick={aktGonder}>Aktar</button>
        </div>
      )}

      {u && V && bolum === "kapat" && (
        <div style={stk2Kutu} data-stk2-mh-kapat="1">
          <div style={{ marginBottom: 6 }}>Malzeme hesabı ÜRETİM kapanışından ayrıdır. Kapatmak için kapsamdaki ustada kalan her malzeme fire ve/veya iade ile sıfırlanır; aktarılacaksa önce Aktar.</div>
          <label>Düzey:{" "}<select data-stk2-mh-kapat-duzey="1" value={kDuzey} onChange={(e) => { setKDuzey(e.target.value); setKId(e.target.value === "uretim" ? secili : ""); setKSatir({}); setKCoz(false); }} style={stk2Girdi}>
            <option value="atama">iş</option><option value="adim">adım</option><option value="uretim">üretim</option></select></label>{" "}
          {kDuzey === "atama" && <label>İş:{" "}<select data-stk2-mh-kapat-id="1" value={kId} onChange={(e) => { setKId(e.target.value); setKSatir({}); }} style={stk2Girdi}>
            <option value="">seçin</option>{V.atamalar.filter((a) => a.durum !== "iptal" && a.malzeme_hesabi === "acik").map((a) => <option key={a.atama_id} value={a.atama_id}>{atamaEtiket(a)}</option>)}</select></label>}
          {kDuzey === "adim" && <label>Adım:{" "}<select data-stk2-mh-kapat-id="1" value={kId} onChange={(e) => { setKId(e.target.value); setKSatir({}); setKCoz(false); }} style={stk2Girdi}>
            <option value="">seçin</option>{V.adimlar.filter((d) => d.malzeme_hesabi === "acik").map((d) => <option key={d.adim_id} value={d.adim_id}>{d.sira}. {prosesAd(d.proses_id)}</option>)}</select></label>}
          {kId && !kHedefKapali && (<>
            <div style={{ marginTop: 8 }}>Kapanacak işler: {kAtamalar.length ? kAtamalar.map((a) => atamaEtiket(a)).join("; ") : "yok"}</div>
            {!kSatirlar.length ? <div style={{ marginTop: 6 }} data-stk2-mh-kapat-bos="1">Kapsamda ustada kalan malzeme yok.</div> : (
              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginTop: 8 }}><thead><tr>
                <th style={stk2Hucre}>İş</th><th style={stk2Hucre}>Malzeme</th><th style={stk2Hucre}>Ustada kalan</th><th style={stk2Hucre}>Fire</th><th style={stk2Hucre}>İade (serbest)</th><th style={stk2Hucre}>Fiziksel geldi</th><th style={stk2Hucre}>Depo</th></tr></thead>
                <tbody>{kSatirlar.map((s) => {
                  const yaz = (alan, d) => setKSatir({ ...kSatir, [s.k]: { ...s.o, [alan]: d } });
                  return (
                    <tr key={s.k} data-stk2-mh-kapat-satir={s.k}>
                      <td style={stk2Hucre}>{atamaEtiket(s.a)}</td><td style={stk2Hucre}>{ihAd(s.b.ihtiyac_id)}</td><td style={stk2Hucre}>{stk2Sayi(s.b.kalan)}</td>
                      <td style={stk2Hucre}><input data-stk2-mh-kapat-fire={s.k} value={s.o.fire || ""} onChange={(e) => yaz("fire", e.target.value)} style={{ ...stk2Girdi, width: 70 }} />
                        {s.fr && pozitif(s.fr) && <Stk2FireNedenSec anahtar={s.k} nedenler={fireNedenler} deger={s.o.neden} aciklama={s.o.fireAcik}
                          setDeger={(v) => yaz("neden", v)} setAciklama={(v) => yaz("fireAcik", v)} />}</td>
                      <td style={stk2Hucre}><input data-stk2-mh-kapat-iade={s.k} value={s.o.iade || ""} onChange={(e) => yaz("iade", e.target.value)} style={{ ...stk2Girdi, width: 70 }} /></td>
                      <td style={stk2Hucre}><input type="checkbox" data-stk2-mh-kapat-geldi={s.k} checked={!!s.o.geldi} onChange={(e) => yaz("geldi", e.target.checked)} /></td>
                      <td style={stk2Hucre}>{depoSec(s.o.depo, (d) => yaz("depo", d), { "data-stk2-mh-kapat-depo": s.k })}</td></tr>);
                })}</tbody></table>
            )}
            {kDuzey !== "atama" && kAyrilan.length > 0 && (
              <div style={{ marginTop: 6 }}><label><input type="checkbox" data-stk2-mh-kapat-coz="1" checked={kCoz} onChange={(e) => setKCoz(e.target.checked)} /> Ayırmayı çöz (ayrılmış malzeme depoda serbest kalır): {kAyrilan.map((i) => `${ihAd(i.ihtiyac_id)} ${stk2Sayi(i.ayrilan)}`).join("; ")}</label></div>
            )}
          </>)}
          <div style={{ marginTop: 8 }}><label>Açıklama: <input data-stk2-mh-aciklama="kapat" value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ ...stk2Girdi, width: 320 }} /></label></div>
          {sorunKutusu(kSorun, "kapat")}
          {kId && kYolda.length > 0 && (
            <div data-stk2-mh-yolda="1" style={{ fontSize: 12, margin: "4px 0" }}>
              <b>Kapanışı durduran yolda bağları (M2243)</b> — alış siparişine bağlı, henüz gelmemiş malzeme. Çözmek için:
              {kYolda.map((i) => (
                <div key={i.ihtiyac_id} style={{ marginTop: 2 }}>{ihAd(i.ihtiyac_id)} · yolda {stk2Sayi(i.yolda)}{" "}
                  <button type="button" data-stk2-mh-yolda-ac={i.ihtiyac_id} style={stk2Dugme(false, !ihtiyacAc)} disabled={!ihtiyacAc}
                    onClick={() => ihtiyacAc && ihtiyacAc(secili, i.ihtiyac_id)}>İhtiyaçlar'da aç (yolda bağları)</button></div>
              ))}
            </div>
          )}
          <button type="button" data-stk2-mh="kapat-gonder" disabled={kilit || kSorun.length > 0} style={stk2Dugme(true, kilit || kSorun.length > 0)} onClick={kGonder}>Malzeme hesabını kapat</button>
        </div>
      )}

      {u && V && bolum === "eksikle" && (
        <div style={stk2Kutu} data-stk2-mh-eksikle="1">
          <div style={{ marginBottom: 6 }}>Üretimi eksik adetle kapatır (durum «Eksikle kapandı», «Tamamlandı» DEĞİL). Malzeme hesabı KAPANMAZ — ayrıca kapatılır. Siparişin karşılanmayan miktarı açık kalır.</div>
          <div data-stk2-mh-eksikle-sayilar={`${u.saglam}|${u.hurda}|${u.uretilmeyen}`}>Kapanışa yazılacak sayılar: planlanan {stk2Sayi(u.planlanan)} · sağlam {stk2Sayi(u.saglam)} · hurda {stk2Sayi(u.hurda)} · telafi bekleyen {stk2Sayi(u.telafi_bekleyen)} · üretilmeyen {stk2Sayi(u.uretilmeyen)}</div>
          <div style={{ marginTop: 8 }}><label>Gerekçe: <input data-stk2-mh-eksikle-gerekce="1" value={eGerekce} onChange={(e) => setEGerekce(e.target.value)} style={{ ...stk2Girdi, width: 360 }} /></label></div>
          <div style={{ marginTop: 6 }}><label>Açıklama: <input value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ ...stk2Girdi, width: 320 }} /></label></div>
          {sorunKutusu(eSorun, "eksikle")}
          <button type="button" data-stk2-mh="eksikle-gonder" disabled={kilit || eSorun.length > 0} style={stk2Dugme(true, kilit || eSorun.length > 0)} onClick={eGonder}>Eksikle kapat</button>
        </div>
      )}

      {u && V && bolum === "hurda" && (
        <div style={stk2Kutu} data-stk2-mh-hurda="1">
          <div style={{ marginBottom: 6 }}>Hurda Teslim Al'da kaydedilir (sağlamdan ayrı; stoğa girmez). Burada akıbeti izlenir / değiştirilir ve yerine yeniden üretim için telafi açılır. Telafi işi İşi Ver'de «Telafi işi» türüyle verilir; geri alma «İşlem geri al»da.</div>
          {!V.hurdalar.length ? <div data-stk2-mh-hurda-yok="1">Bu üretimde hurda kaydı yok.</div> : (
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}><thead><tr>
              <th style={stk2Hucre}>Hurda</th><th style={stk2Hucre}>Adet</th><th style={stk2Hucre}>Gerekçe</th><th style={stk2Hucre}>Güncel akıbet</th><th style={stk2Hucre}>Telafi edilen / kalan</th><th style={stk2Hucre}></th></tr></thead>
              <tbody>{V.hurdalar.map((h) => (
                <tr key={h.hurda_islem_id} data-stk2-mh-hurda-satir={h.hurda_islem_id}>
                  <td style={stk2Hucre}>{h.adim_sira}. adım · {atamaEtiket(atamaBul(h.atama_id))}<div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{new Date(h.olusturma).toLocaleString("tr-TR")} · işlem {h.hurda_islem_id}{h.gecerli ? "" : " · GEÇERSİZ (teslim geri alındı)"}</div></td>
                  <td style={stk2Hucre}>{stk2Sayi(h.adet)}</td><td style={stk2Hucre}>{h.gerekce}</td>
                  <td style={stk2Hucre} data-stk2-mh-hurda-durum={h.durum_ad}>{h.durum_ad}{h.konum_ad ? ` · ${h.konum_ad}` : ""}{h.son_aciklama ? ` · ${h.son_aciklama}` : ""}<div style={{ fontSize: 11 }}>{h.hareket_sayisi} hareket</div></td>
                  <td style={stk2Hucre}>{stk2Sayi(h.telafi_edilen)} / {stk2Sayi(h.telafi_kalan)}</td>
                  <td style={stk2Hucre}><button type="button" data-stk2-mh-hurda-sec={h.hurda_islem_id} style={stk2Dugme(hSec === h.hurda_islem_id, false)}
                    onClick={() => { setHSec(hSec === h.hurda_islem_id ? "" : h.hurda_islem_id); setAkb({ durum: "", konum: "", aciklama: "" }); setTlf({ olcu: "", adim: "", adet: "", gerekce: "" }); }}>{hSec === h.hurda_islem_id ? "Kapat" : "Seç"}</button></td>
                </tr>))}</tbody></table>
          )}
          {hurda && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 700 }}>Akıbet geçmişi</div>
              {V.hareketler.filter((x) => x.hurda_islem_id === hSec).map((x) => (
                <div key={x.hareket_id} data-stk2-mh-hareket={x.hareket_id} style={{ fontSize: 12 }}>{new Date(x.olusturma).toLocaleString("tr-TR")} · {x.durum_ad}{x.konum_ad ? ` · ${x.konum_ad}` : ""}{x.aciklama ? ` · ${x.aciklama}` : ""} · {x.islem_tur === "teslim_al" ? "Teslim Al" : "akıbet hareketi"}{x.gecerli ? "" : " (geri alındı)"}{x.hareket_id === hurda.son_hareket_id ? " · SON" : ""}</div>
              ))}
              <div style={{ fontWeight: 700, marginTop: 8 }}>Akıbet hareketi (yeni durum)</div>
              <select data-stk2-mh-akibet-durum="1" value={akb.durum} onChange={(e) => setAkb({ ...akb, durum: e.target.value })} style={stk2Girdi}>
                <option value="">durum seçin</option>{V.durumlar.map((d) => <option key={d.id} value={d.id}>{d.ad}{d.konum_gerekli ? " (konum ister)" : ""}</option>)}</select>{" "}
              {depoSec(akb.konum, (d) => setAkb({ ...akb, konum: d }), { "data-stk2-mh-akibet-konum": "1" })}{" "}
              <input data-stk2-mh-akibet-aciklama="1" placeholder="Açıklama (isteğe bağlı)" value={akb.aciklama} onChange={(e) => setAkb({ ...akb, aciklama: e.target.value })} style={{ ...stk2Girdi, width: 220 }} />
              {sorunKutusu(akbSorun, "akibet")}
              <button type="button" data-stk2-mh-akibet-gonder="1" disabled={kilit || akbSorun.length > 0} style={stk2Dugme(true, kilit || akbSorun.length > 0)} onClick={akbGonder}>Akıbeti kaydet</button>

              <div style={{ fontWeight: 700, marginTop: 12 }}>Telafi aç (hurdanın yerine yeniden üretim kapasitesi)</div>
              <select data-stk2-mh-telafi-beden="1" value={tlf.olcu} onChange={(e) => setTlf({ ...tlf, olcu: e.target.value })} style={stk2Girdi}>
                <option value="">{hBedenleri.length === 1 ? "tek beden" : "beden seçin"}</option>
                {hBedenleri.map((b) => <option key={b.olcu_id || "-"} value={b.olcu_id || ""}>{b.varyant_ad || b.olcu_ad} · hurda {stk2Sayi(b.adet)} · telafi edilen {stk2Sayi(b.telafi_edilen)}</option>)}</select>{" "}
              <select data-stk2-mh-telafi-adim="1" value={tlf.adim} onChange={(e) => setTlf({ ...tlf, adim: e.target.value })} style={stk2Girdi}>
                <option value="">başlangıç adımı</option>{tlfAdimlar.map((d) => <option key={d.adim_id} value={d.adim_id}>{d.sira}. {prosesAd(d.proses_id)}</option>)}</select>{" "}
              <input data-stk2-mh-telafi-adet="1" inputMode="numeric" placeholder={`adet (≤ ${tlfKalan})`} value={tlf.adet} onChange={(e) => setTlf({ ...tlf, adet: e.target.value })} style={{ ...stk2Girdi, width: 90 }} />{" "}
              <input data-stk2-mh-telafi-gerekce="1" placeholder="Gerekçe (zorunlu)" value={tlf.gerekce} onChange={(e) => setTlf({ ...tlf, gerekce: e.target.value })} style={{ ...stk2Girdi, width: 220 }} />
              {sorunKutusu(tlfSorun, "telafi")}
              <button type="button" data-stk2-mh-telafi-gonder="1" disabled={kilit || tlfSorun.length > 0} style={stk2Dugme(true, kilit || tlfSorun.length > 0)} onClick={tlfGonder}>Telafi aç</button>
            </div>
          )}
          <div style={{ fontWeight: 700, marginTop: 12 }}>Telafiler</div>
          {!V.telafiler.length ? <div style={{ fontSize: 12 }}>Telafi yok.</div> : V.telafiler.map((t) => (
            <div key={t.telafi_islem_id} data-stk2-mh-telafi={t.telafi_islem_id} style={{ fontSize: 12 }}>{t.varyant_ad || t.olcu_ad} · {stk2Sayi(t.adet)} adet · adım {t.baslangic_adim_sira}→{t.hurda_adim_sira} · verilen {stk2Sayi(t.verilen)} · tamamlanan {stk2Sayi(t.tamamlanan)}{Number(t.telafide_hurda) ? ` · telafide hurda ${stk2Sayi(t.telafide_hurda)}` : ""} · {t.gerekce}{t.gecerli ? "" : " (geri alındı)"} · işlem {t.telafi_islem_id}</div>
          ))}
        </div>
      )}

      {u && V && bolum === "geri" && (
        <div style={stk2Kutu} data-stk2-mh-geri="1">
          <div style={{ marginBottom: 6 }}>Üretimin işlemlerini (başlatma, İşi Ver, Teslim Al, iade, aktarım, kapanış, iş verme iptali, eksikle kapatma, telafi, hurda akıbeti) BÜTÜN BAĞLI BELGELERİYLE birlikte geri alır. En yeni işlem üstte: bağımlı işlem önce geri alınır — engeller önceden listelenir, sunucu düğmede yeniden denetler.</div>
          {!geriListe.length ? <div>Geri alınabilecek işlem yok.</div> : (
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}><thead><tr>
              <th style={stk2Hucre}>İşlem</th><th style={stk2Hucre}>Belgeler</th><th style={stk2Hucre}>Engeller</th><th style={stk2Hucre}>Neden</th><th style={stk2Hucre}></th></tr></thead>
              <tbody>{geriListe.map(({ e, g, belgeler }) => {
                const eksik = geriYetkiEksik(e.tur, belgeler);
                const engeller = (g && g.engeller) || [];
                const pasif = kilit || !g || !g.geri_alinabilir || eksik.length > 0;
                return (
                  <tr key={e.islem_id} data-stk2-mh-geri-islem={e.islem_id} data-stk2-mh-geri-tur={e.tur} data-stk2-mh-geri-alinabilir={g ? String(g.geri_alinabilir) : "bilinmiyor"}>
                    <td style={stk2Hucre}>{STK2_ISLEM_TUR_AD[e.tur] || e.tur}{e.atama_id ? ` · ${atamaEtiket(atamaBul(e.atama_id))}` : ""}<div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{new Date(e.olusturma).toLocaleString("tr-TR")} · işlem {e.islem_id}</div></td>
                    <td style={stk2Hucre} data-stk2-mh-geri-belgeler={belgeler.map((f) => f.fis_tur).join(",")}>{belgeler.length ? belgeler.map((f) => <div key={f.fis_id}>{f.fis_no} · {f.fis_tur}{f.fis_iptal ? " (geri alınmış)" : ""}</div>) : "fiş yok"}
                      {e.tur === "hurda_akibet" && <div style={{ fontSize: 11 }}>akıbet hareketi (fiş yok; yalnız son hareket geri alınır)</div>}</td>
                    <td style={stk2Hucre}>{!g ? "okunamadı" : !engeller.length ? <span data-stk2-mh-geri-engel-yok="1">yok</span>
                      : engeller.map((x, i) => <div key={i} data-stk2-mh-geri-engel={x.kod} style={{ color: "var(--erp-void)" }}>{x.kod} · {x.belge}: {x.aciklama}</div>)}
                      {eksik.length > 0 && <div style={{ color: "var(--erp-void)" }}>yetki yok: {eksik.join(", ")}</div>}</td>
                    <td style={stk2Hucre}><select value={geriNeden[e.islem_id] || ""} onChange={(ev) => setGeriNeden({ ...geriNeden, [e.islem_id]: ev.target.value })} style={stk2Girdi}>
                      <option value="">(isteğe bağlı)</option>{(nedenler || []).filter((n) => n.aktif && (n.turler || []).includes("GERI")).map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}</select></td>
                    <td style={stk2Hucre}><button type="button" data-stk2-mh-geri-al={e.islem_id} disabled={pasif} style={stk2Dugme(false, pasif)} onClick={() => geriGonder(e)}>Geri al</button></td></tr>);
              })}</tbody></table>
          )}
          <div style={{ marginTop: 8 }}><label>Açıklama: <input value={aciklama} onChange={(e) => setAciklama(e.target.value)} style={{ ...stk2Girdi, width: 320 }} /></label></div>
          {kesinPayli && <Stk2HkzGeriAlBaglanti key={kesinPayli} islemId={kesinPayli} talepYetkili={yetkiSilme && yetkiTeslim} duzeltmeAc={hkzDuzeltmeAc} />}
        </div>
      )}
    </div>
  );
}
