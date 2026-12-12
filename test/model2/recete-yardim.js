// A3-R SINAMA YARDIMCISI — eski biçimli başlatma tarifini (adımlar + ihtiyaçlar) reçeteye çevirir, reçeteyi YÖNETİM bağlantısıyla (oturumsuz:
// eski istemci / kimlik koruması devre dışı) ürüne yazar, doğrular ve yeni başlatma yükünü (hesap_iz + (proses, varyant) ile ayırma) üretir.
// Yalnız YEREL sınamalar içindir. Katsayı = ihtiyaç miktarı / emir adedi (tam bölünmüyorsa 6 ondalığa kadar; aşarsa sınama hatası verir —
// sunucu yuvarlamaz, yardımcı da yuvarlamaz).
const { dene } = require("./ortak");

const tek = async (c, sql, p) => (await c.query(sql, p)).rows[0];

// tarif: { urun, uretim, adimlar:[{sira, proses_id}], ihtiyaclar:[{adim_sira, varyant_id, girilen_miktar}], ekProsesler? }
// Döner: { recete, ek } — urunler'e yazılacak hâl.
async function receteYap(c, { urun, adet, adimlar, ihtiyaclar }) {
  const pros = (await tek(c, "select coalesce(veri -> 'prosesler', '[]'::jsonb) p from tanimlar where id = 'tekil'")).p;
  const prosAd = (id) => (pros.find((x) => x.id === id) || {}).ad || id;
  const recete = [];
  let i = 0;
  const kullanilan = new Set();
  for (const h of ihtiyaclar) {
    const adim = adimlar.find((a) => a.sira === h.adim_sira);
    if (!adim) continue;
    const v = await tek(c, `select v.urun_id, r.id rid, r.ad rad, o.id oid, o.ad oad, a.ana_birim_id bid, b.ad bad
      from stk_varyant v left join stk_renk r on r.id = v.renk_id left join stk_olcu o on o.id = v.olcu_id
      left join urun_stok_ayar a on a.urun_id = v.urun_id left join birim b on b.id = a.ana_birim_id where v.id = $1`, [h.varyant_id]);
    const k = Number(h.girilen_miktar) / Number(adet);
    if (Math.round(k * 1e6) / 1e6 !== k) throw new Error(`recete-yardim: katsayı ${h.girilen_miktar}/${adet} 6 ondalığa sığmıyor`);
    recete.push({ id: `rs-${++i}`, proses: prosAd(adim.proses_id), prosesId: adim.proses_id, hammaddeUrunId: v.urun_id, hammaddeAd: v.urun_id,
      renk: v.rad || "", renkId: v.rid || undefined, beden: v.oad || "", olcuId: v.oid || undefined,
      birim: v.bad, birimId: v.bid, miktar: k, mamulRenk: "", mamulBeden: "Tüm Bedenler" });
    kullanilan.add(adim.proses_id);
  }
  // Hammaddesi olmayan adımlar: hammaddesiz proses (ad + kimlik eşlemi).
  const ekler = adimlar.filter((a) => !kullanilan.has(a.proses_id));
  const ek = { receteEkProsesler: ekler.map((a) => prosAd(a.proses_id)),
    receteEkProsesKimlik: Object.fromEntries(ekler.map((a) => [prosAd(a.proses_id), a.proses_id])) };
  return { recete, ek };
}

async function receteYaz(c, urun, { recete, ek }) {
  await c.query(`update urunler set recete = $2::jsonb, ek = coalesce(ek, '{}'::jsonb) - 'receteEkProsesler' - 'receteEkProsesKimlik' - 'araProsesEklentileri' || $3::jsonb
    where id = $1`, [urun, JSON.stringify(recete), JSON.stringify(ek)]);
}

let say = 0;
const istek = (on) => `${on}-${process.pid}-r${++say}`;

// Reçeteyi doğrular (yönetim bağlantısı; yetki denetimi oturumsuzda atlanır). Hata varsa sonucu döndürür (fırlatmaz).
async function dogrula(c, urun, ek = {}) {
  const d = (await tek(c, "select stk2_recete_durum($1) d", [urun])).d;
  const r = await dene(c, "select stk2_recete_dogrula($1::jsonb) r", [JSON.stringify({ istek: istek("rdg"), urun_id: urun, recete_iz: d.recete_iz, ...ek })]);
  return { durum: d, ...r, s: r.ok ? r.rows[0].r : null };
}

const BAS_ON = [{ sira: 1, proses_id: "prs-a3-kesim" }, { sira: 2, proses_id: "prs-a3-dikim" }];
const IH_ON = [{ adim_sira: 1, varyant_id: "vry-ekr-Siyah-40", girilen_miktar: 40 }, { adim_sira: 2, varyant_id: "vry-inc-40", girilen_miktar: 30 }];

// Eski biçimli başlatma tarifini yeni yüke çevirir. tarif: { istek, uretim_id, adimlar?, ihtiyaclar?, ayirma?, ...ek }
async function basCoz(c, tarif) {
  if (tarif.__cozulen) return tarif.__cozulen;
  const { __bas, istek: ist0, uretim_id, adimlar, ihtiyaclar, ayirma, ...ek } = tarif;
  const u = await tek(c, "select urun_id, adet from uretim where id = $1", [uretim_id]);
  const A = adimlar || BAS_ON, I = ihtiyaclar || IH_ON;
  let hesap_iz = null;
  if (u) {
    const yap = await receteYap(c, { urun: u.urun_id, adet: u.adet || 1, adimlar: A, ihtiyaclar: I });
    await receteYaz(c, u.urun_id, yap);
    await dogrula(c, u.urun_id);
    hesap_iz = (await tek(c, "select stk2_recete_ihtiyac($1) h", [uretim_id])).h.hesap_iz;
  }
  const yuk = { ...(ist0 !== undefined ? { istek: ist0 } : {}), uretim_id, hesap_iz, ...ek };
  if (ayirma) {
    yuk.ayirma = ayirma.map((s) => {
      const { ihtiyac_sira, ...geri } = s;
      const h = I[ihtiyac_sira - 1];
      const adim = h && A.find((a) => a.sira === h.adim_sira);
      return h ? { proses_id: adim && adim.proses_id, varyant_id: h.varyant_id, ...geri } : geri;
    });
  }
  Object.defineProperty(tarif, "__cozulen", { value: yuk, enumerable: false });
  return yuk;
}

module.exports = { receteYap, receteYaz, dogrula, basCoz, BAS_ON, IH_ON };
