// =============================================================================================
// ORTAK HAMMADDE İHTİYAÇ ÇEKİRDEĞİ (Planlama bütünlüğü, 4 Aralık — dal claude/planlama-butunluk)
//
// Kullanıcı: "Sipariş kartı, MRP ve rezervasyon görünümü aynı temel hesabı kullansın; farklı kapsamlar açıkça belirtilsin.
// Yalnız 'tüketileni toplamdan çıkar' yöntemi kullanma. Kısmi teslimde tamamlanan beden/prosesleri, henüz yapılacak işi, elle
// verilen toplamı, fire/tamiri ve iadeleri ayrı değerlendir. Fazla tüketim kalan üretimin ihtiyacını kapatmasın. Kaynak fiş veya
// bağ eksikse 'hesap kesin değil' göster; sessizce sıfır verme."
//
// NEDEN BU DOSYA: üç ekran üç ayrı hesap yapıyordu ve aynı siparişte (canlı SAT-1013, 165 mutabakatı) biri 240 eksik, öbürü 0 diyordu:
//   · sipariş kartı (055) tamamlanan üretimi hiç düşmüyor, eksi stoğu eksiğe EKLİYORDU (120 − (−120) = 240);
//   · MRP (230) yalnız prosesin "tamamlandı" bayrağına bakıyor, kısmi teslimde bütün ihtiyacı yeniden sayıyordu;
//   · rezervasyon karşılaması (020) eksi stoğu "karşılanan" diye EKSİ sayı olarak dağıtıyordu.
//
// İLKE — İHTİYAÇ KALAN İŞTEN DOĞAR, TÜKETİMDEN TÜRETİLMEZ. Bir reçete satırının kalan ihtiyacı, o satırın prosesinde HENÜZ YAPILMAMIŞ
// işin karşılığıdır; ayrı ayrı:
//   yeniIs     — prosese hiç verilmemiş adet × katsayı (hedef = emir bedeni − önceki proseslerde hurdaya çıkan; hurda yeniden yapılmaz,
//                teslim akışı da hedefi küçültür — 079 "HURDA SONRASI HEDEF KÜÇÜLÜR");
//   acikIs     — verilmiş ama teslim alınmamış işin reçete karşılığı (kısmi teslimin kalanı dahil);
//   elleAcik   — açık işte ELLE VERİLEN toplam (teslimde reçete yerine bu düşülür; kısmi teslimde bir kez — `dusulenHammaddeler`);
//   tamirAcik  — açık tamir işinin YALNIZ seçili hammaddeleri (079: tamirde reçetenin tamamı değil, seçilenler);
//   tamirBekleyen (adet) — tamire ayrılıp henüz tamir işi açılmamış çift: hammaddesi tamir açılınca seçilir → tutar bilinmez, ayrıca yazılır.
// Gerçekleşen tüketim (hareketler) ve iade / ek AYRI gösterilir, kalan ihtiyaçtan ÇIKARILMAZ: fazla tüketim (fire, elle fazla verilen)
// kalan işin malzemesini kapatmaz; eksik tüketim de kalan işi büyütmez (kayıt sorunu ayrı görünür).
//
// KESİNLİK: hesabın dayandığı bağ eksikse (bağlı üretim emri yok, beden dağılımı yok, reçete satırının prosesi akışta yok, hammadde
// kartı yok, kutu seçilmemiş, adım "tamamlandı" ama teslim kaydı yok …) satır / sipariş `kesin: false` olur ve nedeni yazılır. O durumda
// sayı yine GÖSTERİLİR (güvenli tarafta: bilinmeyen iş yapılmamış sayılır), sıfıra çekilmez.
//
// ARZ DAĞITIMI (tek yer — kart, MRP ve rezervasyon deposu bunu okur): her hammadde / renk / ölçü için
//   stok       — eksi ise 0 kullanılabilir sayılır ve `stokEksi` işaretlenir (eksi stok ihtiyaç değil, kayıt sorunu — 230'daki kullanıcı kararı);
//   1) ayrilan — siparişin rezervasyon defterindeki açık kaydı, KALAN İHTİYAÇLA sınırlı, defter tarihi sırasıyla stoktan;
//   2) yoldaki — o siparişe rezerveli, henüz gelmemiş alış (alış kaleminin gelmemiş kısmı rezervasyonlara sırayla — 020 ile aynı);
//   3) serbesttenPay — kalan serbest stok, sipariş tarihi sırasıyla (önce söz verilen önce alır);
//   net        — kalan ihtiyaç − ayrilan − yoldaki − serbesttenPay (satın alınması gereken).
//   fazlaRezerve — defterde ihtiyaçtan fazla ayrılmış miktar (serbest bırakılabilir; ayrıca gösterilir, kimseye dağıtılmaz).
// Bütün miktarlar ortak kayıt hassasiyetinde (050 `stokYuvarla` / `receteTuketimi`, 6 hane) — 2 / 3 haneli ara yuvarlama yok.
// =============================================================================================

const IHTIYAC_KAPSAM = {
  kart: "Bu siparişin kalan üretim ihtiyacı (üretim emri planlı kalemler: emrin kalan işi; planlanmamış kalemler: serbest ürün stoğundan karşılanmayan adet × reçete). Önce bu siparişe ayrılan stok ve yoldaki alış, sonra tarih sırasıyla serbest stok.",
  mrp: "Bütün açık satış siparişleri + siparişe bağlı olmayan açık üretim emirleri; ihtiyaç, ayrılan, yoldaki ve serbest stok sipariş kartıyla aynı dağıtımdan.",
  mrpUretimPlanli: "Yalnız üretim emrine bağlanmış ihtiyaç (emrin kalan işi); planlanmamış kalemler bu görünümde yok.",
  rezervasyon: "Rezervasyon defteri: talep = rezerve kalan, siparişin kalan ihtiyacıyla sınırlı; ihtiyaçtan fazla ayrılan ayrıca gösterilir.",
};

function ihtiyacAnahtari(hammaddeUrunId, renk, beden) {
  return `${hammaddeUrunId}|${stokAnahtarNrm(renk)}|${stokAnahtarNrm(beden)}`;
}

// Atama sonucundaki beden miktarı (sağlam haritası ya da tamir / hurda listesi).
function _ihtiyacListeBeden(liste, beden) {
  return (liste || []).filter((x) => x && x.beden === beden).reduce((t, x) => t + (Number(x.miktar) || 0), 0);
}

// Reçete satırı bu bedene uygulanır mı (079 / 230 ile aynı eşleme).
function _ihtiyacSatirBedeneUyar(r, urunId, beden, olcuIdleri) {
  return r.mamulBeden === "Tüm Bedenler" || receteSatiriBedenAdi(r, urunId, [beden], olcuIdleri || {}) === beden;
}

