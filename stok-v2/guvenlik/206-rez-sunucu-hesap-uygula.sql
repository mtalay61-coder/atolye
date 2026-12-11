-- ╔══ KURULMAYACAK (11 Aralık, kullanıcı: "Eski 205/206 dosyalarını kurulabilir seçenek olarak sunma.") ════════════════════════════╗
-- ║ Bu dosya BIRAKILDI ve canlıya KURULMAYACAK. Gövdeleri ESKİ 178 rez_tuketim_uygula'nın (4b1d8062) üstüne yazılmıştı; canlıdaki 178    ║
-- ║ (348a156: DOLU KAPASİTE + satır başına geç tamamlama, 11 Aralık 207 ile doğrulandı) üstüne kurulsaydı DOLU KAPASİTE'yi silerdi,     ║
-- ║ geri alması da onu geri getirmezdi. Yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql. Yanlışlıkla          ║
-- ║ çalıştırılırsa aşağıdaki ilk blok HİÇBİR ŞEY değiştirmeden durur (işlem geri alınır). Dosya yalnız kayıt ve önceki sınamaların       ║
-- ║ yeniden üretimi için duruyor; yerel betik gerekirse ilk bloğun "raise" satırını yalnız yerel kopyada kaldırır.                       ║
-- ╚════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
-- 206 — ÜRETİM FİŞİNİN STOK REZERVASYON ETKİSİNİ SUNUCU HESAPLAR (10 Aralık, denetim 467 İC1 / İC2 / İCİ). YEREL HAZIRLIK — canlıya kurulum
-- AYRI ONAY. 205'in YERİNE kurulur (205 kurulu değilse doğrudan 178'in üstüne). 204 KURULMAZ.
-- Kullanıcı (10 Aralık): "Güncel kayıtları aynı işlem içinde okuyup gerekli kilitlerle doğru etkiyi hesapla; güvenle hesaplanamıyorsa hiçbir
-- şey yazmadan açıkça reddet." · "iadeli ve iadesiz teslimin rezervasyon etkisini sunucu güncel kayıtlardan, fişle aynı işlemde hesaplasın."
--
-- NEDEN (485 ekranında ölçüldü, test/inceleme/h1-h2-483/OKU.md "206"):
--   İC1 — eski ekranlı B'nin bayat yükü 178'in ek-fark kuralıyla uygulanıyordu (sonuç rastlantıyla doğru).
--   İC2 — iadeli teslimde eski ekranın farkı 0 çıktı, teslim sade `fis_kes` ile gitti → 205 hiç çalışmadı (tüketilen 0, doğrusu 1).
--   İCİ — iadesiz teslimde aynısı: eski ekran A'nın tüketimini görmeden farkı 0 hesapladı → tüketilen 0 / ayrılmış 3 / serbest 15
--         (doğrusu 2 / 1 / 17).
--   Kök neden: doğruluk istemcideydi; yük yoksa ya da bayatsa sunucu denetimi atlanıyordu.
--
-- 206 — SUNUCU HESAPLAR, İSTEMCİNİN FARKI O SATIRLARDA YOK SAYILIR (iadeli ve iadesiz):
--   Her üretim fişi (teslim ve iş vermenin ara proses fişi) bir kez, KENDİ işleminde hesaplanır. Fişte geçen ürünlerin siparişteki BÜTÜN stok
--   rezervasyonları kimlik sırasıyla kilitlenir; değerler kilitten SONRA okunur. Anahtar (ürün, renk kimliği, ölçü kimliği) başına:
--     K = Σ max(0, miktar − tüketilen) · T0 = Σ tüketilen · çıkış = fişin EkMalzeme dışı çıkışı · iade = fişin "-İade" girişi
--     düş = min(K, çıkış)                                   (iadesiz teslim ve iş verme: etki budur)
--     iade varsa: net = Σ çıkış − Σ iade (siparişin iptal edilmemiş öteki üretim hareketleri) · önceki = max(0, net − T0)
--                 rezsiz = çıkış − düş + önceki · iadeRez = min(T0 + düş, max(0, iade − rezsiz))
--   Satır dağılımı istemci 1.744.485 `teslimRezervasyonHesapla` ile AYNI: düş FIFO (tarih, kimlik) kalanı olana, iadeRez FIFO tüketileni olana.
--   Bir çıkış satırı (renk / ölçü kimliği boş) iki anahtara uyuyorsa ilk anahtarda tüketilen kısmı ikincide yeniden sayılmaz.
--   Fişin çıkışı ya da iadesi olan her anahtarın satırlarına iz yazılır (fark 0 olsa da), iz O FİŞİN kimliğiyle; fiş `rez_sunucu_fis`
--   tablosunda işaretlenir (aynı fiş ikinci kez hesaplanmaz — birincil anahtar iki eşzamanlı işlemi de sıralar). Bir çağrıda birden çok
--   işlenmemiş fiş varsa (yalnız GEÇİŞTE: 206'dan önce kesilmiş izsiz ara proses fişi + sonraki fiş) fişler sırayla, her biri kendi hesabıyla
--   işlenir — fiş iptali yalnız o fişin etkisini geri alsın (11 Aralık: tek hesap izi son fişe yazıyordu; ilk fişin iptali tüketileni
--   bırakmıyordu, `sql/sunucu-206-178-takimi.js` G1).
--   Giriş yolları, aynı hesap:
--     · `fis_kes_rez` → `rez_tuketim_uygula('kes')`: sunucu hesabı; istemci farkı sunucunun satırlarında yok sayılır (bu satırlar fişte geçen
--       ürünlerin siparişteki bütün stok rezervasyonları — başka satır kalmaz; 178 kuralı yalnız bunların dışındakilere, olağan akışta yok).
--     · Sade `fis_kes` (iş vermenin önceki ara proses fişleri, farkı 0 çıkan teslim) ya da boş yük: stk_fis üstünde ERTELENMİŞ kısıt
--       tetikleyicisi `rez_sunucu_hesap` işlem sonunda (bütün satırlar yazılmışken) aynı hesabı yapar.
--     · `rez_tuketim_tamamla` (fişten SONRA ayrı rezervasyon yazan yol): iz görürse "zaten uygulandı"; görmezse `rez_tuketim_uygula` →
--       sunucu fişi işlenmiş bulur, istemci farkını yok sayar. REST yazması 178 `rez_tuketilen_koru` ile zaten yok sayılıyor.
--   `fis_kes_rez`: iş vermenin önceki fişi (rezFisler) SUNUCUNUN işlediği fişse kabul edilir (178'de izi olan önceki fiş KR147 idi — artık
--   önceki ara proses fişi kendi işleminde hesaplanıp iz aldığı için).
--   Hata olursa işlem bütünüyle geri alınır: fiş, stok, cari, atama, rezervasyon — hiçbir şey yazılmaz.
--
-- GEÇİCİ GÜVENLİ DURUŞ (kabul edilmiş kalıcı iş kuralı DEĞİL; kullanıcı 10 Aralık). İşlem atomik olarak reddedilir, bu akış henüz desteklenmiyor:
--   · KR161 — siparişte aynı ürün için hem stok hem ALIŞ rezervasyonu varken İADELİ teslim. Alış payları siparis_kalemleri.rezervasyonlar
--     (JSON) içinde, istemci fişten sonra ayrı yazıyor; iadenin dağılımı (havuz → stok → alış) o değere bağlı. Yanlış hesapla kabul edilmez.
--     İadesiz teslim ve iş verme sürer (stok payı alıştan bağımsız: önce stok tüketilir). Kalıcı çözüm (alış paylarını sunucu tablosuna
--     taşımak) ayrı iş — BAŞLATILMADI.
--   · KR162 — iadeli teslimde, siparişin bu üründeki bir üretim satırı (renk / ölçü kimliği boş) birden çok rezervasyon anahtarına uyuyorsa.
-- Alış tüketileni sunucu hesabında değil (değişmedi; istemci yazar).
--
-- EŞZAMANLILIK — TEK KİLİT SIRASI: kalem → ÜRETİM → (kasa) → fiş → rezervasyon. Teslim ve iş verme üretimi b4_teslim_denetle'de yazmadan önce
--   kilitler; iptal (fis_iptal_rez — istemcinin iptal yolu) artık AYNI sırayla, yazmadan önce kilitler; tetikleyici de üretimi rezervasyondan
--   önce ister (uretim_sil ve is_verme_iptal üretimi zaten ilk iş kilitliyor; fis_iptal_toplu'ya dokunulmadı). Rezervasyon satırları her üç
--   yolda kimlik sırasıyla tek deyimde kilitlenir; değerler kilitten sonra okunur. Ölçüm (gerçek RPC,
--   sunucu-206-yaris-rpc.js): teslim ↔ önceki teslimin iptali iki sırada da = sıralı sonuç; aynı anda başlatılınca 205'te kilitlenme (40P01)
--   çıkıyordu (ortak degisiklik sayacı üstünde: iptal rezervasyonu tutup sayacı, teslim sayacı tutup rezervasyonu bekliyordu) — bu dosyayla 0.
--   Sınır: üretimsiz fiş yolları (satış / alış) bu sıraya girmez; onlar üretim rezervasyonuna dokunmaz.
--   İSTİSNA (11 Aralık, K1 — çözülmedi, kayıt): uretim_plan_geri_al (174) rezervasyonu üretimden ÖNCE kilitler (rezervasyon → uretim_sil →
--   üretim). Sade fis_kes'in rezervasyon kilidi bu dosyada commit'ten fiş satırına öne alındı (rez_sunucu_kilit, aşağıda): "teslim açık →
--   plan geri alma" artık her seferinde KR158 (önceden her seferinde 40P01). Teslimin üretim kilidi ile fiş satırı arasındaki dar pencere
--   KALIR: plan geri alma tam o arada başlarsa 40P01 — 205'te fis_kes_rez için de aynı (sql/sunucu-206-teslim-silme-yaris.js, G).
--
-- KURULUM SIRASI: 205 ile aynı (istemci 1.744.485 yayında, min_istemci_surum ≥ 1.744.485) → bu dosya. İstemci değişikliği GEREKMEZ.
-- PARMAK İZİ (md5(prosrc)): rez_tuketim_uygula 4b1d80621b5982f4f9a4f5df90013271 (178) / 8f98a96fb8ee0539c263a2472d2efd51 (205) /
--   071ddb5543752a9026909d05ea24baa9 (bu dosya — yeniden çalıştırma);
--   fis_kes_rez ef764b01263487d95e6e9bd494b8b2cd (178) / 9d71a7a9f9b7f7f2906f8e13ebc93ed8 (bu dosya); rez_fis_iptal_tetik
--   f7e2edd55b159602292fe6b91f8b410d (178) / fb39c643d8fc466f41580be551a22f2e (bu dosya); fis_iptal_rez
--   a35d2794c78c1b562b3840baf1ab6ce2 (178) / 5decbaba07943dde802494825e4d7ec7 (bu dosya); rez_sunucu_kilit
--   a4a93f3cec79f0e0518ba0b30e75b479 (yeni, bu dosya; tetikleyici rez_sunucu_kilit AFTER INSERT stk_fis).
--   Geri alma: 206-rez-sunucu-hesap-geri-al.sql (→ 205).
-- Veri DEĞİŞMEZ: geçmiş rezervasyonlar düzeltilmez (kullanıcı kararı: otomatik düzeltme yok). Kurulumdan önce kesilmiş fişler hesaplanmaz.
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$
declare
  v_min text;
begin
  raise exception '206 KURULMAYACAK (11 Aralık kararı): yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql — hiçbir şey değiştirilmedi.';
  if to_regprocedure('public.rez_tuketim_uygula(text[],jsonb,text)') is null or to_regprocedure('public.fis_kes_rez(jsonb)') is null then
    raise exception '206: rez_tuketim_uygula / fis_kes_rez yok (178 kurulu değil) — hiçbir şey değiştirilmedi.';
  end if;
  if (select md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure)
       not in ('4b1d80621b5982f4f9a4f5df90013271', '8f98a96fb8ee0539c263a2472d2efd51', '071ddb5543752a9026909d05ea24baa9')
     or (select md5(prosrc) from pg_proc where oid = 'public.fis_kes_rez(jsonb)'::regprocedure)
       not in ('ef764b01263487d95e6e9bd494b8b2cd', '9d71a7a9f9b7f7f2906f8e13ebc93ed8')
     or (select md5(prosrc) from pg_proc where oid = 'public.rez_fis_iptal_tetik()'::regprocedure)
       not in ('f7e2edd55b159602292fe6b91f8b410d', 'fb39c643d8fc466f41580be551a22f2e')
     or (select md5(prosrc) from pg_proc where oid = 'public.fis_iptal_rez(jsonb)'::regprocedure)
       not in ('a35d2794c78c1b562b3840baf1ab6ce2', '5decbaba07943dde802494825e4d7ec7') then
    raise exception '206: rez_tuketim_uygula / fis_kes_rez / rez_fis_iptal_tetik / fis_iptal_rez beklenen gövde değil (178 / 205 değil, elle değişiklik ya da 204) — hiçbir şey değiştirilmedi. 203 sorgusunun sonucunu gönderin.';
  end if;
  select min_istemci_surum into v_min from public.stk_ayar where id = 'tekil';
  if coalesce(v_min, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
     or string_to_array(v_min, '.')::int[] < array[1, 744, 485] then
    raise exception '206: stk_ayar.min_istemci_surum en az 1.744.485 olmalı (şu an: %) — geri alma 205 gövdesine döner ve 205 bu eşiği ister. Hiçbir şey değiştirilmedi.', coalesce(v_min, 'boş');
  end if;
end $$;

-- İŞLENEN FİŞLER: sunucunun rezervasyon etkisini hesapladığı üretim fişleri (fiş başına bir kez). Birincil anahtar aynı fişin iki işlemde
-- iki kez hesaplanmasını da önler (ikinci işlem birincinin bitmesini bekler, sonra çakışmayı görüp atlar). İstemci okumaz / yazmaz.
create table if not exists public.rez_sunucu_fis (
  fis_id text primary key,
  zaman timestamptz not null default now()
);
alter table public.rez_sunucu_fis enable row level security;
revoke all on table public.rez_sunucu_fis from public, anon, authenticated;

-- SUNUCU HESABI. p_fisler: bu çağrının fişleri (tetikleyicide tek fiş; `fis_kes_rez`te önceki fişler + yeni fiş; `rez_tuketim_tamamla`da
-- önceki fişler + kesilmiş fiş). Yalnız henüz işlenmemiş, iptal edilmemiş üretim fişleri hesaplanır; birden çoksa SIRAYLA, her fiş kendi
-- hesabıyla ve kendi iziyle (sonraki fişin önceki teslimleri arasında öncekiler sayılır; öncekinin hesabında sonrakiler sayılmaz).
-- Döner: siparişin, fişlerde geçen ürünlerdeki BÜTÜN stok rezervasyonlarının kimlikleri — istemcinin farkı bu satırlarda yok sayılır
-- (önceki fişler zaten işlenmişse de: onların etkisi kendi işlemlerinde yazıldı).
create or replace function public.rez_sunucu_hesap(p_fisler text[], p_sid text) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  v_sahip text[];
  v_yeni text[];
  v_fis text;
  v_kal jsonb;     -- {hareket kimliği: kalan çıkış} — bir satır birden çok anahtara uyuyorsa iki kez tüketilmesin
  g record;
  r record;
  v_tuk numeric; v_iad numeric; v_rmik numeric; v_rtuk numeric; v_net numeric; v_onc numeric;
  v_dus numeric; v_rz numeric; v_iadeR numeric; v_kalan numeric; v_m numeric; v_yeni_t numeric;
  v_hedef jsonb;
  v_tum text[];    -- bu çağrıda işaretlenen fişler (sıralı)
  v_haric text[];  -- önceki teslimlerin netinden çıkarılacaklar: hesaplanan fiş ve ondan SONRAKİLER
  v_i int;
begin
  if p_sid is null or coalesce(array_length(p_fisler, 1), 0) = 0 then return '{}'::text[]; end if;
  -- 1) KİLİT: fişlerde geçen ürünlerin bu siparişteki BÜTÜN stok rezervasyonları, kimlik sırasıyla (rez_tuketim_uygula ve
  --    rez_fis_iptal_tetik ile aynı küme ve sıra → kilitlenme yok). Aşağıdaki her okuma bu deyimden SONRA (READ COMMITTED: kilidi
  --    bırakan işlemin fişi / iptali görünür).
  perform 1 from public.stok_rezervasyonlari s
   where s.siparis_id = p_sid and s.urun_id in (select h.urun_id from public.stk_hareket h where h.fis_id = any(p_fisler))
   order by s.id for update;
  v_sahip := array(select s.id from public.stok_rezervasyonlari s
                    where s.siparis_id = p_sid and s.urun_id in (select h.urun_id from public.stk_hareket h where h.fis_id = any(p_fisler))
                    order by s.id);
  -- 2) Hesaplanacak fişler: üretim fişi, iptal değil, daha önce ne sunucuda ne 178 istemci yolunda (iz) işlenmiş. İşaret aynı deyimde.
  with ekle as (
    insert into public.rez_sunucu_fis (fis_id)
    select f.id from public.stk_fis f
     where f.id = any(p_fisler) and f.uretim_id is not null and not coalesce(f.iptal, false)
       and not exists (select 1 from public.rez_tuketim_iz z where z.fis_id = f.id and z.yon = 'kes')
    on conflict (fis_id) do nothing
    returning fis_id)
  select array_agg(fis_id order by array_position(p_fisler, fis_id)) into v_yeni from ekle;
  if coalesce(array_length(v_yeni, 1), 0) = 0 then return v_sahip; end if;
  v_tum := v_yeni;
  for v_i in 1 .. array_length(v_tum, 1) loop
  v_fis := v_tum[v_i];
  v_yeni := array[v_fis];
  v_haric := v_tum[v_i:array_length(v_tum, 1)];
  select coalesce(jsonb_object_agg(h.id, -h.miktar), '{}'::jsonb) into v_kal
    from public.stk_hareket h
   where h.fis_id = any(v_yeni) and not coalesce(h.iptal, false) and h.miktar < 0
     and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme';
  -- 3) Anahtar (ürün, renk kimliği, ölçü kimliği) başına hesap.
  for g in select distinct s.urun_id urun, s.renk_id renk, s.olcu_id olcu
             from public.stok_rezervasyonlari s
            where s.siparis_id = p_sid
              and s.urun_id in (select h.urun_id from public.stk_hareket h where h.fis_id = any(v_yeni) and not coalesce(h.iptal, false))
            order by 1, 2, 3 loop
    -- Bu fişlerde anahtarın kalan çıkışı ve iadesi (renk / ölçü kimliği boşsa eşleşir — 205 v_kap kuralı).
    select coalesce(sum((v_kal ->> h.id)::numeric) filter (where v_kal ? h.id), 0),
           coalesce(sum(h.miktar) filter (where h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade'), 0)
      into v_tuk, v_iad
      from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
     where h.fis_id = any(v_yeni) and h.urun_id = g.urun and not coalesce(h.iptal, false)
       and (g.renk is null or v.renk_id is null or v.renk_id = g.renk)
       and (g.olcu is null or v.olcu_id is null or v.olcu_id = g.olcu);
    continue when v_tuk < 0.000001 and v_iad < 0.000001;
    if v_iad >= 0.000001 then
      -- KR161 — GEÇİCİ GÜVENLİ DURUŞ (kabul edilmiş iş kuralı DEĞİL): stok + alış rezervasyonlu üründe iadeli teslim. Alış payları
      -- siparis_kalemleri.rezervasyonlar (JSON) içinde, istemci fişten SONRA ayrı yazıyor; iadenin dağılımı (havuz → stok → alış) ve
      -- önceki teslimin rezervasyonsuz kısmı o değere bağlı — fişle aynı işlemde güvenilir değil. Yanlış hesapla kabul etmek yerine işlem
      -- atomik olarak reddedilir.
      if exists (select 1 from public.siparis_kalemleri k join public.siparisler sp on sp.id = k.siparis_id
                  where sp.tip = 'Alış' and k.urun_id::text = g.urun and jsonb_typeof(k.rezervasyonlar) = 'array'
                    and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re where re ->> 'siparisId' = p_sid)) then
        raise exception 'KR161: Bu akış henüz desteklenmiyor — işlem atomik olarak reddedildi, hiçbir kayıt değişmedi (teslim kaydedilmedi). Siparişte aynı ürün (%) için hem stok hem alış rezervasyonu varken iadeli teslimin rezervasyon etkisi sunucuda güvenle hesaplanamıyor. İadesiz teslim kaydedilebilir; iade için yöneticiye bildirin.',
          g.urun using errcode = 'KR161';
      end if;
      -- KR162 — GEÇİCİ GÜVENLİ DURUŞ: siparişin bu üründeki bir üretim satırı (renk / ölçü kimliği boş) birden çok rezervasyon anahtarına
      -- uyuyor; önceki teslimlerin net tüketimi iki anahtarda birden sayılırdı.
      if exists (select 1 from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.uretim u on u.id::text = h.uretim_id
                         left join public.stk_varyant v on v.id = h.varyant_id
                  where u.rezervasyon_siparis_id::text = p_sid and h.urun_id = g.urun and f.uretim_id is not null
                    and not coalesce(f.iptal, false) and not coalesce(h.iptal, false)
                    and (select count(distinct (s.renk_id, s.olcu_id)) from public.stok_rezervasyonlari s
                          where s.siparis_id = p_sid and s.urun_id = g.urun
                            and (s.renk_id is null or v.renk_id is null or v.renk_id = s.renk_id)
                            and (s.olcu_id is null or v.olcu_id is null or v.olcu_id = s.olcu_id)) > 1) then
        raise exception 'KR162: Bu akış henüz desteklenmiyor — işlem atomik olarak reddedildi, hiçbir kayıt değişmedi (teslim kaydedilmedi). Ürün (%) satırı renk / ölçü kimliği boş olduğu için siparişin birden çok rezervasyon anahtarına uyuyor; iadeli teslimin rezervasyon etkisi güvenle hesaplanamıyor. İadesiz teslim kaydedilebilir; yöneticiye bildirin.',
          g.urun using errcode = 'KR162';
      end if;
    end if;
    select coalesce(sum(greatest(coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0), 0)), 0), coalesce(sum(coalesce(s.tuketilen, 0)), 0)
      into v_rmik, v_rtuk
      from public.stok_rezervasyonlari s
     where s.siparis_id = p_sid and s.urun_id = g.urun and s.renk_id is not distinct from g.renk and s.olcu_id is not distinct from g.olcu;
    v_dus := least(v_rmik, v_tuk);
    v_iadeR := 0;
    if v_iad >= 0.000001 then
      -- Önceki teslimlerin net tüketimi (siparişe bağlı bütün emirlerin iptal edilmemiş üretim hareketleri, bu çağrının fişleri hariç).
      select coalesce(sum(case when h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme' then -h.miktar
                               when h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' then -h.miktar else 0 end), 0)
        into v_net
        from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
             join public.uretim u on u.id::text = h.uretim_id
             left join public.stk_varyant v on v.id = h.varyant_id
       where u.rezervasyon_siparis_id::text = p_sid and h.urun_id = g.urun
         and not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and f.uretim_id is not null
         and h.fis_id <> all(v_haric)
         and (g.renk is null or v.renk_id is null or v.renk_id = g.renk)
         and (g.olcu is null or v.olcu_id is null or v.olcu_id = g.olcu);
      v_onc := greatest(v_net - v_rtuk, 0);
      v_rz := v_tuk - v_dus + v_onc;
      v_iadeR := least(v_rtuk + v_dus, greatest(v_iad - v_rz, 0));
    end if;
    -- Tüketilen çıkış satırlardan düşülür (aynı satır sonraki anahtarda yeniden sayılmasın).
    v_kalan := v_dus;
    for r in select h.id from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
              where v_kal ? h.id and h.urun_id = g.urun
                and (g.renk is null or v.renk_id is null or v.renk_id = g.renk)
                and (g.olcu is null or v.olcu_id is null or v.olcu_id = g.olcu)
              order by h.id loop
      exit when v_kalan < 0.000001;
      v_m := least((v_kal ->> r.id)::numeric, v_kalan);
      v_kal := jsonb_set(v_kal, array[r.id], to_jsonb((v_kal ->> r.id)::numeric - v_m));
      v_kalan := v_kalan - v_m;
    end loop;
    -- Satır dağılımı (istemci stokRezervasyonTuket ile aynı): 1) düş FIFO (tarih, kimlik) kalanı olana, 2) iadeR FIFO tüketileni olana.
    v_hedef := '{}'::jsonb;
    v_kalan := v_dus;
    for r in select s.id, coalesce(s.miktar, 0) miktar, coalesce(s.tuketilen, 0) tuk from public.stok_rezervasyonlari s
              where s.siparis_id = p_sid and s.urun_id = g.urun and s.renk_id is not distinct from g.renk and s.olcu_id is not distinct from g.olcu
              order by s.tarih, s.id loop
      v_m := least(greatest(r.miktar - r.tuk, 0), greatest(v_kalan, 0));
      v_hedef := v_hedef || jsonb_build_object(r.id, r.tuk + v_m);
      v_kalan := v_kalan - v_m;
    end loop;
    v_kalan := v_iadeR;
    for r in select s.id from public.stok_rezervasyonlari s
              where s.siparis_id = p_sid and s.urun_id = g.urun and s.renk_id is not distinct from g.renk and s.olcu_id is not distinct from g.olcu
              order by s.tarih, s.id loop
      v_yeni_t := (v_hedef ->> r.id)::numeric;
      v_m := least(v_yeni_t, greatest(v_kalan, 0));
      v_hedef := v_hedef || jsonb_build_object(r.id, v_yeni_t - v_m);
      v_kalan := v_kalan - v_m;
    end loop;
    perform set_config('rez.kapi', 'acik', true);
    for r in select s.id, coalesce(s.tuketilen, 0) tuk, coalesce(s.miktar, 0) miktar from public.stok_rezervasyonlari s
              where s.siparis_id = p_sid and s.urun_id = g.urun and s.renk_id is not distinct from g.renk and s.olcu_id is not distinct from g.olcu
              order by s.id loop
      v_yeni_t := round(least(greatest((v_hedef ->> r.id)::numeric, 0), r.miktar), 6);
      if abs(v_yeni_t - r.tuk) >= 0.000001 then
        update public.stok_rezervasyonlari set tuketilen = v_yeni_t where id = r.id;
      end if;
      -- Her satıra iz (fark 0 olsa da): "sunucu hesapladı" — fiş iptali tersine çevirir, rez_tuketim_tamamla görünce farkı uygulamaz.
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra) values (v_fis, r.id, 'kes', v_yeni_t - r.tuk, r.tuk, v_yeni_t);
    end loop;
    perform set_config('rez.kapi', '', true);
  end loop;
  end loop;   -- fiş döngüsü
  return v_sahip;
