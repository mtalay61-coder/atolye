// =============================================================================================
// FİŞSİZ HAREKET OLMAZ
//
// KURAL: stok ya da cari, elle ya da sistem tarafından — her hareketin bir fiş numarası vardır.
// İstisnasız.
//
// GEREKÇE: fiş numarası bir hareketin NEREDEN GELDİĞİNİ anlatan tek alandır. Fişsiz hareket,
// aylar sonra "bu 14 metre nereden çıktı" sorusunun cevapsız kalması demektir; Fişler sekmesi
// tam olarak bu soruyu cevaplamak için var. Sistemin kendi ürettiği hareket de fişsiz kalmaz —
// aksine, kullanıcının hatırlamadığı hareket asıl onun ürettiğidir.
//
// Numara okunabilir ve konuşurken kullanılabilir olmalı: ön ek kaynağı, tarih ne zaman olduğunu,
// son blok da aynı gün içindeki kayıtları birbirinden ayırır.
//     MH-20260830-K3F7   muhasebe (kasa/banka) kaynaklı
//     EL-20260830-A91C   elle girilen cari hareketi
//     1004-Kesim         üretim (sipariş numarası + proses)
//     ACILIS-2026-08-30  açılış / defter düzeltmesi
let _fisSayac = 0;

// İŞLEM TİPİNDEN FİŞ ÖN EKİ.
// Numaranın ilk bakışta ne olduğunu söylemesi için: THS-… tahsilat, ODM-… ödeme, AF/SF alış/satış.
// Eskiden elle girilen her hareket "EL-" alıyordu ve tahsilat ile ödeme numaradan ayırt edilemiyordu.
const FIS_ON_EKI = { "Alış": "AF", "Satış": "SF", "Ödeme": "ODM", "Tahsilat": "THS" };
function fisOnEki(tip) {
  return FIS_ON_EKI[tip] || "EL";
}

// SIRA NUMARALI FİŞ NO — "THS-20260902-001", "THS-20260902-002"…
//
// `fisNoUret` rastgele bir son blok kullanıyor ("EL-20260902-02ZQYK"): çakışmayı imkânsıza yakın
// kılıyor ama insan için okunaksız ve "kaçıncı tahsilat" bilgisini taşımıyor. Muhasebede numaranın
// SIRALI olması bekleniyor.
//
// TAKAS AÇIK OLSUN: sıra numarası mevcut kayıtlardan hesaplanıyor. İki kullanıcı AYNI GÜN,
// AYNI TİPTE, birbirinden habersiz (çevrimdışı) kayıt girerse ikisi de aynı sırayı bulabilir.
// Rastgele blok bunu seyrekleştiriyordu, sıra numarası bu güvenceyi bırakıyor. Karşılığında
// numara okunur ve sayılabilir oluyor — kullanıcının istediği bu.
// Yine de aynı cihazda çakışma İMKÂNSIZ: üretilen numara mevcutlarda varsa bir sonrakine geçiliyor.
// FİŞ NUMARASI BİÇİMİ (kullanıcı, 17 Eylül: "AF-20260917-002 çok uzun, onu 0917002 olarak
// güncelleyelim ve bu mantık her fişte aynı olsun").
//
// Eski: `AF-20260917-002` → 17 karakter, telefonda satırı taşıyor ve okunması zor.
// Yeni: `AF-0917002` → ay+gün (4) + sıra (3). Yıl atıldı: fişin yılı zaten tarihinden belli ve
// atölye numarayı gün içinde konuşuyor ("bugünün 002'si"). Ön ek işin cinsini söylüyor.
//
// ÇAKIŞMA: yıl atıldığı için aynı ay-gün gelecek yıl tekrar eder. Sıra hesabı MEVCUT NUMARALARA
// bakıyor, o yüzden aynı gün içinde çakışma imkânsız; yıllar arası tekrar ise farklı tarihli iki
// fiş demek ve kayıtta tarih zaten var. Buna karşılık kısalık her gün işe yarıyor.
function fisGunKodu() {
  return bugunYerel().replace(/-/g, "").slice(4);   // 20260917 → 0917
}

function fisNoSiradaki(onEk, mevcutNumaralar) {
  const gun = fisGunKodu();
  const kok = `${onEk}-${gun}`;
  const kume = new Set((mevcutNumaralar || []).filter(Boolean).map(String));
  let enBuyuk = 0;
  kume.forEach((no) => {
    if (!no.startsWith(kok)) return;
    const son = no.slice(kok.length);
    if (/^\d+$/.test(son)) enBuyuk = Math.max(enBuyuk, parseInt(son, 10));
  });
  let sira = enBuyuk + 1;
  while (kume.has(kok + String(sira).padStart(3, "0"))) sira++;
  return kok + String(sira).padStart(3, "0");
}

// Bütün cari hareketlerindeki fiş numaraları — sıra hesabı için.
function tumFisNumaralari(cariler) {
  const cikan = [];
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => { if (h.fisNo) cikan.push(h.fisNo); }));
  return cikan;
}

