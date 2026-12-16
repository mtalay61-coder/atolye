// Kasa ve Banka için ortak liste/hareket bileşeni — ikisi de aynı yapıyı (hesap + giriş/çıkış
// hareketleri, türetilmiş bakiye) paylaştığı için tek bir bileşende birleştirilmiştir.
// Kasa/banka satırındaki açıklamadan, satırda zaten görünen parçaları ayıklar (v1.532.0). Otomatik açıklama
// "Tahsilat · New Diamond · Tahsilat (TL Kasa)" biçiminde; cari adı ve işlem tipi satırda rozet olarak duruyor, hesap
// adı ise ekranın başlığı. Geriye kalan (elle yazılmış not, fiş no, kur bilgisi) aynen kalır. Saf; birim testli.
function kasaAciklamaSade(aciklama, cariAdi, tip) {
  if (!aciklama) return "";
  const tekrar = (p) => {
    const x = p.trim();
    if (!x) return true;
    if (cariAdi && x === cariAdi) return true;
    if (tip && x === tip) return true;
    if (/^(Tahsilat|Ödeme|Virman|Giriş|Çıkış)$/.test(x)) return true;
    // Parantez içinde "=" varsa kur bilgisidir ("Ödeme (1.000 ₺, 1 USD = 40 TRY kuruyla)") — gizlenmez (v1.537.0).
    if (/^(Tahsilat|Ödeme)\s*\([^)=]*\)$/.test(x)) return true;
    return false;
  };
  return String(aciklama).split(" · ").filter((p) => !tekrar(p)).join(" · ").trim();
}

// 7b-1 (17 Aralık, M7b1-fk): MASKELİ KASA / BANKA HAREKETİ VE ÇEK. Sunucu yetkisiz kullanıcıya `tutar`ı kaldırıp `gizliAlanlar`a
// yazar. Eskiden `h.tutar` toplamlarda NaN / 0 oluyor, satırda `undefined.toLocaleString` ekranı düşürüyordu. Kural (240 S-2):
// kapsamda tek bir gizli hareket varsa o bakiye / toplam GİZLİ (NaN → "gizli"); gizli satırın tutar hücresi "gizli". Gizli kayıt
// düzenlenmez / silinmez (sunucu KR168 reddeder; formun gizli tutarı 0 ile doldurup kaydetmesi de önlenir). Gizli yoksa yol aynen.
const KASA_GIZLI_NEDENI = "Tutar gizli — bu kaydı yalnız yetkili düzenler";
function kasaTutarGizliMi(x) { return alanGizliMi(x, "tutar"); }
// `hesapBakiyesi` (200) ile aynı kapsam; kapsamda gizli ya da bozuk tutarlı hareket varsa NaN. 7b-1 (17 Aralık, 937): NaN'ın
// NEDENİ (gizli / bozuk) `hesapBakiyeDurumu` ile kaynaktan okunur — NaN tek başına "gizli" demez (gerçek bozuk veri yetki sorunu
// gibi görünmesin).
function hesapBakiyeDurumu(hesap, defter) { return kapsamTutarDurumu((hesap.hareketler || []).filter((h) => defterKapsar(h.defter, defter))); }
function hesapBakiyesiGizliDahil(hesap, defter) {
  return hesapBakiyeDurumu(hesap, defter) !== "tamam" ? NaN : hesapBakiyesi(hesap, defter);
}
// Tutar metni: sonlu sayı → eski biçim aynen; değilse durumun metni (gizli → "gizli", bozuk / nedeni bilinmeyen → "hatalı veri").
function kasaSayiMetni(v, durum) { return Number.isFinite(v) ? v.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : hesaplanamazMetni(durum); }
// Para birimi → durum sözlüğüne bir hesabın durumunu ekler (toplam satırının etiketini kaynaktan bulmak için).
function kasaPBDurumEkle(sozluk, pb, durum) { sozluk[pb] = durumBirlestir(sozluk[pb], durum); }

