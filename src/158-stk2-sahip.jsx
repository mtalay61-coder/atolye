// ═════════════ MODEL 2 — BELİRSİZ İŞLEM KAYITLARININ SAHİPLİĞİ (A4 2. dilim kapanışı, 14 Aralık 2026; yalnız yerel dal) ═════════════
// SORUN (kullanıcı: "Ortak cihazdaki kullanıcı ve firma değişimi artık doğrulanmış bir içerik gizliliği açığıdır; yalnız kullanım engeli
// diye bırakma"): yanıtı kaybolan işlemin kaydı (istek kimliği + gövde + ekran etiketi) tarayıcıda TEK anahtarda duruyordu
// (`stk2:belirsiz`, `stk2:ucret-belirsiz` …). Anahtar kimseye ait değildi: aynı cihazda oturum açan başka kullanıcı şeritte ürün / proses
// adını görüyor, "Sonucu doğrula" ile o gövdeyi KENDİ oturumuyla gönderebiliyordu; firma değişiminde de kayıt öteki firmanın ekranına
// taşınıyordu (bu anahtarlar `FIRMAYA_OZEL_ANAHTARLAR`'da yok).
//
// KURAL (kullanıcı, aynen yönler):
//  1. Belirsiz kayıtlar firma ve kullanıcı KİMLİĞİYLE ayrılır (AD ile değil): anahtar `<taban>@<firma>/<kullanıcı>`.
//     Firma = yerel depo kimliği (`firmaDepoKimligi`: Supabase proje kimliği — firma kodundan / adından değil, bağlanılan projenin
//     adresinden; ya da "demo"). Kullanıcı = bulut hesabının SABİT kimliği: erişim jetonunun `sub` alanı (sunucudaki `auth.uid()`; sahiplik
//     kuralı M2426 da onunla işler) → "sub:<kimlik>". Firma adı, firma kodu, kullanıcı adı, görünen ad ya da e-posta değişse de anahtar
//     değişmez, kayıt sahibini kaybetmez / değiştirmez (1.744.918; 1.744.917'de e-posta önceydi). E-posta YALNIZ jetonda `sub` okunamazsa
//     (yerel sınama köprüsünün jetonu JWT değildir) kullanılır. Ekran yalnız KENDİ anahtarını okur / yazar / siler.
//  2. Başkasının kaydının içeriği GÖSTERİLMEZ, onun oturumuyla GÖNDERİLMEZ: başka anahtarlar hiç ayrıştırılmaz (JSON.parse yok);
//     ekran yalnız "bu cihazda başka kullanıcıya / firmaya ait N kayıt var" der.
//  3. Kayıt sahibine dönüldüğünde kayıt korunmuş olur: hiçbir yol başkasının anahtarını silmez (oturum kapatma, firma değişimi dahil).
//  4. Eski SAHİPSİZ kayıtlar (bu sürümden önce yazılmış, çıplak `<taban>` anahtarı) otomatik SAHİPLENİLMEZ ve SİLİNMEZ: içerik
//     gösterilmez, gönderilmez; ekran yalnız sayısını söyler. Kimin olduğu bilinemez — elle ele alınır (açık iş).
// SINIR: giriş sistemi kapalı firmada bulut jetonu yoktur → kullanıcı "oturumsuz"; o cihazdaki herkes aynı kovayı paylaşır (firma yine
// ayrıdır). Uygulamada kullanıcı tanımı olsa bile sunucu kimliği olmadan ayırt edilemez; bu durum ölçülmedi.
const STK2_BELIRSIZ_TABANLAR = [
  "stk2:belirsiz", "stk2:tanim-belirsiz", "stk2:ucret-belirsiz", "stk2:ucret-yonetim-belirsiz",
  "stk2:hakedis-taslak-belirsiz", "stk2:hakedis-sinif-belirsiz", "stk2:hakedis-onay-belirsiz",
  "stk2:hakedis-duzeltme-belirsiz",   // A4-4E (159-stk2-hakedis3-duzeltme)
  "stk2:satinalma-plan-belirsiz",     // B-1c (078 satın alma planlaması, M7b2b) — 1.744.951
  "stk2:uretim-plan-belirsiz",        // D1 üretim planı (078, M10 siparis_uretim_planla; karışık onayda satın alma yarısı dahil) — 1.744.953
  "onay:karar-belirsiz",             // onay kararı yanıt kaybı (075 onayaKarar) — 1.744.972
];
// Oturumun kullanıcısı: ÖNCE erişim jetonunun `sub` alanı (Supabase Auth hesabının değişmez kimliği = sunucudaki auth.uid()). Jeton
// imzası burada DOĞRULANMAZ (gerek yok: yalnız kendi tarayıcı kaydını hangi kovaya koyacağını seçer; sunucu her istekte jetonu kendisi
// doğrular, başkasının isteğine M2426 verir). `sub` okunamazsa oturum e-postası (yalnız yerel sınama köprüsünde olur: jetonu JWT değil).
function stk2JetonSub(erisim) {
  try {
    const p = String(erisim || "").split(".")[1] || "";
    if (!p) return "";
    const y = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    const sub = String((y && y.sub) || "");
    return /^[A-Za-z0-9._-]{1,80}$/.test(sub) ? sub : "";
  } catch (e) { return ""; }
}
function stk2OturumKullanicisi() {
  try {
    if (!_oturum && !_oturumOkundu) oturumBaslat();
    if (!_oturum) return "";
    const sub = stk2JetonSub(_oturum.erisim);
    if (sub) return "sub:" + sub;
    const e = String(_oturum.email || "").trim().toLowerCase();   // e-posta ASCII; tr küçültmesi I → ı yapardı
    return /^[a-z0-9._+-]{1,64}@[a-z0-9.-]{1,120}$/.test(e) ? e : "";
  } catch (e) { return ""; }
}
function stk2BelirsizSahibi() {
  let firma = "";
  try { firma = firmaDepoKimligi(AKTIF_FIRMA); } catch (e) { /* */ }
  return { firma: firma || "varsayilan", kullanici: stk2OturumKullanicisi() || "oturumsuz" };
}
// Her çağrıda yeniden hesaplanır (sayfa yenilenmeden çıkış / giriş olursa yeni kullanıcı kendi kovasını görür).
function stk2SahipliAnahtar(taban) {
  const s = stk2BelirsizSahibi();
  return `${taban}@${s.firma}/${s.kullanici}`;
}
// Cihazdaki öteki kayıtlar — YALNIZ SAYI. Değerler okunmaz. `ekAnahtarlar`: IndexedDB'deki (hakediş deposu) anahtarlar.
function stk2BelirsizDigerleri(ekAnahtarlar = []) {
  const benim = new Set(STK2_BELIRSIZ_TABANLAR.map(stk2SahipliAnahtar));
  const s = stk2BelirsizSahibi();
  const sonuc = { baskaKullanici: 0, baskaFirma: 0, sahipsiz: 0 };
  let ls = [];
  try { ls = Object.keys(localStorage); } catch (e) { /* depo yok */ }
  const gorulen = new Set();
  for (const a of [...ls, ...ekAnahtarlar]) {
    const k = String(a);
    if (gorulen.has(k) || benim.has(k)) continue;
    gorulen.add(k);
    for (const t of STK2_BELIRSIZ_TABANLAR) {
      if (k === t) { sonuc.sahipsiz += 1; break; }
      if (k.startsWith(t + "@")) {
        const firma = k.slice(t.length + 1).split("/")[0];
        if (firma === s.firma) sonuc.baskaKullanici += 1; else sonuc.baskaFirma += 1;
        break;
      }
    }
  }
  return sonuc;
}
// Hakediş deposunun IndexedDB'sindeki anahtarlar (yansısı olmayan eski / başka kayıtlar da sayılsın). Hata → boş.
async function stk2BelirsizIdbAnahtarlari() {
  try {
    const idb = typeof window !== "undefined" ? window.indexedDB : null;
    if (!idb) return [];
    // Veritabanı yoksa açmak onu YARATIR; önce listede var mı bakılır (destek yoksa açılır — boş tablo zararsız).
    if (idb.databases) { const l = await idb.databases(); if (!l.some((d) => d && d.name === "stk2-hakedis-belirsiz")) return []; }
    return await new Promise((ok) => {
      const r = idb.open("stk2-hakedis-belirsiz", 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kayit")) r.result.createObjectStore("kayit"); };
      r.onerror = () => ok([]); r.onblocked = () => ok([]);
      r.onsuccess = () => {
        const db = r.result;
        try {
          const q = db.transaction("kayit", "readonly").objectStore("kayit").getAllKeys();
          q.onsuccess = () => { db.close(); ok((q.result || []).map(String)); };
          q.onerror = () => { db.close(); ok([]); };
        } catch (e) { db.close(); ok([]); }
      };
    });
  } catch (e) { return []; }
}
// Modül başındaki içeriksiz bildirim. Düğme YOK: bu oturum başkasının kaydıyla hiçbir şey yapamaz; sahipsiz kayıt da elle ele alınır.
function Stk2BelirsizDigerUyari() {
  const [d, setD] = useState(() => stk2BelirsizDigerleri());
  useEffect(() => {
    let canli = true;
    const yenile = async () => { const ek = await stk2BelirsizIdbAnahtarlari(); if (canli) setD(stk2BelirsizDigerleri(ek)); };
    yenile();
    window.addEventListener("storage", yenile);
    return () => { canli = false; window.removeEventListener("storage", yenile); };
  }, []);
  const baska = d.baskaKullanici + d.baskaFirma;
  if (!baska && !d.sahipsiz) return null;
  return (
    <div data-stk2-diger-belirsiz="1" data-stk2-diger-baska={baska} data-stk2-diger-baska-kullanici={d.baskaKullanici}
      data-stk2-diger-baska-firma={d.baskaFirma} data-stk2-diger-sahipsiz={d.sahipsiz}
      style={{ margin: "0 0 10px", padding: "8px 12px", borderRadius: 8, fontSize: 12.5, lineHeight: 1.5,
        background: "var(--erp-bg-soft, rgba(127,127,127,.08))", border: "1px solid var(--erp-border, rgba(127,127,127,.3))" }}>
      {baska > 0 && (
        <div data-stk2-diger-baska-metin="1">
          Bu cihazda <b>başka bir kullanıcıya{d.baskaFirma ? " ya da firmaya" : ""} ait {baska}</b> sonucu belirsiz işlem kaydı var.
          İçeriği gösterilmez ve bu oturumla gönderilmez; kayıt silinmez — sahibi bu cihazda oturum açınca kendi ekranında görür.
        </div>
      )}
      {d.sahipsiz > 0 && (
        <div data-stk2-diger-sahipsiz-metin="1">
          Bu cihazda <b>sahibi belirlenemeyen {d.sahipsiz}</b> eski belirsiz işlem kaydı var (önceki sürümde kullanıcıya bağlanmadan
          yazılmış). İçeriği gösterilmez, gönderilmez, kimseye otomatik atanmaz ve silinmez; Yönetici ile ele alınmalıdır.
        </div>
      )}
    </div>
  );
}
