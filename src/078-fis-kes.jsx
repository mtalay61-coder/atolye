// ================= FİŞ KES — TEK FİŞ DEFTERİ (v1.732.0, stok-v2/FIS-DEFTERI-PLAN.md) =================
//
// Kullanıcı (30 Ekim): "Fiş defterinden her işlem geçmesi lazım ve her yerin burayı okuması gerek… Para hareketi de fiş
// oluştursun." Sunucuda `fis_kes` (stok-v2/fis-defteri.sql) fişi ve bütün satırlarını (stok, cari, kasa; bağlı makbuz;
// sipariş kalemi) TEK İŞLEMDE yazar, numarayı KENDİSİ verir, aynı istek kimliğiyle ikinci kez gelen fişi yazmaz.
//
// YAZMA SIRASI BU YOLDA TERS: önce sunucu, sonra ekran. Fiş yerelde hesaplanır (fisYaz vb. — bugünkü kurallar), sunucuya
// gönderilir; ancak sunucu "yazıldı, numarası şu" deyince yerel durum uygulanır. Sunucu reddederse hiçbir şey değişmez,
// kullanıcı "kaydedilemedi" görür (yanlış kayıt yerine hata — kullanıcı kuralı).
// Uygulanan kayıtların FARK TABANI da kurulur (`fisKesTabaniKur`): yazma katmanı onları "buluta gitmemiş" sanıp eski yoldan
// yeniden göndermesin (kurallar açılınca o gönderim reddedilir).
//
// NE ZAMAN: sunucuda fiş defteri kuruluysa (`stk_ayar.fis_aktif` sütunu var) ve stok, cari, kasa, sipariş satırları v2'deyse.
// Değilse bugünkü yol — güncelleme SQL adımından önce yayınlansa da bir şey bozulmaz. Testlerde sunucu yok: bugünkü yol.
let _fisDefteriKurulu = false;
// ESKİ YOL D1 KAPISI (E-8 / Z-5, 17 Aralık; 1.744.943). Yeni model D1 açıkken sunucu eski stok yolunu tetikleyiciyle reddeder
// (M1 `stk2_eski_yol_koru`: `stk_fis`'e aile ≠ 'para' her yazma → M2003). Envanter (241 E-8): 31 eski giriş noktasının (Stok Girişi, ürün
// açılışı, alış / satış fişi, sevk, teslim, İşi Ver, numune …) HİÇBİRİNDE dönem kapısı yoktu; kullanıcı formu doldurup sunucu reddiyle
// karşılaşıyordu. Burada dönem App açılışındaki TEK okumadan (158 `stk2KuruluMu`, `stk2_acik_donem_v`) gelir; kapı gönderimden ÖNCE
// çalışır (KİMLİK KAPISI ile aynı yer ve biçim: düz hata, ağ hatası değil → bekleyen deftere düşmez, belirsiz sayılmaz, çağıranın olağan
// hata yolu). Kural sunucununkiyle BİREBİR: yalnız `fis.aile === "stok"` (ya da bağlı fiş) durur; para fişi geçer (mal taşıyan cari satırı
// M2080 sunucuda kalır). Dönem bilinmiyorsa (okunamadı / D0 / yeni model kurulu değil) kapı AÇIK — karar yine sunucunun; bu kapı yalnız
// erken ve açık ileti içindir, sunucu korumasının yerini tutmaz. `fis_iptal` ve `tabloYaz` yollarına konmadı (fişin ailesi / Jut fark belleği
// — sunucu reddi aynen çalışır; 241 E-8 notu).
let _eskiYolDonem = null;
function eskiYolDonemAyarla(d) { _eskiYolDonem = typeof d === "string" && d ? d : null; }
function eskiYolD1Kapali() { return !!_eskiYolDonem && _eskiYolDonem !== "D0"; }
const ESKI_YOL_D1_ILETISI = "Yeni stok modeli açık: bu eski stok fişi yolu kapalı. İşlemi «Stok (yeni model)» ekranından yapın (giriş / çıkış fişi, mal kabul, satış sevki, üretim). Hiçbir şey kaydedilmedi.";
function eskiYolFisiD1Engeli(yuk) {
  if (!eskiYolD1Kapali() || !yuk) return null;
  const stok = (f) => !!(f && f.aile === "stok");
  return stok(yuk.fis) || stok(yuk.bagli && yuk.bagli.fis) ? ESKI_YOL_D1_ILETISI : null;
}
function fisDefteriKuruluAyarla(v) { _fisDefteriKurulu = !!v; }
function fisKesYolu() {
  return _fisDefteriKurulu && supabaseAcikMi();
}

// TESLİM YALNIZ FİŞ DEFTERİNDEN (v1.744.172, D3a — kesinti doğrulaması K / L, 171). Kullanıcı (5 Aralık): "Teslim yalnız güvenli fiş defteri
// yolundan yapılsın. Bu yol kullanılamıyorsa hiçbir yerel veya sunucu değişikliği uygulanmadan açık iletiyle dursun. Yalnız fis_aktif
// sütununun bulunmasını yeterli kabul etme; gerekli sunucu işlevlerini de doğrula."
// NEDEN: eski yol teslimi ana satırları, atamayı, işçiliği ve stoğu AYRI isteklerle yazıyor. Ölçüldü (171): arada sekme kapanırsa sunucuda
// atama "tamamlandı", stok hareketi yok (K); bir alt kayıt kalıcı reddedilirse atama + işçilik yazılmış, stok yazılmamış kalıyor (L). Fiş
// defteri yolu (`fis_kes`) hepsini TEK veritabanı işleminde yazar: ya hepsi ya hiçbiri.
// DOĞRULAMA: `fis_aktif` sütunu yalnız kurulumun izidir (045). Teslimin çağırdığı tek işlev `fis_kes`; iç adımları (`fis_tek_kes`, `alt_yaz`)
// aynı işlemin içinde çağrılır, eksikse `fis_kes` bütünüyle geri alınır (yarım yazma olmaz). `fis_kes` kimliksiz istekte HİÇBİR ŞEY
// yazmadan, ilk satırında 22023 ("İstek kimliği yok") ile durur — bu yanıt işlevin VAR olduğunu ve bu oturumun onu ÇALIŞTIRABİLDİĞİNİ
// kanıtlar (yetkisizde 42501, yoksa 404 / PGRST202 gelir). Olumlu sonuç oturum boyunca saklanır; olumsuz saklanmaz (bir sonraki
// teslim yeniden sorar). Bulutsuz yerel kip (sunucu yok — kurulum öncesi, sınama) bu kapıdan geçer: orada tek kayıt yeri cihazdır.
// Senaryolar (sunucusuz) için `window.__eskiYolTeslimSerbest` kapıyı açar; kapıyı ölçen senaryo onu vermez (test/ortak.js `teslimKapisi`).
let _fisKesDogrulandi = false;
function fisKesYoklamaSonucu(hata) {
  if (!hata) return null;   // 200: işlev çalıştı (sahte sunucu) — var ve çalıştırılabilir
  const m = String((hata && hata.message) || hata);
  if (/22023|İstek kimliği yok/.test(m)) return null;
  if (hata.agHatasi) return "sunucuya ulaşılamadı (bağlantı yok)";
  if (/PGRST202|Could not find the function|Supabase 404/.test(m)) return "sunucuda fiş defteri işlevi (fis_kes) bulunamadı";
  if (/42501|yetki/i.test(m)) return "bu oturum fiş defteri işlevini (fis_kes) çalıştıramıyor (yetki yok)";
  return `fiş defteri işlevi doğrulanamadı (${m.slice(0, 120)})`;
}
async function fisDefteriTeslimEngeli() {
  if (!supabaseAcikMi()) return null;
  if (typeof window !== "undefined" && window.__eskiYolTeslimSerbest) return null;
  if (!_fisDefteriKurulu) {
    return "bu cihaz fiş defterini kullanamıyor (sunucu ayarı okunamadı ya da fiş defteri kurulu değil). Teslim yalnız fiş defterinden "
      + "kaydedilir; hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin, sürerse yöneticinize bildirin.";
  }
  if (_fisKesDogrulandi) return null;
  let hata = null;
  try { await supabaseIstek("rpc/fis_kes", { method: "POST", body: JSON.stringify({ p: {} }) }); }
  catch (e) { hata = e || new Error("bilinmeyen hata"); }
  const neden = fisKesYoklamaSonucu(hata);
  if (!neden) { _fisKesDogrulandi = true; return null; }
  return `${neden}. Teslim yalnız fiş defterinden kaydedilir; hiçbir şey yazılmadı. Bağlantıyı kontrol edip yeniden deneyin, sürerse yöneticinize bildirin.`;
}

// NUMARA YER TUTUCUSU — numara sunucudan gelmeden açıklamalar yazılır; sunucu ve uygulama aynı değişikliği yapar.
const FIS_YER = "«FIS»";
const ANA_FIS_YER = "«ANAFIS»";
// Saf: nesnenin bütün metinlerinde yer tutucuları değiştirir.
function fisYerTutucuDoldur(x, fisNo, anaNo) {
  if (x === undefined || x === null) return x;
  const metin = JSON.stringify(x).split(ANA_FIS_YER).join(anaNo || fisNo).split(FIS_YER).join(fisNo);
  return JSON.parse(metin);
}

// ---- Sunucu satır biçimleri (saf) — yazma katmanının kullandığı dönüşümlerle AYNI ----
// Stok hareketi: 035 şemasındaki hareket satırı → stk_yaz satırı (038 `stokV2HareketSatiri`).
// KİMLİK ESAS, AD GÖSTERİM (v1.744.51): hareketin düştüğü varyant ürünün varyantlarında bulunur (ekranın kullandığı birebir ad eşleşmesi)
// ve o varyantın SUNUCUDAN gelen renk / ölçü kimliği satırla birlikte gider; sunucu kimlik verilmişse adı aramaz (stk_varyant_coz).
// Kimlik yoksa (yeni açılan varyant, kimlik vermeyen sunucu, aynı adlı çift) eskisi gibi adla gider — istemci addan kimlik UYDURMAZ.
// BELİRSİZLİKTE İLK KAYIT SEÇİLMEZ (v1.744.60 — inceleme bulgusu: aynı adlı iki varyantta `.find()` ilk kaydı alıyordu; K2 seçilmiş sipariş
// kalemi kayıtta K1'e dönüşüyordu). Ad birden çok varyanta denk geliyorsa bir alanın kimliği YALNIZ hepsinde aynıysa döner; değilse boş.
function fisKesVaryantKimligi(urun, h) {
  const es = ((urun && urun.variants) || []).filter((x) => (x.renk || "") === (h.renk || "") && (x.beden || "") === (h.beden || ""));
  const ortak = (al) => { const s = new Set(es.map((x) => al(x) || "")); return s.size === 1 ? ([...s][0] || null) : null; };
  return { renkId: ortak((x) => x.renkKimlik), olcuId: ortak((x) => x.olcuId) };
}
// SİPARİŞ KALEMİNİN KİMLİĞİ KAYITTA DOĞRULANIR (v1.744.55 — kullanıcı: "Ürün değiştiğinde, renk/beden adı aynı kalsa bile eski ürünün
// kimliği korunmasın; yeniden doğrulansın"; v1.744.60 — inceleme: "Geçerli seçilmiş kimliği korusun; belirsizlikte ilk kaydı seçmesin").
//   1) Kalemdeki (seçilmiş) kimlik, kalemin ÜRÜNÜNDE o renk + ölçü adıyla bir varyanta aitse AYNEN KORUNUR — aynı adlı K1 / K2'den
//      kullanıcının seçtiği kayıt, sipariş ürün ya da renk değişmeden kaydedilse de değişmez.
//   2) Ait değilse (ürün / renk / ölçü değişmiş: bayat kimlik) taşınmaz; ada uyan TEK varyant varsa onun kimlikleri yazılır.
//   3) Ad birden çok varyanta denk geliyorsa ve geçerli seçim yoksa kimlik YAZILMAZ (tahmin yok — sunucu da belirsizlikte doldurmaz).
// Varyantlar: sunucunun kimlik deposu (045, aynı adlı kayıtları ayırır); okunamadıysa ürünün yerel varyantları. Saf.
function kalemKimligiYenile(k, stok) {
  const { renkId: eskiRenk, olcuId: eskiOlcu, ...kalan } = k || {};
  const u = (stok || []).find((p) => p.id === kalan.urunId);
  if (!u) return kalan;
  const depo = typeof urunKimlikVaryantlari === "function" ? urunKimlikVaryantlari(u.id) : null;
  const ad = (x) => (x && !(typeof stokV2YerTutucuMu === "function" && stokV2YerTutucuMu(x)) ? String(x) : "");
  const liste = depo ? depo.map((v) => ({ renkId: v.renkId || null, olcuId: v.olcuId || null, renk: ad(v.renkAd), beden: ad(v.olcuAd) }))
    : (u.variants || []).map((v) => ({ renkId: v.renkKimlik || null, olcuId: v.olcuId || null, renk: ad(v.renk), beden: ad(v.beden) }));
  const es = liste.filter((v) => v.renk === ad(kalan.renk) && v.beden === ad(kalan.beden));
  const yaz = (renkId, olcuId) => ({ ...kalan, ...(renkId ? { renkId } : {}), ...(olcuId ? { olcuId } : {}) });
  if (eskiRenk || eskiOlcu) {
    const secili = es.filter((v) => (!eskiRenk || v.renkId === eskiRenk) && (!eskiOlcu || v.olcuId === eskiOlcu));
    if (secili.length) {
      const tek = (al) => { const s = new Set(secili.map((v) => al(v) || "")); return s.size === 1 ? ([...s][0] || null) : null; };
      return yaz(eskiRenk || tek((v) => v.renkId), eskiOlcu || tek((v) => v.olcuId));
    }
  }
  const ortak = (al) => { const s = new Set(es.map((v) => al(v) || "")); return s.size === 1 ? ([...s][0] || null) : null; };
  return yaz(ortak((v) => v.renkId), ortak((v) => v.olcuId));
}
// `acik` (v1.744.52): kullanıcı seçicide MEVCUT bir varyantı KİMLİĞİYLE seçtiyse { varyantId, renkId, olcuId } — satır varyant kimliğiyle
// gider, sunucu ürün / renk / ölçü / etkinlik bağını doğrular (Paket Y). Ad yalnız gösterim ve tutarlılık denetimi için eşlik eder.
function fisKesStokSatiri(urunId, h, urun, acik) {
  const cocuk = TABLO_SEMA.urunler.cocuklar.find((c) => c.tablo === "stok_hareketleri");
  const satir = cocuk.cikar({ id: urunId, hareketler: [h] })[0];
  if (acik && acik.varyantId) {
    return { ...stokV2HareketSatiri(satir, {
      renkId: acik.renkId || null, olcuId: acik.olcuId || null,
      renk: acik.renkId && !stokV2YerTutucuMu(satir.renk) ? satir.renk : null,
      olcu: acik.olcuId && !stokV2YerTutucuMu(satir.beden) ? satir.beden : null,
    }), varyantId: acik.varyantId };
  }
  // HER FİŞ YOLUNDA (v1.744.55 — teslim, sipariş, cari fişi, tüketim): hareket ürünün MEVCUT ve ETKİN tek varyantına denk geliyorsa
  // satır o varyantın kimliğiyle gider (yukarıdaki açık seçimle aynı biçim). Pasif varyant / pasif renk-ölçü kaydı ya da aynı adlı iki
  // varyantta kimlik TAŞINMAZ: satır adla gider, sunucunun bugünkü kararı (pasif renge tüketimin reddi dahil) aynen korunur.
  const kb = typeof kimlikVaryantBul === "function" ? kimlikVaryantBul(urunId, h.renk, h.beden) : null;
  if (kb && kb.aktif && kb.renkAktif !== false && kb.olcuAktif !== false) return fisKesStokSatiri(urunId, h, urun, { varyantId: kb.varyantId, renkId: kb.renkId, olcuId: kb.olcuId });
  // YENİ VARYANT (üründe bu renk + ölçüyle varyant yok): seçilmiş / tek anlamlı renk ve ölçü KİMLİĞİ taşınır. Belirsiz, okunamayan ya da
  // pasif kayıtta satıra `_kimlikHatasi` yazılır; `fisKesGonder` fişi GÖNDERMEZ (hiçbir şey yazılmaz), sebebi kullanıcıya gösterilir.
  const urundeVar = !!((urun && urun.variants) || []).find((x) => (x.renk || "") === (h.renk || "") && (x.beden || "") === (h.beden || ""));
  if (!urundeVar && !kb && typeof stokV2Aktif === "function" && stokV2Aktif() && typeof kimlikYeniVaryantDenetimi === "function" && KIMLIK_DEPOSU.denendi) {
    const d = kimlikYeniVaryantDenetimi(urunId, h.renk, h.beden, (urun && urun.olcuTipi) || "Beden", typeof _stokV2Tanimlar !== "undefined" ? _stokV2Tanimlar : null);
    const s = stokV2HareketSatiri(satir, {
      renkId: d.renkId, olcuId: d.olcuId,
      renk: stokV2YerTutucuMu(satir.renk) ? null : satir.renk,
      olcu: stokV2YerTutucuMu(satir.beden) ? null : satir.beden,
    });
    return d.hata ? { ...s, _kimlikHatasi: `${(urun && urun.ad) || "Ürün"}: ${d.hata} Yeni rengi / ölçüyü önce ürün kartından ekleyin (kayıt orada seçilir).` } : s;
  }
  const kim = fisKesVaryantKimligi(urun, h);
  return stokV2HareketSatiri(satir, {
    renkId: stokV2YerTutucuMu(satir.renk) ? null : kim.renkId, olcuId: stokV2YerTutucuMu(satir.beden) ? null : kim.olcuId,
    renk: stokV2YerTutucuMu(satir.renk) ? null : satir.renk,
    olcu: stokV2YerTutucuMu(satir.beden) ? null : satir.beden,
  });
}
// Cari hareketi: 035 şemasındaki satır → car_yaz satırı (038 `cariV2Yuku` ile aynı biçim).
function fisKesCariSatiri(cariId, h) {
  const cocuk = TABLO_SEMA.cariler.cocuklar.find((c) => c.tablo === "cari_hareketleri");
  return cocuk.cikar({ id: cariId, hareketler: [h] })[0];
}
// Kasa/banka hareketi: kasa v2 satırı (038 `kasaV2Ac` — hareketin kendisi `veri`).
function fisKesKasaHareketi(hesapId, h) {
  return { id: String(h.id), hesap_id: hesapId, veri: h };
}
// Sipariş kalemi satırları (alt_yaz): siparişin yeni hâlinden, yalnız verilen kalemler.
function fisKesSiparisKalemleri(siparis, kalemIdler) {
  const cocuk = TABLO_SEMA.siparisler.cocuklar.find((c) => c.tablo === "siparis_kalemleri");
  const istenen = new Set(kalemIdler);
  return cocuk.cikar(siparis).filter((s) => istenen.has(s.id));
}

