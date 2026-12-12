// ═══════════════ 159 (reçete) — A3-R: REÇETE DOĞRULAMA (YALNIZ YEREL DAL) ═══════════════
// Kullanıcı kararı (12 Aralık): "Reçete doğrulaması zorunlu olsun. Model 2'de kullanılan reçete sürümünün kimlikleri, birimleri ve
// katsayıları doğrulanmış olmalı. Her üretimde yeniden reçete onayı istenmesin; aynı doğrulanmış sürüm kullanılabilsin. İlgili alan
// değişirse yeni sürüm yeniden doğrulansın."
//
// NE YAPAR: seçilen ürünün reçetesini sunucunun gözüyle gösterir (`stk2_recete_durum`: satırlar, sorunlar, her sorunun kimlik adayları,
// sürümün doğrulanıp doğrulanmadığı) ve kullanıcının seçtiği kimlikleri TEK İŞLEMDE yazıp sürümü doğrular (`stk2_recete_dogrula`).
//
// KURALLAR (kullanıcı kuralı: seçimler kimlik taşır, ad yalnız gösterim; belirsizlikte kayıt durur):
//  * Aday listesi sunucudan gelir (Tanımlar prosesleri, hammaddenin renk / ölçü kayıtları, ürünün üretim birimleri). Adı aynı TEK kayıt
//    varsa sunucu `oneri_id` verir; ekran bunu yalnız "öneri: X" YAZISI olarak gösterir, seçimi KENDİLİĞİNDEN doldurmaz — kullanıcı seçer.
//    Belirsizlikte (adı aynı iki kayıt) öneri yoktur; bütün adaylar listelenir.
//  * Yalnız BOŞ kimlik alanı atanır (sunucu dolu alanın üstüne yazmaz — M2281). Dolu ama çelişkili kimlik, ara proses, katsayı, varyant
//    ya da satır kimliği sorunları bu ekranda çözülmez: "reçetede düzeltin" diye gösterilir (ürün kartı › reçete).
//  * Ya hep ya hiç: atamalardan sonra reçetede sorun kalırsa sunucu hiçbir şey yazmaz (M2280) ve kalan sorunları listeler.
//  * Bayat ekran: yük ekranın gördüğü `recete_iz`'i taşır; arada reçete değiştiyse sunucu M2282 ile reddeder, ekran yeniden okur
//    (seçimler sıfırlanır — satırlar değişmiş olabilir).
//  * Doğrulanmış sürüm sonraki üretimlerde yeniden onay istemez. Yalnız ad değişikliği sürümü değiştirmez; kimlik / katsayı / birim
//    katsayısı değişirse yeni sürüm yeniden doğrulanır (sunucu özeti).
//  * Yazma Stk2Modulu `gonder` yolundan (istek kimlikli, belirsiz sonuçta doğrula / aynı kimlikle yeniden gönder).
//  * Yetki: üretim · recete_dogrula (sunucu yine 42501 verir; düğmeyi kapatmak koruma değil).

const STK2_RECETE_ALAN = { prosesId: "proses_id", birimId: "birim_id", renkId: "renk_id", olcuId: "olcu_id", mamulRenkId: "mamul_renk_id",
  mamulOlcuId: "mamul_olcu_id", mamulBeden: null };
const STK2_RECETE_ALAN_AD = { prosesId: "Proses", birimId: "Birim", renkId: "Renk", olcuId: "Ölçü", mamulRenkId: "Mamul rengi",
  mamulOlcuId: "Mamul bedeni", mamulBeden: "Mamul bedeni", ekProses: "Hammaddesiz proses", araProsesAsil: "Ara bağının asıl prosesi" };