// ---------------------------------------------------------------------------------------------
// BİR ÜRETİM EMRİNİN KALAN HAMMADDE İHTİYACI. Saf. Dönüş: { satirlar: [...], kesin, nedenler, tamamlandiMi }.
// Satır: { anahtar, hammaddeUrunId, hammaddeAd, renk, beden, birim, planlanan, yapilan, yeniIs, acikIs, elleAcik, tamirAcik,
//          ihtiyac, fireAdet, tamirBekleyenAdet, kesin, notlar }
// ---------------------------------------------------------------------------------------------
// ADIM / BEDEN DURUMU — ORTAK ÇEKİRDEK (v1.744.193, Proses Planlama). Bir üretim emrinin her akış adımı için beden başına:
//   hedef         = emirdeki beden adedi − ÖNCEKİ adımların hurdası (hurda ilerlemez)
//   islenen       = teslim alınmış normal işlerin sağlam + tamir + hurda toplamı (tamir İŞLERİ hariç)
//   acik          = verilmiş, teslim alınmamış normal iş
//   hurda         = bu adımda hurdaya ayrılan
//   tamirBekleyen = sonraki adımlardan bu prosese tamire dönen − bu adımda açılmış tamir işleri (tamir işi açılana dek ayrı)
//   kalan         = max(0, hedef − islenen − acik): henüz kimseye VERİLMEMİŞ iş. Fazla işlenen başka bedeni kapatmaz.
// Neden ortak: hammadde ihtiyacı (aşağıda `uretimKalanIhtiyaci`, "yeni iş") ile Proses Planlama kuyruğu (274) eskiden ayrı
// kurallarla bakıyordu — Planlama adımda TEK atama görünce adımı kuyruktan tamamen düşürüyordu (8 çiftin 3'ü verilince kalan
// 5 hiçbir yerde görünmüyordu). İki ekran aynı sayıyı göstersin diye formül burada bir kez yazılır.
// AYNI BEDEN İKİ SATIRDA (6 Aralık, bağımsız inceleme 403-3): emir `bedenMiktarlari`nda aynı beden iki kez geçebilir (eski 274 ve #401
// 056 satır satır toplardı). Beden anahtarlı durum haritasında ikinci satır birinciyi EZİYORDU (40:5 + 40:3 → hedef 3, yeni iş 8 yerine 6;
// atamalar da satır başına iki kez sayılıyordu). Tek kural: bedenler ilk görülme sırasıyla TOPLANIR; ihtiyaç hesabı da aynı listeyi kullanır.
function _bedenMiktarTopla(liste) {
  const sira = [], top = {};
  (liste || []).forEach((b) => {
    if (!b || !((Number(b.miktar) || 0) > 0)) return;
    if (!(b.beden in top)) { sira.push(b.beden); top[b.beden] = 0; }
    top[b.beden] += Number(b.miktar) || 0;
  });
  return sira.map((beden) => ({ beden, miktar: top[beden] }));
}
function uretimAdimDurumlari(emir) {
  const bm = _bedenMiktarTopla(emir && emir.bedenMiktarlari);
  const akis = (emir && emir.prosesIlerleme) || [];
  const adimSirasi = {};
  akis.forEach((p, i) => { if (!(p.proses in adimSirasi)) adimSirasi[p.proses] = i; });
  // Her adım için beden başına: işlenen (teslim alınmış sağlam + tamir + hurda; tamir işleri hariç), hurda, açık normal iş,
  // tamir işi (açık + kapalı) adedi. Önceki adımların hurdası ayrı birikir.
  const adimBilgi = akis.map((adim) => {
    const b = { islenen: {}, hurda: {}, acik: {}, tamirIs: {}, saglam: {}, geriTamir: {}, kayitsizTeslim: false };
    (adim.atamalar || []).forEach((a) => {
      const ek = (h, beden, m) => { h[beden] = (h[beden] || 0) + (Number(m) || 0); };
      if (a.tamamlandiMi) {
        const so = atamaSonucu(a);
        if (!a.sonuc && !a.fisNo) b.kayitsizTeslim = true;
        bm.forEach(({ beden }) => {
          const hurda = _ihtiyacListeBeden(so.hurda, beden);
          ek(b.hurda, beden, hurda);
          ek(b.saglam, beden, (so.saglam || {})[beden] || 0);   // sonraki adıma AKAN (075 oncekiAdimdanMevcutBedenler: tamir işi dahil)
          if (a.tamirMi) ek(b.tamirIs, beden, (a.bedenMiktarlari || {})[beden] || 0);
          else ek(b.islenen, beden, ((so.saglam || {})[beden] || 0) + hurda + _ihtiyacListeBeden(so.tamir, beden));
        });
      } else {
        bm.forEach(({ beden }) => ek(a.tamirMi ? b.tamirIs : b.acik, beden, (a.bedenMiktarlari || {})[beden] || 0));
      }
    });
    return b;
  });
  // Tamire ayrılıp hedef prosese dönen çift (tamir işi açılınca o işin seçili hammaddesiyle yapılır).
  // geriTamir (6 Aralık, inceleme 403-1/2): bu adımda ayrılıp DAHA ÖNCEKİ bir adıma dönen çift. Hammadde ihtiyacında (yukarıdaki
  // `islenen`) değişiklik yok; Proses Planlama kuyruğu bu çifti 075 `adimBedenDurumu` ("geri dönen tamir dağıtılmış sayılmaz") gibi
  // bu adımda yeniden VERİLECEK iş sayar — İşi Ver ile Planlama aynı sayıyı göstersin.
  // TAMİR İŞİNİN TAMİRİ (6 Aralık, kapanış 5 incelemesi 403-C): tamir işi de teslimde yeniden tamire ayırabilir (079 aynı kuralla
  // hedef prosese tamir ataması açar). Eskiden tamir işlerinin sonucu burada atlanıyordu: Saya'daki tamir işinin Kesim'e yolladığı
  // çift Saya'ya geri dönünce Planlama'da 0, İşi Ver'de 1 görünüyordu. Artık normal işle aynı sayılır (hedefteki tamir işi
  // açılınca `tamirIs` ile düşer; hammadde ihtiyacındaki `islenen` değişmez — tamir işleri orada zaten ayrı).
  const tamirDonen = akis.map(() => ({}));
  akis.forEach((adim, i) => (adim.atamalar || []).forEach((a) => {
    if (!a.tamamlandiMi) return;
    (atamaSonucu(a).tamir || []).forEach((t) => {
      const j = t && t.hedefProses != null ? adimSirasi[t.hedefProses] : undefined;
      if (j === undefined) return;
      tamirDonen[j][t.beden] = (tamirDonen[j][t.beden] || 0) + (Number(t.miktar) || 0);
      if (j < i) adimBilgi[i].geriTamir[t.beden] = (adimBilgi[i].geriTamir[t.beden] || 0) + (Number(t.miktar) || 0);
    });
  }));
  const oncekiHurda = (i, beden) => adimBilgi.slice(0, i).reduce((t, b) => t + (b.hurda[beden] || 0), 0);
  const adimlar = akis.map((adim, i) => {
    const bil = adimBilgi[i];
    const bedenler = {};
    bm.forEach(({ beden, miktar }) => {
      const hedef = Math.max(0, (Number(miktar) || 0) - oncekiHurda(i, beden));
      const islenen = bil.islenen[beden] || 0, acik = bil.acik[beden] || 0;
      bedenler[beden] = { hedef, islenen, acik, hurda: bil.hurda[beden] || 0, saglam: bil.saglam[beden] || 0, geriTamir: bil.geriTamir[beden] || 0,
        tamirBekleyen: Math.max(0, (tamirDonen[i][beden] || 0) - (bil.tamirIs[beden] || 0)),
        kalan: Math.max(0, hedef - islenen - acik) };
    });
    return { i, proses: adim.proses, adim, bedenler, kayitsizTeslim: bil.kayitsizTeslim };
  });
  return { bm, akis, adimSirasi, adimlar };
}