// KARŞILANAN DEĞİŞİMİ (saf, v1.742.2 — R1, teknik analiz 31 Ekim): sipariş kaleminin karşılananı yalnız MUTLAK değerle gidiyordu
// (fisKesSiparisKalemleri); iki kullanıcı aynı kaleme aynı anda teslim edince ikincisi birincinin artışını eziyordu (yerel sınama:
// stoktan 10 çıktı, karşılanan 5 — stok-v2/test/r1-yaris.js). Değişim GERÇEK ADETTEN kurulur (ekrandaki bayat değerden ve
// uygulamanın kırpmasından bağımsız); sunucu (fis-defteri.sql fis_kalem_artis) güncel değere ekler, 0..miktar aralığında kırpar.
// `liste`: [{ id: kalemId, miktar }] — teslim +, iptal −. Aynı kalem toplanır, sıfırlar atılır. Döner: alt.siparis_kalemleri.artis
function fisKesKalemArtisi(liste) {
  const m = new Map();
  (liste || []).forEach((x) => {
    if (!x || !x.id) return;
    const d = Number(x.miktar) || 0;
    if (d) m.set(String(x.id), stokYuvarla((m.get(String(x.id)) || 0) + d));
  });
  return [...m.entries()].filter(([, d]) => d).map(([id, miktar]) => ({ id, miktar }));
}

// Bir ana kaydın değişen alt satırları (alt_yaz biçimi, saf): yeni hâlde olup eskisinden farklı (ya da yeni) olanlar `satirlar`,
// eskide olup yenide olmayanlar `sil`. Üretim atamaları için (teslim: atama tamamlandı + kalan / tamir ataması doğdu; geri alma:
// tersi) — yalnız etkilenen satır gider, ötekiler (başka ustanın aynı anda aldığı iş) dokunulmadan kalır.
function fisKesAltFarki(tablo, cocukTablo, eski, yeni) {
  const cocuk = TABLO_SEMA[tablo].cocuklar.find((c) => c.tablo === cocukTablo);
  const eskiler = new Map((eski ? cocuk.cikar(eski) : []).map((c) => [cocuk.anahtar(c), JSON.stringify(c)]));
  const yeniler = yeni ? cocuk.cikar(yeni) : [];
  const satirlar = yeniler.filter((c) => eskiler.get(cocuk.anahtar(c)) !== JSON.stringify(c));
  const kalan = new Set(yeniler.map((c) => cocuk.anahtar(c)));
  const sil = [...eskiler.keys()].filter((k) => !kalan.has(k));
  return { satirlar, sil };
}

// SATIŞ SİPARİŞİ FAZLASI — YÖNETİCİ ONAYI (v1.744.4, F3; kullanıcı kararı 2 Kasım: "önce onay düğmesi"). 1.744.3 sunucusu
// (fis_satis_teslim_koru) satış siparişinin miktarını aşan teslimi yalnız `fazlaTeslimOnayi: { onay: true, gerekce }` ile ve
// çağıran tanımlardaki Yönetici kullanıcıysa kabul eder; onay kaydını (gerçek e-posta, gerekçe, zaman, kalemler) fişe kendisi
// yazar. Arayüzde onay yolu yoktu: fazla teslim pratikte HİÇ yapılamıyordu. Burası yalnız istemci tarafı: kim onaylayabilir,
// gerekçe sorulur; yetkinin son sözü sunucuda (istemcideki rol beyanına güvenmez). Alış siparişi bu kurala girmez (sunucu da
// sınamaz). 19 Eylül kuralı ("sevkiyat fazla yapılamasın") YÖNETİCİ DIŞINDA aynen geçerli.
// Saf: satış siparişini aşan satırlar → [{ ad, renk, beden, fazla }]. `kalemler`: fiş kalemleri (`kalemId`, `miktar`, `kalan`
// ya da `fazlaGonderim`); `siparisBul(kalem)` kalemin siparişini döner (tipi için).
function fazlaTeslimKalemleri(kalemler, siparisBul) {
  return (kalemler || []).filter((k) => {
    if (!k || !k.kalemId || !(k.miktar > 0)) return false;
    const fazla = k.kalan != null ? k.miktar > k.kalan : !!k.fazlaGonderim;
    if (!fazla) return false;
    const s = siparisBul(k);
    return !!s && s.tip !== "Alış";
  }).map((k) => ({ ad: k.urunAd, renk: k.renk, beden: k.beden, fazla: k.kalan != null ? stokYuvarla(k.miktar - k.kalan) : null }));
}
// Saf: fiş kalemlerini sipariş kalemine göre toplar ve KAYIT ANINDAKİ kalanla eşler (tek ekran fişi — 255 / 089). Satırın
// "sipariş fazlası" işareti yalnız siparişten yüklerken kurulur; miktar kutusu sonra elle büyütülünce işaret güncellenmiyordu
// (senaryo-fazla-onay: 2 çiftlik kaleme 3 yazıldı, işaretsiz gitti). Sunucu kuralı gibi kalemin toplamına bakılır.
function fisKalemlerininKalani(kalemler, siparisler) {
  const m = new Map();
  (kalemler || []).forEach((k) => {
    if (!k || !k.kalemId) return;
    const s = (siparisler || []).find((x) => (k.siparis && k.siparis.id === x.id) || (x.kalemler || []).some((y) => y.id === k.kalemId));
    const sk = s && (s.kalemler || []).find((y) => y.id === k.kalemId);
    if (!sk) return;
    const o = m.get(k.kalemId) || { kalemId: k.kalemId, _siparisId: s.id, urunAd: sk.urunAd || k.urunAd, renk: sk.renk, beden: sk.beden, miktar: 0,
      kalan: stokYuvarla((Number(sk.miktar) || 0) - (Number(sk.karsilanan) || 0)) };
    o.miktar = stokYuvarla(o.miktar + Math.abs(Number(k.miktar) || 0));
    m.set(k.kalemId, o);
  });
  return [...m.values()];
}
// Onay adımı. Döner: `undefined` fazla yok (devam), `null` durdu (kullanıcı uyarıldı / vazgeçti), `{ onay, gerekce }` onaylandı.
// `sor`: gerekçe penceresi (varsayılan window.prompt — uygulamanın öteki gerekçe soruları gibi; testte değiştirilir).
function fazlaTeslimOnayiAl(fazlalar, aktifKullanici, showToast, sor = (m) => window.prompt(m, "")) {
  if (!fazlalar || fazlalar.length === 0) return undefined;
  const ozet = fazlalar.map((f) => `${olcuMetni([f.ad, f.renk, f.beden], " ")}${f.fazla != null ? `: ${f.fazla} fazla` : ""}`).join(" · ");
  if (!(aktifKullanici && aktifKullanici.rol === "Yönetici")) {
    showToast(`Satış siparişi aşılıyor — ${ozet}. Sipariş fazlası yalnız yönetici onayıyla teslim edilir.`);
    return null;
  }
  const g = sor(`Satış siparişi aşılıyor:\n${ozet}\n\nYönetici onayıyla fazla teslim edilecek. Gerekçeyi yazın (fişe kaydedilir; boş bırakırsanız işlem yapılmaz):`);
  const gerekce = String(g == null ? "" : g).trim();
  if (!gerekce) { showToast("Fazla teslim yapılmadı — gerekçe girilmedi"); return null; }
  return { onay: true, gerekce: gerekce.slice(0, 500) };
}

