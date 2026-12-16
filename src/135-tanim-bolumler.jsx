// Otomatik yedeklerin durumu ve geri yükleme. Geri yükleme İKİ AŞAMALI onay ister: mevcut verinin
// tamamını değiştiren bir işlem, tek tıkla yapılmamalı.
// Kaydetme hatalarının sebebini GÖRÜNÜR kılar. "Kaydedilemedi" mesajı tek başına çıkmaz sokak:
// kullanıcı neyin fazla yer kapladığını bilmeden hiçbir şey yapamaz. Burada her anahtarın boyutu ve
// en çok yer kaplayan ürünler listelenir, böylece hangi görselin küçültüleceği belli olur.
// Bulut bağlantısı ve göç — Genel sekmesinde, yedekleme/depolama bölümlerinin yanında.
// Renk ve beden tanımlarının arasına koymak yanlıştı: bu bir VERİ ALTYAPISI ayarı, atölye tanımı değil.
function SupabaseBolumu({ supabaseBagli, gocDurumu, onSupabaseyeGoc }) {
  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--erp-line-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>Bulut Veritabanı</span>
        <span
          className="mono"
          style={{
            fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)",
            background: supabaseBagli ? "#2F6B4F22" : "#9B8B7222",
            color: supabaseBagli ? "#2F6B4F" : "var(--erp-text-2)",
          }}
        >
          {supabaseBagli ? "BAĞLI" : "KAPALI"}
        </span>
        {supabaseBagli && (
          <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
            {SUPABASE_URL.replace("https://", "")}
          </span>
        )}
      </div>
      {/* FİRMA (v1.642.0): bu cihaz hangi firmanın projesine bağlı; değiştirme penceresi 032'de. */}
      <div style={{ marginBottom: 10 }}><FirmaSatiri /></div>
      {supabaseBagli ? <KurulumDosyasiDugmesi /> : null}

      {!supabaseBagli ? (
        <div style={{ fontSize: 12, color: "var(--erp-text-2)", lineHeight: 1.7 }}>
          Bağlantı tanımlı değil. Uygulama tarayıcı deposuyla çalışıyor — veriler yalnızca bu
          bilgisayarda duruyor ve başka kullanıcılar göremiyor.
          <div style={{ marginTop: 8, background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 10 }}>
            Bağlamak için kodun başındaki <b className="mono">SUPABASE_URL</b> ve{" "}
            <b className="mono">SUPABASE_ANAHTAR</b> alanlarını Supabase panelindeki{" "}
            <b>Settings → API Keys</b> değerleriyle doldurun.
          </div>
        </div>
      ) : (
        <div>
          <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 10px", lineHeight: 1.7 }}>
            Her değişiklikte yalnızca <b>değişen kayıtlar</b> buluta yazılır. Tarayıcı kopyası da
            tutulmaya devam eder: internet kesildiğinde uygulama son bilinen hâlle açılabilir.
          </p>

          {/* Göç TEK SEFERLİKTİR ama tekrarı zarar vermez: kayıtlar id üzerinden upsert edilir. */}
          <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginBottom: 6 }}>
              Mevcut veriyi buluta taşı
            </div>
            <p style={{ fontSize: 11, color: "var(--erp-text-2)", margin: "0 0 10px", lineHeight: 1.6 }}>
              Bu bilgisayardaki ürün, stok, cari, sipariş ve üretim kayıtlarını Supabase'e aktarır.
              Bir kez çalıştırmak yeterli; tekrar çalıştırmak kayıtları çoğaltmaz.
              <b> Önce yedek almanız önerilir.</b>
            </p>
            <button
              className="btn-primary"
              disabled={!!(gocDurumu && gocDurumu.calisiyor)}
              onClick={onSupabaseyeGoc}
              style={{ background: "#2F6B4F" }}
            >
              {gocDurumu && gocDurumu.calisiyor ? `Aktarılıyor — ${gocDurumu.adim}…` : "Buluta Aktar"}
            </button>

            {gocDurumu && gocDurumu.ozet && (
              <div style={{ marginTop: 10, fontSize: 11, color: "#2F6B4F", lineHeight: 1.7 }}>
                ✓ {gocDurumu.ozet.urunler || 0} ürün · {gocDurumu.ozet.cariler || 0} cari ·{" "}
                {gocDurumu.ozet.siparisler || 0} sipariş · {gocDurumu.ozet.uretim || 0} üretim ·{" "}
                {gocDurumu.ozet.stok_rezervasyonlari || 0} rezervasyon
                <div style={{ color: "var(--erp-text-2)", marginTop: 3 }}>
                  Varyantlar, stok hareketleri, kalemler ve atamalar da ilgili tablolara aktarıldı.
                </div>
              </div>
            )}
            {gocDurumu && gocDurumu.hata && (
              <div style={{ marginTop: 10, fontSize: 11, color: "var(--erp-warn)", lineHeight: 1.6 }}>
                Durdu: {gocDurumu.hata}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Defteri tutmayan ürünleri topluca düzeltir.
//
// Ürün ürün gezip düğmeye basmak, 50 ürünlük bir stokta yapılabilir bir iş değil. Üstelik hangi
// ürünün bozuk olduğunu bulmak için hepsini tek tek açmak gerekiyordu.
// MAMUL RENKLERİNİ KODLA (v1.717.0, 083): kodsuz (düz adlı) mamul renklerini listeler, "ne olacağı"nı gösterir
// (Tanımlar'daki plan — yazmaz), kullanıcı iki adımda onaylayınca `onKodla` bütün kayıtlarda yeniden adlandırır.
// Kodsuz renk yoksa görünmez. Yalnız Yönetici'ye (130'da sarılı).
function MamulRenkKodlamaBolumu({ stok, tanimlar, onKodla }) {
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const kodsuz = kodsuzMamulRenkleri(stok);
  if (kodsuz.length === 0) return null;
  const plan = mamulRenkKodlamaPlani(tanimlar, kodsuz.map((k) => k.renk), { uidUret: (o) => `${o}-onizleme` });
  const urunSayisi = new Set(kodsuz.map((k) => k.urunId)).size;
  return (
    <div data-mamul-renk-kodlama={kodsuz.length} style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--erp-line-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        <Palette size={14} color="var(--erp-warn)" />
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>Kodsuz Mamul Renkleri</span>
        <span className="mono" style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "#B85C2E22", color: "var(--erp-warn)" }}>
          {kodsuz.length} renk · {urunSayisi} ürün
        </span>
      </div>
      <p style={{ fontSize: 11, color: "var(--erp-text-2)", margin: "0 0 10px", lineHeight: 1.6 }}>
        Mamul renkleri artık her yerde <b>model rengi</b> biçiminde ("1058 - Taba Süet"). Bu ürünlerde eski düz adlı renkler var;
        dönüştürünce her biri için Tanımlar'da 1 renkli model rengi açılır (renk tanımı yoksa o da) ve ad <b>bütün kayıtlarda</b>
        değişir: varyant, reçete, stok hareketi, harici barkod, sipariş kalemi, üretim, koli ve teklif kalemi. Stok miktarları değişmez.
        {plan.acilanRenkler.length ? ` ${plan.acilanRenkler.length} yeni renk tanımı açılacak.` : ""} Önce yedek almanız önerilir.
      </p>
      <div style={{ display: "grid", gap: 4, marginBottom: 10, maxHeight: 200, overflowY: "auto" }}>
        {kodsuz.map((k) => (
          <div key={`${k.urunId}|${k.renk}`} data-mamul-renk-kodsuz={k.renk} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 600, minWidth: 130 }}>{k.urunAd}</span>
            <span className="mono" style={{ color: "var(--erp-text-2)" }}>{k.renk} → <b style={{ color: "var(--erp-text)" }}>{plan.etiketler[k.renk] || "?"}</b></span>
          </div>
        ))}
      </div>
      {!onay ? (
        <button className="btn-primary" data-mamul-renk-kodla="1" disabled={calisiyor} style={{ background: "var(--erp-brown)" }} onClick={() => setOnay(true)}>
          <Palette size={13} /> {kodsuz.length} rengi model rengine dönüştür…
        </button>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "8px 10px", background: "#B85C2E11", border: "1px solid #B85C2E55", borderRadius: "var(--erp-r-sm)" }}>
          <span style={{ fontSize: 12 }}><b>{kodsuz.length} renk, {urunSayisi} ürün</b> ve bağlı bütün kayıtlar yeniden adlandırılacak. Geri alınamaz; emin misiniz?</span>
          <button className="btn-primary btn-save" data-mamul-renk-kodla-onay="1" disabled={calisiyor} style={{ padding: "5px 12px", fontSize: 12 }}
            onClick={async () => { setCalisiyor(true); try { await onKodla(); } finally { setCalisiyor(false); setOnay(false); } }}>
            <Check size={13} /> Evet, dönüştür
          </button>
          <button className="btn-ghost" style={{ padding: "5px 10px", fontSize: 12 }} disabled={calisiyor} onClick={() => setOnay(false)}>Vazgeç</button>
        </div>
      )}
    </div>
  );
}

