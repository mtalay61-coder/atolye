// K-8 KİMLİK ÖLÇÜMÜ (21 Aralık 2026; wplan 249 §16.33) — pilot tarayıcısında, uygulama sekmesinde konsoldan / tarayıcı aracından çalıştırılır.
// Amaç (kullanıcı): "Ekrandaki kişiyle sunucuya giden kimlik her aşamada eşleşsin." Üç kimlik yan yana konur:
//   ekran   = üst menünün `data-aktif-kullanici` öz niteliği (ERP kullanıcı kaydının opak no'su);
//   depo    = `oturum:aktif.kullaniciId` (yenilemede geri yüklenecek kayıt);
//   sunucu  = jetonun SUNUCUNUN doğruladığı sahibi (`/auth/v1/user`), sunucunun döndürdüğü Tanımlar kaydına (`rpc/tanimlar_oku`) sunucu
//             iz kuralıyla eşlenir (iz_kisi: kayıtlı e-posta, yoksa kullanıcı adından türetilen @atolye.local adresi).
// SALT OKUR: yalnız GET /auth/v1/user ve POST rpc/tanimlar_oku (okuma işlevi; istemcinin her açılışta çağırdığı aynı uç). Yazma YOK.
// GİZLİLİK: jeton, anahtar, e-posta, kişi adı BASILMAZ — yalnız opak kayıt no'ları, doğru/yanlış, sayılar. "?" yalnız menü harfinin
// soru işareti olup olmadığı olarak raporlanır.
// Kullanım: aşama adını ilk satırdaki ASAMA'ya yazıp tamamını çalıştırın; sonuç tek satırlık JSON.
(async () => {
  const ASAMA = "ASAMA-ADI";
  const oku = (a) => { try { return JSON.parse(localStorage.getItem(a) || "null"); } catch (e) { return "bozuk"; } };
  const firma = oku("firma:secim") || {};
  const depo = oku("oturum:aktif");
  const jeton = oku("atolye:oturum");
  const kim = document.querySelector("[data-aktif-kullanici]");
  const menu = document.querySelector('button[aria-label="Kullanıcı menüsü"]');
  const s = {
    asama: ASAMA,
    ekranId: kim ? kim.getAttribute("data-aktif-kullanici") || null : null,
    girisEkrani: !!document.querySelector("[data-giris-ekrani]"), bulutGirisEkrani: !!document.querySelector("[data-bulut-giris-ekrani]"),
    menuSoruIsareti: menu ? menu.textContent.trim() === "?" : null,
    depoId: depo && depo !== "bozuk" ? depo.kullaniciId || null : depo, depoBulut: depo && depo !== "bozuk" ? !!depo.bulut : null,
    depoYasDk: depo && depo.zaman ? Math.round((Date.now() - depo.zaman) / 60000) : null,
    jetonVar: !!(jeton && jeton.erisim), jetonKalanDk: jeton && jeton.sonaErme ? Math.round((jeton.sonaErme - Date.now()) / 60000) : null,
    sunucuId: null, sunucuNot: null,
  };
  // BEKLEYEN KAYIT SAHİPLİĞİ (kullanıcı: "Bekleyen kayıt sahipliği korunsun"): içerik BASILMAZ — yalnız `bekleyen:` anahtarlarının adı
  // (firma eki atılır), uzunluğu ve sahip etiketindeki opak kullanıcı no'su. Aşamalar arasında değişmemesi beklenir (giriş / çıkış
  // bekleyen deftere dokunmamalı; boş demette sahip etiketi açılışta şimdiki kullanıcıya yazılır — 049).
  s.bekleyen = Object.keys(localStorage).filter((a) => a.startsWith("bekleyen:")).sort().map((a) => {
    const v = localStorage.getItem(a) || "";
    let sahip;
    // Etiket `kullanici` = "sub:<jeton sub>~<görme özeti>" (049 / 158) ya da yedekte e-posta — DEĞERİ BASILMAZ; yalnız şimdiki jetonun
    // sahibine mi ait olduğu sınıflanır.
    if (a.startsWith("bekleyen:sahip")) {
      try {
        const o = JSON.parse(v); const k = String((o && o.kullanici) || "").split("~")[0];
        let sub = ""; try { sub = JSON.parse(atob(String((jeton && jeton.erisim) || "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub || ""; } catch (e) { /* */ }
        sahip = !k ? "etiketsiz" : k === "oturumsuz" ? "oturumsuz" : ((sub && k === "sub:" + sub) || (!sub && jeton && k === String(jeton.email || "").trim().toLowerCase())) ? "şimdiki-jeton" : "başka";
      } catch (e) { sahip = "json-değil"; }
    }
    return a.replace(/@.*$/, "@…") + ":" + v.length + (sahip ? ":sahip=" + sahip : "");
  });
  const turet = (k) => {
    const h = { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u" };
    return String((k && k.kullaniciAdi) || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, (x) => h[x] || x).replace(/[^a-z0-9._-]/g, "") + "@atolye.local";
  };
  if (s.jetonVar && firma.url && firma.anahtar) {
    try {
      const bas = { apikey: firma.anahtar, Authorization: "Bearer " + jeton.erisim };
      const u = await fetch(firma.url + "/auth/v1/user", { headers: bas });
      if (!u.ok) { s.sunucuNot = "auth/v1/user " + u.status; }
      else {
        const e = String(((await u.json()) || {}).email || "").toLowerCase();
        s.jetonSahibiDepodakiyleAyni = !!(jeton.email && String(jeton.email).toLowerCase() === e);
        const t = await fetch(firma.url + "/rest/v1/rpc/tanimlar_oku", { method: "POST", headers: { ...bas, "Content-Type": "application/json" }, body: "{}" });
        if (!t.ok) { s.sunucuNot = "tanimlar_oku " + t.status; }
        else {
          const satirlar = await t.json();
          const liste = [].concat(...(Array.isArray(satirlar) ? satirlar : []).map((r) => ((r && r.veri) || {}).kullanicilar || []));
          const es = liste.filter((k) => k && !k.epostaGizli && ((k.eposta && String(k.eposta).toLowerCase() === e) || (!k.eposta && turet(k) === e)));
          s.sunucuId = es.length === 1 ? es[0].id : null;
          s.sunucuNot = es.length === 1 ? "tek kayıt" : `${es.length} kayıt eşleşti`;
          s.sunucuKaydindaAdVar = es.length === 1 ? !!String(es[0].ad || "").trim() : null;
        }
      }
    } catch (e) { s.sunucuNot = "hata: " + String(e && e.message).slice(0, 60); }
  } else if (!s.jetonVar) { s.sunucuNot = "jeton yok"; }
  s.ekran_depo = s.ekranId != null && s.ekranId === s.depoId;
  s.ekran_sunucu = s.ekranId != null && s.ekranId === s.sunucuId;
  return JSON.stringify(s);
})();
