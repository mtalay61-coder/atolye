-- M5 — A5 SATIŞ SEVKİ (YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Kapsam: stok-v2/tasarim/242-A5-SATIS-SEVKI-KAPSAMI.md (kararların uygulamaya bağlanması). Hata kodları M2520–M2539.
-- Önkoşul: A1–A3 + M4…M4-5b kurulu (stk2_s3_bag, stk2_a3_ih_toplam var). Dosya tek işlemdir. Geri alma: M5-satis-sevki-geri-al.sql.
--
-- NE EKLER:
--   * SEV fiş türü (satış sevki = irsaliye) + başlık (stk2_sevk) + kimlikli irsaliye satırı (stk2_sevk_satir).
--   * Satış kalemi eşlemesi (stk2_satis_kalem_esle), satış ihtiyacı açma (stk2_satis_ihtiyac_ac; ayırma A2'nin stk2_tahsis_yaz'ı),
--     sevk (stk2_sevk_yaz), irsaliye bilgisi düzeltme (stk2_sevk_bilgi). Geri alma olağan stk2_geri_al (stok.silme + stok.sevk).
--   * Faturalanabilir = |irsaliye satırının hareketi| − fatura bağları − iade bağları (M4-5 stk2_s3_kalan). Eski `karsilanan` OKUNMAZ.
-- NE DEĞİŞTİRİR (önceki paketlerin nesnesi; yalnız satış ihtiyacını / SEV'i ekler, mevcut davranış aynı):
--   * stk2_fis tür / stk2_istek işlem denetimleri (+ SEV, + dört işlem adı).
--   * stk2_a3_ih_toplam ve stk2_ihtiyac_v: satış ihtiyacında geçerli sevk de "karşılanan" sayılır (kural 7). Üretim ihtiyacında terim 0.
--   * stk2_s3_bagla: satış faturası bağı CIK'in yanında SEV satırına da kurulabilir (dilim 8'in yazıcısı için). Gövdenin geri kalanı aynı.
--   * stk2_ihtiyac defter koruması: satış ihtiyacının miktarı yalnız yeniden eşlemede (işlem içi işaretle) değişebilir.
-- FİYAT: hiçbir işlev fiyat okumaz / yazmaz / döndürmez; yükte fiyat alanı "tanınmayan alan" olarak reddedilir. Sevk için fiyat görme
-- izni ne gerekir ne engeller (kullanıcı, 7b-2 düzeltmesi).
-- KİLİT SIRASI (A2 / A3 ile aynı yön): istek → kapı → kalemler (danışma + paylaşımlı) → ihtiyaçlar → depo → ürün → depo bakiyesi →
-- tahsis bakiyesi.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
begin
  foreach ad in array array['stk2_s3_bag', 'stk2_ihtiyac', 'stk2_kalem_esleme', 'stk2_usta_bakiye'] loop
    if to_regclass('public.' || ad) is null then raise exception 'M5 önkoşulu: % yok (A2 / A3 / M4-5 kurulu değil) — kurulum yapılmadı', ad; end if;
  end loop;
  foreach ad in array array['stk2_sevk', 'stk2_sevk_satir', 'stk2_satis_kalem_v'] loop
    if to_regclass('public.' || ad) is not null then raise exception 'M5 önkoşulu: % zaten var — kurulum yapılmadı', ad; end if;
  end loop;
  if to_regprocedure('public.stk2_a3_ih_toplam(text,text)') is null or to_regprocedure('public.stk2_s3_bagla(jsonb)') is null then
    raise exception 'M5 önkoşulu: stk2_a3_ih_toplam / stk2_s3_bagla yok — kurulum yapılmadı';
  end if;
  if position('h.tur = ''CIK'' and h.miktar < 0' in pg_get_functiondef('public.stk2_s3_bagla(jsonb)'::regprocedure)) = 0 then
    raise exception 'M5 önkoşulu: stk2_s3_bagla beklenen gövdede değil (satış faturası koşulu bulunamadı) — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── DENETİMLERİN GENİŞLETİLMESİ ─────────────────────────────
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG', 'UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM', 'YCZ', 'SEV'));
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat',
                   'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason',
                   'satis_esleme', 'satis_ihtiyac', 'sevk', 'sevk_bilgi'));

-- Satış kalemi başına tek açık ihtiyaç (ihtiyaç açma tekil; ayırma ve sevk aynı ihtiyaca bakar).
create unique index stk2_ihtiyac_satis_tekil on public.stk2_ihtiyac (sahip_id) where sahip_tur = 'satis_kalem' and not iptal;

-- Satış ihtiyacının miktarı yeniden eşlemede kalemle birlikte güncellenir (kalem miktarı değişti → yeni eşleme). Başka hiçbir yol (üretim
-- ihtiyacı dahil) miktarı değiştiremez: A2 defter koruması miktarı izinli alana alır, bu tetikleyici yalnız satış + işlem içi işarete izin verir.
drop trigger stk2_a2_defter_koru on public.stk2_ihtiyac;
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_ihtiyac
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani,miktar');
create function public.stk2_a5_ihtiyac_miktar_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.miktar is distinct from old.miktar
     and not (old.sahip_tur = 'satis_kalem' and coalesce(current_setting('stk2.a5_miktar', true), '') = '1') then
    raise exception 'İhtiyaç miktarı değiştirilemez (yalnız satış kaleminin yeniden eşlenmesiyle) — kayıt yapılmadı' using errcode = 'M2010';
  end if;
  return new;
end $$;
create trigger stk2_a5_ihtiyac_miktar_koru before update on public.stk2_ihtiyac
  for each row execute function public.stk2_a5_ihtiyac_miktar_koru();

-- ───────────────────────────── TABLOLAR ─────────────────────────────
-- İrsaliye başlığı (SEV fişi başına bir). Cari siparişten gelir (istemci göndermez). Şube ad / adres KOPYA: şube kaydı sonradan değişse de
-- irsaliye o anki teslim yerini gösterir. Bilgi alanları (adres, plaka, şoför, koli, açıklama) sonradan düzeltilebilir (220 §3.7 fis_bilgi).
create table public.stk2_sevk (
  fis_id text primary key references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  siparis_id text not null,
  cari_id text not null,
  sube_id text,
  sube_ad text,
  teslim_adres text,
  plaka text check (plaka is null or length(plaka) <= 40),
  sofor text check (sofor is null or length(sofor) <= 120),
  koli_sayisi int check (koli_sayisi is null or koli_sayisi >= 0),
  aciklama text check (aciklama is null or length(aciklama) <= 1000),
  olusturma timestamptz not null default now(),
  bilgi_guncelleme timestamptz,
  check (teslim_adres is null or length(teslim_adres) <= 1000),
  check ((sube_id is null) = (sube_ad is null))
);
create index stk2_sevk_siparis on public.stk2_sevk (siparis_id);

