// YALNIZ YEREL: sabit codex_four_template test veritabanını hazırlar. Canlı bağlantı kullanmaz.
const fs=require('fs'),{Client}=require(process.env.KOPRU_PG || 'pg'),cp=require('child_process');
const root=require('path').resolve(__dirname,'../..');
(async()=>{const admin=new Client({host:'127.0.0.1',user:'postgres',database:'postgres'});await admin.connect();await admin.query('create database codex_four_template');await admin.end();const db=new Client({host:'127.0.0.1',user:'postgres',database:'codex_four_template'});await db.connect();
const run=async(p,sql)=>{console.log(p);try{await db.query(sql??fs.readFileSync(root+'/'+p,'utf8'));}catch(e){console.error(e.message,e.code,e.where);throw e;}};
for(const p of ['stok-v2/test/supabase-taklit.sql','stok-v2/test/eski-tablolar.sql'])await run(p);
await run('yetki',fs.readFileSync(root+'/rls-yazma.sql','utf8').match(/create or replace function public.yetki_var_mi[\s\S]*?end \$\$;/)[0]);
for(const p of ['degisiklik-sayaci.sql','silinen-arsiv.sql','stok-v2/stok-v2.sql','stok-v2/stok-v2-goc.sql','stok-v2/cari-v2.sql','stok-v2/cari-v2-goc.sql','stok-v2/alt-v2.sql','stok-v2/kasa-v2.sql','stok-v2/kasa-v2-goc.sql','stok-v2/liste-v2.sql','stok-v2/liste-v2-goc.sql','rls-kimlik.sql','test/ekran/sema-tamamla.sql'])await run(p);
await run('gecis',`select public.stk_gecis(); select public.car_gecis(); select public.alt_gecis(); select public.kas_gecis(); select public.lst_gecis();`);
for(const p of ['stok-v2/fis-defteri.sql','stok-v2/fis-gece-denetimi.sql'])await run(p);
await run('clear',`set session_replication_role=replica; truncate public.stk_hareket,public.stk_fis,public.stk_varyant,public.urunler,public.car_hareket,public.cariler,public.siparis_kalemleri,public.siparisler,public.uretim_atamalari,public.uretim,public.stok_rezervasyonlari,public.kas_hareket cascade; set session_replication_role=origin;`);
for(const p of ['test/ekran/kurulum.sql','test/inceleme/tohum.sql'])await run(p);
await db.end();})().catch(e=>{console.error(e);process.exitCode=1});