function DefterOnarimBolumu({ stok, onOnar }) {
  const [calisiyor, setCalisiyor] = useState(false);

  // Bozuk ürünler: kayıtlı stok ile hareket neti tutmayanlar.
  const bozuklar = (stok || []).map((u) => {
    const hareketNet = stokYuvarla((u.hareketler || []).reduce((t, h) => t + (h.miktar || 0), 0));
    const bakiye = stokYuvarla((u.variants || []).reduce((t, v) => t + (v.miktar || 0), 0));
    return { urun: u, fark: stokYuvarla(bakiye - hareketNet), bakiye, hareketNet };
  }).filter((x) => Math.abs(x.fark) > 0.000001);

  if (bozuklar.length === 0) return null;

  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--erp-line-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        <AlertTriangle size={14} color="var(--erp-warn)" />
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>Defter Onarımı</span>
        <span className="mono" style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "#B85C2E22", color: "var(--erp-warn)" }}>
          {bozuklar.length} ürün
        </span>
      </div>
      <p style={{ fontSize: 11, color: "var(--erp-text-2)", margin: "0 0 10px", lineHeight: 1.6 }}>
        Bu ürünlerde kayıtlı stok ile hareket geçmişi tutmuyor. Sebebi genelde ürün açılırken
        girilen başlangıç miktarının hareket üretmemesi. <b>Stok miktarları DEĞİŞMEZ</b> — yalnızca
        farkı açıklayan açılış hareketleri yazılır, böylece geçmiş tutarlı hale gelir.
      </p>

      <div style={{ display: "grid", gap: 4, marginBottom: 10, maxHeight: 160, overflowY: "auto" }}>
        {bozuklar.map((x) => (
          <div key={x.urun.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 600, minWidth: 130 }}>{x.urun.ad}</span>
            <span className="mono" style={{ color: "var(--erp-text-2)" }}>
              stok {x.bakiye} · hareket {x.hareketNet} ·{" "}
              <b style={{ color: "var(--erp-warn)" }}>{x.fark > 0 ? "+" : ""}{x.fark}</b> {x.urun.birim || ""}
            </span>
          </div>
        ))}
      </div>

      <button
        className="btn-primary"
        disabled={calisiyor}
        style={{ background: "var(--erp-brown)" }}
        onClick={() => {
          setCalisiyor(true);
          try { onOnar(bozuklar.map((x) => x.urun.id)); } finally { setCalisiyor(false); }
        }}
      >
        {calisiyor ? "Onarılıyor…" : `${bozuklar.length} ürünü onar`}
      </button>
    </div>
  );
}

