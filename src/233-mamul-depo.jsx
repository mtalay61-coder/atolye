// ================= MAMUL DEPOSU =================
//
// Kullanıcı: "Depoyu mamul ve hammadde olarak ayıralım, hatta depo mantığını burada kurgulayalım."
//
// DEPO NEDİR, İKİ AYRI SORU SORAR:
//   Hammadde deposu → "üretebilmek için ne almalıyım?"  (talep reçeteden, arz satın almadan)
//   Mamul deposu    → "sevk edebilmek için ne üretmeliyim?" (talep satış siparişinden, arz üretimden)
// İkisi aynı ekranda karışınca, bakan kişi hangi soruya cevap aradığını unutuyordu. Ayrıldı.
//
// MAMUL DEPOSUNDA BİR ÇİFTİN GEÇEBİLECEĞİ HALLER:
//   stok      → depoda duran (ürün varyantının miktarı)
//   kolide    → fiziken depoda, AKTİF bir siparişin HAZIR kolisinde; başkasına satılamaz
//   belirsiz  → fiziken depoda, Hazır kolide ama koli hiçbir aktif siparişe kesin bağlanamıyor (056 `koliStokDurumu` "belirsiz"):
//               YALNIZ kullanılabilir (serbest) hesaptan dışlanır, kimseye ayrılmaz — fiziksel stok ve hareketler DEĞİŞMEZ (5 Aralık)
//   serbest   → stok − kolide − belirsiz (kullanılabilir)
//   üretimde  → henüz stoğa girmemiş, üretimi süren
//   talep     → satış siparişlerinde karşılanmamış kalan
//   açık      → talep − (o siparişin kolisindeki) − serbest − üretimde  (pozitifse ÜRETİLMESİ gereken)
//
// SİPARİŞİN KENDİ KOLİSİ AÇIĞI KAPATIR (v1.506.0 — kullanıcı onayı): koliye konan mal serbestten düşüyor
// ama siparişin talebinden ancak SEVKTE düşüyordu → "SAT-9: 16 çift kolide hazır" iken ekran "16
// üretilmeli" diyordu; bu rakama bakıp gereksiz üretim açılabilirdi. Artık koli hangi siparişe aitse
// (`koliSiparisiniCoz` — fiş ve sevkiyatla aynı çözüm) o siparişin kalanı kadar açıktan düşer. BAŞKA
// siparişler için hâlâ serbest SAYILMAZ (aynı çifti iki müşteriye vermemek için). Siparişi çözülemeyen
// koli ya da siparişin kalanını aşan koli içeriği açığı kapatmaz.
//
// "Kolide" ayrı tutuluyor çünkü o mal fiziken orada ama SÖZÜ VERİLMİŞ. Serbest saymak, aynı çifti
// iki müşteriye satmaya yol açardı — koli sınır denetiminde (v1.87.0) aynı hata yaşanmıştı.
function mamulDeposuDurumu(stok, siparisler, uretim, koliler) {
  const satirlar = [];
  const anahtarla = (urunId, renk) => `${urunId}|${renk}`;

  (stok || []).filter((u) => u.kategori === "Mamul" && !u.pasif).forEach((u) => {
    (u.variants || []).forEach((v) => {
      const a = anahtarla(u.id, v.renk);
      let satir = satirlar.find((x) => x.anahtar === a);
      if (!satir) {
        satir = {
          anahtar: a, urunId: u.id, urunAd: u.ad, renk: v.renk, birim: u.birim || "çift",
          gorsel: (u.renkResimleri || {})[v.renk] || u.kapakResmi || "",
          hucreler: {},
        };
        satirlar.push(satir);
      }
      satir.hucreler[v.beden] = { stok: v.miktar || 0, kolide: 0, belirsiz: 0, uretimde: 0, talep: 0, koliyleAyrilan: 0 };
    });
  });

  const hucre = (urunId, renk, beden) => {
    const satir = satirlar.find((x) => x.anahtar === anahtarla(urunId, renk));
    if (!satir) return null;
    if (!satir.hucreler[beden]) satir.hucreler[beden] = { stok: 0, kolide: 0, belirsiz: 0, uretimde: 0, talep: 0, koliyleAyrilan: 0 };
    return satir.hucreler[beden];
  };

  // TALEP: satış siparişlerinde karşılanmamış kalan. Sipariş başına kalan ayrıca tutuluyor: kolinin
  // açığa sayılacak kısmı o siparişin kalanıyla sınırlı.
  const siparisKalani = new Map();   // `${siparisId}|${urunId}|${renk}|${beden}` → kalan
  const kalanAnahtari = (spId, urunId, renk, beden) => `${spId}|${urunId}|${stokAnahtarNrm(renk)}|${stokAnahtarNrm(beden)}`;
  (siparisler || []).forEach((sp) => {
    if (sp.tip !== "Satış" || sp.durum === "İptal") return;
    (sp.kalemler || []).forEach((k) => {
      const kalan = (k.miktar || 0) - (k.karsilanan || 0);
      if (kalan <= 0) return;
      const h = hucre(k.urunId, k.renk, k.beden);
      if (h) h.talep += kalan;
      const a = kalanAnahtari(sp.id, k.urunId, k.renk, k.beden);
      siparisKalani.set(a, (siparisKalani.get(a) || 0) + kalan);
    });
  });

  // KOLİDE: yalnızca HAZIR koliler. Sevk edilmiş koli zaten stoktan düşmüştür.
  (koliler || []).forEach((ko) => {
    // KOLİ DURUMU ORTAK KURALDAN (056 `koliStokDurumu`, Planlama ile aynı — 4 Aralık): Hazır olmayan (sevk edilmiş) koli düşmez;
    // SİPARİŞİ İPTAL EDİLMİŞ KOLİ (v1.512.0 — kullanıcı: "oluşan stok serbest stoğa düşer") yalnız sevk izi yoksa, başka aktif
    // siparişe (237 doğrudan / üretim / cari + içerik, ya da üretim emrinin rezervasyonu) çözülmüyorsa ve işaretli sipariş GERÇEKTEN
    // iptalse serbest. Belirsiz koli AYRI sayılır ("belirsiz"): kullanılabilirden dışlanır, kimseye ayrılmaz; stok kaydına dokunulmaz.
    const kd = koliStokDurumu(ko, siparisler, uretim);
    if (kd.durum === "sevk" || kd.durum === "serbest") return;
    const sp = kd.siparis;
    (ko.kalemler || []).forEach((k) => {
      const h = hucre(k.urunId, k.renk, k.beden);
      if (!h) return;
      if (!(sp && sp.tip === "Satış")) { h.belirsiz += k.adet || 0; return; }
      h.kolide += k.adet || 0;
      {
        const a = kalanAnahtari(sp.id, k.urunId, k.renk, k.beden);
        const ayrilan = Math.min(k.adet || 0, siparisKalani.get(a) || 0);
        if (ayrilan > 0) { h.koliyleAyrilan += ayrilan; siparisKalani.set(a, (siparisKalani.get(a) || 0) - ayrilan); }
      }
    });
  });

  // ÜRETİMDE: stoğa henüz eklenmemiş üretimler.
  (uretim || []).forEach((o) => {
    if (o.stogaEklendiMi) return;
    const bedenler = (o.bedenMiktarlari || []).length
      ? o.bedenMiktarlari
      : [{ beden: o.beden || "", miktar: o.adet || 0 }];
    // SON PROSESTE TESLİM ALINAN DÜŞÜLÜR (v1.537.0 — son denetim): son prosesin kısmi teslimleri stoğa HEMEN
    // giriyor (sağlam) ya da gidiyor (hurda); yine de bütün miktar "üretimde" sayılıyordu — 56 çiftin 32'si
    // stoktayken ekranda stok 32 + üretimde 56, açık 32 eksik çıkıyordu.
    const adimlar = o.prosesIlerleme || [];
    const cikan = {};
    // HER ADIMIN HURDASI DÜŞER (v1.639.0, denetim): yalnız son adımın hurdası düşülüyordu; Kesim'de 2 hurda çıkan 32'lik
    // üretim "üretimde 32" görünüyor, açık 2 eksik çıkıyordu. Sağlam yalnız SON adımdan (stoğa oradan girer).
    adimlar.forEach((ad, i) => {
      (ad.atamalar || []).filter((a) => a.tamamlandiMi && a.sonuc).forEach((a) => {
        (a.sonuc.hurda || []).forEach((x) => { cikan[x.beden] = (cikan[x.beden] || 0) + (x.miktar || 0); });
        if (i === adimlar.length - 1) Object.entries(a.sonuc.saglam || {}).forEach(([bd, m]) => { cikan[bd] = (cikan[bd] || 0) + (m || 0); });
      });
    });
    bedenler.forEach((b) => {
      const h = hucre(o.urunId, o.renk, b.beden);
      if (h) h.uretimde += Math.max(0, stokYuvarla((b.miktar || 0) - (cikan[b.beden] || 0)));
    });
  });

  satirlar.forEach((satir) => {
    satir.toplam = { stok: 0, kolide: 0, belirsiz: 0, serbest: 0, uretimde: 0, talep: 0, acik: 0 };
    Object.values(satir.hucreler).forEach((h) => {
      h.serbest = stokYuvarla(h.stok - h.kolide - h.belirsiz);
      h.acik = Math.max(0, stokYuvarla(h.talep - h.koliyleAyrilan - h.serbest - h.uretimde));
      satir.toplam.stok += h.stok;
      satir.toplam.kolide += h.kolide;
      satir.toplam.belirsiz += h.belirsiz;
      satir.toplam.serbest += h.serbest;
      satir.toplam.uretimde += h.uretimde;
      satir.toplam.talep += h.talep;
      satir.toplam.acik += h.acik;
    });
  });

  // Açığı olan satırlar üste: depoya bakan kişinin ilk sorusu "ne eksik".
  satirlar.sort((a, b) => (b.toplam.acik > 0) - (a.toplam.acik > 0)
    || a.urunAd.localeCompare(b.urunAd, "tr"));
  return satirlar;
}

