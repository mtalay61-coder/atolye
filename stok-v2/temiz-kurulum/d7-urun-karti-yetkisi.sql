-- =====================================================================================================================
--  d7-urun-karti-yetkisi.sql — D-7: ÜRÜN KARTI, ÜRÜN / STOK DÜZENLEME YETKİSİ İSTER (17 Aralık; YALNIZ YEREL — temiz kurulum zinciri,
--  kur.sh §4b-3. Canlıya / yayına kurulmadı.)
--  Geri alma: d7-urun-karti-yetkisi-geri-al.sql.
-- =====================================================================================================================
--  KARAR (kullanıcı, 17 Aralık — 241 §10.5): "yalnız cari yazma yetkisi ürün kartını değiştirmeye yetmesin; mevcut ürün / stok düzenleme
--  yetkisi aransın. Yeni izin ailesi açma."
--  SORUN (dar-yetki.js D-7, ölçüldü): B3a (`b3a_yazma_koru`, deyim düzeyi) yalnız "listede + HERHANGİ bir modülde yazma" ister; B3a-2
--  (`b3a2_urunler`) yalnız fiyat alanlarını modüle bağlar. Yalnız cari görüntüleme + kaydetme yetkili kullanıcı `korumali_yaz('urunler')` ve
--  `hy_kart_kullanim_degistir` ile ürün adını, renk / ölçü kullanımını değiştirebiliyordu (doğrudan REST yazması da aynı tetikleyicilerden geçer).
--  ÇÖZÜM: satır düzeyi BEFORE INSERT / UPDATE tetikleyici `zz_d7_urun_kart_koru` (işlev d7_urun_kart_koru). Kural yalnız gerçekten DEĞİŞEN kart alanına bakar (eski ↔ yeni
--  karşılaştırması; boş metin / boş nesne / boş dizi / false ≡ NULL), çünkü ürünler satırı operasyonel akışlarda da yazılır:
--    · Kart alanı değişirse: stok · düzenleme YA DA tanımlar · düzenleme.
--    · Yeni ürün (satır yoksa): stok · kaydetme, stok · düzenleme YA DA tanımlar · düzenleme.
--  SEÇİMLER (kullanıcı değiştirebilir):
--    · tanımlar · düzenleme de sayılır: Tanımlar'daki toplu işlemler ürün kartlarına yayılıyor — renk / ölçü adı değiştirme (082, harici
--      barkod + renk resmi anahtarları), aynı adlı özel kod alanlarını birleştirme (008), kalıcı kod / stok no tamamlama (077 / 100). Yalnız
--      stok · düzenleme aranırsa bu toplu işlemler Tanımlar yetkilisinde ürünlerin bir kısmında KR040 ile yarım kalır. İstenirse bu madde
--      kaldırılır (tek satır, `v_tanim`).
--    · Yeni ürün için stok · kaydetme yeter (uygulamada kaydetme = yeni kayıt; Stok › yeni ürün, modelhane numune / koleksiyon).
--  KAPSAM DIŞI (bilerek):
--    · Fiyat alanları (alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, fiyat_kurallari) — B3a-2'de (sipariş / muhasebe düzenleme).
--    · recete — kendi korumaları (rct_recete_koru, hy_recete_koru, stk2_a3r_recete_koru, onay damgası); üretim / modelhane yolları.
--    · recete_gerceklesme — üretim teslimi yazar (ölçüm; 079), kart alanı değil.
--    · ek — karışık kullanım (reçete onay damgası, stk2 ayarları); ayrı envanter gerektirir. surum / olusturma — sunucu.
--    · Silme — mevcut `silme_koruma` (stok · silme) aynen.
--  Yönetici, giriş kapalı, oturumsuz (SQL Editor) ve service_role serbest (b3a2_serbest ile aynı kural). Ret KR040 (istemcinin bildiği kalıcı
--  ret: yeniden gönderilmez, ileti aynen gösterilir — b3a2_red).
do $$
begin
  if to_regprocedure('public.b3a2_serbest()') is null or to_regprocedure('public.b3a2_y(text,text)') is null or to_regprocedure('public.b3a2_red(text,text)') is null then
    raise exception 'D-7 önkoşulu: B3a-2 yardımcıları (b3a2_serbest / b3a2_y / b3a2_red) yok. Hiçbir şey değişmedi.';
  end if;
  if to_regclass('public.urunler') is null then
    raise exception 'D-7 önkoşulu: urunler tablosu yok. Hiçbir şey değişmedi.';
  end if;