function fisNoUret(onEk) {
  const g = fisGunKodu();
  // İKİ PARÇALI SON BLOK — ikisi de gerekli:
  //   sayaç    aynı bilgisayarda üretilen iki numaranın çakışmasını İMKÂNSIZ kılar
  //   rastgele farklı bilgisayarların aynı sayaç değerine gelmesini seyrekleştirir
  // Yalnızca rastgele 4 karakterle 5000 üretimde 12 çakışma çıkıyordu; çakışan fiş numarası,
  // izlenebilirliğin kendisini bozar.
  const sayac = (_fisSayac = (_fisSayac + 1) % 1296).toString(36).padStart(2, "0").toUpperCase();
  const rastgele = Math.random().toString(36).slice(2, 6).toUpperCase();
  // Aynı biçim: ön ek + ay/gün + son blok (ODM-0917002 gibi sıralı numaraya benzesin diye
  // araya tire konmuyor).
  return `${onEk}-${g}${sayac}${rastgele}`;
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// "1 yabancı para = X TRY" formatındaki bir kur haritası (Muhasebe'deki kurlar ile aynı format)
// kullanarak, bir tutarı kaynakPB'den hedefPB'ye çevirir. TL hiçbir zaman doğrudan kur haritasında
// tutulmaz (kur her zaman "1 X = ? TRY" yönünde saklanır) — bu yüzden TL'ye çevirirken çarpma,
// TL'den çevirirken bölme kullanılır. Gereken kur yoksa null döner (sessizce yanlış hesaplanmaz).
function paraCevirGenel(tutar, kaynakPB, hedefPB, kurlarMap) {
  if (kaynakPB === hedefPB) return tutar;
  if (hedefPB === "TRY") {
    const kur = (kurlarMap || {})[kaynakPB];
    return kur > 0 ? tutar * kur : null;
  }
  if (kaynakPB === "TRY") {
    const kur = (kurlarMap || {})[hedefPB];
    return kur > 0 ? tutar / kur : null;
  }
  const kurKaynak = (kurlarMap || {})[kaynakPB];
  const kurHedef = (kurlarMap || {})[hedefPB];
  return (kurKaynak > 0 && kurHedef > 0) ? (tutar * kurKaynak) / kurHedef : null;
}

// Kısmi tedarik planlaması, bir kalemi ikiye BÖLEBİLİR (bkz. planlaUretim/planlaSatinAlma) — örn.
// "37: 2 çift" kalemi, 1 çifti üretime 1 çifti satınalmaya gönderilince İKİ AYRI kaleme ayrılır. Bu
// planlamalardan biri (ya da ikisi) SONRADAN İPTAL EDİLİP (üretim/satınalma silinip) o kalemin
// `planlama` alanı null'a döndüğünde, bölünmüş parçalar OTOMATİK OLARAK TEKRAR BİRLEŞTİRİLMEZSE, aynı
// renk/beden için sonsuza kadar biriken "bekleyen" kalem parçaları oluşur. Bu fonksiyon, bir siparişin
// kalemler dizisinde, AYNI (urunId, renk, beden, birimFiyat, paraBirimi) kombinasyonuna sahip
// kalemleri birleştirir — İKİ FARKLI durumda:
// 1) İKİSİ DE hâlâ bekleyen (planlama=null) — her zaman güvenle birleştirilir.
// 2) İKİSİ DE AYNI planlamaya (aynı tip + aynı referansNo) bağlı — yine güvenle birleştirilir, çünkü
//    zaten aynı üretim/satınalma fişine ait, sadece gereksiz yere iki satıra bölünmüşler.
// FARKLI planlama referanslarına bağlı kalemler ASLA birleştirilmez — bunlar GERÇEKTEN ayrı tedarik
// kayıtlarını temsil eder, birleştirmek izlenebilirliği bozar.
// TESLİMLİ KALEM BİRLEŞMEZ (v1.744.0, F2): teslim geçmişi olan (karşılananı > 0) kalem olduğu gibi kalır; ne başkasına katılır ne
// başkasını alır. Birleştirme bir kalemi siler — teslimli kalem silinirse hareketleri sahipsiz kalıyordu; sunucu da reddeder (KR002).
function bekleyenKalemleriBirlestir(kalemler) {
  const sonuc = [];
  const index = {}; // birleştirme anahtarı -> sonuc dizisindeki indeks
  kalemler.forEach((k) => {
    if ((k.karsilanan || 0) > 0) { sonuc.push(k); return; }
    const planlamaAnahtari = k.planlama ? `planli:${k.planlama.tip}:${k.planlama.referansNo}` : "bekleyen";
    const anahtar = `${k.urunId}|${k.renk}|${k.beden}|${k.birimFiyat}|${k.paraBirimi || "TRY"}|${planlamaAnahtari}`;
    if (anahtar in index) {
      const mevcut = sonuc[index[anahtar]];
      sonuc[index[anahtar]] = {
        ...mevcut,
        miktar: mevcut.miktar + k.miktar,
        karsilanan: (mevcut.karsilanan || 0) + (k.karsilanan || 0),
      };
    } else {
      index[anahtar] = sonuc.length;
      sonuc.push(k);
    }
  });
  return sonuc;
}

// FİŞE HAZIR GELEN KALEMLER — AYNI İHTİYAÇ BİR KEZ.
//
// Kullanıcı (11 Eylül): "İhtiyaç 880 çift Gold rengi ama alış fişinde fazla gösteriyor." Depo'dan
// alış fişi açılınca iki kaynak birleşiyor: TIKLANAN satır ve aynı tedarikçinin MRP eksikleri.
// Tıklanan satır MRP'de de var; ikisi aynı ihtiyaçtır, TOPLANMAZ.
//
// Anahtar ürün · renk · beden; İLK GELEN kalıyor. Çağıran tıklanan satırı başa koyuyor, yani
// kullanıcının bastığı satırın miktarı geçerli. (Fiyat/para birimi anahtara girmiyor: aynı
// ürün-renk-bedenin iki farklı fiyatla iki satır olması burada hep bir kopya demek.)
//
// `bekleyenKalemleriBirlestir`dan farkı: o bir siparişin GERÇEKTEN ayrı parçalarını MİKTARLARI
// TOPLAYARAK birleştiriyor; burada iki kaynak aynı şeyi söylüyor, toplamak ihtiyacı ikiye katlardı.
function fisKalemAnahtari(k) {
  // KOLİ SATIRI AYRI (23 Eylül, v1.423.0): aynı bedeni taşıyan iki koli KOPYA DEĞİLDİR. Anahtarda
  // koli yoktu; siparişten açılan fişte ikinci koli "kopya" sayılıp atılıyordu (senaryoda 2 koli → 1).
  return `${k.urunId}|${k.renk || ""}|${k.beden || ""}${k.koliId ? `|koli:${k.koliId}` : ""}`;
}
function hazirKalemleriTekille(kalemler) {
  const gorulen = new Set();
  return (kalemler || []).filter((k) => {
    const anahtar = fisKalemAnahtari(k);
    if (gorulen.has(anahtar)) return false;
    gorulen.add(anahtar);
    return true;
  });
}

// Hem window.print() hem window.open() (yeni sekme/pop-up) bazı kısıtlı ortamlarda (örn. bu uygulama
// bir iframe önizlemesi içinde çalışıyorsa) tarayıcı tarafından SESSİZCE ENGELLENEBİLİR — düğmeye
// tıklandığında hiçbir şey olmaz. Bunlara güvenmek yerine, yazdırılacak içeriği (verilen CSS seçiciyle
// bulunan elementin innerHTML'i) bağımsız bir HTML DOSYASI olarak İNDİRİYORUZ — dosya indirme, pop-up/
// print izinlerinden farklı, çok daha az kısıtlanan bir tarayıcı izni olduğu için neredeyse her ortamda
// çalışır. Kullanıcı indirilen dosyayı açıp, kendi tarayıcısından normal şekilde yazdırabilir/PDF'e
// kaydedebilir.
// ---- TERMİNAL (FİŞ) YAZICI ----
// Atölyedeki küçük termal yazıcı için dar fiş çıktısı. Normal yazdırmadan farkı:
//   · Sayfa genişliği 58/80 mm — masaüstü A4 düzeni burada okunamaz hale gelir
//   · Büyük punto ve kalın rakamlar — atölye ışığında, çoğu zaman ayakta okunur
//   · Süs yok: çerçeve, gölge, renk basılmaz; termal yazıcı zaten tek renktir
//
// Gizli bir iframe kullanılıyor: yeni sekme açmak (window.open) çoğu tarayıcıda engelleniyor ve
// personel "yazdır dedim bir şey olmadı" diyor. iframe aynı sayfada kalır, engellenmez.
// Yazdırma penceresi yine de çıkarsa kullanıcı onaylar; yazıcı varsayılan seçiliyse tek tık.
// ETİKET YAZDIRMA — barkod yazıcısı için.
//
// Fiş yazdırmadan AYRI: fiş rulo kâğıda sürekli akar, `size: 80mm auto` yeter. Etiket ise SABİT
// boyutlu ve yazıcı her etiketi ayrı besler. Bu yüzden:
//   - `@page` hem genişlik hem YÜKSEKLİK alıyor (6cm × 4cm gibi),
//   - her etiket kendi SAYFASINDA basılıyor: "koli 8 çiftse 8 sayfa".
// Tek sayfaya alt alta dizmek, barkod yazıcısında etiketlerin kayarak yarım basılmasına yol açar.
//
// Kenar boşluğu 0: etiket zaten tam boyutunda kesilmiş, ayrıca boşluk bırakmak içeriği kaydırıyor.
// ETİKET KAYDIRMA (v1.744.15 — kullanıcı etiket fotoğrafıyla: "barkod kayık çıkıyor"). İçerik 60×40 mm sayfanın tam ortasına
// yerleşiyor, yine de basılı etikette her şey ~4 mm SOLA kaymış ve sol uç kesilmişti: yazıcı / sürücü kâğıdı kaydırarak basıyor
// (termal etiket yazıcılarında yaygın, yazıcıdan yazıcıya değişir). Düzeltme CİHAZA ÖZEL (her bilgisayarın yazıcısı ayrı):
// Tanımlar › Görünüm › Etiket yazıcısı. `yatay` + = sağa, `dikey` + = aşağı (mm, ±15). Bütün sabit boyutlu etiketlere uygulanır
// (ürün / beden / asorti / kutu / koli / parça); A4 iş emrine (ustHizali) uygulanmaz.
const ETIKET_KAYDIRMA_ANAHTARI = "etiket:kaydirma";
function etiketKaydirmaNormalle(a) {
  const s = (v) => { const n = Number(String(v ?? 0).replace(",", ".")); return Number.isFinite(n) ? Math.max(-15, Math.min(15, Math.round(n * 10) / 10)) : 0; };
  return { yatay: s(a && a.yatay), dikey: s(a && a.dikey) };
}
function etiketKaydirmaOku() {
  try { const ham = window.localStorage.getItem(ETIKET_KAYDIRMA_ANAHTARI); return etiketKaydirmaNormalle(ham ? JSON.parse(ham) : null); }
  catch (e) { return { yatay: 0, dikey: 0 }; }
}
function etiketKaydirmaKaydet(a) {
  const n = etiketKaydirmaNormalle(a);
  try { window.localStorage.setItem(ETIKET_KAYDIRMA_ANAHTARI, JSON.stringify(n)); } catch (e) { /* özel sekme: bu oturumda kalır */ }
  return n;
}
function etiketYazdir(etiketler, { genislikMM, yukseklikMM, ustHizali }) {
  const kay = ustHizali ? { yatay: 0, dikey: 0 } : etiketKaydirmaOku();
  const sayfalar = etiketler.map((icerik, i) => (
    // Son etikette sayfa sonu YOK: yazıcıya fazladan bir boş etiket besletirdi.
    `<div class="etiket"${i < etiketler.length - 1 ? ' style="page-break-after:always"' : ""}>${icerik}</div>`
  )).join("");

  const cerceve = document.createElement("iframe");
  cerceve.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(cerceve);
  const doc = cerceve.contentWindow.document;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8" />
    <style>${erpTokenCss()}
      @page { size: ${genislikMM}mm ${yukseklikMM}mm; margin: 0; }
      * { box-sizing: border-box; }
      body { margin: 0; font-family: 'Courier New', monospace; color: #000; }
      /* Küçük etiket ORTALANIR (içerik az, göz ortaya bakar). İŞ EMRİ gibi dolu sayfalar ise
         üstten hizalanır: ortalamak, uzun bir tabloyu sayfanın dışına taşırır. */
      /* SAYFAYA GÖRE ORTALA (v1.601.0 — kullanıcı etiket fotoğrafıyla: "barkod ortalansın"): yazıcı sürücüsü
         kâğıdı 40 mm'den uzun tanımlamışsa 40 mm'lik kutu sayfanın üstünde kalıyor, içerik üst yarıya basılıyordu.
         min-height: 100vh yazdırmada sayfa kutusunun boyu demek: etiket gerçek sayfayı doldurur, içerik onun
         ortasına gelir. Sayfa tam 40 mm ise değişen bir şey yok. */
      html, body { height: 100%; }
      .etiket {
        width: ${genislikMM}mm; height: ${yukseklikMM}mm; min-height: 100vh;
        padding: ${ustHizali ? 6 : 2}mm; overflow: hidden;
        display: flex; flex-direction: column;
        align-items: ${ustHizali ? "stretch" : "center"};
        justify-content: ${ustHizali ? "flex-start" : "center"};
        text-align: ${ustHizali ? "left" : "center"};
        position: relative; left: ${kay.yatay}mm; top: ${kay.dikey}mm;
      }
      /* Barkod etikete sığmalı: taşan bir barkod kesilir ve okunmaz. */
      .etiket svg { max-width: 100%; height: auto; }
      table { width: 100%; border-collapse: collapse; }
      td, th { font-size: 9px; padding: 0.3mm 0.5mm; }
    </style></head><body>${sayfalar}</body></html>`);
  doc.close();
  setTimeout(() => {
    try { cerceve.contentWindow.focus(); cerceve.contentWindow.print(); } catch (e) { /* engellenirse sessiz geç */ }
    setTimeout(() => { if (cerceve.parentNode) cerceve.parentNode.removeChild(cerceve); }, 1500);
  }, 250);
}

function fisYazdir(icerikHTML, genislikMM = 80) {
  const cerceve = document.createElement("iframe");
  cerceve.style.position = "fixed";
  cerceve.style.right = "0";
  cerceve.style.bottom = "0";
  cerceve.style.width = "0";
  cerceve.style.height = "0";
  cerceve.style.border = "0";
  document.body.appendChild(cerceve);
  const doc = cerceve.contentWindow.document;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8" />
    <style>${erpTokenCss()}
      @page { size: ${genislikMM}mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body { font-family: 'Courier New', monospace; width: ${genislikMM - 6}mm; margin: 0; color: #000; }
      .baslik { font-size: 15px; font-weight: bold; text-align: center; margin-bottom: 2mm; }
      .satir { display: flex; justify-content: space-between; font-size: 12px; margin: 1mm 0; }
      .buyuk { font-size: 20px; font-weight: bold; }
      .cizgi { border-top: 1px dashed #000; margin: 2mm 0; }
      .orta { text-align: center; }
      table { width: 100%; border-collapse: collapse; }
      td { font-size: 13px; padding: 0.5mm 0; }
      .sag { text-align: right; }
    </style></head><body>${icerikHTML}</body></html>`);
  doc.close();
  // Yazdırmayı içerik yerleştikten sonra tetikle; hemen çağırmak boş sayfa bastırabiliyor.
  setTimeout(() => {
    try { cerceve.contentWindow.focus(); cerceve.contentWindow.print(); } catch (e) { /* engellenirse sessiz geç */ }
    setTimeout(() => { if (cerceve.parentNode) cerceve.parentNode.removeChild(cerceve); }, 1500);
  }, 250);
}

// Hazır HTML gövdesini yazdırılabilir dosya olarak indirir (dosya adı verildiği gibi;
// `indirYazdirilabilirHTML` DOM'dan okur, bu metinden). İkisi aynı sayfa kalıbını kullanıyor.
function htmlGovdesiniIndir(govdeHTML, dosyaAdi) {
  const html = `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${dosyaAdi || "Yazdır"}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: -apple-system, 'Segoe UI', sans-serif; padding: 24px; color: #33281C; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 4px 8px; text-align: left; font-size: 12px; }
          img { max-width: 100%; }
          .mono { font-family: 'Courier New', monospace; }
          .no-print { display: none !important; }
        </style>
      </head>
      <body onload="window.print()">${govdeHTML}</body>
    </html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(dosyaAdi || "yazdir").replace(/[^\w\-ğüşıöçĞÜŞİÖÇ .]/g, "")}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---- SİPARİŞ ÇIKTISI + WHATSAPP (kullanıcı, 13 Eylül) ----------------------------------------
//
// "Sipariş tedarik planlamada yazdırma ve WhatsApp gönderimi olmalı; alış veya satış siparişini
//  çıktı almak ve cariye WhatsApp'tan göndermek için. Çıktıyı sipariş no ve cari adı ile
//  isimlendir; cari kartta WhatsApp no girişi yapalım, oradaki numaraya otomatik göndersin."
//
// Çıktı: firma başlığı, sipariş no/tarih/teslim, cari, kalemler MATRİS (ürün+renk satır, beden
// sütun), fiyat/tutar, toplam, not. Dosya adı "SAT-1002 - Serdar Özemen.html" (yazdırma penceresi
// kendiliğinden açılır, PDF olarak kaydedilebilir).
//
// WhatsApp: tarayıcıdan bir numaraya dosya GÖNDERİLEMEZ (WhatsApp'ın kendi ekranı açılır, kullanıcı
// gönderir). Yapılabilen: `wa.me/<numara>?text=…` — cari kartındaki numarayla sohbet, sipariş
// özeti metin olarak HAZIR; kullanıcı yalnız "gönder"e basar. Dosyayı da eklemek isterse "Yazdır"
// ile inen dosyayı paylaşır. Numara normalize: 05xx → 905xx; +90 / 90 başı korunur.
function siparisMetinOzeti(siparis, cari) {
  const satirlar = [];
  satirlar.push(`*${siparis.tip === "Alış" ? "ALIŞ SİPARİŞİ" : "SİPARİŞ"} ${siparis.siparisNo || ""}*`);
  if (cari && cari.unvan) satirlar.push(cari.unvan);
  satirlar.push(`Tarih: ${(siparis.tarih || "").slice(0, 10)}${siparis.teslimTarihi ? ` · Teslim: ${siparis.teslimTarihi}` : ""}`);
  satirlar.push("");
  const gruplar = [];
  (siparis.kalemler || []).forEach((k) => {
    const anahtar = `${k.urunAd}|${k.renk || ""}`;
    let g = gruplar.find((x) => x.anahtar === anahtar);
    if (!g) { g = { anahtar, urunAd: k.urunAd, renk: k.renk || "", bedenler: [], toplam: 0, birim: k.birim || "" }; gruplar.push(g); }
    g.bedenler.push(`${k.beden || "—"}:${k.miktar}`);
    g.toplam += k.miktar || 0;
  });
  gruplar.forEach((g) => {
    satirlar.push(`• ${g.urunAd}${g.renk ? ` · ${g.renk}` : ""}`);
    satirlar.push(`  ${g.bedenler.join("  ")}  = ${g.toplam} ${g.birim}`);
  });
  const toplamAdet = (siparis.kalemler || []).reduce((t, k) => t + (k.miktar || 0), 0);
  satirlar.push("");
  satirlar.push(`Toplam: ${toplamAdet} ${(siparis.kalemler[0] || {}).birim || ""}`);
  if (siparis.not) satirlar.push(`Not: ${siparis.not}`);
  return satirlar.join("\n");
}

function whatsappNumarasi(ham) {
  let n = String(ham || "").replace(/[^\d+]/g, "");
  if (!n) return "";
  if (n.startsWith("+")) n = n.slice(1);
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("0")) n = "90" + n.slice(1);          // 05xx… → 905xx…
  else if (/^5\d{9}$/.test(n)) n = "90" + n;             // 5xx… (başında 0 yok) → 905xx…
  return n;
}

function siparisWhatsappBaglantisi(siparis, cari) {
  const numara = whatsappNumarasi((cari && (cari.whatsapp || cari.telefon)) || "");
  const metin = encodeURIComponent(siparisMetinOzeti(siparis, cari));
  return numara ? `https://wa.me/${numara}?text=${metin}` : `https://wa.me/?text=${metin}`;
}

// `secenek.teklif` (v1.722.0 — kullanıcı: "teklif yazdır formu resimli olsun, WhatsApp vs. vardı o şekilde"): aynı şablon
// TEKLİF belgesi olarak — başlık "TEKLİF", numara teklif no, tarih satırında geçerlilik; ödeme bölümü yok; KDV açıksa
// dipte KDV ve KDV dahil toplam (teklifToplami, 326); altta geçerlilik cümlesi. 326 `teklifYazdirHtml` buradan geçer.
function siparisCiktisiHTML(siparis, cari, firmaBilgileri, stok, secenek = {}) {
  const teklif = secenek.teklif || null;
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
  const f = firmaBilgileri || {};
  const gruplar = [];
  (siparis.kalemler || []).forEach((k) => {
    const anahtar = `${k.urunAd}|${k.renk || ""}`;
    let g = gruplar.find((x) => x.anahtar === anahtar);
    if (!g) g = { anahtar, urunAd: k.urunAd, renk: k.renk || "", hucreler: {}, toplam: 0, birim: k.birim || "", birimFiyat: k.birimFiyat, paraBirimi: k.paraBirimi || "TRY", tutar: 0 }, gruplar.push(g);
    g.hucreler[k.beden || ""] = (g.hucreler[k.beden || ""] || 0) + (k.miktar || 0);
    g.notlar = [...(g.notlar || []), ...kalemNotlari(k)];      // renk bazlı notlar (v1.470.0 / v1.476.0)
    g.toplam += k.miktar || 0;
    // 7b-2 (17 Aralık): gizli sipariş fiyatı (320 `siparisFiyatGizliMi`) 0 sayılmaz — satırın birim fiyatı / tutarı, modelin, para
    // biriminin ve ödeme özetinin toplamı "gizli" yazar (PDF / WhatsApp / e-posta aynı HTML'den). Kısmi toplam basılmaz.
    // B-3 (v1.744.949): fiyatı EKSİK kalem (gizli değil, değer yok) de 0 sayılmaz — `fiyatGizli` artık "hesaplanamaz" demek, etiket
    // `fiyatDurum`dan (gizli > bozuk > eksik → "gizli" / "hatalı veri" / "fiyat eksik"). Gerçek 0 fiyat toplama 0 olarak girer.
    const fd = siparisKalemFiyatDurumu(k);
    if (fd !== "tamam") { g.fiyatGizli = true; g.fiyatDurum = durumBirlestir(g.fiyatDurum || "tamam", fd); }
    else g.tutar += (k.miktar || 0) * (Number(k.birimFiyat) || 0);
    if (g.birimFiyat !== k.birimFiyat) g.birimFiyat = null; // farklı fiyatlar → "çeşitli"
  });
  const para = (v, pb) => `${Number(v || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb || ""}`;
  const toplamAdet = gruplar.reduce((t, g) => t + g.toplam, 0);
  const pbToplam = {};
  const pbDurum = {};
  gruplar.filter((g) => g.fiyatGizli).forEach((g) => { pbDurum[g.paraBirimi] = durumBirlestir(pbDurum[g.paraBirimi] || "tamam", g.fiyatDurum); });
  const pbGizli = new Set(Object.keys(pbDurum));
  gruplar.forEach((g) => { pbToplam[g.paraBirimi] = (pbToplam[g.paraBirimi] || 0) + g.tutar; });
  const pbPara = (pb, v) => (pbGizli.has(pb) ? hesaplanamazMetni(pbDurum[pb]) : para(v, pb));
  const resimBul = (g) => { const u = (stok || []).find((x) => x.ad === g.urunAd); return u ? (((u.renkResimleri || {})[g.renk]) || u.kapakResmi || "") : ""; };
  // MODEL MODEL GRUPLU (v1.510.0 — kullanıcı: "Siparişteki gibi model model gruplandırarak yazsın").
  // Renk satırları modele göre toplanıyor (ilk görünüş sırası korunur). Resim modelin kapağı (yoksa ilk
  // rengin resmi).
  //
  // KARTIN AYNISI (v1.511.0 — kullanıcı, ekrandaki sipariş kartını göstererek: "Yazdırı bu şekilde
  // yapsak olmuyor mu"). Tek büyük tabloda 40px resim modeli ayırt ettirmiyordu. Artık her model
  // çerçeveli AYRI blok: solda büyük resim + model adı, sağda Renk | bedenler | Adet | Birim | Tutar,
  // çok renkliyse beden beden "Toplam" satırı — sipariş kartıyla (340) aynı düzen. Durum sütunu yok:
  // çıktı müşteriye/tedarikçiye gidiyor, üretim durumu iç bilgi. Flex/grid değil TABLO: PDF'i
  // html2canvas çiziyor, tablo orada da yazdırmada da aynı duruyor. Blok sayfa ortasında bölünmesin
  // diye `break-inside:avoid` (yazdırmada; PDF resim dilimlediği için orada etkisiz).
  const modeller = [];
  gruplar.forEach((g) => {
    let m = modeller.find((x) => x.urunAd === g.urunAd);
    if (!m) { m = { urunAd: g.urunAd, renkler: [] }; modeller.push(m); }
    m.renkler.push(g);
  });
  const modelResmi = (m) => { const u = (stok || []).find((x) => x.ad === m.urunAd); return (u && u.kapakResmi) || resimBul(m.renkler[0]) || ""; };
  const modelPbToplam = (m) => { if (m.renkler.some((g) => g.fiyatGizli)) return hesaplanamazMetni(m.renkler.reduce((d, g) => durumBirlestir(d, g.fiyatDurum || "tamam"), "tamam")); const t = {}; m.renkler.forEach((g) => { t[g.paraBirimi] = (t[g.paraBirimi] || 0) + g.tutar; }); return Object.entries(t).map(([pb, v]) => para(v, pb)).join(" + "); };
  // BAĞLI ÖDEMELER (v1.615.0 — kullanıcı: "Sipariş yazdırda siparişin altında bağlantılı ödeme görünsün"). Siparişe bağlı
  // tahsilatlar (satış) / ödemeler (alış): tarih · fiş no · kasa/banka · tutar; altta Ödenen ve (tek para birimli
  // siparişte) Kalan. Kaynak sipariş kartındakiyle aynı: `siparisOdemeOzeti` (320). Ödeme yoksa bölüm hiç çizilmez.
  const odemeBolumu = (() => {
    if (teklif) return "";   // teklifin bağlı tahsilatı olmaz
    const pbler = Object.keys(pbToplam);
    const siparisPB = pbler.length === 1 ? pbler[0] : null;
    const genelToplam = siparisPB ? (pbGizli.has(siparisPB) ? NaN : pbToplam[siparisPB]) : 0;
    const oz = siparisOdemeOzeti(siparis, cari, genelToplam, siparisPB);
    if (!oz.odemeler.length) return "";
    // TOPLAMDAN DÜŞÜLÜR, BELİRGİN (v1.617.0 — kullanıcı, SAT-1008 PDF'i: "Bu tahsilat sipariş toplamından düşmesi
    // gerekli, daha belirgin olmalı"). Ayrı küçük kutu yerine hesap özeti: Sipariş toplamı → her tahsilat EKSİ satır
    // (tarih · fiş no · kasa) → büyük, çerçeveli KALAN. Siparişin birimi dışında (ör. USD siparişe TL tahsilat) satır
    // yine eksi gösterilir ama toplamdan düşülmez; kalan yalnız siparişin birimindeki tahsilattan hesaplanır.
    const tahsilat = oz.beklenenTip === "Ödeme" ? "Ödeme" : "Tahsilat";
    // 7b-1 (17 Aralık, 937): gizli ödemede (320 `gizli`) o birimin toplamı ve kalan NaN — `para`nın `Number(v || 0)`ı onu "0" yapıp
    // "KALAN BAKİYE 0" gibi yanlış ama inandırıcı bir çıktı veriyordu; gizli ödeme satırı da "− 0" yazıyordu. Artık "gizli".
    const odemePara = (v, pb, d = "gizli") => (Number.isNaN(v) ? hesaplanamazMetni(d) : para(v, pb));
    // Kalan: ödenen bilinirken NaN ise nedeni sipariş fiyatıdır (gizli / eksik) — etiketi oradan (B-3).
    const kalanDurum = siparisPB && pbGizli.has(siparisPB) && !Number.isNaN(oz.odenen) ? pbDurum[siparisPB] : "gizli";
    const tarihYaz = (t) => (t ? String(t).slice(0, 10).split("-").reverse().join(".") : "");
    const satirStil = "font-size:13px;padding:5px 10px;border-bottom:1px solid #eee";
    const satirlar = [...oz.odemeler].sort((x, y) => String(x.tarih || "").localeCompare(String(y.tarih || ""))).map((h) => {
      const pb = h.paraBirimi || "TRY";
      const dusulmez = siparisPB && pb !== siparisPB;
      return `<tr data-cikti-odeme-satiri="1">
        <td style="${satirStil}">${tahsilat} · <span class="mono">${esc(tarihYaz(h.tarih))}</span>${h.fisNo ? ` · <span class="mono">${esc(h.fisNo)}</span>` : ""}${h.hesapAd ? ` · ${esc(h.hesapAd)}` : ""}${h.hesapPB && h.hesapPB !== pb && h.hesapTutar != null ? ` <span style="color:#7A6A50">(${para(h.hesapTutar, h.hesapPB)})</span>` : ""}${dusulmez ? ` <span style="color:#7A6A50">— farklı para birimi, toplamdan düşülmedi</span>` : ""}</td>
        <td class="mono" style="${satirStil};text-align:right;white-space:nowrap;font-weight:700;color:#1E7A46">− ${cariTutarGizliMi(h) ? GIZLI_HUCRE : para(h.tutar, pb)}</td>
      </tr>`;
    }).join("");
    const kalanVar = siparisPB != null;
    return `<div data-cikti-odemeler="${oz.odemeler.length}" style="margin-top:14px;margin-left:auto;width:62%;min-width:420px;border:2px solid #33281C;border-radius:8px;overflow:hidden;page-break-inside:avoid;break-inside:avoid">
      <table style="width:100%;border-collapse:collapse"><tbody>
        <tr style="background:#F6F1E8">
          <td style="font-size:13px;font-weight:700;padding:7px 10px;border-bottom:1px solid #ccc">Sipariş toplamı</td>
          <td class="mono" style="font-size:14px;font-weight:700;padding:7px 10px;text-align:right;white-space:nowrap;border-bottom:1px solid #ccc">${Object.entries(pbToplam).map(([pb, v]) => pbPara(pb, v)).join(" + ")}</td>
        </tr>
        ${satirlar}
        ${kalanVar ? `<tr data-cikti-kalan="${Number.isNaN(oz.kalan) ? hesaplanamazMetni(kalanDurum) : oz.kalan}" style="background:#FFF1B8">
          <td style="font-size:17px;font-weight:800;padding:10px;border-top:2px solid #33281C">KALAN BAKİYE</td>
          <td class="mono" style="font-size:20px;font-weight:800;padding:10px;text-align:right;white-space:nowrap;border-top:2px solid #33281C">${odemePara(oz.kalan, siparisPB, kalanDurum)}</td>
        </tr>` : `<tr><td style="font-size:13px;font-weight:700;padding:8px 10px;border-top:2px solid #33281C">Toplam ${tahsilat.toLocaleLowerCase("tr-TR")}</td>
          <td class="mono" style="font-size:14px;font-weight:700;padding:8px 10px;text-align:right;border-top:2px solid #33281C">${Object.entries(oz.toplamlar).map(([pb, v]) => odemePara(v, pb)).join(" + ")}</td></tr>`}
      </tbody></table></div>`;
  })();
  const renkBasligiMetni = ortakRenkBasligi(modeller.map((m) => (stok || []).find((x) => x.ad === m.urunAd) || {})) || "Renk";
  return `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #33281C;padding-bottom:8px;margin-bottom:12px">
      <div>
        ${f.logo ? `<img src="${f.logo}" style="height:40px;margin-bottom:4px" />` : ""}
        <div style="font-size:16px;font-weight:700">${esc(f.unvan || "")}</div>
        <div style="font-size:11px;color:#7A6A50">${esc(f.adres || "")}${f.telefon ? ` · ${esc(f.telefon)}` : ""}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:${teklif ? 20 : 11}px;letter-spacing:1px;${teklif ? "font-weight:800" : "color:#7A6A50"}">${teklif ? "TEKLİF" : (siparis.tip === "Alış" ? "ALIŞ SİPARİŞİ" : "SATIŞ SİPARİŞİ")}</div>
        <div class="mono" style="font-size:18px;font-weight:700">${esc(siparis.siparisNo || "")}</div>
        <div class="mono" style="font-size:11px">Tarih: ${esc((siparis.tarih || "").slice(0, 10))}${teklif && teklif.gecerlilikTarihi ? ` · Geçerlilik: ${esc(teklif.gecerlilikTarihi)}` : ""}${siparis.teslimTarihi ? ` · Teslim: ${esc(siparis.teslimTarihi)}` : ""}</div>
      </div>
    </div>
    <div style="margin-bottom:12px">
      <div style="font-size:11px;color:#7A6A50">${siparis.tip === "Alış" ? "Tedarikçi" : "Müşteri"}</div>
      <div style="font-size:14px;font-weight:700">${esc(cariResmiAdi(cari))}</div>
      <div style="font-size:11px;color:#7A6A50">${[cari && cari.adres, cari && cari.telefon, siparis.musteriKodu && `Müşteri kodu: ${siparis.musteriKodu}`,
        siparis.belgeNo && `Belge no: ${siparis.belgeNo}`, siparis.sezon && `Sezon: ${siparis.sezon}`].filter(Boolean).map(esc).join(" · ")}</div>
    </div>
    ${modeller.map((m) => {
      // Her model KENDİ bedenleriyle (kartla aynı): 37-41 bot ile 40-45 terlik aynı siparişte boş
      // sütunlar birbirinin tablosunu genişletmesin.
      const mBedenler = bedenSirala([...new Set(m.renkler.flatMap((g) => Object.keys(g.hucreler)))]);
      const cok = m.renkler.length > 1;
      const resim = modelResmi(m);
      const th = (metin, ek) => `<th style="font-size:11px;font-weight:700;padding:5px 8px;background:#F6F1E8;border-bottom:1px solid #ccc;${ek || ""}">${metin}</th>`;
      return `<div data-model-blok="${esc(m.urunAd)}" style="border:1px solid #ccc;border-radius:6px;margin-bottom:10px;overflow:hidden;page-break-inside:avoid;break-inside:avoid">
      <table style="width:100%;border-collapse:collapse"><tbody>
        <tr>
          <td rowspan="${m.renkler.length + 1 + (cok ? 1 : 0)}" style="width:120px;padding:10px;text-align:center;vertical-align:middle;background:#F3EEE6;border-right:2px solid #33281C">
            ${resim ? `<img src="${resim}" style="width:100px;height:100px;object-fit:cover;border-radius:6px" />` : `<div style="width:100px;height:100px;margin:0 auto;border-radius:6px;background:#E8E0D2"></div>`}
            <div style="font-size:13px;font-weight:700;margin-top:6px;line-height:1.3">${esc(m.urunAd)}</div>
          </td>
          ${th(esc(renkBasligiMetni), "text-align:left")}
          ${mBedenler.map((b) => th(esc(olcuGoster(b, "Miktar")), "text-align:center;font-family:'Courier New',monospace;font-size:13px")).join("")}
          ${th("Adet", "text-align:right;border-left:1px dashed #999")}${th("Birim", "text-align:right")}${th("Tutar", "text-align:right")}
        </tr>
        ${m.renkler.map((g) => `<tr data-cikti-renk-satiri="1" style="border-bottom:1px solid #eee">
          <td class="mono" style="font-weight:700">${esc(olcuGoster(g.renk))}${notlariTekille(g.notlar || []).map((n) => `<div style="font-family:-apple-system,'Segoe UI',sans-serif;font-size:10px;font-weight:400;color:#7A6A50">${n.proses ? `<b>${esc(n.proses)}:</b> ` : ""}${esc(n.metin)}</div>`).join("")}</td>
          ${mBedenler.map((b) => `<td class="mono" style="text-align:center">${g.hucreler[b] || "—"}</td>`).join("")}
          <td class="mono" style="text-align:right;font-weight:700;border-left:1px dashed #999;white-space:nowrap">${g.toplam} ${esc(g.birim)}</td>
          <td class="mono" style="text-align:right;white-space:nowrap">${g.fiyatGizli ? hesaplanamazMetni(g.fiyatDurum) : g.birimFiyat == null ? "çeşitli" : para(g.birimFiyat, g.paraBirimi)}</td>
          <td class="mono" style="text-align:right;white-space:nowrap">${g.fiyatGizli ? hesaplanamazMetni(g.fiyatDurum) : para(g.tutar, g.paraBirimi)}</td>
        </tr>`).join("")}
        ${cok ? `<tr data-model-toplam="${esc(m.urunAd)}" style="border-top:2px solid #bbb;background:#F6F1E8;font-weight:700">
          <td style="font-size:11px">Toplam</td>
          ${mBedenler.map((b) => `<td class="mono" style="text-align:center;color:#7A6A50">${m.renkler.reduce((t, g) => t + (g.hucreler[b] || 0), 0) || ""}</td>`).join("")}
          <td class="mono" style="text-align:right;border-left:1px dashed #999;white-space:nowrap">${m.renkler.reduce((t, g) => t + g.toplam, 0)} ${esc(m.renkler[0].birim)}</td><td></td>
          <td class="mono" style="text-align:right;white-space:nowrap">${modelPbToplam(m)}</td>
        </tr>` : ""}
      </tbody></table></div>`;
    }).join("")}
    <table data-genel-toplam="1" style="width:100%;border-collapse:collapse;margin-top:4px"><tbody><tr style="border-top:2px solid #33281C;font-weight:700">
      <td style="text-align:right;font-size:13px">Genel toplam${modeller.length > 1 ? ` · ${modeller.length} model` : ""}</td>
      <td class="mono" style="text-align:right;width:110px;font-size:13px">${toplamAdet}${gruplar[0] && gruplar.every((g) => g.birim === gruplar[0].birim) ? ` ${esc(gruplar[0].birim)}` : ""}</td>
      <td class="mono" style="text-align:right;width:160px;font-size:13px">${Object.entries(pbToplam).map(([pb, v]) => pbPara(pb, v)).join(" + ")}</td>
    </tr></tbody></table>
    ${teklif && kdvAktifMi(f) ? (() => {
      // KDV DİPNOTU (teklif): kalem KDV oranlarından (326 `teklifToplami`) para birimi başına matrah · KDV · KDV dahil toplam.
      const t = teklifToplami(teklif);
      return `<table data-teklif-kdv="1" style="width:100%;border-collapse:collapse;margin-top:2px"><tbody>${Object.entries(t).map(([pb, x]) => `
        <tr><td style="text-align:right;font-size:12px;color:#7A6A50">KDV</td><td class="mono" style="text-align:right;width:160px;font-size:12px">${para(x.kdv, pb)}</td></tr>
        <tr style="font-weight:700"><td style="text-align:right;font-size:13px">KDV dahil toplam</td><td class="mono" style="text-align:right;width:160px;font-size:13px">${para(x.toplam, pb)}</td></tr>`).join("")}</tbody></table>`;
    })() : ""}
    ${siparis.not ? `<div style="margin-top:12px;font-size:12px"><b>Not:</b> ${esc(siparis.not)}</div>` : ""}
    ${odemeBolumu}
    ${teklif ? `<div style="margin-top:20px;font-size:11px;color:#7A6A50">Bu teklif ${teklif.gecerlilikTarihi ? `${esc(teklif.gecerlilikTarihi)} tarihine kadar` : "belirtilen süre boyunca"} geçerlidir. Onayınızla siparişe dönüştürülür.</div>` : ""}
    <div style="margin-top:24px;font-size:10px;color:#9B8B72">Atölye ERP · ${new Date().toLocaleDateString("tr-TR")}</div>`;
}

// ---- PDF (kullanıcı, 13 Eylül: "WhatsApp'tan fiş gönderme, ekrandakinin aynı bilgileri ve PDF
// şeklinde olması gerekli") ------------------------------------------------------------------------
//
// Çıktı HTML'i görünmez bir kapta çizilip html2canvas ile resme, jsPDF ile A4 sayfalara alınıyor.
// Kütüphaneler ANINDA YÜKLENİYOR (esm.sh, sürümler sabit) — uygulamanın açılışına yük bindirmiyor;
// internet yoksa `null` döner, çağıran HTML dosyasına düşer. Metin resim olarak gidiyor (Türkçe
// harfler için font gömmeye gerek yok); telefonda paylaşım için yeterli.
//
// Neden PDF metin değil resim: jsPDF'in kendi fontları ş/ğ/İ içermiyor; TTF gömmek dosya ve ağ
// yükü. Yazdırılabilir HTML (Yazdır → PDF olarak kaydet) metin kalıyor — ikisi de var.
let _pdfKutuphaneleri = null;
async function pdfKutuphaneleriniYukle() {
  if (_pdfKutuphaneleri) return _pdfKutuphaneleri;
  try {
    // `import()` DOĞRUDAN yazılmıyor: test derlemesi (CommonJS) onu `require`a çeviriyor ve
    // tarayıcıdaki `require` sahtesi anlamsız bir nesne döndürüyordu. Fonksiyon gövdesindeki
    // import ikisinde de gerçek dinamik import kalır.
    const dinamikImport = new Function("u", "return import(u)");
    const [{ jsPDF }, h2c] = await Promise.all([
      dinamikImport("https://esm.sh/jspdf@2.5.2"),
      dinamikImport("https://esm.sh/html2canvas@1.4.1"),
    ]);
    if (typeof jsPDF !== "function" || typeof (h2c.default || h2c) !== "function") throw new Error("beklenmeyen modül biçimi");
    _pdfKutuphaneleri = { jsPDF, html2canvas: h2c.default || h2c };
    return _pdfKutuphaneleri;
  } catch (e) {
    console.warn("PDF kütüphaneleri yüklenemedi:", e && e.message);
    return null;
  }
}

// PDF GÖVDESİ AYRI BELGEDE ÇİZİLİR (v1.616.0 — kullanıcı, PDF ekran görüntüsü: "PDF'te yazılar iç içe geçiyor":
// "New Diamond" → "NewDiamond", "SAT-1009" harfleri üst üste). Sebep: uygulama Boyut ayarını `html { zoom }` ile uyguluyor
// (100-app, v1.521) ve html2canvas CSS `zoom`'u tanımıyor — kelimelerin yerini büyütülmüş ölçüp yazıyı büyütülmemiş
// çiziyor, boşluklar kayboluyor. Ayrıca uygulamanın genel `th` kuralı (büyük harf, harf aralığı) PDF'e sızıyordu.
// Çözüm: gövde, uygulama CSS'i OLMAYAN gizli bir iframe'de kendi sabit stiliyle kurulur, html2canvas oradan çizer.
// Resimlerin yüklenmesi beklenir (yoksa boş kutu çıkıyordu). `pdfCiktiBelgesi` testte de kullanılıyor.
const PDF_CIKTI_STILI = "html,body{margin:0;padding:0;zoom:1}body{width:794px;box-sizing:border-box;padding:24px;background:#fff;color:#33281C;" +
  "font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;" +
  "letter-spacing:normal;word-spacing:normal;font-kerning:normal}" +
  "table{width:100%;border-collapse:collapse}th,td{padding:4px 8px;text-align:left;font-size:12px;text-transform:none;letter-spacing:normal}" +
  ".mono{font-family:'Courier New',Courier,'Liberation Mono',monospace}img{max-width:100%}";
function pdfCiktiBelgesi(govdeHTML) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=794"><style>${PDF_CIKTI_STILI}</style></head><body>${govdeHTML}</body></html>`;
}

