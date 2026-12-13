// PROSES PLANLAMA (v1.704.0 — kullanıcı: "Planlamayı proses proses ayıralım, her prosesin planlaması ayrı olsun";
// "çerçeve içine alıp aşağı kayan şekilde olsun, alta aynı şekilde planlananları atsın"; "planlamayı makine/kalıp
// kapasitesi üzerinden yapacağız"). Seçim (kullanıcı): her proses ayrı sekme; üstte BEKLEYEN, altta PLANLANAN çerçeve,
// tikle toplu planla, günlük kapasiteye göre kaç gün sürdüğü görünür.
//
// BEKLEYEN: açık üretimlerin bu prosesteki adımı — henüz kimseye VERİLMEMİŞ ve tamamlanmamış. "Hazır" = önceki asıl
//   adımların hepsi tamamlandı (iş şimdi bu proseste); hazır olmayan da listelenir (öne planlanabilsin), soluk görünür.
// PLANLANAN: üretim kaydında `prosesPlani[proses] = { sira, tarih }`. Sıra kuyruğun sırası; süre kapasiteden
//   (`isYukuHesapla`, 273) birikimli toplanır, bitiş tahmini pazarları atlayarak iş günü sayılır.
// Plan yalnız SIRA bilgisidir: stok/cari/fiş hareketi YOKTUR (iş verme yine üretim kartından, "İşi Ver" ile). Adım
// verilince ya da tamamlanınca kuyruktan kendiliğinden düşer; plan kaydı üretimde kalır ama zararsızdır.
//
// KISMİ İŞ (v1.744.193 — kullanıcı: "8 çiftin 3'ü verilmişse kalan 5 çift kuyrukta kalsın; açık iş 3 ayrı görünsün … kapasite
// ve bitiş tahmini toplam emirden değil, kalan işten … kısmi iş verilince mevcut plan satırı kaybolmasın"). Eskiden adımda TEK
// atama varsa adım kuyruktan TAMAMEN çıkıyordu: kalan 5 çift hiçbir prosesin listesinde yoktu, plan satırı da kayboluyordu.
// Şimdi beden başına kalan / hurda / tamir 056 `uretimAdimDurumlari`ndan gelir (hammadde ihtiyacının "yeni iş"iyle AYNI formül):
//   kalan        → kuyruğa giren (henüz verilmemiş) adet; yük ve bitiş bundan hesaplanır
//   açık işler   → verilmiş, teslim alınmamış — kime, kaç çift (bilgi; kuyruk adedine girmez)
//   tamirBekleyen→ bu prosese tamire dönmüş, tamir işi açılmamış (ayrı; kuyruk adedine girmez)
// Ara proses ATOMİKTİR (056 ile aynı): tek atama → tamamı verilmiş sayılır.
// Adım "tamamlandı" işaretli ama teslim kaydı hedefi kapatmıyorsa: kuyrukta 0 + "kesin değil" nedeni (056 ile aynı metin).

