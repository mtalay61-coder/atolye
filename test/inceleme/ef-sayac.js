// EDGE FUNCTION'SIZ ÇALIŞMA SAYACI (18 Aralık 2026; wplan 248 — kullanıcı: "Çekirdek giriş ve ERP işlemlerinin bunlar olmadan
// çalışacağını doğrula.")
// NE YAPAR: `node --require test/inceleme/ef-sayac.js <ekran takımı>` ile yüklenir; takım dosyalarına DOKUNMADAN yerel köprünün
// (`gercek-pg-kopru.js` kopruKur) `bagla`sını sarar. Köprü zaten /functions/v1/* isteklerine 404 döner (Edge Function kurulmamış proje
// gibi) — bu sarmalayıcı yalnız SAYAR: her /functions/v1/ isteği ve 2xx olmayan her /rest/v1/ yanıtı EF_SAYAC dosyasına bir JSON satırı
// olarak yazılır (yöntem, yol, durum). Yanıt değişmez. Böylece "takım Edge Function'sız ortamda geçti" iddiası, hangi fonksiyonun
// gerçekten çağrıldığı ve uygulamanın 404'ten sonra devam ettiği bilgisiyle birlikte kanıtlanır.
const fs = require("fs");
const path = require("path");
const DOSYA = process.env.EF_SAYAC;
if (!DOSYA) throw new Error("EF_SAYAC (çıktı dosyası) verilmeli");
const m = require(path.join(__dirname, "../gercek-pg-kopru.js"));
const asil = m.kopruKur;
m.kopruKur = (...a) => {
  const k = asil(...a);
  k.bagla = async (sayfa) => {
    await sayfa.route(/\/(rest|auth|functions)\/v1\//, async (r) => {
      const istek = r.request();
      const y = await k.__yanitla(istek);
      const u = new URL(istek.url());
      const fonk = /\/functions\/v1\//.test(u.pathname);
      const durum = y.status || 200;
      if (fonk || (/\/rest\/v1\//.test(u.pathname) && (durum < 200 || durum > 299))) {
        fs.appendFileSync(DOSYA, JSON.stringify({ tur: fonk ? "fonksiyon" : "rest", m: istek.method(), yol: u.pathname.replace(/^.*\/(rest|functions)\/v1\//, "$1/"), durum }) + "\n");
      }
      await r.fulfill(y);
    });
  };
  return k;
};