function uretimKalanIhtiyaci(emir, stok) {
  const nedenler = [];
  const sonuc = new Map();
  const urun = (stok || []).find((p) => p.id === emir.urunId);
  if (!urun) return { satirlar: [], kesin: false, nedenler: ["mamul kartı bulunamadı — ihtiyaç hesaplanamadı"], tamamlandiMi: false };
  if (satinAlinanMi(urun)) return { satirlar: [], kesin: true, nedenler: [], tamamlandiMi: true };
  const recete = Array.isArray(urun.recete) ? urun.recete : [];
  const bm = _bedenMiktarTopla(emir.bedenMiktarlari);
  const akis = emir.prosesIlerleme || [];
  const adimSirasi = {};
  akis.forEach((p, i) => { if (!(p.proses in adimSirasi)) adimSirasi[p.proses] = i; });
  const tamamlandiMi = akis.length > 0 && akis.every((p) => p.tamamlandiMi);
  if (!recete.length) nedenler.push("mamulün reçetesi yok — hammadde ihtiyacı 0 gösterildi");
  if (!bm.length && !tamamlandiMi) nedenler.push("üretim emrinde beden dağılımı yok — hammadde ihtiyacı 0 gösterildi");

  const { adimlar: adimDurum } = uretimAdimDurumlari(emir);

  recete.forEach((r) => {
    if (!receteSatiriMamulRenginde(r, urun.id, emir.renk, emir.renkId)) return;
    if (r.kullanilmaz) return;                               // "bu renkte kullanılmaz" — tüketim yok (bilinçli)
    if (ambalajKutusuzSatirMi(r, emir, stok)) return;        // emirde bilinçli kutusuz
    const hm = (stok || []).find((p) => p.id === r.hammaddeUrunId);
    const uygunBedenler = bm.filter(({ beden }) => _ihtiyacSatirBedeneUyar(r, urun.id, beden, emir.olcuIdleri));
    if (!uygunBedenler.length) return;
    const etkinRenk = ambalajRengiUygula(r, emir, stok);
    const anahtar = ihtiyacAnahtari(r.hammaddeUrunId, etkinRenk, r.beden);
    if (!sonuc.has(anahtar)) {
      sonuc.set(anahtar, { anahtar, hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd || (hm && hm.ad) || "", renk: etkinRenk, beden: r.beden,
        birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), planlanan: 0, yapilan: 0, yeniIs: 0, acikIs: 0, elleAcik: 0, tamirAcik: 0,
        ihtiyac: 0, fireAdet: 0, tamirBekleyenAdet: 0, kesin: true, notlar: [] });
    }
    const g = sonuc.get(anahtar);
    const not = (m) => { if (!g.notlar.includes(m)) g.notlar.push(m); g.kesin = false; };
    if (!hm) not(`hammadde kartı bulunamadı (${r.hammaddeAd || r.hammaddeUrunId}) — reçetedeki miktar ve birimle gösterildi`);
    // Değişken ambalaj (kutu) seçimi yoksa teslim KR099 ile durur; ihtiyaç reçetedeki varsayılan renkte gösterilir, kesin değil.
    if (hm && ambalajDegiskenSatirMi(r, hm) && !(emir.ambalaj && (emir.ambalaj.renk || emir.ambalaj.kutusuz))) not("kutu seçilmemiş — reçetedeki varsayılan renkle gösterildi");
    const tumBeden = r.mamulBeden === "Tüm Bedenler";
    const satirAdedi = (harita) => uygunBedenler.reduce((t, { beden }) => t + (Number((harita || {})[beden]) || 0), 0);
    const tuket = (adet) => (adet > 0 ? receteTuketimi(r.miktar, adet) : 0);
    // Planlanan: emrin tamamı (bilgi; ihtiyaç değil).
    g.planlanan = stokYuvarla(g.planlanan + tuket(uygunBedenler.reduce((t, b) => t + (Number(b.miktar) || 0), 0)));
    const i = adimSirasi[r.proses];
    // AKIŞI HENÜZ KURULMAMIŞ EMİR ("Planlandı", hiç adım yok): hiçbir iş verilmemiş, hiçbir teslim yazılamaz (teslim akış adımına yazılır)
    // → reçetenin tamamı yapılacak iş; bu bir bağ eksikliği değil, kesin.
    if (r.proses && akis.length === 0) {
      if (!tamamlandiMi) g.yeniIs = stokYuvarla(g.yeniIs + tuket(uygunBedenler.reduce((t, b) => t + (Number(b.miktar) || 0), 0)));
      return;
    }
    if (!r.proses || i === undefined) {
      // Prosessiz / akışta olmayan satır teslimde HİÇ tüketilmez (079 `tuketimSatiriMi`): ihtiyaç bilinemez — tamamı gösterilir, kesin değil.
      not(r.proses ? `"${r.proses}" prosesi bu üretimin akışında yok — tamamı yapılacak iş sayıldı` : "reçete satırının prosesi yok (teslimde tüketilmez) — tamamı yapılacak iş sayıldı");
      if (!tamamlandiMi) { g.yeniIs = stokYuvarla(g.yeniIs + tuket(uygunBedenler.reduce((t, b) => t + (Number(b.miktar) || 0), 0))); }
      return;
    }
    const adim = akis[i], bil = adimDurum[i];
    if (adim.araProsesMi) {
      // Ara proses atomik: tamamlandıysa iş bitti, değilse tamamı yapılacak.
      const hedefToplam = uygunBedenler.reduce((t, b) => t + bil.bedenler[b.beden].hedef, 0);
      if (!adim.tamamlandiMi) g.yeniIs = stokYuvarla(g.yeniIs + tuket(hedefToplam));
      else g.yapilan = stokYuvarla(g.yapilan + tuket(hedefToplam));
      return;
    }
    if (bil.kayitsizTeslim) not(`${adim.proses}: teslim alınmış işin sonuç / fiş kaydı yok — verilen miktar teslim sayıldı`);
    // Beden beden: hedef, işlenen, açık iş, yeni iş. "Tüm Bedenler" satırında adetler toplanır, tüketim TEK çarpımla (ortak kural).
    let yeni = 0, islenen = 0, acik = 0, fire = 0, tamirBekleyen = 0;
    uygunBedenler.forEach(({ beden }) => {
      const d = bil.bedenler[beden];   // ortak beden durumu (uretimAdimDurumlari) — Proses Planlama kuyruğu da bunu okur
      islenen += Math.min(d.islenen, d.hedef);
      acik += d.acik;
      fire += d.hurda;
      tamirBekleyen += d.tamirBekleyen;
      yeni += d.kalan;
    });
    // Adım "tamamlandı" işaretli ama teslim kaydı yeni işi kapatmıyorsa: bayrağa güvenilir (ihtiyaç 0) ama kesin değil.
    if (adim.tamamlandiMi && yeni > 0) { not(`${adim.proses}: adım tamamlandı işaretli ama ${yeni} çiftin teslim kaydı yok — işarete güvenildi, bu iş için ihtiyaç 0`); yeni = 0; }
    g.yeniIs = stokYuvarla(g.yeniIs + tuket(yeni));
    g.yapilan = stokYuvarla(g.yapilan + tuket(islenen));
    g.fireAdet += fire;
    g.tamirBekleyenAdet += tamirBekleyen;
    if (tamirBekleyen > 0) not(`${adim.proses}: ${tamirBekleyen} çift tamirde bekliyor, tamir işi açılmamış — tamir hammaddesi ihtiyaca eklenmedi (iş açılınca seçilir)`);
    // AÇIK İŞLER (verilmiş, teslim alınmamış): her iş kendi kuralıyla — 079 teslim akışının aynısı.
    (adim.atamalar || []).forEach((a) => {
      if (a.tamamlandiMi) return;
      if (a.hammaddeDusuldu && !Array.isArray(a.dusulenHammaddeler)) return;   // eski kalan iş: teslimde hiç düşülmez
      const isAdedi = tumBeden ? Object.values(a.bedenMiktarlari || {}).reduce((t, m) => t + (Number(m) || 0), 0) : satirAdedi(a.bedenMiktarlari);
      if (!(isAdedi > 0)) return;
      if (a.tamirMi) {
        if ((a.tamirHammaddeler || []).includes(r.hammaddeUrunId)) g.tamirAcik = stokYuvarla(g.tamirAcik + tuket(isAdedi));
        return;
      }
      const vAnahtar = `${r.hammaddeUrunId}|${etkinRenk}|${r.beden}`;
      if ((a.dusulenHammaddeler || []).includes(vAnahtar)) return;   // elle verilen toplamı önceki kısmi teslimde düşüldü
      const v = (a.verilenHammaddeler || {})[vAnahtar];
      if (v && v.verilen != null) {
        // Elle verilen toplam bir kez (anahtar başına, iş başına) — reçete adediyle çarpılmaz.
        g._elle = g._elle || new Set();
        const k = `${a.id}|${vAnahtar}`;
        if (!g._elle.has(k)) { g._elle.add(k); g.elleAcik = stokYuvarla(g.elleAcik + stokOndalik(Number(v.verilen) || 0)); }
        return;
      }
      g.acikIs = stokYuvarla(g.acikIs + tuket(isAdedi));
    });
  });
  const satirlar = [...sonuc.values()].map((g) => {
    const { _elle, ...s } = g;
    return { ...s, ihtiyac: stokYuvarla(s.yeniIs + s.acikIs + s.elleAcik + s.tamirAcik) };
  });
  const kesin = nedenler.length === 0 && satirlar.every((s) => s.kesin);
  return { satirlar, kesin, nedenler, tamamlandiMi };
}

