// Herhangi bir siparişe bağlı olmadan, doğrudan bir stok kartına giriş/çıkış yapmayı sağlayan bağımsız form.
function BagimsizStokGirisiFormu({ items, asortiler, onKaydet, onAsortiOlustur, onKapat }) {
  const [urunId, setUrunId] = useState("");
  const [renk, setRenk] = useState("");
  const [bedenMiktarlar, setBedenMiktarlar] = useState({});
  const [not, setNot] = useState("");

  const urun = items.find((p) => p.id === urunId);
  // KİMLİK ESASLI SEÇİM (v1.744.52 — kullanıcı: "Renk/ölçü seçeneğinin değeri ID olsun; adı yalnız gösterilsin. Aynı adlı kayıtlar tür
  // ve kod gibi anlaşılır bilgilerle ayırt edilsin."). Sunucunun varyant kayıtları okunabildiyse (045 kimlik deposu) seçenekler ürünün
  // GERÇEK varyantlarıdır: renk seçeneğinin değeri renk kimliği, her miktar kutusu bir varyant kimliği. Kayıt varyant kimliğiyle gider.
  // Depo yoksa (eski sunucu) form bugünkü adlı seçimle çalışır. Görünenler: etkin varyantlar + pasif olup stoğu kalanlar (düşülebilsin).
  const RENKSIZ = "__renksiz__";
  const kimlikli = urun ? urunKimlikVaryantlari(urun.id) : null;
  const gorunur = kimlikli ? kimlikli.filter((k) => k.aktif || urun.variants.some((v) => v.renk === k.renkAd && v.beden === k.olcuAd)) : [];
  const KIMLIK = gorunur.length > 0;
  const renkSecenekleri = (() => {
    const gorulen = new Map();
    gorunur.forEach((k) => { const deger = k.renkId || RENKSIZ; if (!gorulen.has(deger)) gorulen.set(deger, k); });
    const liste = [...gorulen.entries()];
    const adSayisi = (ad) => liste.filter(([, k]) => kimlikAdAnahtari(k.renkAd) === kimlikAdAnahtari(ad)).length;
    return liste.map(([deger, k]) => ({ deger, ad: k.renkAd, etiket: kimlikRenkEtiketi(k, adSayisi(k.renkAd) > 1), ipucu: k.renkId ? `${RENK_TUR_ETIKETI[k.renkTur] || k.renkTur || "Renk"}${k.renkKod ? ` · kod ${k.renkKod}` : ""} · kimlik ${k.renkId}` : "Renksiz" }));
  })();
  const seciliRenk = KIMLIK ? renkSecenekleri.find((r) => r.deger === renk) : null;
  const olcuSatirlari = (() => {
    if (!KIMLIK || !renk) return [];
    const l = gorunur.filter((k) => (k.renkId || RENKSIZ) === renk);
    const sira = bedenSirala(Array.from(new Set(l.map((k) => k.olcuAd))));
    return l.slice().sort((a, b) => sira.indexOf(a.olcuAd) - sira.indexOf(b.olcuAd) || String(a.varyantId).localeCompare(String(b.varyantId)));
  })();
  const olcuAdSayisi = (ad) => olcuSatirlari.filter((k) => k.olcuAd === ad).length;
  // Ölçü etiketi: ad; aynı ad bu renkte yineleniyorsa ya da ölçü kaydının grubu ürünün ölçü tipiyle çelişiyorsa grup da yazılır.
  const olcuEki = (k) => {
    const grupFarkli = ["Beden", "Boyut"].includes(urun.olcuTipi) && ["Beden", "Boyut"].includes(k.olcuTur) && k.olcuTur !== urun.olcuTipi;
    return `${olcuAdSayisi(k.olcuAd) > 1 || grupFarkli ? ` [${k.olcuTur || "?"}]` : ""}${!k.aktif || k.olcuAktif === false ? " (pasif)" : ""}`;
  };
  const renkler = urun && !KIMLIK ? Array.from(new Set(urun.variants.map((v) => v.renk))) : [];
  // Bedenler küçükten büyüğe: varyantlar ekleme sırasında duruyor, beden ise SIRA ifade eder.
  const bedenler = KIMLIK
    ? Array.from(new Set(olcuSatirlari.map((k) => k.olcuAd)))
    : urun && renk
    ? bedenSirala(urun.variants.filter((v) => v.renk === renk).map((v) => v.beden))
    : [];
  const [manuelYon, setManuelYon] = useState("Giriş");
  const gercekYon = manuelYon;

  function urunSec(id) {
    setUrunId(id);
    setRenk("");
    setBedenMiktarlar({});
  }

  function renkSec(r) {
    setRenk(r);
    setBedenMiktarlar({});
  }

  // Kayıt sonucu BEKLENİR (v1.734.0, tek fiş defteri): sunucu fişi kesemezse form açık ve dolu kalır (yeniden denenebilir);
  // yanıt beklenirken ikinci basış ikinci fiş kesmez. `onKaydet` false dönerse kayıt olmadı.
  const [kaydediliyor, setKaydediliyor] = useState(false);
  async function kaydet() {
    if (!urun || !renk || kaydediliyor) return;
    setKaydediliyor(true);
    let ok;
    try {
      ok = KIMLIK
        ? await onKaydet(urunId, seciliRenk ? seciliRenk.ad : "Standart", {}, gercekYon, not.trim(), null,
          olcuSatirlari.map((k) => ({ varyantId: k.varyantId, renkId: k.renkId, olcuId: k.olcuId, beden: k.olcuAd, miktar: bedenMiktarlar[k.varyantId] })))
        : await onKaydet(urunId, renk, bedenMiktarlar, gercekYon, not.trim(), null);
    } finally { setKaydediliyor(false); }
    if (ok === false) return;
    setUrunId(""); setRenk(""); setBedenMiktarlar({}); setNot(""); setManuelYon("Giriş");
    onKapat();
  }

  return (
    <div style={{ background: "var(--erp-panel)", border: "1.5px solid #6B4E8A", borderRadius: "var(--erp-r-md)", padding: 14, marginBottom: 20 }}>
      {/* MOR KAYIT ŞERİDİ (v1.626.0): Kaydet · Vazgeç başlıkta (önce formun dibindeydi; sağ üstte ayrıca × vardı). */}
      <KayitSeridi baslik="Bağımsız Stok Girişi / Çıkışı" veri="data-stok-giris-seridi">
        <button className="btn-primary btn-save" disabled={!renk || kaydediliyor} onClick={kaydet}><Save size={14} /> Kaydet</button>
        <button className="btn-ghost" onClick={onKapat}><X size={14} /> Vazgeç</button>
      </KayitSeridi>
      <p style={{ fontSize: 11, color: "var(--erp-text-2)", margin: "0 0 12px" }}>
        Bir sipariş oluşturmadan doğrudan stok düzeltmesi yapın (sayım farkı, numune, fire). Bir cariden alış/satış
        yapacaksanız, bunu artık Cari kartındaki "Cariden Alış / Cariye Satış" bölümünden yapabilirsiniz.
      </p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        {/* ÜRÜN YAZARAK ARANIR (v1.744.370 — kullanıcı: "stok giriş çıkışında tedarikçi kodundan da aratabileyim"). Açılır
            liste yalnız ada göre sıralıydı ve yazarak aranamıyordu; aramalı seçici (005) ad, stok kodu, özel kod ve TEDARİKÇİ
            KODUyla süzer. Pasifler gizli, seçili olan korunur (seçicinin kendi kuralı — eski `secilebilirler` ile aynı). */}
        <Field label="Ürün">
          <div style={{ minWidth: 240 }}>
            <AramaliUrunSecici veriAdi="data-stok-giris-urun" urunler={items} seciliId={urunId} onSec={urunSec}
              placeholder="Ürün adı, kod ya da tedarikçi kodu…" />
          </div>
        </Field>
        {urun && (
          <Field label="Renk">
            <select data-stok-giris-renk="1" value={renk} onChange={(e) => renkSec(e.target.value)} style={{ ...inputStyle, minWidth: 140 }}>
              <option value="">Renk seçin…</option>
              {KIMLIK
                ? renkSecenekleri.map((r) => <option key={r.deger} value={r.deger} title={r.ipucu} data-renk-ad={r.ad}>{r.etiket}</option>)
                : renkler.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        )}
        <Field label="Yön">
          <div style={{ display: "flex", gap: 6 }}>
            {["Giriş", "Çıkış"].map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setManuelYon(y)}
                style={{
                  padding: "8px 14px", borderRadius: "var(--erp-r-md)", fontSize: 13, fontWeight: 700, cursor: "pointer",
                  border: `1.5px solid ${manuelYon === y ? (y === "Giriş" ? "var(--erp-primary)" : "var(--erp-warn)") : "var(--erp-border)"}`,
                  background: manuelYon === y ? (y === "Giriş" ? "#E5EEE3" : "#FCEAEA") : "#fff",
                  color: manuelYon === y ? (y === "Giriş" ? "var(--erp-primary)" : "var(--erp-warn)") : "var(--erp-text-2)",
                }}
              >
                {y === "Giriş" ? "+ Giriş" : "− Çıkış"}
              </button>
            ))}
          </div>
        </Field>
      </div>


      {renk && bedenler.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
            Ölçülere göre {gercekYon === "Giriş" ? "eklenecek" : "düşülecek"} miktarı girin
          </div>
          <AsortiUygulaKontrolu
            asortiler={asortiler}
            bedenSecenekleri={bedenler}
            olcuTipi={urun.olcuTipi}
            onUygula={(sonuc) => {
              if (!KIMLIK) { setBedenMiktarlar({ ...bedenMiktarlar, ...sonuc }); return; }
              // Asorti ölçü ADIYLA gelir: o adla bu renkte TEK varyant varsa ona yazılır; aynı adlı iki varyantta elle girilir.
              const y = { ...bedenMiktarlar };
              Object.entries(sonuc).forEach(([ad, m]) => { const es = olcuSatirlari.filter((k) => k.olcuAd === ad); if (es.length === 1) y[es[0].varyantId] = m; });
              setBedenMiktarlar(y);
            }}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(KIMLIK ? olcuSatirlari.map((k) => ({ anahtar: k.varyantId, b: k.olcuAd, k })) : bedenler.map((b) => ({ anahtar: b, b, k: null }))).map(({ anahtar, b, k }) => {
              // Mevcut miktar ekrandaki (adla gruplu) satırdan; aynı adlı iki varyantta satır ikisinin TOPLAMIDIR — yanıltmasın diye gösterilmez.
              const varyant = urun.variants.find((v) => v.renk === (KIMLIK ? (seciliRenk ? seciliRenk.ad : "Standart") : renk) && v.beden === b);
              const mevcut = k && olcuAdSayisi(b) > 1 ? "—" : varyant ? varyant.miktar : 0;
              return (
                <label key={anahtar} title={k ? `varyant ${k.varyantId}${k.olcuId ? ` · ölçü ${k.olcuTur} · kimlik ${k.olcuId}` : ""}${!k.aktif || k.renkAktif === false || k.olcuAktif === false ? " · PASİF kayıt: giriş yapılamaz, yalnız çıkış" : ""}` : undefined} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                  <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text)" }}>{olcuGoster(b, "Miktar")}{k ? olcuEki(k) : ""}</span>
                  <span className="mono" style={{ fontSize: 9, color: "var(--erp-text-3)" }}>mevcut: {mevcut}</span>
                  <input
                    data-stok-giris-miktar={b}
                    data-varyant-id={k ? k.varyantId : undefined}
                    type="number"
                    min="0"
                    value={bedenMiktarlar[anahtar] || ""}
                    // Pasif varyanta / pasif renk-ölçü kaydına GİRİŞ yapılmaz (sunucu da reddeder, KR074); elde kalan stok ÇIKIŞLA düşülebilir.
                    disabled={!!k && gercekYon === "Giriş" && (!k.aktif || k.renkAktif === false || k.olcuAktif === false)}
                    onChange={(e) => setBedenMiktarlar({ ...bedenMiktarlar, [anahtar]: e.target.value })}
                    style={{ ...inputStyle, width: 64, textAlign: "center", padding: "6px" }}
                  />
                </label>
              );
            })}
          </div>
          <AsortiOlusturTeklifi
            degerler={KIMLIK ? Object.fromEntries(olcuSatirlari.filter((k) => olcuAdSayisi(k.olcuAd) === 1 && bedenMiktarlar[k.varyantId]).map((k) => [k.olcuAd, bedenMiktarlar[k.varyantId]])) : bedenMiktarlar}
            bedenSecenekleri={bedenler}
            asortiler={asortiler}
            onOlustur={onAsortiOlustur}
          />
        </div>
      )}

      {renk && (
        <Field label="Not (opsiyonel)">
          <input value={not} onChange={(e) => setNot(e.target.value)} placeholder="Örn. Sayım düzeltmesi, numune, fire…" style={inputStyle} />
        </Field>
      )}

    </div>
  );
}

