// PİLOT K-5 OLAY KANITI — TARAYICI KONSOLU (20 Aralık 2026; wplan 249 §16.27). YALNIZ OKUR: localStorage'a yazmaz, ağa istek atmaz.
// NEDEN: kasa çöp kaydının sunucu reddi (ör. CP003) istemcide yalnız bu cihazın yerel defterlerinde kalır (sunucuda niyet bile yazılmaz);
// sekme / gizli pencere kapanınca ya da site verisi silinince kaybolur. Bu parça o defterlerin YAPISINI basar.
// BASILIR: anahtar adları, tablo adları, kayıt kimlikleri (kasa-… / cop-… — üretilmiş kimlik), ret kodları, zamanlar, sayılar.
// BASILMAZ: jeton, e-posta (yalnız bilinen pilot kullanıcı adı), ad-soyad, ret iletisinin metni, kaydın içeriği.
(() => {
  const BILINEN = ["yonetici", "ucretsiz", "fiyatsiz", "planlama", "depo"];
  const out = ["kanit|zaman=" + new Date().toLocaleString("tr-TR") + "|adres=" + location.pathname.split("/").pop() + "|anahtar_sayisi=" + localStorage.length];
  const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return "BOZUK"; } };
  const kimlik = (x) => (/^[A-Za-z0-9_.:\/-]{1,80}$/.test(String(x)) ? String(x) : "#" + String(x).length);
  const zam = (v) => (v && typeof v === "object" ? (v.zaman || v.tarih || v.silinmeTarihi || "") : "");
  const keys = Object.keys(localStorage).sort();
  out.push("anahtarlar|" + keys.filter((k) => /bekleyen|inceleme|oturum|cop|muhasebe|kasa|firma|sonhal|taban/i.test(k)).join(","));
  keys.forEach((k) => {
    const v = oku(k);
    if (/atolye:oturum$/.test(k)) {
      const o = v && typeof v === "object" ? v : null;
      const ad = o && typeof o.email === "string" ? o.email.split("@")[0] : "";
      out.push("oturum|" + k + "|var=" + !!o + "|erisim_var=" + !!(o && o.erisim) + "|yenileme_var=" + !!(o && o.yenileme)
        + "|sona_erme=" + (o && o.sonaErme ? new Date(o.sonaErme).toLocaleString("tr-TR") : "-") + "|kullanici=" + (BILINEN.includes(ad) ? ad : ad ? "baska" : "-"));
    } else if (/bekleyen:inceleme$/.test(k) && v && typeof v === "object") {
      Object.keys(v).sort().forEach((t) => Object.keys(v[t] || {}).sort().forEach((id) => {
        const r = v[t][id] || {};
        out.push("inceleme|" + t + "|" + kimlik(id) + "|kod=" + kimlik(r.kod || "-") + "|zaman=" + (r.zaman || "-") + "|kayit_yedegi=" + !!r.kayit);
      }));
    } else if (/bekleyen:kayitlar$/.test(k) && v && typeof v === "object") {
      Object.keys(v).sort().forEach((t) => {
        const b = v[t] || {};
        Object.keys(b).sort().forEach((bol) => {
          const ids = b[bol] && typeof b[bol] === "object" ? Object.keys(b[bol]) : [];
          out.push("bekleyen_kayit|" + t + "|" + bol + "|sayi=" + ids.length + "|" + ids.slice(0, 20).map(kimlik).join(","));
        });
      });
    } else if (/bekleyen:yazma$/.test(k) && v && typeof v === "object") {
      Object.keys(v).sort().forEach((a) => out.push("bekleyen_yazma|" + kimlik(a) + "|zaman=" + zam(v[a]) + "|alanlar=" + (v[a] && typeof v[a] === "object" ? Object.keys(v[a]).sort().join(",") : typeof v[a])));
    }
  });
  const m = out.join("\n");
  console.log(m);
  return m;
})()