end $$;
revoke all on function public.rez_sunucu_hesap(text[], text) from public, anon, authenticated;

-- YÜKSÜZ YOL: işlem sonunda (fişin bütün satırları yazılmışken) hesaplanmamış üretim fişini hesaplar — sade `fis_kes` (iş vermenin önceki
-- ara proses fişleri, rezervasyon farkı 0 çıkan teslim) ya da boş yüklü `fis_kes_rez`.
create or replace function public.rez_sunucu_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_sid text;
  v_iptal boolean;
begin
  if new.uretim_id is null then return null; end if;
  select f.iptal into v_iptal from public.stk_fis f where f.id = new.id;
  if not found or coalesce(v_iptal, false) then return null; end if;
  if exists (select 1 from public.rez_sunucu_fis x where x.fis_id = new.id) then return null; end if;
  if exists (select 1 from public.rez_tuketim_iz z where z.fis_id = new.id and z.yon = 'kes') then return null; end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = new.uretim_id;
  if v_sid is null then return null; end if;
  perform public.rez_sunucu_hesap(array[new.id], v_sid);
  return null;
end $$;
revoke all on function public.rez_sunucu_tetik() from public, anon, authenticated;

drop trigger if exists rez_sunucu_hesap on public.stk_fis;
create constraint trigger rez_sunucu_hesap after insert on public.stk_fis
  deferrable initially deferred for each row execute function public.rez_sunucu_tetik();