// Gönderici. Aynı `istek` ile tekrar çağrılabilir (ağ yeniden denemesi): sunucu ikinci kez yazmaz, ilk numarayı döner.
// İSTEMCİ KİMLİĞİ (v1.743.0, F1 — VERI-TUTARLILIGI-F0.md § 1 / F7): her fiş isteği sürümünü taşır. Sunucu bugün yalnız kabul
// eder (zorlama F7'de, `stk_ayar.min_istemci_surum`); eski sunucu bilinmeyen alanı yok sayar — iki yönde de geriye uyumlu.
const fisIstemciBilgisi = () => ({ surum: SURUM });
// REZERVASYON TÜKETİMİ SUNUCUDA (1.744.238 — 178 `fis_kes_rez`; kullanıcı 6 Aralık: "Rezervasyon tüketimi, teslim fişi ve stok hareketleriyle aynı
// veritabanı işleminde yazılsın"). Teslimin / iş vermenin rezervasyon farkı ([{ id, once, sonra }] — 025 `rezTuketimFarki`) fiş yüküyle
// birlikte gider; sunucu bağı ve miktarı fişin satırlarıyla doğrular ve AYNI işlemde yazar (`tuketilen`in tek yazarı sunucu). Yanıtta `rez`:
// dokunulan rezervasyonların güncel satırları — ekran ve fark tabanı bunlarla kurulur, istemci ayrıca yazmaz.
// Sunucuda işlev yoksa (178 kurulmadı / geri alındı: 404 PGRST202) 1.744.229 yoluna döner: fis_kes + ayrı rezervasyon yazması + açılış
// defteri (025 `bekleyen:rezTuketim`).
// PAKET DEĞİŞİMİ OTURUM İÇİNDE (1.744.247 — kullanıcı: "oturumdaki eski paket bilgisiyle teslim yapılınca tüketim kaybolmasın"): 238 "178 yok"
// sonucunu oturum boyunca HATIRLIYORDU; 178 açık oturum sırasında kurulunca o oturum eski yoldan yazmaya devam ediyor, 178'in koruması REST
// `tuketilen` yazmasını yok sayıyor, tüketim kayboluyordu. Artık sonuç yalnız BİLGİ (son görülen): rezervasyonlu her teslim / iptal önce
// 178'in işlevini dener (yoksa tek bir 404 — hiçbir şey yazılmaz), karar her istekte sunucunun o anki hâlinden çıkar. Eski yola düşülse de
// ayrı rezervasyon yazmasından ÖNCE `rez_tuketim_tamamla` denenir (aşağıda `rezTuketimTamamlaGonder`): 178 bu arada kurulduysa fark sunucuda,
// fişin satırlarıyla doğrulanıp uygulanır; işlev yoksa REST yazması (178 yok → koruma da yok, yazma tutar).
let _rezSunucuYolu = null;
function rezSunucuYolu() { return _rezSunucuYolu; }
// 1.744.247: 42883 (undefined_function) da "işlev yok" — paket GERİ ALINIRKEN PostgREST'in şema önbelleği işlevi hâlâ biliyorsa çağrıyı
// kurar, PostgreSQL "function … does not exist" der, PostgREST bunu 404 / 42883 olarak döner (önbellek birkaç saniyede yenilenir). Bu
// pencerede teslim "kaydedilemedi" deyip durmak yerine 178'siz yola düşülür; o yol da güvenli (fis_kes + tamamla / REST + etkililik
// denetimi). Hiçbir şey yazılmadan dönen hata olduğu için (işlev çağrılamadı) yineleme çift kayıt üretmez.
// 1.744.256 (yayın öncesi madde 2): 42883 yalnız ÇAĞRILAN işlevin KENDİSİ için "yok" sayılır. 42883 PostgreSQL'in genel "undefined_function"
// kodudur: işlevin İÇİNDE çağrılan bir yardımcı (ör. `rez_satirlari`) ya da işleç (`operator does not exist`) eksikse de aynı kod gelir
// (gerçek PG: "function public.rez_satirlari(text[]) does not exist"). Eskiden her 42883 eski yola düşürüyordu: 178 kuruluyken izsiz fişin
// iptali `fis_iptal_toplu`ya döner, rezervasyon iadesi REST'le gider, `rez_tuketilen_koru` onu yok sayar → tüketim sessizce geri alınmamış
// kalırdı. Artık iletideki işlev adı `ad` ile eşleşmiyorsa hata GERÇEK sayılır (çağıran durur, "geri alınamadı"); `ad` verilmezse 42883 hiç
// "yok" sayılmaz. PGRST202 / "Could not find the function" PostgREST'in kendi yanıtıdır, yalnız üst işlev için gelir — değişmedi.
function sunucuIslevYokMu(e, ad) {
  const m = String((e && (e.code || "")) + " " + ((e && e.message) || e || ""));
  if (/PGRST202|Could not find the function/.test(m)) return true;
  if (!/\b42883\b/.test(m) || !ad) return false;
  return new RegExp('function\\s+(?:\\\\?"?public\\\\?"?\\.)?\\\\?"?' + ad + '\\\\?"?\\s*\\(').test(m);
}
const rezFarkYuku = (rez) => (rez || []).map((x) => ({ id: x.id, once: x.once, sonra: x.sonra }));
// Sunucunun döndürdüğü rezervasyon satırlarını listeye işle (saf): kimliği eşleşen kaydın alanları sunucununkiyle değişir; listede olmayan
// satır eklenmez (bu arada silinmiş sayılır — plan geri alma). Değişmediyse aynı dizi döner.
function rezSunucuSatirlariniBirlestir(liste, satirlar) {
  const gelen = new Map((Array.isArray(satirlar) ? satirlar : []).filter((s) => s && s.id != null).map((s) => [s.id, kayitaCevir(s)]));
  if (gelen.size === 0) return liste;
  let degisti = false;
  const yeni = (liste || []).map((r) => {
    const g = r && gelen.get(r.id);
    if (!g) return r;
    const b = { ...r, ...g };
    if (JSON.stringify(b) === JSON.stringify(r)) return r;
    degisti = true;
    return b;
  });
  return degisti ? yeni : liste;
}
// Sunucu satırlarının sürümü + fark tabanı (yazma katmanı bu satırları "yerel değişiklik" sanıp yeniden göndermesin).
function rezSunucuTabaniniKur(liste, satirlar) {
  const idler = new Set((Array.isArray(satirlar) ? satirlar : []).map((s) => s && s.id));
  const kayitlar = (liste || []).filter((r) => r && idler.has(r.id));
  if (kayitlar.length) fisKesTabaniKur("stok_rezervasyonlari", [], kayitlar);
  (Array.isArray(satirlar) ? satirlar : []).forEach((s) => { if (s && s.id != null && s.surum != null) kayitSurumunuYukle("stok_rezervasyonlari", s.id, s.surum); });
}
// ================= SONUCU BELİRSİZ FİŞ — İŞLEM KİMLİĞİYLE DOĞRULAMA (1.744.265, B1) =================
// Kullanıcı (7 Aralık): "Yanıt kaybolduğunda 'hiçbir değişiklik yapılmadı' deme. 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı
// göster ve mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula. Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır."
// ÖLÇÜLEN (claude-dort-tahsilat-kesinti B, 1.744.256 ve yayındaki 186): istek sunucuda işlendi, yanıt düştü; ekran "Tahsilat kaydedilemedi —
// hiçbir değişiklik yapılmadı" dedi. Kullanıcı buna güvenip yeniden girerse YENİ istek kimliği gider → ikinci tahsilat.
// İKİ HATA SINIFI:
//   • Sunucu YANIT VERDİ (4xx / kodlu 5xx): `fis_kes` tek veritabanı işlemi — ret = hiçbir şey yazılmadı. Eski ileti DOĞRU, aynen kalır.
//   • Yanıt YOK (030 `agHatasi`: bağlantı koptu / yeniden denemeler tükendi) ya da ağ geçidi yanıtı (030 `agGecidi`: kodsuz 5xx): tarayıcı
//     isteğin sunucuya ulaşıp ulaşmadığını BİLEMEZ (ikisi de "Failed to fetch"). Sonuç sunucudan, fişin istek kimliğiyle sorulur
//     (`stk_fis.istek` benzersiz — `stk_fis_istek` indeksi; aynı okuma 079 rezervasyon çözümlemesinde var):
//       – fiş VAR  → istek sunucuda işlenmiş, yanıtı kaybolmuş. AYNI yük aynı kimlikle yeniden gönderilir: `fis_kes` / `fis_kes_rez` ikinci
//                    çağrıda yazmaz, aynı fişi `zatenVar` ile döndürür (rezervasyon farkı da yeniden uygulanmaz — 178 `rezZatenUygulandi`).
//                    Çağıran normal başarı yolundan devam eder (ekran + yerel kopya). Yanıtta `dogrulandi: true` → çağıran "bağlantı koptu,
//                    kayıt sunucuda doğrulandı" der. Yeniden gönderimin yanıtı da düşerse: `sunucudaVar` hatası (fiş no ile) — "kaydedildi,
//                    yeniden girmeyin, ekran yenilenince görünür".
//       – fiş YOK  → "ULAŞMADI" DEĞİLDİR (kullanıcı, 7 Aralık 2. tur: "İlk yazma hâlâ işlenirken iki sorgunun da boş döndüğü durumu sınayın.
//                    'Bulunamadı' sonucunu 'hiç ulaşmadı' diye yorumlamayın."). Okuma yalnız İŞLENMİŞ (commit edilmiş) fişi görür; ilk istek
//                    veritabanında hâlâ sürüyor olabilir ya da ağda gecikmiş olabilir. Bu yüzden AYNI yük AYNI kimlikle bir kez daha gönderilir:
//                    `fis_kes` ilk satırında `pg_advisory_xact_lock(hashtext('fis_kes:' || istek))` alır — ilk istek sürüyorsa yeniden gönderim
//                    onun bitmesini BEKLER, sonra fişi görür ve `zatenVar` döner; ilk istek hiç ulaşmadıysa / geri alındıysa fişi şimdi yazar.
//                    Her iki durumda TAM BİR fiş (`stk_fis_istek` benzersiz indeksi de ikinciyi engeller). Yeniden gönderimin:
//                      · yanıtı gelirse → başarı (`dogrulandi`); çağıran normal başarı yolundan devam eder;
//                      · yanıtı da gelmezse → `sonucBelirsiz` ("Sonuç doğrulanamadı; yeniden kayıt girmeyin");
//                      · sunucu REDDİ gelirse → kesin ret metni (aynı yük, kilidin arkasında, fiş yokken denetlendi); girdi yine de 10 dk
//                        izlenir (ağda gecikmiş ilk istek sonradan işlenirse bildirilir).
//       – okunamadı → `sonucBelirsiz` hatası. Girdi sonradan doğrulama defterine yazılır (`FIS_DOGRULAMA_ANAHTAR`); bağlantı gelince / dakikada
//                    bir (100 `belirsizFisleriDenetle`) aynı kimlikle sorulur: kayıtlıysa bildirilir (fiş no — yeniden girmeyin); bulunamazsa
//                    "ulaşmadı" DENMEZ — "henüz bulunamadı; ulaşmamış ya da hâlâ işleniyor olabilir" denir ve girdi korunur.
// AYNI İŞLEMİN YENİDEN DENENMESİ AYNI KİMLİKLE (kullanıcı: "Belirsiz işlemin yeniden denemesinde aynı işlem kimliğini koruyun; yeni kimlikle
// ikinci kayıt açılmadığını doğrulayın."): çağıranlar her Kaydet'te yeni `uid("fis")` üretir. Sonucu belirsiz girdinin yükünün PARMAK İZİ
// (`fisParmakIzi`: istek kimliği, zaman damgaları ve üretilmiş geçici kimlikler dışarıda — tür, cari, tutar, ürün, miktar, kasa…) defterde
// tutulur. Aynı içerikte yeni bir yük gelirse (`fisIstegiYenidenKullan`) yeni kimlik ATILIR, belirsiz girdinin kimliği kullanılır: ilk istek
// sunucuda işlendiyse `zatenVar` (aynı fiş), işlenmediyse şimdi yazılır — ikinci kayıt açılmaz. Girdi yalnız sonuç KESİNLEŞİNCE silinir
// (fiş bulundu ya da gönderim yanıt aldı). SINIR: belirsiz girdi çözülmeden kullanıcı bilerek AYNI içerikte ikinci bir işlem girerse o da aynı
// kimliğe bağlanır (birleşir) — "yeniden kayıt girmeyin" uyarısının bilinçli sonucu; girdi çözülünce aynı içerik yeniden yeni işlemdir.
// İçeriği DEĞİŞTİRİLMİŞ yük (başka tutar / miktar) yeni işlemdir, yeni kimlik alır.
const FIS_DOGRULAMA_ANAHTAR = "fis:dogrulanacak";
const FIS_BELIRSIZ_OMUR_MS = 7 * 24 * 3600000;   // çözülmeyen belirsiz girdi en çok 7 gün tutulur
const FIS_RET_IZLEME_MS = 10 * 60000;            // yeniden gönderimi reddedilen girdi 10 dk izlenir (gecikmiş ilk istek)
function fisSonucuBelirsizMi(e) { return !!(e && (e.agHatasi || e.agGecidi)); }
function fisDogrulamaBekleme() {
  const w = typeof window !== "undefined" ? window : {};
  return Array.isArray(w.__fisDogrulamaMs) ? w.__fisDogrulamaMs : [1500, 3000];   // sınamalar kısaltır
}
async function fisIstekKaydi(istek) {
  const r = await supabaseIstek(`stk_fis?istek=eq.${encodeURIComponent(istek)}&select=id,iptal`);
  if (!Array.isArray(r)) throw new Error("fiş okunamadı");
  return r[0] || null;
}
// PARMAK İZİ — aynı işlemin yeniden denemesini tanımak için. Dışarıda kalan yalnız BU GÖNDERİMDE ÜRETİLEN değişkenler: `istek`, ISO zaman
// damgaları ve geçici kimlikler (`fisGeciciKimlikleri`: hareket satırlarının kendi kimliği, muhasebe bağ belirteci, bu işlemde doğan çekin
// kimlikleri). Geçici kimlik silinmez, GÖRÜNDÜĞÜ SIRAYA göre "#1", "#2"… olur: kasa satırının hangi cari satırına bağlı olduğu (`esId`,
// `hareketId`) izde kalır, rastgele değer kalmaz. Anahtarlar sıralanır. KALICI İŞ KİMLİKLERİ (cari, ürün, varyant / renk / ölçü, kasa / banka
// hesabı, sipariş, kalem, atama, üretim emri, reçete satırı) olduğu gibi izde kalır.
// Neden değer DESENİYLE değil (7 Aralık, kullanıcı ölçümü — 274): önceki sürüm `uid()` biçimli ve UUID her değeri "*" yapıyordu; cari,
// hesap, ürün, sipariş kimlikleri de bu biçimde. A müşterisine 100 ₺ tahsilat belirsiz kalmışken B müşterisine 100 ₺ tahsilatın izi AYNI
// çıkıyor, B'nin kimliği A'nınkiyle değiştiriliyordu → ikinci tahsilat ilk işlemin yeniden denemesi sanılabilirdi. Hangi değerin geçici
// olduğunu yükün YAPISI söyler (hangi satırın kendi kimliği), değerin biçimi söylemez.
// `alt` (bağlı kayıtların SON HÂLİ: sipariş kaleminin güncel karşılananı, atamanın sunucudaki satırı…) izde YOK — yalnız sipariş kalemlerinin bu
// işlemle ARTIŞI (`alt.*.artis`, işlemin kendisi) kalır. Neden (7 Aralık, işleniyor + yanıt kaybı sınaması): yanıtı kaybolan ilk istek sunucuda
// işlenince başka cihaz güncellemesi o kaydın SONUCUNU (karşılanan +1) bu cihaza getiriyor; açık formda yeniden Kaydet aynı işlemi kuruyor ama
// `alt` satırları yeni karşılananla geliyordu → iz tutmuyor, yeni kimlik gidiyor, sunucu İKİNCİ fişi yazıyordu. İşlemin kimliğini fiş, stok,
// cari, kasa satırları ve kalem artışı belirler; bağlı kaydın son hâli değil. (Üretim teslimlerini atama adı — `fis.ek.uretimFisAdi` — ayırır.)
// Bu gönderimde üretilen geçici kimlikler (saf). Kaynak yükün yapısı: stok / cari satırlarının ve kasa hareketlerinin kendi kimliği (kasa
// satırının `veri.id`'si dahil), muhasebe bağ belirteci (`muhasebeBagId` — kasa ile cari ayağını eşleyen, işlemde üretilen değer) ve kasa
// `cekler` girdisinde ÖNCEKİ HÂLDE OLMAYAN kimlikler (yeni çekin kendisi, var olan çeke eklenen yeni hareket). `bagli` (ikinci fiş) aynı kuralla.
function fisGeciciKimlikleri(yuk) {
  const k = new Set();
  const ekle = (v) => { if (v != null && v !== "") k.add(String(v)); };
  const kimlikleriTopla = (v, kume) => {
    if (Array.isArray(v)) v.forEach((x) => kimlikleriTopla(x, kume));
    else if (v && typeof v === "object") Object.keys(v).forEach((a) => { if (a === "id" && v[a] != null) kume.add(String(v[a])); else kimlikleriTopla(v[a], kume); });
    return kume;
  };
  const bagTara = (v) => {
    if (Array.isArray(v)) v.forEach(bagTara);
    else if (v && typeof v === "object") Object.keys(v).forEach((a) => { if (a === "muhasebeBagId") ekle(v[a]); else bagTara(v[a]); });
  };
  const govde = (y) => {
    if (!y || typeof y !== "object") return;
    (((y.stok || {}).satirlar) || []).forEach((r) => { if (r) ekle(r.id); });
    (((y.cari || {}).satirlar) || []).forEach((r) => { if (r) ekle(r.id); });
    (((y.kasa || {}).hareketler) || []).forEach((r) => { if (r) { ekle(r.id); if (r.veri) ekle(r.veri.id); } });
    (((y.kasa || {}).cekler) || []).forEach((c) => {
      if (!c) return;
      const onceki = kimlikleriTopla(c.onceki, new Set());
      if (!onceki.has(String(c.id))) ekle(c.id);
      kimlikleriTopla(c.veri, new Set()).forEach((x) => { if (!onceki.has(x)) ekle(x); });
    });
    bagTara(y.stok); bagTara(y.cari); bagTara(y.kasa);
  };
  govde(yuk);
  if (yuk && yuk.bagli) govde(yuk.bagli);
  return k;
}
function fisParmakIzi(yuk) {
  const gecici = fisGeciciKimlikleri(yuk);
  const sira = new Map();   // geçici kimlik → "#n" (ilk görünüş sırası; anahtarlar sıralı gezildiği için belirlenimci)
  const duz = (v) => {
    if (Array.isArray(v)) return v.map(duz);
    if (v && typeof v === "object") { const o = {}; Object.keys(v).sort().forEach((k) => { if (k !== "istek") o[k] = duz(v[k]); }); return o; }
    if (typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:/.test(v)) return "*";
    if ((typeof v === "string" || typeof v === "number") && gecici.has(String(v))) {
      if (!sira.has(String(v))) sira.set(String(v), `#${sira.size + 1}`);
      return sira.get(String(v));
    }
    return v;
  };
  const yalnizArtis = (alt) => {
    if (!alt || typeof alt !== "object") return null;
    const o = {}; Object.keys(alt).forEach((k) => { if (alt[k] && alt[k].artis != null) o[k] = alt[k].artis; });
    return Object.keys(o).length ? o : null;
  };
  const kopya = { ...(yuk || {}) };
  if ("alt" in kopya) kopya.alt = yalnizArtis(kopya.alt);
  if (kopya.bagli && typeof kopya.bagli === "object" && "alt" in kopya.bagli) kopya.bagli = { ...kopya.bagli, alt: yalnizArtis(kopya.bagli.alt) };
  const s = JSON.stringify(duz(kopya));
  let h1 = 0x811c9dc5, h2 = 0x01000193;   // iki FNV-1a turu: 64 bitlik iz, metin defterde tutulmaz
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; }
  return `${s.length}:${h1.toString(36)}:${h2.toString(36)}`;
}
function fisDogrulamalariOku() {
  try { const d = JSON.parse(window.localStorage.getItem(FIS_DOGRULAMA_ANAHTAR) || "[]"); return Array.isArray(d) ? d : []; } catch (e) { return []; }
}
function fisDogrulamaYaz(liste) {
  try { window.localStorage.setItem(FIS_DOGRULAMA_ANAHTAR, JSON.stringify(liste.slice(-50))); } catch (e) { /* depo yoksa bildirim de yok */ }
}
function fisDogrulamaEkle(g) {
  const liste = fisDogrulamalariOku().filter((x) => x && x.istek !== g.istek);
  fisDogrulamaYaz([...liste, { ...g, zaman: Date.now() }]);
}
function fisDogrulamaSil(istek) { fisDogrulamaYaz(fisDogrulamalariOku().filter((x) => x && x.istek !== istek)); }
function fisIslemEtiketi(yuk) {
  const f = (yuk && yuk.fis) || {};
  return [f.tur, f.cariUnvan || f.cariAd || "", f.tutar != null ? `${f.tutar} ${f.paraBirimi || ""}`.trim() : ""].filter(Boolean).join(" · ") || "fiş";
}
// Çağıran yükü kurduktan HEMEN sonra (istek kimliğini başka bir yere — onarım defteri vb. — yazmadan önce) çağırır; `fisKesGonder` de
// çağırır (iki kez çağrılması zararsız). Sonucu belirsiz, aynı içerikte bir girdi varsa yükün kimliği onunkiyle değiştirilir.
function fisIstegiYenidenKullan(yuk) {
  if (!yuk || !yuk.istek) return yuk;
  const iz = fisParmakIzi(yuk);
  const g = fisDogrulamalariOku().find((x) => x && x.parmak === iz && !x.ret && x.istek !== yuk.istek);
  if (g) {
    gunlukYaz(`Sonucu doğrulanmamış işlem yeniden denendi — aynı işlem kimliği kullanılıyor (${g.istek}); ikinci kayıt açılmaz`, "fis", { istek: g.istek, yeni: yuk.istek });
    yuk.istek = g.istek;
  }
  return yuk;
}
// Sonuç belirsiz / sunucuda var — `e.message` kullanıcıya gösterilecek TAM metindir (çağıran olduğu gibi gösterir).
function fisSonucHatasi(tur, istek, mesaj, ek) {
  const e = new Error(mesaj);
  e.fisSonucu = tur; e.istek = istek;
  if (tur === "belirsiz") e.sonucBelirsiz = true;
  if (tur === "var") e.sunucudaVar = (ek && ek.fisNo) || true;
  return e;
}
// ÇAĞIRANIN İLETİSİ — dört yol (tahsilat / para fişi, stok fişi, cari fişi, üretim teslimi, sipariş teslimi) ve İşi Ver aynı metni kullanır.
// `etiket` "Tahsilat", "Teslim", "Fiş"… Kesin ret (sunucu yanıt verdi): eski metin — doğru, çünkü işlem geri alındı.
function fisKayitHataMetni(etiket, e) {
  const ham = String((e && e.message) || e).slice(0, 220);
  // Belirsiz / sunucuda var iletisi 078'in kendi kurduğu tam metindir (aynı-kimlik notu sonda) — kırpılmaz.
  if (e && e.sonucBelirsiz) return `${etiket}: Sonuç doğrulanamadı; yeniden kayıt girmeyin. ${String(e.message).slice(0, 600)}`;
  if (e && e.sunucudaVar) return `${etiket} sunucuda KAYDEDİLDİ — yeniden girmeyin. ${ham}`;
  return `${etiket} kaydedilemedi — hiçbir değişiklik yapılmadı (${ham.slice(0, 160)})`;
}
const FIS_AYNI_KIMLIK_NOTU = "Aynı işlemi yeniden denerseniz aynı işlem kimliğiyle gönderilir; ikinci kayıt açılmaz.";
async function fisSonucunuDogrula(yuk, rezSecenek, hata) {
  const istek = yuk.istek;
  const etiket = fisIslemEtiketi(yuk);
  const parmak = fisParmakIzi(yuk);
  const bekle = fisDogrulamaBekleme();
  let kayit, okundu = false;
  for (let i = 0; i < bekle.length; i++) {
    await new Promise((r) => setTimeout(r, bekle[i]));
    try { kayit = await fisIstekKaydi(istek); okundu = true; } catch (e) { okundu = false; kayit = null; break; }
    if (kayit) break;
  }
  if (!okundu) {
    fisDogrulamaEkle({ istek, etiket, parmak });
    throw fisSonucHatasi("belirsiz", istek, `Bağlantı koptu, sunucu yanıtı gelmedi ve sonuç sunucudan okunamadı. Bağlantı gelince bu işlem `
      + `kimliğiyle kontrol edilip sonuç bildirilecek. ${FIS_AYNI_KIMLIK_NOTU} (${String((hata && hata.message) || hata).slice(0, 80)})`);
  }
  // Fiş VAR (işlenmiş, yanıtı kaybolmuş) ya da YOK (ulaşmamış YA DA hâlâ işleniyor): ikisinde de AYNI yük AYNI kimlikle bir kez daha gönderilir.
  // Var → `zatenVar` (yazmaz). Yok → `fis_kes` kilidi ilk isteği bekler; ilk istek işlendiyse `zatenVar`, işlenmediyse şimdi yazar.
  let r;
  try { r = await fisKesGonderTek(yuk, rezSecenek); }
  catch (e) {
    if (kayit) {
      fisDogrulamaSil(istek);
      throw fisSonucHatasi("var", istek, `Fiş ${kayit.id} sunucuda var ama ayrıntısı alınamadı; ekran yenilenince görünür.`, { fisNo: kayit.id });
    }
    if (fisSonucuBelirsizMi(e)) {
      fisDogrulamaEkle({ istek, etiket, parmak });
      throw fisSonucHatasi("belirsiz", istek, `Bağlantı koptu; bu işlem kimliğiyle sunucuda henüz kayıt görünmüyor — istek ulaşmamış ya da `
        + `hâlâ işleniyor olabilir — ve yeniden gönderim de yanıt almadı. Bağlantı gelince aynı kimlikle kontrol edilip sonuç bildirilecek. `
        + FIS_AYNI_KIMLIK_NOTU);
    }
    // Sunucu yeniden gönderimi REDDETTİ (kilidin arkasında, fiş yokken): kesin ret. Gecikmiş ilk istek ihtimaline karşı 10 dk izlenir.
    fisDogrulamaEkle({ istek, etiket, parmak, ret: true });
    throw e;
  }
  fisDogrulamaSil(istek);
  gunlukYaz(`Bağlantı koptu — ${etiket} sunucuda doğrulandı (${r.fisNo}, aynı işlem kimliği${kayit ? "" : "; okumada henüz görünmüyordu, yeniden gönderimle kesinleşti"}${r.zatenVar ? ", ilk istek işlenmişti" : ", şimdi yazıldı"})`,
    "fis", { fisNo: r.fisNo, istek });
  return { ...r, dogrulandi: true };
}
// SONRADAN DOĞRULAMA TURU — 100 bağlantı gelince ve dakikada bir çağırır. `bildir(metin)` kullanıcı iletisi. Okunamayan girdi kalır.
// Bulunamayan girdi için "ulaşmadı" DENMEZ: bir kez "henüz bulunamadı" bildirilir, girdi korunur (yeniden deneme aynı kimliği alsın diye).
// Yeniden gönderimi reddedilmiş girdi (`ret`) sessizce 10 dk izlenir; kayıtlı çıkarsa bildirilir.
let _fisDogrulamaSuruyor = false;
async function belirsizFisleriDenetle(bildir) {
  if (_fisDogrulamaSuruyor || !supabaseAcikMi()) return;
  if (bekleyenGonderimKapaliMi()) return;   // 1.744.926 (049): defter bu oturum kullanıcısının değilse doğrulanmaz, bildirilmez
  const liste = fisDogrulamalariOku();
  if (!liste.length) return;
  _fisDogrulamaSuruyor = true;
  try {
    for (const g of liste) {
      let kayit;
      try { kayit = await fisIstekKaydi(g.istek); } catch (e) { continue; }
      if (kayit) {
        fisDogrulamaSil(g.istek);
        bildir(`Bağlantı kopmadan önce gönderilen işlem sunucuda KAYITLI: ${g.etiket} → fiş ${kayit.id}${kayit.iptal ? " (iptal edilmiş)" : ""}. Yeniden girmeyin.`);
        gunlukYaz(`Sonuç doğrulandı: ${g.etiket} sunucuda kayıtlı (${kayit.id})`, "fis", { fisNo: kayit.id, istek: g.istek });
        continue;
      }
      const yas = Date.now() - (g.zaman || 0);
      if (g.ret) { if (yas > FIS_RET_IZLEME_MS) fisDogrulamaSil(g.istek); continue; }
      if (yas > FIS_BELIRSIZ_OMUR_MS) { fisDogrulamaSil(g.istek); continue; }
      if (!g.bildirildi) {
        fisDogrulamaYaz(fisDogrulamalariOku().map((x) => (x && x.istek === g.istek ? { ...x, bildirildi: true } : x)));
        bildir(`Bağlantı kopmadan önce gönderilen işlem sunucuda HENÜZ BULUNAMADI: ${g.etiket}. İstek ulaşmamış ya da hâlâ işleniyor olabilir; `
          + `sonuç kesin değil, izlenmeye devam ediyor. ${FIS_AYNI_KIMLIK_NOTU}`);
        gunlukYaz(`Sonuç henüz bulunamadı: ${g.etiket} (kesin değil, izleniyor)`, "fis", { istek: g.istek });
      }
    }
  } finally { _fisDogrulamaSuruyor = false; }
}
async function fisKesGonder(yuk, rezSecenek) {
  fisIstegiYenidenKullan(yuk);
  let r;
  try { r = await fisKesGonderTek(yuk, rezSecenek); }
  catch (e) {
    if (!fisSonucuBelirsizMi(e) || !yuk || !yuk.istek) throw e;
    return fisSonucunuDogrula(yuk, rezSecenek, e);
  }
  if (yuk && yuk.istek) fisDogrulamaSil(yuk.istek);   // yanıt geldi: belirsiz girdi (varsa, aynı kimlikle yeniden deneme) çözüldü
  return r;
}
async function fisKesGonderTek(yuk, rezSecenek) {
  // KİMLİK KAPISI (v1.744.55): yeni varyant açacak bir satırın kimliği belirsiz / okunamıyor / pasifse fiş HİÇ gönderilmez.
  const stokSatirlari = (y) => [...((((y || {}).stok || {}).satirlar) || []), ...(((((y || {}).bagli || {}).stok || {}).satirlar) || [])];
  const hatali = stokSatirlari(yuk).find((s) => s && s._kimlikHatasi);
  if (hatali) throw new Error(hatali._kimlikHatasi);
  // D1 KAPISI (E-8, yukarıda): eski stok fişi gönderilmez.
  const d1 = eskiYolFisiD1Engeli(yuk);
  if (d1) throw new Error(d1);
  // EMİR KAPISI (v1.744.58): reçeteye bağlı tüketim, üretim emri sunucuya kaydedilmeden gönderilmez (030 `receteBagiEmriBekle`).
  await receteBagiEmriBekle(stokSatirlari(yuk));
  const rez = rezSecenek && Array.isArray(rezSecenek.rez) && rezSecenek.rez.length ? rezSecenek.rez : null;
  if (rez) {
    try {
      const r = await supabaseIstek("rpc/fis_kes_rez", { method: "POST", body: JSON.stringify({ p: {
        ...yuk, rez: rezFarkYuku(rez), rezFisler: (rezSecenek.rezFisler || []).filter(Boolean), istemci: fisIstemciBilgisi() } }) });
      if (!r || !r.fisNo) throw new Error("Sunucu fiş numarası döndürmedi");
      _rezSunucuYolu = true;
      fisKarsilananDuzeltmeBildir(r, "fis_kes");
      return r;
    } catch (e) {
      if (!sunucuIslevYokMu(e, "fis_kes_rez")) throw e;
      _rezSunucuYolu = false;   // 178 yok (şu an): 1.744.229 yolu (aşağıda); sonraki teslim yine dener
    }
  }
  const r = await supabaseIstek("rpc/fis_kes", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || !r.fisNo) throw new Error("Sunucu fiş numarası döndürmedi");
  fisKarsilananDuzeltmeBildir(r, "fis_kes");
  return r;
}
// ÜRETİM TESLİMİ GERİ ALMA — toplu iptal (100 geri al). `rez`: istemcinin rezervasyon iadesi farkı. 178 varsa `fis_iptal_rez`: izi olan fişin
// (178'den sonra kesilmiş) rezervasyonu sunucuda tam uygulanan kadar geri alınır, istemcinin farkı yalnız izi olmayan eski fişte doğrulanıp
// uygulanır; yanıtta `rez` satırları. Yoksa bugünkü `fis_iptal_toplu` (rezervasyon ayrı yazılır).
// 1.744.256 (yayın öncesi madde 1): "işlev yok" yanıtında, iade edilecek rezervasyon VARSA eski yola düşmeden önce 178'in veritabanında
// kurulu olup olmadığı okunur (`rezKorumaKuruluMu`). 178 kurulduğu an `rez_tuketilen_koru` REST'le gelen tuketileni yok sayar; ama PostgREST'in
// şema önbelleği `fis_iptal_rez`i birkaç saniye sonra görür. O pencerede eski yol fişi iptal eder, iade REST'le gider ve sessizce kaybolurdu
// (zincir G5, önce: tük 1 kaldı) — iptal edilmiş izsiz fişin iadesini sonradan uygulayacak bir sunucu yolu da yoktur. Artık bu durumda geri
// alma HİÇ yapılmaz (hiçbir şey yazılmadı), kullanıcıya "birkaç saniye sonra yeniden deneyin" denir; şema yenilenince `fis_iptal_rez` iadeyi
// iptalle aynı işlemde uygular. Koruma kurulu değilse (178 yok ya da geri alındı — geri alma `rez_tuketim_kurulum`u boşaltır) eski yol güvenli:
// REST iadesi tutar. Okunamazsa da durulur (bilinmeyen durumda iade riske atılmaz). İade yoksa (rez boş) okuma yapılmaz, eski yol.
const REZ_SEMA_PENCERESI = "Sunucu güncelleniyor (rezervasyon paketi yeni kuruldu, sunucu arayüzü henüz tanımıyor) — birkaç saniye sonra yeniden deneyin. Hiçbir değişiklik yapılmadı";
async function rezKorumaKuruluMu() {
  const r = await supabaseIstek("stk_ayar?id=eq.tekil&select=*");
  if (!Array.isArray(r)) throw new Error("sunucu ayarı okunamadı");
  return !!(r[0] && r[0].rez_tuketim_kurulum);
}
async function fisIptalTopluGonder({ fisler, sebep, alt, rez }) {
  const p = { fisler, sebep: sebep || null, alt: alt || null };
  {   // 1.744.247: her iptalde denenir (yukarıdaki PAKET DEĞİŞİMİ notu)
    try {
      const r = await supabaseIstek("rpc/fis_iptal_rez", { method: "POST", body: JSON.stringify({ p: { ...p, rez: rezFarkYuku(rez) } }) });
      _rezSunucuYolu = true;
      return r;
    } catch (e) {
      if (!sunucuIslevYokMu(e, "fis_iptal_rez")) throw e;
      _rezSunucuYolu = false;
      if (rezFarkYuku(rez).some((x) => Math.abs((Number(x.sonra) || 0) - (Number(x.once) || 0)) >= 1e-9)) {
        let kurulu;
        try { kurulu = await rezKorumaKuruluMu(); } catch (x) { throw new Error(`${REZ_SEMA_PENCERESI} (178 durumu okunamadı: ${String((x && x.message) || x).slice(0, 80)})`); }
        if (kurulu) throw new Error(REZ_SEMA_PENCERESI);
      }
    }
  }
  return supabaseIstek("rpc/fis_iptal_toplu", { method: "POST", body: JSON.stringify({ p }) });
}
// GERİ ALMA İADESİ ETKİLİ Mİ (1.744.256, yayın öncesi madde 1 — ikinci kat): iptal eski yoldan (`fis_iptal_toplu`) gittiyse iade REST'le yazılır.
// Okuma ile REST yazması arasında 178 kurulursa (dar yarış) koruma iadeyi yok sayar; bu yüzden yazma indikten sonra sunucu okunur: farkı olan
// satır hâlâ `önce`deyse iade İŞLENMEDİ → satır inceleme şeridine (REZ178, yerel hâl saklı) ve günlüğe; sessiz kayıp yok. Başka bir değerde
// (başka cihaz değiştirdi) ya da silinmişse dokunulmaz (`rezYazmasiEtkiliMi` ile aynı kural). Döner: işlenmeyen satır sayısı (okunamazsa null).
async function rezIadesiniDogrula(yazim, fark, liste, etiket) {
  const f = (fark || []).filter((x) => x && x.id != null && Math.abs((Number(x.sonra) || 0) - (Number(x.once) || 0)) >= 1e-9);
  if (!f.length) return 0;
  let r; try { r = await yazim; } catch (e) { return null; }
  if (!r || r.ok === false || r.bulut === false) return null;   // yazma inmedi: bekleyen defter (bekleyenRezYazVeDogrula) denetler
  let satirlar;
  try {
    const idler = f.map((x) => encodeURIComponent(`"${String(x.id).replace(/"/g, '\\"')}"`)).join(",");
    satirlar = await supabaseIstek(`stok_rezervasyonlari?id=in.(${idler})&select=id,tuketilen`);
  } catch (e) { return null; }
  if (!Array.isArray(satirlar)) return null;
  const sunucu = new Map(satirlar.map((x) => [String(x.id), Number(x.tuketilen) || 0]));
  let n = 0;
  f.forEach((x) => {
    const id = String(x.id);
    if (!sunucu.has(id) || Math.abs(sunucu.get(id) - (Number(x.once) || 0)) >= 1e-6) return;
    const y = (liste || []).find((k) => k && String(k.id) === id) || null;
    const sebep = `Geri alma iadesi sunucuya işlenmedi: bu cihazda ${Number(x.sonra) || 0}, sunucuda ${sunucu.get(id)} (${(y && (y.urunAd || y.urunId)) || ""} · ${etiket || ""}). Fiş iptal edildi ama rezervasyon koruması (178) REST iadesini yok saydı — elle incelenmeli.`;
    incelemeEkle("stok_rezervasyonlari", id, { kod: "REZ178", sebep, anahtar: "stokrez:data", kayit: y });
    gunlukYaz(`Geri alma iadesi sunucuya işlenmedi (178 koruması): ${id} — inceleme gerekiyor`, "guvenlik",
      { tablo: "stok_rezervasyonlari", satir: id, once: Number(x.once) || 0, sonra: Number(x.sonra) || 0, sunucu: sunucu.get(id), etiket: etiket || null });
    n += 1;
  });
  return n;
}
// REZERVASYON FARKI SUNUCUDA, FİŞTEN SONRA (1.744.247): fiş 178'siz yoldan (`fis_kes`) kesildiyse fark önce `rez_tuketim_tamamla`ya gider —
// 178 o an kuruluysa fişin satırlarıyla doğrulanıp uygulanır (aynı istek / zaten uygulanmış değer ikinci kez eklenmez, 178 §tamamla), yanıt
// { fisNo, rez } ya da { zatenUygulandi, rez }. İşlev yoksa ya da yanıt onay değilse null (çağıran REST yazmasına döner). Başka hata fırlatılır: açılış defteri
// girdisi kalır, 079'daki tur yeniden dener. `rezFisler`: aynı iş vermenin önceki fişleri (080).
async function rezTuketimTamamlaGonder(istek, rez, rezFisler) {
  try {
    const r = await supabaseIstek("rpc/rez_tuketim_tamamla", { method: "POST", body: JSON.stringify({ p: {
      istek, rez: rezFarkYuku(rez), rezFisler: (rezFisler || []).filter(Boolean) } }) });
    // YANIT ONAY MI (1.744.247, tam koşu `ara-proses`): yalnız `rez` satırı taşıyan yanıt (uygulandı / zaten uygulanmış) sunucunun tüketimi
    // ÜSTLENDİĞİNİ söyler; çağıran o satırları yerele birleştirir ve defter girdisini siler. Fiş iptal edilmişse ({ iptal }) uygulanacak
    // bir şey yoktur (yerel liste farkı hiç almadı) → boş `rez`. Başka her biçim ({ fisYok }, boş / beklenmeyen gövde) ONAY DEĞİLDİR: eskiden
    // `r || {}` dönüyordu, çağıran girdiyi silip yerel listeyi hiç güncellemiyordu (sahte sunucuda poşet 3/3 yerine 0/3 kaldı; gerçek
    // sunucuda `fisYok` aynı sessiz kayba yol açardı). Artık null → çağıran REST yazmasına döner, girdi yazma ETKİLİ olana dek kalır.
    if (r && Array.isArray(r.rez)) { _rezSunucuYolu = true; return r; }
    if (r && r.iptal) { _rezSunucuYolu = true; return { ...r, rez: [] }; }
    return null;
  } catch (e) {
    if (!sunucuIslevYokMu(e, "rez_tuketim_tamamla")) throw e;
    _rezSunucuYolu = false;
    return null;
  }
}
// REZERVASYON YAZMASI ETKİLİ Mİ (1.744.247, açılış defteri girdisi silinmeden önce): REST yazması sunucuya ULAŞTI diye tüketim yazılmış
// sayılmaz. 178 kurulduğu an `rez_tuketilen_koru` tetikleyicisi (veritabanında, hemen) REST'le gelen tuketileni sessizce eski bırakır; ama
// PostgREST'in şema önbelleği yeni işlevleri (`fis_kes_rez`, `rez_tuketim_tamamla`) birkaç saniye sonra görür — o pencerede istemci 404
// alıp REST'e döner, yazma "iner", değer değişmez. Girdi o an silinseydi tüketim kaybolurdu (yerel sınamada köprünün şema önbelleği
// yenilenmeyince G1'de görüldü). Bu yüzden yazmadan sonra satırlar sunucudan okunur: farkı olan (önce ≠ sonra) bir satır hâlâ `önce`
// değerindeyse yazma ETKİSİZ → false, girdi kalır, 079 turu `rez_tuketim_tamamla`yı yeniden dener (o satırı "önce"de bulur, uygular). Satır
// `sonra`daysa ya da başka bir değerdeyse (başka cihaz değiştirdi — ezilmez) ya da silinmişse → true. Okunamazsa false (sonraki tur).
async function rezYazmasiEtkiliMi(fark) {
  const f = (fark || []).filter((x) => x && x.id != null && Math.abs((Number(x.sonra) || 0) - (Number(x.once) || 0)) >= 1e-9);
  if (!f.length) return true;
  const liste = [...new Set(f.map((x) => String(x.id)))].map((x) => encodeURIComponent(`"${x.replace(/"/g, '\\"')}"`)).join(",");
  let satirlar;
  try { satirlar = await supabaseIstek(`stok_rezervasyonlari?id=in.(${liste})&select=id,tuketilen`); } catch (e) { return false; }
  if (!Array.isArray(satirlar)) return false;
  const m = new Map(satirlar.map((r) => [String(r.id), Number(r.tuketilen) || 0]));
  return f.every((x) => !m.has(String(x.id)) || Math.abs(m.get(String(x.id)) - (Number(x.once) || 0)) >= 1e-6);
}
// BEKLEYEN REZERVASYON YAZMASI + TÜKETİM DOĞRULAMASI (v1.744.247, kapı sınaması K2 / K4). Eski cihazın (≤ 1.744.238) teslimi fişi
// sunucuya yazdı ama rezervasyon tüketimini taşıyan REST yazması sürüm kapısına takıldı (AT001) ya da ağda düştü; cihaz SONRA
// güncellendi ve o arada 178 kuruldu. Bekleyen yazma iner, ama 178'in koruması (`rez_tuketilen_koru`) REST'le gelen tüketileni YOK
// SAYAR — hata dönmez, kayıt defterden silinir, tüketim sessizce kaybolurdu (ihtiyaç ve ayrılmış fazla). Fişsiz bir tüketimi sunucuya
// işlemenin güvenli yolu yok (hangi fişin olduğu kayıtta yazmıyor; isimden / zamandan tahmin edilmez), bu yüzden kendiliğinden
// DÜZELTİLMEZ: yazma indikten sonra gönderilen satırların sunucudaki tüketileni okunur; farklıysa satır İNCELEME'ye alınır (şerit,
// yerel hâl `kayit` olarak saklanır, günlüğe yazılır) — kayıt kaybolmaz, çift de yazılmaz, insan karar verir.
// İstisna: satırın teslim onarım kaydı varsa (025 `bekleyen:rezTuketim`) tüketim oradan fişle tamamlanır — işaretlenmez.
// Sunucu okunamazsa sessiz geçilir (yazma başarılı; doğrulama sonraki fırsata kalmaz — sınır, 182 §3).
async function bekleyenRezYazVeDogrula(liste) {
  const defter = ((bekleyenKayitlariOku() || {}).stok_rezervasyonlari || {}).ana || {};
  const onarimda = new Set(rezTuketimOnarimlariOku().flatMap((g) => (g.fark || []).map((x) => String(x.id))));
  const gonderilen = (liste || []).filter((r) => r && r.id != null && defter[String(r.id)] && !onarimda.has(String(r.id)));
  const r = await tabloYaz("stokrez:data", "stok_rezervasyonlari", liste);
  if (!r || r.ok === false || r.bulut === false || !gonderilen.length) return r;
  let satirlar;
  try {
    const liste2 = gonderilen.map((x) => encodeURIComponent(`"${String(x.id).replace(/"/g, '\\"')}"`)).join(",");
    satirlar = await supabaseIstek(`stok_rezervasyonlari?id=in.(${liste2})&select=id,tuketilen`);
  } catch (e) { return r; }
  if (!Array.isArray(satirlar)) return r;
  const sunucu = new Map(satirlar.map((x) => [String(x.id), Number(x.tuketilen) || 0]));
  gonderilen.forEach((y) => {
    const id = String(y.id);
    if (!sunucu.has(id) || Math.abs(sunucu.get(id) - (Number(y.tuketilen) || 0)) < 1e-6) return;
    const sebep = `Rezervasyon tüketimi sunucuya işlenmedi: bu cihazda ${Number(y.tuketilen) || 0}, sunucuda ${sunucu.get(id)} (${y.urunAd || y.urunId || ""} · ${y.uretimNo || ""}). Sunucu tüketimi yalnız fişle kabul ediyor; bu kayıt güncellemeden önce bekleyen eski bir yazma — elle incelenmeli.`;
    incelemeEkle("stok_rezervasyonlari", id, { kod: "REZ178", sebep, anahtar: "stokrez:data", kayit: y });
    gunlukYaz(`Rezervasyon tüketimi sunucuya işlenmedi (178 koruması): ${id} — inceleme gerekiyor`, "guvenlik",
      { tablo: "stok_rezervasyonlari", satir: id, yerel: Number(y.tuketilen) || 0, sunucu: sunucu.get(id), uretimNo: y.uretimNo || null });
  });
  return r;
}