// Bir adımın planlama durumu: { adim, hazir, hazirAdet, kalan, kalanBedenler, acikIsler, acikAdet, tamirBekleyen, kismi, nedenler }
// ya da null (akışta yok). `kalan` 0 olabilir — kuyruğa girip girmeyeceğine `prosesKuyrugu` karar verir.
function prosesAdimKalani(o, proses) {
  const { akis, adimlar } = uretimAdimDurumlari(o);
  const i = akis.findIndex((p) => p.proses === proses);
  if (i === -1) return null;
  const adim = akis[i], d = adimlar[i];
  const nedenler = [];
  const kalanBedenler = {};
  let kalan = 0, tamirBekleyen = 0, toplamHedef = 0;
  Object.entries(d.bedenler).forEach(([beden, b]) => {
    toplamHedef += b.hedef;
    tamirBekleyen += b.tamirBekleyen;
    // Asıl adım: verilmemiş iş + bu adımdan ÖNCEKİ bir adıma tamire dönmüş çift (orada onarılıp buraya yeniden verilecek; 075
    // `adimBedenDurumu` ile aynı — 6 Aralık, inceleme 403-1). Aynı adıma dönen tamir `tamirBekleyen`de ayrı kalır.
    const k = adim.araProsesMi ? (adim.tamamlandiMi || (adim.atamalar || []).length > 0 ? 0 : b.hedef)
      : Math.max(0, Math.min(b.hedef, b.hedef - b.islenen + b.geriTamir) - b.acik);
    if (k > 0) { kalanBedenler[beden] = k; kalan += k; }
  });
  // BEDEN DAĞILIMI OLMAYAN (eski) emir: beden beden izlenemez — eski kural korunur (atama yoksa toplam adet kuyrukta), nedeni yazılır.
  if (!Object.keys(d.bedenler).length) {
    const k = !adim.tamamlandiMi && !(adim.atamalar || []).length ? (Number(o.adet) || 0) : 0;
    if (k > 0) { kalan = k; toplamHedef = k; nedenler.push("emirde beden dağılımı yok — toplam adet gösterildi, kısmi iş izlenemez"); }
  }
  if (adim.tamamlandiMi && kalan > 0) {
    // GERİ DÖNEN TAMİR TAMAMLANMIŞ ADIMDA (6 Aralık, kapanış 5 incelemesi 403-A). 079 adımı "tamamlandı" işaretlerken tamire ayrılanı
    // da teslim sayar (tamamlananToplam): Saya 6 sağlam + 2 Kesim'e tamir → Saya tamamlandı. O 2 çift Kesim'de onarılıp Saya'ya döner
    // ama adım kapalı olduğu için eskiden kuyrukta 0 görünüyordu (sessiz kayıp). Yalnız geri dönen tamir payı kuyrukta tutulur ve
    // nedeni açık yazılır; kaydı eksik kalan (işarete güvenilen) pay eskisi gibi 0. İşi Ver tamamlanmış adıma iş vermez (080) —
    // bu 079 akışının önceden var olan açığı; burada yalnız görünür kılınır, 079 / 080 değiştirilmedi.
    let tut = 0;
    Object.keys(kalanBedenler).forEach((beden) => {
      const g = Math.min(kalanBedenler[beden], d.bedenler[beden] ? d.bedenler[beden].geriTamir : 0);
      if (g > 0) { kalanBedenler[beden] = g; tut += g; } else delete kalanBedenler[beden];
    });
    if (kalan - tut > 0) nedenler.push(`${proses}: adım tamamlandı işaretli ama ${kalan - tut} çiftin teslim kaydı yok — işarete güvenildi, kuyrukta 0 (kesin değil)`);
    if (tut > 0) nedenler.push(`${proses}: adım tamamlandı işaretli ama ${tut} çift önceki adıma tamire döndü — onarılınca bu adımda yeniden verilmeli; adım kapalı olduğu için İşi Ver'den verilemez, adımı yeniden açın (kesin değil)`);
    kalan = tut;
  }
  const acikIsler = adim.araProsesMi ? [] : (adim.atamalar || []).filter((a) => !a.tamamlandiMi && !a.tamirMi).map((a) => ({
    id: a.id || null, personelId: a.personelId || null, personelAdi: a.personelAdi || a.personel || "",
    adet: Object.values(a.bedenMiktarlari || {}).reduce((t, m) => t + (Number(m) || 0), 0) || Number(a.miktar) || 0,
  }));
  const acikAdet = acikIsler.reduce((t, a) => t + a.adet, 0);
  // HAZIR: önceki asıl adımların hepsi tamamlandıysa iş tamamen bu proseste. Değilse "kısmen hazır": son önceki asıl adımın
  // teslim aldığı (hurda hariç) adet, bu adımda verilmiş/işlenmiş olanı aştığı kadar (beden başına, kalanla sınırlı).
  const oncekiAsil = adimlar.slice(0, i).filter((x) => !x.adim.araProsesMi);
  const hazir = oncekiAsil.every((x) => x.adim.tamamlandiMi);
  let hazirAdet = 0;
  const son = oncekiAsil[oncekiAsil.length - 1];
  // Önceki asıl adım yoksa (ilk adım) ya da önceki adım kayıtsız teslimle (sonuç/fiş yok, eski veri) tamamlandıysa akış sayılamaz:
  // hazırsa kalanın tamamı hazır kabul edilir (eski kural).
  if (!son || (hazir && son.kayitsizTeslim)) hazirAdet = hazir ? kalan : 0;
  else {
    Object.entries(kalanBedenler).forEach(([beden, k]) => {
      const sb = son.bedenler[beden], bu = d.bedenler[beden];
      if (!sb || !bu) return;
      // Geçen = önceki adımın SAĞLAM teslimi (tamir işlerininki dahil) — 075 `oncekiAdimdanMevcutBedenler` ile aynı; tamire ayrılan
      // çift geçmiş sayılmaz (6 Aralık, inceleme 403-2). Bu adımda tüketilen: işlenen (geri dönen tamir dahil) + açık iş.
      // KAPANIŞ 5 (403-B): eskiden işlenenden geri dönen tamir düşülüyordu → çift hâlâ önceki adımda onarımdayken "hazır" sayılıyordu
      // (fiziksel önünde 0 iken hazır 2). Onarılınca önceki adımın tamir işinin sağlamı `saglam`a eklenir; çift o zaman hazır olur.
      // Önceki adımlar tamamlanmış olsa da (hazır) aynı üst sınır: tamire dönmüş çift onarılmadan hazır değil.
      hazirAdet += Math.max(0, Math.min(k, sb.saglam - bu.islenen - bu.acik));
    });
  }
  const kismi = kalan > 0 && kalan < toplamHedef;
  return { adim, hazir, hazirAdet, kalan, hedef: toplamHedef, kalanBedenler, acikIsler, acikAdet, tamirBekleyen, kismi, nedenler };
}

