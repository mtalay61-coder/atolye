// FİŞİN KAYNAK DURUMU AYRI, FİŞİN GEÇERLİLİĞİ AYRI (v1.744.126 — canlı SF-261203001 incelemesi).
//
// Fişler ekranı fişin kaynağını GRUBUN İLK HAREKETİNDEN okuyordu (200 `tumFisleriTopla`: `siparisId` / `siparisNo` ilk satırdan) ve
// varlığını DENETLEMİYORDU: `siparisId` dolu ise "sipariş HÂLÂ VAR" deniyor, sipariş yoksa cari bağına düşüp yine "HÂLÂ VAR"
// yazılıyordu; hiçbir bağ bulunamazsa geçerli fiş "kalıntı bir kayıt" sayılıp "Bu Fişi Temizle" etiketi alıyordu. Oysa:
//   • Cari kartından kesilen fişte (089) sipariş bağı başlıkta DEĞİL, kalem başına harekette durur — bir fiş birden çok siparişin
//     kalemini taşıyabilir; ilk satırın siparişi bütün fişin kaynağı değildir.
//   • Sipariş iptali (sunucu `fis_bag_coz`) bağı çözer: kimlik düşer, numara " (iptal)" eki alır; FİŞ GEÇERLİ KALIR.
//   • Siparişin bu cihazdaki listede bulunmaması silindiğini KANITLAMAZ (yüklenmemiş olabilir) ve fişin hareketlerini geçersiz yapmaz.
// Bu yüzden: stok VE cari hareketlerindeki bütün farklı sipariş bağları toplanır, her biri AYRI doğrulanır; fişin geçerliliği
// hareketlerinden okunur, kaynağın durumundan türetilmez. Silme / iptal hakkı bu sonuçtan DEĞİŞMEZ (kilitler 250'de, kural sunucuda).

const SIPARIS_IPTAL_EKI_DESENI = / \(iptal\)$/;   // 088 IPTAL_EKI (" (iptal)") — sunucu `fis_bag_coz` numaraya bunu ekler