-- ERKEN KİLİT (11 Aralık, K1): ertelenmiş hesap rezervasyon kilidini COMMIT anında istiyordu. Teslim üretimi `b4_teslim_denetle`'de
-- tuttuğu hâlde rezervasyonu ancak commit'te isteyince, arada rezervasyonu ÖNCE kilitleyen bir işlem (uretim_plan_geri_al: rezervasyon →
-- uretim_sil → üretim) girerse iki işlem birbirini bekliyordu (sade fis_kes ↔ plan geri alma: 206'da her seferinde 40P01; 205'te KR010).
-- Burada kilit, üretim fişi satırı eklenir eklenmez (ertelenmemiş, aynı çağrı içinde) alınır: siparişin BÜTÜN stok rezervasyonları,
-- kimlik sırasıyla — hesabın sonradan isteyeceği kümenin üst kümesi, aynı sırada (rez_tuketim_uygula, rez_fis_iptal_tetik de kimlik
-- sırasıyla). Böylece sade fis_kes, fis_kes_rez ile aynı anda kilitler; hesap commit'te yeni kilit istemez. Hiçbir şey yazmaz.
-- SINIR (kayıt, ölçüldü): uretim_plan_geri_al rezervasyonu üretimden önce kilitlediği için, teslimin üretim kilidi (b4, fis_kes
-- gövdesinde) ile bu satır arasındaki dar pencere kapanmaz — sınama kopyasında pencere yapay olarak genişletilince 40P01 (sade ve
-- fis_kes_rez); aynı pencere 205'te fis_kes_rez için de var. Kilitlenmede PostgreSQL işlemlerden birini bütünüyle geri alır (yarım
-- kayıt yok, ölçüldü). Bu dosyadaki tetikleyicilerle kapatılamaz: b4 tetikleyici değil, fis_kes gövdesinden çağrılır; rezervasyonu
-- üretimden önce almak da fis_iptal_rez / rez_fis_iptal_tetik'in üretim → rezervasyon sırasını ters çevirirdi. Kökten çözüm
-- uretim_plan_geri_al'ın sırasıdır (174; bu dosyanın kapsamı değil, ayrı onay).
create or replace function public.rez_sunucu_kilit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_sid text;
begin
  if new.uretim_id is null or coalesce(new.iptal, false) then return null; end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = new.uretim_id;
  if v_sid is null then return null; end if;
  perform 1 from public.stok_rezervasyonlari s where s.siparis_id = v_sid order by s.id for update;
  return null;
