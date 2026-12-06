// B4 eski kurulumunun üç MD5 önkoşulu, yeniden kurulan şema için atlanır; iş kuralları değiştirilmez.
// YALNIZ YEREL: sabit codex_four_template test veritabanını hazırlar. Canlı bağlantı kullanmaz.
const fs=require('fs'),cp=require('child_process'),{Client}=require(process.env.KOPRU_PG || 'pg');const root=require('path').resolve(__dirname,'../..');
(async()=>{const c=new Client({host:'127.0.0.1',user:'postgres',database:'codex_four_template'});await c.connect();const run=async(p,s)=>{console.log(p);await c.query(s??fs.readFileSync(root+'/'+p,'utf8'));};
let rol=fs.readFileSync(root+'/rls-rol.sql','utf8');await run('yonetici',rol.match(/create or replace function public.yonetici_mi\([\s\S]*?\$\$;/)[0]);
for(const p of ['stok-v2/guvenlik/26-b1-uygula.sql','stok-v2/guvenlik/27-b4-uygula.sql','stok-v2/guvenlik/28-b3a-uygula.sql','stok-v2/guvenlik/29-b3a2-uygula.sql'])await run(p,p.includes('27-b4-uygula')?fs.readFileSync(root+'/'+p,'utf8').replace(/  if md5\(pg_get_functiondef[\s\S]*?  -- ÜRETİM TESLİMİ DENETİMİ/, '  -- ÜRETİM TESLİMİ DENETİMİ'):undefined);
for(const p of ['59-v-uygula.sql','62-o-uygula.sql','71-s-uygula.sql','73-y-uygula.sql','78-r-uygula.sql'])await run(p,cp.execFileSync('git',['show','origin/claude/paket-r-s17:stok-v2/guvenlik/'+p],{cwd:root,encoding:'utf8'}));
for(const p of ['stok-v2/guvenlik/156-hammadde-renk-olcu-uygula.sql','stok-v2/guvenlik/163-tuketim-hassasiyet-r18-uygula.sql','stok-v2/guvenlik/174-plan-kaydi-uygula.sql','test/inceleme/zincir-fikstur.sql'])await run(p);
await run('gate',"update public.stk_ayar set min_istemci_surum='1.744.247' where id='tekil'");
for(const p of ['stok-v2/guvenlik/178-rezervasyon-tuketim-uygula.sql','stok-v2/guvenlik/180-cari-tutar-denetimi-uygula.sql'])await run(p);
await c.end();})().catch(e=>{console.error(e.code,e.message,e.where);process.exit(1)});