// Fişin sipariş kaynakları. Saf.
//   f: `tumFisleriTopla` grubu (hareketler: kaynakTip "stok" | "cari" | "kasa")
//   siparisler: bu cihazdaki sipariş listesi
// Döner: [{ anahtar, siparisId, siparisNo, durum, bag, kayit, stokSatir, cariSatir }] — ilk görülme sırasıyla.
//   durum: "mevcut" | "iptal" | "bulunamadi" | "belirsiz"
//     mevcut     — sipariş kaydı var, durumu "İptal" değil
//     iptal      — kayıt "İptal" durumunda YA DA bağ iptalle çözülmüş (numarada " (iptal)" eki; kayıt olmayabilir: `kayit` null)
//     bulunamadi — bu cihazdaki listede böyle bir sipariş yok (silinmiş ya da yüklenmemiş olabilir — ikisi ayırt EDİLMEZ)
//     belirsiz   — yalnız numarası olan eski bağ, aynı numaralı birden çok sipariş: hangisi olduğu söylenemez, bağlantı verilmez
//   bag: "kimlik" (siparisId) | "numara" (eski kayıt, yalnız siparisNo) | "cozulmus" (iptalle çözülmüş)
// Üretime ait satırlar (uretimId) sipariş kaynağı sayılmaz: onların `siparisNo`su üretim numarasıdır (250 üretim dalı ayrı bakar).
function fisSiparisKaynaklari(f, siparisler) {
  const liste = siparisler || [];
  const kimlikle = new Map();
  liste.forEach((s) => { if (s && s.id != null) kimlikle.set(String(s.id), s); });
  const numarayla = (no) => liste.filter((s) => s && s.siparisNo === no);
  const kaynaklar = [];
  const anahtarla = new Map();
  const satirSay = (k, h) => { if (h.kaynakTip === "stok") k.stokSatir++; else k.cariSatir++; };
  const satirlar = ((f && f.hareketler) || []).filter((h) => (h.kaynakTip === "stok" || h.kaynakTip === "cari") && !h.uretimId);
  const ilkSira = new Map();   // kaynak → ilk görüldüğü satırın sırası (iki tur sonunda bu sıraya dizilir)
  const isaretle = (k, i) => { if (!ilkSira.has(k) || ilkSira.get(k) > i) ilkSira.set(k, i); };
  // 1. tur: kimlikli bağlar (kesin). 2. tur: yalnız numaralı bağlar — aynı siparişin kimlikli bağı varsa ona eklenir.
  satirlar.forEach((h, i) => {
    if (!h.siparisId) return;
    const id = String(h.siparisId);
    const anahtar = `id:${id}`;
    let k = anahtarla.get(anahtar);
    if (!k) {
      const kayit = kimlikle.get(id) || null;
      const no = kayit ? kayit.siparisNo : String(h.siparisNo || "").replace(SIPARIS_IPTAL_EKI_DESENI, "") || null;
      k = { anahtar, siparisId: id, siparisNo: no, bag: "kimlik", kayit,
        durum: !kayit ? "bulunamadi" : kayit.durum === "İptal" ? "iptal" : "mevcut", stokSatir: 0, cariSatir: 0 };
      anahtarla.set(anahtar, k);
      kaynaklar.push(k);
    }
    satirSay(k, h); isaretle(k, i);
  });
  satirlar.forEach((h, i) => {
    if (h.siparisId || !h.siparisNo) return;
    const ham = String(h.siparisNo);
    const cozulmus = SIPARIS_IPTAL_EKI_DESENI.test(ham);
    const no = ham.replace(SIPARIS_IPTAL_EKI_DESENI, "");
    // Aynı siparişin kimlikli bağı bu fişte varsa ayrı kaynak açılmaz (iptalle çözülmüş satır hariç: o bağ artık yok).
    if (!cozulmus) {
      const kimlikli = kaynaklar.find((k) => k.bag === "kimlik" && k.siparisNo === no);
      if (kimlikli) { satirSay(kimlikli, h); isaretle(kimlikli, i); return; }
    }
    const anahtar = `${cozulmus ? "iptal" : "no"}:${no}`;
    let k = anahtarla.get(anahtar);
    if (!k) {
      const adaylar = numarayla(no);
      const kayit = adaylar.length === 1 ? adaylar[0] : null;
      const durum = cozulmus ? "iptal"
        : adaylar.length > 1 ? "belirsiz"
        : !kayit ? "bulunamadi" : kayit.durum === "İptal" ? "iptal" : "mevcut";
      k = { anahtar, siparisId: kayit ? String(kayit.id) : null, siparisNo: no, bag: cozulmus ? "cozulmus" : "numara", kayit, durum, stokSatir: 0, cariSatir: 0 };
      anahtarla.set(anahtar, k);
      kaynaklar.push(k);
    }
    satirSay(k, h); isaretle(k, i);
  });
  return kaynaklar.sort((a, b) => ilkSira.get(a) - ilkSira.get(b));
}

// Fişin geçerliliği — KAYNAKTAN BAĞIMSIZ. Listede görünen fişin hareketleri yürürlüktedir (iptal edilen fişin hareketleri listeye
// gelmez). Saf. Döner: { gecerli, stokSatir, cariSatir, kasaSatir }.
function fisGecerliligi(f) {
  const h = (f && f.hareketler) || [];
  const say = (t) => h.filter((x) => x.kaynakTip === t).length;
  const stokSatir = say("stok"), cariSatir = say("cari"), kasaSatir = say("kasa");
  return { gecerli: stokSatir + cariSatir + kasaSatir > 0, stokSatir, cariSatir, kasaSatir };
}

