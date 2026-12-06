// Sadece yerel veritabanı. Kısıtlı satış hesabının para fişini doğrudan göndermesi.
const {Client}=require(process.env.KOPRU_PG||'pg');const E=require('../erp.cjs');
(async()=>{const c=new Client({host:'127.0.0.1',database:'codex_four_acceptance',user:'postgres'});await c.connect();
await c.query('begin');try{
 await c.query("select set_config('request.jwt.claims',$1,true),set_config('request.headers',$2,true)",[JSON.stringify({role:'authenticated',email:'satis@atolye.local',sub:'00000000-0000-0000-0000-000000000001'}),JSON.stringify({'x-atolye-surum':'1.744.247'})]);await c.query('set local role authenticated');
 const permissions=(await c.query("select current_user,auth.jwt() claims,public.yetki_var_mi(array['stok'],'kaydetme') stock_permission,public.yetki_var_mi(array['cari','muhasebe'],'kaydetme') finance_permission")).rows[0];console.log('ROLE',JSON.stringify(permissions));
 const {yuk}=E.paraFisiYuku({fis:{tur:'Tahsilat',onek:'TH'},cariId:'inc-musteri',hareketler:[{id:'codex-auth-cari',tarih:'2026-12-06',yon:'Alacak',tutar:1,paraBirimi:'TRY',defter:'Genel',aciklama:'Yetki sinamasi'}],kasa:{hesapId:'kasa-1',hareket:{id:'codex-auth-cash',tarih:'2026-12-06',yon:'Giriş',tutar:1,paraBirimi:'TRY',defter:'Genel'}},istek:'codex-auth-once',zaman:new Date().toISOString(),kullaniciAd:'Satis'});
 const r=await c.query('select public.fis_kes($1::jsonb) result',[JSON.stringify({...yuk,istemci:{surum:'1.744.247'}})]);await c.query('set constraints all immediate');console.log('ACCEPTED',JSON.stringify(r.rows));console.log('UNEXPECTED: sales without finance permission created receipt; rolled back');
}catch(e){console.log('REJECTED',e.code,e.message);}finally{await c.query('rollback');await c.end();}
})().catch(e=>{console.error(e);process.exitCode=1});