// GERÇEKLEŞEN (bilgi; ihtiyaçtan çıkarılmaz): emrin hareketlerinden — reçete bağlı tüketim ve bağsız iade / ek ayrı.
function uretimGerceklesen(emir, stok) {
  const sonuc = new Map();
  (stok || []).forEach((p) => (p.hareketler || []).forEach((h) => {
    if (!h || h.uretimId !== emir.id || p.id === emir.urunId) return;
    const a = ihtiyacAnahtari(p.id, h.renk, h.beden);
    if (!sonuc.has(a)) sonuc.set(a, { tuketilen: 0, iadeEk: 0 });
    const g = sonuc.get(a), m = Number(h.miktar) || 0;
    if (h.receteSatirId && m < 0) g.tuketilen = stokYuvarla(g.tuketilen - m);
    else g.iadeEk = stokYuvarla(g.iadeEk + m);
  }));
  return sonuc;
}

// Emrin ürettiği (stoğa giren) mamul, beden başına: son gerçek adımın teslim alınmış sağlamı.
function _uretimStogaGiren(emir) {
  const akis = (emir.prosesIlerleme || []).filter((p) => !p.araProsesMi);
  const son = akis[akis.length - 1];
  const sonuc = {};
  if (!son) return sonuc;
  (son.atamalar || []).filter((a) => a.tamamlandiMi).forEach((a) => {
    Object.entries(atamaSonucu(a).saglam || {}).forEach(([b, m]) => { sonuc[b] = (sonuc[b] || 0) + (Number(m) || 0); });
  });
  return sonuc;
}

// ---------------------------------------------------------------------------------------------
// BÜTÜN SİPARİŞLER + EMİRLER → TALEPLER + TEK ARZ DAĞITIMI. Saf. Ekranlar bunu bir kez hesaplar, kendi kapsamını okur.
// Dönüş: { talepler, anahtarlar: Map(anahtar → { stok, stokEksi, kullanilabilir, satirlar: [dağıtım], serbestKalan }),
//          siparis(id) → { satirlar, kesin, nedenler, kapsam }, toplam(süzgeç) → anahtar başına toplamlar }
// ---------------------------------------------------------------------------------------------
// Kalem kimliği (kalem payı anahtarı): eski kayıtlarda `id` olmayabilir — sıra numarası yedek kimliktir.
function _kalemKimligi(k, i) { return k && k.id != null ? String(k.id) : `#${i}`; }

// KESİN DEĞİL NEDENİ → "eksik bağ · varsayım". Her neden metni "<eksik bağ> — <hesapta kullanılan varsayım>" biçimindedir
// (kullanıcı, 4 Aralık: "eksik bağlantıyı ve hesapta kullanılan varsayımı göster"). Ekranlar bu iki parçayı ayrı yazar; varsayımsız
// eski bir metin gelirse varsayım "belirtilmemiş" görünür — sessizce boş bırakılmaz.
function ihtiyacNedenAyir(n) {
  const m = String(n || "");
  const i = m.lastIndexOf(" — ");
  return i < 0 ? { bag: m, varsayim: "belirtilmemiş" } : { bag: m.slice(0, i), varsayim: m.slice(i + 3) };
}
function ihtiyacNedenMetni(n) { const { bag, varsayim } = ihtiyacNedenAyir(n); return `eksik bağ: ${bag} · varsayım: ${varsayim}`; }

// KOLİNİN STOKTAKİ DURUMU — Planlama (056) ve Mamul Deposu (233) AYNI kuralı buradan okur (kullanıcı, 4 Aralık: "Siparişi iptal edilmiş
// kolinin serbest sayılması mevcut kuralla aynı olsa da fiziksel sevk, koli durumu ve başka sipariş bağlantısı kontrollerini koru; yalnız
// sipariş iptaline bakarak stoğu serbestleştirme"). Dönüş { durum, siparis, neden }:
//   "sevk"       → koli Hazır değil (sevk fişiyle ya da elle kapatılmış): mal stoktan zaten düşmüş; serbestten düşülmez, kimseye ayrılmaz.
//   "siparisin"  → çözülen AKTİF satış siparişinin kolisi (237 `koliSiparisiniCoz`: doğrudan / üretim / cari + içerik; ya da kolinin
//                  üretim emri aktif bir satışa rezervasyonla bağlı): o siparişe GERÇEK ayırma; serbest değil.
//   "serbest"    → YALNIZ hepsi birlikte doğruysa: Hazır, sevk izi yok (sevkFisNo / sevkZamani), aktif siparişe çözülmüyor, kolide başka
//                  sipariş kimliği yok, iptal işareti var VE işaretli sipariş gerçekten iptal (ya da silinmiş). Mal fiziken depoda, kimseye
//                  söz verilmemiş (088 v1.512.0 kuralı).
//   "belirsiz"   → hiçbiri kesinleşmiyor (iptal işareti yok, işaretli sipariş iptal değil, Hazır koli üstünde sevk izi …): TEMKİNLİ —
//                  YALNIZ KULLANILABİLİR (serbest) STOK HESABINDAN DIŞLANIR (başkasına vaat edilmez), hiçbir siparişe ayrılmaz, neden
//                  yazılır. FİZİKSEL STOK MİKTARI VE HAREKETLER DEĞİŞMEZ: bu işlev ve çağıranları yalnız okur, hiçbir şey yazmaz
//                  (kullanıcı, 5 Aralık: "yalnız kullanılabilir stok hesabından dışlanmalı; fiziksel stok miktarı veya hareketleri
//                  değiştirilmemeli. Toplam, ayrılmış, serbest ve belirsiz miktarlar ayrı gösterilsin").
function koliStokDurumu(ko, siparisler, uretim) {
  if (!ko) return { durum: "belirsiz", siparis: null, neden: "koli kaydı yok" };
  if ((ko.durum || "Hazır") !== "Hazır") return { durum: "sevk", siparis: null, neden: `koli durumu "${ko.durum}"` };
  const satis = (x) => x && x.tip === "Satış" && x.durum !== "İptal";
  let sp = null;
  try { sp = (koliSiparisiniCoz(ko, siparisler, uretim) || {}).siparis || null; } catch (e) { sp = null; }
  if (!sp && ko.uretimId) {
    const ur = (uretim || []).find((u) => u.id === ko.uretimId);
    const bagli = ur && ur.rezervasyonSiparisId ? (siparisler || []).find((x) => x.id === ur.rezervasyonSiparisId) : null;
    if (satis(bagli)) sp = bagli;
  }
  if (satis(sp)) return { durum: "siparisin", siparis: sp, neden: "" };   // aktif siparişin kolisi — bugünkü 233 davranışı (değişmedi)
  if (ko.sevkFisNo || ko.sevkZamani) return { durum: "belirsiz", siparis: null, neden: `koli Hazır görünüyor ama sevk izi var (${ko.sevkFisNo || ko.sevkZamani})` };
  if (!ko.iptalSiparisNo) return { durum: "belirsiz", siparis: null, neden: ko.siparisId ? "kolinin siparişi aktif değil ve iptal işareti yok" : "koli hiçbir siparişe bağlı değil" };
  if (ko.siparisId) return { durum: "belirsiz", siparis: null, neden: `iptal işaretli kolide hâlâ sipariş kimliği var (${ko.siparisId})` };
  const iptalEdilen = (siparisler || []).find((x) => x.tip === "Satış" && String(x.siparisNo) === String(ko.iptalSiparisNo));
  if (iptalEdilen && iptalEdilen.durum !== "İptal") return { durum: "belirsiz", siparis: null, neden: `işaretli sipariş ${ko.iptalSiparisNo} iptal değil (${iptalEdilen.durum || "durum yok"})` };
  return { durum: "serbest", siparis: null, neden: `sipariş ${ko.iptalSiparisNo} iptal — koli depoda, kimseye bağlı değil` };
}

