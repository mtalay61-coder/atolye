// ================= KALIP SARFİYATI (12 Aralık, v1.744.487) =================
//
// Kullanıcı: "Şu anda sarfiyat fazla veriyor. Daha tutarlı sarfiyat lazım; bunu ERP uygulamamızın içine gömeceğiz ve parçalar ile
// stokları eşleştireceğiz, beden sarfiyatları renkler dahil." Kararlar (12 Aralık, kullanıcı seçti):
//   · GİRİŞ: önce Deri Studio proje dosyası (JSON — parçaların çizgisi ve alanı orada); DXF'i doğrudan okumak sonraki adım.
//   · FİRE: MALZEME BAŞINA VERİM. Net alan (parçaların gerçek alanı × çiftteki adet) verime bölünür. Verim hammadde kartında
//     (`kesimVerimi`, %) — aynı deri her modelde aynı verimle kesilir; plan–gerçek tüketimiyle zamanla ayarlanacak.
//     Deri Studio'nun fazla vermesinin olası nedeni: genel %20 fire + yerleşim boşluğu + son plakanın artığı ÜST ÜSTE ekleniyor.
//     Burada tek kayıp oranı var, nereden geldiği görünür.
//   · BEDEN: kalıpta tek beden (ana beden) çizili; öteki bedenler büyüme oranıyla. Büyüme boy ve ende aynı oranda sayılır →
//     alan çarpanı (1 + g)^(2·Δ), Δ = beden − ana beden (37 → 39: Δ = 2). Sayı olmayan beden adına öneri verilmez.
//   · REÇETE: sonuç ÖNERİ; "Reçeteye uygula" ile miktarlar beden beden yazılır. Satırın rengi / hammadde rengi / ölçüsü
//     DEĞİŞMEZ — renk bağı reçetede zaten kurulu, burada yalnız miktar.
//
// RENK POZİSYONU: Deri Studio'daki "DERİ · RENK 2" grubu reçetede aynı kartın "2. Renk" satırlarıdır. Parça bir karta ve bir
// pozisyona bağlanır (0 = kartın bütün satırları). Tek renkli model renginde (2. bileşeni yok) 2. pozisyonun parçaları aynı
// deriden kesilir → o rengin 1. pozisyon satırına eklenir (055 `recetePozisyonRengeUygulanirMi` ile aynı kural).
//
// KAYIT: mamulde `kalipSarfiyat` = { kaynak, aktarim, anaBeden, buyume, parcalar: [{ id, ad, blok, malzeme, alan (mm²), adet,
// kart, poz }] }; hammaddede `kesimVerimi` (%) ve `topEni` (cm; birimi metre olan top malzemede alan → metre). İkisi de şema dışı
// alan → `ek` (035). Çizgiler SAKLANMAZ (yüz binlerce sayı): hesap yalnız alanla yapılır.

const KALIP_VARSAYILAN_VERIM = { deri: 80, diger: 90 };