// Kuyruğa girecek mi: verilmemiş adet var ya da tamir işi bekleyen çift var. (285 Barkod Atölye "Bana planlanan işler" de bunu
// okur — kalan varken kişiye planlı iş görünür kalır.)
function prosesAdimDurumu(o, proses) {
  const d = prosesAdimKalani(o, proses);
  if (!d || (d.kalan <= 0 && d.tamirBekleyen <= 0)) return null;
  return d;
}

// Bu prosesin kuyruğu: [{ o, hazir, plan, ...kalan bilgisi }] — iptal/tamamlanmış üretimler hariç.
function prosesKuyrugu(uretim, proses) {
  return (uretim || [])
    .filter((o) => !o.iptal && !uretimKapaliMi(o))   // «Eksikle kapandı» da kuyruğa girmez
    .map((o) => { const d = prosesAdimDurumu(o, proses); return d ? { ...d, o, plan: ((o.prosesPlani || {})[proses]) || null } : null; })
    .filter(Boolean);
}

// Bugünden itibaren `gun` iş günü sonrası (pazar atlanır). Yarım gün aynı güne düşer: 0.4 gün → bugün.
function isGunuEkle(bugun, gun) {
  const d = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate());
  let kalan = Math.max(0, Math.ceil(gun - 1e-9) - 1);
  while (d.getDay() === 0) d.setDate(d.getDate() + 1);
  while (kalan > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) kalan--; }
  return d;
}

// Planlananlar sırayla, birikimli gün ve bitiş tahminiyle. Kapasitesi bilinmeyen iş süreye katılmaz, `eksik` taşır.
// PERSONEL (v1.708.0 — kullanıcı seçti: "planlanan işe kişi atansın, kişinin günlük saati/kapasitesine göre yük ve bitiş
// günü"): `plan.personelId`. Her kişinin kuyruğu AYRI birikir (aynı anda çalışırlar); atanmamış işler ortak kuyrukta.
// Süre: kişinin Tanımlar › Kapasite'de saatlik adedi ve çalışma saati varsa ondan (adet ÷ saatlik ÷ günlük saat), yoksa
// makine/kalıp kapasitesinden.
function prosesPlanTakvimi(uretim, stok, tanimlar, proses, bugun) {
  const birikimler = {};
  const elemanlar = kapasiteTanimi(tanimlar).elemanlar;
  return prosesKuyrugu(uretim, proses)
    .filter((x) => x.plan)
    .sort((a, b) => (a.plan.sira || 0) - (b.plan.sira || 0))
    .map((x) => {
      const urun = (stok || []).find((p) => p.id === x.o.urunId);
      // Yük KALAN işten (v1.744.193): verilmiş / teslim alınmış çift artık bu prosesin kuyruğunu uzatmaz.
      const bedenAdet = { ...x.kalanBedenler };
      const pid = x.plan.personelId || "";
      const el = pid ? elemanlar.find((e) => e.cariId === pid) : null;
      const elSaat = el ? elemanGunlukSaat(el) : 0;
      const elHiz = el ? sayiYa(el.saatlikAdet) : 0;
      let yuk;
      if (elHiz && elSaat) {
        const saat = (Number(x.kalan) || 0) / elHiz;
        yuk = { saat: Math.round(saat * 100) / 100, gun: Math.round((saat / elSaat) * 100) / 100, eksik: [], kaynak: "personel" };
      } else yuk = { ...isYukuHesapla(tanimlar, urun, proses, bedenAdet), kaynak: "makine" };
      birikimler[pid] = (birikimler[pid] || 0) + yuk.gun;
      const birikim = birikimler[pid];
      return { ...x, yuk, personelId: pid, birikimGun: Math.round(birikim * 100) / 100, bitis: yuk.gun > 0 ? isGunuEkle(bugun || new Date(), birikim) : null };
    });
}