function DepolamaDurumuBolumu({ stok, cariler, tanimlar }) {
  const [acik, setAcik] = useState(false);

  // KAYDEDİLEN hâlin boyutu (v1.635.1 — kullanıcı ekranında "stok %68 dolu"). v1.548'den beri ürün görselleri stok
  // kaydında DEĞİL, ürün başına ayrı anahtarda (062 `gorselleriAyir`); sınır (DEPO_SINIRI) da yazılan görselsiz kayda
  // uygulanıyor. Bellekteki görselli listeyi ölçmek, gerçekte ~%5 dolu kaydı %68 gösteriyordu.
  const stokBayt = veriBoyutu(gorselleriAyir(stok || []).stok);
  const cariBayt = veriBoyutu(cariler || []);
  const tanimBayt = veriBoyutu(tanimlar || {});

  // Ürün başına görsel yükü: kapak görseli + renk görselleri. Hareketler ayrı sayılır çünkü çözümü
  // farklıdır (görsel küçültülür, hareket geçmişi ise arşivlenir).
  const urunler = (stok || []).map((p) => {
    const gorselBayt = veriBoyutu(p.kapakResmi || "") + veriBoyutu(p.renkResimleri || {});
    const hareketBayt = veriBoyutu(p.hareketler || []);
    return { ad: p.ad, gorselBayt, hareketBayt, toplam: veriBoyutu(p), hareketSayisi: (p.hareketler || []).length };
  }).sort((a, b) => b.toplam - a.toplam);

  const toplamGorsel = urunler.reduce((s, u) => s + u.gorselBayt, 0);
  const doluluk = Math.min(100, Math.round((stokBayt / DEPO_SINIRI) * 100));
  const tehlikede = stokBayt > DEPO_UYARI_ESIGI;

  // TARAYICI DEPOSUNUN GERÇEK DOLULUĞU.
  //
  // Yukarıdaki hesaplar tek tek KAYITLARI kendi sınırlarına (DEPO_SINIRI) göre ölçüyor. Ama
  // tarayıcının TOPLAM bir sınırı da var (çoğunda ~5 MB) ve bütün kayıtlar onu paylaşıyor.
  // Bildirilen hata tam buradan geldi: stok kaydı 523 KB (yani kendi sınırının %10'u, panel yemyeşil)
  // olmasına rağmen depo başka kayıtlarla dolduğu için yazılamadı. Kendi sınırına bakan bir panel,
  // dolu bir depoyu "boş" gösteriyordu.
  const kullanim = depoKullanimi();
  const karakterYuku = depoKarakterYuku();
  const [kota, setKota] = useState(null);
  useEffect(() => { let iptal = false; depoKotasi().then((k) => { if (!iptal) setKota(k); }); return () => { iptal = true; }; }, []);
  // Tarayıcının kendi rakamı asenkron geliyor; gelene kadar panel yalnızca ölçebildiğini gösterir.


  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--erp-line-soft)" }}>
      <button
        type="button"
        onClick={() => setAcik((v) => !v)}
        style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", cursor: "pointer", padding: 0, textAlign: "left" }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>Depolama Durumu</span>
        <span
          className="mono"
          style={{
            fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)",
            background: tehlikede ? "var(--erp-warn)" : doluluk > 60 ? "#C9A06322" : "#4E6B4E1A",
            color: tehlikede ? "#fff" : doluluk > 60 ? "var(--erp-brown)" : "var(--erp-primary)",
          }}
        >
          stok %{doluluk} dolu
        </span>
        {acik ? <ChevronUp size={14} color="var(--erp-text-3)" /> : <ChevronDown size={14} color="var(--erp-text-3)" />}
      </button>

      {tehlikede && (
        <div style={{ marginTop: 8, background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, fontSize: 12, color: "#7A3B22", lineHeight: 1.6 }}>
          <b style={{ color: "var(--erp-warn)" }}>Stok verisi kayıt sınırına ulaştı ({boyutMetni(stokBayt)} / {boyutMetni(DEPO_SINIRI)}).</b>
          {" "}Bu durumda hiçbir stok değişikliği kaydedilemez — silme yaparsınız, ekrandan gider, sayfa
          yenilenince geri gelir. Aşağıdaki listeden en çok hareketi olan ürünlere bakın (görseller bu kayda
          dahil değil).
        </div>
      )}

      {acik && kullanim && (
        <div style={{ marginTop: 10, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
          <div style={{ background: "var(--erp-panel)", padding: "6px 10px", fontSize: 11, fontWeight: 700, color: "var(--erp-text)" }}>
            Tarayıcı deposu — kayıt bazında ({boyutMetni(kullanim.toplam)})
          </div>
          {/* DOLULUK KARAKTER ÜZERİNDEN. `navigator.storage.estimate()` localStorage'ı KAPSAMIYOR —
              bildirilen olayda "0 B / 10240 MB" döndürdü, yani depo dolmuşken bomboş gösterdi.
              O yüzden buradaki ölçü tarayıcının rakamı değil, bizim saydığımız karakter. */}
          <div style={{ padding: "8px 10px", fontSize: 11, color: "var(--erp-text)", borderTop: "1px solid var(--erp-head)", lineHeight: 1.7 }}>
            {/* ASIL DEPO ARTIK INDEXEDDB. Kotası localStorage'ınkiyle kıyaslanamayacak kadar büyük
                ve `estimate()` onu doğru ölçüyor. Aşağıdaki localStorage bölümü yalnızca ESKİ
                kayıtlar ve başka uygulamalar için duruyor. */}
            {kota && (
              <div style={{ fontWeight: 700, color: "var(--erp-primary)" }}>
                Uygulama deposu (IndexedDB): {boyutMetni(kota.kullanilan)} kullanılıyor,
                {" "}{boyutMetni(kota.kota)} ayrılmış
              </div>
            )}
            {karakterYuku != null && (() => {
              const yuzde = Math.min(100, Math.round((karakterYuku / LOCALSTORAGE_KARAKTER_SINIRI) * 100));
              return (
                <div style={{ color: yuzde >= 90 ? "var(--erp-warn)" : "var(--erp-text-2)" }}>
                  Eski depo (localStorage): %{yuzde} dolu — {(karakterYuku / 1024 / 1024).toFixed(2)} / ~5 milyon karakter.
                  {kullanim.bizim === 0 && " Bu uygulamanın verisi buradan taşındı."}
                </div>
              );
            })()}
            <div>
              Bu uygulama: <b className="mono">{boyutMetni(kullanim.bizim)}</b>
              {kullanim.yabanci > 0 && (
                <> · Başka uygulamalar: <b className="mono" style={{ color: "var(--erp-warn)" }}>{boyutMetni(kullanim.yabanci)}</b></>
              )}
            </div>
            {kullanim.yabanci > kullanim.bizim && (
              <div style={{ marginTop: 4, color: "#7A3B22" }}>
                Deponun çoğunu <b>başka bir uygulama</b> kullanıyor. Dosyadan açılan sayfalar aynı
                tarayıcı deposunu paylaşır; bu uygulamadan görsel silmek yer açmaz. Aşağıda
                "başka uygulama" işaretli kaydı, ait olduğu uygulamadan temizlemeniz gerekir.
              </div>
            )}
          </div>
          {kullanim.kayitlar.slice(0, 8).map((k) => (
            <div key={k.anahtar} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "4px 10px", fontSize: 11, borderTop: "1px solid var(--erp-head)" }}>
              <span className="mono" style={{ color: k.bizeAitMi ? "var(--erp-text)" : "var(--erp-warn)" }}>
                {k.anahtar}
                {!k.bizeAitMi && <span style={{ fontSize: 9, marginLeft: 6, fontWeight: 700 }}>başka uygulama</span>}
              </span>
              <span className="mono" style={{ color: "var(--erp-text-2)", fontWeight: 600 }}>{boyutMetni(k.bayt)}</span>
            </div>
          ))}
          <div style={{ padding: "6px 10px", fontSize: 10, color: "var(--erp-text-2)", borderTop: "1px solid var(--erp-head)", lineHeight: 1.5 }}>
            <b>cop</b> çöp kutusudur — silinen kayıtların tam kopyasını tutar ve en hızlı yer açılan
            yerdir (Tanımlar &gt; Çöp Kutusu). Ürün görselleri ürün başına ayrı kayıtta durur (<b>gorsel:…</b>), <b>stok</b> kaydına dahil değildir.
          </div>
        </div>
      )}

      {acik && (
        <div style={{ marginTop: 10 }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 10 }}>
            {[
              { ad: "Stok", bayt: stokBayt, sinirli: true },
              { ad: "Cari", bayt: cariBayt, sinirli: true },
              { ad: "Tanımlar", bayt: tanimBayt, sinirli: true },
              { ad: "— bunun görseller kısmı", bayt: toplamGorsel, sinirli: false },
            ].map((x) => (
              <div key={x.ad}>
                <div style={{ fontSize: 10, color: "var(--erp-text-3)", fontWeight: 600 }}>{x.ad}</div>
                <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: x.sinirli && x.bayt > DEPO_UYARI_ESIGI ? "var(--erp-warn)" : "var(--erp-text)" }}>
                  {boyutMetni(x.bayt)}
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", marginBottom: 6 }}>
            En çok yer kaplayan ürünler
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)" }}>Ürün</th>
                  <th style={{ fontSize: 10, textAlign: "right", padding: "3px 8px", color: "var(--erp-text-2)" }}>Görseller</th>
                  <th style={{ fontSize: 10, textAlign: "right", padding: "3px 8px", color: "var(--erp-text-2)" }}>Hareketler</th>
                  <th style={{ fontSize: 10, textAlign: "right", padding: "3px 8px", color: "var(--erp-text-2)" }}>Toplam</th>
                </tr>
              </thead>
              <tbody>
                {urunler.slice(0, 12).map((u, i) => (
                  <tr key={i} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                    <td style={{ fontSize: 11, padding: "4px 8px", overflowWrap: "anywhere" }}>{u.ad}</td>
                    <td className="mono" style={{ fontSize: 11, padding: "4px 8px", textAlign: "right", color: u.gorselBayt > 200 * 1024 ? "var(--erp-warn)" : "var(--erp-text-2)" }}>
                      {u.gorselBayt > 0 ? boyutMetni(u.gorselBayt) : "—"}
                    </td>
                    <td className="mono" style={{ fontSize: 11, padding: "4px 8px", textAlign: "right", color: "var(--erp-text-2)" }}>
                      {u.hareketSayisi > 0 ? `${boyutMetni(u.hareketBayt)} (${u.hareketSayisi})` : "—"}
                    </td>
                    <td className="mono" style={{ fontSize: 11, padding: "4px 8px", textAlign: "right", fontWeight: 700 }}>{boyutMetni(u.toplam)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 8, lineHeight: 1.6 }}>
            Her kayıt anahtarı en fazla {boyutMetni(DEPO_SINIRI)} tutabilir. Ürün görselleri stok kaydında değil,
            her ürün için ayrı kayıtta saklanır; "stok %" yalnız görselsiz stok kaydının doluluğudur.
          </div>
        </div>
      )}
    </div>
  );
}