// "2,5" / "2.5" / 2.5 → 2.5; boş ya da sayı değilse null.
function kalipSayi(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function kalipYuvarla(n, hane = 4) {
  const k = Math.pow(10, hane);
  return Math.round(n * k) / k;
}
// Ad karşılaştırması için: küçük harf, Türkçe harfler sadeleşir, harf / rakam dışı atılır. "m²" → "m2" (yoksa metreyle karışır).
function kalipMetin(s) {
  return String(s || "").replace(/²/g, "2").toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

// Kapalı çizginin alanı (shoelace). Yay (bulge) taşıyan çizgide kullanılmaz — orada dosyanın kendi alanı geçerli.
function kalipCokgenAlani(noktalar) {
  let a = 0;
  for (let i = 0; i < noktalar.length; i++) {
    const p = noktalar[i];
    const q = noktalar[(i + 1) % noktalar.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

// DERİ STUDIO PROJESİNİ OKU. Yalnız KESİM SINIRI parçalar (enabled) alınır: içteki dikiş / işaret çizgileri malzeme harcamaz.
// Adet: Deri Studio adetleri 1 ile başlatıyor ("çiftteki gerçek adedi girin" uyarısı); 1 gelen parça sağ + sol = 2 sayılır ve
// `adetTahmini` ile işaretlenir — kullanıcı tabloda düzeltir.
function kalipProjesiOku(metin) {
  let d;
  try { d = JSON.parse(metin); } catch (e) { return { hata: "Dosya okunamadı — JSON değil" }; }
  if (!d || !Array.isArray(d.parts)) return { hata: "Deri Studio proje dosyası değil (parça listesi yok)" };
  const ayar = d.settings || {};
  const olcek = kalipSayi(ayar.mm) || 1;   // çizim birimi → mm
  const parcalar = [];
  let icCizgi = 0;
  d.parts.forEach((p, i) => {
    if (!p || p.enabled === false) { icCizgi++; return; }
    const v = Array.isArray(p.vertices) ? p.vertices.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)) : [];
    const yayli = v.some((q) => Number(q.b) !== 0 && q.b !== undefined);
    const alanCizim = v.length >= 3 && !yayli ? kalipCokgenAlani(v) : (kalipSayi(p.area) || 0);
    const adetHam = kalipSayi(p.qty);
    parcalar.push({
      id: String(p.id || `p${i}`), ad: String(p.name || p.id || `Parça ${i + 1}`), blok: String(p.block || ""),
      malzeme: String(p.material || ""), alan: kalipYuvarla(alanCizim * olcek * olcek, 2),
      adet: adetHam && adetHam > 1 ? adetHam : 2, adetTahmini: !(adetHam && adetHam > 1), kart: "", poz: 0,
    });
  });
  if (parcalar.length === 0) return { hata: "Dosyada kesim parçası yok" };
  // Aynı uyarı satırları (ör. beş kez "Açık kontur ölçüme alınmadı: 99") tek satıra sayıyla iner.
  const say = new Map();
  (Array.isArray(d.warnings) ? d.warnings : []).forEach((w) => { const s = String(w); say.set(s, (say.get(s) || 0) + 1); });
  return {
    kaynak: String(d.source || ""), anaBeden: kalipSayi(ayar.baseSize), buyume: kalipSayi(ayar.growth) ?? 2.5,
    parcalar, icCizgi, uyarilar: [...say].map(([s, n]) => (n > 1 ? `${s} (${n} kez)` : s)),
  };
}

// Satırın renk pozisyonu: "2. Renk" → 2; pozisyonsuz satır ana renktir (1).
function kalipSatirPozisyonu(r) {
  const m = /^(\d+)\. Renk$/.exec(String((r && r.aciklama) || ""));
  return m ? parseInt(m[1], 10) : 1;
}
// q. pozisyonun parçaları bu model renginde hangi pozisyona düşer: bileşeni yoksa (tek renkli model) 1'e.
function kalipEtkinPozisyon(q, mamulRenk) {
  if (!q || q <= 1) return 1;
  return recetePozisyonRengeUygulanirMi(`${q}. Renk`, mamulRenk) ? q : 1;
}

// Eşlenebilecek reçete kartları (145 `receteGrupla` ile aynı kart) ve her kartın pozisyonları.
function kalipHedefleri(recete) {
  return receteGrupla((recete || []).filter((r) => r && r.hammaddeUrunId)).map((g) => {
    const poz = new Set();
    g.satirlar.forEach((r) => { if (/^\d+\. Renk$/.test(String(r.aciklama || ""))) poz.add(kalipSatirPozisyonu(r)); });
    return { kart: g.key, hammaddeUrunId: g.hammaddeUrunId, hammaddeAd: g.hammaddeAd, proses: (g.satirlar[0] || {}).proses || "",
      pozisyonlar: [...poz].sort((a, b) => a - b) };
  });
}

// OTOMATİK EŞLEME — yalnız ÖNERİ, kullanıcı tabloda düzeltir. Malzemenin kök adı ("DERİ · RENK 2" → "deri") hammadde adında
// geçmeli; bloktaki sayılar ("SUNGER-4MM" → 4) hammadde adında da varsa artı, hammadde başka bir sayı taşıyorsa eksi puan
// (4 MM ile 8 MM süngeri ayırmak için). En yüksek puan tek kartsa atanır; eşitlik ya da eşleşme yoksa boş bırakılır.
function kalipOtomatikEsle(parcalar, hedefler) {
  return (parcalar || []).map((p) => {
    if (p.kart) return p;
    const renkPoz = /renk\s*(\d+)/i.exec(p.malzeme || "");
    const kok = kalipMetin(String(p.malzeme || "").replace(/[·.]?\s*renk\s*\d+/i, ""));
    const sayilar = (String(p.blok || "").match(/\d+/g) || []);
    let enIyi = null; let ikinci = -Infinity;
    hedefler.forEach((h) => {
      const ad = kalipMetin(h.hammaddeAd);
      if (!kok || !ad.includes(kok)) return;
      let puan = 2;
      const hSayilar = String(h.hammaddeAd || "").match(/\d+/g) || [];
      if (sayilar.length && hSayilar.length) puan += sayilar.some((s) => hSayilar.includes(s)) ? 1 : -1;
      if (!enIyi || puan > enIyi.puan) { ikinci = enIyi ? enIyi.puan : ikinci; enIyi = { h, puan }; } else ikinci = Math.max(ikinci, puan);
    });
    if (!enIyi || enIyi.puan < 2 || enIyi.puan === ikinci) return p;
    const q = renkPoz ? parseInt(renkPoz[1], 10) : 1;
    const poz = enIyi.h.pozisyonlar.length ? (enIyi.h.pozisyonlar.includes(q) ? q : 0) : 0;
    return { ...p, kart: enIyi.h.kart, poz };
  });
}

// Mamul bedeninin alan çarpanı. "Tüm Bedenler" satırı ana bedenle hesaplanır (ekranda not düşülür).
function kalipBedenCarpani(beden, anaBeden, buyume) {
  if (beden === "Tüm Bedenler") return 1;
  const s = String(beden || "").trim();
  if (!/^\d+([.,]5)?$/.test(s)) return null;
  const a = kalipSayi(anaBeden);
  if (a === null) return null;
  const g = kalipSayi(buyume) || 0;
  return Math.pow(1 + g / 100, 2 * (kalipSayi(s) - a));
}

// Hammadde biriminin alanla bağı. Tanınmayan birim (adet, kg…) için öneri verilmez.
function kalipBirimBilgisi(birim) {
  const b = kalipMetin(birim);
  if (["desi", "dm2", "desimetrekare", "dsi"].includes(b)) return { tur: "alan", mm2: 1e4, ad: "desi" };
  if (["m2", "metrekare", "mkare"].includes(b)) return { tur: "alan", mm2: 1e6, ad: "m²" };
  if (["cm2", "santimetrekare"].includes(b)) return { tur: "alan", mm2: 100, ad: "cm²" };
  if (["ayak", "ayakkare", "sqft", "ft2", "feet", "fit"].includes(b)) return { tur: "alan", mm2: 92903.04, ad: "ayak²" };
  if (["metre", "m", "mt", "mtul", "metretul"].includes(b)) return { tur: "uzunluk", ad: "metre" };
  return null;
}

function kalipVerimi(hm) {
  const v = kalipSayi(hm && hm.kesimVerimi);
  if (v && v > 0 && v <= 100) return { verim: v, varsayilan: false };
  const deri = kalipMetin(`${(hm && hm.ad) || ""} ${(hm && hm.malzemeTipi) || ""}`).includes("deri");
  return { verim: deri ? KALIP_VARSAYILAN_VERIM.deri : KALIP_VARSAYILAN_VERIM.diger, varsayilan: true };
}

// HESAP. Her reçete satırı için öneri: { id, kart, poz, mamulRenk, mamulBeden, mevcut, oneri, net (mm², bedene göre), neden }.
// `oneri: null` → bu satıra dokunulmaz (kartına parça bağlı değil / beden sayı değil / birim alanla bağlanamıyor / top eni yok).
function kalipSarfiyatHesapla(urun, kalip, tumUrunler) {
  const parcalar = ((kalip && kalip.parcalar) || []).filter((p) => p.kart);
  const kartlar = new Set(parcalar.map((p) => p.kart));
  const satirlar = [];
  (urun.recete || []).forEach((r) => {
    if (!r || !r.hammaddeUrunId || r.kullanilmaz) return;
    const kart = receteGrupAnahtari(r);
    if (!kartlar.has(kart)) return;
    const rp = kalipSatirPozisyonu(r);
    const net = parcalar.filter((p) => p.kart === kart && (!p.poz || kalipEtkinPozisyon(p.poz, r.mamulRenk) === rp))
      .reduce((t, p) => t + (kalipSayi(p.alan) || 0) * (kalipSayi(p.adet) || 0), 0);
    const hm = (tumUrunler || []).find((u) => u.id === r.hammaddeUrunId);
    const birim = kalipBirimBilgisi(r.birim || (hm && hm.birim));
    const carpan = kalipBedenCarpani(r.mamulBeden, kalip.anaBeden, kalip.buyume);
    const { verim } = kalipVerimi(hm);
    const sat = { id: r.id, kart, poz: rp, mamulRenk: r.mamulRenk, mamulBeden: r.mamulBeden, renk: r.renk, mevcut: Number(r.miktar) || 0, oneri: null, net: 0, neden: "" };
    if (net <= 0) sat.neden = "bu pozisyona parça bağlı değil";
    else if (carpan === null) sat.neden = "beden sayı değil ya da ana beden yok";
    else if (!birim) sat.neden = `birim "${r.birim || (hm && hm.birim) || "—"}" alanla hesaplanamaz`;
    else {
      sat.net = net * carpan;
      const brut = sat.net / (verim / 100);
      if (birim.tur === "alan") sat.oneri = kalipYuvarla(brut / birim.mm2);
      else {
        const en = kalipSayi(hm && hm.topEni);
        if (en && en > 0) sat.oneri = kalipYuvarla(brut / (en * 10) / 1000);
        else sat.neden = "top eni girilmedi";
      }
    }
    satirlar.push(sat);
  });
  return { satirlar, eslenmeyen: ((kalip && kalip.parcalar) || []).filter((p) => !p.kart).length };
}

// Öneriyi reçeteye yaz: yalnız miktar, yalnız önerisi olan ve değişen satır; sıra ve kimlik aynen kalır.
function kalipReceteUygula(recete, hesap) {
  const oneri = new Map(hesap.satirlar.filter((s) => s.oneri !== null && s.oneri !== s.mevcut).map((s) => [s.id, s.oneri]));
  return { recete: (recete || []).map((r) => (r && oneri.has(r.id) ? { ...r, miktar: oneri.get(r.id) } : r)), degisen: oneri.size };
}

// ---------------------------------------------------------------------------------------------------------------------------
// EKRAN — ürün kartı › "Kalıp / Sarfiyat" sekmesi (160).
function KalipSarfiyatPaneli({ product, tumUrunler, onUrunGuncelle, showToast }) {
  const [taslak, setTaslak] = useState(product.kalipSarfiyat || null);
  const [degisti, setDegisti] = useState(false);
  const [renkRenk, setRenkRenk] = useState(false);
  const [uyarilar, setUyarilar] = useState([]);
  // Başka cihazdan / kayıttan gelen değişiklik, ekranda kaydedilmemiş düzenleme yoksa ekrana yansır.
  useEffect(() => { if (!degisti) setTaslak(product.kalipSarfiyat || null); }, [product.kalipSarfiyat]); // eslint-disable-line
  const hedefler = useMemo(() => kalipHedefleri(product.recete), [product.recete]);
  const hesap = useMemo(() => (taslak ? kalipSarfiyatHesapla(product, taslak, tumUrunler) : null), [product, taslak, tumUrunler]);
  const toast = (m) => { if (showToast) showToast(m); };
  const degistir = (yeni) => { setTaslak(yeni); setDegisti(true); };
  const parcaDegistir = (id, alanlar) => degistir({ ...taslak, parcalar: taslak.parcalar.map((p) => (p.id === id ? { ...p, ...alanlar } : p)) });

  const dosyaSec = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const okuyucu = new FileReader();
    okuyucu.onload = () => {
      const s = kalipProjesiOku(String(okuyucu.result || ""));
      if (s.hata) { toast(s.hata); return; }
      // Aynı parça kimliği önceki aktarımda eşlenmişse eşlemesi ve adedi korunur (kalıp güncellenip yeniden yüklenince
      // kullanıcının emeği gitmesin).
      const onceki = new Map(((taslak && taslak.parcalar) || []).map((p) => [p.id, p]));
      const parcalar = kalipOtomatikEsle(s.parcalar.map((p) => {
        const o = onceki.get(p.id);
        return o && o.ad === p.ad ? { ...p, kart: hedefler.some((h) => h.kart === o.kart) ? o.kart : "", poz: o.poz || 0, adet: o.adet, adetTahmini: false } : p;
      }), hedefler);
      setUyarilar(s.uyarilar);
      degistir({
        kaynak: s.kaynak, aktarim: new Date().toISOString(),
        anaBeden: (taslak && taslak.anaBeden) ?? s.anaBeden, buyume: (taslak && taslak.buyume) ?? s.buyume, parcalar,
      });
      toast(`${parcalar.length} kesim parçası okundu (${s.icCizgi} iç çizgi atlandı)`);
    };
    okuyucu.readAsText(f);
  };

  const kaydet = (receteyeDe) => {
    if (!taslak) return;
    if (receteyeDe) {
      const u = kalipReceteUygula(product.recete, hesap);
      if (u.degisen === 0) { toast("Reçetede değişecek miktar yok"); return; }
      if (typeof window !== "undefined" && window.confirm
        && !window.confirm(`${u.degisen} reçete satırının miktarı kalıp sarfiyatıyla değiştirilecek. Onaylıyor musunuz?`)) return;
      onUrunGuncelle(product.id, { kalipSarfiyat: taslak, recete: u.recete });
    } else onUrunGuncelle(product.id, { kalipSarfiyat: taslak });
    setDegisti(false);
  };

  const hammaddeAyari = (hmId, alanlar) => onUrunGuncelle(hmId, alanlar);

  const bedenler = bedenSirala(Array.from(new Set((product.variants || []).map((v) => v.beden).filter(Boolean))));
  const kucuk = { fontSize: 11, color: "var(--erp-text-3)" };
  const hucre = { padding: "4px 6px", borderBottom: "1px solid var(--erp-line-soft)", fontSize: 12, whiteSpace: "nowrap" };
  const bas = { ...hucre, fontWeight: 700, background: "var(--erp-panel)", textAlign: "left" };
  const giris = { width: 64, fontSize: 12, padding: "2px 4px" };

  // Sonuç matrisi satırları: kart + pozisyon (renk renk açıkken + model rengi); hücrede o bedenin satırları.
  const matris = [];
  if (hesap) {
    const idx = new Map();
    hesap.satirlar.forEach((s) => {
      const k = `${s.kart}|${s.poz}${renkRenk ? `|${s.mamulRenk}` : ""}`;
      if (!idx.has(k)) {
        const h = hedefler.find((x) => x.kart === s.kart) || {};
        idx.set(k, matris.length);
        matris.push({ k, etiket: `${h.hammaddeAd || "?"}${h.pozisyonlar && h.pozisyonlar.length ? ` · ${s.poz}. Renk` : ""}${h.proses ? ` · ${h.proses}` : ""}`,
          renk: renkRenk ? s.mamulRenk : "", hmRenk: renkRenk ? s.renk : "", hmId: h.hammaddeUrunId, hucreler: {} });
      }
      const m = matris[idx.get(k)];
      (m.hucreler[s.mamulBeden] = m.hucreler[s.mamulBeden] || []).push(s);
    });
  }
  const aralik = (liste, alan) => {
    const d = liste.map((s) => s[alan]).filter((x) => x !== null && x !== undefined);
    if (!d.length) return null;
    const a = Math.min(...d); const b = Math.max(...d);
    return a === b ? sayiGoster(a) : `${sayiGoster(a)}–${sayiGoster(b)}`;
  };
  const sayiGoster = (n) => (Math.round(n * 10000) / 10000).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
  const kullanilanHammaddeler = [...new Set(((taslak && taslak.parcalar) || []).filter((p) => p.kart)
    .map((p) => (hedefler.find((h) => h.kart === p.kart) || {}).hammaddeUrunId).filter(Boolean))]
    .map((id) => (tumUrunler || []).find((u) => u.id === id)).filter(Boolean);
  const degisecek = hesap ? hesap.satirlar.filter((s) => s.oneri !== null && s.oneri !== s.mevcut).length : 0;
  const tumBedenSatiri = hesap && hesap.satirlar.some((s) => s.mamulBeden === "Tüm Bedenler" && s.oneri !== null);

  return (
    <div data-kalip-sarfiyat="1" style={{ display: "grid", gap: 14 }}>
      <div style={{ fontSize: 12, color: "var(--erp-text-2)", lineHeight: 1.5 }}>
        Kalıp parçalarının gerçek alanından sarfiyat: parçalar reçete kartlarına bağlanır, net alan çiftteki adetle çarpılır,
        malzemenin kesim verimine bölünür ve hammaddenin birimine çevrilir. Bedenler büyüme oranıyla, renkler reçetedeki renk
        eşleşmesiyle gelir. Sonuç öneridir; "Reçeteye uygula" deyince miktarlar yazılır.
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <label className="btn-ghost" style={{ cursor: "pointer" }}>
          Deri Studio projesi yükle (.json)
          <input type="file" accept=".json,application/json" data-kalip-dosya="1" onChange={dosyaSec} style={{ display: "none" }} />
        </label>
        {taslak && <span style={kucuk}>Kaynak: <b>{taslak.kaynak || "—"}</b>{taslak.aktarim ? ` · ${new Date(taslak.aktarim).toLocaleDateString("tr-TR")}` : ""}</span>}
        {degisti && <span style={{ ...kucuk, color: "var(--erp-orange)" }}>Kaydedilmemiş değişiklik var</span>}
      </div>
      {uyarilar.length > 0 && (
        <div style={{ ...kucuk, background: "var(--erp-panel)", padding: 8, borderRadius: "var(--erp-r-md)" }}>
          <b>Dosyanın uyarıları:</b>
          <ul style={{ margin: "4px 0 0 16px", padding: 0 }}>{uyarilar.map((u, i) => <li key={i}>{u}</li>)}</ul>
        </div>
      )}

      {!taslak && <div style={kucuk}>Bu modele henüz kalıp yüklenmedi.</div>}

      {taslak && (<>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
          <label>Ana beden{" "}
            <input data-kalip-ana-beden="1" value={taslak.anaBeden ?? ""} style={giris}
              onChange={(e) => degistir({ ...taslak, anaBeden: e.target.value })} />
          </label>
          <label>Büyüme (boy ve en, % / beden){" "}
            <input data-kalip-buyume="1" value={taslak.buyume ?? ""} style={giris}
              onChange={(e) => degistir({ ...taslak, buyume: e.target.value })} />
          </label>
          <span style={kucuk}>alan ≈ %{sayiGoster((Math.pow(1 + (kalipSayi(taslak.buyume) || 0) / 100, 2) - 1) * 100)} / beden</span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Parçalar → reçete kartları</div>
          <table data-kalip-parcalar="1" style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr>
              <th style={bas}>Parça</th><th style={bas}>Malzeme (kalıp)</th><th style={{ ...bas, textAlign: "right" }}>Alan cm²</th>
              <th style={bas}>Çiftte adet</th><th style={bas}>Reçete kartı</th><th style={bas}>Pozisyon</th>
            </tr></thead>
            <tbody>
              {taslak.parcalar.map((p) => {
                const h = hedefler.find((x) => x.kart === p.kart);
                return (
                  <tr key={p.id} data-kalip-parca={p.id}>
                    <td style={hucre}>{p.ad}</td>
                    <td style={hucre}>{p.malzeme}</td>
                    <td style={{ ...hucre, textAlign: "right" }}>{sayiGoster((kalipSayi(p.alan) || 0) / 100)}</td>
                    <td style={hucre}>
                      <input value={p.adet} style={{ ...giris, width: 44, borderColor: p.adetTahmini ? "var(--erp-orange)" : undefined }}
                        title={p.adetTahmini ? "Dosyada 1 yazıyordu; sağ + sol = 2 varsayıldı — kontrol edin" : ""}
                        data-kalip-adet={p.id} onChange={(e) => parcaDegistir(p.id, { adet: e.target.value, adetTahmini: false })} />
                    </td>
                    <td style={hucre}>
                      <select value={p.kart || ""} data-kalip-kart={p.id}
                        onChange={(e) => { const y = hedefler.find((x) => x.kart === e.target.value); parcaDegistir(p.id, { kart: e.target.value, poz: y && y.pozisyonlar.length ? 1 : 0 }); }}
                        style={{ fontSize: 12, maxWidth: 260, borderColor: p.kart ? undefined : "var(--erp-orange)" }}>
                        <option value="">— eşlenmedi (sayılmaz) —</option>
                        {p.kart && !h && <option value={p.kart}>(reçetede yok)</option>}
                        {hedefler.map((x) => <option key={x.kart} value={x.kart}>{x.hammaddeAd}{x.proses ? ` · ${x.proses}` : ""}</option>)}
                      </select>
                    </td>
                    <td style={hucre}>
                      {h && h.pozisyonlar.length > 0 ? (
                        <select value={p.poz || 0} data-kalip-poz={p.id} style={{ fontSize: 12 }}
                          onChange={(e) => parcaDegistir(p.id, { poz: parseInt(e.target.value, 10) || 0 })}>
                          <option value={0}>Tüm satırlar</option>
                          {h.pozisyonlar.map((n) => <option key={n} value={n}>{n}. Renk</option>)}
                        </select>
                      ) : <span style={kucuk}>—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {hesap && hesap.eslenmeyen > 0 && <div style={{ ...kucuk, color: "var(--erp-orange)", marginTop: 4 }}>{hesap.eslenmeyen} parça bir reçete kartına bağlı değil — sarfiyata girmiyor.</div>}
          <div style={{ ...kucuk, marginTop: 4 }}>Tek renkli model renginde 2. renk parçaları aynı deriden kesilir ve 1. renk satırına eklenir.</div>
        </div>

        {kullanilanHammaddeler.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Malzeme verimi <span style={kucuk}>(hammadde kartına kaydedilir — her modelde aynı)</span></div>
            <table data-kalip-verim="1" style={{ borderCollapse: "collapse" }}>
              <thead><tr><th style={bas}>Hammadde</th><th style={bas}>Birim</th><th style={bas}>Kesim verimi %</th><th style={bas}>Top eni (cm)</th></tr></thead>
              <tbody>
                {kullanilanHammaddeler.map((hm) => {
                  const b = kalipBirimBilgisi(hm.birim);
                  const v = kalipVerimi(hm);
                  return (
                    <tr key={hm.id} data-kalip-hammadde={hm.id}>
                      <td style={hucre}>{hm.ad}</td>
                      <td style={hucre}>{hm.birim || "—"}{!b && <span style={{ color: "var(--erp-orange)" }}> (alanla bağlanamıyor)</span>}</td>
                      <td style={hucre}>
                        <input key={`v${hm.kesimVerimi ?? ""}`} defaultValue={hm.kesimVerimi ?? ""} placeholder={String(v.verim)} style={giris}
                          data-kalip-verim-giris={hm.id}
                          onBlur={(e) => { const n = kalipSayi(e.target.value); if (e.target.value === "" ? hm.kesimVerimi !== undefined : (n && n > 0 && n <= 100 && n !== hm.kesimVerimi)) hammaddeAyari(hm.id, { kesimVerimi: e.target.value === "" ? null : n }); }} />
                        {v.varsayilan && <span style={kucuk}> varsayılan</span>}
                      </td>
                      <td style={hucre}>
                        {b && b.tur === "uzunluk" ? (
                          <input key={`e${hm.topEni ?? ""}`} defaultValue={hm.topEni ?? ""} placeholder="ör. 140" style={giris} data-kalip-en-giris={hm.id}
                            onBlur={(e) => { const n = kalipSayi(e.target.value); if (n && n > 0 && n !== hm.topEni) hammaddeAyari(hm.id, { topEni: n }); }} />
                        ) : <span style={kucuk}>—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hesap && matris.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Çift başı sarfiyat — reçetedeki → hesaplanan</span>
              <label style={{ fontSize: 12 }}><input type="checkbox" checked={renkRenk} onChange={(e) => setRenkRenk(e.target.checked)} /> Renk renk göster</label>
            </div>
            <table data-kalip-sonuc="1" style={{ borderCollapse: "collapse" }}>
              <thead><tr>
                <th style={bas}>Reçete kartı</th>
                {renkRenk && <th style={bas}>Model rengi → hammadde rengi</th>}
                {[...bedenler, ...(tumBedenSatiri ? ["Tüm Bedenler"] : [])].map((b) => <th key={b} style={{ ...bas, textAlign: "center" }}>{b}</th>)}
              </tr></thead>
              <tbody>
                {matris.map((m) => (
                  <tr key={m.k}>
                    <td style={hucre}>{m.etiket}</td>
                    {renkRenk && <td style={hucre}>{m.renk} → {m.hmRenk || "—"}</td>}
                    {[...bedenler, ...(tumBedenSatiri ? ["Tüm Bedenler"] : [])].map((b) => {
                      const l = m.hucreler[b] || [];
                      if (!l.length) return <td key={b} style={{ ...hucre, textAlign: "center" }}><span style={kucuk}>—</span></td>;
                      const oneri = aralik(l, "oneri");
                      const mevcut = aralik(l, "mevcut");
                      const fark = l.some((s) => s.oneri !== null && s.oneri !== s.mevcut);
                      const az = l.every((s) => s.oneri === null || s.oneri <= s.mevcut);
                      return (
                        <td key={b} style={{ ...hucre, textAlign: "center" }} title={l.map((s) => s.neden).filter(Boolean)[0] || ""}>
                          <span style={kucuk}>{mevcut}</span>{" → "}
                          {oneri === null ? <span style={{ color: "var(--erp-orange)" }}>?</span>
                            : <b style={{ color: fark ? (az ? "var(--erp-green, #2e7d32)" : "var(--erp-orange)") : undefined }}>{oneri}</b>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {tumBedenSatiri && <div style={{ ...kucuk, marginTop: 4 }}>"Tüm Bedenler" satırları ana bedenle hesaplandı — bedene göre değişen malzemede kartı bedenli yapın.</div>}
            <div style={{ ...kucuk, marginTop: 4 }}>"?" olan hücrenin nedeni üzerine gelince görünür. Miktarlar hammaddenin biriminde, çift başına.</div>
          </div>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn-ghost" data-kalip-kaydet="1" disabled={!degisti} onClick={() => kaydet(false)}>Kalıbı kaydet</button>
          <button className="btn-primary" data-kalip-uygula="1" disabled={degisecek === 0} onClick={() => kaydet(true)}>
            Reçeteye uygula ({degisecek} satır)
          </button>
        </div>
      </>)}
    </div>
  );
}