end $$;
revoke all on function public.rez_sunucu_kilit() from public, anon, authenticated;

drop trigger if exists rez_sunucu_kilit on public.stk_fis;
create trigger rez_sunucu_kilit after insert on public.stk_fis for each row execute function public.rez_sunucu_kilit();

create or replace function public.rez_tuketim_uygula(p_fisler text[], p_rez jsonb, p_yon text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p_rez);
  v_uretim text;
  v_sid text;
  v_hata text;
  v_kap jsonb := '[]'::jsonb;     -- [{fis, urun, renk, olcu, tuk, iad}] — fiş sırasıyla
  v_k jsonb;
  v_i int;
  x jsonb;
  r public.stok_rezervasyonlari;
  v_once numeric; v_sonra numeric; v_d numeric; v_cur numeric; v_hedef numeric; v_a numeric;
  v_tur text; v_kalan numeric; v_m numeric; v_pay jsonb; v_kalan_a numeric;
  v_idler text[] := '{}';
  v_sunucu text[] := '{}';   -- 206: sunucunun sahiplendiği satırlar (istemci farkı yok sayılır)
begin
  if p_yon not in ('kes', 'iptal_eski') then raise exception 'rez_tuketim_uygula: yön %', p_yon using errcode = '22023'; end if;
  -- Boş yük: hesap ertelenmiş tetikleyicide (206 rez_sunucu_hesap).
  if jsonb_array_length(v_rez) = 0 then return '[]'::jsonb; end if;
  -- KR146 BİÇİM: her girdi { id metin, once sayı ≥ 0, sonra sayı ≥ 0 }, en çok 6 ondalık, kimlik bir kez.
  if exists (select 1 from jsonb_array_elements(v_rez) e
              where jsonb_typeof(e) <> 'object' or coalesce(btrim(e ->> 'id'), '') = ''
                 or jsonb_typeof(e -> 'once') is distinct from 'number' or jsonb_typeof(e -> 'sonra') is distinct from 'number'
                 or (e ->> 'once')::numeric < 0 or (e ->> 'sonra')::numeric < 0
                 or (e ->> 'once')::numeric <> round((e ->> 'once')::numeric, 6) or (e ->> 'sonra')::numeric <> round((e ->> 'sonra')::numeric, 6))
     or (select count(*) from jsonb_array_elements(v_rez)) <> (select count(distinct e ->> 'id') from jsonb_array_elements(v_rez) e) then
    raise exception 'KR146: Rezervasyon tüketim yükü tutarsız (kimlik / önceki / sonraki değer; en çok 6 ondalık, kimlik bir kez). Hiçbir kayıt değişmedi'
      using errcode = 'KR146';
  end if;
  -- KR147 BAĞ — fişler: hepsi üretim fişi, aynı emir; emir sunucuda ve siparişe bağlı.
  select string_agg(distinct coalesce(fid, '?'), ', ') into v_hata from unnest(p_fisler) fid
   where not exists (select 1 from public.stk_fis f where f.id = fid and f.uretim_id is not null
                       and f.iptal = (p_yon = 'iptal_eski'));
  if v_hata is not null or coalesce(array_length(p_fisler, 1), 0) = 0 then
    raise exception 'KR147: Rezervasyon tüketimi bu fişe bağlanamaz (%: üretim fişi değil, emri yok ya da durumu uygun değil). Hiçbir kayıt değişmedi', coalesce(v_hata, 'fiş yok')
      using errcode = 'KR147';
  end if;
  select min(f.uretim_id), count(distinct f.uretim_id) into v_uretim, v_i from public.stk_fis f where f.id = any(p_fisler);
  if v_i <> 1 then
    raise exception 'KR147: Rezervasyon tüketiminin fişleri farklı emirlerin (%). Hiçbir kayıt değişmedi', array_to_string(p_fisler, ', ') using errcode = 'KR147';
  end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = v_uretim;
  if v_sid is null then
    raise exception 'KR147: Emir (%) sunucuda yok ya da bir satış siparişine bağlı değil — rezervasyon tüketimi yazılamaz. Hiçbir kayıt değişmedi', v_uretim
      using errcode = 'KR147';
  end if;
  -- Rezervasyon satırları kimlik sırasıyla kilitlenir (KR149: yok). 206: sunucu hesabının satırları (siparişin, fişlerdeki ürünlerde)
  -- AYNI deyimde — iki ayrı kilit sırası iki işlemi kilitleyebilirdi.
  v_idler := array(select e ->> 'id' from jsonb_array_elements(v_rez) e order by e ->> 'id');
  perform 1 from public.stok_rezervasyonlari s
   where s.id::text = any(v_idler)
      or (p_yon = 'kes' and s.siparis_id::text = v_sid
          and s.urun_id::text in (select h.urun_id::text from public.stk_hareket h where h.fis_id = any(p_fisler)))
   order by s.id for update;
  select string_agg(i, ', ') into v_hata from unnest(v_idler) i where not exists (select 1 from public.stok_rezervasyonlari s where s.id::text = i);
  if v_hata is not null then
    raise exception 'KR149: Rezervasyon sunucuda yok (%) — bu arada silinmiş (plan geri alma / sipariş iptali). Sayfayı yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR149';
  end if;
  select string_agg(s.id::text || ' (sipariş ' || coalesce(s.siparis_id::text, 'yok') || ')', ', ') into v_hata
    from public.stok_rezervasyonlari s where s.id::text = any(v_idler) and s.siparis_id::text is distinct from v_sid;
  if v_hata is not null then
    raise exception 'KR147: Rezervasyon bu emrin siparişine (%) ait değil: %. Hiçbir kayıt değişmedi', v_sid, v_hata using errcode = 'KR147';
  end if;
  -- Fişlerin satır kapasitesi: [fiş, ürün, renk kimliği, ölçü kimliği] başına reçete / elle ÇIKIŞ (EkMalzeme hariç) ve "-İade" GİRİŞ.
  select coalesce(jsonb_agg(jsonb_build_object('fis', a.fis_id, 'urun', a.urun_id, 'renk', a.renk_id, 'olcu', a.olcu_id, 'tuk', a.tuk, 'iad', a.iad)
                            order by array_position(p_fisler, a.fis_id), a.urun_id, a.renk_id, a.olcu_id), '[]'::jsonb)
    into v_kap
    from (select h.fis_id, h.urun_id::text urun_id, v.renk_id::text renk_id, v.olcu_id::text olcu_id,
                 coalesce(sum(-h.miktar) filter (where h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme'), 0) tuk,
                 coalesce(sum(h.miktar) filter (where h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade'), 0) iad
            from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
           where h.fis_id = any(p_fisler)
           group by 1, 2, 3, 4) a;

  -- 206: fişlerin stok rezervasyon etkisi SUNUCUDA hesaplanır (iadeli ve iadesiz; 204/205'in KR160 denetiminin ve 178'in istemci farkı
  -- kuralının yerine). Bayat, eksik ya da yanlış yük sonucu etkilemez.
  if p_yon = 'kes' then v_sunucu := public.rez_sunucu_hesap(p_fisler, v_sid); end if;

  perform set_config('rez.kapi', 'acik', true);
  for x in select e from jsonb_array_elements(v_rez) e order by e ->> 'id' loop
    continue when (x ->> 'id') = any(v_sunucu);   -- 206: sunucunun satırı, istemci farkı yok sayılır
    select * into r from public.stok_rezervasyonlari s where s.id::text = x ->> 'id';
    v_once := (x ->> 'once')::numeric; v_sonra := (x ->> 'sonra')::numeric; v_d := v_sonra - v_once;
    if abs(v_d) < 0.000001 then continue; end if;
    -- Kapasite türü: kesimde artış tüketim, düşüş iade; eski fiş geri almasında tersi.
    v_tur := case when (p_yon = 'kes') = (v_d > 0) then 'tuk' else 'iad' end;
    v_kalan := abs(v_d);
    v_pay := '[]'::jsonb;
    for v_i in 0 .. jsonb_array_length(v_kap) - 1 loop
      exit when v_kalan < 0.000001;
      v_k := v_kap -> v_i;
      continue when v_k ->> 'urun' is distinct from r.urun_id::text;
      continue when r.renk_id is not null and v_k ->> 'renk' is not null and v_k ->> 'renk' <> r.renk_id::text;
      continue when r.olcu_id is not null and v_k ->> 'olcu' is not null and v_k ->> 'olcu' <> r.olcu_id::text;
      v_m := least(v_kalan, (v_k ->> v_tur)::numeric);
      continue when v_m <= 0;
      v_kap := jsonb_set(v_kap, array[v_i::text, v_tur], to_jsonb((v_k ->> v_tur)::numeric - v_m));
      v_pay := v_pay || jsonb_build_array(jsonb_build_object('fis', v_k ->> 'fis', 'm', v_m));
      v_kalan := v_kalan - v_m;
    end loop;
    if v_kalan >= 0.000001 then
      raise exception 'KR148: Rezervasyon % (%) için % % fişin satırlarını aşıyor (fiş: %, karşılanmayan %). Hiçbir kayıt değişmedi',
        r.id, coalesce(r.urun_ad, r.urun_id::text), case when v_tur = 'tuk' then 'tüketim' else 'iade' end, round(abs(v_d), 6),
        array_to_string(p_fisler, ', '), round(v_kalan, 6) using errcode = 'KR148';
    end if;
    v_cur := coalesce(r.tuketilen, 0);
    v_hedef := case when abs(v_cur - v_once) < 0.000001 then v_sonra else v_cur + v_d end;
    v_hedef := round(least(greatest(v_hedef, 0), coalesce(r.miktar, 0)), 6);
    v_a := v_hedef - v_cur;
    if abs(v_a) < 0.000001 then continue; end if;
    update public.stok_rezervasyonlari set tuketilen = v_hedef where id = r.id;
    -- İz fiş başına: uygulanan (kırpılmış olabilir) fark, kapasitenin kullanıldığı fişlere sırayla paylaştırılır.
    v_kalan_a := abs(v_a);
    for v_k in select y from jsonb_array_elements(v_pay) y loop
      exit when v_kalan_a < 0.000001;
      v_m := least(v_kalan_a, (v_k ->> 'm')::numeric);
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra)
      values (v_k ->> 'fis', r.id::text, p_yon, sign(v_a) * v_m, v_cur, v_hedef);
      v_kalan_a := v_kalan_a - v_m;
    end loop;
  end loop;
  perform set_config('rez.kapi', '', true);
  -- 206: yanıt sunucunun hesapladığı satırları da taşır (istemci yerel listesini onlarla günceller).
  return public.rez_satirlari(array(select distinct unnest(v_idler || v_sunucu)));
end $$;
revoke all on function public.rez_tuketim_uygula(text[], jsonb, text) from public, anon, authenticated;

-- FİŞ + REZERVASYON (178; 206: önceki fiş SUNUCUNUN işlediği fişse kabul — iş vermenin önceki ara proses fişleri kendi işlemlerinde
-- hesaplandı, son fişle gelen istemci farkı o satırlarda zaten yok sayılır).
create or replace function public.fis_kes_rez(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p -> 'rez');
  v_once text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'rezFisler')));
  v_kurulum timestamptz;
  r jsonb;
  v_fis text;
  v_hata text;
