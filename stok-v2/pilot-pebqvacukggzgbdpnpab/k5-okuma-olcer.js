// PİLOT K-5 — TARAYICI KONSOLU OKUMA ÖLÇERİ (20 Aralık 2026; wplan 249 §16.26). Yalnız OKUR (GET + okuma işlevi POST'u); hiçbir şey yazmaz.
// NEDEN konsolda: dar kullanıcının okuma sınırı gerçek tarayıcı → gerçek oturum jetonu → PostgREST yolundan ölçülsün (yönetim bağlantısıyla
// rol taklidi bunun yerine geçmez). Uygulamanın kendi kayıtlarından okur: oturum `atolye:oturum`, firma bağlantısı `firma:secim`.
// BASMAZ: jeton, e-posta, ad, telefon, adres, vergi no, fiyat, ücret — hiçbir DEĞER. Yalnız: HTTP durumu, satır sayısı, alan başına
// "dolu / boş / gizli / yok" SAYISI ve K5 sınama kaydının alan durumları. Kullanıcı yalnız bilinen pilot kullanıcı adıyla gösterilir.
// Hedef pilot değilse (adres pebqvacukggzgbdpnpab içermiyorsa) hiçbir istek atmadan durur.
(async () => {
  const PROJE = "pebqvacukggzgbdpnpab";
  const BILINEN = ["yonetici", "ucretsiz", "fiyatsiz", "planlama", "depo"];
  let o, f;
  try { o = JSON.parse(localStorage.getItem("atolye:oturum") || "null"); f = JSON.parse(localStorage.getItem("firma:secim") || "null"); } catch (e) { return "DUR: yerel kayıt okunamadı"; }
  if (!o || !o.erisim) return "DUR: oturum yok";
  const url = f && typeof f.url === "string" ? f.url.replace(/\/+$/, "") : "";
  if (!url.includes(PROJE)) return "DUR: bağlantı pilot değil — istek atılmadı";
  if (!f || !/^sb_publishable_/.test(String(f.anahtar || ""))) return "DUR: açık (publishable) anahtar yok — istek atılmadı";
  const ad = String(o.email || "").split("@")[0];
  const kim = BILINEN.includes(ad) ? ad : "baska";
  const H = { apikey: f.anahtar, Authorization: "Bearer " + o.erisim };
  const cikti = ["olcer|kullanici=" + kim + "|zaman=" + new Date().toLocaleString("tr-TR")];
  const durum = (v) => (v === undefined ? "yok" : v === null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && v && !Array.isArray(v) && !Object.keys(v).length) ? "bos" : "dolu");
  const alanOzeti = (dizi, alanlar) => alanlar.map((a) => {
    let d = 0, b = 0, g = 0, y = 0;
    dizi.forEach((r) => { const gz = Array.isArray(r.gizli_alanlar) && r.gizli_alanlar.includes(a); const s = durum(r[a]); if (gz) g++; else if (s === "dolu") d++; else if (s === "bos") b++; else y++; });
    return a + ":dolu=" + d + ",bos=" + b + ",gizli=" + g + ",yok=" + y;
  }).join("|");
  const k5Ozeti = (dizi, adAlani, alanlar) => {
    const k = dizi.filter((r) => typeof r[adAlani] === "string" && r[adAlani].startsWith("K5 "));
    return "k5_satir=" + k.length + (k.length ? "|" + k.map((r) => alanlar.map((a) => a + "=" + (Array.isArray(r.gizli_alanlar) && r.gizli_alanlar.includes(a) ? "gizli" : durum(r[a]))).join(",")).join(";") : "");
  };
  // Tablo / görünüm: yalnız durum + toplam satır (Content-Range); gövde okunmaz.
  const say = async (yol) => {
    try {
      const r = await fetch(url + "/rest/v1/" + yol, { headers: { ...H, Prefer: "count=exact", Range: "0-0" }, cache: "no-store" });
      const cr = r.headers.get("content-range") || "";
      cikti.push("tablo|" + yol + "|http=" + r.status + "|satir=" + (r.ok ? (cr.split("/")[1] || "?") : "-"));
    } catch (e) { cikti.push("tablo|" + yol + "|ag_hatasi"); }
  };
  // Okuma işlevi: dizi döner; yalnız sayı / alan durumu sayısı.
  const islev = async (ad, govde, isle) => {
    try {
      const r = await fetch(url + "/rest/v1/rpc/" + ad, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(govde), cache: "no-store" });
      if (!r.ok) { cikti.push("islev|" + ad + "|http=" + r.status); return; }
      const j = await r.json();
      const dizi = Array.isArray(j) ? j : [];
      const gizli = [...new Set(dizi.flatMap((x) => (Array.isArray(x.gizli_alanlar) ? x.gizli_alanlar : [])))].sort();
      cikti.push("islev|" + ad + "|http=" + r.status + "|satir=" + dizi.length + "|gizli_alanlar=" + (gizli.join(",") || "-") + (isle ? "|" + isle(dizi) : ""));
    } catch (e) { cikti.push("islev|" + ad + "|ag_hatasi"); }
  };
  const CARI = ["telefon", "adres", "vergi_no", "ek"];
  const URUN = ["alis_fiyati", "satis_fiyati", "proses_ucretleri"];
  await islev("cariler_oku", { p_sutunlar: ["unvan", ...CARI], p_sinir: 1000, p_atla: 0, p_idler: null }, (d) => alanOzeti(d, CARI) + "|" + k5Ozeti(d, "unvan", CARI));
  await islev("urunler_oku", { p_sutunlar: ["ad", ...URUN], p_sinir: 1000, p_atla: 0, p_idler: null }, (d) => alanOzeti(d, URUN) + "|" + k5Ozeti(d, "ad", URUN));
  await islev("siparisler_oku", { p_sutunlar: null, p_sinir: 1000, p_atla: 0, p_idler: null, p_durum_hesap: false });
  await islev("fis_listesi_oku", { p_sinir: 1000, p_atla: 0 });
  // Tek satırlık belge: yalnız üst düzey anahtarların dizi uzunluğu (ör. kasalar=1) — içerik basılmaz.
  const belge = (d) => { const v = d[0] && d[0].veri && typeof d[0].veri === "object" ? d[0].veri : {};
    return "veri=" + (Object.keys(v).sort().map((k) => k + (Array.isArray(v[k]) ? "=" + v[k].length : "")).join(",") || "-"); };
  await islev("muhasebe_oku", {}, belge);
  await islev("fis_defteri_oku", {}, belge);
  await islev("cop_oku", {});
  // Doğrudan sütun okuması (maskeli işlevi atlama denemesi): yalnız durum + sayı.
  for (const y of ["cariler?select=id", "cariler?select=telefon,adres,vergi_no", "urunler?select=id", "urunler?select=alis_fiyati,satis_fiyati,proses_ucretleri", "siparisler?select=id", "car_hareket?select=id", "kas_hesap?select=id", "kas_hareket?select=id",
                   "onaylar?select=id", "onay_uygulama?select=onay_id", "cop?select=id", "tnm_ucret_gizli?select=*", "stk2_bakiye_v?select=*", "stk2_depo_durum_v?select=*",
                   "stk2_hareket?select=*", "stk2_fis?select=*"]) await say(y);
  const metin = cikti.join("\n");
  console.log(metin);
  return metin;
})()