function HesapListesi({ onHesapGuncelle, giderKartlari, tumHesaplar, onVirman, onHareketGuncelle, hesaplar, birimAdi, ekleAlanlari, onHesapEkle, onHesapSil, onHesapPasifDegistir, onHareketEkle, onHareketSil, cariler, kurlar, showToast, silmeYetkisiVar, silmeGizli }) {
  // Düzenlenen hesabın kimliği ve form içeriği (19 Eylül).
  const [duzenlenen, setDuzenlenen] = useState(null);
  const [duzenForm, setDuzenForm] = useState({});
  const [acikHesap, setAcikHesap] = useState(null);
  // Düzen ikonu detay başlığında (v1.533.0); aynı anda tek hesap açık olduğu için tek ref yeter.
  const hesapDuzenAcRef = useRef(null);
  const duzenBaglami = React.useContext(EkranDuzeniBaglami);
  // İŞLEM PANELİ (kullanıcı, 17 Eylül: "kasa seçildiğinde ilk olarak hareketleri getirsin;
  // hareketlerin üzerinde ödeme, tahsilat, kasalar arası virman yapabileceğimiz işlemler butonu
  // olsun, tıklayınca güzel butonları olsun, oralardan işlem yapalım").
  //
  // Eskiden hesap açılınca EKRANIN ÜSTÜNÜ form kaplıyordu; hareketleri görmek için aşağı kaymak
  // gerekiyordu. Artık önce hareketler geliyor, form ancak bir işlem seçilince açılıyor.
  // null | "tahsilat" | "odeme" | "virman" | "serbest"
  const [islem, setIslem] = useState(null);
  const [virman, setVirman] = useState({ hedef: "", tutar: "", aciklama: "" });
  const [virmanSuruyor, setVirmanSuruyor] = useState(false);
  // Satır içi düzenleme: { hesapId, hareketId, tutar, tarih, aciklama } | null
  const [duzenle, setDuzenle] = useState(null);
  // SAĞ TIK (v1.636.0 — kullanıcı: "sağ mantığını her yer için yapalım"): hareket satırının Düzenle / Sil ikonları satıra
  // sağ tık (uzun basma) menüsünde. `hareketMenu` = { x, y, hesapId, hareket }; silme onayı standart pencerede.
  const [hareketMenu, setHareketMenu] = useState(null);
  const [hareketSilOnay, setHareketSilOnay] = useState(null);
  // Daha önce kullanılmış virman sebepleri + hazır öneriler. Sıra: en son kullanılan önce.
  const virmanSebepOnerileri = (() => {
    const gorulen = [];
    (tumHesaplar || []).forEach((hsp) => {
      (hsp.hareketler || []).forEach((hr) => {
        const x = String(hr.virmanSebebi || "").trim();
        if (x && !gorulen.includes(x)) gorulen.push(x);
      });
    });
    VIRMAN_SEBEPLERI.forEach((x) => { if (!gorulen.includes(x)) gorulen.push(x); });
    return gorulen;
  })();
  const [pbSekme, setPbSekme] = useState("Tümü"); // "Tümü" | "TRY" | "USD" | "EUR" — hesap listesini para birimine göre filtreler
  const [defterFiltre, setDefterFiltre] = useState("Tümü"); // "Tümü" | "Genel" | "Resmi"
  // Sütun bazlı filtre — cari ekstresindeki ile aynı kalıp.
  const [kolonFiltre, setKolonFiltre] = useState({ tarih: "", aciklama: "", giris: "", cikis: "" });
  const kolonFiltreAktif = Object.values(kolonFiltre).some((v) => String(v).trim() !== "");
  // donusturulecekPB: Kasa/banka bakiyesi HER ZAMAN kendi para biriminde (P.Birimi) çevrimsiz değişir.
  // Bu alan SADECE, hareket bir cariye bağlıysa, o cariye HANGİ para biriminde işleneceğini belirler —
  // varsayılan olarak hesabınkiyle aynıdır (dönüşüm yok, cari de aynı tutarı aynı para biriminde alır).
  const [hForm, setHForm] = useState({ yon: "Giriş", tutar: "", aciklama: "", cariId: "", defter: "Genel", donusturulecekPB: null, kur: "", hedefTutar: "" });



  function hareketiKaydet(hesapId, hesapPB) {
    const tutar = parseFloat(hForm.tutar);
    if (!tutar || tutar <= 0) return;
    // Kasa/banka bakiyesi HER ZAMAN bu tutarı, hesabın KENDİ para biriminde, ÇEVRİMSİZ alır — "P.Birimi"
    // zaten hesabın kendisine kilitli olduğu için burada dönüşüme gerek yoktur.
    // "Dönüştürülecek P.Birimi" ve "Kur" İSE SADECE, bir cari seçiliyse, o cariye HANGİ para biriminde
    // ve NE KADAR işleneceğini belirler (kasa tutarından bağımsız, ayrı bir hesap).
    const donusturulecekPB = hForm.donusturulecekPB || hesapPB;
    let cariTutar = tutar;
    let aciklamaEk = "";
    if (hForm.cariId && donusturulecekPB !== hesapPB) {
      // Kullanıcı Kur kutusuna hiç dokunmadıysa, kutuda GÖRÜNEN öneri (aynı hesaplama render'da da
      // yapılıyor) kullanılır — sadece kullanıcı gerçekten BOŞ bırakıp öneri de yoksa kayıt reddedilir.
      // Kur yönü TEK YERDEN (`kurSorusu`): burada ve ekranda ayrı ayrı hesaplansaydı, biri
      // düzeltilip diğeri unutulduğunda tutar sessizce yanlış yazılırdı.
      const soru = kurSorusu(hesapPB, donusturulecekPB, kurlar);
      const kur = hForm.kur !== "" ? parseFloat(hForm.kur) : (soru && soru.onerilen);
      if (!kur || kur <= 0) {
        showToast(`⚠ "1 ${soru ? soru.a : hesapPB} = ? ${soru ? soru.b : donusturulecekPB}" kurunu girin — cariye işlenecek tutar hesaplanamadı`);
        return;
      }
      cariTutar = kurUygula(tutar, kur, soru.bolme);
      aciklamaEk = ` (${tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[hesapPB] || hesapPB}, 1 ${soru.a} = ${kur} ${soru.b} kuruyla)`;
    }
    // KARŞI TARAF ZORUNLU (17 Eylül): cari ya da gider/gelir kartı. Karşılıksız para hareketi
    // kasayı gerçekten değiştirip hiçbir yere yazılmamak demekti; kârlılık da hesaplanamıyordu.
    if (!hForm.cariId && !hForm.giderKartId) {
      showToast((giderKartlari || []).length === 0
        ? "Karşı taraf gerekli: cari seçin ya da Tanımlar'dan gider/gelir kartı açın"
        : "Karşı taraf gerekli: cari ya da gider/gelir kartı seçin");
      return;
    }
    const kart = (giderKartlari || []).find((k) => k.id === hForm.giderKartId) || null;
    onHareketEkle(hesapId, {
      giderKartId: kart ? kart.id : null,
      giderKartAd: kart ? kart.ad : null,
      giderGrubu: kart ? kart.grup : null,
      yon: hForm.yon, tutar,
      aciklama: (hForm.aciklama || "") + (hForm.cariId ? aciklamaEk : ""),
      cariId: hForm.cariId || null, defter: hForm.defter || "Genel",
      cariTutar, cariPB: donusturulecekPB,
    });
    setHForm({ yon: "Giriş", tutar: "", aciklama: "", cariId: "", giderKartId: "", defter: "Genel", donusturulecekPB: null, kur: "", hedefTutar: "" });
  }

  // Farklı para birimlerindeki bakiyeleri TOPLAMAK anlamsız olduğu için (1 USD ≠ 1 ₺), genel toplam
  // TEK bir sayı yerine, her para birimi için AYRI AYRI gösterilir.
  const paraBirimiToplamlari = {};
  const paraBirimiDurumlari = {};   // 7b-1 (937): toplam hesaplanamazsa nedeni (gizli / bozuk)
  hesaplar.forEach((h) => {
    const pb = h.paraBirimi || "TRY";
    paraBirimiToplamlari[pb] = (paraBirimiToplamlari[pb] || 0) + hesapBakiyesiGizliDahil(h);   // 7b-1: gizli hesap → toplam gizli
    kasaPBDurumEkle(paraBirimiDurumlari, pb, hesapBakiyeDurumu(h));
  });

  return (
    <div>
      <SagTikMenusu konum={hareketMenu} onKapat={() => setHareketMenu(null)} veri="kasa-hareket"
        baslik={hareketMenu ? `HAREKET · ${hareketMenu.hareket.tarih || ""} · ${kasaTutarGizliMi(hareketMenu.hareket) ? GIZLI_HUCRE : (hareketMenu.hareket.tutar || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}` : ""}
        ogeler={hareketMenu ? [
          // 7b-1: gizli tutarlı harekette düzenle / sil yerine neden (form gizli tutarı boş / 0 ile kaydederdi).
          { k: "gizli-not", etiket: KASA_GIZLI_NEDENI, ikon: Lock, pasif: true, gizli: !kasaTutarGizliMi(hareketMenu.hareket) },
          { k: "duzenle", etiket: "Düzenle", ikon: Pencil, gizli: !!hareketMenu.hareket.virmanMi || !!silmeGizli || kasaTutarGizliMi(hareketMenu.hareket),
            onClick: () => { const hr = hareketMenu.hareket; setDuzenle({ hesapId: hareketMenu.hesapId, hareketId: hr.id, tutar: String(hr.tutar || ""), tarih: hr.tarih || "", aciklama: hr.aciklama || "" }); } },
          { k: "virman-not", etiket: "Virman düzenlenmez — silip yeniden yapın", ikon: Lock, pasif: true, gizli: !hareketMenu.hareket.virmanMi },
          { ayrac: true },
          // KISIT (v1.689): onay sistemi kapalıyken yetkisiz kullanıcı silme/düzenleme düğmesini hiç görmez.
          { k: "sil", gizli: !!silmeGizli || kasaTutarGizliMi(hareketMenu.hareket), etiket: silmeYetkisiVar === false ? "Silme isteği gönder" : "Sil", ikon: Trash2, renk: "var(--erp-warn)",
            baslik: silmeYetkisiVar === false ? "Silme yetkiniz yok — istek yönetici onayına gönderilir" : "Satırda onay istenir",
            onClick: () => setHareketSilOnay({ hesapId: hareketMenu.hesapId, id: hareketMenu.hareket.id }) },
        ] : []} />
      {/* Silme onayı projenin standart penceresi (140 SilOnayPenceresi) — eski çöp kutusu ikonuyla aynı akış. */}
      <SilOnayPenceresi acik={!!hareketSilOnay} baslik={silmeYetkisiVar === false ? "Silme yetkiniz yok — istek yönetici onayına gönderilir" : "Bu hareketi sil"}
        onKapat={() => setHareketSilOnay(null)} onConfirm={() => { const o = hareketSilOnay; setHareketSilOnay(null); if (o) onHareketSil(o.hesapId, o.id); }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {Object.keys(paraBirimiToplamlari).length === 0 ? (
            <span style={{ fontSize: 13, color: "var(--erp-text-2)" }}>Toplam {birimAdi.toLocaleLowerCase("tr-TR")} bakiyesi: <span className="mono" style={{ fontWeight: 700 }}>0 ₺</span></span>
          ) : (
            Object.entries(paraBirimiToplamlari).map(([pb, toplam]) => (
              <span key={pb} style={{ fontSize: 13, color: "var(--erp-text-2)" }}>
                {pb}:{" "}
                <span className="mono" style={{ fontWeight: 700, color: toplam >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                  {kasaSayiMetni(toplam, paraBirimiDurumlari[pb])} {PARA_SEMBOLU[pb] || pb}
                </span>
              </span>
            ))
          )}
        </div>
        {/* YENİ KASA / BANKA DÜĞMESİ KALKTI (v1.744.35 — kullanıcı: "kasa banka açma işlerimizi [Ödeme & Tahsilat'ta] kasanın
            yanına ekleme tuşu ekleyerek yapabiliriz"): hesap, ödeme şeklinin Kasa / Banka satırındaki + ile açılır (260). */}
      </div>


      {(() => {
        // Hesaplarda GEÇEN her para birimi için bir sekme gösterilir — sadece bir tanesi varsa (örn.
        // hep TRY), sekme çubuğu gösterilmez, çünkü seçecek bir şey yoktur.
        const mevcutPBler = Array.from(new Set(hesaplar.map((h) => h.paraBirimi || "TRY")));
        if (mevcutPBler.length <= 1) return null;
        return (
          <div style={{ display: "flex", gap: 5, marginBottom: 12, flexWrap: "wrap" }}>
            {["Tümü", ...mevcutPBler].map((pbSek) => {
              const sayi = pbSek === "Tümü" ? hesaplar.length : hesaplar.filter((h) => (h.paraBirimi || "TRY") === pbSek).length;
              const aktif = pbSekme === pbSek;
              return (
                <button
                  key={pbSek}
                  type="button"
                  onClick={() => setPbSekme(pbSek)}
                  style={{
                    padding: "5px 12px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                    border: `1.5px solid ${aktif ? MUHASEBE_RENK : "var(--erp-border)"}`,
                    background: aktif ? alfaEkle(MUHASEBE_RENK, "1A") : "#fff",
                    color: aktif ? MUHASEBE_RENK : "var(--erp-text-2)",
                  }}
                >
                  {pbSek} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {(() => {
        // Pasif hesaplar listenin SONUNDA, soluk gösterilir. Ayrı bir sekmeye taşımak yerine burada
        // tutuluyor çünkü kasa/banka sayısı azdır ve bakiyelerini görmek çoğu zaman hâlâ gerekir.
        const pbUygun = pbSekme === "Tümü" ? hesaplar : hesaplar.filter((h) => (h.paraBirimi || "TRY") === pbSekme);
        const gorunenHesaplar = [...pbUygun.filter((h) => !h.pasif), ...pbUygun.filter((h) => h.pasif)];
        if (gorunenHesaplar.length === 0) {
          return <EmptyState text={hesaplar.length === 0 ? `Henüz tanımlı ${birimAdi.toLocaleLowerCase("tr-TR")} yok.` : `${pbSekme} para biriminde ${birimAdi.toLocaleLowerCase("tr-TR")} yok.`} />;
        }
        // ---- USTA/DETAY (master-detail) DÜZENİ ----
        // Önceki düzende her hesap bir akordeon karttı: hesabı açmak listeyi aşağı itiyor, ikinci bir
        // hesaba bakmak için öncekini kapatmak gerekiyordu. Muhasebe ekranlarında asıl iş "listede
        // gez, seçilende çalış" olduğu için liste SOLDA sabit kalır, seçilen hesabın hareket ve
        // formu SAĞDA açılır. Liste kendi içinde kayar; altındaki dipnot satırı para birimi bazlı
        // toplamı ekrandan hiç kaybettirmez.
        const seciliHesap = gorunenHesaplar.find((h) => h.id === acikHesap) || null;
        // Dipnot toplamları GÖRÜNEN (filtrelenmiş) hesaplara göre hesaplanır — üstteki genel toplam
        // tüm hesapları kapsar; ikisi bilerek farklıdır, çünkü kullanıcı bir para birimi sekmesi
        // seçtiğinde "şu an baktığım listenin toplamı" bilgisini bekler.
        const gorunenPBToplamlari = {};
        const gorunenPBDurumlari = {};   // 7b-1 (937)
        gorunenHesaplar.forEach((h) => {
          const pbx = h.paraBirimi || "TRY";
          gorunenPBToplamlari[pbx] = (gorunenPBToplamlari[pbx] || 0) + hesapBakiyesiGizliDahil(h);   // 7b-1
          kasaPBDurumEkle(gorunenPBDurumlari, pbx, hesapBakiyeDurumu(h));
        });

        return (
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          {/* ---------- SOL PANEL: hesap listesi ---------- */}
          <div style={{ width: 300, minWidth: 260, flexShrink: 0, background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderBottom: "1px solid var(--erp-line-soft)", background: "var(--erp-panel)" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", flex: 1 }}>{birimAdi} Listesi</span>
              <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-3)" }}>{gorunenHesaplar.length} kayıt</span>
            </div>

            <div style={{ maxHeight: 520, overflowY: "auto" }}>
              {gorunenHesaplar.map((h) => {
                const bakiye = hesapBakiyesiGizliDahil(h);   // 7b-1: gizli hareket → "gizli"
                const pb = h.paraBirimi || "TRY";
                const sembol = PARA_SEMBOLU[pb] || pb;
                const secili = acikHesap === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    data-hesap-satir={h.id}
                    onClick={() => setAcikHesap(secili ? null : h.id)}
                    title={[h.ad, h.banka, h.iban].filter(Boolean).join(" · ")}
                    style={{
                      width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "8px 10px",
                      background: secili ? alfaEkle(MUHASEBE_RENK, "14") : "transparent",
                      borderLeft: `3px solid ${secili ? MUHASEBE_RENK : "transparent"}`,
                      borderTop: "none", borderRight: "none", borderBottom: "1px solid var(--erp-head)",
                      cursor: "pointer", textAlign: "left",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* Hesap adı KIRPILMAZ: iki satıra sarar. Kırpılan adlar ("ARİF ULUĞ …" gibi)
                          birbirinden ayırt edilemez hale gelir — bir muhasebe listesinde bu ciddi bir kusurdur. */}
                      <div style={{ fontSize: 12, fontWeight: secili ? 700 : 600, color: h.pasif ? "var(--erp-text-3)" : "var(--erp-text)", lineHeight: 1.3, overflowWrap: "anywhere" }}>
                        {h.ad}
                        {h.pasif && (
                          <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-purple)", background: "#6B4E8A18", padding: "1px 5px", borderRadius: "var(--erp-r-pill)", marginLeft: 5 }}>pasif</span>
                        )}
                      </div>
                      {(h.banka || h.iban) && (
                        <div className="mono" style={{ fontSize: 9, color: "var(--erp-text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {[h.banka, h.iban].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: bakiye === 0 ? "var(--erp-border)" : bakiye > 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                        {kasaSayiMetni(bakiye, hesapBakiyeDurumu(h))}
                      </div>
                      <div className="mono" style={{ fontSize: 9, color: "var(--erp-text-3)" }}>{sembol}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ---- DİPNOT TOPLAM SATIRI ----
                Liste ne kadar uzun olursa olsun kaydırmadan etkilenmez; her para birimi ayrı satırdır
                (farklı para birimlerini toplamak anlamsız olurdu). */}
            <div style={{ borderTop: "2px solid var(--erp-line-soft)", background: "var(--erp-panel)", padding: "6px 10px" }}>
              {Object.keys(gorunenPBToplamlari).length === 0 ? (
                <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>—</span>
              ) : (
                Object.entries(gorunenPBToplamlari).map(([pbx, tp]) => (
                  <div key={pbx} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text-2)" }}>Toplam {pbx}</span>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: tp >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                      {/* 7b-1 (937): bu dipnot toplamı bağlanmamıştı — gizli hesapta "NaN" yazıyordu. */}
                      {kasaSayiMetni(tp, gorunenPBDurumlari[pbx])} {PARA_SEMBOLU[pbx] || pbx}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ---------- SAĞ PANEL: seçili hesabın detayı ---------- */}
          <div style={{ flex: 1, minWidth: 320 }}>
            {!seciliHesap && (
              <EmptyState text={`Soldan bir ${birimAdi.toLocaleLowerCase("tr-TR")} seçin — hareketleri, bakiyesi ve hareket girişi burada açılır.`} />
            )}
            {gorunenHesaplar.filter((h) => h.id === acikHesap).map((h) => {
              // 7b-1: defter kapsamında gizli hareket varsa o bakiye gizli.
              const bakiye = hesapBakiyesiGizliDahil(h);
              const genelBakiye = hesapBakiyesiGizliDahil(h, "Genel");
              const resmiBakiye = hesapBakiyesiGizliDahil(h, "Resmi");
              const pb = h.paraBirimi || "TRY";
              const sembol = PARA_SEMBOLU[pb] || pb;
              // Sağ panelde detay HER ZAMAN açıktır (seçim zaten "açmak" demektir) — aşağıdaki
              // gövde, akordeon sürümünden DEĞİŞTİRİLMEDEN devralındığı için bu bayrak korunur.
              const acik = true;
              return (
                <div key={h.id} style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
                  {/* TEK ÜST ŞERİT (v1.533.0): sipariş / cari / ürün kartıyla aynı mor şerit; ✎ · pasif · 🗑 · düzen küçük ikon. */}
                  <div data-hesap-ust-serit={h.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "8px 10px", margin: "10px 12px 0", background: "#EDE7F2", border: "1px solid #C9B3D9", borderRadius: "var(--erp-r-md)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, overflowWrap: "anywhere" }}>
                        {h.ad}
                        <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text-2)", background: "var(--erp-border-2)", padding: "1px 6px", borderRadius: "var(--erp-r-pill)", marginLeft: 6 }}>
                          {pb}
                        </span>
                      </div>
                      {(h.banka || h.iban) && (
                        <div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{[h.banka, h.iban].filter(Boolean).join(" · ")}</div>
                      )}
                      <div className="mono" style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 2 }}>
                        Genel: {kasaSayiMetni(genelBakiye, hesapBakiyeDurumu(h, "Genel"))} {sembol} · Resmi: {kasaSayiMetni(resmiBakiye, hesapBakiyeDurumu(h, "Resmi"))} {sembol}
                      </div>
                    </div>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 16, color: bakiye >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                      {kasaSayiMetni(bakiye, hesapBakiyeDurumu(h))} {sembol}
                    </span>
                    {duzenlenen !== h.id && (
                      <button type="button" className="btn-ikon" data-hesap-duzenle-ac={h.id} data-kart-eylem="duzenle" title={`${birimAdi} adını / bilgilerini düzenle`}
                        onClick={() => {
                          const form = {};
                          ekleAlanlari.forEach((a2) => { form[a2.key] = h[a2.key] || ""; });
                          setDuzenForm(form);
                          setDuzenlenen(h.id);
                        }}>
                        <Pencil size={14} />
                      </button>
                    )}
                    {/* Kart kalıbı: düzenlemede yalnız Kaydet · Vazgeç — pasif ve sil de gizli. */}
                    {duzenlenen !== h.id && (
                    <button type="button" className="btn-ikon" data-kart-eylem="pasif" data-hesap-pasif={h.id}
                      title={h.pasif ? `${birimAdi}'ı yeniden kullanıma aç` : `${birimAdi}'ı pasife al — hareketleri durur, yeni işlemde seçilemez`}
                      onClick={() => onHesapPasifDegistir(h.id, !h.pasif)}
                      style={{ color: h.pasif ? "var(--erp-primary)" : "var(--erp-purple)" }}>
                      {h.pasif ? <Check size={14} /> : <Archive size={14} />}
                    </button>
                    )}
                    {/* Hareketli hesap silinemez: ikon hiç çıkmaz (v1.537.0) — önce onay penceresi "silinemez" başlığı ve kırmızı
                        Sil düğmesiyle açılıyor, sonra reddediliyordu. Neden silinemediği ipucunda. */}
                    {duzenlenen !== h.id && (h.hareketler || []).length > 0 && (
                      <span className="btn-ikon" title={`${birimAdi} silinemez — ${(h.hareketler || []).length} hareket kayıtlı`} style={{ opacity: 0.35, cursor: "not-allowed" }}><Trash2 size={14} /></span>
                    )}
                    {duzenlenen !== h.id && (h.hareketler || []).length === 0 && !silmeGizli && (
                      <SilOnayButonu kartEylemi
                        onConfirm={() => onHesapSil(h.id)}
                        boyut={14}
                        baslikNormal={
                          (h.hareketler || []).length > 0
                            ? `${birimAdi} silinemez — ${(h.hareketler || []).length} hareket kayıtlı`
                            : silmeYetkisiVar === false
                              ? `${birimAdi}'ı sil (yönetici onayına gider)`
                              : `${birimAdi}'ı sil`
                        }
                      />
                    )}
                    {duzenBaglami && duzenBaglami.yetkili && (
                      <button type="button" className="btn-ikon" data-duzen-ac={birimAdi === "Kasa" ? "kasaDetay" : "bankaDetay"} title="Ekran düzeni — bölümleri sırala, genişliğini ayarla, gizle"
                        onClick={() => { if (hesapDuzenAcRef.current) hesapDuzenAcRef.current(); }}>
                        <LayoutGrid size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAcikHesap(null)}
                      title="Seçimi kaldır"
                      style={{ border: "1px solid var(--erp-line-soft)", background: "#fff", borderRadius: "var(--erp-r-md)", padding: "4px 6px", cursor: "pointer", color: "var(--erp-text-2)", display: "flex", flexShrink: 0 }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                    {/* KÜÇÜK EYLEMLER ÜST ŞERİTTE (v1.533.0 — kullanıcı: "altta sil, pasife al, düzenle daha ufalsın; daha önce
                        yaptıklarımızdan kontrol et"): cari/ürün kartındaki gibi ✎ · pasif · 🗑 başlıkta ikon. Burada yalnız
                        düzenleme açıkken ad/banka/IBAN kutuları ve Kaydet · Vazgeç kalıyor. ŞERİDİN HEMEN ALTINDA (v1.537.0 — son denetim):
                        önce hareket tablosunun en altındaydı; uzun listede ✎ basınca üstte hiçbir şey değişmiyor gibi görünüyordu. */}
                    {duzenlenen === h.id && (
                    <div data-hesap-duzenle-formu="1" style={{ ...MOR_SERIT_STIL, margin: "8px 12px 0", padding: "6px 10px", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      {/* DÜZENLEME (kullanıcı, 19 Eylül: "banka listesi düzenleme olsun"). Hesap
                          adı, banka ve IBAN yanlış girildiğinde tek yol hesabı silip yeniden
                          açmaktı — hareketi olan hesap silinemediği için bu da mümkün değildi;
                          yanlış ad kalıcı oluyordu. Para birimi düzenlenmiyor: hareketler o
                          birimde yazıldı, sonradan değiştirmek geçmişi yanlış gösterirdi. */}
                        <>
                          {ekleAlanlari.map((a2) => (
                            <input key={a2.key} value={duzenForm[a2.key] || ""}
                              data-hesap-duzenle={a2.key}
                              placeholder={a2.placeholder}
                              onChange={(e) => setDuzenForm({ ...duzenForm, [a2.key]: e.target.value })}
                              style={{ padding: "5px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, width: 150 }} />
                          ))}
                          <button data-kart-eylem="kaydet" title="Kaydet · Ctrl+S" type="button" className="btn-primary btn-save" style={{ fontSize: 12, padding: "5px 12px", marginLeft: "auto" }}
                            onClick={() => { if (onHesapGuncelle) onHesapGuncelle(h.id, duzenForm); setDuzenlenen(null); }}>
                            Kaydet
                          </button>
                          <button type="button" className="btn-ghost" data-kart-eylem="vazgec" title="Vazgeç · Esc" style={{ fontSize: 12, padding: "5px 12px" }}
                            onClick={() => setDuzenlenen(null)}>Vazgeç</button>
                        </>
                    </div>
                    )}
                {/* EKRAN DÜZENİ (v1.533.0 — kullanıcı: "Kasada da ekran düzenleme olsun"): işlem düğmeleri + formlar ve hareket
                    listesi iki blok; düzen ikonu başlık şeridinde. Kasa ve banka ayrı düzen tutar. */}
                <DuzenAlani ekran={birimAdi === "Kasa" ? "kasaDetay" : "bankaDetay"} aralik={0} acRef={hesapDuzenAcRef} disIkon bloklar={[
                { id: "islem", ad: "İşlem düğmeleri ve formlar", icerik: (<>
                {/* İŞLEM ÇUBUĞU: hesap açılınca görünen ilk şey. Form seçilen işleme göre açılıyor. */}
                {/* HESAPLAR ARASI AKTARIM (v1.744.35 — kullanıcı: önce "virmanı cari içerisinden yapalım, buradan kaldıralım",
                    ardından "kasa–banka ve hesaplar arası para aktarımını da arayüzde erişilebilir bırak; cari virmanından ayrı,
                    açık isimli bir işlem olsun"). Cari virmanı (cariden cariye, kasa yok) Ödeme & Tahsilat'ta (337); burada
                    şirket içi para yer değiştirmesi (kasadan bankaya, bankadan kasaya, hesaptan hesaba). Kayıt ve fiş aynı
                    (VRM); yalnız ad açık. Veri öznitelikleri (data-islem="virman", data-virman-*) testler için aynı kaldı. */}
                {acik && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: "10px 12px 0" }}>
                    {[
                      // RENKLER HAREKET_TIPI_RENK'TEN (v1.535.0 — kullanıcı: "Ödeme, tahsilat renkleri var, butonları o renge
                      // boyayalım"): satırdaki Tahsilat/Ödeme rozeti ve cari kartındaki fiş düğmeleriyle aynı renk.
                      // SİMGELİ (v1.618.0): HAREKET_TIPI_IKON — cari kartı ve sipariş kartıyla aynı simgeler.
                      // HAREKET GİRİŞİ KALDIRILDI (v1.674.0 — kullanıcı: "kasa banka ekranında hareket girmesin, ödeme ve
                      // tahsilatta giriliyor"). Tahsilat / ödeme / gelir-gider kartı girişi Ödeme & Tahsilat'ta; burada yalnız
                      // hesaplar arası VİRMAN kaldı (şirket içi para yer değiştirmesi, karşı tarafı yok).
                      { k: "virman", ad: "Hesaplar arası aktarım", ikon: "Virman", ipucu: "Kasa ↔ banka / hesaptan hesaba para aktarımı — cari etkilenmez (cariden cariye virman: Ödeme & Tahsilat › Cari virmanı)", renk: "var(--erp-info)" },
                    ].map((x) => (
                      <button
                      key={x.k} type="button" data-islem={x.k} title={x.ipucu}
                        onClick={() => {
                          setIslem(islem === x.k ? null : x.k);
                          // Yön işleme göre kilitleniyor: kullanıcı ayrıca "Giriş/Çıkış" seçmesin.
                          if (x.k === "tahsilat") setHForm((f) => ({ ...f, yon: "Giriş" }));
                          if (x.k === "odeme") setHForm((f) => ({ ...f, yon: "Çıkış" }));
                        }}
                        style={{ padding: "8px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 700, cursor: "pointer",
                          display: "inline-flex", alignItems: "center", gap: 6,
                          // Seçili değilken çerçeve + yazı kendi renginde, seçiliyken dolu (renk zemin, beyaz yazı).
                          border: `1.5px solid ${x.renk}`,
                          background: islem === x.k ? x.renk : alfaEkle(x.renk, "0F"),
                          color: islem === x.k ? "#fff" : x.renk }}>
                        <HareketIkonu tip={x.ikon} size={16} /> {x.ad}
                      </button>
                    ))}
                  </div>
                )}

                {acik && islem === "virman" && (
                  <div data-virman-formu="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", padding: "10px 12px" }}>
                    {/* VİRMAN: bu hesaptan ÇIKIŞ, hedef hesaba GİRİŞ — tek işlem, iki kayıt, aynı
                        bağ kimliği. Cari yok: para şirket içinde yer değiştiriyor. Para birimi
                        farklıysa hedefe yazılacak tutar ayrıca soruluyor (kur burada tahmin
                        edilmiyor; gerçekte kaç para geçtiğini kullanıcı bilir). */}
                    <Field label="Nereye">
                      <select value={virman.hedef} data-virman-hedef="1" onChange={(e) => setVirman({ ...virman, hedef: e.target.value })} style={inputStyle}>
                        <option value="">Seçin…</option>
                        {(tumHesaplar || []).filter((x) => x.id !== h.id && !x.pasif).map((x) => (
                          <option key={x.id} value={x.id}>{x.ad} ({x.paraBirimi || "TRY"})</option>
                        ))}
                      </select>
                    </Field>
                    <Field label={`Tutar (${sembol})`}>
                      <input type="number" min="0" step="any" value={virman.tutar} data-virman-tutar="1"
                        onChange={(e) => setVirman({ ...virman, tutar: e.target.value })} style={{ ...inputStyle, width: 120 }} />
                    </Field>
                    {(() => {
                      const hedefHesap = (tumHesaplar || []).find((x) => x.id === virman.hedef);
                      const hedefPB = hedefHesap ? (hedefHesap.paraBirimi || "TRY") : pb;
                      if (!hedefHesap || hedefPB === pb) return null;
                      // KUR ÇEVİRİCİ (kullanıcı, 17 Eylül: "virmanda kur çevirmek için kur
                      // çeviricimiz vardı, onu kullanalım"). Cari ödeme/tahsilatındaki ile AYNI
                      // yardımcılar: `kurSorusu` yönü ve öneriyi verir, `kurUygula` uygular.
                      // Kur yazınca hedef tutar, hedef tutar yazınca kur hesaplanıyor — iki kutu
                      // birbirini besliyor; kullanıcı hangisini biliyorsa onu giriyor.
                      const soru = kurSorusu(pb, hedefPB, kurlar);
                      const girilen = parseFloat(virman.tutar) || 0;
                      const kurDeger = virman.kur !== undefined && virman.kur !== ""
                        ? virman.kur
                        : (soru && soru.onerilen != null ? String(soru.onerilen) : "");
                      return (
                        <>
                          <Field label={soru ? `Kur (1 ${soru.a} = ? ${soru.b})` : "Kur"}>
                            <input type="number" min="0" step="any" value={kurDeger} data-virman-kur="1"
                              onChange={(e) => {
                                const k = e.target.value;
                                const sayi = parseFloat(k);
                                setVirman({
                                  ...virman, kur: k,
                                  hedefTutar: (girilen > 0 && sayi > 0) ? String(kurUygula(girilen, sayi, soru.bolme)) : virman.hedefTutar,
                                });
                              }}
                              style={{ ...inputStyle, width: 110 }} />
                          </Field>
                          <Field label={`Hedefe geçen (${hedefPB})`}>
                            <input type="number" min="0" step="any"
                              value={virman.hedefTutar !== undefined && virman.hedefTutar !== ""
                                ? virman.hedefTutar
                                : ((girilen > 0 && parseFloat(kurDeger) > 0) ? String(kurUygula(girilen, parseFloat(kurDeger), soru.bolme)) : "")}
                              data-virman-hedef-tutar="1"
                              onChange={(e) => {
                                const h2 = e.target.value;
                                const sayi = parseFloat(h2);
                                // Hedef tutardan kuru geri hesapla: kullanıcı bankadan gelen gerçek
                                // tutarı biliyorsa kuru elle bulmak zorunda kalmasın.
                                let yeniKur = virman.kur;
                                if (girilen > 0 && sayi > 0 && soru) {
                                  const oran = soru.bolme ? girilen / sayi : sayi / girilen;
                                  yeniKur = String(Math.round(oran * 10000) / 10000);
                                }
                                setVirman({ ...virman, hedefTutar: h2, kur: yeniKur });
                              }}
                              style={{ ...inputStyle, width: 120 }} />
                          </Field>
                        </>
                      );
                    })()}
                    {/* VİRMAN SEBEBİ (kullanıcı, 17 Eylül: "virman sebebi seçilsin, örnek döviz
                        bozdurma gibi"). Sebep seçmek zorunlu: ay sonunda "bu 480.000 ₺ neden USD
                        kasasına gitti" sorusunun cevabı açıklama kutusunun serbest metnine
                        kalmasın. Liste kısa ve atölyenin gerçek işlerinden: uzun liste seçimi
                        yavaşlatır, kimse okumaz. "Diğer" seçilirse açıklama zorunlu olur. */}
                    {/* SEBEP — ÖĞRENEN LİSTE (kullanıcı, 17 Eylül: "tanımlara değil, bir kere girilen
                        kaydı hatırlasın, sonrasında o kayıt çıksın ve başka kayıt da girilebilsin").
                        Sabit liste değil: serbest yazılıyor, daha önce yazılanlar öneri olarak
                        çıkıyor. Öneriler AYRI BİR YERDE TUTULMUYOR — geçmiş virman hareketlerinin
                        `virmanSebebi` alanından toplanıyor. Kayıtların kendisi hafıza; ayrı liste
                        tutmak onu güncel tutma derdi getirirdi. Birkaç hazır öneri de var, ilk
                        kullanımda liste boş kalmasın diye. */}
                    <Field label="Sebep">
                      <input value={virman.sebep || ""} data-virman-sebep="1" list="virman-sebep-onerileri"
                        placeholder="Döviz bozdurma…"
                        onChange={(e) => setVirman({ ...virman, sebep: e.target.value })} style={{ ...inputStyle, width: 190 }} />
                      <datalist id="virman-sebep-onerileri">
                        {virmanSebepOnerileri.map((x) => <option key={x} value={x} />)}
                      </datalist>
                    </Field>
                    <Field label="Açıklama">
                      <input value={virman.aciklama} data-virman-aciklama="1" placeholder="Opsiyonel"
                        onChange={(e) => setVirman({ ...virman, aciklama: e.target.value })} style={{ ...inputStyle, width: 180 }} />
                    </Field>
                    <button className="btn-primary" data-virman-kaydet="1" disabled={virmanSuruyor}
                      onClick={async () => {
                        const tutar = parseFloat(virman.tutar);
                        const hedefHesap = (tumHesaplar || []).find((x) => x.id === virman.hedef);
                        if (!hedefHesap) return showToast("Hedef hesabı seçin");
                        if (!tutar || tutar <= 0) return showToast("Tutar girin");
                        if (!String(virman.sebep || "").trim()) return showToast("Virman sebebini yazın (örn. döviz bozdurma)");
                        const hedefPB = hedefHesap.paraBirimi || "TRY";
                        const soru2 = hedefPB === pb ? null : kurSorusu(pb, hedefPB, kurlar);
                        const kurSayisi = parseFloat(virman.kur !== undefined && virman.kur !== ""
                          ? virman.kur : (soru2 && soru2.onerilen));
                        const hedefTutar = hedefPB === pb
                          ? tutar
                          : (parseFloat(virman.hedefTutar) || (kurSayisi > 0 ? kurUygula(tutar, kurSayisi, soru2.bolme) : 0));
                        if (!hedefTutar || hedefTutar <= 0) return showToast(`Hedefe geçen tutarı girin (${hedefPB})`);
                        // Sonuç beklenir (v1.736.0): sunucu fişi kesemezse form dolu kalır; beklerken düğme kapalı.
                        setVirmanSuruyor(true);
                        let ok;
                        try {
                          ok = await onVirman({
                            kaynak: { tur: birimAdi === "Kasa" ? "kasa" : "banka", id: h.id, ad: h.ad, tutar },
                            hedef: { tur: hedefHesap.tur, id: hedefHesap.id, ad: hedefHesap.ad, tutar: hedefTutar },
                            sebep: String(virman.sebep || "").trim(),
                            aciklama: virman.aciklama,
                          });
                        } finally { setVirmanSuruyor(false); }
                        if (ok === false) return;
                        setVirman({ hedef: "", tutar: "", aciklama: "", sebep: "" });
                        setIslem(null);
                      }}
                      style={{ padding: "8px 14px", fontSize: 13 }}>
                      Aktarımı Kaydet
                    </button>
                  </div>
                )}

                {acik && (
                  <div style={{ padding: "6px 12px 0", fontSize: 11, color: "var(--erp-text-3)" }}>
                    Tahsilat, ödeme ve gelir/gider kaydı Ödeme & Tahsilat › Tahsilat / Ödeme gir ekranından girilir.
                  </div>
                )}
                {false && acik && islem && islem !== "virman" && (
                  <div style={{ padding: "0 12px 12px" }}>
                    {(() => {
                      // "P.Birimi" HER ZAMAN bu hesabın kendi para birimidir (sabit) — kasa/banka
                      // bakiyesi HER ZAMAN bu para biriminde, çevrimsiz değişir. "Dönüştürülecek
                      // P.Birimi" + "Kur" İSE SADECE, bir Cari seçiliyse, o cariye HANGİ para biriminde
                      // ve NE KADAR ("Hesaba İşlecek Tutar/P.Birimi") işleneceğini belirler — kasanın
                      // kendi tutarından tamamen ayrı, ikinci bir hesaptır.
                      const cariSeciliMi = !!hForm.cariId;
                      const donusturulecekPB = hForm.donusturulecekPB || pb;
                      const cevrimVarMi = cariSeciliMi && donusturulecekPB !== pb;
                      const kurSoru = cevrimVarMi ? kurSorusu(pb, donusturulecekPB, kurlar) : null;
                      const kurGosterilecek = cevrimVarMi ? (hForm.kur !== "" ? hForm.kur : (kurSoru && kurSoru.onerilen != null ? kurSoru.onerilen : "")) : 1;
                      const girilenTutar = parseFloat(hForm.tutar);
                      const hesabaIslecekTutar = cariSeciliMi && girilenTutar > 0 && parseFloat(kurGosterilecek) > 0
                        ? (cevrimVarMi ? kurUygula(girilenTutar, parseFloat(kurGosterilecek), kurSoru.bolme) : girilenTutar)
                        : null;
                      return (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 10, background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10 }}>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            Yön
                            <select value={hForm.yon} onChange={(e) => setHForm({ ...hForm, yon: e.target.value })} style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}>
                              <option value="Giriş">Giriş (+)</option>
                              <option value="Çıkış">Çıkış (−)</option>
                            </select>
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            {/* KARŞI TARAF (17 Eylül): "Cari (opsiyonel)" idi. Ödeme/tahsilatta cari
                                ZORUNLU (v1.314.0); serbest kayıtta ise karşı taraf GİDER/GELİR KARTI
                                olabiliyor. Kart seçimi aşağıda; ikisinden biri dolu olmalı. */}
                            {islem === "serbest" ? "Cari (kart seçerseniz boş bırakın)" : "Cari"}
                            {/* ARAMALI (v1.622.0): cari listesi uzadıkça açılır liste içinden çıkılmıyordu. */}
                            <CariSecici cariler={secilebilirler(cariler, hForm.cariId)} deger={hForm.cariId} kucuk minGenislik={190} veriAdi="data-kasa-cari"
                              onDegis={(id) => setHForm({ ...hForm, cariId: id, giderKartId: id ? "" : hForm.giderKartId })} />
                          </label>
                          {/* GİDER / GELİR KARTI — kira, elektrik, personel gibi alışı olmayan
                              kalemler. Karşı tarafı olmayan para hareketi bırakmamak için:
                              cari yoksa kart, kart yoksa cari. */}
                          {(giderKartlari || []).length > 0 && (
                            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                              Gider / gelir kartı
                              <select value={hForm.giderKartId || ""} data-gider-kart-sec="1"
                                onChange={(e) => setHForm({ ...hForm, giderKartId: e.target.value, cariId: e.target.value ? "" : hForm.cariId })}
                                style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, minWidth: 150 }}>
                                <option value="">Seçin…</option>
                                {(giderKartlari || []).map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
                              </select>
                            </label>
                          )}
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            Tutar
                            <input
                              type="number" step="any" min="0"
                              value={hForm.tutar}
                              onChange={(e) => setHForm({ ...hForm, tutar: e.target.value })}
                              title="Bu tutar, hesabın kendi para biriminde (P.Birimi), ÇEVRİMSİZ olarak kasa/banka bakiyesine işlenir"
                              style={{ width: 85, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                            />
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            P.Birimi
                            <select value={pb} disabled title="Bu hesabın kendi para birimi — sabittir, değiştirilemez. Tutar bu para biriminde kasaya işlenir." style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, background: "var(--erp-panel-2)", color: "var(--erp-text-2)" }}>
                              <option value={pb}>{pb}</option>
                            </select>
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: cariSeciliMi ? "var(--erp-text-2)" : "var(--erp-border)", fontWeight: 600 }}>
                            Dönüştürülecek P.Birimi
                            <select
                              value={donusturulecekPB}
                              disabled={!cariSeciliMi}
                              onChange={(e) => setHForm({ ...hForm, donusturulecekPB: e.target.value === pb ? null : e.target.value, kur: "", hedefTutar: "" })}
                              title={cariSeciliMi ? "Seçili cariye HANGİ para biriminde işleneceğini seçin — kasanınkinden farklıysa Kur ile çevrilir" : "Önce bir Cari seçin"}
                              style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, background: cariSeciliMi ? "#fff" : "var(--erp-panel-2)" }}
                            >
                              {MUHASEBE_PARA_BIRIMLERI.map((mpb) => <option key={mpb} value={mpb}>{mpb}</option>)}
                            </select>
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            {/* SORU HER ZAMAN DÖVİZ ÜZERİNDEN: "1 EUR = ? TRY". Ters yön
                                (1 TRY = 0,0179 EUR) kimsenin kafasında öyle durmuyor. */}
                            Kur (1 {kurSoru ? kurSoru.a : pb} = ? {kurSoru ? kurSoru.b : donusturulecekPB})
                            <input
                              type="number" step="0.0001" min="0"
                              value={kurGosterilecek}
                              disabled={!cevrimVarMi}
                              // Kur elle yazılınca hedef tutar SERBEST bırakılıyor: aşağıdaki
                              // kutu yeniden kurdan hesaplanmış değeri gösterir. Bırakılmasaydı
                              // eski hedef tutar ekranda kalır, kurla tutmazdı.
                              onChange={(e) => setHForm({ ...hForm, kur: e.target.value, hedefTutar: "" })}
                              placeholder={cevrimVarMi && (!kurSoru || kurSoru.onerilen == null) ? "Elle girin" : ""}
                              title={cevrimVarMi ? "Otomatik olarak güncel kurdan (üst şerit) öneriliyor — isterseniz sadece bu işlem için değiştirebilirsiniz" : "Aynı para birimi olduğu için (ya da cari seçilmediği için) kur 1'dir"}
                              style={{ width: 75, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, background: cevrimVarMi ? "#fff" : "var(--erp-panel-2)" }}
                            />
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: cariSeciliMi ? "var(--erp-primary)" : "var(--erp-border)", fontWeight: 700 }}>
                            Cariye İşlecek Tutar
                            {/* ÇİFT YÖNLÜ. Kullanıcı ya kuru bilir ("bugün euro 56") ya karşı
                                taraftaki tutarı ("1000 dolara sayıyoruz"). Buraya yazılan sayı
                                KURU geri hesaplıyor; kur kutusuna yazılan sayı da bu tutarı.
                                Hangisinin bilindiği duruma göre değişiyor, form ikisini de kabul
                                ediyor. Çevrim yoksa (aynı para birimi) kutu okunur kalıyor —
                                yazılacak bir kur yok. */}
                            {cevrimVarMi ? (
                              <input
                                type="number" step="any" min="0"
                                className="mono"
                                value={hForm.hedefTutar !== "" && hForm.hedefTutar != null
                                  ? hForm.hedefTutar
                                  : (hesabaIslecekTutar != null ? hesabaIslecekTutar : "")}
                                onChange={(e) => {
                                  const hedef = parseFloat(e.target.value);
                                  const kaynak = parseFloat(hForm.tutar);
                                  const yeniKur = kurTersHesapla(kaynak, hedef, kurSoru.bolme);
                                  // Kur da GÜNCELLENİYOR: iki alan tek gerçeğin iki yüzü, biri
                                  // eskirse ekranda tutmayan bir çift kalırdı.
                                  setHForm({ ...hForm, hedefTutar: e.target.value, kur: yeniKur != null ? String(yeniKur) : hForm.kur });
                                }}
                                title="Karşı tarafta tutulacak tutarı buraya yazarsanız kur kendiliğinden hesaplanır"
                                style={{ padding: "5px 7px", border: "1px solid #8FA888", borderRadius: "var(--erp-r-sm)", fontSize: 12, background: "#F0F5EE", width: 90, textAlign: "right" }}
                              />
                            ) : (
                              <div
                                className="mono"
                                style={{ padding: "5px 7px", border: `1px solid ${cariSeciliMi ? "#8FA888" : "var(--erp-border-2)"}`, borderRadius: "var(--erp-r-sm)", fontSize: 12, background: cariSeciliMi ? "#F0F5EE" : "var(--erp-panel-2)", minWidth: 80, textAlign: "right" }}
                              >
                                {cariSeciliMi ? (hesabaIslecekTutar != null ? hesabaIslecekTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : "—") : "—"}
                              </div>
                            )}
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: cariSeciliMi ? "var(--erp-primary)" : "var(--erp-border)", fontWeight: 700 }}>
                            Cariye İşlecek P.Birimi
                            <select
                              value={donusturulecekPB}
                              disabled
                              title="Cariye bu para biriminde işlenecek — 'Dönüştürülecek P.Birimi' ile aynı"
                              className="mono"
                              style={{ padding: "5px 7px", border: `1px solid ${cariSeciliMi ? "#8FA888" : "var(--erp-border-2)"}`, borderRadius: "var(--erp-r-sm)", fontSize: 12, background: cariSeciliMi ? "#F0F5EE" : "var(--erp-panel-2)", color: cariSeciliMi ? "var(--erp-primary)" : "var(--erp-border)", fontWeight: 700 }}
                            >
                              <option value={donusturulecekPB}>{donusturulecekPB}</option>
                            </select>
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                            Defter
                            <select value={hForm.defter} onChange={(e) => setHForm({ ...hForm, defter: e.target.value })} style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}>
                              <option value="Genel">Genel</option>
                              <option value="Resmi">Resmi</option>
                              <option value="Muhasebe">Muhasebe (ikisine de)</option>
                            </select>
                          </label>
                          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600, flex: 1, minWidth: 130 }}>
                            Açıklama
                            <input value={hForm.aciklama} onChange={(e) => setHForm({ ...hForm, aciklama: e.target.value })} placeholder="Opsiyonel" style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }} />
                          </label>
                          <button className="btn-primary" onClick={() => hareketiKaydet(h.id, pb)}><Plus size={13} /> Ekle</button>
                        </div>
                      );
                    })()}
                  </div>
                )}

                </>) },
                { id: "defter", ad: "Defter seçimi (Tümü / Genel / Resmi)", gizlenemez: true, icerik: (() => {
                  // AYRI BLOK (v1.536.0 — kullanıcı, kasa düzen kipi ekran görüntüsü: "Hareket listesi aşağı inmiyor, ekstrenin
                  // de altına inmesini istiyorum"). Tümü/Genel/Resmi seçimi hareket tablosunun içindeydi; tablo tek blok
                  // olduğu için seçim onunla birlikte hep üstte kalıyordu. Artık kendi bloğu — tablonun altına da taşınabilir.
                  const tumHareketler = h.hareketler || [];
                  if (tumHareketler.length === 0) return null;
                  const genelSayi = tumHareketler.filter((hr) => defterKapsar(hr.defter, "Genel")).length;
                  const resmiSayi = tumHareketler.filter((hr) => defterKapsar(hr.defter, "Resmi")).length;
                  return (
                  <div data-hesap-defter-secimi="1" style={{ display: "flex", gap: 5, margin: "8px 12px" }}>
                    {[
                      { key: "Tümü", sayi: tumHareketler.length },
                      { key: "Genel", sayi: genelSayi },
                      { key: "Resmi", sayi: resmiSayi },
                    ].map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setDefterFiltre(s.key)}
                        style={{
                          padding: "3px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
                          border: `1.5px solid ${defterFiltre === s.key ? "var(--erp-brown)" : "var(--erp-border)"}`,
                          background: defterFiltre === s.key ? "#8A5A381A" : "#fff",
                          color: defterFiltre === s.key ? "var(--erp-brown)" : "var(--erp-text-2)",
                        }}
                      >
                        {s.key} <span className="mono" style={{ fontWeight: 400 }}>({s.sayi})</span>
                      </button>
                    ))}
                  </div>
                  );
                })() },
                { id: "hareketler", ad: "Hareket listesi (ekstre)", gizlenemez: true, icerik: (<>
                {/* DÜZENLEME PANELİ: seçilen hareketin üstünde açılıyor. */}
                {acik && duzenle && duzenle.hesapId === h.id && (
                  // Mor kayıt şeridi görünümü (v1.626.0): tek satırlık form, Kaydet · Vazgeç aynı şeridin sağında.
                  <div data-duzenle-paneli="1" style={{ ...MOR_SERIT_STIL, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end",
                    padding: "10px 12px", margin: "6px 10px" }}>
                    <Field label="Tarih">
                      <input type="date" value={duzenle.tarih} data-duzenle-tarih="1"
                        onChange={(e) => setDuzenle({ ...duzenle, tarih: e.target.value })} style={{ ...inputStyle, width: 150 }} />
                    </Field>
                    <Field label={`Tutar (${sembol})`}>
                      <input type="number" min="0" step="any" value={duzenle.tutar} data-duzenle-tutar="1"
                        onChange={(e) => setDuzenle({ ...duzenle, tutar: e.target.value })} style={{ ...inputStyle, width: 120 }} />
                    </Field>
                    <Field label="Açıklama">
                      <input value={duzenle.aciklama} data-duzenle-aciklama="1"
                        onChange={(e) => setDuzenle({ ...duzenle, aciklama: e.target.value })} style={{ ...inputStyle, width: 220 }} />
                    </Field>
                    <button className="btn-primary btn-save" data-duzenle-kaydet="1" style={{ padding: "8px 14px", fontSize: 13, marginLeft: "auto" }}
                      onClick={() => {
                        const tutar = parseFloat(duzenle.tutar);
                        if (!tutar || tutar <= 0) return showToast("Tutar girin");
                        onHareketGuncelle(h.id, duzenle.hareketId, {
                          tutar, tarih: duzenle.tarih, aciklama: duzenle.aciklama,
                        });
                        setDuzenle(null);
                      }}>
                      Kaydet
                    </button>
                    <button className="btn-ghost" data-duzenle-vazgec="1" style={{ padding: "8px 12px", fontSize: 13 }}
                      onClick={() => setDuzenle(null)}>Vazgeç</button>
                  </div>
                )}

                {/* HAREKET LİSTESİ FORMDAN AYRI (17 Eylül): hesap açılınca İLK görünen şey bu.
                    Form yalnız bir işlem seçilince açılıyor; liste her zaman duruyor. Bölmeden
                    önce liste de formun içindeydi ve işlem seçilmeden hareketler görünmüyordu. */}
                {acik && (
                  <div style={{ padding: "0 12px 12px" }}>
                    {(h.hareketler || []).length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Henüz hareket yok.</div>
                    ) : (() => {
                      const tumHareketler = h.hareketler || [];
                      // "Muhasebe" hareketi HER İKİ sekmede de sayılıyor ve listeleniyor —
                      // etiketi zaten "ikisine de" diyor. Sayaçlar ve liste aynı kuraldan
                      // (`defterKapsar`) geçiyor; ayrı yazılsalardı biri sayıp diğeri
                      // göstermeyebilirdi.
                      // Tümü/Genel/Resmi sayaçları "defter" bloğunda (v1.536.0), aynı `defterKapsar` kuralıyla.
                      const filtrelenmis = tumHareketler.filter((hr) => defterKapsar(hr.defter, defterFiltre));
                      // Ekstre mantığıyla aynı: hareketler ESKİDEN YENİYE sıralanır ve koşan bakiye HER
                      // SATIRDA hesaplanır — SADECE seçili defterin (Tümü/Genel/Resmi) hareketleri
                      // üzerinden, aktif sekmeye göre AYRI bir bakiye akışı takip edilir.
                      // TARİHE GÖRE (v1.537.0 — son denetim): liste giriş sırasıyla ters çevriliyordu; geçmiş tarihli ya da
                      // tarihi düzenlenmiş hareket en üstte kalıyor, bakiye sütunu o tarihteki bakiyeyi göstermiyordu. Aynı
                      // tarihliler giriş sırasını korur (kararlı sıralama). Cari ekstresi de tarihe göre sıralıyor.
                      const eskidenYeniye = [...filtrelenmis].reverse().sort((a, b) => String(a.tarih || "").slice(0, 10).localeCompare(String(b.tarih || "").slice(0, 10)));
                      let kosanBakiye = 0;
                      let kosanDurum = "tamam";   // 7b-1 (937): koşan bakiye hesaplanamazsa nedeni (gizli / bozuk) — kaynaktan
                      const satirlar = eskidenYeniye.map((hr) => {
                        // 7b-1: gizli hareketten sonra koşan bakiye gizli (NaN zincirle taşınır; `undefined` da NaN verirdi — açık yazıldı).
                        // 937: bozuk (gizli olmayan, sayı olmayan) tutar da NaN yapar ama etiketi "hatalı veri" — durum ayrı taşınır.
                        const d = tutarDurumu(hr);
                        kosanDurum = durumBirlestir(kosanDurum, d);
                        kosanBakiye += d !== "tamam" ? NaN : hr.yon === "Giriş" ? hr.tutar : -hr.tutar;
                        return { hr, kosanBakiye, kosanDurum };
                      }).reverse(); // tekrar en yeni en üste al (görüntüleme sırası korunur)

                      // Koşan bakiye YUKARIDA, filtrelenmemiş küme üzerinden hesaplandı ve satıra
                      // yazıldı. Sütun filtresi SADECE gösterimi kısar — bakiye sütunu hesabın
                      // gerçek seyrini göstermeye devam eder.
                      const kEsler = (metin, aranan) =>
                        String(metin || "").toLocaleLowerCase("tr-TR").includes(aranan.toLocaleLowerCase("tr-TR"));
                      const gorunenSatirlar = satirlar.filter(({ hr }) => {
                        if (kolonFiltre.tarih.trim() && !kEsler(hr.tarih, kolonFiltre.tarih.trim())) return false;
                        if (kolonFiltre.aciklama.trim()) {
                          const cariAdi = hr.cariId ? (((cariler || []).find((c) => c.id === hr.cariId) || {}).unvan || "") : "";
                          const havuz = [cariAdi, hr.aciklama, hr.defter];
                          if (!havuz.some((x) => kEsler(x, kolonFiltre.aciklama.trim()))) return false;
                        }
                        const esikG = parseFloat(String(kolonFiltre.giris).replace(",", "."));
                        // 7b-1: tutar eşiği gizli satır için bilinemez — eşik süzgecinde gizli satır elenmez (gösterilir, "gizli").
                        // SEÇİM (937): gizli satır sayı süzgecinde "bilinemez" — ne eşleşir ne elenir, gösterilir; 0 sayılmaz.
                        if (Number.isFinite(esikG) && (hr.yon !== "Giriş" || (!kasaTutarGizliMi(hr) && hr.tutar < esikG))) return false;
                        const esikC = parseFloat(String(kolonFiltre.cikis).replace(",", "."));
                        if (Number.isFinite(esikC) && (hr.yon === "Giriş" || (!kasaTutarGizliMi(hr) && hr.tutar < esikC))) return false;
                        return true;
                      });
                      // 7b-1: görünen satırlardan biri gizliyse o yönün toplamı (ve net) gizli.
                      // 937: toplam taşıyıcı (200 `gizliToplamEkle`) — gizli / bozuk satır toplama girmez, etiketi kaynaktan.
                      const yonToplami = (giris) => gorunenSatirlar.filter(({ hr }) => (hr.yon === "Giriş") === giris)
                        .reduce((acc, { hr }) => gizliToplamEkle(acc, tutarDurumu(hr), hr.tutar), undefined) || { toplam: 0, durum: "tamam" };
                      const girisT = yonToplami(true); const cikisT = yonToplami(false);
                      const toplamGiris = girisT.durum === "tamam" ? girisT.toplam : NaN;
                      const toplamCikis = cikisT.durum === "tamam" ? cikisT.toplam : NaN;
                      const netDurum = durumBirlestir(girisT.durum, cikisT.durum);

                      const kFiltreKutusu = (alan, ipucu, sayisalMi) => (
                        <input
                          type="text"
                          inputMode={sayisalMi ? "decimal" : "text"}
                          value={kolonFiltre[alan]}
                          onChange={(e) => setKolonFiltre({ ...kolonFiltre, [alan]: e.target.value })}
                          placeholder={ipucu}
                          className="mono"
                          style={{
                            width: "100%", minWidth: sayisalMi ? 58 : 80, padding: "3px 6px", fontSize: 11,
                            border: `1px solid ${kolonFiltre[alan].trim() ? "var(--erp-brown)" : "var(--erp-border-2)"}`,
                            background: kolonFiltre[alan].trim() ? "var(--erp-hover)" : "#fff",
                            borderRadius: "var(--erp-r-sm)", textAlign: sayisalMi ? "right" : "left", boxSizing: "border-box",
                          }}
                        />
                      );
                      return (
                        <>
                          {satirlar.length === 0 ? (
                            <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>{defterFiltre} defterinde hareket yok.</div>
                          ) : (
                          // KUTU + KAYDIRICI (v1.688.5 — kullanıcı: "Kasa & Banka listelerini de böyle yap"): hesap hareketleri
                          // çerçeveli kutuda sabit yükseklikte kayar; başlık ve süzgeç satırı üstte sabit.
                          <div data-hesap-hareket-kutu="1" style={{ maxHeight: "min(60vh, 520px)", overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "#fff" }}>
                          <table style={{ width: "100%", minWidth: 560, borderCollapse: "collapse", fontSize: 12 }}>
                            <thead style={{ position: "sticky", top: 0, background: "var(--erp-panel)", zIndex: 1 }}>
                              <tr style={{ borderBottom: "1.5px solid var(--erp-line)" }}>
                                <th style={{ textAlign: "left", padding: "4px 6px", color: "var(--erp-text-2)" }}>Tarih</th>
                                <th style={{ textAlign: "left", padding: "4px 6px", color: "var(--erp-text-2)" }}>Açıklama</th>
                                <th style={{ textAlign: "right", padding: "4px 6px", color: "var(--erp-primary)" }}>Giriş</th>
                                <th style={{ textAlign: "right", padding: "4px 6px", color: "var(--erp-warn)" }}>Çıkış</th>
                                <th style={{ textAlign: "right", padding: "4px 6px", color: "var(--erp-text-2)" }}>Bakiye</th>
                                <th style={{ width: 20 }}></th>
                              </tr>
                              {/* Sütun filtre satırı. Bakiye sütununda kutu yok — türetilmiş değer. */}
                              <tr style={{ borderBottom: "1px solid var(--erp-line-soft)" }}>
                                <th style={{ padding: "3px 6px" }}>{kFiltreKutusu("tarih", "tarih…")}</th>
                                <th style={{ padding: "3px 6px" }}>{kFiltreKutusu("aciklama", "cari, açıklama…")}</th>
                                <th style={{ padding: "3px 6px" }}>{kFiltreKutusu("giris", "≥", true)}</th>
                                <th style={{ padding: "3px 6px" }}>{kFiltreKutusu("cikis", "≥", true)}</th>
                                <th></th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {gorunenSatirlar.length === 0 && (
                                <tr>
                                  <td colSpan={6} style={{ padding: "12px 6px", textAlign: "center", fontSize: 12, color: "var(--erp-text-3)" }}>
                                    Bu filtreyle eşleşen hareket yok.
                                  </td>
                                </tr>
                              )}
                              {gorunenSatirlar.map(({ hr, kosanBakiye: kb, kosanDurum: kd }) => {
                                const cari = hr.cariId ? (cariler || []).find((c) => c.id === hr.cariId) : null;
                                return (
                                  <tr key={hr.id} data-kasa-hareket-satir={hr.id} style={{ borderTop: "1px solid var(--erp-line-soft)" }}
                                    {...sagTikIsleyicileri((x, y) => setHareketMenu({ x, y, hesapId: h.id, hareket: hr }))}>
                                    <td className="mono" style={{ padding: "5px 6px", color: "var(--erp-text-3)", whiteSpace: "nowrap" }}>{tarihYaz(hr.tarih, true)}</td>
                                    <td style={{ padding: "5px 6px", color: "var(--erp-text)" }}>
                                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                        {cari && <span style={{ color: "var(--erp-info)", fontWeight: 600 }}>{cari.unvan}</span>}
                                        {hr.defter && hr.defter !== "Genel" && (
                                          <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-brown)", background: "var(--erp-panel-2)", padding: "1px 5px", borderRadius: "var(--erp-r-pill)" }}>
                                            {hr.defter === "Muhasebe" ? "Muhasebe (ikisine de)" : hr.defter}
                                          </span>
                                        )}
                                        {/* İŞLEM TİPİ ROZETİ — tahsilat yeşil, ödeme kiremit
                                            (bkz. HAREKET_TIPI_RENK). Kasa listesinde bir satırın
                                            tahsilat mı ödeme mi olduğu yalnız Giriş/Çıkış
                                            sütunundan anlaşılıyordu; renk bunu satırın başında
                                            söylüyor. Cari ekstresiyle AYNI renk tablosu ve AYNI
                                            tip çıkarımı (`hareketIslemTipi`) kullanılıyor —
                                            iki ekran aynı harekete farklı renk vermesin. */}
                                        {(() => {
                                          const tip = hareketIslemTipi(hr);
                                          if (!tip) return null;
                                          const renk = HAREKET_TIPI_RENK[tip] || "var(--erp-text-2)";
                                          return (
                                            <span className="mono" style={{
                                              fontSize: 9, fontWeight: 700, color: renk, display: "inline-flex", alignItems: "center", gap: 3,
                                              background: `${alfaEkle(renk, "1A")}`, padding: "1px 6px", borderRadius: "var(--erp-r-pill)",
                                            }}>
                                              <HareketIkonu tip={tip} size={11} />{tip}
                                            </span>
                                          );
                                        })()}
                                        {/* SADE AÇIKLAMA (v1.532.0 — kullanıcı: "cari adı ve tahsilat yazıyor, alt satıra inen açıklamaya
                                            gerek yok"): otomatik açıklamanın cari adı / işlem tipi / "Tahsilat (TL Kasa)" parçaları
                                            satırda zaten rozet olarak var; yalnız ARTAN (elle yazılan not, kur bilgisi) gösterilir. */}
                                        {(() => {
                                          const sade = kasaAciklamaSade(hr.aciklama, cari ? cari.unvan : "", hareketIslemTipi(hr));
                                          return sade ? <span data-kasa-aciklama="1" style={{ color: "var(--erp-text-2)" }}>{sade}</span> : null;
                                        })()}
                                      </div>
                                    </td>
                                    <td className="mono" style={{ padding: "5px 6px", textAlign: "right", color: "var(--erp-primary)", fontWeight: 600 }}>
                                      {hr.yon === "Giriş" ? (tutarDurumu(hr) !== "tamam" ? hesaplanamazMetni(tutarDurumu(hr)) : `${hr.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${sembol}`) : ""}
                                    </td>
                                    <td className="mono" style={{ padding: "5px 6px", textAlign: "right", color: "var(--erp-warn)", fontWeight: 600 }}>
                                      {hr.yon !== "Giriş" ? (tutarDurumu(hr) !== "tamam" ? hesaplanamazMetni(tutarDurumu(hr)) : `${hr.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${sembol}`) : ""}
                                    </td>
                                    <td className="mono" style={{ padding: "5px 6px", textAlign: "right", fontWeight: 700 }}>
                                      {!Number.isFinite(kb) ? hesaplanamazMetni(kd) : <>{kb.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {sembol}</>}
                                    </td>
                                    <td style={{ padding: "5px 2px", textAlign: "center", whiteSpace: "nowrap" }}>
                                      {/* DÜZENLE / SİL İKONLARI KALKTI (v1.636.0): satıra sağ tık menüsünde (`hareketMenu`). Düzenle satır
                                          içinde açılır (virman düzenlenmez — iki hesabı birden ilgilendirir); silme İKİ ADIMLI: menüden "Sil",
                                          ardından onay penceresi (para kaydında yanlış dokunuş pahalı, 17 Eylül kuralı). */}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            {/* Süzülen toplam: görünen hareketlerin giriş/çıkış/net toplamı. Hesabın
                                kendi para birimi tek olduğu için burada para birimi ayrımına gerek yok. */}
                            {gorunenSatirlar.length > 0 && (
                              <tfoot>
                                <tr style={{ borderTop: "2px solid var(--erp-line)", background: "var(--erp-panel)" }}>
                                  <td style={{ padding: "6px 6px", fontSize: 10, fontWeight: 700, color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>
                                    {kolonFiltreAktif ? "SÜZÜLEN TOPLAM" : "TOPLAM"}
                                  </td>
                                  <td className="mono" style={{ padding: "6px 6px", fontSize: 10, color: "var(--erp-text-3)" }}>
                                    {gorunenSatirlar.length}{kolonFiltreAktif ? ` / ${satirlar.length}` : ""} hareket
                                  </td>
                                  <td className="mono" style={{ padding: "6px 6px", textAlign: "right", fontSize: 12, fontWeight: 700, color: "var(--erp-primary)" }}>
                                    {!Number.isFinite(toplamGiris) ? hesaplanamazMetni(girisT.durum) : toplamGiris > 0 ? `${toplamGiris.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${sembol}` : "—"}
                                  </td>
                                  <td className="mono" style={{ padding: "6px 6px", textAlign: "right", fontSize: 12, fontWeight: 700, color: "var(--erp-warn)" }}>
                                    {!Number.isFinite(toplamCikis) ? hesaplanamazMetni(cikisT.durum) : toplamCikis > 0 ? `${toplamCikis.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${sembol}` : "—"}
                                  </td>
                                  <td className="mono" style={{ padding: "6px 6px", textAlign: "right", fontSize: 12, fontWeight: 700, color: (toplamGiris - toplamCikis) >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                                    {!Number.isFinite(toplamGiris - toplamCikis) ? hesaplanamazMetni(netDurum) : <>{(toplamGiris - toplamCikis).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {sembol}</>}
                                  </td>
                                  <td></td>
                                </tr>
                              </tfoot>
                            )}
                          </table>
                          </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
                </>) },
                ]} />
                </div>
              );
            })}
          </div>
        </div>
        );
      })()}
    </div>
  );
}

const CEK_DURUM_RENK = {
  "Portföyde": "var(--erp-brown)", "Tahsil Edildi": "var(--erp-primary)", "Ciro Edildi": "var(--erp-info)", "Karşılıksız": "var(--erp-warn)",
};

// `onDurumGuncelle` KALDIRILDI: durum artık listeden seçilmiyor, işlemler penceresinden geçiyor.
// Kullanılmayan bir prop, "buradan da değiştirilebilir" izlenimi bırakırdı.
function CekListesi({ cekler, cariler, bankalar, kasalar, kurlar, gorseller, onEkle, onSil, onIslem, onSonIslemiGeriAl, onYazdir, onGorselKaydet }) {
  // "Son İşlemi Geri Al" iki adımlı: ilk dokunuş sorar, ikincisi yapar (fiş/hesap kaydı siliniyor).
  // SAĞ TIK (v1.636.0): çek satırı menüsü + satır içi onay ({ id, tur: "geri-al" | "sil" }).
  const [cekMenu, setCekMenu] = useState(null);
  const [cekOnay, setCekOnay] = useState(null);
  const [cekSilId, setCekSilId] = useState(null);
  const [showYeni, setShowYeni] = useState(false);
  // İŞLEMLER AÇILIR PENCEREDE (kullanıcı, 6 Eylül: "onlar için ekran kalabalık olur, İşlemler
  // diye buton ekle, tıklayınca seçtir, açılır pencere olduğu gibi"). Beş işlem × her satır,
  // satır içinde gösterilseydi liste okunamaz hâle gelirdi.
  const [islemCek, setIslemCek] = useState(null);
  const [secilenIslem, setSecilenIslem] = useState(null);
  const [islemForm, setIslemForm] = useState({ cariId: "", bankaId: "", hesapSecim: "", tutar: "", paraBirimi: "", kurGirdi: "", not: "" });
  // Geçmişi açık olan çek. Kapalı başlıyor: çoğu bakışta ilgilenilen şey durum, geçmiş değil.
  const [gecmisCekId, setGecmisCekId] = useState(null);
  // Alanlar cari kartındaki çek girişiyle AYNI: iki ekranda farklı alan kümesi olması, aynı çekin
  // nereden girildiğine göre eksik kalmasına yol açardı.
  // `tlKarsiligi` + `kur`: dövizli çekin kayıt anındaki TL değeri. Vade geldiğinde kur değişmiş
  // olacak; çekin GİRİLDİĞİ günkü karşılığı ayrı bir bilgi ve sonradan hesaplanamaz.
  // DEFTER (v1.539.0 — kullanıcı: "Çekte Resmi ve Genel defter yok mu? … carideki gibi olsun"): çek hangi deftere
  // aitse carideki girişi, cirosu, iadesi ve tahsilde hesaba giren para o deftere yazılır.
  const BOS_CEK = { tip: "Alınan", cekNo: "", cariId: "", tutar: "", vadeTarihi: "", not: "", paraBirimi: "TRY", banka: "", sube: "", iban: "", kesideci: "", sahiplik: "Kendi", tlKarsiligi: "", kur: "", cariPB: "", cariTutar: "", cariKur: "", defter: "Genel" };
  const [form, setForm] = useState(BOS_CEK);
  const [filtre, setFiltre] = useState("Tümü");
  // KENDİ ÇEK DEFTERİMİZ (kullanıcı, 6 Eylül: "verilen çek için kendi çek defterimiz olması
  // gerekiyor"). Alınan çek başkasının kefaletiyle gelir ve portföyde durur; şahsi çek çıkışı
  // BİZİM imzamızdır ve bir BORÇTUR. İkisini tek listede karıştırmak, portföy toplamını da
  // anlamsız kılıyordu (biri artı, diğeri eksi sayılıyor ama aynı satırda görünüyorlardı).
  const [tipSekmesi, setTipSekmesi] = useState("Alınan");
  // Şube önerileri mevcut çek kayıtlarından öğreniliyor (bkz. `bilinenSubeler`).
  const subeOnerileri = bilinenSubeler(cekler, form.banka);

  async function kaydet() {
    const tutar = parseFloat(form.tutar);
    if (!tutar || tutar <= 0 || !form.vadeTarihi) return;
    // TL karşılığı ve kur SAYI olarak saklanıyor; boşsa hiç yazılmıyor (TRY çeklerde anlamsız).
    const tl = parseFloat(form.tlKarsiligi);
    const kurSayi = parseFloat(form.kur);
    // CARİYE İŞLENECEK TUTAR (v1.459.0 — kullanıcı: "TL çek alınıp USD hesabına izlenebilir").
    // Çek kendi biriminde kalır; cari hareketi carinin hesap biriminde yazılır. Birimler aynıysa
    // çevrim yok. Farklıysa tutar ZORUNLU: çekin tutarını başka birimdeki hesaba olduğu gibi
    // yazmak bakiyeyi sessizce bozardı.
    const cekPB = form.paraBirimi || "TRY";
    const cariPB = form.cariId ? (form.cariPB || cekPB) : cekPB;
    // Kutu boşken ekranda güncel kurla ÖNERİLEN tutar görünüyor; kullanıcı dokunmadan kaydederse
    // o değer geçerli (görünen ile kaydedilen aynı olmalı — yoksa kaydet sessizce reddederdi).
    const cariSoru = cariPB !== cekPB ? kurSorusu(cekPB, cariPB, kurlar) : null;
    const cariTutar = cariPB === cekPB ? tutar
      : form.cariTutar !== "" ? parseFloat(form.cariTutar)
      : (cariSoru ? kurUygula(tutar, cariSoru.onerilen, cariSoru.bolme) : null);
    if (form.cariId && cariPB !== cekPB && !(cariTutar > 0)) return;
    // TL cariye döviz çek: cariye işlenen TL, çekin TL karşılığıdır — ikinci kez sorulmadı.
    const tlDeger = tl > 0 ? tl : (cariPB === "TRY" && cekPB !== "TRY" ? cariTutar : 0);
    const { cariKur, ...kalanForm } = form;
    // Sonuç beklenir (v1.738.0): sunucu fişi kesemezse (false) form açık ve dolu kalır.
    const ok = await onEkle({
      ...kalanForm, tutar,
      cariPB, cariTutar,
      tlKarsiligi: tlDeger > 0 ? tlDeger : undefined,
      kur: kurSayi > 0 ? kurSayi : (tlDeger > 0 && tutar > 0 ? Math.round((tlDeger / tutar) * 10000) / 10000 : undefined),
    });
    if (ok === false) return;
    setForm(BOS_CEK);
    setShowYeni(false);
  }

  const tipeGore = cekler.filter((c) => (c.tip || "Alınan") === tipSekmesi);
  const gorunenler = filtre === "Tümü" ? tipeGore : tipeGore.filter((c) => c.durum === filtre);
  // Farklı para birimlerindeki çekleri toplamak anlamsız olduğu için, portföy toplamı da para
  // birimine göre ayrı ayrı hesaplanır.
  const portfoyToplamlari = {};
  const portfoyDurumlari = {};   // 7b-1 (937): toplam hesaplanamazsa nedeni (gizli / bozuk) — kaynaktan
  // Toplam GÖRÜNEN sekmeye ait: alınan sekmesinde portföydeki alacak, şahsi sekmesinde
  // ödenmemiş borç. Tek toplamda ikisini artı-eksi toplamak, "elimde ne kadar çek var"
  // sorusunun cevabını gizliyordu.
  tipeGore.filter((c) => c.durum === "Portföyde").forEach((c) => {
    const pb = c.paraBirimi || "TRY";
    // 7b-1 (17 Aralık, M7b1-fk): maskeli çek (tutar yok) portföy toplamını gizler — NaN → "gizli".
    const d = tutarDurumu(c);
    kasaPBDurumEkle(portfoyDurumlari, pb, d);
    portfoyToplamlari[pb] = (portfoyToplamlari[pb] || 0) + (d !== "tamam" ? NaN : c.tutar);
  });

  // Menü öğeleri — "İşlemler" düğmesiyle aynı kapılar (`cekIzinliIslemler`, `cekSonIslemi`).
  const cekIslemAc = (c) => {
    setIslemCek(c); setSecilenIslem(null);
    setIslemForm({ cariId: "", bankaId: "", hesapSecim: "", tutar: String(c.tutar), paraBirimi: c.paraBirimi || "TRY", kurGirdi: "", not: "" });
  };
  const cekMenuOgeleri = (c) => {
    const etkin = cekEtkinGecmis(c);
    const son = etkin.length ? etkin[etkin.length - 1] : null;
    const geri = cekSonIslemi(c);
    return [
      // 7b-1 (17 Aralık, M7b1-fk): tutarı gizli çekte işlem (ciro / tahsil tutar yazar) ve silme yerine neden gösterilir.
      { k: "gizli-not", etiket: KASA_GIZLI_NEDENI, ikon: Lock, pasif: true, gizli: !kasaTutarGizliMi(c) },
      { k: "islemler", etiket: "İşlemler (ciro, iade, tahsil…)", ikon: ArrowRight, gizli: kasaTutarGizliMi(c) || !(onIslem && cekIzinliIslemler(c).length > 0), onClick: () => cekIslemAc(c) },
      { k: "ayrinti", etiket: gecmisCekId === c.id ? "Ayrıntıyı kapat" : "Ayrıntı / geçmiş", ikon: FileText, onClick: () => setGecmisCekId(gecmisCekId === c.id ? null : c.id) },
      { k: "yazdir", etiket: son ? `${son.islem} belgesini yazdır` : "Giriş bordrosunu yazdır", ikon: Printer, gizli: !onYazdir, onClick: () => onYazdir(c.id, son ? son.id : null) },
      { ayrac: true },
      { k: "geri-al", etiket: "Son işlemi geri al", ikon: RefreshCw, renk: "var(--erp-warn)", gizli: !(onSonIslemiGeriAl && geri),
        baslik: geri && (geri.tur === "cari" ? "Ciro/iade fişi silinir, çek önceki durumuna döner" : geri.tur === "hesap" ? "Kasa/bankadaki tahsil kaydı silinir, çek önceki durumuna döner" : "Çek önceki durumuna döner"),
        onClick: () => setCekOnay({ id: c.id, tur: "geri-al" }) },
      { k: "sil", etiket: "Çeki sil", ikon: Trash2, renk: "var(--erp-warn)", gizli: !onSil || kasaTutarGizliMi(c), onClick: () => setCekSilId(c.id) },
    ];
  };
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {Object.keys(portfoyToplamlari).length === 0 ? (
            <span style={{ fontSize: 13, color: "var(--erp-text-2)" }}>Portföydeki net çek tutarı: <span className="mono" style={{ fontWeight: 700 }}>0 ₺</span></span>
          ) : (
            Object.entries(portfoyToplamlari).map(([pb, toplam]) => (
              <span key={pb} style={{ fontSize: 13, color: "var(--erp-text-2)" }}>
                Portföy ({pb}):{" "}
                <span className="mono" style={{ fontWeight: 700, color: toplam >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>
                  {kasaSayiMetni(toplam, portfoyDurumlari[pb])} {PARA_SEMBOLU[pb] || pb}
                </span>
              </span>
            ))
          )}
        </div>
        {/* YENİ ÇEK, AÇIK SEKMENİN TİPİYLE başlıyor: "Şahsi Çek Çıkışı" sekmesindeyken açılan
            formun "Alınan" gelmesi, en sık yapılan hatayı davet ederdi. */}
        <button
          className="btn-primary"
          onClick={() => { setForm({ ...BOS_CEK, tip: tipSekmesi }); setShowYeni((v) => !v); }}
        >
          <Plus size={14} /> {tipSekmesi === "Verilen" ? "Şahsi Çek Yaz" : "Yeni Çek"}
        </button>
      </div>

      {/* İKİ DEFTER — alınan çekler ve kendi yazdığımız çekler. Bunlar farklı şeyler: alınan çek
          bir ALACAK ve elimizde duruyor; şahsi çek çıkışı bizim İMZAMIZ ve bir BORÇ. Aynı listede
          göstermek portföy toplamını da anlamsız kılıyordu. */}
      <SagTikMenusu konum={cekMenu} onKapat={() => setCekMenu(null)} veri="cek"
        baslik={cekMenu ? `ÇEK · ${cekMenu.cek.cekNo || cekMenu.cek.no || ""} · ${cekMenu.cek.durum || ""}` : ""} ogeler={cekMenu ? cekMenuOgeleri(cekMenu.cek) : []} />
      <SilOnayPenceresi acik={!!cekSilId} baslik="Çek silinsin mi?" onKapat={() => setCekSilId(null)}
        onConfirm={() => { const id = cekSilId; setCekSilId(null); if (id) onSil(id); }} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        {[
          { deger: "Alınan", ad: "Alınan Çekler", renk: "var(--erp-primary)" },
          { deger: "Verilen", ad: "Şahsi Çek Çıkışı", renk: "var(--erp-warn)" },
        ].map((t) => {
          const aktif = tipSekmesi === t.deger;
          const sayi = cekler.filter((c) => (c.tip || "Alınan") === t.deger).length;
          return (
            <button
              key={t.deger}
              type="button"
              onClick={() => setTipSekmesi(t.deger)}
              style={{
                padding: "6px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${aktif ? t.renk : alfaEkle(t.renk, "66")}`,
                background: aktif ? t.renk : alfaEkle(t.renk, "14"),
                color: aktif ? "var(--erp-panel)" : t.renk,
              }}
            >
              {t.ad} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {["Tümü", "Portföyde", "Tahsilde", "Tahsil Edildi", "Ciro Edildi", "İade Edildi", "Karşılıksız"].map((f) => (
          <button
            key={f}
            onClick={() => setFiltre(f)}
            style={{
              padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
              border: `1.5px solid ${filtre === f ? "var(--erp-purple)" : "var(--erp-border)"}`,
              background: filtre === f ? "#6B4E8A1A" : "#fff",
              color: filtre === f ? "var(--erp-purple)" : "var(--erp-text-2)",
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {showYeni && (
        <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 14, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          {/* MOR KAYIT ŞERİDİ (v1.625.0): Kaydet · Vazgeç formun üstünde, tam genişlik. */}
          <KayitSeridi baslik="Yeni Çek / Senet" veri="data-cek-form-seridi" style={{ flex: "1 1 100%", marginBottom: 4 }}>
            <button className="btn-primary btn-save" onClick={kaydet}><Save size={14} /> Kaydet</button>
            <button className="btn-ghost" onClick={() => setShowYeni(false)}>Vazgeç</button>
          </KayitSeridi>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            Tip
            <select value={form.tip} onChange={(e) => setForm({ ...form, tip: e.target.value })} style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}>
              {/* "Verilen" YETERSİZ BİR AD: kullanıcı (6 Eylül) "verilende kendimiz çek
                  yazmışız demektir, onu da şahsi çek çıkışı olarak isimlendir" dedi. Alınan çek
                  başkasının kefaletiyle gelir, verilen çek BİZİM imzamızdır — ikisi farklı risk.
                  Depodaki DEĞER değişmedi ("Verilen"), yalnız ekrandaki ad. */}
              <option value="Alınan">Alınan (müşteri çeki)</option>
              <option value="Verilen">Şahsi Çek Çıkışı (kendi çekimiz)</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            Çek No
            <input value={form.cekNo} onChange={(e) => setForm({ ...form, cekNo: e.target.value })} style={{ width: 100, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            Cari
            {/* ARAMALI (v1.622.0). */}
            <CariSecici cariler={secilebilirler(cariler, form.cariId)} deger={form.cariId} kucuk minGenislik={200} veriAdi="data-cek-cari"
              onDegis={(id) => {
                // Carinin HESAP BİRİMİ varsayılan: dolarla çalışan cariye TL çek → cariye $ işlenir.
                const cr = (cariler || []).find((x) => x.id === id);
                setForm({ ...form, cariId: id, cariPB: (cr && cr.paraBirimi) || form.paraBirimi || "TRY", cariTutar: "", cariKur: "" });
              }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            {/* PARA BİRİMİ SEÇİLEN BİRİMDEN OKUNUYOR. Etikette "₺" SABİT yazılıydı: dolar çeki
                girerken bile "Tutar (₺)" görünüyordu (kullanıcı bildirdi, 6 Eylül). */}
            Tutar ({PARA_SEMBOLU[form.paraBirimi || "TRY"] || form.paraBirimi})
            <input type="number" step="any" min="0" value={form.tutar} onChange={(e) => setForm({ ...form, tutar: e.target.value })} style={{ width: 100, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            Para Birimi
            <select
              value={form.paraBirimi}
              onChange={(e) => {
                // Para birimi değişince TL karşılığı GÜNCEL KURDAN ön dolduruluyor.
                const yeniSoru = kurSorusu(e.target.value, "TRY", kurlar);
                const t = parseFloat(form.tutar);
                const on = yeniSoru && t > 0 ? kurUygula(t, yeniSoru.onerilen, yeniSoru.bolme) : null;
                setForm({ ...form, paraBirimi: e.target.value, tlKarsiligi: on != null ? String(on) : "", kur: "" });
              }}
              style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
            >
              {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
            </select>
          </label>
          {/* KUR ÇEVİRİCİ — kullanıcı (6 Eylül): "Çek girişi yaparken de kur çevirici gerekli.
              Bunu para olan HER YERDE yap mutlaka."
              Çift yönlü (7z-6'daki kural): TL karşılığına ya da kura yazılabiliyor. */}
          {(form.paraBirimi || "TRY") !== "TRY" && !(form.cariId && (form.cariPB || form.paraBirimi) === "TRY") && (() => {
            const soru = kurSorusu(form.paraBirimi, "TRY", kurlar);
            const tutar = parseFloat(form.tutar);
            const tl = parseFloat(form.tlKarsiligi);
            const kurKutusu = form.kur !== "" ? form.kur
              : (kurTersHesapla(tutar, tl, soru.bolme) ?? (soru.onerilen != null ? soru.onerilen : ""));
            return (
              <>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                  TL Karşılığı
                  <input
                    type="number" step="any" min="0"
                    value={form.tlKarsiligi}
                    onChange={(e) => setForm({ ...form, tlKarsiligi: e.target.value, kur: "" })}
                    title="Çekin giriş günündeki TL değeri — vade geldiğinde kur değişmiş olacak"
                    style={{ width: 110, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, textAlign: "right" }}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                  {`Kur (1 ${soru.a} = ? ${soru.b})`}
                  <input
                    type="number" step="any" min="0"
                    value={kurKutusu}
                    onChange={(e) => {
                      const yeniTl = kurUygula(tutar, parseFloat(e.target.value), soru.bolme);
                      setForm({ ...form, kur: e.target.value, tlKarsiligi: yeniTl != null ? String(yeniTl) : form.tlKarsiligi });
                    }}
                    style={{ width: 90, padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                  />
                </label>
              </>
            );
          })()}
          {/* CARİYE İŞLENECEK — KUR ÇEVİRİCİ (v1.459.0). Cari seçiliyse carinin hesap birimi
              seçilebiliyor (varsayılan carinin kendi birimi); çekten farklıysa tutar ve kur, çift
              yönlü (7z-6 kuralı: birine yazınca öteki hesaplanır). Alan boşken güncel kurla dolu. */}
          {form.cariId && (() => {
            const cekPB = form.paraBirimi || "TRY";
            const cariPB = form.cariPB || cekPB;
            const soru = cariPB !== cekPB ? kurSorusu(cekPB, cariPB, kurlar) : null;
            const tutar = parseFloat(form.tutar);
            const onerilen = soru && tutar > 0 ? kurUygula(tutar, soru.onerilen, soru.bolme) : null;
            const cariTutarKutusu = form.cariTutar !== "" ? form.cariTutar : (onerilen != null ? String(onerilen) : "");
            const kurKutusu = form.cariKur !== "" ? form.cariKur
              : soru ? (kurTersHesapla(tutar, parseFloat(cariTutarKutusu), soru.bolme) ?? (soru.onerilen != null ? soru.onerilen : "")) : "";
            const lbl = { display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 };
            const kutu = { padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 };
            return (
              <>
                <label style={lbl}>
                  Cari hesabı
                  <select
                    data-cek-cari-pb="1"
                    value={cariPB}
                    onChange={(e) => setForm({ ...form, cariPB: e.target.value, cariTutar: "", cariKur: "" })}
                    style={kutu}
                  >
                    {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
                  </select>
                </label>
                {soru && (
                  <>
                    <label style={lbl}>
                      {`Cariye işlenecek (${PARA_SEMBOLU[cariPB] || cariPB})`}
                      <input
                        data-cek-cari-tutar="1"
                        type="number" step="any" min="0"
                        value={cariTutarKutusu}
                        onChange={(e) => setForm({ ...form, cariTutar: e.target.value, cariKur: "" })}
                        title="Carinin hesabına bu çek karşılığında işlenecek tutar"
                        style={{ ...kutu, width: 110, textAlign: "right" }}
                      />
                    </label>
                    <label style={lbl}>
                      {`Kur (1 ${soru.a} = ? ${soru.b})`}
                      <input
                        data-cek-cari-kur="1"
                        type="number" step="any" min="0"
                        value={kurKutusu}
                        onChange={(e) => {
                          const yeni = kurUygula(tutar, parseFloat(e.target.value), soru.bolme);
                          setForm({ ...form, cariKur: e.target.value, cariTutar: yeni != null ? String(yeni) : form.cariTutar });
                        }}
                        style={{ ...kutu, width: 90 }}
                      />
                    </label>
                  </>
                )}
              </>
            );
          })()}
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
            Vade Tarihi
            <input type="date" value={form.vadeTarihi} onChange={(e) => setForm({ ...form, vadeTarihi: e.target.value })} style={{ padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }} />
          </label>
          {(() => {
            const kutu = { padding: "5px 7px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 };
            const etiket = { display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 };
            return (
              <>
                <label style={{ ...etiket, width: 140 }}>
                  Banka
                  {/* Cari kartındaki çek girişiyle AYNI: hazır liste + elle yazma. */}
                  <input list="cek-banka-listesi" value={form.banka} onChange={(e) => setForm({ ...form, banka: e.target.value })} placeholder="Seç ya da yaz" style={kutu} />
                  <datalist id="cek-banka-listesi">
                    {BANKALAR.map((b) => <option key={b.kod} value={b.ad} />)}
                  </datalist>
                </label>
                <label style={{ ...etiket, width: 120 }}>
                  Şube
                  {/* Daha önce aynı bankaya girilmiş şubeler öneri olarak geliyor. */}
                  <input list="cek-sube-listesi" value={form.sube} onChange={(e) => setForm({ ...form, sube: e.target.value })} placeholder={subeOnerileri.length ? "Seç ya da yaz" : "Ops."} style={kutu} />
                  <datalist id="cek-sube-listesi">
                    {subeOnerileri.map((sb) => <option key={sb} value={sb} />)}
                  </datalist>
                </label>
                <label style={{ ...etiket, width: 170 }}>
                  IBAN / Hesap
                  {/* IBAN yazılınca banka otomatik doluyor; dolu bir banka alanı EZİLMİYOR. */}
                  <input
                    value={form.iban}
                    onChange={(e) => {
                      const iban = e.target.value;
                      setForm({ ...form, iban, banka: form.banka || ibandanBanka(iban) });
                    }}
                    placeholder="TR.. — banka otomatik"
                    style={{ ...kutu, fontFamily: "monospace" }}
                  />
                </label>
                <label style={etiket}>
                  Defter
                  {/* Carideki fiş formuyla aynı üç seçenek (v1.539.0). */}
                  <select data-cek-defter="1" value={form.defter || "Genel"} onChange={(e) => setForm({ ...form, defter: e.target.value })} style={{ ...kutu, width: 150 }}>
                    <option value="Genel">Genel</option>
                    <option value="Resmi">Resmi</option>
                    <option value="Muhasebe">Muhasebe (ikisine de)</option>
                  </select>
                </label>
                <label style={etiket}>
                  Sahiplik
                  {/* Kendi mi cirolu mu: karşılıksız çıkarsa alacağın kimden isteneceğini belirler. */}
                  <div style={{ display: "flex", gap: 5 }}>
                    {["Kendi", "Cirolu"].map((se) => (
                      <button
                        key={se}
                        type="button"
                        onClick={() => setForm({ ...form, sahiplik: se })}
                        style={{
                          fontSize: 11, fontWeight: 700, padding: "5px 10px", borderRadius: "var(--erp-r-sm)", cursor: "pointer",
                          border: `1px solid ${form.sahiplik === se ? "var(--erp-brown)" : "var(--erp-border)"}`,
                          background: form.sahiplik === se ? "var(--erp-brown)" : "#fff",
                          color: form.sahiplik === se ? "#fff" : "var(--erp-text-2)",
                        }}
                      >
                        {se}
                      </button>
                    ))}
                  </div>
                </label>
                <label style={{ ...etiket, width: 150 }}>
                  Keşideci
                  <input value={form.kesideci} onChange={(e) => setForm({ ...form, kesideci: e.target.value })} placeholder={form.sahiplik === "Cirolu" ? "Çeki asıl yazan" : "Ops."} style={kutu} />
                </label>
                <label style={{ ...etiket, flex: 1, minWidth: 140 }}>
                  Not
                  <input value={form.not} onChange={(e) => setForm({ ...form, not: e.target.value })} placeholder="Opsiyonel" style={kutu} />
                </label>
              </>
            );
          })()}
        </div>
      )}

      {gorunenler.length === 0 ? (
        <EmptyState text="Bu filtrede çek kaydı yok." />
      ) : (
        <div style={{ display: "grid", gap: 6 }}>
          {gorunenler.map((c) => {
            const cari = c.cariId ? (cariler || []).find((x) => x.id === c.cariId) : null;
            const renk = CEK_DURUM_RENK[c.durum] || "var(--erp-text-2)";
            return (
              <div
                key={c.id}
                data-cek-satir={c.id}
                {...sagTikIsleyicileri((x, y) => setCekMenu({ x, y, cek: c }))}
                // SATIRA DOKUNUNCA ÖZET AÇILIR (v1.461.0 — kullanıcı: "çekin üzerine tıklayınca kimden
                // alıp kime ciro ettiğimiz veya son durumu açılsın"). Satırdaki düğme, görsel ve
                // özet panelinin içi kendi işini yapıyor; yalnız boş alana/yazıya dokunuş açıp kapatır.
                onClick={(e) => {
                  if (e.target.closest("button, a, input, select, img, [data-cek-ozet]")) return;
                  setGecmisCekId(gecmisCekId === c.id ? null : c.id);
                }}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: "#fff", border: `1px solid ${gecmisCekId === c.id ? "var(--erp-accent)" : "var(--erp-line-soft)"}`, borderRadius: "var(--erp-r-md)", flexWrap: "wrap", cursor: "pointer" }}
              >
                <span className="mono" style={{ fontWeight: 700, fontSize: 12, color: c.tip === "Alınan" ? "var(--erp-primary)" : "var(--erp-warn)" }}>{c.tip}</span>
                <span className="mono" style={{ fontSize: 12 }}>{c.cekNo || "—"}</span>
                {cari && <span style={{ fontSize: 12, color: "var(--erp-info)" }}>{cari.unvan}</span>}
                {/* 7b-1: gizli tutar "gizli" (eskiden `undefined.toLocaleString` ekranı düşürürdü). */}
                <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>{kasaTutarGizliMi(c) ? GIZLI_HUCRE : <>{c.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[c.paraBirimi || "TRY"] || c.paraBirimi}</>}</span>
                <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>Vade: {c.vadeTarihi}</span>
                {/* BANKA VE KEŞİDECİ LİSTEDE GÖRÜNÜR. Vadesi gelen çeki ararken "hangi banka,
                    kim yazmış" bilgisi satırda olmalı; kartı açıp bakmak gerekmemeli.
                    "Cirolu" rozeti ayrıca vurgulanıyor: karşılıksız çıkarsa alacak ciro edenden
                    değil KEŞİDECİden istenir, bu satırdaki en kritik ayrım odur. */}
                {c.banka && <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{c.banka}{c.sube ? ` / ${c.sube}` : ""}</span>}
                {c.sahiplik === "Cirolu" && (
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#8A3D6B", background: "#8A3D6B14", border: "1px solid #8A3D6B44", borderRadius: "var(--erp-r-pill)", padding: "1px 7px" }}>
                    cirolu
                  </span>
                )}
                {/* DEFTER ROZETİ (v1.539.0): Genel varsayılan, yazmıyoruz; Resmi/Muhasebe satırda görünsün. */}
                {c.defter && c.defter !== "Genel" && (
                  <span data-cek-defter-rozet={c.defter} style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-primary)", background: "var(--erp-primary-soft, #0000000a)", border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-pill)", padding: "1px 7px" }}>
                    {c.defter === "Muhasebe" ? "Genel + Resmi" : "Resmi"}
                  </span>
                )}
                {c.kesideci && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>keşideci: {c.kesideci}</span>}
                {c.hareketId && (
                  <span title="Cari hareketinden otomatik oluştu" style={{ fontSize: 10, color: "var(--erp-primary)" }}>· cariden</span>
                )}
                {c.not && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{c.not}</span>}
                {/* İŞLEMLER — hangi işlemlerin yapılabileceğine `cekIzinliIslemler` karar
                    veriyor; ekran kendi kuralını koymuyor. İşlem kalmamışsa (ciro edilmiş çek)
                    düğme hiç çıkmıyor: devre dışı bir düğme "neden basamıyorum" sorusu doğurur. */}
                {/* 7b-1: tutarı gizli çekte işlem düğmesi yerine neden. */}
                {onIslem && cekIzinliIslemler(c).length > 0 && kasaTutarGizliMi(c) && (
                  <span data-cek-gizli={c.id} style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{KASA_GIZLI_NEDENI}</span>
                )}
                {onIslem && cekIzinliIslemler(c).length > 0 && !kasaTutarGizliMi(c) && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: "3px 10px", fontSize: 11, color: "var(--erp-info)" }}
                    title="Ciro, iade, bankaya tahsile verme…"
                    onClick={() => {
                      setIslemCek(c);
                      setSecilenIslem(null);
                      setIslemForm({ cariId: "", bankaId: "", hesapSecim: "", tutar: String(c.tutar), paraBirimi: c.paraBirimi || "TRY", kurGirdi: "", not: "" });
                    }}
                  >
                    <ArrowRight size={12} /> İşlemler
                  </button>
                )}
                {/* YAZDIR satırdan kalktı (v1.636.0): sağ tık menüsünde (son işlemin belgesi; işlem yoksa giriş bordrosu). */}
                <button
                  type="button"
                  data-cek-ayrinti={c.id}
                  className="btn-ghost"
                  style={{ padding: "3px 10px", fontSize: 11, color: "var(--erp-text-2)" }}
                  onClick={() => setGecmisCekId(gecmisCekId === c.id ? null : c.id)}
                >
                  <FileText size={12} /> Ayrıntı{(c.gecmis || []).length > 0 ? ` · Geçmiş (${(c.gecmis || []).length})` : ""}
                </button>
                {/* ÇEK RESMİ — ön ve arka. Fotoğraf ÇEKİN KENDİSİNİN kanıtı: numara, keşideci ve
                    banka elle girilirken yanlış yazılabilir, fotoğraf yazılamaz. Küçük önizleme
                    satırda; büyütmek ve değiştirmek için tıklanıyor. */}
                {onGorselKaydet && (() => {
                  const g = (gorseller || []).find((x) => x.id === c.id) || {};
                  return (
                    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                      <ColorSwatch
                        src={g.on || ""}
                        size={26}
                        baslik="Çekin ÖN yüzü"
                        onUrlSave={(src) => onGorselKaydet(c.id, { ...g, on: src })}
                        onRemove={g.on ? () => onGorselKaydet(c.id, { ...g, on: "" }) : undefined}
                      />
                      <ColorSwatch
                        src={g.arka || ""}
                        size={26}
                        baslik="Çekin ARKA yüzü"
                        onUrlSave={(src) => onGorselKaydet(c.id, { ...g, arka: src })}
                        onRemove={g.arka ? () => onGorselKaydet(c.id, { ...g, arka: "" }) : undefined}
                      />
                    </span>
                  );
                })()}
                {/* TAHSİLDEKİ ÇEKİN BANKASI listede duruyor — "hangi bankada tahsil bekliyor"
                    sorusu geçmişi açmayı gerektirmesin. */}
                {c.durum === "Tahsilde" && c.tahsilBankaAd && (
                  <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-info)", background: "#3D6B8A14", padding: "2px 8px", borderRadius: "var(--erp-r-pill)" }}>
                    {c.tahsilBankaAd} · tahsilde
                  </span>
                )}
                {/* DURUM ARTIK SEÇİLMİYOR, GÖSTERİLİYOR (kullanıcı, 6 Eylül: "ciro edildi,
                    bankaya tahsilinde vs. seçmeli olmasın, zaten işlem yapıp yön belirliyoruz").
                    Serbest seçim, "Ciro Edildi" yazıp karşı tarafta hiçbir kayıt doğurmamak
                    demekti; işlemler penceresi hem durumu değiştiriyor hem gereken kaydı yazıyor. */}
                <span
                  className="mono"
                  style={{
                    marginLeft: "auto", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: "var(--erp-r-pill)",
                    border: `1.5px solid ${renk}`, background: alfaEkle(renk, "1A"), color: renk, whiteSpace: "nowrap",
                  }}
                >
                  {c.durum}
                </span>
                {/* SON İŞLEMİ GERİ AL + SİL satırdan kalktı (v1.636.0 — kullanıcı: "sağ mantığını her yer için yapalım"): sağ tık
                    menüsünde. İkisi de İKİ ADIMLI: geri alma onayı burada (satırda), silme standart onay penceresinde. */}
                {cekOnay && cekOnay.id === c.id && (
                  <span data-cek-onay={cekOnay.tur} onClick={(e) => e.stopPropagation()} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                    <span style={{ color: "var(--erp-warn)", fontWeight: 700 }}>
                      Son işlem geri alınsın mı?
                    </span>
                    <button type="button" className="btn-ghost" data-cek-onay-evet={cekOnay.tur}
                      style={{ padding: "3px 10px", fontSize: 11, color: "#fff", background: "var(--erp-warn)", borderColor: "var(--erp-warn)" }}
                      onClick={() => { setCekOnay(null); onSonIslemiGeriAl(c.id); }}>
                      Evet, geri al
                    </button>
                    <button type="button" className="btn-ghost" style={{ padding: "3px 10px", fontSize: 11 }} onClick={() => setCekOnay(null)}>Vazgeç</button>
                  </span>
                )}
                {/* ÇEK ÖZETİ + GEÇMİŞ (v1.461.0). Üstte üç soru cümleyle: kimden geldi, şimdi nerede,
                    vadesine ne kadar var (kural `cekOzeti`). Altta yolculuk: giriş + her işlem,
                    eskiden yeniye; geri alınan işlem üstü çizili. Geçmiş EKLENİR, üzerine yazılmaz. */}
                {gecmisCekId === c.id && (() => {
                  const oz = cekOzeti(c, { cariler });
                  const renk = CEK_DURUM_RENK[c.durum] || "var(--erp-text-2)";
                  // 7b-1 (17 Aralık, M7b1-fk): maskeli çekte (gizli işaretli) eksik tutar "0" değil "gizli".
                  const para = (t, p) => ((t === undefined || t === null) && gizliAlanKumesi(c).size ? GIZLI_HUCRE : `${Number(t || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[p] || p}`);
                  const kutu = { padding: "8px 10px", background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)", display: "grid", gap: 2, fontSize: 12 };
                  const baslik = { fontSize: 10, fontWeight: 700, color: "var(--erp-text-3)", textTransform: "uppercase", letterSpacing: ".04em" };
                  return (
                    <div data-cek-ozet={c.id} style={{ flexBasis: "100%", marginTop: 8, padding: 10, background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", display: "grid", gap: 10, cursor: "default" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
                        <div style={kutu} data-cek-ozet-kimden="1">
                          <span style={baslik}>{oz.kimden.etiket}</span>
                          <b style={{ color: "var(--erp-info)" }}>{oz.kimden.ad || "—"}</b>
                          <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                            {oz.kimden.tarih ? tarihYaz(oz.kimden.tarih) : "tarih yok"}{oz.kimden.fisNo ? ` · ${oz.kimden.fisNo}` : ""}
                          </span>
                          {oz.kimden.islenen && (
                            <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>Cariye işlenen: <b className="mono">{para(oz.kimden.islenen.tutar, oz.kimden.islenen.pb)}</b></span>
                          )}
                        </div>
                        <div style={{ ...kutu, borderColor: renk }} data-cek-ozet-nerede="1">
                          <span style={baslik}>Şu an</span>
                          <b style={{ color: renk }}>{oz.nerede.cumle}</b>
                          {(oz.nerede.tarih || oz.nerede.fisNo) && (
                            <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                              {oz.nerede.tarih ? tarihYaz(oz.nerede.tarih) : ""}{oz.nerede.fisNo ? ` · ${oz.nerede.fisNo}` : ""}
                            </span>
                          )}
                          {oz.nerede.islenen && (
                            <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>Karşı tarafa işlenen: <b className="mono">{para(oz.nerede.islenen.tutar, oz.nerede.islenen.pb)}</b></span>
                          )}
                        </div>
                        <div style={kutu} data-cek-ozet-vade="1">
                          <span style={baslik}>Vade</span>
                          <b className="mono">{c.vadeTarihi ? tarihYaz(c.vadeTarihi) : "—"}</b>
                          {oz.vade && (
                            <span style={{ fontSize: 11, fontWeight: 700, color: oz.vade.gun < 0 ? "var(--erp-warn)" : oz.vade.gun <= 7 ? "#B7791F" : "var(--erp-text-2)" }}>{oz.vade.metin}</span>
                          )}
                          <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{para(c.tutar, c.paraBirimi || "TRY")}{c.banka ? ` · ${c.banka}` : ""}</span>
                        </div>
                      </div>
                      <div style={{ display: "grid", gap: 4 }}>
                        <span style={baslik}>Yolculuk</span>
                        {oz.adimlar.map((a, i) => (
                          <div key={a.id || "giris"} data-cek-adim={i} className="mono" style={{ fontSize: 11, color: a.iptal || a.geriAlma ? "var(--erp-text-3)" : "var(--erp-text)", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <span style={{ color: "var(--erp-text-3)", minWidth: 70 }}>{a.tarih ? tarihYaz(a.tarih) : "—"}</span>
                            <b style={{ textDecoration: a.iptal ? "line-through" : "none" }}>{a.baslik}</b>
                            {a.ayrinti && <span style={{ color: "var(--erp-info)" }}>{a.ayrinti}</span>}
                            {a.fisNo && <span style={{ color: "var(--erp-text-2)" }}>{a.fisNo}</span>}
                            {a.iptal && <span style={{ fontSize: 10, color: "var(--erp-warn)" }}>geri alındı</span>}
                            {onYazdir && (
                              <button type="button" {...(a.id ? { "data-cek-gecmis-yazdir": a.id } : { "data-cek-giris-yazdir": c.id })} className="btn-ghost"
                                title={`${a.baslik} belgesini yazdır`} style={{ padding: "0 6px", fontSize: 10, marginLeft: "auto" }}
                                onClick={() => onYazdir(c.id, a.id)}>
                                <Printer size={11} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* ---- İŞLEM PENCERESİ -----------------------------------------------------------------
          İki aşamalı: önce hangi işlem, sonra o işlemin gerektirdiği alanlar. Beş işlemin
          alanlarını birden göstermek pencereyi de liste kadar kalabalık yapardı. */}
      {islemCek && (() => {
        const c = islemCek;
        const izinli = cekIzinliIslemler(c);
        const tanim = secilenIslem ? CEK_ISLEMLERI[secilenIslem] : null;
        const cekPB = c.paraBirimi || "TRY";
        // TAHSİL HESABI. Tahsildeki çekin parası VERİLDİĞİ BANKAYA girer; sorulmuyor, yazılıyor
        // (kullanıcı, 10 Eylül). Portföydeki çek doğrudan tahsil edildiyse hesap seçiliyor.
        const tahsilBankasi = c.durum === "Tahsilde" && c.tahsilBankaId
          ? (bankalar || []).find((b) => b.id === c.tahsilBankaId) || null : null;
        const hedefHesap = (() => {
          if (!tanim || !tanim.hesapGerekli) return null;
          if (tahsilBankasi) return { tur: "banka", hesap: tahsilBankasi, sabit: true };
          const [tur, id] = (islemForm.hesapSecim || "").split(":");
          const h = (tur === "kasa" ? (kasalar || []) : (bankalar || [])).find((x) => x.id === id);
          return h ? { tur, hesap: h, sabit: false } : null;
        })();
        // Hesaba girecek tutar HESABIN biriminde; ciroda cariye işlenecek birim seçilebiliyor.
        const hedefPB = hedefHesap ? (hedefHesap.hesap.paraBirimi || "TRY") : (islemForm.paraBirimi || cekPB);
        // Tahsil formu açılırken tutar hesabın birimine göre ön doluyor (kur çevirici, çift yönlü).
        const tahsilTutarOnerisi = (hesap) => {
          const pb = (hesap && hesap.paraBirimi) || "TRY";
          const sr = kurSorusu(cekPB, pb, kurlar);
          const on = sr ? kurUygula(c.tutar, sr.onerilen, sr.bolme) : c.tutar;
          return on != null ? String(on) : "";
        };
        const soru = kurSorusu(cekPB, hedefPB, kurlar);
        const hedefTutar = parseFloat(islemForm.tutar);
        const kurKutusu = (() => {
          if (!soru) return "";
          if (islemForm.kurGirdi !== "") return islemForm.kurGirdi;
          const k = kurTersHesapla(c.tutar, hedefTutar, soru.bolme);
          return k != null ? k : (soru.onerilen != null ? soru.onerilen : "");
        })();
        const eksik = tanim && ((tanim.cariGerekli && !islemForm.cariId) || (tanim.bankaGerekli && !islemForm.bankaId)
          || (tanim.hesapGerekli && (!hedefHesap || (hedefPB !== cekPB && !(parseFloat(islemForm.tutar) > 0)))));
        // Kur çevirici: ciroda her zaman, tahsilde hesap çekten farklı birimdeyse.
        const kurAlaniGoster = tanim && (tanim.cariGerekli || (tanim.hesapGerekli && hedefHesap && hedefPB !== cekPB));
        return (
          <div
            onClick={() => setIslemCek(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(34,27,20,.45)", zIndex: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: "var(--erp-panel)", borderRadius: "var(--erp-r-lg)", padding: 16, width: "min(560px, 100%)", maxHeight: "85vh", overflowY: "auto", boxShadow: "none", }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <b style={{ fontSize: 15, color: "var(--erp-text)" }}>Çek İşlemleri</b>
                <button className="btn-ghost" style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 12 }} onClick={() => setIslemCek(null)}>
                  <X size={13} /> Kapat
                </button>
              </div>
              <div className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 12 }}>
                {c.cekNo ? `No ${c.cekNo}` : "numarasız"} · {c.tutar.toLocaleString("tr-TR")} {PARA_SEMBOLU[cekPB] || cekPB}
                {c.banka ? ` · ${c.banka}` : ""} · vade {c.vadeTarihi || "—"} · <b>{c.durum}</b>
              </div>

              {!secilenIslem ? (
                <div style={{ display: "grid", gap: 6 }}>
                  {izinli.map((i) => (
                    <button
                      key={i.anahtar}
                      type="button"
                      className="btn-ghost"
                      style={{ padding: "10px 12px", fontSize: 13, textAlign: "left", display: "block" }}
                      onClick={() => {
                        setSecilenIslem(i.anahtar);
                        // Tahsil bankası belliyse tutar onun birimine göre hemen ön doluyor.
                        if (i.anahtar === "tahsil" && tahsilBankasi) {
                          setIslemForm({ ...islemForm, tutar: tahsilTutarOnerisi(tahsilBankasi), kurGirdi: "" });
                        }
                      }}
                    >
                      <b>{i.ad}</b>
                      <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 2 }}>{i.aciklama}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    <b style={{ color: "var(--erp-text)" }}>{tanim.ad}</b> — {tanim.aciklama}
                  </div>

                  {tanim.cariGerekli && (
                    <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      Kime ciro ediliyor
                      <select
                        value={islemForm.cariId}
                        onChange={(e) => {
                          // ALICI CARİNİN HESAP BİRİMİ varsayılan (v1.459.0): TL çek dolar carisine
                          // ciro edilince tutar güncel kurla $'a çevrilmiş gelir; değiştirilebilir.
                          const cr = (cariler || []).find((x) => x.id === e.target.value);
                          const pb = (cr && cr.paraBirimi) || cekPB;
                          const sr = kurSorusu(cekPB, pb, kurlar);
                          const on = sr ? kurUygula(c.tutar, sr.onerilen, sr.bolme) : c.tutar;
                          setIslemForm({ ...islemForm, cariId: e.target.value, paraBirimi: pb, tutar: on != null ? String(on) : String(c.tutar), kurGirdi: "" });
                        }}
                        style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                      >
                        <option value="">Seçin…</option>
                        {/* Çeki VEREN cariye geri ciro anlamsız — o işlemin adı "İade Et". */}
                        {(cariler || []).filter((x) => x.id !== c.cariId).map((x) => (
                          <option key={x.id} value={x.id}>{x.unvan}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {tanim.bankaGerekli && (
                    <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      Hangi bankaya tahsile veriliyor
                      {(bankalar || []).length === 0 ? (
                        <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>
                          Tanımlı banka yok — önce Banka sekmesinden ekleyin.
                        </span>
                      ) : (
                        <select
                          value={islemForm.bankaId}
                          onChange={(e) => setIslemForm({ ...islemForm, bankaId: e.target.value })}
                          style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                        >
                          <option value="">Seçin…</option>
                          {(bankalar || []).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
                        </select>
                      )}
                    </label>
                  )}

                  {tanim.hesapGerekli && (
                    <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      {c.durum === "Tahsilde" ? "Paranın gireceği banka (çekin tahsile verildiği)" : "Para hangi kasaya/bankaya girdi"}
                      {hedefHesap && hedefHesap.sabit ? (
                        <span data-tahsil-hesabi="1" className="mono" style={{ fontSize: 12, color: "var(--erp-info)", fontWeight: 700 }}>
                          {hedefHesap.hesap.ad} · {hedefHesap.hesap.paraBirimi || "TRY"}
                        </span>
                      ) : ((kasalar || []).length + (bankalar || []).length === 0 ? (
                        <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>
                          Tanımlı kasa/banka yok — önce Kasa ya da Banka sekmesinden ekleyin.
                        </span>
                      ) : (
                        <select
                          value={islemForm.hesapSecim}
                          onChange={(e) => {
                            const [tur, id] = e.target.value.split(":");
                            const h = (tur === "kasa" ? (kasalar || []) : (bankalar || [])).find((x) => x.id === id);
                            setIslemForm({ ...islemForm, hesapSecim: e.target.value, tutar: h ? tahsilTutarOnerisi(h) : islemForm.tutar, kurGirdi: "" });
                          }}
                          style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                        >
                          <option value="">Seçin…</option>
                          {(kasalar || []).map((k) => <option key={k.id} value={`kasa:${k.id}`}>Kasa: {k.ad} ({k.paraBirimi || "TRY"})</option>)}
                          {(bankalar || []).map((b) => <option key={b.id} value={`banka:${b.id}`}>Banka: {b.ad} ({b.paraBirimi || "TRY"})</option>)}
                        </select>
                      ))}
                      {c.durum === "Tahsilde" && !tahsilBankasi && (
                        <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>
                          Çekin tahsile verildiği banka hesabı bulunamadı — paranın girdiği hesabı seçin.
                        </span>
                      )}
                    </label>
                  )}

                  {/* KUR ÇEVİRİCİ: ciroda cariye işlenecek tutar, tahsilde hesaba girecek tutar çekin
                      biriminden farklı olabilir. "Para olan her yerde" kuralı (kullanıcı, 6 Eylül). */}
                  {kurAlaniGoster && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                        {tanim.hesapGerekli ? "Hesaba girecek" : "Cariye işlenecek"}
                        <span style={{ display: "flex", gap: 4 }}>
                          <input
                            type="number" step="any" min="0"
                            value={islemForm.tutar}
                            onChange={(e) => setIslemForm({ ...islemForm, tutar: e.target.value, kurGirdi: "" })}
                            style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, width: 110, textAlign: "right" }}
                          />
                          {/* Tahsilde birim HESABIN birimi, seçilemez: başka bir birimde yazmak hesabın
                              bakiyesini bozardı. */}
                          {tanim.hesapGerekli ? (
                            <span className="mono" style={{ alignSelf: "center", fontSize: 12, fontWeight: 700 }}>{hedefPB}</span>
                          ) : (
                          <select
                            value={hedefPB}
                            onChange={(e) => {
                              const yeniSoru = kurSorusu(cekPB, e.target.value, kurlar);
                              const on = yeniSoru ? kurUygula(c.tutar, yeniSoru.onerilen, yeniSoru.bolme) : c.tutar;
                              setIslemForm({ ...islemForm, paraBirimi: e.target.value, tutar: on != null ? String(on) : String(c.tutar), kurGirdi: "" });
                            }}
                            style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                          >
                            {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
                          </select>
                          )}
                        </span>
                      </label>
                      {soru && (
                        <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                          {`Kur (1 ${soru.a} = ? ${soru.b})`}
                          <input
                            type="number" step="any" min="0"
                            value={kurKutusu}
                            onChange={(e) => {
                              const yeniTutar = kurUygula(c.tutar, parseFloat(e.target.value), soru.bolme);
                              setIslemForm({ ...islemForm, kurGirdi: e.target.value, tutar: yeniTutar != null ? String(yeniTutar) : islemForm.tutar });
                            }}
                            style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12, width: 100 }}
                          />
                        </label>
                      )}
                    </div>
                  )}

                  <label style={{ display: "grid", gap: 3, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Not (opsiyonel)
                    <input
                      value={islemForm.not}
                      onChange={(e) => setIslemForm({ ...islemForm, not: e.target.value })}
                      style={{ padding: "6px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 12 }}
                    />
                  </label>

                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      className="btn-primary"
                      disabled={eksik}
                      style={{ padding: "6px 14px", fontSize: 12, opacity: eksik ? 0.5 : 1 }}
                      onClick={async () => {
                        const banka = (bankalar || []).find((b) => b.id === islemForm.bankaId);
                        // Sonuç beklenir (v1.738.0): sunucu fişi kesemezse (false) pencere açık kalır.
                        const ok = await onIslem(c.id, secilenIslem, {
                          cariId: islemForm.cariId,
                          bankaId: islemForm.bankaId,
                          bankaAd: banka ? banka.ad : null,
                          hesapTur: hedefHesap ? hedefHesap.tur : null,
                          hesapId: hedefHesap ? hedefHesap.hesap.id : null,
                          tutar: parseFloat(islemForm.tutar) || c.tutar,
                          paraBirimi: hedefPB,
                          not: islemForm.not,
                        });
                        if (ok === false) return;
                        setIslemCek(null);
                      }}
                    >
                      {tanim.ad}
                    </button>
                    <button className="btn-ghost" style={{ padding: "6px 14px", fontSize: 12 }} onClick={() => setSecilenIslem(null)}>
                      Geri
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