function Stk2ReceteDogrulama({ urunler, yetkili, yazilabilir, formSifir, gonder, setIleti, yenile, setYenile, baslangicUrun }) {
  const [urunId, setUrunId] = useState(baslangicUrun || "");
  const [durum, setDurum] = useState(null);        // stk2_recete_durum sonucu | {okunamadi}
  const [secim, setSecim] = useState({});          // "satir_id|alan" ya da "ek|ad" → kimlik
  const [calisiyor, setCalisiyor] = useState(false);
  useEffect(() => { if (baslangicUrun) setUrunId(baslangicUrun); }, [baslangicUrun]);

  const oku = useCallback(async (id, sifirla) => {
    if (sifirla) setSecim({});
    if (!id) { setDurum(null); return; }
    try { setDurum(await stk2Rpc("stk2_recete_durum", { p_urun: id })); }
    catch (e) { setDurum({ okunamadi: String(e.message || e).slice(0, 200) }); }
  }, []);
  useEffect(() => { oku(urunId, true); }, [urunId]); // eslint-disable-line
  useEffect(() => { if (yenile) oku(urunId, false); }, [yenile]); // eslint-disable-line
  useEffect(() => { if (formSifir) setSecim({}); }, [formSifir]);

  const hatalar = (durum && durum.hatalar) || [];
  const satirlar = (durum && durum.satirlar) || [];
  const satirBul = (id) => satirlar.find((s) => s.satir_id === id) || {};
  // Atanabilir sorun: satır (ya da hammaddesiz proses) belli, alan boş, aday var, ara proses değil.
  // A3-R2 (v1.744.904): ara proses bağının ASIL proses kimliği de burada seçilebilir (eski kayıt: bağ adla kurulmuş, kimlik yok) — sunucu
  // `ara_baglar` atamasını kabul eder, dolu kimliğin üstüne yazmaz. Bağın kendisindeki diğer sorunlar (Tanımlar'da olmayan ara proses,
  // iki kez bağlı) ürün kartında düzeltilir.
  const atanabilir = (e) => {
    if (!e.adaylar || !e.adaylar.length) return false;
    if (e.alan === "araProsesAsil") return !!e.ek_ad && !((durum.ara_baglar || []).find((x) => x.asil_ad === e.ek_ad) || {}).asil_proses_id;
    if (e.sinif === "ara_proses") return false;
    if (e.alan === "ekProses") return !!e.ek_ad && !((durum.ek_prosesler || []).find((x) => x.ad === e.ek_ad) || {}).proses_id;
    if (!e.satir_id || !(e.alan in STK2_RECETE_ALAN)) return false;
    const f = STK2_RECETE_ALAN[e.alan];
    return f ? !satirBul(e.satir_id)[f] : true;
  };
  const anahtar = (e) => (e.alan === "ekProses" ? `ek|${e.ek_ad}` : e.alan === "araProsesAsil" ? `ara|${e.ek_ad}` : `${e.satir_id}|${e.alan}`);
  const atanacak = []; const duzeltilecek = []; const gorulen = new Set();
  hatalar.forEach((e) => {
    if (atanabilir(e)) { if (!gorulen.has(anahtar(e))) { gorulen.add(anahtar(e)); atanacak.push(e); } }
    else duzeltilecek.push(e);
  });
  const eksikSecim = atanacak.filter((e) => !secim[anahtar(e)]).length;
  const kapali = calisiyor || !yetkili || !yazilabilir || !durum || !!durum.okunamadi || !durum.recete_iz;
  const dogrulanabilir = !kapali && !duzeltilecek.length && !eksikSecim && (!durum.dogrulandi || atanacak.length > 0);

  const dogrula = async () => {
    if (!dogrulanabilir) return;
    const d0 = durum, u0 = urunId;   // bekleme sonrası iletiler / yeniden okuma gönderilen reçeteye göre (ekran arada değişebilir)
    setCalisiyor(true);
    try {
      const istek = uid("stk2r");
      const p = {
        istek, urun_id: d0.urun_id, recete_iz: d0.recete_iz,
        atamalar: atanacak.filter((e) => e.alan !== "ekProses" && e.alan !== "araProsesAsil").map((e) => ({ satir_id: e.satir_id, alan: e.alan, deger: secim[anahtar(e)] })),
        ek_prosesler: atanacak.filter((e) => e.alan === "ekProses").map((e) => ({ ad: e.ek_ad, proses_id: secim[anahtar(e)] })),
        ara_baglar: atanacak.filter((e) => e.alan === "araProsesAsil").map((e) => ({ asil_ad: e.ek_ad, proses_id: secim[anahtar(e)] })),
      };
      const s = await gonder({ tur: "recete_dogrula", istek, govde: JSON.stringify({ p }), etiket: `reçete ${d0.urun_ad || d0.urun_id}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `«${d0.urun_ad || d0.urun_id}» reçetesi doğrulandı (sürüm ${r.dogrulama_id || "—"}). Bu sürüm sonraki üretimlerde yeniden onay istemez.` });
        setYenile((n) => n + 1); oku(u0, true);
      } else if (!s.belirsiz) {
        oku(u0, /M2282|değişti/.test(String(s.hata || "")));   // bayat ekran: seçimler sıfırlanır
      }
    } finally { setCalisiyor(false); }
  };

  const adayAd = (e, id) => ((e.adaylar || []).find((a) => a.id === id) || {}).ad || id;
  const urunListesi = (urunler || []).filter((u) => u && u.id && Array.isArray(u.recete) && u.recete.length)
    .slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr"));

  return (
    <div data-stk2-recete-dogrulama="1">
      {!yetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-wait)" }} data-stk2-recete-yetki="yok">Reçete doğrulama yetkiniz yok (üretim · recete_dogrula) — yalnız görüntüleme.</div>}
      <div style={stk2Kutu}>
        <label>Ürün <select data-stk2="recete-urun" value={urunId} disabled={calisiyor} style={stk2Girdi} onChange={(e) => setUrunId(e.target.value)}>
          <option value="">— reçeteli ürün —</option>
          {urunListesi.map((u) => <option key={u.id} value={u.id}>{u.ad}</option>)}
        </select></label>
      </div>
      {urunId && !durum && <div style={stk2Kutu}>Okunuyor…</div>}
      {durum && durum.okunamadi && <div style={{ ...stk2Kutu, borderColor: "var(--erp-danger)" }} data-stk2-recete-hata="1">Reçete durumu okunamadı: {durum.okunamadi}</div>}
      {durum && !durum.okunamadi && (
        <>
          {/* A3-R2 (v1.744.904): sunucunun `durum` alanı üç değer: dogrulandi | dogrulanmadi | taslak (eksik kimlik). Taslak reçete
              doğrulanmış gibi GÖSTERİLMEZ ve üretimde kullanılamaz (başlatma ihtiyaç hesabında durur) — kullanıcı kararı, 12 Aralık. */}
          <div style={{ ...stk2Kutu, borderColor: durum.dogrulandi ? "var(--erp-ok)" : "var(--erp-wait)" }} data-stk2-recete-durum={durum.dogrulandi ? "dogrulandi" : "dogrulanmadi"}
            data-stk2-recete-taslak={durum.durum === "taslak" ? String(durum.eksik_sayisi || 0) : undefined}>
            <b>{durum.urun_ad || durum.urun_id}</b> — {durum.dogrulandi
              ? `bu sürüm doğrulanmış (${durum.dogrulama_id}); üretimler yeniden onay istemeden başlatılabilir.`
              : durum.durum === "taslak"
                ? `TASLAK — ${durum.eksik_sayisi || hatalar.length} eksik kimlik; doğrulanmış reçete değildir, üretimde kullanılamaz. Eksikleri aşağıdan seçin.`
                : hatalar.length ? `doğrulanmamış — ${hatalar.length} sorun.` : "doğrulanmamış — sorun yok, doğrulanabilir."}
          </div>
          <div style={stk2Kutu}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Reçete satırları</div>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12 }}>
              <thead><tr><th style={stk2Hucre}>#</th><th style={stk2Hucre}>Proses</th><th style={stk2Hucre}>Hammadde</th><th style={stk2Hucre}>Renk / ölçü</th>
                <th style={stk2Hucre}>Mamul renk / beden</th><th style={stk2Hucre}>Miktar / adet</th><th style={stk2Hucre}>Kimlik</th></tr></thead>
              <tbody>
                {satirlar.map((s) => (
                  <tr key={s.satir_id || s.sira} data-stk2-recete-satir={s.satir_id || ""} style={{ background: (s.hatalar || []).length ? "var(--erp-wait-tint)" : undefined }}>
                    <td style={stk2Hucre}>{s.sira}</td>
                    <td style={stk2Hucre}>{s.proses || "—"}</td>
                    <td style={stk2Hucre}>{s.hammadde_ad || s.hammadde_urun_id}</td>
                    <td style={stk2Hucre}>{[s.renk, s.beden].filter(Boolean).join(" / ") || "—"}</td>
                    <td style={stk2Hucre}>{[s.mamul_renk, s.mamul_beden].filter(Boolean).join(" / ") || "—"}{s.kullanilmaz ? " · bu renkte kullanılmaz" : ""}</td>
                    <td style={stk2Hucre}>{s.miktar == null ? "—" : String(s.miktar)} {s.birim || ""}</td>
                    <td style={stk2Hucre}>{(s.hatalar || []).length ? `${s.hatalar.length} sorun` : "tamam"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(durum.ek_prosesler || []).length > 0 && <div style={{ fontSize: 12, marginTop: 6 }}>Hammaddesiz prosesler: {durum.ek_prosesler.map((x) => `${x.ad}${x.proses_id ? "" : " (kimliksiz)"}`).join(", ")}</div>}
          </div>

          {atanacak.length > 0 && (
            <div style={stk2Kutu} data-stk2-recete-atama={atanacak.length}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Kimlik seçimi ({atanacak.length})</div>
              <div style={{ fontSize: 12, color: "var(--erp-idle)", marginBottom: 6 }}>Her satırda kaydı siz seçin. "Öneri" yalnız bilgi: adı aynı tek kayıt — kendiliğinden seçilmez.</div>
              {atanacak.map((e) => {
                const k = anahtar(e);
                return (
                  <div key={k} data-stk2-atama={k} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ minWidth: 260 }}>{e.ileti}</span>
                    <select data-stk2="recete-aday" value={secim[k] || ""} disabled={calisiyor || !yetkili} style={stk2Girdi}
                      onChange={(ev) => { const v = ev.target.value; setSecim((m) => ({ ...m, [k]: v })); }}>
                      <option value="">— {STK2_RECETE_ALAN_AD[e.alan] || e.alan} seçin —</option>
                      {e.adaylar.map((a) => <option key={a.id} value={a.id}>{a.ad}{a.ad !== a.id ? ` (${a.id})` : ""}</option>)}
                    </select>
                    {e.oneri_id && <span data-stk2-oneri={e.oneri_id} style={{ fontSize: 12, color: "var(--erp-idle)" }}>öneri: {adayAd(e, e.oneri_id)}</span>}
                  </div>
                );
              })}
            </div>
          )}

          {duzeltilecek.length > 0 && (
            <div style={{ ...stk2Kutu, borderColor: "var(--erp-danger)" }} data-stk2-recete-duzelt={duzeltilecek.length}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Reçetede düzeltilmesi gerekenler ({duzeltilecek.length}) — burada atanamaz:</div>
              <ul style={{ margin: "0 0 0 18px", padding: 0 }}>{duzeltilecek.map((e, i) => <li key={i} data-stk2-duzelt-sinif={e.sinif || ""}>{e.ileti}</li>)}</ul>
              <div style={{ fontSize: 12, marginTop: 4 }}>Ürün kartı › reçetede düzeltip kaydedin, sonra bu ekranı yenileyin.</div>
            </div>
          )}

          <div style={stk2Kutu}>
            {eksikSecim > 0 && <div style={{ color: "var(--erp-wait)", marginBottom: 6 }} data-stk2-recete-eksik-secim={eksikSecim}>Seçilmemiş {eksikSecim} kimlik var.</div>}
            <button type="button" data-stk2="recete-dogrula" disabled={!dogrulanabilir} style={stk2Dugme(true, !dogrulanabilir)} onClick={dogrula}>
              {atanacak.length ? `${atanacak.length} kimliği yaz ve sürümü doğrula` : "Bu sürümü doğrula"}</button>{" "}
            <button type="button" data-stk2="recete-yenile" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => oku(urunId, true)}>Yenile</button>
            <div style={{ fontSize: 12, color: "var(--erp-idle)", marginTop: 6 }}>Tek işlem: ya hepsi yazılır ya hiçbiri. Atamadan sonra sorun kalırsa hiçbir şey yazılmaz.</div>
          </div>
        </>
      )}
    </div>
  );
}
