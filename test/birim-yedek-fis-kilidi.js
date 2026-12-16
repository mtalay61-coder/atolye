// Gerçek geri yükleme callback'i: engel, ilk yerel değişiklikten ve ilk yazmadan önce çalışmalı.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const kaynak = fs.readFileSync(require('path').join(__dirname, '../src/093-yedekleme.jsx'), 'utf8');
const bas = kaynak.indexOf('const yedegiUygula = useCallback(');
const son = kaynak.indexOf('\n// JSON DOSYASINDAN', bas);
assert(bas >= 0 && son > bas);
async function dene(ad, kurulu, bilinmiyor, bagli, gizli = false) {
  const etkiler = [];
  const mesajlar = [];
  const engelli = () => { etkiler.push('yazma'); throw new Error('ilk yan etkiye ulaşıldı'); };
  const kapsam = {
    useCallback: f => f, _fisDefteriKurulu: kurulu,
    supabaseAcikMi: () => bagli, v2AyarBilinmiyorMu: () => bilinmiyor,
    showToast: m => mesajlar.push(m), yedekSilinecekleri: () => ({ kilitliSatirlar: [], satirlar: [] }),
    guvenliYaz: engelli, tabloYaz: engelli, tekilYaz: engelli,
    // 7-0a tamamlama: mali gizlilik kapısı (036). `gizli` iken KR165 döner; geri yükleme hiçbir şey değiştirmeden durmalı.
    tamTabloYoluEngeli: () => (gizli ? Object.assign(new Error('Yedekten geri yükleme mali gizlilik geçişinde kapalı [KR165]'), { kod: 'KR165' }) : null),
    gunlukYaz: () => {},
    // 1.744.927 (günlük cihaz yedeği sahipliği): callback bağımlılığına `yedekKullanici` girdi, kurtarma kaydı firma + sahip kimliği taşır.
    // Sandbox'ta yoktu → 927'den beri ReferenceError (16 Aralık 930 regresyonunda görüldü; HEAD'de de aynı). Saplamalar yalnız tanımlı olsun diye.
    yedekKullanici: 'girissiz', _yerelFirma: () => 'sinama', kurtarmaSahipKimligi: (k) => k,
    // 1.744.928: kurtarma kopyası önce indirilip doğrulanır, cihaza yazılır — ikisi de "ilk yan etki" (veri değişikliği) DEĞİL; kopya
    // doğrulandı + yazıldı sayılır ki fişsiz eski yolda ilk veri değişikliğine (setStok) ulaşıldığı ölçülebilsin.
    kurtarmaKopyasiniIndirVeDogrulat: async () => ({ dosya: 'sinama.json', ozet: {} }), kurtarmaKopyasiniYaz: async () => {}, kurtarmaDurumGuncelle: async () => {},
    window: { confirm: () => true },
  };
  for (const ad of ['stok','siparisler','uretim','cariler','koliler','gorevler','mesajlar','faturalar','stokRezervasyonlari','onaylar','modeller','teklifler']) kapsam[ad] = [];
  for (const ad of ['tanimlar','muhasebe','fisDefteri']) kapsam[ad] = {};
  for (const ad of ['setStok','setSiparisler','setUretim','setCariler','setTanimlar','setMuhasebe','setKoliler','setGorevler','setMesajlar','setFaturalar','setTeklifler','setStokRezervasyonlari','setOnaylar','setFisDefteri','setModeller','setCekGorselleri']) kapsam[ad] = engelli;
  vm.createContext(kapsam);
  vm.runInContext(kaynak.slice(bas, son) + '\nglobalThis.uygula = yedegiUygula;', kapsam);
  if (gizli) {
    assert.equal(await kapsam.uygula({ stok: [] }, ad), false);
    assert.equal(etkiler.length, 0, 'gizlilik kapısında hiçbir şey yazılmamalı');
    assert(mesajlar.some(m => /KR165/.test(m)));
  } else if (kurulu || (bagli && bilinmiyor)) {
    assert.equal(await kapsam.uygula({ stok: [], muhasebe: { cekler: [] } }, ad), false);
    assert.equal(etkiler.length, 0, 'yerel durum ve bulut değişmemeli');
    assert(mesajlar.some(m => /geri yükleme/i.test(m)));
  } else {
    await assert.rejects(kapsam.uygula({ stok: [] }, ad), /ilk yan etkiye/);
    assert.equal(etkiler.length, 1, 'eski sistemin geri yüklemesi erişilebilir kalmalı');
  }
  console.log('  ✓ ' + ad);
}
(async () => {
  await dene('Fiş kurulu — kuralların açık olmasına bağlı değil', true, false, true);
  await dene('Fiş kurulu — bağlantı kapansa da engel sürer', true, false, false);
  await dene('Sunucu ayarı okunamadı — önce veri korunur', false, true, true);
  await dene('Fişsiz eski sistem — geri yükleme yolu korunur', false, false, true);
  await dene('Mali gizlilik etkin — fişsiz sistemde de geri yükleme kapalı (KR165)', false, false, true, true);
})().catch(e => { console.error(e); process.exitCode = 1; });
