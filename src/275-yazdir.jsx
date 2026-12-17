function ReceteYazdir({ product, tumUrunler, tanimlarProsesler, tanimlarAraProsesler, onClose, onMinimize, firmaBilgileri }) {
  // Satırın hammadde kaydı (renk başlığı için, v1.495.0): önce kimlikle, yoksa adla.
  const hmUrunu = (x) => (tumUrunler || []).find((p) => p.id === x.hammaddeUrunId) || (tumUrunler || []).find((p) => p.ad === x.hammaddeAd) || {};
  const renkler = Array.from(new Set(product.variants.map((v) => v.renk)));
  // Basım anı SAATLİ: aynı gün birden çok kez basılan bir belgede hangisinin güncel olduğu
// yalnızca günle anlaşılmıyordu.
  const bugun = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });

  const receteVarRenk = renkler.find((mr) => (product.recete || []).some((r) => r.mamulRenk === mr));
  let hammaddeSatirlari = [];
  let hammaddeToplami = 0;
  if (receteVarRenk) {
    const ilgiliSatirlar = maliyetTemsiliSatirlar(product.recete.filter((r) => r.mamulRenk === receteVarRenk));   // v1.568: tek beden
    // Önce proses'e göre böl, ardından her proses içinde hammadde+renk+miktar'a göre grupla —
    // aynı hammadde farklı proseslerde ya da farklı miktarlarla kullanılmışsa her biri ayrı satır olarak kalır.
    receteProsesGrupla(ilgiliSatirlar, tanimlarProsesler, product.receteProsesSirasiOverride).forEach((pg) => {
      receteMaliyetGrupla(pg.satirlar).forEach((g) => {
        const hammadde = (tumUrunler || []).find((p) => p.id === g.satirlar[0].hammaddeUrunId);
        const miktar = g.satirlar[0].miktar || 0;
        const fiyat = hammadde ? (hammadde.alisFiyati || 0) : 0;
        const tutar = miktar * fiyat;
        hammaddeToplami += tutar;
        hammaddeSatirlari.push({
          proses: pg.proses, hammaddeAd: g.hammaddeAd, renk: g.renk, miktar, birim: g.satirlar[0].birim, fiyat, tutar,
        });
      });
    });
  }
  const prosesSiraMap = {};
  (tanimlarProsesler || []).forEach((p) => { prosesSiraMap[p.ad] = p.sira ?? 999; });
  hammaddeSatirlari.sort((a, b) => (prosesSiraMap[a.proses] ?? 999) - (prosesSiraMap[b.proses] ?? 999));

  // Proses sırasıyla, ara proses kendi ana prosesinin altında (v1.582.0, 080 `iscilikSiraliSatirlar`).
  const isciligSatirlari = iscilikSiraliSatirlar(product, tanimlarProsesler, tanimlarAraProsesler)
    .map((x) => (x.tur === "ana" ? { proses: x.proses, ucret: x.ucret, araMi: false } : { proses: `${x.ad} (${x.anaProses} sonrası)`, ucret: x.ucret, araMi: true }));
  const isciligToplami = isciligSatirlari.reduce((s, x) => s + x.ucret, 0);
  const genelToplam = hammaddeToplami + isciligToplami;

  return (
    <div
      style={{
        // Sekme şeridi ekranın üstünü kapladığından pencere onun ALTINDAN başlar; aksi halde
        // pencerenin kapat/küçült bölgesi şeridin altında kalıp erişilemez oluyordu.
        position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
        zIndex: 100, background: "rgba(34,27,20,.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 720, width: "100%", maxHeight: "90vh", overflow: "auto" }}>
        <div className="yazdir-alani" style={{ padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {(firmaBilgileri || {}).logo && (
                <img src={firmaBilgileri.logo} alt="Logo" style={{ width: 40, height: 40, objectFit: "contain" }} />
              )}
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: "var(--erp-text)" }}>
                  {(firmaBilgileri || {}).unvan || "Atölye ERP"}
                </div>
                <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Ürün Reçetesi</div>
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", textAlign: "right" }}>
              Tarih: <span className="mono">{bugun}</span>
            </div>
          </div>

          <StitchDivider />

          <div style={{ marginBottom: 18, fontSize: 13, display: "flex", alignItems: "flex-start", gap: 14 }}>
            {(() => {
              // Reçete hesaplamasının yapıldığı renge özel görsel varsa o, yoksa ürünün genel kapak
              // resmi kullanılır — böylece PDF, hangi renk için hesaplandığını görsel olarak da gösterir.
              const receteResmi = (product.renkResimleri || {})[receteVarRenk] || product.kapakResmi;
              return receteResmi ? (
                <img
                  src={receteResmi}
                  alt={product.ad}
                  style={{ width: 72, height: 72, objectFit: "cover", borderRadius: "var(--erp-r-md)", border: "1px solid var(--erp-line-soft)", flexShrink: 0 }}
                />
              ) : null;
            })()}
            <div>
              <div><b>Ürün:</b> {product.ad}</div>
              <div><b>Birim:</b> {product.birim}</div>
              {receteVarRenk && <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 4 }}>Hammadde miktarları {receteVarRenk} rengi üzerinden hesaplanmıştır.</div>}
            </div>
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Hammaddeler</div>
          {hammaddeSatirlari.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 14 }}>Reçete kaydı yok.</div>
          ) : (
            <table style={{ width: "100%", marginBottom: 18 }}>
              <thead>
                {/* FİYAT SÜTUNLARI KALDIRILDI (kullanıcı, 21 Eylül: "reçetedeki yazdır kurları TL
                    çekiyor... fiyatları kaldırabiliriz, maliyette var"). Reçete atölyeye gider:
                    ne kadar malzeme. Fiyat "Maliyet Yazdır"da, seçili para biriminde. */}
                {/* RENK BAŞLIĞI (v1.495.0): malzemenin başlığı (Kalınlık, Baskı…); ortaksa sütunda o,
                    karışıksa sütunda hepsi ve başlık değiştiği yerde ara satır (fiş listesiyle aynı kural). */}
                <tr><th>Proses</th><th>Hammadde</th><th>{ortakRenkBasligi(hammaddeSatirlari.map(hmUrunu)) || Array.from(new Set(hammaddeSatirlari.map((x) => renkBasligi(hmUrunu(x))))).join(" / ")}</th><th>Miktar</th></tr>
              </thead>
              <tbody>
                {hammaddeSatirlari.map((s, i) => (
                  <React.Fragment key={i}>
                  {!ortakRenkBasligi(hammaddeSatirlari.map(hmUrunu)) && (i === 0 || renkBasligi(hmUrunu(hammaddeSatirlari[i - 1])) !== renkBasligi(hmUrunu(s))) && (
                    <tr><td colSpan={4} style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".04em", color: "var(--erp-text-2)" }}>{renkBasligi(hmUrunu(s)).toLocaleUpperCase("tr-TR")}</td></tr>
                  )}
                  <tr>
                    <td style={{ fontSize: 12 }}>{s.proses}</td>
                    <td style={{ fontSize: 12 }}>{s.hammaddeAd}</td>
                    <td style={{ fontSize: 12 }}>{olcuGoster(s.renk)}</td>
                    <td className="mono" style={{ fontSize: 12 }}>{s.miktar} {s.birim}</td>
                  </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          )}

          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>İşçilik</div>
          {isciligSatirlari.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 14 }}>İşçilik kaydı yok.</div>
          ) : (
            <table style={{ width: "100%", marginBottom: 18 }}>
              <thead>
                <tr><th>Proses</th></tr>
              </thead>
              <tbody>
                {isciligSatirlari.map((s, i) => (
                  <tr key={i}>
                    <td style={{ fontSize: 12 }}>{s.proses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <StitchDivider />

          <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Fiyat ve maliyet bilgisi ayrı: Ürün kartı › Maliyet › Yazdır.</div>
        </div>

        <div className="no-print" style={{ display: "flex", gap: 8, padding: "0 28px 24px" }}>
          <button className="btn-primary" onClick={() => indirYazdirilabilirHTML(".yazdir-alani", `Recete-${product.ad}`)}><Printer size={14} /> Yazdır / PDF İndir</button>
          {onMinimize && (
            <button className="btn-ghost" onClick={onMinimize} title="Sekmede bırak, kapatma">
              <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    </div>
  );
}

// Bir teslimat/tahsilat fişini (Alış ya da Satış), müşteriye/tedarikçiye gönderilebilecek şekilde,
// ürün resimli ve renk×beden matrisi düzeninde yazdırılabilir bir belge olarak gösterir.
function FisYazdir({ fis, siparis, cari, stok, onClose, onMinimize, firmaBilgileri }) {
  // Basım anı SAATLİ: aynı gün birden çok kez basılan bir belgede hangisinin güncel olduğu
// yalnızca günle anlaşılmıyordu.
  const bugun = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
  const tipRenk = siparis.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)";

  // Muhasebe defterinde aynı fişte hem Genel hem Resmi kaydı oluşabilir (aynı tutar) — çift saymamak
  // için tekilleştiriyoruz.
  const gorulmusImzalar = new Set();
  // Peşin tahsilat/ödeme satırı (kasaya bağlı, fişle aynı numara) fiş toplamına ve KDV matrahına girmez
  // (v1.537.0 — son denetim); fişin kendi satırı yoksa (kasadan girilen tahsilat/ödeme fişi) o satır kalır.
  const fisinKendi = fis.hareketler.filter((h) => !h.muhasebeBagId);
  const yazilacaklar = fisinKendi.length > 0 ? fisinKendi : fis.hareketler;
  const tekilHareketler = yazilacaklar.filter((h) => {
    const imza = `${h.tutar}|${h.urunAd || ""}|${h.renk || ""}|${h.beden || ""}|${h.miktar || ""}`;
    if ((h.defter || "Genel") === "Resmi" && gorulmusImzalar.has(imza)) return false;
    gorulmusImzalar.add(imza);
    return true;
  });

  // Ürün + renk bazında grupla, her grup için bedenleri matris sütunu yap.
  const urunRenkGruplari = [];
  const grupIndex = {};
  const tumBedenlerSet = new Set();
  tekilHareketler.forEach((h) => {
    if (!h.urunAd) return;
    const key = `${h.urunAd}__${h.renk}`;
    if (!(key in grupIndex)) {
      grupIndex[key] = urunRenkGruplari.length;
      const urun = (stok || []).find((p) => p.ad === h.urunAd);
      const gorsel = urun ? ((urun.renkResimleri || {})[h.renk] || urun.kapakResmi) : null;
      urunRenkGruplari.push({ key, urunAd: h.urunAd, renk: h.renk, birim: h.birim, gorsel, bedenler: {}, satirlar: [] });
    }
    urunRenkGruplari[grupIndex[key]].satirlar.push(h);
    urunRenkGruplari[grupIndex[key]].bedenler[h.beden] = (urunRenkGruplari[grupIndex[key]].bedenler[h.beden] || 0) + h.miktar;
    tumBedenlerSet.add(h.beden);
  });
  const tumBedenler = Array.from(tumBedenlerSet);

  // SATIR BAZLI BİRİM FİYAT VE PARA BİRİMİ.
  // Fiş kalem kalem yazıldığı için her hareket kendi birim fiyatını ve para birimini taşıyor.
  // Bir satırda (model+renk) bedenler farklı fiyatlanabilir; o durumda tek bir sayı yazmak
  // yanlış olurdu, "karışık" denir ve toplam yine doğru kalır.
  // 7b-1 (17 Aralık, 937): gizli birim fiyat / tutar (sunucu maskesi) `|| 0` ile 0 basılıyordu — fiş çıktısında ve paylaşılan PDF'te
  // gizli tutar "0" görünürdü. Satırda gizli fiyat → `fiyatGizli`, tutar toplam taşıyıcıyla (200 `gizliToplamEkle`): gizli →
  // "gizli", bozuk → "hatalı veri", kısmi toplam basılmaz. Gizli / bozuk yoksa çıktı aynen.
  const satirFiyatBilgisi = (g) => {
    const fiyatGizli = g.satirlar.some((h) => hareketEkAlanGizliMi(h, "birimFiyat"));
    const fiyatlar = Array.from(new Set(g.satirlar.map((h) => h.birimFiyat || 0)));
    const paraBirimleri = Array.from(new Set(g.satirlar.map((h) => h.paraBirimi || "TRY")));
    const tutarT = g.satirlar.reduce((t, h) => gizliToplamEkle(t, tutarDurumu(h), h.tutar), undefined) || { toplam: 0, durum: "tamam" };
    const tutar = tutarT.toplam;
    const sembol = paraBirimleri.length === 1 ? (PARA_SEMBOLU[paraBirimleri[0]] || paraBirimleri[0]) : "";
    return {
      sembol,
      karisikPB: paraBirimleri.length > 1,
      birimFiyat: fiyatlar.length === 1 ? fiyatlar[0] : null,
      fiyatGizli,
      tutar, tutarT,
    };
  };

  // Toplam para birimine göre ayrılır: farklı para birimlerindeki tutarları toplayıp tek sembolle
  // yazmak, olmayan bir kur çevrimi yapmış gibi görünürdü.
  const pbToplam = {};   // 937: değer toplam taşıyıcı { toplam, durum }
  tekilHareketler.forEach((h) => {
    const pb = h.paraBirimi || "TRY";
    pbToplam[pb] = gizliToplamEkle(pbToplam[pb], tutarDurumu(h), h.tutar);
  });

  const toplamAdet = urunRenkGruplari.reduce((s, g) => s + Object.values(g.bedenler).reduce((a, b) => a + b, 0), 0);

  return (
    <div
      style={{
        // Sekme şeridi ekranın üstünü kapladığından pencere onun ALTINDAN başlar; aksi halde
        // pencerenin kapat/küçült bölgesi şeridin altında kalıp erişilemez oluyordu.
        position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
        zIndex: 100, background: "rgba(34,27,20,.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 820, width: "100%", maxHeight: "90vh", overflow: "auto" }}>
        <div className="yazdir-alani" style={{ padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {(firmaBilgileri || {}).logo && (
                <img src={firmaBilgileri.logo} alt="Logo" style={{ width: 40, height: 40, objectFit: "contain" }} />
              )}
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: "var(--erp-text)" }}>
                  {(firmaBilgileri || {}).unvan || "Atölye ERP"}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: tipRenk }}>
                  {siparis.tip === "Alış" ? "ALIŞ FİŞİ / İRSALİYE" : "SATIŞ FİŞİ / İRSALİYE"}
                </div>
                {(firmaBilgileri || {}).telefon && <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{firmaBilgileri.telefon}</div>}
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", textAlign: "right" }}>
              <div>Fiş No: <span className="mono" style={{ fontWeight: 700, color: "var(--erp-text)" }}>{fis.fisNo || "—"}</span></div>
              {/* SAAT DE YAZILIR. `tarihYaz` saat VARSA gösterir, gün damgasında göstermez — bu
                  yüzden olmayan bir saat uydurulmuş olmuyor. Aynı gün birden çok fiş kesildiğinde
                  yalnızca gün yazmak, elde iki kâğıt varken hangisinin sonra kesildiğini
                  belirsiz bırakıyordu. */}
              <div>Tarih: <span className="mono">{fis.tarih ? tarihYaz(fis.zaman || fis.tarih) : bugun}</span></div>
              <div>Sipariş: <span className="mono">{siparis.siparisNo}</span></div>
            </div>
          </div>

          <StitchDivider color={tipRenk} />

          <div style={{ marginBottom: 16, fontSize: 13 }}>
            <div><b>{siparis.tip === "Alış" ? "Tedarikçi" : "Müşteri"}:</b> {cari ? cariResmiAdi(cari) : "—"}</div>
            {cari && cari.telefon && <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{cari.telefon}</div>}
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", fontSize: 12, padding: "6px 8px", borderBottom: "2px solid var(--erp-line)" }}>Ürün / Renk</th>
                  {tumBedenler.map((b) => (
                    <th key={b} className="mono" style={{ fontSize: 12, textAlign: "center", padding: "6px 8px", borderBottom: "2px solid var(--erp-line)" }}>{olcuGoster(b, "Miktar")}</th>
                  ))}
                  <th className="mono" style={{ fontSize: 12, textAlign: "center", padding: "6px 8px", borderBottom: "2px solid var(--erp-line)" }}>Toplam</th>
                  <th className="mono" style={{ fontSize: 12, textAlign: "right", padding: "6px 8px", borderBottom: "2px solid var(--erp-line)", borderLeft: "1px dashed var(--erp-line)" }}>Birim Fiyat</th>
                  <th className="mono" style={{ fontSize: 12, textAlign: "right", padding: "6px 8px", borderBottom: "2px solid var(--erp-line)" }}>Tutar</th>
                </tr>
              </thead>
              <tbody>
                {urunRenkGruplari.map((g) => {
                  const satirToplam = Object.values(g.bedenler).reduce((a, b) => a + b, 0);
                  const fiyat = satirFiyatBilgisi(g);
                  return (
                    <tr key={g.key}>
                      <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--erp-line-soft)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <ColorSwatch src={g.gorsel} editable={false} size={32} />
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>{g.urunAd}</div>
                            <div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{g.renk}</div>
                          </div>
                        </div>
                      </td>
                      {tumBedenler.map((b) => (
                        <td key={b} className="mono" style={{ fontSize: 12, textAlign: "center", padding: "6px 8px", borderBottom: "1px solid var(--erp-line-soft)" }}>
                          {g.bedenler[b] || "—"}
                        </td>
                      ))}
                      <td className="mono" style={{ fontSize: 12, fontWeight: 700, textAlign: "center", padding: "6px 8px", borderBottom: "1px solid var(--erp-line-soft)" }}>
                        {satirToplam} {g.birim}
                      </td>
                      <td className="mono" style={{ fontSize: 12, textAlign: "right", padding: "6px 8px", borderBottom: "1px solid var(--erp-line-soft)", borderLeft: "1px dashed var(--erp-line)", whiteSpace: "nowrap" }}>
                        {fiyat.fiyatGizli
                          ? GIZLI_HUCRE
                          : fiyat.birimFiyat == null
                          ? <span style={{ color: "var(--erp-text-2)" }}>karışık</span>
                          : `${fiyat.birimFiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${fiyat.sembol}`}
                      </td>
                      <td className="mono" style={{ fontSize: 12, fontWeight: 600, textAlign: "right", padding: "6px 8px", borderBottom: "1px solid var(--erp-line-soft)", whiteSpace: "nowrap" }}>
                        {gizliToplamMetni(fiyat.tutarT, (v) => `${v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${fiyat.sembol}`)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <StitchDivider color={tipRenk} />

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 24, fontSize: 13 }}>
            <div>Toplam Adet: <span className="mono" style={{ fontWeight: 700 }}>{toplamAdet}</span></div>
            {/* KDV'Lİ FİŞ (v1.496.0): matrah ve KDV ayrı, toplam KDV dahil (cariye yazılan). */}
            {tekilHareketler.some((h) => h.kdvTutari != null) && (() => {
              const pbMatrah = {}; const pbKdv = {};
              // 937: matrah gizliyse (ya da matrah yok ve tutar gizli) / KDV gizliyse o birimin toplamı "gizli" (0 sayılmaz).
              tekilHareketler.forEach((h) => {
                const pb = h.paraBirimi || "TRY";
                const matrahD = h.matrah != null ? "tamam" : hareketEkAlanGizliMi(h, "matrah") ? "gizli" : tutarDurumu(h);
                pbMatrah[pb] = gizliToplamEkle(pbMatrah[pb], matrahD, h.matrah != null ? h.matrah : h.tutar);
                pbKdv[pb] = gizliToplamEkle(pbKdv[pb], hareketEkAlanGizliMi(h, "kdvTutari") ? "gizli" : "tamam", h.kdvTutari);
              });
              const yaz = (m) => Object.entries(m).map(([pb, t], i) => (
                <span key={pb} className="mono" style={{ fontWeight: 700, marginLeft: i ? 10 : 0 }}>
                  {gizliToplamMetni(t, (v) => `${v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`)}
                </span>
              ));
              return (<><div data-fis-yazdir-matrah="1">Matrah: {yaz(pbMatrah)}</div><div data-fis-yazdir-kdv="1">KDV: {yaz(pbKdv)}</div></>);
            })()}
            <div>
              {tekilHareketler.some((h) => h.kdvTutari != null) ? "Toplam Tutar (KDV dahil):" : "Toplam Tutar:"}{" "}
              {Object.entries(pbToplam).map(([pb, t], i) => (
                <span key={pb} className="mono" style={{ fontWeight: 700, marginLeft: i ? 10 : 0 }}>
                  {gizliToplamMetni(t, (v) => `${v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="no-print" style={{ display: "flex", gap: 8, padding: "0 28px 24px" }}>
          <button className="btn-primary" style={{ background: tipRenk }} onClick={() => indirYazdirilabilirHTML(".yazdir-alani", `Fis-${fis.fisNo || "belge"}`)}><Printer size={14} /> Yazdır</button>
          {/* PAYLAŞ ŞERİDİ (13 Eylül): fişi PDF olarak indir / WhatsApp / E-posta — ekrandaki belge alanından. */}
          <PaylasSeridi
            govdeSecici=".yazdir-alani"
            dosyaAdi={`${fis.fisNo || "fis"} - ${(cari && cari.unvan) || "cari"}`}
            cari={cari}
            konu={`${fis.tip || "Fiş"} ${fis.fisNo || ""} — ${(firmaBilgileri && firmaBilgileri.unvan) || ""}`.trim()}
            ozet={`${fis.tip || "Fiş"} ${fis.fisNo || ""}\n${(cari && cari.unvan) || ""}`}
            firmaBilgileri={firmaBilgileri}
          />
          {onMinimize && (
            <button className="btn-ghost" onClick={onMinimize} title="Sekmede bırak, kapatma">
              <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    </div>
  );
}

function CariEkstre({ cari, onClose, onMinimize, firmaBilgileri, defterFiltre }) {
  // Hangi defter sekmesindeyken "Ekstre Yazdır" tıklandıysa, ekstre SADECE o defterin hareketlerini
  // gösterir — "Tümü" ise (ya da hiç belirtilmediyse) tüm hareketler dahil edilir. "Muhasebe" defteri
  // "Muhasebe" seçilerek eklenen hareket TEK satırdır ve İKİ deftere birden girer; süzme bu
  // yüzden `defterKapsar`dan geçiyor. (Eskiden kayıt ikiye bölündüğü için düz eşleşme yetiyordu;
  // bölme kaldırılınca bu satır da değişmek zorundaydı — yoksa ekstrede Muhasebe kayıtları
  // hiçbir defterde görünmezdi.)
  const filtreliHareketlerKaynagi = (!defterFiltre || defterFiltre === "Tümü")
    ? (cari.hareketler || [])
    : cariDefterHareketleri(cari.hareketler, defterFiltre);
  const siraliHareketler = [...filtreliHareketlerKaynagi].sort((a, b) => {
    const ta = new Date(a.tarih).getTime() || 0;
    const tb = new Date(b.tarih).getTime() || 0;
    if (ta !== tb) return ta - tb;
    return (a.fisNo || "").localeCompare(b.fisNo || "", "tr", { numeric: true });
  });

  // Aynı fiş no'daki hareketleri tek satırda birleştirir (kronolojik sıra korunarak).
  const gruplar = [];
  const grupIndex = {};
  siraliHareketler.forEach((h) => {
    const key = h.fisNo ? `fis__${h.fisNo}` : `tek__${h.id}`;
    if (!(key in grupIndex)) {
      grupIndex[key] = gruplar.length;
      gruplar.push({ key, fisNo: h.fisNo, tarih: h.tarih, hareketler: [] });
    }
    gruplar[grupIndex[key]].hareketler.push(h);
  });

  // Koşan bakiye, HER PARA BİRİMİ İÇİN AYRI takip edilir — farklı para birimlerindeki hareketleri
  // tek bir toplamda birleştirmek matematiksel olarak yanlış olur (1 USD ≠ 1 ₺). Her fiş grubunun
  // kendi para birimi, o gruptaki İLK hareketten alınır (bir fiş genelde tek para biriminde olur).
  const kosanBakiyeler = {};
  const kosanDurumlar = {};
  const satirlar = gruplar.map((g) => {
    const grupPB = (g.hareketler[0] && g.hareketler[0].paraBirimi) || "TRY";
    // 7b-1: gizli kalemli grup NaN (265 ile aynı kural); gösterimde "gizli", koşan bakiye o para biriminde gizli kalır.
    // 937: NaN'ın nedeni kaynaktan (200 `kapsamTutarDurumu`): gizli → "gizli", gizli olmayan sayı dışı / boş tutar → "hatalı veri".
    const grupDurum = kapsamTutarDurumu(g.hareketler);
    const grupGizli = grupDurum !== "tamam";
    const grupBorc = grupGizli ? NaN : g.hareketler.filter((h) => h.yon === "Borç").reduce((s, h) => s + h.tutar, 0);
    const grupAlacak = grupGizli ? NaN : g.hareketler.filter((h) => h.yon !== "Borç").reduce((s, h) => s + h.tutar, 0);
    kosanBakiyeler[grupPB] = (kosanBakiyeler[grupPB] || 0) + grupBorc - grupAlacak;
    kosanDurumlar[grupPB] = durumBirlestir(kosanDurumlar[grupPB], grupDurum);
    const kosanBakiye = kosanBakiyeler[grupPB];
    const kosanDurum = kosanDurumlar[grupPB];
    const urunGruplari = urunRenkGrupla(g.hareketler);
    const yapisizHareketler = g.hareketler.filter((h) => !h.urunAd);
    return { ...g, urunGruplari, yapisizHareketler, grupBorc, grupAlacak, kosanBakiye, kosanDurum, grupDurum, grupPB };
  });
  // Toplam Borç/Alacak/Bakiye de aynı sebeple para birimine göre AYRI AYRI hesaplanır — sadece TEK bir
  // para birimi varsa tek satır, birden fazlaysa her biri kendi satırında gösterilir.
  const pbToplamlari = {};
  siraliHareketler.forEach((h) => {
    const pb = h.paraBirimi || "TRY";
    if (!pbToplamlari[pb]) pbToplamlari[pb] = { borc: 0, alacak: 0, durum: "tamam" };
    // 937: gizli / bozuk satır NaN yapar; etiket için durum ayrıca biriktirilir (gizli öncelikli).
    const d = tutarDurumu(h);
    pbToplamlari[pb].durum = durumBirlestir(pbToplamlari[pb].durum, d);
    if (h.yon === "Borç") pbToplamlari[pb].borc += d !== "tamam" ? NaN : h.tutar;
    else pbToplamlari[pb].alacak += d !== "tamam" ? NaN : h.tutar;
  });
  // Basım anı SAATLİ: aynı gün birden çok kez basılan bir belgede hangisinin güncel olduğu
// yalnızca günle anlaşılmıyordu.
  const bugun = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });

  return (
    <div
      style={{
        // Sekme şeridi ekranın üstünü kapladığından pencere onun ALTINDAN başlar; aksi halde
        // pencerenin kapat/küçült bölgesi şeridin altında kalıp erişilemez oluyordu.
        position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
        zIndex: 100, background: "rgba(34,27,20,.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 900, width: "100%", maxHeight: "90vh", overflow: "auto" }}>
        <div id="ekstre-yazdir-alani" style={{ padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {(firmaBilgileri || {}).logo && (
                <img src={firmaBilgileri.logo} alt="Logo" style={{ width: 40, height: 40, objectFit: "contain" }} />
              )}
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: "var(--erp-text)" }}>
                  {(firmaBilgileri || {}).unvan || "Atölye ERP"}
                </div>
                <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                  Cari Hesap Ekstresi{defterFiltre && defterFiltre !== "Tümü" ? ` — ${defterFiltre} Defteri` : ""}
                </div>
                {(firmaBilgileri || {}).telefon && <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{firmaBilgileri.telefon}</div>}
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", textAlign: "right" }}>
              Ekstre Tarihi: <span className="mono">{bugun}</span>
            </div>
          </div>

          <StitchDivider />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 18, fontSize: 13 }}>
            <div><b>Unvan:</b> {cariResmiAdi(cari)}</div>
            <div><b>Tip:</b> {cari.tip}</div>
            {cari.telefon && <div><b>Telefon:</b> {cari.telefon}</div>}
            {cari.vergiNo && <div><b>Vergi No:</b> {cari.vergiNo}</div>}
            {cari.adres && <div style={{ gridColumn: "1 / -1" }}><b>Adres:</b> {cari.adres}</div>}
          </div>

          {satirlar.length === 0 ? (
            <div style={{ padding: 20, textAlign: "center", color: "var(--erp-text-3)", fontSize: 13 }}>Hareket kaydı yok.</div>
          ) : (
            <table style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Fiş No</th><th>Tarih</th><th>Açıklama</th><th>Borç</th><th>Alacak</th><th>Bakiye</th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((g) => (
                  <tr key={g.key}>
                    <td className="mono" style={{ fontSize: 12 }}>{g.fisNo || "—"}</td>
                    <td className="mono" style={{ fontSize: 12 }}>{tarihYaz(g.tarih, true)}</td>
                    <td style={{ fontSize: 12 }}>
                      {/* BEDEN MATRİSİ (v1.744.21 — kullanıcı: "Ekstreyi de sipariş hareketi gibi matris düzeninde yap"): bedenli fişte
                          satır ürün · renk, sütun beden, sonda toplam × birim fiyat — ekrandaki ekstreyle (260 SadeBedenMatrisi) aynı.
                          Bedensiz ürün eskisi gibi tek satır ("Ürün · renk — 12 kg"). */}
                      {g.urunGruplari.some((ug) => (ug.items || []).some((h) => h.beden != null && h.beden !== "")) ? (
                        <div data-ekstre-yazdir-matris="1"><SadeBedenMatrisi urunGruplari={g.urunGruplari} yaziBoyu={11} /></div>
                      ) : g.urunGruplari.map((ug) => (
                        <div key={ug.key} style={{ marginBottom: 2 }}>
                          <b>{ug.urunAd}</b> {olcuGoster(ug.renk) ? ` · ${olcuGoster(ug.renk)}` : ""} — {ug.items.map((h) => (olcuGoster(h.beden) ? `${olcuGoster(h.beden)}:${h.miktar}` : `${h.miktar}`)).join(", ")} {ug.birim}
                        </div>
                      ))}
                      {g.yapisizHareketler.map((h) => (
                        <div key={h.id}>{h.aciklama || "—"}</div>
                      ))}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: "var(--erp-warn)" }}>
                      {Number.isNaN(g.grupBorc) ? hesaplanamazMetni(g.grupDurum) : g.grupBorc > 0 ? `${g.grupBorc.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[g.grupPB] || g.grupPB}` : ""}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: "var(--erp-primary)" }}>
                      {Number.isNaN(g.grupAlacak) ? hesaplanamazMetni(g.grupDurum) : g.grupAlacak > 0 ? `${g.grupAlacak.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[g.grupPB] || g.grupPB}` : ""}
                    </td>
                    <td className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                      {cariTutarMetni(g.kosanBakiye, PARA_SEMBOLU[g.grupPB] || g.grupPB, g.kosanDurum)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <StitchDivider />

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 24, fontSize: 13, flexWrap: "wrap" }}>
            {Object.keys(pbToplamlari).length === 0 ? (
              <div>Bakiye: <span className="mono" style={{ fontWeight: 700 }}>0 ₺</span></div>
            ) : (
              Object.entries(pbToplamlari).map(([pb, t]) => {
                const sembol = PARA_SEMBOLU[pb] || pb;
                const pbBakiye = t.borc - t.alacak;
                return (
                  <div key={pb} style={{ display: "flex", gap: 24 }}>
                    <div>Toplam Borç ({pb}): <span className="mono" style={{ fontWeight: 600, color: "var(--erp-warn)" }}>{cariTutarMetni(t.borc, sembol, t.durum)}</span></div>
                    <div>Toplam Alacak ({pb}): <span className="mono" style={{ fontWeight: 600, color: "var(--erp-primary)" }}>{cariTutarMetni(t.alacak, sembol, t.durum)}</span></div>
                    <div>Bakiye ({pb}): <span className="mono" style={{ fontWeight: 700 }}>{cariTutarMetni(pbBakiye, sembol, t.durum)}</span></div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="no-print" style={{ display: "flex", gap: 8, padding: "0 28px 24px", flexWrap: "wrap" }}>
          <button className="btn-primary" onClick={() => indirYazdirilabilirHTML("#ekstre-yazdir-alani", `Ekstre-${cari.unvan}`)}><Printer size={14} /> Yazdır</button>
          {/* PAYLAŞ ŞERİDİ (13 Eylül): eski "WhatsApp'ta Paylaş / E-posta ile Gönder" (yalnız metin özeti)
              yerine PDF ekli paylaşım — sipariş ve fişle aynı bileşen. */}
          {(() => {
            const pbSatirlari = Object.entries(pbToplamlari)
              // 7b-1: paylaşım özeti de gizli tutarı "gizli" yazar (cariTutarMetni; NaN = gizli kalemli toplam).
              .map(([pb, t]) => `${pb}: Borç ${cariTutarMetni(t.borc, "", t.durum)}, Alacak ${cariTutarMetni(t.alacak, "", t.durum)}, Bakiye ${cariTutarMetni(t.borc - t.alacak, "", t.durum)}`.replace(/ ,/g, ",").trim())
              .join("\n");
            return (
              <PaylasSeridi
                govdeSecici="#ekstre-yazdir-alani"
                dosyaAdi={`Ekstre - ${cari.unvan}`}
                cari={cari}
                konu={`Cari Hesap Ekstresi — ${cari.unvan}`}
                ozet={`Cari Hesap Ekstresi${defterFiltre && defterFiltre !== "Tümü" ? ` (${defterFiltre})` : ""}\n${cari.unvan}\nTarih: ${bugun}\n\n${pbSatirlari || "Hareket kaydı yok"}`}
                firmaBilgileri={firmaBilgileri}
              />
            );
          })()}
          {onMinimize && (
            <button className="btn-ghost" onClick={onMinimize} title="Sekmede bırak, kapatma">
              <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    </div>
  );
}

/* ================= ÜRETİM MODÜLÜ ================= */

// Personel, fiziksel barkod kartını okutarak (ya da kodu elle girerek) kendi bağlı olduğu proseste
// bekleyen (kalan miktarı olan, sırası gelmiş) üretim işlerini görüp, ne kadarını üstleneceğini
// (miktar) girerek kendine iş atayabilir. Böylece atölye zemininde hızlı, kağıtsız bir iş dağıtımı olur.
// =============================================================================================
// ATÖLYE EKRANI — okuma yazma gerektirmeyen üretim ekranı
//
// Atölyede okuma yazma bilmeyen ve Türkçe okuyamayan personel çalışıyor. Bu ekran onlar için:
// hiçbir adımda metin OKUMAK zorunlu değil. Bilgi şu kanallardan taşınır:
//
//   FOTOĞRAF   — kişinin kendi resmi, ürünün resmi, rengin resmi. Tanıma okumadan olur.
//   RAKAM      — sayılar okuma yazma bilmeyenlerce de bilinir (para, beden, adet).
//   RENK       — yeşil = tamam, sarı = tamir, kırmızı = bozuk. Trafik ışığı mantığı evrensel.
//   İKON       — ✓ / anahtar / çöp kutusu. Metinle DEĞİL, ikonla anlatılır.
//
// Metin yine yazılır (Türkçe okuyabilenler için) ama hiçbir yerde TEK bilgi kaynağı değildir.
//
// Akış üç adım, her ekranda TEK karar:
//   1) Kim? → kendi fotoğrafına dokun
//   2) Hangi iş? → ürün fotoğrafı + renk + rakamlarla iş kartları
//   3) Kaç tane? → büyük +/− ile sayı, sonra üç renkli düğmeyle sonuç
// Teslim fişi içeriği. Personelin elinde kalan kanıt ve ofis için kayıt: kim, ne, kaç tane,
// ne kadar hak etti. Rakamlar büyük — atölye ışığında ve çoğu zaman ayakta okunuyor.
function teslimFisiHTML({ personelAdi, urunAd, renk, proses, sonuc, atamaMiktar, ucret, fisNo }) {
  const saglamToplam = Object.values(sonuc.saglam || {}).reduce((t, x) => t + x, 0);
  const tamirToplam = (sonuc.tamir || []).reduce((t, x) => t + x.miktar, 0);
  const hurdaToplam = (sonuc.hurda || []).reduce((t, x) => t + x.miktar, 0);
  // Kullanıcı metni kaçışlı (v1.639.0, denetim): "<" / "&" içeren ad fişi bozuyordu; iş emri (310) `htmlKacis` kullanıyor.
  const k = htmlKacis;
  const bedenSatirlari = Object.entries(sonuc.saglam || {})
    .map(([b, m]) => `<tr><td>${k(b)}</td><td class="sag">${m}</td></tr>`).join("");
  const tarih = new Date();
  const zaman = `${String(tarih.getDate()).padStart(2, "0")}.${String(tarih.getMonth() + 1).padStart(2, "0")}.${tarih.getFullYear()} ${String(tarih.getHours()).padStart(2, "0")}:${String(tarih.getMinutes()).padStart(2, "0")}`;
  return `
    <div class="baslik">${k(personelAdi)}</div>
    <div class="orta" style="font-size:11px">${zaman}${fisNo ? ` · ${k(fisNo)}` : ""}</div>
    <div class="cizgi"></div>
    <div class="satir"><span>${k(urunAd)}</span><span>${k(renk)}</span></div>
    <div class="orta buyuk">${k(proses)}</div>
    <div class="cizgi"></div>
    <table>${bedenSatirlari}</table>
    <div class="cizgi"></div>
    <div class="satir"><span>SAGLAM</span><span class="buyuk">${saglamToplam}</span></div>
    ${tamirToplam > 0 ? `<div class="satir"><span>TAMIR</span><span class="buyuk">${tamirToplam}</span></div>` : ""}
    ${hurdaToplam > 0 ? `<div class="satir"><span>HURDA</span><span class="buyuk">${hurdaToplam}</span></div>` : ""}
    <div class="cizgi"></div>
    <div class="satir"><span>VERILEN</span><span>${atamaMiktar}</span></div>
    ${ucret > 0 ? `<div class="satir"><span>UCRET</span><span class="buyuk">${ucret} TL</span></div>` : ""}
    <div class="cizgi"></div>
    <div class="orta" style="font-size:11px">imza</div>
    <div style="height:10mm"></div>
  `;
}


// ================= MALİYET YAZDIR =================
//
// Kullanıcı (21 Eylül): "Maliyet yazdır ekranı olsun, hangi fiyat birimi seçili ise o halde
// yazdırsın." Ürün kartı › Maliyet sekmesindeki dökümün kâğıt hali: satırlar kendi biriminde +
// TL + seçili birim, para birimi dağılımı, sağa yaslı özet (hammadde, işçilik, genel gider, tam
// maliyet, kâr, toplam fiyat) ve o gruba kayıtlı fiyatlar. Reçete yazdırmada artık fiyat yok;
// fiyat burada.
//
// Hesap ürün kartıyla AYNI yardımcılardan (alisFiyatiTL, alisPbKodu); ikinci bir formül yok.
function MaliyetYazdir({ product, tumUrunler, tanimlarProsesler, tanimlarAraProsesler, kurlar, cariler, kurGecmisi,
  aylikUretimHedefi, genelGiderler, fiyatGruplari, onClose, onMinimize, firmaBilgileri }) {
  const bugun = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
  const PB_SIMGE = { TRY: "₺", USD: "$", EUR: "€", GBP: "£" };
  const istenen = product.maliyetBirimi || "TRY";
  const hedefKur = istenen === "TRY" ? 1 : parseFloat((kurlar || {})[istenen]) || 0;
  const hedefPb = hedefKur > 0 ? istenen : "TRY";
  const hedefe = (tl) => (hedefPb === "TRY" ? tl : tl / hedefKur);
  // 7b-1 (17 Aralık, 937): gizli alış fiyatı (077 son alış gizli → `tl: NaN`; kart alış fiyatı maskeli → 246 `stokBirimFiyatGizliMi`)
  // NaN taşınır; `(v || 0)` onu "0,00" yapıp maliyeti / satış önerisini gizli fiyatı yok sayan yanlış bir rakamla basıyordu. NaN →
  // "gizli" (bu ekranda hammadde fiyatında NaN'ın başka kaynağı yok: kart / kural fiyatı `parseFloat(..) || 0`). Toplam, tam maliyet,
  // kâr ve satış fiyatı zincirle gizli. Gizli yoksa aynen.
  const para = (v, pb) => (Number.isNaN(v) ? GIZLI_HUCRE : `${(Math.round((v || 0) * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PB_SIMGE[pb] || pb}`);
  const yaz = (tl) => para(hedefe(tl), hedefPb);

  // Satırlar (ürün kartıyla aynı gruplama)
  const renkler = Array.from(new Set((product.variants || []).map((v) => v.renk)));
  const receteVarRenk = renkler.find((mr) => (product.recete || []).some((r) => r.mamulRenk === mr));
  const satirlar = [];
  let hammaddeToplami = 0;
  const dagilim = {};
  if (receteVarRenk) {
    const ilgili = maliyetTemsiliSatirlar(product.recete.filter((r) => r.mamulRenk === receteVarRenk));   // v1.568: tek beden
    receteProsesGrupla(ilgili, tanimlarProsesler, product.receteProsesSirasiOverride).forEach((pg) => {
      receteMaliyetGrupla(pg.satirlar).forEach((g) => {
        const hammadde = (tumUrunler || []).find((p) => p.id === g.satirlar[0].hammaddeUrunId);
        const miktar = g.satirlar[0].miktar || 0;
        // Renk ve boy dahil (21 Eylül) — ürün kartıyla aynı yardımcı; son alış önce (v1.499.0).
        const bf = hammaddeBirimFiyati(hammadde, g.satirlar[0].renk, g.satirlar[0].beden, kurlar, { cariler, kurGecmisi, stok: tumUrunler });
        const fiyatGizli = !!hammadde && stokBirimFiyatGizliMi(hammadde, bf);   // 937
        const tl = fiyatGizli ? NaN : miktar * bf.tl;
        const pb = bf.pb;
        const kendiFiyat = fiyatGizli ? NaN : bf.kendiFiyat;
        hammaddeToplami += tl;
        if (!dagilim[pb]) dagilim[pb] = { kendi: 0, tl: 0 };
        dagilim[pb].kendi += kendiFiyat * miktar; dagilim[pb].tl += tl;
        satirlar.push({ proses: pg.proses, ad: hammadde ? hammadde.ad : (g.hammaddeAd || "?"), renk: g.renk || "", boy: g.satirlar[0].beden || "",
          miktar, birim: g.satirlar[0].birim || (hammadde && hammadde.birim) || "", pb, kendiFiyat, kendiTutar: kendiFiyat * miktar, tl });
      });
    });
  }
  // İşçilik
  // 7a (955): ürünün işçilik ücretleri bu oturuma gizliyse (sunucu M11) satırlar ücretsiz gelir ve toplam 0 basılırdı — gizli ≠ 0: tek "gizli"
  // satırı, toplam / tam maliyet / kâr NaN → `para` "gizli" yazar (alış fiyatı gizliliğiyle aynı zincir).
  const iscilikGizli = urunUcretGizliMi(product);
  const iscilik = iscilikGizli ? [{ proses: "İşçilik ücretleri", ucret: NaN }] : iscilikSiraliSatirlar(product, tanimlarProsesler, tanimlarAraProsesler)
    .map((x) => ({ proses: x.tur === "ana" ? x.proses : `${x.ad} (${x.anaProses} sonrası)`, ucret: x.ucret }));
  const isciligToplami = iscilikGizli ? NaN : iscilik.reduce((t, x) => t + x.ucret, 0);
  const hedefAdet = parseFloat(aylikUretimHedefi) || 0;
  const aylikGenel = (genelGiderler || []).reduce((t, k) => t + (parseFloat(k.aylikTutar) || 0), 0);
  // Ürüne özel çift başı genel gider varsa o (ürün kartıyla aynı kural, 21 Eylül).
  const ozelGenel = product.genelGiderCiftBasi != null && product.genelGiderCiftBasi !== "" ? parseFloat(product.genelGiderCiftBasi) : null;
  const ciftBasiGenel = ozelGenel != null && !Number.isNaN(ozelGenel) ? ozelGenel : (hedefAdet > 0 ? aylikGenel / hedefAdet : 0);
  const tamMaliyet = hammaddeToplami + isciligToplami + ciftBasiGenel;
  const marj = product.karMarji != null && !Number.isNaN(parseFloat(product.karMarji)) ? parseFloat(product.karMarji) : 30;
  const satisFiyati = marjlaSatisFiyati(tamMaliyet, marj);   // kâr satıştan (v1.583.0)
  // Kayıtlı grup fiyatları
  const grupFiyatlari = (product.fiyatKurallari || []).filter((k) => k.tip === "Satış" && k.kapsam === "fiyatGrubu" && !k.renk && !k.beden)
    .map((k) => ({ ad: ((fiyatGruplari || []).find((g) => g.id === k.deger) || {}).ad || k.etiket || k.deger, fiyat: k.fiyat, pb: k.paraBirimi || "TRY" }));
  if (parseFloat(product.satisFiyati) > 0) grupFiyatlari.unshift({ ad: "Genel", fiyat: parseFloat(product.satisFiyati), pb: alisPbKodu({ alisParaBirimi: product.satisParaBirimi }) });

  const th = { fontSize: 10, textTransform: "uppercase", letterSpacing: ".04em", padding: "5px 8px", borderBottom: "2px solid var(--erp-line)", textAlign: "right" };
  const td = { fontSize: 12, padding: "4px 8px", borderBottom: "1px solid #E0D6C7", textAlign: "right" };

  return (
    <div style={{ position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
      zIndex: 100, background: "rgba(34,27,20,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 820, width: "100%", maxHeight: "90vh", overflow: "auto" }}>
        <div className="yazdir-alani" data-maliyet-yazdir="1" style={{ padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {(firmaBilgileri || {}).logo && <img src={firmaBilgileri.logo} alt="Logo" style={{ width: 40, height: 40, objectFit: "contain" }} />}
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: "var(--erp-text)" }}>{(firmaBilgileri || {}).unvan || "Atölye ERP"}</div>
                <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Ürün Maliyeti · {PB_SIMGE[hedefPb]} {hedefPb}{hedefPb !== "TRY" ? ` · 1 ${PB_SIMGE[hedefPb]} = ${para(hedefKur, "TRY")}` : ""}</div>
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", textAlign: "right" }}>
              Tarih: <span className="mono">{bugun}</span>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--erp-text)", marginTop: 4 }}>{product.ad}{product.kod ? ` · ${product.kod}` : ""}</div>
              {receteVarRenk && <div style={{ fontSize: 11 }}>Reçete rengi: {receteVarRenk}</div>}
            </div>
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Hammadde</div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 12 }}>
            <thead><tr>
              <th style={{ ...th, textAlign: "left" }}>Proses</th><th style={{ ...th, textAlign: "left" }}>Hammadde</th>
              <th style={th}>Miktar</th><th style={th}>Birim fiyat</th><th style={th}>Tutar (kendi)</th><th style={th}>TL</th>
              {hedefPb !== "TRY" && <th style={th}>{PB_SIMGE[hedefPb]}</th>}
            </tr></thead>
            <tbody>
              {satirlar.map((r, i) => (
                <tr key={i}>
                  <td style={{ ...td, textAlign: "left" }}>{r.proses}</td>
                  <td style={{ ...td, textAlign: "left", fontWeight: 600 }}>{r.ad}{r.renk ? ` · ${r.renk}` : ""}{r.boy ? ` · ${r.boy}` : ""}</td>
                  <td className="mono" style={td}>{(Math.round(r.miktar * 1000) / 1000).toLocaleString("tr-TR")} {r.birim}</td>
                  <td className="mono" style={td}>{para(r.kendiFiyat, r.pb)}</td>
                  <td className="mono" style={td}>{para(r.kendiTutar, r.pb)}</td>
                  <td className="mono" style={td}>{para(r.tl, "TRY")}</td>
                  {hedefPb !== "TRY" && <td className="mono" style={{ ...td, fontWeight: 600 }}>{para(hedefe(r.tl), hedefPb)}</td>}
                </tr>
              ))}
              <tr style={{ fontWeight: 700 }}>
                <td style={{ ...td, textAlign: "left" }} colSpan={5}>Hammadde toplamı</td>
                <td className="mono" style={td}>{para(hammaddeToplami, "TRY")}</td>
                {hedefPb !== "TRY" && <td className="mono" style={td}>{para(hedefe(hammaddeToplami), hedefPb)}</td>}
              </tr>
            </tbody>
          </table>
          {Object.keys(dagilim).length > 1 && (
            <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 14 }}>
              Para birimi dağılımı: {Object.entries(dagilim).sort((a, b) => b[1].tl - a[1].tl).map(([pb, v]) =>
                `${para(v.kendi, pb)}${pb !== "TRY" ? ` (${para(v.tl, "TRY")})` : ""} · %${Number.isNaN(hammaddeToplami) ? GIZLI_HUCRE : hammaddeToplami > 0 ? Math.round((v.tl / hammaddeToplami) * 100) : 0}`).join("   ")}
            </div>
          )}

          {iscilik.length > 0 && (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>İşçilik</div>
              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14, maxWidth: 360 }}>
                <tbody>
                  {iscilik.map((s, i) => (
                    <tr key={i}><td style={{ ...td, textAlign: "left" }}>{s.proses}</td><td className="mono" style={td}>{yaz(s.ucret)}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", columnGap: 16, rowGap: 4, maxWidth: 420, marginLeft: "auto", fontSize: 13 }}>
            <span>Hammadde</span><span className="mono" style={{ textAlign: "right", fontWeight: 600 }}>{yaz(hammaddeToplami)}</span>
            <span>İşçilik</span><span className="mono" style={{ textAlign: "right", fontWeight: 600 }}>{yaz(isciligToplami)}</span>
            <span>Genel gider (çift başı){hedefAdet > 0 ? <span style={{ fontSize: 10, color: "var(--erp-text-2)" }}> · {yaz(aylikGenel)} / {hedefAdet} çift</span> : null}</span>
            <span className="mono" style={{ textAlign: "right", fontWeight: 600 }}>{hedefAdet > 0 ? yaz(ciftBasiGenel) : "—"}</span>
            <span style={{ borderTop: "1px solid var(--erp-line)", paddingTop: 4, fontWeight: 700 }}>Tam maliyet</span>
            <span className="mono" style={{ borderTop: "1px solid var(--erp-line)", paddingTop: 4, textAlign: "right", fontWeight: 700 }}>{yaz(tamMaliyet)}</span>
            <span>Kâr %{marj}</span><span className="mono" style={{ textAlign: "right", fontWeight: 600 }}>{yaz(satisFiyati - tamMaliyet)}</span>
            <span style={{ borderTop: "2px solid var(--erp-text)", paddingTop: 6, fontSize: 14, fontWeight: 700 }}>Toplam fiyat</span>
            <span className="mono" data-maliyet-yazdir-toplam="1" style={{ borderTop: "2px solid var(--erp-text)", paddingTop: 6, textAlign: "right", fontSize: 16, fontWeight: 700 }}>{yaz(satisFiyati)}</span>
          </div>

          {/* Kayıtlı satış fiyatları yazdırmadan KALDIRILDI (kullanıcı, 21 Eylül: "maliyet yazdırırken
              altta çıkan fiyat gruplarına gerek yok"). */}
        </div>

        <div className="no-print" style={{ display: "flex", gap: 8, padding: "0 28px 24px" }}>
          <button className="btn-primary" data-maliyet-yazdir-indir="1" onClick={() => indirYazdirilabilirHTML(".yazdir-alani", `Maliyet-${product.ad}-${hedefPb}`)}>
            <Printer size={14} /> Yazdır / İndir
          </button>
          {onMinimize && <button className="btn-ghost" onClick={onMinimize} title="Sekmede bırak, kapatma">Küçült</button>}
          <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    </div>
  );
}

// ================= ÇEK BORDROSU / MAKBUZU (25 Eylül, v1.460.0) =================
//
// Kullanıcı: "Çek işlemlerinde yazdır ekranı olsun. Çek girişi, ciro vs. çıktı alalım."
//
// Çek elden ele geçen bir BELGE: alınırken, ciro edilirken, bankaya verilirken karşı tarafa imzalı
// bir kâğıt verilir ("şu numaralı çeki teslim aldım/ettim"). Tek bileşen, belge adı işlemden:
// `satir` yoksa GİRİŞ (çek defterine ilk giriş), varsa geçmişteki o işlem satırı.
//
// CANLI VERİ: pencere yalnız çek kimliğini ve satır kimliğini taşıyor; çek her çizimde güncel
// `muhasebe`den okunuyor (App). Kopya taşısaydı işlem geri alındıktan sonra açık kalan pencere
// eski durumu basardı (bkz. `pencereAc` — bayat ekstre dersi).
//
// Tutar YAZIYLA da basılıyor: el yazısıyla düzeltilen rakama karşı belgelerdeki olağan önlem.
const CEK_BELGE_ADLARI = {
  "Ciro Et": "Çek Ciro Bordrosu",
  "İade Et": "Çek İade Bordrosu",
  "Bankaya Tahsile Ver": "Çek Tahsile Verme Bordrosu",
  "Tahsil Edildi": "Çek Tahsil Makbuzu",
  "Karşılıksız Çıktı": "Karşılıksız Çek Tutanağı",
};

function CekYazdir({ cek, satir, cariler, gorsel, firmaBilgileri, onClose, onMinimize }) {
  if (!cek) {
    return (
      <div style={{ position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: 0, right: 0, bottom: "var(--alt-cubuk-h, 0px)", zIndex: 100, background: "rgba(34,27,20,.55)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", padding: 24 }}>
          Çek kaydı bulunamadı (silinmiş olabilir). <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    );
  }
  const verilen = (cek.tip || "Alınan") === "Verilen";
  const giris = !satir;
  const belgeAdi = giris
    ? (verilen ? "Şahsi Çek Çıkış Bordrosu" : "Çek Giriş Bordrosu")
    : satir.geriAlma ? `Çek İşlem İptali — ${satir.islem}` : (CEK_BELGE_ADLARI[satir.islem] || `Çek İşlemi — ${satir.islem}`);
  const tumHareketler = (cariler || []).flatMap((c) => (c.hareketler || []).map((h) => ({ cari: c, h })));
  const hareketBul = (id) => (id ? tumHareketler.find((x) => x.h.id === id) || null : null);
  // Belge numarası: işlemin doğurduğu cari fişi (giriş THS/ODM, ciro ODM, iade…). Tahsilde hesap
  // hareketi fiş taşımıyor; o zaman belge numarası yok.
  const bagli = giris ? hareketBul(cek.hareketId) : hareketBul(satir.hareketId);
  const fisNo = (bagli && bagli.h.fisNo) || (giris ? cek.fisNo : null) || null;
  const girisCarisi = (cariler || []).find((c) => c.id === cek.cariId) || null;
  const karsiCari = giris ? girisCarisi : ((cariler || []).find((c) => c.id === satir.cariId) || null);
  const karsiAd = giris ? (girisCarisi ? girisCarisi.unvan : "—")
    : (satir.cariAd || (karsiCari && karsiCari.unvan) || satir.hesapAd || satir.bankaAd || "—");
  // TESLİM EDEN / ALAN: alınan çekte giriş = cari teslim eder, biz alırız; ciro/iade = biz teslim
  // ederiz; bankaya verme = bankaya teslim. Tahsil ve karşılıksız bir el değiştirme değil.
  const firmaAd = (firmaBilgileri || {}).unvan || "Firmamız";
  const imza = (() => {
    if (giris) return verilen ? [firmaAd, karsiAd] : [karsiAd, firmaAd];
    if (["Ciro Et", "İade Et", "Bankaya Tahsile Ver"].includes(satir.islem) && !satir.geriAlma) return [firmaAd, karsiAd];
    return null;
  })();
  const pb = cek.paraBirimi || "TRY";
  const para = (t, p) => `${Number(t || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[p] || p}`;
  // Karşı tarafa işlenen tutar çekten farklı birimdeyse (kur çevirici) ikisi de basılıyor.
  const islenen = giris
    ? (bagli ? { tutar: bagli.h.tutar, pb: bagli.h.paraBirimi || "TRY" } : null)
    : (satir.tutar != null && satir.paraBirimi ? { tutar: satir.tutar, pb: satir.paraBirimi } : null);
  const islenenFarkli = islenen && (islenen.pb !== pb || Math.abs(islenen.tutar - cek.tutar) > 0.005);
  const tarih = giris ? ((bagli && bagli.h.tarih) || cek.tarih || "") : satir.tarih;
  const bugun = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
  const alan = (ad, deger) => (deger ? <div><b>{ad}:</b> {deger}</div> : null);

  return (
    <div
      style={{
        position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
        zIndex: 100, background: "rgba(34,27,20,.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 720, width: "100%", maxHeight: "90vh", overflow: "auto" }}>
        <div id="cek-yazdir-alani" data-cek-belge={belgeAdi} style={{ padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18, gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {(firmaBilgileri || {}).logo && (
                <img src={firmaBilgileri.logo} alt="Logo" style={{ width: 40, height: 40, objectFit: "contain" }} />
              )}
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: "var(--erp-text)" }}>
                  {(firmaBilgileri || {}).unvan || "Atölye ERP"}
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--erp-text-2)" }}>{belgeAdi}</div>
                {(firmaBilgileri || {}).telefon && <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{firmaBilgileri.telefon}</div>}
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", textAlign: "right", display: "grid", gap: 2 }}>
              {fisNo && <div>Belge No: <span className="mono">{fisNo}</span></div>}
              <div>İşlem Tarihi: <span className="mono">{tarih ? tarihYaz(tarih) : "—"}</span></div>
              <div style={{ fontSize: 10, color: "var(--erp-text-3)" }}>Basım: {bugun}</div>
            </div>
          </div>

          <StitchDivider />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14, fontSize: 13 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <b>{giris ? (verilen ? "Çekin verildiği cari" : "Çeki veren cari") : satir.islem === "Tahsil Edildi" ? "Tahsil hesabı" : satir.islem === "Bankaya Tahsile Ver" ? "Banka" : "Karşı taraf"}:</b> {karsiAd}
            </div>
            {!giris && satir.islem !== "Tahsil Edildi" && girisCarisi && alan("Çeki veren", girisCarisi.unvan)}
            {!giris && alan("İşlem", `${satir.islem} (${satir.oncekiDurum} → ${satir.yeniDurum})`)}
          </div>

          <table style={{ width: "100%" }}>
            <thead>
              <tr><th>Çek No</th><th>Banka / Şube</th><th>Keşideci</th><th>Vade</th><th style={{ textAlign: "right" }}>Tutar</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="mono" style={{ fontSize: 12 }}>{cek.cekNo || "—"}</td>
                <td style={{ fontSize: 12 }}>{cek.banka || "—"}{cek.sube ? ` / ${cek.sube}` : ""}</td>
                <td style={{ fontSize: 12 }}>{cek.kesideci || (girisCarisi && !verilen ? girisCarisi.unvan : "—")}{cek.sahiplik === "Cirolu" ? " (cirolu)" : ""}</td>
                <td className="mono" style={{ fontSize: 12 }}>{cek.vadeTarihi ? tarihYaz(cek.vadeTarihi) : "—"}</td>
                <td className="mono" style={{ fontSize: 13, fontWeight: 700, textAlign: "right" }}>{para(cek.tutar, pb)}</td>
              </tr>
            </tbody>
          </table>

          <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 12 }}>
            <div data-cek-yaziyla="1"><b>Yalnız:</b> {tutarYaziyla(cek.tutar, pb)}</div>
            {cek.iban && <div><b>IBAN / Hesap:</b> <span className="mono">{cek.iban}</span></div>}
            {islenenFarkli && (
              <div><b>{giris ? "Cari hesaba işlenen" : "Karşı tarafa işlenen"}:</b> <span className="mono">{para(islenen.tutar, islenen.pb)}</span></div>
            )}
            {cek.tlKarsiligi > 0 && pb !== "TRY" && <div><b>Giriş günü TL karşılığı:</b> <span className="mono">{para(cek.tlKarsiligi, "TRY")}</span></div>}
            {(satir && satir.not) || (giris && cek.not) ? <div><b>Not:</b> {satir ? satir.not : cek.not}</div> : null}
          </div>

          {/* Çekin fotoğrafı varsa belgeye giriyor: numara/keşideci elle yanlış yazılabilir,
              fotoğraf yazılamaz — teslim tutanağının asıl kanıtı. */}
          {gorsel && (gorsel.on || gorsel.arka) && (
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              {gorsel.on && <img src={gorsel.on} alt="Çekin ön yüzü" style={{ maxWidth: 300, maxHeight: 150, objectFit: "contain", border: "1px solid #ddd" }} />}
              {gorsel.arka && <img src={gorsel.arka} alt="Çekin arka yüzü" style={{ maxWidth: 300, maxHeight: 150, objectFit: "contain", border: "1px solid #ddd" }} />}
            </div>
          )}

          {imza && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 36, fontSize: 12 }}>
              {[["Teslim Eden", imza[0]], ["Teslim Alan", imza[1]]].map(([baslik, ad]) => (
                <div key={baslik} style={{ textAlign: "center" }}>
                  <div style={{ fontWeight: 700 }}>{baslik}</div>
                  <div style={{ color: "var(--erp-text-2)" }}>{ad}</div>
                  <div style={{ borderTop: "1px solid #999", marginTop: 44, paddingTop: 4, color: "var(--erp-text-3)" }}>İmza</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="no-print" style={{ display: "flex", gap: 8, padding: "0 28px 24px", flexWrap: "wrap" }}>
          <button className="btn-primary" onClick={() => indirYazdirilabilirHTML("#cek-yazdir-alani", `${belgeAdi}-${cek.cekNo || "cek"}`)}><Printer size={14} /> Yazdır</button>
          <PaylasSeridi
            govdeSecici="#cek-yazdir-alani"
            dosyaAdi={`${belgeAdi} - ${cek.cekNo || "çek"}`}
            cari={karsiCari || girisCarisi}
            konu={`${belgeAdi} — ${cek.cekNo || ""}`.trim()}
            ozet={`${belgeAdi}\nÇek No: ${cek.cekNo || "—"} · ${cek.banka || ""}\nTutar: ${para(cek.tutar, pb)} · Vade: ${cek.vadeTarihi || "—"}\n${karsiAd}`}
            firmaBilgileri={firmaBilgileri}
          />
          {onMinimize && (
            <button className="btn-ghost" onClick={onMinimize} title="Sekmede bırak, kapatma">
              <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}><X size={14} /> Kapat</button>
        </div>
      </div>
    </div>
  );
}