// Saf: seçilenleri kuyruğun SONUNA ekler / plandan çıkarır / bir sıra kaydırır. Yeni üretim dizisi döner.
function prosesPlaniniDegistir(uretim, proses, islem, idler, yon) {
  const plan = (o) => (o.prosesPlani || {})[proses];
  const yaz = (o, p) => { const pp = { ...(o.prosesPlani || {}) }; if (p) pp[proses] = p; else delete pp[proses]; return { ...o, prosesPlani: pp }; };
  if (islem === "ekle") {
    let sira = Math.max(0, ...(uretim || []).map((o) => (plan(o) ? plan(o).sira || 0 : 0)));
    const tarih = new Date().toISOString();
    return uretim.map((o) => (idler.includes(o.id) && !plan(o) ? yaz(o, { sira: ++sira, tarih }) : o));
  }
  if (islem === "personel") return uretim.map((o) => (idler.includes(o.id) && plan(o) ? yaz(o, { ...plan(o), personelId: yon || null }) : o));
  if (islem === "cikar") return uretim.map((o) => (idler.includes(o.id) ? yaz(o, null) : o));
  if (islem === "kaydir") {
    const sirali = prosesKuyrugu(uretim, proses).filter((x) => x.plan).sort((a, b) => a.plan.sira - b.plan.sira);
    const i = sirali.findIndex((x) => x.o.id === idler[0]);
    const j = i + (yon < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= sirali.length) return uretim;
    const a = sirali[i], b = sirali[j];
    return uretim.map((o) => (o.id === a.o.id ? yaz(o, { ...a.plan, sira: b.plan.sira }) : o.id === b.o.id ? yaz(o, { ...b.plan, sira: a.plan.sira }) : o));
  }
  return uretim;
}

