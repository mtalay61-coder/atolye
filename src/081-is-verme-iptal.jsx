// İŞ VERMEYİ İPTAL ET — SUNUCU DOĞRULAMASI ve ONAY ÖZETİ (v1.744.292, I3 atama kaybı; 193 kanıt, 194 yerel yeniden üretim).
//
// Canlı F zincirinde (7 Aralık) iki teslim geri alındıktan sonra iki atama da sessizce silindi: teslim geri alınınca aynı satırda, aynı adla
// ("Geri Al") ve çoğu ekranda aynı yerde iş verme geri alma düğmesi beliriyordu; onay yoktu, günlükte iz yoktu. Başarı iletisi de yalnız ekrandaki
// (iyimser) değişikliğe bakıyordu. Bu dosya iki saf olmayan yardımcıyı taşır:
//   • `isVermeSunucuDurumu` — iptalden sonra sunucudan OKUR: atama satırı duruyor mu, adım hâlâ "verildi" mi. Başarı yalnız ikisi de
//     beklendiği gibiyse söylenir. Yazma iki ayrı istekle gider (önce emrin satırı `PATCH uretim`, sonra atama `alt_yaz`; 195) — biri tutup
//     öteki düşerse "yarım" burada görülür.
//   • `isVermeIptalOzeti` — onay penceresinin içeriği: personel, miktar (beden dağılımı), atamayla birlikte kalkacak malzeme kayıtları.

// Atama satırı nerede? Alt v2 açıksa `uretim_atamalari` tablosunda; değilse emrin `proses_ilerleme` JSON'unda (eski yol). İkisine de bakılır:
// hangisi açık olursa olsun "atama sunucuda yok" ancak ikisinde de yoksa söylenir.
async function isVermeSunucuDurumu(uretimId, prosesAdi, atamaId) {
  if (typeof supabaseAcikMi === "function" && !supabaseAcikMi()) return { okundu: false, sebep: "bulut kapalı" };
  try {
    const [atamaSatiri, emir] = await Promise.all([
      supabaseIstek(`uretim_atamalari?id=eq.${encodeURIComponent(atamaId)}&select=id`),
      supabaseIstek(`uretim?id=eq.${encodeURIComponent(uretimId)}&select=proses_ilerleme`),
    ]);
    const satir = Array.isArray(emir) ? emir[0] : null;
    if (!satir) return { okundu: false, sebep: "emir sunucuda bulunamadı" };
    const adim = (Array.isArray(satir.proses_ilerleme) ? satir.proses_ilerleme : []).find((p) => p && p.proses === prosesAdi) || null;
    const jsonAtamaVar = !!(adim && Array.isArray(adim.atamalar) && adim.atamalar.some((a) => a && a.id === atamaId));
    const tabloAtamaVar = Array.isArray(atamaSatiri) && atamaSatiri.length > 0;
    return { okundu: true, atamaVar: tabloAtamaVar || jsonAtamaVar, tabloAtamaVar, jsonAtamaVar, adimVerildi: adim ? !!adim.verildiMi : null };
  } catch (e) {
    return { okundu: false, sebep: String((e && e.message) || e).slice(0, 160) };
  }
}