function OtomatikYedekBolumu({ sonYedekTarihi, onSimdiYedekle, onGeriYukle, gorunurMu, onSahipsizKurtarma, yoneticiMi }) {
  const [yedekler, setYedekler] = useState(null); // null = henüz listelenmedi
  // 1.744.929: cihazda sahibi bilinmeyen kurtarma kopyası var mı (İÇERİK değil, yalnız varlığı — Yönetici'ye açık kurtarma işlemi düğmesi için).
  const [sahipsizKopya, setSahipsizKopya] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [secili, setSecili] = useState("");
  const [onayAsamasi, setOnayAsamasi] = useState(0);

  async function yedekleriListele() {
    setYukleniyor(true);
    // Kurtarma kopyası süzgeci son DENETİME bakar (049): listelemeden hemen önce yeniden denetlenir (başka sekme / bayat önbellek).
    let denetim = null;
    try { if (typeof kurtarmaDurumunuDenetle === "function") denetim = await kurtarmaDurumunuDenetle(); } catch (e) { denetim = null; }
    setSahipsizKopya(!!(denetim && denetim.sinif === "sahipsiz"));
    try {
      const r = await window.storage.list("yedek:", true);
      const liste = (r && r.keys ? r.keys : [])
        .filter((k) => k.startsWith("yedek:"))
        .map((k) => k.slice(6))
        // 1.744.928: başka kullanıcının günlük yedeği ve kurtarma kopyası listelenmez (temizlik takıldıysa da) — 093 `yedekGorunurMu`.
        .filter((ad) => (typeof gorunurMu === "function" ? gorunurMu(ad) : true))
        .sort()
        .reverse();
      setYedekler(liste);
    } catch (e) {
      setYedekler([]);
    } finally {
      setYukleniyor(false);
    }
  }

  const bugun = bugunYerel();
  const bugunAlindiMi = sonYedekTarihi === bugun;

  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--erp-line-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>Otomatik Yedek</span>
        <span
          className="mono"
          style={{
            fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)",
            background: bugunAlindiMi ? "#4E6B4E1A" : "#C9A0631A",
            color: bugunAlindiMi ? "var(--erp-primary)" : "var(--erp-brown)",
          }}
        >
          {sonYedekTarihi ? `son: ${sonYedekTarihi}` : "henüz yedek yok"}
        </span>
        <button className="btn-ghost" style={{ padding: "5px 10px", fontSize: 11 }} onClick={onSimdiYedekle}>
          <Save size={12} /> Şimdi yedekle
        </button>
        <button
          className="btn-ghost"
          style={{ padding: "5px 10px", fontSize: 11 }}
          onClick={() => { yedekleriListele(); setOnayAsamasi(0); }}
          disabled={yukleniyor}
        >
          <RefreshCw size={12} /> Yedekleri listele
        </button>
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-3)", lineHeight: 1.6 }}>
        Uygulama her gün açıldığında otomatik yedek alır; son 3 gün saklanır (yedekler tam veri kopyasıdır, fazlası tarayıcı deposunu doldurur). Bu yedekler uygulamanın
        kendi deposunda tutulur — <b>dış kopya değildir</b>. Bilgisayarınıza indirilen JSON yedeği,
        depo tamamen kaybolursa elinizde kalan tek kopyadır; onu almayı bırakmayın.
        <br />
        Otomatik yedeklere <b>ürün görselleri dahil edilmez</b> (boyut sınırı nedeniyle); geri yüklerken
        mevcut görseller olduğu gibi korunur.
      </div>

      {yedekler !== null && sahipsizKopya && yoneticiMi && typeof onSahipsizKurtarma === "function" && (
        <div data-sahipsiz-kurtarma="1" style={{ marginTop: 10, fontSize: 11, color: "var(--erp-warn)", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span>Cihazda sahibi bilinmeyen eski bir geri yükleme öncesi kopya var — içeriği kapalı.</span>
          <button className="btn-ghost" style={{ padding: "5px 10px", fontSize: 11, borderColor: "#9C3D3D", color: "#9C3D3D" }}
            onClick={async () => { await onSahipsizKurtarma(); yedekleriListele(); }}>
            <AlertTriangle size={12} /> Açık kurtarma işlemi…
          </button>
        </div>
      )}
      {yedekler !== null && (
        <div style={{ marginTop: 10 }}>
          {yedekler.length === 0 ? (
            <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Kayıtlı yedek bulunamadı.</div>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select
                value={secili}
                onChange={(e) => { setSecili(e.target.value); setOnayAsamasi(0); }}
                style={{ ...inputStyle, width: 220, fontSize: 12 }}
              >
                <option value="">Geri yüklenecek yedeği seçin…</option>
                {yedekler.map((t) => (
                  <option key={t} value={t}>{t === "geri-yukleme-oncesi" ? "Son geri yükleme öncesi hâl" : t}</option>
                ))}
              </select>
              {secili && onayAsamasi === 0 && (
                <button className="btn-ghost" style={{ padding: "6px 11px", fontSize: 11, borderColor: "#9C3D3D", color: "#9C3D3D" }} onClick={() => setOnayAsamasi(1)}>
                  <AlertTriangle size={12} /> Bu yedeği geri yükle
                </button>
              )}
              {secili && onayAsamasi === 1 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: "6px 10px" }}>
                  <span style={{ fontSize: 11, color: "var(--erp-warn)", fontWeight: 700 }}>
                    Mevcut tüm veriler {secili} tarihli hâlle DEĞİŞTİRİLECEK. Emin misiniz?
                  </span>
                  <button className="btn-primary" style={{ padding: "5px 10px", fontSize: 11, background: "#9C3D3D" }} onClick={() => { onGeriYukle(secili); setOnayAsamasi(0); }}>
                    Evet, geri yükle
                  </button>
                  <button className="btn-ghost" style={{ padding: "5px 10px", fontSize: 11 }} onClick={() => setOnayAsamasi(0)}>Vazgeç</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function VeritabaniSifirlaBolumu({ onVeritabaniSifirla, supabaseBagli }) {
  const [acik, setAcik] = useState(false);
  const [yazi, setYazi] = useState("");
  // E-8 / Z-5 (943): düğme yalnız 7 eski tabloyu boşaltır (241 §8.6); yeni model (D1) tablolarına dokunmaz, yarım sıfırlama üretir.
  // D1'de sunulmaz; temiz kurulumda sıfırlama yeni projeyle yapılır (241 §8, K-T2).
  if (eskiYolD1Kapali()) {
    return (
      <div data-sifirla-d1-kapali style={{ marginTop: 32, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 14, fontSize: 12, color: "var(--erp-text-2)" }}>
        Veritabanını sıfırlama yeni stok modelinde kullanılmaz: bu düğme yalnız eski tabloları boşaltırdı, yeni modelin kayıtları yarım kalırdı.
      </div>
    );
  }

  return (
    <div style={{ marginTop: 32, border: "1.5px solid #9C3D3D", borderRadius: "var(--erp-r-md)", padding: 14, background: "#FCEAEA" }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "#9C3D3D", marginBottom: 4 }}>Tehlikeli Bölge</div>
      <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 10px" }}>
        Bu işlem stok, sipariş, üretim, cari hesap ve tanımların TAMAMINI kalıcı olarak siler. Geri alınamaz.
      </p>
      {!acik ? (
        <button className="btn-ghost" style={{ borderColor: "#9C3D3D", color: "#9C3D3D" }} onClick={() => setAcik(true)}>
          <Trash2 size={14} /> Veritabanını Sıfırla
        </button>
      ) : (
        <div>
          {/* Ne silineceği AÇIKÇA yazılır. "Veritabanını sıfırla" ifadesi, tanımların da
              (renkler, bedenler, prosesler, firma bilgileri) gideceğini yeterince anlatmıyordu. */}
          <div style={{ fontSize: 11, color: "#7A3B22", lineHeight: 1.7, marginBottom: 10, background: "var(--erp-hover)", border: "1px solid #C9A063", borderRadius: "var(--erp-r-md)", padding: 9 }}>
            Silinecekler: <b>ürünler ve stok hareketleri</b>, <b>cariler ve hareketleri</b>,{" "}
            <b>siparişler</b>, <b>üretim emirleri</b>, <b>rezervasyonlar</b>, <b>çöp kutusu</b> ve{" "}
            <b>tüm tanımlar</b> (renkler, bedenler, prosesler, birimler, fire sebepleri, firma
            bilgileri ve logo).
            {supabaseBagli && <div style={{ marginTop: 5 }}>Bulut veritabanı da temizlenir.</div>}
            <div style={{ marginTop: 5 }}>Muhasebe kayıtları ve alınmış yedekler korunur.</div>
          </div>
          <p style={{ fontSize: 12, color: "var(--erp-text)", marginBottom: 8 }}>
            Onaylamak için aşağıya <b>SIFIRLA</b> yazın:
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={yazi}
              onChange={(e) => setYazi(e.target.value)}
              placeholder="SIFIRLA"
              style={{ ...inputStyle, width: 160, borderColor: "#9C3D3D" }}
            />
            <button
              className="btn-primary"
              style={{ background: "#9C3D3D" }}
              disabled={yazi !== "SIFIRLA"}
              onClick={() => onVeritabaniSifirla()}
            >
              Kalıcı Olarak Sil
            </button>
            <button className="btn-ghost" onClick={() => { setAcik(false); setYazi(""); }}>Vazgeç</button>
          </div>
        </div>
      )}
    </div>
  );
}

function RenkKombinasyonBolumu({ hammaddeRenkleri, kombinasyonlar, onEkle, onSil, kullanimGetir }) {
  const [renkSayisi, setRenkSayisi] = useState(1);
  const [pozisyonSecimleri, setPozisyonSecimleri] = useState({}); // { [pozisyon]: renkId }
  // YAZARAK SEÇİM (v1.719.0 — kullanıcı, 100+ renkli açılır liste: "bu liste de aramadan filtrelenerek olsun"): sipariş
  // formu / ürün kartı pozisyon kutularıyla aynı `AramaliMetin`; kutuda "Ad (kod)" yazısı, seçim kimlikle (`pozisyonSecimleri`).
  const [pozisyonYazilari, setPozisyonYazilari] = useState({}); // { [pozisyon]: kutudaki yazı }
  const renkEtiketi = (r) => `${r.ad}${r.kod ? ` (${r.kod})` : ""}`;
  // LİSTE TOPARLANDI (v1.718.0 — kullanıcı, 49 tek renkli model rengi ekranı doldurunca: "Burayı toparlayalım").
  // v1.717.0 ile her mamul rengi model rengi olduğu için liste uzayacak: form tek satır, liste tam genişlikte
  // sık kartlar (ekrana sığdığı kadar sütun), grup çipleri (Tümü / 1 Renkli / 2 Renkli… / mükerrer) ve arama.
  const [grup, setGrup] = useState("hepsi");   // "hepsi" | "1" | "2" … | "mukerrer"
  const [arama, setArama] = useState("");

  function renkAdiGetir(id) {
    return (hammaddeRenkleri.find((r) => r.id === id) || {}).ad || "?";
  }

  function renkKoduGetir(id) {
    const r = hammaddeRenkleri.find((r) => r.id === id) || {};
    return r.kod || r.ad || "?";
  }

  const secili = Array.from({ length: renkSayisi }, (_, i) => pozisyonSecimleri[i + 1]).filter(Boolean);
  const tumPozisyonlarDolu = Array.from({ length: renkSayisi }, (_, i) => i + 1).every((poz) => pozisyonSecimleri[poz]);

  function kaydet() {
    if (!tumPozisyonlarDolu) return;
    const renkIdler = Array.from({ length: renkSayisi }, (_, i) => pozisyonSecimleri[i + 1]);
    onEkle(renkIdler);
    setPozisyonSecimleri({});
    setPozisyonYazilari({});
  }

  // Aynı renk seti AYNI SIRAYLA (index index) daha önce (daha küçük kod ile) tanımlıysa bu kayıt MÜKERRERDİR. Farklı
  // sırayla aynı renkleri kullananlar (Siyah/Kahve/Siyah ile Kahve/Siyah/Siyah) FARKLI modeldir, mükerrer sayılmaz.
  const ilkKayit = (k) => kombinasyonlar.find((d) => d.renkIdler.length === k.renkIdler.length && d.renkIdler.every((id, i) => id === k.renkIdler[i]));
  const mukerrerMi = (k) => { const ilk = ilkKayit(k); return !!(ilk && ilk.id !== k.id); };
  const etiket = (k) => k.renkIdler.map((id) => renkAdiGetir(id)).join(" / ");
  const sayilar = {};
  kombinasyonlar.forEach((k) => { const n = k.renkIdler.length; sayilar[n] = (sayilar[n] || 0) + 1; });
  const mukerrerSayisi = kombinasyonlar.filter(mukerrerMi).length;
  const aramaNrm = trKucuk(arama.trim());
  const gorunen = kombinasyonlar
    .filter((k) => grup === "hepsi" || (grup === "mukerrer" ? mukerrerMi(k) : k.renkIdler.length === Number(grup)))
    .filter((k) => !aramaNrm || trKucuk(`${k.kod} ${etiket(k)}`).includes(aramaNrm))
    .sort((a, b) => (parseInt(a.kod, 10) || 0) - (parseInt(b.kod, 10) || 0));
  const cip = (deger, yazi, renk) => (
    <button key={deger} type="button" data-model-rengi-grup={deger} onClick={() => setGrup(deger)} className="mono"
      style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", cursor: "pointer",
        border: `1px solid ${grup === deger ? (renk || "var(--erp-primary)") : "var(--erp-border)"}`,
        background: grup === deger ? `${renk || "#4E6B4E"}22` : "#fff", color: grup === deger ? (renk || "var(--erp-primary)") : "var(--erp-text-2)" }}>
      {yazi}
    </button>
  );

  return (
    <div style={{ marginTop: 28 }}>
      <TanimBasligi ad="Model Rengi" />
      <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 10px" }}>
        Mamul rengi: tek hammadde renginden (sadece Siyah) ya da birkaç renkten (Siyah-Beyaz-Kırmızı) oluşan modele
        otomatik kısa kod verilir; stokta ürüne renk eklerken bu kodla seçilir.
      </p>

      {/* EKLEME — tek satır: kaç renkli · pozisyon seçimleri · seçilenler · düğme */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap", padding: "10px 12px", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", background: "var(--erp-panel)", marginBottom: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>Kaç renkten oluşuyor?</span>
          <div style={{ display: "flex", alignItems: "center", gap: 6, height: 34 }}>
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setRenkSayisi(n); setPozisyonSecimleri({}); setPozisyonYazilari({}); }}
                style={{
                  width: 26, height: 26, borderRadius: "50%", border: `1.5px solid ${renkSayisi === n ? "var(--erp-primary)" : "var(--erp-border)"}`,
                  background: renkSayisi === n ? "#E5EEE3" : "#fff", color: renkSayisi === n ? "var(--erp-primary)" : "var(--erp-text-2)",
                  cursor: "pointer", fontSize: 12, fontWeight: 700,
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        {Array.from({ length: renkSayisi }, (_, i) => i + 1).map((poz) => {
          // 2+ renkli kombinasyonlarda AYNI renk birden fazla pozisyonda tekrar edebilir (1. Siyah, 2. Kahve, 3. Siyah
          // geçerli, FARKLI bir modeldir) — pozisyonlar arasında kısıt YOK. Yalnız TEK renkli kipte, zaten tek başına
          // model rengi olan renkler listeden çıkar (seçilip eklenince "zaten var" diye reddediliyordu).
          const tekBasinaZatenTanimli = renkSayisi === 1
            ? kombinasyonlar.filter((k) => k.renkIdler.length === 1).map((k) => k.renkIdler[0])
            : [];
          return (
            <label key={poz} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>{poz}. Renk</span>
              {(() => {
                const secenekler = hammaddeRenkleri.filter((r) => !tekBasinaZatenTanimli.includes(r.id));
                const secili = secenekler.find((r) => r.id === pozisyonSecimleri[poz]);
                return (
                  <div style={{ width: 190 }}>
                    <AramaliMetin
                      veriAdi={`data-model-rengi-tanim-poz-${poz}`}
                      deger={pozisyonYazilari[poz] != null ? pozisyonYazilari[poz] : (secili ? renkEtiketi(secili) : "")}
                      onDegis={(v) => {
                        setPozisyonYazilari((y) => ({ ...y, [poz]: v }));
                        const bulunan = secenekler.find((r) => renkEtiketi(r) === v);
                        setPozisyonSecimleri((p) => ({ ...p, [poz]: bulunan ? bulunan.id : "" }));
                      }}
                      oneriler={secenekler.map(renkEtiketi)}
                      yalnizListeden
                      bulanikSecim={false}
                      placeholder={secenekler.length === 0 ? "Renk tanımlı değil" : "Yazın ya da seçin…"}
                    />
                  </div>
                );
              })()}
            </label>
          );
        })}
        <button className="btn-primary" onClick={kaydet} disabled={!tumPozisyonlarDolu} style={{ height: 34 }}>
          <Plus size={14} /> Model Rengi Ekle
        </button>
        <span style={{ fontSize: 11, color: "var(--erp-text-3)", alignSelf: "center" }}>
          {secili.length > 0
            ? <>Seçilen: <b style={{ color: "var(--erp-text)" }}>{secili.map((id) => renkKoduGetir(id)).join("-")}</b> ({secili.map((id) => renkAdiGetir(id)).join(" / ")}) — kod otomatik atanır</>
            : "kod otomatik atanır"}
        </span>
      </div>

      {/* LİSTE — grup çipleri + arama, sık kartlar */}
      {kombinasyonlar.length === 0 ? (
        <EmptyState text="Henüz model rengi tanımlanmadı." />
      ) : (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", marginRight: 4 }}>Tanımlı model renkleri</span>
            {cip("hepsi", `Tümü (${kombinasyonlar.length})`)}
            {Object.keys(sayilar).map(Number).sort((a, b) => a - b).map((n) => cip(String(n), `${n} Renkli (${sayilar[n]})`))}
            {mukerrerSayisi > 0 && cip("mukerrer", `Mükerrer (${mukerrerSayisi})`, "var(--erp-warn)")}
            <input
              data-model-rengi-arama="1"
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder="Kod ya da ad ara…"
              style={{ ...inputStyle, width: 180, padding: "4px 8px", fontSize: 12, marginLeft: "auto" }}
            />
          </div>
          {gorunen.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: "8px 2px" }}>Eşleşen model rengi yok.</div>
          ) : (
            // ÇERÇEVE + KAYDIRMA (v1.721.0 — kullanıcı, 106 model rengi: "kaydırmalı liste haline gelsin, çerçeve içine alalım").
            // Çipler ve arama üstte sabit; kartlar en çok ~9 satır boyunda kutuda kayar. Sütun en az 280 px: adlar daha az kırpılsın.
            <div data-model-rengi-liste={gorunen.length} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))", gap: 6, alignContent: "start",
              maxHeight: 380, overflowY: "auto", padding: 8, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", background: "var(--erp-panel-2)" }}>
              {gorunen.map((k) => {
                const ilk = ilkKayit(k);
                const mukerrer = !!(ilk && ilk.id !== k.id);
                return (
                  <div
                    key={k.id}
                    data-model-rengi-kart={k.kod}
                    title={mukerrer ? `Bu renk seti zaten "${ilk.kod}" kodunda tanımlı — güvenle silebilirsiniz` : etiket(k)}
                    style={{
                      display: "flex", alignItems: "center", gap: 6, minWidth: 0,
                      border: `1px solid ${mukerrer ? "var(--erp-warn)" : "var(--erp-border-2)"}`, borderRadius: "var(--erp-r-sm)", padding: "4px 6px 4px 8px",
                      background: mukerrer ? "#FCEAEA" : "var(--erp-panel)",
                    }}
                  >
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", flexShrink: 0 }}>{k.kod}</span>
                    <div style={{ display: "flex", flexShrink: 0 }}>
                      {k.renkIdler.map((id, i) => (
                        <span
                          key={`${id}-${i}`}
                          title={renkAdiGetir(id)}
                          style={{
                            width: 12, height: 12, borderRadius: "50%",
                            background: ((hammaddeRenkleri.find((r) => r.id === id) || {}).renkKodu) || "var(--erp-border)",
                            border: "1px solid #fff", marginLeft: i === 0 ? 0 : -4,
                          }}
                        />
                      ))}
                    </div>
                    <span style={{ fontSize: 12, color: "var(--erp-text-2)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {etiket(k)}
                    </span>
                    {mukerrer && <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-warn)", flexShrink: 0 }}>mükerrer · {ilk.kod}</span>}
                    {kullanimGetir && <KullanimGosterge urunler={kullanimGetir(k.id)} />}
                    <button
                      onClick={() => onSil(k.id)}
                      title="Model rengini sil"
                      style={{ border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex", padding: 2, flexShrink: 0 }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

