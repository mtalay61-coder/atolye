// ═══════════════ 159 (üretim tanımları) — A3 12. tur: HURDA DURUMLARI + FASON USTALAR (YALNIZ YEREL DAL) ═══════════════
// Kullanıcı (13 Aralık): "Durum tanımlama ekranı ve yetkisi olmadan kullanıcı çıkmazda bırakılmasın." ve "Fason rolü kimlikle tutulsun.
// «Fasoncu» adının değişmesi iş alma hakkını değiştirmesin; mevcut etiket yalnız kontrollü ilk eşleme için kullanılsın."
// Sunucu iletileri (M2223 / M2227 hurda durumu yok-pasif, M2206 eşlenmemiş fasoncu) kullanıcıyı BU sekmeye yönlendirir:
// "Stok (yeni model) › Üretim tanımları › Hurda durumları / Fason ustalar".
//
// TEK YAZMA YOLLARI (M3; ekran yalnız yük kurar, kurallar sunucuda):
//   * stk2_hurda_durum_kaydet {istek, id?, ad, konum_gerekli, aktif?, sira?} — yetki tanımlar DÜZENLEME (A3 13. tur: stok düzenleme tek başına yetmez). Silme yok (pasif);
//     etkin durumlar arasında ad tekil; her değişen alan geçmişe eklenir (eski / yeni, sunucu zamanı). "Konum gerekir mi" açıkça seçilir.
//   * stk2_usta_fason_ilk_esleme {istek, cari_ids[]} — yetki cari DÜZENLEME. Yalnız «Fasoncu» etiketli ve fason kaydı OLMAYAN cariler;
//     karışık listede biri uygun değilse HİÇBİRİ eşlenmez (M2268).
//   * stk2_usta_fason_kaydet {istek, cari_id, fason, onceki} — yetki cari DÜZENLEME. "onceki" ekranın gördüğü durumdur (null = kayıt yok,
//     true / false); sunucu satır kilidi altında karşılaştırır, farklıysa bayat ret (M2267) ve ekran yenilenir. Pasif cari fason
//     yapılmaz (M2268); temel tip (Müşteri dahil) engel değil (A3 13. tur).
// Hurda konumu depo KİMLİĞİDİR ama yalnız yer bilgisidir: hurda hiçbir depo bakiyesine / serbest stoğa yazılmaz (sunucu stok satırı açmaz).
//
// GİZLİLİK: geçmişte yazan oturum kimliği / kişi okunmaz ve gösterilmez; carinin yalnız ünvanı, tipi ve etiketi okunur (mali alan yok).
// YANIT KAYBI: gönderim modülün ortak `gonder`iyle (istek kimliği önce tarayıcıya); belirsiz sonuç çözülene kadar yazma kapalı.