// Onay penceresinin özeti (saf). urunAdi: (urunId) => ad | null.
// Malzeme kayıtları atamanın KENDİSİNDE durur; iptal STOK HAREKETİ YAZMAZ (stok ancak teslimde düşer). Bu yüzden kullanıcıya iki şey söylenir:
//   • `verilen` — iş verilirken personele verildiği kaydedilen malzeme (elle girilen miktar): kayıt atamayla kalkar; malzeme fiziksel olarak
//     personeldeyse geri alınmalı (stok zaten düşülmemişti).
//   • `dusulmus` — kısmi teslimin KALAN işinde, elle verilen malzemenin tamamı önceki teslimde stoktan düşülmüştü (079 `dusulenHammaddeler`):
//     iptal onu stoğa geri KOYMAZ (önceki teslim geri alınmadıkça).
function isVermeIptalOzeti(atama, urunAdi) {
  const ad = (anahtar, d) => {
    const [urunId, renk, beden] = String(anahtar).split("|");
    const isim = (d && d.ad) || (urunAdi && urunAdi(urunId)) || urunId || "?";
    return `${isim}${renk ? ` · ${renk}` : ""}${beden && beden !== "Standart" ? ` / ${beden}` : ""}`;
  };
  const verilen = Object.entries((atama && atama.verilenHammaddeler) || {})
    .filter(([, d]) => d && typeof d === "object")
    .map(([anahtar, d]) => ({ anahtar, metin: `${ad(anahtar, d)}: ${Number(d.verilen ?? d.beklenen ?? 0).toLocaleString("tr-TR")} ${d.birim || ""}`.trim() }));
  const dusulmus = (Array.isArray(atama && atama.dusulenHammaddeler) ? atama.dusulenHammaddeler : [])
    .map((anahtar) => ({ anahtar, metin: ad(anahtar, null) }));
  const bedenler = atama && atama.bedenMiktarlari ? Object.entries(atama.bedenMiktarlari).filter(([, m]) => Number(m) > 0).map(([b, m]) => `${b}: ${m}`).join(", ") : "";
  return { miktar: Number((atama && atama.miktar) || 0), bedenler, verilen, dusulmus, tamirMi: !!(atama && atama.tamirMi) };
}

// SONRADAN DOĞRULAMA (v1.744.292, 195 ölçümü I3Y5/I3Y6). İptal yazması düşünce (bağlantı yok / koptu / yarım kaldı) kayıt bekleyen kayıt
// defterinde kalır ve bağlantı gelince KENDİLİĞİNDEN gider — ama o an yalnız genel "Bekleyen kayıtlar gönderildi" iletisi çıkıyordu ve
// ilk günlük satırı da bağlantı yokken YAZILAMIYORDU (günlük ateşle-unut; çevrimdışında düşer). Sonuç: iptal sonradan tamamlansa da
// günlükte emir / atama kimliğiyle hiçbir iz kalmıyordu. Bu izleyici sunucuyu aralıkla OKUR (yazmaz — yeniden göndermek defterin işi):
//   • atama yok + adım "verilmedi" → günlüğe "sonradan tamamlandı" (ilk sonuç ve hatasıyla) + ekranda bildirim; biter.
//   • süre dolunca hâlâ yarım / uygulanmamış → günlüğe son durum + bildirim (kullanıcı işi kontrol etsin); biter.
// Okunamayan tur (bağlantı yok) sayılmaz, sonraki turda yeniden denenir. Aynı atama için tek izleyici.
const _isVermeIzlenen = new Set();
function isVermeSonradanIzle({ iz, ilkSonuc, ilkHata, metin, bildir, aralikMs = 15000, sureMs = 15 * 60 * 1000 }) {
  if (!iz || !iz.atamaId || _isVermeIzlenen.has(iz.atamaId)) return;
  _isVermeIzlenen.add(iz.atamaId);
  const bitis = Date.now() + sureMs;
  let sonDurum = null;
  const tur = async () => {
    const durum = await isVermeSunucuDurumu(iz.uretimId, iz.proses, iz.atamaId);
    if (durum.okundu) sonDurum = durum;
    if (durum.okundu && !durum.atamaVar && durum.adimVerildi === false) {
      _isVermeIzlenen.delete(iz.atamaId);
      gunlukYaz(`İş verme iptali sonradan tamamlandı: ${metin}`, "uretim", { ...iz, sonuc: "tamam-sonradan", ilkSonuc, ilkHata, sunucu: durum });
      if (bildir) bildir(`İş verme iptali sonradan tamamlandı (${metin}) — sunucuda doğrulandı`);
      return;
    }
    if (Date.now() >= bitis) {
      _isVermeIzlenen.delete(iz.atamaId);
      const yarim = !!(sonDurum && sonDurum.atamaVar && sonDurum.adimVerildi === false);
      gunlukYaz(`İş verme iptali ${yarim ? "hâlâ YARIM" : "tamamlanmadı"}: ${metin}`, "uretim",
        { ...iz, sonuc: yarim ? "yarim-sure-doldu" : "tamamlanmadi-sure-doldu", ilkSonuc, ilkHata, sunucu: sonDurum });
      if (bildir) bildir(yarim
        ? `İş verme iptali hâlâ YARIM (${metin}): emir güncel ama atama sunucuda duruyor — işin durumunu kontrol edin`
        : `İş verme iptali sunucuda uygulanmadı (${metin}) — işin durumunu kontrol edin`);
      return;
    }
    setTimeout(tur, aralikMs);
  };
  setTimeout(tur, aralikMs);
}