// TOPLU İPTAL YANITI "HİÇBİR ŞEY DEĞİŞMEDİ" Mİ (v1.744.41, saf): `fis_iptal_toplu` → { fisler: [{ fisNo, zatenIptal, … }] }. Bütün
// fişler çağrıdan ÖNCE iptaldiyse true (boş / tanınmayan yanıt → false: eski sunucu, olağan yol).
function fisIptalHepsiZatenIptal(yanit) {
  const f = yanit && Array.isArray(yanit.fisler) ? yanit.fisler : null;
  return !!f && f.length > 0 && f.every((x) => x && x.zatenIptal === true);
}

// ÜRETİM ADIMI SUNUCUDA GEÇERLİ BİR FİŞTE Mİ (v1.744.41): geri almanın sonucu FİŞ üzerinden doğrulanır — ara proseste atama satırı yok,
// atamalı adımda da atama ile fiş tutarsız olabilir (B4 / B5 öncesi sunucu). `adlar`: adımın satır adları (079 `uretimFisAdlari`).
// Döner: true (iptal edilmemiş bir fişte bu adımın iptal edilmemiş satırı var) · false (yok) · null (okunamadı — çağıran "bilinmiyor" sayar).
async function uretimAdimiSunucudaGecerliMi(uretimId, adlar) {
  try {
    const fisler = await supabaseIstek(`stk_fis?uretim_id=eq.${encodeURIComponent(uretimId)}&iptal=eq.false&select=id,aile`);
    if (!Array.isArray(fisler)) return null;
    if (fisler.length === 0) return false;
    const liste = fisler.map((f) => encodeURIComponent(`"${String(f.id).replace(/"/g, '\\"')}"`)).join(",");
    const kume = new Set(adlar || []);
    // ESKİ STOK TABLOSU BOŞ YANIT VERİR (1.744.976; sunucu M19 V-3): `stk_hareket` okuması herkese 200 + 0 satır döner (satır kuralı
    // using(false)) — boş yanıt "bu fişin stok satırı yok" kanıtı DEĞİL. Geçerli (iptal olmayan) stok ailesi fişi varken satırları
    // okunamıyorsa adın bu fişte olup olmadığı bilinemez → `false` ("geçerli fiş yok", geri alma yapılmış sayılır) yerine `null`
    // (doğrulanamadı: 100 BAYAT yolu değişiklik yapmaz, ekranı sunucu hâline getirir). Para fişi cari satırıyla doğrulanır (aşağıda).
    const stokAilesiVar = fisler.some((f) => f && f.aile != null && f.aile !== "para");
    const yok = () => (stokAilesiVar ? null : false);
    for (const tablo of ["stk_hareket", "car_hareket"]) {
      let satirlar;
      try {
        satirlar = await supabaseIstek(`${tablo}?fis_id=in.(${liste})&select=ek,iptal`);
      } catch (e) {
        // CARİ TUTAR GİZLİLİĞİ AÇIK (7b-1, 937): sunucu M7b1-cari car_hareket'in `ek` sütun hakkını kaldırır → bu okuma Yönetici
        // dahil 42501 alır ve geri alma "doğrulanamadı" (null) sanılırdı — yetkili kullanıcıda bile geri alma ekranı bozuluyordu.
        // Aynı satırlar maskeli işlevle okunur: `cari_hareketleri_oku` iptal olmayanları döner, `ek.uretimFisAdi` güvenli listede
        // (mg__cari_ek_guvenli) olduğundan tutarı görmeyene de kalır; fiş bağı `fis_no` (sunucu fişinde no = stk_fis.id). Tutar /
        // açıklama hiç kullanılmaz. Seçim: tablo süzgeçsiz sayfalı okunur (işlev cari / fiş süzgeci almıyor; bu yol yalnız üretim
        // adımı geri almada ve yalnız sütun reddinde koşar — yeni sunucu işlevi açılmadı).
        if (tablo !== "car_hareket" || !/42501|permission denied/i.test(String((e && e.message) || e))) throw e;
        const fisKume = new Set(fisler.map((f) => String(f.id)));
        const hepsi = await maskeliTumSatirlar("cari_hareketleri", "");
        return hepsi.some((h) => h && fisKume.has(String(h.fis_no || "")) && h.ek && kume.has(h.ek.uretimFisAdi)) ? true : yok();
      }
      if (!Array.isArray(satirlar)) return null;
      if (satirlar.some((h) => h && !h.iptal && h.ek && kume.has(h.ek.uretimFisAdi))) return true;
    }
    return yok();
  } catch (e) { return null; }
}

