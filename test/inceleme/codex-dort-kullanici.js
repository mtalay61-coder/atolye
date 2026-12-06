// Dört ayrı Chromium oturumu; gerçek PostgreSQL/RLS. Auth ve REST taşıyıcısı yerel köprü (gerçek GoTrue/PostgREST değildir).
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const H=require('./codex-dort-yardimci');
const DB='codex_four_acceptance'; let fail=0,pass=0;const events=[];
const check=(name,got,want)=>{const ok=JSON.stringify(got)===JSON.stringify(want);ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'} ${name}: ${JSON.stringify(got)} expected ${JSON.stringify(want)}`);};
const record=async(name,step,fn)=>{const start=new Date().toISOString();const result=await fn();events.push({user:name,step,start,end:new Date().toISOString(),result});console.log(name,step,result);return result;};
const state=async()=> (await H.q(DB,H.OLCUM_SQL))[0];
(async()=>{
 H.psql('postgres',['-qc',`drop database if exists ${DB} with (force)`]);H.psql('postgres',['-qc',`create database ${DB} template codex_four_template`]);
 const modules=['stok','siparis','uretim','cari','muhasebe','fisler','planlama','depo','rapor'];
 const users=['Satis','Planlama','Uretim','Muhasebe'].map((name,i)=>({id:'codex-u'+i,kullaniciAdi:name,eposta:name.toLowerCase()+'@atolye.local',rol:'Kullanıcı',yetkiler:Object.fromEntries(modules.map(m=>[m,{goruntuleme:true,duzenleme:(name==='Muhasebe'?['cari','muhasebe','fisler','siparis']:name==='Uretim'?['uretim','stok','siparis']:['siparis','uretim','stok']).includes(m),kaydetme:(name==='Muhasebe'?['cari','muhasebe','fisler','siparis']:name==='Uretim'?['uretim','stok','siparis']:['siparis','uretim','stok']).includes(m),silme:name==='Muhasebe'&&m==='fisler'}]))}));
 await H.q(DB,"update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'",[JSON.stringify(users)]);
 const roles=await H.q(DB,"select jsonb_array_elements(veri->'kullanicilar')->>'rol' rol from public.tanimlar where id='tekil'");check('four non-admin users',roles.map(x=>x.rol),Array(4).fill('Kullanıcı'));
 const actors={};for(const u of users){const d={...H.yeniDurum(),kullanici:u.kullaniciAdi};actors[u.kullaniciAdi]={a:await H.ac(DB,d),d};}
 check('four isolated browser contexts',new Set(Object.values(actors).map(x=>x.a.sayfa.context())).size,4);
 for(const [name,x] of Object.entries(actors)){console.log('SESSION',name,await x.a.sayfa.evaluate(()=>({title:document.title,text:document.body.innerText.slice(0,120)})));}
 await record('Planlama','plan 6 pairs',()=>H.planla(actors.Planlama.a.sayfa,[6,0]));
 let st=await state();check('one production',st.emir_say,1);check('planned6',st.plan,6);check('reserve3',st.rez,3);
 const no=(await H.q(DB,'select siparis_no from public.uretim'))[0]?.siparis_no;if(!no)throw Error('Planning did not create order');
 await record('Uretim','give6',()=>H.isiVer(actors.Uretim.a.sayfa,no));
 st=await state();check('open assignment6',st.ustada,6);
 actors.Uretim.d.fisKes='kayip';actors.Uretim.d.kayipSay=1;
 await record('Uretim','partial4 response lost',()=>H.teslim(actors.Uretim.a.sayfa,no,4));
 st=await state();check('partial4',st.tamam,4);check('raw17 supplied total consumed once',st.deri,17);check('reserveUsed3 first partial',st.rez_tuk,3);
 actors.Uretim.d.fisKes=null;
 await record('Uretim','final2',()=>H.teslim(actors.Uretim.a.sayfa,no,2));
 st=await state();check('complete6',st.tamam,6);check('raw17',st.deri,17);check('goods6',st.mamul,6);check('labor30',st.iscilik,30);check('reserveUsed3',st.rez_tuk,3);
 await H.yenileHazir(actors.Satis.a.sayfa);await H.yenileHazir(actors.Muhasebe.a.sayfa);
 await Promise.all([record('Satis','ship4',()=>H.sevk(actors.Satis.a.sayfa,4)),record('Muhasebe','receive300',()=>H.tahsilat(actors.Muhasebe.a.sayfa,300))]);
 st=await state();check('ship4',st.kars,4);check('goods2',st.mamul,2);check('customer100',st.musteri,100);check('cash300',st.kasa,300);check('no duplicate requests',st.cift_istek,0);check('no duplicate stock',st.cift_stok,0);check('no orphan stock',st.fissiz_stok,0);check('no orphan finance',st.fissiz_cari,0);
 console.log('BASELINE',JSON.stringify(st));
 await H.yenileHazir(actors.Planlama.a.sayfa);await H.yenileHazir(actors.Satis.a.sayfa);
 await Promise.all([record('Planlama','race-plan41',()=>H.planla(actors.Planlama.a.sayfa,[0,6])),record('Satis','race-plan41',()=>H.planla(actors.Satis.a.sayfa,[0,6]))]);
 st=await state();check('race exactly one additional order',st.emir_say,2);check('race total planned12',st.plan,12);check('race total reserve6',st.rez,6);
 const no2=(await H.q(DB,'select siparis_no from public.uretim order by siparis_no desc'))[0].siparis_no;
 await record('Uretim','give second order6',()=>H.isiVer(actors.Uretim.a.sayfa,no2));
 // Sunucuda tamamlanan 41 tesliminin yanıtını asılı bırak; ilk sayısal hücre bu işte 41'dir.
 actors.Uretim.d.fisKes='asili';
 await record('Uretim','deliver3 response suspended',()=>H.teslim(actors.Uretim.a.sayfa,no2,3,2200));
 const saved=await actors.Uretim.a.sayfa.evaluate(()=>({ls:Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])),depo:{...(window.__depo||{})}}));
 st=await state();check('before close delivery9',st.tamam,9);check('before close reserve consumed6',st.rez_tuk,6);
 await actors.Uretim.a.tarayici.close();await actors.Uretim.a.k.kapat();
 actors.Uretim={d:{...H.yeniDurum(),kullanici:'Uretim'}};actors.Uretim.a=await H.ac(DB,actors.Uretim.d,saved);await actors.Uretim.a.sayfa.waitForTimeout(12000);
 st=await state();check('reopen no duplicate delivery',st.tamam,9);check('reopen no duplicate labor',st.iscilik,45);check('reopen raw14',st.deri,14);check('reopen reserve6',st.rez_tuk,6);
 console.log('REOPEN_TOAST',await H.iletiler(actors.Uretim.a.sayfa));
 await record('Uretim','final3 after reopening',()=>H.teslim(actors.Uretim.a.sayfa,no2,3));
 st=await state();check('all production12',st.tamam,12);check('all labor60',st.iscilik,60);check('all raw14',st.deri,14);check('all goods8 after shipment4',st.mamul,8);check('all reserved consumed6',st.rez_tuk,6);
 // Ağ kopmasında istek DB'ye ulaşmasın; iyileştikten sonra yeniden tahsilatta tek kayıt.
 await H.yenileHazir(actors.Muhasebe.a.sayfa);
 const page=actors.Muhasebe.a.sayfa;let dropped=0;
 const drop=async r=>{if(r.request().method()==='POST'){dropped++;await r.abort('connectionreset');}else await r.fallback();};
 await page.route(/\/rest\/v1\/rpc\/fis_kes$/,drop);
 await record('Muhasebe','network disconnected receive50',()=>H.tahsilat(page,50));
 st=await state();check('offline no extra cash',st.kasa,300);check('offline no extra customer movement',st.musteri,100);check('outage exercised',dropped>0,true);
 await page.unroute(/\/rest\/v1\/rpc\/fis_kes$/,drop);await H.yenileHazir(page);
 await record('Muhasebe','network recovered receive50',()=>H.tahsilat(page,50));
 st=await state();check('recovered cash350',st.kasa,350);check('recovered customer50',st.musteri,50);check('no duplicate requests final',st.cift_istek,0);check('no duplicate stock final',st.cift_stok,0);check('no duplicate cash final',st.cift_kasa,0);
 console.log('FINAL',JSON.stringify(st));
 fs.writeFileSync(path.join(__dirname,'codex-dort-kullanici-sonuc.json'),JSON.stringify({commit:execFileSync('git',['rev-parse','HEAD']).toString().trim(),pass,fail,events,state:st},null,2));
})().catch(e=>{fail++;console.error('BLOCKED',e.stack);}).finally(async()=>{for(const a of [...H.ACIK]){await a.tarayici.close().catch(()=>{});await a.k.kapat().catch(()=>{});}console.log(`TOTAL ${pass} PASS ${fail} FAIL`);process.exitCode=fail?1:0;});