async function htmldenPdfBlob(govdeHTML) {
  const kut = await pdfKutuphaneleriniYukle();
  if (!kut) return null;
  const cerceve = document.createElement("iframe");
  cerceve.setAttribute("aria-hidden", "true");
  // Ekran dışında ama çizilebilir (display:none çizilmez). Yükseklik içerikten sonra ayarlanır.
  cerceve.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;";
  document.body.appendChild(cerceve);
  try {
    const belge = cerceve.contentDocument;
    belge.open(); belge.write(pdfCiktiBelgesi(govdeHTML)); belge.close();
    // Resimler (logo, ürün) yüklenmeden çizilirse boş çıkar.
    await Promise.all([...belge.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = r; im.onerror = r; }))));
    if (belge.fonts && belge.fonts.ready) { try { await belge.fonts.ready; } catch (e) { /* yazı tipi beklenemedi — devam */ } }
    cerceve.style.height = `${Math.max(1123, belge.documentElement.scrollHeight)}px`;
    const tuval = await kut.html2canvas(belge.body, { scale: 2, useCORS: true, backgroundColor: "#ffffff", windowWidth: 794 });
    const pdf = new kut.jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const sayfaG = pdf.internal.pageSize.getWidth(), sayfaY = pdf.internal.pageSize.getHeight();
    const resimY = (tuval.height * sayfaG) / tuval.width;
    // Uzun çıktı: sayfa sayfa dilimleniyor.
    let kalan = resimY, konum = 0;
    const veri = tuval.toDataURL("image/jpeg", 0.92);
    while (kalan > 0) {
      if (konum > 0) pdf.addPage();
      pdf.addImage(veri, "JPEG", 0, -konum, sayfaG, resimY);
      kalan -= sayfaY; konum += sayfaY;
    }
    return pdf.output("blob");
  } finally {
    document.body.removeChild(cerceve);
  }
}

