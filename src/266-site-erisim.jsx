// ================= WEB SİTESİ MÜŞTERİ ERİŞİMİ (v1.646.0) =================
//
// Kullanıcı: "Site için üyelik sistemi yapabilir miyiz? Herkes koleksiyonumuzu görmesin." · "Müşteri sipariş de
// verebilsin, ona özel fiyatlar ve modeller listelensin." Karar: müşteriye özel KOD (Supabase üyeliği değil — o hesap
// rls-kimlik.sql yüzünden ERP'nin bütün verisini okurdu; bkz. site-portal.sql başı).
//
// v1.649.0'dan beri kod değil KULLANICI ADI + ŞİFRE (aşağıda); pasif cari = erişim yok. Müşterinin gördüğü modeller: sitede işaretli VE bu cariye (cariye özel ya da fiyat
// grubu) fiyatı olan mamuller — fiyatı olmayan model o müşteriye görünmez.

// KULLANICI ADI + ŞİFRE (v1.649.0 — kullanıcı: "Müşteri giriş yaparken kullanıcı adı ve şifre ile girsin"). v1.646'daki
// tek kodun (`siteKodu`) yerini aldı. Hesap ERP'nin cari kaydında DEĞİL, Supabase'de ayrı tabloda (`site_hesaplari`,
// site-portal.sql §2/§10): cari kaydı her yazımda baştan gidiyor, şifre özeti orada ezilirdi; ayrıca şifre özeti
// ERP'nin yerel kopyasına/yedeğine hiç girmesin. Okuma/yazma yalnız fonksiyonlarla (site_hesap_bilgi / kaydet / sil);
// şifre bcrypt ile sunucuda özetlenir, geri okunamaz — bu yüzden "WhatsApp ile gönder" yalnız şifre YENİ
// belirlendiğinde (bu ekranda, kaydettikten hemen sonra) çıkar.

// Rastgele şifre: 8 karakter, karışan harfler (0/O, 1/I/L) yok; mod yanlılığı yok (248 = 31×8).
const SITE_SIFRE_ALFABESI = "abcdefghjkmnpqrstuvwxyz23456789";
function siteSifresiUret() {
  let s = "";
  while (s.length < 8) crypto.getRandomValues(new Uint8Array(16)).forEach((n) => { if (n < 248 && s.length < 8) s += SITE_SIFRE_ALFABESI[n % 31]; });
  return s;
}
// Ünvandan kullanıcı adı önerisi: "Ali Ayakkabı Ltd." → "ali.ayakkabi"
function siteKullaniciOner(unvan) {
  const tr = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  return String(unvan || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, (h) => tr[h])
    .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((k) => !["ltd", "sti", "as", "ve", "tic", "san"].includes(k)).slice(0, 2).join(".") || "musteri";
}