async function fisIptalGonder(no, sebep, alt) {
  const r = await supabaseIstek("rpc/fis_iptal", { method: "POST", body: JSON.stringify({ p: { no, sebep: sebep || null, ...(alt ? { alt } : {}), istemci: fisIstemciBilgisi() } }) });
  fisKarsilananDuzeltmeBildir(r, "fis_iptal");
  return r;
}

// SUNUCUNUN KARŞILANANI (v1.743.0, F1 — karşılananın tek yazarı sunucu): fis_kes / fis_iptal yanıtındaki `kalemler`
// ([{ id, karsilanan }]) yerel siparişlere işlenir. Yerel hesap (081 `Math.min(miktar, …)`, 079 fisGeriAl) yalnız ESKİ sunucuda
// (yanıtta `kalemler` yok) geçerli kalır: o zaman liste aynen döner. Miktarı aşan teslimde sunucu kırpmaz (24 / 20) — teslimi
// yapan cihaz da yenilemeden 24'ü görür. Saf; değişiklik yoksa aynı dizi döner.
function fisKesKalemleriUygula(siparisler, kalemler) {
  if (!Array.isArray(siparisler) || !Array.isArray(kalemler) || kalemler.length === 0) return siparisler;
  const deger = new Map(kalemler.filter((k) => k && k.id != null).map((k) => [String(k.id), Number(k.karsilanan) || 0]));
  let degisti = false;
  const sonuc = siparisler.map((s) => {
    if (!s || !Array.isArray(s.kalemler)) return s;
    let d = false;
    const kalemler2 = s.kalemler.map((k) => {
      if (!k || !deger.has(String(k.id))) return k;
      const v = deger.get(String(k.id));
      if ((k.karsilanan || 0) === v) return k;
      d = true;
      return { ...k, karsilanan: v };
    });
    if (!d) return s;
    degisti = true;
    return { ...s, kalemler: kalemler2 };
  });
  return degisti ? sonuc : siparisler;
}
// ÖNCEDEN VAR OLAN FARKIN DEĞİŞMESİ (kullanıcı kararı 1 Kasım, 2): sunucu bir kalemin hareketlerle uyuşmayan karşılananını bu
// işlemde düzelttiyse (ya da hayaleti koruyup değişimi eklediyse) yanıtta `karsilananDuzeltme` gelir — günlüğe düşer (sunucuda da
// fis_karsilanan_iz + gece denetimi). Kullanıcıyı işlem anında durdurmaz.
function fisKarsilananDuzeltmeBildir(r, islem) {
  const liste = (r && Array.isArray(r.karsilananDuzeltme)) ? r.karsilananDuzeltme : [];
  if (!liste.length || typeof gunlukYaz !== "function") return;
  gunlukYaz(`Karşılanan düzeltildi (${r.fisNo || "?"}): ${liste.map((x) => `${x.id} ${x.onceki} → ${x.yeni}${x.tur === "hayalet_korundu" ? " (hareketsiz önceki değer korundu)" : ""}`).join(" · ")}`,
    "siparis", { fisNo: r.fisNo || null, islem, duzeltme: liste });
}