function blobIndir(blob, dosyaAdi) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = dosyaAdi;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Sipariş çıktısını PDF olarak indirir; PDF üretilemezse (internet yok) yazdırılabilir HTML.
async function siparisPdfIndir(siparis, cari, firmaBilgileri, stok, showToast) {
  const ad = `${siparis.siparisNo || "siparis"} - ${(cari && cari.unvan) || "cari"}`.replace(/[^\w\-ğüşıöçĞÜŞİÖÇ .]/g, "");
  const govde = siparisCiktisiHTML(siparis, cari, firmaBilgileri, stok);
  const blob = await htmldenPdfBlob(govde);
  if (blob) { blobIndir(blob, `${ad}.pdf`); return "pdf"; }
  if (showToast) showToast("PDF kütüphanesi yüklenemedi (internet?) — yazdırılabilir dosya indirildi");
  htmlGovdesiniIndir(govde, ad);
  return "html";
}

// WhatsApp'a PDF: telefonda (Android/iOS) PAYLAŞ menüsü — dosya ekli, kullanıcı WhatsApp'ı ve
// kişiyi seçer (tarayıcı bir numaraya kendiliğinden dosya gönderemez; WhatsApp'ın kuralı).
// Paylaş menüsü olmayan bilgisayarda: PDF indirilir + numaraya sohbet açılır, dosya elle eklenir.
async function siparisWhatsappGonder(siparis, cari, firmaBilgileri, stok, showToast) {
  const ad = `${siparis.siparisNo || "siparis"} - ${(cari && cari.unvan) || "cari"}`.replace(/[^\w\-ğüşıöçĞÜŞİÖÇ .]/g, "");
  const govde = siparisCiktisiHTML(siparis, cari, firmaBilgileri, stok);
  const blob = await htmldenPdfBlob(govde);
  const metin = siparisMetinOzeti(siparis, cari);
  if (blob) {
    const dosya = new File([blob], `${ad}.pdf`, { type: "application/pdf" });
    if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [dosya] })) {
      try {
        await navigator.share({ files: [dosya], title: ad, text: `${siparis.tip === "Alış" ? "Alış siparişi" : "Sipariş"} ${siparis.siparisNo || ""} — ${(cari && cari.unvan) || ""}` });
        return "paylasildi";
      } catch (e) {
        if (e && e.name === "AbortError") return "vazgecildi";
      }
    }
    blobIndir(blob, `${ad}.pdf`);
    if (showToast) showToast("PDF indirildi — WhatsApp açılıyor, dosyayı sohbete ekleyin");
  } else if (showToast) {
    showToast("PDF üretilemedi (internet?) — özet metinle WhatsApp açılıyor");
  }
  window.open(siparisWhatsappBaglantisi(siparis, cari), "_blank", "noopener");
  return blob ? "indirildi" : "metin";
}

