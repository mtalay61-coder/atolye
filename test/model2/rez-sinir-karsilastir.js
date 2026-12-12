// REZ SINIR: iki koşunun (önce = model yok, sonra = A1+A2+A3) tutulan zincir veritabanlarını ek adına göre
// normalleştirilmiş özetle karşılaştırır. Kimlik/zaman alanları dışarıda; yalnız miktar, durum, bağ.
// Kişi/cari adı SEÇİLMEZ. Kullanım: node rez-sinir-karsilastir.js <önce_pid> <sonra_pid>
const { Client } = require(process.env.KOPRU_PG);
const [p1, p2] = process.argv.slice(2);
const Q = {
  uretim: `select siparis_no, asama, adet, coalesce(rezervasyon_siparis_id,'-') rez, stoga_eklendi_mi stoga,
             coalesce(hurda_telafisi_mi,false) ht, md5(coalesce(beden_miktarlari::text,'')) bm from uretim order by 1,2,3,4,5,6,7`,
  atama: `select u.siparis_no, a.proses, a.miktar, a.verildi_mi, a.tamamlandi_mi, coalesce(a.tamir_mi,false) tm, md5(coalesce(a.beden_miktarlari::text,'')) bm
             from uretim_atamalari a join uretim u on u.id=a.uretim_id order by 1,2,3,4,5,6,7`,
  rezervasyon: `select siparis_id, urun_id, coalesce(renk,'') renk, coalesce(beden,'') beden, miktar, tuketilen,
             coalesce(uretim_no,'-') un from stok_rezervasyonlari order by 1,2,3,4,5,6,7`,
  stok: `select varyant_id, miktar from stk_stok where miktar<>0 order by 1`,
  hareket: `select f.tur, f.kaynak, h.varyant_id, coalesce(h.rezervasyon_siparis_id,'-') rez, coalesce(h.siparis_id,'-') sip,
             coalesce(h.iptal,false) hi, coalesce(f.iptal,false) fi, (h.bag_cozum_zamani is not null) bc, sum(h.miktar) m, count(*) n
             from stk_hareket h join stk_fis f on f.id=h.fis_id group by 1,2,3,4,5,6,7,8 order by 1,2,3,4,5,6,7,8`,
  kalem: `select k.siparis_id, case when k.id like 'kl-%' then k.id else 'yeni' end kid, k.urun_id, k.miktar, k.karsilanan,
             (k.planlama is not null) pl, coalesce(jsonb_array_length(case when jsonb_typeof(k.rezervasyonlar::jsonb)='array' then k.rezervasyonlar::jsonb end),0) rz
             from siparis_kalemleri k order by 1,2,3,4,5,6,7`,
  siparis: `select siparis_no, tip, durum from siparisler order by 1,2,3`,
  silinen: `select count(*) n from uretim_silinen`,
  cari: `select count(*) n, coalesce(sum((veri->>'tutar')::numeric),0) t from car_hareket`,
  kasa: `select count(*) n, coalesce(sum((veri->>'tutar')::numeric),0) t from kas_hareket`,
};
const EK = { stk2: `select (select count(*) from stk2_uretim) u,
   (select count(*) from stk2_denetim_v) d1, (select count(*) from stk2_a2_denetim_v) d2, (select count(*) from stk2_a3_denetim_v) d3` };
async function oku(db, ekler) {
  const c = new Client({ host: 'localhost', user: 'postgres', database: db }); await c.connect();
  const o = {};
  for (const [k, q] of Object.entries(Q)) { try { o[k] = (await c.query(q)).rows.map(r => JSON.stringify(r)); } catch (e) { o[k] = ['HATA ' + e.message]; } }
  if (ekler) for (const [k, q] of Object.entries(EK)) { try { o[k] = (await c.query(q)).rows.map(r => JSON.stringify(r)); } catch (e) { o[k] = ['HATA ' + e.message]; } }
  await c.end(); return o;
}
(async () => {
  const c = new Client({ host: 'localhost', user: 'postgres', database: 'postgres' }); await c.connect();
  const ad = async p => (await c.query(`select datname from pg_database where datname like $1 order by 1`, [`zincir_${p}_%`])).rows.map(r => r.datname.slice(`zincir_${p}_`.length));
  const a1 = await ad(p1), a2 = await ad(p2); await c.end();
  const tum = [...new Set([...a1, ...a2])].sort(); let fark = 0;
  for (const s of tum) {
    if (!a1.includes(s) || !a2.includes(s)) { console.log(`✗ ${s}: yalnız ${a1.includes(s) ? 'önce' : 'sonra'} koşusunda var`); fark++; continue; }
    const o1 = await oku(`zincir_${p1}_${s}`), o2 = await oku(`zincir_${p2}_${s}`, true);
    let yf = 0;
    for (const k of Object.keys(Q)) {
      const j1 = o1[k].join('\n'), j2 = o2[k].join('\n');
      if (j1 !== j2) { yf++; console.log(`  ✗ ${s}.${k}\n    önce : ${o1[k].join(' | ')}\n    sonra: ${o2[k].join(' | ')}`); }
    }
    fark += yf;
    console.log(`${yf ? '✗' : '✓'} ${s}: ${Object.keys(Q).length - yf}/${Object.keys(Q).length} özet aynı · ` +
      `uretim ${o1.uretim.length} satır, rezervasyon ${o1.rezervasyon.length}, hareket grubu ${o1.hareket.length} · sonra stk2: ${o2.stk2.join(' ')}`);
  }
  console.log(`\nSONUÇ: ${tum.length} veritabanı · ${fark} fark`);
})().catch(e => { console.error(e); process.exit(1); });