end $$;

-- Boşluk eşitliği: NULL, '' , {} , [] ve false aynı sayılır (istemci boş alanı farklı biçimlerde gönderebiliyor; yalnız gerçek değişiklik sayılır).
create or replace function public.d7_bos(p jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select case when p is null or p = 'null'::jsonb or p = '""'::jsonb or p = '{}'::jsonb or p = '[]'::jsonb or p = 'false'::jsonb then null else p end
$$;

create or replace function public.d7_urun_kart_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  -- Kart alanları (fiyat, reçete, reçete gerçekleşmesi, ek, sürüm, oluşturma DIŞINDA — başlık notu).
  v_alanlar text[] := array['ad', 'kategori', 'birim', 'malzeme_tipi', 'mamul_tipi', 'olcu_tipi', 'sezon_yili', 'tedarikci_id',
    'varsayilan_proses', 'paketleme_notu', 'kapak_resmi', 'renk_resimleri', 'ozel_kodlar', 'pasif', 'stok_no', 'kdv_orani',
    'harici_barkodlar', 'renk_kullanimi', 'olcu_kullanimi', 'proses_ucretleri', 'veri'];
  e public.urunler;
  v_var boolean := true;
  v_yeni jsonb;
  v_eski jsonb;
  v_degisen text[] := '{}';
  a text;
  v_tanim boolean;
begin
  if public.b3a2_serbest() then return new; end if;
  if tg_op = 'INSERT' then
    select * into e from public.urunler u where u.id = new.id;   -- upsert: satır varsa güncelleme gibi karşılaştır
    v_var := found;
  else
    e := old;
  end if;
  v_tanim := public.b3a2_y('tanimlar', 'duzenleme');
  if not v_var then
    if not (public.b3a2_y('stok', 'kaydetme') or public.b3a2_y('stok', 'duzenleme') or v_tanim) then
      perform public.b3a2_red('yeni ürün kartı (' || coalesce(new.ad, new.id) || ')', 'stok: kaydetme ya da düzenleme');
    end if;
    return new;
  end if;
  v_yeni := to_jsonb(new); v_eski := to_jsonb(e);
  foreach a in array v_alanlar loop
    if public.d7_bos(v_yeni -> a) is distinct from public.d7_bos(v_eski -> a) then v_degisen := v_degisen || a; end if;
  end loop;
  if cardinality(v_degisen) > 0 and not (public.b3a2_y('stok', 'duzenleme') or v_tanim) then
    perform public.b3a2_red('ürün kartı (' || coalesce(e.ad, e.id) || '; ' || array_to_string(v_degisen, ', ') || ')', 'stok: düzenleme');
  end if;
  return new;
end $$;

revoke all on function public.d7_urun_kart_koru() from public, anon, authenticated;
revoke all on function public.d7_bos(jsonb) from public, anon, authenticated;
-- AD SIRASI (ölçüldü): aynı anda tetiklenen BEFORE satır tetikleyicileri ada göre sıralanır. hy_kart_koru var olan kartta gönderilen renk / ölçü
-- kullanımını eskiye döndürür (değişiklik yalnız hy_kart_kullanim_degistir ile); bu tetikleyici ondan ÖNCE çalışsaydı bayat cihazın zaten yok
-- sayılacak değeri "değişiklik" sayılıp yazma boşuna reddedilirdi. `zz_d7_` ile düzelten tetikleyicilerden (hy_kart_koru, stk_istemci_koru,
-- urunler_surum) SONRA, yalnız `ek`e damga vuran zz_pln_recete_onay_damga'dan önce çalışır — karşılaştırılan, yazılacak son hâldir.
drop trigger if exists d7_urun_kart_koru on public.urunler;
drop trigger if exists zz_d7_urun_kart_koru on public.urunler;
create trigger zz_d7_urun_kart_koru before insert or update on public.urunler for each row execute function public.d7_urun_kart_koru();

do $$
begin
  if (select count(*) from pg_trigger where tgname = 'zz_d7_urun_kart_koru' and tgrelid = 'public.urunler'::regclass and tgenabled = 'O') <> 1 then
    raise exception 'D-7 doğrulama: tetikleyici kurulmadı';
  end if;
end $$;