// YALNIZ YÖNETİCİ (güvenlik denetimi, 16 Kasım — 1. madde). Sunucu (site-portal.sql `site_yonetici_kapisi`) Yönetici olmayanın
// hesap / kayıt işlemini zaten reddediyor; ekran da düğmeleri yalnız Yöneticiye gösterir (`siteYonetimiYetkisi`, 094) ve işlem
// fonksiyonları hiçbir şey yazmadan önce bakar. Okuma (hesap var mı, son giriş, bekleyen talepler) herkese açık kalır.
const SITE_YALNIZ_YONETICI = "Müşteri site hesabı işlemlerini yalnız Yönetici yapabilir";
const siteHataMetni = (e) => { const m = String((e && e.message) || e); return (m.match(/"message"\s*:\s*"([^"]+)"/) || [])[1] || m; };

function SiteErisimPaneli({ cari, firmaBilgileri, onFieldChange, showToast, fiyatGrubuAdi, yonetici = false }) {
  const [bilgi, setBilgi] = useState(undefined);      // undefined = okunuyor, null = hesap yok, {kullanici, sonGiris…}
  const [hata, setHata] = useState("");
  const [duzen, setDuzen] = useState(false);
  const [ad, setAd] = useState("");
  const [sifre, setSifre] = useState("");
  const [yeniGiris, setYeniGiris] = useState(null);   // {ad, sifre} — kaydedildiği an, gönderilsin diye
  const [mesgul, setMesgul] = useState(false);
  const oku = useCallback(() => {
    if (!supabaseAcikMi()) { setBilgi(null); return; }
    supabaseIstek("rpc/site_hesap_bilgi", { method: "POST", body: JSON.stringify({ p_cari_id: cari.id }) })
      .then((b) => { setBilgi(b || null); setHata(""); },
        (e) => { setBilgi(null); setHata(/site_hesap_bilgi|PGRST202|404/.test(String(e && e.message)) ? "Supabase'de site-portal.sql'in son hâli çalıştırılmamış." : String((e && e.message) || e)); });
  }, [cari.id]);
  useEffect(() => { oku(); }, [oku]);
  const ac = () => { setAd((bilgi && bilgi.kullanici) || siteKullaniciOner(cari.unvan)); setSifre(bilgi ? "" : siteSifresiUret()); setDuzen(true); setYeniGiris(null); };
  const kaydet = () => {
    if (!yonetici) { if (showToast) showToast(SITE_YALNIZ_YONETICI); return; }
    setMesgul(true);
    supabaseIstek("rpc/site_hesap_kaydet", { method: "POST", body: JSON.stringify({ p_cari_id: cari.id, p_kullanici: ad, p_sifre: sifre }) })
      .then(() => {
        if (sifre) setYeniGiris({ ad: ad.trim().toLowerCase(), sifre });
        setDuzen(false); setMesgul(false); oku();
        if (showToast) showToast(sifre ? "Web sitesi girişi kaydedildi" : "Kullanıcı adı güncellendi");
      }, (e) => { setMesgul(false); const m = String((e && e.message) || e); if (showToast) showToast((m.match(/"message"\s*:\s*"([^"]+)"/) || [])[1] || m); });
  };
  const kapat = () => {
    if (!yonetici) { if (showToast) showToast(SITE_YALNIZ_YONETICI); return; }
    if (!window.confirm(`${cari.unvan}: web sitesi girişi kapatılsın mı? Müşteri siteye giremez (açık oturumu da kapanır).`)) return;
    supabaseIstek("rpc/site_hesap_sil", { method: "POST", body: JSON.stringify({ p_cari_id: cari.id }) })
      .then(() => { setYeniGiris(null); oku(); if (showToast) showToast("Web sitesi erişimi kapatıldı"); }, (e) => showToast && showToast(String((e && e.message) || e)));
  };
  const site = String((firmaBilgileri && firmaBilgileri.website) || "").trim();
  const waAdres = yeniGiris ? (() => {
    const mesaj = `${site ? site + "\n" : ""}Koleksiyon, siparişleriniz ve hesabınız için giriş bilgileriniz:\nKullanıcı adı: ${yeniGiris.ad}\nŞifre: ${yeniGiris.sifre}`;
    const numara = whatsappNumarasi(cari.whatsapp || cari.telefon || "");
    return numara ? `https://wa.me/${numara}?text=${encodeURIComponent(mesaj)}` : `https://wa.me/?text=${encodeURIComponent(mesaj)}`;
  })() : null;
  const kucukDugme = { fontSize: 11, padding: "3px 8px" };
  return (
    <div data-site-erisim="1" style={{ marginBottom: 14, padding: "8px 10px", background: "#EEF3EC", borderRadius: "var(--erp-r-md)", display: "grid", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, color: "#2F6B3A", fontWeight: 700 }}>Web sitesi girişi:</span>
        {bilgi === undefined && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>okunuyor…</span>}
        {bilgi && !duzen && (
          <>
            <span className="mono" data-site-kullanici="1" style={{ fontSize: 13, fontWeight: 800, padding: "2px 8px", background: "#fff", border: "1px solid #BFD3BB", borderRadius: 6 }}>{bilgi.kullanici}</span>
            <span style={{ fontSize: 10, color: "var(--erp-text-2)" }}>{bilgi.sonGiris ? `son giriş ${String(bilgi.sonGiris).slice(0, 16).replace("T", " ")}` : "henüz giriş yapmadı"}{bilgi.kilitli ? " · çok hatalı deneme, 15 dk kilitli" : ""}</span>
            {yonetici && <button type="button" className="btn-secondary" style={kucukDugme} onClick={ac} data-site-hesap-duzenle="1">Kullanıcı adı / şifre değiştir</button>}
            {yonetici && <button type="button" className="btn-secondary" style={{ ...kucukDugme, color: "var(--erp-danger)" }} onClick={kapat} data-site-hesap-kapat="1">Erişimi kapat</button>}
          </>
        )}
        {bilgi === null && !duzen && yonetici && (
          <button type="button" className="btn-primary" style={{ fontSize: 11, padding: "4px 10px" }} onClick={ac} disabled={!!hata} data-site-hesap-ac="1">Giriş bilgisi oluştur</button>
        )}
        {bilgi === null && !yonetici && <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>yok</span>}
        {bilgi !== undefined && !yonetici && (
          <span data-site-yalniz-yonetici="1" style={{ fontSize: 10, color: "var(--erp-text-3)" }}>Giriş bilgisini yalnız Yönetici oluşturur, değiştirir ya da kapatır.</span>
        )}
        {bilgi && !duzen && (
          // ÖDEME ŞEKLİ (v1.652.0): yalnız işaretli müşteriden sitede sipariş verirken ödeme şekli istenir; yeni müşteride açık.
          <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "#2F6B3A", fontWeight: 600 }} title="Sepette nakit / havale / kart / çek / senet / açık hesap seçtirilir; talepte görürsünüz">
            <input type="checkbox" data-site-odeme-sor="1" checked={!!cari.siteOdemeSor} onChange={(e) => onFieldChange(cari.id, "siteOdemeSor", e.target.checked ? true : undefined)} />
            Siparişte ödeme şeklini sorsun
          </label>
        )}
        {bilgi !== undefined && !duzen && (bilgi || cari.siteDefter) && (
          // HESABIM'DA HANGİ DEFTER (v1.648.0 — kullanıcı kararı: "cariye göre seçilsin"). Cari alanı; boş = Genel.
          <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "#2F6B3A", fontWeight: 600 }}>
            Hesabında görünen defter
            <select value={cari.siteDefter || "Genel"} data-site-defter="1" onChange={(e) => onFieldChange(cari.id, "siteDefter", e.target.value === "Genel" ? undefined : e.target.value)}
              style={{ fontSize: 11, padding: "2px 4px", border: "1px solid #BFD3BB", borderRadius: 6 }}>
              <option value="Genel">Genel</option>
              <option value="Resmi">Resmi</option>
              <option value="Ikisi">Genel + Resmi (ayrı ayrı)</option>
            </select>
          </label>
        )}
      </div>
      {duzen && (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: 2, fontSize: 11, color: "#2F6B3A", fontWeight: 600 }}>Kullanıcı adı
            <input value={ad} data-site-kullanici-gir="1" onChange={(e) => setAd(e.target.value)} autoComplete="off" style={{ ...inputStyle, width: 170, padding: "4px 6px" }} />
          </label>
          <label style={{ display: "grid", gap: 2, fontSize: 11, color: "#2F6B3A", fontWeight: 600 }}>{bilgi ? "Yeni şifre (boş = değişmesin)" : "Şifre"}
            <span style={{ display: "flex", gap: 4 }}>
              <input value={sifre} data-site-sifre-gir="1" onChange={(e) => setSifre(e.target.value)} autoComplete="new-password" className="mono" style={{ ...inputStyle, width: 130, padding: "4px 6px" }} />
              <button type="button" className="btn-ghost" style={kucukDugme} onClick={() => setSifre(siteSifresiUret())} title="Rastgele şifre üret">↻</button>
            </span>
          </label>
          <button type="button" className="btn-primary" style={{ fontSize: 11, padding: "5px 12px" }} disabled={mesgul} onClick={kaydet} data-site-hesap-kaydet="1">Kaydet</button>
          <button type="button" className="btn-secondary" style={kucukDugme} onClick={() => setDuzen(false)}>Vazgeç</button>
        </div>
      )}
      {yeniGiris && (
        <div data-site-yeni-giris="1" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12, background: "#fff", border: "1px dashed #BFD3BB", borderRadius: 6, padding: "5px 8px" }}>
          <span>Müşteriye iletin — kullanıcı adı <b className="mono">{yeniGiris.ad}</b>, şifre <b className="mono">{yeniGiris.sifre}</b></span>
          <a className="btn-secondary" style={{ ...kucukDugme, textDecoration: "none" }} href={waAdres} target="_blank" rel="noopener noreferrer">WhatsApp ile gönder</a>
          <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>Şifre bir daha gösterilmez (özeti saklanır); unutulursa yenisi verilir.</span>
        </div>
      )}
      {hata && <span style={{ fontSize: 11, color: "var(--erp-danger)" }}>{hata}</span>}
      <span style={{ fontSize: 10, color: "var(--erp-text-2)" }}>
        {bilgi
          ? `Müşteri sitede bu bilgilerle girer: "Web sitesinde göster" işaretli ve ${fiyatGrubuAdi ? `"${fiyatGrubuAdi}" grubunda ya da` : ""} cariye özel fiyatı olan modelleri görür, sipariş talebi gönderir (Siparişler › Siteden gelenler); "Hesabım"da seçili defterin bakiyesini, ekstresini, siparişlerini ve çeklerini görür.`
          : "Giriş bilgisi olmayan müşteri sitedeki koleksiyonu ve hesabını göremez."}
      </span>
    </div>
  );
}