begin
  r := public.fis_kes(p - 'rez' - 'rezFisler');
  v_fis := r ->> 'fisNo';
  if jsonb_array_length(v_rez) = 0 then return r || jsonb_build_object('rez', '[]'::jsonb, 'rezSunucu', true); end if;
  -- AYNI İSTEK İKİNCİ KEZ (yanıt kaybı): fiş ilk çağrıda kesildi ve fark AYNI işlemde uygulandı — yeniden uygulanmaz.
  if coalesce((r ->> 'zatenVar')::boolean, false) then
    return r || jsonb_build_object('rez', public.rez_satirlari(array(select e ->> 'id' from jsonb_array_elements(v_rez) e)), 'rezSunucu', true,
      'rezZatenUygulandi', exists (select 1 from public.rez_tuketim_iz z where z.fis_id = any(v_once || v_fis) and z.yon = 'kes'));
  end if;
  select rez_tuketim_kurulum into v_kurulum from public.stk_ayar where id = 'tekil';
  select string_agg(o, ', ') into v_hata from unnest(v_once) o
   where not exists (select 1 from public.stk_fis f, public.stk_fis a where f.id = o and a.id = v_fis and f.uretim_id = a.uretim_id
                       and not f.iptal and f.olusturma >= greatest(coalesce(v_kurulum, now()), now() - interval '30 minutes'))
      or (exists (select 1 from public.rez_tuketim_iz z where z.fis_id = o)
          and not exists (select 1 from public.rez_sunucu_fis x where x.fis_id = o));   -- 206: sunucunun işlediği önceki fiş kabul
  if v_hata is not null then
    raise exception 'KR147: Önceki fiş (%) bu iş vermenin fişi olarak kullanılamaz (başka emrin, iptal, eski ya da rezervasyonu zaten uygulanmış). Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR147';
  end if;
  return r || jsonb_build_object('rez', public.rez_tuketim_uygula(v_once || v_fis, v_rez, 'kes'), 'rezSunucu', true);
