// Stok Hareketleri'ni de Stok Bilgileri'ndeki renk×beden matrisiyle aynı düzende gösterir.
// Her hücre o renk/bedene ait net hareketi gösterir, tıklanınca o hücrenin fiş geçmişi açılır.
// Fiyat kutusuna yazılan metin → sayı (v1.481.0). Telefonda virgülle yazılıyor ("0,18"); number kutusu
// virgülü atıp ",18" gösteriyordu. Virgül varsa ondalık virgülüdür, noktalar binlik ayırıcıdır
// ("1.250,5" → 1250.5); virgül yoksa nokta ondalıktır ("0.18").
function fiyatSayisi(v) {
  const t = String(v == null ? "" : v).trim().replace(/\s/g, "");
  if (!t) return NaN;
  return parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
// GEÇMİŞTEN GELEN RENK EŞLEŞMESİ (v1.561.0): şablondan uygulanırken rengi geçmiş reçetelerden HATIRLANAN satır
// (`renkGecmisten`) kırmızı çerçeveyle gösterilir — kullanıcı "gözden kaçırmasın". Renk seçilince ya da
// "Eşleştirmeleri onayla" ile işaret düşer. Bilinmeyen eşleşme hiç açılmaz: turuncu "eşleştir…" kutusu.
// REÇETE MİKTARI (v1.598.0 — kullanıcı: "reçetede miktarlar belli olmuyor, renklendir"): miktar kutuları
// renk seçicileri ve tarihlerle aynı gri çizgide kaybolduğundan bütün miktar kutuları ve birim etiketleri
// tek vurgulu stilde — sıcak sarı zemin, koyu kenarlık, kalın yazı. Tek sabit: bir yerde değişirse hepsi değişsin.
const RECETE_MIKTAR_STILI = { fontWeight: 700, color: "var(--erp-wait)", background: "var(--erp-wait-tint)", border: "2px solid var(--erp-wait)", borderRadius: "var(--erp-r-sm)", textAlign: "right" };
// Reçete renk matrisinin sabit sütun genişlikleri (v1.645.5): her hammadde kartı ayrı tablo — sabit genişlik olmadan
// sütunlar içeriğe göre daralıp genişliyor, kartlar alt alta hizalanmıyordu.
const RECETE_POZ_GENISLIK = 190;
const RECETE_RENK_GENISLIK = 165;
// RENK SÜTUNU BAŞLIĞIN BOYU KADAR (v1.744.13 — kullanıcı: "reçetede renkler tam olsun, uzun renkler sıkışıyor, kaymalı olabilir").
// Sütun 165 px sabitti; "1001 - SİYAH SÜET/SİYAH NAPA" gibi başlıklar "…" ile kesiliyordu. Genişlik başlığın uzunluğuna göre
// büyür (en az 165); tablo zaten YatayKaydirma kutusunda — sığmayan kısım sağa kaydırılarak görülür. "eksik" rozeti için pay.
// Pozisyon sütunu: "1. Renk ✎" + sil + pozisyon notu ("+ açıklama" ya da yazılan not) sığsın (v1.744.14).
function recetePozGenisligi(satirlar) {
  const enUzun = Math.max(0, ...(satirlar || []).map((x) => Array.from(String((x && x.receteNotu) || "")).length));
  return Math.max(RECETE_POZ_GENISLIK, 140 + (enUzun ? Math.ceil(enUzun * 7.5) + 34 : 84));
}
function receteRenkGenisligi(mr, eksik) {
  const harf = Array.from(String(mr || "")).length;
  return Math.max(RECETE_RENK_GENISLIK, Math.ceil(harf * 9) + 24 + (eksik ? 56 : 0));
}
const RECETE_BIRIM_STILI = { fontSize: 12, fontWeight: 700, color: "var(--erp-wait)" };
const GECMIS_RENK_STILI = { border: "2px solid var(--erp-danger)", background: "#FDECEC", color: "var(--erp-danger)" };
const GECMIS_RENK_IPUCU = "Bu renk geçmiş reçetelerden HATIRLANDI — kontrol edin. Doğruysa üstteki 'Eşleştirmeleri onayla', değilse başka renk seçin.";
// BEDEN / BOY EŞLEŞMESİ DEĞİŞTİRME (v1.563.0 — kullanıcı: "beden eşleştirme, boyut eşleştirme de renk gibi
// değiştirilebilir olsun"). Reçete kartında hammadde bedeni (taban numarası, bağcık boyu) yalnız eklerken
// seçiliyordu; yanlışsa satırı silip yeniden eklemek gerekiyordu. Şerit, mamul bedeni başına hammadde bedenini
// gösterir; değişiklik o mamul bedeninin BÜTÜN renklerdeki satırlarına uygulanır (renk gibi tek dokunuş).
// `onDegistir(mamulBedenleri[], yeni)` LİSTE alır: "Hepsi →" tek yazımda gitmeli (art arda yazımlar aynı eski
// listeden kurulup birbirinin üstüne yazardı).
// Bedensiz hammaddede (yalnız "Standart") şerit çıkmaz — değiştirecek bir şey yok.
// REÇETE AÇIKLAMASI DÜZENLE / SİL (v1.567.0 — kullanıcı: "Reçetede eklenen satırdaki açıklama da düzenlensin ve
// silinebilsin"). Açıklama ("16 Desi Ölçüm", "Fort", "şablon: Atom") yalnız eklerken yazılıyordu. Etikete dokununca
// kutu açılır: Enter/✓ kaydeder, × siler (boş açıklama). "N. Renk" POZİSYON etiketi düzenlenmez — kombinasyon
// renginin hangi parçasının kullanılacağını o söylüyor; değişirse hammadde rengi çözümü bozulur.
// `onKaydet(yeni)` grubun o açıklamayı taşıyan BÜTÜN satırlarına (her renk) yazmalı.
// POZİSYON DÜZENLEME (v1.593.0 — kullanıcı: "pozisyonda düzenleme olsun"): `pozisyonSecenekleri` + `onPozisyonDegistir`
// verilirse "N. Renk" etiketi dokununca küçük bir listeye dönüşür (1. Renk … N. Renk); seçilince satırlar yeni pozisyona
// taşınır ve hammadde rengi kombinasyondan yeniden çözülür (160 `pozisyonDegistir`). Liste yalnız düzenlerken açılır —
// kapalıyken etiket düz metin (ekran okuma ve testler değişmedi).
// POZİSYON SATIRINA AÇIKLAMA (v1.744.14 — kullanıcı: "pozisyon haricine açıklama satırı da ekleyelim"). Pozisyonlu satırda
// `aciklama` alanı "N. Renk" etiketini taşıyor (renk çözümü ona bağlı); ikinci bir yazı için ayrı alan `receteNotu`.
// `serbest`: değer "N. Renk"e benzese de pozisyon sayılmaz (not alanı); `veri`: data- öneki (not için "recete-not").
function ReceteAciklamasi({ deger, gosterim, onKaydet, stil, pozisyonSecenekleri, onPozisyonDegistir, serbest, veri }) {
  const [duzenle, setDuzenle] = useState(false);
  const [metin, setMetin] = useState(deger || "");
  const pozisyon = !serbest && /^\d+\. Renk$/.test(String(deger || ""));
  const v = veri || "recete-aciklama";
  const temel = { fontSize: 12, fontWeight: 700, color: "var(--erp-brown)", background: "var(--erp-panel-2)", padding: "3px 8px", borderRadius: "var(--erp-r-pill)", whiteSpace: "nowrap", ...(stil || {}) };
  if (pozisyon && onPozisyonDegistir && (pozisyonSecenekleri || []).length > 1) {
    if (!duzenle) {
      return (
        <button type="button" className="mono" data-recete-pozisyon={deger} title="Pozisyonu değiştir (1. Renk, 2. Renk…)" onClick={() => setDuzenle(true)}
          style={{ ...temel, border: "1px dashed var(--erp-line)", cursor: "pointer" }}>{gosterim || deger} ✎</button>
      );
    }
    return (
      <select autoFocus className="mono" data-recete-pozisyon-sec={deger} value={deger}
        onChange={(e) => { setDuzenle(false); if (e.target.value !== deger) onPozisyonDegistir(e.target.value); }}
        onBlur={() => setDuzenle(false)}
        style={{ ...temel, border: "1px solid var(--erp-brown)", cursor: "pointer" }}>
        {pozisyonSecenekleri.map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
    );
  }
  if (pozisyon || !onKaydet) return deger ? <span className="mono" style={temel} title={pozisyon ? "Pozisyon etiketi — renk eşleşmesi buna bağlı, düzenlenmez" : undefined}>{gosterim || deger}</span> : null;
  const kaydet = (yeni) => { setDuzenle(false); const t = String(yeni || "").trim(); if (t !== String(deger || "")) onKaydet(t); };
  if (!duzenle) {
    return deger ? (
      <button type="button" className="mono" {...{ [`data-${v}`]: deger }} title="Açıklamayı düzenle / sil" onClick={() => { setMetin(deger); setDuzenle(true); }}
        style={{ ...temel, border: "1px dashed var(--erp-line)", cursor: "pointer" }}>{gosterim || deger} ✎</button>
    ) : (
      <button type="button" {...{ [`data-${v}-ekle`]: "1" }} title={serbest ? "Bu pozisyona açıklama ekle" : "Açıklama ekle"} onClick={() => { setMetin(""); setDuzenle(true); }}
        style={{ fontSize: 11, color: "var(--erp-text-3)", background: "none", border: "1px dashed var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "1px 6px", cursor: "pointer" }}>+ açıklama</button>
    );
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
      <input autoFocus value={metin} {...{ [`data-${v}-kutu`]: "1" }} onChange={(e) => setMetin(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") kaydet(metin); if (e.key === "Escape") setDuzenle(false); }}
        placeholder="açıklama" style={{ width: 130, fontSize: 12, padding: "2px 6px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }} />
      <button type="button" {...{ [`data-${v}-kaydet`]: "1" }} title="Kaydet" onClick={() => kaydet(metin)} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-ok)", fontWeight: 700 }}>✓</button>
      {deger ? <button type="button" {...{ [`data-${v}-sil`]: "1" }} title={serbest ? "Notu sil" : "Açıklamayı sil"} onClick={() => kaydet("")} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-danger)", fontWeight: 700 }}>×</button> : null}
    </span>
  );
}

// KARŞILIKSIZ BEDEN (v1.570.0 — kullanıcı: "bilmediğini boş getir, renkli belirt"): satırı olmayan mamul bedeni
// (şablon / kopya / sonradan açılan numara) şeritte TURUNCU "eşleştir…" kutusuyla görünür; boy seçilince o bedenin
// satırı en yakın bedenden kopyalanarak açılır (`receteBedenDegistir`, `varyantlar` ile). Geçmişten HATIRLANAN boy
// (`bedenGecmisten`) KIRMIZI — renkteki gibi; seçilince ya da "Eşleştirmeleri onayla" ile işaret düşer.
// Seçenekler: kartın bedenleri + reçetelerde kullanılmış bedenler (kartı olmayan hammaddede de liste dolu).
function BedenEslesmeSeridi({ satirlar, hammadde, urunBedenleri, onDegistir, tumUrunler, varyantlar }) {
  if (!(satirlar || []).length) return null;
  const hammaddeId = (hammadde && hammadde.id) || satirlar[0].hammaddeUrunId;
  const hBedenler = tumUrunler
    ? hammaddeBedenSecenekleri(hammaddeId, tumUrunler)
    : (hammadde ? bedenSirala(Array.from(new Set((hammadde.variants || []).map((v) => v.beden).filter((b) => b && b !== "Standart")))) : []);
  if (hBedenler.length === 0) return null;
  // v1.564.0: "Tüm Bedenler" satırı da ürünün HER bedeni için ayrı kutuyla gösterilir (boy numaraya göre
  // değişebilsin); bir bedende farklı boy seçilince satır bedenlere açılır (`receteBedenDegistir`).
  const ub = (urunBedenleri || []).filter((b) => b && b !== "Tüm Bedenler" && b !== "Standart");
  const harita = new Map();
  const gecmisBedenler = new Set();
  const ekle = (mb, b) => { if (!harita.has(mb)) harita.set(mb, new Set()); harita.get(mb).add(b || "Standart"); };
  satirlar.forEach((r) => {
    const mb = r.mamulBeden || "Tüm Bedenler";
    if (mb === "Tüm Bedenler" && ub.length > 1) ub.forEach((b) => ekle(b, r.beden));
    else ekle(mb, r.beden);
    if (r.bedenGecmisten) gecmisBedenler.add(mb);
  });
  const eksikler = varyantlar ? receteGrupEksikBedenleri(satirlar, varyantlar) : [];
  const mamulBedenleri = [...(harita.has("Tüm Bedenler") ? ["Tüm Bedenler"] : []), ...bedenSirala(Array.from(new Set([...harita.keys(), ...eksikler])).filter((b) => b !== "Tüm Bedenler"))];
  const kutu = { fontSize: 12, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "#fff" };
  const eksikKutu = { ...kutu, color: "var(--erp-warn)", border: "1px dashed #B85C2E", background: "var(--erp-orange-bg)" };
  return (
    <div data-beden-eslesme-seridi={mamulBedenleri.length} data-beden-eksik={eksikler.length || undefined} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 12, color: "var(--erp-text-3)", marginBottom: 6 }}>
      <span>{hammadde && hammadde.olcuTipi === "Boyut" ? "Boy eşleşmesi" : "Beden eşleşmesi"}:</span>
      {mamulBedenleri.length > 1 && (
        <select value="" data-beden-esle-hepsi="1" title="Bütün mamul bedenlerine aynı hammadde bedeni (eksik bedenler de açılır)" style={kutu}
          onChange={(e) => { const y = e.target.value; if (y) onDegistir(mamulBedenleri, y); }}>
          <option value="">Hepsi →</option>
          {hBedenler.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      )}
      {mamulBedenleri.map((mb) => {
        const eksik = !harita.has(mb);
        const degerler = eksik ? [] : Array.from(harita.get(mb));
        const deger = degerler.length === 1 ? degerler[0] : "";
        const gecmis = gecmisBedenler.has(mb);
        return (
          <span key={mb} style={{ display: "inline-flex", alignItems: "center", gap: 3, background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)", padding: "2px 5px" }}>
            <b className="mono" style={{ color: eksik ? "var(--erp-warn)" : "var(--erp-text)" }}>{mb === "Tüm Bedenler" ? "Tüm bedenler" : mb}</b>
            <ArrowRight size={11} color="var(--erp-text-3)" />
            <select value={deger} data-beden-esle={mb} data-beden-esle-eksik={eksik ? "1" : undefined} data-beden-gecmis={gecmis ? "1" : undefined} className="mono"
              title={eksik ? "Bu bedenin satırı yok — üretimde düşülmez. Boy/beden seçin, satır açılsın." : gecmis ? "Bu boy geçmiş reçetelerden HATIRLANDI — kontrol edin. Doğruysa üstteki 'Eşleştirmeleri onayla', değilse başka boy seçin." : undefined}
              style={eksik ? eksikKutu : gecmis ? { ...kutu, ...GECMIS_RENK_STILI } : kutu}
              onChange={(e) => { const y = e.target.value; if (y && (y !== deger || gecmis)) onDegistir([mb], y); }}>
              {eksik && <option value="">eşleştir…</option>}
              {!eksik && deger === "" && <option value="">karışık</option>}
              {deger !== "" && !hBedenler.includes(deger) && <option value={deger}>{deger === "Standart" ? "—" : `${deger} (stokta yok)`}</option>}
              {hBedenler.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </span>
        );
      })}
    </div>
  );
}

const fiyatYazi = (n) => (n == null || n === "" ? "" : String(n).replace(".", ","));

// HARİCİ BARKOD KUTUSU (v1.542.0) — Barkodlar sekmesinde her renk+beden satırında. Kutudan çıkınca ya da
// Enter'da kaydeder; boşaltmak siler. Çakışan kod (bizim barkodumuz ya da başka bedenin harici kodu)
// kaydedilmez, sebebi söylenir ve kutu eski değere döner. USB/Bluetooth okuyucu Enter gönderdiği için
// kutuya odaklanıp etiketi okutmak da yeter.
function HariciBarkodKutusu({ urun, variant, stok, tanimlar, onKaydet, showToast }) {
  const mevcut = ((urun.hariciBarkodlar || []).find((x) => kodEsit(x.renk, variant.renk) && kodEsit(x.beden, variant.beden)) || {}).kod || "";
  const [deger, setDeger] = useState(mevcut);
  React.useEffect(() => { setDeger(mevcut); }, [mevcut]);
  const kaydet = () => {
    const temiz = String(deger || "").replace(/\s+/g, "");
    if (temiz === mevcut) { setDeger(mevcut); return; }
    const engel = temiz ? hariciBarkodCakismasi(temiz, stok, tanimlar, { urunId: urun.id, renk: variant.renk, beden: variant.beden }) : null;
    if (engel) { showToast(engel); setDeger(mevcut); return; }
    onKaydet(temiz);
    showToast(temiz
      ? `${[urun.ad, variant.renk, variant.beden].filter(Boolean).join(" · ")}: harici barkod ${temiz} kaydedildi`
      : `${[urun.ad, variant.renk, variant.beden].filter(Boolean).join(" · ")}: harici barkod silindi`);
  };
  return (
    <input
      data-harici-barkod={`${variant.renk}|${variant.beden}`}
      value={deger}
      onChange={(e) => setDeger(e.target.value)}
      onBlur={kaydet}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
      placeholder="okutun / yazın"
      autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="done"
      style={{ ...inputStyle, width: 150, padding: "3px 6px", fontSize: 12, fontFamily: "monospace" }}
    />
  );
}

// REÇETEDEN YENİ RENK (v1.571.0 — kullanıcı: "Reçete renk eşleştirmesinde stokta renk yoksa reçeteden çıkmadan yeni
// renk eklenebilsin. Yazdıkça filtreyle daralan listede çıkmayınca 'yeni renk olarak ekle' desin; renk kodu vs. hepsi
// eklensin"). Reçetedeki her hammadde renk kutusunun (eşleştir… dahil) sonunda "＋ Yaz / yeni renk…" seçeneği var;
// seçilince kutu ARAMA kutusuna döner: yazdıkça hammaddenin renkleri + Tanımlar'daki renkler süzülür. Tanımda olup
// stok kartında olmayan renk "stoğa eklenir" diye görünür; hiçbiri değilse "yeni renk olarak ekle". Ekleme TEK yazımda
// hem hammadde kartına renk (bütün bedenleriyle) hem reçete satırına (`receteGrubuGuncelle`'nin 5. bağımsız değişkeni —
// art arda iki yazım birbirinin üstüne eski listeyle yazardı); Tanımlar'a ortak renk olarak renk kodu + barkod kodu +
// malzeme tipi + görünüm rengiyle (`onYeniRenkKaydet`, stok kartındaki "renk aç" yoluyla aynı).
// AÇILIR ARAMALI RENK KUTUSU (v1.573.0 — kullanıcı: "Renk kutuları genişledi, daha dar yap; burada da filtre olsun ve
// ekleme bunun içerisinde olsun"). Yerel <select> en uzun seçeneğe göre genişliyordu ("＋ Yaz / yeni…" ekleyince daha da)
// ve telefonda yazarak süzülemiyordu. Artık dar bir düğme (uzun ad … ile kısalır); dokununca altında arama kutusu +
// süzülen renkler + "yeni renk olarak ekle" açılır. Panel `createPortal` ile gövdeye, sabit konumla çizilir: reçete
// tabloları yatay kaydırmalı kutuda, içeride açılsa kesilirdi. Seçim asıl `onChange`'e `{target:{value}}` ile gider.
// GRUP RENKLERİ (v1.577.0 — kullanıcı: "Grupların renkleri de değişsin"): her fiyat grubu kendi renginde (sırasına göre);
// matristeki seçici, grup listesindeki ad ve üye etiketleri aynı renkte — hangi rengin hangi setten olduğu bir bakışta.
const FIYAT_GRUP_RENKLERI = ["#6B4E8A", "#1F7A6B", "#B5562A", "#2F5F9E", "#8A6D1F", "#A23B6B", "#4C7A2A", "#5A5A7A"];
const fiyatGrupRengi = (gruplar, id) => FIYAT_GRUP_RENKLERI[Math.max(0, (gruplar || []).findIndex((g) => g.id === id)) % FIYAT_GRUP_RENKLERI.length];
// Fiyat kutusunun yanındaki küçük para birimi seçicisi (v1.575.0).
function ParaBirimiSecici({ deger, onDegis, veri }) {
  return (
    <select value={deger} data-fk-kutu-pb={veri} title="Para birimi" onChange={(e) => onDegis(e.target.value)} className="mono"
      style={{ fontSize: 12, fontWeight: 700, padding: "3px 1px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff", color: "var(--erp-text-2)", width: 42 }}>
      {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{PARA_SEMBOLU[pb] || pb}</option>)}
    </select>
  );
}
function ReceteRenkSecimi({ hammaddeId, yr, onChange, children, value, renkId, kullanilmaz, style, title, className, ...rest }) {
  const [konum, setKonum] = useState(null);
  const btnRef = React.useRef(null);
  if (!yr) return <select value={value} onChange={onChange} style={style} title={title} className={className} {...rest}>{children}</select>;
  const kart = hammaddeRenkSecenekleri(hammaddeId, yr.tumUrunler);
  const bos = !value;
  // RENKSİZ İLE GERÇEK "STANDART" KAYDI AYRI YAZILIR (v1.744.98, AÇIK-7 — kullanıcı: "renksiz ise renksiz diyor"; "gerçek Standart rengi ile
  // renksiz seçiminin ayrımını netleştir"). Değer ikisinde de "Standart" (yer tutucu); fark satırın renk kimliğinde (`renkId`):
  //   · kimlik yok ya da adı başka bir kayda çıkıyor (çelişki) → "Renksiz"
  //   · kimlik, Tanımlar'daki adı "Standart" olan gerçek kayda çıkıyor → "Standart (kayıt)"
  // Tüketim ikisinde de renksiz varyanta düşer (sunucu yer tutucu adın kimliğini yok sayar, KR077) — ipucu bunu söyler.
  const yerTutucuDeger = !bos && typeof stokV2YerTutucuMu === "function" && stokV2YerTutucuMu(value);
  const kayitAdi = yerTutucuDeger && renkId && typeof recetKimlikKaydiAdi === "function" ? recetKimlikKaydiAdi("renk", renkId, { renkler: yr.tanimlarRenkler || [] }) : null;
  const gercekStandart = yerTutucuDeger && kayitAdi != null && stokV2YerTutucuMu(kayitAdi);
  const renksizMi = yerTutucuDeger && !gercekStandart;
  // "BU RENKTE KULLANILMAZ" (v1.744.102, AÇIK-8): işaretli satır boş renkle durur ama "eşleştir…" (eksik) DEĞİLDİR — ayrı yazılır.
  const etiket = kullanilmaz ? "Kullanılmaz" : bos ? "eşleştir…" : renksizMi ? "Renksiz" : gercekStandart ? "Standart (kayıt)" : `${value}${kart.length && !kart.includes(value) ? " (stokta yok)" : ""}`;
  const ipucu = kullanilmaz ? "Bu renkte bu hammadde bilinçli olarak kullanılmıyor — tüketim yok. Renk seçerseniz satır yeniden tüketir."
    : renksizMi ? "Renksiz: tüketim hammaddenin renksiz varyantına düşer"
    : gercekStandart ? "Tanımlar'daki \"Standart\" renk kaydına bağlı (bağ korunur). Tüketim sunucuda yine renksiz varyanta düşer." : null;
  const ac = () => {
    // Kutu yatay kaydırmanın dışında kalmışsa önce görünür yere getirilir (v1.636.0): sağdaki sütunda açılan liste ekran
    // dışına konumlanmasın.
    if (btnRef.current && btnRef.current.scrollIntoView) btnRef.current.scrollIntoView({ block: "nearest", inline: "nearest" });
    // ÖLÇEK (v1.636.0 — kullanıcı: "renk seçimi satırı sağ alta kayıyor"): ölçüler görünen pikselde, `fixed` konum ise
    // zoom'la yeniden çarpılıyor → hepsi sayfa ölçeğine bölünür (bkz. 350 sayfaOlcegi).
    const o = sayfaOlcegi();
    const ham = btnRef.current ? btnRef.current.getBoundingClientRect() : { left: 8, bottom: 80, top: 60 };
    const r = { left: ham.left / o, bottom: ham.bottom / o, top: ham.top / o };
    const W = window.innerWidth / o, H = window.innerHeight / o;
    const genislik = 250;
    const left = Math.max(8, Math.min(r.left, W - genislik - 8));
    // Altta yer yoksa (ekranın alt yarısı) üstte aç.
    const ustte = r.bottom + 320 > H && r.top > 320;
    setKonum(ustte ? { left, bottom: H - r.top + 4, genislik } : { left, top: r.bottom + 4, genislik });
  };
  return (
    <>
      <button ref={btnRef} type="button" title={ipucu || title || "Hammadde rengini seç / ara / yeni ekle"} className={className} {...rest}
        data-recete-renk-kutu={kullanilmaz ? "kullanilmaz" : bos ? "bos" : value} data-recete-renk-tur={kullanilmaz ? "kullanilmaz" : renksizMi ? "renksiz" : gercekStandart ? "standart-kayit" : undefined} onClick={ac}
        style={{ ...style, ...(kullanilmaz ? { color: "var(--erp-text-3)", fontStyle: "italic", border: "1px dashed var(--erp-line)", background: "var(--erp-panel)" } : {}), display: "inline-flex", alignItems: "center", gap: 3, maxWidth: 140, minWidth: 64, cursor: "pointer", textAlign: "left" }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>{etiket}</span>
        <ChevronDown size={12} style={{ flexShrink: 0, opacity: 0.6 }} />
      </button>
      {konum && createPortal(
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) setKonum(null); }}
          style={{ position: "fixed", inset: 0, zIndex: 3000, background: "transparent" }}>
          <div style={{ position: "fixed", left: konum.left, ...(konum.top != null ? { top: konum.top } : { bottom: konum.bottom }), width: konum.genislik }}>
            <ReceteRenkArama hammaddeId={hammaddeId} yr={yr} secili={value} kullanilmaz={!!kullanilmaz} onKapat={() => setKonum(null)}
              onSec={(ad, kayitSecildi) => { if (ad !== value || kayitSecildi) onChange({ target: { value: ad } }); }} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
function ReceteRenkArama({ hammaddeId, yr, onSec, onKapat, secili, kullanilmaz }) {
  const [q, setQ] = useState("");
  const [renkKodu, setRenkKodu] = useState("#C9B99A");
  const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
  const kart = hammaddeRenkSecenekleri(hammaddeId, yr.tumUrunler);
  // RENKSİZ HAMMADDE (v1.744.116): yalnız kartın kendi (renksiz) seçeneği — Tanımlar'daki başka renk de, "yeni renk ekle" de sunulmaz
  // (sunucu renksiz karta renk varyantını KR120, reçete satırını KR123 ile reddeder).
  const hyUrun = (yr.tumUrunler || []).find((u) => u.id === hammaddeId);
  const hyY = hammaddeYapisi(hyUrun);
  const renksizKart = !!(hyY && hyY.rk === "renksiz");
  const tanim = renksizKart ? [] : (yr.tanimlarRenkler || []).map((r) => r.ad).filter((ad) => ad && !kombinasyonEtiketiFormatindaMi(ad) && !kart.some((k) => nrm(k) === nrm(ad)));
  const t = nrm(q);
  const yerTutucu = (ad) => typeof stokV2YerTutucuMu === "function" && stokV2YerTutucuMu(ad);
  const uyan = (ad) => !t || nrm(ad).includes(t) || (yerTutucu(ad) && "renksiz".includes(t));
  const sirala = (l) => l.filter(uyan).sort((a, b) => (nrm(b).startsWith(t) ? 1 : 0) - (nrm(a).startsWith(t) ? 1 : 0));
  // KİMLİKLİ SEÇENEK (v1.744.57 — "seçeneğin değeri ID olsun; aynı adlı kayıtlar tür ve kodla ayırt edilsin"): hammaddede aynı adla
  // birden çok ETKİN renk kaydı varsa her kayıt AYRI seçenek olur (etiket: tür · kod); seçilen kaydın kimliği reçete satırına yazılır
  // (045 `receteKimlikSecimiYaz` → kayıtta `receteKimlikleriniYaz`). Tek kayıtlı adda seçenek eskisi gibi; kimlik kayıtta kendiliğinden yazılır.
  const kayitlar = (ad) => {
    const l = (typeof urunKimlikVaryantlari === "function" && urunKimlikVaryantlari(hammaddeId)) || [];
    const m = new Map();
    l.filter((v) => v.renkId && v.aktif && v.renkAktif !== false && nrm(v.renkAd) === nrm(ad)).forEach((v) => { if (!m.has(v.renkId)) m.set(v.renkId, v); });
    return m.size > 1 ? [...m.values()] : [];
  };
  const sonuc = [...sirala(kart).flatMap((ad) => { const ks = kayitlar(ad); return ks.length ? ks.map((v) => ({ ad, kartta: true, renkId: v.renkId, etiket: kimlikRenkEtiketi(v, true) })) : [{ ad, kartta: true }]; }),
    ...(t ? sirala(tanim).map((ad) => ({ ad, kartta: false })) : [])].slice(0, 30);
  const tam = t && [...kart, ...tanim].some((ad) => nrm(ad) === t);
  const sec = (ad, yeni, renkId) => { if (renkId) receteKimlikSecimiYaz("renk", hammaddeId, ad, renkId); yr.sec(hammaddeId, ad, yeni, renkKodu, (x) => onSec(x, !!renkId)); onKapat(); };
  const kutu = { fontSize: 13, padding: "3px 6px", border: "1px solid var(--erp-accent)", borderRadius: "var(--erp-r-sm)", minWidth: 0, flex: 1 };
  return (
    <span data-recete-renk-arama="1" style={{ display: "flex", flexDirection: "column", gap: 3, width: "100%", boxSizing: "border-box", textAlign: "left",
      background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 5, boxShadow: "0 6px 18px rgba(16,24,40,0.10)" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <input autoFocus value={q} data-recete-renk-ara="1" placeholder="Renk yazın…" style={kutu}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onKapat();
            if (e.key === "Enter") { e.preventDefault(); if (sonuc.length === 1 || (sonuc[0] && nrm(sonuc[0].ad) === t)) sec(sonuc[0].ad, false); else if (t && !tam && !renksizKart) sec(q.trim(), true); }
          }} />
        <button type="button" title="Vazgeç" onClick={onKapat} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-text-3)", fontWeight: 700 }}>×</button>
      </span>
      <span style={{ display: "flex", flexDirection: "column", maxHeight: 220, overflowY: "auto" }}>
        {sonuc.map((s) => (
          <button key={s.renkId || s.ad} type="button" data-recete-renk-secenek={s.ad} data-recete-renk-kimlik={s.renkId || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => sec(s.ad, false, s.renkId)}
            style={{ textAlign: "left", border: "none", background: s.ad === secili ? "var(--erp-hover)" : "transparent", fontWeight: s.ad === secili ? 700 : 400, padding: "6px 8px", fontSize: 14, cursor: "pointer", borderRadius: "var(--erp-r-sm)" }}>
            {s.ad === secili && !s.renkId ? "✓ " : ""}{s.etiket || (yerTutucu(s.ad) ? "Renksiz" : s.ad)}{!s.kartta && <span style={{ marginLeft: 6, fontSize: 11, color: "var(--erp-text-3)" }}>tanımlı · stoğa eklenir</span>}
          </button>
        ))}
        {t && sonuc.length === 0 && <span style={{ fontSize: 12, color: "var(--erp-text-3)", padding: "3px 6px" }}>"{q.trim()}" ile eşleşen renk yok</span>}
      </span>
      {/* "BU RENKTE KULLANILMAZ" (v1.744.102, AÇIK-8): renk listesinden AYRI, en altta. Renk değildir — stok kartına renk eklemez (yr.sec
          çağrılmaz); 160 `onReceteGrubuGuncelle` satırı işaretli satıra çevirir (055 `receteKullanilmazUygula`). Renksiz bir renk seçimidir
          ve tüketir; bu seçenek tüketim OLMADIĞINI söyler. */}
      {!kullanilmaz && !t && (
        <button type="button" data-recete-kullanilmaz-sec="1" onMouseDown={(e) => e.preventDefault()} onClick={() => { onSec(RECETE_KULLANILMAZ, false); onKapat(); }}
          title="Bu hammadde bu mamul renginde kullanılmıyor: hücre eşleşmiş sayılır, tüketim olmaz"
          style={{ textAlign: "left", border: "none", borderTop: "1px dashed var(--erp-line)", background: "transparent", padding: "6px 8px", fontSize: 13, cursor: "pointer", color: "var(--erp-text-2)", fontStyle: "italic" }}>
          Bu renkte kullanılmaz
        </button>
      )}
      {t && !tam && !renksizKart && (
        <span style={{ display: "flex", alignItems: "center", gap: 5, borderTop: "1px dashed var(--erp-line)", paddingTop: 4 }}>
          <button type="button" className="btn-primary" data-recete-renk-yeni={q.trim()} onClick={() => sec(q.trim(), true)}
            style={{ padding: "3px 8px", fontSize: 12, flex: 1, textAlign: "left" }}>
            ＋ "{q.trim()}" yeni renk olarak ekle
          </button>
          <input type="color" value={renkKodu} title="Görünüm rengi" data-recete-renk-yeni-hex="1" onChange={(e) => setRenkKodu(e.target.value)}
            style={{ width: 28, height: 24, padding: 0, border: "1px solid var(--erp-border)", borderRadius: 4 }} />
        </span>
      )}
      {t && !tam && !renksizKart && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Tanımlar'a ortak renk olarak eklenir (renk kodu, barkod kodu otomatik), hammadde stok kartına da açılır.</span>}
    </span>
  );
}

function ProductMatrixCard({
  tanimlarTum, onKapasiteKaydet,
  kurlar, kurGecmisi, receteSablonlari, onReceteSablonuKaydet,
  tanimlarAylikUretimHedefi, tanimlarGenelGiderler,
  onFiseGitNo,
  product, tanimlarRenkler, tanimlarBedenler, tanimlarBedenGruplari, onYeniOlcuKaydet, onYeniOzelKodAlani, onFiyatGrubuMarj, onDefterDuzeltmeYaz, baslangicSekme,
  stokRezervasyonlari, tumSiparisler, onAddRenk, onAddBeden, onRemoveRenk, onRemoveBeden, onRemoveProduct, onPasifDegistir,
  renksizAtamaDurumu, onRenksizeRenkAta,
  onTeknikCizimEkle, onTeknikCizimSil, onTeknikCizimGuncelle, onTeknikNotChange, onTeknikCizimAc,
  onRenkResmiChange, onRenkResmiRemove, onKategoriChange, onKapakResmiChange, cariler, onGoToCari, onRemoveHareketGlobal,
  onEkFiyatEkle, onEkFiyatSil, tumUrunler, onKullanilanUrunAc, onHizliCariEkle, onHizliHammaddeEkle, onReceteSilToplu, onReceteGrubuGuncelle: receteGrubuGuncelleHam, onProsesUcretGuncelle, tanimlarProsesler, tanimlarAraProsesler, tanimlarBirimler, tanimlarHammaddeTipleri, onUrunGuncelle,
  onMinStokGuncelle, baslangicAcik, siparisler, uretim, onGoToSiparis, onSiparisPenceresiAc, onGoToUretim, tanimlarOzelKodAlanlari, tanimlarKombinasyonlar, onYeniRenkKaydet, onBarkodTamamla, onRenkleriTipeBagla, firmaBilgileri, tanimlarFiyatGruplari, onPencereAc, onKombinasyonOlustur, onGoToUrun, showToast, koliler, asortiler, tanimlarCeviriler, onCevirilerKaydet, tanimlarSiteGruplari, onSiteGruplariKaydet }) {
  const [open, setOpen] = useState(!!baslangicAcik);
  // 7a (955): ürünün işçilik ücretleri (prosesUcretleri, ek.araProsesUcretleri) bu oturuma gizliyse (sunucu M11 — ücret · görme yok) değer
  // YOK: "gizli" gösterilir, 0 sayılmaz, düzenletilmez. Değiştirme ücret · görme + ücret · tanımlama ister (sunucu da 42501 ile reddeder;
  // ekran o reddi baştan doğurmaz). Kart oturum kullanıcısını taşımaz: sunucunun okuduğu Tanımlar kaydı (049, e-postayla).
  const ucretGizli = urunUcretGizliMi(product);
  const ucretDuzenlenebilir = !ucretGizli && ucretYazabilirMi(tanimlarTum, _oturumTanimKullanicisi(tanimlarTum));
  // RENK AÇI FOTOĞRAFLARI (1.744.385, 116): liste yalnız kart AÇIKKEN ve açıldıkça sunucudan okunur (kapalı kartlar istek atmaz).
  const renkAciDurumu = useRenkAcilari(product.id, open);
  // Hammadde kartının "Stok durumu" sekmesi için ortak ihtiyaç (6 Aralık, inceleme 401-B4). Yalnız kart AÇIKKEN hesaplanır: liste her
  // ürün için bu bileşeni çizer, kapalı kartta bütün siparişleri taramak gereksiz yük olurdu.
  const kartOrtakIhtiyac = useMemo(() => (open && product.kategori !== "Mamul"
    ? ortakIhtiyacHesapla(tumSiparisler || [], tumUrunler || [], uretim || [], stokRezervasyonlari || [], koliler || []) : null),
  [open, product.kategori, tumSiparisler, tumUrunler, uretim, stokRezervasyonlari, koliler]);
  const [urunSagMenu, setUrunSagMenu] = useState(null);
  // Sitede görünen adların çevirisi (v1.651.0, 268): sağ tık › "Çeviriler".
  const [ceviriAcik, setCeviriAcik] = useState(false);
  // Reçeteden yeni renk (v1.571.0): seçim sırasında hammaddeye eklenecek renk burada bekler; reçete yazımı
  // (`onReceteGrubuGuncelle`) onu alıp hammadde kartına AYNI yazımda ekler. Tek kullanımlık.
  const receteRenkEkleRef = React.useRef(null);
  const onReceteGrubuGuncelle = (pid, sil, yeni, ek, onceId) => {
    const hr = receteRenkEkleRef.current;
    receteRenkEkleRef.current = null;
    // "Bu renkte kullanılmaz" seçimi ve işaretli satırdan gerçek renge dönüş TEK yerde çevrilir (055 `receteKullanilmazUygula`): matrisin
    // her hücresi (bedensiz, bedenli, pozisyonlu, eksik) aynı yoldan yazar.
    return receteGrubuGuncelleHam(pid, sil, receteKullanilmazUygula(yeni, product.recete), ek, hr, onceId);
  };
  // ---- REÇETE DÜZENLEME ARAÇLARI (v1.593.0 — kullanıcı: "pozisyonda düzenleme olsun, stokların sıralaması olsun
  // aşağı yukarı gibi, hammadde kullanmayan proses de ekleyebilelim"; "otomatik eşleşmede kırmızı ama doğruysa üzerine
  // tik koyalım, kırmızı kalksın yeşil olsun").
  // Pozisyon seçenekleri: mamul renklerin en çok pozisyonu ile karttaki en büyük pozisyon numarasının büyüğü kadar.
  const pozisyonEtiketleri = (g) => {
    const mamulRenkleri = Array.from(new Set((product.variants || []).map((v) => v.renk)));
    let n = Math.max(1, ...mamulRenkleri.map((mr) => pozisyonSayisi(mr)));
    g.satirlar.forEach((r) => { const m = /^(\d+)\. Renk$/.exec(String(r.aciklama || "")); if (m) n = Math.max(n, parseInt(m[1], 10)); });
    return Array.from({ length: n }, (_, i) => `${i + 1}. Renk`);
  };
  // ---- REÇETEDE STOK DEĞİŞTİRME (v1.636.0 — kullanıcı: "reçetede stok değiştirme de olsun"). Kartın hammaddesi başka bir
  // stokla değiştirilir; satırların konumu (mamul renk/beden, proses, pozisyon, açıklama) ve MİKTARLARI aynen kalır.
  // Renk/boy eşleşmesi v1.636.1'den beri ESKİ stoktan taşınmaz, yeni stok sıfırdan eklenmiş gibi kurulur (055
  // `stokDegisimSatirlari`); çözülemeyen hücre eski değeriyle "(stokta yok)" kalır, kullanıcı eşleştirir. Birim yeni stoğun. Aynı kartta zaten o stok varsa (aynı proses) birleştirme yapılmaz, uyarılır.
  const [stokDegistirKart, setStokDegistirKart] = useState(null);
  const receteStokDegistir = (g, yeniId) => {
    const yeni = (tumUrunler || []).find((u) => u.id === yeniId);
    setStokDegistirKart(null);
    const eskiId = (g.satirlar[0] || {}).hammaddeUrunId;
    if (!yeni || yeni.id === eskiId) return;
    const proses = g.satirlar[0] && g.satirlar[0].proses;
    if ((product.recete || []).some((r) => r.hammaddeUrunId === yeni.id && (r.proses || "") === (proses || ""))) {
      if (showToast) showToast(`"${yeni.ad}" bu proseste zaten reçetede — önce o kartı silin ya da başka stok seçin`);
      return;
    }
    // Renk ve boy SIFIRDAN çözülür (v1.636.1, 055 `stokDegisimSatirlari`): yeni stok "Reçeteye Ekle"den eklenmiş gibi.
    const mamulBedenleri = (mr) => bedenSirala(Array.from(new Set((product.variants || []).filter((v) => v.renk === mr).map((v) => v.beden).filter(Boolean))));
    const c = stokDegisimSatirlari(g.satirlar, yeni, tumUrunler, mamulBedenleri);
    onReceteGrubuGuncelle(product.id, g.satirlar.map((r) => r.id), c.satirlar);
    const notlar = [
      c.gecmisSayisi ? `${c.gecmisSayisi} hücre geçmişten (kırmızı) — kontrol edin` : "",
      c.bosRenk ? `${c.bosRenk} hücrede renk eşleşmedi` : "",
      c.bosBeden ? `${c.bosBeden} hücrede boy eşleşmedi` : "",
    ].filter(Boolean);
    if (showToast) showToast(`${g.hammaddeAd} → ${yeni.ad} · eşleşmeler yeni stoğa göre kuruldu${notlar.length ? ` · ${notlar.join(" · ")}` : ""}`);
  };
  const stokDegistirAraci = (g) => (stokDegistirKart === g.key ? (
    <span data-recete-stok-degistir-secici={g.hammaddeAd} style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 220 }} onClick={(e) => e.stopPropagation()}>
      <AramaliUrunSecici urunler={hammaddeUrunler.filter((u) => u.id !== (g.satirlar[0] || {}).hammaddeUrunId)} seciliId="" kucuk
        onSec={(id) => receteStokDegistir(g, id)} placeholder="Yeni stok ara…" />
      <button type="button" className="btn-ghost" onClick={() => setStokDegistirKart(null)} style={{ padding: "2px 6px" }} title="Vazgeç"><X size={12} /></button>
    </span>
  ) : (
    <button type="button" data-recete-stok-degistir={g.hammaddeAd} onClick={(e) => { e.stopPropagation(); setStokDegistirKart(g.key); }}
      title="Stoğu değiştir — bu kartın hammaddesini başka bir stokla değiştir (miktarlar kalır, renk/boy eşleşmeleri yeni stoğa göre baştan kurulur)"
      style={{ border: "1px solid var(--erp-line)", background: "#fff", borderRadius: "var(--erp-r-sm)", padding: "0 5px", cursor: "pointer", fontSize: 12, color: "var(--erp-text-2)", lineHeight: 1.5 }}>
      ⇄
    </button>
  ));
  // Kartın "eskiPoz" satırları "yeniPoz"a taşınır; hammadde rengi kombinasyonun o parçasından yeniden çözülür
  // (adı hammaddede varsa), çözülemezse eldeki renk kalır. Aynı kartta hedef pozisyon zaten varsa taşınmaz.
  const pozisyonDegistir = (g, eskiPoz, yeniPoz) => {
    if (!yeniPoz || yeniPoz === eskiPoz) return;
    if (g.satirlar.some((r) => (r.aciklama || "") === yeniPoz)) { if (showToast) showToast(`Bu kartta "${yeniPoz}" zaten var — önce onu değiştirin`); return; }
    const satirlar = g.satirlar.filter((r) => (r.aciklama || "") === (eskiPoz || ""));
    if (!satirlar.length) return;
    const p = parseInt(yeniPoz, 10);
    const adaylar = hammaddeRenkSecenekleri(g.hammaddeUrunId, tumUrunler);
    const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
    let cozulen = 0;
    const yeni = satirlar.map((r) => {
      const { id, ...rest } = r;
      const hedef = kombinasyonRengiCoz(r.mamulRenk, p);
      const uyan = hedef ? adaylar.find((a) => nrm(a) === nrm(hedef)) : null;
      if (uyan) cozulen++;
      // Renk yeniden çözüldüyse "geçmişten" işareti düşer (artık kombinasyondan geldi); çözülemediyse eldeki renk ve
      // işareti aynen kalır — kullanıcı kırmızıyı görmeye devam eder.
      return uyan ? { ...rest, renkGecmisten: undefined, aciklama: yeniPoz, renk: uyan } : { ...rest, aciklama: yeniPoz };
    });
    onReceteGrubuGuncelle(product.id, satirlar.map((r) => r.id), yeni);
    if (showToast) showToast(`${g.hammaddeAd}: "${eskiPoz}" → "${yeniPoz}"${cozulen ? ` · ${cozulen} renk kombinasyondan yeniden çözüldü` : ""}`);
  };
  // Kart sırası: aynı prosesteki kartlar reçete dizisindeki sırayla çiziliyor (receteGrupla ilk görülme sırası);
  // yukarı/aşağı, bu prosesin satırlarını yeni kart sırasıyla dizinin sonuna yazar — öbür proseslerin satırları yerinde.
  const kartTasi = (pg, g, yon) => {
    const gruplar = receteGrupla(pg.satirlar);
    const i = gruplar.findIndex((x) => x.key === g.key);
    const j = i + yon;
    if (i < 0 || j < 0 || j >= gruplar.length) return;
    const yeniSira = [...gruplar]; [yeniSira[i], yeniSira[j]] = [yeniSira[j], yeniSira[i]];
    const pgIdler = new Set(pg.satirlar.map((r) => r.id));
    const digerler = (product.recete || []).filter((r) => !pgIdler.has(r.id));
    onUrunGuncelle(product.id, { recete: [...digerler, ...yeniSira.flatMap((x) => x.satirlar)] });
  };
  const kartSiraOklari = (pg, g) => {
    const gruplar = receteGrupla(pg.satirlar);
    const i = gruplar.findIndex((x) => x.key === g.key);
    if (gruplar.length < 2) return null;
    const ok = (yon, Ikon, etiket) => {
      const kapali = yon < 0 ? i <= 0 : i >= gruplar.length - 1;
      return (
        <button type="button" data-recete-kart-tasi={yon < 0 ? "yukari" : "asagi"} data-recete-kart={g.hammaddeAd} title={etiket}
          disabled={kapali} onClick={() => kartTasi(pg, g, yon)}
          style={{ border: "none", background: "none", padding: 0, lineHeight: 0.7, cursor: kapali ? "default" : "pointer", color: kapali ? "var(--erp-border-2)" : "var(--erp-text-2)" }}>
          <Ikon size={13} />
        </button>
      );
    };
    return <span style={{ display: "flex", flexDirection: "column" }}>{ok(-1, ChevronUp, "Kartı yukarı taşı")}{ok(1, ChevronDown, "Kartı aşağı taşı")}</span>;
  };
  // Hammaddesiz proses: ürünün `receteEkProsesler` listesi.
  // A3-R2 (v1.744.904 — kullanıcı: "Malzeme kullanmayan proses tüketimsiz teslim edilebilsin. Ancak bu durum açıkça tanımlansın; unutulmuş
  // reçete satırıyla aynı sayılmasın."): seçici Tanımlar kaydının KİMLİĞİNİ verir; ad listeye (gösterim + model 1), kimlik
  // `receteEkProsesKimlik[ad]`e yazılır. Sunucu bu adımı "hammaddesiz (açık tanım)" sayar; kimliksiz ad taslaktır. Kaldırınca ikisi de gider.
  const bosProsesEkle = (id) => {
    const k = (tanimlarProsesler || []).find((p) => p && p.id === id);
    if (!k) return;
    const ad = k.ad;
    const l = product.receteEkProsesler || [];
    if (l.includes(ad)) return;
    onUrunGuncelle(product.id, { receteEkProsesler: [...l, ad], receteEkProsesKimlik: { ...(product.receteEkProsesKimlik || {}), [ad]: k.id } });
    if (showToast) showToast(`"${ad}" prosesi reçeteye eklendi — hammaddesi yok, yalnız işçilik girilir`);
  };
  const bosProsesKaldir = (ad) => {
    const kimlik = { ...(product.receteEkProsesKimlik || {}) }; delete kimlik[ad];
    onUrunGuncelle(product.id, { receteEkProsesler: (product.receteEkProsesler || []).filter((x) => x !== ad), receteEkProsesKimlik: kimlik });
  };
  // Kırmızı (geçmişten hatırlanan) renk hücresine ✓: işaret düşer, satır "onaylı" (yeşil ✓) olur.
  const renkOnayDugmesi = (satirlar) => {
    const l = (satirlar || []).filter(Boolean);
    if (!l.length) return null;
    if (l.some((r) => r.renkGecmisten)) {
      return (
        <button type="button" data-renk-gecmis-onay="1" title="Doğru — bu eşleşmeyi onayla (kırmızı kalkar)"
          onClick={() => onReceteGrubuGuncelle(product.id, l.map((r) => r.id), l.map(({ id, renkGecmisten: _rg, ...rest }) => ({ ...rest, renkOnayli: true })))}
          style={{ border: "1.5px solid var(--erp-ok)", background: "#fff", color: "var(--erp-ok)", borderRadius: "var(--erp-r-sm)", padding: "0 5px", fontSize: 12, fontWeight: 800, cursor: "pointer", lineHeight: 1.4 }}>
          ✓
        </button>
      );
    }
    if (l.every((r) => r.renkOnayli)) {
      return <span data-renk-onayli="1" title="Eşleşme onaylandı" style={{ color: "var(--erp-ok)", fontWeight: 800, fontSize: 12 }}>✓</span>;
    }
    return null;
  };
  const receteRenkYeni = {
    tanimlarRenkler, tumUrunler,
    sec: (hammaddeId, ad, yeniMi, renkKodu, uygula) => {
      const h = (tumUrunler || []).find((u) => u.id === hammaddeId);
      const tanimda = (tanimlarRenkler || []).find((r) => kodEsit(r.ad, ad));
      const renk = tanimda ? tanimda.ad : ad;
      const kartta = h && (h.variants || []).some((v) => kodEsit(v.renk, renk));
      if (h && !kartta) receteRenkEkleRef.current = { hammaddeId, renk };
      uygula(renk);
      receteRenkEkleRef.current = null;
      // Tanım: yoksa ortak renk açılır (kod + barkod kodu + tip + görünüm); varsa hammaddenin malzeme tipine bağlanır.
      if (onYeniRenkKaydet && (!kartta || !tanimda)) onYeniRenkKaydet(renk, "Hammadde", h ? h.malzemeTipi : undefined, tanimda ? undefined : renkKodu);
      if (showToast && !kartta) showToast(h ? `"${renk}" ${tanimda ? "" : "yeni renk olarak açıldı ve "}${h.ad} stok kartına eklendi` : `"${renk}" seçildi (hammadde stok kartı bulunamadı)`);
    },
  };
  const [yeniKodAlaniGiris, setYeniKodAlaniGiris] = useState(false);
  const [yeniKodAlaniAdi, setYeniKodAlaniAdi] = useState("");
  // Barkod kurmak için gereken üç liste. Kartın elinde zaten ayrı ayrı duruyorlar; barkod
  // fonksiyonları üçünü birlikte istiyor çünkü bir kodu kurmak üçüne birden bakmayı gerektiriyor.
  // MODEL RENGİ (v1.602.0 — kullanıcı, "1031 - Kırmızı Deri/Gümüş" renkli sandaletin Barkodlar sekmesi: "Barkodları
  // kurulamıyor"): mamulün varyant rengi bir renk kombinasyonu; `renkKoduBul` kodu `renkKombinasyonlari`nden okuyor
  // (077 modelRengiTanimiBul) ama bu nesneye kombinasyonlar hiç konmuyordu — her model renkli mamulde "barkod
  // kurulamıyor". "Barkodları oluştur" da bir şey yapmıyordu, çünkü o taraf tam tanımlarla bakıyor ve eksik görmüyordu.
  const barkodTanimlari = { renkler: tanimlarRenkler, bedenler: tanimlarBedenler, asortiler, renkKombinasyonlari: tanimlarKombinasyonlar || [] };
  // RENK / ÖLÇÜ EKLENİNCE BARKOD KENDİLİĞİNDEN (v1.579.0): ürüne yeni varyant gelince (kart açıkken) barkodu kurulamayan
  // varyant ya da stok no yoksa `onBarkodTamamla` (100 `urunBarkodunuTamamla`) çağrılır. 700 ms sonra ve EN SON fonksiyonla
  // (ref): renk ekleme yolu tanımı ayrıca yazıyor (v1.555 "renk aç") — önce o yazım otursun, aynı renk iki kez tanımlanmasın.
  const barkodTamamlaRef = React.useRef(onBarkodTamamla);
  barkodTamamlaRef.current = onBarkodTamamla;
  const varyantImzaRef = React.useRef(null);
  const barkodEksikMi = !product.stokNo || (product.variants || []).some((v) => !varyantinBarkodu(product, v, barkodTanimlari));
  React.useEffect(() => {
    const imza = (product.variants || []).map((v) => `${v.renk}|${v.beden}`).sort().join(";");
    const onceki = varyantImzaRef.current;
    varyantImzaRef.current = imza;
    if (onceki === null || onceki === imza) return undefined;
    const eski = new Set(onceki.split(";"));
    if (!imza.split(";").some((x) => !eski.has(x))) return undefined;
    const z = setTimeout(() => { if (barkodTamamlaRef.current) barkodTamamlaRef.current(product.id, true); }, 700);
    return () => clearTimeout(z);
  }, [product.variants]);
  // RENKSİZ HAMMADDE KENDİLİĞİNDEN (v1.605.0 — kullanıcı, Takviye Bezi'nde yeni mamul rengi "eşleştir…" sorunca:
  // "Standart'ta eşleşme olmayacaktı"): kart açıkken, boş renk eşleşmelerinden hammaddesi RENKSİZ olanlar (tek
  // "Standart" rengi var — karar verilecek bir şey yok) sessizce doldurulur; renkli hammaddeler yine turuncu "eşleştir…"
  // ya da "Otomatik eşleştir" şeridinde kalır. Aynı imza (renkler + reçete uzunluğu) için bir kez: yazma sonrası
  // eksik kalmayacağı için döngü olmaz, kalırsa da (kayıt düşerse) tekrar denenmez.
  const renksizDoldurmaImzaRef = React.useRef("");
  React.useEffect(() => {
    if (!onReceteGrubuGuncelle || !(product.recete || []).length) return undefined;
    const imza = `${(product.variants || []).map((v) => v.renk).join("|")}#${(product.recete || []).length}`;
    if (renksizDoldurmaImzaRef.current === imza) return undefined;
    renksizDoldurmaImzaRef.current = imza;
    const e = eksikRenkEslesmeleri(product, tumUrunler);
    const renksizler = e.satirlar.filter((r) => !r.renkGecmisten && urunRenksizMi((tumUrunler || []).find((p) => p.id === r.hammaddeUrunId)));
    if (!renksizler.length) return undefined;
    // Gecikmesiz: `tumUrunler` her render'da yeni dizi olabildiğinden zamanlayıcı temizlemesi yazmayı yutuyordu.
    onReceteGrubuGuncelle(product.id, [], renksizler);
    return undefined;
  }, [product.variants, product.recete, tumUrunler, onReceteGrubuGuncelle]);
  // baslangicSekme: dışarıdan gelen yönlendirmenin istediği sekme (ör. sipariş ekranındaki
  // "Reçeteyi aç" düğmesi). Yalnızca ilk açılışta uygulanır; kullanıcı sonradan sekme
  // değiştirdiğinde geri zıplamamalı.
  // "recete" sekmesi yalnızca MAMUL üründe var; hammadde için istenirse stok bilgilerine düşülür,
  // aksi halde boş bir sekme açılırdı.
  // "renkBeden" (v1.638.0, sipariş sağ tıkı "Renk / beden ekle"): Stok Bilgileri sekmesi + renk/beden bloğuna kaydırma.
  const gecerliBaslangicSekme =
    (baslangicSekme === "recete" && product.kategori !== "Mamul") || baslangicSekme === "renkBeden" ? "stok" : baslangicSekme;
  useEffect(() => {
    if (baslangicSekme !== "renkBeden") return undefined;
    const t = setTimeout(() => {
      const b = document.querySelector(`[data-urun-karti="${product.id}"] [data-duzen-blok="renkBeden"]`);
      if (b && b.scrollIntoView) b.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 400);
    return () => clearTimeout(t);
  }, [product.id]);
  const [cardTab, setCardTab] = useState(gecerliBaslangicSekme || "stok");
  // MALİYET RENK / BEDEN SEÇİMİ (v1.595.0 — kullanıcı: "maliyette renk bedenler neye göre çekiyor?"): maliyet, reçetesi olan
  // İLK mamul renk ve ORTA beden üzerinden hesaplanıyordu (v1.568 temsili beden); hangisi olduğu yazmıyordu. Artık üstte seçilir.
  const [maliyetRenk, setMaliyetRenk] = useState("");
  const [maliyetBeden, setMaliyetBeden] = useState("");
  // Düzen ikonu üst şeritte (v1.530.0): sekme düzenini ve (Stok sekmesinde) blok düzenini açar.
  const sekmeAcRef = useRef(null);
  // DÜZENLEME BAŞLANGICINDAKİ KAYIT (v1.640.0, denetim): form açıkken başka cihazın değişikliği tazelemeyle (v1.611)
  // gelirse kayıt nesnesi değişir; Kaydet o değişikliği uyarısız ezmesin — sorulur. Referans karşılaştırması: tazeleme
  // ve her yazma yeni nesne üretir.
  const duzenlemeKaynagiRef = React.useRef(null);
  const stokAcRef = useRef(null);
  const stokKontrolRef = useRef(null);
  const duzenBaglami = React.useContext(EkranDuzeniBaglami);
  // BEDEN ETİKETİ BASMA (22 Eylül, v1.413.0 — kullanıcı: "o düğmeyi ekle ve seçili bedenler için
  // toplu basım da koy"). Depoda okutulan asıl etiket beden etiketi; Barkodlar sekmesinde kodlar
  // görünüyordu ama basılamıyordu. Seçim varyantın KİMLİĞİYLE (renk|beden) tutuluyor, sıra
  // numarasıyla değil: varyant eklenip silinince sıra kayar ve yanlış etiket basılırdı.
  const [seciliEtiketler, setSeciliEtiketler] = useState([]);
  const [etiketKopya, setEtiketKopya] = useState(1);
  const etiketKimlik = (v) => `${v.renk || ""}|${v.beden || ""}`;
  // Tek etiketin gövdesi — tek basım da toplu basım da buradan geçiyor ki iki yerde iki farklı
  // etiket çıkmasın.
  const bedenEtiketiGovde = (v, kod) => `
    <div style="font-size:20px;font-weight:700;line-height:1.1">${product.ad}</div>
    <div style="font-size:11px">${olcuMetni([v.renk, v.beden])}</div>
    ${barkodSvg(kod, { birim: 2, yukseklik: 30 })}
  `;
  const barkodluVaryantlar = (product.variants || []).filter((v) => varyantinBarkodu(product, v, barkodTanimlari));
  // Satır (renk adı) RENKSİZ mi — KİMLİKLE (v1.744.76): adı yer tutucu ve o adlı hiçbir varyantın kimliği bir tanıma çıkmıyorsa. Gerçek
  // "Standart" kaydına bağlı satır renksiz değildir: adıyla ve kaydın kodlarıyla gösterilir, "Renksiz varyanta renk ata" ona açılmaz.
  const renksizSatir = (r) => !olcuGoster(r) && !(product.variants || []).some((v) => kodEsit(v.renk || "", r || "") && String(v.renkId || "").trim());
  // Kimliği dolu ama tanımda bulunamayan yer tutucu adlı satır (v1.744.78): renksiz de kayıtlı da değil — kod yazılmaz, uyarı gösterilir.
  const kimligiBulunamayanSatir = (r) => !olcuGoster(r) && (product.variants || []).some((v) => kodEsit(v.renk || "", r || "") && renkKimligiDogrulanamaz(v, barkodTanimlari));
  const bedenEtiketiBas = (varyantlar, kopya = 1) => {
    const etiketler = [];
    varyantlar.forEach((v) => {
      const kod = varyantinBarkodu(product, v, barkodTanimlari);
      if (!kod) return;   // kodu olmayan varyantın etiketi basılmaz (yanlış mala bağlanmasın)
      for (let i = 0; i < Math.max(1, Math.min(20, kopya)); i++) etiketler.push(bedenEtiketiGovde(v, kod));
    });
    if (etiketler.length) etiketYazdir(etiketler, { genislikMM: 60, yukseklikMM: 40 });
  };
  // Reçete şablonu seçimi (21 Eylül).
  const [sablonSecim, setSablonSecim] = useState("");
  const [kopyaKaynak, setKopyaKaynak] = useState("");
  const [receteAraclariAcik, setReceteAraclariAcik] = useState(false);   // şablon/kopya araçları açılır (v1.565.0)   // "Başka stoktan reçete çek" (v1.564.0)
  // Fiyat grubu ekleme satırı (21 Eylül).
  const [fgSecim, setFgSecim] = useState("");
  const [fgFiyat, setFgFiyat] = useState(""); // "stok" | "recete" | "fiyat" | "siparisler"
  const [hareketKaynakFiltre, setHareketKaynakFiltre] = useState("Tümü");
  // Stok hareketleri düz bir tablo değil, fiş kartları listesi. Bu yüzden "sütun filtre satırı"
  // yerine, aynı işi gören alan bazlı bir filtre şeridi kullanılıyor: her kutu tek bir alanı süzer.
  const [hareketFiltre, setHareketFiltre] = useState({ fis: "", tarih: "", cari: "" });
  const hareketFiltreAktif = Object.values(hareketFiltre).some((v) => String(v).trim() !== "");
  // Stok Hareketleri listesinde HER fiş varsayılan olarak KAPALI (sadece başlık satırı) gelir — çok
  // satırlı, uzun bir liste yerine, kullanıcı hangi fişin renk×beden matrisini görmek istiyorsa başlığa
  // tıklayıp açar. Aynı anda sadece TEK bir fiş açık tutulur (tek anahtar, dizi değil).
  // Fiş matrisleri VARSAYILAN OLARAK AÇIKTIR; burada KAPATILANLARIN anahtarları tutulur.
  // Tek bir "açık olan" değeri tutmak, ikinci bir fiş kapatıldığında ilkini geri açardı —
  // kullanıcı birkaç fişi birlikte daraltmak isteyebilir.
  const [kapaliFisler, setKapaliFisler] = useState(() => new Set());
  const fisKapatToggle = (key) => setKapaliFisler((onceki) => {
    const yeni = new Set(onceki);
    if (yeni.has(key)) yeni.delete(key); else yeni.add(key);
    return yeni;
  });
  const [urunSilOnay, setUrunSilOnay] = useState(false);
  // A3-R2 (v1.744.904): yeni satırın prosesi KİMLİKLE seçilir (seçenek değeri = Tanımlar kaydının kimliği; ad yalnız gösterim ve
  // satırdaki `proses` alanı için kaydın adından okunur). Birim de hammaddenin birimine uyan Tanımlar birimlerinden kimlikle seçilir.
  const [seciliProsesId, setSeciliProsesId] = useState("");
  const [rBirimId, setRBirimId] = useState("");
  // Birim kayıtları sunucunun birim tablosundan (158 useStk2Birimler) — Tanımlar'daki birim listesi ayrı kimlik uzayıdır, reçetede kullanılmaz.
  const stk2BirimDurumu = useStk2Birimler();
  const receteBirimKayitlari = (stk2BirimDurumu && stk2BirimDurumu.liste) || [];
  const prosesKayitlariKart = receteProsesKayitlari(tanimlarProsesler, tanimlarAraProsesler);
  const seciliProsesKayit = prosesKayitlariKart.find((p) => p.id === seciliProsesId) || null;
  const seciliProses = seciliProsesKayit ? seciliProsesKayit.ad : "";
  const [rAciklama, setRAciklama] = useState("");
  const [rPozisyonFiltre, setRPozisyonFiltre] = useState("Tümü"); // "Tümü" | 1 | 2 | 3 ...
  const [yeniHammaddeRenkGiris, setYeniHammaddeRenkGiris] = useState(null); // hangi eşleşme kutusunun yanında açık: "tumu" | "1" | "2" ... | null
  const [yeniHammaddeRenkAdi, setYeniHammaddeRenkAdi] = useState("");
  const [tumModellerRenk, setTumModellerRenk] = useState("");
  const [topluUygulamaBilgi, setTopluUygulamaBilgi] = useState("");
  const [tumBedenlerBeden, setTumBedenlerBeden] = useState("");
  const [topluBedenBilgi, setTopluBedenBilgi] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [addingRenk, setAddingRenk] = useState(false);
  // Renksiz varyanta renk ata (v1.744.73): "yeni renk ekle"den AYRI panel; seçilen renk adı ve (listeden seçildiyse) kaydın kimliği.
  const [renksizAta, setRenksizAta] = useState(null);
  const [yeniModelRengiModu, setYeniModelRengiModu] = useState(false); // 2. sistem: tanımlı listede yoksa, kaç-renk mantığıyla yeni Model Rengi oluştur
  const [renkEkleSayisi, setRenkEkleSayisi] = useState(1);
  const [yeniTekliRenkGiris, setYeniTekliRenkGiris] = useState(false);
  const [ymrPozisyonSecimleri, setYmrPozisyonSecimleri] = useState({}); // { [pozisyon]: renkAdi }
  const [stokMatrisAcik, setStokMatrisAcik] = useState(false); // "Renkler ve Bedenler" tek başlık altında tüm matris
  // RENK LİSTESİ ARAMASI (v1.645.6 — kullanıcı: "renkler arttıkça ekran uzuyor, arama filtre olsun"): ad, ton kodu ya
  // da barkod renk koduyla süzer. Kart değişince sıfırlanmaz; aynı kartta açıp kapamak aramayı korur.
  const [stokRenkArama, setStokRenkArama] = useState("");
  // HAMMADDEDE ALIŞ'LA AÇILIR (v1.594.0 — kullanıcı: "Fort Bombe fiyatlar tanımlı ama 350 ₺ çekiyor"): sekme hep SATIŞ'la
  // açılıyordu; kullanıcı hammaddenin renk fiyatlarını satışa yazdı, maliyet ALIŞ'ı okuyup kart fiyatına (350) düştü.
  // Hammaddenin günlük işi alış fiyatıdır; mamulde satış.
  const [fkTip, setFkTip] = useState(product.kategori === "Mamul" ? "Satış" : "Alış"); // "Alış" | "Satış"
  const [fkKapsam, setFkKapsam] = useState("renkBeden"); // "renkBeden" | "fiyatGrubu" | "cari"
  const [fkRenk, setFkRenk] = useState("");
  const [fkBeden, setFkBeden] = useState("");
  const [fkGrupId, setFkGrupId] = useState("");
  const [fkCariId, setFkCariId] = useState("");
  const [fkFiyat, setFkFiyat] = useState("");
  // PARA BİRİMİ (v1.481.0 — kullanıcı: "fiyatlandırmada para birimi olsun, daha anlaşılır fiyat
  // girelim"). Kural `paraBirimi` taşıyabiliyordu (fiyatBul okuyor, 21 Eylül) ama ekran hiç yazmıyor ve
  // her yerde "₺" gösteriyordu — dolarla alınan derinin 0,18 $'lık renk fiyatı TL sanılıyordu. Seçim
  // Alış/Satış sekmesi değişince kartın o taraftaki para birimine döner (en olası birim).
  const kartPb = (tip) => alisPbKodu({ alisParaBirimi: tip === "Alış" ? product.alisParaBirimi : product.satisParaBirimi });
  // FİYATLANDIRMA PARA BİRİMİ KALICI (v1.485.0). Kullanıcı: "P.birimi üstten değişince bedenler
  // değişmiyor ve kapatınca eski halini alıyor." Seçim yalnız ekran durumuydu: kart kapanınca kartın
  // alış/satış birimine dönüyordu. Artık ürüne yazılıyor (`fiyatParaBirimi: { Satış, Alış }`); yoksa
  // kartın birimi. v1.575.0: üst seçici kalktı, birim her fiyat kutusunun yanında (bkz. `fkKutuPb`).
  const fkPbVarsayilan = (tip) => ((product.fiyatParaBirimi || {})[tip]) || kartPb(tip);
  const [fkParaBirimi, setFkParaBirimi] = useState(() => fkPbVarsayilan("Satış"));
  // SATIR BAŞINA PARA BİRİMİ (v1.575.0 — kullanıcı: "Fiyat kurlarda sıkıntı var. Üstteki kurlara gerek yok, her satırın
  // yanına p.birimi girilsin"). Üstteki tek seçici + "hepsi ₺ olsun mu" şeridi kalktı; her fiyat kutusunun yanında kendi
  // birimi seçilir. Kayıtlı fiyatta birim değişince kural o birimle (rakam aynı) yazılır; boş kutuda seçilen birim
  // (`fkKutuPb[veri]`) fiyat yazılınca kullanılır. `fkParaBirimi` artık yalnız YENİ kutuların varsayılanı: son kaydedilen
  // birim (ürüne `fiyatParaBirimi` olarak aynı yazımda kaydedilir).
  const [fkKutuPb, setFkKutuPb] = useState({});
  // Renk+Beden matrisinde bir satırı (renk) ya da sütunu (beden) "tek fiyat"a kilitleyip kilitlemediğimizi
  // tutar — kilitliyken o satır/sütunun tüm hücreleri yerine TEK bir ortak fiyat kutusu kullanılır.
  // TEK FİYAT VARSAYILAN AÇIK (kullanıcı, 17 Eylül: "varsayılanda renk beden için aynı fiyat
  // işaretli gelsin; özellikle renk veya bedene fiyat verilecekse farklı girilen satırlara değer
  // girilsin"). En sık durum: bütün renkler aynı fiyat. Matris boş açılınca kullanıcı 5 renk × 5
  // beden = 25 hücreyi tek tek dolduruyordu. Artık her renk satırı "tek fiyat" kipinde başlıyor,
  // farklılaştırmak isteyen o satırın kilidini açıyor.
  //
  // `null` = "kullanıcı henüz dokunmadı" → varsayılan AÇIK. Kullanıcı kapattığında `false` yazılıyor
  // ve o satır kilitsiz kalıyor; boş nesne kullansaydık "hiç dokunulmamış" ile "kapatılmış" aynı
  // görünürdü.
  const [fkTekFiyatRenkler, setFkTekFiyatRenkler] = useState({});
  const tekFiyatRenkAcikMi = (r) => (fkTekFiyatRenkler[r] === undefined ? true : !!fkTekFiyatRenkler[r]);
  const [fkTekFiyatBedenler, setFkTekFiyatBedenler] = useState({});
  // TÜMÜ TEK FİYAT + RENK GRUPLARI (v1.576.0 — kullanıcı: "Sağ en altta tik koyalım, ona tıklayınca tüm renk bedenler aynı
  // fiyat olsun; fiyatta gruplandırma olsun — deri stokta süet renkler hep aynı fiyat olacak şekilde setleri ayrı gruplayıp
  // fiyatlandıralım"). İkisi de YENİ bir kural türü değil: seçilen renklerin hepsine aynı "renk" kuralı yazılır (fiş tarafı
  // `fiyatBul` hiç değişmez, öncelik aynı: Renk+Ölçü > Renk > Ölçü > Genel). Grup = ürünün `fiyatRenkGruplari`
  // ([{ id, ad, renkler }], Alış/Satış ortak; şema dışı → `ek`); grubun fiyatı üyelerinin ORTAK renk fiyatından okunur.
  const [fkTumuTek, setFkTumuTek] = useState(undefined);
  const [fkTumuPb, setFkTumuPb] = useState(null);
  const [fkGrupForm, setFkGrupForm] = useState(null);   // { id?, ad, renkler: [] }
  const [fkGrupPb, setFkGrupPb] = useState({});
  const [asortiForm, setAsortiForm] = useState(null);   // { renk, asortiId } — asorti barkodu ekleme (v1.579.0)
  const [showFiyatGecmisi, setShowFiyatGecmisi] = useState(false);
  const [addingBeden, setAddingBeden] = useState(false);
  // "SUNUCUYA KAYDEDİLMEDİ" İŞARETİ (v1.744.55): sunucunun reddettiği ya da köprünün kimlik yüzünden göndermediği varyant satırı
  // kartta normal kaydedilmiş gibi durmasın. Ret deposu (045) değişince kart yeniden çizilir.
  const [, retYenile] = useState(0);
  useEffect(() => kimlikReddiDinle(() => retYenile((x) => x + 1)), [retYenile]);
  const [serbestOlcuGiris, setSerbestOlcuGiris] = useState(false);
  const [newRenk, setNewRenk] = useState("");
  // TANIMSIZ RENK SORUSU (v1.555.0): yazılan renk tanımlarda yoksa "ortak renk açılsın mı?" — { ad, renkKodu }.
  const [renkAcSorusu, setRenkAcSorusu] = useState(null);
  const [newBeden, setNewBeden] = useState("");
  const [rHammaddeId, setRHammaddeId] = useState("");
  const [rMap, setRMap] = useState({}); // { [mamulRenk]: hammaddeRenk }
  // GEÇMİŞTEN GELEN EŞLEŞME İŞARETİ (v1.480.0): { [mamulRenk]: { [pozisyon]: true } }. Otomatik doldurma
  // geçmiş reçetelerden geldiyse kırmızı "kontrol edin" uyarısı; kullanıcı o seçiciye dokununca kalkar.
  // Kaydetmeyi ENGELLEMEZ (kullanıcı: "müdahale edilmeden kaydedilenler olsun").
  const [rGecmis, setRGecmis] = useState({});
  const [rBedenEslesme, setRBedenEslesme] = useState({}); // { [mamulBeden]: hammaddeBeden } — tüm renkler için ortak
  const [rMiktar, setRMiktar] = useState(""); // tüm renk/bedenler için ortak miktar
  // AMBALAJ SATIRI DEĞİŞKEN Mİ — reçete satırı bazında.
  //
  // Eskiden karar tümüyle ürünün malzeme tipine bağlıydı: tipi "Ambalaj" olan HER hammadde,
  // her reçetede otomatik olarak "rengi siparişte seçilir" davranıyordu. Ama ambalaj tipinde
  // birden çok malzeme tanımlanıyor ve hepsinin siparişten renk alması istenmiyor: kimi kutu
  // müşteriye göre değişir (değişken), kimi ambalaj malzemesi ise modelin sabit parçasıdır
  // (koruyucu poşet, kurutucu). Bu yüzden karar artık SATIR bazında veriliyor.
  //
  // Varsayılan `true`: eski satırlarda bu alan yok ve onların bugünkü davranışı "değişken".
  const [rAmbalajDegisken, setRAmbalajDegisken] = useState(true);
  // DEĞİŞKEN ambalaj satırında siparişte SEÇİLEBİLECEK renkler. Boş = hepsi.
  // Eskiden sipariş ekranı stoktaki BÜTÜN ambalaj renklerini listeliyordu; o modelde hiç
  // kullanılmayan kutular da listede çıkıyor ve yanlış seçime davetiye oluyordu.
  const [rAmbalajRenkler, setRAmbalajRenkler] = useState([]);

  const renkler = Array.from(new Set(product.variants.map((v) => v.renk)));
  const bedenler = bedenSirala(Array.from(new Set(product.variants.map((v) => v.beden))));
  // Toplama sırasında da birikme olur; gösterilen değer ayrıca yuvarlanır.
  const total = stokYuvarla(product.variants.reduce((sum, v) => sum + v.miktar, 0));
  const alisFiyati = product.alisFiyati || 0;
  // Alış fiyatı EKSİK mi (null / boş; B-1c, 1.744.951): kartta "fiyat eksik" yazılır, kâr hesaplanmaz (eksik 0 sayılmaz).
  const alisEksik = product.alisFiyati === null || product.alisFiyati === "";
  // GİZLİ ≠ 0 (956, 7a ekran ölçümü D-1e): fiyat görme izni olmayan oturuma sunucu kart fiyatını HİÇ göndermez (anahtar yok + `gizliAlanlar`).
  // `|| 0` onu "Alış: 0.00 TRY" diye basıyordu. Gizliyse "gizli"; kâr, kâr marjı ve stok / hammadde değeri de türetilmez (gizli fiyattan
  // hesaplanmış bir rakam fiyatı geri verir ya da yanlış 0 gösterir).
  const alisGizli = finansKartFiyatGizliMi(product, "alisFiyati");
  const satisGizli = finansKartFiyatGizliMi(product, "satisFiyati");
  const satisFiyati = product.satisFiyati || 0;
  const alisBirimi = product.alisParaBirimi || "₺";
  const satisBirimi = product.satisParaBirimi || "₺";
  // KÂR YALNIZCA AYNI PARA BİRİMİNDE HESAPLANIR. Dolarla alınıp euroyla satılan bir üründe
  // "satış - alış" bir sayı verir ama anlamı yoktur. Çevirmek de doğru değil: kur ürün kartında
  // yok ve hangi günün kuru olduğu belirsiz. Yanlış bir kâr göstermektense hiç göstermemek daha
  // iyi.
  const birimlerAyni = alisBirimi === satisBirimi;
  const kar = satisFiyati - alisFiyati;
  const karMarji = (birimlerAyni && satisFiyati > 0 && !alisEksik && !alisGizli && !satisGizli) ? Math.round((kar / satisFiyati) * 100) : null;
  const stokDegeri = total * satisFiyati;

  const isMamul = product.kategori === "Mamul";
  // Mamul ürünlerde renk seçimi hem Mamul hem Hammadde renk havuzundan beslenir (Tanımlar'daki Model
  // Rengi sistemi zaten Hammadde renklerinden kombinasyon kuruyor). Hammadde ürünlerde ise davranış
  // değişmedi: sadece Hammadde renkleri, varsa malzeme tipine göre daraltılmış.
  const eklenebilirRenkler = isMamul
    ? Array.from(
        new Map(
          tanimlarRenkler
            .filter((r) =>
              !renkler.includes(r.ad) &&
              !kombinasyonEtiketiFormatindaMi(r.ad)
              // TEK RENK HAVUZU (9g, 13 Eylül): mamul rengi = stok renginin kendisi ya da stok
              // renklerinin kombinasyonu (model rengi). Ayrı "Mamul rengi" listesi kalktı.
            )
            .map((r) => [r.id || r.ad, r])
        ).values()
      )
    : tanimlarRenkler.filter(
        (r) => !renkler.includes(r.ad)
          && renkTipeUygunMu(r, product.malzemeTipi)
          && !kombinasyonEtiketiFormatindaMi(r.ad)
      );
  // Renk seçeneğinin etiketi: ad; Tanımlar'da aynı adda başka kayıt da varsa kod ile (yoksa kimliğin son dört hanesiyle) ayırt edilir.
  const kartRenkEtiketi = (r) => ((tanimlarRenkler || []).filter((x) => kodEsit(x.ad, r.ad)).length > 1
    ? `${r.ad} — Renk · ${r.kod || r.barkodKodu ? `kod ${r.kod || r.barkodKodu}` : `no ${String(r.id).slice(-4)}`}` : r.ad);
  const eklenebilirKombinasyonlar = (tanimlarKombinasyonlar || [])
    .map((k) => ({
      ...k,
      etiket: `${k.kod} - ${k.renkIdler.map((id) => ((tanimlarRenkler.find((r) => r.id === id) || {}).ad || "?")).join("/")}`,
    }))
    .filter((k) => !renkler.includes(k.etiket));
  const olcuTipi = product.olcuTipi || "Beden";
  // EKLEME SIRASINDAKİ tip, ürünün varsayılan tipinden AYRI tutulur.
  //
  // Ürünün `olcuTipi` alanı bir varsayılandır, katı bir kural değil: bir kutu hem "Bot/Standart"
  // gibi boyut hem de beden taşıyabiliyor. Ekleme düğmesini ürünün tipine kilitlemek, kullanıcıyı
  // ürünün tipini değiştirmeye zorluyordu — o da mevcut varyantların görünmesini bozardı.
  //
  // Mamulde ayrım yok: ayakkabı her zaman bedenlidir.
  const [eklemeOlcuTipi, setEklemeOlcuTipi] = useState(olcuTipi);
  const eklenebilirBedenler = tanimlarBedenler.filter((b) => {
    if (bedenler.includes(b.ad) || (b.tip || "Beden") !== eklemeOlcuTipi) return false;
    // Hammadde ölçü kullanımı belirlenmişse (v1.744.116) yalnız o türün kayıtları (sunucu KR120 ile aynı kural).
    if (!hyOlcuTuruUygunMu(product, b.tip || "Beden")) return false;
    if (olcuTipi !== "Boyut") return true;
    // MAMUL yalnızca TİPSİZ (Genel) ölçüleri kullanır. "170 GR" takviye bezine, "16 cm" bağcığa
    // ait bir ölçüdür; bir ayakkabı modelinde listelenmesi anlamsızdı.
    // Önceki kural mamulü süzmeden GEÇİRİYORDU (tam tersi) — hata buradaydı.
    if (product.kategori === "Mamul") return olcuTipleri(b).length === 0;
    return olcuTipeUygunMu(b, product.malzemeTipi);
  });

  function getQty(renk, beden) {
    const v = product.variants.find((v) => v.renk === renk && v.beden === beden);
    return v ? v.miktar : 0;
  }

  function getMinStok(renk, beden) {
    const v = product.variants.find((v) => v.renk === renk && v.beden === beden);
    return v && v.minStok != null ? v.minStok : 0;
  }

  function editAc() {
    setEditForm({
      ad: product.ad,
      stokKodu: product.stokKodu || "",
      birim: product.birim,
      minStokTumu: "",
      olcuTipi: product.olcuTipi || "Beden",
      renkBasligi: renkBasligi(product),
      // KDV oranı (v1.496.0): "" = Tanımlar'daki varsayılan.
      kdvOrani: product.kdvOrani != null && product.kdvOrani !== "" ? String(product.kdvOrani) : "",
      // Eksik / okunmamış alış fiyatı kutuda BOŞ başlar (önceden "0" yazıyordu; değiştirilmeden kaydedilince eksik fiyat 0 oluyordu — B-1c).
      alisFiyati: product.alisFiyati === undefined || product.alisFiyati === null || product.alisFiyati === "" ? "" : String(product.alisFiyati),
      alisParaBirimi: product.alisParaBirimi || "₺",
      satisParaBirimi: product.satisParaBirimi || "₺",
      satisFiyati: String(satisFiyati),
      tedarikciId: product.tedarikciId || "",
      tedarikciKodu: product.tedarikciKodu || "",
      satinAlinan: !!product.satinAlinan,
      varsayilanProses: product.varsayilanProses || "",
      malzemeTipi: product.malzemeTipi || "",
      ozelKodlar: { ...(product.ozelKodlar || {}) },
    });
    duzenlemeKaynagiRef.current = product;
    setShowEdit(true);
  }

  function editKaydet() {
    const duzenlenenAd = editForm.ad.trim();
    if (!duzenlenenAd) { showToast("Ürün adı boş olamaz"); return; }
    if (duzenlemeKaynagiRef.current && duzenlemeKaynagiRef.current !== product
      && !window.confirm("Bu ürün siz düzenlerken başka yerden (başka cihaz ya da pencere) değişti. Girdiğiniz alanlar o değişikliğin üstüne yazılsın mı?")) return;
    // Kendisi hariç, aynı ada sahip başka ürün var mı? (Ad değiştirirken de mükerrer oluşamamalı.)
    const adCakismasi = (tumUrunler || []).find(
      (p) => p.id !== product.id && urunAdiAnahtari(p.ad) === urunAdiAnahtari(duzenlenenAd)
    );
    if (adCakismasi) {
      showToast(`"${adCakismasi.ad}" adında bir ürün zaten var — farklı bir ad girin`);
      return;
    }
    const duzenlenenKod = (editForm.stokKodu || "").trim();
    const kodCakismasi = duzenlenenKod && (tumUrunler || []).find((p) => p.id !== product.id && stokKoduAnahtari(p.stokKodu) === stokKoduAnahtari(duzenlenenKod));
    if (kodCakismasi) { showToast(`"${duzenlenenKod}" stok kodu "${kodCakismasi.ad}" ürününde kullanılıyor`); return; }
    // ALIŞ FİYATI (B-1c, 1.744.951; 035 `alisFiyatiGirdisiCoz`): boş → null (eksik), 0 → 0; eksi / bozuk sessizce 0'a çekilmez — kayıt yok.
    const duzenlenenAlis = alisFiyatiGirdisiCoz(editForm.alisFiyati);
    if (duzenlenenAlis.hata) { showToast(duzenlenenAlis.hata); return; }
    const fields = {
      ad: editForm.ad.trim(),
      stokKodu: duzenlenenKod || null,
      birim: editForm.birim,
      olcuTipi: editForm.olcuTipi,
      // "Renk" varsayılanı kayda yazılmaz (boş = Renk); eski kayıtlarla aynı görünür.
      renkBasligi: ((editForm.renkBasligi || "").trim() === "Renk" ? "" : (editForm.renkBasligi || "").trim()),
      // Yalnız seçildiyse ya da önceden varsa yazılır: `kdv_orani` sütunu `kdv-orani.sql` ile açılıyor;
      // oranı olmayan ürünler bu alanı hiç taşımasın ki SQL çalıştırılmadan onların kaydı etkilenmesin.
      ...((editForm.kdvOrani || "") !== "" || (product.kdvOrani != null && product.kdvOrani !== "")
        ? { kdvOrani: (editForm.kdvOrani || "") === "" ? null : Number(editForm.kdvOrani) } : {}),
      alisFiyati: duzenlenenAlis.deger,
      alisParaBirimi: editForm.alisParaBirimi,
      satisParaBirimi: editForm.satisParaBirimi,
      satisFiyati: Math.max(0, parseFloat(editForm.satisFiyati) || 0),
      tedarikciId: editForm.tedarikciId || "",
      // TEDARİKÇİ KODU (v1.744.370): tedarikçisiz kartta kod anlamsız (kimin numarası?) — boş yazılır. Alan yalnız kod girildiyse ya
      // da önceden varsa gönderilir: hiç kodu olmayan kartların kaydına (ve `ek`ine) yeni bir alan eklenmesin.
      ...((editForm.tedarikciKodu || "").trim() || product.tedarikciKodu
        ? { tedarikciKodu: editForm.tedarikciId ? (editForm.tedarikciKodu || "").trim() : "" } : {}),
      varsayilanProses: editForm.varsayilanProses,
      ozelKodlar: editForm.ozelKodlar,
    };
    // Malzeme tipi yalnızca HAMMADDE için anlamlı. Mamulde de yazsaydık, kategori sonradan
    // değiştiğinde ortada sahibi olmayan bir alan kalırdı.
    if (product.kategori === "Hammadde") fields.malzemeTipi = editForm.malzemeTipi || "";
    // SATIN ALINAN ÜRÜN (v1.744.29): yalnız mamulde; işaret hiç kullanılmamış üründe alan yazılmaz (kayıt gereksiz değişmesin).
    if (isMamul && (editForm.satinAlinan || product.satinAlinan)) fields.satinAlinan = !!editForm.satinAlinan;
    if (editForm.minStokTumu !== "") {
      const yeniMin = parseFloat(editForm.minStokTumu) || 0;
      fields.minStok = yeniMin;
      fields.variants = product.variants.map((v) => ({ ...v, minStok: yeniMin }));
    }
    onUrunGuncelle(product.id, fields);
    // MALZEME TİPİ SONRADAN DEĞİŞİNCE RENKLER DE O TİPE (v1.691, kullanıcı: "stok hangi malzeme tipinde ise renk o
    // malzeme tipi olsun, sonradan malzeme tipi değiştirmede de"). Renk eklerken bağ zaten kuruluyordu (v1.471);
    // tip değişince ürünün mevcut renkleri yeni tipe EKLENİR (eski tip silinmez — başka ürün kullanıyor olabilir).
    if (fields.malzemeTipi && fields.malzemeTipi !== (product.malzemeTipi || "") && onRenkleriTipeBagla) {
      const adlar = Array.from(new Set((product.variants || []).map((v) => v.renk).filter((r) => olcuGoster(r))));
      if (adlar.length) onRenkleriTipeBagla(adlar, fields.malzemeTipi);
    }
    setShowEdit(false);
    setEditForm(null);
  }

  const hammaddeUrunler = (tumUrunler || []).filter((p) => p.kategori !== "Mamul" && p.id !== product.id);
  const seciliHammadde = hammaddeUrunler.find((p) => p.id === rHammaddeId);

  // Seçili ambalaj hammaddesinin bütün renkleri — seçenek listesi ve "hepsi mi" kontrolü için.
  function ambalajRenkleriTumu() {
    if (!seciliHammadde) return [];
    return Array.from(new Set((seciliHammadde.variants || []).map((v) => v.renk).filter(Boolean)));
  }

  function hammaddeBedenleriTumu() {
    if (!seciliHammadde) return [];
    return bedenSirala(Array.from(new Set(seciliHammadde.variants.map((v) => v.beden))));
  }

  // Ortak kural (012 `urunBedensizMi`/`urunRenksizMi`, v1.493.0): yalnız tek "Standart" bedenli değil,
  // bedeni BOŞ kayıtlı ya da hiç varyantı olmayan hammadde de bedensiz/renksiz.
  function hammaddeBedensizMi() {
    return urunBedensizMi(seciliHammadde);
  }
  function hammaddeRenksizMi() {
    return urunRenksizMi(seciliHammadde);
  }

  // Mamul rengin kaç "pozisyonu" (Model Rengi kombinasyonundaki tekil renk sayısı) olduğunu hesaplar.
  // Kombinasyon değilse (tekli/normal renk) her zaman 1 döner.
  function pozisyonSayisi(mamulRenk) {
    let n = 0;
    while (kombinasyonRengiCoz(mamulRenk, n + 1)) n++;
    return n || 1;
  }

  function hammaddeSec(id, prosesZorla) {
    const oncekiProses = seciliProses; // setSeciliProses aşağıda — sonrasında okunursa eski değer gelir

    setRHammaddeId(id);
    // Hammadde değişince eşleşmeler baştan kurulur; toplu seçim kutusunda eski rengin yazılı kalması
    // "bu renk uygulanmış" izlenimi verir ve yanıltır.
    setTumModellerRenk("");
    setTopluUygulamaBilgi("");
    setTumBedenlerBeden("");
    setTopluBedenBilgi("");
    // Ambalaj seçenekleri hammaddeye özgü: önceki hammaddenin renkleri yenisinde anlamsız.
    // VARSAYILAN: malzeme tipi "Ambalaj" olan üründe "değişken", diğerlerinde "sabit". Tip artık
    // yalnızca varsayılanı belirliyor, kararı değil — kullanıcı her satırda değiştirebilir.
    const yeni = hammaddeUrunler.find((p) => p.id === id);
    setRAmbalajDegisken(ambalajUrunuMu(yeni));
    setRAmbalajRenkler([]);
    const h = yeni;
    if (!h) { setRMap({}); setRGecmis({}); setRBedenEslesme({}); setRMiktar(""); return; }
    // PROSES SEÇİMİ KORUNUR.
    //
    // Önceden hammadde seçilince proses, o hammaddenin varsayılanıyla EZİLİYORDU. Kullanıcı
    // üstte "Kesim" seçip sonra bir hammadde seçtiğinde, hammaddenin varsayılanı boşsa seçim
    // sıfırlanıyor ve satır "Belirtilmemiş" grubuna düşüyordu — üstte proses seçmenin sebebi
    // tam da bu satırın hangi proseste tüketileceğini söylemekken.
    //
    // Artık varsayılan yalnızca kullanıcı HENÜZ SEÇİM YAPMAMIŞSA uygulanır; yapılmışsa
    // dokunulmaz. Hammaddenin varsayılanı bir öneridir, kullanıcının kararının üstüne yazamaz.
    // A3-R2: hammaddenin varsayılan prosesi (adla saklı) yalnız ÖNERİ — Tanımlar'da tek kayda çıkıyorsa seçici o kayda konur ve kullanıcı
    // ekranda görür; kayda yazılan, seçicinin kimliğidir. Belirsiz / yoksa seçici boş kalır (tahmin yok).
    if (h.varsayilanProses) setSeciliProsesId((onceki) => {
      if (onceki) return onceki;
      const a = prosesKayitlariKart.filter((p) => kimlikAdAnahtari(p.ad) === kimlikAdAnahtari(h.varsayilanProses));
      return a.length === 1 ? a[0].id : "";
    });
    // Birim: hammaddenin birimine uyan Tanımlar birimleri; tek aday seçili gelir (görünür), birden çoksa boş — kullanıcı seçer.
    { const ba = receteBirimAdaylari(receteBirimKayitlari, h.birim); setRBirimId(ba.length === 1 ? ba[0].id : ""); }
    setRMiktar("");

    const normalize = (s) => (s || "").trim().toLocaleLowerCase("tr-TR");

    // OTOMATİK EŞLEŞME KURALI (hem renk hem beden için aynı sıra):
    //   1. İsim eşleşmesi — mamulün 38 numarası hammaddenin 38'ine, "Siyah" mamul rengi
    //      hammaddenin "Siyah"ına bağlanır.
    //   2. "Standart" — hammaddede Standart varsa ona bağlanır. Çelikli taban, tokа, tutkal gibi
    //      pek çok hammadde renksiz/ölçüsüz tutulur ve "Standart" tek değer olarak girilir; bunları
    //      her seferinde elle eşleştirmek gereksiz bir adımdı ve unutulduğunda reçete satırı hiç
    //      oluşmuyordu (sessiz başarısızlık).
    //   3. Tek seçenek — hammaddede yalnızca BİR renk/beden varsa seçim zaten belirsiz değildir,
    //      o değer kullanılır. ("New Diamond" tek renkli bir kutu ise onu seçmemek anlamsız.)
    //   4. Hiçbiri tutmazsa boş bırakılır ve kullanıcı elle seçer.
    const otomatikEsle = (hedef, adaylar) => {
      const isim = adaylar.find((a) => normalize(a) === normalize(hedef));
      if (isim) return isim;
      const standart = adaylar.find((a) => normalize(a) === "standart");
      if (standart) return standart;
      if (adaylar.length === 1) return adaylar[0];
      return "";
    };

    const hBedenlerTumu = bedenSirala(Array.from(new Set((h.variants || []).map((v) => v.beden))));
    const bedensiz = urunBedensizMi(h);
    const bedenEslesme = {};
    if (bedensiz) {
      // Tek "Standart" bedeni olan hammadde, tüm mamul bedenleri için ortak tek satır üretir.
      bedenEslesme["_all_"] = "Standart";
    } else {
      bedenler.forEach((mb) => { bedenEslesme[mb] = otomatikEsle(mb, hBedenlerTumu); });
    }
    setRBedenEslesme(bedenEslesme);

    // RENKSİZ HAMMADDE (v1.493.0): renk eşleştirmesi kurulmaz — satırlar "Standart" yer tutucusuyla
    // doğrudan üretilir (receteEkle). "Rengi kim belirlesin" (ambalaj) sorusu da anlamsız: sabit.
    if (urunRenksizMi(h)) {
      setRAmbalajDegisken(false);
      setRMap({});
      setRGecmis({});
      return;
    }
    // Her mamul renk için: kombinasyonsa HER POZİSYONU, kendi gerçek renk adıyla eşleştirir.
    // Kombinasyon değilse pozisyon 1 üzerinden aynı mantık uygulanır.
    // GEÇMİŞ (v1.480.0): isim birebir tutmazsa, daha önce reçetelerde bu mamul rengine hangi hammadde
    // rengi bağlandıysa o (`gecmisRenkOnerisi`) — "Standart"/tek seçenek kurallarından ÖNCE, çünkü
    // kullanıcının kendi kararı. Geçmişten gelenler işaretlenir (kırmızı uyarı).
    // Proses önceliği için o anki seçim (henüz yoksa hammaddenin varsayılanı). Proses sonradan değişirse
    // eşleşme yeniden kurulur (proses seçicisinin onChange'i).
    const prosesIcin = prosesZorla != null ? prosesZorla : (oncekiProses || h.varsayilanProses || "");
    const gecmisHarita = gecmisRenkEslesmeleri(tumUrunler);
    const yeniMap = {};
    const yeniGecmis = {};
    renkler.forEach((mr) => {
      const n = pozisyonSayisi(mr);
      yeniMap[mr] = {};
      for (let p = 1; p <= n; p++) {
        const pozisyonRengi = kombinasyonRengiCoz(mr, p) || mr; // kombinasyon değilse mr'in kendisi
        // Yeni mamul rengi ekleme / şablon ile AYNI kural (055 `hammaddeOtomatikRengi`, v1.744.100): renkli hammaddede renksize
        // kendiliğinden bağlanmaz. (Bu yol eskiden kendi `otomatikEsle`siyle "Standart"ı seçiyordu; artık ikisi ayrışamaz.)
        const c = hammaddeOtomatikRengi(h, pozisyonRengi, gecmisHarita, prosesIcin);
        if (c.gecmis) (yeniGecmis[mr] = yeniGecmis[mr] || {})[p] = true;
        yeniMap[mr][p] = c.renk;
      }
    });
    setRMap(yeniMap);
    setRGecmis(yeniGecmis);
  }

  function ortakBedenDegistir(mamulBeden, deger) {
    setRBedenEslesme({ ...rBedenEslesme, [mamulBeden]: deger });
  }

  // "Tüm bedenlere aynı hammadde bedeni": fermuar, bağcık, astar gibi hammaddelerde çok sık görülen
  // durum — mamulün 36..45 bedenleri varken hammaddenin tek bir ölçüsü kullanılır. Eskiden bunun için
  // her beden tek tek seçiliyordu; 10 bedenlik bir üründe 10 ayrı işlem demekti ve isim eşleşmesi
  // tutmadığında (36 ≠ "10") otomatik eşleşme de boş kalıyordu.
  // Kaç bedene yazıldığını döndürür ki kullanıcı sonucu görebilsin.
  function tumBedenleriTekBedeneBagla(hammaddeBeden) {
    if (!hammaddeBeden) return 0;
    const yeni = { ...rBedenEslesme };
    bedenler.forEach((mb) => { yeni[mb] = hammaddeBeden; });
    setRBedenEslesme(yeni);
    return bedenler.length;
  }

  function renkEslesmesiDegistir(mamulRenk, pozisyonNo, yeniHammaddeRenk) {
    setRMap({ ...rMap, [mamulRenk]: { ...(rMap[mamulRenk] || {}), [pozisyonNo]: yeniHammaddeRenk } });
    // Kullanıcı seçti: artık geçmiş önerisi değil, onun kararı — uyarı kalkar.
    setRGecmis((g) => ({ ...g, [mamulRenk]: { ...(g[mamulRenk] || {}), [pozisyonNo]: false } }));
  }
  const gecmistenMi = (mr, p) => !!((rGecmis[mr] || {})[p]);

  // "Tüm modelleri tek renge bağla": seçilen bir hammadde rengini, listedeki TÜM mamul renklerine
  // (ürünün tüm renk varyantlarına) tek seferde uygular. Aktif "Renk Pozisyonu" filtresine göre:
  // "Tümü" ise çoklu pozisyonlu her modelin TÜM pozisyonlarına, belirli bir pozisyon seçiliyse SADECE
  // o pozisyona uygulanır. Tekli (kombinasyonsuz) mamul renkler her durumda tek pozisyonuna (1) alır.
  function tumModelleriTekRengeBagla(hammaddeRenk) {
    if (!hammaddeRenk) return 0;
    let uygulanan = 0;
    const yeniRMap = { ...rMap };
    renkler.forEach((mr) => {
      const n = pozisyonSayisi(mr);
      const cokluPozisyon = n > 1;
      const mevcut = { ...(yeniRMap[mr] || {}) };
      if (cokluPozisyon) {
        if (rPozisyonFiltre === "Tümü") {
          for (let p = 1; p <= n; p++) mevcut[p] = hammaddeRenk;
          uygulanan++;
        } else if (Number(rPozisyonFiltre) <= n) {
          // Sayısal karşılaştırma: pozisyon filtresi select'ten METİN olarak gelebilir ve
          // "2" <= 3 karşılaştırması JavaScript'te beklenmedik sonuç verebilirdi.
          mevcut[Number(rPozisyonFiltre)] = hammaddeRenk;
          uygulanan++;
        }
      } else {
        mevcut[1] = hammaddeRenk;
        uygulanan++;
      }
      yeniRMap[mr] = mevcut;
    });
    setRMap(yeniRMap);
    setRGecmis({});   // toplu atama kullanıcının kararı
    return uygulanan;
  }

  // Reçetede bir mamul rengini seçili hammaddenin varyant renklerinden biriyle eşleştirirken,
  // istenen renk o hammaddede henüz yoksa buradan doğrudan yeni bir renk varyantı eklenebilir —
  // hem Tanımlar'a (Hammadde tipinde) kaydedilir hem seçili hammadde ürününe 0 miktarla eklenir.
  function hammaddeyeYeniRenkEkle(renkAdi) {
    const ad = (renkAdi || "").trim();
    if (!ad || !seciliHammadde) return null;
    if (onYeniRenkKaydet) onYeniRenkKaydet(ad, "Hammadde", seciliHammadde.malzemeTipi);
    if (onAddRenk) onAddRenk(seciliHammadde.id, ad);
    return ad;
  }

  // Fiyat kuralı ekler/günceller ve HER değişikliği fiyatGecmisi'ne (log) kaydeder — eski fiyat,
  // yeni fiyat, kimin/hangi kapsamın değiştiği ve ne zaman değiştiği kalıcı olarak tutulur.
  // Çekirdek kaydetme mantığı: state'teki (fkRenk/fkBeden/fkFiyat gibi) form alanlarına bağlı
  // olmadan, doğrudan verilen kapsam/değer/fiyat ile bir fiyat kuralı ekler ya da günceller. Hem tekli
  // form (fiyatKuraliKaydet) hem matris hücreleri (her hücre kendi başına, anında kaydedilir) bunu kullanır.
  // `pb` (v1.575.0): bu fiyatın para birimi (satırdaki seçici); verilmezse varsayılan (`fkParaBirimi`).
  function fiyatKuraliKaydetDogrudan(kapsam, deger, etiket, fiyat, ek, pb) {
    if (!(fiyat > 0)) return;
    const birim = pb || fkParaBirimi;
    const mevcutKurallar = product.fiyatKurallari || [];
    // Cari kuralında AYNI cari için farklı renk/beden kırılımları ayrı kurallardır: eşleşme
    // kapsam+değer+renk+beden üzerinden yapılıyor, yoksa ikinci kırılım birincinin üzerine yazardı.
    const eskiKural = mevcutKurallar.find((k) => k.tip === fkTip && k.kapsam === kapsam && k.deger === deger
      && (k.renk || null) === ((ek && ek.renk) || null) && (k.beden || null) === ((ek && ek.beden) || null));
    const yeniKural = { id: eskiKural ? eskiKural.id : uid("fkural"), kapsam, deger, tip: fkTip, fiyat, etiket,
      renk: (ek && ek.renk) || null, beden: (ek && ek.beden) || null, paraBirimi: birim };
    const yeniKurallar = eskiKural
      ? mevcutKurallar.map((k) => (k.id === eskiKural.id ? yeniKural : k))
      : [...mevcutKurallar, yeniKural];
    const log = {
      id: uid("flog"), tarih: new Date().toISOString(), tip: fkTip, etiket,
      eskiFiyat: eskiKural ? eskiKural.fiyat : null, yeniFiyat: fiyat,
      eskiParaBirimi: eskiKural ? (eskiKural.paraBirimi || kartPb(fkTip)) : null, paraBirimi: birim,
    };
    // Son kullanılan birim yeni kutuların varsayılanı olur — AYNI yazımda (ayrı yazım eski listeyle ezerdi).
    if (birim !== fkParaBirimi) setFkParaBirimi(birim);
    onUrunGuncelle(product.id, {
      fiyatKurallari: yeniKurallar,
      ...(birim !== fkPbVarsayilan(fkTip) ? { fiyatParaBirimi: { ...(product.fiyatParaBirimi || {}), [fkTip]: birim } } : {}),
      fiyatGecmisi: [log, ...(product.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI),
    });
  }

  function fiyatKuraliKaydet() {
    const fiyat = fiyatSayisi(fkFiyat);
    if (!fiyat || fiyat <= 0) return;
    let kapsam = fkKapsam;
    let deger, etiket;
    if (kapsam === "renk") {
      if (!fkRenk) return;
      deger = fkRenk; etiket = `Renk: ${fkRenk}`;
    } else if (kapsam === "beden") {
      if (!fkBeden) return;
      deger = fkBeden; etiket = `Beden: ${fkBeden}`;
    } else if (kapsam === "renkBeden") {
      if (!fkRenk || !fkBeden) return;
      deger = `${fkRenk}|${fkBeden}`; etiket = `${fkRenk} / ${fkBeden}`;
    } else if (kapsam === "fiyatGrubu") {
      if (!fkGrupId) return;
      const grup = (tanimlarFiyatGruplari || []).find((g) => g.id === fkGrupId);
      deger = fkGrupId; etiket = `Grup: ${grup ? grup.ad : "?"}`;
    } else if (kapsam === "cari") {
      if (!fkCariId) return;
      const c = (cariler || []).find((x) => x.id === fkCariId);
      // Renk/beden isteğe bağlı: boşsa carinin bütün varyantları, doluysa yalnız o kırılım.
      const kirilim = [fkRenk, fkBeden].filter(Boolean).join(" / ");
      deger = fkCariId;
      etiket = `Cari: ${c ? c.unvan : "?"}${kirilim ? ` · ${kirilim}` : " (tüm varyantlar)"}`;
      fiyatKuraliKaydetDogrudan(kapsam, deger, etiket, fiyat, { renk: fkRenk || null, beden: fkBeden || null });
      setFkRenk(""); setFkBeden(""); setFkGrupId(""); setFkCariId(""); setFkFiyat("");
      return;
    } else {
      return;
    }
    fiyatKuraliKaydetDogrudan(kapsam, deger, etiket, fiyat);
    setFkRenk(""); setFkBeden(""); setFkGrupId(""); setFkCariId(""); setFkFiyat("");
  }

  // Renklerin ORTAK "renk" fiyatı: hepsinde aynı fiyat + birimde renk kuralı varsa { fiyat, paraBirimi }, yoksa null.
  function ortakRenkFiyati(renkler, tip = fkTip) {
    if (!renkler || renkler.length === 0) return null;
    let ortak = null;
    for (const r of renkler) {
      const k = (product.fiyatKurallari || []).find((x) => x.tip === tip && x.kapsam === "renk" && x.deger === r);
      if (!k) return null;
      const pb = k.paraBirimi || kartPb(tip);
      if (ortak && (ortak.fiyat !== k.fiyat || ortak.paraBirimi !== pb)) return null;
      ortak = { fiyat: k.fiyat, paraBirimi: pb };
    }
    return ortak;
  }
  // Birden çok renge AYNI renk fiyatı — TEK yazımda, geçmişe tek satır. `ekAlanlar`: aynı yazıma girecek başka alanlar
  // (grup üyeliği) — ayrı `onUrunGuncelle` eski listeyle birbirini ezerdi.
  function renkFiyatlariTopluKaydet(renkler, fiyat, pb, etiket, ekAlanlar) {
    if (!(fiyat > 0) || !renkler.length) return;
    const birim = pb || fkParaBirimi;
    const kurallar = [...(product.fiyatKurallari || [])];
    renkler.forEach((r) => {
      const i = kurallar.findIndex((k) => k.tip === fkTip && k.kapsam === "renk" && k.deger === r);
      const yeni = { id: i >= 0 ? kurallar[i].id : uid("fkural"), kapsam: "renk", deger: r, tip: fkTip, fiyat, etiket: `Renk: ${r}`,
        renk: null, beden: null, paraBirimi: birim };
      if (i >= 0) kurallar[i] = yeni; else kurallar.push(yeni);
    });
    const log = { id: uid("flog"), tarih: new Date().toISOString(), tip: fkTip, etiket: `${etiket} (${renkler.length} renk)`,
      eskiFiyat: null, yeniFiyat: fiyat, paraBirimi: birim, toplu: true };
    if (birim !== fkParaBirimi) setFkParaBirimi(birim);
    onUrunGuncelle(product.id, {
      fiyatKurallari: kurallar,
      ...(birim !== fkPbVarsayilan(fkTip) ? { fiyatParaBirimi: { ...(product.fiyatParaBirimi || {}), [fkTip]: birim } } : {}),
      fiyatGecmisi: [log, ...(product.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI),
      ...(ekAlanlar || {}),
    });
    // Renk+ölçü hücre fiyatı renk fiyatından ÖNCE gelir — "hepsi aynı" sanılmasın, söylenir.
    const hucre = (product.fiyatKurallari || []).filter((k) => k.tip === fkTip && k.kapsam === "renkBeden" && renkler.includes(String(k.deger).split("|")[0])).length;
    if (hucre && showToast) showToast(`${renkler.length} renge ${fiyatYazi(fiyat)} ${PARA_SEMBOLU[birim] || birim} yazıldı · ${hucre} renk+ölçü hücre fiyatı bunun önünde geçerli kalıyor (hücreyi boşaltın)`);
  }
  // Grup kaydet (yeni / düzenle): bir renk tek grupta olur (başka gruptan çıkarılır). Grubun ortak fiyatı varsa yeni
  // eklenen üyelere de aynı yazımda uygulanır.
  function fiyatGrubuKaydet(form) {
    const ad = String(form.ad || "").trim();
    if (!ad || !form.renkler.length) { if (showToast) showToast("Grup adı ve en az bir renk seçin"); return; }
    const id = form.id || uid("frg");
    const eski = (product.fiyatRenkGruplari || []).find((g) => g.id === id);
    const gruplar = (product.fiyatRenkGruplari || [])
      .filter((g) => g.id !== id)
      .map((g) => ({ ...g, renkler: g.renkler.filter((r) => !form.renkler.includes(r)) }))
      .filter((g) => g.renkler.length > 0);
    // YENİ grup kullanıcı kaydı (v1.744.87, 013): adı oluşturma anında düzelir; var olan grubun düzenlenmesinde ad olduğu gibi.
    const grupKaydi = { id, ad, renkler: [...form.renkler] };
    const sonGrup = form.id ? (eski ? { ...eski, ...grupKaydi } : grupKaydi) : kullaniciKaydi(grupKaydi);
    const yeniGruplar = [...gruplar, sonGrup];
    const ortak = eski ? ortakRenkFiyati(eski.renkler) : null;
    const eklenen = form.renkler.filter((r) => !(eski && eski.renkler.includes(r)));
    if (ortak && eklenen.length) renkFiyatlariTopluKaydet(eklenen, ortak.fiyat, ortak.paraBirimi, `Grup ${sonGrup.ad}`, { fiyatRenkGruplari: yeniGruplar });
    else onUrunGuncelle(product.id, { fiyatRenkGruplari: yeniGruplar });
    setFkGrupForm(null);
  }

  // TEK RENGİ GRUBA ATA (v1.577.0 — kullanıcı: "Grupları eklerken seçmeli olsun, bu şekilde zor"): matrisin renk satırındaki
  // açılır kutudan. `hedefId` null → gruptan çıkar; `yeniAd` → yeni grup aç. Boşalan grup silinir. Hedef grubun ortak
  // fiyatı varsa renge AYNI yazımda uygulanır.
  function renkGrubaAta(r, hedefId, yeniAd) {
    const mevcut = product.fiyatRenkGruplari || [];
    const ayniAdli = yeniAd ? mevcut.find((g) => kodEsit(g.ad, yeniAd)) : null;
    const hedef = ayniAdli ? ayniAdli.id : hedefId;
    let gruplar = mevcut.map((g) => ({ ...g, renkler: g.renkler.filter((x) => x !== r) }));
    if (hedef) gruplar = gruplar.map((g) => (g.id === hedef ? { ...g, renkler: [...g.renkler, r] } : g));
    else if (yeniAd) gruplar.push(kullaniciKaydi({ id: uid("frg"), ad: yeniAd, renkler: [r] }));   // kullanıcı kaydı (v1.744.87, 013)
    gruplar = gruplar.filter((g) => g.renkler.length > 0);
    const eski = hedef ? mevcut.find((g) => g.id === hedef) : null;
    const ortak = eski ? ortakRenkFiyati(eski.renkler.filter((x) => x !== r)) : null;
    if (ortak) renkFiyatlariTopluKaydet([r], ortak.fiyat, ortak.paraBirimi, `Grup ${eski.ad}`, { fiyatRenkGruplari: gruplar });
    else onUrunGuncelle(product.id, { fiyatRenkGruplari: gruplar });
  }
  // ADINA GÖRE OTOMATİK GRUPLA (v1.577.0): grupsuz renkler adının SON kelimesine göre ("Kahve Süet", "Siyah Süet" → Süet;
  // "Kahve Baskı", "Siyah Baskı" → Baskı); en az iki renk aynı kelimeyi paylaşıyorsa grup olur. Aynı adlı grup varsa ona eklenir.
  // Fiyat yazmaz — grupların fiyatı sonra tek kutudan girilir.
  function otomatikGrupla(renkler) {
    const mevcut = product.fiyatRenkGruplari || [];
    const grupta = new Set(mevcut.flatMap((g) => g.renkler));
    const kova = new Map();
    renkler.filter((r) => !grupta.has(r)).forEach((r) => {
      const p = String(r || "").trim().split(/\s+/);
      if (p.length < 2) return;
      const k = p[p.length - 1];
      const anahtar = k.toLocaleLowerCase("tr-TR");
      if (!kova.has(anahtar)) kova.set(anahtar, { ad: k, renkler: [] });
      kova.get(anahtar).renkler.push(r);
    });
    let gruplar = [...mevcut];
    let sayi = 0;
    kova.forEach(({ ad, renkler: l }) => {
      const var_ = gruplar.find((g) => kodEsit(g.ad, ad));
      if (!var_ && l.length < 2) return;
      sayi += l.length;
      gruplar = var_ ? gruplar.map((g) => (g.id === var_.id ? { ...g, renkler: [...g.renkler, ...l] } : g)) : [...gruplar, sistemKaydi({ id: uid("frg"), ad, renkler: l })];   // otomatik gruplama: ad renk adından türer (sistem)
    });
    if (!sayi) { if (showToast) showToast("Otomatik gruplanacak renk yok (adının son kelimesi aynı olan en az iki grupsuz renk gerekir)"); return; }
    onUrunGuncelle(product.id, { fiyatRenkGruplari: gruplar });
    if (showToast) showToast(`${sayi} renk adına göre gruplandı — grupların fiyatını aşağıdan girin`);
  }

  function fiyatKuraliSil(kuralId) {
    const kural = (product.fiyatKurallari || []).find((k) => k.id === kuralId);
    if (!kural) return;
    const log = {
      id: uid("flog"), tarih: new Date().toISOString(), tip: kural.tip, etiket: `${kural.etiket} (silindi)`,
      eskiFiyat: kural.fiyat, yeniFiyat: null, eskiParaBirimi: kural.paraBirimi || kartPb(kural.tip),
    };
    onUrunGuncelle(product.id, {
      fiyatKurallari: (product.fiyatKurallari || []).filter((k) => k.id !== kuralId),
      fiyatGecmisi: [log, ...(product.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI),
    });
  }

  // Reçete satırı ekleme, eskiden BEŞ ayrı noktada hiçbir şey söylemeden geri dönüyordu: hammadde
  // seçilmemişse, miktar girilmemişse, bir mamul rengin hammadde rengi boşsa, beden eşleşmesi
  // boşsa ve sonunda hiç satır üretilmemişse. Kullanıcı açısından sonuç hep aynıydı — düğmeye
  // basılıyor, hiçbir şey olmuyor, sebep hiçbir yerde yazmıyor.
  // Artık her engel kendi mesajını veriyor; "sessizce vazgeçme" davranışı tamamen kaldırıldı.
  // NOT: Reçete satırındaki `birim` alanı yalnızca YEDEK olarak saklanır (hammadde silinirse
  // geçmiş kayıt okunabilsin diye). Ekranlarda gösterilen birim, ürün kartından okunur —
  // bkz. hammaddeBirimi(). Böylece hammaddenin birimi düzeltildiğinde eski reçeteler de düzelir.
  function receteEkle() {
    const uyar = (m) => { if (showToast) showToast(m); };

    if (!seciliHammadde) { uyar("Önce bir hammadde seçin"); return; }
    // parseFloat DEĞİL: "1/8" yazıldığında parseFloat 1 döndürüp sessizce YANLIŞ miktarı
    // kaydederdi — hesap yapan bir alanda en tehlikeli sonuç bu. ifadeHesapla geçersiz girişte
    // null döner ve aşağıdaki kontrol yakalar.
    const miktar = ifadeHesapla(rMiktar);
    if (!(miktar > 0)) { uyar("Miktar girin — 0'dan büyük bir değer olmalı (hesap da yazabilirsiniz: 1/8)"); return; }

    const bedensiz = hammaddeBedensizMi();
    const renksiz = hammaddeRenksizMi();
    // Ambalaj kontrolü, doğrulamalardan ÖNCE belirlenir: hem beden hem renk eşleştirme
    // muafiyeti buna bağlı.
    // Kararı SATIR veriyor, ürünün malzeme tipi değil. Tip yalnızca varsayılanı belirledi.
    // Renksiz hammaddede "değişken ambalaj" olamaz (seçilecek renk yok).
    const ambalajMi = rAmbalajDegisken && !renksiz;

    // Beden eşleşmesi kontrolü: hammaddenin bedenleri mamulün bedenleriyle isim olarak eşleşmiyorsa
    // (ör. mamul 37/38/39, fermuar 15cm/18cm) otomatik eşleşme boş kalır ve HİÇBİR satır üretilmez.
    // Bu, en sık karşılaşılan sessiz başarısızlıktı.
    //
    // AMBALAJ MUAF: kutu her bedene aynı gider; beden eşleştirmesi anlamsızdır.
    if (!bedensiz && !ambalajMi) {
      const eslesenBedenSayisi = bedenler.filter((mb) => rBedenEslesme[mb]).length;
      if (eslesenBedenSayisi === 0) {
        uyar(
          `Beden eşleşmesi yapılmamış — "${seciliHammadde.ad}" bedenleri mamul bedenleriyle (${bedenler.join(", ")}) ` +
          "otomatik eşleşmedi. Yukarıdaki beden satırından en az bir eşleşme seçin."
        );
        return;
      }
    }

    // Renk eşleşmesi kontrolü: hiçbir mamul renge hammadde rengi atanmamışsa satır üretilmez.
    //
    // AMBALAJ HARİÇ: kutu rengi siparişte seçiliyor, reçetede atanan renk zaten kullanılmıyor
    // (bkz. ambalajRengiUygula). Kullanıcıyı hiç işe yaramayacak bir eşleştirmeye zorlamak,
    // reçeteyi eklemesini engellemekten başka bir şey yapmıyordu.
    if (!ambalajMi && !renksiz) {
      const renkAtanmisMi = renkler.some((mr) => {
        const poz = rMap[mr] || {};
        return Object.values(poz).some((v) => !!v);
      });
      if (!renkAtanmisMi) {
        uyar("Hiçbir modele hammadde rengi atanmamış — aşağıdan renk seçin ya da toplu atama yapın");
        return;
      }
    }

    // Bu ekleme işlemine ait tekil kimlik. Aynı hammaddenin farklı amaçlarla (örn. yüz derisi /
    // astar) eklenmiş satırları birbirinden ayırır; görüntülemede ayrı grup olarak çıkar.
    const eklemeId = uid("recekle");
    const eklemeTarihi = new Date().toISOString();

    const yeniSatirlar = [];
    renkler.forEach((mr) => {
      // RENKSİZ HAMMADDE (v1.493.0): mamul renk başına TEK satır, renk "Standart" (yer tutucu; stok
      // eşleşmesi "" ile aynı). Pozisyonlu (kombinasyon) mamul renkte de tek satır — pozisyon başına
      // satır açılsaydı aynı çivi her pozisyon için ayrı sayılır, tüketim katlanırdı.
      if (renksiz) {
        if (bedensiz) {
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: "Tüm Bedenler",
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: "Standart", beden: "Standart", miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
          return;
        }
        bedenler.forEach((mb) => {
          const hb = rBedenEslesme[mb];
          if (!hb) return;
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: mb,
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: "Standart", beden: hb, miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
        });
        return;
      }
      // AMBALAJ: renk eşleştirme yapılmadığı için `rMap` boş kalıyor ve aşağıdaki
      // `Object.entries(pozisyonMapHam)` döngüsü hiç çalışmıyordu — sonuçta hiçbir satır
      // üretilmiyor ve "Eklenecek satır oluşmadı" hatası çıkıyordu.
      //
      // Ambalaj satırları burada DOĞRUDAN üretilir: renk yer tutucudur, üretimde
      // ambalajRengiUygula() siparişteki tercihle değiştirir.
      if (ambalajMi) {
        const yerTutucuRenk = ((seciliHammadde.variants || [])[0] || {}).renk || "Standart";
        if (bedensiz) {
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: "Tüm Bedenler",
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: yerTutucuRenk, beden: "Standart", miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
          return;
        }
        bedenler.forEach((mb) => {
          // Ambalajda beden eşleşmesi de yapılmamış olabilir; yapılmışsa ona uyulur,
          // yapılmamışsa hammaddenin ilk bedeni kullanılır.
          const hb = rBedenEslesme[mb] || ((seciliHammadde.variants || [])[0] || {}).beden || "Standart";
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: mb,
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: yerTutucuRenk, beden: hb, miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
        });
        return;
      }

      const pozisyonMapHam = rMap[mr] || {};
      const cokluPozisyon = pozisyonSayisi(mr) > 1;
      const tumunuTekRenkleEsle = cokluPozisyon && rPozisyonFiltre === "Tümü";

      if (tumunuTekRenkleEsle) {
        // "Tümü" modunda TEK bir hammadde rengi seçilmiştir — kombinasyon, pozisyon ayrımı yapılmadan
        // tıpkı normal (kombinasyon olmayan) bir renk gibi TEK satır olarak reçeteye eklenir.
        // Ambalajda renk seçilmez: satır, hammaddenin İLK rengiyle oluşturulur ve üretimde
        // siparişteki tercihle değiştirilir. Bir renk yazmak zorunlu — satırın bir varyanta
        // bağlanması gerekiyor; hangisi olduğu ambalajda önemli değil çünkü zaten üzerine yazılıyor.
        const hammaddeRenk = ambalajMi
          ? (pozisyonMapHam[1] || ((seciliHammadde.variants || [])[0] || {}).renk || "Standart")
          : pozisyonMapHam[1];
        if (!hammaddeRenk) return;
        if (bedensiz) {
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: "Tüm Bedenler",
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: hammaddeRenk, beden: "Standart", miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
          return;
        }
        bedenler.forEach((mb) => {
          const hb = rBedenEslesme[mb];
          if (!hb) return;
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: mb,
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: hammaddeRenk, beden: hb, miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama: rAciklama, eklemeId, eklemeTarihi,
          });
        });
        return;
      }

      // Belirli bir pozisyon (Renk 1, Renk 2…) ya da kombinasyon olmayan tekli bir mamul renk.
      Object.entries(pozisyonMapHam).forEach(([pozisyonNo, hammaddeRenk]) => {
        // Bir pozisyon filtresi seçiliyse (Renk 1, Renk 2…), sadece o pozisyon işlenir —
        // diğer pozisyonlar bu ekleme işleminden etkilenmez, ayrı bir işlemle eklenebilirler.
        if (cokluPozisyon && rPozisyonFiltre !== "Tümü" && String(rPozisyonFiltre) !== pozisyonNo) return;
        if (!hammaddeRenk) return;
        // Kombinasyonun birden fazla pozisyonu varsa açıklama OTOMATİK "N. Renk" olur (gösterimde
        // gerçek renk adına çözülür). Tekli (kombinasyon olmayan) bir mamul renk, belirli bir pozisyon
        // filtresi ("1. Renk", "2. Renk"…) AKTİFKEN eklenirse, o da AYNI pozisyon etiketiyle kaydedilir —
        // böylece "1. Renk" grubunda birlikte eklediğiniz tekli renkler ayrı bir "Tekli renkler"
        // bölümüne düşmez, matriste o pozisyonun altına ek sütun olarak eklenir. Pozisyon filtresi
        // "Tümü" iken (ya da hiç kombinasyon yokken) tekli renkler hâlâ pozisyonsuz (rAciklama) kalır.
        const aciklama = cokluPozisyon
          ? `${pozisyonNo}. Renk`
          : (rPozisyonFiltre !== "Tümü" ? `${rPozisyonFiltre}. Renk` : rAciklama);
        if (bedensiz) {
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: "Tüm Bedenler",
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: hammaddeRenk, beden: "Standart", miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama, eklemeId, eklemeTarihi,
          });
          return;
        }
        bedenler.forEach((mb) => {
          const hb = rBedenEslesme[mb];
          if (!hb) return;
          yeniSatirlar.push({
            mamulRenk: mr, mamulBeden: mb,
            hammaddeUrunId: seciliHammadde.id, hammaddeAd: seciliHammadde.ad,
            renk: hammaddeRenk, beden: hb, miktar, birim: seciliHammadde.birim,
            proses: seciliProses, aciklama, eklemeId, eklemeTarihi,
          });
        });
      });
    });
    if (yeniSatirlar.length === 0) {
      uyar("Eklenecek satır oluşmadı — renk ve beden eşleşmelerini kontrol edin");
      return;
    }
    // Alan YALNIZCA ambalaj tipli hammaddede yazılır: diğer satırlarda anlamsız bir alan
    // taşımak, ileride "bu neden burada" sorusu üretirdi.
    // `false` da açıkça yazılır — yokluğu "değişken" demek olduğu için sabit satırın işareti şart.
    // İşaret HER satıra AÇIKÇA yazılır (true ya da false). Yokluğu "ürünün malzeme tipine bak"
    // demek; bu da kuralı yeniden serbest metne bağlardı. Açık yazınca satır kendi kendini anlatıyor.
    // A3-R2: kimlikler seçicilerden (prosesId = seçilen Tanımlar kaydı, birimId = seçilen birim). Seçilmemişse YAZILMAZ: satır taslak
    // kalır, doğrulama ekranı eksik kimliği adaylarıyla gösterir (sunucu kaydı kabul eder, üretimde kullanılamaz).
    const birimKayit = rBirimId && receteBirimKayitlari.find((b) => b.id === rBirimId);
    const eklenecekler = yeniSatirlar.map((x) => ({
      ...x,
      ...(seciliProsesKayit ? { prosesId: seciliProsesKayit.id } : {}),
      ...(birimKayit ? { birimId: birimKayit.id } : {}),
      ambalajDegisken: rAmbalajDegisken,
      // Yalnızca değişken satırda anlamlı. Hepsi seçiliyken liste YAZILMAZ: sonradan eklenen bir
      // renk listenin dışında kalırdı. Boş = "o hammaddenin güncel tüm renkleri".
      ...(rAmbalajDegisken && rAmbalajRenkler.length > 0
        && rAmbalajRenkler.length < ambalajRenkleriTumu().length
        ? { ambalajSecenekleri: rAmbalajRenkler }
        : {}),
    }));
    // Tüm satırlar tek seferde (atomik) eklenir — art arda tekli ekleme, durağan veri yüzünden
    // önceki satırların kaybolmasına yol açardı.
    onReceteGrubuGuncelle(product.id, [], eklenecekler);
    uyar(`${eklenecekler.length} reçete satırı "${seciliProses || "Belirtilmemiş"}" prosesine eklendi`);
    // PROSES SEÇİLİ KALIR. Reçete kurarken aynı proses için arka arkaya birkaç hammadde eklenir
    // (kesimde deri, astar, takviye). Her seferinde prosesi yeniden seçtirmek gereksiz tekrar,
    // üstelik seçmeyi unutunca satır "Belirtilmemiş" grubuna düşüyordu.
    setRHammaddeId(""); setRMap({}); setRGecmis({}); setRBedenEslesme({}); setRMiktar(""); setRAciklama("");
    setTumModellerRenk(""); setTopluUygulamaBilgi("");
    setTumBedenlerBeden(""); setTopluBedenBilgi("");
  }

  // SİTEDE ROZETİ (v1.654.0, ortak bileşen v1.655.0 → 155 `SiteRozeti`): kapalı başlık + açık şeritte adın yanı.
  const siteRozeti = product.sitedeGoster ? <span style={{ marginLeft: 6 }}><SiteRozeti product={product} gruplar={tanimlarSiteGruplari} /></span> : null;
  return (
    // Kartın tamamı kategori renginde çerçevelenir ve üstünde kalın bir şerit taşır.
    // Kategori önceden yalnızca küçük bir açılır etiketti; bir ürün kartına baktığında hammadde mi
    // mamul mü olduğu ancak o etiket okunarak anlaşılıyordu.
    // Sağ tık kartın HER YERİNDE (v1.636.1; önce yalnız mor şeritteydi).
    <div {...sagTikIsleyicileri((x, y) => setUrunSagMenu({ x, y }), !showEdit)}
      style={{
        background: "var(--erp-panel)",
        border: `1px solid ${alfaEkle((CAT_COLORS[product.kategori] || "var(--erp-border-2)"), "55")}`,
        borderTop: `4px solid ${CAT_COLORS[product.kategori] || "var(--erp-border-2)"}`,
        borderRadius: "var(--erp-r-md)",
        // `overflow: hidden` DEĞİL. Köşeleri kırpmak için konmuştu ama kartın içindeki açılır
        // listeleri de kırpıyordu: hammadde arama önerileri kartın alt kenarında yarım kalıyor,
        // aşağıdaki ürünler hiç görünmüyordu ("ekran tam olmuyor"). Bir kabın kendi köşesini
        // düzeltmek için içindeki menüyü kesmesi, kazandığından çoğunu geri veren bir takas.
        // Köşe yuvarlaklığı zaten `borderRadius` ile duruyor; kırpma yalnızca köşeye DAYANAN
        // zeminli çocuklar için gerekliydi, burada öyle bir çocuk yok.
        overflow: "visible",
      }}
    >
      {/* Başlık şeridi: aç/kapa alanı ile eylem ikonları YAN YANA ama AYRI düğmeler.
          İkonları aç/kapa düğmesinin içine koymak iç içe <button> üretirdi — geçersiz HTML olur ve
          ikona tıklamak kartı da açıp kapatırdı. */}
      {/* TEK ÜST ŞERİT (v1.530.0 — kullanıcı: "Cari ve ürün kartında da aynı şeridi yap"): açık kartta başlık mor şerit;
          düzen ikonu şeridin sonunda (sekme düzeni + Stok Bilgileri sekmesindeyken blok düzeni birlikte açılır). */}
      {/* Şerit = başlık satırı + ürün bilgi satırı (kategori, toplam, alış/satış/stok değeri) tek mor kutuda. */}
      {/* SAĞ TIK MENÜSÜ (v1.636.0 — kullanıcı: "sağ mantığını her yer için yapalım"): pasife al / sil ikonları şeritten
          kalktı; menüde ayrıca sekmelere hızlı geçiş (Reçete, Maliyet, Fiyatlandırma, Barkodlar, Hareketler). */}
      <SagTikMenusu konum={urunSagMenu} onKapat={() => setUrunSagMenu(null)} veri="urun" baslik={`ÜRÜN · ${product.ad}`} ogeler={[
        { k: "ac", etiket: open ? "Kartı kapat" : "Kartı aç", ikon: open ? ChevronUp : ChevronDown, onClick: () => setOpen((v) => !v) },
        { k: "duzenle", etiket: "Düzenle", ikon: Pencil, onClick: () => { setOpen(true); editAc(); } },
        { ayrac: true },
        ...[["stok", "Stok bilgileri"], ...(product.kategori === "Mamul" ? [["recete", "Reçete"], ["maliyet", "Maliyet"]] : []), ["fiyat", "Fiyatlandırma"], ["barkodlar", "Barkodlar"], ["hareketler", "Stok hareketleri"]]
          .map(([k, et]) => ({ k: `sekme-${k}`, etiket: et, ikon: ChevronRight, onClick: () => { setOpen(true); setCardTab(k); } })),
        { ayrac: true },
        // WEB SİTESİNDE GÖSTER (v1.645.15 — kullanıcı: "Ürün kataloğu sitede ERP'den canlı gelsin"). Yalnız mamulde. İşaretli
        // ürün newdiamond.com.tr koleksiyonunda görünür: ad, tip, renkler, resimler — fiyat/stok GİTMEZ (vitrin.sql `vitrin()`).
        // Alan `sitedeGoster` şema dışı → `ek`te (035).
        ...(product.kategori === "Mamul" ? [{ k: "site", etiket: product.sitedeGoster ? "Web sitesinden kaldır" : "Web sitesinde göster", ikon: product.sitedeGoster ? X : Check,
          renk: "var(--erp-info)", baslik: "newdiamond.com.tr koleksiyonunda görünür — fiyat ve stok gösterilmez",
          onClick: () => onUrunGuncelle(product.id, { sitedeGoster: !product.sitedeGoster }) },
          ...(onCevirilerKaydet ? [{ k: "ceviri", etiket: "Çeviriler (sitede EN / RU)", ikon: Globe, renk: "var(--erp-info)", baslik: "Model adı, renkler ve tip — yabancı müşteri sitede kendi dilinde görür",
            onClick: () => setCeviriAcik(true) }] : []),
          // SİTE GRUPLARI (v1.652.0): modeli gruba ekle/çıkar (müşteri yalnız grubundaki modelleri görür). Toplu ekleme
          // Tanımlar › Web Sitesi › Site grupları'nda.
          ...(onSiteGruplariKaydet && product.sitedeGoster ? (tanimlarSiteGruplari || []).map((g) => {
            const icinde = (g.urunIdleri || []).includes(product.id);
            return { k: `sgrup-${g.id}`, etiket: `${icinde ? "✓ " : ""}Site grubu: ${g.ad}`, ikon: icinde ? X : Plus, renk: "var(--erp-info)",
              baslik: icinde ? "Gruptan çıkar" : "Gruba ekle — bu gruptaki müşteriler modeli görür",
              onClick: () => onSiteGruplariKaydet((tanimlarSiteGruplari || []).map((x) => (x.id === g.id ? { ...x, urunIdleri: icinde ? (x.urunIdleri || []).filter((i) => i !== product.id) : [...(x.urunIdleri || []), product.id] } : x))) };
          }) : [])] : []),
        { k: "pasif", etiket: product.pasif ? "Kullanıma aç" : "Pasife al", ikon: product.pasif ? Check : Archive, renk: "var(--erp-purple)",
          onClick: () => onPasifDegistir(product.id, !product.pasif),
          baslik: product.pasif ? "Seçim listelerinde tekrar görünür" : "Kayıt, stok ve geçmişi durur; yalnız YENİ işlemlerde seçilemez" },
        { k: "sil", etiket: "Ürünü sil", ikon: Trash2, renk: "var(--erp-warn)", onClick: () => { setOpen(true); setUrunSilOnay(true); } },
      ]} />
      {ceviriAcik && (
        <UrunCeviriPenceresi urun={product} ceviriler={tanimlarCeviriler} onUrunKaydet={onUrunGuncelle} onCevirilerKaydet={onCevirilerKaydet}
          onKapat={() => setCeviriAcik(false)} showToast={showToast} />
      )}
      <div data-urun-ust-serit={open ? "1" : undefined} data-urun-kart-serit={product.ad}
        style={open ? { margin: "10px 14px 10px", padding: "8px 10px 0", background: "#EDE7F2", border: "1px solid #C9B3D9", borderRadius: "var(--erp-r-md)" } : undefined}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: open ? "0 0 8px" : "16px 16px 16px 16px" }}>
        {open && (
      <div data-urun-serit-bilgi="1" style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <ColorSwatch
            src={product.kapakResmi}
            onUrlSave={(url) => onKapakResmiChange(product.id, url)}
            onRemove={() => onKapakResmiChange(product.id, "")}
            size={52}
            damga={stokResmiDamgasi(firmaBilgileri, [product.ad])}
          />
          <div style={{ minWidth: 0 }}>
          {/* AD BİLGİ SÜTUNUNUN BAŞINDA (v1.531.0 — kullanıcı: "alt satırı buraya toplayalım"): açık kartta ad ile
              kategori/toplam/fiyat satırları tek blok; başlıktaki ikinci (düzenlenemez) görsel ve ad yok. */}
          <div data-urun-serit-ad="1" style={{ fontWeight: 700, fontSize: 16, overflowWrap: "anywhere", marginBottom: 4, color: product.pasif ? "var(--erp-text-3)" : undefined }}>
            {product.ad}{product.stokKodu && <span data-urun-stok-kodu className="mono" style={{ marginLeft: 6, fontSize: 11, fontWeight: 600, color: "var(--erp-text-2)" }}>{product.stokKodu}</span>}{siteRozeti}
          </div>
          <UrunSiteGrupSeridi product={product} gruplar={tanimlarSiteGruplari} onSiteGruplariKaydet={onSiteGruplariKaydet} onUrunGuncelle={onUrunGuncelle} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <select
              value={product.kategori}
              onChange={(e) => onKategoriChange(product.id, e.target.value)}
              className="mono"
              // Soluk zeminli etiket yerine DOLU rozet: kategori, karttaki en belirgin ikinci öğe.
              style={{
                fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: "var(--erp-r-pill)",
                background: CAT_COLORS[product.kategori] || "var(--erp-text-2)",
                color: "var(--erp-panel-2)",
                border: "none", cursor: "pointer", letterSpacing: ".02em",
              }}
            >
              {KATEGORILER.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text-3)", letterSpacing: ".03em" }}>
              {olcuTipi === "Boyut" ? "BOYUT BAZLI" : "BEDEN BAZLI"}
            </span>
            <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
              Toplam: <span className="mono" style={{ fontWeight: 600 }}>{total} {product.birim}</span>
            </span>
            {product.malzemeTipi && (
              <span
                className="mono"
                style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: "var(--erp-r-pill)", background: "#6B4E8A22", color: "var(--erp-purple)" }}
              >
                {product.malzemeTipi}
              </span>
            )}
            {product.mamulTipi && (
              <span
                className="mono"
                style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: "var(--erp-r-pill)", background: "#3D6B8A22", color: "var(--erp-info)" }}
              >
                {product.mamulTipi}
              </span>
            )}
            {product.sezon && (
              <span
                className="mono"
                style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: "var(--erp-r-pill)", background: "#4E6B4E22", color: "var(--erp-primary)" }}
              >
                {product.sezon}{product.sezonYili ? ` ${product.sezonYili}` : ""}
              </span>
            )}
            <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>· min. stok her renk/beden altında ayrı ayarlanır</span>
          </div>

          {isMamul ? (
            <div style={{ display: "flex", gap: 10, rowGap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
              {showEdit ? (
                <>
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Alış
                    <input
                      type="number" step="any" min="0"
                      value={editForm.alisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis ? undefined : "Alış fiyatını değiştirme yetkiniz yok (muhasebe: düzenleme)"}
                      data-urun-alis-girdi="1" onChange={(e) => setEditForm({ ...editForm, alisFiyati: e.target.value })}
                      className="mono"
                      style={{ ...inputStyle, width: 74, padding: "4px 6px" }}
                    />
                    <select
                      value={editForm.alisParaBirimi}
                      onChange={(e) => setEditForm({ ...editForm, alisParaBirimi: e.target.value })}
                      className="mono"
                      style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "2px 3px", fontSize: 12, background: "#fff" }}
                    >
                      {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Satış
                    <input
                      type="number" step="any" min="0"
                      value={editForm.satisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis ? undefined : "Satış fiyatını değiştirme yetkiniz yok (sipariş: düzenleme)"}
                      onChange={(e) => setEditForm({ ...editForm, satisFiyati: e.target.value })}
                      className="mono"
                      style={{ ...inputStyle, width: 74, padding: "4px 6px" }}
                    />
                    {/* SATISIN KENDI PARA BIRIMI. Once burada "₺" sabit yaziliydi: dovizle
                        satilan bir urunun fiyati ekranda yanlis birimle gorunuyordu. Mamul ve
                        hammadde blogu AYNI kaliyor; ayrismalari "hammaddede doviz var, mamulde
                        yok" gibi bir tuhaflik uretirdi. */}
                    <select
                      value={editForm.satisParaBirimi}
                      onChange={(e) => setEditForm({ ...editForm, satisParaBirimi: e.target.value })}
                      className="mono"
                      style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "2px 3px", fontSize: 12, background: "#fff" }}
                    >
                      {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  {/* MAMULDE TEDARİKÇİ + SATIN ALINAN ÜRÜN (v1.744.29 — kullanıcı: "ürün stok kartında tedarikçi ekleyelim ve satın
                      aldığımız ürünler için reçete olmasın"). Tedarikçi her mamulde seçilebilir (alış siparişinde varsayılan cari);
                      reçetesizlik AYRI işaret: kendi ürettiğiniz modele tedarikçi yazmak onu reçetesiz yapmasın. İşaretliyken
                      Reçete / Maliyet / Kapasite sekmeleri gizlenir, siparişte reçete uyarısı çıkmaz, planlamada satın almaya gider. */}
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Tedarikçi
                    <select
                      data-urun-tedarikci="1"
                      value={editForm.tedarikciId || ""}
                      onChange={(e) => {
                        if (e.target.value === "__yeni__") {
                          const ad = window.prompt("Yeni tedarikçi unvanı:");
                          if (!ad || !ad.trim()) return;
                          const yeniId = onHizliCariEkle && onHizliCariEkle(ad, "Tedarikçi");
                          if (yeniId) setEditForm({ ...editForm, tedarikciId: yeniId, tedarikciKodu: "" });
                          return;
                        }
                        // Tedarikçi DEĞİŞİNCE kod boşalır (v1.744.370): kod eski tedarikçinin kataloğundaki numaraydı;
                        // yeni tedarikçiye taşınırsa alış siparişinde ona ait değilken onun koduymuş gibi görünürdü.
                        setEditForm({ ...editForm, tedarikciId: e.target.value,
                          tedarikciKodu: e.target.value === (editForm.tedarikciId || "") ? editForm.tedarikciKodu : "" });
                      }}
                      style={{ ...inputStyle, width: 170, padding: "4px 6px", fontWeight: 400 }}
                    >
                      <option value="">Seçilmedi</option>
                      {(cariler || [])
                        .filter((c) => (c.tip === "Tedarikçi" || c.tip === "Her İkisi") && (!c.pasif || c.id === editForm.tedarikciId))
                        .map((c) => <option key={c.id} value={c.id}>{secenekEtiketi(c, c.unvan)}</option>)}
                      {onHizliCariEkle && <option value="__yeni__">+ Yeni tedarikçi tanımla…</option>}
                    </select>
                  </label>
                  {/* TEDARİKÇİ KODU (v1.744.370 — kullanıcı: "tedarikçi seçildiğinde aktif olsun"). Tedarikçi yokken pasif: kod HANGİ
                      tedarikçinin numarası olduğuyla anlamlı. Alış siparişinde / alış fişinde yalnız bu tedarikçiden alırken görünür. */}
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: editForm.tedarikciId ? "var(--erp-text-2)" : "var(--erp-text-3)", fontWeight: 600 }}
                    title={editForm.tedarikciId ? "Bu tedarikçinin kendi kataloğundaki ürün kodu — alış siparişinde görünür, aramada bulunur" : "Önce tedarikçi seçin"}>
                    Tedarikçi Kodu
                    <input data-urun-tedarikci-kodu="1" value={editForm.tedarikciId ? (editForm.tedarikciKodu || "") : ""} disabled={!editForm.tedarikciId}
                      onChange={(e) => setEditForm({ ...editForm, tedarikciKodu: e.target.value })}
                      placeholder={editForm.tedarikciId ? "örn. TK-1610" : "tedarikçi seçin"}
                      style={{ ...inputStyle, width: 120, padding: "4px 6px", fontWeight: 400, opacity: editForm.tedarikciId ? 1 : 0.55 }} />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}
                    title="Tedarikçiden hazır alınıp satılan ürün: reçetesi yok, üretilmez, planlamada satın almaya gider">
                    <input type="checkbox" data-urun-satin-alinan="1" checked={!!editForm.satinAlinan}
                      onChange={(e) => setEditForm({ ...editForm, satinAlinan: e.target.checked })} />
                    Satın alınan ürün (reçetesiz)
                  </label>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    Alış: <span className="mono" data-urun-alis-goster="1" style={{ fontWeight: 600 }}>{alisGizli ? GIZLI_HUCRE : alisEksik ? EKSIK_HUCRE : `${alisFiyati.toFixed(2)} ${product.alisParaBirimi || "₺"}`}</span>
                  </span>
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    Satış: <span className="mono" data-urun-satis-goster="1" style={{ fontWeight: 600 }}>{satisGizli ? GIZLI_HUCRE : `${satisFiyati.toFixed(2)} ${satisBirimi}`}</span>
                  </span>
                  {(() => {
                    const ted = product.tedarikciId ? (cariler || []).find((c) => c.id === product.tedarikciId) : null;
                    return ted ? <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Tedarikçi: <b>{ted.unvan}</b>
                      {tedarikciKoduMetni(product) && <> · Kod: <b className="mono" data-urun-tedarikci-kodu-goster="1">{tedarikciKoduMetni(product)}</b></>}</span> : null;
                  })()}
                  {satinAlinanMi(product) && (
                    <span data-urun-satin-alinan-rozet="1" style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "var(--erp-info-bg, #EAF1F6)", color: "var(--erp-info)", border: "1px solid var(--erp-info)" }}>
                      Satın alınan ürün · reçetesiz
                    </span>
                  )}
                </>
              )}
              {karMarji !== null ? (
                <span style={{ fontSize: 12, color: kar >= 0 ? "var(--erp-primary)" : "var(--erp-warn)", fontWeight: 600 }}>
                  Kâr: {kar.toFixed(2)} {satisBirimi} (%{karMarji})
                </span>
              ) : (!birimlerAyni && !alisGizli && !satisGizli && satisFiyati > 0 && alisFiyati > 0 ? (
                <span style={{ fontSize: 12, color: "var(--erp-brown)" }} title="Alış ve satış farklı para biriminde — kâr çevrilmeden hesaplanamaz">
                  Kâr: {alisBirimi} → {satisBirimi}, hesaplanmadı
                </span>
              ) : null)}
              <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                Stok Değeri: <span className="mono" data-urun-stok-degeri="1" style={{ fontWeight: 600 }}>{satisGizli ? GIZLI_HUCRE : `${stokDegeri.toFixed(2)} ${satisBirimi}`}</span>
              </span>
              {(product.ekFiyatlar || []).map((f) => (
                <span
                  key={f.id}
                  className="mono"
                  style={{
                    display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600,
                    background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "3px 7px",
                  }}
                >
                  {f.tip === "Alış" ? "Alış" : "Satış"}: {f.paraBirimi}{f.tutar}
                  <button onClick={() => onEkFiyatSil(product.id, f.id)} style={{ border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex" }}>
                    <X size={10} />
                  </button>
                </span>
              ))}
                          </div>
          ) : (
            <div style={{ display: "flex", gap: 10, rowGap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
              {showEdit ? (
                <>
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Alış
                    <input
                      type="number" step="any" min="0"
                      value={editForm.alisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis ? undefined : "Alış fiyatını değiştirme yetkiniz yok (muhasebe: düzenleme)"}
                      data-urun-alis-girdi="1" onChange={(e) => setEditForm({ ...editForm, alisFiyati: e.target.value })}
                      className="mono"
                      style={{ ...inputStyle, width: 74, padding: "4px 6px" }}
                    />
                    <select
                      value={editForm.alisParaBirimi}
                      onChange={(e) => setEditForm({ ...editForm, alisParaBirimi: e.target.value })}
                      className="mono"
                      style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "2px 3px", fontSize: 12, background: "#fff" }}
                    >
                      {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  {/* HAMMADDEDE DE SATIŞ FİYATI: artan deri, fazla taban satılabiliyor ve satış
                      fişi kesilirken fiyatın bir yerden gelmesi gerekiyor. `fiyatBul` zaten
                      kategoriye bakmıyor, yalnızca alan boş olduğu için sıfır dönüyordu. */}
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Satış
                    <input
                      type="number" step="any" min="0"
                      value={editForm.satisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis ? undefined : "Satış fiyatını değiştirme yetkiniz yok (sipariş: düzenleme)"}
                      onChange={(e) => setEditForm({ ...editForm, satisFiyati: e.target.value })}
                      className="mono"
                      style={{ ...inputStyle, width: 74, padding: "4px 6px" }}
                    />
                    {/* SATISIN KENDI PARA BIRIMI. Once burada "₺" sabit yaziliydi: dovizle
                        satilan bir urunun fiyati ekranda yanlis birimle gorunuyordu. Mamul ve
                        hammadde blogu AYNI kaliyor; ayrismalari "hammaddede doviz var, mamulde
                        yok" gibi bir tuhaflik uretirdi. */}
                    <select
                      value={editForm.satisParaBirimi}
                      onChange={(e) => setEditForm({ ...editForm, satisParaBirimi: e.target.value })}
                      className="mono"
                      style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "2px 3px", fontSize: 12, background: "#fff" }}
                    >
                      {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    Değer: <span className="mono" data-urun-hammadde-degeri="1" style={{ fontWeight: 600 }}>{alisGizli ? GIZLI_HUCRE : `${(total * alisFiyati).toFixed(2)} ${product.alisParaBirimi || "₺"}`}</span>
                  </span>
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Tedarikçi
                    <select
                      data-urun-tedarikci="1"
                      value={editForm.tedarikciId || ""}
                      onChange={(e) => {
                        // Yeni tedarikçi buradan da açılabilir — ürün düzenlerken listede yoksa
                        // formu kapatıp Cari modülüne gitmek gereksiz bir yol.
                        if (e.target.value === "__yeni__") {
                          const ad = window.prompt("Yeni tedarikçi unvanı:");
                          if (!ad || !ad.trim()) return;
                          const yeniId = onHizliCariEkle && onHizliCariEkle(ad, "Tedarikçi");
                          if (yeniId) setEditForm({ ...editForm, tedarikciId: yeniId, tedarikciKodu: "" });
                          return;
                        }
                        // Tedarikçi DEĞİŞİNCE kod boşalır (v1.744.370): kod eski tedarikçinin kataloğundaki numaraydı;
                        // yeni tedarikçiye taşınırsa alış siparişinde ona ait değilken onun koduymuş gibi görünürdü.
                        setEditForm({ ...editForm, tedarikciId: e.target.value,
                          tedarikciKodu: e.target.value === (editForm.tedarikciId || "") ? editForm.tedarikciKodu : "" });
                      }}
                      style={{ ...inputStyle, width: 150, padding: "4px 6px", fontWeight: 400 }}
                    >
                      <option value="">Seçilmedi</option>
                      {(cariler || [])
                        .filter((c) => (c.tip === "Tedarikçi" || c.tip === "Her İkisi") && (!c.pasif || c.id === editForm.tedarikciId))
                        .map((c) => <option key={c.id} value={c.id}>{secenekEtiketi(c, c.unvan)}</option>)}
                      {onHizliCariEkle && <option value="__yeni__">+ Yeni tedarikçi tanımla…</option>}
                    </select>
                  </label>
                  {/* TEDARİKÇİ KODU (v1.744.370 — kullanıcı: "tedarikçi seçildiğinde aktif olsun"). Tedarikçi yokken pasif: kod HANGİ
                      tedarikçinin numarası olduğuyla anlamlı. Alış siparişinde / alış fişinde yalnız bu tedarikçiden alırken görünür. */}
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: editForm.tedarikciId ? "var(--erp-text-2)" : "var(--erp-text-3)", fontWeight: 600 }}
                    title={editForm.tedarikciId ? "Bu tedarikçinin kendi kataloğundaki ürün kodu — alış siparişinde görünür, aramada bulunur" : "Önce tedarikçi seçin"}>
                    Tedarikçi Kodu
                    <input data-urun-tedarikci-kodu="1" value={editForm.tedarikciId ? (editForm.tedarikciKodu || "") : ""} disabled={!editForm.tedarikciId}
                      onChange={(e) => setEditForm({ ...editForm, tedarikciKodu: e.target.value })}
                      placeholder={editForm.tedarikciId ? "örn. TK-1610" : "tedarikçi seçin"}
                      style={{ ...inputStyle, width: 120, padding: "4px 6px", fontWeight: 400, opacity: editForm.tedarikciId ? 1 : 0.55 }} />
                  </label>
                  {/* PAKETLEME NOTU KALDIRILDI (kullanıcı, 19 Eylül: "şu an mantıksız, kaldıralım,
                      ekran sadeleşsin"). Serbest metin bir nottu ve HİÇBİR YER okumuyordu: ne
                      paketleme modülü, ne alış siparişi, ne fiş. Doldurulan bir alanın hiçbir işe
                      yaramaması, boş durmasından kötü — kullanıcı "bir yerde kullanılıyordur"
                      diye düşünür. (Paket büyüklüğüyle satın alma yuvarlaması istenirse SAYI
                      alanı olarak yeniden kurulur; metin notu o işi yapamazdı.) */}
                  {/* Malzeme tipi yalnızca oluşturma formunda vardı; kaydedildikten sonra
                      düzenlenemiyordu. Yanlış tip seçilmiş bir hammaddenin renk listesi ömür boyu
                      yanlış daralmış kalıyordu — tek çare ürünü silip yeniden açmaktı.
                      Yeni tip eklemek yine Tanımlar'dan; burası mevcutlar arasında seçim yeri. */}
                  {product.kategori === "Hammadde" && (
                    <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      Malzeme Tipi
                      <select
                        value={editForm.malzemeTipi}
                        onChange={(e) => setEditForm({ ...editForm, malzemeTipi: e.target.value })}
                        style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "4px 6px", fontSize: 12, background: "#fff", fontWeight: 400 }}
                      >
                        <option value="">Genel</option>
                        {/* Kayıtlı tip listeden silinmişse seçenek olarak KALIR: aksi halde tarayıcı
                            ilk seçeneği gösterir, kullanıcı "Genel" sanır ve kaydedince gerçekten
                            Genel olur — sessiz veri kaybı. */}
                        {editForm.malzemeTipi &&
                          !(tanimlarHammaddeTipleri || []).some((h) => h.ad === editForm.malzemeTipi) && (
                            <option value={editForm.malzemeTipi}>{editForm.malzemeTipi} (listede yok)</option>
                          )}
                        {(tanimlarHammaddeTipleri || []).map((h) => <option key={h.id} value={h.ad}>{h.ad}</option>)}
                      </select>
                    </label>
                  )}
                  <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Proses
                    <select
                      value={editForm.varsayilanProses}
                      onChange={(e) => setEditForm({ ...editForm, varsayilanProses: e.target.value })}
                      className="mono"
                      style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "4px 6px", fontSize: 12, background: "#fff", fontWeight: 400 }}
                    >
                      <option value="">—</option>
                      {(tanimlarProsesler || []).map((p) => <option key={p.id} value={p.ad}>{p.ad}</option>)}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    Alış: <span className="mono" data-urun-alis-goster="1" style={{ fontWeight: 600 }}>{alisGizli ? GIZLI_HUCRE : alisEksik ? EKSIK_HUCRE : `${alisFiyati.toFixed(2)} ${product.alisParaBirimi || "₺"}`}</span>
                  </span>
                  {/* Satış YALNIZCA GİRİLMİŞSE gösteriliyor. Çoğu hammadde satılmıyor; her satırda
                      "Satış: 0,00 ₺" taşımak, bilgi vermeyen bir gürültü olurdu. */}
                  {(satisFiyati > 0 || satisGizli) && (
                    <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                      Satış: <span className="mono" data-urun-satis-goster="1" style={{ fontWeight: 600 }}>{satisGizli ? GIZLI_HUCRE : `${satisFiyati.toFixed(2)} ${satisBirimi}`}</span>
                    </span>
                  )}
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                    Değer: <span className="mono" data-urun-hammadde-degeri="1" style={{ fontWeight: 600 }}>{alisGizli ? GIZLI_HUCRE : `${(total * alisFiyati).toFixed(2)} ${product.alisParaBirimi || "₺"}`}</span>
                  </span>
                  {(() => {
                    const ted = urunTedarikcisi(product, cariler);
                    return (
                      <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                        Tedarikçi:{" "}
                        {ted ? (
                          <button
                            type="button"
                            onClick={() => ted.id && onGoToCari && onGoToCari(ted.id)}
                            disabled={!ted.id}
                            title={ted.id ? "Cari kartına git" : "Bu kayıt eski biçimde, serbest metin olarak girilmiş"}
                            style={{
                              border: "none", background: "none", padding: 0, fontWeight: 600,
                              color: ted.id ? "var(--erp-info)" : "var(--erp-text-3)", cursor: ted.id ? "pointer" : "default",
                            }}
                          >
                            {ted.unvan}
                          </button>
                        ) : <span style={{ fontWeight: 600 }}>—</span>}
                        {ted && tedarikciKoduMetni(product) && <> · Kod: <b className="mono" data-urun-tedarikci-kodu-goster="1">{tedarikciKoduMetni(product)}</b></>}
                      </span>
                    );
                  })()}

                  <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Proses: <span style={{ fontWeight: 600 }}>{product.varsayilanProses || "—"}</span></span>
                </>
              )}
              {(product.ekFiyatlar || []).map((f) => (
                <span
                  key={f.id}
                  className="mono"
                  style={{
                    display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600,
                    background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "3px 7px",
                  }}
                >
                  {f.tip === "Satış" ? "Satış" : "Alış"}: {f.paraBirimi}{f.tutar}
                  <button onClick={() => onEkFiyatSil(product.id, f.id)} style={{ border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex" }}>
                    <X size={10} />
                  </button>
                </span>
              ))}
              {/* Hammaddede de satış olduğu için ek fiyat tipi artık seçilebiliyor; önceden
                  "Alış" sabit yazılıydı ve seçilen tip yok sayılıyordu.
                  YORUM ÖZNİTELİKLERİN ARASINA KONULAMAZ — sözdizimi hatası verir (bkz. sık
                  karşılaşılan hata kalıpları, 1. madde). */}
                          </div>
          )}
          </div>
        </div>
        {/* Düzenle / pasife al / sil ikonları kart BAŞLIĞINA taşındı — burada tekrar edilmiyor. */}
      </div>
      </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{
            flex: open ? "0 0 auto" : 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12,
            background: "transparent", border: "none", cursor: "pointer", textAlign: "left", padding: 0,
          }}
        >
          {open ? null : product.kapakResmi ? (
            <ColorSwatch src={product.kapakResmi} editable={false} size={44} />
          ) : (
            <div
              title={product.kategori}
              style={{
                width: 44, height: 44, borderRadius: "var(--erp-r-md)", flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: alfaEkle((CAT_COLORS[product.kategori] || "var(--erp-text-2)"), "18"),
                border: `1px solid ${alfaEkle((CAT_COLORS[product.kategori] || "var(--erp-text-2)"), "33")}`,
              }}
            >
              <KategoriIkonu kategori={product.kategori} size={21} />
            </div>
          )}
          {!open && <span style={{ fontWeight: 700, fontSize: 16, flex: 1, overflowWrap: "anywhere", color: product.pasif ? "var(--erp-text-3)" : undefined }}>
            {product.ad}
            {product.pasif && (
              <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-purple)", background: "#6B4E8A18", padding: "1px 6px", borderRadius: "var(--erp-r-pill)", marginLeft: 6 }}>pasif</span>
            )}
            {siteRozeti}
          </span>}
          {open ? <ChevronDown size={18} color="var(--erp-text-3)" /> : <ChevronRight size={18} color="var(--erp-text-3)" />}
        </button>

        {/* DÜZENLEME MODUNDA BAŞLIK EYLEMLERİ (20 Eylül): Kaydet · Vazgeç. */}
        {showEdit && editForm && (
          <>
            <button type="button" className="btn-primary btn-save" data-kart-eylem="kaydet"
              title="Kaydet · Ctrl+S" onClick={(e) => { e.stopPropagation(); editKaydet(); }}
              style={{ padding: "5px 12px", fontSize: 12 }}>
              <Save size={13} /> Kaydet
            </button>
            <button type="button" className="btn-ghost" data-kart-eylem="vazgec"
              title="Vazgeç · Esc" onClick={(e) => { e.stopPropagation(); setShowEdit(false); setEditForm(null); }}
              style={{ padding: "5px 12px", fontSize: 12 }}>
              <X size={13} /> Vazgeç
            </button>
          </>
        )}
        {!showEdit && (<>
        <button
          type="button"
          data-kart-eylem="duzenle"
          onClick={() => { setOpen(true); editAc(); }}
          title="Ürünü düzenle"
          className="btn-ikon"
          style={{ flexShrink: 0 }}
        >
          <Pencil size={15} />
        </button>
        {/* PASİFE AL / SİL İKONLARI KALKTI (v1.636.0): şeride sağ tık (uzun basma) menüsünde. */}
        {open && duzenBaglami && duzenBaglami.yetkili && (
          <button type="button" className="btn-ikon" data-duzen-ac="urunKarti" title="Ekran düzeni — sekmelerin sırası/gizlenmesi; Stok Bilgileri'nde bölümlerin yeri ve genişliği"
            onClick={() => { if (sekmeAcRef.current) sekmeAcRef.current(); if (cardTab === "stok" && stokAcRef.current) stokAcRef.current(); }} style={{ flexShrink: 0 }}>
            <LayoutGrid size={15} />
          </button>
        )}
        </>)}
      </div>
      </div>

      {open && (
        <div style={{ padding: "0 16px 16px" }}>

      {urunSilOnay && (() => {
        const bagliUretimler = (uretim || []).filter((o) => o.urunId === product.id);
        const bagliSiparisSayisi = (siparisler || []).filter((s) => s.kalemler.some((k) => k.urunId === product.id)).length;
        const hammaddesiOlarakKullanan = (tumUrunler || []).filter(
          (p) => p.id !== product.id && (p.recete || []).some((r) => r.hammaddeUrunId === product.id)
        );
        const hareketSayisi = (product.hareketler || []).length;
        const baglantiVarMi = hareketSayisi > 0 || bagliUretimler.length > 0 || bagliSiparisSayisi > 0 || hammaddesiOlarakKullanan.length > 0;
        const alisSayisi = (product.hareketler || []).filter((h) => h.kaynak === "Satınalma").length;
        const satisSayisi = (product.hareketler || []).filter((h) => h.kaynak === "Satış").length;
        const uretimHareketSayisi = (product.hareketler || []).filter((h) => h.uretimId || (h.kaynak || "").startsWith("Üretim")).length;
        const digerHareketSayisi = hareketSayisi - alisSayisi - satisSayisi - uretimHareketSayisi;
        return (
          <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 14 }}>
            {baglantiVarMi ? (
              <>
                {/* Bağlantılı ürün SİLİNMEZ. Eskiden burada "Evet, Hepsini Sil" düğmesi vardı ve
                    ürünle birlikte hareketleri, üretimleri, sipariş kalemlerini ve reçete satırlarını
                    da götürüyordu. Bu kayıtlar birbirine bağlı bir ağ; bir düğümü çekip almak bağlı
                    olduğu her yerde delik açıyordu. Artık silme değil, NEDEN silinemediği gösteriliyor. */}
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", marginBottom: 6 }}>
                  "{product.ad}" silinemez — geçmişi olan ürünler silinmez.
                </div>
                <div style={{ fontSize: 11, color: "#7A3B22", marginBottom: 6 }}>
                  Bu ürüne bağlı kayıtlar var. Ürünü silmek, bu kayıtların bağlandığı her yerde
                  (cari ekstresi, üretim geçmişi, reçete maliyeti) tutarsızlık bırakırdı.
                </div>
                <ul style={{ margin: "0 0 8px", paddingLeft: 18, fontSize: 12, color: "var(--erp-text)" }}>
                  {alisSayisi > 0 && <li>{alisSayisi} alış hareketi</li>}
                  {satisSayisi > 0 && <li>{satisSayisi} satış hareketi</li>}
                  {uretimHareketSayisi > 0 && <li>{uretimHareketSayisi} üretim hareketi</li>}
                  {digerHareketSayisi > 0 && <li>{digerHareketSayisi} diğer stok hareketi</li>}
                  {bagliUretimler.length > 0 && <li>{bagliUretimler.length} üretim siparişi ({bagliUretimler.map((o) => o.siparisNo).join(", ")})</li>}
                  {bagliSiparisSayisi > 0 && <li>{bagliSiparisSayisi} siparişte kullanılıyor</li>}
                  {hammaddesiOlarakKullanan.length > 0 && <li>Şu ürünlerin reçetesinde hammadde: {hammaddesiOlarakKullanan.map((p) => p.ad).join(", ")}</li>}
                </ul>
                <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 8, lineHeight: 1.6 }}>
                  Ürünü kullanımdan kaldırmak istiyorsanız yeni işlem girmeyin; geçmişi olduğu gibi kalsın.
                  Gerçekten silmeniz gerekiyorsa önce bağlı kayıtları tek tek kaldırmanız gerekir.
                </div>
                <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setUrunSilOnay(false)}>
                  Anladım
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", marginBottom: 8 }}>
                  Bu ürünü silmek istediğinize emin misiniz?
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => { onRemoveProduct(product.id); setUrunSilOnay(false); }}>
                    <Trash2 size={13} /> Evet, Sil
                  </button>
                  <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setUrunSilOnay(false)}>
                    Vazgeç
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {showEdit && editForm && (
        <div style={{ background: "#fff", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 14, marginBottom: 14 }}>
          {/* KAYDET/VAZGEÇ KART BAŞLIĞINA TAŞINDI (kullanıcı, 20 Eylül: "Kaydet bazen aşağıda
              bazen yukarıda... tek tipe almamız lazım"). Cari kartıyla aynı düzen: düzenleme
              modunda başlıkta Kaydet · Vazgeç, gövdede eylem düğmesi yok. */}
          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr 1fr", gap: 10 }}>
            <Field label="Ürün Adı">
              <input value={editForm.ad} onChange={(e) => setEditForm({ ...editForm, ad: e.target.value })} style={inputStyle} />
            </Field>
            <Field label="Stok Kodu">
              <input data-stok-kodu value={editForm.stokKodu || ""} onChange={(e) => setEditForm({ ...editForm, stokKodu: e.target.value })} placeholder="opsiyonel" style={inputStyle} />
            </Field>
            <Field label="Birim">
              {/* ÜRÜNÜN MEVCUT BİRİMİ LİSTEDE YOKSA yine de gösterilir.
                  Aksi halde tarayıcı listenin İLK seçeneğini gösteriyor ve kullanıcı ürünün
                  birimini yanlış biliyor: "çift" olan bir ürün "Desi" görünüyor, kaydete
                  basıldığında da gerçekten Desi'ye dönüyordu.
                  Uyuşmazlık genelde büyük/küçük harften geliyor ("çift" ve "Çift" ayrı değerler). */}
              {(() => {
                const mevcut = editForm.birim || "";
                const secenekler = birimSecenekleri(tanimlarBirimler, mevcut);
                const listedeVar = (tanimlarBirimler || []).some((b) => b.ad === mevcut) ||
                  (!(tanimlarBirimler || []).length && BIRIMLER.includes(mevcut));
                return (
                  <>
                    <select
                      value={mevcut}
                      onChange={(e) => setEditForm({ ...editForm, birim: e.target.value })}
                      style={{ ...inputStyle, ...(listedeVar ? {} : { borderColor: "var(--erp-orange)" }) }}
                    >
                      {secenekler.map((ad) => (
                        <option key={ad} value={ad}>{ad}{!listedeVar && ad === mevcut ? " (tanımlı değil)" : ""}</option>
                      ))}
                    </select>
                    {!listedeVar && mevcut && (
                      <span style={{ fontSize: 10, color: "var(--erp-warn)", marginTop: 3, display: "block", lineHeight: 1.5 }}>
                        Bu birim Tanımlar'daki listede yok. Listeden birini seçebilir ya da
                        Tanımlar → Birimler'e ekleyebilirsiniz.
                      </span>
                    )}
                  </>
                );
              })()}
            </Field>
            {/* Mamulde ölçü tipi seçilmez — her zaman Beden. Alan gizlenir, değer korunur. */}
            {!isMamul && (
              <Field label="Ölçü Tipi">
                {/* Ölçü kullanımı belirlenmiş kartta kilitli (v1.744.116): tip karttaki "Renk / ölçü kullanımı"ndan gelir. */}
                <select value={editForm.olcuTipi} disabled={!!product.olcuKullanimi} title={product.olcuKullanimi ? "Ölçü kullanımı belirlenmiş — kartın varyant bölümündeki 'Renk / ölçü kullanımı'ndan" : undefined} onChange={(e) => setEditForm({ ...editForm, olcuTipi: e.target.value })} style={inputStyle}>
                  <option value="Beden">Beden</option>
                  <option value="Boyut">Boyut</option>
                </select>
              </Field>
            )}
            {/* RENK ALANININ BAŞLIĞI (v1.494.0): bu stokta "renk" ekseni ne anlama geliyor — Baskı,
                Kalınlık, Tip, Marka, Cins… Değerler yine renk alanında; yalnız her yerde bu ad yazar.
                Öneriler listeden, istenen ad serbest yazılır. */}
            <Field label="Renk alanının başlığı">
              <input
                list="renk-baslik-onerileri"
                data-renk-basligi-duzenle="1"
                value={editForm.renkBasligi || ""}
                onChange={(e) => setEditForm({ ...editForm, renkBasligi: e.target.value })}
                placeholder="Renk"
                style={inputStyle}
              />
              <datalist id="renk-baslik-onerileri">
                {RENK_BASLIK_ONERILERI.map((o) => <option key={o} value={o} />)}
              </datalist>
            </Field>
            <Field label="KDV oranı">
              <select value={editForm.kdvOrani || ""} data-urun-kdv-orani="1"
                onChange={(e) => setEditForm({ ...editForm, kdvOrani: e.target.value })} style={inputStyle}>
                <option value="">Varsayılan (%{varsayilanKdvOrani(product, firmaBilgileri)})</option>
                {KDV_ORANLARI.map((o) => <option key={o} value={String(o)}>%{o}</option>)}
              </select>
            </Field>
            <Field label="Tüm Renk/Bedenlere Min. Stok Uygula (opsiyonel)">
              <input
                type="number" value={editForm.minStokTumu}
                onChange={(e) => setEditForm({ ...editForm, minStokTumu: e.target.value })}
                placeholder="Boş bırakırsanız değişmez"
                style={inputStyle}
              />
            </Field>
          </div>
        </div>
      )}

      {(() => {
        const siparisSayisi = (siparisler || []).filter((s) => s.kalemler.some((k) => k.urunId === product.id)).length;
        // Bu ürünü REÇETESİNDE kullanan mamuller. Bir hammaddeyi değiştirmeden ya da pasife almadan
        // önce "bu nerelerde kullanılıyor" sorusunun cevabı gerekiyor; şimdiye kadar bunu bulmanın
        // tek yolu ürünleri tek tek açıp reçetelerine bakmaktı.
        const kullananSayisi = (tumUrunler || []).filter(
          (u) => u.id !== product.id && (u.recete || []).some((r) => r.hammaddeUrunId === product.id)
        ).length;
        const sekmeler = [
          { key: "stok", label: "Stok Bilgileri", gizlenemez: true },
          // Sayı, HAM satır sayısı değil ekranda görünen SATIR (hammadde girişi) sayısıdır.
          // Ham sayı yanıltıcıydı: reçete her mamul renk × beden için ayrı kayıt tuttuğu için
          // 5 hammaddelik bir reçete "131" gibi görünüyor ve hiçbir şey ifade etmiyordu.
          // Satın alınan üründe (v1.744.29) reçete / maliyet / kapasite sekmesi yok: üretilmez, maliyeti alış fiyatı.
          ...(isMamul && !satinAlinanMi(product)
            // Prosessiz reçete satırı üretimde HİÇ düşülmez — sekme etiketinde uyarmak, kullanıcının
            // reçeteyi açıp tek tek bakmasını beklemekten iyi.
            ? [{
                key: "recete",
                label: (() => {
                  const gruplar = receteGrupla(product.recete || []);
                  const prosessiz = gruplar.filter((g) => !(g.satirlar[0] && g.satirlar[0].proses)).length;
                  return `Reçete (${gruplar.length})${prosessiz > 0 ? ` ⚠ ${prosessiz} prosessiz` : ""}`;
                })(),
              }, { key: "maliyet", label: "Maliyet" },
              // KAPASİTE (v1.703.0): proses başına makine + kalıp/bıçak bağı; planlama gün hesabını buradan yapar.
              ...(onKapasiteKaydet && tanimlarTum ? [{ key: "kapasite", label: `Kapasite${Object.values(product.kapasite || {}).filter((b) => b && b.makineId).length ? ` (${Object.values(product.kapasite).filter((b) => b && b.makineId).length})` : ""}` }] : [])]
            : []),
          { key: "fiyat", label: `Fiyatlandırma${(product.fiyatKurallari || []).length > 0 ? ` (${(product.fiyatKurallari || []).length})` : ""}` },
          { key: "siparisler", label: `Siparişler (${siparisSayisi})` },
          // Stok hareketleri ve özel kodlar kartın EN ALTINDA duruyordu: her ürün açılışında
          // ekranı uzatıyor, arandığında ise sayfayı sonuna kadar kaydırmak gerekiyordu.
          { key: "hareketler", label: `Stok Hareketleri (${hareketleriGrupla(product.hareketler || []).length})` },
          // BARKODLAR — hangi renk/bedende hangi kod var, tek yerde.
          // Kodlar varyantların üstünde duruyordu ve yalnızca etiket basarken görülüyordu;
          // "bu kod hangi ürünün" sorusunu tersinden cevaplayacak bir yer yoktu.
          { key: "barkodlar", label: `Barkodlar (${(product.variants || []).filter((v) => varyantinBarkodu(product, v, barkodTanimlari)).length})` },
          // Sekme yalnızca gerçekten kullanılıyorsa çıkar; boş bir sekme göstermek gürültü olur.
          ...(kullananSayisi > 0 ? [{ key: "kullanim", label: `Kullanıldığı Ürünler (${kullananSayisi})` }] : []),
          // SEKME HER ZAMAN VAR. Önceden "uygulanan alan yoksa hiç çıkmasın" kuralı vardı;
          // gerekçesi "içi boş bir sekme kullanıcıyı 'bir şey mi eksik' diye düşündürür"dü.
          // Alan EKLEME buraya gelince o kural bir KISIR DÖNGÜYE dönüştü: alan eklemenin yolu
          // sekmenin içinde, sekme ise alan olmadan açılmıyordu. Boş sekme artık boş değil —
          // içinde "Alan Ekle" ve durumun sebebi var.
          // TEKNİK ÇİZİM (kullanıcı, 17 Eylül: "stok kartı içinde üretim teknik çizimlerini
          // yükleyeceğimiz, teknik resim detayları vereceğimiz sekme ekleyelim; o alan oluşsun,
          // altını dolduracağız"). Şimdilik iskelet: çizim görselleri + ölçü/malzeme notları.
          // Mamulde her zaman, hammaddede yalnız çizim varsa çıkıyor — deri/iplik kartında boş
          // bir "teknik çizim" sekmesi gürültü olurdu.
          ...((product.kategori === "Mamul" || (product.teknikCizimler || []).length > 0)
            ? [{ key: "teknik", label: `Teknik Çizim${(product.teknikCizimler || []).length > 0 ? ` (${product.teknikCizimler.length})` : ""}` }]
            : []),
          {
            key: "kodlar",
            label: (() => {
              const dolu = ozelKodCiftleri(product, tanimlarOzelKodAlanlari).length;
              return `Özel Kodlar${dolu > 0 ? ` (${dolu})` : ""}`;
            })(),
          },
        ];
        // SEKME SIRASI / GİZLEME (v1.524.0): sıra ve gizlilik Tanımlar'da (bulutta) — her ürün kartında aynı.
        return <DuzenliSekmeler ekran="urunKartiSekmeleri" sekmeler={sekmeler} aktif={cardTab} onSec={setCardTab} acRef={sekmeAcRef} disIkon
          // TEK ÇUBUK (v1.537.0 — son denetim): Stok Bilgileri'ndeyken ikon iki kipi birden açıyordu ve iki ayrı "Düzeni kaydet"
          // çubuğu çıkıyordu; biri kaydedilince diğeri kipte kalıyordu. Blok düzeni artık bu çubukla kaydedilir/vazgeçilir.
          ekKontrol={stokKontrolRef} ekAciklama={cardTab === "stok" ? "Aşağıdaki Stok Bilgileri blokları da bu çubukla kaydedilir." : ""} />;
      })()}

      {/* EKRAN DÜZENİ (v1.524.0 — kullanıcı: "Ürün kartına da düzen ekle"): Stok Bilgileri sekmesinin üç bölümü
          blok. Aralık 0: bölümler kendi kenar boşluklarını zaten taşıyor, ızgara boşluğu ikiye katlardı. */}
      {cardTab === "stok" && (
      <DuzenAlani ekran="urunKartiStok" aralik={0} acRef={stokAcRef} disIkon kontrolRef={stokKontrolRef} cubuksuz bloklar={[
      { id: "stokDurumu", ad: "Stok durumu", icerik: (<>
      {/* ---- STOK DURUMU ----
          Beş büyüklük ve ilişkileri (sütun başlıklarında da açıklanıyor):
            serbest         = stok − rezerve
            beklenenSerbest = serbest + rezervesiz satın alma
          Satıra tıklanınca hangi siparişin ne istediği ve hangi alışın yolda olduğu açılır. */}
      {(() => {
        const satirlar = [];
        (product.variants || []).forEach((v) => {
          // ORTAK ÇEKİRDEK (6 Aralık, inceleme 401-B4): Rezervasyon deposu / MRP ile aynı talep sınırı (`ihtiyac`).
          const d = stokDurumu(product.id, v.renk, v.beden, tumSiparisler, stokRezervasyonlari, [product], kartOrtakIhtiyac);
          // Hareketsiz varyantları gizle: ne stok, ne talep, ne yoldaki alım varsa satır boş olur.
          if (d.stok === 0 && d.toplamTalep === 0 && d.yoldaSerbest === 0 && d.yoldaRezerve === 0) return;
          satirlar.push({ renk: v.renk, beden: v.beden, ...d });
        });
        if (satirlar.length === 0) return null;
        const acikVar = satirlar.some((s) => s.acikToplam > 0);
        return (
          <div style={{ background: "var(--erp-panel)", border: `1px solid ${acikVar ? "var(--erp-orange)" : "#C9A063"}`, borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7, flexWrap: "wrap" }}>
              <Boxes size={14} color="var(--erp-brown)" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-brown)" }}>Stok Durumu</span>
              <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>
                {/* FORMÜL SAYILARI TUTMAK ZORUNDA.
                    Eskiden "beklenen = serbest + satın alma" yazıyordu. SATIN ALMA sütunu artık
                    REZERVELİ alımları da gösterdiği için (v1.110.0) formül sayıları tutmuyordu:
                    satırda serbest 1 · satın alma 6 · beklenen 1 görünüyor, formül 7 diyordu.
                    Beklenen yalnızca REZERVESİZ alımı sayar — rezerveli mal geldiğinde başka bir
                    siparişe gider, serbest kalmaz. */}
                {/* SÜTUN ADIYLA AÇIKLAMA AYNI KELİMEYİ KULLANMAK ZORUNDA.
                    Sütun başlığı AYRILAN'a çevrildi ama bu satır hâlâ "rezerve" diyordu; ekranda
                    iki farklı ad aynı sütunu anlatıyordu.

                    Kullanıcının ikinci sorusu: "her rengin rezervesi var ama sadece Beyaz 36'da
                    görünüyor, diğerlerinde neden yok?" Cevap AYRILAN'ın tanımında: stoktan ayrılır.
                    Stok yoksa ayrılacak bir şey de yoktur; rezervasyonun kendisi TALEP sütununda
                    duruyor. Bu cümle açıklamaya EKLENDİ — ipucunda yazıyordu ama telefonda ipucu
                    görünmüyor. */}
                ayrılan = açık taleplere STOKTAN verilen (otomatik) · stok yoksa 0 olur,
                {" "}rezervasyonun tamamı TALEP sütununda ·{" "}
                serbest = stok − ayrılan ·{" "}
                beklenen serbest = serbest + tahsis edilmemiş alış siparişi
              </span>
              <span style={{ marginLeft: "auto", fontSize: 10, color: "var(--erp-text-3)" }}>satır detayı için tıklayın</span>
            </div>
            <StokDurumuTablosu
              satirlar={satirlar}
              birim={product.birim}
              onGoToSiparis={onGoToSiparis}
            />
          </div>
        );
      })()}
      </>) },
      { id: "renkBeden", ad: "Renkler ve bedenler", gizlenemez: true, icerik: (

      <div>
        {/* Tek bir başlık: "Renkler ve Bedenler" — tıklanınca TÜM renk×beden matrisi birlikte açılır/kapanır. */}
        <button
          type="button"
          onClick={() => setStokMatrisAcik((v) => !v)}
          style={{
            width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
            background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", cursor: "pointer", textAlign: "left",
            marginBottom: stokMatrisAcik ? 10 : 0,
          }}
        >
          {/* Başlık ürünün renk başlığıyla (v1.494.0): "Kalınlık ve Bedenler", "Baskı ve Bedenler". */}
          <span style={{ fontWeight: 700, fontSize: 13, color: "var(--erp-text)" }}>{renkBasligi(product) === "Renk" ? "Renkler" : renkBasligi(product)} ve {(product.olcuTipi || "Beden") === "Boyut" ? "Boyutlar" : "Bedenler"}</span>
          <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
            {/* Yer tutucu sayılmıyor: renksiz-ölçüsüz üründe "1 renk × 1 beden" yanıltıyordu.
                GERÇEK RENK · RENKSİZ · VARYANT AYRI (v1.744.73 — kullanıcı: "Başlık gerçek renk sayısıyla varyant sayısını ayrı ve tutarlı
                göstersin"): DENEME HAMMADDE'de başlık "1 renk" derken tabloda iki satır (Bej + renksiz) vardı. Renksiz satır ayrıca yazılır,
                varyant sayısı tablodaki hücre sayısıdır. */}
            {(() => {
              const rs = renkler.filter((r) => !renksizSatir(r)).length;
              const renksiz = renkler.some((r) => renksizSatir(r));
              const bs = bedenler.filter((b) => olcuGoster(b)).length;
              const vs = (product.variants || []).length;
              // Sıfır olan taraf yazılmıyor: bedensiz renkli üründe "2 renk × 0 beden" garip duruyordu.
              const ra = renkBasligi(product).toLocaleLowerCase("tr-TR");
              const renkMetni = [rs ? `${rs} ${ra}` : "", renksiz ? "renksiz" : ""].filter(Boolean).join(" + ");
              const ust = [renkMetni, bs ? `${bs} beden` : ""].filter(Boolean).join(" × ") || "tek stok kalemi";
              return <span data-renk-baslik-sayim={`${rs}|${renksiz ? 1 : 0}|${bs}|${vs}`}>{ust} · {vs} varyant</span>;
            })()}
          </span>
          {/* Başlık kapalıyken de görünsün (v1.744.55): sunucuya kaydedilmemiş satır varsa sayısı başlıkta. */}
          {(() => {
            const n = renkler.reduce((t, r) => t + bedenler.filter((b) => kimlikReddiOku(product.id, r, b)).length, 0);
            return n ? (
              <span data-kaydedilmeyen-satir={n} style={{ padding: "1px 8px", borderRadius: 10, fontSize: 11, fontWeight: 700, color: "#fff", background: "var(--erp-warn)", whiteSpace: "nowrap" }}>
                {n} satır sunucuya kaydedilmedi
              </span>
            ) : null;
          })()}
          <span style={{ marginLeft: "auto", display: "flex" }}>
            {stokMatrisAcik ? <ChevronDown size={18} color="var(--erp-text-3)" /> : <ChevronRight size={18} color="var(--erp-text-3)" />}
          </span>
        </button>

        {stokMatrisAcik && (() => {
          // RENK KODU (v1.645.6 — kullanıcı: "renk kodları da yazsın"): satırda iki kod — barkod renk kodu (Tanımlar'daki
          // 4 haneli "Renk kodu", etikette basılı olan) ve varsa kullanıcının elle girdiği ton kodu (`renk.kod`).
          const renkKodlari = (r) => {
            // RENKSİZ SATIRA KOD YAZILMAZ (v1.744.73): kimliği yok, ad ("Standart") Tanımlar'da aranınca kullanıcının açtığı gerçek "Standart"
            // renk kaydının kodları (0021 · 109) renksiz satıra yapışıyordu. Barkod HESABI değişmedi (077: tanımlı "Standart" kodu kazanır).
            if (renksizSatir(r) || kimligiBulunamayanSatir(r)) return { barkod: "", ton: "" };
            const v = (product.variants || []).find((x) => kodEsit(x.renk, r));
            const t = renkTanimiBul(barkodTanimlari, v && v.renkId, r);
            const barkod = t && t.barkodKodu ? String(t.barkodKodu).padStart(4, "0") : "";
            const ton = t && !t.modelRengiMi && t.kod != null && String(t.kod).trim() && String(t.kod) !== barkod ? String(t.kod).trim() : "";
            return { barkod, ton };
          };
          const aranan = stokRenkArama.trim();
          const gorunenRenkler = !aranan ? renkler : renkler.filter((r) => {
            const k = renkKodlari(r);
            // Her kelime adda ya da kodlarda geçmeli ("siyah 12" → Siyah Süet 0012).
            const havuz = `${r} ${k.barkod} ${k.ton}`.toLocaleLowerCase("tr-TR");
            return aranan.toLocaleLowerCase("tr-TR").split(/\s+/).every((p) => havuz.includes(p));
          });
          // SABİT ÇERÇEVE (v1.645.6): 47 renkli deride liste sayfayı aşağı uzatıyordu; tablo en fazla ~10 satır
          // yüksekliğinde, kendi içinde kayıyor, başlık satırı yapışkan.
          return (<>
          {renkler.length > 6 && (
            <div style={{ position: "relative", maxWidth: 320, marginBottom: 8 }}>
              <input data-stok-renk-arama="1" value={stokRenkArama} onChange={(e) => setStokRenkArama(e.target.value)}
                placeholder={`${renkBasligi(product)} adı ya da kodu ara…`} style={{ width: "100%", paddingRight: 28 }} />
              <AramaTemizle deger={stokRenkArama} onTemizle={() => setStokRenkArama("")} veri="stok-renk" />
            </div>
          )}
          <div data-stok-matrisi-cerceve="1" style={{ overflow: "auto", maxHeight: 520, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)" }}>
            <table data-stok-matrisi="kart" style={{ width: "auto", minWidth: "100%" }}>
              <thead style={{ position: "sticky", top: 0, zIndex: 2, background: "var(--erp-surface, #fff)" }}>
                <tr>
                  <th>{matrisKoseBasligi(renkler, bedenler, renkBasligi(product), product.olcuTipi || "Beden")}</th>
                  {bedenler.map((b) => (
                    <th key={b} className="mono" style={{ textAlign: "center", position: "relative" }}>
                      {/* "Standart" yer tutucusu yazılmıyor (v1.472.0, `olcuGoster`). */}
                      {olcuGoster(b, "Miktar")}
                      <SilOnayButonu onConfirm={() => onRemoveBeden(product.id, b)} boyut={12} baslikNormal={`${b} ölçüsü bu üründen kaldırılsın mı?`} />
                    </th>
                  ))}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {gorunenRenkler.length === 0 && (
                  <tr><td colSpan={bedenler.length + 2} style={{ textAlign: "center", color: "var(--erp-text-3)", padding: 14 }}>"{aranan}" ile eşleşen yok</td></tr>
                )}
                {gorunenRenkler.map((r) => { const kod = renkKodlari(r); return (
                  <tr key={r}>
                    <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                      <ColorSwatch
                        src={(product.renkResimleri || {})[r] || product.kapakResmi}
                        onUrlSave={(url) => onRenkResmiChange(product.id, r, url)}
                        onRemove={() => onRenkResmiRemove(product.id, r)}
                        size={26}
                        damga={stokResmiDamgasi(firmaBilgileri, [product.ad, kodEsit(r, OLCUSUZ_AD) ? "" : r])}
                      />
                      <RenkAciDugmesi urun={product} renk={r} durum={renkAciDurumu} anaGorsel={(product.renkResimleri || {})[r] || ""}
                        damga={stokResmiDamgasi(firmaBilgileri, [product.ad, kodEsit(r, OLCUSUZ_AD) ? "" : r])} />
                      {kimligiBulunamayanSatir(r) && (
                        <span data-renk-kimligi-bulunamadi="1" title="Bu satırın renk kimliği Tanımlar'da bulunamadı (bozuk ya da okunamayan kimlik). Renksiz sayılmaz; barkodu basılmaz, renk atanmaz."
                          style={{ marginRight: 6, padding: "1px 7px", borderRadius: 10, fontSize: 10, fontWeight: 700, color: "#fff", background: "var(--erp-warn)" }}>Renk kaydı bulunamadı</span>
                      )}
                      {!renksizSatir(r) ? (olcuGoster(r) || r) : (
                        // "Renksiz" (v1.744.73): ad boş kalıyordu; satırın renksiz varyant olduğu yazılır.
                        <span data-renksiz-satir="1" style={{ fontStyle: "italic", fontWeight: 500, color: "var(--erp-text-2)" }}>Renksiz</span>
                      )}
                      {(kod.barkod || kod.ton) && (
                        <span className="mono" data-stok-renk-kodu="1" style={{ marginLeft: 8, fontSize: 11, fontWeight: 500, color: "var(--erp-text-3)" }}>
                          {[kod.barkod, kod.ton].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {(() => {
                        const ret = bedenler.map((b) => kimlikReddiOku(product.id, r, b)).find(Boolean);
                        return ret ? (
                          <span data-sunucuya-kaydedilmedi={r} title={`${ret.sebep}\n\nBu satır yalnız bu ekranda duruyor; sunucuda YOK. Kaldırıp düzelterek yeniden ekleyin.`}
                            style={{ marginLeft: 8, padding: "1px 7px", borderRadius: 10, fontSize: 10, fontWeight: 700, color: "#fff", background: "var(--erp-warn)", whiteSpace: "nowrap" }}>
                            Sunucuya kaydedilmedi
                          </span>
                        ) : null;
                      })()}
                      <SilOnayButonu onConfirm={() => onRemoveRenk(product.id, r)} boyut={12} baslikNormal={!renksizSatir(r) ? `${r} rengi bu üründen kaldırılsın mı?` : "Renksiz varyant bu üründen kaldırılsın mı?"} />
                    </td>
                    {bedenler.map((b) => {
                      const qty = getQty(r, b);
                      const minStok = getMinStok(r, b);
                      const low = qty <= minStok;
                      const rezerve = isMamul
                        ? mamulRezerveHesapla(product.id, r, b, siparisler)
                        : hammaddeRezerveHesapla(product.id, r, b, uretim, tumUrunler);
                      return (
                        <td key={b} data-hucre-kaydedilmedi={kimlikReddiOku(product.id, r, b) ? "1" : undefined} title={(kimlikReddiOku(product.id, r, b) || {}).sebep}
                          style={{ textAlign: "center", ...(kimlikReddiOku(product.id, r, b) ? { background: "#FCEAEA", outline: "1px dashed var(--erp-warn)" } : {}) }}>
                          <StokGirisHucre
                            qty={qty}
                            low={low}
                            minStok={minStok}
                            rezerve={rezerve}
                            onMinStokChange={(deger) => onMinStokGuncelle(product.id, r, b, deger)}
                            onGoToSiparis={onGoToSiparis}
                            onGoToUretim={onGoToUretim}
                          />
                        </td>
                      );
                    })}
                    <td></td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
          </>);
        })()}
      </div>) },
      { id: "renkBedenEkle", ad: "Renk / beden ekle", icerik: (

      <div style={{ display: "flex", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
        {/* Hammadde renk / ölçü kullanımı (v1.744.116): ekleme düğmeleri bu seçime göre süzülür. */}
        {!isMamul && <div style={{ flexBasis: "100%" }}><HammaddeYapiSatiri product={product} showToast={showToast} /></div>}
        {addingRenk ? (
          <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12, minWidth: 280 }}>
            {isMamul && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>Kaç renkli?</span>
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { setRenkEkleSayisi(n); setNewRenk(""); setYeniModelRengiModu(false); setYmrPozisyonSecimleri({}); setYeniTekliRenkGiris(false); }}
                    style={{
                      width: 24, height: 24, borderRadius: "50%", border: `1.5px solid ${renkEkleSayisi === n ? "var(--erp-purple)" : "var(--erp-border)"}`,
                      background: renkEkleSayisi === n ? "#EDE7F2" : "#fff", color: renkEkleSayisi === n ? "var(--erp-purple)" : "var(--erp-text-2)",
                      cursor: "pointer", fontSize: 11, fontWeight: 700,
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            {!yeniModelRengiModu ? (() => {
              // Seçilen "kaç renkli" değerine uygun, ZATEN TANIMLI (bu ürüne henüz eklenmemiş) renk/kombinasyonları listeler.
              // BAŞKA TİPİN RENGİ YAZINCA BULUNUR (v1.471.0): hammaddede liste ürünün malzeme tipine göre
              // dar, ama başka tipin rengi yazılınca öneriye giriyor — seçilince bu tipe de bağlanıp
              // ORTAK renk oluyor (`renkleriTipeBagla`). Yeni ürün formundaki kuralın aynısı.
              const digerTipRenkleri = !isMamul && product.malzemeTipi && newRenk.trim()
                ? tanimlarRenkler.filter((r) => !renkler.includes(r.ad) && !renkTipeUygunMu(r, product.malzemeTipi) && !kombinasyonEtiketiFormatindaMi(r.ad))
                : [];
              const uygunSecenekler = !isMamul || renkEkleSayisi === 1
                // KİMLİK ESASLI (v1.744.54): seçenek bir renk KAYDIDIR (id). Aynı adda birden çok kayıt varsa etiket tür ve kodla ayrışır
                // ("Kahve — Renk · kod K2"); seçilince kaydın kimliği ürüne kadar taşınır, ad yalnız gösterimdir.
                ? [...(isMamul && (tanimlarRenkler || []).some((r) => r.urunStok) ? eklenebilirRenkler.filter((r) => r.urunStok) : eklenebilirRenkler), ...digerTipRenkleri].map((r) => ({ id: r.id, ad: r.ad, etiket: kartRenkEtiketi(r) }))
                : eklenebilirKombinasyonlar.filter((k) => k.renkIdler.length === renkEkleSayisi);
              return (
                <div>
                  {/* Tek renk eklemede kutu HER ZAMAN (v1.555.0): öneri listesi boşken de (bütün tanımlı renkler
                      ekliyse) yeni renk yazılabilsin — eskiden yalnız "Tanımlı renk yok" yazıyordu. */}
                  {uygunSecenekler.length > 0 || !isMamul || renkEkleSayisi === 1 ? (<>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 8 }}>
                      {/* Tanımlı renk / model rengi de yazarak süzülüyor (v1.466.0). */}
                      <div style={{ width: 240 }}>
                        {/* SERBEST YAZIM (v1.555.0 — kullanıcı: "renk eklerken renk yok ise ortak açılsın mı diye
                            sor ve renk aç, stokta tedarikçideki gibi"). Önce `yalnizListeden`di: listede olmayan
                            "Light" yazılıp Ekle'ye dokununca kutu odağı kaybedip yazılanı siliyordu, Ekle de
                            kapalı kalıyordu. Artık yazılan kalır; tanımsızsa aşağıda sorulur. */}
                        <AramaliMetin
                          veriAdi="data-kart-renk-arama"
                          deger={newRenk}
                          onDegis={(v) => { setNewRenk(v); setRenkAcSorusu(null); }}
                          oneriler={uygunSecenekler.map((s) => s.etiket)}
                          placeholder="Renk yazın ya da seçin…"
                        />
                      </div>
                      <button
                        className="btn-primary"
                        data-kart-renk-ekle="1"
                        disabled={!newRenk.trim() || !!renkAcSorusu}
                        onClick={() => {
                          const ad = newRenk.trim();
                          if (!ad) return;
                          const secenek = uygunSecenekler.find((s) => kodEsit(s.etiket, ad));
                          if (secenek) {
                            // Tek renkte seçenek bir renk kaydı (ad + id); çok renklide model rengi (etiket = ad, id = model rengi kaydı).
                            const secAd = secenek.ad || secenek.etiket;
                            onAddRenk(product.id, secAd, { renkId: secenek.id });
                            // Hammaddede seçilen renk ürünün malzeme tipine bağlanır (v1.471.0) —
                            // yeni ürün formundaki kuralın aynısı; genel renk o tipin rengi olur.
                            if (!isMamul && product.malzemeTipi && onRenkleriTipeBagla) onRenkleriTipeBagla([secAd], product.malzemeTipi);
                            setNewRenk(""); setAddingRenk(false); setRenkEkleSayisi(1);
                            return;
                          }
                          if (renkler.some((r) => kodEsit(r, ad))) { if (showToast) showToast(`"${ad}" bu üründe zaten var`); return; }
                          if (isMamul && renkEkleSayisi > 1) { if (showToast) showToast("Çok renkli model rengi listeden seçilir ya da aşağıdan oluşturulur"); return; }
                          // Tanımda VAR ama bu listede yok (ör. kombinasyon biçimli ad): tanımdaki adıyla eklenir.
                          // Aynı adda BİRDEN ÇOK kayıt varsa yazılan ad hangisi olduğunu söylemez: ilki seçilmez, listeden seçtirilir.
                          const tanimdakiler = (tanimlarRenkler || []).filter((r) => kodEsit(r.ad, ad));
                          if (tanimdakiler.length > 1) { if (showToast) showToast(`"${ad}" adında ${tanimdakiler.length} renk kaydı var — listeden tür ve kodla ayrılan kaydı seçin`); return; }
                          const tanimda = tanimdakiler[0];
                          if (tanimda) {
                            if (onYeniRenkKaydet) onYeniRenkKaydet(tanimda.ad, "Hammadde", !isMamul ? product.malzemeTipi : undefined);
                            onAddRenk(product.id, tanimda.ad, { renkId: tanimda.id });
                            setNewRenk(""); setAddingRenk(false); setRenkEkleSayisi(1);
                            return;
                          }
                          setRenkAcSorusu({ ad, renkKodu: "#C9B99A" });
                        }}
                      >
                        Ekle
                      </button>
                    </div>
                    {renkAcSorusu && (
                      // TEDARİKÇİDEKİ GİBİ: tanımsız değer sessizce eklenmez; ortak tanım açılıp açılmayacağı sorulur.
                      // Açılan renk TAM tanımlıdır: renk kodu (tek havuzdan), barkod kodu (`kodlariAta`, tanımlar
                      // yazılırken), hammaddede malzeme tipi bağı, görünüm rengi — sonra barkod/etiket "kod yok" demesin.
                      <div data-renk-ac-sorusu={renkAcSorusu.ad} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8,
                        padding: "8px 10px", border: "1px solid #C9A063", background: "var(--erp-hover)", borderRadius: "var(--erp-r-md)", fontSize: 12 }}>
                        <span style={{ flexBasis: "100%" }}>
                          <b>"{renkAcSorusu.ad}"</b> renk tanımlarında yok. Ortak renk olarak açılsın mı?
                          <span style={{ color: "var(--erp-text-2)" }}> Tanımlar'a eklenir, renk kodu ve barkod kodu otomatik verilir
                            {!isMamul && product.malzemeTipi ? `, "${product.malzemeTipi}" tipine bağlanır` : ""}; sonra bu ürüne eklenir.</span>
                        </span>
                        <label style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          Görünüm
                          <input type="color" data-renk-ac-hex="1" value={renkAcSorusu.renkKodu}
                            onChange={(e) => setRenkAcSorusu((s) => ({ ...s, renkKodu: e.target.value }))}
                            style={{ width: 34, height: 26, padding: 0, border: "1px solid var(--erp-border)", borderRadius: 4 }} />
                        </label>
                        <button type="button" className="btn-primary btn-save" data-renk-ac-evet="1" style={{ padding: "5px 12px", fontSize: 12 }}
                          onClick={() => {
                            // Önce ürüne, SONRA tanıma: tanımın bildirimi (renk kodu, barkod kodu) son kalsın, görülsün.
                            // MAMUL (v1.717.0): rengi ve 1 renkli model rengini `onAddRenk` açar (152 → 083); burada ayrıca
                            // `onYeniRenkKaydet` çağrılsaydı bayat tanımlarla aynı rengi ikinci kez açar, model rengini ezerdi.
                            onAddRenk(product.id, renkAcSorusu.ad, { renkKodu: renkAcSorusu.renkKodu });
                            if (onYeniRenkKaydet && !isMamul) onYeniRenkKaydet(renkAcSorusu.ad, "Hammadde", product.malzemeTipi, renkAcSorusu.renkKodu);
                            setRenkAcSorusu(null); setNewRenk(""); setAddingRenk(false); setRenkEkleSayisi(1);
                          }}>
                          <Check size={13} /> Evet, renk aç ve ekle
                        </button>
                        <button type="button" className="btn-ghost" data-renk-ac-hayir="1" style={{ padding: "5px 10px", fontSize: 12 }}
                          onClick={() => setRenkAcSorusu(null)}>
                          Vazgeç
                        </button>
                      </div>
                    )}
                  </>) : (
                    <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 8 }}>
                      {isMamul && renkEkleSayisi > 1
                        ? `${renkEkleSayisi} renkli tanımlı bir Model Rengi yok.`
                        : "Tanımlı renk yok."}
                    </div>
                  )}

                  {isMamul && renkEkleSayisi > 1 && onKombinasyonOlustur ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ color: "var(--erp-purple)", fontSize: 12 }}
                      onClick={() => setYeniModelRengiModu(true)}
                    >
                      <Plus size={12} /> Bu sayıda yeni Model Rengi oluştur
                    </button>
                  ) : renkEkleSayisi === 1 && (
                    // 1 renkli için de tutarlı davranış: liste dolu olsa bile "yeni renk ekle" seçeneği
                    // her zaman erişilebilir — istediğiniz renk listede yoksa buradan ekleyebilirsiniz.
                    yeniTekliRenkGiris ? (
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input
                          autoFocus
                          value={newRenk}
                          onChange={(e) => setNewRenk(e.target.value)}
                          placeholder="Yeni renk"
                          style={{ ...inputStyle, width: 120 }}
                        />
                        <button
                          className="btn-ghost"
                          onClick={() => {
                            if (onYeniRenkKaydet) {
                              onYeniRenkKaydet(newRenk, "Hammadde", !isMamul ? product.malzemeTipi : undefined);
                            }
                            onAddRenk(product.id, newRenk);
                            setNewRenk(""); setAddingRenk(false); setRenkEkleSayisi(1); setYeniTekliRenkGiris(false);
                          }}
                        >
                          Ekle
                        </button>
                        <button className="btn-ghost" onClick={() => { setYeniTekliRenkGiris(false); setNewRenk(""); }}><X size={13} /></button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ color: "var(--erp-purple)", fontSize: 12 }}
                        onClick={() => { setYeniTekliRenkGiris(true); setNewRenk(""); }}
                      >
                        <Plus size={12} /> Listede Yok, Yeni Renk Ekle
                      </button>
                    )
                  )}
                </div>
              );
            })() : (
              // Sistem 2: seçilen sayıda tanımlı Model Rengi yoktu — pozisyon bazlı yeni oluşturma.
              <div>
                {/* Not: aynı renk birden fazla pozisyonda tekrar edebilir (örn. Siyah/Kahve/Siyah
                    geçerli, farklı bir modeldir) — pozisyonlar arasında kısıtlama yok. */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  {Array.from({ length: renkEkleSayisi }, (_, i) => i + 1).map((poz) => {
                    return (
                      <label key={poz} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>{poz}. Renk</span>
                        {/* YAZARAK SEÇİM (v1.466.0 — kullanıcı: "buradaki renkleri de arama ile liste
                            daralsın"). Yalnız tanımlı tekli renkler (kombinasyon etiketleri hariç). */}
                        <div style={{ width: 170 }}>
                          <AramaliMetin
                            veriAdi="data-model-rengi-poz"
                            deger={ymrPozisyonSecimleri[poz] || ""}
                            onDegis={(v) => setYmrPozisyonSecimleri((s) => ({ ...s, [poz]: v }))}
                            oneriler={tanimlarRenkler.filter((r) => !kombinasyonEtiketiFormatindaMi(r.ad)).map((r) => r.ad)}
                            yalnizListeden
                            placeholder="Yazın ya da seçin…"
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={Array.from({ length: renkEkleSayisi }, (_, i) => i + 1).some((poz) => !tanimlarRenkler.some((r) => r.ad === ymrPozisyonSecimleri[poz]))}
                    onClick={() => {
                      const renkAdlari = Array.from({ length: renkEkleSayisi }, (_, i) => ymrPozisyonSecimleri[i + 1]);
                      const etiket = onKombinasyonOlustur(renkAdlari);
                      if (etiket) {
                        onAddRenk(product.id, etiket);
                        setYmrPozisyonSecimleri({}); setRenkEkleSayisi(1);
                        setYeniModelRengiModu(false); setAddingRenk(false);
                      }
                    }}
                  >
                    <Plus size={13} /> Model Rengi Olarak Ekle
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => setYeniModelRengiModu(false)}>
                    ← Listeden Seçmeye Dön
                  </button>
                </div>
              </div>
            )}

            <button
              className="btn-ghost"
              style={{ marginTop: 8 }}
              onClick={() => { setAddingRenk(false); setYeniModelRengiModu(false); setRenkEkleSayisi(1); setNewRenk(""); setYeniTekliRenkGiris(false); }}
            >
              <X size={13} /> Vazgeç
            </button>
          </div>
        ) : (
          <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
            {/* Renksiz hammaddede (v1.744.116) renk eklenmez — sunucu da KR120 ile reddeder. */}
            {hyRenkliVaryantOlabilirMi(product) && (
            <button className="btn-ghost" data-kart-renk-ekle-ac="1" onClick={() => { setAddingRenk(true); setRenksizAta(null); setYeniModelRengiModu(false); setRenkEkleSayisi(1); setYeniTekliRenkGiris(false); }}><Plus size={13} /> {renkBasligi(product)} Ekle</button>
            )}
            {/* RENKSİZ VARYANTA RENK ATA (v1.744.73) — "yeni renk ekle"den AYRI işlem. Yalnız hammaddede ve kartta renksiz varyant varken. */}
            {/* Renk / ölçü kullanımı belirlenmiş kartta yok (v1.744.116): renksiz kartta renk atanamaz, renkli kartta renksiz varyant olmaz. */}
            {!isMamul && !hammaddeYapisi(product) && renksizAtamaDurumu && onRenksizeRenkAta && (product.variants || []).some((v) => varyantRenksizMi(v, barkodTanimlari)) && (
              renksizAta ? (() => {
                const d = renksizAtamaDurumu(product, renksizAta.ad);
                const secenekler = (tanimlarRenkler || []).filter((x) => olcuGoster(x.ad));
                return (
                  <div data-renksiz-ata-panel="1" style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12, minWidth: 300, maxWidth: 520 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Renksiz varyanta renk ata</div>
                    <div style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 8 }}>
                      Yeni varyant AÇILMAZ: renksiz satır seçilen renge dönüşür. Renksizin stoğu, hareketi, reçete / sipariş / üretim bağı ya da
                      tedarikçi barkodu varsa, ya da renk kartta zaten varsa atama yapılmaz (birleştirme yok).
                    </div>
                    <div style={{ width: 240, marginBottom: 8 }}>
                      <AramaliMetin veriAdi="data-renksiz-ata-renk" deger={renksizAta.ad} onDegis={(v) => setRenksizAta({ ad: v, id: null })}
                        oneriler={secenekler.map((x) => x.ad)} placeholder="Renk yazın ya da seçin…" />
                    </div>
                    {d.engeller.length > 0 ? (
                      <ul data-renksiz-ata-engel={d.engeller.length} style={{ margin: "0 0 8px 16px", padding: 0, fontSize: 12, color: "var(--erp-warn)" }}>
                        {d.engeller.map((e) => <li key={e}>{e}</li>)}
                      </ul>
                    ) : (
                      <div data-renksiz-ata-etki="1" style={{ fontSize: 12, marginBottom: 8 }}>
                        {d.barkodlar.map((b) => (
                          <div key={b.olcu} className="mono">{olcuGoster(b.olcu) ? `${b.olcu}: ` : ""}barkod {b.eski || "—"} → {b.yeni || "—"}</div>
                        ))}
                        <div style={{ color: "var(--erp-text-2)", marginTop: 4 }}>Renksiz için basılmış etiket bu karttaki bir varyanta artık çıkmaz. Sunucuda iptal edilmiş hareketi olan renksiz silinmez, pasif kalır.</div>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn-primary" data-renksiz-ata-onay="1" disabled={d.engeller.length > 0}
                        onClick={() => {
                          const kayit = secenekler.filter((x) => kodEsit(x.ad, renksizAta.ad));
                          if (kayit.length > 1) { if (showToast) showToast(`"${renksizAta.ad}" adında ${kayit.length} renk kaydı var — Tanımlar'da ayırın`); return; }
                          if (onRenksizeRenkAta(product.id, (kayit[0] && kayit[0].ad) || renksizAta.ad, kayit[0] && kayit[0].id)) setRenksizAta(null);
                        }}>Renk ata</button>
                      <button className="btn-ghost" onClick={() => setRenksizAta(null)}><X size={13} /> Vazgeç</button>
                    </div>
                  </div>
                );
              })() : (
                <button className="btn-ghost" data-renksiz-ata-ac="1" onClick={() => { setRenksizAta({ ad: "", id: null }); setAddingRenk(false); }}>Renksiz varyanta renk ata</button>
              )
            )}
          </span>
        )}

        {addingBeden ? (
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            {/* Tanımlı ölçüler açılır listede; listede olmayan bir ölçü serbest yazılabilir.
                Serbest yazılan bir BOYUT, ürünün malzeme tipine bağlanarak Tanımlar'a kaydedilir —
                bağcık ürününde eklenen "16 cm" bağcık boyutu olur, kutu ürününde listelenmez. */}
            {eklenebilirBedenler.length > 0 && !serbestOlcuGiris ? (
              <select data-kart-olcu-sec={eklemeOlcuTipi} value={newBeden} onChange={(e) => setNewBeden(e.target.value)} style={{ ...inputStyle, width: 110 }}>
                <option value="">{eklemeOlcuTipi} seçin</option>
                {/* Seçeneğin DEĞERİ ölçü kaydının kimliği (v1.744.54); ad gösterimdir. Aynı adda iki kayıt varsa kimliğin son hanesiyle ayrışır. */}
                {eklenebilirBedenler.map((b) => <option key={b.id} value={b.id} data-olcu-ad={b.ad}>{b.ad}{eklenebilirBedenler.filter((x) => x.ad === b.ad).length > 1 ? ` — ${b.tip || "Beden"} · no ${String(b.id).slice(-4)}` : ""}</option>)}
              </select>
            ) : (
              <input
                autoFocus
                value={newBeden}
                onChange={(e) => setNewBeden(e.target.value)}
                placeholder={eklemeOlcuTipi === "Boyut" ? "örn. 16 cm" : `Yeni ${eklemeOlcuTipi.toLowerCase()}`}
                style={{ ...inputStyle, width: 110 }}
              />
            )}
            {eklenebilirBedenler.length > 0 && (
              <button
                className="btn-ghost"
                style={{ padding: "6px 10px", fontSize: 12, borderStyle: serbestOlcuGiris ? "solid" : "dashed" }}
                title={serbestOlcuGiris ? "Tanımlı listeden seç" : `Listede olmayan bir ${eklemeOlcuTipi.toLocaleLowerCase("tr-TR")} yaz`}
                onClick={() => { setSerbestOlcuGiris((v) => !v); setNewBeden(""); }}
              >
                {serbestOlcuGiris ? "Listeden seç" : <><Plus size={12} /> Yeni</>}
              </button>
            )}
            <button
              className="btn-ghost"
              data-kart-olcu-ekle="1"
              onClick={() => {
                // Listeden seçildiyse `newBeden` ölçü KAYDININ kimliğidir; serbest yazımda addır.
                const secilen = !serbestOlcuGiris ? eklenebilirBedenler.find((b) => b.id === newBeden) : null;
                const ad = (secilen ? secilen.ad : (newBeden || "")).trim();
                if (!ad) return;
                // Tanımlarda yoksa önce oraya kaydedilir; boyutsa ürünün malzeme tipine bağlanır.
                const tanimliMi = (tanimlarBedenler || []).some(
                  (b) => b.ad.toLowerCase() === ad.toLowerCase() && (b.tip || "Beden") === eklemeOlcuTipi
                );
                if (!tanimliMi && onYeniOlcuKaydet) {
                  onYeniOlcuKaydet(ad, eklemeOlcuTipi, eklemeOlcuTipi === "Boyut" ? product.malzemeTipi : "");
                }
                onAddBeden(product.id, ad, { olcuId: secilen ? secilen.id : null, olcuTipi: eklemeOlcuTipi });
                setNewBeden("");
                setSerbestOlcuGiris(false);
                setAddingBeden(false);
              }}
            >
              Ekle
            </button>
            <button className="btn-ghost" onClick={() => { setAddingBeden(false); setSerbestOlcuGiris(false); setNewBeden(""); }}><X size={13} /></button>
            {/* BEDEN GRUBU (14 Eylül): tanımlı grup tek dokunuşla eklenir — "36-40" → 36,37,38,39,40.
                Üründe zaten olan bedenler atlanır, kaç tanesinin eklendiği söylenir. */}
            {eklemeOlcuTipi === "Beden" && (tanimlarBedenGruplari || []).length > 0 && (
              <span style={{ display: "inline-flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>grup:</span>
                {(tanimlarBedenGruplari || []).map((g) => (
                  <button key={g.id} type="button" className="btn-ghost" data-beden-grup-ekle={g.ad}
                    style={{ padding: "4px 9px", fontSize: 11 }}
                    title={`${(g.bedenler || []).join(", ")} — üründe olmayanlar eklenir`}
                    onClick={() => {
                      const eklenecek = (g.bedenler || []).filter((b) => !bedenler.includes(b));
                      // Kimlik çözülemezse (aynı adda iki kayıt, okunamadı) hiçbiri eklenmez; sebebi 152 söyler (false döner).
                      const oldu = eklenecek.length ? onAddBeden(product.id, eklenecek, { olcuTipi: "Beden" }) : true;   // TEK yazma
                      setAddingBeden(false); setNewBeden("");
                      if (oldu !== false) showToast(eklenecek.length ? `${g.ad}: ${eklenecek.length} beden eklendi` : `${g.ad}: hepsi zaten var`);
                    }}>
                    {g.ad}
                  </button>
                ))}
              </span>
            )}
          </div>
        ) : (
          <>
            {/* Ölçü kullanımı belirlenmiş hammaddede (v1.744.116) yalnız o türün düğmesi; ölçüsüzde hiçbiri. */}
            {hyOlcuTuruUygunMu(product, "Beden") && (
            <button className="btn-ghost" data-kart-beden-ekle-ac="1" onClick={() => { setEklemeOlcuTipi("Beden"); setAddingBeden(true); }}>
              <Plus size={13} /> Beden Ekle
            </button>
            )}
            {/* Boyut yalnızca HAMMADDE ve YARI MAMULDE: ayakkabı bedenle ölçülür, boyutla değil. */}
            {!isMamul && hyOlcuTuruUygunMu(product, "Boyut") && (
              <button className="btn-ghost" data-kart-boyut-ekle-ac="1" onClick={() => { setEklemeOlcuTipi("Boyut"); setAddingBeden(true); }}>
                <Plus size={13} /> Boyut Ekle
              </button>
            )}
          </>
        )}
      </div>) },
      ]} />


      )}

      {isMamul && cardTab === "recete" && (
        <div>
          {/* ŞABLON ÇUBUĞU (21 Eylül): standart malzemeleri (yapıştırıcı, silme suyu, fort bombe…)
              tek dokunuşla ekle ya da bu reçetenin standart kısmını şablon olarak sakla. */}
          {/* ŞABLON / KOPYA ARAÇLARI TEK DÜĞMEDE (v1.565.0 — kullanıcı: "reçete kopyalama ve kopya çek çok yer
              kaplıyor, tek buton veya açılır şekilde yapalım"). Kapalı başlar; geri alma çipi dışarıda kalır ki
              şablondan/kopyadan eklenen satırlar görünür olsun. */}
          <div data-recete-araclar="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: receteAraclariAcik ? 6 : 12 }}>
            <button type="button" className="btn-ghost" data-recete-araclar-ac="1" aria-expanded={receteAraclariAcik}
              onClick={() => setReceteAraclariAcik((a) => !a)} style={{ padding: "5px 12px", fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Şablon / kopyala {receteAraclariAcik ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
            {(() => {
              // ŞABLON EKLEMESİNİ GERİ AL (v1.558.0): şablondan gelen satırlar `eklemeId` "sablon-…" taşır. Eski
              // (pozisyonsuz) şablonla yanlış renkte eklenen satırlar tek dokunuşla kaldırılıp şablon yeniden uygulanabilsin.
              // v1.564.0: başka stoktan kopyalanan satırlar ("kopya-") da aynı düğmeyle geri alınır.
              // YALNIZ SON EKLEME (v1.568.0, denetim): önce "sablon-/kopya-" önekli HER satır gidiyordu — aylar önceki
              // uygulamalar da. Bir uygulamanın bütün satırları aynı `eklemeTarihi`ni taşır; en yenisi kaldırılır.
              const tumSablon = (product.recete || []).filter((r) => /^(sablon|kopya)-/.test(String(r.eklemeId || "")));
              const sonTarih = tumSablon.reduce((m, r) => (String(r.eklemeTarihi || "") > m ? String(r.eklemeTarihi || "") : m), "");
              const sablonSatirlari = tumSablon.filter((r) => String(r.eklemeTarihi || "") === sonTarih);
              if (sablonSatirlari.length === 0) return null;
              return (
                <span data-sablon-geri-al={sablonSatirlari.length} style={{ display: "inline-flex", gap: 4, alignItems: "center", fontSize: 12, color: "var(--erp-text-2)" }}>
                Son şablon/kopya eklemesi: {sablonSatirlari.length} satır
                <SilOnayButonu boyut={12}
                  baslikNormal={`Son şablon/kopya eklemesinin ${sablonSatirlari.length} satırını kaldır`}
                  baslikOnay={`Şablondan eklenen ${sablonSatirlari.length} reçete satırı kaldırılacak — tekrar dokunun`}
                  onConfirm={() => {
                    onReceteGrubuGuncelle(product.id, sablonSatirlari.map((r) => r.id), []);
                    (showToast || (() => {}))(`Şablondan eklenen ${sablonSatirlari.length} satır kaldırıldı`);
                  }} />
                </span>
              );
            })()}
          </div>
          {receteAraclariAcik && (
          <div style={{ marginBottom: 12 }}>
          <div data-recete-sablon-cubugu="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center",
            background: "var(--erp-panel)", border: "1px dashed var(--erp-border)", borderRadius: "var(--erp-r-md)", padding: "8px 10px", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>Reçete şablonu:</span>
            {/* Aramalı liste (v1.744.342 — kullanıcı: "buradada liste aynı şekilde olsun"): şablon adı yazılarak süzülür. */}
            <AramaliAcilirListe data-recete-sablon-sec="1" value={sablonSecim} onChange={(e) => setSablonSecim(e.target.value)}
              bosEtiket="— şablon seçin —" aramaYazisi="Şablon adı yazın…"
              secenekler={(receteSablonlari || []).map((sb) => ({ deger: sb.id, etiket: `${sb.ad} (${(sb.satirlar || []).length})` }))}
              style={{ padding: "5px 8px", fontSize: 13, border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)", minWidth: 160, maxWidth: 320 }} />
            <button type="button" className="btn-primary" data-recete-sablon-uygula="1" disabled={!sablonSecim}
              onClick={() => {
                const sb = (receteSablonlari || []).find((x) => x.id === sablonSecim);
                if (!sb) return;
                const { eklenecekler, atlanan, ekAlanlar, iscilikSayisi, bedenEksikler, bosEslesmeler, gecmisSayisi, bedenGecmisSayisi } = sablonuUruneUygula(sb, product, { tumUrunler });
                // Yalnız hammaddesiz proses ya da bekleyen liste gelse de yazılır (v1.744.304): ikisi de `ekAlanlar`da.
                if (eklenecekler.length === 0 && Object.keys(ekAlanlar).length === 0) { (showToast || (() => {}))(atlanan > 0 ? "Şablondaki malzemelerin hepsi zaten reçetede" : "Şablon boş"); return; }
                const yeniBekleyen = ((ekAlanlar.receteEslesmeBekleyen || []).length) - ((product.receteEslesmeBekleyen || []).length);
                // Reçete + işçilik TEK yazımda (iki ayrı yazım, ikincisi birincinin üstüne eski listeyle yazardı).
                onReceteGrubuGuncelle(product.id, [], eklenecekler, ekAlanlar);
                (showToast || (() => {}))(`"${sb.ad}" şablonundan ${eklenecekler.length} satır eklendi${atlanan > 0 ? ` · ${atlanan} zaten vardı` : ""}${iscilikSayisi ? ` · ${iscilikSayisi} işçilik/ara proses ücreti` : ""}${bedenEksikler.length ? ` · ${bedenEksikler.length} boy/beden karşılığı BOŞ (turuncu "eşleştir…"): ${bedenEksikler.join(", ")}` : ""}${bedenGecmisSayisi ? ` · ${bedenGecmisSayisi} boy geçmişten (kırmızı) — kontrol edin` : ""}${gecmisSayisi ? ` · ${gecmisSayisi} renk geçmişten (kırmızı) — kontrol edin` : ""}${bosEslesmeler.length ? ` · ${bosEslesmeler.length} renk eşleşmesi BOŞ (turuncu "eşleştir…")` : ""}${ekAlanlar.receteEkProsesler ? " · hammaddesiz proses eklendi" : ""}${yeniBekleyen > 0 ? ` · ${yeniBekleyen} malzeme hiçbir renkte eşleşmedi — kendi prosesinde turuncu "eşleştir…" kartı açıldı` : ""}`);
              }}
              style={{ padding: "5px 12px", fontSize: 12 }}>
              {(product.recete || []).length === 0 ? "Şablondan reçete oluştur" : "Şablondan reçeteye ekle"}
            </button>
            {(product.recete || []).length > 0 && onReceteSablonuKaydet && (
              <button type="button" className="btn-ghost" data-recete-sablon-kaydet="1"
                onClick={() => {
                  const ad = window.prompt("Şablon adı (örn. Standart bot malzemeleri):", "");
                  if (!ad || !ad.trim()) return;
                  const { satirlar, atlananlar } = recetedenSablonSatirlari(product.recete, product.variants);
                  if (satirlar.length === 0) { (showToast || (() => {}))("Şablona girecek satır yok — şablon oluşmadı"); return; }
                  const pozisyonlu = satirlar.filter((x) => x.pozisyon).length;
                  // 7a (955): işçilik (ücretler) yalnız ücret · görme + tanımlama yetkisiyle şablona girer — gizliyse ürün kopyasında yoktur
                  // (boş işçilik 0 ücret gibi yazılmasın), görüp tanımlayamayanınki sunucuda 42501 alırdı (bütün Tanımlar yazması düşerdi).
                  const iscilikDahil = ucretDuzenlenebilir;
                  onReceteSablonuKaydet(kullaniciKaydi({ id: uid("rsab"), ad: ad.trim(), satirlar, ...(iscilikDahil ? { iscilik: urundenSablonIsciligi(product) } : {}) }));
                  (showToast || (() => {}))(`"${ad.trim()}" şablonu ${satirlar.length} malzemeyle kaydedildi`
                    + (pozisyonlu ? ` · ${pozisyonlu} malzemenin rengi mamul renginden alınacak` : "")
                    + (iscilikDahil ? " · işçilik ve ara prosesler dahil" : " · işçilik ücretleri DAHİL DEĞİL (ücret yetkisi yok)")
                    + (atlananlar.length ? ` · ${atlananlar.length} malzeme girmedi (tüm bedenler ve beden satırı karışık): ${atlananlar.join(", ")}` : "")
                    + ". Tanımlar › Üretim'den düzenlenir.");
                }}
                style={{ padding: "5px 12px", fontSize: 12 }}>
                Bu reçeteden şablon oluştur
              </button>
            )}
          </div>
          {/* BAŞKA STOKTAN REÇETE ÇEK (v1.564.0): kaynağın reçetesi bu ürüne — aynı renkler AYNEN, olmayan renkler
              geçmişten (kırmızı) / boş (turuncu), bedenler hedefe göre, işçilik boşsa. Kural: `stoktanReceteKopyala`. */}
          {(() => {
            const kaynaklar = (tumUrunler || []).filter((u) => u.id !== product.id && !u.pasif && (u.recete || []).length > 0)
              .sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr"));
            if (kaynaklar.length === 0) return null;
            return (
              <div data-recete-kopya="1" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>Başka stoktan reçete çek:</span>
                {/* Aramalı liste (v1.744.342 — kullanıcı: "buradada liste aynı şekilde olsun"): stok adı/kodu yazılarak süzülür; etiketteki
                    kalem sayısı kuralı aşağıda (v1.571.0) değişmedi. */}
                <AramaliAcilirListe data-recete-kopya-kaynak="1" value={kopyaKaynak} onChange={(e) => setKopyaKaynak(e.target.value)}
                  bosEtiket="— stok seçin —" aramaYazisi="Stok adı yazın…" genislik={320}
                  style={{ padding: "5px 8px", fontSize: 13, border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)", minWidth: 160, maxWidth: 360 }}
                  /* Sayı = reçete kartındaki KALEM sayısı (v1.571.0 — kullanıcı: "27080'de 15 stok olmasına rağmen 13 gösteriyor").
                     Eskiden FARKLI hammadde sayılıyordu; aynı hammadde iki kullanımda (Deri yüz + astar, iki proses) tek
                     sayılıyordu. Farklı hammadde sayısı ayrıca yazılır. */
                  secenekler={kaynaklar.map((u) => {
                    const kalem = receteGrupla(u.recete || []).length;
                    const hm = new Set((u.recete || []).map((r) => r.hammaddeUrunId)).size;
                    return { deger: u.id, etiket: `${u.ad} (${kalem} kalem${hm !== kalem ? ` · ${hm} farklı hammadde` : ""})` };
                  })} />
                <button type="button" className="btn-primary" data-recete-kopya-uygula="1" disabled={!kopyaKaynak} style={{ padding: "5px 12px", fontSize: 12 }}
                  onClick={() => {
                    const kaynak = kaynaklar.find((u) => u.id === kopyaKaynak);
                    if (!kaynak) return;
                    const k = stoktanReceteKopyala(kaynak, product, tumUrunler);
                    if (k.eklenecekler.length === 0 && Object.keys(k.ekAlanlar).length === 0) { (showToast || (() => {}))(k.atlanan ? "Kaynağın reçetesi zaten bu üründe" : "Kopyalanacak satır yok"); return; }
                    onReceteGrubuGuncelle(product.id, [], k.eklenecekler, k.ekAlanlar);
                    (showToast || (() => {}))(`"${kaynak.ad}" reçetesinden ${k.eklenecekler.length} satır kopyalandı`
                      + (k.ayniRenkSayisi ? ` · ${k.ayniRenkSayisi} renk aynen` : "")
                      + (k.atlanan ? ` · ${k.atlanan} zaten vardı` : "")
                      + (k.iscilikSayisi ? ` · ${k.iscilikSayisi} işçilik/ara proses` : "")
                      + (k.gecmisSayisi ? ` · ${k.gecmisSayisi} renk geçmişten (kırmızı) — kontrol edin` : "")
                      + (k.bosGruplar.length ? ` · ${k.bosGruplar.length} eşleşme BOŞ (turuncu "eşleştir…")` : "")
                      + (k.bedenGecmisSayisi ? ` · ${k.bedenGecmisSayisi} boy geçmişten (kırmızı) — kontrol edin` : "")
                      + (k.bedenEksikler.length ? ` · ${k.bedenEksikler.length} boy/beden karşılığı BOŞ (turuncu "eşleştir…"): ${k.bedenEksikler.join(", ")}` : "")
                      + (k.ekProsesSayisi ? ` · ${k.ekProsesSayisi} hammaddesiz proses` : "")
                      + (k.prosesSirasiKopyalandi ? " · ürüne özel proses sırası" : "")
                      + (k.prosesSirasiKorundu ? " · proses sırası bu ürünün kendi sırası olarak KORUNDU (kaynağınki farklı)" : "")
                      + (k.araCariSayisi ? ` · ${k.araCariSayisi} ara proses carisi` : "")
                      + (k.eslesmeBekleyen.length ? ` · ${k.eslesmeBekleyen.length} malzeme hiçbir renkte eşleşmedi (${k.eslesmeBekleyen.map((b) => b.hammaddeAd).join(", ")}) — kendi prosesinde turuncu "eşleştir…" kartı açıldı` : ""));
                    setKopyaKaynak("");
                  }}>
                  Reçeteyi çek
                </button>
              </div>
            );
          })()}
          </div>
          )}
          {(() => {
            // OTOMATİK EŞLEŞTİR (v1.566.0): boş kalmış renk eşleşmelerinden ÇÖZÜLEBİLENLER (aynı ad, sabit/Standart,
            // geçmiş → kırmızı) tek dokunuşla doldurulur. Yeni renk eklenince bu zaten kendiliğinden oluyor (v1.564);
            // bu şerit ondan önce eklenmiş renkler ve elle boş bırakılmış hücreler için.
            const e = eksikRenkEslesmeleri(product, tumUrunler);
            if (e.satirlar.length === 0) return null;
            const grupSayisi = new Set(e.satirlar.map((r) => `${r.mamulRenk}|${r.eklemeId || ""}|${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}`)).size;
            return (
              <div data-otomatik-eslestir={grupSayisi} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "8px 0", padding: "8px 12px",
                border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-md)", background: "var(--erp-orange-bg)", fontSize: 12 }}>
                <span><b style={{ color: "var(--erp-warn)" }}>{grupSayisi}</b> boş renk eşleşmesi otomatik doldurulabilir
                  {e.gecmisSayisi ? <> ({e.gecmisSayisi} tanesi geçmişten — kırmızı gelir, kontrol edin)</> : null}
                  {e.bosSayisi ? <> · {e.bosSayisi} tanesi bilinmiyor, turuncu kalır</> : null}</span>
                <button type="button" className="btn-primary" data-otomatik-eslestir-uygula="1" style={{ marginLeft: "auto", padding: "4px 12px", fontSize: 12 }}
                  onClick={() => {
                    onReceteGrubuGuncelle(product.id, [], e.satirlar);
                    (showToast || (() => {}))(`${grupSayisi} renk eşleşmesi dolduruldu${e.gecmisSayisi ? ` · ${e.gecmisSayisi} geçmişten (kırmızı) — kontrol edin` : ""}`);
                  }}>
                  Otomatik eşleştir
                </button>
              </div>
            );
          })()}
          {(() => {
            // RENK EŞLEŞTİRME ŞERİDİ (v1.561.0): şablondan gelen satırlarda geçmişten hatırlanan renkler (kırmızı)
            // ve hiç eşleşmesi olmayan mamul renkleri (turuncu "eşleştir…") kalıcı olarak sayılır — toast kaybolur,
            // bu şerit eşleştirmeler bitene kadar durur.
            const recete = product.recete || [];
            const gecmisSatirlar = recete.filter((r) => r.renkGecmisten || r.bedenGecmisten);
            const mamulRenkleri = Array.from(new Set((product.variants || []).map((v) => v.renk)));
            const sablonGruplari = new Map();
            recete.forEach((r) => {
              if (!/^(sablon|kopya)-/.test(String(r.eklemeId || ""))) return;
              const k = `${r.eklemeId}|${r.hammaddeUrunId}|${r.proses || ""}`;
              if (!sablonGruplari.has(k)) sablonGruplari.set(k, { ad: r.hammaddeAd, renkler: new Set() });
              sablonGruplari.get(k).renkler.add(r.mamulRenk);
            });
            const bos = [];
            sablonGruplari.forEach((g) => mamulRenkleri.forEach((mr) => { if (!g.renkler.has(mr)) bos.push(`${g.ad} · ${mr}`); }));
            const gecmisAdet = new Set(gecmisSatirlar.filter((r) => r.renkGecmisten).map((r) => `${r.hammaddeUrunId}|${r.mamulRenk}|${r.proses || ""}`)).size;
            // Boy da hatırlanabiliyor (v1.570.0): hammadde + mamul bedeni başına bir kırmızı kutu.
            const bedenGecmisAdet = new Set(gecmisSatirlar.filter((r) => r.bedenGecmisten).map((r) => `${r.hammaddeUrunId}|${r.proses || ""}|${r.mamulBeden}`)).size;
            if (gecmisAdet === 0 && bedenGecmisAdet === 0 && bos.length === 0) return null;
            return (
              <div data-renk-eslestirme-seridi={`${gecmisAdet}/${bos.length}`} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "8px 0", padding: "8px 12px",
                border: "2px solid var(--erp-danger)", borderRadius: "var(--erp-r-md)", background: "#FDECEC", fontSize: 12, color: "var(--erp-text)" }}>
                <b style={{ color: "var(--erp-danger)" }}>Renk eşleştirmelerini kontrol edin:</b>
                {gecmisAdet > 0 && (
                  <span><span style={{ ...GECMIS_RENK_STILI, padding: "1px 6px", borderRadius: "var(--erp-r-sm)", fontWeight: 700 }}>{gecmisAdet}</span> renk geçmiş reçetelerden hatırlandı (kırmızı kutular)</span>
                )}
                {bedenGecmisAdet > 0 && (
                  <span data-beden-gecmis-adet={bedenGecmisAdet}><span style={{ ...GECMIS_RENK_STILI, padding: "1px 6px", borderRadius: "var(--erp-r-sm)", fontWeight: 700 }}>{bedenGecmisAdet}</span> boy/beden geçmişten hatırlandı (beden eşleşmesindeki kırmızı kutular)</span>
                )}
                {bos.length > 0 && (
                  <span title={bos.join("\n")}><span style={{ color: "var(--erp-warn)", border: "1px dashed #B85C2E", background: "var(--erp-orange-bg)", padding: "1px 6px", borderRadius: "var(--erp-r-sm)", fontWeight: 700 }}>{bos.length}</span> eşleşme boş — turuncu "eşleştir…" kutularından seçin</span>
                )}
                {(gecmisAdet > 0 || bedenGecmisAdet > 0) && (
                  <button type="button" className="btn-ghost" data-renk-gecmis-onayla="1" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
                    onClick={() => {
                      // Kullanıcı kırmızı kutulara baktı ve doğru buldu: işaretler düşer, renkler aynen kalır.
                      const yeni = gecmisSatirlar.map(({ id, renkGecmisten: _rg, bedenGecmisten: _bg, ...rest }) => rest);
                      onReceteGrubuGuncelle(product.id, gecmisSatirlar.map((r) => r.id), yeni);
                      (showToast || (() => {}))([gecmisAdet ? `${gecmisAdet} renk` : "", bedenGecmisAdet ? `${bedenGecmisAdet} boy` : ""].filter(Boolean).join(" + ") + " eşleştirmesi onaylandı");
                    }}>
                    <Check size={13} /> Eşleştirmeleri onayla
                  </button>
                )}
              </div>
            );
          })()}
          {/* KAPSAM UYARISI — üretimde sessiz eksik tüketimin önüne geçer.
              Bir hammaddenin yalnızca bazı bedenleri tanımlıysa, üretim sırasında kalan bedenler
              için hiç stok düşülmez ve fark ancak sayımda ortaya çıkar. */}
          {/* ---- REÇETE GERÇEKLEŞMESİ ----------------------------------------------------------
              Kullanıcı (6 Eylül): "Hammadde birim adedi reçeteye NOT olarak yansısın — deri 30
              desi planlandı ama 31 desiden çıkıyor gibi."

              Reçete bir TAHMİN; burada onun yanına ÖLÇÜM konuyor. Rakamlar her zaman gösteriliyor
              (bilgi saklanmıyor) ama "reçeteni değiştir" önerisi yalnız yeterli ölçüm VE anlamlı
              fark birlikteyken çıkıyor — tek üretimde deri kötü çıkmış olabilir. */}
          {/* "Üretimden ölçülen tüketim" MALİYET SEKMESİNE TAŞINDI (21 Eylül). */}

          {/* ---- REÇETE ONAYI (v1.634.0) ------------------------------------------------------------
              Kullanıcı: "reçete tam bitmeden üretim oluşturulamasın, reçete onay olsun, reçete onaysız üretim
              başlamasın". Kural ve imza 055 `receteOnayDurumu`nda. Yalnız Mamul: üretim kapısı mamulde. Eksik
              reçetede "Onayla" pasif ve neyin eksik olduğu yazıyor; onaydan sonra reçete değişirse onay kendiliğinden
              düşüyor (imza tutmuyor) ve burada "değişti" görünüyor. */}
          {/* ---- STOK MODELİ TASLAK UYARISI (A3-R2, v1.744.904) ----------------------------------------------
              Kullanıcı (12 Aralık): "Eksik kimlikli kayıt taslak olarak tutulabilir; fakat doğrulanmış reçete gibi gösterilmesin ve üretimde
              kullanılamasın." Kimliği eksik satır (proses / birim), kimliksiz hammaddesiz proses ve asıl prosesi kimliksiz ara bağ burada
              sayılır; yukarıdaki model 1 onayı "onaylı" olsa bile stok modelinde reçete TASLAKTIR. Yalnız stok modelinin birim tablosu
              okunabildiğinde (yeni model açık) gösterilir: model 1'de bu alanlar yok, uyarı orada anlamsız olurdu. Kesin karar sunucunun
              (stk2_recete_durum); bu kutu yalnız anlık yerel ön bilgi. */}
          {product.kategori === "Mamul" && stk2BirimDurumu && stk2BirimDurumu.okundu && (() => {
            const satirEksik = (product.recete || []).filter((r) => r && !r.kullanilmaz && r.hammaddeUrunId)
              .map((r) => ({ r, e: receteKimlikEksikleri(r, { prosesler: tanimlarProsesler, araProsesler: tanimlarAraProsesler, birimler: receteBirimKayitlari }) }))
              .filter((x) => x.e.length);
            const ekKimliksiz = (product.receteEkProsesler || []).filter((ad) => !(product.receteEkProsesKimlik || {})[ad]);
            const araKimliksiz = Object.entries(product.araProsesEklentileri || {}).filter(([asil, l]) => (l || []).length && !(product.araProsesAsilKimlik || {})[asil]).map(([asil]) => asil);
            // A3-E3 netleştirmesi: satırı da «malzeme gerektirmez» işareti de olmayan bağlı ara proses → taslak (sunucu aynı kuralla durur).
            const araTanimsiz = araProsesMalzemeTanimsizlari(product, tanimlarAraProsesler);
            const n = satirEksik.length + ekKimliksiz.length + araKimliksiz.length + araTanimsiz.length;
            if (!n) return null;
            const ozet = [...satirEksik.slice(0, 6).map(({ r, e }) => `«${r.hammaddeAd || r.hammaddeUrunId}» ${r.mamulRenk || ""} ${r.mamulBeden || ""} — ${e.map((x) => x.neden).join(", ")}`),
              ...ekKimliksiz.map((ad) => `hammaddesiz proses «${ad}» — proses kimliği yok`), ...araKimliksiz.map((ad) => `ara proses bağı «${ad}» — asıl proses kimliği yok`),
              ...araTanimsiz.map((x) => `ara proses «${x.ad}» — malzeme tanımı yok (reçete satırı ekleyin ya da «malzeme gerektirmez» işaretleyin)`)];
            return (
              <div data-recete-kimlik-taslak={n} style={{ border: "1px solid var(--erp-warn)", background: "#FBEAEA", color: "#7A2222", borderRadius: "var(--erp-r-sm)", padding: "8px 12px", fontSize: 12, marginBottom: 10 }}>
                <div style={{ fontWeight: 700 }}>Stok modeli: reçete TASLAK — {n} kimlik / tanım eksik. Doğrulanmış reçete sayılmaz, üretimde kullanılamaz.</div>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18, lineHeight: 1.5 }}>{ozet.map((t, i) => <li key={i}>{t}</li>)}{satirEksik.length > 6 && <li>… {satirEksik.length - 6} satır daha</li>}</ul>
                <div style={{ marginTop: 4 }}>Satırda proses / birim kaydını listeden seçin ya da Stok (yeni model) › Reçete doğrulama ekranında tamamlayın.</div>
              </div>
            );
          })()}

          {product.kategori === "Mamul" && (() => {
            const od = receteOnayDurumu(product, tumUrunler);
            const renkler4 = {
              onayli: { zemin: "#E8F3EA", kenar: "var(--erp-ok)", yazi: "#2F5A35", baslik: "Reçete onaylı — üretim açılabilir" },
              degisti: { zemin: "var(--erp-orange-bg)", kenar: "#E1611F", yazi: "#7A3B22", baslik: "Reçete onaydan sonra değişti — üretim açılamaz, kontrol edip yeniden onaylayın" },
              onaysiz: { zemin: "var(--erp-orange-bg)", kenar: "#E1611F", yazi: "#7A3B22", baslik: "Reçete onaylanmadı — onaylanana kadar bu üründen üretim açılamaz" },
              eksik: { zemin: "#FBEAEA", kenar: "var(--erp-warn)", yazi: "#7A2222", baslik: "Reçete tamamlanmadı — onaylanamaz, üretim açılamaz" },
            }[od.durum];
            const onayla = () => {
              onUrunGuncelle(product.id, { receteOnay: { imza: receteImzasi(product), onaylayan: (_gunlukKullanici && _gunlukKullanici.ad) || "", tarih: new Date().toISOString() } });
              if (showToast) showToast(`${product.ad}: reçete onaylandı`);
            };
            const kaldir = () => {
              onUrunGuncelle(product.id, { receteOnay: null });
              if (showToast) showToast(`${product.ad}: reçete onayı kaldırıldı — üretim açılamaz`);
            };
            return (
              <div data-recete-onay={od.durum} style={{ background: renkler4.zemin, border: `1.5px solid ${renkler4.kenar}`, borderRadius: "var(--erp-r-md)", padding: "10px 12px", marginBottom: 14, color: renkler4.yazi }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {od.durum === "onayli" ? <Check size={16} color="var(--erp-ok)" strokeWidth={3} /> : <AlertTriangle size={16} color="var(--erp-warn)" />}
                  <span style={{ fontSize: 13, fontWeight: 700, flex: "1 1 260px" }}>{renkler4.baslik}</span>
                  {od.durum === "onayli" ? (
                    <button type="button" className="btn-ghost" data-recete-onay-kaldir="1" onClick={kaldir} style={{ padding: "5px 10px", fontSize: 12 }}>
                      Onayı kaldır
                    </button>
                  ) : (
                    <button type="button" className="btn-primary" data-recete-onayla="1" onClick={onayla} disabled={od.durum === "eksik"}
                      title={od.durum === "eksik" ? "Önce aşağıdaki eksikleri tamamlayın" : "Reçeteyi kontrol ettim, üretime açılabilir"}
                      style={{ padding: "6px 12px", fontSize: 12, ...(od.durum === "eksik" ? { opacity: 0.5, cursor: "not-allowed" } : {}) }}>
                      <Check size={13} /> Reçeteyi onayla
                    </button>
                  )}
                </div>
                {od.onay && od.onay.tarih && od.durum !== "eksik" && (
                  <div style={{ fontSize: 12, marginTop: 4, opacity: 0.85 }}>
                    {od.durum === "onayli" ? "Onaylayan" : "Son onay"}: {od.onay.onaylayan || "—"} · {tarihYaz(od.onay.tarih)}
                  </div>
                )}
                {od.durum === "eksik" && (
                  <ul data-recete-eksikleri="1" style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 12, lineHeight: 1.6 }}>
                    {od.eksikler.slice(0, 8).map((e, i) => <li key={i}>{e}</li>)}
                    {od.eksikler.length > 8 && <li>… ve {od.eksikler.length - 8} eksik daha</li>}
                  </ul>
                )}
              </div>
            );
          })()}

          {(() => {
            const eksikRaporu = renkler
              .map((mr) => ({ renk: mr, eksikler: receteKapsamEksikleri(product, mr, bedenler) }))
              .filter((x) => x.eksikler.length > 0);
            // Renk kapsamı: bir hammadde bazı model renkleri için HİÇ tanımlanmamış olabilir.
            // Beden eksikliğinden farklı bir durum, bu yüzden ayrı hesaplanıp ayrı gösterilir.
            const renkEksikleri = receteRenkKapsamEksikleri(product, tumUrunler);
            if (eksikRaporu.length === 0 && renkEksikleri.length === 0) return null;
            return (
              <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <AlertTriangle size={15} color="var(--erp-warn)" />
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)" }}>
                    Reçete bazı bedenleri kapsamıyor — üretimde o bedenler için hammadde düşülmez
                  </span>
                </div>
                <div style={{ display: "grid", gap: 4 }}>
                  {eksikRaporu.map((x) => (
                    <div key={x.renk} style={{ fontSize: 13, color: "#7A3B22", lineHeight: 1.6 }}>
                      <b className="mono">{x.renk}</b>
                      {x.eksikler.map((e, i) => (
                        <span key={i}>
                          {" · "}{e.hammaddeAd}
                          {e.proses ? ` (${e.proses})` : ""}
                          {": "}
                          <b>{e.eksikBedenler.join(", ")}</b> eksik
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
                {renkEksikleri.length > 0 && (
                  <div style={{ display: "grid", gap: 4, marginTop: 8, paddingTop: 8, borderTop: "1px dashed #E0B4A4" }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)" }}>
                      Bazı hammaddeler şu model renkleri için hiç tanımlanmamış:
                    </span>
                    {renkEksikleri.map((e, i) => (
                      <div key={i} style={{ fontSize: 13, color: "#7A3B22", lineHeight: 1.6 }}>
                        <b>{e.hammaddeAd}</b>{e.proses ? ` (${e.proses})` : ""} — <b>{e.eksikRenkler.join(", ")}</b>
                      </div>
                    ))}
                    <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                      Bu renkler reçete matrisinde <b>eksik</b> etiketiyle görünür; oradaki kesik çizgili
                      kutudan hammadde rengini seçerek doğrudan eşleştirebilirsiniz.
                    </span>
                  </div>
                )}
                <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginTop: 6, lineHeight: 1.6 }}>
                  Eksik bedenler, o hammaddenin <b>beden eşleşmesi</b> satırında turuncu <b>eşleştir…</b> kutusuyla
                  görünür; boy/beden seçince satır en yakın bedenin miktarıyla açılır. <b>Hepsi →</b> eksikleri de doldurur.
                </div>
              </div>
            );
          })()}

          {hammaddeUrunler.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
              Reçeteye eklenebilecek Hammadde/Yarı Mamul ürünü yok — önce Stok'a ekleyin.
            </div>
          ) : (
            <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginBottom: 10 }}>Yeni Reçete Satırı Ekle</div>
              {/* Tek satırda toplanan giriş alanları. Miktar ve toplu beden ataması eskiden AŞAĞIDA,
                  ayrı bir kutuda duruyordu; hammadde seçtikten sonra göz aşağı inip yukarı dönüyordu.
                  En sık girilen üç alan (hammadde, miktar, ortak beden) artık yan yana. */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
                {/* PROSES ÖNCE: reçete satırı önce hangi işe ait olduğuyla belirlenir. Ayrıca
                    hammadde arama kutusu seçili prosese ait hammaddeleri listenin başına aldığı için
                    (oncelikliProses), prosesin önceden seçilmiş olması aramayı da kısaltır. */}
                <div style={{ flex: "1 1 150px", minWidth: 140 }}>
                <Field label="Proses">
                  {(tanimlarProsesler || []).length > 0 || (tanimlarAraProsesler || []).length > 0 ? (
                    <select value={seciliProsesId} data-recete-proses-sec="" onChange={(e) => {
                      const k = prosesKayitlariKart.find((p) => p.id === e.target.value);
                      setSeciliProsesId(e.target.value);
                      if (rHammaddeId) hammaddeSec(rHammaddeId, k ? k.ad : "");
                    }} style={inputStyle}>
                      <option value="">Belirtilmedi</option>
                      {[...(tanimlarProsesler || [])].sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0)).map((p) => <option key={p.id} value={p.id}>{p.ad}</option>)}
                      {(tanimlarAraProsesler || []).length > 0 && (
                        <optgroup label="Ara Prosesler">
                          {tanimlarAraProsesler.map((ap) => <option key={ap.id} value={ap.id}>{ap.ad} (ara proses)</option>)}
                        </optgroup>
                      )}
                    </select>
                  ) : (
                    <div style={{ fontSize: 13, color: "var(--erp-text-3)", padding: "8px 0" }}>
                      Proses tanımlanmadı (Tanımlar ekranından ekleyebilirsiniz)
                    </div>
                  )}
                </Field>
                </div>

                <div style={{ flex: "1 1 190px", minWidth: 170 }}>
                <Field label="Hammadde">
                  <AramaliUrunSecici
                    urunler={hammaddeUrunler}
                    seciliId={rHammaddeId}
                    onSec={hammaddeSec}
                    placeholder="Hammadde ara…"
                    oncelikliProses={seciliProses}
                    ozelKodAlanlari={tanimlarOzelKodAlanlari}
                    onHizliUrunEkle={onHizliHammaddeEkle}
                  />
                </Field>
                </div>

                {/* BİRİM KİMLİĞİ (A3-R2, v1.744.904): satırın birimi hammaddenin birimidir; burada o ada uyan Tanımlar birim kaydı KİMLİKLE
                    seçilir (değer = kimlik, ekranda ad + kısa ad). Tek aday seçili gelir; aday yoksa / birden çoksa ve seçilmezse satır kimliksiz
                    birimle TASLAK eklenir (doğrulamada adaylarıyla tamamlanır). */}
                {seciliHammadde && (() => {
                  const ba = receteBirimAdaylari(receteBirimKayitlari, seciliHammadde.birim);
                  return (
                    <div style={{ flex: "0 0 auto" }}>
                      <Field label="Birim kaydı">
                        <select value={rBirimId} data-recete-birim-sec="" onChange={(e) => setRBirimId(e.target.value)}
                          style={{ ...inputStyle, width: 150, borderColor: rBirimId ? undefined : "var(--erp-orange)" }}
                          title={ba.length ? "Stok modelindeki birim kaydı (kimlik)" : stk2BirimDurumu && !stk2BirimDurumu.okundu ? "Birim kayıtları okunamadı — satır taslak kalır" : `«${seciliHammadde.birim || "birim"}» birim kayıtlarında yok — satır taslak kalır`}>
                          <option value="">{ba.length ? "Seçin (taslak)" : stk2BirimDurumu && !stk2BirimDurumu.okundu ? "Okunamadı (taslak)" : "Kayıt yok (taslak)"}</option>
                          {ba.map((b) => <option key={b.id} value={b.id}>{b.ad}{b.kisa && b.kisa !== b.ad ? ` (${b.kisa})` : ""}</option>)}
                        </select>
                      </Field>
                    </div>
                  );
                })()}

                {/* MİKTAR — hammaddeyle aynı satırda. Her ekleme için mutlaka girilmesi gereken alan
                    olduğu halde aşağıdaki beden kutusunun sağ ucunda, kolayca gözden kaçan bir yerdeydi. */}
                {seciliHammadde && (
                  <div style={{ flex: "0 0 auto" }}>
                    <Field label={`Miktar (${seciliHammadde.birim || "birim"})`}>
                      {/* step 0.0001: yapıştırıcı, boya, iplik gibi malzemeler çift başına
                          binde birler mertebesinde tüketiliyor. 0.01 adımı bunları sıfıra
                          yuvarlıyor ve reçete "0 adet yapıştırıcı" diyordu. */}
                      {/* type="number" DEĞİL: tarayıcı "1+4" gibi bir ifadeyi geçersiz sayıp
                          alanı boşaltıyor, kullanıcının yazdığı kayboluyordu. Hesap burada da
                          geçerli — mevcut satırların düzenleme hücresinde çalışıp yeni satır
                          formunda çalışmaması, aynı işi iki farklı yerde farklı yapmak olurdu. */}
                      <input
                        type="text" inputMode="decimal"
                        value={rMiktar}
                        onChange={(e) => setRMiktar(e.target.value)}
                        onKeyDown={(e) => {
                          // Miktar bu formun SON alanı: yazıp Enter'a basmak, fareyle aşağıdaki
                          // butona gitmekten hızlı. Enter'a tepki vermemesi, kullanıcının
                          // yazdığının kaydedilmediğini sanmasına yol açıyordu.
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          receteEkle();
                        }}
                        placeholder="0"
                        title="Hesap yazabilirsiniz: 1/8, 120/14, 2.5*3 · Enter ile ekleyin"
                        className="mono"
                        style={{
                          ...inputStyle, width: 100,
                          borderColor: rMiktar.trim() !== "" && ifadeHesapla(rMiktar) === null ? "var(--erp-orange)" : undefined,
                        }}
                      />
                      {/[+\-*/()]/.test(rMiktar.trim().slice(1)) && ifadeHesapla(rMiktar) !== null && (
                        <span className="mono" style={{ fontSize: 10, color: "var(--erp-primary)", fontWeight: 700 }}>
                          = {ifadeHesapla(rMiktar)}
                        </span>
                      )}
                      {rMiktar.trim() !== "" && ifadeHesapla(rMiktar) === null && (
                        <span className="mono" style={{ fontSize: 10, color: "var(--erp-warn)" }}>geçersiz</span>
                      )}
                    </Field>
                  </div>
                )}

                {/* TOPLU BEDEN — yine aynı satırda. Bedensiz hammaddede hiç gösterilmez. */}
                {seciliHammadde && !hammaddeBedensizMi() && (
                  <div style={{ flex: "0 0 auto" }}>
                    <Field label="Tüm bedenler için">
                      <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <select
                          value={tumBedenlerBeden}
                          onChange={(e) => { setTumBedenlerBeden(e.target.value); setTopluBedenBilgi(""); }}
                          style={{ ...inputStyle, width: 92 }}
                        >
                          <option value="">Beden…</option>
                          {hammaddeBedenleriTumu().map((b) => <option key={b}>{b}</option>)}
                        </select>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={!tumBedenlerBeden}
                          style={{ padding: "7px 10px", fontSize: 13, background: tumBedenlerBeden ? "var(--erp-purple)" : undefined }}
                          onClick={() => {
                            const adet = tumBedenleriTekBedeneBagla(tumBedenlerBeden);
                            setTopluBedenBilgi(`${adet} bedene "${tumBedenlerBeden}"`);
                          }}
                        >
                          <Check size={12} /> Uygula
                        </button>
                        {topluBedenBilgi && (
                          <span className="mono" style={{ fontSize: 12, color: "var(--erp-primary)", fontWeight: 700, whiteSpace: "nowrap" }}>✓ {topluBedenBilgi}</span>
                        )}
                      </span>
                    </Field>
                  </div>
                )}

                {/* AÇIKLAMA artık serbest metin. Eskiden yalnızca "1. Renk … 6. Renk" seçilebiliyordu;
                    oysa bu alan reçete satırına not düşmek için de kullanılıyor ("dış astar", "iç taban"
                    gibi). Sabit liste, aynı hammaddenin farklı amaçlarla eklendiği durumları
                    adlandırmayı imkânsız kılıyordu. Pozisyon etiketi zaten "Pozisyon" seçicisinden
                    otomatik yazılıyor, burada tekrarlanmasına gerek yok. */}
                <div style={{ flex: "1 1 160px", minWidth: 150 }}>
                <Field label="Açıklama (opsiyonel)">
                  <input
                    value={rAciklama}
                    onChange={(e) => setRAciklama(e.target.value)}
                    placeholder="örn. dış astar, iç taban…"
                    style={inputStyle}
                    title="Bu reçete grubunu adlandırmak için serbest not. Boş bırakılabilir."
                  />
                </Field>
                </div>
              </div>

              {seciliHammadde && (
                <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
                  {/* Açıklamalar kısaltıldı ve tam metinleri tooltip'e alındı: bu form zaten yoğun ve
                      her satır açıklaması ekranı gereksiz uzatıyordu. Bilgi kaybolmadı, sadece
                      isteyen görecek şekilde saklandı. */}
                  <div
                    style={{ fontSize: 13, color: "var(--erp-text-3)", lineHeight: 1.3 }}
                    title="Renk ve beden isimleri aynıysa eşleşmeler otomatik dolar. Farklıysa elle değiştirin; kullanmayacağınız satırları boş bırakın."
                  >
                    Aynı isimliler otomatik eşleşti — farklıysa değiştirin.
                  </div>

                  <div
                    style={{
                      border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, background: "#fff",
                      display: "flex", alignItems: "center", gap: 8, flexWrap: "nowrap", overflowX: "auto",
                    }}
                  >
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", flexShrink: 0 }}>
                      {hammaddeBedensizMi() ? "Bedensiz —" : "Beden Eşleştirme"}
                    </span>

                    {/* Toplu beden ataması ve miktar artık en üstteki ana giriş satırında. */}

                    {!hammaddeBedensizMi() && bedenler.map((mb) => (
                      <div key={mb} style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                        <span className="mono" style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text-2)" }}>{mb}</span>
                        <ArrowRight size={13} color="var(--erp-text-3)" />
                        <select
                          value={rBedenEslesme[mb] || ""}
                          onChange={(e) => ortakBedenDegistir(mb, e.target.value)}
                          style={{ ...inputStyle, width: 68, padding: "5px 4px", fontSize: 12 }}
                        >
                          <option value="">—</option>
                          {hammaddeBedenleriTumu().map((b) => <option key={b}>{b}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>

                  {/* RENK KONTROLLERİ — pozisyon filtresi ve toplu renk atama TEK SATIRDA.
                      Beden satırıyla aynı düzen: solda "hepsine uygula" kontrolü, sağda ayrıntı.
                      Eskiden ikisi ayrı kutulardı ve form gereksiz uzuyordu; üstelik ikisi birlikte
                      anlam kazanıyor (pozisyon filtresi, toplu atamanın HANGİ pozisyona yazacağını
                      belirler) — ayrı durmaları bu bağı da gizliyordu. */}
                  {/* AMBALAJ SATIRI: DEĞİŞKEN Mİ, SABİT Mİ — satır bazında karar.
                      Eskiden karar tümüyle ürünün malzeme tipine bağlıydı; ambalaj tipinde
                      tanımlanan HER malzeme otomatik "rengi siparişten gelir" davranıyordu.
                      Oysa ambalaj tipinde birden çok malzeme var ve hepsi siparişe bağlı değil:
                      kutu müşteriye göre değişir, koruyucu poşet modelin sabit parçasıdır. */}
                  {!!seciliHammadde && !hammaddeRenksizMi() && (
                    <div style={{ display: "grid", gap: 8, border: "1px solid #C9A063", borderRadius: "var(--erp-r-md)", padding: "10px 12px", background: "var(--erp-hover)" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#7A3B22" }}>
                        <PackageCheck size={13} color="#8A6A2E" style={{ verticalAlign: "-2px", marginRight: 5 }} />
                        "{seciliHammadde.ad}" — bu satırda rengi kim belirlesin?
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {[
                          { deger: false, baslik: "Reçetede — sabit",
                            aciklama: "Normal malzeme. Rengi burada eşleştirilir, sipariş değiştirmez. Deri, astar, taban gibi." },
                          { deger: true, baslik: "Siparişte — değişken ambalaj",
                            aciklama: "Kutu, poşet gibi. Rengi sipariş girilirken seçilir ve üretimde otomatik uygulanır; aynı model farklı müşteriye farklı ambalajla gidebilir." },
                        ].map((o) => (
                          <button
                            key={String(o.deger)}
                            type="button"
                            onClick={() => setRAmbalajDegisken(o.deger)}
                            style={{
                              flex: "1 1 240px", textAlign: "left", cursor: "pointer",
                              border: rAmbalajDegisken === o.deger ? "1.5px solid #8A6A2E" : "1px solid var(--erp-line)",
                              background: rAmbalajDegisken === o.deger ? "#fff" : "transparent",
                              borderRadius: "var(--erp-r-md)", padding: "8px 10px",
                            }}
                          >
                            <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#7A3B22" }}>
                              {rAmbalajDegisken === o.deger ? "\u25CF " : "\u25CB "}{o.baslik}
                            </span>
                            <span style={{ display: "block", fontSize: 11, color: "var(--erp-text-2)", lineHeight: 1.6, marginTop: 2 }}>
                              {o.aciklama}
                            </span>
                          </button>
                        ))}
                      </div>
                      {/* SİPARİŞTE SEÇİLEBİLECEK RENKLER — yalnızca değişken satırda.
                          Sipariş ekranı eskiden stoktaki BÜTÜN ambalaj renklerini listeliyordu;
                          o modelde hiç kullanılmayan kutular da çıkıyor, yanlış seçime davetiye
                          oluyordu. Burada daraltılan liste, siparişteki açılır listeyi belirler.
                          Hiçbiri seçilmezse "hepsi" geçerlidir — sonradan eklenen bir renk de
                          otomatik listeye girsin diye "hepsi" durumu satıra YAZILMAZ. */}
                      {rAmbalajDegisken && ambalajRenkleriTumu().length > 0 && (
                        <div style={{ display: "grid", gap: 5 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#7A3B22" }}>
                            Siparişte seçilebilecek renkler
                            <span style={{ fontWeight: 400, color: "var(--erp-text-2)" }}>
                              {" "}— hiçbiri seçilmezse hepsi listelenir
                            </span>
                          </span>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {ambalajRenkleriTumu().map((r) => {
                              const secili = rAmbalajRenkler.includes(r);
                              return (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() => setRAmbalajRenkler((onceki) =>
                                    onceki.includes(r) ? onceki.filter((x) => x !== r) : [...onceki, r])}
                                  style={{
                                    fontSize: 11, fontWeight: 700, cursor: "pointer",
                                    padding: "3px 10px", borderRadius: "var(--erp-r-pill)",
                                    border: secili ? "1.5px solid #8A6A2E" : "1px solid var(--erp-line)",
                                    background: secili ? "#8A6A2E" : "#fff",
                                    color: secili ? "#fff" : "var(--erp-text-2)",
                                  }}
                                >
                                  {secili ? "\u2713 " : ""}{r}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {ambalajUrunuMu(seciliHammadde) && (
                        <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                          Malzeme Tipi "Ambalaj" olduğu için varsayılan "değişken" geldi — istersen değiştir.
                        </span>
                      )}
                    </div>
                  )}

                  {(() => {
                    // AMBALAJDA RENK EŞLEŞTİRME YOK.
                    //
                    // Kutu, poşet gibi ambalaj malzemelerinin rengi reçetede değil, SİPARİŞTE
                    // seçiliyor: aynı model farklı müşteriye farklı kutuyla gidebilir. Üretim
                    // sırasında ambalajRengiUygula() reçetedeki rengi siparişteki tercihle
                    // değiştiriyor — yani burada seçilen renk zaten kullanılmıyor.
                    //
                    // Kullanıcıdan hiç kullanılmayacak bir eşleştirme istemek, hem zaman kaybı
                    // hem de "eşleşmedi" uyarılarıyla gereksiz endişe üretiyordu.
                    // AMBALAJ SATIRI DEĞİŞKENSE renk eşleştirme yok: renk siparişte seçiliyor ve
                    // ambalajRengiUygula() üretimde reçetedeki rengin üzerine yazıyor. Seçim kutusu
                    // (yukarıda) "sabit" derse buraya düşülür ve satır sıradan bir malzeme gibi
                    // renk eşleştirmesi ister.
                    if (rAmbalajDegisken) return null;
                    // Renksiz hammaddede renk eşleştirmesi yok (v1.493.0) — yerine tek satır bilgi.
                    if (hammaddeRenksizMi()) {
                      return (
                        <div data-recete-renksiz="1" style={{ fontSize: 12, color: "var(--erp-text-2)", padding: "8px 10px", border: "1px dashed var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
                          Renksiz malzeme — renk eşleştirmesi gerekmez; bütün mamul renklerine aynı malzeme yazılır.
                        </div>
                      );
                    }
                    const maxPozisyon = Math.max(1, ...renkler.map((mr) => pozisyonSayisi(mr)));
                    const pozisyonVar = maxPozisyon >= 2;
                    if (!pozisyonVar && renkler.length === 0) return null;
                    return (
                      <div
                        style={{
                          border: "1px solid #C9B3D9", borderRadius: "var(--erp-r-md)", padding: "8px 10px", background: "#F4EFF7",
                          display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
                        }}
                      >
                        {pozisyonVar && (
                          <>
                            <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 700, whiteSpace: "nowrap" }}>Pozisyon:</span>
                            <select
                              value={rPozisyonFiltre}
                              onChange={(e) => setRPozisyonFiltre(e.target.value === "Tümü" ? "Tümü" : parseInt(e.target.value, 10))}
                              title="Belirli bir pozisyon seçtiğinizde yalnızca o pozisyon için hammadde eşleştirip eklersiniz; diğer pozisyonları ayrı bir işlemle ekleyebilirsiniz."
                              style={{ ...inputStyle, width: 132, padding: "5px 6px", fontSize: 12 }}
                            >
                              <option value="Tümü">Tümü (hepsini eşle)</option>
                              {Array.from({ length: maxPozisyon }, (_, i) => i + 1).map((p) => (
                                <option key={p} value={p}>{p}. Renk</option>
                              ))}
                            </select>
                            <span style={{ width: 1, height: 20, background: "#C9B3D9", flexShrink: 0 }} />
                          </>
                        )}

                        {renkler.length > 0 && (
                          <>
                            <span style={{ fontSize: 13, color: "var(--erp-purple)", fontWeight: 700, whiteSpace: "nowrap" }}>Hepsi →</span>
                            <AramaliAcilirListe secenekler={Array.from(new Set(seciliHammadde.variants.map((v) => v.renk)))} bosEtiket={`${renkBasligi(seciliHammadde)}…`} aramaYazisi="Renk yazın…"
                              data-recete-renk-hepsi="1" value={tumModellerRenk}
                              onChange={(e) => { setTumModellerRenk(e.target.value); setTopluUygulamaBilgi(""); }}
                              style={{ ...inputStyle, width: 132, padding: "5px 6px", fontSize: 12 }}
                            />
                            {/* Uygulama select'in onChange'ine BAĞLI DEĞİL, ayrı bir eylem: aynı rengi
                                tekrar uygulamak (satırları elle değiştirdikten sonra) mümkün olsun ve
                                sadece listeye bakmak için açmak eşleşmeleri ezmesin diye. */}
                            <button
                              type="button"
                              className="btn-primary"
                              disabled={!tumModellerRenk}
                              style={{ padding: "5px 10px", fontSize: 13, background: tumModellerRenk ? "var(--erp-purple)" : undefined }}
                              onClick={() => {
                                const adet = tumModelleriTekRengeBagla(tumModellerRenk);
                                setTopluUygulamaBilgi(
                                  adet > 0
                                    ? `${adet} modele "${tumModellerRenk}"`
                                    : "uygulanacak model yok"
                                );
                              }}
                            >
                              <Check size={12} /> Uygula
                            </button>
                            {topluUygulamaBilgi && (
                              <span className="mono" style={{ fontSize: 12, color: "var(--erp-primary)", fontWeight: 700, whiteSpace: "nowrap" }}>
                                ✓ {topluUygulamaBilgi}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* DEĞİŞKEN ambalajda mamul renk satırları gizlenir — hepsi "eşleşmedi" uyarısı
                      gösterir ve hiçbiri kullanılmaz. SABİT seçildiyse gösterilir: o satırın rengi
                      reçetede belirlenir. */}
                  {!rAmbalajDegisken && !hammaddeRenksizMi() && renkler.map((mr) => {
                    const n = pozisyonSayisi(mr);
                    const cokluPozisyon = n > 1;
                    const gosterilecekPozisyonlar = (cokluPozisyon && rPozisyonFiltre !== "Tümü")
                      ? [rPozisyonFiltre].filter((p) => p <= n)
                      : Array.from({ length: n }, (_, i) => i + 1);
                    return (
                      <div
                        key={mr}
                        style={{
                          border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, background: "#fff",
                          display: "flex", flexDirection: cokluPozisyon ? "column" : "row", alignItems: cokluPozisyon ? "stretch" : "center",
                          gap: 8, flexWrap: cokluPozisyon ? "nowrap" : "wrap", overflowX: cokluPozisyon ? "hidden" : "auto",
                        }}
                      >
                        <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", flexShrink: 0, display: "flex", alignItems: "center", gap: 6 }}>
                          Mamul: {mr}
                          {/* Kombinasyon renkleri (ör. "1010 - Bej/Beyaz/Siyah") tek bir renk değil, birkaç
                              rengin adlandırılmış bileşimidir — bu yüzden satırı da farklı görünür: tek bir
                              seçim kutusu yerine pozisyon mantığı devreye girer. Rozet olmadan kullanıcı
                              "neden bu satır ötekilere benzemiyor?" diye haklı olarak takılıyordu. */}
                          {cokluPozisyon && (
                            <span
                              title={`Bu bir Model Rengi kombinasyonu: ${n} ayrı renk pozisyonu var. "Renk Pozisyonu: Tümü" seçiliyken hepsine tek hammadde rengi atanır ve reçeteye TEK satır olarak eklenir. Belirli bir pozisyon seçerseniz her pozisyonu ayrı ayrı eşleştirebilirsiniz.`}
                              style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", background: "#6B4E8A18", color: "var(--erp-purple)", whiteSpace: "nowrap" }}
                            >
                              kombinasyon · {n} renk
                            </span>
                          )}
                        </span>
                        {cokluPozisyon ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%", minWidth: 0 }}>
                            {rPozisyonFiltre === "Tümü" && (
                              // Hızlı doldurma: TEK bir hammadde rengi seçilip TÜM pozisyonlara aynı anda
                              // uygulanabilir — ama aşağıdaki pozisyon bazlı liste HER ZAMAN görünür kalır,
                              // böylece hangi pozisyonların otomatik eşleştiğini her durumda görebilirsiniz.
                              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--erp-panel)", borderRadius: "var(--erp-r-md)", padding: "6px 8px", overflowX: "auto" }}>
                                <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-2)" }}>
                                  Tümüne ({n} renk) aynı hammadde rengi:
                                </span>
                                <ArrowRight size={12} color="var(--erp-text-3)" style={{ flexShrink: 0 }} />
                                <select
                                  value={(rMap[mr] || {})[1] || ""}
                                  onChange={(e) => {
                                    const yeni = {};
                                    for (let p = 1; p <= n; p++) yeni[p] = e.target.value;
                                    setRMap({ ...rMap, [mr]: yeni });
                                    setRGecmis((g) => ({ ...g, [mr]: {} }));
                                  }}
                                  style={{ ...inputStyle, width: 150, flexShrink: 0 }}
                                >
                                  <option value="">{renkBasligi(seciliHammadde)} seçin…</option>
                                  {Array.from(new Set(seciliHammadde.variants.map((v) => v.renk))).map((r) => <option key={r}>{r}</option>)}
                                </select>
                                {(rMap[mr] || {})[1] && (
                                  <span title="Bu hammadde rengi tüm pozisyonlara uygulandı" style={{ fontSize: 12, color: "var(--erp-primary)", flexShrink: 0 }}>✓ atandı</span>
                                )}
                                {yeniHammaddeRenkGiris === "tumu" ? (
                                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                    <input
                                      autoFocus
                                      value={yeniHammaddeRenkAdi}
                                      onChange={(e) => setYeniHammaddeRenkAdi(e.target.value)}
                                      placeholder="Yeni renk"
                                      style={{ ...inputStyle, width: 100, padding: "5px 8px", fontSize: 12 }}
                                    />
                                    <button
                                      type="button"
                                      className="btn-primary"
                                      style={{ padding: "5px 8px" }}
                                      onClick={() => {
                                        const ad = hammaddeyeYeniRenkEkle(yeniHammaddeRenkAdi);
                                        if (ad) {
                                          const yeni = {};
                                          for (let p = 1; p <= n; p++) yeni[p] = ad;
                                          setRMap({ ...rMap, [mr]: yeni });
                                          setRGecmis((g) => ({ ...g, [mr]: {} }));
                                        }
                                        setYeniHammaddeRenkAdi(""); setYeniHammaddeRenkGiris(null);
                                      }}
                                    >
                                      <Check size={13} />
                                    </button>
                                    <button type="button" className="btn-ghost" style={{ padding: "5px 6px" }} onClick={() => { setYeniHammaddeRenkGiris(null); setYeniHammaddeRenkAdi(""); }}>
                                      <X size={13} />
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-ghost"
                                    style={{ padding: "4px 8px", fontSize: 13, color: "var(--erp-purple)" }}
                                    onClick={() => { setYeniHammaddeRenkGiris("tumu"); setYeniHammaddeRenkAdi(""); }}
                                  >
                                    <Plus size={13} /> Yeni Renk
                                  </button>
                                )}
                              </div>
                            )}
                            {rPozisyonFiltre !== "Tümü" && gosterilecekPozisyonlar.map((p) => {
                              const pozisyonRengi = kombinasyonRengiCoz(mr, p);
                              const otomatikBulundu = !!(rMap[mr] || {})[p];
                              return (
                                <div
                                  key={p}
                                  style={{
                                    display: "flex", alignItems: "center", gap: 8, padding: otomatikBulundu ? 0 : "4px 6px",
                                    borderRadius: "var(--erp-r-md)", background: otomatikBulundu ? "transparent" : "#3A2E2222",
                                    overflowX: "auto",
                                  }}
                                >
                                  <span
                                    className="mono"
                                    style={{ fontSize: 13, width: 130, flexShrink: 0, color: otomatikBulundu ? "var(--erp-text-2)" : "var(--erp-text)", fontWeight: otomatikBulundu ? 400 : 700 }}
                                  >
                                    {p}. Renk{pozisyonRengi ? ` (${pozisyonRengi})` : ""}
                                  </span>
                                  <ArrowRight size={12} color={otomatikBulundu ? "var(--erp-text-3)" : "var(--erp-text)"} style={{ flexShrink: 0 }} />
                                  <AramaliAcilirListe secenekler={Array.from(new Set(seciliHammadde.variants.map((v) => v.renk)))} bosEtiket={`${renkBasligi(seciliHammadde)} seçin…`} aramaYazisi="Renk yazın…"
                                    value={(rMap[mr] || {})[p] || ""}
                                    onChange={(e) => renkEslesmesiDegistir(mr, p, e.target.value)}
                                    data-recete-renk-eslesme={`${mr}|${p}`}
                                    style={{
                                      ...inputStyle, width: 150, flexShrink: 0,
                                      borderColor: gecmistenMi(mr, p) ? "var(--erp-danger, #B3261E)" : otomatikBulundu ? "var(--erp-primary)" : "var(--erp-text)",
                                      borderWidth: otomatikBulundu && !gecmistenMi(mr, p) ? 1 : 2,
                                      fontWeight: otomatikBulundu ? 400 : 700,
                                    }}
                                  />
                                  {gecmistenMi(mr, p) ? (
                                    <span data-recete-gecmis-uyari={`${mr}|${p}`} title="Daha önceki reçetelerde bu renge bu hammadde rengi bağlanmıştı — doğruysa dokunmadan ekleyebilirsiniz" style={{ fontSize: 12, color: "var(--erp-danger, #B3261E)", fontWeight: 700 }}>⚠ geçmişten · kontrol edin</span>
                                  ) : otomatikBulundu ? (
                                    <span title="İsim eşleşmesiyle otomatik bulundu" style={{ fontSize: 12, color: "var(--erp-primary)" }}>✓ otomatik</span>
                                  ) : (
                                    <span title="Otomatik eşleşme bulunamadı — elle seçim gerekiyor" style={{ fontSize: 12, color: "var(--erp-text)", fontWeight: 700 }}>
                                      ⚠ eşleşmedi
                                    </span>
                                  )}
                                  {yeniHammaddeRenkGiris === String(p) ? (
                                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                      <input
                                        autoFocus
                                        value={yeniHammaddeRenkAdi}
                                        onChange={(e) => setYeniHammaddeRenkAdi(e.target.value)}
                                        placeholder="Yeni renk"
                                        style={{ ...inputStyle, width: 100, padding: "5px 8px", fontSize: 12 }}
                                      />
                                      <button
                                        type="button"
                                        className="btn-primary"
                                        style={{ padding: "5px 8px" }}
                                        onClick={() => {
                                          const ad = hammaddeyeYeniRenkEkle(yeniHammaddeRenkAdi);
                                          if (ad) renkEslesmesiDegistir(mr, p, ad);
                                          setYeniHammaddeRenkAdi(""); setYeniHammaddeRenkGiris(null);
                                        }}
                                      >
                                        <Check size={13} />
                                      </button>
                                      <button type="button" className="btn-ghost" style={{ padding: "5px 6px" }} onClick={() => { setYeniHammaddeRenkGiris(null); setYeniHammaddeRenkAdi(""); }}>
                                        <X size={13} />
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      style={{ padding: "4px 8px", fontSize: 13, color: "var(--erp-purple)" }}
                                      onClick={() => { setYeniHammaddeRenkGiris(String(p)); setYeniHammaddeRenkAdi(""); }}
                                    >
                                      <Plus size={13} /> Yeni Renk
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (() => {
                          const otomatikBulundu = !!(rMap[mr] || {})[1];
                          return (
                          <>
                            <ArrowRight size={13} color={otomatikBulundu ? "var(--erp-text-3)" : "var(--erp-text)"} style={{ flexShrink: 0 }} />
                            <AramaliAcilirListe secenekler={Array.from(new Set(seciliHammadde.variants.map((v) => v.renk)))} bosEtiket={`${renkBasligi(seciliHammadde)} seçin…`} aramaYazisi="Renk yazın…"
                              value={(rMap[mr] || {})[1] || ""}
                              onChange={(e) => renkEslesmesiDegistir(mr, 1, e.target.value)}
                              data-recete-renk-eslesme={`${mr}|1`}
                              style={{
                                ...inputStyle, width: 150, flexShrink: 0,
                                borderColor: gecmistenMi(mr, 1) ? "var(--erp-danger, #B3261E)" : otomatikBulundu ? "var(--erp-primary)" : "var(--erp-text)",
                                borderWidth: otomatikBulundu && !gecmistenMi(mr, 1) ? 1 : 2,
                                fontWeight: otomatikBulundu ? 400 : 700,
                              }}
                            />
                            {gecmistenMi(mr, 1) ? (
                              <span data-recete-gecmis-uyari={`${mr}|1`} title="Daha önceki reçetelerde bu renge bu hammadde rengi bağlanmıştı — doğruysa dokunmadan ekleyebilirsiniz" style={{ fontSize: 12, color: "var(--erp-danger, #B3261E)", fontWeight: 700 }}>⚠ geçmişten · kontrol edin</span>
                            ) : otomatikBulundu ? (
                              <span title="İsim eşleşmesiyle otomatik bulundu" style={{ fontSize: 12, color: "var(--erp-primary)" }}>✓ otomatik</span>
                            ) : (
                              <span title="Otomatik eşleşme bulunamadı — elle seçim gerekiyor" style={{ fontSize: 12, color: "var(--erp-text)", fontWeight: 700 }}>
                                ⚠ eşleşmedi
                              </span>
                            )}
                            {yeniHammaddeRenkGiris === "tekli" ? (
                              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                <input
                                  autoFocus
                                  value={yeniHammaddeRenkAdi}
                                  onChange={(e) => setYeniHammaddeRenkAdi(e.target.value)}
                                  placeholder="Yeni renk"
                                  style={{ ...inputStyle, width: 100, padding: "5px 8px", fontSize: 12 }}
                                />
                                <button
                                  type="button"
                                  className="btn-primary"
                                  style={{ padding: "5px 8px" }}
                                  onClick={() => {
                                    const ad = hammaddeyeYeniRenkEkle(yeniHammaddeRenkAdi);
                                    if (ad) renkEslesmesiDegistir(mr, 1, ad);
                                    setYeniHammaddeRenkAdi(""); setYeniHammaddeRenkGiris(null);
                                  }}
                                >
                                  <Check size={13} />
                                </button>
                                <button type="button" className="btn-ghost" style={{ padding: "5px 6px" }} onClick={() => { setYeniHammaddeRenkGiris(null); setYeniHammaddeRenkAdi(""); }}>
                                  <X size={13} />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: "4px 8px", fontSize: 13, color: "var(--erp-purple)" }}
                                onClick={() => { setYeniHammaddeRenkGiris("tekli"); setYeniHammaddeRenkAdi(""); }}
                              >
                                <Plus size={13} /> Yeni Renk
                              </button>
                            )}
                          </>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                <button className="btn-primary" onClick={receteEkle}>
                  <Plus size={14} /> Reçeteye Ekle
                </button>
              </div>
            </div>
          )}

          {(product.recete || []).length > 0 && (
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
              <button
                className="btn-ghost"
                onClick={() => onPencereAc("recete", product.id, `Reçete: ${product.ad}`, { product, tumUrunler, tanimlarProsesler, tanimlarAraProsesler, firmaBilgileri })}
              >
                <Printer size={13} /> Reçete Yazdır (PDF)
              </button>
            </div>
          )}
          {/* MALİYET BLOĞU KENDİ SEKMESİNE TAŞINDI (kullanıcı, 21 Eylül: "bu listeyi maliyet
              sekmesi olarak aç, buradan satış fiyatı oluşturalım"). */}
          {(product.recete || []).length > 0 && (
            <button type="button" className="btn-ghost" data-maliyete-git="1" onClick={() => setCardTab("maliyet")}
              style={{ fontSize: 12, padding: "5px 12px", marginBottom: 10 }}>
              Maliyet ve satış fiyatı → Maliyet sekmesi
            </button>
          )}
          {/* HAMMADDESİZ PROSES EKLE (v1.593.0): yalnız işçiliği olan adım (ör. Dikim, Kalite) reçetede grup olur.
              REÇETE BOŞKEN DE (v1.744.34 — kullanıcı: "reçeteye hammaddesiz proses ekleme olsun, daha önce söylemiştim"): satır
              "reçetede satır VAR" koşulunun içindeydi; yeni / reçetesi boş üründe hiç görünmüyordu, kullanıcı ilk adımı
              (ör. yalnız işçilikli Dikim) ekleyemiyordu. Artık hammadde satırı olmasa da her mamul reçetesinde durur. */}
          {(() => {
            const mevcut = new Set(receteProsesGrupla(product.recete || [], tanimlarProsesler, product.receteProsesSirasiOverride, product.receteEkProsesler).map((pg) => pg.proses));
            const adaylar = (tanimlarProsesler || []).filter((p) => p && p.id && !mevcut.has(p.ad));   // A3-R2: kayıt (kimlik + ad)
            // v1.605.0 (kullanıcı: "hammaddesiz proses de eklenecekti"): aday kalmayınca satır büsbütün kayboluyor,
            // kullanıcı özelliği bulamıyordu. Satır hep durur; aday yoksa nedeni ve çözümü yazar.
            return (
              <div data-recete-bos-proses={adaylar.length} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 12, color: "var(--erp-text-2)", flexWrap: "wrap" }}>
                <span>Hammaddesiz proses ekle:</span>
                {adaylar.length ? (
                  <>
                    <select data-recete-bos-proses-sec="1" value="" onChange={(e) => bosProsesEkle(e.target.value)}
                      style={{ fontSize: 12, padding: "3px 6px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}>
                      <option value="">Seçin…</option>
                      {adaylar.map((p) => <option key={p.id} value={p.id}>{p.ad}</option>)}
                    </select>
                    <span style={{ color: "var(--erp-text-3)" }}>— yalnız işçilik girilir, üretimde adım olur</span>
                  </>
                ) : (
                  <span style={{ color: "var(--erp-text-3)" }}>tanımlı bütün prosesler zaten reçetede — yeni bir adım için önce Tanımlar › Prosesler'e ekleyin</span>
                )}
              </div>
            );
          })()}
          {((product.recete || []).length > 0 || (product.receteEkProsesler || []).length > 0 || receteEslesmeBekleyenleri(product).length > 0) && (
            <>
              <div style={{ display: "grid", gap: 14, marginBottom: 12 }}>
              {(() => {
                // Kopyadan gelip hiçbir renkte eşleşmeyen kartın prosesi de grup olarak açılır (v1.744.305): yoksa kartın yeri de, prosesin
                // ara prosesi / işçiliği de görünmezdi (27162 → 27164 Saya). Grup satırsızsa "hammadde yok" rozeti çıkmaz — kartı var.
                const bekleyenKartlar = receteEslesmeBekleyenleri(product);
                const pgListesi = receteProsesGrupla(product.recete, tanimlarProsesler, product.receteProsesSirasiOverride,
                  [...(product.receteEkProsesler || []), ...bekleyenKartlar.map((b) => b.proses).filter(Boolean)]);
                return pgListesi.map((pg, pgIndex) => (
                <div
                  key={pg.proses}
                  style={{
                    minWidth: 0,
                    // Prosesin kendi rengiyle çerçeve + aynı renkte şeffaf zemin. Sol kenar kalın:
                    // uzun listede dikey tarama yaparken grubun nerede başlayıp bittiğini çerçevenin
                    // tamamını görmeden ayırt etmeyi sağlar.
                    border: `1px solid ${alfaEkle(prosesRengi(pg.proses, pg.sira), "55")}`,
                    borderLeft: `4px solid ${prosesRengi(pg.proses, pg.sira)}`,
                    background: prosesZemini(pg.proses, pg.sira),
                    borderRadius: "var(--erp-r-md)",
                    padding: 10,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    {pg.proses !== "Belirtilmemiş" && (() => {
                      // Tanımlar'daki genel proses sırası çoğu ürün için doğru, ama bazı istisnai
                      // ürünlerde farklı olması gerekebilir. Bu oklar, o ürüne ÖZEL bir sıra farkı
                      // (receteProsesSirasiOverride) kaydeder — Tanımlar'daki genel sıra DEĞİŞMEZ,
                      // sadece bu ürünün reçetesinde iki komşu prosesin sırası takas edilir.
                      const oncekiPg = pgListesi[pgIndex - 1];
                      const sonrakiPg = pgListesi[pgIndex + 1];
                      function siraTakasEt(digerPg) {
                        if (!digerPg || digerPg.proses === "Belirtilmemiş") return;
                        const yeniOverride = { ...(product.receteProsesSirasiOverride || {}) };
                        yeniOverride[pg.proses] = digerPg.sira;
                        yeniOverride[digerPg.proses] = pg.sira;
                        onUrunGuncelle(product.id, { receteProsesSirasiOverride: yeniOverride });
                      }
                      return (
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <button
                            type="button"
                            onClick={() => siraTakasEt(oncekiPg)}
                            disabled={!oncekiPg || oncekiPg.proses === "Belirtilmemiş"}
                            title="Bu ürüne özel olarak yukarı taşı (genel sıralamayı etkilemez)"
                            style={{
                              border: "none", background: "none", padding: 0, lineHeight: 0.7,
                              cursor: oncekiPg ? "pointer" : "default", color: oncekiPg ? "var(--erp-purple)" : "var(--erp-border-2)",
                            }}
                          >
                            <ChevronUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => siraTakasEt(sonrakiPg)}
                            disabled={!sonrakiPg || sonrakiPg.proses === "Belirtilmemiş"}
                            title="Bu ürüne özel olarak aşağı taşı (genel sıralamayı etkilemez)"
                            style={{
                              border: "none", background: "none", padding: 0, lineHeight: 0.7,
                              cursor: sonrakiPg ? "pointer" : "default", color: sonrakiPg ? "var(--erp-purple)" : "var(--erp-border-2)",
                            }}
                          >
                            <ChevronDown size={13} />
                          </button>
                        </span>
                      );
                    })()}
                    <div
                      className="mono"
                      style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 13, fontWeight: 700, color: pg.ozelSiraMi ? "var(--erp-warn)" : "var(--erp-purple)", textTransform: "uppercase", letterSpacing: ".04em" }}
                      title={pg.ozelSiraMi ? "Bu ürüne özel sıralama — Tanımlar'daki genel sıradan farklı" : undefined}
                    >
                      {pg.sira != null ? (
                        <>
                          {/* Numara = reçetedeki yeri (v1.744.304, `receteProsesYerineTasi`): Tanımlar'daki genel sıra bu üründe
                              olmayan prosesleri de saydığından 1, 2, 5, 7, 8 gibi atlıyordu. Anahtar numarayı içerir: sıra
                              değişince kutu yeni numarayla yeniden kurulur (defaultValue eski değerde kalmasın). */}
                          <input
                            key={`${pg.proses}-${pgIndex + 1}`}
                            type="number"
                            min="1"
                            data-recete-proses-no={pg.proses}
                            defaultValue={pgIndex + 1}
                            title="Bu prosesin reçetedeki sırası — başka bir numara yazınca proses o sıraya taşınır. Sadece bu ürüne özeldir, Tanımlar'daki genel sırayı değiştirmez."
                            onBlur={(e) => {
                              const yeniNo = parseInt(e.target.value, 10);
                              const yeni = receteProsesYerineTasi(pgListesi, pg.proses, yeniNo, product.receteProsesSirasiOverride);
                              if (!yeni) { e.target.value = pgIndex + 1; return; }
                              onUrunGuncelle(product.id, { receteProsesSirasiOverride: yeni });
                            }}
                            className="mono"
                            style={{
                              width: 32, padding: "1px 2px", fontSize: 13, fontWeight: 700, textAlign: "center",
                              border: `1px solid ${pg.ozelSiraMi ? "var(--erp-warn)" : "var(--erp-border)"}`, borderRadius: "var(--erp-r-sm)",
                              color: "inherit", background: "#fff",
                            }}
                          />
                          .
                        </>
                      ) : ""}
                      {pg.proses}{pg.ozelSiraMi ? " ★" : ""}
                    </div>
                    {/* ARA PROSES ADINA BAĞLI GRUP (v1.477.0): hammaddesi normal proses gibi burada, ama işçiliği
                        ara prosesin kendi ücreti (asıl prosesin satırında) — burada ikinci bir işçilik girilirse
                        maliyette iki kez sayılırdı. Ara prosesin altına ara proses eklenmez. */}
                    {(tanimlarAraProsesler || []).some((ap) => ap.ad === pg.proses) ? (
                      <span data-recete-ara-grup={pg.proses} style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: "var(--erp-purple)", background: "#F2E7F5", padding: "2px 9px", borderRadius: "var(--erp-r-pill)" }}>
                        Ara proses · hammaddesi otomatik tamamlanırken düşer
                      </span>
                    ) : pg.proses !== "Belirtilmemiş" && (
                      <label style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: "auto" }}>
                        <span style={{ fontSize: 13, color: "var(--erp-text-2)" }}>İşçilik (₺/adet):</span>
                        {ucretGizli ? (
                          <span data-proses-ucret-gizli={pg.proses} className="mono" title="İşçilik ücreti bu kullanıcıya gizli (ücret · görme yetkisi yok)" style={{ fontSize: 13, color: "var(--erp-text-3)" }}>{GIZLI_HUCRE}</span>
                        ) : !ucretDuzenlenebilir ? (
                          <span data-proses-ucret-salt={pg.proses} className="mono" title="Değiştirmek için ücret · tanımlama yetkisi gerekir" style={{ fontSize: 13 }}>{(product.prosesUcretleri || {})[pg.proses] ?? "—"}</span>
                        ) : (
                        <input
                          type="number" step="any" min="0"
                          defaultValue={(product.prosesUcretleri || {})[pg.proses] || ""}
                          onBlur={(e) => onProsesUcretGuncelle(product.id, pg.proses, parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="mono"
                          style={{ width: 64, padding: "3px 5px", fontSize: 13, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}
                        />
                        )}
                      </label>
                    )}
                    {pg.bosMu && !bekleyenKartlar.some((b) => (b.proses || "Belirtilmemiş") === pg.proses) && (
                      <span data-recete-bos-proses-rozet={pg.proses} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700,
                        color: "var(--erp-text-2)", background: "var(--erp-panel-2)", border: "1px dashed var(--erp-line)", borderRadius: "var(--erp-r-pill)", padding: "2px 8px" }}>
                        hammadde yok · yalnız işçilik
                        {/* A3-R2: kimliği yoksa (eski kayıt) açıkça yazılır — doğrulama ekranında Tanımlar kaydı seçilene kadar reçete taslak. */}
                        {!((product.receteEkProsesKimlik || {})[pg.proses]) && <span data-recete-bos-proses-kimliksiz={pg.proses} style={{ color: "var(--erp-warn)" }}>· kimliksiz (taslak)</span>}
                        <button type="button" data-recete-bos-proses-kaldir={pg.proses} title="Prosesi reçeteden kaldır" onClick={() => bosProsesKaldir(pg.proses)}
                          style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-danger)", fontSize: 13, padding: "0 2px", lineHeight: 1 }}>×</button>
                      </span>
                    )}
                    {/* BİRDEN ÇOK ARA PROSES (v1.477.0 — kullanıcı: "bir prosesin altına birden fazla ara proses
                        eklenebilmeli"). `araProsesEklentileri[proses]` artık dizi (eski tek kimlik de okunur,
                        `araProsesIdleri`). Sıra = eklenme sırası = üretimde adım sırası. Her birinin ürüne özel
                        ücreti ve carisi ayrı. Ara prosesin hammaddesi: reçeteye satır eklerken proses olarak ara
                        prosesi seçin — o grup yukarıdaki "Ara proses" rozetiyle görünür. */}
                    {pg.proses !== "Belirtilmemiş" && (tanimlarAraProsesler || []).length > 0 && !(tanimlarAraProsesler || []).some((ap) => ap.ad === pg.proses) && (() => {
                      const idler = araProsesIdleri(product, pg.proses);
                      // A3-R2 (v1.744.904): bağ, asıl prosesin KİMLİĞİYLE de yazılır (`araProsesAsilKimlik[asıl ad] = asıl kimlik`) — sunucu adımları
                      // bu kimlikle sıralar (asıl → ardından bağlı ara prosesler). Kimlik grubun satırlarından okunur (055 receteGrupProsesKimligi);
                      // satırlar kimliksizse yazılmaz: bağ taslak kalır, doğrulama ekranı asıl prosesi adaylarıyla seçtirir. Bağ kalkınca girdi silinir.
                      const asilId = receteGrupProsesKimligi(product, pg.proses);
                      // Kaldırılan ara prosesin «malzeme gerektirmez» işareti de silinir (işaret yalnız bağlı ara proseste anlamlı).
                      const yaz = (yeniIdler) => onUrunGuncelle(product.id, {
                        araProsesEklentileri: { ...(product.araProsesEklentileri || {}), [pg.proses]: yeniIdler.length ? yeniIdler : undefined },
                        araProsesAsilKimlik: { ...(product.araProsesAsilKimlik || {}), [pg.proses]: yeniIdler.length && asilId ? asilId : undefined },
                        ...(Array.isArray(product.araProsesMalzemesiz) ? { araProsesMalzemesiz: product.araProsesMalzemesiz.filter((x) => !idler.includes(x) || yeniIdler.includes(x)) } : {}),
                      });
                      // A3-E3 netleştirmesi — «MALZEME GEREKTİRMEZ» AÇIK İŞARETİ (yalnız yeni stok modeli açıkken gösterilir; model 1 okumaz). Satırı olan ara
                      // proses işaretlenemez (sunucu çelişki sayar); satırı ve işareti olmayan ara proses taslaktır, üretimde kullanılamaz.
                      const malzemesizYaz = (id, acik) => {
                        const l = Array.isArray(product.araProsesMalzemesiz) ? product.araProsesMalzemesiz.filter((x) => x !== id) : [];
                        onUrunGuncelle(product.id, { araProsesMalzemesiz: acik ? [...l, id] : l });
                      };
                      // Aynı ara proses üründe tek yerde: üretimde adım adıyla bulunuyor, iki kez olamaz.
                      const baskaYerdeKullanilan = new Set(Object.entries(product.araProsesEklentileri || {})
                        .filter(([asil]) => asil !== pg.proses).flatMap(([asil]) => araProsesIdleri(product, asil)));
                      const eklenebilir = tanimlarAraProsesler.filter((ap) => !idler.includes(ap.id) && !baskaYerdeKullanilan.has(ap.id));
                      const personelListesiKart = (cariler || []).filter((c) => c.tip === "Personel" || c.tip === "Her İkisi");
                      return (
                        <div data-ara-prosesler={pg.proses} style={{ flexBasis: "100%", display: "grid", gap: 4 }}>
                          {idler.map((id, sira) => {
                            const secili = tanimlarAraProsesler.find((ap) => ap.id === id);
                            if (!secili) return null;
                            // Ürüne özel ücret/cari — Tanımlar'daki genel değeri ETKİLEMEZ.
                            const ozelUcret = (product.araProsesUcretleri || {})[secili.id];
                            const ozelCariId = (product.araProsesCariOverride || {})[secili.id];
                            const varsayilanPersonel = (cariler || []).find((c) => c.id === secili.cariId);
                            return (
                              <div key={id} data-ara-proses={secili.ad} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", paddingLeft: 8, borderLeft: "2px solid #B79ACB" }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-purple)" }}>↳ {sira + 1}. ara: {secili.ad}</span>
                                {stk2BirimDurumu && stk2BirimDurumu.okundu && (() => {
                                  const satirVar = araProsesSatiriVar(product, secili.id, secili.ad);
                                  const isaretli = Array.isArray(product.araProsesMalzemesiz) && product.araProsesMalzemesiz.includes(secili.id);
                                  return satirVar && !isaretli
                                    ? <span data-ara-malzemeli={secili.id} style={{ fontSize: 11, color: "var(--erp-text-3)" }}>malzemeli (reçete satırı var)</span>
                                    : (
                                      <label data-ara-malzemesiz-etiket={secili.id} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11, color: isaretli ? "var(--erp-text-2)" : "var(--erp-warn)" }}
                                        title="Bu ara proses hiç malzeme kullanmıyorsa işaretleyin. İşaretsiz ve satırsız ara proses tanımsız sayılır (reçete taslak).">
                                        <input type="checkbox" data-ara-malzemesiz={secili.id} checked={isaretli} onChange={(e) => malzemesizYaz(secili.id, e.target.checked)} />
                                        malzeme gerektirmez{!isaretli && " — işaretli değil: malzeme tanımı yok (taslak)"}{isaretli && satirVar && " — ÇELİŞKİ: satırı var"}
                                      </label>
                                    );
                                })()}
                                {ucretGizli ? (
                                  <span data-ara-ozel-ucret-gizli={secili.id} className="mono" title="İşçilik ücreti bu kullanıcıya gizli (ücret · görme yetkisi yok)" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>ücret {GIZLI_HUCRE}</span>
                                ) : !ucretDuzenlenebilir ? (
                                  <span data-ara-ozel-ucret-salt={secili.id} className="mono" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>{ozelUcret != null ? `${ozelUcret} ₺/adet — ürüne özel` : "genel ücret"}</span>
                                ) : (
                                <span style={{ display: "flex", alignItems: "center", gap: 3 }} title="Bu ürüne özel ücret — boş bırakırsanız Tanımlar'daki genel ücret kullanılır">
                                  <input
                                    type="number" step="any" min="0"
                                    defaultValue={ozelUcret ?? ""}
                                    onBlur={(e) => onUrunGuncelle(product.id, {
                                      araProsesUcretleri: { ...(product.araProsesUcretleri || {}), [secili.id]: e.target.value === "" ? undefined : (parseFloat(e.target.value) || 0) },
                                    })}
                                    placeholder={String(secili.ucret || 0)}
                                    className="mono"
                                    style={{ width: 50, padding: "4px 7px", fontSize: 12, border: `1px solid ${ozelUcret != null ? "var(--erp-brown)" : "var(--erp-border)"}`, borderRadius: "var(--erp-r-sm)" }}
                                  />
                                  <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>₺/adet {ozelUcret != null ? "— ürüne özel" : "— genel"}</span>
                                </span>
                                )}
                                <select
                                  value={ozelCariId || ""}
                                  title="Bu ürüne özel cari (personel) — boş bırakırsanız Tanımlar'daki genel cari kullanılır"
                                  onChange={(e) => onUrunGuncelle(product.id, {
                                    araProsesCariOverride: { ...(product.araProsesCariOverride || {}), [secili.id]: e.target.value || undefined },
                                  })}
                                  style={{ ...inputStyle, width: 130, padding: "4px 7px", fontSize: 12, border: `1px solid ${ozelCariId ? "var(--erp-brown)" : "var(--erp-border)"}` }}
                                >
                                  <option value="">{varsayilanPersonel ? `${varsayilanPersonel.unvan} (genel)` : "Genel cari"}</option>
                                  {personelListesiKart.map((per) => <option key={per.id} value={per.id}>{per.unvan}</option>)}
                                </select>
                                <button type="button" className="btn-ghost" data-ara-proses-kaldir={secili.ad} title="Bu ara prosesi bu prosesten kaldır"
                                  style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => yaz(idler.filter((x) => x !== id))}>
                                  <X size={11} />
                                </button>
                              </div>
                            );
                          })}
                          {eklenebilir.length > 0 && (
                            <label style={{ display: "flex", alignItems: "center", gap: 4, paddingLeft: 8 }}
                              title="Bu prosesten sonra, ardından gelen asıl proses işe verildiğinde otomatik tamamlanacak işçilik kalemi. Birden çok eklenebilir; sırayla tamamlanır.">
                              <span style={{ fontSize: 13, color: "var(--erp-purple)" }}>+ Ara proses:</span>
                              <select value="" data-ara-proses-ekle={pg.proses}
                                onChange={(e) => { if (e.target.value) yaz([...idler, e.target.value]); }}
                                style={{ ...inputStyle, width: 140, padding: "3px 5px", fontSize: 13 }}>
                                <option value="">Seçin…</option>
                                {eklenebilir.map((ap) => <option key={ap.id} value={ap.id}>{ap.ad}</option>)}
                              </select>
                            </label>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div style={{ display: "grid", gap: 10 }}>
                    {(() => {
                      // KART SIRASI = KAYNAK SIRASI (v1.744.317 — kullanıcı, 9 Aralık: "sıralamada eşleşmeyeni en alt satıra atıyor, sıralamayı bozmaması
                      // gerekir"). Bekleyen kart eskiden gerçek kartlardan SONRA ayrı döngüde çiziliyordu; artık kaynaktaki yerine, gerçek kartların
                      // arasına konur (055 `receteBekleyenYeri`). Kartın yerini bilmeyen eski kayıt da kaynağı adıyla tek eşleşirse oradan bulunur.
                      const kartGruplari = receteGrupla(pg.satirlar);
                    /* EŞLEŞME BEKLEYEN KART (v1.744.305 — kullanıcı, 8 Aralık: "ürün stoğa renk eklediğimizde eklenen rengin hammadde rengi
                        turuncu ve boş geliyor … kopyalamada da aynı mantığı kurgulasın"). Kopya / şablondan gelip hedefin HİÇBİR renginde çözülemeyen
                        kart (055 `receteEslesmeBekleyenleri`) kendi prosesinde, yeni renkteki gibi: her renk turuncu "eşleştir…". Renk seçilince o
                        rengin satırları kartın kendi `eklemeId`'siyle açılır (055 `receteBekleyenRenkSatirlari`) — kart gerçek karta döner, kalan
                        renkler orada turuncu kalır. Reçeteye satır YAZILMADAN durur (boş renkli yer tutucu sunucuda KR098'i "eşleşmiş" sayardı);
                        onay `receteEksikleri` ile durur. Bu üründe kullanılmayacaksa çöp kutusuyla silinir. */
                      const bekleyenKartCiz = (b, yer) => {
                      // Kart = eklemeId + hammadde + proses (v1.744.329): bekleyen pozisyon kaynaktaki kartın hedefte açılmış kısmına
                      // (aynı eklemeId) yazılır; kimlik eşleşmesi hammadde ve prosesle birlikte denetlenir (055 `receteBekleyenKartSatiriMi`).
                      // Sil / çözüldü / React anahtarı bekleyenin KENDİ kimliğiyle (055 `receteBekleyenKimligi`): kartId artık paylaşılabilir.
                      const kartSatirlari = b.kartId ? (product.recete || []).filter((r) => receteBekleyenKartSatiriMi(b, r)) : [];
                      const pozlar = receteBekleyenPozisyonlari(b).filter((p) => !kartSatirlari.some((r) => (r.aciklama || "") === p));
                      const secenekler = hammaddeRenkSecenekleri(b.hammaddeUrunId, tumUrunler);
                      const anahtar = (x) => `${x.hammaddeUrunId}|${x.proses || ""}|${x.aciklama || ""}`;
                      const sil = () => onUrunGuncelle && onUrunGuncelle(product.id, { receteEslesmeBekleyen: (product.receteEslesmeBekleyen || [])
                        .filter((x) => (b.kartId ? receteBekleyenKimligi(x) !== receteBekleyenKimligi(b) : anahtar(x) !== anahtar(b))) });
                      const pozMiktar = (p) => {
                        const l = (b.ornek || []).filter((r) => (r.aciklama || "") === p);
                        const m = Array.from(new Set(l.map((r) => `${r.miktar}${r.birim ? " " + r.birim : ""}`)));
                        return m.length === 1 ? m[0] : m.length ? "bedene göre" : "";
                      };
                      return (
                        <div key={receteBekleyenKimligi(b)} data-recete-bekleyen-kart={b.hammaddeAd}
                          style={{ border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-md)", background: "var(--erp-orange-bg)", padding: "8px 10px", minWidth: 0 }}>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: 14 }}>{b.hammaddeAd}</span>
                            <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>kopyadan geldi{b.kaynak ? ` · ${b.kaynak}` : ""}{b.miktar ? ` · kaynakta ${b.miktar}` : ""}</span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-warn)" }}>hammadde rengi seçilmedi — reçete onaylanamaz</span>
                            <span style={{ flex: 1 }} />
                            {onUrunGuncelle && (
                              <SilOnayButonu boyut={12} baslikNormal={`${b.hammaddeAd}: kartı sil (bu üründe kullanılmayacak)`}
                                baslikOnay={`${b.hammaddeAd} kartı silinecek — reçeteye eklenmeyecek. Tekrar dokunun`}
                                onConfirm={sil} />
                            )}
                          </div>
                          {!(b.ornek || []).length || renkler.length === 0 ? (
                            <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Kartın örnek satırı yok — "Reçeteye Ekle" ile ekleyin ya da kartı silin.</div>
                          ) : (
                            <div style={{ overflowX: "auto" }}>
                              <table style={{ borderCollapse: "collapse", fontSize: 12 }}>
                                <thead>
                                  <tr>
                                    <th style={{ padding: "4px 8px", textAlign: "left", fontWeight: 600, color: "var(--erp-text-2)" }}>{pozlar.some(Boolean) ? "Pozisyon" : ""}</th>
                                    <th style={{ padding: "4px 8px", textAlign: "left", fontWeight: 600, color: "var(--erp-text-2)" }}>Miktar</th>
                                    {renkler.map((mr) => <th key={mr} style={{ padding: "4px 8px", fontWeight: 600 }}>{mr}</th>)}
                                  </tr>
                                </thead>
                                <tbody>
                                  {pozlar.map((poz) => (
                                    <tr key={poz || "-"} data-recete-bekleyen-poz={poz || "-"}>
                                      <td style={{ padding: "4px 8px", fontWeight: 600 }}>{poz || "—"}</td>
                                      <td className="mono" style={{ padding: "4px 8px", color: "var(--erp-text-2)" }}>{pozMiktar(poz)}</td>
                                      {renkler.map((mr) => (
                                        <td key={mr} style={{ padding: "4px 8px", textAlign: "center" }}>
                                          <ReceteRenkSecimi hammaddeId={b.hammaddeUrunId} yr={receteRenkYeni} value=""
                                            data-recete-bekleyen-hucre={`${poz || "-"}|${mr}`}
                                            onChange={(e) => {
                                              const yeni = receteBekleyenRenkSatirlari(b, mr, e.target.value, poz, product);
                                              if (!yeni.length) return;
                                              // Son pozisyon da açıldıysa kart listeden AYNI yazımda çıkar: kayıtta çözülmüş bekleyen kalmasın
                                              // (kalırsa kart sonradan silindiğinde geri gelir ve onayı yeniden durdururdu).
                                              const cozuldu = receteBekleyenCozulduMu(b, (product.recete || []).concat(yeni));
                                              // Satırlar kartın görünen yerine yazılır (v1.744.317): sona eklenirse kart çözülünce yine grubun
                                              // en altına inerdi. Yeri sonraki gerçek kartın ilk satırının önü; sonraki kart yoksa sona.
                                              const onceId = yer < kartGruplari.length ? kartGruplari[yer].satirlar[0].id : undefined;
                                              onReceteGrubuGuncelle(product.id, [], yeni, cozuldu
                                                ? { receteEslesmeBekleyen: (product.receteEslesmeBekleyen || []).filter((x) => receteBekleyenKimligi(x) !== receteBekleyenKimligi(b)) } : undefined, onceId);
                                            }}
                                            className="mono"
                                            title={`"${mr}" için hammadde rengi seçin — bu rengin satırı açılır`}
                                            style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)", border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "var(--erp-orange-bg)" }}
                                          >
                                            <option value="">eşleştir…</option>
                                            {secenekler.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
                                          </ReceteRenkSecimi>
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                      };
                      const pgBekleyen = bekleyenKartlar.filter((b) => (b.proses || "Belirtilmemiş") === pg.proses)
                        .map((b) => ({ b, yer: receteBekleyenYeri(b, kartGruplari, receteBekleyenKaynakSirasi(b, product, tumUrunler)) }));
                      const bekleyenBurada = (i) => pgBekleyen.filter((x) => x.yer === i).map((x) => bekleyenKartCiz(x.b, x.yer));
                      const kartCiz = (g) => {
                      const hepsiBedensiz = g.satirlar.every((r) => r.mamulBeden === "Tüm Bedenler");
                      // Pozisyonu OLAN satırlar (bir Model Rengi kombinasyonunun "1. Renk", "2. Renk"...
                      // parçaları) ile pozisyonu OLMAYAN satırlar (tek renkli mamul, hiç pozisyon kavramı
                      // yok) AYRILIR — aksi halde tekli renkler matriste anlamsız bir "—" (boş pozisyon)
                      // satırına sıkışıp kombinasyonlarla karışıyordu. Matris SADECE gerçek pozisyonlu
                      // verilerden kurulur; tekli renkler altında ayrı, sade bir liste olarak gösterilir.
                      const pozisyonluSatirlar = g.satirlar.filter((r) => (r.aciklama || "") !== "");
                      const tekliSatirlar = g.satirlar.filter((r) => (r.aciklama || "") === "");
                      const mamulRenkSayisiPoz = new Set(pozisyonluSatirlar.map((r) => r.mamulRenk)).size;
                      const mamulRenkSayisiTekli = new Set(tekliSatirlar.map((r) => r.mamulRenk)).size;
                      // İki durumda matris kurulur: (a) pozisyonlu veri varsa, satırlar=pozisyon,
                      // sütunlar=mamul renk; (b) hiç pozisyon yoksa ama birden fazla mamul renk TEK bir
                      // hammadde rengiyle eşleştirilmişse (örn. "Astar" — hepsi Siyah'a bağlanmış), YİNE
                      // matris kurulur, sadece TEK (etiketsiz) satırla — mamul renkler yine sütun olarak
                      // yan yana görünür, kart kart alt alta dizilmez.
                      // ÜRÜNÜN BİRDEN FAZLA RENGİ VARSA her zaman matris (v1.562.0 — kullanıcı: "stoğa renk ekledim,
                      // rengin hammaddesi boş ya da otomatik gelirdi, şimdi renk girecek bölüm kalmadı"). Hammadde
                      // yalnız BİR mamul renginde tanımlıyken (ör. tek renkli modele yeni renk eklendi) liste görünümü
                      // çıkıyor ve yeni renk için turuncu "eşleştir…" sütunu hiç olmuyordu.
                      const urunCokRenkli = renkler.length > 1;
                      const pozisyonluMatris = hepsiBedensiz && (mamulRenkSayisiPoz > 1 || urunCokRenkli) && pozisyonluSatirlar.length > 0;
                      const tekliMatris = hepsiBedensiz && pozisyonluSatirlar.length === 0 && (mamulRenkSayisiTekli > 1 || urunCokRenkli);
                      const pozisyonXRenkMatrisi = pozisyonluMatris || tekliMatris;

                      if (pozisyonXRenkMatrisi) {
                        const kaynakSatirlar = pozisyonluMatris ? pozisyonluSatirlar : tekliSatirlar;
                        const mamulRenkler2 = Array.from(new Set(kaynakSatirlar.map((r) => r.mamulRenk)));
                        // Bu hammaddenin HİÇ tanımlanmadığı mamul renkleri. Sütun olarak
                        // gösterilmezlerse eksik olduğu anlaşılmaz ve sonradan doldurulamaz —
                        // aynı düzeltme bedenli matriste yapılmıştı, bu blok atlanmıştı.
                        const eksikMamulRenkler2 = renkler.filter((mr) => !mamulRenkler2.includes(mr));
                        // SÜTUNLAR ÜRÜNÜN RENK SIRASIYLA (v1.645.5 — kullanıcı: "renkler neden aynı hizada değil?"). Önce
                        // dolu sütunlar satırların ekleniş sırasıyla, eksikler en sonda çiziliyordu: Deri'de "Koyu Bej" 4.
                        // sütun, Astar'da en sonda. Artık her kart ürünün renk sırasını izliyor (eksik renk kendi yerinde,
                        // turuncu); ürün listesinde olmayan eski bir mamul rengi varsa sona eklenir. Sabit sütun genişliği
                        // (aşağıda colgroup) kartları alt alta hizalar.
                        const sutunlar2 = [...renkler, ...mamulRenkler2.filter((mr) => !renkler.includes(mr))];
                        const eksikSet2 = new Set(eksikMamulRenkler2);
                        const pozisyonlar2 = pozisyonluMatris
                          ? Array.from(new Set(pozisyonluSatirlar.map((r) => r.aciklama))).sort((a, b) => {
                              const na = parseInt(a, 10) || 999, nb = parseInt(b, 10) || 999;
                              return na - nb;
                            })
                          : [null]; // pozisyonsuz durumda tek, etiketsiz satır
                        // Bu gruptaki TÜM satırların miktarı aynıysa (örn. hepsi 44), her hücrede tekrar
                        // tekrar göstermek yerine TEK bir düzenlenebilir kutu üstteki özet satırında tutulur.
                        const tumMiktarlarBu = new Set(kaynakSatirlar.map((r) => r.miktar));
                        const hepsiAyniMiktarBu = kaynakSatirlar.length > 0 && tumMiktarlarBu.size === 1 && pozisyonlar2.length <= 1;
                        const ortakMiktarBu = hepsiAyniMiktarBu ? kaynakSatirlar[0].miktar : null;
                        const ortakBirimBu = kaynakSatirlar[0] ? kaynakSatirlar[0].birim : "";
                        // Hammadde rengini DEĞİŞTİREBİLMEK için bu hammaddenin renk seçenekleri.
                        // (Bedenli gruplarda zaten vardı; bedensiz grupta renk salt okunur metindi ve
                        // değiştirmek için satırı silip yeniden eklemek gerekiyordu.)
                        const bedensizRenkSecenekleri = hammaddeRenkSecenekleri(g.hammaddeUrunId, tumUrunler);

                        // Bir hücrenin hammadde rengini değiştirir. Aynı satırın tüm kayıtları tek
                        // seferde güncellenir ki kısmi (yarısı eski, yarısı yeni) bir durum oluşmasın.
                        const bedensizRenkDegistir = (satir, yeniRenk) => {
                          if (!yeniRenk || yeniRenk === satir.renk) return;
                          const { id, renkGecmisten: _rg, ...rest } = satir;
                          onReceteGrubuGuncelle(product.id, [satir.id], [{ ...rest, renk: yeniRenk }]);
                        };
                        return (
                          <div key={g.key} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, background: "var(--erp-panel)", minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              {kartSiraOklari(pg, g)}
                              <ColorSwatch
                                src={(() => {
                                  const hammadde = (tumUrunler || []).find((p) => p.id === g.hammaddeUrunId);
                                  if (!hammadde) return null;
                                  const ilkRenk = kaynakSatirlar[0] ? kaynakSatirlar[0].renk : null;
                                  return (hammadde.renkResimleri || {})[ilkRenk] || hammadde.kapakResmi;
                                })()}
                                editable={false}
                                size={22}
                              />
                              <button
                                type="button"
                                onClick={() => onGoToUrun && onGoToUrun(g.satirlar[0].hammaddeUrunId)}
                                title="Bu hammaddenin stok kartını aç"
                                style={{ border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--erp-text)", fontWeight: 700, textDecoration: "underline", textDecorationStyle: "dotted" }}
                              >
                                {g.hammaddeAd}
                              </button>
                              {stokDegistirAraci(g)}
                              <span
                                className="mono"
                                title="Bu hammadde kaç mamul renk ve kaç bedene tanımlı"
                                style={{ fontWeight: 400, color: "var(--erp-text-3)", fontSize: 12 }}
                              >
                                {(() => {
                                  // "131 satır" gibi ham sayı hiçbir şey anlatmıyordu; kullanıcı için
                                  // anlamlı olan KAÇ RENGE ve KAÇ BEDENE tanımlı olduğudur.
                                  // Ürünün TÜM renklerini kapsamıyorsa bu da burada belirtilir —
                                  // eksiklik, tabloyu açıp sütunları saymadan görünmeli.
                                  const renkSayisi = new Set(g.satirlar.map((r) => r.mamulRenk)).size;
                                  const bedenlerKume = new Set(g.satirlar.map((r) => r.mamulBeden));
                                  const bedensiz = bedenlerKume.size === 1 && bedenlerKume.has("Tüm Bedenler");
                                  const toplamRenk = renkler.length;
                                  const eksikRenk = Math.max(0, toplamRenk - renkSayisi);
                                  const temel = bedensiz
                                    ? `${renkSayisi} renk · tüm bedenler`
                                    : `${renkSayisi} renk × ${bedenlerKume.size} beden`;
                                  return eksikRenk > 0 ? `${temel} · ${eksikRenk} renk eksik` : temel;
                                })()}
                              </span>
                              {/* PROSES SEÇİCİ — yalnızca gösterim değil, DEĞİŞTİRİLEBİLİR.
                                  Aynı hammadde birden çok kez eklenmiş olabilir (ör. Deri Nubuk hem yüz hem
                                  astar olarak); her ekleme ayrı gruptur ve hangi prosese ait olduğu kritiktir —
                                  üretim tüketimi bu bilgiye göre hangi aşamada hangi malzemenin düşeceğini
                                  belirler. Proses boşsa malzeme üretimde HİÇ düşülmez.
                                  Önceden yalnızca ATANMIŞ prosesler görünüyordu; atanmamış olanı düzeltmenin
                                  yolu yoktu, oysa asıl düzeltilmesi gereken oydu. */}
                              {(() => {
                                const mevcut = (g.satirlar[0] && g.satirlar[0].proses) || ""; const mevcutIdler = Array.from(new Set(g.satirlar.map((x) => x.prosesId || ""))); const mevcutId = mevcutIdler.length === 1 ? mevcutIdler[0] : ""; // A3-R2: seçim kimlikle
                                const pRenk = mevcut ? prosesRengi(mevcut, pg.sira) : "var(--erp-warn)";
                                return (
                                  <select
                                    value={mevcutId || (mevcut ? "__kimliksiz__" : "")} data-recete-grup-proses={mevcut}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      // Grubun TÜM satırları aynı prosese taşınır — grup zaten tek bir
                                      // eklemeyi temsil ediyor, satırları ayrı proseslere bölmek anlamsız.
                                      // A3-R2 (v1.744.904): seçenek değeri Tanımlar kaydının KİMLİĞİ; satıra kaydın adı + kimliği birlikte yazılır.
                                      // "Belirtilmedi" seçilirse ikisi de boşalır. Kimliksiz eski ad seçeneği (değişmeden) yazmaz.
                                      if (e.target.value === "__kimliksiz__") return;
                                      const k = receteProsesKayitlari(tanimlarProsesler, tanimlarAraProsesler).find((p2) => p2.id === e.target.value);
                                      const guncel = g.satirlar.map(({ id, prosesId: _eskiId, ...rest }) => (k ? { ...rest, proses: k.ad, prosesId: k.id } : { ...rest, proses: "" }));
                                      onReceteGrubuGuncelle(product.id, g.satirlar.map((s) => s.id), guncel);
                                    }}
                                    title={mevcut ? `Bu reçete ${mevcut} prosesinde tüketilir` : "Proses atanmamış — üretimde bu malzeme HİÇ düşülmez"}
                                    className="mono"
                                    style={{
                                      fontSize: 11, fontWeight: 700, color: pRenk, background: alfaEkle(pRenk, "1A"),
                                      padding: "3px 8px", borderRadius: "var(--erp-r-pill)", whiteSpace: "nowrap",
                                      border: mevcut ? `1px solid ${alfaEkle(pRenk, "44")}` : `1px dashed ${pRenk}`,
                                      cursor: "pointer", maxWidth: 190,
                                    }}
                                  >
                                    <option value="">⚠ proses seçin</option>{mevcut && !mevcutId && <option value="__kimliksiz__">{mevcut} (kimliksiz — listeden seçin)</option>}
                                    {(tanimlarProsesler || []).map((p2) => (
                                      <option key={p2.id} value={p2.id}>{p2.ad}</option>
                                    ))}
                                    {(tanimlarAraProsesler || []).length > 0 && (
                                      <optgroup label="Ara prosesler">
                                        {(tanimlarAraProsesler || []).map((p2) => (
                                          <option key={p2.id} value={p2.id}>{p2.ad}</option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </select>
                                );
                              })()}
                              {g.eklemeTarihi && (
                                <span
                                  className="mono"
                                  title={`Bu grup ${new Date(g.eklemeTarihi).toLocaleString("tr-TR")} tarihinde tek bir "Reçeteye Ekle" işlemiyle oluşturuldu`}
                                  style={{ fontSize: 11, color: "var(--erp-text-3)", whiteSpace: "nowrap" }}
                                >
                                  {tarihYaz(g.eklemeTarihi)}
                                </span>
                              )}
                            {/* MİKTAR BAŞLIKTA (v1.571.0 — kullanıcı: "Miktarı sadece hammadde satırına ekle, hem ekran daralır
                                hem toparlanır"): ortak miktar ayrı satır yerine hammadde adının satırında. */}
                            {hepsiAyniMiktarBu && (
                              <span data-baslik-miktar="1" title="Tüm eşleşmelerde aynı miktar" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 400, color: "var(--erp-text-3)" }}>
                                ·
                                <input
                                  type="text" inputMode="decimal"
                                  defaultValue={ortakMiktarBu}
                                  className="mono"
                                  style={{ width: 78, padding: "3px 6px", fontSize: 12, ...RECETE_MIKTAR_STILI }}
                                  title="Hesap yazabilirsiniz: 1/8, 120/14"
                                  onBlur={(e) => {
                                    // Reçetedeki her miktar alanı hesap kabul ediyor; toplu
                                    // düzenlemenin etmemesi tutarsızlık olurdu.
                                    const yeni = ifadeHesapla(e.target.value);
                                    if (!(yeni > 0) || yeni === ortakMiktarBu) { e.target.value = ortakMiktarBu; return; }
                                    e.target.value = yeni;
                                    const guncellenecekler = kaynakSatirlar.map((r) => {
                                      const { id, ...rest } = r;
                                      return { ...rest, miktar: yeni };
                                    });
                                    onReceteGrubuGuncelle(product.id, kaynakSatirlar.map((r) => r.id), guncellenecekler);
                                  }}
                                />
                                <span className="mono" style={RECETE_BIRIM_STILI}>{ortakBirimBu}</span>
                              </span>
                            )}
                              {/* ONAYLI SİLME (kullanıcı, 11 Eylül: "reçetede silme onaylı olsun, tek tıklama ile
                                  siliniyor"). Bu düğme hammaddenin BÜTÜN satırlarını siliyor — tek dokunuşla gitmemeli. */}
                              <span style={{ marginLeft: "auto", display: "flex" }}>
                                <SilOnayButonu
                                  onConfirm={() => onReceteSilToplu(product.id, g.satirlar.map((r) => r.id))}
                                  boyut={13}
                                  baslikNormal={`${g.hammaddeAd} hammaddesine ait tüm satırları (${g.satirlar.length}) sil`}
                                  baslikOnay={`${g.satirlar.length} satır silinecek — emin misiniz? Tekrar dokunun`}
                                />
                              </span>
                            </div>
                            <BedenEslesmeSeridi satirlar={g.satirlar} urunBedenleri={bedenler} hammadde={(tumUrunler || []).find((p) => p.id === g.hammaddeUrunId)} tumUrunler={tumUrunler} varyantlar={product.variants || []}
                              onDegistir={(mb, yeni) => {
                                const { silinecekIdler, yeniSatirlar } = receteBedenDegistir(g.satirlar, mb, yeni, bedenler, product.variants || []);
                                if (silinecekIdler.length || yeniSatirlar.length) onReceteGrubuGuncelle(product.id, silinecekIdler, yeniSatirlar);
                              }} />
                            {/* STANDART HAMMADDE SADE (v1.597.0 — kullanıcı: "Standart hammadde için renk dağılımına gerek yok,
                                renksiz ve bedensiz olduğu için boşa yer kaplamasın"): bütün satırlar yer tutucu renk/boy taşıyor ve her
                                mamul renk kapsanmışsa pozisyon/renk tablosu çizilmez; miktar başlıkta (`hepsiAyniMiktarBu`), silme başlıkta. */}
                            {/* SONRADAN RENK EKLENDİ (v1.691, kullanıcı: "hammaddeye sonradan renk ilave oldu ama reçetede göstermiyor,
                                kontrol koymamız gerekli"). Hammadde reçeteye RENKSİZken eklenmişse satırları yer tutucu renk ("Standart")
                                taşır; hammadde kartına sonra renk açılınca reçete bunu kendiliğinden bilemez ve "renksiz malzeme" demeye
                                devam eder. Burada yakalanır: satırların HİÇBİRİ gerçek renk taşımıyor ama hammaddenin kartında gerçek
                                renk var → uyarı + her model rengi için hammadde rengi seçimi. Aynı adlı renkler tek düğmeyle eşlenir.
                                Satırın miktarı/bedeni/pozisyonu aynen kalır, yalnız `renk` yazılır. */}
                            {(() => {
                              const hm = (tumUrunler || []).find((u) => u.id === g.hammaddeUrunId);
                              const hmRenkler = Array.from(new Set(((hm && hm.variants) || []).map((v) => olcuGoster(v.renk)).filter(Boolean)));
                              if (!hmRenkler.length || kaynakSatirlar.some((r) => olcuGoster(r.renk))) return null;
                              const mamulRenkleri = Array.from(new Set(kaynakSatirlar.map((r) => r.mamulRenk).filter(Boolean)));
                              const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
                              const ata = (eslesme) => {
                                const hedef = kaynakSatirlar.filter((r) => eslesme[r.mamulRenk]);
                                if (!hedef.length) return;
                                onReceteGrubuGuncelle(product.id, hedef.map((r) => r.id), hedef.map((r) => { const { id, ...rest } = r; return { ...rest, renk: eslesme[r.mamulRenk] }; }));
                              };
                              const adEslesme = {};
                              mamulRenkleri.forEach((mr) => { const u = hmRenkler.find((h) => nrm(h) === nrm(mr)); if (u) adEslesme[mr] = u; });
                              return (
                                <div data-recete-renk-eklendi={g.hammaddeAd} style={{ margin: "4px 0", padding: "6px 8px", borderRadius: "var(--erp-r-md)", background: "var(--erp-warn-bg, #FFF4E5)", border: "1px solid var(--erp-warn, #E1611F)", fontSize: 12 }}>
                                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                                    ⚠ {g.hammaddeAd} kartına sonradan renk eklendi ({hmRenkler.join(", ")}) — reçetede hâlâ renksiz. Her model rengi için hammadde rengini seçin:
                                  </div>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                                    {mamulRenkleri.map((mr) => (
                                      <span key={mr} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                                        <span>{mr} →</span>
                                        <SuzulenSelect data-recete-renk-ata={mr} value="" secenekler={hmRenkler} bosEtiket="Seçin…"
                                          onChange={(e) => e.target.value && ata({ [mr]: e.target.value })}
                                          style={{ fontSize: 12, padding: "2px 4px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }} />
                                      </span>
                                    ))}
                                    {Object.keys(adEslesme).length > 0 && (
                                      <button type="button" className="btn-primary" data-recete-renk-ad-esle={g.hammaddeAd} style={{ fontSize: 12, padding: "3px 10px" }}
                                        onClick={() => ata(adEslesme)}>Aynı adlıları eşle ({Object.keys(adEslesme).length})</button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            {(() => {
                              const standartKart = pozisyonluSatirlar.length === 0 && hepsiAyniMiktarBu
                                && kaynakSatirlar.every((r) => !olcuGoster(r.renk) && !olcuGoster(r.beden))
                                && eksikMamulRenkler2.length === 0;
                              if (standartKart) {
                                return (
                                  <div data-recete-standart-kart={g.hammaddeAd} style={{ fontSize: 11, color: "var(--erp-text-3)", padding: "2px 4px" }}>
                                    Renksiz · bedensiz malzeme — bütün renklerde aynı ({mamulRenkler2.length} renk)
                                  </div>
                                );
                              }
                              return null;
                            })()}
                            {/* YATAY KAYDIRMA ◀ ▶ (v1.636.0 — kullanıcı: "en sağdaki renk eşleşmelerini eşleyemiyorum"). */}
                            <YatayKaydirma veri="recete-matris" style={{ display: (pozisyonluSatirlar.length === 0 && hepsiAyniMiktarBu
                                && kaynakSatirlar.every((r) => !olcuGoster(r.renk) && !olcuGoster(r.beden)) && eksikMamulRenkler2.length === 0) ? "none" : undefined }}>
                              <table style={{ width: recetePozGenisligi(g.satirlar) + sutunlar2.reduce((t, mr) => t + receteRenkGenisligi(mr, eksikSet2.has(mr)), 0), tableLayout: "fixed", borderCollapse: "collapse" }}>
                                <colgroup>
                                  <col style={{ width: recetePozGenisligi(g.satirlar) }} />
                                  {sutunlar2.map((mr) => <col key={mr} style={{ width: receteRenkGenisligi(mr, eksikSet2.has(mr)) }} />)}
                                </colgroup>
                                <thead>
                                  <tr>
                                    <th style={{ fontSize: 13, textAlign: "left", padding: "4px 8px" }}>Pozisyon</th>
                                    {sutunlar2.map((mr) => !eksikSet2.has(mr) ? (
                                      <th key={mr} data-recete-renk-baslik={mr} style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }} title={mr}>{mr}</th>
                                    ) : (
                                      <th
                                        key={`eksik-${mr}`}
                                        title="Bu model rengi için eşleşme yapılmamış — üretimde bu renkten hammadde düşülmez"
                                        style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap", color: "var(--erp-warn)" }}
                                      >
                                        {mr}
                                        <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", background: "#B85C2E18", padding: "1px 5px", borderRadius: "var(--erp-r-pill)", marginLeft: 4 }}>
                                          eksik
                                        </span>
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {pozisyonlar2.map((poz) => {
                                    const satirlarBu = mamulRenkler2
                                      .map((mr) => kaynakSatirlar.find((x) => x.mamulRenk === mr && (poz === null || x.aciklama === poz)))
                                      .filter(Boolean);
                                    const satirIdleri = satirlarBu.map((x) => x.id);
                                    // Bu POZİSYON satırının kendi içinde (farklı mamul renkler arasında)
                                    // miktar sabitse (örn. "1. Renk" hep 22, "2. Renk" hep 33), o satır için
                                    // her hücrede tekrar tekrar göstermek yerine satır başında TEK kutu yeterli.
                                    const satirMiktarlari = new Set(satirlarBu.map((r) => r.miktar));
                                    const satirSabit = satirlarBu.length > 0 && satirMiktarlari.size === 1;
                                    const satirOrtakMiktar = satirSabit ? satirlarBu[0].miktar : null;
                                    const satirOrtakBirim = satirlarBu[0] ? satirlarBu[0].birim : "";
                                    return (
                                    <tr key={poz ?? "__tekli__"}>
                                      <td style={{ padding: "4px 8px" }}>
                                        <ReceteAciklamasi deger={poz} pozisyonSecenekleri={pozisyonEtiketleri(g)} onPozisyonDegistir={(yeni) => pozisyonDegistir(g, poz, yeni)} onKaydet={(yeni) => { const h = g.satirlar.filter((x) => (x.aciklama || "") === (poz || "")); onReceteGrubuGuncelle(product.id, h.map((x) => x.id), h.map(({ id, ...rest }) => ({ ...rest, aciklama: yeni }))); }} />
                                        {/* POZİSYON NOTU (v1.744.14): "1. Renk" etiketinin yanında serbest açıklama; o pozisyonun BÜTÜN satırlarına
                                            (her mamul rengi) yazılır. Etiket ve renk çözümü değişmez. */}
                                        {/^\d+\. Renk$/.test(String(poz || "")) && (() => {
                                          const h = g.satirlar.filter((x) => (x.aciklama || "") === poz);
                                          const notlar = [...new Set(h.map((x) => x.receteNotu || ""))];
                                          return (
                                            <span style={{ display: "inline-flex", marginLeft: 4, verticalAlign: "middle" }}>
                                              <ReceteAciklamasi serbest veri="recete-not" deger={notlar.length === 1 ? notlar[0] : notlar.filter(Boolean).join(" / ")}
                                                stil={{ fontWeight: 600, color: "var(--erp-text-2)", background: "#fff" }}
                                                onKaydet={(yeni) => onReceteGrubuGuncelle(product.id, h.map((x) => x.id), h.map(({ id, ...rest }) => ({ ...rest, receteNotu: yeni || undefined })))} />
                                            </span>
                                          );
                                        })()}
                                        {satirIdleri.length > 0 && (
                                          <span style={{ display: "inline-flex", marginLeft: poz != null ? 4 : 0, verticalAlign: "middle" }}>
                                            <SilOnayButonu
                                              onConfirm={() => onReceteSilToplu(product.id, satirIdleri)}
                                              boyut={13}
                                              baslikNormal="Bu satırdaki tüm eşleşmeleri sil"
                                              baslikOnay={`${satirIdleri.length} eşleşme silinecek — emin misiniz? Tekrar dokunun`}
                                            />
                                          </span>
                                        )}
                                        {/* ÇİFT MİKTAR KUTUSU (kullanıcı, 21 Eylül: "reçetede 2 tane adet girilen satır
                                            var, alttakini kaldırabiliriz başka yerde kullanılmıyorsa"). Tek pozisyon
                                            varken bu kutu üstteki "tüm eşleşmelerde aynı miktar" kutusuyla AYNI işi
                                            yapıyordu. Yalnız birden çok pozisyon varsa gösteriliyor — o zaman her
                                            pozisyonun kendi miktarı olabilir. */}
                                        {satirSabit && pozisyonlar2.length > 1 && (
                                          <div style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 3 }}>
                                            <input
                                              type="number" step="any" min="0"
                                              defaultValue={satirOrtakMiktar}
                                              onBlur={(e) => {
                                                const yeni = parseFloat(e.target.value);
                                                if (!(yeni > 0) || yeni === satirOrtakMiktar) return;
                                                const guncellenecekler = satirlarBu.map((r) => {
                                                  const { id, ...rest } = r;
                                                  return { ...rest, miktar: yeni };
                                                });
                                                onReceteGrubuGuncelle(product.id, satirlarBu.map((r) => r.id), guncellenecekler);
                                              }}
                                              className="mono"
                                              style={{ width: 78, padding: "3px 6px", fontSize: 12, ...RECETE_MIKTAR_STILI }}
                                            />
                                            <span className="mono" style={RECETE_BIRIM_STILI}>{satirOrtakBirim}</span>
                                          </div>
                                        )}
                                      </td>
                                      {/* Eksik mamul renkleri için doldurulabilir hücre. Hammadde rengi
                                          seçildiğinde bu POZİSYON satırının kaydı o renge kopyalanır;
                                          miktar ve açıklama mevcut bir sütundan alınır. */}
                                      {/* Hücreler ürünün renk sırasıyla (v1.645.5): eksik renk kendi sütununda doldurulabilir. */}
                                      {sutunlar2.map((mr) => {
                                        if (eksikSet2.has(mr)) return (
                                        <td key={`eksik-${mr}`} style={{ padding: "6px 8px", textAlign: "center" }}>
                                          {satirlarBu.length > 0 ? (
                                            <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                              value=""
                                              onChange={(e) => {
                                                const yeniRenk = e.target.value;
                                                if (!yeniRenk) return;
                                                const { id, renkGecmisten: _rg, ...rest } = satirlarBu[0];
                                                onReceteGrubuGuncelle(product.id, [], [{ ...rest, mamulRenk: mr, renk: yeniRenk }]);
                                              }}
                                              className="mono"
                                              title={`"${mr}" için hammadde rengi seçin — eşleşme oluşturulur`}
                                              style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)", border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "var(--erp-orange-bg)" }}
                                            >
                                              <option value="">eşleştir…</option>
                                              {bedensizRenkSecenekleri.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
                                            </ReceteRenkSecimi>
                                          ) : (
                                            <span style={{ fontSize: 13, color: "var(--erp-border)" }}>—</span>
                                          )}
                                        </td>);
                                        const r = kaynakSatirlar.find((x) => x.mamulRenk === mr && (poz === null || x.aciklama === poz));
                                        return (
                                          <td key={mr} style={{ padding: "4px 8px", textAlign: "center" }}>
                                            {r ? (
                                              satirSabit ? (
                                                // Miktar bu satırda zaten sabit ve satır başında tek kutuda
                                                // düzenleniyor. O yüzden hücrede DEĞİŞKEN olan şey renktir —
                                                // salt okunur metin yerine açılır liste. Eskiden rengi
                                                // değiştirmek için satırı silip yeniden eklemek gerekiyordu.
                                                // Satırın rengi seçeneklerde YOKSA (ör. şablondan gelen mamul rengi hammaddede açılmamış)
                                                // tarayıcı sessizce İLK seçeneği gösteriyordu; kayıtlı renk "(stokta yok)" ile görünür (v1.559.0).
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                                  <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                                    value={r.renk} renkId={r.renkId} kullanilmaz={!!r.kullanilmaz} data-renk-gecmis={r.renkGecmisten ? "1" : undefined}
                                                    onChange={(e) => bedensizRenkDegistir(r, e.target.value)}
                                                    className="mono"
                                                    title={r.renkGecmisten ? GECMIS_RENK_IPUCU : poz != null ? aciklamaGoster(poz, mr) : "Hammadde rengini değiştir"}
                                                    style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "#fff", ...(r.renkGecmisten ? GECMIS_RENK_STILI : {}) }}
                                                  >
                                                    {!bedensizRenkSecenekleri.includes(r.renk) && <option value={r.renk}>{bedensizRenkSecenekleri.length ? `${r.renk} (stokta yok)` : r.renk}</option>}
                                                    {bedensizRenkSecenekleri.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
                                                  </ReceteRenkSecimi>{renkOnayDugmesi([r])}
                                                </span>
                                              ) : (
                                              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                                                <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                                  value={r.renk} renkId={r.renkId} kullanilmaz={!!r.kullanilmaz} data-renk-gecmis={r.renkGecmisten ? "1" : undefined}
                                                  onChange={(e) => bedensizRenkDegistir(r, e.target.value)}
                                                  className="mono"
                                                  title={r.renkGecmisten ? GECMIS_RENK_IPUCU : poz != null ? aciklamaGoster(poz, mr) : "Hammadde rengini değiştir"}
                                                  style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "#fff", ...(r.renkGecmisten ? GECMIS_RENK_STILI : {}) }}
                                                >
                                                  {!bedensizRenkSecenekleri.includes(r.renk) && <option value={r.renk}>{bedensizRenkSecenekleri.length ? `${r.renk} (stokta yok)` : r.renk}</option>}
                                                  {bedensizRenkSecenekleri.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
                                                </ReceteRenkSecimi>{renkOnayDugmesi([r])}
                                                <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
                                                  {!r.kullanilmaz && <MiktarGirisi
                                                    deger={r.miktar}
                                                    genislik={50}
                                                    onKaydet={(yeni) => {
                                                      const { id, ...rest } = r;
                                                      onReceteGrubuGuncelle(product.id, [r.id], [{ ...rest, miktar: yeni }]);
                                                    }}
                                                  />}
                                                </div>
                                              </div>
                                              )
                                            ) : (
                                              <span style={{ fontSize: 13, color: "var(--erp-border)" }}>—</span>
                                            )}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </YatayKaydirma>
                            {pozisyonluMatris && tekliSatirlar.length > 0 && (
                              // TEKLİ RENKLER — pozisyonlu matrisin altındaki, pozisyon kavramı olmayan
                              // mamul renkleri; matrise karışmazlar. Düzen artık Astar/Fermuar
                              // bloklarıyla AYNI: sütun başlıkları mamul renkleri, sol hücre miktar,
                              // hücreler hammadde rengi. Eskiden yan yana akan kutucuklardı ve aynı
                              // ekranda üç farklı düzen görünüyordu.
                              //
                              // DİKKAT: burası `{kosul && (` içindeki bir JS İFADE konumudur — JSX
                              // yorumu ({/* ... */}) burada GEÇERSİZDİR, çünkü boş bir nesne değişmezi
                              // olarak ayrıştırılır ve ardından gelen JSX'i bozar. Bu konumda yalnızca
                              // // ya da /* */ biçimindeki JS yorumları kullanılabilir.
                              <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px dashed var(--erp-line)" }}>
                                {(() => {
                                  const tekliMiktarlar = new Set(tekliSatirlar.map((r) => r.miktar));
                                  const tekliMiktarSabit = tekliMiktarlar.size === 1;
                                  const tekliOrtakMiktar = tekliMiktarSabit ? tekliSatirlar[0].miktar : null;
                                  const tekliOrtakBirim = tekliSatirlar[0] ? tekliSatirlar[0].birim : "";
                                  return (
                                    <div style={{ overflowX: "auto", maxWidth: "100%" }}>
                                      <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                                        Tekli renkler
                                        {tekliMiktarSabit && <span style={{ fontWeight: 700, color: "var(--erp-text)" }}>— hepsinde aynı miktar</span>}
                                        <SilOnayButonu
                                          onConfirm={() => onReceteSilToplu(product.id, tekliSatirlar.map((r) => r.id))}
                                          boyut={13}
                                          baslikNormal="Tekli renklerin tümünü sil"
                                          baslikOnay={`${tekliSatirlar.length} satır silinecek — emin misiniz? Tekrar dokunun`}
                                        />
                                      </div>
                                      <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                                        <thead>
                                          <tr>
                                            <th style={{ fontSize: 13, textAlign: "left", padding: "4px 8px", whiteSpace: "nowrap" }}>Mamül Rengi</th>
                                            {tekliSatirlar.map((r) => (
                                              <th key={r.id} style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }}>{r.mamulRenk}</th>
                                            ))}
                                          </tr>
                                        </thead>
                                        <tbody>
                                          <tr style={{ borderTop: "2px solid var(--erp-text)" }}>
                                            <td style={{ padding: "6px 8px", fontSize: 13, fontWeight: 700, color: "var(--erp-text)", whiteSpace: "nowrap" }}>
                                              Hammadde Rengi
                                              {tekliMiktarSabit && (
                                                <div style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 3 }}>
                                                  {/* step="0.01" bu alanda 0,0125 gibi bir miktarı
                                                      geçersiz sayıyordu. MiktarGirisi hem o sınırı hem
                                                      dar genişliği kaldırıyor, üstelik hesap kabul ediyor. */}
                                                  <MiktarGirisi
                                                    deger={tekliOrtakMiktar}
                                                    onKaydet={(yeni) => {
                                                      const guncellenecekler = tekliSatirlar.map((r) => {
                                                        const { id, ...rest } = r;
                                                        return { ...rest, miktar: yeni };
                                                      });
                                                      onReceteGrubuGuncelle(product.id, tekliSatirlar.map((r) => r.id), guncellenecekler);
                                                    }}
                                                  />
                                                  <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)", fontWeight: 400 }}>{tekliOrtakBirim}</span>
                                                </div>
                                              )}
                                            </td>
                                            {tekliSatirlar.map((r) => (
                                              <td key={r.id} style={{ padding: "6px 8px", textAlign: "center" }}>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                                  <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                                    value={r.renk} renkId={r.renkId} kullanilmaz={!!r.kullanilmaz} data-renk-gecmis={r.renkGecmisten ? "1" : undefined}
                                                    onChange={(e) => bedensizRenkDegistir(r, e.target.value)}
                                                    className="mono"
                                                    title={r.renkGecmisten ? GECMIS_RENK_IPUCU : "Hammadde rengini değiştir"}
                                                    style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "#fff", ...(r.renkGecmisten ? GECMIS_RENK_STILI : {}) }}
                                                  >
                                                    {!bedensizRenkSecenekleri.includes(r.renk) && <option value={r.renk}>{bedensizRenkSecenekleri.length ? `${r.renk} (stokta yok)` : r.renk}</option>}
                                                    {bedensizRenkSecenekleri.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
                                                  </ReceteRenkSecimi>{renkOnayDugmesi([r])}
                                                  {!tekliMiktarSabit && !r.kullanilmaz && (
                                                    <MiktarGirisi
                                                    deger={r.miktar}
                                                    genislik={46}
                                                    onKaydet={(yeni) => {
                                                      const { id, ...rest } = r;
                                                      onReceteGrubuGuncelle(product.id, [r.id], [{ ...rest, miktar: yeni }]);
                                                    }}
                                                  />
                                                  )}
                                                </span>
                                              </td>
                                            ))}
                                          </tr>
                                        </tbody>
                                      </table>
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                            {g.satirlar[0] && g.satirlar[0].proses && (
                              // Proses adı artık grup başlığında renkli rozet olarak duruyor; buradaki
                              // tekrar kaldırıldı, yerine yalnızca renkli ince bir alt çizgi kaldı.
                              // (Burası `&& (` içindeki JS ifade konumu — JSX yorumu burada geçersizdir.)
                              <div style={{ marginTop: 6, height: 2, borderRadius: "var(--erp-r-sm)", background: alfaEkle(prosesRengi(g.satirlar[0].proses, pg.sira), "44") }} />
                            )}
                          </div>
                        );
                      }

                      // Aynı (mamul renk + pozisyon/açıklama + hammadde rengi + proses) paylaşan, sadece
                      // BEDEN'i farklı olan satırlar — yani bir eşleştirmenin tüm bedenlere uygulanmış hali —
                      // tek bir kompakt matris satırında toplanır (görüntüde; veride hâlâ ayrı ayrı tutulur).
                      const matrisSatirlari = [];
                      const matrisIndex = {};
                      g.satirlar.forEach((r) => {
                        // Miktar da anahtara dahil: aynı mamul renk/hammadde rengi için FARKLI miktar
                        // girilmişse bunlar ayrı eklemelerdir ve tek satırda birleştirilemez —
                        // birleştirildiğinde miktarlardan biri ekranda kayboluyordu.
                        const mKey = `${r.mamulRenk}__${r.aciklama || ""}__${r.renk}__${r.proses || ""}__${r.miktar}`;
                        if (!(mKey in matrisIndex)) {
                          matrisIndex[mKey] = matrisSatirlari.length;
                          matrisSatirlari.push({
                            key: mKey, mamulRenk: r.mamulRenk, aciklama: r.aciklama, renk: r.renk,
                            proses: r.proses, birim: hammaddeBirimi(r.hammaddeUrunId, hammaddeUrunler, r.birim), satirlar: [],
                          });
                        }
                        matrisSatirlari[matrisIndex[mKey]].satirlar.push(r);
                      });

                      // Bu grupta HİÇ satırı olmayan mamul renkleri. Matriste sütun olarak
                      // gösterilmezlerse eksik olduğu anlaşılmaz ve sonradan doldurulamaz.
                      const kapsananMamulRenkler = new Set(matrisSatirlari.map((ms) => ms.mamulRenk));
                      const eksikMamulRenkler = renkler.filter((mr) => !kapsananMamulRenkler.has(mr));

                      // Birden fazla mamul renk, birden fazla bedene sahipse: satırlar = mamul renk,
                      // sütunlar = beden olan kompakt bir matris kullanılır — her mamul renk için ayrı
                      // ayrı kart kart beden dökümü göstermek yerine, tek tabloda yan yana.
                      const tumBedenlerSet = new Set();
                      matrisSatirlari.forEach((ms) => ms.satirlar.forEach((r) => tumBedenlerSet.add(r.mamulBeden)));
                      // Tek mamul renginde tanımlı ama ürünün başka renkleri de var → yine matris (eksik renk sütunu, v1.562.0).
                      const bedenMatrisiUygun = (matrisSatirlari.length > 1 || eksikMamulRenkler.length > 0) && tumBedenlerSet.size > 1 && !tumBedenlerSet.has("Tüm Bedenler");

                      if (bedenMatrisiUygun) {
                        const tumBedenler = Array.from(tumBedenlerSet).sort();
                        // Her satırın kendi bedenleri arasında miktar SABİT mi (ve tüm bedenleri kapsıyor
                        // mu) kontrol edilir. Bu durumda o kadar çok tekrar eden kutu göstermenin anlamı
                        // yok — TEK bir miktar kutusu yeterli, değiştirildiğinde o satırın TÜM bedenlerine
                        // birden uygulanır. Miktar bedenler arasında farklıysa (örn. büyük numarada daha
                        // fazla malzeme), o satır için normal beden bazlı döküm korunur.
                        const satirSabitMi = (ms) => {
                          if (ms.satirlar.length !== tumBedenler.length) return false;
                          const miktarlar = new Set(ms.satirlar.map((r) => r.miktar));
                          return miktarlar.size <= 1;
                        };
                        const hepsiSabit = matrisSatirlari.every(satirSabitMi);
                        // Ortak miktar (v1.571.0): bütün renk ve bedenlerde tek miktar varsa BAŞLIK satırında düzenlenir.
                        const baslikMiktarlar = new Set(matrisSatirlari.flatMap((ms) => ms.satirlar.map((r) => r.miktar)));
                        const baslikOrtakMiktar = hepsiSabit && matrisSatirlari.length > 0 && baslikMiktarlar.size === 1 ? matrisSatirlari[0].satirlar[0].miktar : null;
                        const baslikOrtakBirim = matrisSatirlari[0] ? matrisSatirlari[0].birim : "";
                        // Açıklama (v1.571.0 — kullanıcı: "bedenli hammaddede açıklama görünmüyor"): grubun TEK ortak
                        // açıklaması sol hücrede düzenlenir / eklenir; renk renk farklıysa (pozisyon) sütun başlıklarında.
                        const grupAciklamalari = Array.from(new Set(g.satirlar.map((r) => r.aciklama || "")));
                        // Hücrelerdeki hammadde rengini SADECE silip yeniden eklemek yerine, doğrudan
                        // değiştirebilmek için bu hammaddenin (tüm gruptaki hammadde AYNI) kendi renk
                        // seçeneklerini burada bir kez hesaplıyoruz.
                        const bedenHammaddeRenkSecenekleri = hammaddeRenkSecenekleri(g.hammaddeUrunId, tumUrunler);
                        return (
                          <div key={g.key} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, background: "var(--erp-panel)", minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              {kartSiraOklari(pg, g)}
                              <ColorSwatch
                                src={(() => {
                                  const hammadde = (tumUrunler || []).find((p) => p.id === g.hammaddeUrunId);
                                  if (!hammadde) return null;
                                  const ilkRenk = matrisSatirlari[0] ? matrisSatirlari[0].renk : null;
                                  return (hammadde.renkResimleri || {})[ilkRenk] || hammadde.kapakResmi;
                                })()}
                                editable={false}
                                size={22}
                              />
                              <button
                                type="button"
                                onClick={() => onGoToUrun && onGoToUrun(g.satirlar[0].hammaddeUrunId)}
                                title="Bu hammaddenin stok kartını aç"
                                style={{ border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--erp-text)", fontWeight: 700, textDecoration: "underline", textDecorationStyle: "dotted" }}
                              >
                                {g.hammaddeAd}
                              </button>
                              {stokDegistirAraci(g)}
                              <span
                                className="mono"
                                title="Bu hammadde kaç mamul renk ve kaç bedene tanımlı"
                                style={{ fontWeight: 400, color: "var(--erp-text-3)", fontSize: 12 }}
                              >
                                {(() => {
                                  // "131 satır" gibi ham sayı hiçbir şey anlatmıyordu; kullanıcı için
                                  // anlamlı olan KAÇ RENGE ve KAÇ BEDENE tanımlı olduğudur.
                                  // Ürünün TÜM renklerini kapsamıyorsa bu da burada belirtilir —
                                  // eksiklik, tabloyu açıp sütunları saymadan görünmeli.
                                  const renkSayisi = new Set(g.satirlar.map((r) => r.mamulRenk)).size;
                                  const bedenlerKume = new Set(g.satirlar.map((r) => r.mamulBeden));
                                  const bedensiz = bedenlerKume.size === 1 && bedenlerKume.has("Tüm Bedenler");
                                  const toplamRenk = renkler.length;
                                  const eksikRenk = Math.max(0, toplamRenk - renkSayisi);
                                  const temel = bedensiz
                                    ? `${renkSayisi} renk · tüm bedenler`
                                    : `${renkSayisi} renk × ${bedenlerKume.size} beden`;
                                  return eksikRenk > 0 ? `${temel} · ${eksikRenk} renk eksik` : temel;
                                })()}
                              </span>
                              {/* PROSES SEÇİCİ — yalnızca gösterim değil, DEĞİŞTİRİLEBİLİR.
                                  Aynı hammadde birden çok kez eklenmiş olabilir (ör. Deri Nubuk hem yüz hem
                                  astar olarak); her ekleme ayrı gruptur ve hangi prosese ait olduğu kritiktir —
                                  üretim tüketimi bu bilgiye göre hangi aşamada hangi malzemenin düşeceğini
                                  belirler. Proses boşsa malzeme üretimde HİÇ düşülmez.
                                  Önceden yalnızca ATANMIŞ prosesler görünüyordu; atanmamış olanı düzeltmenin
                                  yolu yoktu, oysa asıl düzeltilmesi gereken oydu. */}
                              {(() => {
                                const mevcut = (g.satirlar[0] && g.satirlar[0].proses) || ""; const mevcutIdler = Array.from(new Set(g.satirlar.map((x) => x.prosesId || ""))); const mevcutId = mevcutIdler.length === 1 ? mevcutIdler[0] : ""; // A3-R2: seçim kimlikle
                                const pRenk = mevcut ? prosesRengi(mevcut, pg.sira) : "var(--erp-warn)";
                                return (
                                  <select
                                    value={mevcutId || (mevcut ? "__kimliksiz__" : "")} data-recete-grup-proses={mevcut}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      // Grubun TÜM satırları aynı prosese taşınır — grup zaten tek bir
                                      // eklemeyi temsil ediyor, satırları ayrı proseslere bölmek anlamsız.
                                      // A3-R2 (v1.744.904): seçenek değeri Tanımlar kaydının KİMLİĞİ; satıra kaydın adı + kimliği birlikte yazılır.
                                      // "Belirtilmedi" seçilirse ikisi de boşalır. Kimliksiz eski ad seçeneği (değişmeden) yazmaz.
                                      if (e.target.value === "__kimliksiz__") return;
                                      const k = receteProsesKayitlari(tanimlarProsesler, tanimlarAraProsesler).find((p2) => p2.id === e.target.value);
                                      const guncel = g.satirlar.map(({ id, prosesId: _eskiId, ...rest }) => (k ? { ...rest, proses: k.ad, prosesId: k.id } : { ...rest, proses: "" }));
                                      onReceteGrubuGuncelle(product.id, g.satirlar.map((s) => s.id), guncel);
                                    }}
                                    title={mevcut ? `Bu reçete ${mevcut} prosesinde tüketilir` : "Proses atanmamış — üretimde bu malzeme HİÇ düşülmez"}
                                    className="mono"
                                    style={{
                                      fontSize: 11, fontWeight: 700, color: pRenk, background: alfaEkle(pRenk, "1A"),
                                      padding: "3px 8px", borderRadius: "var(--erp-r-pill)", whiteSpace: "nowrap",
                                      border: mevcut ? `1px solid ${alfaEkle(pRenk, "44")}` : `1px dashed ${pRenk}`,
                                      cursor: "pointer", maxWidth: 190,
                                    }}
                                  >
                                    <option value="">⚠ proses seçin</option>{mevcut && !mevcutId && <option value="__kimliksiz__">{mevcut} (kimliksiz — listeden seçin)</option>}
                                    {(tanimlarProsesler || []).map((p2) => (
                                      <option key={p2.id} value={p2.id}>{p2.ad}</option>
                                    ))}
                                    {(tanimlarAraProsesler || []).length > 0 && (
                                      <optgroup label="Ara prosesler">
                                        {(tanimlarAraProsesler || []).map((p2) => (
                                          <option key={p2.id} value={p2.id}>{p2.ad}</option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </select>
                                );
                              })()}
                              {g.eklemeTarihi && (
                                <span
                                  className="mono"
                                  title={`Bu grup ${new Date(g.eklemeTarihi).toLocaleString("tr-TR")} tarihinde tek bir "Reçeteye Ekle" işlemiyle oluşturuldu`}
                                  style={{ fontSize: 11, color: "var(--erp-text-3)", whiteSpace: "nowrap" }}
                                >
                                  {tarihYaz(g.eklemeTarihi)}
                                </span>
                              )}
                              {baslikOrtakMiktar != null && (
                                // MİKTAR BAŞLIKTA (v1.571.0): "N beden — hepsinde aynı miktar" satırı kaldırıldı; tek kutu burada.
                                <span data-baslik-miktar="1" title="Bütün renk ve bedenlerde aynı miktar" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 400, color: "var(--erp-text-3)" }}>
                                  ·
                                  <input
                                    type="text" inputMode="decimal"
                                    defaultValue={baslikOrtakMiktar}
                                    key={`bm-${baslikOrtakMiktar}`}
                                    title="Hesap yazabilirsiniz: 1/8, 120/14"
                                    onBlur={(e) => {
                                      const yeni = ifadeHesapla(e.target.value);
                                      if (!(yeni > 0) || yeni === baslikOrtakMiktar) { e.target.value = baslikOrtakMiktar; return; }
                                      // TÜM mamul renklerin TÜM bedenlerine yeni miktar tek seferde uygulanır.
                                      const tumSatirlar = matrisSatirlari.flatMap((ms) => ms.satirlar);
                                      onReceteGrubuGuncelle(product.id, tumSatirlar.map((r) => r.id), tumSatirlar.map(({ id, ...rest }) => ({ ...rest, miktar: yeni })));
                                    }}
                                    className="mono"
                                    style={{ width: 70, padding: "3px 6px", fontSize: 12, ...RECETE_MIKTAR_STILI }}
                                  />
                                  <span className="mono" style={RECETE_BIRIM_STILI}>{baslikOrtakBirim}</span>
                                </span>
                              )}
                              {/* ONAYLI SİLME (kullanıcı, 11 Eylül: "reçetede silme onaylı olsun, tek tıklama ile
                                  siliniyor"). Bu düğme hammaddenin BÜTÜN satırlarını siliyor — tek dokunuşla gitmemeli. */}
                              <span style={{ marginLeft: "auto", display: "flex" }}>
                                <SilOnayButonu
                                  onConfirm={() => onReceteSilToplu(product.id, g.satirlar.map((r) => r.id))}
                                  boyut={13}
                                  baslikNormal={`${g.hammaddeAd} hammaddesine ait tüm satırları (${g.satirlar.length}) sil`}
                                  baslikOnay={`${g.satirlar.length} satır silinecek — emin misiniz? Tekrar dokunun`}
                                />
                              </span>
                            </div>
                            <BedenEslesmeSeridi satirlar={g.satirlar} urunBedenleri={bedenler} hammadde={(tumUrunler || []).find((p) => p.id === g.hammaddeUrunId)} tumUrunler={tumUrunler} varyantlar={product.variants || []}
                              onDegistir={(mb, yeni) => {
                                const { silinecekIdler, yeniSatirlar } = receteBedenDegistir(g.satirlar, mb, yeni, bedenler, product.variants || []);
                                if (silinecekIdler.length || yeniSatirlar.length) onReceteGrubuGuncelle(product.id, silinecekIdler, yeniSatirlar);
                              }} />
                            {hepsiSabit ? (() => {
                              // Sadece bedenler arasında değil, TÜM mamul renkler arasında da miktar
                              // aynıysa (örn. hepsi "1"), bu tek değer hammadde BAŞLIK satırında düzenlenir (v1.571.0).
                              const tumMiktarlar = new Set(matrisSatirlari.map((ms) => ms.satirlar[0].miktar));
                              const hepsininMiktariAyni = tumMiktarlar.size === 1;
                              return (
                              // Ters (transpoze) tablo: 1. satır mamul renkleri sütun başlığı gibi
                              // yan yana dizer, 2. satır her birinin altına SADECE hammadde rengini
                              // gösterir — miktar zaten üstteki özet satırında (hepsi ortak olduğu için)
                              // TEK bir düzenlenebilir kutuda tutulduğundan, her hücrede tekrarlanmaz.
                              <div style={{ overflowX: "auto", maxWidth: "100%" }}>
                                {/* EKSİK MAMUL RENKLERİ — bu hammaddenin reçetesi bazı model renkleri için
                                    hiç kurulmamış olabilir. Eskiden matris yalnızca VAR OLAN satırlardan
                                    sütun üretiyordu: eksik renkler ekranda hiç görünmüyor, dolayısıyla
                                    sonradan doldurulamıyordu. Kullanıcı eksiği ancak üretimde hammadde
                                    düşmediğinde fark ediyordu.
                                    Artık eksik renkler de sütun olarak çizilir ve doğrudan eşleştirilebilir. */}
                                <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                                  <thead>
                                    <tr>
                                      <th style={{ fontSize: 13, textAlign: "left", padding: "4px 8px", whiteSpace: "nowrap" }}>Mamül Rengi</th>
                                      {matrisSatirlari.map((ms) => (
                                        <th key={ms.key} style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }}>
                                          {ms.mamulRenk}
                                          {ms.aciklama && grupAciklamalari.length > 1 && <ReceteAciklamasi deger={ms.aciklama} pozisyonSecenekleri={pozisyonEtiketleri(g)} onPozisyonDegistir={(yeni) => pozisyonDegistir(g, ms.aciklama, yeni)} gosterim={aciklamaGoster(ms.aciklama, ms.mamulRenk)} stil={{ fontSize: 11, padding: "1px 5px", marginLeft: 4 }} onKaydet={(yeni) => { const h = g.satirlar.filter((x) => (x.aciklama || "") === (ms.aciklama || "")); onReceteGrubuGuncelle(product.id, h.map((x) => x.id), h.map(({ id, ...rest }) => ({ ...rest, aciklama: yeni }))); }} />}
                                        </th>
                                      ))}
                                      {eksikMamulRenkler.map((mr) => (
                                        <th
                                          key={`eksik-${mr}`}
                                          title="Bu model rengi için eşleşme yapılmamış — üretimde bu renkten hammadde düşülmez"
                                          style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap", color: "var(--erp-warn)" }}
                                        >
                                          {mr}
                                          <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", background: "#B85C2E18", padding: "1px 5px", borderRadius: "var(--erp-r-pill)", marginLeft: 4 }}>
                                            eksik
                                          </span>
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr style={{ borderTop: "2px solid var(--erp-text)" }}>
                                      {/* Sol hücre, Astar bloğundaki düzenle AYNI: satır etiketi + o satırın
                                          miktarı. Miktarı yalnızca üstteki özet satırında göstermek, tabloya
                                          bakarken "bu satır kaç birim?" sorusunu cevapsız bırakıyordu ve üç
                                          blok üç ayrı düzen kullandığı için ekran tutarsız görünüyordu. */}
                                      <td style={{ padding: "6px 8px", fontSize: 13, fontWeight: 700, color: "var(--erp-text)", whiteSpace: "nowrap" }}>
                                        Hammadde Rengi
                                        {grupAciklamalari.length === 1 && (
                                          <div style={{ marginTop: 3 }}>
                                            <ReceteAciklamasi deger={grupAciklamalari[0]} pozisyonSecenekleri={pozisyonEtiketleri(g)} onPozisyonDegistir={(yeni) => pozisyonDegistir(g, grupAciklamalari[0], yeni)} gosterim={aciklamaGoster(grupAciklamalari[0], matrisSatirlari[0] ? matrisSatirlari[0].mamulRenk : "")}
                                              onKaydet={(yeni) => onReceteGrubuGuncelle(product.id, g.satirlar.map((x) => x.id), g.satirlar.map(({ id, ...rest }) => ({ ...rest, aciklama: yeni })))} />
                                          </div>
                                        )}
                                        {/* Alttaki miktar kutusu KALDIRILDI (21 Eylül): üstteki "N beden — hepsinde aynı
                                            miktar" kutusuyla birebir aynı işi yapıyordu (tüm satırlara aynı miktar). */}
                                      </td>
                                      {matrisSatirlari.map((ms) => (
                                        <td key={ms.key} style={{ padding: "6px 8px", textAlign: "center" }}>
                                          {hepsininMiktariAyni ? (
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                              <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                                value={ms.renk} renkId={(ms.satirlar.find((x) => x.renkId) || {}).renkId} kullanilmaz={ms.satirlar.length > 0 && ms.satirlar.every((x) => x.kullanilmaz)} data-renk-gecmis={ms.satirlar.some((x) => x.renkGecmisten) ? "1" : undefined}
                                                onChange={(e) => {
                                                  const yeniRenk = e.target.value;
                                                  if (!yeniRenk || yeniRenk === ms.renk) return;
                                                  const guncellenecekler = ms.satirlar.map((r) => {
                                                    const { id, renkGecmisten: _rg, ...rest } = r;
                                                    return { ...rest, renk: yeniRenk };
                                                  });
                                                  onReceteGrubuGuncelle(product.id, ms.satirlar.map((r) => r.id), guncellenecekler);
                                                }}
                                                className="mono"
                                                title={ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_IPUCU : undefined}
                                                style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", ...(ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_STILI : {}) }}
                                              >
                                                {!bedenHammaddeRenkSecenekleri.includes(ms.renk) && <option value={ms.renk}>{bedenHammaddeRenkSecenekleri.length ? `${ms.renk} (stokta yok)` : ms.renk}</option>}
                                                {bedenHammaddeRenkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                                              </ReceteRenkSecimi>{renkOnayDugmesi(ms.satirlar)}
                                            </span>
                                          ) : (
                                            // Mamul renkler arasında miktar FARKLIYSA (her biri kendi içinde
                                            // sabit ama birbirinden farklı), üstteki tek kutu yeterli olmaz —
                                            // her sütun kendi miktarını burada, hücrede taşımaya devam eder.
                                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                                              <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                                value={ms.renk} renkId={(ms.satirlar.find((x) => x.renkId) || {}).renkId} kullanilmaz={ms.satirlar.length > 0 && ms.satirlar.every((x) => x.kullanilmaz)} data-renk-gecmis={ms.satirlar.some((x) => x.renkGecmisten) ? "1" : undefined}
                                                onChange={(e) => {
                                                  const yeniRenk = e.target.value;
                                                  if (!yeniRenk || yeniRenk === ms.renk) return;
                                                  const guncellenecekler = ms.satirlar.map((r) => {
                                                    const { id, renkGecmisten: _rg, ...rest } = r;
                                                    return { ...rest, renk: yeniRenk };
                                                  });
                                                  onReceteGrubuGuncelle(product.id, ms.satirlar.map((r) => r.id), guncellenecekler);
                                                }}
                                                className="mono"
                                                title={ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_IPUCU : undefined}
                                                style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", ...(ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_STILI : {}) }}
                                              >
                                                {!bedenHammaddeRenkSecenekleri.includes(ms.renk) && <option value={ms.renk}>{bedenHammaddeRenkSecenekleri.length ? `${ms.renk} (stokta yok)` : ms.renk}</option>}
                                                {bedenHammaddeRenkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                                              </ReceteRenkSecimi>{renkOnayDugmesi(ms.satirlar)}
                                              <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
                                                <input
                                                  type="number" step="any" min="0"
                                                  defaultValue={ms.satirlar[0].miktar}
                                                  onBlur={(e) => {
                                                    const yeni = parseFloat(e.target.value);
                                                    if (!(yeni > 0) || yeni === ms.satirlar[0].miktar) return;
                                                    const guncellenecekler = ms.satirlar.map((r) => {
                                                      const { id, ...rest } = r;
                                                      return { ...rest, miktar: yeni };
                                                    });
                                                    onReceteGrubuGuncelle(product.id, ms.satirlar.map((r) => r.id), guncellenecekler);
                                                  }}
                                                  className="mono"
                                                  style={{ width: 44, padding: "4px 7px", fontSize: 12, ...RECETE_MIKTAR_STILI }}
                                                />
                                                <span className="mono" style={RECETE_BIRIM_STILI}>{ms.birim}</span>
                                              </div>
                                            </div>
                                          )}
                                        </td>
                                      ))}
                                      {/* Eksik mamul renkleri için doldurulabilir hücre: hammadde rengi
                                          seçildiği anda o renk için tüm bedenlere satır üretilir.
                                          Miktar ve beden dağılımı, bu gruptaki mevcut bir sütundan
                                          kopyalanır — kullanıcıya yeniden sordurmak gereksiz, çünkü aynı
                                          hammaddenin aynı prosesteki kullanımı zaten tanımlı. */}
                                      {eksikMamulRenkler.map((mr) => (
                                        <td key={`eksik-${mr}`} style={{ padding: "6px 8px", textAlign: "center" }}>
                                          <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                            value=""
                                            onChange={(e) => {
                                              const yeniRenk = e.target.value;
                                              if (!yeniRenk) return;
                                              const ornek = matrisSatirlari[0];
                                              if (!ornek) return;
                                              const yeniSatirlar = ornek.satirlar.map((r) => {
                                                const { id, renkGecmisten: _rg, ...rest } = r;
                                                return { ...rest, mamulRenk: mr, renk: yeniRenk };
                                              });
                                              onReceteGrubuGuncelle(product.id, [], yeniSatirlar);
                                            }}
                                            className="mono"
                                            title={`"${mr}" için hammadde rengi seçin — eşleşme oluşturulur`}
                                            style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "var(--erp-orange-bg)" }}
                                          >
                                            <option value="">eşleştir…</option>
                                            {bedenHammaddeRenkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                                          </ReceteRenkSecimi>
                                        </td>
                                      ))}
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                              );
                            })() : (
                            <div style={{ overflowX: "auto", maxWidth: "100%" }}>
                              <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                                <thead>
                                  <tr>
                                    <th style={{ fontSize: 13, textAlign: "left", padding: "4px 8px" }}>Mamul → Hammadde Rengi</th>
                                    {tumBedenler.map((b) => (
                                      <th key={b} style={{ fontSize: 13, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }}>{olcuGoster(b, "Miktar")}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {matrisSatirlari.map((ms, msi) => (
                                    <tr key={ms.key}>
                                      <td style={{ padding: "4px 8px", whiteSpace: "nowrap" }}>
                                        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text)" }}>{ms.mamulRenk}</span>
                                        <ArrowRight size={12} color="var(--erp-text-3)" style={{ margin: "0 3px", verticalAlign: "middle" }} />
                                        <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>{ms.renk}</span>
                                        {/* Açıklamasız grupta "+ açıklama" ilk satırda (v1.571.0 — bedenli hammaddede açıklama eklenemiyordu). */}
                                        {(ms.aciklama || msi === 0) && <ReceteAciklamasi deger={ms.aciklama} pozisyonSecenekleri={pozisyonEtiketleri(g)} onPozisyonDegistir={(yeni) => pozisyonDegistir(g, ms.aciklama, yeni)} gosterim={aciklamaGoster(ms.aciklama, ms.mamulRenk)} stil={{ fontSize: 11, padding: "1px 5px", marginLeft: 4 }} onKaydet={(yeni) => { const h = g.satirlar.filter((x) => (x.aciklama || "") === (ms.aciklama || "")); onReceteGrubuGuncelle(product.id, h.map((x) => x.id), h.map(({ id, ...rest }) => ({ ...rest, aciklama: yeni }))); }} />}
                                      </td>
                                      {tumBedenler.map((b) => {
                                        const r = ms.satirlar.find((x) => x.mamulBeden === b);
                                        return (
                                          <td key={b} style={{ padding: "4px 8px", textAlign: "center" }}>
                                            {r ? (
                                              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                                                {!r.kullanilmaz && <MiktarGirisi
                                                    deger={r.miktar}
                                                    genislik={44}
                                                    onKaydet={(yeni) => {
                                                      const { id, ...rest } = r;
                                                      onReceteGrubuGuncelle(product.id, [r.id], [{ ...rest, miktar: yeni }]);
                                                    }}
                                                  />}
                                              </div>
                                            ) : (
                                              <span style={{ fontSize: 13, color: "var(--erp-border)" }}>—</span>
                                            )}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            )}
                            {g.satirlar[0] && g.satirlar[0].proses && (
                              // Proses adı artık grup başlığında renkli rozet olarak duruyor; buradaki
                              // tekrar kaldırıldı, yerine yalnızca renkli ince bir alt çizgi kaldı.
                              // (Burası `&& (` içindeki JS ifade konumu — JSX yorumu burada geçersizdir.)
                              <div style={{ marginTop: 6, height: 2, borderRadius: "var(--erp-r-sm)", background: alfaEkle(prosesRengi(g.satirlar[0].proses, pg.sira), "44") }} />
                            )}
                          </div>
                        );
                      }

                      return (
                      <div key={g.key} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, background: "var(--erp-panel)" }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          {kartSiraOklari(pg, g)}
                          <ColorSwatch
                            src={(() => {
                              const hammadde = (tumUrunler || []).find((p) => p.id === g.hammaddeUrunId);
                              if (!hammadde) return null;
                              const ilkRenk = g.satirlar[0] ? g.satirlar[0].renk : null;
                              return (hammadde.renkResimleri || {})[ilkRenk] || hammadde.kapakResmi;
                            })()}
                            editable={false}
                            size={22}
                          />
                          <button
                                type="button"
                                onClick={() => onGoToUrun && onGoToUrun(g.satirlar[0].hammaddeUrunId)}
                                title="Bu hammaddenin stok kartını aç"
                                style={{ border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--erp-text)", fontWeight: 700, textDecoration: "underline", textDecorationStyle: "dotted" }}
                              >
                                {g.hammaddeAd}
                              </button>
                              {stokDegistirAraci(g)}
                          <span
                                className="mono"
                                title="Bu hammadde kaç mamul renk ve kaç bedene tanımlı"
                                style={{ fontWeight: 400, color: "var(--erp-text-3)", fontSize: 12 }}
                              >
                                {(() => {
                                  // "131 satır" gibi ham sayı hiçbir şey anlatmıyordu; kullanıcı için
                                  // anlamlı olan KAÇ RENGE ve KAÇ BEDENE tanımlı olduğudur.
                                  // Ürünün TÜM renklerini kapsamıyorsa bu da burada belirtilir —
                                  // eksiklik, tabloyu açıp sütunları saymadan görünmeli.
                                  const renkSayisi = new Set(g.satirlar.map((r) => r.mamulRenk)).size;
                                  const bedenlerKume = new Set(g.satirlar.map((r) => r.mamulBeden));
                                  const bedensiz = bedenlerKume.size === 1 && bedenlerKume.has("Tüm Bedenler");
                                  const toplamRenk = renkler.length;
                                  const eksikRenk = Math.max(0, toplamRenk - renkSayisi);
                                  const temel = bedensiz
                                    ? `${renkSayisi} renk · tüm bedenler`
                                    : `${renkSayisi} renk × ${bedenlerKume.size} beden`;
                                  return eksikRenk > 0 ? `${temel} · ${eksikRenk} renk eksik` : temel;
                                })()}
                              </span>
                          {/* Aynı hammadde birden çok kez eklenmiş olabilir (ör. Deri Nubuk hem yüz hem astar
                              olarak). Her ekleme ayrı gruptur; hangi proses için ve ne zaman eklendiği başlıkta
                              görünmezse iki grup birbirinin aynısı sanılır. */}
                          {g.satirlar[0] && g.satirlar[0].proses && (
                            <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: prosesRengi(g.satirlar[0].proses, pg.sira), background: alfaEkle(prosesRengi(g.satirlar[0].proses, pg.sira), "1A"), padding: "3px 9px", borderRadius: "var(--erp-r-pill)", whiteSpace: "nowrap" }}>
                              {g.satirlar[0].proses}
                            </span>
                          )}
                          {g.eklemeTarihi && (
                            <span
                              className="mono"
                              title={`Bu grup ${new Date(g.eklemeTarihi).toLocaleString("tr-TR")} tarihinde tek bir "Reçeteye Ekle" işlemiyle oluşturuldu`}
                              style={{ fontSize: 11, color: "var(--erp-text-3)", whiteSpace: "nowrap" }}
                            >
                              {tarihYaz(g.eklemeTarihi)}
                            </span>
                          )}
                          {/* ONAYLI SİLME (kullanıcı, 11 Eylül: "reçetede silme onaylı olsun, tek tıklama ile
                              siliniyor"). Bu düğme hammaddenin BÜTÜN satırlarını siliyor — tek dokunuşla gitmemeli. */}
                          <span style={{ marginLeft: "auto", display: "flex" }}>
                            <SilOnayButonu
                              onConfirm={() => onReceteSilToplu(product.id, g.satirlar.map((r) => r.id))}
                              boyut={13}
                              baslikNormal={`${g.hammaddeAd} hammaddesine ait tüm satırları (${g.satirlar.length}) sil`}
                              baslikOnay={`${g.satirlar.length} satır silinecek — emin misiniz? Tekrar dokunun`}
                            />
                          </span>
                        </div>
                        <div style={{ display: "grid", gap: 8 }}>
                          <BedenEslesmeSeridi satirlar={g.satirlar} urunBedenleri={bedenler} hammadde={(tumUrunler || []).find((p) => p.id === g.hammaddeUrunId)} tumUrunler={tumUrunler} varyantlar={product.variants || []}
                            onDegistir={(mb, yeni) => {
                              const { silinecekIdler, yeniSatirlar } = receteBedenDegistir(g.satirlar, mb, yeni, bedenler, product.variants || []);
                              if (silinecekIdler.length || yeniSatirlar.length) onReceteGrubuGuncelle(product.id, silinecekIdler, yeniSatirlar);
                            }} />
                          {(() => {
                            const belirtilmemisRenkSecenekleri = hammaddeRenkSecenekleri(g.hammaddeUrunId, tumUrunler);
                            return [...matrisSatirlari.map((ms) => {
                            const tekBeden = ms.satirlar.length === 1 && ms.satirlar[0].mamulBeden === "Tüm Bedenler";
                            return (
                            <div key={ms.key} style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: "8px 10px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: tekBeden ? 0 : 6 }}>
                                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text)" }}>{ms.mamulRenk}</span>
                                <ArrowRight size={13} color="var(--erp-text-3)" />
                                <ReceteAciklamasi deger={ms.aciklama} pozisyonSecenekleri={pozisyonEtiketleri(g)} onPozisyonDegistir={(yeni) => pozisyonDegistir(g, ms.aciklama, yeni)} gosterim={aciklamaGoster(ms.aciklama, ms.mamulRenk)} onKaydet={(yeni) => { const h = g.satirlar.filter((x) => (x.aciklama || "") === (ms.aciklama || "")); onReceteGrubuGuncelle(product.id, h.map((x) => x.id), h.map(({ id, ...rest }) => ({ ...rest, aciklama: yeni }))); }} />
                                <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                  value={ms.renk} renkId={(ms.satirlar.find((x) => x.renkId) || {}).renkId} kullanilmaz={ms.satirlar.length > 0 && ms.satirlar.every((x) => x.kullanilmaz)} data-renk-gecmis={ms.satirlar.some((x) => x.renkGecmisten) ? "1" : undefined}
                                  onChange={(e) => {
                                    const yeniRenk = e.target.value;
                                    if (!yeniRenk || yeniRenk === ms.renk) return;
                                    const guncellenecekler = ms.satirlar.map((r) => {
                                      const { id, renkGecmisten: _rg, ...rest } = r;
                                      return { ...rest, renk: yeniRenk };
                                    });
                                    onReceteGrubuGuncelle(product.id, ms.satirlar.map((r) => r.id), guncellenecekler);
                                  }}
                                  className="mono"
                                  title={ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_IPUCU : undefined}
                                  style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", ...(ms.satirlar.some((x) => x.renkGecmisten) ? GECMIS_RENK_STILI : {}) }}
                                >
                                  {!belirtilmemisRenkSecenekleri.includes(ms.renk) && <option value={ms.renk}>{belirtilmemisRenkSecenekleri.length ? `${ms.renk} (stokta yok)` : ms.renk}</option>}
                                  {belirtilmemisRenkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                                </ReceteRenkSecimi>{renkOnayDugmesi(ms.satirlar)}
                                {ms.proses && <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{ms.proses}</span>}
                                {tekBeden && (
                                  <>
                                    <input
                                      type="number" step="any" min="0"
                                      defaultValue={ms.satirlar[0].miktar}
                                      onBlur={(e) => {
                                        const yeni = parseFloat(e.target.value);
                                        const r = ms.satirlar[0];
                                        if (!(yeni > 0) || yeni === r.miktar) return;
                                        const { id, ...rest } = r;
                                        onReceteGrubuGuncelle(product.id, [r.id], [{ ...rest, miktar: yeni }]);
                                      }}
                                      className="mono"
                                      style={{ width: 64, padding: "3px 5px", fontSize: 13, ...RECETE_MIKTAR_STILI }}
                                    />
                                    <span className="mono" style={RECETE_BIRIM_STILI}>{ms.birim}</span>
                                  </>
                                )}
                                <SilOnayButonu
                                  onConfirm={() => onReceteSilToplu(product.id, ms.satirlar.map((r) => r.id))}
                                  boyut={12}
                                  baslikNormal={tekBeden ? "Sil" : "Bu eşleştirmenin tüm bedenlerini sil"}
                                />
                              </div>
                              {!tekBeden && (
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  {ms.satirlar.map((r) => (
                                    <div
                                      key={r.id}
                                      style={{
                                        display: "flex", alignItems: "center", gap: 4, background: "var(--erp-panel)",
                                        border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)", padding: "3px 6px",
                                      }}
                                    >
                                      <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>
                                        {r.mamulBeden}{r.beden !== r.mamulBeden ? ` (${r.beden})` : ""}
                                      </span>
                                      {!r.kullanilmaz && <MiktarGirisi
                                                    deger={r.miktar}
                                                    genislik={44}
                                                    onKaydet={(yeni) => {
                                                      const { id, ...rest } = r;
                                                      onReceteGrubuGuncelle(product.id, [r.id], [{ ...rest, miktar: yeni }]);
                                                    }}
                                                  />}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            );
                            }),
                            // EKSİK MAMUL RENKLERİ (v1.562.0 — kullanıcı: "boyut olan stokta sorun var"): yalnız BİR mamul
                            // renginde satırı olan grup (ör. şablondan gelen Bağcık 120 cm, öbür renkler bilinmediği için boş)
                            // bu liste görünümüne düşüyor ve eksik renkler yalnız başlıkta "N renk eksik" diye yazıyordu —
                            // matristeki turuncu "eşleştir…" kutusu burada yoktu. Seçilince satırlar mevcut renkten kopyalanır.
                            ...eksikMamulRenkler.map((mr) => (
                              <div key={`eksik-${mr}`} data-eksik-renk-satiri={mr} style={{ background: "var(--erp-orange-bg)", border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-md)", padding: "8px 10px", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-warn)" }}>{mr}</span>
                                <ArrowRight size={13} color="var(--erp-text-3)" />
                                <ReceteRenkSecimi hammaddeId={g.hammaddeUrunId} yr={receteRenkYeni}
                                  value=""
                                  data-eksik-renk-esle={mr}
                                  onChange={(e) => {
                                    const yeniRenk = e.target.value;
                                    const ornek = matrisSatirlari[0];
                                    if (!yeniRenk || !ornek) return;
                                    const yeniSatirlar = ornek.satirlar.map((r) => {
                                      const { id, renkGecmisten: _rg, ...rest } = r;
                                      return { ...rest, mamulRenk: mr, renk: yeniRenk };
                                    });
                                    onReceteGrubuGuncelle(product.id, [], yeniSatirlar);
                                  }}
                                  className="mono"
                                  title={`"${mr}" için hammadde rengi seçin — eşleşme oluşturulur`}
                                  style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", border: "1px dashed #B85C2E", borderRadius: "var(--erp-r-sm)", padding: "1px 2px", background: "#fff" }}
                                >
                                  <option value="">eşleştir…</option>
                                  {belirtilmemisRenkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                                </ReceteRenkSecimi>
                                <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>EKSİK — bu renkte satır yok</span>
                              </div>
                            ))];
                          })()}
                        </div>
                      </div>
                      );
                      };
                      return [...kartGruplari.flatMap((g, gi) => [...bekleyenBurada(gi), kartCiz(g)]), ...bekleyenBurada(kartGruplari.length)];
                    })()}
                  </div>
                </div>
                ));
              })()}
            </div>
            </>
          )}

        </div>
      )}

      {/* MALİYET SEKMESİ (21 Eylül): reçete maliyet dökümü + fiyat gruplarına satış fiyatı. */}
      {isMamul && cardTab === "maliyet" && (
        <div data-maliyet-sekmesi="1" style={{ display: "grid", gap: 10 }}>
          {/* MALİYET OK (v1.551.0, 156): eksikler + onay durumu + son onay tarihi. Reçetesiz (dışarıdan
              alınan) üründe maliyet alış fiyatıdır; onu da burada onaylar. Fiyat listesi bu onayı okur. */}
          <MaliyetOnayKutusu urun={product} onUrunGuncelle={onUrunGuncelle}
            hesap={urunMaliyetHesabi(product, { tumUrunler, tanimlarProsesler, tanimlarAraProsesler, kurlar, cariler, kurGecmisi,
              aylikUretimHedefi: tanimlarAylikUretimHedefi, genelGiderler: tanimlarGenelGiderler, tanimlar: tanimlarTum })} />
          {(product.recete || []).length > 0 && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" className="btn-ghost" data-maliyet-yazdir-ac="1"
                onClick={() => onPencereAc("maliyet", product.id, `Maliyet: ${product.ad}`, { product })}
                title="Seçili para biriminde maliyet dökümünü yazdır">
                <Printer size={13} /> Maliyet Yazdır (PDF)
              </button>
            </div>
          )}
          {(product.recete || []).length === 0 && (
            <EmptyState text="Reçete boş — üretilen üründe Reçete sekmesinden hammadde ekleyin; dışarıdan alınan üründe maliyet alış fiyatıdır (Stok Bilgileri › Alış fiyatı)." />
          )}
          {/* ÜRETİMDE REÇETEDEN SAPMALAR (kullanıcı, 21 Eylül: "üretimden ölçülen tüketimi de
              sekmeye taşıyabiliriz; üretimde fark yok ise göstermesine gerek yok, fark olan
              üretimde üretim no, stok ve fark miktarını belirtse yeterli"). Reçeteyle tutan
              ölçümler listelenmiyor; her sapma kendi üretim numarasıyla bir satır. */}
          {(() => {
            // YALNIZ VAR OLAN ÜRETİMLER (v1.592.0): silinen üretimin ölçümü tabloya girmez (055 receteGerceklesmeCanli).
            const ozet = receteGerceklesmeCanli(product.receteGerceklesme || {},
              new Set((uretim || []).filter((o) => o.urunId === product.id).map((o) => String(o.siparisNo))));
            const satirlar = [];
            const oneriler = [];
            Object.keys(ozet).forEach((anahtar) => {
              const [hmId, renk, beden] = anahtar.split("|");
              const d = receteGerceklesmeDurumu(ozet, hmId, renk || "", beden || "");
              if (!d) return;
              const hm = (tumUrunler || []).find((u) => u.id === hmId);
              const ortak = { ad: hm ? hm.ad : "?", renk, beden, birim: (hm && hm.birim) || "" };
              if ((d.sapmalar || []).length > 0) {
                d.sapmalar.forEach((sp) => satirlar.push({ ...sp, ...ortak }));
              } else if (Math.abs(d.fark) >= 0.005 && d.planlanan > 0) {
                // ESKİ KAYIT: üretim numarası tutulmadan önceki ölçümler — ortalama fark olarak.
                satirlar.push({ ...ortak, uretimNo: `${d.olcum} ölçüm ort.`, tarih: d.sonTarih, birimFark: Math.round((d.ortalama - d.planlanan) * 10000) / 10000, toplamFark: null });
              }
              // ÖNERİ KORUNDU: yeterli ölçüm + anlamlı fark → reçeteyi güncellemeyi öner (otomatik değişiklik yok).
              if (d.oneriVar) oneriler.push({ ...ortak, ortalama: d.ortalama, planlanan: d.planlanan, olcum: d.olcum });
            });
            if (satirlar.length === 0 && oneriler.length === 0) return null;
            satirlar.sort((a, b) => String(b.tarih || "").localeCompare(String(a.tarih || "")));
            const yuvarla = (v) => (Math.round((v || 0) * 1000) / 1000).toLocaleString("tr-TR");
            return (
              <div data-uretim-sapmalari="1" style={{ background: "var(--erp-hover)", border: "1px solid #C9A063", borderRadius: "var(--erp-r-md)", padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-brown)", marginBottom: 6 }}>
                  Üretimde reçeteden sapma <span style={{ fontWeight: 400, color: "var(--erp-text-2)" }}>· yalnız farkı olan üretimler</span>
                </div>
                {satirlar.length > 0 && <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "#fff" }}>
                  <thead><tr style={{ background: "var(--erp-panel-2)" }}>
                    {["Üretim", "Stok", "Fark (çift başı)", "Fark (toplam)"].map((h, k) => (
                      <th key={h} style={{ padding: "4px 8px", textAlign: k < 2 ? "left" : "right", fontSize: 10, textTransform: "uppercase", color: "var(--erp-text-2)" }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {satirlar.slice(0, 50).map((x, k) => (
                      <tr key={k} data-sapma-satir={x.uretimNo} style={{ borderBottom: "1px solid var(--erp-border-2)" }}>
                        <td className="mono" style={{ padding: "4px 8px", fontWeight: 700 }}>{x.uretimNo}</td>
                        <td style={{ padding: "4px 8px" }}>{x.ad}<span style={{ color: "var(--erp-text-3)" }}>{olcuMetni([x.renk, x.beden]) ? ` · ${olcuMetni([x.renk, x.beden])}` : ""}</span></td>
                        <td className="mono" style={{ padding: "4px 8px", textAlign: "right", fontWeight: 700, color: x.birimFark > 0 ? "var(--erp-void)" : "var(--erp-ok)" }}>
                          {x.birimFark > 0 ? "+" : ""}{yuvarla(x.birimFark)} {x.birim}
                        </td>
                        <td className="mono" style={{ padding: "4px 8px", textAlign: "right", color: "var(--erp-text-2)" }}>
                          {x.toplamFark != null ? `${x.toplamFark > 0 ? "+" : ""}${yuvarla(x.toplamFark)} ${x.birim}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
                {oneriler.map((o, k) => (
                  <div key={`o${k}`} data-recete-onerisi="1" style={{ fontSize: 11, color: "var(--erp-brown)", fontStyle: "italic", marginTop: 4 }}>
                    → {o.ad}{olcuMetni([o.renk, o.beden]) ? ` · ${olcuMetni([o.renk, o.beden])}` : ""}: {o.olcum} ölçümün ortalaması {o.ortalama} {o.birim}
                    (reçete {o.planlanan}) — reçeteyi {o.ortalama} yapmayı değerlendirin
                  </div>
                ))}
                <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 4 }}>
                  Kırmızı: reçeteden fazla harcandı · yeşil: az.
                </div>
              </div>
            );
          })()}

          {(product.recete || []).length > 0 && (() => {
            const anaProsesIscilik = Object.values(product.prosesUcretleri || {}).reduce((s, u) => s + (u || 0), 0);
            // Ara proses ücretleri (bir ana prosesten sonra otomatik tamamlanan küçük işçilik kalemleri)
            // ana proses işçiliğine dahil DEĞİLDİR ve ayrı tutulur — bu yüzden toplam maliyete de
            // ayrıca eklenmesi gerekir; aksi halde reçetenin gerçek üretim maliyeti eksik hesaplanır.
            const araProsesIscilik = araProsesCiftleri(product).reduce((s, [, araProsesId]) => {
              if (!araProsesId) return s;
              const ozelUcret = (product.araProsesUcretleri || {})[araProsesId];
              if (ozelUcret != null) return s + ozelUcret;
              const tanimliAp = (tanimlarAraProsesler || []).find((ap) => ap.id === araProsesId);
              return s + (tanimliAp ? (tanimliAp.ucret || 0) : 0);
            }, 0);
            const isciligToplami = ucretGizli ? NaN : anaProsesIscilik + araProsesIscilik;   // 7a: gizli ≠ 0 — toplam / tam maliyet / kâr "gizli"
            const receteRenkleri = renkler.filter((mr) => (product.recete || []).some((r) => r.mamulRenk === mr));
            const receteVarRenk = (maliyetRenk && receteRenkleri.includes(maliyetRenk)) ? maliyetRenk : receteRenkleri[0];
            const maliyetBedenleri = bedenSirala(Array.from(new Set((product.recete || []).filter((r) => r.mamulRenk === receteVarRenk)
              .map((r) => r.mamulBeden).filter((b) => b && b !== "Tüm Bedenler"))));
            const seciliBeden = maliyetBedenleri.includes(maliyetBeden) ? maliyetBeden : "";
            const temsiliBeden = maliyetBedenleri.length > 1 ? maliyetBedenleri[Math.floor((maliyetBedenleri.length - 1) / 2)] : (maliyetBedenleri[0] || "");
            let hammaddeToplami = 0;
            const kuruEksikler = new Set();
            // REÇETE MALİYET DÖKÜMÜ (kullanıcı, 21 Eylül: "stoğun para birimi ve kendi birimi ile
            // tutarı ve TL tutarı; reçetede hangi para birimiyle maliyet isteniyorsa ona bölecek;
            // ayrı bir alanda her birimin toplamları"). Her satır: kendi biriminde fiyat ve tutar,
            // TL karşılığı, seçilen maliyet biriminde karşılığı.
            const maliyetDokumu = [];
            if (receteVarRenk) {
              const renkSatirlari = product.recete.filter((r) => r.mamulRenk === receteVarRenk);
              // Beden seçildiyse o beden (+ "Tüm Bedenler" satırları); seçilmediyse orta beden (v1.568 temsili).
              const ilgiliSatirlar = seciliBeden
                ? renkSatirlari.filter((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler" || r.mamulBeden === seciliBeden)
                : maliyetTemsiliSatirlar(renkSatirlari);
              receteProsesGrupla(ilgiliSatirlar, tanimlarProsesler, product.receteProsesSirasiOverride, product.receteEkProsesler).forEach((pg) => {
                receteMaliyetGrupla(pg.satirlar).forEach((g) => {
                  const hammadde = (tumUrunler || []).find((p) => p.id === g.satirlar[0].hammaddeUrunId);
                  const miktar = g.satirlar[0].miktar || 0;
                  // PARA BİRİMİ (20 Eylül): USD/EUR alış fiyatı kurla TL'ye çevriliyor.
                  // RENK VE BOY DAHİL fiyat (21 Eylül): boy kuralındaki fiyat da okunuyor.
                  // SON ALIŞ ÖNCE (v1.499.0, 077-alis-ortalama): son 3 ayın alış ortalaması / eski alış USD ile.
                  const bf = hammaddeBirimFiyati(hammadde, g.satirlar[0].renk, g.satirlar[0].beden, kurlar, { cariler, kurGecmisi, stok: tumUrunler });
                  // 7b-1 (17 Aralık, 937): kart alış fiyatı maskeli hammadde (alış yok, kaynak "Kart") `tl` 0 döndürüyordu — "fiyat yok" ve
                  // maliyete 0 katkı. 246 `stokBirimFiyatGizliMi` iki gizli yolu da (son alış gizli / kart maskesi) yakalar: fiyat NaN.
                  const fiyatGizli = !!hammadde && stokBirimFiyatGizliMi(hammadde, bf);
                  const fiyat = fiyatGizli ? NaN : bf.tl;
                  if (bf.kendiFiyat > 0 && bf.pb !== "TRY" && !(parseFloat((kurlar || {})[bf.pb]) > 0)) kuruEksikler.add(bf.pb);
                  hammaddeToplami += miktar * fiyat;
                  maliyetDokumu.push({
                    proses: pg.proses,   // v1.595.0: dökümde proses adı
                    hammaddeId: hammadde ? hammadde.id : null,
                    ad: hammadde ? hammadde.ad : (g.satirlar[0].hammaddeAd || "?"),
                    renk: g.satirlar[0].renk || "", boy: g.satirlar[0].beden || "",
                    miktar, birim: g.satirlar[0].birim || (hammadde && hammadde.birim) || "",
                    pb: bf.pb, kendiFiyat: fiyatGizli ? NaN : bf.kendiFiyat, kendiTutar: fiyatGizli ? NaN : bf.kendiFiyat * miktar, tl: miktar * fiyat, kaynak: bf.kaynak,
                    alisKaynakli: !!bf.alisSayisi,
                    // 7b-1 (17 Aralık, M7b1-fk): son alış fiyatı gizli — satır "fiyat yok" değil "fiyat gizli" der; alıştan geldiği için
                    // düzenleme kutusu zaten açılmaz (gizli değer karta / kurala yazılamaz).
                    gizli: fiyatGizli,
                  });
                });
              });
            }
            const genelToplam = isciligToplami + hammaddeToplami;
            if (isciligToplami === 0 && hammaddeToplami === 0) return null;
            // MALİYET BİRİMİ: ürüne kaydedilir (`maliyetBirimi`). Hesap her zaman önce TL'ye çevirip
            // sonra hedef birimin kuruna böler — çapraz kur (€ → $) da doğru çıkar. Hedefin kuru
            // yoksa TL'de kalınır ve söylenir.
            const PB_SIMGE = { TRY: "₺", USD: "$", EUR: "€", GBP: "£" };
            const istenenPb = product.maliyetBirimi || "TRY";
            const hedefKur = istenenPb === "TRY" ? 1 : parseFloat((kurlar || {})[istenenPb]) || 0;
            const hedefPb = hedefKur > 0 ? istenenPb : "TRY";
            const hedefe = (tl) => (hedefPb === "TRY" ? tl : tl / hedefKur);
            // 7b-1 (17 Aralık, M7b1-fk): gizli alış fiyatı (077 `gizliAlisMaliyeti`) NaN taşır; `v || 0` onu 0'a çevirip maliyeti ve
            // toplamı sessizce düşürürdü. NaN → "gizli" (hammadde toplamı, tam maliyet, kâr, satış önerisi zincirle gizli olur).
            const para = (v, pb) => (Number.isNaN(v) ? GIZLI_HUCRE : `${(Math.round((v || 0) * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PB_SIMGE[pb] || pb}`);
            const hedefYaz = (tl) => para(hedefe(tl), hedefPb);
            // DÜZENLENEBİLİR MALİYET (kullanıcı, 21 Eylül: "maliyet tarafında birim fiyatlar
            // değiştirilebilir olsun, işçilikler ve genel giderler dahil"). Kutu gösterilen birimde
            // (hedef) yazılır, kayıt TL olarak; yuvarlama iki ondalık.
            const tlye = (v) => (hedefPb === "TRY" ? v : v * hedefKur);
            const sayiKutusu = (deger, kaydet, isaret, genislik = 78) => (
              <input type="number" min="0" step="any" key={`${isaret}-${deger}`} defaultValue={Math.round((deger || 0) * 100) / 100}
                data-maliyet-duzenle={isaret}
                onBlur={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v) && Math.abs(v - (deger || 0)) > 0.0001) kaydet(v); }}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                style={{ width: genislik, padding: "2px 6px", fontSize: 12, textAlign: "right", fontWeight: 700,
                  border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)", background: "#fff" }} />
            );
            // Hammadde birim fiyatını KAYNAĞINA yaz: boy/renk kuralından geldiyse o kurala, yoksa karta.
            // `pb` (v1.581.0 — kullanıcı: "Maliyette de p.birimi değiştirme olsun"): satırdaki birim seçicisi. Fiyat kuraldan
            // geliyorsa kuralın `paraBirimi`, karttan geliyorsa kartın `alisParaBirimi` (simgeyle) yazılır — rakam aynı kalır.
            // RENK FİYATI KARTI EZMİYOR (v1.591.0 — kullanıcı: "maliyette aynı stoğun farklı renklerinin fiyatını değişince
            // diğer renkleri de değiştiriyor"). Eskiden satırın rengi için kural YOKSA kartın alış fiyatına yazılıyordu; kart
            // fiyatı bütün renklerin ortak fiyatı olduğu için öbür renkler de değişiyordu. Artık renkli/boylu satır HER ZAMAN
            // kendi kuralına yazar (renk+boy → renkBeden, boy → beden, renk → renk); kural yoksa açılır ve "Maliyet ekranından"
            // damgasını taşır (`kaynakNotu`, `kaynakTarih`) — hammadde kartının Fiyatlandırma sekmesi bunu rozetle söyler.
            // Kart fiyatına yalnız renksiz ve boysuz satır yazar. Hammaddenin fiyat geçmişine de satır düşer.
            const birimFiyatKaydet = (d, yeni, pb) => {
              const hm = (tumUrunler || []).find((u) => u.id === d.hammaddeId);
              if (!hm) return;
              const kurallar = hm.fiyatKurallari || [];
              if (!d.renk && !d.boy) {
                onUrunGuncelle(hm.id, { alisFiyati: yeni, ...(pb ? { alisParaBirimi: PARA_SEMBOLU[pb] || pb } : {}) });
                return;
              }
              // VAR OLAN kural önce (fiyatın geldiği yer: renk+boy → boy → renk; boy kuralı bilerek "o boyun bütün renkleri"
              // demek); hiçbiri yoksa satıra en dar kural açılır: renk+boy → renkBeden, boy → beden, renk → renk.
              const kuralAra = (kapsam, deger) => kurallar.find((k) => k.tip === "Alış" && k.kapsam === kapsam && k.deger === deger && !k.renk && !k.beden);
              const eslesen = (d.renk && d.boy && kuralAra("renkBeden", `${d.renk}|${d.boy}`))
                || (d.boy && kuralAra("beden", d.boy)) || (d.renk && kuralAra("renk", d.renk)) || null;
              const kapsam = eslesen ? eslesen.kapsam : (d.renk && d.boy ? "renkBeden" : d.boy ? "beden" : "renk");
              const deger = eslesen ? eslesen.deger : (kapsam === "renkBeden" ? `${d.renk}|${d.boy}` : kapsam === "beden" ? d.boy : d.renk);
              const etiket = kapsam === "renkBeden" ? `${d.renk} / ${d.boy}` : kapsam === "beden" ? `Beden: ${d.boy}` : `Renk: ${d.renk}`;
              const birim = pb || (eslesen && eslesen.paraBirimi) || d.pb || "TRY";
              const not = `Maliyet ekranından: ${product.ad}`;
              const yeniKural = { ...(eslesen || { id: uid("fkural"), kapsam, deger, tip: "Alış", etiket, renk: null, beden: null }),
                fiyat: yeni, paraBirimi: birim, kaynakNotu: not, kaynakTarih: new Date().toISOString() };
              const log = { id: uid("flog"), tarih: new Date().toISOString(), tip: "Alış", etiket: `${etiket} — ${not}`,
                eskiFiyat: eslesen ? eslesen.fiyat : null, yeniFiyat: yeni, eskiParaBirimi: eslesen ? eslesen.paraBirimi : null, paraBirimi: birim };
              onUrunGuncelle(hm.id, {
                fiyatKurallari: eslesen ? kurallar.map((k) => (k.id === eslesen.id ? yeniKural : k)) : [...kurallar, yeniKural],
                fiyatGecmisi: [log, ...(hm.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI),
              });
              showToast(`${hm.ad} · ${etiket.replace(/^(Renk|Beden): /, "")}: alış fiyatı ${yeni} ${PARA_SEMBOLU[birim] || birim} — yalnız bu ${kapsam === "beden" ? "boy" : "renk"} için, stok kartına yazıldı`);
            };
            // Para birimine göre dağılım
            const dagilim = {};
            maliyetDokumu.forEach((d) => {
              if (!dagilim[d.pb]) dagilim[d.pb] = { kendi: 0, tl: 0 };
              dagilim[d.pb].kendi += d.kendiTutar; dagilim[d.pb].tl += d.tl;
            });
            return (
              <div style={{ background: "#F0F5EE", border: "1px solid #8FA888", borderRadius: "var(--erp-r-md)", padding: "10px 12px", marginBottom: 12, fontSize: 12, color: "var(--erp-primary)" }}>
                {/* Maliyet birimi seçici TOPLAM FİYATIN yanına taşındı (21 Eylül). */}
                {/* SATIR DÖKÜMÜ: kendi biriminde fiyat/tutar, TL, seçilen birim */}
                {/* HANGİ RENK / BEDEN (v1.595.0): seçilebilir; varsayılan ilk reçeteli renk ve orta beden. */}
                {receteVarRenk && (
                  <div data-maliyet-secim="1" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 8, fontSize: 12 }}>
                    <span style={{ fontWeight: 700 }}>Maliyet şu renk/beden için:</span>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>Renk
                      <select data-maliyet-renk="1" value={receteVarRenk} onChange={(e) => { setMaliyetRenk(e.target.value); setMaliyetBeden(""); }}
                        style={{ fontSize: 12, padding: "2px 6px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}>
                        {receteRenkleri.map((mr) => <option key={mr} value={mr}>{mr}</option>)}
                      </select>
                    </label>
                    {maliyetBedenleri.length > 0 && (
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>Beden
                        <select data-maliyet-beden="1" value={seciliBeden} onChange={(e) => setMaliyetBeden(e.target.value)}
                          style={{ fontSize: 12, padding: "2px 6px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}>
                          <option value="">{temsiliBeden ? `Orta beden (${temsiliBeden})` : "—"}</option>
                          {maliyetBedenleri.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </label>
                    )}
                    <span style={{ color: "var(--erp-text-3)" }}>
                      Reçetesi olan ilk renk ve orta beden varsayılan; bedene göre değişen malzeme (taban, fort) seçilen bedenin satırından okunur.
                    </span>
                  </div>
                )}
                {maliyetDokumu.length > 0 && (
                  <div style={{ overflowX: "auto", marginBottom: 8 }}>
                    <table data-maliyet-dokumu="1" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "#fff" }}>
                      <thead>
                        <tr style={{ background: "var(--erp-panel-2)" }}>
                          {["Proses", "Hammadde", "Miktar", "Birim fiyat", "Tutar (kendi)", "TL", ...(hedefPb !== "TRY" ? [PB_SIMGE[hedefPb]] : [])].map((h, k) => (
                            <th key={h} style={{ padding: "5px 8px", textAlign: k <= 1 ? "left" : "right", fontSize: 10,
                              letterSpacing: ".04em", textTransform: "uppercase", color: "var(--erp-text-2)",
                              borderBottom: "2px solid var(--erp-border)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {maliyetDokumu.map((d, k) => (
                          // FİYATSIZ SATIR VURGULU (v1.691, kullanıcı: "maliyette fiyat 0 olan stok rengi değişsin"): fiyatı
                          // girilmemiş hammadde maliyeti sessizce düşürür; satır kırmızımsı zeminde, gözden kaçmasın.
                          <tr key={k} data-maliyet-fiyatsiz={!d.kendiFiyat ? d.ad : undefined}
                            style={{ borderBottom: "1px solid var(--erp-border-2)", ...(!d.kendiFiyat ? { background: "#FDECEA", boxShadow: "inset 3px 0 0 var(--erp-danger, #B3261E)" } : {}) }}>
                            <td data-maliyet-proses={d.proses} className="mono" style={{ padding: "4px 8px", fontSize: 11, color: "var(--erp-purple)", whiteSpace: "nowrap" }}>{d.proses}</td>
                            <td style={{ padding: "4px 8px", fontWeight: 700 }}>
                              <span style={!d.kendiFiyat ? { color: "var(--erp-danger, #B3261E)" } : undefined}>{d.ad}</span>{d.renk ? <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}> · {d.renk}</span> : null}
                              {!d.kendiFiyat && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, color: "var(--erp-danger, #B3261E)" }}>{d.gizli ? `fiyat ${GIZLI_HUCRE}` : "fiyat yok"}</span>}
                              {d.boy ? <span data-maliyet-boy="1" style={{ fontWeight: 400, color: "var(--erp-text-3)" }}> · {d.boy}</span> : null}
                            </td>
                            <td className="mono" style={{ padding: "4px 8px", textAlign: "right" }}>
                              {(Math.round(d.miktar * 1000) / 1000).toLocaleString("tr-TR")} {d.birim}
                            </td>
                            <td className="mono" style={{ padding: "4px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                              {/* Alıştan gelen fiyat DÜZENLENMEZ: kutuya yazılan karta/kurala giderdi ama ekranda yine
                                  alış ortalaması görünürdü — kullanıcı değişikliğinin tutmadığını sanırdı. Fiyatı alış fişi belirler. */}
                              {/* 937: gizli fiyatta kutu açılmaz — kutu gizli değeri 0 gösterip karta / kurala yazdırırdı. */}
                              {d.hammaddeId && !d.alisKaynakli && !d.gizli
                                ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>{sayiKutusu(d.kendiFiyat, (v) => birimFiyatKaydet(d, v), `hm-${d.hammaddeId}-${d.renk}-${d.boy}`)}
                                    <ParaBirimiSecici deger={d.pb} veri={`maliyet|${d.hammaddeId}|${d.renk}|${d.boy}`} onDegis={(y) => { if (y !== d.pb) birimFiyatKaydet(d, d.kendiFiyat, y); }} /></span>
                                : para(d.kendiFiyat, d.pb)}
                              {d.kaynak && d.kaynak !== "Kart" && <div data-fiyat-kaynagi="1" data-alis-kaynakli={d.alisKaynakli ? "1" : undefined} style={{ fontSize: 9, color: "var(--erp-text-3)", whiteSpace: "normal", maxWidth: 200, marginLeft: "auto" }}>{d.alisKaynakli ? d.kaynak : `${d.kaynak.replace("Renk+Beden", "Renk+boy").replace("Beden", "Boy")} fiyatı`}</div>}
                              {/* SATIŞA YAZILMIŞ FİYAT UYARISI (v1.594.0): maliyet ALIŞ fiyatını okur; bu renk/boy için alış kuralı yok ama
                                  SATIŞ kuralı varsa kullanıcı muhtemelen yanlış sekmeye yazdı — söyle ve tek dokunuşla alışa kopyala. */}
                              {d.kaynak === "Kart" && !d.alisKaynakli && (() => {
                                const hm = (tumUrunler || []).find((u) => u.id === d.hammaddeId);
                                if (!hm) return null;
                                let satis = null;
                                try { satis = fiyatBul(hm, d.renk || null, d.boy || null, "", "Satış", []); } catch (e) { satis = null; }
                                if (!satis || !satis.kaynak || satis.kaynak === "Genel" || !(parseFloat(satis.fiyat) > 0)) return null;
                                const pb = alisPbKodu({ alisParaBirimi: satis.paraBirimi });
                                return (
                                  <div data-maliyet-satis-uyari={d.hammaddeId} style={{ fontSize: 9, color: "var(--erp-warn)", whiteSpace: "normal", maxWidth: 220, marginLeft: "auto", marginTop: 2 }}>
                                    Kart alış fiyatı okundu; bu {d.boy ? "renk/boy" : "renk"} için SATIŞ fiyatı girilmiş ({satis.fiyat} {PARA_SEMBOLU[pb] || pb}), maliyet alışı okur.{" "}
                                    <button type="button" data-maliyet-satis-alisa={d.hammaddeId} onClick={() => birimFiyatKaydet(d, parseFloat(satis.fiyat), pb)}
                                      style={{ border: "none", background: "none", padding: 0, color: "var(--erp-info)", textDecoration: "underline", cursor: "pointer", fontSize: 9, fontWeight: 700 }}>
                                      alışa kopyala
                                    </button>
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="mono" style={{ padding: "4px 8px", textAlign: "right" }}>{para(d.kendiTutar, d.pb)}</td>
                            <td className="mono" style={{ padding: "4px 8px", textAlign: "right" }}>{para(d.tl, "TRY")}</td>
                            {hedefPb !== "TRY" && (
                              <td className="mono" style={{ padding: "4px 8px", textAlign: "right", fontWeight: 700 }}>{para(hedefe(d.tl), hedefPb)}</td>
                            )}
                          </tr>
                        ))}
                        <tr style={{ background: "var(--erp-panel-2)", fontWeight: 700 }}>
                          <td style={{ padding: "5px 8px" }} colSpan={5}>Toplam</td>
                          <td className="mono" style={{ padding: "5px 8px", textAlign: "right" }}>{para(hammaddeToplami, "TRY")}</td>
                          {hedefPb !== "TRY" && (
                            <td className="mono" style={{ padding: "5px 8px", textAlign: "right" }}>{para(hedefe(hammaddeToplami), hedefPb)}</td>
                          )}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* PARA BİRİMİNE GÖRE DAĞILIM: maliyetin ne kadarı hangi kura bağlı */}
                {Object.keys(dagilim).length > 1 && (
                  <div data-maliyet-dagilim="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                    {Object.entries(dagilim).sort((x, y) => y[1].tl - x[1].tl).map(([pb, v]) => (
                      <span key={pb} className="mono" style={{ fontSize: 12, background: "#fff", border: "1px solid var(--erp-border)",
                        borderRadius: "var(--erp-r-sm)", padding: "4px 10px" }}>
                        <b>{PB_SIMGE[pb] || pb}</b> {para(v.kendi, pb)}
                        {pb !== "TRY" && <span style={{ color: "var(--erp-text-2)" }}> = {para(v.tl, "TRY")}</span>}
                        {/* 7b-1 (17 Aralık, M7b1-fk): toplam gizliyse pay hesaplanamaz — "%0" değil "gizli". */}
                        <span style={{ color: "var(--erp-text-3)" }}> · {Number.isNaN(hammaddeToplami) || Number.isNaN(v.tl) ? GIZLI_HUCRE : `%${hammaddeToplami > 0 ? Math.round((v.tl / hammaddeToplami) * 100) : 0}`}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* ESKİ YATAY ÖZET KALDIRILDI (21 Eylül): rakamlar tek sütunda, sağa yaslı — aşağıda. */}
                  {kuruEksikler.size > 0 && (
                    <span data-kur-eksik="1" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-void)",
                      background: "var(--erp-void-tint)", padding: "4px 8px", borderRadius: "var(--erp-r-sm)" }}>
                      {[...kuruEksikler].join(", ")} kuru girilmemiş — bu birimdeki fiyatlar çevrilmeden sayıldı,
                      maliyet eksik. üst şeritteki kur rozetinden girin.
                    </span>
                  )}

                {/* ÇİFT BAŞI GENEL GİDER + SATIŞ FİYATI (kullanıcı, 20 Eylül: "1 çift ürün için
                    çift başı genel gider, hammadde gideri, işçilik gideri ve kâr olarak satış
                    fiyatı çıkarabiliriz").
                    
                    Üretim maliyeti hammadde + işçiliktir; ama kira, elektrik, muhasebeci de o
                    çiftin üzerine biner. Genel gider defterindeki aylık toplam, aylık üretim
                    hedefine bölünerek çift başı yük bulunuyor (397-genel-gider ile AYNI hesap).
                    
                    MARJ ÜRÜNE ÖZEL: her modelin kârlılığı farklı olabilir; tek bir genel marj
                    dayatmak, pahalı modelde para kaybettirir. Girilmezse tanımlardaki varsayılan
                    kullanılıyor. */}
                {(() => {
                  const hedefAdet = parseFloat(tanimlarAylikUretimHedefi) || 0;
                  const aylikGenel = (tanimlarGenelGiderler || []).reduce((t, k) => t + (parseFloat(k.aylikTutar) || 0), 0);
                  // Ürüne özel çift başı genel gider (21 Eylül): maliyetten elle girilebilir; boşsa
                  // genel gider defteri ÷ aylık hedef.
                  const ozelGenel = product.genelGiderCiftBasi != null && product.genelGiderCiftBasi !== "" ? parseFloat(product.genelGiderCiftBasi) : null;
                  const ciftBasiGenel = ozelGenel != null && !Number.isNaN(ozelGenel) ? ozelGenel : (hedefAdet > 0 ? aylikGenel / hedefAdet : 0);
                  // DEMİRBAŞ PAYI (v1.705.0, 273): bağlı kalıp/makine alımı ÷ ömür; 156'daki hesapla aynı.
                  const demirbasPay = urunDemirbasPayi(product, tanimlarTum, cariler, kurlar);
                  const tamMaliyet = genelToplam + ciftBasiGenel + demirbasPay.toplam;
                  const marj = parseFloat(product.karMarji) != null && !Number.isNaN(parseFloat(product.karMarji))
                    ? parseFloat(product.karMarji) : 30;
                  const satisFiyati = marjlaSatisFiyati(tamMaliyet, marj);   // kâr satıştan (v1.583.0)
                  // Seçilen maliyet biriminde (21 Eylül).
                  const yaz = (v) => hedefYaz(v);
                  return (<>
                    {/* MALİYET ÖZETİ — TEK SÜTUN, SAĞA YASLI (kullanıcı, 21 Eylül: "fiyat
                        kalemlerini sağ tarafa at, kimi ortada kimi sağda olmasın: hammadde,
                        işçilik, genel gider, kâr, toplam fiyat; toplam fiyatın yakınına para
                        birimi tiplerini ekle"). Muhasebe fişi gibi: alt alta, rakamlar hizalı. */}
                    <div data-urun-maliyet="1" style={{ marginTop: 10, borderTop: "1px dashed #8FA888", paddingTop: 10,
                      display: "grid", gridTemplateColumns: "1fr auto", rowGap: 4, columnGap: 16, alignItems: "center",
                      maxWidth: 460, marginLeft: "auto", fontSize: 13 }}>
                      <span>Hammadde{receteVarRenk ? ` (${receteVarRenk})` : ""}</span>
                      <span className="mono" data-ozet-hammadde="1" style={{ textAlign: "right", fontWeight: 700 }}>{yaz(hammaddeToplami)}</span>
                      {/* İŞÇİLİK DETAYLI (kullanıcı, 21 Eylül: "işçilik fiyatları da detaylı şekilde
                          yazsın"): her proses ayrı satır, ara prosesler ayrı, altta toplam. */}
                      {/* Proses sırasıyla, ara proses kendi ana prosesinin altında (v1.582.0, `iscilikSiraliSatirlar`). */}
                      {ucretGizli && (
                        <React.Fragment key="isc-gizli">
                          <span style={{ fontSize: 12, color: "var(--erp-text-2)", paddingLeft: 12 }}>İşçilik ücretleri</span>
                          <span className="mono" data-ozet-iscilik-gizli="1" style={{ textAlign: "right", fontSize: 12, color: "var(--erp-text-3)" }}>{GIZLI_HUCRE}</span>
                        </React.Fragment>
                      )}
                      {!ucretGizli && iscilikSiraliSatirlar(product, tanimlarProsesler, tanimlarAraProsesler).map((x) => x.tur === "ana" ? (
                        <React.Fragment key={`isc-${x.proses}`}>
                          <span style={{ fontSize: 12, color: "var(--erp-text-2)", paddingLeft: 12 }}>İşçilik · {x.proses}</span>
                          <span className="mono" data-ozet-iscilik-satir={x.proses} style={{ textAlign: "right", fontSize: 12, color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>
                            {!ucretDuzenlenebilir ? yaz(x.ucret || 0) : sayiKutusu(hedefe(x.ucret || 0), (v) => onUrunGuncelle(product.id, { prosesUcretleri: { ...(product.prosesUcretleri || {}), [x.proses]: Math.round(tlye(v) * 100) / 100 } }), `isc-${x.proses}`, 70)} {PB_SIMGE[hedefPb]}
                          </span>
                        </React.Fragment>
                      ) : (
                        <React.Fragment key={`ara-${x.anaProses}-${x.apId}`}>
                          <span style={{ fontSize: 12, color: "var(--erp-text-2)", paddingLeft: 24 }}>↳ {x.ad} <span style={{ fontSize: 10 }}>({x.anaProses} sonrası)</span></span>
                          <span className="mono" data-ozet-iscilik-ara={x.ad} style={{ textAlign: "right", fontSize: 12, color: "var(--erp-text-2)" }}>{yaz(x.ucret)}</span>
                        </React.Fragment>
                      ))}
                      <span>İşçilik toplamı</span>
                      <span className="mono" data-ozet-iscilik="1" style={{ textAlign: "right", fontWeight: 700 }}>{yaz(isciligToplami)}</span>
                      <span>
                        Genel gider (çift başı)
                        {hedefAdet > 0
                          ? <span style={{ fontSize: 10, color: "var(--erp-text-2)" }}> · {yaz(aylikGenel)} / {hedefAdet} çift</span>
                          : <span style={{ fontSize: 10, color: "var(--erp-warn)" }}> · hedef girilmemiş</span>}
                      </span>
                      <span className="mono" data-ozet-genel="1" style={{ textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>
                        {sayiKutusu(hedefe(ciftBasiGenel), (v) => onUrunGuncelle(product.id, { genelGiderCiftBasi: Math.round(tlye(v) * 100) / 100 }), "genel", 78)} {PB_SIMGE[hedefPb]}
                        {ozelGenel != null && (
                          <button type="button" data-genel-sifirla="1" title="Ürüne özel değeri kaldır, genel gider defterinden hesapla"
                            onClick={() => onUrunGuncelle(product.id, { genelGiderCiftBasi: null })}
                            style={{ marginLeft: 4, fontSize: 10, border: "none", background: "none", color: "var(--erp-info)", cursor: "pointer", textDecoration: "underline" }}>
                            ürüne özel · sıfırla
                          </button>
                        )}
                      </span>
                      {demirbasPay.satirlar.map((d) => (
                        <React.Fragment key={`dmb-${d.ad}`}>
                          <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{d.tur} payı · {d.ad} <span style={{ fontSize: 10 }}>({yaz(d.alim)} / {d.omur} çift)</span></span>
                          <span className="mono" data-ozet-demirbas={d.ad} style={{ textAlign: "right", fontSize: 12, color: "var(--erp-text-2)" }}>{yaz(d.pay)}</span>
                        </React.Fragment>
                      ))}
                      <span style={{ borderTop: "1px solid var(--erp-border)", paddingTop: 4, fontWeight: 700 }}>Tam maliyet</span>
                      <span className="mono" data-ozet-tam="1" style={{ borderTop: "1px solid var(--erp-border)", paddingTop: 4, textAlign: "right", fontWeight: 700 }}>{yaz(tamMaliyet)}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        Kâr
                        <input type="number" min="0" step="any" data-kar-marji="1"
                          defaultValue={product.karMarji != null ? product.karMarji : 30}
                          onBlur={(e) => onUrunGuncelle(product.id, { karMarji: parseFloat(e.target.value) || 0 })}
                          style={{ width: 56, padding: "2px 6px", border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)",
                            fontSize: 12, textAlign: "right", fontWeight: 700 }} />
                        <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>%</span>
                      </span>
                      <span className="mono" data-ozet-kar="1" style={{ textAlign: "right", fontWeight: 700, color: "var(--erp-ok)" }}>{yaz(satisFiyati - tamMaliyet)}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, borderTop: "2px solid var(--erp-text)", paddingTop: 6, fontSize: 14, fontWeight: 700 }}>
                        Toplam fiyat
                        {/* PARA BİRİMİ TİPLERİ toplam fiyatın yanında */}
                        <span style={{ display: "inline-flex", gap: 3 }}>
                          {["TRY", "USD", "EUR"].map((pb) => (
                            <button key={pb} type="button" data-maliyet-birimi-alt={pb}
                              disabled={pb !== "TRY" && !(parseFloat((kurlar || {})[pb]) > 0)}
                              onClick={() => onUrunGuncelle(product.id, { maliyetBirimi: pb })}
                              style={{ padding: "1px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)",
                                border: `1px solid ${hedefPb === pb ? "var(--erp-primary)" : "var(--erp-border)"}`,
                                background: hedefPb === pb ? "var(--erp-primary)" : "#fff", color: hedefPb === pb ? "#fff" : "var(--erp-text-2)" }}>
                              {PB_SIMGE[pb]}
                            </button>
                          ))}
                        </span>
                      </span>
                      <span className="mono" data-ozet-toplam="1" style={{ borderTop: "2px solid var(--erp-text)", paddingTop: 6, textAlign: "right", fontSize: 16, fontWeight: 700, color: "var(--erp-info)" }}>{yaz(satisFiyati)}</span>
                    </div>
                    {/* FİYAT GRUPLARI (kullanıcı, 21 Eylül: "altta eklemek istediğimiz fiyat
                        gruplarını seçip girelim"). Tüm gruplar otomatik listelenmiyor: kullanıcı
                        grubu SEÇER, fiyat öneriyle dolu gelir, ister düzeltir, Ekle der. Kayıtlı
                        olanlar listede durur; oradan da güncellenir/silinir. */}
                    {(() => {
                      const satisGruplari = (tanimlarFiyatGruplari || []).filter((g) => g.tip === "Satış");
                      const kurTL = (pb) => (pb === "TRY" ? 1 : parseFloat((kurlar || {})[pb]) || 0);
                      const grupKurallari = (product.fiyatKurallari || []).filter((k) => k.tip === "Satış" && k.kapsam === "fiyatGrubu" && !k.renk && !k.beden);
                      const secim = fgSecim || "";
                      const secilenGrup = satisGruplari.find((g) => g.id === secim);
                      const secilenPb = secim === "__genel" ? hedefPb : (secilenGrup ? (secilenGrup.paraBirimi || "TRY") : "TRY");
                      // GRUP MARJI (v1.597.0 — kullanıcı: "fiyat gruplarının kâr marjı olsun, marj girerek otomatik fiyat versin"):
                      // grubun `marj`ı varsa öneri = tam maliyet ÷ (1 − marj); yoksa ürünün kendi kârıyla hesaplanan satış fiyatı.
                      const grupMarji = (g) => (g && g.marj != null && g.marj !== "" ? parseFloat(g.marj) : null);
                      const oneriHesapla = (pb, grup) => {
                        const k = kurTL(pb); if (!(k > 0)) return 0;
                        const m = grupMarji(grup);
                        const tl = m != null ? marjlaSatisFiyati(tamMaliyet, m) : satisFiyati;
                        return Math.round((tl / k) * 100) / 100;
                      };
                      const kaydet = (hedefKey, pb, fiyat) => {
                        if (!(fiyat > 0)) return;
                        const yuvarli = Math.round(fiyat * 100) / 100;
                        if (hedefKey === "__genel") {
                          onUrunGuncelle(product.id, { satisFiyati: yuvarli, satisParaBirimi: pb === "TRY" ? "₺" : pb === "USD" ? "$" : "€" });
                          return;
                        }
                        const grup = satisGruplari.find((g) => g.id === hedefKey);
                        const mevcutK = product.fiyatKurallari || [];
                        const eski = grupKurallari.find((k) => k.deger === hedefKey);
                        const yeniK = { id: eski ? eski.id : uid("fkural"), kapsam: "fiyatGrubu", deger: hedefKey, tip: "Satış",
                          fiyat: yuvarli, paraBirimi: pb, etiket: grup ? grup.ad : hedefKey, renk: null, beden: null, kaynak: "maliyet" };
                        const log = { id: uid("flog"), tarih: new Date().toISOString(), tip: "Satış", etiket: `${yeniK.etiket} (maliyetten)`,
                          eskiFiyat: eski ? eski.fiyat : null, yeniFiyat: yuvarli };
                        onUrunGuncelle(product.id, {
                          fiyatKurallari: eski ? mevcutK.map((k) => (k.id === eski.id ? yeniK : k)) : [...mevcutK, yeniK],
                          fiyatGecmisi: [log, ...(product.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI),
                        });
                        setFgSecim(""); setFgFiyat("");
                      };
                      return (
                        <div data-fiyat-olustur="1" style={{ marginTop: 12, borderTop: "1px solid var(--erp-border)", paddingTop: 10 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Fiyat grupları</div>
                          {/* Ekleme satırı: grup seç → öneri dolu → düzelt → Ekle */}
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                            <select value={secim} data-fg-sec="1"
                              onChange={(e) => {
                                const v = e.target.value; setFgSecim(v);
                                const pb = v === "__genel" ? hedefPb : ((satisGruplari.find((g) => g.id === v) || {}).paraBirimi || "TRY");
                                // 7b-1 (17 Aralık, M7b1-fk): maliyet gizliyse öneri NaN — kutuya "NaN" yazılmaz, boş kalır (kullanıcı kendisi girer).
                                const oneri = v ? oneriHesapla(pb, satisGruplari.find((g) => g.id === v)) : NaN;
                                setFgFiyat(v && !Number.isNaN(oneri) ? String(oneri) : "");
                              }}
                              style={{ padding: "5px 8px", fontSize: 13, border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)", minWidth: 180 }}>
                              <option value="">— fiyat grubu seçin —</option>
                              <option value="__genel">Genel (grubu olmayan cariler)</option>
                              {satisGruplari.map((g) => <option key={g.id} value={g.id}>{g.ad} · {PB_SIMGE[g.paraBirimi || "TRY"]}</option>)}
                            </select>
                            {secim && (
                              <>
                                <input type="number" min="0" step="any" value={fgFiyat} data-fg-fiyat="1"
                                  onChange={(e) => setFgFiyat(e.target.value)}
                                  style={{ width: 110, padding: "5px 8px", fontSize: 13, textAlign: "right", fontWeight: 700,
                                    border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)" }} />
                                <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>{PB_SIMGE[secilenPb]}</span>
                                <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
                                  öneri {para(oneriHesapla(secilenPb, secilenGrup), secilenPb)}{grupMarji(secilenGrup) != null ? ` (grup kârı %${grupMarji(secilenGrup)})` : ""}
                                </span>
                                <button type="button" className="btn-primary" data-fg-ekle="1"
                                  onClick={() => kaydet(secim, secilenPb, parseFloat(fgFiyat))}
                                  style={{ padding: "5px 14px", fontSize: 13 }}>Ekle</button>
                              </>
                            )}
                            {satisGruplari.length === 0 && !secim && (
                              <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
                                Grup yok — "Toptan USD" gibi gruplar Tanımlar › Fiyat Grupları'ndan eklenir.
                              </span>
                            )}
                          </div>
                          {/* Kayıtlı fiyatlar */}
                          {(() => {
                            const kayitli = [
                              ...(parseFloat(product.satisFiyati) > 0 ? [{ key: "__genel", ad: "Genel", pb: alisPbKodu({ alisParaBirimi: product.satisParaBirimi }), fiyat: parseFloat(product.satisFiyati) }] : []),
                              ...grupKurallari.map((k) => ({ key: k.deger, ad: (satisGruplari.find((g) => g.id === k.deger) || {}).ad || k.etiket || k.deger, pb: k.paraBirimi || "TRY", fiyat: k.fiyat, kuralId: k.id })),
                            ];
                            if (kayitli.length === 0) return <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Henüz fiyat girilmedi.</div>;
                            return (
                              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, background: "#fff", maxWidth: 560 }}>
                                <tbody>
                                  {kayitli.map((r) => {
                                    const grupKaydi = r.key === "__genel" ? null : satisGruplari.find((g) => g.id === r.key);
                                    const oneri = oneriHesapla(r.pb, grupKaydi);
                                    const fark = oneri > 0 ? Math.round(((r.fiyat / oneri) - 1) * 100) : null;
                                    // Grubun para birimi sonradan değiştiyse kayıtlı fiyat eski birimde kalır — söylenmeli.
                                    const grupPb = r.key === "__genel" ? r.pb : ((satisGruplari.find((g) => g.id === r.key) || {}).paraBirimi || "TRY");
                                    const birimUyusmaz = grupPb !== r.pb;
                                    return (
                                      <tr key={r.key} data-fiyat-grubu-satir={r.key} style={{ borderBottom: "1px solid var(--erp-border-2)" }}>
                                        <td style={{ padding: "4px 8px", fontWeight: 700 }}>
                                          {r.ad}
                                          {birimUyusmaz && (
                                            <span data-birim-uyusmaz={r.key} style={{ fontSize: 10, marginLeft: 6, color: "var(--erp-void)", fontWeight: 700 }}>
                                              grup artık {PB_SIMGE[grupPb]} — fiyat {PB_SIMGE[r.pb]} ile kayıtlı, "Öneriye eşitle" ile yenileyin
                                            </span>
                                          )}
                                        </td>
                                        {/* RAKAMLA DÜZENLE (v1.597.0 — kullanıcı: "rakam girerek de olsun"): kutudan çıkınca kaydeder. */}
                                        <td className="mono" data-grup-mevcut={r.key} style={{ padding: "4px 8px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>
                                          <input type="number" min="0" step="any" data-grup-fiyat-kutu={r.key} key={`${r.key}-${r.fiyat}`} defaultValue={r.fiyat}
                                            onBlur={(e) => { const v = parseFloat(e.target.value); if (v > 0 && Math.abs(v - r.fiyat) > 0.0001) kaydet(r.key, r.pb, v); }}
                                            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                                            style={{ width: 84, padding: "2px 6px", fontSize: 12, textAlign: "right", fontWeight: 700, border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)" }} />
                                          {" "}{PB_SIMGE[r.pb] || r.pb}
                                        </td>
                                        <td className="mono" style={{ padding: "4px 8px", textAlign: "right", fontSize: 11, color: "var(--erp-text-3)", whiteSpace: "nowrap" }}>
                                          öneri {para(oneri, r.pb)}
                                          {/* GRUP KÂR MARJI (v1.597.0): grup satırında düzenlenir, Tanımlar'a yazılır; boşsa ürünün kârı. */}
                                          {grupKaydi && onFiyatGrubuMarj && (
                                            <label title="Bu grubun kâr marjı (%) — öneri tam maliyetten bu marjla hesaplanır; boşsa ürünün kendi kârı" style={{ marginLeft: 6, display: "inline-flex", alignItems: "center", gap: 2 }}>
                                              kâr %
                                              <input type="number" min="0" max="99" step="any" data-fg-marj={r.key} key={`marj-${r.key}-${grupKaydi.marj ?? ""}`} defaultValue={grupKaydi.marj ?? ""}
                                                placeholder={String(product.karMarji != null ? product.karMarji : 30)}
                                                onBlur={(e) => { const v = e.target.value === "" ? null : parseFloat(e.target.value); if ((v ?? null) !== (grupKaydi.marj ?? null)) onFiyatGrubuMarj(r.key, v); }}
                                                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                                                style={{ width: 46, padding: "1px 4px", fontSize: 11, textAlign: "right", fontWeight: 700, border: "1px solid var(--erp-border)", borderRadius: "var(--erp-r-sm)" }} />
                                            </label>
                                          )}
                                        </td>
                                        <td style={{ padding: "4px 8px", textAlign: "right", fontSize: 11, fontWeight: 700,
                                          color: fark == null || fark === 0 ? "var(--erp-text-3)" : fark < 0 ? "var(--erp-void)" : "var(--erp-ok)" }}>
                                          {fark == null ? "" : `${fark > 0 ? "+" : ""}%${fark}`}
                                        </td>
                                        <td style={{ padding: "4px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                          <button type="button" className="btn-ghost" data-fiyat-uygula={r.key} title="Öneriye eşitle"
                                            onClick={() => kaydet(r.key, grupPb, oneriHesapla(grupPb, grupKaydi))} style={{ fontSize: 11, padding: "2px 8px" }}>Öneriye eşitle</button>
                                          {r.kuralId && <SilOnayButonu onConfirm={() => fiyatKuraliSil(r.kuralId)} boyut={11} baslikNormal={`${r.ad} fiyatı silinsin mi?`} />}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            );
                          })()}
                          <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 4 }}>
                            Kırmızı: kayıtlı fiyat önerinin altında. Gruba atanmış cariye kesilen fişte fiyat kendiliğinden gelir; farklı para biriminde çalışan cariye kurla çevrilir.
                          </div>
                        </div>
                      );
                    })()}
                  </>);
                })()}
              </div>
            );
          })()}
        </div>
      )}
        </div>
      )}

      {cardTab === "kodlar" && (() => {
        // BU ÜRÜNE UYGULANAN alanlar: genel + kendi tipi. Başka tipin alanı burada çıkmıyor —
        // taban stoğunun alanları deride görünseydi, ekran doldurulamayacak kutularla dolardı.
        const alanlar = urunOzelKodAlanlari(product, tanimlarOzelKodAlanlari);
        const tipMetni = product.malzemeTipi || product.mamulTipi || "";
        // YENİ ALANIN KAPSAMI ÜRÜNÜN KENDİ TİPİNDEN geliyor: burada açılan bir alan "bu ürüne
        // benzeyenlere" ait olmalı. Tipi olmayan üründe alan GENEL açılıyor.
        const kapsamTuru = product.kategori === "Mamul" ? "mamul" : "malzeme";
        const kapsamAd = product.kategori === "Mamul" ? (product.mamulTipi || "") : (product.malzemeTipi || "");
        const eklenecekKapsam = kapsamAd ? kapsamTuru : "genel";
        return (
        <div style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>Özel Kodlar</span>
            <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
              {tipMetni ? `Genel alanlar + "${tipMetni}" tipine özel alanlar` : "Genel alanlar"}
            </span>
            {/* YERİNDE ALAN AÇMA — stok açılış formunda vardı, kartta yoktu (7l'de açık bırakılmıştı).
                Aynı işi iki ekrandan birinde yapabilmek, "hangi ekranda ne yapabiliyorum" diye
                hatırlamayı gerektiriyordu. */}
            {yeniKodAlaniGiris ? (
              <span style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: "auto", flexWrap: "wrap" }}>
                {/* MEVCUT ALANLARDAN SEÇ (v1.596.0 — kullanıcı: "özel kod eklerken eklenmişlerden göster, onlardan ekleyelim,
                    yoksa yeni açalım"): başka tiplerde tanımlı alan adları (bu üründe görünmeyenler) listede. Seçilince
                    v1.636.0'dan beri YENİ alan açılmaz: o alan bu ürünün tipine de bağlanır (008 ozelKodAlaniAdla), değerler
                    tek alanda toplanır. Listede yoksa sağdaki kutuya yeni ad yazılır. */}
                {(() => {
                  const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
                  const mevcutAdlar = new Set(alanlar.map((a) => nrm(a.ad)));
                  const secenekler = Array.from(new Set((tanimlarOzelKodAlanlari || []).map((a) => a.ad).filter((ad) => ad && !mevcutAdlar.has(nrm(ad)))))
                    .sort((a, b) => a.localeCompare(b, "tr"));
                  if (!secenekler.length) return null;
                  return (
                    <select data-ozel-kod-mevcut="1" value="" title="Başka tipte tanımlı alanlardan seç — alan bu ürünün tipine de bağlanır"
                      onChange={(e) => {
                        const ad = e.target.value; if (!ad) return;
                        const id = onYeniOzelKodAlani && onYeniOzelKodAlani(ad, eklenecekKapsam, kapsamAd);
                        if (!id) { showToast("Alan eklenemedi"); return; }
                        setYeniKodAlaniGiris(false); setYeniKodAlaniAdi("");
                        showToast(eklenecekKapsam === "genel" ? `"${ad}" genel alan — her üründe görünür` : `"${ad}" alanı "${kapsamAd}" tipine de bağlandı`);
                      }}
                      style={{ ...inputStyle, width: 170, padding: "5px 8px", fontSize: 12 }}>
                      <option value="">Mevcut alanlardan seç…</option>
                      {secenekler.map((ad) => <option key={ad} value={ad}>{ad}</option>)}
                    </select>
                  );
                })()}
                <input
                  autoFocus
                  value={yeniKodAlaniAdi}
                  onChange={(e) => setYeniKodAlaniAdi(e.target.value)}
                  placeholder="Örn. Taban"
                  style={{ ...inputStyle, width: 150, padding: "5px 8px", fontSize: 12 }}
                />
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: "5px 8px" }}
                  onClick={() => {
                    const ad = yeniKodAlaniAdi.trim();
                    if (!ad) return;
                    const id = onYeniOzelKodAlani && onYeniOzelKodAlani(ad, eklenecekKapsam, kapsamAd);
                    if (!id) { showToast("Alan eklenemedi"); return; }
                    setYeniKodAlaniGiris(false);
                    setYeniKodAlaniAdi("");
                    showToast(eklenecekKapsam === "genel"
                      ? `"${ad}" genel alan olarak eklendi — her üründe görünür`
                      : `"${ad}" yalnız "${kapsamAd}" tipinde görünür`);
                  }}
                >
                  <Check size={13} />
                </button>
                <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniKodAlaniGiris(false); setYeniKodAlaniAdi(""); }}>
                  <X size={13} />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setYeniKodAlaniGiris(true)}
                className="btn-ghost"
                style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12, fontWeight: 600, color: "var(--erp-info)", display: "flex", alignItems: "center", gap: 4 }}
                title={kapsamAd
                  ? `Yeni alan "${kapsamAd}" tipine ait olur`
                  : "Bu ürünün tipi yok — yeni alan GENEL olur, her üründe görünür"}
              >
                <Plus size={13} /> Alan Ekle
              </button>
            )}
          </div>
          {alanlar.length === 0 && !yeniKodAlaniGiris && (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 6 }}>
              {kapsamAd
                ? `"${kapsamAd}" tipine ve genele tanımlı alan yok.`
                : "Henüz alan yok."}
            </div>
          )}
          {/* Değerler yalnız DÜZENLEME modunda yazılıyor; alan EKLEME her zaman açık, çünkü bu bir
              TANIM değişikliği, ürünün kendi kaydı değil. */}
          {alanlar.length > 0 && !showEdit && (
            <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginBottom: 6 }}>
              Değer girmek için üstteki Düzenle'yi kullanın.
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 8 }}>
            {alanlar.map((alan) => (
              <label key={alan.id} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <span style={{ fontSize: 13, color: "var(--erp-text-2)", fontWeight: 600 }}>
                  {alan.ad}
                  {/* Genel mi tipe özel mi — aynı adlı iki alan olabileceği için ayırt edilebilsin. */}
                  {!ozelKodGenelMi(alan) && (
                    <span className="mono" style={{ fontSize: 9, marginLeft: 5, color: "var(--erp-text-3)" }}>{ozelKodKapsamMetni(alan)}</span>
                  )}
                </span>
                {showEdit ? (
                  <AramaliMetin
                    veriAdi="data-ozel-kod-arama"
                    deger={(editForm.ozelKodlar || {})[alan.id] || ""}
                    onDegis={(v) => setEditForm((f) => ({
                      ...f,
                      // Değer ALAN KİMLİĞİNE yazılıyor. Sıraya yazılsaydı, ürünün tipi
                      // değiştiğinde alan listesi de değişeceği için değer başka bir alanda
                      // görünürdü — sessiz ve fark edilmesi zor bir bozulma.
                      ozelKodlar: { ...(f.ozelKodlar || {}), [alan.id]: v },
                    }))}
                    // Öneriler: bu alana DİĞER ürünlerde girilmiş değerler (25 Eylül).
                    oneriler={(tumUrunler || []).filter((u) => u.id !== product.id).map((u) => (u.ozelKodlar || {})[alan.id])}
                    placeholder="Yazın ya da seçin…"
                    stil={{ fontSize: 12, padding: "6px 8px" }}
                  />
                ) : (
                  <span style={{ fontSize: 12, color: "var(--erp-text)", fontWeight: 600, padding: "6px 0" }}>
                    {(product.ozelKodlar || {})[alan.id] || "—"}
                  </span>
                )}
              </label>
            ))}
          </div>
        </div>
        );
      })()}

      {cardTab === "kullanim" && (() => {
        // Bu hammaddeyi kullanan mamuller, reçete satırlarıyla birlikte.
        // Gruplama MAMUL bazında: "Astar Dana hangi modellerde kullanılıyor" sorusu ürün
        // seviyesinde sorulur, satır seviyesinde değil.
        const kullananlar = [];
        (tumUrunler || []).forEach((u) => {
          if (u.id === product.id) return;
          const satirlar = (u.recete || []).filter((r) => r.hammaddeUrunId === product.id);
          if (satirlar.length === 0) return;

          // Aynı mamulde aynı hammadde birden çok kez geçebilir (farklı proses, farklı renk).
          // Renk×beden kombinasyonlarını tek tek listelemek yerine ÖZET veriliyor: kaç model
          // rengi, hangi prosesler, çift başına ne kadar.
          const prosesler = Array.from(new Set(satirlar.map((r) => r.proses || "—")));
          const mamulRenkler = Array.from(new Set(satirlar.map((r) => r.mamulRenk)));
          const miktarlar = Array.from(new Set(satirlar.map((r) => r.miktar)));
          kullananlar.push({
            urun: u, satirSayisi: satirlar.length, prosesler, mamulRenkler,
            miktarMetni: miktarlar.length === 1
              ? `${miktarlar[0]} ${hammaddeBirimi(product.id, tumUrunler, product.birim)}`
              : `${Math.min(...miktarlar)}–${Math.max(...miktarlar)} ${hammaddeBirimi(product.id, tumUrunler, product.birim)}`,
          });
        });
        kullananlar.sort((a, b) => a.urun.ad.localeCompare(b.urun.ad, "tr"));

        return (
          <div>
            <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 12px", lineHeight: 1.6 }}>
              <b>{product.ad}</b> bu ürünlerin reçetesinde kullanılıyor. Hammaddeyi pasife almadan ya da
              birimini değiştirmeden önce buraya bakın — değişiklik hepsini etkiler.
            </p>
            <div style={{ display: "grid", gap: 8 }}>
              {kullananlar.map((k) => (
                <button
                  key={k.urun.id}
                  type="button"
                  onClick={() => onKullanilanUrunAc && onKullanilanUrunAc(k.urun.id)}
                  title="Bu ürünün reçetesini aç"
                  style={{
                    display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left",
                    background: "#fff", border: "1px solid var(--erp-line-soft)", borderLeft: `4px solid ${CAT_COLORS[k.urun.kategori] || "var(--erp-text-3)"}`,
                    borderRadius: "var(--erp-r-md)", padding: 10, cursor: "pointer",
                  }}
                >
                  <ColorSwatch src={k.urun.kapakResmi} editable={false} size={34} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "var(--erp-text)" }}>{k.urun.ad}</span>
                      <KategoriIkonu kategori={k.urun.kategori} size={13} />
                    </span>
                    <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                      {k.prosesler.map((pr) => (
                        <span key={pr} className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "var(--erp-panel-2)", background: prosesRengi(pr), padding: "2px 8px", borderRadius: "var(--erp-r-pill)" }}>
                          <ProsesIkonu proses={pr} tanimlarProsesler={tanimlarProsesler} size={11} />
                          {pr}
                        </span>
                      ))}
                      <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-2)" }}>
                        {k.mamulRenkler.length} renk · çift başına {k.miktarMetni}
                      </span>
                    </span>
                  </span>
                  <ChevronRight size={18} color="var(--erp-text-3)" />
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* BARKODLAR SEKMESİ.
          Kullanıcı: "Stok barkodlarını stok içinde görebileceğimiz sekme yapalım."
          Kodlar varyantların üstünde saklanıyor ama yalnızca etiket basarken görülüyordu.
          Burada renk · beden · kod olarak listeleniyor; koda bakıp "bu hangi ürün" sorusunu
          tersinden cevaplamak da mümkün oluyor. */}
      {isMamul && cardTab === "kapasite" && onKapasiteKaydet && tanimlarTum && (
        <UrunKapasiteBagi product={product} tanimlar={tanimlarTum} cariler={cariler} onKaydet={onKapasiteKaydet} />
      )}
      {cardTab === "teknik" && (
        <div data-teknik-cizim="1" style={{ display: "grid", gap: 14 }}>
          <div style={{ fontSize: 12, color: "var(--erp-text-2)", lineHeight: 1.5 }}>
            Üretimin bu modeli nasıl yapacağını anlatan teknik çizimler ve ölçüler. Kalıpçıya,
            sayacıya ve montaja aynı bilgiyi vermek için; iş emrine de basılabilir.
          </div>

          {/* ÇİZİMLER — birden çok görsel: kalıp, sayada dikiş yerleri, taban ölçüsü… */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Çizimler</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
              {(product.teknikCizimler || []).map((c, i) => (
                <div key={c.id || i} data-teknik-gorsel={c.id || i}
                  style={{ width: 150, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden", background: "#fff" }}>
                  <img src={c.gorsel} alt={c.baslik || "teknik çizim"}
                    onClick={() => onTeknikCizimAc && onTeknikCizimAc(c)}
                    title="Büyütmek için dokunun"
                    style={{ width: "100%", height: 110, objectFit: "contain", background: "var(--erp-panel)", cursor: "zoom-in", display: "block" }} />
                  <div style={{ padding: "6px 8px", display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      value={c.baslik || ""}
                      data-teknik-baslik={c.id || i}
                      placeholder="Başlık (örn. Kalıp)"
                      onChange={(e) => onTeknikCizimGuncelle(product.id, c.id, { baslik: e.target.value })}
                      style={{ flex: 1, minWidth: 0, border: "none", borderBottom: "1px solid var(--erp-line-soft)", fontSize: 11, padding: "2px 0", background: "transparent" }} />
                    <SilOnayButonu onConfirm={() => onTeknikCizimSil(product.id, c.id)} boyut={11} />
                  </div>
                </div>
              ))}
              {/* Yeni çizim: ColorSwatch zaten galeri/kamera/URL üçlüsünü taşıyor — ayrı bir
                  yükleyici yazmak aynı işi ikinci kez yapmak olurdu. */}
              <div style={{ width: 150 }}>
                <ColorSwatch
                  src=""
                  onUrlSave={(url) => onTeknikCizimEkle(product.id, url)}
                  size={110}
                  baslik="Çizim ekle"
                />
              </div>
            </div>
          </div>

          {/* ÖLÇÜ VE MALZEME NOTLARI — serbest metin; yapı netleşince alanlara bölünecek. */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Teknik detaylar</div>
            <textarea
              value={product.teknikNot || ""}
              data-teknik-not="1"
              onChange={(e) => onTeknikNotChange(product.id, e.target.value)}
              placeholder={"Örn.\n• Taban: 4 mm kauçuk, 38 numara kalıp 265 mm\n• Saya dikişi: 3 mm, çift iğne\n• Astar: deri, jarse takviyeli\n• Kalıp notu: 41 numaradan sonra genişlik +2 mm"}
              rows={8}
              style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", fontSize: 13, lineHeight: 1.6,
                border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "#fff", fontFamily: "inherit", resize: "vertical" }} />
            <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginTop: 4 }}>
              Yazdıkça kaydedilir. Alan yapısı (taban, saya, astar, kalıp…) netleştiğinde ayrı
              kutulara bölünecek — şimdilik serbest yazın.
            </div>
          </div>
        </div>
      )}

      {cardTab === "barkodlar" && (
        <div style={{ display: "grid", gap: 8 }}>
          {/* BARKOD ŞEMASI. Kod SAKLANMIYOR, üç KALICI koddan kuruluyor:
                90 + stok no(4) + renk kodu(4) + [ölçü kodu(2) | asorti kodu(3)]
              Kodlar bir kez atanır ve ürünün/rengin ADI değişse bile değişmez — basılmış etiket
              geçerli kalsın diye. Kullanıcı kodları görür ama değiştiremez. */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12, color: "var(--erp-text-2)" }}>
            <span>Şema: <b className="mono">90 · stok no · renk kodu · ölçü kodu / asorti kodu</b></span>
            <span className="mono" style={{
              background: product.stokNo ? "#EEF4F8" : "var(--erp-hover)", border: "1px solid var(--erp-line)",
              borderRadius: "var(--erp-r-sm)", padding: "1px 6px", fontWeight: 700,
              color: product.stokNo ? "var(--erp-info)" : "var(--erp-warn)",
            }}>
              {product.stokNo ? `stok no ${String(product.stokNo).padStart(4, "0")}` : "stok no atanmamış"}
            </span>
            <span>Kodlar bir kez atanır, ad değişse de değişmez.</span>
            {barkodEksikMi && onBarkodTamamla && (
              // Eski (kodsuz kalmış) ürünler için tek dokunuş: tanımsız renk/ölçü tanımlanır, kod + stok no atanır (v1.579.0).
              <button type="button" className="btn-primary" data-barkod-tamamla="1" style={{ padding: "4px 12px", fontSize: 12 }}
                onClick={() => onBarkodTamamla(product.id)}>
                Barkodları oluştur
              </button>
            )}
          </div>

          {/* SADECE STOK seviyesi — renksiz/bedensiz, ürünün kendi kodu. Depoda model bazında
              okutmak için. */}
          {product.stokNo ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              <span style={{ color: "var(--erp-text-2)" }}>Ürün barkodu (renksiz):</span>
              <span className="mono" style={{ fontWeight: 700, color: "var(--erp-text)" }}>
                {urunBarkoduKur("stok", { stokNo: product.stokNo })}
              </span>
              <button
                className="btn-ikon"
                title="Ürün barkodunu bas (6×4 cm)"
                onClick={() => etiketYazdir([`
                  <div style="font-size:20px;font-weight:700;line-height:1.1">${product.ad}</div>
                  ${barkodSvg(urunBarkoduKur("stok", { stokNo: product.stokNo }), { birim: 2, yukseklik: 30 })}
                `], { genislikMM: 60, yukseklikMM: 40 })}
              >
                <Printer size={12} />
              </button>
            </div>
          ) : null}

          {/* ASORTİ BARKODLARI (v1.579.0 — kullanıcı: "Sadece asorti barkodunu stok içerisinden kullanıcı oluştursun; birden
              fazla asorti olacağı için kullanıcı stok içerisinden asorti barkodları oluştursun"). Eskiden ürünün HER rengi × HER
              tanımlı asorti kendiliğinden listeleniyordu (boyutlu bağcıkta bile "8 li Standart"). Artık ürünün
              `asortiBarkodlari: [{ id, renk, asortiId }]` listesi: "Asorti barkodu ekle" ile renk (ya da bütün renkler) + asorti
              seçilir. Kod aynı şemadan (90 + stok no + renk kodu + asorti kodu) — eskiden basılmış asorti etiketleri okunmaya
              devam eder. Yalnız ürünün bedenleriyle kesişen asortiler seçilebilir. */}
          {(() => {
            const urunRenkleri = Array.from(new Set((product.variants || []).map((v) => v.renk)));
            const urunBedenleri = new Set((product.variants || []).map((v) => v.beden)); // sirasiz-tamam (üyelik)
            const uygunAsortiler = (product.olcuTipi || "Beden") === "Beden"
              ? (asortiler || []).filter((a) => (a.oranlar || []).some((o) => urunBedenleri.has(o.beden))) : [];
            const kayitlar = (product.asortiBarkodlari || []).filter((x) => urunRenkleri.includes(x.renk));
            const ekle = () => {
              const renkler = asortiForm.renk === "__hepsi__" ? urunRenkleri : [asortiForm.renk];
              const mevcut = product.asortiBarkodlari || [];
              const yeniler = renkler.filter((r) => !mevcut.some((x) => x.renk === r && x.asortiId === asortiForm.asortiId))
                .map((r) => ({ id: uid("asb"), renk: r, asortiId: asortiForm.asortiId }));
              // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): 152 urunGuncelle saveStok sonucunu döndürür — reddedilen / henüz gönderilemeyen
              // barkod "oluşturuldu" diye gösterilmez (kayıt ekranda kalır).
              const yazim = yeniler.length ? onUrunGuncelle(product.id, { asortiBarkodlari: [...mevcut, ...yeniler] }) : null;
              // Kod parçaları (stok no, renk kodu, asorti kodu) eksikse tamamlanır — ürün yazımı otursun diye kısa gecikmeyle.
              const asortiKodsuz = (asortiler || []).some((a) => a.id === asortiForm.asortiId && !(a.barkodKodu > 0));
              if (yeniler.length && (barkodEksikMi || asortiKodsuz)) setTimeout(() => { if (barkodTamamlaRef.current) barkodTamamlaRef.current(product.id, true); }, 700);
              if (showToast && !yeniler.length) showToast("Bu asorti barkodları zaten var");
              else if (showToast) Promise.resolve(yazim).then((r) => showToast(yazimSonucIletisi(r, `${yeniler.length} asorti barkodu oluşturuldu`, `${yeniler.length} asorti barkodu`)),
                () => showToast(`${yeniler.length} asorti barkodu SUNUCUYA KAYDEDİLMEDİ`));
              setAsortiForm(null);
            };
            if (uygunAsortiler.length === 0 && kayitlar.length === 0) return null;
            return (
              <div data-asorti-barkodlari="1" style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "var(--erp-panel)", padding: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>Asorti barkodları — sipariş ekranında okutulur</span>
                  {!asortiForm && uygunAsortiler.length > 0 && (
                    <button type="button" className="btn-ghost" data-asorti-barkod-ekle="1" style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 12 }}
                      onClick={() => setAsortiForm({ renk: urunRenkleri[0] || "", asortiId: uygunAsortiler[0].id })}>
                      <Plus size={12} /> Asorti barkodu ekle
                    </button>
                  )}
                </div>
                {asortiForm && (
                  <div data-asorti-barkod-form="1" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
                    <select value={asortiForm.renk} data-asorti-barkod-renk="1" onChange={(e) => setAsortiForm((f) => ({ ...f, renk: e.target.value }))} style={{ ...inputStyle, width: "auto", fontSize: 12, padding: "4px 6px" }}>
                      {urunRenkleri.map((r) => <option key={r} value={r}>{r}</option>)}
                      {urunRenkleri.length > 1 && <option value="__hepsi__">Bütün renkler</option>}
                    </select>
                    <select value={asortiForm.asortiId} data-asorti-barkod-asorti="1" onChange={(e) => setAsortiForm((f) => ({ ...f, asortiId: e.target.value }))} style={{ ...inputStyle, width: "auto", fontSize: 12, padding: "4px 6px" }}>
                      {uygunAsortiler.map((a) => <option key={a.id} value={a.id}>{a.ad} ({(a.oranlar || []).reduce((t, o) => t + (o.oran || 0), 0)} çift)</option>)}
                    </select>
                    <button type="button" className="btn-primary" data-asorti-barkod-olustur="1" style={{ padding: "4px 12px", fontSize: 12 }} onClick={ekle}>Oluştur</button>
                    <button type="button" className="btn-ghost" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => setAsortiForm(null)}>Vazgeç</button>
                  </div>
                )}
                {kayitlar.length === 0 && !asortiForm && (
                  <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Henüz asorti barkodu yok — "Asorti barkodu ekle" ile renk ve asorti seçip oluşturun.</div>
                )}
                <div style={{ display: "grid", gap: 4 }}>
                  {kayitlar.map((x) => {
                    const a = (asortiler || []).find((y) => y.id === x.asortiId);
                    const ilk = (product.variants || []).find((v) => v.renk === x.renk);
                    const renkKod = renkKoduBul(barkodTanimlari, ilk && ilk.renkId, x.renk);
                    const kod = a && product.stokNo && renkKod !== null ? urunBarkoduKur("asorti", { stokNo: product.stokNo, renkKod, asortiKod: a.barkodKodu }) : "";
                    const adet = a ? (a.oranlar || []).reduce((t, o) => t + (o.oran || 0), 0) : 0;
                    return (
                      <div key={x.id} data-asorti-barkod={`${x.renk}|${a ? a.ad : "?"}`} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12 }}>
                        <span className="mono" style={{ fontWeight: 700, color: "var(--erp-text-2)", minWidth: 90 }}>{x.renk}</span>
                        <span>{a ? a.ad : "silinmiş asorti"}</span>
                        <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{adet} çift</span>
                        {kod ? (
                          <span className="mono" style={{ fontSize: 11, color: "var(--erp-info)", background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 6px" }}>{kod}</span>
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>kod bekleniyor (birkaç saniye içinde otomatik atanır)</span>
                        )}
                        {kod && a && (
                          <button className="btn-ikon" title="Bu asortinin barkod etiketini bas (6×4 cm)"
                            onClick={() => etiketYazdir([`
                              <div style="font-size:20px;font-weight:700;line-height:1.1">${product.ad}</div>
                              <div style="font-size:11px">${x.renk} · ${a.ad}</div>
                              ${barkodSvg(kod, { birim: 1, yukseklik: 28 })}
                              <div style="font-size:10px">${(a.oranlar || []).map((o) => `${o.beden}:${o.oran}`).join("  ")}</div>
                              <div style="font-size:11px;font-weight:700">${adet} çift</div>
                            `], { genislikMM: 60, yukseklikMM: 40 })}>
                            <Printer size={12} />
                          </button>
                        )}
                        <SilOnayButonu onConfirm={() => onUrunGuncelle(product.id, { asortiBarkodlari: (product.asortiBarkodlari || []).filter((y) => y.id !== x.id) })}
                          boyut={12} baslikNormal="Bu asorti barkodunu listeden kaldır (basılmış etiket okunmaya devam eder)" baslikOnay="Kaldırılacak — tekrar dokunun" />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* TOPLU BASIM ŞERİDİ: seçim varken görünür. Kopya sayısı depoda işe yarıyor — aynı
              bedenden birden çok kutuya etiket gerekir; her seferinde yeniden seçmek yerine
              bir kez seçip kopya vermek. */}
          {seciliEtiketler.length > 0 && (
            <div data-etiket-serit="1" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
              padding: "6px 10px", marginBottom: 6, background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)" }}>
              <b style={{ fontSize: 12 }}>{seciliEtiketler.length} satır seçili</b>
              <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                Kopya
                <input
                  type="number" min="1" max="20" value={etiketKopya}
                  data-etiket-kopya="1"
                  onChange={(e) => setEtiketKopya(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  style={{ width: 56, padding: "3px 6px" }}
                />
              </label>
              <button
                type="button" className="btn-primary" data-etiket-toplu-bas="1"
                style={{ padding: "4px 12px", fontSize: 12 }}
                onClick={() => bedenEtiketiBas(
                  barkodluVaryantlar.filter((v) => seciliEtiketler.includes(etiketKimlik(v))), etiketKopya)}
              >
                <Printer size={12} /> Seçilenleri bas ({seciliEtiketler.length * etiketKopya} etiket)
              </button>
              <button type="button" className="btn-ghost" style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() => setSeciliEtiketler([])}>Seçimi temizle</button>
            </div>
          )}

          {(product.variants || []).length === 0 ? (
            <EmptyState mesaj="Bu üründe renk/beden yok." />
          ) : (
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead>
                <tr style={{ background: "var(--erp-panel)" }}>
                  {/* İki sütun da "KOD" yazıyordu; hangisinin hangi kod olduğu ancak sırasından
                      anlaşılıyordu. Kodun adı, kodun kendisi kadar önemli — barkodun hangi
                      parçasını doldurduğunu söyleyen tek şey bu. */}
                  <th style={{ fontSize: 10, textAlign: "center", padding: "5px 6px", width: 28 }}>
                    <input
                      type="checkbox"
                      data-etiket-tumu="1"
                      title="Barkodu olan bütün satırları seç"
                      checked={barkodluVaryantlar.length > 0 && seciliEtiketler.length === barkodluVaryantlar.length}
                      onChange={(e) => setSeciliEtiketler(e.target.checked ? barkodluVaryantlar.map(etiketKimlik) : [])}
                    />
                  </th>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }}>{renkBasligi(product).toLocaleUpperCase("tr-TR")}</th>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }}>RENK KODU</th>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }}>ÖLÇÜ</th>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }}>ÖLÇÜ KODU</th>
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }}>BARKOD</th>
                  {/* HARİCİ BARKOD (v1.542.0): kutunun/tedarikçinin etiketi bu bedene bağlanır; okutulunca
                      yandaki kendi barkodumuz gibi tanınır. */}
                  <th style={{ fontSize: 10, textAlign: "left", padding: "5px 8px" }} title="Kutunun ya da tedarikçinin kendi barkodu — okutulunca bu beden olarak tanınır">HARİCİ BARKOD</th>
                  <th style={{ fontSize: 10, textAlign: "right", padding: "5px 8px" }}>STOK</th>
                  <th style={{ fontSize: 10, textAlign: "center", padding: "5px 6px" }}>ETİKET</th>
                </tr>
              </thead>
              <tbody>
                {(product.variants || []).map((v, i) => {
                  const renkKod = renkKoduBul(barkodTanimlari, v.renkId, v.renk);
                  const olcuKod = bedenKoduBul(barkodTanimlari, v.beden, product.olcuTipi);
                  const kod = varyantinBarkodu(product, v, barkodTanimlari);
                  return (
                    <tr key={`${v.renk}|${v.beden}|${i}`} style={{ borderTop: "1px solid var(--erp-head)" }}>
                      <td style={{ padding: "5px 6px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          data-etiket-sec={etiketKimlik(v)}
                          disabled={!kod}
                          title={kod ? "Toplu basıma ekle" : "Barkod kurulamıyor — önce kodları atayın"}
                          checked={seciliEtiketler.includes(etiketKimlik(v))}
                          onChange={(e) => setSeciliEtiketler((o) => (e.target.checked
                            ? [...o, etiketKimlik(v)]
                            : o.filter((x) => x !== etiketKimlik(v))))}
                        />
                      </td>
                      <td style={{ padding: "5px 8px", fontSize: 12 }}>{v.renk}</td>
                      {/* KODLAR GÖRÜNÜR AMA DÜZENLENEMEZ (kullanıcı kararı): kodu elle değiştirmek,
                          basılmış etiketi bir anda yanlış mala bağlar. */}
                      <td className="mono" style={{ padding: "5px 8px", fontSize: 11, color: renkKod === null ? "var(--erp-warn)" : "var(--erp-text-3)" }}
                          title={renkKod === OLCUSUZ_KOD ? "Renksiz stok kartı — 0000 bunun için ayrılmış kod" : undefined}>
                        {renkKod === null ? "—" : String(renkKod).padStart(4, "0")}
                      </td>
                      <td className="mono" style={{ padding: "5px 8px", fontSize: 12 }}>{v.beden || "—"}</td>
                      <td className="mono" style={{ padding: "5px 8px", fontSize: 11, color: olcuKod === null ? "var(--erp-warn)" : "var(--erp-text-3)" }}
                          title={olcuKod === OLCUSUZ_KOD ? "Ölçüsüz stok kartı — 00 bunun için ayrılmış kod" : undefined}>
                        {olcuKod === null ? "—" : String(olcuKod).padStart(2, "0")}
                      </td>
                      <td className="mono" style={{ padding: "5px 8px", fontSize: 12, fontWeight: 700, color: kod ? "var(--erp-text)" : "var(--erp-warn)" }}>
                        {kod || "barkod kurulamıyor"}
                      </td>
                      <td style={{ padding: "3px 8px" }}>
                        <HariciBarkodKutusu
                          urun={product} variant={v} stok={tumUrunler} tanimlar={barkodTanimlari}
                          onKaydet={(yeniKod) => onUrunGuncelle(product.id, { hariciBarkodlar: hariciBarkodAyarla(product.hariciBarkodlar, v.renk, v.beden, yeniKod) })}
                          showToast={showToast}
                        />
                      </td>
                      <td className="mono" style={{ padding: "5px 8px", fontSize: 12, textAlign: "right" }}>{v.miktar || 0}</td>
                      <td style={{ padding: "5px 6px", textAlign: "center" }}>
                        <button
                          className="btn-ikon"
                          data-etiket-bas={etiketKimlik(v)}
                          disabled={!kod}
                          title={kod ? "Bu bedenin etiketini bas (6×4 cm)" : "Barkod kurulamıyor — önce kodları atayın"}
                          onClick={() => bedenEtiketiBas([v], 1)}
                        >
                          <Printer size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {cardTab === "hareketler" && (
        <div>
          {/* Açma/kapama düğmesi KALDIRILDI: sekmeye tıklamak zaten "hareketleri görmek istiyorum"
              demektir. Araya ikinci bir tıklama koymak, kartın en altındayken anlamlıydı —
              orada listeyi katlamak yer kazandırıyordu. Sekmede ise yalnızca engel. */}
          {(() => {
            const tumFisGruplari = hareketleriGrupla(product.hareketler || []);
            const mevcutKaynaklar = Array.from(new Set(tumFisGruplari.map((g) => g.kaynak)));
            const kaynakUygulanmis = hareketKaynakFiltre === "Tümü"
              ? tumFisGruplari
              : tumFisGruplari.filter((g) => g.kaynak === hareketKaynakFiltre);

            const esler = (metin, aranan) =>
              String(metin || "").toLocaleLowerCase("tr-TR").includes(aranan.toLocaleLowerCase("tr-TR"));

            const fisGruplari = kaynakUygulanmis.filter((g) => {
              if (hareketFiltre.fis.trim()) {
                // Fiş kutusu hem fiş numarasında hem sipariş numarasında arar — kullanıcı elindeki
                // numaranın hangisi olduğunu ayırt etmek zorunda kalmasın.
                if (!esler(g.fisNo, hareketFiltre.fis.trim()) && !esler(g.siparisNo, hareketFiltre.fis.trim())) return false;
              }
              if (hareketFiltre.tarih.trim()) {
                const gunMetni = g.tarih ? tarihYaz(g.tarih) : "";
                // Hem "15.08.2026" hem "2026-08-15" biçiminde arama yapılabilsin diye iki gösterim de taranır.
                if (!esler(gunMetni, hareketFiltre.tarih.trim()) && !esler(String(g.tarih).slice(0, 10), hareketFiltre.tarih.trim())) return false;
              }
              if (hareketFiltre.cari.trim()) {
                const unvan = g.cariId ? (((cariler || []).find((c) => c.id === g.cariId) || {}).unvan || "") : "";
                if (!esler(unvan, hareketFiltre.cari.trim())) return false;
              }
              return true;
            });

            // Dipnot: GÖRÜNEN fişlerin net etkisi. Giriş ve çıkış ayrı gösterilir; tek bir "net"
            // sayı, 100 giriş + 100 çıkışı sıfır göstererek hareketliliği gizlerdi.
            const gorunenHareketler = fisGruplari.flatMap((g) => g.hareketler);
            const toplamGiris = gorunenHareketler.filter((h) => h.miktar > 0).reduce((s, h) => s + h.miktar, 0);
            const toplamCikis = gorunenHareketler.filter((h) => h.miktar < 0).reduce((s, h) => s + Math.abs(h.miktar), 0);

            const hFiltreKutusu = (alan, ipucu) => (
              <input
                type="text"
                value={hareketFiltre[alan]}
                onChange={(e) => setHareketFiltre({ ...hareketFiltre, [alan]: e.target.value })}
                placeholder={ipucu}
                className="mono"
                style={{
                  padding: "4px 7px", fontSize: 13, minWidth: 110, flex: "1 1 110px", maxWidth: 190,
                  border: `1px solid ${hareketFiltre[alan].trim() ? "var(--erp-brown)" : "var(--erp-border-2)"}`,
                  background: hareketFiltre[alan].trim() ? "var(--erp-hover)" : "#fff",
                  borderRadius: "var(--erp-r-sm)", boxSizing: "border-box",
                }}
              />
            );

            return (
              <div style={{ marginTop: 8 }}>
                {/* ---- ALAN BAZLI FİLTRE ŞERİDİ ---- */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                  <Search size={13} color="var(--erp-text-3)" style={{ flexShrink: 0 }} />
                  {hFiltreKutusu("fis", "fiş / sipariş no…")}
                  {hFiltreKutusu("tarih", "tarih…")}
                  {hFiltreKutusu("cari", "cari…")}
                  {hareketFiltreAktif && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: 12, padding: "4px 8px" }}
                      onClick={() => setHareketFiltre({ fis: "", tarih: "", cari: "" })}
                    >
                      <X size={12} /> Temizle
                    </button>
                  )}
                </div>

                {/* ---- SÜZÜLEN TOPLAM ---- */}
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", padding: "6px 10px", background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", marginBottom: 10 }}>
                  <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>
                    {hareketFiltreAktif || hareketKaynakFiltre !== "Tümü" ? "SÜZÜLEN TOPLAM" : "TOPLAM"}
                  </span>
                  <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-2)" }}>
                    {fisGruplari.length}
                    {(hareketFiltreAktif || hareketKaynakFiltre !== "Tümü") ? ` / ${tumFisGruplari.length}` : ""} fiş
                  </span>
                  <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-primary)" }}>Giriş: +{Math.round(toplamGiris * 100) / 100}</span>
                  <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)" }}>Çıkış: −{Math.round(toplamCikis * 100) / 100}</span>
                  <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>
                    Net: {Math.round((toplamGiris - toplamCikis) * 100) / 100}
                  </span>
                </div>
                {/* ---- DEFTER / BAKİYE DENETİMİ ----
                    Varyantlardaki miktar bir BAKİYE, hareketler ise DEFTERDİR. İkisi ayrı saklandığı
                    için birbirinden ayrışabilir:
                      · ürün ilk açılırken matrise girilen miktarlar hareket üretmez (açılış bakiyesi),
                      · bir hareket silindiğinde bakiye geri alınmayabilir,
                      · geçmişte hatalı yazılmış tüketimler düzeltilirken iz kalabilir.
                    Fark sessiz kaldığında hangisinin doğru olduğu anlaşılamıyor. Burada ikisi yan yana
                    gösterilir; fark varsa, bakiyeyi DEĞİŞTİRMEDEN eksik hareketi deftere yazan bir
                    düzeltme sunulur — muhasebede doğru olan, bakiyeyi silmek değil kaydı tamamlamaktır. */}
                {(() => {
                  // Denetim TÜM hareketler üzerinden yapılır; ekrandaki süzgeç yalnızca görünümü etkiler.
                  const defterNet = stokYuvarla(
                    (product.hareketler || []).reduce((s, h) => s + (h.miktar || 0), 0)
                  );
                  const bakiye = stokYuvarla(product.variants.reduce((s, v) => s + v.miktar, 0));
                  const fark = stokYuvarla(bakiye - defterNet);
                  if (Math.abs(fark) < 0.000001) return null;
                  return (
                    <div style={{ background: "var(--erp-hover)", border: "1.5px solid #C9A063", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                        <AlertTriangle size={14} color="var(--erp-brown)" />
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-brown)" }}>
                          Kayıtlı stok ile hareket geçmişi tutmuyor
                        </span>
                      </div>
                      <div className="mono" style={{ fontSize: 13, color: "var(--erp-text)", display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 6 }}>
                        <span>Kayıtlı stok: <b>{bakiye}</b> {product.birim}</span>
                        <span>Hareket neti: <b>{defterNet}</b> {product.birim}</span>
                        <span style={{ color: "var(--erp-warn)" }}>Fark: <b>{fark > 0 ? "+" : ""}{fark}</b></span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--erp-text-2)", lineHeight: 1.6, marginBottom: 8 }}>
                        {fark > 0
                          ? "Kayıtlı stok, hareketlerin toplamından fazla. Ürün açılırken girilen başlangıç miktarı hareket üretmemiş olabilir; ya da bir çıkış hareketi silinmiş olabilir."
                          : "Kayıtlı stok, hareketlerin toplamından az. Bir giriş hareketi silinmiş ya da bakiye elle düşürülmüş olabilir."}
                      </div>
                      {onDefterDuzeltmeYaz && (
                        <button
                          className="btn-ghost"
                          style={{ padding: "5px 11px", fontSize: 13, borderColor: "var(--erp-brown)", color: "var(--erp-brown)" }}
                          title="Kayıtlı stoğu DEĞİŞTİRMEZ; farkı açıklayan bir hareket ekler, böylece defter ile bakiye eşitlenir"
                          onClick={() => onDefterDuzeltmeYaz(product.id)}
                        >
                          Farkı açılış hareketi olarak yaz
                        </button>
                      )}
                    </div>
                  );
                })()}

                {mevcutKaynaklar.length > 1 && (
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>
                    {["Tümü", ...mevcutKaynaklar].map((k) => {
                      const aktif = hareketKaynakFiltre === k;
                      const renk = k === "Tümü" ? "var(--erp-text)" : (KAYNAK_RENK[k] || "var(--erp-text-2)");
                      const sayi = k === "Tümü" ? tumFisGruplari.length : tumFisGruplari.filter((g) => g.kaynak === k).length;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setHareketKaynakFiltre(k)}
                          style={{
                            padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 700, cursor: "pointer",
                            border: `1.5px solid ${aktif ? renk : "var(--erp-border)"}`,
                            background: aktif ? alfaEkle(renk, "1A") : "#fff",
                            color: aktif ? renk : "var(--erp-text-2)",
                          }}
                        >
                          {/* ETİKET YÖNE GÖRE.
                              "Üretimden Giriş" SABİT yazıyordu. Mamulde doğru (üretim biter, mal
                              stoğa girer) ama HAMMADDEDE tersi: malzeme üretime ÇIKAR. Kullanıcı
                              astar kartında "üretimden giriş yazıyor, aslında üretime çıkış
                              yapılmış" dedi — etiket hareketin yönüne bakmıyordu.
                              Kategoriye değil, hareketlerin İŞARETİNE bakılıyor: veri ne diyorsa o.
                              İkisi karışıksa yön iddia edilmiyor, sade "Üretim" yazılıyor. */}
                          {k === "Tümü" ? k : kaynakEtiketi(k, tumFisGruplari)} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div style={{ display: "grid", gap: 8 }}>
                {fisGruplari.length === 0 && (
                  <div style={{ padding: "14px 10px", textAlign: "center", fontSize: 12, color: "var(--erp-text-3)" }}>
                    Bu filtreyle eşleşen fiş yok.
                  </div>
                )}
                {fisGruplari.map((g) => {
                  const cariAdi = g.cariId ? ((cariler || []).find((c) => c.id === g.cariId) || {}).unvan : null;
                  const uretimKaynakli = g.kaynak === "Üretim";
                  const gRenkler = Array.from(new Set(g.hareketler.map((h) => h.renk)));
                  // Bedenler küçükten büyüğe (v1.744.6 — sıralanmıyordu: fişte ilk yazılan beden önde çıkıyordu; denetim 17'nin
                  // `v => v.beden` kalıbı bu satırı yakalamıyordu).
                  const gBedenler = bedenSirala(Array.from(new Set(g.hareketler.map((h) => h.beden))));

                  // BİRİM FİYAT VE TUTAR CARİ TARAFINDAN OKUNUR.
                  // Stok hareketi fiyat taşımaz (miktar, renk, beden, kaynak). Aynı fiş numarasına
                  // yazılmış CARİ hareketi ise birim fiyatı, para birimini ve tutarı taşıyor —
                  // `fisYaz` ikisini aynı fiş numarasıyla ve aynı kimlikle yazdığı için eşleşme kesin.
                  // Fiyatı stok hareketine de kopyalamak, aynı bilgiyi iki yerde tutmak olurdu.
                  const fisFiyatlari = (() => {
                    if (!g.fisNo) return null;
                    const eslesen = [];
                    (cariler || []).forEach((c) => {
                      (c.hareketler || []).forEach((h) => {
                        if (h.fisNo !== g.fisNo || h.urunAd !== product.ad) return;
                        // Muhasebe defterinde aynı kalem Genel+Resmi olarak iki kez yazılır; tutarı
                        // çift saymamak için yalnızca Genel alınır.
                        if ((h.defter || "Genel") === "Resmi") return;
                        eslesen.push(h);
                      });
                    });
                    if (eslesen.length === 0) return null;
                    const fiyatlar = Array.from(new Set(eslesen.map((h) => h.birimFiyat).filter((f) => f != null)));
                    const pbler = Array.from(new Set(eslesen.map((h) => h.paraBirimi || "TRY")));
                    return {
                      hareketler: eslesen,
                      birimFiyat: fiyatlar.length === 1 ? fiyatlar[0] : null,
                      sembol: pbler.length === 1 ? (PARA_SEMBOLU[pbler[0]] || pbler[0]) : "",
                      tutar: stokYuvarla(eslesen.reduce((t, h) => t + (h.tutar || 0), 0)),
                      renkFiyati: (renk) => {
                        const alt = eslesen.filter((h) => h.renk === renk);
                        const f = Array.from(new Set(alt.map((h) => h.birimFiyat).filter((x) => x != null)));
                        return {
                          birimFiyat: f.length === 1 ? f[0] : null,
                          tutar: stokYuvarla(alt.reduce((t, h) => t + (h.tutar || 0), 0)),
                        };
                      },
                    };
                  })();
                  const gToplamAdet = stokYuvarla(g.hareketler.reduce((t, h) => t + (h.miktar || 0), 0));
                  // Fiş matrisi VARSAYILAN OLARAK AÇIK. Fişin tek bilgi taşıyan kısmı zaten bu
                  // matris (hangi renk/bedenden ne kadar); kapalıyken kullanıcı her fiş için
                  // ayrıca tıklamak zorunda kalıyor ve başlıkta yalnızca fiş no ile tarih görüyor.
                  // Tıklama artık KAPATMAK için: uzun listede istenmeyen fişler daraltılabilir.
                  const acik = !kapaliFisler.has(g.key);
                  // TEK HÜCRELİ FİŞ (tek renk, tek beden — metre/desi/"Standart" malzeme): matris tek hücreli bir tabloya döner,
                  // bilgi eklemeden satırı uzatır (matris kuralı: değişen boyut beden ise). Eskisi gibi başlık satırında kalır.
                  const tekHucre = gRenkler.length === 1 && gBedenler.length === 1;
                  return (
                    <div
                      key={g.key}
                      style={{
                        background: uretimKaynakli ? "#F0F5EE" : "#fff",
                        border: `1px solid ${uretimKaynakli ? "#8FA888" : "var(--erp-border-2)"}`,
                        borderRadius: "var(--erp-r-md)", overflow: "hidden",
                      }}
                    >
                      <div
                        // Her fiş açılır / kapanır (v1.744.6: tek renkli fiş de matrisle açılıyor).
                        role={tekHucre ? undefined : "button"}
                        tabIndex={tekHucre ? undefined : 0}
                        onClick={tekHucre ? undefined : () => fisKapatToggle(g.key)}
                        onKeyDown={(e) => { if (!tekHucre && (e.key === "Enter" || e.key === " ")) fisKapatToggle(g.key); }}
                        style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "8px 10px", cursor: tekHucre ? "default" : "pointer" }}
                      >
                        {uretimKaynakli && <Hammer size={13} color="var(--erp-primary)" />}
                        {/* FİŞ NUMARASI TIKLANABİLİR (kullanıcı, 10 Eylül) — sipariş kartındaki
                            ile AYNI davranış. Stok hareketini görüp "bu hangi fişten geldi" diye
                            merak eden kullanıcı numarayı elle aramak zorunda kalmasın. */}
                        {g.fisNo && (onFiseGitNo ? (
                          <button
                            type="button"
                            className="mono"
                            onClick={(e) => { e.stopPropagation(); onFiseGitNo(g.fisNo); }}
                            title={`${g.fisNo} fişini Fişler ekranında aç`}
                            style={{
                              fontSize: 12, fontWeight: 700, background: "none", border: "none",
                              padding: 0, cursor: "pointer", color: "var(--erp-info)", textDecoration: "underline",
                            }}
                          >
                            {g.fisNo}
                          </button>
                        ) : (
                          <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>{g.fisNo}</span>
                        ))}
                        <span aria-hidden="true" style={{ color: "var(--erp-border)" }}>·</span>
                        <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                          {tarihYaz(g.tarih)}
                        </span>
                        <span
                          className="mono"
                          style={{
                            fontSize: 13, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)",
                            background: alfaEkle((KAYNAK_RENK[g.kaynak] || "var(--erp-text-2)"), "22"),
                            color: KAYNAK_RENK[g.kaynak] || "var(--erp-text-2)",
                          }}
                        >
                          {/* Rozette de aynı ad: süzgeçte "Alış Fişi" yazıp satırda "Satınalma"
                              görmek, ikisinin farklı şeyler olduğunu düşündürüyordu. */}
                          {kaynakEtiketi(g.kaynak, [g])}
                        </span>
                        {g.siparisNo && <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-3)" }}>{g.siparisNo}</span>}
                        {cariAdi && <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>· {cariAdi}</span>}

                        {/* TEK RENKLİ FİŞİN KAPALI ÖZETİ. Önce tek renkli fiş hep bu satır içi beden:miktar rozetleriyle
                            çiziliyordu, tablo yalnız çok renkli fişte açılıyordu. v1.744.6 (kullanıcı, 3 Kasım: "listeler
                            matris olsun"; matris kuralı): açık fiş — tek renkli de — aşağıdaki matrisle çizilir; rozetler
                            yalnız fiş KAPATILINCA tek satırlık özet olarak kalır. */}
                        {gRenkler.length === 1 && (!acik || tekHucre) && (
                          <span style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                            <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-2)" }}>{olcuGoster(gRenkler[0])}</span>
                            {gBedenler.map((b) => {
                              const eslesenler = g.hareketler.filter((x) => x.renk === gRenkler[0] && x.beden === b);
                              if (eslesenler.length === 0) return null;
                              const toplam = stokYuvarla(eslesenler.reduce((t, x) => t + x.miktar, 0));
                              return (
                                <span
                                  key={b}
                                  className="mono"
                                  title={eslesenler.length > 1 ? `${eslesenler.length} hareketin toplamı` : undefined}
                                  style={{ display: "inline-flex", alignItems: "baseline", gap: 3, fontSize: 13 }}
                                >
                                  <span style={{ color: "var(--erp-text-3)" }}>{olcuGoster(b)}</span>
                                  <span style={{ fontWeight: 700, color: toplam < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                    {toplam > 0 ? "+" : ""}{toplam}
                                  </span>
                                </span>
                              );
                            })}
                          </span>
                        )}
                        {/* SAĞDA ÖZET: birim fiyat · toplam adet · toplam tutar.
                            Fişin ne kadarlık bir iş olduğu, matristeki sayıları toplamadan görünmüyordu. */}
                        <span className="mono" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
                          {fisFiyatlari && fisFiyatlari.birimFiyat != null && (
                            <span style={{ color: "var(--erp-text-2)" }}>
                              br. {fisFiyatlari.birimFiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {fisFiyatlari.sembol}
                            </span>
                          )}
                          <span style={{ fontWeight: 700, color: gToplamAdet < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                            {gToplamAdet > 0 ? "+" : ""}{gToplamAdet} {product.birim || ""}
                          </span>
                          {fisFiyatlari && (
                            <span style={{ fontWeight: 700, color: "var(--erp-text)" }}>
                              {fisFiyatlari.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {fisFiyatlari.sembol}
                            </span>
                          )}
                        </span>
                        <span style={{ display: "flex", alignItems: "center", gap: 8 }} onClick={(e) => e.stopPropagation()}>
                          {/* Fişin silinmesi sunucuda fiş İPTALİDİR; silme yetkisi olmayana çizilmez (v1.744.44, 094). */}
                          {!fisIptalGizliMi() && <SilOnayButonu
                            onConfirm={() => g.hareketler.forEach((h) => onRemoveHareketGlobal(h.id))}
                            baslikNormal="Bu fişin tüm hareketlerini sil"
                            boyut={12}
                          />}
                        </span>
                        {/* Ok her açılabilen fişte (v1.744.6): tek renkli çok bedenli fiş de matrisle açılıp kapanıyor. */}
                        {tekHucre ? null : acik
                          ? <ChevronDown size={15} color="var(--erp-text-3)" />
                          : <ChevronRight size={15} color="var(--erp-text-3)" />}
                      </div>
                      {acik && !tekHucre && (
                      <div style={{ padding: "0 10px 10px", overflowX: "auto" }}>
                        <table className="matris-tablo" data-stok-fis-matris={g.key} style={{ width: "auto", minWidth: "100%" }}>
                          <thead>
                            <tr>
                              <th style={{ fontSize: 13 }}>{matrisKoseBasligi(gRenkler, gBedenler, renkBasligi(product), product.olcuTipi || "Beden")}</th>
                              {gBedenler.map((b) => (
                                <th key={b} className="mono" style={{ fontSize: 13, textAlign: "center" }}>{olcuGoster(b, "Miktar")}</th>
                              ))}
                              {/* Renk satırının kendi toplamı ve fiyatı: çok renkli fişte "bu renkten
                                  kaç adet, kaça" sorusu matristen tek tek toplanarak cevaplanıyordu. */}
                              <th className="mono" style={{ fontSize: 13, textAlign: "right", borderLeft: "1px dashed var(--erp-line)", paddingLeft: 8 }}>Toplam</th>
                              {fisFiyatlari && <th className="mono" style={{ fontSize: 13, textAlign: "right", paddingLeft: 8 }}>Br. Fiyat</th>}
                              {fisFiyatlari && <th className="mono" style={{ fontSize: 13, textAlign: "right", paddingLeft: 8 }}>Tutar</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {gRenkler.map((r) => (
                              // Fiş matrisi: satır, o fişin KAYNAĞININ rengiyle işaretlenir
                              // (Üretim zeytin, Satınalma taba, Satış mavi, Manuel mürdüm) —
                              // stok ekstresindeki kaynak rozetleriyle aynı dil.
                              <tr key={r} style={kaynakRenkStili(g.kaynak)}>
                                <td style={{ fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", padding: "3px 6px" }}>
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                    <ColorSwatch src={(product.renkResimleri || {})[r] || product.kapakResmi} editable={false} size={28} />
                                    {olcuGoster(r)}
                                  </span>
                                </td>
                                {gBedenler.map((b) => {
                                  // Aynı fişte AYNI renk/beden için birden fazla hareket olabilir
                                  // (üretim tüketiminde her mamul beden ayrı satır yazar). `find` ile
                                  // yalnızca ilkini göstermek, hücreyi olduğundan küçük gösterirdi.
                                  const eslesenler = g.hareketler.filter((x) => x.renk === r && x.beden === b);
                                  const toplam = Math.round(eslesenler.reduce((s, x) => s + x.miktar, 0) * 1000) / 1000;
                                  const fazlaVar = eslesenler.some((x) => x.fazlaGonderim);
                                  return (
                                    <td key={b} style={{ textAlign: "center" }}>
                                      {eslesenler.length > 0 ? (
                                        <span
                                          className="mono"
                                          title={[
                                            fazlaVar ? "Sipariş miktarının üzerinde gönderildi" : null,
                                            eslesenler.length > 1 ? `${eslesenler.length} hareketin toplamı: ${eslesenler.map((x) => x.miktar).join(" + ")}` : null,
                                          ].filter(Boolean).join(" · ") || undefined}
                                          style={{
                                            fontSize: 12, fontWeight: 700,
                                            color: toplam < 0 ? "var(--erp-warn)" : "var(--erp-primary)",
                                          }}
                                        >
                                          {toplam > 0 ? "+" : ""}{toplam}
                                          {eslesenler.length > 1 && (
                                            <span style={{ fontSize: 11, fontWeight: 400, color: "var(--erp-text-3)" }}> ({eslesenler.length})</span>
                                          )}
                                          {fazlaVar && " ⚠"}
                                        </span>
                                      ) : (
                                        <span className="mono" style={{ fontSize: 12, color: "var(--erp-border)" }}>—</span>
                                      )}
                                    </td>
                                  );
                                })}
                                {(() => {
                                  const renkToplam = stokYuvarla(g.hareketler.filter((x) => x.renk === r).reduce((t, x) => t + (x.miktar || 0), 0));
                                  const rf = fisFiyatlari ? fisFiyatlari.renkFiyati(r) : null;
                                  return (
                                    <>
                                      <td className="mono" style={{ fontSize: 12, fontWeight: 700, textAlign: "right", borderLeft: "1px dashed var(--erp-line)", padding: "3px 8px", color: renkToplam < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                        {renkToplam > 0 ? "+" : ""}{renkToplam}
                                      </td>
                                      {fisFiyatlari && (
                                        <td className="mono" style={{ fontSize: 12, textAlign: "right", padding: "3px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>
                                          {rf.birimFiyat == null ? "karışık" : `${rf.birimFiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${fisFiyatlari.sembol}`}
                                        </td>
                                      )}
                                      {fisFiyatlari && (
                                        <td className="mono" style={{ fontSize: 12, fontWeight: 600, textAlign: "right", padding: "3px 8px", whiteSpace: "nowrap" }}>
                                          {rf.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {fisFiyatlari.sembol}
                                        </td>
                                      )}
                                    </>
                                  );
                                })()}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      )}
                    </div>
                  );
                })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {cardTab === "fiyat" && (() => {
        const renkSecenekleriFk = Array.from(new Set(product.variants.map((v) => v.renk)));

        const uygunGruplar = (tanimlarFiyatGruplari || []).filter((g) => g.tip === fkTip);
        const uygunCariler = (cariler || []).filter((c) =>
          !c.pasif && (c.tip === (fkTip === "Alış" ? "Tedarikçi" : "Müşteri") || c.tip === "Her İkisi")
        );
        const kurallarGorunen = (product.fiyatKurallari || []).filter((k) => k.tip === fkTip);
        return (
          <div>
            <p style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "0 0 14px" }}>
              Bu ürünün fiyatı renk, beden, fiyat grubu ya da tekil bir cariye göre farklılaştırılabilir. En
              spesifik kural kazanır: Cariye özel &gt; Fiyat grubu &gt; Renk+Beden &gt; Renk &gt; Beden &gt; Genel fiyat.
            </p>

            {/* SON ALIŞ FİYATLARI (kullanıcı, 12 Eylül): karttaki alış fiyatı ile GERÇEKLEŞEN alışlar
                yan yana — fark % ile. Kaynak cari hareketleri (bkz. sonAlisFiyatlari); ayrı bir kayıt
                tutulmuyor, fiş silinince liste kendiliğinden düzeliyor. */}
            {(() => {
              const gorunenAlislar = sonAlisFiyatlari(cariler, product, { sinir: 10, stok: tumUrunler });
              // 7b-1 (17 Aralık, M7b1-fk): 075 `sonAlisFiyatlari` fiyatı olmayan satırı atar; maskeli okumada birim fiyatı GİZLİ alış da
              // böylece listeden düşüp bir önceki görünen alış "son alış" sanılırdı. Gizli satırlar burada ayrıca eklenir, fiyatı "gizli".
              const onEkAF = `${fisOnEki("Alış")}-`;
              const gizliAlislar = [];
              (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
                if (!h || !h.fisNo || !String(h.fisNo).startsWith(onEkAF)) return;
                if (!(hareketEkAlanGizliMi(h, "birimFiyat") || hareketEkAlanGizliMi(h, "hamBirimFiyat"))) return;
                if (hareketUrunKimligi(h, tumUrunler) !== String(product.id)) return;
                gizliAlislar.push({ tarih: h.tarih || "", zaman: h.zaman || "", cariId: c.id, cariAd: c.unvan || "", fisNo: h.fisNo,
                  renk: h.renk || "", beden: h.beden || "", miktar: h.miktar || 0, birim: h.birim || "", fiyat: null, gizli: true,
                  paraBirimi: h.kalemParaBirimi || h.paraBirimi || "TRY" });
              }));
              const alislar = gizliAlislar.length
                ? [...gorunenAlislar, ...gizliAlislar].sort((a, b) => (b.tarih + b.zaman).localeCompare(a.tarih + a.zaman)).slice(0, 10)
                : gorunenAlislar;
              // 7b-1: kartın alış fiyatı da gizli olabilir (7-0b-1 maskeli ürün okuması) — "kart: 0" yazılmaz, fark hesaplanmaz.
              const kartGizli = (product.alisFiyati === undefined || product.alisFiyati === null)
                && ["alis_fiyati", "alisFiyati", "ek.alisFiyati"].some((a) => gizliAlanKumesi(product).has(a));
              const kartFiyati = kartGizli ? NaN : (product.alisFiyati || 0);
              const kartPB = paraKoduna(product.alisParaBirimi) || "TRY";
              return (
                <div data-son-alislar={alislar.length} style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: "10px 12px", marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <b style={{ fontSize: 12 }}>Son alış fiyatları</b>
                    <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>gerçekleşen alış fişlerinden · karttaki alış fiyatıyla fark</span>
                    <span className="mono" style={{ marginLeft: "auto", fontSize: 11, color: "var(--erp-text-2)" }}>
                      kart: {kartGizli ? GIZLI_HUCRE : <>{kartFiyati.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[kartPB] || kartPB}</>}
                    </span>
                  </div>
                  {alislar.length === 0 ? (
                    <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Bu ürün için henüz alış fişi yok.</div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          {["Tarih", "Tedarikçi", "Fiş", renkBasligi(product), "Ölçü", "Miktar", "Fiyat", "Kart farkı"].map((b, i) => (
                            <th key={b} style={{ fontSize: 10, color: "var(--erp-text-2)", padding: "2px 6px", textAlign: i >= 5 ? "right" : "left" }}>{b}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {alislar.map((a, i) => {
                          // 7b-1: gizli alışta ya da gizli kart fiyatında fark hesaplanmaz (NaN > 0 yanlış → fark null).
                          const ayniBirim = !a.gizli && a.paraBirimi === kartPB && kartFiyati > 0;
                          const fark = ayniBirim ? Math.round(((a.fiyat - kartFiyati) / kartFiyati) * 1000) / 10 : null;
                          return (
                            <tr key={`${a.fisNo}-${i}`} data-son-alis-satir={a.fisNo} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px" }}>{a.tarih}</td>
                              <td style={{ fontSize: 11, padding: "3px 6px" }}>{a.cariAd}</td>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px" }}>{a.fisNo}</td>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px" }}>{a.renk}</td>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px" }}>{a.beden}</td>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px", textAlign: "right" }}>{a.miktar} {a.birim}</td>
                              <td className="mono" style={{ fontSize: 12, padding: "3px 6px", textAlign: "right", fontWeight: 700 }}>
                                {a.gizli ? GIZLI_HUCRE : <>{a.fiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[a.paraBirimi] || a.paraBirimi}</>}
                              </td>
                              <td className="mono" style={{ fontSize: 11, padding: "3px 6px", textAlign: "right", fontWeight: 700,
                                color: fark == null ? "var(--erp-text-3)" : fark > 0 ? "var(--erp-warn)" : fark < 0 ? "var(--erp-primary)" : "var(--erp-text-2)" }}
                                title={fark == null ? "Para birimi karttan farklı — fark hesaplanmadı" : "Gerçekleşen fiyat − kart fiyatı"}>
                                {fark == null ? (a.gizli || kartGizli ? GIZLI_HUCRE : "—") : `${fark > 0 ? "+" : ""}${fark.toLocaleString("tr-TR")}%`}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                  {/* KİMLİKSİZ ESKİ ALIŞLAR (v1.744.83, 075 `kimliksizAlislar`): adı bu kartla aynı ama ürün kimliği çözülemeyen alış satırları
                      bu karta BAĞLANMAZ (son alışa ve maliyete girmez) — belirsizlik burada açıkça görünür, tahminle bağ kurulmaz. */}
                  {(() => {
                    const kimliksiz = kimliksizAlislar(cariler, tumUrunler, product);
                    if (!kimliksiz.length) return null;
                    const ayniAdli = kimliksiz[0].ayniAdliKart || 0;
                    return (
                      <div data-kimliksiz-alis={kimliksiz.length} style={{ marginTop: 8, fontSize: 11, color: "var(--erp-warn)", lineHeight: 1.4 }}>
                        {kimliksiz.length} eski alış kaydı bu adı taşıyor ama ürün kimliği yok — bu karta bağlanmadı (son alış ve maliyete girmiyor)
                        {ayniAdli > 1 ? `; bu adla ${ayniAdli} kart var` : ""}: {kimliksiz.slice(0, 5).map((a) => `${a.fisNo}${a.fiyat != null ? ` (${a.fiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[a.paraBirimi] || a.paraBirimi})` : ""}`).join(", ")}{kimliksiz.length > 5 ? " …" : ""}
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
              {["Satış", "Alış"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setFkTip(t); setFkParaBirimi(fkPbVarsayilan(t)); setFkKutuPb({}); setFkTumuTek(undefined); setFkTumuPb(null); setFkGrupPb({}); }}
                  style={{
                    padding: "5px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                    border: `1.5px solid ${fkTip === t ? (t === "Alış" ? "var(--erp-brown)" : "var(--erp-info)") : "var(--erp-border)"}`,
                    background: fkTip === t ? (t === "Alış" ? "#8A5A3822" : "#3D6B8A22") : "#fff",
                    color: fkTip === t ? (t === "Alış" ? "var(--erp-brown)" : "var(--erp-info)") : "var(--erp-text-2)",
                  }}
                >
                  {t} Fiyatı ({fiyatYazi(t === "Alış" ? (product.alisFiyati || 0) : (product.satisFiyati || 0))} {PARA_SEMBOLU[kartPb(t)] || kartPb(t)} genel)
                </button>
              ))}
            </div>

            {/* HANGİ TARAF DÜZENLENİYOR (v1.578.0 — kullanıcı: "Alış ve satış fiyatları farklı olacak, sanki aynı yazıyor
                gibi"). Kurallar zaten tipe göre ayrı (fiyatBul `k.tip === tip`), ama panel hangi tarafın fiyatını yazdığını
                söylemiyordu; gruplar iki tarafta ortak olunca "aynı" sanılıyordu. Panel artık tarafın renginde çerçeveli ve
                başlıkta "ALIŞ / SATIŞ fiyatları" yazıyor; grup satırında öbür tarafın fiyatı bilgi olarak görünür. */}
            <div data-fk-panel-tip={fkTip} style={{ background: "var(--erp-panel)", border: `2px solid ${fkTip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)"}`, borderRadius: "var(--erp-r-md)", padding: 14, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: fkTip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)" }}>
                  {fkTip === "Alış" ? "ALIŞ" : "SATIŞ"} fiyatları — özel fiyat ekle
                </span>
                <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Burada yazılan yalnız {fkTip.toLocaleLowerCase("tr-TR")} fiyatıdır; {fkTip === "Alış" ? "satış" : "alış"} fiyatı üstteki sekmeden ayrı girilir.</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                {[
                  { key: "renkBeden", label: "Renk + Beden" },
                  { key: "fiyatGrubu", label: "Fiyat Grubuna Göre" },
                  { key: "cari", label: "Tekil Cariye Özel" },
                ].map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    onClick={() => setFkKapsam(k.key)}
                    style={{
                      padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
                      border: `1.5px solid ${fkKapsam === k.key ? "var(--erp-purple)" : "var(--erp-border)"}`,
                      background: fkKapsam === k.key ? "#6B4E8A1A" : "#fff",
                      color: fkKapsam === k.key ? "var(--erp-purple)" : "var(--erp-text-2)",
                    }}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
                {fkKapsam === "fiyatGrubu" && (
                  uygunGruplar.length > 0 ? (
                    <Field label="Fiyat Grubu">
                      <select value={fkGrupId} onChange={(e) => setFkGrupId(e.target.value)} style={{ ...inputStyle, minWidth: 160 }}>
                        <option value="">Seçin…</option>
                        {uygunGruplar.map((g) => <option key={g.id} value={g.id}>{g.ad}</option>)}
                      </select>
                    </Field>
                  ) : (
                    <div style={{ fontSize: 11, color: "var(--erp-warn)" }}>
                      Bu tip için tanımlı fiyat grubu yok (Tanımlar → Üretim Tanımları'ndan ekleyin).
                    </div>
                  )
                )}
                {fkKapsam === "cari" && (
                  uygunCariler.length > 0 ? (
                    <Field label={fkTip === "Alış" ? "Tedarikçi" : "Müşteri"}>
                      <select value={fkCariId} onChange={(e) => setFkCariId(e.target.value)} style={{ ...inputStyle, minWidth: 160 }}>
                        <option value="">Seçin…</option>
                        {uygunCariler.map((c) => <option key={c.id} value={c.id}>{c.unvan}</option>)}
                      </select>
                    </Field>
                  ) : (
                    <div style={{ fontSize: 11, color: "var(--erp-warn)" }}>Kayıtlı uygun cari yok.</div>
                  )
                )}
                {/* CARİDE RENK / BEDEN (kullanıcı, 17 Eylül) — isteğe bağlı. Boş bırakılırsa kural
                    o carinin bütün varyantlarını kapsar (eski davranış). Doldurulursa yalnız o
                    renk/bedene işler ve daha özel olduğu için genel cari kuralını geçer. */}
                {fkKapsam === "cari" && fkCariId && (
                  <>
                    <Field label="Renk (hepsi için boş bırakın)" genislik={150}>
                      <select value={fkRenk} data-fk-renk="1" onChange={(e) => setFkRenk(e.target.value)} style={inputStyle}>
                        <option value="">Bütün renkler</option>
                        {renkSecenekleriFk.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </Field>
                    <Field label="Beden (hepsi için boş bırakın)" genislik={150}>
                      <select value={fkBeden} data-fk-beden="1" onChange={(e) => setFkBeden(e.target.value)} style={inputStyle}>
                        <option value="">Bütün bedenler</option>
                        {bedenSirala(Array.from(new Set(product.variants.map((v) => v.beden)))).filter(Boolean)
                          .map((b) => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </Field>
                  </>
                )}
                {(fkKapsam === "fiyatGrubu" || fkKapsam === "cari") && (
                  <>
                    <Field label="Fiyat">
                      <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                        <input type="text" inputMode="decimal" value={fkFiyat} onChange={(e) => setFkFiyat(e.target.value)} placeholder="0,00"
                          data-fk-fiyat="1" className="mono" style={{ ...inputStyle, width: 110, textAlign: "right" }} />
                        <ParaBirimiSecici deger={fkParaBirimi} onDegis={setFkParaBirimi} veri="form" />
                      </span>
                    </Field>
                    <button className="btn-primary" onClick={fiyatKuraliKaydet}><Plus size={14} /> Ekle</button>
                  </>
                )}
              </div>

              {fkKapsam === "renkBeden" && (() => {
                // Tek tek hücre doldurmak yerine, bir SATIRI (renk) ya da SÜTUNU (beden) "Tek fiyat"a
                // kilitleyip, o satır/sütun için TEK bir ortak fiyat girilebilir — kilitli bir satırda/
                // sütunda ayrı ayrı hücre doldurmaya gerek kalmaz, hepsi aynı fiyatı paylaşır.
                const tumRenkler = renkSecenekleriFk;
                const tumBedenler = bedenSirala(Array.from(new Set(product.variants.map((v) => v.beden))));
                const kuralBul = (kapsam, deger) => (product.fiyatKurallari || []).find((k) => k.tip === fkTip && k.kapsam === kapsam && k.deger === deger);

                // FİYAT KUTUSU (v1.481.0): metin kutusu (virgül kabul), 84 px, sağında kuralın KENDİ para
                // birimi — seçili birimden farklıysa turuncu (kaydedilince seçili birime geçer).
                // `uygulanan`: bu kutunun fiyatı satışta EN AZ BİR hücrede geçiyor → kırmızı (v1.485.0).
                // Kullanıcı: "Geçerli olacak fiyat kırmızı olsun, hangisinin geçerli sayıldığı daha rahat
                // anlaşılsın." Ezilen (ör. renk fiyatı varken beden fiyatı) normal renkte kalır.
                const fiyatKutusu = ({ kural, kaydet, veri, vurgu, ipucu, uygulanan }) => {
                  const kPb = kural ? (kural.paraBirimi || kartPb(fkTip)) : (fkKutuPb[veri] || fkParaBirimi);
                  return (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                      <input
                        key={kural ? `${kural.fiyat}|${kPb}` : "bos"}
                        type="text" inputMode="decimal"
                        defaultValue={kural ? fiyatYazi(kural.fiyat) : ""}
                        placeholder={ipucu || "—"}
                        data-fk-uygulanan={uygulanan || (ipucu && !kural) ? "1" : undefined}
                        title={ipucu ? `Boş — satışta ${ipucu} uygulanıyor (renk/ölçü fiyatından)` : undefined}
                        data-fk-hucre={veri}
                        onBlur={(e) => {
                          // KUTUYU BOŞALTMAK = FİYATI SİLMEK (v1.483.0). Kullanıcı: "Renk fiyat girip fiyatı
                          // silsen bile eski fiyatı hatırlıyor." Boş değer "değişiklik yok" sayılıyordu: kural
                          // kayıtta kalıyor, kutu yeniden çizilince eski fiyat geri geliyordu. Artık boş (ya da
                          // 0) bırakılan kutunun kuralı siliniyor — geçmişe "silindi" diye yazılır.
                          if (kural && e.target.value.trim() === "") { fiyatKuraliSil(kural.id); return; }
                          const yeni = fiyatSayisi(e.target.value);
                          if (kural && yeni === 0 && e.target.value.trim() !== "") { fiyatKuraliSil(kural.id); return; }
                          if (!(yeni > 0) || (kural && yeni === kural.fiyat)) return;
                          kaydet(yeni, kPb);
                        }}
                        className={ipucu && !kural ? "mono fk-uygulanan" : "mono"}
                        style={{ width: 84, padding: "4px 6px", fontSize: 13, border: `1px solid ${vurgu ? "#6B4E8A" : "var(--erp-line)"}`, borderRadius: "var(--erp-r-sm)", textAlign: "right",
                          ...(uygulanan ? { color: "var(--erp-void)", fontWeight: 700, background: "var(--erp-void-tint)" } : {}) }}
                      />
                      {/* SATIRIN KENDİ BİRİMİ (v1.575.0): kayıtlı fiyatta değiştirmek kuralı o birimle (aynı rakam) yazar;
                          boş kutuda yazılacak fiyatın birimini seçer. */}
                      <ParaBirimiSecici deger={kPb} veri={veri}
                        onDegis={(pb) => { if (kural) kaydet(kural.fiyat, pb); else setFkKutuPb((x) => ({ ...x, [veri]: pb })); }} />
                    </span>
                  );
                };

                // KUTULARIN VARSAYILANI KAYITLI KURALDAN (v1.482.0). Kullanıcı: "Bedenlere fiyat girildi
                // ... listede beden tek fiyat girildiğinde orada durmalı yine. Renk tek fiyat duruyor.
                // İkisi de işaretli olduğunda mantıkta sorun var." Kutu durumu yalnız ekranda tutuluyordu:
                // beden kutusu varsayılan KAPALI → sekmeye dönünce girilen beden fiyatları kayboluyor
                // (kural duruyor ama kutu görünmüyor); renk kutusu varsayılan AÇIK ve BOŞ → "renk fiyatı
                // bedeni ezecek mi" belirsizdi. Artık:
                //   - kuralı olan kutu işaretli gelir (beden de renk de);
                //   - kuralı olmayan renk kutusu, üründe beden/renk+beden fiyatı varsa KAPALI gelir (o
                //     rengin hücreleri görünür, beden fiyatları hücrelerde yazar); hiç ölçü fiyatı yoksa
                //     eskisi gibi açık (en sık durum: bütün renkler tek fiyat).
                const olcuFiyatiVar = tumBedenler.some((b) => kuralBul("beden", b));
                const renkAcik = (r) => {
                  if (fkTekFiyatRenkler[r] !== undefined) return !!fkTekFiyatRenkler[r];
                  if (kuralBul("renk", r)) return true;
                  if (olcuFiyatiVar || tumBedenler.some((b) => kuralBul("renkBeden", `${r}|${b}`))) return false;
                  return tekFiyatRenkAcikMi(r);
                };
                const bedenAcik = (b) => (fkTekFiyatBedenler[b] !== undefined ? !!fkTekFiyatBedenler[b] : !!kuralBul("beden", b));
                function renkTekFiyatToggle(r) {
                  setFkTekFiyatRenkler((prev) => ({ ...prev, [r]: !renkAcik(r) }));
                }
                function bedenTekFiyatToggle(b) {
                  setFkTekFiyatBedenler((prev) => ({ ...prev, [b]: !bedenAcik(b) }));
                }
                // HÜCREDE GEÇERLİ FİYAT: kutu kapalı/boş olsa da o renk×ölçü satışta hangi fiyatla
                // yazılacak — `fiyatBul` ile (fişin kullandığı fonksiyon), kaynağıyla birlikte.
                const gecerli = (r, b) => fiyatBul(product, r, b, "", fkTip, []);
                // Bir kuralın satışta en az bir hücrede geçip geçmediği (kaynak eşleşmesi).
                const renkUygulaniyor = (r) => tumBedenler.some((b) => gecerli(r, b).kaynak === "Renk");
                const bedenUygulaniyor = (b) => tumRenkler.some((r) => gecerli(r, b).kaynak === "Beden");
                const gecerliYazi = (g) => (g.fiyat > 0 ? `${fiyatYazi(g.fiyat)} ${PARA_SEMBOLU[g.paraBirimi] || g.paraBirimi}` : "");
                // Kutu kapalı ama kural duruyor: kural hâlâ geçerli — gizli kalmasın.
                // Yanında × ile doğrudan silinebilir (v1.483.0) — listeye inmeden.
                const kapaliKuralNotu = (kural) => kural ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <span className="mono" data-fk-kapali-kural="1" title="Kutu kapalı ama bu kural kayıtlı ve geçerli — × ile silin"
                      style={{ fontSize: 10, color: "#B7791F" }}>{fiyatYazi(kural.fiyat)} {PARA_SEMBOLU[kural.paraBirimi || kartPb(fkTip)] || ""} geçerli</span>
                    <button type="button" data-fk-kural-sil={kural.deger} title="Bu fiyatı sil" onClick={() => fiyatKuraliSil(kural.id)}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "var(--erp-danger)", fontSize: 13, lineHeight: 1 }}>×</button>
                  </span>
                ) : null;

                return (
                  <div style={{ overflowX: "auto", maxWidth: "100%" }}>
                    <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ fontSize: 11, textAlign: "left", padding: "4px 8px" }}>{matrisKoseBasligi(tumRenkler, tumBedenler, renkBasligi(product), product.olcuTipi || "Beden")}</th>
                          {tumBedenler.map((b) => (
                            <th key={b} style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }}>{olcuGoster(b, "Miktar")}</th>
                          ))}
                          <th style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap", borderLeft: "1px dashed var(--erp-line)" }}>
                            Tek {fkTip.toLocaleLowerCase("tr-TR")} fiyatı (bu rengin tümü)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {tumRenkler.map((r) => {
                          const renkKilitli = renkAcik(r);
                          const renkKurali = kuralBul("renk", r);
                          return (
                            <tr key={r} data-fk-renk-satir={r} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                              <td className="mono" style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
                                {olcuGoster(r)}
                                {/* MALİYETTEN GİRİLDİ ROZETİ (v1.591.0): bu rengin alış fiyatı bir mamulün Maliyet ekranından yazıldıysa. */}
                                {renkKurali && renkKurali.kaynakNotu && (
                                  <span data-fk-kaynak-notu={r} title={`${renkKurali.kaynakNotu}${renkKurali.kaynakTarih ? ` · ${tarihYaz(renkKurali.kaynakTarih)}` : ""}`}
                                    style={{ marginLeft: 6, fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: "var(--erp-r-pill)",
                                      background: "var(--erp-orange-bg)", color: "var(--erp-warn)", verticalAlign: "middle" }}>
                                    maliyetten
                                  </span>
                                )}
                                {(() => {
                                  // GRUP SEÇİCİ (v1.577.0): rengi listeden bir gruba al / yeni grup aç / gruptan çıkar.
                                  const gr = (product.fiyatRenkGruplari || []).find((x) => x.renkler.includes(r));
                                  return (
                                    <select value={gr ? gr.id : ""} data-fk-renk-grup={r} title="Fiyat grubu — aynı gruptaki renkler aynı fiyatı alır"
                                      onChange={(e) => {
                                        const v = e.target.value;
                                        if (v === "__yeni__") { const ad = (window.prompt("Yeni grup adı (ör. Süetler):", "") || "").trim(); if (ad) renkGrubaAta(r, null, ad); return; }
                                        renkGrubaAta(r, v || null);
                                      }}
                                      style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: "1px 2px", borderRadius: "var(--erp-r-pill)", maxWidth: 110,
                                        ...(() => { const c = gr ? fiyatGrupRengi(product.fiyatRenkGruplari, gr.id) : null;
                                          return { border: `1px solid ${c || "var(--erp-line)"}`, background: c ? `${c}1F` : "#fff", color: c || "var(--erp-text-3)" }; })() }}>
                                      <option value="">{gr ? "— gruptan çıkar" : "+ grup"}</option>
                                      {(product.fiyatRenkGruplari || []).map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
                                      <option value="__yeni__">+ yeni grup…</option>
                                    </select>
                                  );
                                })()}
                              </td>
                              {tumBedenler.map((b) => {
                                const deger = `${r}|${b}`;
                                const kural = kuralBul("renkBeden", deger);
                                return (
                                  <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                                    {renkKilitli ? (() => {
                                      // Kilitli satırda "—" yerine GEÇERLİ fiyat (v1.482.0): renk fiyatı
                                      // boşsa beden fiyatı ya da genel fiyat — hangisi uygulanıyorsa.
                                      const g = gecerli(r, b);
                                      return <span className="mono" data-fk-gecerli={deger} data-fk-uygulanan={g.fiyat > 0 ? "1" : undefined} title={`Satışta uygulanan: ${g.kaynak}`} style={{ fontSize: 12, fontWeight: 700, color: g.fiyat > 0 ? "var(--erp-void)" : "var(--erp-text-3)" }}>{gecerliYazi(g) || "—"}</span>;
                                    })() : fiyatKutusu({ kural, veri: deger, uygulanan: !!kural, ipucu: kural ? "" : gecerliYazi(gecerli(r, b)), kaydet: (yeni, pb) => fiyatKuraliKaydetDogrudan("renkBeden", deger, `${r} / ${b}`, yeni, null, pb) })}
                                  </td>
                                );
                              })}
                              <td style={{ padding: "4px 6px", textAlign: "center", borderLeft: "1px dashed var(--erp-line)" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "center" }}>
                                  <input type="checkbox" checked={renkKilitli} onChange={() => renkTekFiyatToggle(r)} title="Bu rengin tüm bedenlerine tek fiyat uygula" />
                                  {renkKilitli ? fiyatKutusu({ kural: renkKurali, veri: `renk|${r}`, vurgu: true, uygulanan: !!renkKurali && renkUygulaniyor(r), kaydet: (yeni, pb) => fiyatKuraliKaydetDogrudan("renk", r, `Renk: ${r}`, yeni, null, pb) }) : kapaliKuralNotu(renkKurali)}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        <tr style={{ borderTop: "2px solid var(--erp-line)" }}>
                          <td className="mono" style={{ padding: "6px 8px", fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)" }}>Tek fiyat (bu ölçünün tümü)</td>
                          {tumBedenler.map((b) => {
                            const bedenKilitli = bedenAcik(b);
                            const bedenKurali = kuralBul("beden", b);
                            return (
                              <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                                  <input type="checkbox" checked={bedenKilitli} onChange={() => bedenTekFiyatToggle(b)} title="Bu bedenin tüm renklerine tek fiyat uygula" />
                                  {bedenKilitli ? fiyatKutusu({ kural: bedenKurali, veri: `beden|${b}`, vurgu: true, uygulanan: !!bedenKurali && bedenUygulaniyor(b), kaydet: (yeni, pb) => fiyatKuraliKaydetDogrudan("beden", b, `Beden: ${b}`, yeni, null, pb) }) : kapaliKuralNotu(bedenKurali)}
                                </div>
                              </td>
                            );
                          })}
                          {/* TÜMÜ TEK FİYAT (v1.576.0): sağ alt köşe — işaretleyip fiyat yazınca BÜTÜN renklere aynı renk
                              fiyatı (dolayısıyla bütün renk × ölçü aynı). Kutu, bütün renklerin ortak fiyatını gösterir. */}
                          <td style={{ padding: "4px 6px", textAlign: "center", borderLeft: "1px dashed var(--erp-line)" }}>
                            {(() => {
                              const ortak = ortakRenkFiyati(tumRenkler);
                              const acik = fkTumuTek !== undefined ? fkTumuTek : !!ortak;
                              const pb = fkTumuPb || (ortak ? ortak.paraBirimi : fkParaBirimi);
                              return (
                                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                                  <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)" }}>
                                    <input type="checkbox" data-fk-tumu-tik="1" checked={acik} onChange={() => setFkTumuTek(!acik)} title="Bütün renk ve ölçülere aynı fiyat" />
                                    Tümü tek fiyat
                                  </label>
                                  {acik && (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                      <input key={ortak ? `${ortak.fiyat}|${ortak.paraBirimi}` : "bos"} type="text" inputMode="decimal" data-fk-tumu="1"
                                        defaultValue={ortak ? fiyatYazi(ortak.fiyat) : ""} placeholder={ortak ? "" : "karışık / yok"} className="mono"
                                        onBlur={(e) => { const y = fiyatSayisi(e.target.value); if (!(y > 0) || (ortak && y === ortak.fiyat && pb === ortak.paraBirimi)) return; renkFiyatlariTopluKaydet(tumRenkler, y, pb, "Tüm renkler"); }}
                                        style={{ width: 84, padding: "4px 6px", fontSize: 13, border: "1px solid #6B4E8A", borderRadius: "var(--erp-r-sm)", textAlign: "right",
                                          ...(ortak ? { color: "var(--erp-void)", fontWeight: 700, background: "var(--erp-void-tint)" } : {}) }} />
                                      <ParaBirimiSecici deger={pb} veri="tumu"
                                        onDegis={(y) => { setFkTumuPb(y); if (ortak) renkFiyatlariTopluKaydet(tumRenkler, ortak.fiyat, y, "Tüm renkler"); }} />
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    {/* RENK GRUPLARI (v1.576.0): aynı fiyatlı renk setleri (ör. Deri: "Süetler", "Baskılar"). Grubun fiyatı
                        yazılınca üyelerin hepsine renk fiyatı; üyeler matrisin renk adının yanında etiketle görünür. */}
                    <div data-fk-gruplar="1" style={{ marginTop: 10, padding: "8px 10px", border: "1px dashed var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>Renk grupları <span style={{ color: fkTip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)" }}>· {fkTip} fiyatları</span></span>
                        <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>aynı fiyatlı renk setleri — grubun fiyatı bütün renklerine yazılır; rengi gruba almak için satırdaki "+ grup" kutusu</span>
                        <button type="button" className="btn-ghost" data-fk-grup-otomatik="1" style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 12 }}
                          title="Adının son kelimesi aynı olan renkleri (Süet, Deri, Baskı…) tek dokunuşla grupla" onClick={() => otomatikGrupla(tumRenkler)}>
                          Adına göre otomatik grupla
                        </button>
                        {!fkGrupForm && (
                          <button type="button" className="btn-ghost" data-fk-grup-ekle="1" style={{ padding: "3px 10px", fontSize: 12 }}
                            onClick={() => setFkGrupForm({ ad: "", renkler: [] })}>
                            <Plus size={12} /> Grup ekle
                          </button>
                        )}
                      </div>
                      {(product.fiyatRenkGruplari || []).map((g) => {
                        const renkler = g.renkler.filter((r) => tumRenkler.includes(r));
                        const ortak = ortakRenkFiyati(renkler);
                        const pb = fkGrupPb[g.id] || (ortak ? ortak.paraBirimi : fkParaBirimi);
                        return (
                          <div key={g.id} data-fk-grup={g.ad} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "5px 0", borderTop: "1px solid var(--erp-line-soft)" }}>
                            <b style={{ fontSize: 13, minWidth: 80, color: fiyatGrupRengi(product.fiyatRenkGruplari, g.id), display: "inline-flex", alignItems: "center", gap: 5 }}>
                              <span style={{ width: 10, height: 10, borderRadius: "50%", background: fiyatGrupRengi(product.fiyatRenkGruplari, g.id), display: "inline-block" }} />{g.ad}
                            </b>
                            <span style={{ display: "flex", gap: 4, flexWrap: "wrap", flex: "1 1 200px" }}>
                              {renkler.map((r) => <span key={r} className="mono" style={{ fontSize: 11, padding: "1px 7px", borderRadius: "var(--erp-r-pill)", background: `${fiyatGrupRengi(product.fiyatRenkGruplari, g.id)}1F`, color: fiyatGrupRengi(product.fiyatRenkGruplari, g.id) }}>{r}</span>)}
                            </span>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                              <input key={ortak ? `${ortak.fiyat}|${ortak.paraBirimi}` : "bos"} type="text" inputMode="decimal" data-fk-grup-fiyat={g.ad}
                                defaultValue={ortak ? fiyatYazi(ortak.fiyat) : ""} placeholder={ortak ? "" : "karışık / yok"} className="mono"
                                onBlur={(e) => { const y = fiyatSayisi(e.target.value); if (!(y > 0) || (ortak && y === ortak.fiyat && pb === ortak.paraBirimi)) return; renkFiyatlariTopluKaydet(renkler, y, pb, `Grup ${g.ad}`); }}
                                style={{ width: 84, padding: "4px 6px", fontSize: 13, border: "1px solid #6B4E8A", borderRadius: "var(--erp-r-sm)", textAlign: "right",
                                  ...(ortak ? { color: "var(--erp-void)", fontWeight: 700, background: "var(--erp-void-tint)" } : {}) }} />
                              <ParaBirimiSecici deger={pb} veri={`grup|${g.ad}`}
                                onDegis={(y) => { setFkGrupPb((x) => ({ ...x, [g.id]: y })); if (ortak) renkFiyatlariTopluKaydet(renkler, ortak.fiyat, y, `Grup ${g.ad}`); }} />
                            </span>
                            {(() => {
                              // Öbür tarafın (alış↔satış) grup fiyatı — yalnız bilgi; iki fiyatın ayrı olduğu görünsün.
                              const obur = fkTip === "Alış" ? "Satış" : "Alış";
                              const o = ortakRenkFiyati(renkler, obur);
                              return <span data-fk-grup-obur={g.ad} className="mono" title={`${obur} fiyatı ${obur} sekmesinden girilir`} style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{obur}: {o ? `${fiyatYazi(o.fiyat)} ${PARA_SEMBOLU[o.paraBirimi] || o.paraBirimi}` : "—"}</span>;
                            })()}
                            <button type="button" className="btn-ghost" data-fk-grup-duzenle={g.ad} style={{ padding: "3px 8px", fontSize: 11 }}
                              onClick={() => setFkGrupForm({ id: g.id, ad: g.ad, renkler: [...g.renkler] })}>Düzenle</button>
                            <SilOnayButonu onConfirm={() => onUrunGuncelle(product.id, { fiyatRenkGruplari: (product.fiyatRenkGruplari || []).filter((x) => x.id !== g.id) })}
                              boyut={13} baslikNormal={`"${g.ad}" grubunu sil (renk fiyatları kalır)`} baslikOnay="Grup silinecek — tekrar dokunun" />
                          </div>
                        );
                      })}
                      {fkGrupForm && (
                        <div data-fk-grup-form="1" style={{ display: "flex", flexDirection: "column", gap: 6, padding: "6px 0", borderTop: "1px solid var(--erp-line-soft)" }}>
                          {/* MOR KAYIT ŞERİDİ (v1.626.0): grup adı + Kaydet · Vazgeç üstte; renk seçimi altında. */}
                          <span style={{ ...MOR_SERIT_STIL, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "5px 8px" }}>
                            <input value={fkGrupForm.ad} data-fk-grup-ad="1" placeholder="Grup adı (ör. Süetler)" autoFocus
                              onChange={(e) => setFkGrupForm((f) => ({ ...f, ad: e.target.value }))}
                              style={{ ...inputStyle, maxWidth: 240, fontSize: 13, padding: "5px 8px" }} />
                            <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
                              <button type="button" className="btn-primary btn-save" data-fk-grup-kaydet="1" style={{ padding: "4px 12px", fontSize: 12 }} onClick={() => fiyatGrubuKaydet(fkGrupForm)}><Save size={12} /> Kaydet</button>
                              <button type="button" className="btn-ghost" style={{ padding: "4px 12px", fontSize: 12 }} onClick={() => setFkGrupForm(null)}>Vazgeç</button>
                            </span>
                          </span>
                          <span style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            {tumRenkler.map((r) => {
                              const secili = fkGrupForm.renkler.includes(r);
                              const baskaGrup = (product.fiyatRenkGruplari || []).find((g) => g.id !== fkGrupForm.id && g.renkler.includes(r));
                              return (
                                <button key={r} type="button" data-fk-grup-renk={r} title={baskaGrup ? `Şu an "${baskaGrup.ad}" grubunda — seçilirse oradan çıkar` : undefined}
                                  onClick={() => setFkGrupForm((f) => ({ ...f, renkler: secili ? f.renkler.filter((x) => x !== r) : [...f.renkler, r] }))}
                                  style={{ fontSize: 12, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", cursor: "pointer",
                                    border: `1.5px solid ${secili ? "var(--erp-purple)" : "var(--erp-line)"}`, background: secili ? "#6B4E8A1A" : "#fff",
                                    color: secili ? "var(--erp-purple)" : "var(--erp-text-2)", fontWeight: secili ? 700 : 400 }}>
                                  {secili ? "✓ " : ""}{r}{baskaGrup && !secili ? ` · ${baskaGrup.ad}` : ""}
                                </button>
                              );
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                    <p style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 6 }}>
                      Fiyatı kutuya yazıp kutudan çıkın — kaydedilir; kutuyu boşaltıp çıkarsanız fiyat silinir. Virgülle yazabilirsiniz (0,18). Para birimi her kutunun yanında seçilir (₺ / $ / €).
                      Bir rengin tamamına tek fiyat için sağdaki kutuyu işaretleyin; ölçünün tamamı için alttaki kutuyu.
                      İkisi birden doluysa <b>renk fiyatı o rengin bütün ölçülerinde geçer</b>; ölçü fiyatı yalnız renk fiyatı
                      girilmemiş renklerde uygulanır (öncelik: Renk+Ölçü &gt; Renk &gt; Ölçü &gt; Genel). Fişe gelecek
                      fiyat <b style={{ color: "var(--erp-void)" }}>kırmızı</b>; normal renkteki fiyat başka bir fiyatın altında kalıyor (uygulanmıyor).
                    </p>
                  </div>
                );
              })()}
            </div>

            {kurallarGorunen.length === 0 ? (
              <EmptyState text={`Bu ürün için ${fkTip} tarafında özel fiyat tanımlanmadı — genel fiyat kullanılıyor.`} />
            ) : (
              <div style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden", background: "#fff", marginBottom: 16 }}>
                {kurallarGorunen.map((k, i, arr) => (
                  <div
                    key={k.id}
                    style={{
                      display: "flex", alignItems: "center", gap: 8, padding: "8px 12px",
                      borderBottom: i === arr.length - 1 ? "none" : "1px solid var(--erp-line-soft)",
                    }}
                  >
                    <span style={{ fontSize: 13, flex: 1 }}>{k.etiket}</span>
                    <span className="mono" data-fk-kural={k.etiket} style={{ fontSize: 13, fontWeight: 700 }}>
                      {(k.fiyat || 0).toLocaleString("tr-TR", { maximumFractionDigits: 4 })} {PARA_SEMBOLU[k.paraBirimi || kartPb(k.tip)] || k.paraBirimi || kartPb(k.tip)}
                    </span>
                    <SilOnayButonu onConfirm={() => fiyatKuraliSil(k.id)} boyut={12} baslikNormal="Fiyat kuralı silinsin mi?" />
                  </div>
                ))}
              </div>
            )}

            <button className="btn-ghost" onClick={() => setShowFiyatGecmisi((v) => !v)}>
              <FileText size={13} /> Fiyat Değişiklik Geçmişi ({(product.fiyatGecmisi || []).length})
            </button>
            {showFiyatGecmisi && (
              (product.fiyatGecmisi || []).length === 0 ? (
                <EmptyState text="Henüz fiyat değişikliği kaydedilmedi." />
              ) : (
                <div style={{ marginTop: 8, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden", background: "#fff" }}>
                  {product.fiyatGecmisi.map((log, i, arr) => (
                    <div
                      key={log.id}
                      style={{
                        display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", fontSize: 12,
                        borderBottom: i === arr.length - 1 ? "none" : "1px solid var(--erp-line-soft)",
                      }}
                    >
                      <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)", width: 130 }}>
                        {new Date(log.tarih).toLocaleString("tr-TR")}
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: "var(--erp-r-pill)",
                          background: alfaEkle((log.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)"), "22"), color: log.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)",
                        }}
                      >
                        {log.tip}
                      </span>
                      <span style={{ flex: 1 }}>{log.etiket}</span>
                      <span className="mono" style={{ color: "var(--erp-text-2)" }}>
                        {log.toplu ? "toplu" : <>{log.eskiFiyat != null ? `${fiyatYazi(log.eskiFiyat)} ${PARA_SEMBOLU[log.eskiParaBirimi || log.paraBirimi] || "₺"}` : "—"} → {log.yeniFiyat != null ? `${fiyatYazi(log.yeniFiyat)} ${PARA_SEMBOLU[log.paraBirimi] || "₺"}` : "silindi"}</>}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        );
      })()}

      {cardTab === "siparisler" && (() => {
        const ilgiliSiparisler = (siparisler || [])
          .filter((s) => s.kalemler.some((k) => k.urunId === product.id))
          .sort((a, b) => new Date(b.olusturuldu || b.tarih || 0) - new Date(a.olusturuldu || a.tarih || 0));
        if (ilgiliSiparisler.length === 0) {
          return <EmptyState text="Bu ürün henüz hiçbir siparişte geçmiyor." />;
        }
        return (
          <div style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden", background: "#fff" }}>
            {ilgiliSiparisler.map((s, i) => {
              const tipRenk = s.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)";
              const durumRenk = SIPARIS_DURUM_RENK[s.durum] || "var(--erp-text-2)";
              const ilgiliKalemler = s.kalemler.filter((k) => k.urunId === product.id);
              const toplamMiktar = ilgiliKalemler.reduce((sum, k) => sum + k.miktar, 0);
              return (
                <button
                  key={s.id}
                  type="button"
                  // AYRI SEKMEDE (v1.744.26): siparişin kendi penceresi açılır, kapatınca bu ürün kartına dönülür
                  // (`gelinen` = bu kartın penceresi). Eskiden sipariş listesine gidip aramayı süzüyordu.
                  onClick={() => (onSiparisPenceresiAc ? onSiparisPenceresiAc(s.id, `urun-${product.id}`) : onGoToSiparis(s.id))}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "10px 12px",
                    background: "transparent", border: "none", cursor: "pointer", textAlign: "left", flexWrap: "wrap",
                    borderBottom: i === ilgiliSiparisler.length - 1 ? "none" : "1px solid var(--erp-line-soft)",
                  }}
                >
                  <span
                    className="mono"
                    style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: alfaEkle(tipRenk, "22"), color: tipRenk }}
                  >
                    {s.tip}
                  </span>
                  <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>{s.siparisNo}</span>
                  <span
                    className="mono"
                    style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "var(--erp-panel-2)", color: "var(--erp-text)" }}
                  >
                    {ilgiliKalemler.length} kalem · {toplamMiktar} adet
                  </span>
                  <span
                    className="mono"
                    style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", marginLeft: "auto", background: alfaEkle(durumRenk, "22"), color: durumRenk }}
                  >
                    {s.durum}
                  </span>
                  <ChevronRight size={16} color="var(--erp-text-3)" />
                </button>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}