// E-POSTA — WHATSAPP'LA AYNI YOL (kullanıcı, 13 Eylül: "maili PDF olarak aynı WhatsApp'taki gibi
// gönderelim"). Telefonda paylaş menüsü PDF EKLİ açılır, kullanıcı Gmail/Outlook'u seçer; alıcı
// adresi ve konu metne yazılıyor, adres ayrıca PANOYA kopyalanıyor (paylaş menüsü alıcıyı
// kendiliğinden dolduramaz — yapıştırmak yeter). SMTP kurulumu GEREKMİYOR.
//
// Tanımlar'da SMTP ayarları DOLUYSA (isteğe bağlı) önce `eposta` fonksiyonuyla doğrudan cari
// adresine gönderilir; başarısızsa paylaş yoluna düşer. Paylaş menüsü olmayan bilgisayarda:
// PDF iner + `mailto:` (alıcı ve konu dolu), dosya elle eklenir.
async function siparisEpostaGonder(siparis, cari, firmaBilgileri, stok, showToast) {
  const kime = (cari && cari.eposta) || "";
  const ad = `${siparis.siparisNo || "siparis"} - ${(cari && cari.unvan) || "cari"}`.replace(/[^\w\-ğüşıöçĞÜŞİÖÇ .]/g, "");
  const konu = `${siparis.tip === "Alış" ? "Alış siparişi" : "Sipariş"} ${siparis.siparisNo || ""} — ${(firmaBilgileri && firmaBilgileri.unvan) || ""}`.trim();
  const metin = siparisMetinOzeti(siparis, cari).replace(/\*/g, "");
  const govde = siparisCiktisiHTML(siparis, cari, firmaBilgileri, stok);
  const blob = await htmldenPdfBlob(govde);

  // 1) SMTP kuruluysa doğrudan gönder (isteğe bağlı yol). Şifre sunucu sırrında (v1.641.0): kurulu sayılmak için
  //    sunucu + kullanıcı yeter; fonksiyon şifreyi Supabase sırrından okur.
  const smtp = (firmaBilgileri && firmaBilgileri.eposta) || {};
  if (blob && kime && smtp.sunucu && smtp.kullanici) {
    const base64 = await new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(String(r.result).split(",")[1]); r.onerror = red; r.readAsDataURL(blob); });
    const sonuc = await epostaGonder({ kime, konu, metin, dosyaAdi: `${ad}.pdf`, pdfBase64: base64 });
    if (sonuc.tamam) { if (showToast) showToast(`E-posta gönderildi: ${kime}`); return "gonderildi"; }
    if (showToast) showToast(`Doğrudan gönderilemedi (${sonuc.hata}) — paylaşım menüsü açılıyor`);
  }

  // 2) Paylaş menüsü (WhatsApp'la aynı): PDF ekli, alıcı panoda.
  if (blob) {
    const dosya = new File([blob], `${ad}.pdf`, { type: "application/pdf" });
    if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [dosya] })) {
      if (kime && navigator.clipboard && navigator.clipboard.writeText) {
        try { await navigator.clipboard.writeText(kime); if (showToast) showToast(`Alıcı adres panoya kopyalandı: ${kime} — posta uygulamasını seçip "Kime"ye yapıştırın`); } catch (e) { /* pano izni yok */ }
      } else if (!kime && showToast) {
        showToast("Cari kartında e-posta yok — alıcıyı posta uygulamasında yazın");
      }
      try {
        await navigator.share({ files: [dosya], title: konu, text: `${kime ? `Kime: ${kime}\n` : ""}${konu}\n\n${metin}` });
        return "paylasildi";
      } catch (e) {
        if (e && e.name === "AbortError") return "vazgecildi";
      }
    }
    blobIndir(blob, `${ad}.pdf`);
    if (showToast) showToast("PDF indirildi — posta programı açılıyor, dosyayı ekleyin");
  } else {
    if (showToast) showToast("PDF üretilemedi (internet?) — yazdırılabilir dosya indirildi, posta programı açılıyor");
    htmlGovdesiniIndir(govde, ad);
  }
  window.location.href = `mailto:${encodeURIComponent(kime)}?subject=${encodeURIComponent(konu)}&body=${encodeURIComponent(metin)}`;
  return "mailto";
}