// ---- Fark tabanı (025 `_sonHal`) — sunucuya yazılmış kayıtlar "buluttaki hâl" olarak işaretlenir ----
// `eskiler` / `yeniler`: etkilenen ana kayıtların (ürün, cari, sipariş) önceki ve yeni hâli. Eskinin alt satırları tabandan
// çıkar, yeninin alt satırları girer; ana kayıt `anaDahil` ise o da (değilse ana satırın farkı bugünkü yoldan gider —
// siparişin durumu gibi). Biçim `tabloBaslangicTam` ile birebir aynı (`__k` + `id`), yoksa her satır "değişmiş" görünür.
function fisKesTabaniKur(tablo, eskiler, yeniler, { anaDahil = true } = {}) {
  const sema = TABLO_SEMA[tablo];
  if (!_sonHal[tablo]) return;   // taban hiç kurulmamış (açılış bitmedi) — dokunma
  if (anaDahil) (yeniler || []).forEach((k) => { if (k && k.id !== undefined) _sonHal[tablo].set(k.id, JSON.stringify(k)); });
  ((sema && sema.cocuklar) || []).forEach((cocuk) => {
    const ad = `${tablo}::${cocuk.tablo}`;
    if (!_sonHal[ad]) return;
    (eskiler || []).forEach((k) => { if (k) cocuk.cikar(k).forEach((c) => _sonHal[ad].delete(cocuk.anahtar(c))); });
    (yeniler || []).forEach((k) => {
      if (!k) return;
      cocuk.cikar(k).forEach((c) => { const anahtar = cocuk.anahtar(c); _sonHal[ad].set(anahtar, JSON.stringify({ ...c, __k: anahtar, id: anahtar })); });
    });
  });
}
// SUNUCUDA İPTAL EDİLMİŞ SATIRLAR tabandan çıkar (v1.733.0): ekrandan kalkan satır, yazma katmanına "silinmiş" görünüp eski
// yoldan bir daha gönderilmesin (fis_iptal zaten iptal etti; kurallar açılınca o silme reddedilir). Aynı yazmadaki öteki
// farklar (eski usul satırlar, ana kayıt) bugünkü yoldan gitmeye devam eder.
function fisKesTabandanCikar(tablo, cocukTablo, anahtarlar) {
  const m = _sonHal[`${tablo}::${cocukTablo}`];
  if (!m) return;
  (anahtarlar || []).forEach((k) => m.delete(k));
}
// SUNUCUNUN SİLDİĞİ ANA KAYIT tabandan çıkar (v1.744.221, plan geri al): kayıt ve alt satırları (atamalar) sunucuda tek işlemde silindi;
// yazma katmanı ekrandan kalkan kaydı "silinecek" sanıp eski yoldan bir daha silmeye çalışmasın.
function fisKesTabandanSil(tablo, eskiler) {
  const sema = TABLO_SEMA[tablo];
  if (!_sonHal[tablo]) return;
  // Sürüm de unutulur (040 silinen ana kayıtla aynı kural): kimlik yeniden yazılırsa güncelleme değil ekleme gitsin.
  (eskiler || []).forEach((k) => { if (k && k.id !== undefined) { _sonHal[tablo].delete(k.id); if (_surumler[tablo]) _surumler[tablo].delete(k.id); } });
  ((sema && sema.cocuklar) || []).forEach((cocuk) => {
    const m = _sonHal[`${tablo}::${cocuk.tablo}`];
    if (!m) return;
    (eskiler || []).forEach((k) => { if (k) cocuk.cikar(k).forEach((c) => m.delete(cocuk.anahtar(c))); });
  });
}
// YALNIZ SUNUCUNUN YAZDIĞI KALEMLER tabana (v1.744.221): siparişin bütün kalemleri değil — öteki kalemlerde bekleyen (henüz gönderilmemiş)
// yerel değişiklik varsa tabana "gitti" diye yazılıp kaybolmasın. Satır biçimi yazma katmanıyla aynı (`cikar`, sıra dahil).
// YALNIZ PLAN ALANLARI (kapanış — bayat ekran): sunucu kalemde yalnız miktar + planlama bağını yazar. Taban satırı = ÖNCEKİ taban satırı
// (sunucunun bu işlemden önceki hâli hakkındaki en iyi bilgimiz) + bu iki alan; bölünen yeni kalem = kaynağın önceki taban satırı + kimlik /
// miktar / sıra, bağ boş, karşılanan 0. Ekranın bayat fiyat / notu tabana "sunucuda" diye yazılmaz; bu kalemde bekleyen kendi yerel
// değişikliğimiz de (tabandan farklı kaldığı için) olağan yoldan gönderilmeye devam eder. Önceki taban yoksa eski davranış (yeni satırın tamamı).
function fisKesKalemTabaniKur(eskiSiparisler, yeniSiparisler, idler, kaynaklar) {
  const m = _sonHal["siparisler::siparis_kalemleri"];
  if (!m) return;
  const cocuk = TABLO_SEMA.siparisler.cocuklar[0];
  const kume = new Set(idler || []);
  const onceki = new Map();
  (eskiSiparisler || []).forEach((s) => { if (s) cocuk.cikar(s).forEach((c) => { const a = cocuk.anahtar(c); if (m.has(a)) onceki.set(a, m.get(a)); }); });
  [...kume].forEach((a) => { if (m.has(a) && !onceki.has(a)) onceki.set(a, m.get(a)); });
  Object.values(kaynaklar || {}).forEach((a) => { if (m.has(a) && !onceki.has(a)) onceki.set(a, m.get(a)); });
  (eskiSiparisler || []).forEach((s) => { if (s) cocuk.cikar(s).forEach((c) => { if (kume.has(cocuk.anahtar(c))) m.delete(cocuk.anahtar(c)); }); });
  (yeniSiparisler || []).forEach((s) => {
    if (!s) return;
    cocuk.cikar(s).forEach((c) => {
      const a = cocuk.anahtar(c);
      if (!kume.has(a)) return;
      const kendi = onceki.get(a);
      const kaynak = !kendi && kaynaklar && kaynaklar[a] ? onceki.get(kaynaklar[a]) : null;
      if (kendi) { m.set(a, JSON.stringify({ ...JSON.parse(kendi), miktar: c.miktar, planlama: c.planlama })); return; }
      if (kaynak) { m.set(a, JSON.stringify({ ...JSON.parse(kaynak), id: a, __k: a, miktar: c.miktar, karsilanan: 0, planlama: c.planlama, sira: c.sira })); return; }
      m.set(a, JSON.stringify({ ...c, __k: a, id: a }));
    });
  });
}