function ortakIhtiyacHesapla(siparisler, stok, uretim, stokRez, koliler) {
  const tumSiparisler = siparisler || [];
  const satislar = tumSiparisler.filter((s) => s && s.tip === "Satış" && s.durum !== "İptal");
  const emirler = (uretim || []).filter(Boolean);
  const emirNo = new Map(emirler.map((u) => [String(u.siparisNo), u]));
  const emirCache = new Map();
  const emirIhtiyac = (u) => { if (!emirCache.has(u.id)) emirCache.set(u.id, uretimKalanIhtiyaci(u, stok)); return emirCache.get(u.id); };
  const talepler = [];   // { id, tur: "siparis"|"emir", siparisId, siparisNo, tarih, satirlar: Map(anahtar → satır), kesin, nedenler, sadeceUretimPlanli }
  const kullanilanEmir = new Set();

  // MAMUL ARZI — planlanmamış kalemler serbest ürün stoğundan karşılanır. Ürün stoğundan, üretimi bitip henüz sevk edilmemiş
  // (planlı kalemlere ait) çiftler önce düşülür: onlar o siparişin malıdır. Eksi ürün stoğu 0 sayılır.
  const mamulSerbest = new Map();
  // STOK DÖKÜMÜ (yalnız hesap, 5 Aralık): fiziksel toplam = siparişe ayrılmış (aktif siparişin hazır kolisi + planlı kalemin üretilip
  // stoğa girmiş malı) + belirsiz koli + kullanılabilir (serbest). Fiziksel miktar (`variants.miktar`) ve hareketler OKUNUR, değişmez.
  const mamulDokum = new Map();   // anahtar → { toplam, ayrilmis, belirsiz }
  const dokumAl = (a) => { if (!mamulDokum.has(a)) mamulDokum.set(a, { toplam: 0, ayrilmis: 0, belirsiz: 0 }); return mamulDokum.get(a); };
  (stok || []).forEach((p) => {
    if (p.kategori !== "Mamul") return;
    (p.variants || []).forEach((v) => {
      const a = `${p.id}|${stokAnahtarNrm(v.renk)}|${stokAnahtarNrm(v.beden)}`;
      mamulSerbest.set(a, Math.max(0, Number(v.miktar) || 0));
      dokumAl(a).toplam = stokYuvarla(dokumAl(a).toplam + Math.max(0, Number(v.miktar) || 0));
    });
  });
  // HAZIR KOLİDEKİ MAL SERBEST DEĞİL (233 Mamul Deposu ile aynı kural): fiziken depoda ama bir siparişe söz verilmiş.
  // GERÇEK AYIRMA = SİPARİŞİN KENDİ HAZIR KOLİSİ (mevcut ayırma işlemi; 233 `koliyleAyrilan` ile aynı çözüm, 237 `koliSiparisiniCoz`).
  // Yalnız o, kalemi "koliye ayrıldı" yapar. Serbest stoktan yapılan pay ise HESAPTIR (aşağıda "serbest stoktan karşılanabilir"):
  // hiçbir şey ayırmaz, stok bir başka işe gidebilir — gerçek ayırma yine koli / rezervasyon işlemiyle yapılır.
  // Kolinin durumu `koliStokDurumu`ndan (233 ile ortak): iptal siparişin kolisi yalnız bütün denetimler geçerse serbest; belirsiz koli
  // yalnız KULLANILABİLİR hesaptan dışlanır, kimseye ayrılmaz (temkinli yön) — fiziksel stok ve hareketler değişmez.
  const koliAyrilan = new Map();   // `${siparisId}|${urunId}|${renk}|${beden}` → hazır kolideki adet
  (koliler || []).forEach((ko) => {
    const kd = koliStokDurumu(ko, tumSiparisler, emirler);
    if (kd.durum === "sevk" || kd.durum === "serbest") return;   // sevk: stoktan düşmüş · serbest: yalnız bütün denetimler geçtiyse
    const sp = kd.siparis;
    (ko.kalemler || []).forEach((k) => {
      const a = `${k.urunId}|${stokAnahtarNrm(k.renk)}|${stokAnahtarNrm(k.beden)}`;
      const adet = Number(k.adet) || 0;
      if (mamulSerbest.has(a)) mamulSerbest.set(a, Math.max(0, mamulSerbest.get(a) - adet));   // kullanılabilir hesaptan dışla (yazma yok)
      if (sp && sp.tip === "Satış") { koliAyrilan.set(`${sp.id}|${a}`, (koliAyrilan.get(`${sp.id}|${a}`) || 0) + adet); dokumAl(a).ayrilmis = stokYuvarla(dokumAl(a).ayrilmis + adet); }
      else dokumAl(a).belirsiz = stokYuvarla(dokumAl(a).belirsiz + adet);
    });
  });
  // Planlı kalemin üretilip stoğa girmiş malı da o siparişindir — ANCAK aynı siparişin hazır kolisine konmuş kısmı yukarıda zaten
  // düşüldü (koli `karsilanan` yazmaz, yalnız sevk yazar). Önce o koli adedi bu kalemin payından mahsup edilir; yoksa aynı çift
  // serbestten İKİ KEZ düşüyordu (6 Aralık, bağımsız inceleme 401-B3: koliyle B'ye gereksiz üretim + hammadde).
  // KOLİ HARİTASININ KENDİSİ azaltılır (6 Aralık, kapanış 5 — inceleme 401-A): önce kopya üzerinde mahsup ediliyordu; planlı kalemin
  // kolisi kopyadan düşüyor, aynı siparişin aynı ürün/renk/bedendeki PLANLANMAMIŞ kalemi aşağıda aynı koliyi yeniden alıyordu (4 çiftlik
  // koli iki kalemi birden karşılıyor, ihtiyaç eksik çıkıyordu).
  const koliMahsup = koliAyrilan;
  // EMRİN STOĞA GİREN MALI TÜKENEN SAYAÇLA (kapanış 5 — inceleme 401-E, eskiden beri): aynı emre bağlı iki siparişin kalemi aynı
  // girişi ayrı ayrı sayıyordu (giren 4, A ve B'ye 4'er → ayrılmış 8 > toplam 6). Emir/beden başına kalan giriş tükenir.
  const girenKalan = new Map();   // `${emirId}|${beden}` → henüz bir kaleme sayılmamış stoğa giren adet
  satislar.forEach((s) => (s.kalemler || []).forEach((k) => {
    if (!(k.planlama && k.planlama.tip === "Üretim")) return;
    const u = emirNo.get(String(k.planlama.referansNo));
    if (!u) return;
    const kalan = Math.max(0, (k.miktar || 0) - (k.karsilanan || 0));
    const gk = `${u.id}|${k.beden}`;
    if (!girenKalan.has(gk)) girenKalan.set(gk, (_uretimStogaGiren(u) || {})[k.beden] || 0);
    const giren = Math.min(kalan, girenKalan.get(gk));
    girenKalan.set(gk, stokYuvarla(girenKalan.get(gk) - giren));
    const a = `${k.urunId}|${stokAnahtarNrm(k.renk)}|${stokAnahtarNrm(k.beden)}`;
    const ka = `${s.id}|${a}`;
    const koliden = Math.min(koliMahsup.get(ka) || 0, Math.min(kalan, giren));
    if (koliden > 0) koliMahsup.set(ka, stokYuvarla(koliMahsup.get(ka) - koliden));
    const ek = Math.max(0, Math.min(kalan, giren) - koliden);
    if (mamulSerbest.has(a)) mamulSerbest.set(a, Math.max(0, mamulSerbest.get(a) - ek));
    dokumAl(a).ayrilmis = stokYuvarla(dokumAl(a).ayrilmis + ek);
  }));
  // Dökümün kullanılabilir kısmı paylaştırmadan ÖNCE sabitlenir: ekranda "serbest" = siparişlere dağıtılabilir toplam.
  const stokDokumu = (a) => { const d = mamulDokum.get(a) || { toplam: 0, ayrilmis: 0, belirsiz: 0 };
    return { toplam: d.toplam, ayrilmis: d.ayrilmis, belirsiz: d.belirsiz, serbest: stokYuvarla(Math.max(0, d.toplam - d.ayrilmis - d.belirsiz)) }; };

  [...satislar].sort((a, b) => String(a.tarih || "").localeCompare(String(b.tarih || "")) || String(a.siparisNo || "").localeCompare(String(b.siparisNo || ""))).forEach((s) => {
    const t = { id: `s:${s.id}`, tur: "siparis", siparisId: s.id, siparisNo: s.siparisNo, tarih: s.tarih || "", satirlar: new Map(), uretimPlanli: new Map(),
      kesin: true, nedenler: [], kalemDurumu: [] };
    const ekle = (row, uretimPlanliMi) => {
      [t.satirlar, ...(uretimPlanliMi ? [t.uretimPlanli] : [])].forEach((hedef) => {
        const g = hedef.get(row.anahtar);
        if (!g) { hedef.set(row.anahtar, { ...row, notlar: [...(row.notlar || [])], kalemPay: { ...(row.kalemPay || {}) } }); return; }
        // KALEM PAYI: MRP kaynak listesi ve alış rezervasyon dağıtımı için ihtiyacın hangi sipariş kaleminden geldiği.
        Object.entries(row.kalemPay || {}).forEach(([kid, v]) => { g.kalemPay[kid] = stokYuvarla((g.kalemPay[kid] || 0) + v); });
        ["planlanan", "yapilan", "yeniIs", "acikIs", "elleAcik", "tamirAcik", "ihtiyac"].forEach((f) => { g[f] = stokYuvarla((g[f] || 0) + (row[f] || 0)); });
        g.fireAdet = (g.fireAdet || 0) + (row.fireAdet || 0); g.tamirBekleyenAdet = (g.tamirBekleyenAdet || 0) + (row.tamirBekleyenAdet || 0);
        g.kesin = g.kesin && row.kesin; (row.notlar || []).forEach((n) => { if (!g.notlar.includes(n)) g.notlar.push(n); });
      });
    };
    const neden = (m) => { if (!t.nedenler.includes(m)) t.nedenler.push(m); t.kesin = false; };
    const siparisEmirleri = new Set();
    const emirKalemleri = new Map();   // emir id → [{ kalemId, kalan }] — emir satırının ihtiyacı kalemlere kalan adet oranında bölünür (yalnız gösterim/dağıtım)
    (s.kalemler || []).forEach((k, ki) => {
      const kid = _kalemKimligi(k, ki);
      const kalan = Math.max(0, (k.miktar || 0) - (k.karsilanan || 0));
      if (kalan <= 0) { t.kalemDurumu.push({ kalemId: k.id, durum: "sevk edildi" }); return; }
      if (k.planlama && k.planlama.tip === "Satınalma") {
        const alis = tumSiparisler.find((x) => x.tip === "Alış" && x.siparisNo === k.planlama.referansNo && x.durum !== "İptal");
        if (!alis) neden(`${k.urunAd || "kalem"} ${k.beden || ""}: satın almaya planlı ama alış siparişi ${k.planlama.referansNo || "?"} bulunamadı — kalem alışla karşılanıyor sayıldı, hammadde ihtiyacı 0`);
        t.kalemDurumu.push({ kalemId: k.id, durum: "alışla karşılanıyor" });
        return;
      }
      if (k.planlama && k.planlama.tip === "Üretim") {
        const u = emirNo.get(String(k.planlama.referansNo));
        if (u) { siparisEmirleri.add(u.id); emirKalemleri.set(u.id, [...(emirKalemleri.get(u.id) || []), { kalemId: kid, kalan }]); t.kalemDurumu.push({ kalemId: k.id, durum: "üretimde", uretimNo: u.siparisNo }); return; }
        // Bağlı emir yok: sessizce sıfır VERİLMEZ — planlanmamış gibi tam ihtiyaç, kesin değil.
        neden(`${k.urunAd || "kalem"} ${k.beden || ""}: bağlı üretim emri ${k.planlama.referansNo || "?"} bulunamadı — ihtiyaç planlanmamış gibi hesaplandı`);
      }
      // Kalemde plan yazılmamış ama emir bu siparişe REZERVASYONLA bağlı (emir.rezervasyonSiparisId, aynı ürün / renk, bu beden emirde):
      // kalem o emirle üretiliyor — ürün stoğundan ya da reçeteden İKİNCİ kez sayılmaz.
      if (!(k.planlama && k.planlama.tip === "Üretim")) {
        const ru = emirler.find((u) => u.rezervasyonSiparisId === s.id && u.urunId === k.urunId && stokAnahtarNrm(u.renk) === stokAnahtarNrm(k.renk)
          && (u.bedenMiktarlari || []).some((b) => stokAnahtarNrm(b.beden) === stokAnahtarNrm(k.beden)));
        if (ru) { siparisEmirleri.add(ru.id); emirKalemleri.set(ru.id, [...(emirKalemleri.get(ru.id) || []), { kalemId: kid, kalan }]); t.kalemDurumu.push({ kalemId: k.id, durum: "üretimde", uretimNo: ru.siparisNo }); return; }
      }
      // PLANLANMAMIŞ kalem: serbest ürün stoğundan karşılanmayan adet × reçete.
      const urun = (stok || []).find((p) => p.id === k.urunId);
      if (urun && satinAlinanMi(urun)) { t.kalemDurumu.push({ kalemId: k.id, durum: "satın alınan ürün" }); return; }
      const ma = `${k.urunId}|${stokAnahtarNrm(k.renk)}|${stokAnahtarNrm(k.beden)}`;
      // 1) Siparişin kendi hazır kolisi (gerçek ayırma). 2) Serbest ürün stoğu — tarih sırasıyla, her çift YALNIZ BİR siparişe
      // paylaştırılır (mamulSerbest azalır). Bu ikincisi hesaplanan karşılamadır, ayırma değildir.
      const kk = `${s.id}|${ma}`;
      const koliyeAyrilan = Math.min(kalan, koliAyrilan.get(kk) || 0);
      if (koliyeAyrilan > 0) koliAyrilan.set(kk, koliAyrilan.get(kk) - koliyeAyrilan);
      const serbesttenKarsilanabilir = Math.min(kalan - koliyeAyrilan, mamulSerbest.get(ma) || 0);
      if (serbesttenKarsilanabilir > 0) mamulSerbest.set(ma, mamulSerbest.get(ma) - serbesttenKarsilanabilir);
      const mamuldenKarsilanan = koliyeAyrilan + serbesttenKarsilanabilir;   // ikisinin toplamı hammadde ihtiyacı doğurmaz
      const uretilecek = kalan - mamuldenKarsilanan;
      t.kalemDurumu.push({ kalemId: k.id,
        durum: uretilecek > 0 ? "planlanmadı" : serbesttenKarsilanabilir > 0 ? "serbest stoktan karşılanabilir" : "koliye ayrıldı",
        koliyeAyrilan, serbesttenKarsilanabilir, mamuldenKarsilanan, uretilecek, stokDokumu: stokDokumu(ma) });
      if (uretilecek <= 0) return;
      if (!urun || !Array.isArray(urun.recete) || !urun.recete.length) { neden(`${k.urunAd || "kalem"}: reçetesi yok — hammadde ihtiyacı hesaplanamadı`); return; }
      const satirlar = urun.recete.filter((r) => receteSatiriMamulRenginde(r, k.urunId, k.renk, k.renkId) && _ihtiyacSatirBedeneUyar(r, k.urunId, k.beden, { [k.beden]: k.olcuId }));
      if (!satirlar.length) neden(`${k.urunAd || "kalem"} ${k.renk || ""} ${k.beden || ""}: bu renk / beden için reçete satırı yok — hammadde ihtiyacı 0 gösterildi`);
      satirlar.forEach((r) => {
        if (r.kullanilmaz || ambalajKutusuzSatirMi(r, s, stok, k)) return;
        const hm = (stok || []).find((p) => p.id === r.hammaddeUrunId);
        const etkinRenk = ambalajRengiUygula(r, s, stok, k);
        const m = receteTuketimi(r.miktar, uretilecek);
        const notlar = [];
        if (!hm) notlar.push(`hammadde kartı bulunamadı (${r.hammaddeAd || r.hammaddeUrunId}) — reçetedeki miktar ve birimle gösterildi`);
        if (!r.proses) notlar.push("reçete satırının prosesi yok (teslimde tüketilmez) — tamamı ihtiyaç sayıldı");
        ekle({ anahtar: ihtiyacAnahtari(r.hammaddeUrunId, etkinRenk, r.beden), hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd || (hm && hm.ad) || "",
          renk: etkinRenk, beden: r.beden, birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), planlanan: m, yapilan: 0, yeniIs: m, acikIs: 0, elleAcik: 0,
          tamirAcik: 0, ihtiyac: m, fireAdet: 0, tamirBekleyenAdet: 0, kesin: notlar.length === 0, notlar, kalemPay: { [kid]: m } }, false);
      });
    });
    siparisEmirleri.forEach((uid) => {
      if (kullanilanEmir.has(uid)) return;   // bir emir birden çok siparişe bağlıysa ilk (eski) siparişe yazılır
      kullanilanEmir.add(uid);
      const u = emirler.find((x) => x.id === uid);
      const e = emirIhtiyac(u);
      e.nedenler.forEach((n) => neden(`üretim ${u.siparisNo}: ${n}`));
      const kl = emirKalemleri.get(uid) || [];
      const klToplam = kl.reduce((x, y) => x + y.kalan, 0) || 1;
      e.satirlar.forEach((row) => {
        const kalemPay = {};
        kl.forEach((y) => { kalemPay[y.kalemId] = stokYuvarla(row.ihtiyac * y.kalan / klToplam); });
        ekle({ ...row, kalemPay }, true);
      });
      // Satır kesinliği satırda kalır (bir hammaddenin kartı yok diye öteki hammaddeler "kesin değil" olmaz); emir düzeyindeki nedenler
      // yukarıda `neden` ile talebe yazıldı.
    });
    talepler.push(t);
  });
  // Siparişe bağlı olmayan açık emirler (stoğa üretim, bağlı sipariş iptal / silinmiş): MRP'de ayrı kapsam.
  emirler.forEach((u) => {
    if (kullanilanEmir.has(u.id)) return;
    const e = emirIhtiyac(u);
    if (e.tamamlandiMi || !e.satirlar.some((r) => r.ihtiyac > 0)) return;
    const bagli = u.rezervasyonSiparisId ? tumSiparisler.find((x) => x.id === u.rezervasyonSiparisId) : null;
    const t = { id: `u:${u.id}`, tur: "emir", siparisId: null, siparisNo: null, uretimNo: u.siparisNo, tarih: u.tarih || u.olusturuldu || "", satirlar: new Map(),
      uretimPlanli: new Map(), kesin: e.nedenler.length === 0, kalemDurumu: [], nedenler: [...e.nedenler],
      // KAPSAM NOTU (belirsizlik değil): emrin kalan işi kesin hesaplanır; yalnız sahibi bir satış siparişi değil.
      kapsamNotu: bagli && bagli.durum === "İptal" ? `bağlı sipariş ${bagli.siparisNo} iptal — emir açık` : "siparişe bağlı değil (stoğa üretim ya da sipariş silinmiş)" };
    e.satirlar.forEach((row) => { t.satirlar.set(row.anahtar, { ...row }); t.uretimPlanli.set(row.anahtar, { ...row }); });
    talepler.push(t);
  });

  // ---- ARZ DAĞITIMI -------------------------------------------------------------------------
  const defterKalan = new Map();   // talepId|anahtar → { kalan, tarih }
  const defterSatir = new Map();   // anahtar → [{ tid, kalan, tarih }] (defter sırası; 020 ile satır satır aynı dağıtım için)
  const emirTalep = new Map();
  talepler.forEach((t) => { if (t.tur === "emir") emirTalep.set(String(t.uretimNo), t.id); });
  const uretimSiparisi = new Map();
  talepler.forEach((t) => { if (t.tur === "siparis") (satislar.find((s) => s.id === t.siparisId).kalemler || []).forEach((k) => {
    if (k.planlama && k.planlama.tip === "Üretim") uretimSiparisi.set(String(k.planlama.referansNo), t.id);
  }); });
  // Defter satırının talebi: siparişi (aktif satış) ya da üretim numarası üzerinden siparişi / siparişsiz emri. Bulunamazsa (sipariş
  // iptal / sevk edildi, üretim silindi) talebi yoktur → kayıt ihtiyaçtan fazla ayrılmış sayılır (rezervasyon deposu böyle gösterir).
  const defterTalebi = (r) => (r && ((r.siparisId && (talepler.find((t) => t.siparisId === r.siparisId) || {}).id)
    || (r.uretimNo && (uretimSiparisi.get(String(r.uretimNo)) || emirTalep.get(String(r.uretimNo)))))) || null;
  // Silinmiş üretimin defter satırı talep değildir (020 `gecerliRezervasyonlar`).
  gecerliRezervasyonlar(stokRez || [], emirler).forEach((r) => {
    if (!r || rezervasyonKalan(r) <= 0) return;
    const tid = defterTalebi(r);
    if (!tid) return;
    const a = `${tid}#${ihtiyacAnahtari(r.urunId, r.renk, r.beden)}`;
    const g = defterKalan.get(a) || { kalan: 0, tarih: r.tarih || "" };
    g.kalan = stokYuvarla(g.kalan + rezervasyonKalan(r));
    if (String(r.tarih || "") < String(g.tarih)) g.tarih = r.tarih;
    defterKalan.set(a, g);
    const ak = ihtiyacAnahtari(r.urunId, r.renk, r.beden);
    if (!defterSatir.has(ak)) defterSatir.set(ak, []);
    defterSatir.get(ak).push({ tid, kalan: rezervasyonKalan(r), tarih: String(r.tarih) });
  });
  // Yoldaki: alış kaleminin gelmemiş kısmı rezervasyonlara sırayla (020 rezervasyonKarsilama ile aynı kural).
  const yolda = new Map();   // siparisId|anahtar → miktar
  tumSiparisler.forEach((s) => {
    if (s.tip !== "Alış" || s.durum === "İptal") return;
    (s.kalemler || []).forEach((k) => {
      let bekleyen = stokYuvarla(Math.max(0, (k.miktar || 0) - (k.karsilanan || 0)));
      (k.rezervasyonlar || []).forEach((r) => {
        if (bekleyen <= 0) return;
        const kalan = rezervasyonKalan(r);
        if (kalan <= 0) return;
        const m = Math.min(kalan, bekleyen);
        bekleyen = stokYuvarla(bekleyen - m);
        const a = `${r.siparisId}#${ihtiyacAnahtari(k.urunId, k.renk, k.beden)}`;
        yolda.set(a, stokYuvarla((yolda.get(a) || 0) + m));
      });
    });
  });
  const anahtarlar = new Map();
  const tumAnahtarlar = new Set();
  talepler.forEach((t) => t.satirlar.forEach((_, a) => tumAnahtarlar.add(a)));
  defterKalan.forEach((_, k) => tumAnahtarlar.add(k.split("#")[1]));
  const varyantStogu = (a) => {
    const [h, renk, beden] = a.split("|");
    const p = (stok || []).find((x) => x.id === h);
    const v = p ? (p.variants || []).find((x) => stokAnahtarNrm(x.renk) === renk && stokAnahtarNrm(x.beden) === beden) : null;
    return { stok: v ? (Number(v.miktar) || 0) : 0, varyantYok: !v };
  };
  tumAnahtarlar.forEach((a) => {
    const { stok: ham, varyantYok } = varyantStogu(a);
    let kalanStok = Math.max(0, ham);
    const satirlar = talepler.map((t) => {
      const row = t.satirlar.get(a);
      const dk = defterKalan.get(`${t.id}#${a}`);
      if (!row && !dk) return null;
      return { talepId: t.id, tur: t.tur, siparisId: t.siparisId, siparisNo: t.siparisNo, uretimNo: t.uretimNo || null, tarih: t.tarih,
        ihtiyac: row ? row.ihtiyac : 0, defter: dk ? dk.kalan : 0, defterTarih: dk ? dk.tarih : "" };
    }).filter(Boolean);
    // 1) defterdeki rezervasyon, ihtiyaçla sınırlı, defter SATIRI tarih sırasıyla — 020 `rezervasyonKarsilama` ile birebir (satır
    //    satır; her talep kalan ihtiyacıyla tavanlı). Eskiden talep başına toplanıp EN ESKİ tarihle sıralanıyordu: tarihler iç içe
    //    geçince (A 01.11, B 02.11, A 03.11) kart / MRP A 10 · B 0, depo A 5 · B 5 gösteriyordu (6 Aralık, inceleme 401-B2).
    const tavan = new Map();
    satirlar.forEach((d) => { d.ayrilan = 0; d.fazlaRezerve = stokYuvarla(Math.max(0, d.defter - d.ihtiyac)); tavan.set(d.talepId, d.ihtiyac); });
    const satirTalep = new Map(satirlar.map((d) => [d.talepId, d]));
    [...(defterSatir.get(a) || [])].sort((x, y) => x.tarih.localeCompare(y.tarih)).forEach((r) => {
      const d = satirTalep.get(r.tid);
      if (!d) return;
      const pay = stokYuvarla(Math.min(r.kalan, tavan.get(r.tid) || 0));
      tavan.set(r.tid, stokYuvarla((tavan.get(r.tid) || 0) - pay));
      const stoktan = stokYuvarla(Math.min(kalanStok, pay));
      kalanStok = stokYuvarla(kalanStok - stoktan);
      d.ayrilan = stokYuvarla(d.ayrilan + stoktan);
    });
    // 2) o siparişe yoldaki
    satirlar.forEach((d) => { d.yoldaki = stokYuvarla(Math.min(d.siparisId ? (yolda.get(`${d.siparisId}#${a}`) || 0) : 0, Math.max(0, d.ihtiyac - d.ayrilan))); });
    // 3) serbest stok, talep tarihi sırasıyla
    satirlar.forEach((d) => {
      d.serbesttenPay = stokYuvarla(Math.min(kalanStok, Math.max(0, d.ihtiyac - d.ayrilan - d.yoldaki)));
      kalanStok = stokYuvarla(kalanStok - d.serbesttenPay);
      d.eksik = stokYuvarla(Math.max(0, d.ihtiyac - d.ayrilan - d.serbesttenPay));   // stokla karşılanmayan (yoldaki öncesi)
      d.net = stokYuvarla(Math.max(0, d.ihtiyac - d.ayrilan - d.yoldaki - d.serbesttenPay));
    });
    anahtarlar.set(a, { anahtar: a, stok: ham, stokEksi: ham < 0, varyantYok, kullanilabilir: Math.max(0, ham), satirlar, serbestKalan: kalanStok });
  });

  const siparis = (siparisId) => {
    const t = talepler.find((x) => x.siparisId === siparisId);
    if (!t) return null;
    return {
      kapsam: IHTIYAC_KAPSAM.kart, kesin: t.kesin && [...t.satirlar.values()].every((r) => r.kesin), nedenler: t.nedenler, kalemDurumu: t.kalemDurumu,
      satirlar: [...t.satirlar.values()].map((r) => {
        const k = anahtarlar.get(r.anahtar);
        const d = (k && k.satirlar.find((x) => x.talepId === t.id)) || {};
        return { ...r, stok: k ? k.stok : 0, stokEksi: !!(k && k.stokEksi), varyantYok: !!(k && k.varyantYok), ayrilan: d.ayrilan || 0, yoldaki: d.yoldaki || 0,
          serbesttenPay: d.serbesttenPay || 0, eksik: d.eksik || 0, net: d.net || 0, fazlaRezerve: d.fazlaRezerve || 0 };
      }),
    };
  };
  // MRP toplamı: anahtar başına bütün taleplerin (ya da yalnız üretim planlı kısmın) ihtiyacı ve dağıtım toplamları.
  const toplam = (sadeceUretimPlanli) => {
    const sonuc = new Map();
    talepler.forEach((t) => {
      const kaynak = sadeceUretimPlanli ? t.uretimPlanli : t.satirlar;
      kaynak.forEach((row, a) => {
        const k = anahtarlar.get(a);
        const d = (k && k.satirlar.find((x) => x.talepId === t.id)) || {};
        // Yalnız üretim planlı kapsamda talebin bir kısmı planlanmamış olabilir. Dağıtım (ayrılan → yoldaki → serbest) ÖNCE kapsam içi
        // ihtiyaca uygulanır (6 Aralık, kapanış 5 — inceleme 401-B): eskiden ihtiyaç oranıyla bölünüyordu; siparişe yazılan alış
        // rezervasyonu da oranla küçüldüğü için kapsam neti hiç sıfırlanmıyor, MRP 10 → 5 → 2,5 … öneriyordu. Tam kapsamda (row = talep
        // satırı) sonuç talebin kendi değerleriyle aynı.
        const kp = (() => {
          const ih = row.ihtiyac || 0;
          const ay = Math.min(ih, d.ayrilan || 0), yo = Math.min(ih - ay, d.yoldaki || 0), se = Math.min(ih - ay - yo, d.serbesttenPay || 0);
          return { ayrilan: ay, yoldaki: yo, serbesttenPay: se, eksik: Math.max(0, ih - ay - se), net: Math.max(0, ih - ay - yo - se) };
        })();
        const g = sonuc.get(a) || { ...row, ihtiyac: 0, planlanan: 0, yapilan: 0, yeniIs: 0, acikIs: 0, elleAcik: 0, tamirAcik: 0, fireAdet: 0, tamirBekleyenAdet: 0,
          ayrilan: 0, yoldaki: 0, serbesttenPay: 0, eksik: 0, net: 0, notlar: [], kapsamNotlari: [], kesin: true, kaynaklar: [],
          stok: k ? k.stok : 0, stokEksi: !!(k && k.stokEksi), varyantYok: !!(k && k.varyantYok) };
        ["ihtiyac", "planlanan", "yapilan", "yeniIs", "acikIs", "elleAcik", "tamirAcik"].forEach((f) => { g[f] = stokYuvarla(g[f] + (row[f] || 0)); });
        ["ayrilan", "yoldaki", "serbesttenPay", "eksik", "net"].forEach((f) => { g[f] = stokYuvarla(g[f] + kp[f]); });
        g.fireAdet += row.fireAdet || 0; g.tamirBekleyenAdet += row.tamirBekleyenAdet || 0;
        g.kesin = g.kesin && row.kesin && t.kesin;
        (row.notlar || []).forEach((n) => { if (!g.notlar.includes(n)) g.notlar.push(n); });
        if (t.kapsamNotu && row.ihtiyac > 0) { const m = `üretim ${t.uretimNo}: ${t.kapsamNotu}`; if (!g.kapsamNotlari.includes(m)) g.kapsamNotlari.push(m); }
        if (!t.kesin) t.nedenler.forEach((n) => { const m = `${t.siparisNo || t.uretimNo}: ${n}`; if (!g.notlar.includes(m)) g.notlar.push(m); });
        // net: bu talebin dağıtımdan sonra KALAN açığı (ihtiyaç − ayrılan − yoldaki − serbest pay), kapsam oranıyla. Alış rezervasyonu
        // (220 `hammaddeRezervasyonDagit`) bununla dağıtılır — brüt ihtiyaçla dağıtınca alış zaten karşılanmış talebe gidip asıl açığı
        // kapatmıyordu, MRP aynı miktarı ikinci kez öneriyordu (6 Aralık, inceleme 401-B1).
        if (row.ihtiyac > 0) g.kaynaklar.push({ talepId: t.id, tur: t.tur, siparisId: t.siparisId, siparisNo: t.siparisNo, uretimNo: t.uretimNo || null, ihtiyac: row.ihtiyac, net: stokYuvarla(kp.net), kalemPay: row.kalemPay || {} });
        sonuc.set(a, g);
      });
    });
    return sonuc;
  };
  // Rezervasyon deposu için: bir defter satırının talebinin, o anahtardaki KALAN ihtiyacı (yoksa 0).
  const defterIhtiyaci = (r) => {
    const tid = defterTalebi(r);
    const k = anahtarlar.get(ihtiyacAnahtari(r.urunId, r.renk, r.beden));
    const d = tid && k ? k.satirlar.find((x) => x.talepId === tid) : null;
    return { talepId: tid, ihtiyac: d ? d.ihtiyac : 0 };
  };
  return { talepler, anahtarlar, siparis, toplam, defterIhtiyaci, mamulStokDokumu: (urunId, renk, beden) => stokDokumu(`${urunId}|${stokAnahtarNrm(renk)}|${stokAnahtarNrm(beden)}`) };
}