// FİŞ İPTALİNİN ETKİSİ — onay penceresinde AÇIKÇA (kullanıcı: "İptal onayında stok ve cari etkisini açıkça göster"). Saf.
// Sunucu `fis_iptal` fişin (ve bağlı fişinin) bütün stok / cari / kasa hareketlerini iptal eder; sipariş kaleminin karşılananı
// hareketlerden yeniden hesaplanır. Burada yalnız fişte GÖRÜNEN satırlar anlatılır — kural değişmez, yalnız söylenir.
//   stok: ürün + renk + ölçü başına net miktar; iptalde ters yöne döner (çıkış stoğa geri girer, giriş stoktan düşer).
//   cari: cari + yön + para birimi başına tutar; o kayıt kaldırılır. Peşin (kasaya bağlı) satır ayrıca işaretlenir.
// Döner: { stok: [{ urunId, urunAd, renk, olcu, birim, miktar, iptalde }], cari: [{ cariId, cariAd, yon, paraBirimi, tutar, pesin }], kasaSatir }
function fisIptalEtkisi(f, stok, siparisler) {
  const hareketler = (f && f.hareketler) || [];
  const urunler = new Map();
  (stok || []).forEach((u) => { if (u && u.id != null) urunler.set(String(u.id), u); });
  const stokMap = new Map();
  hareketler.filter((h) => h.kaynakTip === "stok").forEach((h) => {
    const olcu = h.beden || h.olcu || "";
    const u = urunler.get(String(h.urunId)) || {};
    // BİRİM ANAHTARDA (v1.744.126 inceleme): farklı birimdeki miktarlar (çift + metre, ya da satırın kendi birimi kartınkinden farklıysa)
    // tek sayıda TOPLANMAZ — her birim kendi satırında. Kimliksiz satır (urunId yok) adıyla ayrılır, başka ürünle birleşmez.
    const birim = h.birim || u.birim || "";
    const anahtar = `${h.urunId != null ? h.urunId : `ad:${h.urunAd || ""}`}|${h.renkId || h.renk || ""}|${h.olcuId || olcu}|${birim}`;
    const s = stokMap.get(anahtar) || { urunId: h.urunId || null, urunAd: h.urunAd || u.ad || "?", renk: h.renk || "", olcu, birim, miktar: 0 };
    s.miktar = Math.round((s.miktar + (Number(h.miktar) || 0)) * 1000) / 1000;
    stokMap.set(anahtar, s);
  });
  const stokEtkisi = [...stokMap.values()].filter((s) => s.miktar !== 0)
    .map((s) => ({ ...s, iptalde: s.miktar < 0 ? "stoğa geri girer" : "stoktan düşer" }));
  const cariMap = new Map();
  hareketler.filter((h) => h.kaynakTip === "cari").forEach((h) => {
    const pesin = !!h.muhasebeBagId;
    const yon = h.yon || "Borç";
    // PARA BİRİMİ ANAHTARDA: TRY ve USD satırları (peşin satır başka para biriminde olabilir) tek tutarda TOPLANMAZ.
    const pb = h.paraBirimi || "TRY";
    const anahtar = `${h.cariId}|${yon}|${pb}|${pesin ? 1 : 0}`;
    const c = cariMap.get(anahtar) || { cariId: h.cariId || null, cariAd: h.cariAd || "?", yon, paraBirimi: pb, tutar: 0, pesin };
    c.tutar = Math.round((c.tutar + (Number(h.tutar) || 0)) * 100) / 100;
    cariMap.set(anahtar, c);
  });
  // SİPARİŞ KALEMİ (gerçek PG sınamasıyla eklendi): kalem bağlı (siparisId + kalemId) stok satırı iptal edilince sunucu o kalemin
  // karşılananını hareketlerden yeniden hesaplar (`fis_kalem_karsilanan_yenile`) — satırın miktarı kadar düşer. Kalem başına, birimiyle.
  // Siparişi bu cihazda bulunamayan bağ listelenmez (ne olacağını söyleyemeyiz); iptalle çözülmüş bağın kalem kimliği istemcide yok.
  const sipKayit = new Map(); (siparisler || []).forEach((x) => { if (x && x.id != null) sipKayit.set(String(x.id), x); });
  const sipMap = new Map();
  hareketler.filter((h) => h.kaynakTip === "stok" && h.siparisId && h.kalemId && !h.uretimId).forEach((h) => {
    const kayit = sipKayit.get(String(h.siparisId));
    if (!kayit) return;
    const u = urunler.get(String(h.urunId)) || {};
    const anahtar = `${h.siparisId}|${h.kalemId}`;
    const x = sipMap.get(anahtar) || { siparisId: String(h.siparisId), siparisNo: kayit.siparisNo, siparisDurum: kayit.durum || "", kalemId: String(h.kalemId),
      urunAd: h.urunAd || u.ad || "?", renk: h.renk || "", olcu: h.beden || h.olcu || "", birim: h.birim || u.birim || "", miktar: 0 };
    x.miktar = Math.round((x.miktar + Math.abs(Number(h.miktar) || 0)) * 1000) / 1000;
    sipMap.set(anahtar, x);
  });
  return { stok: stokEtkisi, cari: [...cariMap.values()], siparis: [...sipMap.values()].filter((x) => x.miktar !== 0),
    kasaSatir: hareketler.filter((h) => h.kaynakTip === "kasa").length };
}