// ================= PLAN KAYDI — TEK SUNUCU İŞLEMİ (v1.744.221, stok-v2/guvenlik/174-plan-kaydi-uygula.sql) =================
// Kullanıcı (6 Aralık): "Emir, sipariş kalem bağı ve rezervasyon birlikte yazılsın; biri reddedilirse hiçbiri yazılmasın. Yanıt kaybında
// aynı istek çift emir oluşturmasın. İki cihaz aynı miktarı eşzamanlı planlayamasın… Gerekli sunucu paketi yoksa işlem açık nedenle dursun;
// sessizce eski parçalı yola dönmesin."
// Bulut açıkken (supabaseAcikMi) üretim planlama `uretim_planla`, plan geri alma (üretim silme) `uretim_plan_geri_al` ile TEK işlemde yazılır;
// önce sunucu, sonra ekran (fis_kes deseni). Numara sunucudan gelir: yük yer tutucu (`«URT1»`…) taşır, yanıt `numaralar` haritasıdır.
// Ağ düşüp yeniden gönderilen istek aynı kimlikle gider (030 yeniden deneme) — sunucu ilk sonucu döner, ikinci emir açılmaz.
// İşlev sunucuda yoksa (paket kurulmamış) ya da reddederse HİÇBİR şey yazılmaz ve neden söylenir; eski üç ayrı yazmaya dönülmez.
// Bulutsuz yerel kip (sunucu yok — kurulum öncesi, senaryolar) bugünkü yoldan: tek kayıt yeri cihaz.
const PLAN_YER = (i) => `«URT${i + 1}»`;
// Saf: nesnedeki bütün yer tutucuları sunucunun verdiği numaralarla değiştirir (`«URT1»` `«URT10»`un öneki değil: kapanış işareti var).
function planYerTutucuDoldur(x, numaralar) {
  if (x === undefined || x === null) return x;
  let metin = JSON.stringify(x);
  Object.keys(numaralar || {}).forEach((yer) => { metin = metin.split(yer).join(String(numaralar[yer])); });
  return JSON.parse(metin);
}
// Saf: kalemin sunucuya giden ÖNCEKİ hâli — sunucu kilit altında aynısını bulamazsa (başka cihaz değiştirdi) reddeder (KR131).
function planKalemOncesi(k) {
  const ref = k && k.planlama && typeof k.planlama === "object" ? (k.planlama.referansNo || null) : null;
  return { id: k.id, miktar: Number(k.miktar) || 0, karsilanan: Number(k.karsilanan) || 0, referansNo: ref ? String(ref) : null };
}
// Saf: iki sipariş listesi arasında değişen / silinen / eklenen kalemler (sipariş başına). Döner: { kalemOnce, kalemSatirlari, kalemSil,
// idler, eskiSiparisler, yeniSiparisler } — satırlar yazma katmanının biçiminde (035 `cikar`, sıra dahil).
function planKalemFarki(eskiler, yeniler) {
  const cocuk = TABLO_SEMA.siparisler.cocuklar[0];
  const kalemOnce = [];
  const kalemSatirlari = [];
  const kalemSil = [];
  const idler = [];
  const eskiSiparisler = [];
  const yeniSiparisler = [];
  (yeniler || []).forEach((y) => {
    const e = (eskiler || []).find((s) => s.id === y.id);
    if (!e || e === y) return;
    const eskiSatir = new Map(cocuk.cikar(e).map((c) => [c.id, JSON.stringify(c)]));
    const yeniSatir = cocuk.cikar(y);
    const yeniIdler = new Set(yeniSatir.map((c) => c.id));
    let degisti = false;
    yeniSatir.forEach((c) => {
      if (eskiSatir.get(c.id) === JSON.stringify(c)) return;
      degisti = true;
      kalemSatirlari.push(c);
      idler.push(c.id);
      const ek = (e.kalemler || []).find((k) => k.id === c.id);
      if (ek) kalemOnce.push(planKalemOncesi(ek));
    });
    (e.kalemler || []).forEach((k) => {
      if (yeniIdler.has(k.id)) return;
      degisti = true;
      kalemSil.push(k.id);
      idler.push(k.id);
      kalemOnce.push(planKalemOncesi(k));
    });
    if (degisti) { eskiSiparisler.push(e); yeniSiparisler.push(y); }
  });
  return { kalemOnce, kalemSatirlari, kalemSil, idler, eskiSiparisler, yeniSiparisler };
}
// Kalem değişikliğini GÜNCEL listeye uygular (saf): yalnız `idler`deki kalemler değişir / silinir / eklenir; bekleme sırasında başka
// kalemlere gelmiş değişiklikler ezilmez. Yeni (bölünen) kalem, hedef listede kendinden önceki kalemin hemen ardına girer.
// YALNIZ PLAN ALANLARI (kapanış — bayat ekran): var olan kalemde yalnız miktar + planlama hedeften gelir, öteki alanlar GÜNCEL kalemden
// (bekleme sırasında gelmiş fiyat / not değişikliği ezilmez); bölünen yeni kalem güncel kaynağın kopyası (kimlik, miktar, bağ hedeften).
function planKalemleriUygula(guncel, hedef, idler, kaynaklar) {
  const guncelMap = new Map((guncel || []).map((k) => [k.id, k]));
  const kur = (y) => {
    const g = guncelMap.get(y.id);
    if (g) return { ...g, miktar: y.miktar, planlama: y.planlama === undefined ? null : y.planlama };
    const kay = kaynaklar && kaynaklar[y.id] ? guncelMap.get(kaynaklar[y.id]) : null;
    return kay ? { ...kay, id: y.id, miktar: y.miktar, karsilanan: 0, planlama: y.planlama === undefined ? null : y.planlama } : y;
  };
  const kume = new Set(idler || []);
  const hedefMap = new Map((hedef || []).map((k) => [k.id, k]));
  const guncelIdler = new Set((guncel || []).map((k) => k.id));
  const konan = new Set();
  const sonuc = [];
  (guncel || []).forEach((k) => {
    if (!kume.has(k.id)) { sonuc.push(k); return; }
    const y = hedefMap.get(k.id);
    if (y) { sonuc.push(kur(y)); konan.add(k.id); }
    const i = (hedef || []).findIndex((x) => x.id === k.id);
    if (i < 0) return;
    for (let j = i + 1; j < hedef.length && !guncelIdler.has(hedef[j].id); j++) {
      if (kume.has(hedef[j].id) && !konan.has(hedef[j].id)) { sonuc.push(kur(hedef[j])); konan.add(hedef[j].id); }
    }
  });
  (hedef || []).forEach((k) => { if (kume.has(k.id) && !konan.has(k.id) && !guncelIdler.has(k.id)) { sonuc.push(kur(k)); konan.add(k.id); } });
  return sonuc;
}
// Ret / hata iletisi (saf). Paket yoksa ve bağlantı yoksa ayrı, açık metin; ağ düşüşünde sonucun BİLİNMEDİĞİ söylenir (sunucu yazmış olabilir).
// `paket` (v1.744.949): eksik paketin adı — satın alma planlaması (M7b2b) kendi paketini söyler.
function planKaydiHataMetni(e, islem, paket = "174: uretim_planla / uretim_plan_geri_al") {
  const m = String((e && e.message) || e || "bilinmeyen hata");
  if (/PGRST202|Could not find the function|Supabase 404/.test(m)) {
    return `${islem} yapılmadı — sunucuda plan kaydı paketi (${paket}) kurulu değil. Planlama yalnız bu tek `
      + "işlemli yoldan kaydedilir; hiçbir şey yazılmadı. Yöneticinize bildirin.";
  }
  if (e && e.yazmaKapisi) return `${islem} yapılmadı — ${m.slice(0, 200)}. Hiçbir şey yazılmadı.`;
  // Üretim silme kuralı (199, KR158 teslim geçmişi / KR159 verilmiş iş): sunucu iletisi kullanıcıya yazılmış, nedeni ve yapılacağı
  // söylüyor — kesilmeden (fiş numaraları ile ipucu kuyrukta) ve kod öneki olmadan gösterilir.
  if (/KR15[89]\b/.test(m)) return `${islem} yapılmadı — ${m.replace(/^.*?KR15[89]:\s*/, "").slice(0, 480)}`;
  // Ağ düşüşü ya da ağ geçidi hatası (502/503/504: istek sunucuya ulaşmış, işlem yapılmış olabilir) → sonuç BİLİNMİYOR (bağımsız inceleme 11).
  if ((e && e.agHatasi) || /Supabase 50[234]\b/.test(m)) {
    return `${islem}: sunucuya ulaşılamadı, sonuç BİLİNMİYOR (istek sunucuya ulaşmış olabilir). Sayfayı yenileyip siparişin Planlanmış `
      + "listesine bakın; aynı kalem ikinci kez planlanamaz, çift emir oluşmaz.";
  }
  return `${islem} yapılmadı — ${m.slice(0, 240)}. Hiçbir kayıt değişmedi.`;
}
async function uretimPlanlaGonder(yuk) {
  const r = await supabaseIstek("rpc/uretim_planla", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || !r.numaralar || typeof r.numaralar !== "object") throw new Error("Sunucu üretim numarası döndürmedi");
  return r;
}
// Satın alma planlaması (v1.744.949, M7b2b — B-1): alış + satış kalem bağı + bölünen kalan parça tek sunucu işleminde.
// D1 (1.744.952, M10): sipariş → üretim planı (köken bağı; karışık onayda satın alma alt yükü aynı işlemde). Yanıt 174 ile aynı biçimde
// `numaralar` taşır (+ `koken`, `satinalma`).
async function siparisUretimPlanlaGonder(yuk) {
  const r = await supabaseIstek("rpc/siparis_uretim_planla", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || !r.numaralar || typeof r.numaralar !== "object") throw new Error("Sunucu üretim numarası döndürmedi");
  if (yuk.satinalma && !(r.satinalma && r.satinalma.numaralar)) throw new Error("Sunucu satın alma sonucunu döndürmedi");
  return r;
}
// D1 plan geri alma (M10): { istek, uretimId } → { zatenVar, uretimId, uretimNo, kalemler: [bağı temizlenen kalem kimliği] }.
async function siparisUretimPlanGeriAlGonder(yuk) {
  const r = await supabaseIstek("rpc/siparis_uretim_plan_geri_al", { method: "POST", body: JSON.stringify({ p: yuk }) });
  if (!r || !r.uretimId || !Array.isArray(r.kalemler)) throw new Error("Sunucu plan geri alma sonucunu döndürmedi");
  return r;
}
async function satinAlmaPlanlaGonder(yuk) {
  const r = await supabaseIstek("rpc/satinalma_planla", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || !r.numaralar || typeof r.numaralar !== "object") throw new Error("Sunucu alış sipariş numarası döndürmedi");
  return r;
}
async function uretimPlanGeriAlGonder(yuk) {
  const r = await supabaseIstek("rpc/uretim_plan_geri_al", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || (r.silindi !== true && r.zatenYok !== true)) throw new Error("Sunucu plan geri alma sonucunu döndürmedi");
  return r;
}

// Geri alınan / silinen satırlardan SUNUCU FİŞİNE bağlı olanlar (saf): üretim satırı sunucu fişindeyse `uretimFisAdi` taşır
// (079-uretim-teslim), numarası `fisNo`dadır. Döner: iptal edilecek fiş numaraları + satır kimlikleri.
function uretimSunucuFisSatirlari(stokKayitlari, cariKayitlari) {
  const fisler = new Set();
  const stokIdler = [];
  const cariIdler = [];
  (stokKayitlari || []).forEach(({ hareket: h }) => { if (h && h.uretimFisAdi && h.fisNo) { fisler.add(h.fisNo); stokIdler.push(h.id); } });
  (cariKayitlari || []).forEach(({ hareket: h }) => { if (h && h.uretimFisAdi && h.fisNo) { fisler.add(h.fisNo); cariIdler.push(h.id); } });
  return { fisler: [...fisler].sort(), stokIdler, cariIdler };
}

// ÜRETİM SİLME — TEK SUNUCU İŞLEMİ (v1.744.8, fis-defteri.sql `uretim_sil`). Fiş defteri kuruluyken üretim silme eskiden fişleri
// tek tek iptal edip üretim kaydını ayrı REST isteğiyle siliyordu; fis_kes ile kesilmemiş (eski) hareketlerin iptali köprüde ağa
// çıkmadan durdurulduğu için sunucuda "üretim yok, hareketleri geçerli" yarım hâli kalıyordu (kural provası, 4 Kasım). Şimdi
// hepsi TEK işlemde: sunucu üretimin hareketlerini kendisi bulur (+ bu ekranın eşleştirdiği satır kimlikleri), fişsiz eski satır,
// başka kayıt taşıyan eski fiş ya da bu ekranda görünmeyen hareket varsa reddeder (KR010) — hiçbir şey değişmez; değilse fişleri
// iptal eder ve üretimi siler. Sunucuda işlem kurulu değilse (eski sunucu) `uretimSilSunucuYok` doğru döner; çağıran ona göre davranır.
async function uretimSilGonder(p) {
  // 1.744.965 (M14): çöp niyeti silmeden önce gitsin; silme sonrası bekleyen çöp kaydı yeniden sorulur (040).
  if (typeof copNiyetleriBekle === "function") await copNiyetleriBekle();
  if (typeof copKaynakSilmeKapisi === "function") await copKaynakSilmeKapisi("uretim", [p.id]);   // 1.744.968: M14 yoksa silme gitmez (040)
  const r = await supabaseIstek("rpc/uretim_sil", { method: "POST", body: JSON.stringify({ p: { ...p, istemci: fisIstemciBilgisi() } }) });
  if (!r || (r.silindi !== true && r.zatenYok !== true)) throw new Error("Sunucu üretim silme sonucunu döndürmedi");
  if (typeof copNiyetTazele === "function") copNiyetTazele();
  return r;
}
function uretimSilSunucuYok(e) {
  return /PGRST202|Could not find the function|uretim_sil/i.test(String((e && e.message) || e)) && !/KR010/.test(String((e && e.message) || e));
}