function Stk2UretimTanimlari({ durumYetkili, fasonYetkili, yazilabilir, gonder, setIleti, yenile, setYenile }) {
  const [durumlar, setDurumlar] = useState(null);   // stk2_hurda_durum
  const [dGecmis, setDGecmis] = useState([]);       // stk2_hurda_durum_gecmis (açık satır)
  const [dAcik, setDAcik] = useState("");           // geçmişi açık durum kimliği
  const [duzen, setDuzen] = useState(null);         // {id?, ad, konum_gerekli: "" | "evet" | "hayir", aktif, sira}
  const [fason, setFason] = useState(null);         // stk2_usta_fason_v
  const [fGecmis, setFGecmis] = useState([]);
  const [fAcik, setFAcik] = useState("");
  const [esSec, setEsSec] = useState({});           // cari_id → true (ilk eşleme seçimi)
  const [elleCari, setElleCari] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  const H = stk2Hucre;

  const oku = useCallback(async () => {
    try {
      const [d, f] = await Promise.all([
        stk2Oku("stk2_hurda_durum?select=id,ad,konum_gerekli,aktif,sira,guncelleme&order=sira,ad"),
        stk2Oku("stk2_usta_fason_v?select=cari_id,unvan,tip,etiket,cari_pasif,fason,kaynak,guncelleme,esleme_bekliyor,rol&order=unvan"),
      ]);
      setDurumlar(d); setFason(f);
    } catch (e) { setDurumlar([]); setFason([]); setIleti({ tur: "ret", metin: `Üretim tanımları okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile]);
  useEffect(() => {
    if (!dAcik) { setDGecmis([]); return; }
    stk2Oku(`stk2_hurda_durum_gecmis?durum_id=eq.${stk2Q(dAcik)}&select=id,alan,eski,yeni,olusturma&order=id`).then(setDGecmis).catch(() => setDGecmis([]));
  }, [dAcik, yenile]);
  useEffect(() => {
    if (!fAcik) { setFGecmis([]); return; }
    stk2Oku(`stk2_usta_fason_gecmis_v?cari_id=eq.${stk2Q(fAcik)}&select=id,eski,yeni,kaynak,etiket,olusturma&order=id`).then(setFGecmis).catch(() => setFGecmis([]));
  }, [fAcik, yenile]);

  const kapali = calisiyor || !yazilabilir;
  const calistir = async (tur, p, etiket, basari) => {
    setCalisiyor(true);
    try {
      const s = await gonder({ tur, istek: p.istek, govde: JSON.stringify({ p }), etiket, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: basari(s.r || {}) }); setYenile((n) => n + 1); return true; }
      if (!s.belirsiz) setYenile((n) => n + 1);   // kesin ret (bayat dahil): güncel durum okunur
      return false;
    } finally { setCalisiyor(false); }
  };

  // ── Hurda durumları ──
  const evetHayir = (b) => (b ? "evet" : "hayır");
  const duzenAc = (d) => setDuzen(d ? { id: d.id, ad: d.ad, konum_gerekli: d.konum_gerekli ? "evet" : "hayir", aktif: d.aktif, sira: String(d.sira) }
    : { ad: "", konum_gerekli: "", aktif: true, sira: "0" });
  const dSorun = !duzen ? "" : !duzen.ad.trim() ? "ad boş olamaz" : !duzen.konum_gerekli ? "«konum gerekir mi» seçilmeli" : !/^-?\d+$/.test(String(duzen.sira).trim()) ? "sıra tam sayı olmalı" : "";
  const durumKaydet = async () => {
    if (!duzen || dSorun || kapali || !durumYetkili) return;
    const p = { istek: uid("stk2h"), ...(duzen.id ? { id: duzen.id } : {}), ad: duzen.ad.trim(), konum_gerekli: duzen.konum_gerekli === "evet", aktif: !!duzen.aktif, sira: Number(duzen.sira) };
    const ok = await calistir("hurda_durum", p, `hurda durumu «${p.ad}»`, (r) => `Hurda durumu ${duzen.id ? "güncellendi" : "eklendi"}: «${p.ad}» (${r.degisen || 1} alan, geçmişe yazıldı).`);
    if (ok) setDuzen(null);
  };
  const durumAktif = (d) => calistir("hurda_durum", { istek: uid("stk2h"), id: d.id, ad: d.ad, konum_gerekli: d.konum_gerekli, aktif: !d.aktif, sira: d.sira },
    `hurda durumu «${d.ad}»`, () => `Hurda durumu «${d.ad}» ${d.aktif ? "pasif yapıldı (eski kayıtlarda adıyla görünmeye devam eder)" : "etkinleştirildi"}.`);

  // ── Fason ustalar ──
  const fl = fason || [];
  const bekleyen = fl.filter((x) => x.esleme_bekliyor);
  const kayitli = fl.filter((x) => x.fason === true);
  const kaldirilmis = fl.filter((x) => x.fason === false);
  // Elle ekleme adayları: fason kaydı etkin olmayan, pasif olmayan cariler. Temel tip (Müşteri dahil) engel değil (A3 13. tur, kullanıcı):
  // açıkça verilen fason rolü esastır; carinin müşteri rolü (cari kartı) değişmez — rol yalnız kimlikli fason kaydında tutulur.
  const elleAday = fl.filter((x) => x.fason !== true && !x.cari_pasif);
  const cariEt = (x) => `${x.unvan}${fl.filter((y) => y.unvan === x.unvan).length > 1 ? ` (kayıt ${x.cari_id})` : ""}`;
  const esIds = Object.keys(esSec).filter((k) => esSec[k] && bekleyen.some((x) => x.cari_id === k));
  const ilkEsle = () => {
    if (!esIds.length || kapali || !fasonYetkili) return;
    const p = { istek: uid("stk2f"), cari_ids: esIds };
    calistir("fason_esleme", p, `fason ilk eşleme (${esIds.length} cari)`, (r) => `Fason ilk eşleme tamam: ${r.eslenen || esIds.length} cari kimlikle fason kaydına alındı. Etiket adı bundan sonra iş alma hakkını değiştirmez.`)
      .then((ok) => { if (ok) setEsSec({}); });
  };
  const fasonYaz = (x, yeni) => {
    if (kapali || !fasonYetkili) return;
    const onceki = x.fason === true ? true : x.fason === false ? false : null;   // ekranın GÖRDÜĞÜ durum; sunucu kilit altında karşılaştırır
    const p = { istek: uid("stk2f"), cari_id: x.cari_id, fason: yeni, onceki };
    calistir("fason_kaydet", p, `fason kaydı ${x.unvan}`, () => yeni ? `«${x.unvan}» fason usta olarak kaydedildi (elle).`
      : `«${x.unvan}» fason kaydı kaldırıldı — bundan sonra cari tipine göre (${x.tip || "tip yok"}) değerlendirilir; verilmiş işlerin rolü değişmez.`)
      .then((ok) => { if (ok) setElleCari(""); });
  };

  return (
    <div data-stk2-utanim="1">
      <div style={stk2Kutu} data-stk2-hurda-durumlar="1">
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Hurda durumları</div>
        <div style={{ fontSize: 12, color: "var(--erp-idle)", marginBottom: 6 }}>Teslim Al'da hurdanın akıbeti bu listeden seçilir. Konum gereken durumda konum bir depo kimliğidir — yalnız yer bilgisi; hurda depo bakiyesine ya da serbest / satılabilir stoğa GİRMEZ. Silme yok: kullanılmayacak durum pasif yapılır.</div>
        {!durumYetkili && <div data-stk2-hurda-durum-yetki="yok" style={{ fontSize: 12, color: "var(--erp-wait)", marginBottom: 6 }}>Hurda durumu tanımlama yetkiniz yok (tanımlar · düzenleme) — yalnız görüntüleme. Etkin durum yoksa bu yetkiye sahip bir kullanıcıdan tanımlamasını isteyin.</div>}
        {durumlar && !durumlar.some((d) => d.aktif) && <div data-stk2-hurda-durum-bos="1" style={{ fontSize: 12, color: "var(--erp-danger)", marginBottom: 6 }}>Etkin hurda durumu yok: hurdalı teslim alınamaz (M2227). Aşağıdan bir durum ekleyin.</div>}
        {durumlar && durumlar.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={H}>Sıra</th><th style={H}>Ad</th><th style={H}>Konum gerekir mi</th><th style={H}>Durum</th><th style={H}></th></tr></thead>
            <tbody>
              {durumlar.map((d) => (
                <tr key={d.id} data-stk2-hurda-durum={d.id}>
                  <td style={H}>{d.sira}</td><td style={H}>{d.ad}</td><td style={H}>{evetHayir(d.konum_gerekli)}</td><td style={H}>{d.aktif ? "etkin" : "pasif"}</td>
                  <td style={H}>
                    {durumYetkili && <button type="button" data-stk2="hurda-durum-duzenle" disabled={kapali} style={stk2Dugme(duzen && duzen.id === d.id, kapali)} onClick={() => duzenAc(d)}>Düzenle</button>}{" "}
                    {durumYetkili && <button type="button" data-stk2="hurda-durum-aktif" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => durumAktif(d)}>{d.aktif ? "Pasif yap" : "Etkinleştir"}</button>}{" "}
                    <button type="button" data-stk2="hurda-durum-gecmis" style={stk2Dugme(dAcik === d.id, false)} onClick={() => setDAcik(dAcik === d.id ? "" : d.id)}>Geçmiş</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {dAcik && (
          <div data-stk2-hurda-durum-gecmisi={dAcik} style={{ fontSize: 12, marginTop: 6 }}>
            {dGecmis.map((g) => <div key={g.id}>{String(g.olusturma || "").slice(0, 16).replace("T", " ")} · {g.alan}: {g.eski == null ? "—" : g.eski} → {g.yeni == null ? "—" : g.yeni}</div>)}
          </div>
        )}
        {durumYetkili && !duzen && <button type="button" data-stk2="hurda-durum-yeni" disabled={kapali} style={{ ...stk2Dugme(false, kapali), marginTop: 6 }} onClick={() => duzenAc(null)}>Yeni hurda durumu</button>}
        {durumYetkili && duzen && (
          <div data-stk2-hurda-durum-form={duzen.id || "yeni"} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 8 }}>
            <label style={{ display: "grid", gap: 2 }}>Ad<input data-stk2-hurda-durum-ad="1" value={duzen.ad} onChange={(e) => setDuzen({ ...duzen, ad: e.target.value })} style={{ padding: 4 }} /></label>
            <label style={{ display: "grid", gap: 2 }}>Konum gerekir mi
              <select data-stk2-hurda-durum-konum="1" value={duzen.konum_gerekli} onChange={(e) => setDuzen({ ...duzen, konum_gerekli: e.target.value })} style={{ padding: 4 }}>
                <option value="">Seçin…</option><option value="evet">evet (depo seçilir)</option><option value="hayir">hayır</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 2 }}>Sıra<input data-stk2-hurda-durum-sira="1" value={duzen.sira} onChange={(e) => setDuzen({ ...duzen, sira: e.target.value })} style={{ width: 60, padding: 4 }} /></label>
            {dSorun && <span data-stk2-hurda-durum-sorun="1" style={{ color: "var(--erp-danger)", fontSize: 12 }}>{dSorun}</span>}
            <button type="button" data-stk2="hurda-durum-kaydet" disabled={!!dSorun || kapali} style={stk2Dugme(true, !!dSorun || kapali)} onClick={durumKaydet}>{calisiyor ? "Gönderiliyor…" : "Kaydet"}</button>
            <button type="button" data-stk2="hurda-durum-vazgec" style={stk2Dugme(false, false)} onClick={() => setDuzen(null)}>Vazgeç</button>
          </div>
        )}
      </div>

      <div style={stk2Kutu} data-stk2-fason="1">
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Fason ustalar</div>
        <div style={{ fontSize: 12, color: "var(--erp-idle)", marginBottom: 6 }}>Fason rolü cari kimliğiyle tutulur: cari kartındaki etiketin adı değişse de kayıtlı fason iş almaya devam eder. «Fasoncu» etiketi yalnız aşağıdaki kontrollü ilk eşleme için kullanılır; eşlenmemiş etiketli cariye iş verilemez.</div>
        {!fasonYetkili && <div data-stk2-fason-yetki="yok" style={{ fontSize: 12, color: "var(--erp-wait)", marginBottom: 6 }}>Fason kaydı yetkiniz yok (cari · düzenleme) — yalnız görüntüleme.</div>}
        <div style={{ fontWeight: 600, margin: "6px 0 4px" }}>İlk eşleme bekleyenler («Fasoncu» etiketli, fason kaydı yok)</div>
        {!bekleyen.length && <div data-stk2-fason-bekleyen="0" style={{ fontSize: 12, color: "var(--erp-idle)" }}>Eşleme bekleyen cari yok.</div>}
        {bekleyen.length > 0 && (
          <div data-stk2-fason-bekleyen={bekleyen.length}>
            {bekleyen.map((x) => (
              <label key={x.cari_id} style={{ display: "block", fontSize: 13 }} data-stk2-fason-aday={x.cari_id}>
                <input type="checkbox" data-stk2-fason-sec={x.cari_id} disabled={!fasonYetkili || kapali} checked={!!esSec[x.cari_id]} onChange={(e) => setEsSec({ ...esSec, [x.cari_id]: e.target.checked })} />{" "}
                {cariEt(x)} · {x.tip || "tip yok"}{x.cari_pasif ? " · pasif cari" : ""}
              </label>
            ))}
            {fasonYetkili && <button type="button" data-stk2="fason-esle" disabled={!esIds.length || kapali} style={{ ...stk2Dugme(true, !esIds.length || kapali), marginTop: 4 }} onClick={ilkEsle}>Seçilenleri fason olarak eşle ({esIds.length})</button>}
          </div>
        )}
        <div style={{ fontWeight: 600, margin: "10px 0 4px" }}>Kayıtlı fason ustalar</div>
        {!kayitli.length && <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Kayıtlı fason usta yok.</div>}
        {kayitli.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={H}>Cari</th><th style={H}>Tip</th><th style={H}>Kart etiketi</th><th style={H}>Kaynak</th><th style={H}></th></tr></thead>
            <tbody>
              {kayitli.map((x) => (
                <tr key={x.cari_id} data-stk2-fason-kayit={x.cari_id}>
                  <td style={H}>{cariEt(x)}{x.cari_pasif ? " (pasif cari — iş alamaz)" : ""}</td><td style={H}>{x.tip || "—"}</td><td style={H}>{x.etiket || "—"}</td>
                  <td style={H}>{x.kaynak === "ilk_esleme" ? "ilk eşleme" : "elle"}</td>
                  <td style={H}>
                    {fasonYetkili && <button type="button" data-stk2="fason-kaldir" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => fasonYaz(x, false)}>Fason kaydını kaldır</button>}{" "}
                    <button type="button" data-stk2="fason-gecmis" style={stk2Dugme(fAcik === x.cari_id, false)} onClick={() => setFAcik(fAcik === x.cari_id ? "" : x.cari_id)}>Geçmiş</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {kaldirilmis.length > 0 && <div style={{ fontSize: 12, marginTop: 4 }} data-stk2-fason-kaldirilmis={kaldirilmis.length}>Fason kaydı kaldırılmış: {kaldirilmis.map((x) => (
          <button key={x.cari_id} type="button" data-stk2="fason-gecmis" style={{ ...stk2Dugme(fAcik === x.cari_id, false), marginRight: 4 }} onClick={() => setFAcik(fAcik === x.cari_id ? "" : x.cari_id)}>{cariEt(x)}</button>))}</div>}
        {fAcik && (
          <div data-stk2-fason-gecmisi={fAcik} style={{ fontSize: 12, marginTop: 6 }}>
            {fGecmis.map((g) => <div key={g.id}>{String(g.olusturma || "").slice(0, 16).replace("T", " ")} · {g.kaynak === "ilk_esleme" ? "ilk eşleme" : "elle"}: {g.eski == null ? "kayıt yok" : g.eski ? "fason" : "fason değil"} → {g.yeni ? "fason" : "fason değil"}{g.etiket ? ` (kart etiketi o an: ${g.etiket})` : ""}</div>)}
          </div>
        )}
        {fasonYetkili && (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 10 }} data-stk2-fason-elle="1">
            <label style={{ display: "grid", gap: 2 }}>Elle fason ekle (cari kimlikle seçilir)
              <select data-stk2-fason-elle-cari="1" value={elleCari} onChange={(e) => setElleCari(e.target.value)} style={{ padding: 4 }}>
                <option value="">Seçin…</option>
                {elleAday.map((x) => <option key={x.cari_id} value={x.cari_id}>{cariEt(x)} · {x.tip || "tip yok"}{x.fason === false ? " · önceden kaldırılmış" : ""}</option>)}
              </select>
            </label>
            <button type="button" data-stk2="fason-elle-ekle" disabled={!elleCari || kapali} style={stk2Dugme(true, !elleCari || kapali)}
              onClick={() => { const x = elleAday.find((y) => y.cari_id === elleCari); if (x) fasonYaz(x, true); }}>Fason olarak kaydet</button>
          </div>
        )}
      </div>
    </div>
  );
}