// Ekran metinleri — tek yerden (onay penceresi, menü ipucu ve testler aynı cümleyi okur).
const FIS_KAYNAK_DURUM_ETIKETI = {
  mevcut: "mevcut",
  iptal: "iptal edilmiş",
  bulunamadi: "bu cihazda bulunamadı",
  belirsiz: "belirsiz (aynı numaralı birden çok sipariş)",
};
function fisKaynakSatiri(k) {
  const no = k.siparisNo || k.siparisId || "?";
  const satir = [k.stokSatir ? `${k.stokSatir} stok` : null, k.cariSatir ? `${k.cariSatir} cari` : null].filter(Boolean).join(", ");
  let ayrinti = "";
  if (k.durum === "mevcut") ayrinti = k.kayit && k.kayit.durum ? ` (${k.kayit.durum})` : "";
  else if (k.durum === "iptal") ayrinti = k.bag === "cozulmus" ? (k.kayit ? " — bağ iptalde çözüldü" : " — bağ iptalde çözüldü, sipariş kaydı da yok") : "";
  else if (k.durum === "bulunamadi") ayrinti = " — silinmiş ya da bu cihaza yüklenmemiş olabilir; fişi geçersiz yapmaz";
  return `Sipariş ${no}: ${FIS_KAYNAK_DURUM_ETIKETI[k.durum] || k.durum}${ayrinti} · ${satir} satırı`;
}
function fisIptalEtkiSatirlari(etki) {
  const sayi = (n, b) => `${Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 3 })}${b ? ` ${b}` : ""}`;
  const para = (n, pb) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${(typeof PARA_SEMBOLU !== "undefined" && PARA_SEMBOLU[pb]) || pb}`;
  const stokS = etki.stok.map((s) => `Stok: ${[s.urunAd, s.renk, s.olcu].filter(Boolean).join(" · ")} — ${sayi(s.miktar, s.birim)} ${s.iptalde}`);
  const cariS = etki.cari.map((c) => c.pesin
    ? `Cari: ${c.cariAd} — ${para(c.tutar, c.paraBirimi)} peşin ${c.yon === "Alacak" ? "tahsilat" : "ödeme"} satırı ve kasa / banka hareketi iptal edilir`
    : `Cari: ${c.cariAd} — ${para(c.tutar, c.paraBirimi)} ${c.yon === "Alacak" ? "alacak" : "borç"} kaydı kaldırılır`);
  const sipS = (etki.siparis || []).map((x) => `Sipariş ${x.siparisNo}: ${[x.urunAd, x.renk, x.olcu].filter(Boolean).join(" · ")} — teslim edilen (karşılanan) ${sayi(x.miktar, x.birim)} azalır`);
  const kasaS = etki.kasaSatir && !etki.cari.some((c) => c.pesin) ? [`Kasa / banka: ${etki.kasaSatir} hareket iptal edilir`] : [];
  return [...stokS, ...cariS, ...sipS, ...kasaS];
}