function MamulDeposu({ stok, siparisler, uretim, koliler, onGoToUrun }) {
  const [suzgec, setSuzgec] = useState("tumu");   // "tumu" | "acik" | "stokta"
  const [ara, setAra] = useState("");

  const tumSatirlar = mamulDeposuDurumu(stok, siparisler, uretim, koliler);
  const satirlar = tumSatirlar.filter((s) => {
    if (suzgec === "acik" && s.toplam.acik <= 0) return false;
    if (suzgec === "stokta" && s.toplam.stok <= 0) return false;
    if (ara.trim()) {
      const q = ara.toLocaleLowerCase("tr-TR");
      if (!`${s.urunAd} ${s.renk}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    }
    return true;
  });

  const genelToplam = tumSatirlar.reduce((t, s) => ({
    stok: t.stok + s.toplam.stok, kolide: t.kolide + s.toplam.kolide, belirsiz: t.belirsiz + s.toplam.belirsiz,
    talep: t.talep + s.toplam.talep, acik: t.acik + s.toplam.acik,
    uretimde: t.uretimde + s.toplam.uretimde,
  }), { stok: 0, kolide: 0, belirsiz: 0, talep: 0, acik: 0, uretimde: 0 });

  const suzgecler = [
    { key: "tumu", ad: "Tümü" },
    { key: "acik", ad: "Açığı olanlar" },
    { key: "stokta", ad: "Stokta olanlar" },
  ];

  return (
    <div>
      <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 12px", lineHeight: 1.6 }}>
        Mamul deposu <b>"sevk edebilmek için ne üretmeliyim?"</b> sorusunu cevaplar.
        Talep satış siparişlerinden, arz üretimden gelir. <b>Kolide</b> olan mal fiziken depodadır
        ama bir koliye konmuştur — serbest sayılmaz.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        <input
          value={ara}
          onChange={(e) => setAra(e.target.value)}
          placeholder="Model ya da renk ara…"
          style={{ ...inputStyle, maxWidth: 240 }}
        />
        {suzgecler.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setSuzgec(f.key)}
            style={{
              fontSize: 12, fontWeight: 700, padding: "4px 12px", borderRadius: "var(--erp-r-pill)", cursor: "pointer",
              border: `1px solid ${suzgec === f.key ? "#5A6B4E" : "var(--erp-border)"}`,
              background: suzgec === f.key ? "#5A6B4E" : "#fff",
              color: suzgec === f.key ? "#fff" : "var(--erp-text-2)",
            }}
          >
            {f.ad}
          </button>
        ))}
        <span className="mono" style={{ marginLeft: "auto", fontSize: 12, color: "var(--erp-text-2)" }}>
          stok <b>{genelToplam.stok}</b> · kolide <b>{genelToplam.kolide}</b> ·
          {genelToplam.belirsiz > 0 && <span data-mamul-belirsiz-toplam title="Hiçbir aktif siparişe kesin bağlanamayan hazır koli: yalnız kullanılabilir stoktan dışlandı, stok kaydı değişmedi"> belirsiz koli <b>{genelToplam.belirsiz}</b> ·</span>}
          {" "}üretimde <b>{genelToplam.uretimde}</b> · talep <b>{genelToplam.talep}</b> ·
          {" "}açık <b style={{ color: genelToplam.acik > 0 ? "#6B3FA0" : "var(--erp-primary)" }}>{genelToplam.acik}</b>
        </span>
      </div>

      {satirlar.length === 0 ? (
        <EmptyState mesaj="Bu filtrede mamul yok." />
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {satirlar.map((s) => {
            const bedenler = Object.keys(s.hucreler)
              .sort((a, b) => String(a).localeCompare(String(b), "tr", { numeric: true }));
            return (
              <div key={s.anahtar} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", background: "#fff", padding: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                  {s.gorsel
                    ? <img src={s.gorsel} alt="" style={{ width: 26, height: 26, objectFit: "cover", borderRadius: "var(--erp-r-sm)", border: "1px solid var(--erp-line-soft)" }} />
                    : <span style={{ width: 26, height: 26, borderRadius: "var(--erp-r-sm)", background: "var(--erp-head)" }} />}
                  <button
                    type="button"
                    onClick={() => onGoToUrun && onGoToUrun(s.urunId)}
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}
                    title="Ürün kartını aç"
                  >
                    {s.urunAd}
                  </button>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text-2)" }}>{s.renk}</span>
                  {s.toplam.acik > 0 && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#6B3FA0", background: "#6B3FA014", border: "1px solid #6B3FA033", borderRadius: "var(--erp-r-pill)", padding: "1px 8px" }}>
                      {s.toplam.acik} üretilmeli
                    </span>
                  )}
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table style={{ borderCollapse: "collapse", minWidth: 360 }}>
                    <thead>
                      <tr style={{ background: "var(--erp-panel)" }}>
                        <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px" }}></th>
                        {bedenler.map((b) => (
                          <th key={b} className="mono" style={{ fontSize: 10, padding: "3px 8px" }}>{b || "—"}</th>
                        ))}
                        <th className="mono" style={{ fontSize: 10, padding: "3px 8px", borderLeft: "1px dashed var(--erp-line)" }}>Top.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { ad: "Stok", alan: "stok", renk: "var(--erp-text)" },
                        { ad: "Kolide", alan: "kolide", renk: "var(--erp-brown)" },
                        // Yalnız bu modelde belirsiz koli varsa görünür (yoksa tablo eskisi gibi).
                        ...(s.toplam.belirsiz > 0 ? [{ ad: "Belirsiz koli", alan: "belirsiz", renk: "var(--erp-warn)" }] : []),
                        { ad: "Serbest", alan: "serbest", renk: "var(--erp-primary)" },
                        { ad: "Üretimde", alan: "uretimde", renk: "var(--erp-info)" },
                        { ad: "Talep", alan: "talep", renk: "var(--erp-text-2)" },
                        { ad: "Açık", alan: "acik", renk: "#6B3FA0" },
                      ].map((satirTipi) => (
                        <tr key={satirTipi.alan} style={{ borderTop: "1px solid var(--erp-head)" }}>
                          <td style={{ fontSize: 11, padding: "3px 8px", color: satirTipi.renk, fontWeight: 700, whiteSpace: "nowrap" }}>
                            {satirTipi.ad}
                          </td>
                          {bedenler.map((b) => {
                            const deger = (s.hucreler[b] || {})[satirTipi.alan] || 0;
                            return (
                              <td key={b} className="mono" style={{
                                fontSize: 12, padding: "3px 8px", textAlign: "center",
                                color: deger ? satirTipi.renk : "var(--erp-border)",
                                fontWeight: deger ? 700 : 400,
                              }}>
                                {deger || "·"}
                              </td>
                            );
                          })}
                          <td className="mono" style={{ fontSize: 12, padding: "3px 8px", textAlign: "center", fontWeight: 700, color: satirTipi.renk, borderLeft: "1px dashed var(--erp-line)" }}>
                            {s.toplam[satirTipi.alan] || "·"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