-- İrsaliye satırı: satış kalemi ↔ fiziksel çıkış (hareket) bağı. Fatura satırı ileride bu satırın HAREKETİNE bağlanır (M4-5 stk2_s3_bag);
-- faturalanabilir oradan hesaplanır. miktar ana birimde, işaretsiz; tahsisten = bu kalemin o depodaki ayrılmışından düşen kısım.
create table public.stk2_sevk_satir (
  id bigint generated always as identity primary key,
  fis_id text not null references public.stk2_sevk (fis_id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  kalem_id text not null,
  siparis_id text not null,
  esleme_id bigint not null references public.stk2_kalem_esleme (id),
  varyant_id text not null,
  urun_id text not null,
  depo_id text not null references public.stk_depo (id),
  girilen_miktar numeric not null check (girilen_miktar > 0),
  girilen_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  miktar numeric not null check (miktar > 0),
  tahsisten numeric not null default 0 check (tahsisten >= 0 and tahsisten <= miktar),
  ihtiyac_id text references public.stk2_ihtiyac (id),
  hareket_id bigint not null unique references public.stk2_hareket (id),
  unique (fis_id, satir_no),
  check (miktar = girilen_miktar * katsayi),
  check (tahsisten = 0 or ihtiyac_id is not null)
);
create index stk2_sevk_satir_kalem on public.stk2_sevk_satir (kalem_id);

-- Doğrudan yazma yok (A2 defter koruması: işlem içi stk2.yaz, D0'da ret, açık dönem, silme yok). Satır hiç değişmez; başlıkta yalnız
-- bilgi alanları (stk2_sevk_bilgi). Geri alınan sevkin durumu hareketin / fişin iptalinden okunur (ikinci durum sütunu yok — tutarsız olamaz).
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_sevk
  for each row execute function public.stk2_a2_defter_koru('teslim_adres,plaka,sofor,koli_sayisi,aciklama,bilgi_guncelleme');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_sevk_satir
  for each row execute function public.stk2_a2_defter_koru('');

-- ───────────────────────────── KURAL 7: satış ihtiyacında sevk "karşılanan" sayılır ─────────────────────────────
-- Geçerlilik HAREKETTEN okunur: stk2_geri_al hareketi iptal ettikten SONRA ihtiyaç denetimini çağırır; böylece geri alınan sevk o anda
-- toplamdan düşer (fişin iptal işareti en son yazılır, ona bakılsaydı geri alma yanlışlıkla "aşım" görürdü).
create function public.stk2_a5_sevk_edilen(p_ihtiyac text, p_donem text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(s.miktar), 0) from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id
    join public.stk2_ihtiyac i on i.id = p_ihtiyac and i.sahip_tur = 'satis_kalem' and s.kalem_id = i.sahip_id
    where s.donem_id = p_donem and not h.iptal
$$;
-- Kalemin geçerli sevk toplamı (ana birim; ihtiyaçtan bağımsız — ihtiyaç hiç açılmadan da sevk edilebilir).
create function public.stk2_a5_kalem_sevk(p_kalem text, p_donem text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(s.miktar), 0) from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id
    where s.kalem_id = p_kalem and s.donem_id = p_donem and not h.iptal
$$;

create or replace function public.stk2_a3_ih_toplam(p_ihtiyac text, p_donem text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select sum(miktar) from public.stk2_tahsis_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_yolda_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_usta_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select -sum(miktar) from public.stk2_usta_hareket where donem_id = p_donem and ihtiyac_id = p_ihtiyac and not iptal
                   and satir_turu in ('tuketim', 'fire')), 0)
       + public.stk2_a5_sevk_edilen(p_ihtiyac, p_donem)
$$;

-- stk2_ihtiyac_v: sütunlar aynı sırada; eksik satış ihtiyacında sevk edileni de düşer; sona sevk_edilen eklenir.
create or replace view public.stk2_ihtiyac_v as
  select i.id, i.donem_id, i.sahip_tur, i.sahip_id, i.adim_id, i.varyant_id, i.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad, i.miktar,
    coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0) - coalesce(ub.ustada, 0) - coalesce(uh.kullanilan, 0)
      - coalesce(sv.sevk, 0), 0) as eksik,
    i.iptal,
    coalesce(sv.sevk, 0) as sevk_edilen
  from public.stk2_ihtiyac i
    join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
    left join public.stk_varyant v on v.id = i.varyant_id
    left join public.urunler u on u.id = i.urun_id
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
    left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by ihtiyac_id) t on t.ihtiyac_id = i.id
    left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by ihtiyac_id) y on y.ihtiyac_id = i.id
    left join (select ihtiyac_id, sum(miktar) ustada from public.stk2_usta_bakiye group by ihtiyac_id) ub on ub.ihtiyac_id = i.id
    left join (select ihtiyac_id, -sum(miktar) kullanilan from public.stk2_usta_hareket where not iptal and satir_turu in ('tuketim', 'fire')
               group by ihtiyac_id) uh on uh.ihtiyac_id = i.id
    left join (select s.kalem_id, s.donem_id, sum(s.miktar) sevk from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id
               where not h.iptal group by s.kalem_id, s.donem_id) sv
      on i.sahip_tur = 'satis_kalem' and sv.kalem_id = i.sahip_id and sv.donem_id = i.donem_id;

-- Satış faturası bağı SEV satırına da kurulabilir (dilim 8). Yalnız bu koşul değişir; gövdenin geri kalanı birebir.
do $$
declare
  v_govde text := pg_get_functiondef('public.stk2_s3_bagla(jsonb)'::regprocedure);
  v_yeni text;
begin
  v_yeni := replace(v_govde, 'h.tur = ''CIK'' and h.miktar < 0', 'h.tur in (''CIK'', ''SEV'') and h.miktar < 0');
  if v_yeni = v_govde or (length(v_yeni) - length(v_govde)) <> length('h.tur in (''CIK'', ''SEV'') and h.miktar < 0') - length('h.tur = ''CIK'' and h.miktar < 0') then
    raise exception 'M5: stk2_s3_bagla koşulu tek yerde değiştirilemedi — kurulum yapılmadı';
  end if;
  execute v_yeni;
end $$;