// ================= SİTEDEN GELEN SİPARİŞ TALEPLERİ =================
// Site `portal_siparis()` ile `site_talepleri` tablosuna yazar (fiyat sunucuda yeniden bulunur). Talep doğrudan sipariş
// OLMAZ (kullanıcı kararı): "Siparişe çevir" sipariş formunu doldurup açar, kullanıcı kontrol edip kaydeder; kaydedilen
// siparişin `siteTalepId`'si talebi listeden düşürür (ayrı bir "işlendi" yazımı gerekmez, yarım kalan çevirme talebi
// kaybettirmez). "Reddet" talebin durumunu yazar.
//
// Okuma doğrudan Supabase'den (talepler ERP'nin yerel kopyasına/yedeğine girmez — siteye ait, ERP verisi değil).
// Tablo yoksa (site-portal.sql çalıştırılmadıysa) panel hiç görünmez.
function siteTalepleriniOku() {
  return supabaseIstek("site_talepleri?select=*&durum=eq.yeni&order=olusturma.desc&limit=100");
}

function SiteTalepleriPaneli({ siparisler, cariler, onSipariseCevir, showToast }) {
  const [talepler, setTalepler] = useState(null);   // null = okunmadı / tablo yok
  const [acik, setAcik] = useState(true);
  // Talep başına indirim % (v1.652.0 — "o bilgileri görüp indirim tanımlar ve fiyat belirleriz"): Siparişe çevirirken
  // fiyatlara uygulanır; fiyatı olmayan satır formda boş (0) gelir, orada girilir.
  const [indirim, setIndirim] = useState({});
  const yenile = useCallback(() => {
    if (!supabaseAcikMi()) return;
    siteTalepleriniOku().then((l) => setTalepler(Array.isArray(l) ? l : []), () => setTalepler(null));
  }, []);
  useEffect(() => { yenile(); const t = setInterval(yenile, 120000); return () => clearInterval(t); }, [yenile]);
  const islenenler = React.useMemo(() => new Set((siparisler || []).map((s) => s.siteTalepId).filter(Boolean)), [siparisler]);
  const bekleyen = (talepler || []).filter((t) => !islenenler.has(t.id));
  if (!bekleyen.length) return null;
  const reddet = (t) => {
    // SEBEP (v1.658.0 — öneri 2): müşteri sitede "Siparişlerim"de görür; boş bırakılabilir. İptal = reddetme.
    const sebep = window.prompt(`${t.cari_unvan || "Müşteri"} talebi reddedilsin mi? (${t.toplam_cift} çift)\n\nMüşteriye görünecek sebep (isteğe bağlı):`, "");
    if (sebep === null) return;
    // Fonksiyonla (site-portal.sql): yalnız hâlâ 'yeni' olan talep reddedilir — iki cihaz aynı anda basarsa ikincisi boşa düşer.
    supabaseIstek("rpc/site_talep_reddet", { method: "POST", body: JSON.stringify({ p_id: t.id, p_sebep: sebep.trim() || null }) })
      .then(() => { setTalepler((l) => (l || []).filter((x) => x.id !== t.id)); if (showToast) showToast("Talep reddedildi"); },
        (e) => showToast && showToast("Reddedilemedi: " + ((e && e.message) || e)));
  };
  return (
    <div data-site-talepleri="1" style={{ margin: "0 0 12px", border: "1px solid #BFD3BB", background: "#F3F8F1", borderRadius: "var(--erp-r-md)", padding: "8px 10px" }}>
      <button type="button" onClick={() => setAcik(!acik)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, color: "#2F6B3A", fontSize: 13 }}>
        {acik ? "▾" : "▸"} Siteden gelen sipariş talepleri ({bekleyen.length})
      </button>
      {acik && (
        <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
          {bekleyen.map((t) => {
            const cari = (cariler || []).find((c) => c.id === t.cari_id);
            const modeller = Array.from(new Set((t.kalemler || []).map((k) => `${k.urunAd} · ${k.renk}`)));
            const fiyatsiz = (t.kalemler || []).filter((k) => k.birimFiyat == null || !(Number(k.birimFiyat) > 0)).length;
            const od = t.odeme || null;
            return (
              <div key={t.id} data-site-talep={t.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: "#fff", border: "1px solid #DCE7D8", borderRadius: 8, padding: "6px 8px", fontSize: 12 }}>
                <span className="mono" style={{ color: "var(--erp-text-3)" }}>{String(t.olusturma || "").slice(0, 16).replace("T", " ")}</span>
                <b>{(cari && cari.unvan) || t.cari_unvan || "?"}</b>
                <span>{t.toplam_cift} çift</span>
                <span style={{ color: "var(--erp-text-2)", flex: "1 1 200px", minWidth: 0 }}>{modeller.join(", ")}{t.not_metni ? ` — “${t.not_metni}”` : ""}</span>
                {od && <span data-site-talep-odeme="1" style={{ fontWeight: 700, color: "#5B3F75", background: "#EFE6F7", borderRadius: 6, padding: "1px 6px" }}>Ödeme: {od.tip}{od.vadeGun ? ` · ${od.vadeGun} gün vade` : ""}</span>}
                {fiyatsiz > 0 && <span style={{ fontWeight: 700, color: "#C77700" }} title="Bu satırların fiyatını sipariş formunda girin">{fiyatsiz} satır fiyatsız</span>}
                <label style={{ display: "inline-flex", alignItems: "center", gap: 3 }} title="Siparişe çevirirken bütün satır fiyatlarına uygulanır">
                  İndirim %<input type="number" min="0" max="100" step="0.5" value={indirim[t.id] || ""} data-site-talep-indirim="1"
                    onChange={(e) => setIndirim((x) => ({ ...x, [t.id]: e.target.value }))} style={{ width: 52, fontSize: 11, padding: "2px 4px", border: "1px solid #BFD3BB", borderRadius: 6 }} />
                </label>
                <button type="button" className="btn-primary" style={{ fontSize: 11, padding: "3px 10px" }} disabled={!cari} title={cari ? "" : "Cari bulunamadı"} onClick={() => onSipariseCevir(t, { indirim: Math.min(100, Math.max(0, parseFloat(indirim[t.id]) || 0)) })}>Siparişe çevir</button>
                <button type="button" className="btn-secondary" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => reddet(t)}>Reddet</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ================= SİTEDEN KAYIT TALEPLERİ (v1.657.0) =================
// Kullanıcı: "Kaydı olmayan için kayıt ol butonu da olsun, cari bilgileri, adresi vs. ekleyip kayıt olsun. Sisteme
// düşsün, onaylayıp kayıt ekleyelim." Site `site_kayit_ol()` ile bekleyen talep yazar (kullanıcı adı + şifre özeti
// dahil). Okuma `site_kayit_listesi()` (şifre özeti gelmez).
//
// ONAY TEK SUNUCU İŞLEMİ (güvenlik 22, 16 Kasım; tasarım stok-v2/guvenlik/21-ATOMIK-ONAY-TASARIM.md). Eskiden ERP yeni cariyi KENDİSİ
// açıyor (yerel + bulut yazması), SONRA `site_kayit_onayla` hesabı kuruyordu. Arada başka cihaz talebi işlerse, cihaz kapanırsa ya da
// cari buluta ulaşamazsa cari BOŞTA kalıyordu (senaryo-site-yonetim-yetki, 21). Şimdi:
//   - Yeni cari: `site_kayit_onayla_yeni_cari(talep, cariId)` cariyi TALEPTEKİ bilgilerden SUNUCUDA açar, hesabı kurar, talebi kapatır —
//     tek işlem, ya hepsi ya hiçbiri. ERP cariyi YEREL OLARAK AÇMAZ (`onSave` yok): aynı kimlik bulut yazmasıyla bir daha giderdi; cari
//     ekrana buluttan tazelemeyle gelir (`onCarilerTazele` → 100 `carileriBuluttanTazele`, değişiklik sayacının kullandığı yol: state,
//     fark tabanı ve sürüm birlikte kurulur; sunucunun açtığı cari başka hiçbir yazmada silinmez — 21-ATOMIK-ONAY-TASARIM §4).
//   - cariId isteğe çıkmadan ÖNCE cihazda saklanır (`site:yarim-onay`). Cevap gelmezse (ağ koptu, sekme kapandı) "Tamamla" AYNI kimlikle
//     yeniden sorar: sunucu işlemi yapmışsa "zaten" döner, yapmamışsa şimdi yapar — ikinci cari olmaz. Başka Yönetici bu arada onayladıysa
//     "işlenmiş" der, bu cihaz hiçbir şey yazmaz.
//   - Mevcut cariye bağlama `site_kayit_onayla` ile (cari açılmaz; tek işlem).
// Yetki, talebin hâlâ beklemesi ve kullanıcı adının boş olması SUNUCUDA, işlemin içinde sorulur (21'deki ayrı ön kontrol kaldırıldı:
// pencereyi kapatmıyordu).
const SITE_YARIM_ONAY_ANAHTARI = "site:yarim-onay";
function siteYarimOnaylar() {
  try { const d = JSON.parse(window.localStorage.getItem(SITE_YARIM_ONAY_ANAHTARI) || "{}"); return d && typeof d === "object" ? d : {}; }
  catch (e) { return {}; }
}
function siteYarimOnayYaz(talepId, cariId) {
  const d = siteYarimOnaylar();
  if (cariId) d[talepId] = cariId; else delete d[talepId];
  try { window.localStorage.setItem(SITE_YARIM_ONAY_ANAHTARI, JSON.stringify(d)); } catch (e) { /* depo yoksa "Tamamla" bu oturumla sınırlı */ }
}
// Sunucunun KESİN cevabı mı (iş kuralı / yetki — işlem olmadı ya da başkası yaptı), yoksa sonucu bilinmeyen bir hata mı (ağ, 5xx)?
// Kesin cevapta yarım kayıt silinir; bilinmeyende saklanır ve "Tamamla" aynı kimlikle yeniden sorar.
const siteKesinRet = (m) => /Talep bulunamad|Talep onaylanm|kullanıcı adı|Cari kimliği|YETKI_YOK|yalnız Yönetici|Supabase 4\d\d|KR\d{3}/.test(m);

function SiteKayitTalepleriPaneli({ cariler, showToast, yonetici = false, onCarilerTazele }) {
  const [talepler, setTalepler] = useState(null);
  const [acik, setAcik] = useState(true);
  const [isleniyor, setIsleniyor] = useState({});
  const [yarim, setYarim] = useState(() => siteYarimOnaylar());
  const yenile = useCallback(() => {
    if (!supabaseAcikMi()) return;
    supabaseIstek("rpc/site_kayit_listesi", { method: "POST", body: "{}" }).then((l) => {
      const liste = Array.isArray(l) ? l : [];
      setTalepler(liste);
      // Artık bekleyenlerde olmayan talebin yarım kaydı: onay ya bu cihazın kaybolan cevabıyla ya başka Yöneticiyle bitti — cari
      // sunucuda; yalnız kayıt temizlenir ve cariler tazelenir.
      const bekleyen = new Set(liste.map((x) => x.id));
      const eski = Object.keys(siteYarimOnaylar()).filter((id) => !bekleyen.has(id));
      if (eski.length) { eski.forEach((id) => siteYarimOnayYaz(id, null)); setYarim(siteYarimOnaylar()); if (onCarilerTazele) onCarilerTazele(); }
    }, () => setTalepler(null));
  }, [onCarilerTazele]);
  useEffect(() => { yenile(); const t = setInterval(yenile, 120000); return () => clearInterval(t); }, [yenile]);
  const liste = (talepler || []).filter((t) => !isleniyor[t.id] || isleniyor[t.id] === "hata");
  if (!liste.length) return null;
  const dus = (t) => setTalepler((l) => (l || []).filter((x) => x.id !== t.id));
  const yarimYaz = (talepId, cariId) => { siteYarimOnayYaz(talepId, cariId); setYarim(siteYarimOnaylar()); };
  const bitti = (t, mesaj) => {
    yarimYaz(t.id, null);
    dus(t);
    showToast(mesaj);
    if (onCarilerTazele) onCarilerTazele();
  };
  // MEVCUT CARİYE BAĞLA — cari açılmaz. Cari yalnız bu cihazda (henüz buluta yazılmamış) ise sunucu "Cari bulunamadı" der; kısa aralıkla
  // yeniden denenir (eski davranış).
  const mevcutaBagla = (t, cariId, deneme = 0) => supabaseIstek("rpc/site_kayit_onayla", { method: "POST", body: JSON.stringify({ p_id: t.id, p_cari_id: cariId }) })
    .then(() => bitti(t, `Site hesabı açıldı: ${t.kullanici} — müşteri kendi şifresiyle girebilir`),
      (e) => {
        const m = String((e && e.message) || e);
        if (/Cari bulunamad/.test(m) && deneme < 8) return new Promise((r) => setTimeout(r, 3000)).then(() => mevcutaBagla(t, cariId, deneme + 1));
        setIsleniyor((x) => ({ ...x, [t.id]: "hata" }));
        showToast("Site hesabı açılamadı: " + siteHataMetni(e));
        yenile();
      });
  // YENİ CARİ — tek sunucu işlemi. `cariId` çağrıdan ÖNCE saklanmış olmalı (onayla / Tamamla).
  const yeniCariyleOnayla = (t, cariId) => {
    setIsleniyor((x) => ({ ...x, [t.id]: "suruyor" }));
    return supabaseIstek("rpc/site_kayit_onayla_yeni_cari", { method: "POST", body: JSON.stringify({ p_id: t.id, p_cari_id: cariId }) })
      .then((r) => bitti(t, (r && r.durum === "zaten")
        ? `Onay daha önce tamamlanmıştı: ${t.kullanici} — cari ve site hesabı açık`
        : `Site hesabı açıldı: ${t.kullanici} — "${(t.bilgiler || {}).unvan || ""}" carisi sunucuda açıldı`),
      (e) => {
        const m = String((e && e.message) || e);
        if (siteKesinRet(m)) {
          yarimYaz(t.id, null);
          setIsleniyor((x) => { const y = { ...x }; delete y[t.id]; return y; });
          showToast("Onaylanamadı: " + siteHataMetni(e) + " — hiçbir kayıt açılmadı");
          yenile();
          return;
        }
        setIsleniyor((x) => ({ ...x, [t.id]: "hata" }));
        showToast("Sunucudan cevap alınamadı: " + siteHataMetni(e) + " — onay tamamlanmış olabilir. \"Tamamla\" aynı kayıtla yeniden sorar; ikinci cari açılmaz.");
      });
  };
  const onayla = (t) => {
    if (!yonetici) { showToast(SITE_YALNIZ_YONETICI); return; }
    const b = t.bilgiler || {};
    const nrm = (s) => String(s || "").toLocaleLowerCase("tr-TR").trim();
    const vn = String(b.vergiNo || "").replace(/\D/g, "");
    const mevcut = (cariler || []).find((c) => (nrm(c.unvan) && nrm(c.unvan) === nrm(b.unvan)) || (vn.length >= 10 && String(c.vergiNo || "").replace(/\D/g, "") === vn));
    if (mevcut && window.confirm(`"${mevcut.unvan}" zaten kayıtlı. Site hesabı bu cariye bağlansın mı?\n\nTamam = mevcut cariye bağla · İptal = yeni cari aç`)) {
      setIsleniyor((x) => ({ ...x, [t.id]: "suruyor" }));
      mevcutaBagla(t, mevcut.id);
      return;
    }
    if (!window.confirm(`"${b.unvan}" yeni müşteri carisi olarak açılsın ve siteye "${t.kullanici}" ile girebilsin mi?`)) return;
    const cariId = uid("cari");
    yarimYaz(t.id, cariId);   // isteğe çıkmadan önce: cevap kaybolursa "Tamamla" bununla sorar
    yeniCariyleOnayla(t, cariId);
  };
  const tamamla = (t) => {
    if (!yonetici) { showToast(SITE_YALNIZ_YONETICI); return; }
    const cariId = siteYarimOnaylar()[t.id];
    if (cariId) yeniCariyleOnayla(t, cariId);
  };
  const reddet = (t) => {
    if (!yonetici) { showToast(SITE_YALNIZ_YONETICI); return; }
    if (!window.confirm(`${(t.bilgiler || {}).unvan || t.kullanici} kayıt talebi reddedilsin mi?`)) return;
    supabaseIstek("rpc/site_kayit_reddet", { method: "POST", body: JSON.stringify({ p_id: t.id }) })
      .then(() => { dus(t); showToast("Kayıt talebi reddedildi"); }, (e) => { showToast("Reddedilemedi: " + siteHataMetni(e)); yenile(); });
  };
  return (
    <div data-site-kayitlari="1" style={{ margin: "0 0 12px", border: "1px solid #BFD3BB", background: "#F3F8F1", borderRadius: "var(--erp-r-md)", padding: "8px 10px" }}>
      <button type="button" onClick={() => setAcik(!acik)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, color: "#2F6B3A", fontSize: 13 }}>
        {acik ? "▾" : "▸"} Siteden gelen kayıt talepleri ({liste.length})
      </button>
      {acik && !yonetici && <div data-site-yalniz-yonetici="1" style={{ fontSize: 11, color: "var(--erp-text-3)", marginTop: 4 }}>Talepleri yalnız Yönetici onaylar ya da reddeder.</div>}
      {acik && (
        <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
          {liste.map((t) => {
            const b = t.bilgiler || {};
            const yer = [b.ilce, b.il, b.ulke].filter(Boolean).join(" / ");
            return (
              <div key={t.id} data-site-kayit={t.kullanici} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: "#fff", border: "1px solid #DCE7D8", borderRadius: 8, padding: "6px 8px", fontSize: 12 }}>
                <span className="mono" style={{ color: "var(--erp-text-3)" }}>{String(t.olusturma || "").slice(0, 16).replace("T", " ")}</span>
                <b>{b.unvan}</b>
                {b.yetkili && <span>{b.yetkili}</span>}
                <span className="mono">{b.telefon}</span>
                {b.eposta && <span>{b.eposta}</span>}
                {(b.vergiNo || b.vergiDairesi) && <span style={{ color: "var(--erp-text-2)" }}>VN: {[b.vergiDairesi, b.vergiNo].filter(Boolean).join(" · ")}</span>}
                <span style={{ color: "var(--erp-text-2)", flex: "1 1 200px", minWidth: 0 }}>{[b.adres, yer].filter(Boolean).join(" — ")}{b.not ? ` — “${b.not}”` : ""}</span>
                <span className="mono" title="Müşterinin seçtiği kullanıcı adı" style={{ fontWeight: 700, color: "var(--erp-info)" }}>👤 {t.kullanici}</span>
                {yonetici && yarim[t.id] && <button type="button" className="btn-primary" style={{ fontSize: 11, padding: "3px 10px" }} disabled={isleniyor[t.id] === "suruyor"} onClick={() => tamamla(t)} data-site-kayit-tamamla="1" title="Önceki onayın cevabı alınamadı; aynı kayıtla yeniden sorar (ikinci cari açılmaz)">Tamamla</button>}
                {yonetici && !yarim[t.id] && <button type="button" className="btn-primary" style={{ fontSize: 11, padding: "3px 10px" }} disabled={isleniyor[t.id] === "suruyor"} onClick={() => onayla(t)} data-site-kayit-onayla="1">Onayla — cari aç</button>}
                {yonetici && !yarim[t.id] && <button type="button" className="btn-secondary" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => reddet(t)} data-site-kayit-reddet="1">Reddet</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ================= SİTE BİLDİRİMİ (v1.658.0) =================
// Kullanıcı (öneri 1): "Siteden sipariş ya da kayıt talebi düşünce ERP'de haber." Üst çubukta 🌐 düğmesi + sayaç
// (bekleyen sipariş talebi + kayıt talebi); sayı ARTINCA bir kez bildirim. 2 dakikada bir yoklar — panellerle aynı
// sıklık. Siparişe çevrilmiş talep (`siteTalepId`) sayılmaz. Tablo/fonksiyon yoksa (SQL çalışmadı) sessizce 0.
// `etkin` (v1.744.451, 100 giriş kapısı): yoklama yalnız giriş kararından sonra — giriş gereken firmada gerçek kullanıcı girince.
// Kapanınca (çıkış) aralık durur; yeniden açılınca hemen bir kez yoklar.
function useSiteBildirimleri(siparisler, showToast, etkin = true) {
  const [sayi, setSayi] = useState({ siparis: 0, kayit: 0 });
  const onceki = useRef(null);
  const sipRef = useRef(siparisler);
  sipRef.current = siparisler;
  useEffect(() => {
    if (!etkin || !supabaseAcikMi()) return undefined;
    let iptal = false;
    const yokla = () => Promise.all([
      siteTalepleriniOku().catch(() => []),
      supabaseIstek("rpc/site_kayit_listesi", { method: "POST", body: "{}" }).catch(() => []),
    ]).then(([t, k]) => {
      if (iptal) return;
      const islenen = new Set((sipRef.current || []).map((s) => s.siteTalepId).filter(Boolean));
      const yeni = { siparis: (Array.isArray(t) ? t : []).filter((x) => !islenen.has(x.id)).length, kayit: Array.isArray(k) ? k.length : 0 };
      const o = onceki.current;
      if (o && (yeni.siparis > o.siparis || yeni.kayit > o.kayit) && showToast) {
        showToast(`🌐 Siteden yeni ${yeni.siparis > o.siparis ? "sipariş talebi" : "kayıt talebi"} geldi`);
      }
      onceki.current = yeni;
      setSayi(yeni);
    });
    yokla();
    const z = setInterval(yokla, 120000);
    return () => { iptal = true; clearInterval(z); };
  }, [showToast, etkin]);
  return sayi;
}

// ================= SİTE RAPORU (v1.659.0 — "güven ve düzen") =================
// Tanımlar › Web Sitesi altında. Cari başına dönemdeki site talepleri (kaçı siparişe döndü / reddedildi / bekliyor),
// girişler ve hatalı denemeler, son giriş. Veri `site_raporu(gün)` (site-portal.sql §13); fonksiyon yoksa panel söyler.
// E-POSTA BİLDİRİMİ (v1.744.18 — kullanıcı: "Site talebi için e-posta bildirimi yapalım"). Gönderen SUNUCU (supabase-site-bildirim-
// fonksiyonu.ts, 5 dakikalık zamanlayıcı — site-bildirim.sql): uygulama kapalıyken de çalışır. Ayar `firmaBilgileri.siteBildirim`
// = { acik, alicilar } — `siteAyarlari`na KONMAZ: o nesnenin tamamı siteye (anon, `site_ayarlari()`) açık, alıcı adresleri sızardı.
// "Deneme gönder" fonksiyonu kullanıcı jetonuyla çağırır (kayda yazmaz). Son bildirimler `site_bildirim_kaydi`ndan okunur.
function SiteBildirimAyari({ tanimlar, onSave, showToast }) {
  const firma = (tanimlar && tanimlar.firmaBilgileri) || {};
  const ayar = firma.siteBildirim || {};
  const yaz = (d) => onSave({ ...tanimlar, firmaBilgileri: { ...firma, siteBildirim: { ...ayar, ...d } } });
  const [acik, setAcik] = useState(false);
  const [son, setSon] = useState(null);
  const [deneniyor, setDeneniyor] = useState(false);
  const sonOku = React.useCallback(() => {
    if (!supabaseAcikMi()) return;
    supabaseIstek("site_bildirim_kaydi?select=id,tur,durum,zaman&order=zaman.desc&limit=5")
      .then((l) => setSon(Array.isArray(l) ? l : []), () => setSon("kurulu-degil"));
  }, []);
  useEffect(() => { if (acik) sonOku(); }, [acik, sonOku]);
  const dene = async () => {
    setDeneniyor(true);
    try {
      const y = await fetch(`${SUPABASE_URL}/functions/v1/site-bildirim`, {
        method: "POST", headers: { ...(await yetkiBasliklari()), "Content-Type": "application/json" }, body: JSON.stringify({ deneme: true }),
      });
      const j = await y.json().catch(() => ({}));
      showToast(j.tamam ? `Deneme e-postası gönderildi: ${j.mesaj || ""}` : `Sunucu: ${j.hata || `HTTP ${y.status} — site-bildirim fonksiyonu kurulu mu?`}`);
    } catch (e) {
      showToast(`Sunucuya ulaşılamadı: ${String((e && e.message) || e)}`);
    }
    setDeneniyor(false);
  };
  const alicilar = String(ayar.alicilar || "").split(/[,;\s]+/).filter((x) => /@/.test(x));
  return (
    <div data-site-bildirim-ayari="1" style={{ marginTop: 18 }}>
      <button type="button" onClick={() => setAcik(!acik)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
        {acik ? "▾" : "▸"} E-posta bildirimi — yeni talep ve müşteri kaydı{ayar.acik ? ` · açık (${alicilar.length} alıcı)` : " · kapalı"}
      </button>
      {acik && (
        <div style={{ marginTop: 8, display: "grid", gap: 8, maxWidth: 640 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input type="checkbox" data-site-bildirim-acik="1" checked={!!ayar.acik} onChange={(e) => yaz({ acik: e.target.checked })} />
            Web sitesinden sipariş talebi ya da müşteri kaydı gelince e-posta gönder (uygulama kapalıyken de)
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12 }}>
            Alıcılar (virgülle)
            <input data-site-bildirim-alicilar="1" defaultValue={ayar.alicilar || ""} key={ayar.alicilar || ""} placeholder="satis@firma.com, ikinci@firma.com"
              onBlur={(e) => { if (e.target.value !== (ayar.alicilar || "")) yaz({ alicilar: e.target.value }); }} />
          </label>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn-secondary" data-site-bildirim-dene="1" disabled={deneniyor || alicilar.length === 0} onClick={dene}>
              {deneniyor ? "Gönderiliyor…" : "Deneme gönder"}
            </button>
            <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Gönderen: Tanımlar › Firma › E-posta ayarları (gün sonu raporuyla aynı hesap).</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--erp-text-3)", lineHeight: 1.5 }}>
            Sunucu kurulumu bir kez: Supabase'de <span className="mono">site-bildirim</span> fonksiyonu
            (<span className="mono">supabase-site-bildirim-fonksiyonu.ts</span>) ve <span className="mono">site-bildirim.sql</span> (5 dakikada bir kontrol).
            E-postada müşteri, modeller, renk/beden çiftleri, ödeme ve not yer alır; fiyat ve şifre gitmez.
          </div>
          {son === "kurulu-degil" && <div style={{ fontSize: 12, color: "var(--erp-warning, #B26A00)" }}>Bildirim kaydı okunamadı — site-bildirim.sql henüz çalıştırılmamış olabilir.</div>}
          {Array.isArray(son) && (
            <div data-site-bildirim-son="1" style={{ fontSize: 12 }}>
              <b>Son bildirimler:</b>{son.length === 0 ? " henüz yok" : ""}
              {son.map((r) => (
                <div key={r.id} style={{ color: /^HATA/.test(r.durum || "") ? "var(--erp-danger)" : "var(--erp-text-2)" }}>
                  {String(r.zaman || "").slice(0, 16).replace("T", " ")} · {r.tur === "kayit" ? "müşteri kaydı" : "sipariş talebi"} · {r.durum}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SiteRaporuPaneli({ cariler }) {
  const [gun, setGun] = useState(90);
  const [veri, setVeri] = useState(null);
  const [hata, setHata] = useState("");
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    if (!acik || !supabaseAcikMi()) return;
    setVeri(null); setHata("");
    supabaseIstek("rpc/site_raporu", { method: "POST", body: JSON.stringify({ p_gun: gun }) })
      .then((l) => setVeri(Array.isArray(l) ? l : []), (e) => setHata(String((e && e.message) || e)));
  }, [acik, gun]);
  const ad = (id) => ((cariler || []).find((c) => c.id === id) || {}).unvan || id;
  const tarih = (t) => (t ? String(t).slice(0, 16).replace("T", " ") : "—");
  const top = (veri || []).reduce((a, r) => ({ talep: a.talep + r.talep, cift: a.cift + Number(r.cift || 0), siparis: a.siparis + r.siparis, red: a.red + r.red, bekleyen: a.bekleyen + r.bekleyen, giris: a.giris + r.giris, hatali: a.hatali + r.hatali }),
    { talep: 0, cift: 0, siparis: 0, red: 0, bekleyen: 0, giris: 0, hatali: 0 });
  const th = { textAlign: "left", padding: "4px 6px", fontSize: 11, color: "var(--erp-text-3)", borderBottom: "1px solid var(--erp-line)", whiteSpace: "nowrap" };
  const td = { padding: "4px 6px", fontSize: 12, borderBottom: "1px solid var(--erp-line)", whiteSpace: "nowrap" };
  const sag = { ...td, textAlign: "right" };
  return (
    <div data-site-raporu="1" style={{ marginTop: 18 }}>
      <button type="button" onClick={() => setAcik(!acik)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
        {acik ? "▾" : "▸"} Site raporu — talepler ve girişler
      </button>
      {acik && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
            {[[7, "7 gün"], [30, "30 gün"], [90, "90 gün"], [365, "1 yıl"]].map(([g, e]) => (
              <button key={g} type="button" className={gun === g ? "btn-primary" : "btn-secondary"} style={{ fontSize: 11, padding: "3px 10px" }} onClick={() => setGun(g)}>{e}</button>
            ))}
          </div>
          {hata && <div style={{ color: "var(--erp-danger)", fontSize: 12 }}>Rapor okunamadı (site-portal.sql çalıştırıldı mı?): {hata}</div>}
          {!hata && !veri && <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Yükleniyor…</div>}
          {veri && (
            <div style={{ overflowX: "auto" }}>
              <table data-site-raporu-tablo="1" style={{ borderCollapse: "collapse", width: "100%" }}>
                <thead><tr>
                  <th style={th}>Müşteri</th><th style={th}>Kullanıcı</th><th style={{ ...th, textAlign: "right" }}>Talep</th><th style={{ ...th, textAlign: "right" }}>Çift</th>
                  <th style={{ ...th, textAlign: "right" }}>Siparişe dönen</th><th style={{ ...th, textAlign: "right" }}>Reddedilen</th><th style={{ ...th, textAlign: "right" }}>Bekleyen</th>
                  <th style={th}>Son talep</th><th style={{ ...th, textAlign: "right" }}>Giriş</th><th style={{ ...th, textAlign: "right" }}>Hatalı deneme</th><th style={th}>Son giriş</th>
                </tr></thead>
                <tbody>
                  {veri.map((r) => (
                    <tr key={r.cariId}>
                      <td style={{ ...td, fontWeight: 600 }}>{ad(r.cariId)}</td>
                      <td style={{ ...td, color: "var(--erp-info)" }} className="mono">{r.kullanici || "—"}{r.kilitli ? " 🔒" : ""}</td>
                      <td style={sag}>{r.talep}</td><td style={sag}>{r.cift}</td>
                      <td style={{ ...sag, color: r.siparis ? "#2E7D4F" : undefined }}>{r.siparis}{r.talep ? ` (%${Math.round((r.siparis / r.talep) * 100)})` : ""}</td>
                      <td style={sag}>{r.red}</td><td style={{ ...sag, fontWeight: r.bekleyen ? 700 : 400 }}>{r.bekleyen}</td>
                      <td style={td}>{tarih(r.sonTalep)}</td>
                      <td style={sag}>{r.giris}</td><td style={{ ...sag, color: r.hatali >= 3 ? "var(--erp-danger)" : undefined }}>{r.hatali}</td>
                      <td style={td}>{tarih(r.sonGiris)}</td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700 }}>
                    <td style={td}>Toplam ({veri.length})</td><td style={td} />
                    <td style={sag}>{top.talep}</td><td style={sag}>{top.cift}</td><td style={sag}>{top.siparis}</td><td style={sag}>{top.red}</td><td style={sag}>{top.bekleyen}</td>
                    <td style={td} /><td style={sag}>{top.giris}</td><td style={sag}>{top.hatali}</td><td style={td} />
                  </tr>
                </tbody>
              </table>
              <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginTop: 4 }}>🔒 = 5 hatalı denemeden sonra 15 dk kilitli. Giriş kaydı 180 gün saklanır.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