end $$;
revoke all on function public.fis_kes_rez(jsonb) from public, anon;
grant execute on function public.fis_kes_rez(jsonb) to authenticated;

-- FİŞ İPTALİ + REZERVASYON (178'deki fis_iptal_rez): yalnız kilit sırası eklendi (kalem → üretim), gövdenin geri kalanı 178 ile AYNI.
create or replace function public.fis_iptal_rez(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p -> 'rez');
  r jsonb;
  v_hedef text[];
  v_eski text[];
  v_idler text[];
  v_kilit text[];
begin
  -- 206 (10 Aralık) KİLİT SIRASI teslimle AYNI: kalem → ÜRETİM → (fis_iptal_toplu: kasa → fiş) → tetikleyici: rezervasyon. Teslim ve iş verme
  -- (fis_kes → b4_teslim_denetle) üretimi yazmadan ÖNCE kilitler, rezervasyonu en sonda; iptal üretimi hiç kilitlemiyordu: fişi güncelliyor,
  -- tetikleyicisi rezervasyonu tutup ortak degisiklik sayacını bekliyordu, teslim ise sayacı tutup rezervasyonu → ikisi aynı anda gelince
  -- kilitlenme (40P01; 205'te ölçüldü). Artık iptal teslimin tuttuğu üretimde bekler (ya da teslim iptalin tuttuğunda); kalan sıra değişmez.
  -- Kalem kümesi fis_iptal_toplu'nunkiyle aynı (orada yeniden kilitlemek etkisiz). Yetki ve sayı denetimi fis_iptal_toplu'da.
  v_kilit := array(select distinct x from (select jsonb_array_elements_text(public.stk_dizi(p -> 'fisler')) x
               union select f.bagli_fis from public.stk_fis f where f.id in (select jsonb_array_elements_text(public.stk_dizi(p -> 'fisler')))
                 and f.bagli_fis is not null) q where x is not null);
  perform public.fis_kalem_kilitle(array(select distinct x from (
             select coalesce(h.kalem_id, h.gecmis_kalem_id) x from public.stk_hareket h where h.fis_id = any(v_kilit)
             union select unnest(public.fis_kalem_idleri(jsonb_build_object('alt', p -> 'alt')))) q where x is not null order by x));
  perform 1 from public.uretim u where u.id in (select f.uretim_id from public.stk_fis f where f.id = any(v_kilit) and f.uretim_id is not null)
   order by u.id for update;
  r := public.fis_iptal_toplu(p - 'rez');
  -- Bu çağrının iptal ettiği fişler (bağlı fiş dahil; "zaten iptal" olanlar hariç — onların etkisi önceki çağrıda).
  v_hedef := array(select distinct x from (
                select y ->> 'fisNo' x from jsonb_array_elements(public.stk_dizi(r -> 'fisler')) y where not coalesce((y ->> 'zatenIptal')::boolean, false)
                union all select y ->> 'bagliFisNo' from jsonb_array_elements(public.stk_dizi(r -> 'fisler')) y
                 where not coalesce((y ->> 'zatenIptal')::boolean, false)) q where x is not null);
  v_eski := array(select f from unnest(v_hedef) f where not exists (select 1 from public.rez_tuketim_iz z where z.fis_id = f and z.yon = 'kes')
                    and exists (select 1 from public.stk_fis s where s.id = f and s.uretim_id is not null));
  v_idler := array(select distinct z.rez_id from public.rez_tuketim_iz z where z.fis_id = any(v_hedef) and z.yon = 'iptal')
          || array(select e ->> 'id' from jsonb_array_elements(v_rez) e);
  if jsonb_array_length(v_rez) > 0 and coalesce(array_length(v_eski, 1), 0) > 0 then
    perform public.rez_tuketim_uygula(v_eski, v_rez, 'iptal_eski');
  end if;
  return r || jsonb_build_object('rez', public.rez_satirlari(v_idler), 'rezSunucu', true,
    'rezEskiUygulandi', jsonb_array_length(v_rez) > 0 and coalesce(array_length(v_eski, 1), 0) > 0);
end $$;
revoke all on function public.fis_iptal_rez(jsonb) from public, anon;
grant execute on function public.fis_iptal_rez(jsonb) to authenticated;

-- İPTALDE İZ TERSİNE (178 ile aynı iş; 206: KİLİT DÜZENİ teslimle aynı). Önce fişte geçen ürünlerin siparişteki BÜTÜN stok rezervasyonları
-- (rez_sunucu_hesap'ın kümesi) ile izin işaret ettiği satırlar TEK deyimde kimlik sırasıyla kilitlenir; iz bu kilitten SONRA okunur.
-- Böylece aynı siparişte teslim ile önceki teslimin geri alınması sıralanır: hangisi önce kilitlerse öteki onun sonucunu görür
-- (kayıp güncelleme yok), iki işlem satırları aynı sırayla istediği için kilitlenme yok.
create or replace function public.rez_fis_iptal_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  z record;
  v_sid text;
  v_cur numeric; v_miktar numeric; v_hedef numeric;
begin
  if not (new.iptal and not coalesce(old.iptal, false)) then return null; end if;
  -- Üretim önce (teslim / iş verme / uretim_sil / is_verme_iptal ile aynı sıra: üretim → rezervasyon); fis_iptal_rez tuttuysa etkisiz.
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = new.uretim_id for update;
  perform 1 from public.stok_rezervasyonlari s
   where s.id in (select rez_id from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi)
      or (v_sid is not null and s.siparis_id = v_sid and s.urun_id in (select h.urun_id from public.stk_hareket h where h.fis_id = new.id))
   order by s.id for update;
  perform set_config('rez.kapi', 'acik', true);
  for z in select * from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi order by rez_id, id loop
    select coalesce(s.tuketilen, 0), coalesce(s.miktar, 0) into v_cur, v_miktar from public.stok_rezervasyonlari s where s.id = z.rez_id;
    if found then
      v_hedef := round(least(greatest(v_cur - z.artis, 0), v_miktar), 6);
      if abs(v_hedef - v_cur) >= 0.000001 then
        update public.stok_rezervasyonlari set tuketilen = v_hedef where id = z.rez_id;
      end if;
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra) values (new.id, z.rez_id, 'iptal', v_hedef - v_cur, v_cur, v_hedef);
    end if;
    update public.rez_tuketim_iz set geri_alindi = true where id = z.id;
  end loop;
  perform set_config('rez.kapi', '', true);
  return null;
end $$;
revoke all on function public.rez_fis_iptal_tetik() from public, anon, authenticated;
-- Tetikleyici (rez_fis_iptal, 178) aynı kalır; yalnız gövde değişti.

commit;

-- Kurulumdan sonra (bilgi): select proname, md5(prosrc) from pg_proc where proname in ('rez_tuketim_uygula', 'fis_kes_rez', 'rez_fis_iptal_tetik', 'fis_iptal_rez', 'rez_sunucu_kilit');