-- ───────────────────────────── İÇ YARDIMCILAR ─────────────────────────────
-- Satış kalemi mi + kimlik alanları seçilen varyant / birimle çelişiyor mu (A2 kimlik denetiminin satış karşılığı; ad okunmaz).
create function public.stk2_a5_kalem_kimlik_denetle(k public.siparis_kalemleri, p_varyant text, p_birim text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v public.stk_varyant;
  s public.siparisler;
begin
  select * into s from public.siparisler where id = k.siparis_id;
  if s.tip is distinct from 'Satış' then
    raise exception 'Kalem % bir satış siparişi kalemi değil (sipariş türü %) — sevk / satış ayırması yapılamaz', public.stk2_a2_kalem_ad(k.id), coalesce(s.tip, 'yok')
      using errcode = 'M2520';
  end if;
  if s.durum = 'İptal' then
    raise exception 'Kalem %: sipariş iptal edilmiş — eşleme / satış ayırması yapılamaz', public.stk2_a2_kalem_ad(k.id) using errcode = 'M2520';
  end if;
  select * into v from public.stk_varyant where id = p_varyant;
  if not found then raise exception 'Varyant yok: %', p_varyant using errcode = 'M2040'; end if;
  if v.urun_id is distinct from k.urun_id then
    raise exception 'Kalem % ürünü % iken seçilen varyant % başka ürüne ait — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id), public.stk2_ad('urun', k.urun_id),
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if (k.ek -> 'stk2' ->> 'varyant_id') is not null and (k.ek -> 'stk2' ->> 'varyant_id') <> p_varyant then
    raise exception 'Kalem % kendi varyant kimliğini taşıyor (%); istenen % ile çelişiyor — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('varyant', k.ek -> 'stk2' ->> 'varyant_id'), public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if (k.ek -> 'stk2' ->> 'birim_id') is not null and (k.ek -> 'stk2' ->> 'birim_id') <> p_birim then
    raise exception 'Kalem % kendi birim kimliğini taşıyor (%); istenen % ile çelişiyor — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('birim', k.ek -> 'stk2' ->> 'birim_id'), public.stk2_ad('birim', p_birim) using errcode = 'M2112';
  end if;
  if nullif(k.ek ->> 'renkId', '') is not null and (k.ek ->> 'renkId') is distinct from v.renk_id then
    raise exception 'Kalem % renk kimliği seçilen varyantın rengiyle çelişiyor (%) — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if nullif(k.ek ->> 'olcuId', '') is not null and (k.ek ->> 'olcuId') is distinct from v.olcu_id then
    raise exception 'Kalem % ölçü kimliği seçilen varyantın ölçüsüyle çelişiyor (%) — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  return (k.ek -> 'stk2' ->> 'varyant_id') is not null and (k.ek -> 'stk2' ->> 'birim_id') is not null;
end $$;

-- Eşleme satırı (alan 'satis': birim ürünün satış kullanımlı birimi ya da ana birim). Eski `karsilanan` tablonun denetimi için kopyalanır
-- ama A5'in hiçbir hesabına GİRMEZ (kalan = eşleme ana − geçerli sevk).
create function public.stk2_a5_esleme_yaz(k public.siparis_kalemleri, p_varyant text, p_birim text, p_kaynak text, p_donem text)
  returns public.stk2_kalem_esleme
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  h record;
  e public.stk2_kalem_esleme;
begin
  if k.miktar is null or k.miktar <= 0 then
    raise exception 'Kalem % miktarı sıfırdan büyük değil — eşlenemez', public.stk2_a2_kalem_ad(k.id) using errcode = 'M2110';
  end if;
  perform 1 from public.urun_stok_ayar where urun_id = k.urun_id for share;
  if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', k.urun_id) using errcode = 'M2041'; end if;
  select * into h from public.stk2_cevir(k.urun_id, p_birim, k.miktar, 'satis');
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_kalem_esleme (donem_id, kalem_id, siparis_id, urun_id, varyant_id, birim_id, katsayi, kalem_miktar, kalem_karsilanan,
    ana_miktar, d0_karsilanan_ana, kaynak, kalem_iz, esleyen)
  values (p_donem, k.id, k.siparis_id, k.urun_id, p_varyant, p_birim, h.katsayi, k.miktar, coalesce(k.karsilanan, 0), h.ana,
    coalesce(k.karsilanan, 0) * h.katsayi, p_kaynak, public.stk2_a2_kalem_iz(k), auth.uid())
  returning * into e;
  return e;
end $$;

-- Yeni eşlemeyi açık ihtiyaca yansıtır (kalem kilidi çağıranda). Varyant değişmişse: ihtiyacın ayrılmış / sevk edilmiş kısmı varsa ret,
-- yoksa ihtiyaç iptal (gerekirse yeniden açılır). Varyant aynıysa miktar yeni ana miktara çekilir; ayrılan + sevk edilenin altına inemez.
-- Sevk edilmiş kalemin varyantı hiç değişemez (ihtiyaç açılmamış olsa da): irsaliye satırları eski varyantı gösterir.
create function public.stk2_a5_ihtiyac_esitle(p_kalem text, e public.stk2_kalem_esleme, p_donem text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  i public.stk2_ihtiyac;
  v_sevk numeric;
  v_ayrilan numeric;
begin
  select * into i from public.stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = p_kalem and not iptal for update;
  if exists (select 1 from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id
             where s.kalem_id = p_kalem and not h.iptal and s.varyant_id <> e.varyant_id) then
    raise exception 'Kalem % sevk edilmiş (geçerli irsaliye satırı var): varyantı değiştirilemez — önce o sevkleri geri alın', public.stk2_a2_kalem_ad(p_kalem)
      using errcode = 'M2524';
  end if;
  v_sevk := public.stk2_a5_kalem_sevk(p_kalem, p_donem);
  if e.ana_miktar < v_sevk then
    raise exception 'Kalem % yeni miktarı (% ana) sevk edilenden (%) az — eşleme yapılmadı', public.stk2_a2_kalem_ad(p_kalem), trim_scale(e.ana_miktar),
      trim_scale(v_sevk) using errcode = 'M2525';
  end if;
  if i.id is null then return; end if;
  select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = p_donem and ihtiyac_id = i.id;
  perform set_config('stk2.yaz', '1', true);
  if i.varyant_id <> e.varyant_id then
    if v_ayrilan > 0 then
      raise exception 'Kalem % için ayrılmış mal var (% ana): varyantı değiştirilemez — önce ayırmayı çözün (ÇÖZ)', public.stk2_a2_kalem_ad(p_kalem),
        trim_scale(v_ayrilan) using errcode = 'M2524';
    end if;
    update public.stk2_ihtiyac set iptal = true, iptal_zamani = now() where id = i.id;
    return;
  end if;
  if e.ana_miktar < v_ayrilan + v_sevk then
    raise exception 'Kalem % yeni miktarı (% ana) ayrılan (%) + sevk edilenden (%) az — önce ayırmayı çözün', public.stk2_a2_kalem_ad(p_kalem),
      trim_scale(e.ana_miktar), trim_scale(v_ayrilan), trim_scale(v_sevk) using errcode = 'M2525';
  end if;
  if i.miktar <> e.ana_miktar then
    perform set_config('stk2.a5_miktar', '1', true);
    update public.stk2_ihtiyac set miktar = e.ana_miktar where id = i.id;
    perform set_config('stk2.a5_miktar', '', true);
  end if;
end $$;

-- Sevk / ihtiyaç için geçerli eşleme: yoksa kimlikli kalemde kurar; kimliksizde doğrulama ister; bayatsa durur. Kalem kilidi çağıranda.
create function public.stk2_a5_esleme_al(p_kalem text, p_donem text) returns public.stk2_kalem_esleme
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  k public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
begin
  select * into k from public.siparis_kalemleri where id = p_kalem;
  if not found then raise exception 'Satış kalemi yok: %', p_kalem using errcode = 'M2520'; end if;
  select * into e from public.stk2_kalem_esleme where kalem_id = p_kalem and gecerli;
  if found then
    perform public.stk2_a5_kalem_kimlik_denetle(k, e.varyant_id, e.birim_id);
    if e.kalem_iz <> public.stk2_a2_kalem_iz(k) then
      raise exception 'Kalem % eşlemesi bayat: kalemin ürünü / miktarı / birimi ya da kimlik alanları eşlemeden sonra değişti (eşlemede % ana; kalem şimdi % %) — yeniden eşleyin',
        public.stk2_a2_kalem_ad(p_kalem), trim_scale(e.ana_miktar), trim_scale(k.miktar), coalesce(k.birim, '') using errcode = 'M2114';
    end if;
    return e;
  end if;
  if (k.ek -> 'stk2' ->> 'varyant_id') is null or (k.ek -> 'stk2' ->> 'birim_id') is null then
    -- Önce tür (alış kalemi "eşlenmemiş" değil "satış kalemi değil" iletisini almalı), sonra kimliksizlik.
    if (select tip from public.siparisler where id = k.siparis_id) is distinct from 'Satış' then
      raise exception 'Kalem % bir satış siparişi kalemi değil — sevk / satış ayırması yapılamaz', public.stk2_a2_kalem_ad(p_kalem) using errcode = 'M2520';
    end if;
    raise exception 'Kalem % yeni modele eşlenmemiş ve kendi varyant / birim kimliğini taşımıyor — kullanıcı doğrulamasıyla eşleme gerekli (adla eşleme yapılmaz)',
      public.stk2_a2_kalem_ad(p_kalem) using errcode = 'M2111';
  end if;
  perform public.stk2_a5_kalem_kimlik_denetle(k, k.ek -> 'stk2' ->> 'varyant_id', k.ek -> 'stk2' ->> 'birim_id');
  return public.stk2_a5_esleme_yaz(k, k.ek -> 'stk2' ->> 'varyant_id', k.ek -> 'stk2' ->> 'birim_id', 'kimlik', p_donem);
end $$;

-- ───────────────────────────── SATIŞ KALEMİ EŞLEMESİ ─────────────────────────────
-- Yük: {istek, kalem_id, varyant_id, birim_id, kalem_miktar (ekranda görülen), dogrulama? (kimliksiz kalemde true)}.
-- İzin: stok.sevk ya da stok.ayirma. Sevk edilmiş / ayrılmış kalemde varyant değişmez, miktar sevk + ayrılanın altına inmez.
create function public.stk2_satis_kalem_esle(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_kalem text;
  k public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
  v_yeni public.stk2_kalem_esleme;
  v_kimlikli boolean;
  v_istek text;
  v_sonuc jsonb;
  v_ekran numeric;
begin
  v_onceki := public.stk2_a2_istek(p, 'satis_esleme', array['kalem_id', 'varyant_id', 'birim_id', 'kalem_miktar', 'dogrulama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  if not (coalesce(public.yetki_var_mi(array['stok'], 'sevk'), false) or coalesce(public.yetki_var_mi(array['stok'], 'ayirma'), false))
     and auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Bu işlem için yetkiniz yok (gereken: stok modülünde sevk ya da ayirma)' using errcode = '42501';
  end if;
  v_kalem := nullif(p ->> 'kalem_id', '');
  if v_kalem is null or nullif(p ->> 'varyant_id', '') is null or nullif(p ->> 'birim_id', '') is null then
    raise exception 'Eşlemede kalem, varyant ve birim kimliği zorunlu' using errcode = 'M2012';
  end if;
  perform public.stk2_a2_kalem_kilitle(array[v_kalem]);
  select * into k from public.siparis_kalemleri where id = v_kalem;
  if not found then raise exception 'Satış kalemi yok: %', v_kalem using errcode = 'M2520'; end if;
  begin v_ekran := (p ->> 'kalem_miktar')::numeric;
  exception when others then raise exception 'Kalem miktarı sayı değil: %', p ->> 'kalem_miktar' using errcode = 'M2118'; end;
  if v_ekran is null or v_ekran is distinct from k.miktar then
    raise exception 'Kalem % miktarı ekrandakiyle aynı değil (ekranda %, sunucuda %) — ekranı yenileyip yeniden doğrulayın', public.stk2_a2_kalem_ad(v_kalem),
      coalesce(p ->> 'kalem_miktar', 'yok'), trim_scale(k.miktar) using errcode = 'M2118';
  end if;
  v_kimlikli := public.stk2_a5_kalem_kimlik_denetle(k, p ->> 'varyant_id', p ->> 'birim_id');
  if not v_kimlikli and (p -> 'dogrulama') is distinct from 'true'::jsonb then
    raise exception 'Kalem % kendi varyant / birim kimliğini taşımıyor: eşleme kullanıcı doğrulamasıyla yapılır (dogrulama işareti yok) — adla eşleme yapılmaz',
      public.stk2_a2_kalem_ad(v_kalem) using errcode = 'M2117';
  end if;
  select * into e from public.stk2_kalem_esleme where kalem_id = v_kalem and gecerli;
  v_istek := public.stk2_a2_istek_ac(p, 'satis_esleme');
  if e.id is not null and e.varyant_id = p ->> 'varyant_id' and e.birim_id = p ->> 'birim_id' and e.kalem_iz = public.stk2_a2_kalem_iz(k) then
    v_sonuc := jsonb_build_object('esleme_id', e.id, 'kalem_id', v_kalem, 'degisti', false, 'kaynak', e.kaynak, 'ana_miktar', e.ana_miktar,
      'katsayi', e.katsayi, 'istek', v_istek);
    update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
    return v_sonuc;
  end if;
  if e.id is not null then
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_kalem_esleme set gecerli = false, gecersiz_zamani = now() where id = e.id;
  end if;
  v_yeni := public.stk2_a5_esleme_yaz(k, p ->> 'varyant_id', p ->> 'birim_id', case when v_kimlikli then 'kimlik' else 'dogrulama' end, v_donem);
  perform public.stk2_a5_ihtiyac_esitle(v_kalem, v_yeni, v_donem);
  v_sonuc := jsonb_build_object('esleme_id', v_yeni.id, 'kalem_id', v_kalem, 'degisti', e.id is not null, 'onceki_esleme_id', e.id,
    'kaynak', v_yeni.kaynak, 'ana_miktar', v_yeni.ana_miktar, 'katsayi', v_yeni.katsayi, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── SATIŞ İHTİYACI ─────────────────────────────
-- Yük: {kalem_id}. Kalemin açık ihtiyacını verir; yoksa açar (miktar = eşlemenin ana miktarı). Tekil (kalem kilidi + tekil dizin): aynı
-- çağrı tekrar gelirse aynı kimlik döner — istek defteri gerekmez. Ayırma bundan sonra A2'nin stk2_tahsis_yaz'ıyla (AYR / ÇÖZ / DEV).
create function public.stk2_satis_ihtiyac_ac(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_kalem text;
  e public.stk2_kalem_esleme;
  i public.stk2_ihtiyac;
  v_id text;
  v_sevk numeric;
begin
  if p is null or jsonb_typeof(p) <> 'object' or exists (select 1 from jsonb_object_keys(p) x where x <> 'kalem_id') then
    raise exception 'Yük yalnız kalem_id taşır' using errcode = 'M2012';
  end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'ayirma');
  v_kalem := nullif(p ->> 'kalem_id', '');
  if v_kalem is null then raise exception 'Kalem zorunlu' using errcode = 'M2012'; end if;
  perform public.stk2_a2_kalem_kilitle(array[v_kalem]);
  if exists (select 1 from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id where k.id = v_kalem and s.durum = 'İptal') then
    raise exception 'Kalem %: sipariş iptal edilmiş — ihtiyaç açılmaz', public.stk2_a2_kalem_ad(v_kalem) using errcode = 'M2520';
  end if;
  e := public.stk2_a5_esleme_al(v_kalem, v_donem);
  select * into i from public.stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = v_kalem and not iptal;
  if found then
    if i.varyant_id <> e.varyant_id or i.miktar <> e.ana_miktar then
      perform public.stk2_a5_ihtiyac_esitle(v_kalem, e, v_donem);
      select * into i from public.stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = v_kalem and not iptal;
    end if;
  end if;
  if i.id is null then
    v_sevk := public.stk2_a5_kalem_sevk(v_kalem, v_donem);
    v_id := public.stk2_ihtiyac_ac(jsonb_build_object('sahip_tur', 'satis_kalem', 'sahip_id', v_kalem, 'varyant_id', e.varyant_id, 'miktar', e.ana_miktar));
    select * into i from public.stk2_ihtiyac where id = v_id;
    return jsonb_build_object('ihtiyac_id', i.id, 'kalem_id', v_kalem, 'yeni', true, 'miktar', i.miktar, 'sevk_edilen', v_sevk);
  end if;
  return jsonb_build_object('ihtiyac_id', i.id, 'kalem_id', v_kalem, 'yeni', false, 'miktar', i.miktar,
    'sevk_edilen', public.stk2_a5_kalem_sevk(v_kalem, v_donem));
end $$;

-- ───────────────────────────── SEVK (İRSALİYE) ─────────────────────────────
-- Yük: {istek, siparis_id, teslim?: {sube_id?, adres?, plaka?, sofor?, koli_sayisi?}, aciklama?,
--        satirlar:[{kalem_id, depo_id, girilen_miktar, birim_id? (yoksa eşlemenin birimi), katsayi?, ana_miktar?}]}
-- Satır: o kalemin o depodaki ayrılmışından düşer (önce), kalanı depodaki SERBESTTEN; başka işe ayrılmış mal kullanılamaz, başka depodan
-- düşülmez. Kalem kalanı (eşleme ana − geçerli sevk) aşılamaz. Cari siparişten; şube carinin şube listesinden. Fiyat alanı yok.
create function public.stk2_sevk_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  sp public.siparisler;
  c public.cariler;
  v_teslim jsonb;
  v_sube jsonb;
  v_adres text;
  f public.stk2_fis;
  s jsonb;
  x record;
  e public.stk2_kalem_esleme;
  m record;
  v_i int := 0;
  v_nt int := 0;
  v_kalemler text[] := '{}';
  v_ihtiyaclar text[] := '{}';
  v_anahtar text;
  v_ih text;
  v_tah numeric;
  v_tuket numeric;
  v_depoda numeric;
  v_ayrilan numeric;
  v_hid bigint;
  v_sid bigint;
  v_kalan numeric;
  v_satirlar jsonb := '[]'::jsonb;
  v_sonuc jsonb;
  v_koli int;
begin
  v_onceki := public.stk2_a2_istek(p, 'sevk', array['siparis_id', 'teslim', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'sevk');

  select * into sp from public.siparisler where id = p ->> 'siparis_id' for share;
  if not found then raise exception 'Sipariş yok: %', coalesce(p ->> 'siparis_id', '(boş)') using errcode = 'M2520'; end if;
  if sp.tip is distinct from 'Satış' then
    raise exception 'Sipariş % satış siparişi değil (tür %) — sevk yapılamaz', coalesce(sp.siparis_no, sp.id), coalesce(sp.tip, 'yok') using errcode = 'M2520';
  end if;
  if sp.durum = 'İptal' then raise exception 'Sipariş % iptal edilmiş — sevk yapılamaz', coalesce(sp.siparis_no, sp.id) using errcode = 'M2520'; end if;
  if nullif(sp.cari_id, '') is null then raise exception 'Siparişin müşterisi yok — sevk yapılamaz' using errcode = 'M2520'; end if;
  select * into c from public.cariler where id = sp.cari_id;
  if not found then raise exception 'Siparişin müşterisi kayıtlı değil: %', sp.cari_id using errcode = 'M2520'; end if;

  -- Teslim / irsaliye bilgisi.
  v_teslim := coalesce(p -> 'teslim', '{}'::jsonb);
  if jsonb_typeof(v_teslim) <> 'object' then raise exception 'teslim nesne olmalı' using errcode = 'M2012'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(v_teslim) k where k not in ('sube_id', 'adres', 'plaka', 'sofor', 'koli_sayisi');
  if v_anahtar is not null then raise exception 'teslim: tanınmayan alan % — istek reddedildi', v_anahtar using errcode = 'M2012'; end if;
  if nullif(v_teslim ->> 'sube_id', '') is not null then
    select x2 into v_sube from jsonb_array_elements(case when jsonb_typeof(c.ek -> 'subeler') = 'array' then c.ek -> 'subeler' else '[]'::jsonb end) x2
      where x2 ->> 'id' = v_teslim ->> 'sube_id' limit 1;
    if v_sube is null then
      raise exception 'Seçilen teslim şubesi (%) bu müşterinin (%) şubesi değil — sevk yapılmadı', v_teslim ->> 'sube_id', c.unvan using errcode = 'M2522';
    end if;
    if nullif(btrim(coalesce(v_sube ->> 'ad', '')), '') is null then
      raise exception 'Teslim şubesinin adı boş — cari kartında şubeyi düzeltin' using errcode = 'M2522';
    end if;
  end if;
  v_adres := coalesce(nullif(btrim(coalesce(v_teslim ->> 'adres', '')), ''), nullif(btrim(coalesce(v_sube ->> 'adres', '')), ''), nullif(btrim(coalesce(c.adres, '')), ''));
  begin v_koli := (v_teslim ->> 'koli_sayisi')::int;
  exception when others then raise exception 'Koli sayısı tam sayı olmalı' using errcode = 'M2012'; end;

  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Sevkte en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then raise exception 'Bir sevkte en çok 500 satır' using errcode = 'M2015'; end if;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('kalem_id', 'depo_id', 'girilen_miktar', 'birim_id', 'katsayi', 'ana_miktar');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi (fiyat sevkte gönderilmez)', v_i, v_anahtar using errcode = 'M2012'; end if;
    if nullif(s ->> 'kalem_id', '') is null then raise exception 'Satır %: kalem zorunlu', v_i using errcode = 'M2520'; end if;
    if nullif(s ->> 'depo_id', '') is null then raise exception 'Satır %: depo zorunlu', v_i using errcode = 'M2036'; end if;
    if not exists (select 1 from public.siparis_kalemleri where id = s ->> 'kalem_id' and siparis_id = sp.id) then
      raise exception 'Satır %: kalem % bu siparişin kalemi değil', v_i, s ->> 'kalem_id' using errcode = 'M2520';
    end if;
    v_kalemler := v_kalemler || (s ->> 'kalem_id');
  end loop;

  perform public.stk2_a2_kalem_kilitle(v_kalemler);
  create temp table if not exists stk2_a5_ssatir (sira int, kalem_id text, esleme_id bigint, varyant_id text, urun_id text, depo_id text,
    ihtiyac_id text, girilen numeric, birim_id text, katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_a5_ssatir;
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    e := public.stk2_a5_esleme_al(s ->> 'kalem_id', v_donem);
    select id into v_ih from public.stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = e.kalem_id and not iptal;
    if v_ih is not null then v_ihtiyaclar := v_ihtiyaclar || v_ih; end if;
    insert into pg_temp.stk2_a5_ssatir values (v_i, e.kalem_id, e.id, e.varyant_id, e.urun_id, s ->> 'depo_id', v_ih, null, null, null, null);
  end loop;
  -- Kalemin açık ihtiyacının miktarı eşlemeyle aynı olmalı (eşleme yenilenmiş, ihtiyaç eşitlenmemişse sevk önce eşitler).
  for x in select distinct a.kalem_id, a.esleme_id from pg_temp.stk2_a5_ssatir a order by a.kalem_id loop
    select * into e from public.stk2_kalem_esleme where id = x.esleme_id;
    perform public.stk2_a5_ihtiyac_esitle(x.kalem_id, e, v_donem);
  end loop;
  update pg_temp.stk2_a5_ssatir a set ihtiyac_id = (select id from public.stk2_ihtiyac i where i.sahip_tur = 'satis_kalem' and i.sahip_id = a.kalem_id and not i.iptal);
  select coalesce(array_agg(distinct ihtiyac_id), '{}') into v_ihtiyaclar from pg_temp.stk2_a5_ssatir where ihtiyac_id is not null;
  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, v_donem);

  perform public.stk2_a2_anahtar_hazirla();
  insert into pg_temp.stk2_a2_anahtar select 'depo', depo_id, null, null from pg_temp.stk2_a5_ssatir;
  insert into pg_temp.stk2_a2_anahtar select 'urun', urun_id, null, null from pg_temp.stk2_a5_ssatir;
  insert into pg_temp.stk2_a2_anahtar select 'fiz', varyant_id, depo_id, urun_id from pg_temp.stk2_a5_ssatir;
  insert into pg_temp.stk2_a2_anahtar select 'tah', ihtiyac_id, depo_id, varyant_id || '|' || urun_id from pg_temp.stk2_a5_ssatir where ihtiyac_id is not null;
  perform public.stk2_a2_kilitler(v_donem, true);

  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into x from pg_temp.stk2_a5_ssatir where sira = v_i;
    select * into e from public.stk2_kalem_esleme where id = x.esleme_id;
    if not (s ? 'birim_id') then s := s || jsonb_build_object('birim_id', e.birim_id); end if;
    select * into m from public.stk2_a2_miktar(s, x.urun_id, 'satis', v_i);
    update pg_temp.stk2_a5_ssatir set girilen = m.girilen, birim_id = m.birim_id, katsayi = m.katsayi, ana = m.ana where sira = v_i;
  end loop;
  -- Kalem kalanı (aynı istekte aynı kalemin birden çok satırı toplanır).
  for x in select a.kalem_id, a.esleme_id, sum(a.ana) ana from pg_temp.stk2_a5_ssatir a group by a.kalem_id, a.esleme_id order by a.kalem_id loop
    select * into e from public.stk2_kalem_esleme where id = x.esleme_id;
    v_kalan := e.ana_miktar - public.stk2_a5_kalem_sevk(x.kalem_id, v_donem);
    if x.ana > v_kalan then
      raise exception 'Kalem %: sevk (% ana) kalanı (%) aşıyor — fazla sevk yapılmaz (sipariş % ana, sevk edilen %); fazlası için kalem miktarını artırın',
        public.stk2_a2_kalem_ad(x.kalem_id), trim_scale(x.ana), trim_scale(v_kalan), trim_scale(e.ana_miktar), trim_scale(e.ana_miktar - v_kalan)
        using errcode = 'M2521';
    end if;
  end loop;

  v_istek := public.stk2_a2_istek_ac(p, 'sevk');
  f := public.stk2_a2_fis_ac('SEV', v_donem, v_istek, null, null, null, p ->> 'aciklama');
  insert into public.stk2_sevk (fis_id, donem_id, siparis_id, cari_id, sube_id, sube_ad, teslim_adres, plaka, sofor, koli_sayisi, aciklama)
    values (f.id, v_donem, sp.id, sp.cari_id, nullif(v_teslim ->> 'sube_id', ''), case when v_sube is not null then btrim(v_sube ->> 'ad') end, v_adres,
      nullif(btrim(coalesce(v_teslim ->> 'plaka', '')), ''), nullif(btrim(coalesce(v_teslim ->> 'sofor', '')), ''), v_koli, nullif(p ->> 'aciklama', ''));
  for x in select * from pg_temp.stk2_a5_ssatir order by sira loop
    -- Önce bu kalemin bu depodaki ayrılmışı (tahsis azalır), sonra fiziksel çıkış. Kalanı serbestten: depoda − (bütün ayrılmışlar) yetmeli.
    v_tuket := 0;
    if x.ihtiyac_id is not null then
      select coalesce(miktar, 0) into v_tah from public.stk2_tahsis_bakiye where donem_id = v_donem and ihtiyac_id = x.ihtiyac_id and depo_id = x.depo_id;
      v_tuket := least(coalesce(v_tah, 0), x.ana);
    end if;
    select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = v_donem and varyant_id = x.varyant_id and depo_id = x.depo_id;
    v_depoda := coalesce(v_depoda, 0);
    if v_depoda < x.ana then
      raise exception 'Satır %: % deposunda % yeterli değil (var %, gereken %) — başka depodan düşülmez, kırpılmaz', x.sira, public.stk2_ad('depo', x.depo_id),
        public.stk2_ad('varyant', x.varyant_id), trim_scale(v_depoda), trim_scale(x.ana) using errcode = 'M2060';
    end if;
    select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = x.varyant_id and depo_id = x.depo_id;
    if v_depoda - x.ana < v_ayrilan - v_tuket then
      raise exception 'Satır %: % deposunda % için serbest yetmiyor (depoda %, bu kaleme ayrılmış %, başka işlere ayrılmış %, sevk %) — başka işe ayrılmış mal sevk edilmez',
        x.sira, public.stk2_ad('depo', x.depo_id), public.stk2_ad('varyant', x.varyant_id), trim_scale(v_depoda), trim_scale(v_tuket),
        trim_scale(v_ayrilan - coalesce(v_tah, 0)), trim_scale(x.ana) using errcode = 'M2523';
    end if;
    if v_tuket > 0 then
      v_nt := v_nt + 1;
      perform public.stk2_a2_tahsis(f.id, v_donem, v_nt, x.ihtiyac_id, x.varyant_id, x.urun_id, x.depo_id, v_tuket,
        (select ana_birim_id from public.urun_stok_ayar where urun_id = x.urun_id), 1, -v_tuket);
    end if;
    v_hid := public.stk2_a2_hareket(f.id, v_donem, x.sira, x.varyant_id, x.urun_id, x.depo_id, x.girilen, x.birim_id, x.katsayi, -x.ana);
    insert into public.stk2_sevk_satir (fis_id, donem_id, satir_no, kalem_id, siparis_id, esleme_id, varyant_id, urun_id, depo_id, girilen_miktar,
      girilen_birim_id, katsayi, miktar, tahsisten, ihtiyac_id, hareket_id)
      values (f.id, v_donem, x.sira, x.kalem_id, sp.id, x.esleme_id, x.varyant_id, x.urun_id, x.depo_id, x.girilen, x.birim_id, x.katsayi, x.ana,
        v_tuket, case when v_tuket > 0 or x.ihtiyac_id is not null then x.ihtiyac_id end, v_hid)
      returning id into v_sid;
    v_satirlar := v_satirlar || jsonb_build_object('satir_no', x.sira, 'sevk_satir_id', v_sid, 'hareket_id', v_hid, 'kalem_id', x.kalem_id,
      'depo_id', x.depo_id, 'varyant_id', x.varyant_id, 'miktar', x.ana, 'tahsisten', v_tuket);
  end loop;
  -- Kural 7 (ayrılan + sevk edilen ≤ ihtiyaç): başka depodaki ayırma + bu sevk kalemi aşıyorsa ret (önce o ayırmayı çözün).
  for x in select distinct a.ihtiyac_id from pg_temp.stk2_a5_ssatir a where a.ihtiyac_id is not null order by 1 loop
    if (select miktar from public.stk2_ihtiyac where id = x.ihtiyac_id) < public.stk2_a3_ih_toplam(x.ihtiyac_id, v_donem) then
      raise exception '% için ayrılan + sevk edilen (%) kalemi (%) aşıyor — başka depoda kalan ayırmayı önce çözün (ÇÖZ) ya da bu depoya taşıyın',
        public.stk2_a2_ihtiyac_ad(x.ihtiyac_id), trim_scale(public.stk2_a3_ih_toplam(x.ihtiyac_id, v_donem)),
        trim_scale((select miktar from public.stk2_ihtiyac where id = x.ihtiyac_id)) using errcode = 'M2526';
    end if;
  end loop;
  perform public.stk2_a2_ihtiyac_denetle(v_ihtiyaclar, v_donem);

  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', 'SEV', 'donem_id', v_donem, 'istek', v_istek, 'siparis_id', sp.id,
    'cari_id', sp.cari_id, 'sube_id', nullif(v_teslim ->> 'sube_id', ''), 'satirlar', v_satirlar);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- İrsaliye bilgisi düzeltme. Yük: {istek, fis_id, adres?, plaka?, sofor?, koli_sayisi?, aciklama?} — verilen alan yazılır (boş metin → boş).
-- Satır, depo, miktar, sipariş, cari, şube DEĞİŞMEZ (şube yanlışsa sevk geri alınıp yeniden yapılır). Geri alınmış sevkte ret.
create function public.stk2_sevk_bilgi(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  f public.stk2_fis;
  h public.stk2_sevk;
  v_koli int;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'sevk_bilgi', array['fis_id', 'adres', 'plaka', 'sofor', 'koli_sayisi', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'sevk');
  select * into f from public.stk2_fis where id = p ->> 'fis_id' for update;
  if not found or f.tur <> 'SEV' then raise exception 'Sevk fişi yok: %', coalesce(p ->> 'fis_id', '(boş)') using errcode = 'M2527'; end if;
  if f.iptal then raise exception 'Sevk % geri alınmış — bilgisi düzeltilemez', f.no using errcode = 'M2527'; end if;
  select * into h from public.stk2_sevk where fis_id = f.id for update;
  if p ? 'koli_sayisi' then
    begin v_koli := (p ->> 'koli_sayisi')::int;
    exception when others then raise exception 'Koli sayısı tam sayı olmalı' using errcode = 'M2012'; end;
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'sevk_bilgi');
  update public.stk2_sevk set
    teslim_adres = case when p ? 'adres' then nullif(btrim(coalesce(p ->> 'adres', '')), '') else teslim_adres end,
    plaka = case when p ? 'plaka' then nullif(btrim(coalesce(p ->> 'plaka', '')), '') else plaka end,
    sofor = case when p ? 'sofor' then nullif(btrim(coalesce(p ->> 'sofor', '')), '') else sofor end,
    koli_sayisi = case when p ? 'koli_sayisi' then v_koli else koli_sayisi end,
    aciklama = case when p ? 'aciklama' then nullif(btrim(coalesce(p ->> 'aciklama', '')), '') else aciklama end,
    bilgi_guncelleme = now()
    where fis_id = f.id;
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Geri alma: olağan stk2_geri_al (stok.silme). SEV için ek izin stok.sevk (A2'nin ALG / YOL için mal_kabul eklemesiyle aynı düzen; A3'ün
-- fiş korumasıyla aynı tetikleyici yeri). Faturaya bağlı satırı olan sevk M4-5'in hareket korumasıyla reddedilir (M2501 / M2502).
create function public.stk2_a5_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not old.iptal and new.iptal and old.tur = 'SEV' then
    perform public.stk2_yetki(array['stok'], 'sevk');
    -- Sipariş iptal edilince ihtiyacı da kapanır (aşağıdaki sipariş tetiği). Ayrılmıştan düşen bir sevk o sırada geri alınırsa düşülen
    -- miktar kapalı ihtiyaca "ayrılmış" olarak dönerdi — iptal edilmiş siparişe yeniden ayırma doğardı. Bu durumda geri alma durur.
    if exists (select 1 from public.stk2_sevk_satir s join public.stk2_ihtiyac i on i.id = s.ihtiyac_id where s.fis_id = old.id and s.tahsisten > 0 and i.iptal) then
      raise exception 'Sevk % geri alınamaz: siparişi iptal edilmiş ve sevkin bir kısmı ayrılmış maldan düşmüştü — geri alma iptal edilmiş siparişe yeniden ayırma doğurur (iade yolu dilim 8)',
        old.no using errcode = 'M2529';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_a5_fis_koru before update on public.stk2_fis
  for each row execute function public.stk2_a5_fis_koru();

-- SİPARİŞ İPTALİ (D1; kullanıcı, 17 Aralık: "sevk edilmiş kayıt sessizce silinmesin, açık ayırmalar tutarlı kalsın"). Ölçüm (a5.js S5-14):
-- istemcinin silme yolu (fis_bag_coz sil=true) eşlemeli kalemde A2 korumasına (M2119) takılır, sipariş ve sevk yerinde kalır; iptal yolu
-- (sil=false) durumu İptal yapar ama satış ihtiyacı ve ayrılmış mal AÇIK kalıyordu (iptal edilmiş sipariş için depoda mal kilitli). Kural:
--   * Satış kaleminde ayrılmış mal varken sipariş İptal'e geçmez (M2528): önce ÇÖZ ile bırakılır. Kendiliğinden ÇÖZ yapılmaz (242 §5:
--     ayırmayı bırakmak ayrı bir işlem ve fiş; iptal onu sessizce üretmesin). Seçim.
--   * Ayrılmış mal yoksa iptal geçer ve satış kalemlerinin açık ihtiyacı kapanır (iptal = true; M3 üretim geri almasındaki gibi). Sevk
--     satırları ve hareketleri DOKUNULMAZ: fiziksel çıkış belgesi olarak kalır, faturalanabilir miktarı da sürer.
-- Kapsam: tetik her güncelleme yolunda çalışır (fis_bag_coz, doğrudan güncelleme, SQL Editor). D0'da / model 2 kapalıyken işlem yapmaz.
create function public.stk2_a5_siparis_iptal_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_ayrili text;
begin
  if new.durum is distinct from 'İptal' or old.durum is not distinct from 'İptal' then return new; end if;
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil' for share;
  if v_donem is null or v_donem = 'D0' then return new; end if;
  select string_agg(public.stk2_a2_kalem_ad(k.id) || ' ' || trim_scale(b.top), ', ' order by k.id) into v_ayrili
    from public.siparis_kalemleri k
    join public.stk2_ihtiyac i on i.sahip_tur = 'satis_kalem' and i.sahip_id = k.id and not i.iptal
    join lateral (select sum(t.miktar) top from public.stk2_tahsis_bakiye t where t.donem_id = v_donem and t.ihtiyac_id = i.id) b on b.top > 0
    where k.siparis_id = new.id;
  if v_ayrili is not null then
    raise exception 'Sipariş % iptal edilemez: kalemlerinde ayrılmış mal var (%) — önce ayırmayı ÇÖZ ile bırakın', coalesce(new.siparis_no, new.id), v_ayrili
      using errcode = 'M2528';
  end if;
  perform set_config('stk2.yaz', '1', true);
  update public.stk2_ihtiyac i set iptal = true, iptal_zamani = now()
    from public.siparis_kalemleri k where k.siparis_id = new.id and i.sahip_tur = 'satis_kalem' and i.sahip_id = k.id and not i.iptal;
  return new;
end $$;
create trigger stk2_a5_siparis_iptal_koru before update of durum on public.siparisler
  for each row execute function public.stk2_a5_siparis_iptal_koru();

-- Sevk ya da ayırması olan satış kalemi silinemez (eşlemeli kalem zaten A2 korumasıyla silinemez; ihtiyacı / sevki olan eşlemesiz kalem
-- olamaz — sevk ve ihtiyaç eşleme ister). Ürün değişikliği: eşleme bayatlar, yeniden eşleme varyant korumasına (M2524) takılır.

-- ───────────────────────────── OKUMA GÖRÜNÜMLERİ (fiyat yok) ─────────────────────────────
-- OKUMA İZNİ (kullanıcı, 17 Aralık): fiyat olmaması yetmez — müşteri, teslim adresi ve miktar da iş verisi. Sevk tabloları ve görünümleri
-- yalnız stok görüntüleme, sipariş görüntüleme ya da stok sevk izni olana okunur (seçim: sevk eden kendi sevkini görebilmeli). Yönetici
-- her şeyi görür; jetonsuz çağrı (SQL Editor) ve service_role (sunucu işlevleri, gün sonu) serbesttir. Görünümler sahibinin (postgres) haklarıyla
-- tabloları okur; koşul bu yüzden görünümün kendisinde (security_barrier: koşul, kullanıcı süzgecinden önce uygulanır).
create function public.stk2_a5_okur() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(public.yetki_var_mi(array['stok'], 'goruntuleme'), false) or coalesce(public.yetki_var_mi(array['siparis'], 'goruntuleme'), false)
      or coalesce(public.yetki_var_mi(array['stok'], 'sevk'), false)
$$;
-- İrsaliye satırı: faturalanan = etkin fatura bağları; iade = etkin iade bağları; faturalanabilir = M4-5 kalanı. Geri alınan sevkin satırı
-- "gecerli = false" ve faturalanabilir 0.
create view public.stk2_sevk_satir_v with (security_barrier) as
  select s.id as sevk_satir_id, s.fis_id, f.no as fis_no, f.olusturma as tarih, s.satir_no, s.siparis_id, s.kalem_id, s.varyant_id, s.urun_id,
    u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad, s.depo_id, d.ad as depo_ad, s.girilen_miktar, s.girilen_birim_id, b.ad as birim_ad, s.katsayi,
    s.miktar, s.tahsisten, s.hareket_id, not h.iptal as gecerli,
    case when h.iptal then 0 else coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = s.hareket_id and x.durum <> 'cozuldu'), 0) end as faturalanan,
    case when h.iptal then 0 else coalesce((select sum(x.miktar) from public.stk2_s3_iade_bag x where x.kaynak_hareket_id = s.hareket_id and not x.cozuldu), 0) end as iade,
    -- M4-5 stk2_s3_kalan ile AYNI ifade, satır içinde: görünümdeki işlev çağrısı OKUYANIN çalıştırma izniyle denetlenir ve iç yardımcılar
    -- oturumlara kapalı (sıkılaştırma). Çağrı kalsaydı girişli kullanıcı bu görünümü okuyamazdı (42501 — ekran sınaması a5-ekran E-2'de görüldü).
    case when h.iptal then 0 else abs(h.miktar)
      - coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum <> 'cozuldu'), 0)
      - coalesce((select sum(x.miktar) from public.stk2_s3_iade_bag x where x.kaynak_hareket_id = h.id and not x.cozuldu), 0) end as faturalanabilir
  from public.stk2_sevk_satir s
    join public.stk2_fis f on f.id = s.fis_id
    join public.stk2_hareket h on h.id = s.hareket_id
    join public.stk2_ayar a on a.id = 'tekil' and s.donem_id = a.acik_donem
    left join public.stk_varyant v on v.id = s.varyant_id
    left join public.urunler u on u.id = s.urun_id
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
    left join public.stk_depo d on d.id = s.depo_id
    left join public.birim b on b.id = s.girilen_birim_id
  where public.stk2_a5_okur();

create view public.stk2_sevk_v with (security_barrier) as
  select h.fis_id, f.no as fis_no, f.olusturma as tarih, not f.iptal as gecerli, f.iptal_zamani, h.siparis_id, sp.siparis_no, h.cari_id, c.unvan as cari_ad,
    h.sube_id, h.sube_ad, h.teslim_adres, h.plaka, h.sofor, h.koli_sayisi, h.aciklama, h.bilgi_guncelleme,
    (select count(*) from public.stk2_sevk_satir s where s.fis_id = h.fis_id) as satir_sayisi,
    (select coalesce(sum(s.miktar), 0) from public.stk2_sevk_satir s where s.fis_id = h.fis_id) as toplam_miktar
  from public.stk2_sevk h
    join public.stk2_fis f on f.id = h.fis_id
    join public.stk2_ayar a on a.id = 'tekil' and h.donem_id = a.acik_donem
    left join public.siparisler sp on sp.id = h.siparis_id
    left join public.cariler c on c.id = h.cari_id
  where public.stk2_a5_okur();

-- Satış kalemi durumu (D1): eşleme, ayrılan, sevk edilen, kalan, faturalanan, faturalanabilir. Kaynak yalnız yeni model kayıtları.
create view public.stk2_satis_kalem_v with (security_barrier) as
  select k.id as kalem_id, k.siparis_id, sp.siparis_no, sp.cari_id, k.urun_id, e.id as esleme_id, e.varyant_id, e.birim_id, e.katsayi,
    e.kalem_miktar, e.ana_miktar, (e.id is not null and e.kalem_iz = md5(jsonb_build_array(k.siparis_id, k.urun_id, k.miktar, k.karsilanan, k.birim, k.ek -> 'stk2', k.ek -> 'renkId', k.ek -> 'olcuId')::text)) as esleme_guncel,  -- stk2_a2_kalem_iz satır içinde (A2 stk2_kalem_esleme_v kalıbı; yukarıdaki not)
    i.id as ihtiyac_id, coalesce(t.ayrilan, 0) as ayrilan, coalesce(sv.sevk, 0) as sevk_edilen,
    greatest(coalesce(e.ana_miktar, 0) - coalesce(sv.sevk, 0), 0) as kalan,
    coalesce(sv.faturalanan, 0) as faturalanan, coalesce(sv.faturalanabilir, 0) as faturalanabilir
  from public.siparis_kalemleri k
    join public.siparisler sp on sp.id = k.siparis_id and sp.tip = 'Satış'
    join public.stk2_ayar a on a.id = 'tekil' and a.acik_donem <> 'D0'
    left join public.stk2_kalem_esleme e on e.kalem_id = k.id and e.gecerli
    left join public.stk2_ihtiyac i on i.sahip_tur = 'satis_kalem' and i.sahip_id = k.id and not i.iptal
    left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by ihtiyac_id) t on t.ihtiyac_id = i.id
    left join (select kalem_id, sum(miktar) sevk, sum(faturalanan) faturalanan, sum(faturalanabilir) faturalanabilir
               from public.stk2_sevk_satir_v where gecerli group by kalem_id) sv on sv.kalem_id = k.id
  where public.stk2_a5_okur();

-- Denetim (A5): satır ↔ hareket ↔ tahsis tutarlılığı.
create view public.stk2_a5_denetim_v as
  select 'S1'::text as kod, 'irsaliye satırının hareketi SEV fişinin çıkış satırı değil ya da miktar / varyant / depo uyuşmuyor'::text as aciklama, count(*) as sayi
    from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id join public.stk2_fis f on f.id = h.fis_id
    where f.tur <> 'SEV' or h.fis_id <> s.fis_id or h.miktar <> -s.miktar or h.varyant_id <> s.varyant_id or h.depo_id <> s.depo_id
  union all
  select 'S2', 'SEV fişinde irsaliye satırı olmayan hareket', count(*) from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id
    where f.tur = 'SEV' and not exists (select 1 from public.stk2_sevk_satir s where s.hareket_id = h.id)
  union all
  select 'S3', 'SEV fişinin tahsis düşümü irsaliye satırlarının "tahsisten" toplamıyla uyuşmuyor', count(*) from public.stk2_fis f
    where f.tur = 'SEV' and coalesce((select -sum(t.miktar) from public.stk_tahsis t where t.fis_id = f.id), 0)
      <> coalesce((select sum(s.tahsisten) from public.stk2_sevk_satir s where s.fis_id = f.id), 0)
  union all
  select 'S4', 'kalemin geçerli sevki eşleme miktarını aşıyor', count(*) from (
    select s.kalem_id from public.stk2_sevk_satir s join public.stk2_hareket h on h.id = s.hareket_id
      join public.stk2_kalem_esleme e on e.kalem_id = s.kalem_id and e.gecerli
      where not h.iptal group by s.kalem_id, e.ana_miktar having sum(s.miktar) > e.ana_miktar) z
  union all
  select 'S5', 'satış ihtiyacında ayrılan + sevk edilen ihtiyacı aşıyor', count(*) from public.stk2_ihtiyac i
    where i.sahip_tur = 'satis_kalem' and not i.iptal and public.stk2_a3_ih_toplam(i.id, i.donem_id) > i.miktar
  union all
  select 'S6', 'SEV fişinin başlığı yok', count(*) from public.stk2_fis f where f.tur = 'SEV' and not exists (select 1 from public.stk2_sevk h where h.fis_id = f.id);

-- ───────────────────────────── ERİŞİM (A2 kalıbı) ─────────────────────────────
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_sevk', 'stk2_sevk_satir'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy m5_okuma on public.%I for select to authenticated using (public.stk2_a5_okur())', t);
    end if;
  end loop;
  foreach t in array array['stk2_sevk_satir_v', 'stk2_sevk_v', 'stk2_satis_kalem_v', 'stk2_a5_denetim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a5%' or p.proname in ('stk2_satis_kalem_esle', 'stk2_satis_ihtiyac_ac', 'stk2_sevk_yaz', 'stk2_sevk_bilgi')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_satis_kalem_esle', 'stk2_satis_ihtiyac_ac', 'stk2_sevk_yaz', 'stk2_sevk_bilgi', 'stk2_a5_okur') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