function ProsesPlanlamaSekmesi({ uretim, stok, tanimlar, cariler, onUretimKaydet, onGoToUretim }) {
  const prosesler = (tanimlar.prosesler || []).slice().sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999)).map((p) => p.ad);
  const [proses, setProses] = useState(() => { try { const k = localStorage.getItem("proses-planlama-sekme"); if (k) return k; } catch (e) { /* yoksay */ } return null; });
  const aktif = prosesler.includes(proses) ? proses : prosesler[0];
  const [secili, setSecili] = useState([]);
  const sec = (p) => { setProses(p); setSecili([]); try { localStorage.setItem("proses-planlama-sekme", p); } catch (e) { /* yoksay */ } };
  if (!aktif) return <div style={{ color: "var(--erp-text-3)", fontSize: 13 }}>Tanımlar › Üretim'de proses yok.</div>;
  const kuyruk = prosesKuyrugu(uretim, aktif);
  const bekleyen = kuyruk.filter((x) => !x.plan).sort((a, b) => (b.hazir - a.hazir));
  const takvim = prosesPlanTakvimi(uretim, stok, tanimlar, aktif, new Date());
  // Toplam süre: kuyruklar paralel, en uzun kuyruk belirler.
  const kuyrukGunleri = {};
  takvim.forEach((x) => { kuyrukGunleri[x.personelId] = x.birikimGun; });
  const toplamGun = Math.max(0, ...Object.values(kuyrukGunleri));
  // Seçilebilir personel: Tanımlar › Kapasite'de bu prosese işaretlenenler; hiç yoksa tüm Personel tipi cariler.
  const tumPersonel = (cariler || []).filter((c) => c.tip === "Personel" && !c.pasif);
  const prosesElemanlari = kapasiteTanimi(tanimlar).elemanlar.filter((e) => (e.prosesler || []).includes(aktif)).map((e) => e.cariId);
  const personelSecenek = prosesElemanlari.length ? tumPersonel.filter((c) => prosesElemanlari.includes(c.id)) : tumPersonel;
  const personelAdi = (id) => ((cariler || []).find((c) => c.id === id) || {}).unvan || "Atanmamış";
  const degistir = (islem, idler, yon) => onUretimKaydet(prosesPlaniniDegistir(uretim, aktif, islem, idler, yon));
  const urunAdi = (o) => o.model || ((stok || []).find((p) => p.id === o.urunId) || {}).ad || "";
  const cerceve = { border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-lg)", background: "var(--erp-panel)", maxHeight: "42vh", overflowY: "auto" };
  const baslik = { position: "sticky", top: 0, zIndex: 1, background: "var(--erp-panel)", padding: "10px 12px", borderBottom: "1px solid var(--erp-line-soft)",
    display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontWeight: 700, fontSize: 14 };
  const satir = { display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderBottom: "1px solid var(--erp-line-soft)", fontSize: 13, flexWrap: "wrap" };
  // Beden metni KALAN işten (verilmemiş); emrin tamamı başlıkta "/ toplam" olarak durur.
  const bedenMetni = (x) => Object.entries(x.kalanBedenler || {}).map(([b, m]) => `${b}:${m}`).join(" ");
  const yukMetni = (x) => {
    const urun = (stok || []).find((p) => p.id === x.o.urunId);
    const y = isYukuHesapla(tanimlar, urun, aktif, x.kalanBedenler || {});
    return y.eksik.length ? <span style={{ color: "var(--erp-danger, #B23B3B)" }} title={y.eksik.join(", ")}>kapasite ?</span> : <span>{y.saat} saat · {y.gun} gün</span>;
  };
  // Kalan / açık iş / tamir / kesin değil — bekleyen ve planlanan satırda ortak.
  const kalanBilgisi = (x) => (
    <>
      <span style={{ fontWeight: 700 }} data-proses-kalan={x.kalan}>{x.kalan} çift</span>
      {x.kismi && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }} data-proses-kismi>/ {x.hedef} · kısmi</span>}
      {x.acikAdet > 0 && (
        <span data-proses-acik-is={x.acikAdet} title={x.acikIsler.map((a) => `${a.personelAdi || "?"}: ${a.adet}`).join(", ")}
          style={{ fontSize: 11, padding: "1px 6px", borderRadius: "var(--erp-r-pill)", background: "var(--erp-line-soft)" }}>
          açık iş {x.acikAdet}{x.acikIsler.length > 1 ? ` (${x.acikIsler.length} iş)` : ""}
        </span>
      )}
      {x.tamirBekleyen > 0 && <span data-proses-tamir-bekliyor={x.tamirBekleyen} style={{ fontSize: 11, color: "var(--erp-warn)" }}>tamir bekliyor {x.tamirBekleyen}</span>}
      {!x.hazir && x.hazirAdet > 0 && <span data-proses-kismen-hazir={x.hazirAdet} style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{x.hazirAdet} çift hazır</span>}
      {x.nedenler.length > 0 && <span data-proses-kesin-degil title={x.nedenler.join(" · ")} style={{ fontSize: 11, color: "var(--erp-warn)" }}>kesin değil</span>}
    </>
  );
  const tarihMetni = (d) => (d ? d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", weekday: "short" }) : "—");
  return (
    <div data-proses-planlama style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {prosesler.map((p) => {
          const n = prosesKuyrugu(uretim, p).length;
          const on = p === aktif;
          return (
            <button key={p} type="button" data-proses-sekme={p} onClick={() => sec(p)}
              style={{ padding: "6px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${on ? "#B8860B" : "var(--erp-border)"}`, background: on ? "#B8860B1A" : "#fff", color: on ? "#B8860B" : "var(--erp-text)" }}>
              {p}{n ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>

      <div style={cerceve} data-proses-bekleyen>
        <div style={baslik}>
          Bekleyen <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>{bekleyen.length} iş</span>
          <label style={{ fontWeight: 400, fontSize: 12, display: "flex", gap: 4, alignItems: "center" }}>
            <input type="checkbox" checked={bekleyen.length > 0 && bekleyen.every((x) => secili.includes(x.o.id))}
              onChange={(e) => setSecili(e.target.checked ? bekleyen.map((x) => x.o.id) : [])} /> tümü
          </label>
          <button type="button" className="btn-primary" data-proses-planla disabled={!secili.length} style={{ marginLeft: "auto" }}
            onClick={() => { degistir("ekle", secili); setSecili([]); }}>
            Seçilenleri planla{secili.length ? ` (${secili.length})` : ""}
          </button>
        </div>
        {bekleyen.length === 0 && <div style={{ padding: 16, color: "var(--erp-text-3)", fontSize: 13 }}>Bu proseste bekleyen iş yok.</div>}
        {bekleyen.map((x) => { const { o, hazir } = x; return (
          <label key={o.id} data-bekleyen-is={o.siparisNo} style={{ ...satir, opacity: hazir ? 1 : 0.6, cursor: "pointer" }}>
            <input type="checkbox" checked={secili.includes(o.id)} onChange={() => setSecili(secili.includes(o.id) ? secili.filter((y) => y !== o.id) : [...secili, o.id])} />
            <b className="mono">{o.siparisNo}</b>
            <span>{urunAdi(o)} · {o.renk}</span>
            <span className="mono" style={{ color: "var(--erp-text-2)" }}>{bedenMetni(x)}</span>
            {kalanBilgisi(x)}
            {!hazir && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>önceki proseste</span>}
            <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--erp-text-2)" }}>{yukMetni(x)}</span>
          </label>
        ); })}
      </div>

      <div style={cerceve} data-proses-planlanan>
        <div style={baslik}>
          Planlanan <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>{takvim.length} iş · toplam <b data-proses-toplam-gun>{toplamGun}</b> gün</span>
          {Object.keys(kuyrukGunleri).length > 1 && Object.entries(kuyrukGunleri).map(([pid, g]) => (
            <span key={pid || "yok"} data-personel-kuyruk={personelAdi(pid)} style={{ fontWeight: 400, fontSize: 12, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "var(--erp-line-soft)" }}>
              {personelAdi(pid)}: {g} gün
            </span>
          ))}
        </div>
        {takvim.length === 0 && <div style={{ padding: 16, color: "var(--erp-text-3)", fontSize: 13 }}>Planlanan iş yok — yukarıdan seçip planlayın.</div>}
        {takvim.map((x, i) => { const { o, hazir, yuk, birikimGun, bitis, personelId } = x; return (
          <div key={o.id} data-planlanan-is={o.siparisNo} style={satir}>
            <span style={{ width: 22, color: "var(--erp-text-3)" }}>{i + 1}.</span>
            <b className="mono">{o.siparisNo}</b>
            <span>{urunAdi(o)} · {o.renk}</span>
            {kalanBilgisi(x)}
            {!hazir && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>önceki proseste</span>}
            <select data-plan-personel value={personelId || ""} onChange={(e) => degistir("personel", [o.id], e.target.value)}
              style={{ ...inputStyle, width: 160, padding: "3px 6px", fontSize: 12 }}>
              <option value="">Cari seçilmedi</option>
              {personelSecenek.map((c) => <option key={c.id} value={c.id}>{c.unvan}</option>)}
            </select>
            <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--erp-text-2)" }} title={yuk.kaynak === "personel" ? "Kişinin saatlik adedi ve çalışma saatinden" : "Makine/kalıp kapasitesinden"}>
              {yuk.eksik.length ? <span style={{ color: "var(--erp-danger, #B23B3B)" }} title={yuk.eksik.join(", ")}>kapasite ?</span>
                : <>{yuk.gun} gün · bitiş <b>{tarihMetni(bitis)}</b> <span style={{ color: "var(--erp-text-3)" }}>({birikimGun})</span></>}
            </span>
            <button type="button" className="btn-ghost" title="Yukarı" disabled={i === 0} onClick={() => degistir("kaydir", [o.id], -1)}><ChevronUp size={14} /></button>
            <button type="button" className="btn-ghost" title="Aşağı" disabled={i === takvim.length - 1} onClick={() => degistir("kaydir", [o.id], 1)}><ChevronDown size={14} /></button>
            <button type="button" className="btn-ghost" data-plan-cikar title="Plandan çıkar" onClick={() => degistir("cikar", [o.id])}><X size={14} /></button>
            {onGoToUretim && <button type="button" className="btn-ghost" onClick={() => onGoToUretim(o.id)} title="Üretim kartını aç">Kart</button>}
          </div>
        ); })}
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
        Süre ve bitiş KALAN (henüz verilmemiş) işten hesaplanır; verilmiş iş "açık iş" olarak ayrı görünür, tamire dönen çift
        tamir işi açılana dek "tamir bekliyor" sayılır. Süre, ürün kartı › Kapasite'de bu prosese bağlı makine ve kalıptan hesaplanır (pazar çalışılmaz sayılır). "kapasite ?"
        çıkan işin ürününe makine/kalıp bağlanmamış ya da o beden kalıpta tanımlı değil. Plan yalnız sıradır; iş, üretim kartından verilir.
      </div>
    </div>
  );
}