// ================= PAYLAŞ ŞERİDİ =================
//
// Kullanıcı (13 Eylül): "Mail ve WhatsApp gönderimini ekstre olarak aldığımız her yerde sık sık
// kullanacağız. Buna bir ad verelim." — ADI: **Paylaş Şeridi** (`PaylasSeridi`). Bir belgeyi
// (sipariş, fiş, ekstre, reçete…) üç yolla verir: PDF indir · WhatsApp · E-posta. Belge ya hazır
// HTML gövdesi (`govdeHTML`) ya da ekrandaki bir alanın seçicisi (`govdeSecici`, `.yazdir-alani`
// gibi); ikinci durumda tıklandığı anda DOM'dan okunur — ekranda ne varsa o gider.
//
// Tek mantık (sipariş çıktısıyla aynı, 8y/9a): PDF html2canvas+jsPDF ile; WhatsApp/E-posta telefonda
// paylaş menüsü (PDF ekli), bilgisayarda PDF iner + wa.me / mailto. Alıcı cari kartından
// (whatsapp/telefon, eposta). Her yerde AYNI üç düğme, aynı davranış — modül başına yeniden yazılmaz.
async function belgeyiPaylas(yol, { govdeHTML, govdeSecici, dosyaAdi, cari, konu, ozet, showToast, firmaBilgileri }) {
  let govde = govdeHTML;
  if (!govde && govdeSecici) {
    const el = document.querySelector(govdeSecici);
    if (!el) { if (showToast) showToast("Belge alanı bulunamadı"); return "yok"; }
    govde = el.innerHTML;
  }
  if (!govde) return "yok";
  const ad = String(dosyaAdi || "belge").replace(/[^\w\-ğüşıöçĞÜŞİÖÇ .]/g, "");
  // DOĞRUDAN YAZDIRMA (24 Eylül, v1.441.0 — kullanıcı: "sipariş doğrudan yazdırma yok, PDF var,
  // yazdırma ekle"). PDF ÜRETMEDEN önce dönüyor: yazdırmanın PDF kütüphanesine ihtiyacı yok,
  // internet yokken de çalışmalı. Gizli bir çerçevede aynı belge gövdesi açılıp yazıcı penceresi
  // çağrılıyor — yeni sekme açmak yerine, çünkü telefon tarayıcıları açılır pencereyi engelliyor.
  if (yol === "yazdir") { belgeyiYazdir(govde, ad); return "yazdir"; }
  const blob = await htmldenPdfBlob(govde);
  if (yol === "pdf") {
    if (blob) { blobIndir(blob, `${ad}.pdf`); return "pdf"; }
    if (showToast) showToast("PDF kütüphanesi yüklenemedi (internet?) — yazdırılabilir dosya indirildi");
    htmlGovdesiniIndir(govde, ad);
    return "html";
  }
  const metin = ozet || konu || ad;
  if (yol === "whatsapp") {
    const numara = whatsappNumarasi((cari && (cari.whatsapp || cari.telefon)) || "");
    if (blob) {
      const dosya = new File([blob], `${ad}.pdf`, { type: "application/pdf" });
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [dosya] })) {
        try { await navigator.share({ files: [dosya], title: konu || ad, text: metin }); return "paylasildi"; }
        catch (e) { if (e && e.name === "AbortError") return "vazgecildi"; }
      }
      blobIndir(blob, `${ad}.pdf`);
      if (showToast) showToast("PDF indirildi — WhatsApp açılıyor, dosyayı sohbete ekleyin");
    } else if (showToast) showToast("PDF üretilemedi (internet?) — özet metinle WhatsApp açılıyor");
    window.open(numara ? `https://wa.me/${numara}?text=${encodeURIComponent(metin)}` : `https://wa.me/?text=${encodeURIComponent(metin)}`, "_blank", "noopener");
    return blob ? "indirildi" : "metin";
  }
  if (yol === "eposta") {
    const kime = (cari && cari.eposta) || "";
    const smtp = (firmaBilgileri && firmaBilgileri.eposta) || {};
    if (blob && kime && smtp.sunucu && smtp.kullanici) {
      const base64 = await new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(String(r.result).split(",")[1]); r.onerror = red; r.readAsDataURL(blob); });
      const sonuc = await epostaGonder({ kime, konu: konu || ad, metin, dosyaAdi: `${ad}.pdf`, pdfBase64: base64 });
      if (sonuc.tamam) { if (showToast) showToast(`E-posta gönderildi: ${kime}`); return "gonderildi"; }
      if (showToast) showToast(`Doğrudan gönderilemedi (${sonuc.hata}) — paylaşım menüsü açılıyor`);
    }
    if (blob) {
      const dosya = new File([blob], `${ad}.pdf`, { type: "application/pdf" });
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [dosya] })) {
        if (kime && navigator.clipboard && navigator.clipboard.writeText) {
          try { await navigator.clipboard.writeText(kime); if (showToast) showToast(`Alıcı adres panoya kopyalandı: ${kime}`); } catch (e) { /* */ }
        }
        try { await navigator.share({ files: [dosya], title: konu || ad, text: `${kime ? `Kime: ${kime}\n` : ""}${konu || ad}\n\n${metin}` }); return "paylasildi"; }
        catch (e) { if (e && e.name === "AbortError") return "vazgecildi"; }
      }
      blobIndir(blob, `${ad}.pdf`);
      if (showToast) showToast("PDF indirildi — posta programı açılıyor, dosyayı ekleyin");
    } else {
      if (showToast) showToast("PDF üretilemedi (internet?) — yazdırılabilir dosya indirildi, posta programı açılıyor");
      htmlGovdesiniIndir(govde, ad);
    }
    window.location.href = `mailto:${encodeURIComponent(kime)}?subject=${encodeURIComponent(konu || ad)}&body=${encodeURIComponent(metin)}`;
    return "mailto";
  }
  return "yok";
}

// Üç düğme. `kucuk`: kart başlıklarına sığan boyut. Düğmeler işlem bitene kadar kilitli.
function PaylasSeridi({ govdeHTML, govdeSecici, dosyaAdi, cari, konu, ozet, showToast, firmaBilgileri, kucuk, pdfEtiket }) {
  const [mesgul, setMesgul] = useState(false);
  const calistir = async (yol, e) => {
    if (e) e.stopPropagation();
    setMesgul(true);
    try { await belgeyiPaylas(yol, { govdeHTML, govdeSecici, dosyaAdi, cari, konu, ozet, showToast, firmaBilgileri }); }
    finally { setMesgul(false); }
  };
  const numara = whatsappNumarasi((cari && (cari.whatsapp || cari.telefon)) || "");
  const kime = (cari && cari.eposta) || "";
  const stil = kucuk ? { padding: "2px 7px", fontSize: 10 } : { padding: "3px 8px", fontSize: 11 };
  return (
    <span data-paylas-seridi={dosyaAdi || ""} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {/* YAZDIR, PDF'İN SOLUNDA (24 Eylül, v1.441.0): kâğıda basmak en sık yapılan iş; PDF
          çoğunlukla paylaşmak için. Yazdırma PDF kütüphanesini beklemiyor, `mesgul` iken de basılır. */}
      <button type="button" className="btn-ghost" data-paylas-yazdir="1" title="Doğrudan yazdır" style={stil} onClick={(e) => calistir("yazdir", e)}>
        <Printer size={kucuk ? 10 : 11} /> Yazdır
      </button>
      <button type="button" className="btn-ghost" data-paylas-pdf="1" disabled={mesgul} title="PDF indir" style={stil} onClick={(e) => calistir("pdf", e)}>
        <FileText size={kucuk ? 10 : 11} /> {mesgul ? "…" : (pdfEtiket || "PDF")}
      </button>
      <button type="button" className="btn-ghost" data-paylas-whatsapp={numara || "numarasiz"} disabled={mesgul}
        title={numara ? `WhatsApp'tan PDF gönder: ${cari.whatsapp || cari.telefon}` : "Kartta WhatsApp / telefon yok — kişiyi WhatsApp'ta seçersiniz"}
        style={{ ...stil, color: numara ? "#25763D" : "var(--erp-text-3)", borderColor: numara ? "#25763D" : undefined }} onClick={(e) => calistir("whatsapp", e)}>
        <MessageCircle size={kucuk ? 10 : 11} /> WhatsApp
      </button>
      <button type="button" className="btn-ghost" data-paylas-eposta={kime || "adressiz"} disabled={mesgul}
        title={kime ? `PDF'i e-postayla gönder: ${kime}` : "Kartta e-posta yok — alıcıyı posta uygulamasında yazarsınız"}
        style={{ ...stil, color: kime ? "var(--erp-info)" : "var(--erp-text-3)" }} onClick={(e) => calistir("eposta", e)}>
        <Mail size={kucuk ? 10 : 11} /> E-posta
      </button>
    </span>
  );
}

// BELGEYİ DOĞRUDAN YAZDIR (24 Eylül, v1.441.0): dosya indirmeden, yazıcı penceresini açar.
// Gizli `iframe` kullanılıyor: `window.open` telefon tarayıcılarında açılır pencere engeline
// takılıyor ve kullanıcı "hiçbir şey olmadı" diyordu. Yazdırma bitince çerçeve kaldırılıyor.
function belgeyiYazdir(govdeHTML, baslik) {
  const cerceve = document.createElement("iframe");
  cerceve.setAttribute("aria-hidden", "true");
  cerceve.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(cerceve);
  const kaldir = () => { if (cerceve.parentNode) cerceve.parentNode.removeChild(cerceve); };
  const belge = cerceve.contentDocument || (cerceve.contentWindow && cerceve.contentWindow.document);
  if (!belge) { kaldir(); return false; }
  belge.open();
  belge.write(`<!DOCTYPE html><html><head><meta charset="utf-8" /><title>${baslik || "Yazdır"}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: -apple-system, 'Segoe UI', sans-serif; padding: 16px; color: #33281C; }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 4px 8px; text-align: left; font-size: 12px; }
      img { max-width: 100%; }
      .mono { font-family: 'Courier New', monospace; }
      .no-print { display: none !important; }
      @page { margin: 12mm; }
    </style></head><body>${govdeHTML}</body></html>`);
  belge.close();
  const bas = () => {
    try {
      cerceve.contentWindow.focus();
      cerceve.contentWindow.print();
    } catch (e) { /* yazdırma reddedilirse sessiz kal: kullanıcı PDF'i kullanabilir */ }
    // Yazdırma penceresi kapanmadan çerceveyi almak Safari'de boş çıktıya yol açıyor.
    setTimeout(kaldir, 60000);
  };
  // Görseller yüklenmeden basılırsa logo/ürün resimleri boş çıkıyor.
  if (cerceve.contentWindow.document.readyState === "complete") setTimeout(bas, 100);
  else cerceve.contentWindow.addEventListener("load", () => setTimeout(bas, 100));
  return true;
}