// STOK TARAFINI UYGULA (v1.733.1 — üretim, numune ve ileride stok formları ortak): sunucu yazdıktan sonra etkilenen ürünlerin yeni
// hâli (`doldur` yer tutucuyu numarayla değiştirir) ekrana, yerel kopyaya ve fark tabanına. Ürünün ANA satırı da değiştiyse (reçete
// gerçekleşmesi gibi — fiş satırı değil) o ana satır bugünkü yoldan yazılır; hareket ve varyant satırları tabanda (yeniden gitmez).
function fisKesStokUygula(setStok, etkStok, doldur) {
  const stokYeniler = doldur(etkStok.yeniler);
  const urunSatiri = TABLO_SEMA.urunler.satir;
  const anaDegisen = new Set(stokYeniler.filter((u) => {
    const e = etkStok.eskiler.find((x) => x.id === u.id);
    return !e || JSON.stringify(urunSatiri(e)) !== JSON.stringify(urunSatiri(u));
  }).map((u) => u.id));
  const hesapli = stokMiktarlariniHesapla(stokYeniler);
  fisKesTabaniKur("urunler", etkStok.eskiler.filter((u) => !anaDegisen.has(u.id)), hesapli.filter((u) => !anaDegisen.has(u.id)));
  fisKesTabaniKur("urunler", etkStok.eskiler.filter((u) => anaDegisen.has(u.id)), hesapli.filter((u) => anaDegisen.has(u.id)), { anaDahil: false });
  setStok((onceki) => {
    const n = degisenKayitlariBirlestir(onceki, etkStok.eskiler, stokYeniler);
    fisKesYerelYaz("stok:items", n);
    if (anaDegisen.size) yazimiIzle(tabloYaz("stok:items", "urunler", stokMiktarlariniHesapla(n)), "Stok kartları", n);
    return n;
  }, { buluttan: true });
}

// YALNIZ STOK SATIRLI FİŞ (saf, v1.733.1 — numune; ileride elle giriş, sayım, açılış): yerel hesabın yer tutuculu (FIS_YER) yeni
// hareketlerinden `fis_kes` yükü. `fis`: { tur, onek, kaynak, aciklama, kullanici, ek, … } — aile "stok". Satır yoksa `bos`.
function stokFisiYuku({ fis, eskiStok, yeniStok, istek, kimlik }) {
  const etkStok = fisKesEtkilenen(eskiStok, yeniStok, fisKesDegisenIdler(eskiStok, yeniStok));
  const satirlar = [];
  const kalemler = [];
  const stokHareketleri = [];
  etkStok.yeniler.forEach((u) => (u.hareketler || []).forEach((h) => {
    if (h.fisNo !== FIS_YER) return;
    satirlar.push(fisKesStokSatiri(u.id, h, u, kimlik && kimlik[h.id]));
    kalemler.push({ urunId: u.id, urunAd: u.ad, renk: h.renk, beden: h.beden, miktar: h.miktar, hareketId: h.id });
    stokHareketleri.push({ ...h, urunId: u.id, urunAd: u.ad });
  }));
  const yuk = { istek, fis: { defter: "Genel", tarih: new Date().toISOString(), ...fis, aile: "stok", kalemler }, stok: { satirlar } };
  return { yuk, etkStok, stokHareketleri, bos: !satirlar.length };
}
// Sunucu fişinin yerel defter kaydı (saf): fis_listesi biçimi, numara yerleşmiş.
function sunucuFisKaydi(yuk, no, stokHareketleri, cariHareketleri, kasaHareketleri) {
  const d = (x) => fisYerTutucuDoldur(x, no);
  return {
    ...d(yuk.fis), id: no, fisNo: no, tip: yuk.fis.tur, sunucu: true, bagliFis: null, zaman: new Date().toISOString(),
    stokTarihi: yuk.fis.tarih, stokHareketleri: d(stokHareketleri || []), cariHareketleri: d(cariHareketleri || []),
    kasaHareketleri: d(kasaHareketleri || []), iptal: false, iptalZamani: null,
  };
}

// PARA FİŞİ (saf, v1.735.0 — tahsilat / ödeme makbuzu, ürünsüz alış / satış, ileride kasa hareketi, gider): bir carinin satırları
// ve (para hareketiyse) bir kasa / banka satırı TEK fişte. Satırların `fisNo`'su yer tutucu; kullanıcının yazdığı belge numarası
// (tedarikçinin makbuzu) `fis.ek.belgeNo`da. Önek işlem tipinden (`paraFisOneki`). Kasa ayağı yoksa yalnız cari satırı.
const PARA_FIS_ONEKLERI = { "Tahsilat": "TH", "Ödeme": "ÖD", "Alış": "AF", "Satış": "SF", "Mesai": "MS", "Maaş": "MAŞ", "İşçilik": "İŞ",
  "Virman": "VRM", "Gider": "GD", "Gelir": "GL", "Çek cirosu": "ÇC", "Çek iadesi": "Çİ", "Çek tahsili": "ÇT",
  "Cari virmanı": "CVR" };
function paraFisOneki(tip) { return PARA_FIS_ONEKLERI[tip] || "CH"; }
// `kasa`: tek kasa / banka ayağı ya da DİZİ (virman: kaynaktan çıkış + hedefe giriş — iki ayak tek fişte). Cari yoksa yalnız kasa
// satırları (gider / gelir kartı, virman). Döner: `kasaHareketleri` (dizi) ve geriye uyum için `kasaHareketi` (ilki).
// `cekler` (v1.738.0): fişin doğurduğu / değiştirdiği çek kayıtları (çek alma / verme, ciro, iade, tahsil) — kas_yaz'ın çek satırı,
// fişle AYNI işlemde.
// `ekCariler` (v1.744.35 — CARİ VİRMANI): [{ cariId, hareketler }] — fişin İKİNCİ (ve sonraki) carisinin satırları, aynı fişte.
// Sunucu (18 fis_tek_kes → car_yaz) her satırı kendi carisine yazar; fiş başlığındaki cari ilk cari. İki ayak tek fişte: biri
// yazılıp öteki düşemez, iptal ikisini birden kaldırır (fiş no'dan).
function paraFisiYuku({ fis, cariId, hareketler, kasa, cekler, cekOnceki, istek, zaman, kullaniciAd, ekCariler }) {
  const satirKur = (h) => ({
    ...h, id: h.id || uid("hrk"), fisNo: FIS_YER, zaman: h.zaman || zaman, kullanici: h.kullanici || kullaniciAd || null,
  });
  const cariHareketleri = (hareketler || []).map(satirKur);
  const ekCariHareketleri = (ekCariler || []).filter((e) => e && e.cariId && (e.hareketler || []).length)
    .map((e) => ({ cariId: e.cariId, hareketler: e.hareketler.map(satirKur) }));
  const ayaklar = (Array.isArray(kasa) ? kasa : [kasa]).filter((k) => k && k.hesapId && k.hareket)
    .map((k) => ({ ...k, hareket: { ...k.hareket, fisNo: FIS_YER } }));
  const kasaHareketleri = ayaklar.map((k) => k.hareket);
  const kasaHareketi = kasaHareketleri[0] || null;
  const ilk = cariHareketleri[0] || {};
  const yuk = {
    istek,
    fis: {
      aile: "para", tarih: ilk.tarih || (kasaHareketi && kasaHareketi.tarih) || null, defter: ilk.defter || (kasaHareketi && kasaHareketi.defter) || "Genel",
      cariId: cariId || null, kasaHesapId: ayaklar.length ? ayaklar[0].hesapId : null, paraBirimi: ilk.paraBirimi || null,
      tutar: ilk.tutar != null ? ilk.tutar : (kasaHareketi ? kasaHareketi.tutar : null), aciklama: ilk.aciklama || (kasaHareketi && kasaHareketi.aciklama) || null,
      kullanici: kullaniciAd || null, kalemler: [], ...fis,
    },
    cari: { satirlar: [...(cariId ? cariHareketleri.map((h) => fisKesCariSatiri(cariId, h)) : []),
      ...ekCariHareketleri.flatMap((e) => e.hareketler.map((h) => fisKesCariSatiri(e.cariId, h)))] },
    ...(ayaklar.length || (cekler || []).length ? { kasa: {
      hareketler: ayaklar.map((k) => fisKesKasaHareketi(k.hesapId, k.hareket)),
      ...((cekler || []).length ? { cekler: cekler.map((c) => ({ id: String(c.id), veri: c, onceki: (cekOnceki || []).find((x) => String(x.id) === String(c.id)) || null })) } : {}),
    } } : {}),
  };
  return { yuk, cariHareketleri, kasaHareketi, kasaHareketleri, ayaklar, ekCariHareketleri };
}

// Kasa & Banka tabanı (tek parça belge, 030 `tekilTabanOku`): eklenen hareketler hesabına, iptal edilenler çıkar.
// `cekler` (v1.738.0): sunucuya fişle yazılmış çek kayıtları tabana (kimliğe göre eklenir / değiştirilir).
function fisKesKasaTabaniKur(ekle, silIdler, cekler) {
  const taban = tekilTabanOku("muhasebe");
  if (!taban || typeof taban !== "object") return;
  let yeni = taban;
  (ekle || []).forEach((e) => { yeni = hesabaHareketEkle(yeni, e.hesapTur, e.hesapId, e.hareket); });
  const sil = new Set((silIdler || []).map(String));
  if (sil.size) {
    const temizle = (liste) => (liste || []).map((h) => ({ ...h, hareketler: (h.hareketler || []).filter((x) => !sil.has(String(x.id))) }));
    yeni = { ...yeni, kasalar: temizle(yeni.kasalar), bankalar: temizle(yeni.bankalar) };
  }
  if ((cekler || []).length) {
    const yeniCekler = new Map((cekler || []).map((c) => [String(c.id), c]));
    const kalan = (yeni.cekler || []).filter((c) => !yeniCekler.has(String(c.id)));
    yeni = { ...yeni, cekler: [...yeniCekler.values(), ...kalan] };
  }
  tekilTabanAyarla("muhasebe", yeni);
}

// Değişen ana kayıtlar (saf): iki listeden kimliği verilenlerin eski ve yeni hâli.
function fisKesEtkilenen(eskiListe, yeniListe, idler) {
  const s = new Set(idler);
  return {
    eskiler: (eskiListe || []).filter((k) => k && s.has(k.id)),
    yeniler: (yeniListe || []).filter((k) => k && s.has(k.id)),
  };
}

// SUNUCU FİŞLERİ (fis_listesi) — fiş defteri ekranı, denetim ve geri alma bunları da okur. `sunucu: true` işaretli kayıt eski
// liste tablosuna (fis_defteri) YAZILMAZ (030 tekilYaz süzer); yerel defterle birleştirilir, aynı numara iki kez görünmez.
async function sunucuFisleriniOku() {
  const satirlar = await supabaseTumSatirlar("fis_listesi", "select=veri&order=olusturma.desc");
  return (satirlar || []).map((s) => ({ ...(s.veri || {}), sunucu: true })).filter((f) => f.fisNo);
}
function defterSunucuFisleriyleBirlestir(defter, sunucuFisleri) {
  const sunucuNo = new Set((sunucuFisleri || []).map((f) => f.fisNo));
  return [...(sunucuFisleri || []), ...(defter || []).filter((f) => f && !f.sunucu && !sunucuNo.has(f.fisNo))];
}

// Değişen ana kayıtların kimlikleri (saf): yeni listede nesnesi değişmiş (ya da eklenmiş / çıkmış) olanlar.
function fisKesDegisenIdler(eskiListe, yeniListe) {
  const eski = new Map((eskiListe || []).map((k) => [k.id, k]));
  const yeni = new Map((yeniListe || []).map((k) => [k.id, k]));
  const idler = [];
  yeni.forEach((k, id) => { if (eski.get(id) !== k) idler.push(id); });
  eski.forEach((_, id) => { if (!yeni.has(id)) idler.push(id); });
  return idler;
}
// Kasa belgesinden bağ kimliğine göre hareket çıkarır (saf) — 085 muhasebeBaglariniTemizle'nin yazmasız hâli.
function kasadanBaglariCikar(muhasebe, bagIdler) {
  const kume = new Set(bagIdler || []);
  const silinen = [];
  const temizle = (liste) => (liste || []).map((h) => ({
    ...h,
    hareketler: (h.hareketler || []).filter((x) => { if (kume.has(x.muhasebeBagId)) { silinen.push(String(x.id)); return false; } return true; }),
  }));
  return { muhasebe: { ...muhasebe, kasalar: temizle(muhasebe && muhasebe.kasalar), bankalar: temizle(muhasebe && muhasebe.bankalar) }, silinen };
}

// YEREL KOPYA (v1.732.0): sunucuya yazılmış durum tarayıcının yedek kopyasına da yazılır — yazma katmanı (tabloYaz / tekilYaz)
// bu yolda çağrılmadığı için kendiliğinden olmaz. Bayat kalırsa sonraki bir bekleyen yazmada eski hâl esas alınır ve sunucudaki
// satırlar "silinmiş" görünürdü. Stok görselsiz (saveStok kuralı). Yerel yazma düşerse (depo dolu) iş durmaz: bulut asıl.
function fisKesYerelYaz(anahtar, veri) {
  try {
    const deger = anahtar === "stok:items" ? gorselleriAyir(veri).stok : veri;
    // katman-muaf: bulut kopyası fis_kes / fis_iptal ile ZATEN yazıldı; bu yalnız tarayıcının yedek kopyası.
    const r = guvenliYaz(anahtar, JSON.stringify(deger), true);
    if (r && typeof r.catch === "function") r.catch((e) => console.warn("Yerel kopya yazılamadı:", anahtar, e && e.message));
  } catch (e) { console.warn("Yerel kopya yazılamadı:", anahtar, e && e.message); }
}