// TEK SUNUCU İŞLEMİ (v1.744.293, 196 `is_verme_iptal`). 1.744.292'ye kadar iptal İKİ AYRI istekti (önce emrin satırı PATCH, sonra atama
// alt_yaz): ikincisi kalıcı retle dönerse emir "verilmedi" der, atama sunucuda kalırdı (YARIM — 195 §5'te ölçüldü, kendiliğinden düzelmez).
// Şimdi istemci HİÇBİR ŞEY yazmaz, yalnız ne iptal edileceğini söyler: emir + adım + atama kimliği ve ekranda gördüğü hâl (`once` — miktar,
// personel, tamir işareti; sunucu güncel hâlle karşılaştırır, farklıysa bayat ekran KR155). Değişikliği sunucu hesaplar ve TEK işlemde yazar
// (adım "verilmedi" + atama silme + tamirde tamamlanma): ya hepsi ya hiçbiri. Aynı `istek` ikinci kez gelirse sunucu ilk sonucu döndürür
// (yanıtı kaybolan isteğin yeniden gönderimi ikinci işlem yapmaz). İşlev yoksa iptal YAPILMAZ — iki istekli eski yola dönülmez.
async function isVermeIptalGonder(yuk) {
  const r = await supabaseIstek("rpc/is_verme_iptal", { method: "POST", body: JSON.stringify({ p: { ...yuk, istemci: fisIstemciBilgisi() } }) });
  if (!r || r.iptal !== true) throw new Error("Sunucu iş verme iptali sonucunu döndürmedi");
  return r;
}
// Sonuç BELİRSİZ mi (saf)? Ağ düşüşü ya da kod taşımayan ağ geçidi yanıtı (502/503/504): istek sunucuya ulaşmış, işlem yapılmış olabilir.
// Kod taşıyan ret (KRnnn, 42501, AT001, 22023) işlemin geri alındığını kesin söyler — belirsiz değildir.
function isVermeIptalBelirsizMi(e) {
  if (!e) return false;
  if (e.agHatasi || e.agGecidi) return true;
  return /Supabase 50[234]\b/.test(String(e.message || e)) && !e.kod;
}
// Paket (196) kurulu değil mi (saf)? PostgREST işlevi bulamazsa PGRST202 / 404 döner.
function isVermeIptalPaketYokMu(e) {
  return /PGRST202|Could not find the function|Supabase 404/.test(String((e && e.message) || e || ""));
}
// Ret iletisi (saf). Sunucunun Türkçe iletisi "hiçbir kayıt değişmedi" diyorsa tekrarlanmaz.
function isVermeIptalHataMetni(e, Tur) {
  const m = String((e && e.message) || e || "bilinmeyen hata");
  if (isVermeIptalPaketYokMu(e)) {
    return `${Tur} iptali yapılmadı — sunucuda iş verme iptali paketi (196: is_verme_iptal) kurulu değil. İptal yalnız bu tek işlemli `
      + "yoldan yapılır; hiçbir şey yazılmadı. Yöneticinize bildirin.";
  }
  const kisa = m.slice(0, 240);
  return `${Tur} iptali yapılmadı — ${kisa}${/hiçbir (?:kayıt|şey) değişmedi/i.test(kisa) ? "" : ". Hiçbir kayıt değişmedi"}.`;
}