function indirYazdirilabilirHTML(secici, dosyaAdi) {
  const el = document.querySelector(secici);
  if (!el) {
    alert("Yazdırılacak içerik bulunamadı — lütfen tekrar deneyin.");
    return;
  }
  const html = `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${dosyaAdi || "Yazdır"}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: -apple-system, 'Segoe UI', sans-serif; padding: 24px; color: #33281C; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 4px 8px; text-align: left; font-size: 12px; }
          img { max-width: 100%; }
          .mono { font-family: 'Courier New', monospace; }
          .no-print { display: none !important; }
          /* Ekrandaki rapor kaydırma kutusu (v1.629.0) çıktıda kesmesin: yükseklik sınırı ve yapışkan başlık kalkar. */
          .rapor-kaydirma { max-height: none !important; overflow: visible !important; }
          .rapor-kaydirma th { position: static !important; }
        </style>
      </head>
      <body onload="window.print()">${el.innerHTML}</body>
    </html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(dosyaAdi || "yazdir").replace(/[^\w\-ğüşıöçĞÜŞİÖÇ ]/g, "")}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Bir proses adımının, siparişin beden bazlı miktarlarına göre HER BEDEN için ayrı ayrı ne kadarının
// (hangi atamalarla) dağıtıldığını ve ne kadarının kaldığını hesaplar. Böylece bir personel "38
// numaradan 10, 39 numaradan 20" gibi beden bazlı bir miktar üstlenebilir, ve her beden kendi
// kotasını aşmadan (toplam adet üzerinden değil, beden bazında) doğru şekilde takip edilir.
// Bir prosese ait bedenlerin toplam/dağıtılmış/kalan miktarlarını hesaplar. `ustSinirBedenler`
// verilirse (önceki prosesten kısmen teslim alınmış akış miktarları), her bedenin "toplam"ı artık
// siparişin tamamı DEĞİL, önceki adımdan o beden için o ana kadar GERÇEKTEN akmış (teslim alınmış)
// miktarla sınırlıdır — böylece bir sonraki proses, önceki proses tamamen bitmeden de, biten kısmı
// kadar iş dağıtabilir.
// =============================================================================================
// TESLİM SONUCU: SAĞLAM / TAMİR / HURDA
//
// Bir atama teslim alınırken üç sonuç olabilir ve üçü BİRBİRİNDEN FARKLI davranır:
//
//   SAĞLAM  — sonraki prosese akar, mamul stoğuna girer.
//   TAMİR   — çift kaybolmaz; seçilen prosese geri döner, düzeltilip akışa katılır.
//             Harcanan malzeme çöpe gitmez. Tamir işçiliği DEĞİŞKENDİR, elle girilir.
//   HURDA   — çift gider. O aşamaya kadar harcanan hammadde kayıptır (geri alınmaz).
//             Hurdanın çıktığı aşamanın ücreti o adet için ÖDENMEZ; önceki aşamalarda
//             ödenmiş ücretler durur — o işler gerçekten yapılmıştı.
//             Sipariş eksik kalmasın diye hurda adedi kadar YENİ üretim başlatılır.
//
// Eski atamalarda `sonuc` alanı yoktur; o durumda tamamı sağlam sayılır (geriye dönük uyum).
// DEĞİŞEN KAYITLARI GÜNCEL LİSTEYE BİRLEŞTİR (v1.639.0, denetim): fiş yazma yolları hesabı kapanıştaki listeyle yapıp fiş
// defteri yazımını (bulut, saniyeler) BEKLEDİKTEN sonra tam listeyi set ediyordu — bu arada başka pencerede/cihazdan
// gelen değişiklik eziliyor, buluta eski hâl gidiyordu. Yalnız bu işlemin DEĞİŞTİRDİĞİ kayıtlar (eski ≠ yeni referans) güncel
// listeye işlenir; öteki kayıtlar güncel hâliyle kalır. Yeni eklenen kayıt sona eklenir, silinen çıkarılır.
function degisenKayitlariBirlestir(guncel, eski, yeni) {
  const eskiMap = new Map((eski || []).map((k) => [k.id, k]));
  const yeniMap = new Map((yeni || []).map((k) => [k.id, k]));
  const sonuc = (guncel || [])
    .filter((g) => !(eskiMap.has(g.id) && !yeniMap.has(g.id)))
    .map((g) => { const y = yeniMap.get(g.id); return y && y !== eskiMap.get(g.id) ? y : g; });
  const varOlan = new Set(sonuc.map((k) => k.id));   // sirasiz-tamam
  (yeni || []).forEach((y) => { if (!eskiMap.has(y.id) && !varOlan.has(y.id)) sonuc.push(y); });
  return sonuc;
}

function atamaSonucu(atama) {
  const s = atama && atama.sonuc;
  if (!s) return { saglam: { ...(atama.bedenMiktarlari || {}) }, tamir: [], hurda: [] };
  return { saglam: s.saglam || {}, tamir: s.tamir || [], hurda: s.hurda || [] };
}

const bedenToplami = (harita) => Object.values(harita || {}).reduce((t, x) => t + (x || 0), 0);

// TAMİRE GİDEN ÇİFT DAĞITILMIŞ SAYILMAZ (v1.639.0, denetim): teslim alınan atama `bedenMiktarlari`nı tamir dahil tam
// miktarla taşıyor; tamir ÖNCEKİ (ya da aynı) prosese dönüp orada teslim alınınca bu adıma yeniden akar ama adım "dağıtılan
// = sipariş miktarı, kalan 0" dediği için verilemiyordu (Saya'da 2 çift sonsuza dek bekliyor, üretim bitmiyordu). Tamamlanmış
// atamada sağlam + hurda sayılır; tamir yalnız SONRAKİ bir prosese gittiyse (bu adımdan geçmiş sayılır) sayılır.
// `prosesIlerleme` verilmezse yalnız aynı prosese dönen tamir düşülür (orada zaten kendi ataması var).
function adimBedenDurumu(adim, siparisBedenMiktarlari, ustSinirBedenler, prosesIlerleme) {
  const adimIndex = prosesIlerleme ? prosesIlerleme.findIndex((p) => p.proses === adim.proses) : -1;
  const tamirGeriDonerMi = (t) => {
    if (!t || !t.hedefProses) return false;
    if (t.hedefProses === adim.proses) return true;
    if (adimIndex < 0) return false;
    const hedefIndex = prosesIlerleme.findIndex((p) => p.proses === t.hedefProses);
    return hedefIndex >= 0 && hedefIndex <= adimIndex;
  };
  return (siparisBedenMiktarlari || []).map((bm) => {
    const dagitilan = (adim.atamalar || []).reduce((s, a) => {
      if (a.tamamlandiMi && a.sonuc) {
        const so = atamaSonucu(a);
        const saglam = (so.saglam || {})[bm.beden] || 0;
        const hurda = (so.hurda || []).filter((x) => x.beden === bm.beden).reduce((t, x) => t + (x.miktar || 0), 0);
        const ileriTamir = (so.tamir || []).filter((x) => x.beden === bm.beden && !tamirGeriDonerMi(x)).reduce((t, x) => t + (x.miktar || 0), 0);
        return s + saglam + hurda + ileriTamir;
      }
      return s + ((a.bedenMiktarlari || {})[bm.beden] || 0);
    }, 0);
    const ustSinir = ustSinirBedenler ? (ustSinirBedenler[bm.beden] ?? 0) : bm.miktar;
    const toplam = Math.min(bm.miktar, ustSinir);
    return { beden: bm.beden, toplam, dagitilan, kalan: Math.max(0, toplam - dagitilan) };
  });
}

// Bir proses adımına (adimIndex), hemen ÖNCEKİ adımdan o ana kadar AKMIŞ (teslim alınmış) beden
// bazlı miktarları hesaplar. İlk adımın (adimIndex 0) önünde bekleyen bir proses yoktur — sipariş
// miktarının tamamı baştan mevcuttur. Önceki adım bir ARA PROSES ise (atomik çalışır, kısmi teslim
// kavramı yok), tamamlandiMi ise TÜM sipariş miktarı akmış sayılır. Önceki adım GERÇEK bir prosesse,
// sadece o adımda TESLİM ALINMIŞ (tamamlandiMi=true) atamaların bedenMiktarları akmış sayılır — henüz
// teslim alınmamış (rezerve/verilmiş ama bitmemiş) atamalar bir sonraki prosese henüz akıtılmaz.
function oncekiAdimdanMevcutBedenler(prosesIlerleme, adimIndex, siparisBedenMiktarlari) {
  const sonuc = {};
  (siparisBedenMiktarlari || []).forEach((bm) => { sonuc[bm.beden] = 0; });
  if (adimIndex <= 0) {
    (siparisBedenMiktarlari || []).forEach((bm) => { sonuc[bm.beden] = bm.miktar; });
    return sonuc;
  }
  const oncekiAdim = prosesIlerleme[adimIndex - 1];
  if (!oncekiAdim) return sonuc;
  if (oncekiAdim.araProsesMi) {
    // Ara proses adımları, kendisinden sonraki asıl prosese İLK KEZ iş verildiği anda OTOMATIK
    // olarak tamamlanır (bkz. uretimProsesVer'deki araProsesOtomatikTamamlanacakMi) — yani ara proses
    // hiçbir zaman bağımsız bir "bekleme" oluşturmaz. Bu yüzden burada tamamlandiMi'sine bakılmaksızın
    // (henüz false olsa bile) TÜM sipariş miktarının aktığı kabul edilir; aksi halde, ara prosesten
    // sonraki gerçek proses, ara proses "az önce otomatik tamamlanacak olsa bile" yanlışlıkla akışsız
    // (sıfır) görünür ve iş verilemez hale gelirdi.
    //
    // DÜZELTME (v1.709.3 — kullanıcı: "Kural bozuk, kesim bitmeden Saya bitti!"): ara proses kendisi bekletmez ama
    // ÖNCESİNDEKİ asıl adımın sınırını da kaldırmamalı. Önceden burada siparişin TAMAMI akmış sayılıyordu: Kesim →
    // Kampre (ara) → Saya zincirinde Kesim hiç verilmeden Saya'ya 144 çift dağıtılabildi ("adım adım ilerler" kuralı
    // bozuldu). Artık ara proses şeffaf: sınır, ondan önceki adımdan (o da ara ise bir öncekinden) akan miktar.
    return oncekiAdimdanMevcutBedenler(prosesIlerleme, adimIndex - 1, siparisBedenMiktarlari);
  }
  // Sonraki prosese yalnızca SAĞLAM çiftler akar. Hurda gitmiştir; tamirdeki çift ise geri
  // döndüğü proseste yeniden akışa girecektir — ikisini de burada akıtmak, olmayan malı bir
  // sonraki prosese vermek olurdu.
  (oncekiAdim.atamalar || []).filter((a) => a.tamamlandiMi).forEach((a) => {
    Object.entries(atamaSonucu(a).saglam).forEach(([beden, miktar]) => {
      sonuc[beden] = (sonuc[beden] || 0) + miktar;
    });
  });
  return sonuc;
}

// Bir ürün için, verilen renk/beden/cari'ye göre EN UYGUN fiyatı ve bu fiyatın hangi kuraldan geldiğini
// bulur. Öncelik sırası (en spesifikten en genele): 1) bu cariye özel kural (grup harici, en güçlü)
// 2) carinin bağlı olduğu fiyat grubuna özel kural 3) hem bu renk hem bu bedene özel kural
// 4) sadece bu renge özel kural 5) sadece bu bedene özel kural 6) ürünün genel alış/satış fiyatı.
// Böylece "renk/beden/tedarikçi/alıcıya göre değişen fiyat + gruplar + grup harici özel fiyat" tek bir
// tutarlı kuralla çözülür — sipariş formunda ürün/renk/cari seçilir seçilmez doğru fiyat otomatik gelir.
// ---- SON ALIŞ FİYATLARI ----------------------------------------------------------------------------
//
// Kullanıcı (12 Eylül): "Alış fiyatlarında son alış fiyatlarını hatırla, not düş; hatta stok kartı
// içinde fiyatlara son alış fiyatlarını listele — alış fiyatı ile gerçekleşen alışlar arasındaki
// farkları tespit etmek için."
//
// KAYNAK: cari hareketleri. Alış fişi kesildiğinde her kalem cariye ürün adı, renk, beden, miktar
// ve birim fiyatla yazılıyor (bkz. fisYaz); stok hareketinde fiyat YOK. Ayrı bir "son fiyat" alanı
// tutulmuyor — tutulsaydı fiş geri alınınca geride kalır ve olmamış bir alışı hatırlatırdı.
// Hareket silinince liste kendiliğinden düzeliyor.
//
// Eşleşme ÜRÜN KİMLİĞİYLE (v1.744.83, 074 `hareketUrunKimligi`): satırdaki `urunId` ya da stok satırıyla ortak hareket kimliği
// (`stok` verilmeli). Eskiden ÜRÜN ADIYLA (harf duyarsız) eşleşiyordu: kart adı değişince liste boşalıyor, aynı adlı iki ayrı kart
// birbirinin alışlarını gösteriyordu. İkinci parametre ÜRÜN NESNESİ (`{ id, ad }`); ad metni verilirse boş döner (adla eşleştirme yok).
// Fiyat kalemin KENDİ biriminde: çevrim yapıldıysa `hamBirimFiyat` + `kalemParaBirimi`, yoksa `birimFiyat` + `paraBirimi`.
// Yalnız ALIŞ fişleri (fiş no ön eki `AF`); iade/satış karışmıyor. En yeni önce.
function sonAlisFiyatlari(cariler, urun, { renk = null, sinir = 20, stok = null } = {}) {
  const hedef = urun && typeof urun === "object" && urun.id ? String(urun.id) : null;
  if (!hedef) return [];
  const onEk = `${fisOnEki("Alış")}-`;
  const liste = [];
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h.fisNo || !String(h.fisNo).startsWith(onEk)) return;
    if (hareketUrunKimligi(h, stok) !== hedef) return;
    if (renk != null && String(h.renk || "") !== String(renk)) return;
    const fiyat = h.hamBirimFiyat != null && h.kalemParaBirimi ? h.hamBirimFiyat : h.birimFiyat;
    if (!(fiyat > 0)) return;
    liste.push({
      tarih: h.tarih || "", zaman: h.zaman || "", cariId: c.id, cariAd: c.unvan || "", fisNo: h.fisNo,
      renk: h.renk || "", beden: h.beden || "", miktar: h.miktar || 0, birim: h.birim || "",
      fiyat, paraBirimi: (h.hamBirimFiyat != null && h.kalemParaBirimi) ? h.kalemParaBirimi : (h.paraBirimi || "TRY"),
    });
  }));
  liste.sort((a, b) => (b.tarih + b.zaman).localeCompare(a.tarih + a.zaman));
  return liste.slice(0, sinir);
}

// KİMLİKSİZ ESKİ ALIŞLAR (v1.744.83) — BELİRSİZLİĞİ GÖSTERMEK İÇİN, BAĞ KURMAK İÇİN DEĞİL.
// Ürün kimliği çözülemeyen (satırda `urunId` yok, aynı kimlikte stok satırı yok) alış satırlarından adı bu kartın GÜNCEL adıyla aynı
// olanlar (harf duyarsız). Bu satırlar son alışa ve maliyete GİRMEZ — aynı adlı başka kart olabilir, ad başka bir karttan kalmış olabilir;
// ürün kartı "N eski alış kaydı kimliksiz, bağlanmadı" diye listeler, kullanıcı görür. Aynı adı taşıyan kart birden çoksa `ayniAdliKart`.
function kimliksizAlislar(cariler, stok, urun) {
  if (!urun || !urun.ad) return [];
  const ad = String(urun.ad).toLocaleLowerCase("tr-TR").trim();
  const ayniAdli = (stok || []).filter((p) => p && String(p.ad || "").toLocaleLowerCase("tr-TR").trim() === ad).length;
  const onEk = `${fisOnEki("Alış")}-`;
  const liste = [];
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h || !h.fisNo || !String(h.fisNo).startsWith(onEk)) return;
    if (String(h.urunAd || "").toLocaleLowerCase("tr-TR").trim() !== ad) return;
    if (hareketUrunKimligi(h, stok)) return;
    const fiyat = h.hamBirimFiyat != null && h.kalemParaBirimi ? h.hamBirimFiyat : h.birimFiyat;
    liste.push({ fisNo: h.fisNo, tarih: h.tarih || "", cariAd: c.unvan || "", urunAd: h.urunAd, renk: h.renk || "", fiyat: fiyat == null ? null : fiyat,
      paraBirimi: (h.hamBirimFiyat != null && h.kalemParaBirimi) ? h.kalemParaBirimi : (h.paraBirimi || "TRY"), ayniAdliKart: ayniAdli });
  }));
  liste.sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));
  return liste;
}

function fiyatBul(urun, renk, beden, cariId, tip, cariler) {
  // PARA BİRİMİ (21 Eylül): kural artık kendi para birimini taşıyor (`paraBirimi`); yoksa ürün
  // kartındaki birim, o da yoksa TRY. Çağıran taraf fişin birimine çevirir (`fiyatFiseCevir`).
  if (!urun) return { fiyat: 0, kaynak: "Genel", paraBirimi: "TRY" };
  const varsayilan = tip === "Satış" ? (urun.satisFiyati || 0) : (urun.alisFiyati || 0);
  const varsayilanPb = alisPbKodu({ alisParaBirimi: tip === "Satış" ? urun.satisParaBirimi : urun.alisParaBirimi });
  const kurallar = (urun.fiyatKurallari || []).filter((k) => k.tip === tip);
  if (kurallar.length === 0) return { fiyat: varsayilan, kaynak: "Genel", paraBirimi: varsayilanPb };

  // CARİYE ÖZEL — RENK/BEDEN KIRILIMIYLA (kullanıcı, 17 Eylül: "tekil cari için fiyatın alış satış
  // olduğunu, renk beden seçimi de olması gerekir").
  //
  // Cari kuralı önce "bu cariye hep şu fiyat" demekti. Ama aynı müşteriye siyahı başka, bejı başka
  // fiyata satmak sık: deri maliyeti renge göre değişiyor. Kural artık isteğe bağlı `renk`/`beden`
  // taşıyor ve EN ÖZELİ kazanıyor: cari+renk+beden → cari+renk → cari+beden → cari.
  // (Eski kayıtlarda renk/beden yok; onlar "cari" seviyesinde çalışmaya devam ediyor.)
  const cariKurallari = cariId ? kurallar.filter((k) => k.kapsam === "cari" && k.deger === cariId) : [];
  const cariOzel = cariKurallari.find((k) => k.renk && k.beden && k.renk === renk && k.beden === beden)
    || cariKurallari.find((k) => k.renk && !k.beden && k.renk === renk)
    || cariKurallari.find((k) => k.beden && !k.renk && k.beden === beden)
    || cariKurallari.find((k) => !k.renk && !k.beden);
  if (cariOzel) {
    const ek = [cariOzel.renk, cariOzel.beden].filter(Boolean).join("/");
    return { fiyat: cariOzel.fiyat, kaynak: ek ? `Cariye özel (${ek})` : "Cariye özel", paraBirimi: cariOzel.paraBirimi || varsayilanPb };
  }

  const cari = cariId ? (cariler || []).find((c) => c.id === cariId) : null;
  const grupKurali = cari && cari.fiyatGrubuId && kurallar.find((k) => k.kapsam === "fiyatGrubu" && k.deger === cari.fiyatGrubuId);
  if (grupKurali) return { fiyat: grupKurali.fiyat, kaynak: "Fiyat grubu", paraBirimi: grupKurali.paraBirimi || varsayilanPb };

  const renkBedenKurali = renk && beden && kurallar.find((k) => k.kapsam === "renkBeden" && k.deger === `${renk}|${beden}`);
  if (renkBedenKurali) return { fiyat: renkBedenKurali.fiyat, kaynak: "Renk+Beden", paraBirimi: renkBedenKurali.paraBirimi || varsayilanPb };

  const renkKurali = renk && kurallar.find((k) => k.kapsam === "renk" && k.deger === renk);
  if (renkKurali) return { fiyat: renkKurali.fiyat, kaynak: "Renk", paraBirimi: renkKurali.paraBirimi || varsayilanPb };

  const bedenKurali = beden && kurallar.find((k) => k.kapsam === "beden" && k.deger === beden);
  if (bedenKurali) return { fiyat: bedenKurali.fiyat, kaynak: "Beden", paraBirimi: bedenKurali.paraBirimi || varsayilanPb };

  return { fiyat: varsayilan, kaynak: "Genel", paraBirimi: varsayilanPb };
}



// FİYATI FİŞİN BİRİMİNE ÇEVİR (21 Eylül): "Toptan USD" grubunun 12 $'ı TL çalışan cariye
// kesilen fişte 12 ₺ olarak geçiyordu — kural para birimi taşımıyordu. Önce TL'ye, sonra fişin
// birimine; kur yoksa çevirmeden bırakır ve `cevrilemedi` der (çağıran uyarır).
// ÖLÇÜ BAŞINA KURAL FİYATI, fişin/formun biriminde (27 Eylül, v1.482.0 — kullanıcı: "bedenlere fiyat
// girildi ama satışta çekmedi"). Fiş ve sipariş formu fiyatı ürün seçilince ÖLÇÜSÜZ arıyordu
// (`fiyatBul(p, null, null)`) ve o tek fiyatı bütün ölçülere yazıyordu — "Beden: 36 → 21 ₺" gibi
// kurallar hiç devreye girmiyordu. Kullanıcı fiyatı elle yazmadıysa her ölçü bununla fiyatlanır.
function olcuKuralFiyati(urun, renk, beden, cariId, tip, cariler, hedefPb, kurlar) {
  if (!urun) return { fiyat: 0, kaynak: "", cevrilemedi: false };
  const b = fiyatBul(urun, renk || null, beden || null, cariId || "", tip, cariler || []);
  const c = fiyatFiseCevir(b.fiyat, b.paraBirimi, hedefPb, kurlar);
  return { fiyat: c.fiyat || 0, kaynak: b.kaynak, cevrilemedi: c.cevrilemedi, paraBirimi: b.paraBirimi };
}

function fiyatFiseCevir(fiyat, kaynakPb, fisPb, kurlar) {
  const kPb = alisPbKodu({ alisParaBirimi: kaynakPb }); const hPb = alisPbKodu({ alisParaBirimi: fisPb });
  if (!(fiyat > 0) || kPb === hPb) return { fiyat, cevrilemedi: false };
  const kur = (pb) => (pb === "TRY" ? 1 : parseFloat((kurlar || {})[pb]) || 0);
  if (!kur(kPb) || !kur(hPb)) return { fiyat, cevrilemedi: true };
  return { fiyat: Math.round((fiyat * kur(kPb) / kur(hPb)) * 10000) / 10000, cevrilemedi: false };
}
