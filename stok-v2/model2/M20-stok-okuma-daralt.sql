-- M20 — STOK / SİPARİŞ DEFTERİ / CARİ HAREKET / FİŞ HAREKETİ OKUMA DARALTMASI (20 Aralık 2026; 249 §16.17).
-- Kullanıcı kararı (20 Aralık): "Tablodaki dar seçenekleri tek pakette uygula. Önce G-5'in sütun haklarını ölç; açık olduğunu varsayma.
--   S-4, S-5 ile aynı modül kümesine bağlansın. S-8'de Sipariş yalnız siparişe, Üretim yalnız üretime bağlı kayıtları görsün; ilgisiz kayıtlar
--   kapalı olsun. G-1'de istemcinin kullanmadığı doğrudan okumalar kapansın. G-2…G-5 için önerdiğin modül/bağlantı kuralları uygulansın.
--   Tablo, görünüm ve RPC yollarını birlikte sına; birini kapatırken diğerinden aynı veri okunamasın."
--   S-6'nın önceki koşulu: "Üretim/Sipariş/Stok yetkisi yalnız kendi modülündeki işe bağlı cari hareketlerini açar; genel cari hareket erişimi
--   vermez. Mevcut kod farklıysa aynı pakette düzelt." S-3 ve S-5 yeniden açılmadı (bu dosya onlara dokunmaz).
--
-- ÖLÇÜM (k26_k1 + M12 … M19, 20 Aralık) — kararların dayandığı gerçekler:
--   * G-5: stk2_fis tablo hakkı YOK ama 18 sütunun 16'sına sütun hakkı var (olusturan / iptal_eden hariç: no, tur, depolar, neden, aciklama,
--     iptal_aciklama …); satır kuralı m1_okuma = true → herkes bütün fiş başlıklarını okuyordu. stk2_fis_v (M19) de bütün başlıkları döndürüyordu.
--   * Stok menüsü (100 "stk2") yalnız Stok görüntüleme ile açılır; stok ekranlarının hepsi (İhtiyaç, İş Ver, Teslim Al, Bakiye, Kabul, Sevk,
--     Malzeme hesabı) bu menünün içinde. Menü DIŞINDA stok verisi okuyan tek istemci yolu: 088 sipariş iptali `stk2_kalem_esleme_v`
--     (siparişin yeni modelde izi var mı — boş yanıt "iz yok" sayılır → Sipariş görüntüleyen kendi siparişinin eşlemesini GÖRMELİ).
--   * Aynı stok verisini döndüren yollar (tablo + sahip-çalışır görünüm): depo bakiyesi 3 görünüm (bakiye / depo_durum / ayirma_oneri),
--     ihtiyaç / ayırma / yolda 4 görünüm + 9 tablo, usta 1 görünüm + 3 tablo, fire 1 görünüm + 1 tablo, denetim 3 görünüm, mal kabul 1 görünüm
--     (sayılan miktar + depo = ALG fişinin hareketi; M19 stk2_hareket'i daralttı, kabul görünümü aynı miktarı açık bırakıyordu).
--   * stk2_ihtiyac_v M19'un daralttığı stk2_hareket'ten türetilmiş miktarları içeriyordu (sevk_edilen …) — yan yol; burada kapanır.
--   * ÇAĞIRANIN HAKLARIYLA çalışan iki yol bu tablolara dayanıyor: stk2_ihtiyac_fis_v (security_invoker) ve `stk2_uretim_geri_engel`
--     (geri alma önizlemesi, stk2_uretim_geri_v). Tablo hakkı kaldırılınca ikisi de 42501 verir; satır kuralı daraltılınca ENGEL HESABI daha
--     az satır görür → "geri alınabilir" diyebilir (geri alma denetimi gevşer). Bu yüzden ikisi sahip haklarına alınır, kural içeride.
--   * S-6: modelde stok işine bağlı cari hareketi YOK (fatura M8 ve hakediş M4 hareketleri siparis_no / uretim_id taşımaz; stok ailesi fişi
--     cari hareketi üretmez). M13'te `siparis_no` dolu satır Stok görüntüleyene de açıktı → koşulla uyuşmuyordu; düzeltildi.
--
-- KURALLAR (seçim: Claude; kullanıcının "önerdiğin" dediği en dar seçenekler; yeni izin anahtarı AÇILMADI):
--   [S4] siparisler.defter_tercihi / kayit_para_birimi / kayit_kurlari: tablo sütun hakkı kaldırılır; siparisler_oku bu üçünü yalnız
--        Sipariş / Üretim / Stok / Fişler görüntüleyene verir (S-5 kümesi; görmeyende alan KALKAR, `gizli_alanlar`a yazılır — 036 yazma yükü
--        gizli alanı göndermez). Yazma koruması: görmeyen bu üçünü değiştiremez (M1302).
--   [S6] car_hareket (tablo kuralı + cari_hareketleri_oku): Cari / Muhasebe / Fişler hepsi; Üretim yalnız uretim_id dolu (boş dize = boş;
--        üç yolda aynı ifade, §16.22); Sipariş yalnız
--        GERÇEK SİPARİŞ BAĞI olan satır (m20__car_siparis_bagli, aşağıda); Stok hiçbir satır (stok işine bağlı cari hareketi yok).
--   [S8] fis_listesi_oku: Cari / Muhasebe / Fişler görmeyende cariHareketleri yalnız kullanıcının modülüne bağlı satırlar (Sipariş →
--        m20__car_siparis_bagli, Üretim → uretim_id) ve yalnız kimlik alanları; kasaHareketleri {id, iptal} yalnız fişin kendisi kullanıcının
--        modülüne bağlıysa (siparis_id / uretim_id); ilgisiz satır listeden ÇIKAR.
--   SİPARİŞ BAĞI (§16.19, 20 Aralık; kullanıcı: "siparis_no alanının dolu olması tek başına sipariş bağı sayılmasın. Üretime bağlı işçilik
--        satırı yalnız Sipariş görüntüleme yetkisiyle açılmasın."). Yazma yolları sınıflaması (ölçüm, 249 §16.19):
--          * Sunucu yazıcıları (A4d / A4o işçilik, M8 / M9 fatura) siparis_no VE uretim_id'yi BOŞ yazar; car_goc eski veriyi aynen taşır.
--          * İstemci (fis_tek_kes → car_yaz) iki alanı birlikte YALNIZ üretim işçilik satırında doldurur (079:946 teslim, 080:525 ara
--            proses): siparis_no = ÜRETİM numarası (uretim.siparis_no: "1", "99001" …), uretim_id = üretim kimliği, ek.uretimFisAdi.
--          * Gerçek sipariş satırı (078-fisyaz teslim / peşin, 100 sipariş ödemesi): siparis_no = sipariş numarası ("SAT-…", "ALS-…"),
--            uretim_id BOŞ, ek.siparisId = sipariş kimliği.
--          * Numaralar ayrı ad alanında üretiliyor (sipariş önekli, üretim sayı) ama ÇAKIŞMA engellenmiyor (eski / taşınmış kayıt).
--        Kural (seçim: Claude): satır siparişe bağlı ⇔ uretim_id boş VE bağlı fişi üretime bağlı değil VE siparis_no'lu bir sipariş VAR (ek.siparisId
--        varsa o sipariş) VE (ek.siparisId var YA DA numara bir üretim numarası değil). Belirsiz (numara hem üretimde hem siparişte, sipariş
--        kimliği yok) → KAPALI. Alanlar istemci yazımıdır; kural yazma yetkisini değil OKUMA açılışını daraltır.
--   [G1] İstemcinin doğrudan okumadığı yollar: okuma hakkı KALDIRILIR (14 tablo + 4 görünüm, aşağıda). Sahip-çalışır görünümler ve
--        sunucu işlevleri sahip olarak okumaya devam eder.
--   [G2] Depo bakiyesi (stk2_bakiye_v, stk2_depo_durum_v, stk2_ayirma_oneri_v) ve mal kabul (stk2_kabul_v): Stok görüntüleme.
--   [G3] Usta (stk2_usta_hareket tablosu, stk2_usta_v), üretim ihtiyacı / tüketimi (stk2_uretim_ihtiyac_v, stk2_uretim_tuketim_v):
--        Stok ya da Üretim görüntüleme.
--   [G4] İhtiyaç / ayırma / yolda (stk2_ihtiyac_v, stk2_tahsis_v, stk2_yolda_v, stk2_ihtiyac_fis_v): Stok tüm satırlar; Üretim yalnız
--        sahip_tur = 'uretim'; Sipariş yalnız sahip_tur = 'satis_kalem'. Kalem eşlemesi (stk2_kalem_esleme_v): Stok ya da Sipariş.
--   [G5] stk2_fis başlığı (tablo satır kuralı + stk2_fis_v): M19 hareket kuralıyla AYNI (m19__stk2_fis_gorur: Stok, ya da üretime bağlı
--        fişte Üretim, sevke bağlı fişte Sipariş). stk2_iz('fis') stk2_fis_v üzerinden aynı kuralı izler.
--   [GE] Geri alma engel hesabı: sahip haklarıyla (tam veri — önizleme sunucudaki geri almayla AYNI hesap); sonuç yalnız Stok / Üretim
--        görüntüleme ya da Stok silme (geri almanın ilk yetki denetimi) olana; öteki çağırana tek engel satırı M2090 (geri alınamaz göster).
--
-- GÖRÜNÜM YÖNTEMİ (seçim): kapanan her görünüm `m20__<ad>_ic` adına taşınır (okuma hakkı kaldırılır), aynı adla İNCE bir görünüm kurulur:
--   `select x.* from m20__<ad>_ic x where <kural>` — sütunlar / sıra / türler aynen, uzun görünüm metni elle kopyalanmaz (kopyalama hatası
--   riski yok), geri dönüş ad değiştirmekle biter. Kural sorgu başına bir kez hesaplanır (`(select …)`).
-- Değiştirilmeyen (bilerek; kapsam dışı, 249 §16.17'de listelendi): üretim kayıtları (stk2_uretim*, stk2_atama, hurda, reçete), tartım,
--   fatura / sevk görünümleri (M5 / M8 kendi modül kuralıyla), stk2_hareket (M19), stk_hareket (M19).
-- Önkoşul: M12 … M19 (P-8 sırası). Tek işlemde koşar (psql -1); önkoşul tutmazsa hiçbir şey değişmez.

do $$
declare
  beklenen constant jsonb := jsonb_build_object(
    'public.fis_listesi_oku(integer,integer)', 'f2e12b9f015a4540a3331c6b828e5312',
    'public.cari_hareketleri_oku(text[],integer,integer)', '2771148b2f575bd59ca8283d6db0eab0',
    'public.siparisler_oku(text[],integer,integer,text[],boolean)', 'c7376198cd842a0510ea2c22fd4c2d38',
    'public.m13_siparis_yazma_koru()', 'bf584abfd1f53b5db0d441efe1a98919',
    'public.m13_siparis_maskele(jsonb,boolean)', '4115ac1ce25a12ee762a587bb9b88226',
    'public.m13__fis_hareket_kis(jsonb,boolean)', '653d4a1c1459780e62879589b8e8edc6',
    'public.stk2_uretim_geri_engel(text)', '4ce7fccfe3b7be90d143919c4ebfdd7c',
    'public.m19__stk2_fis_gorur(text)', 'c528f2edb04b5d1211c0b7bd06d19d14');
  f text; v text; g text;
begin
  if to_regprocedure('public.m19__stk2_fis_gorur(text)') is null or to_regprocedure('public.m19__belge_carileri()') is null
     or to_regprocedure('public.m13__gorur(text[])') is null or to_regprocedure('public.stk2_uretim_geri_al(jsonb)') is null
     or not exists (select 1 from pg_policy where polrelid = 'public.stk2_hareket'::regclass and polname = 'm19_okuma')
     or not exists (select 1 from pg_policy where polrelid = 'public.car_hareket'::regclass and polname = 'm13_okuma') then
    raise exception 'M20 önkoşulu eksik: M12 … M19 (P-8) kurulu değil. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  for f in select jsonb_object_keys(beklenen) loop
    select md5(prosrc) into v from pg_proc where oid = to_regprocedure(f);
    if v is distinct from beklenen ->> f then
      raise exception 'M20 önkoşulu: % beklenen (M13 / M19) hâlde değil (md5 %). Hiçbir şey değişmedi.', f, coalesce(v, 'yok') using errcode = '55000';
    end if;
  end loop;
  foreach g in array array['stk2_bakiye_v', 'stk2_depo_durum_v', 'stk2_ayirma_oneri_v', 'stk2_kabul_v', 'stk2_usta_v', 'stk2_uretim_ihtiyac_v',
                           'stk2_uretim_tuketim_v', 'stk2_ihtiyac_v', 'stk2_tahsis_v', 'stk2_yolda_v', 'stk2_ihtiyac_fis_v', 'stk2_kalem_esleme_v',
                           'stk2_fis_v'] loop
    if to_regclass('public.' || g) is null or (select relkind from pg_class where oid = to_regclass('public.' || g)) <> 'v' then
      raise exception 'M20 önkoşulu: görünüm % yok. Hiçbir şey değişmedi.', g using errcode = '55000';
    end if;
    if to_regclass('public.m20__' || g || '_ic') is not null then
      raise exception 'M20 önkoşulu: m20__%_ic zaten var (M20 kurulu ya da yarım). Hiçbir şey değişmedi.', g using errcode = '55000';
    end if;
  end loop;
  if to_regprocedure('public.m20__stk2_uretim_geri_engel_ic(text)') is not null then
    raise exception 'M20 önkoşulu: m20__stk2_uretim_geri_engel_ic zaten var. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- ── [S4] Sipariş defter / para birimi / kur: S-5 kümesi ──────────────────────────────────────────────────────────────────────────────
revoke select (defter_tercihi, kayit_para_birimi, kayit_kurlari) on public.siparisler from authenticated, anon;

create or replace function public.m20__siparis_defter_maskele(j jsonb, p_gorur boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
declare g text[] := '{}'; k text;
begin
  -- M20: defter / para birimi / kur yalnız Sipariş / Üretim / Stok / Fişler görüntüleyene (S-4 = S-5 kümesi)
  if p_gorur or jsonb_typeof(j) is distinct from 'object' then return j; end if;
  foreach k in array array['defter_tercihi', 'kayit_para_birimi', 'kayit_kurlari'] loop
    if j ? k then j := j - k; g := g || k; end if;
  end loop;
  if cardinality(g) > 0 then
    j := j || jsonb_build_object('gizli_alanlar',
           case when jsonb_typeof(j -> 'gizli_alanlar') = 'array' then (j -> 'gizli_alanlar') || to_jsonb(g) else to_jsonb(g) end);
  end if;
  return j;
end $$;
revoke all on function public.m20__siparis_defter_maskele(jsonb, boolean) from public, anon, authenticated;

create or replace function public.siparisler_oku(p_sutunlar text[] default null, p_sinir integer default null, p_atla integer default 0,
                                                 p_idler text[] default null, p_durum_hesap boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t boolean; d boolean;
begin
  -- M13: sipariş okuma (tam satır Sipariş görüntüleme ister)
  -- M20: defter / para birimi / kur Sipariş / Üretim / Stok / Fişler görüntüleme ister (S-4)
  perform public.mg__oturum_denetle();
  t := public.m13__gorur(array['siparis']);
  d := public.m13__gorur(array['siparis', 'uretim', 'stok', 'fisler']);
  return coalesce((select jsonb_agg(public.m20__siparis_defter_maskele(public.m13_siparis_maskele(
           case when p_sutunlar is null then s.j
                else (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(s.j) e
                       where e.key = 'id' or e.key = any (p_sutunlar)) end, t), d) order by s.id)
    from (select x.id, to_jsonb(x) || case when p_durum_hesap then jsonb_build_object('durum', public.siparis_durum_hesap(x.id, x.durum))
                                           else '{}'::jsonb end j
            from public.siparisler x where p_idler is null or x.id = any (p_idler) order by x.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) s), '[]'::jsonb);
end $$;
revoke all on function public.siparisler_oku(text[], integer, integer, text[], boolean) from public, anon;
grant execute on function public.siparisler_oku(text[], integer, integer, text[], boolean) to authenticated;

create or replace function public.m13_siparis_yazma_koru()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- M13: görmediği sipariş alanını değiştiremez (M1302)
  -- M20: defter / para birimi / kur da (S-4 kümesi dışındaki kullanıcı)
  if public.m13__gorur(array['siparis']) then return new; end if;
  if new.musteri_kodu is distinct from old.musteri_kodu or new.not_metni is distinct from old.not_metni
     or (coalesce(new.ek, '{}'::jsonb) - '__yz') is distinct from (coalesce(old.ek, '{}'::jsonb) - '__yz') then
    raise exception 'M1302: Siparişin görme yetkiniz olmayan bilgisi (müşteri kodu / not / ek bilgiler) değiştirilemez; kayıt yazılmadı.'
      using errcode = '42501';
  end if;
  if not public.m13__gorur(array['uretim', 'stok', 'fisler'])
     and (new.defter_tercihi is distinct from old.defter_tercihi or new.kayit_para_birimi is distinct from old.kayit_para_birimi
          or new.kayit_kurlari is distinct from old.kayit_kurlari) then
    raise exception 'M1302: Siparişin görme yetkiniz olmayan bilgisi (defter / para birimi / kur) değiştirilemez; kayıt yazılmadı.'
      using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.m13_siparis_yazma_koru() from public, anon, authenticated;

-- ── [S6] Cari hareketi: Üretim / Sipariş yalnız kendi işine bağlı satır; Stok hiçbir satır ─────────────────────────────────────────
drop policy if exists m13_okuma on public.car_hareket;
-- Sipariş bağı (§16.19): sahip haklarıyla (siparisler / uretim / stk_fis kullanıcının satır kuralından BAĞIMSIZ okunmalı — Sipariş
-- görüntüleyen uretim'i göremezse "üretim numarası değil" yanlışlıkla doğru çıkardı). Kimlikle çağrılır: yalnız kimliği bilinen satır için
-- evet / hayır döner (keyfi numara sorgulanamaz). Tablo kuralı kullanıcı haklarıyla değerlendiği için authenticated'a çalıştırma hakkı gerekir.
create or replace function public.m20__car_siparis_bagli(p_car_id text)
returns boolean language sql stable security definer set search_path = public cost 1000 as $$
  -- §16.22: sonuç YALNIZ Sipariş görüntüleyene (JWT'siz / service_role m13__gorur ile true); öteki çağırana her zaman false —
  -- PostgREST RPC olarak çağrılabildiği için yetkisiz kullanıcı göremediği satırın varlığını / bağını öğrenemesin.
  select public.m13__gorur(array['siparis']) and exists (
    select 1 from public.car_hareket h
     where h.id = p_car_id
       and coalesce(h.uretim_id, '') = '' and coalesce(h.siparis_no, '') <> ''
       and not exists (select 1 from public.stk_fis f where f.id = h.fis_id and coalesce(f.uretim_id, '') <> '')
       and exists (select 1 from public.siparisler s where s.siparis_no = h.siparis_no
                    and (nullif(h.ek ->> 'siparisId', '') is null or s.id = h.ek ->> 'siparisId'))
       and (nullif(h.ek ->> 'siparisId', '') is not null
            or not exists (select 1 from public.uretim u where u.siparis_no = h.siparis_no)))
$$;
-- Numara aramaları satır başına (tablo kuralı her satırda çağırır): dizinsiz 20 000 hareket / 3 000 sipariş / 3 000 üretimde Sipariş
-- görüntüleyenin okuması ~5 sn ölçüldü; bu iki dizinle ~0,6 sn (işlev) / ~0,25 sn (tablo) — 249 §16.19. Ad `m20__` önekli: önkoşul ve
-- geri alma izi denetimleri bu öneki arar.
create index m20__siparisler_siparis_no_ix on public.siparisler (siparis_no);
create index m20__uretim_siparis_no_ix on public.uretim (siparis_no);
revoke all on function public.m20__car_siparis_bagli(text) from public, anon, authenticated;
grant execute on function public.m20__car_siparis_bagli(text) to authenticated;

create policy m13_okuma on public.car_hareket as restrictive for select to authenticated
  using ((select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
         or (coalesce(uretim_id, '') <> '' and (select public.m13__gorur(array['uretim'])))
         or ((select public.m13__gorur(array['siparis'])) and public.m20__car_siparis_bagli(id)));

create or replace function public.cari_hareketleri_oku(p_cari_idler text[] default null, p_sinir integer default null, p_atla integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c boolean; a boolean; s boolean; g_tam boolean; g_ur boolean; g_sp boolean;
begin
  -- M13: satır car_hareket kuralıyla (sayfalamadan önce)
  -- M20: siparişe bağlı satır yalnız Sipariş görüntüleyene (Stok kaldırıldı — S-6 koşulu); bağ m20__car_siparis_bagli (§16.19)
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  g_tam := public.m13__gorur(array['cari', 'muhasebe', 'fisler']); g_ur := public.m13__gorur(array['uretim']);
  g_sp := public.m13__gorur(array['siparis']);
  return coalesce((select jsonb_agg(public.mg_cari_hareket_maskele(x.j, public.mg_cari_satir_gorur(x.fis_id, c, a, s)) order by x.cari_id, x.id)
    from (select h.id, h.cari_id, h.fis_id,
                 jsonb_build_object('id', h.id, 'cari_id', h.cari_id, 'tarih', h.tarih, 'zaman', h.zaman, 'yon', h.yon, 'tutar', h.tutar,
                   'para_birimi', h.para_birimi, 'odeme_sekli', h.odeme_sekli, 'vade', h.vade, 'defter', h.defter, 'fis_no', h.fis_no,
                   'siparis_no', h.siparis_no, 'uretim_id', h.uretim_id, 'urun_ad', h.urun_ad, 'renk', h.renk, 'aciklama', h.aciklama,
                   'ek', h.ek) j
            from public.car_hareket h
           where not h.iptal and (p_cari_idler is null or h.cari_id = any (p_cari_idler))
             and (g_tam or (coalesce(h.uretim_id, '') <> '' and g_ur) or (g_sp and public.m20__car_siparis_bagli(h.id)))
           order by h.cari_id, h.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $$;

-- ── [S8] Fiş listesi: hareket kopyaları yalnız kullanıcının modülüne bağlı satırlar ─────────────────────────────────────────────────
create or replace function public.m20__fis_hareket_kis(v jsonb, p_gorur boolean, p_sp boolean, p_ur boolean, p_fis_bagli boolean)
returns jsonb language plpgsql stable set search_path = public as $$
begin
  -- M20: Cari / Muhasebe / Fişler görmeyende cari hareketi yalnız Sipariş → sipariş bağı (m20__car_siparis_bagli; §16.19 — siparis_no
  --      dolu olması tek başına yetmez), Üretim → uretim_id dolu satır (kimlik alanları);
  --      kasa hareketi {id, iptal} yalnız fişin kendisi kullanıcının modülüne bağlıysa. İlgisiz satır listeden çıkar.
  if p_gorur or jsonb_typeof(v) is distinct from 'object' then return v; end if;
  if jsonb_typeof(v -> 'cariHareketleri') = 'array' then
    v := v || jsonb_build_object('cariHareketleri', public.mg__dizi_suz(coalesce((
           select jsonb_agg(e order by o) from jsonb_array_elements(v -> 'cariHareketleri') with ordinality t(e, o)
            where (p_sp and public.m20__car_siparis_bagli(e ->> 'id')) or (p_ur and coalesce(e ->> 'uretim_id', '') <> '')), '[]'::jsonb),
           array['id', 'cari_id', 'fis_id', 'iptal', 'siparis_no', 'uretim_id']));
  end if;
  if jsonb_typeof(v -> 'kasaHareketleri') = 'array' then
    v := v || jsonb_build_object('kasaHareketleri',
           case when p_fis_bagli then public.mg__dizi_suz(v -> 'kasaHareketleri', array['id', 'iptal']) else '[]'::jsonb end);
  end if;
  return v || jsonb_build_object('gizliAlanlar', coalesce(v -> 'gizliAlanlar', '[]'::jsonb) || '["cariHareketleri", "kasaHareketleri"]'::jsonb);
end $$;
revoke all on function public.m20__fis_hareket_kis(jsonb, boolean, boolean, boolean, boolean) from public, anon, authenticated;

create or replace function public.fis_listesi_oku(p_sinir integer default null, p_atla integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; mh boolean; sp boolean; ur boolean;
begin
  -- M13: satır stk_fis kuralıyla; cari / muhasebe / fişler görmeyene hareket kopyaları kimliğe iner
  -- M20: ve yalnız kullanıcının modülüne bağlı satırlar kalır (S-8)
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  mh := public.m13__gorur(array['cari', 'muhasebe', 'fisler']);
  sp := public.m13__gorur(array['siparis']); ur := public.m13__gorur(array['uretim']);
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'olusturma', x.olusturma, 'iptal', x.iptal,
                                     'veri', public.m20__fis_hareket_kis(
                                               case when public.mg_cari_satir_gorur(x.id, c, a, s) then x.veri else public.mg_fis_veri_maskele(x.veri) end,
                                               mh, sp, ur, (x.siparis_id is not null and sp) or (x.uretim_id is not null and ur)))
                                     order by x.olusturma desc, x.id)
    from (select v.id, v.olusturma, v.iptal, v.veri, f.siparis_id, f.uretim_id from public.fis_listesi v join public.stk_fis f on f.id = v.id
           where public.m13_fis_gorur(f.aile, f.tur, f.siparis_id, f.uretim_id)
           order by v.olusturma desc, v.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $$;

-- ── [G1] İstemcinin doğrudan okumadığı yollar: okuma hakkı yok ──────────────────────────────────────────────────────────────────────
-- (tablo düzeyinde geri alma sütun haklarını da kaldırır — stk2_yolda_coz_belge yalnız sütun hakkıyla açıktı)
revoke select on public.stk_bakiye, public.stk2_tahsis_bakiye, public.stk2_tahsis_kaynak_bag, public.stk2_yolda_bakiye,
                 public.stk2_yolda_kaynak_bag, public.stk2_yolda_coz_belge, public.stk_tahsis, public.stk_yolda_bag, public.stk2_usta_bakiye,
                 public.stk2_usta_kaynak_bag, public.stk2_uretim_fire, public.stk2_ihtiyac, public.stk2_kalem_esleme, public.stk_kaynak_bag,
                 public.stk2_uretim_fire_v, public.stk2_denetim_v, public.stk2_a2_denetim_v, public.stk2_a5_denetim_v
  from authenticated, anon;

-- ── [G3] Usta hareketi tablosu (istemci 159 İş Ver / Teslim Al doğrudan okur): Stok ya da Üretim ────────────────────────────────────
drop policy if exists m20_okuma on public.stk2_usta_hareket;
create policy m20_okuma on public.stk2_usta_hareket as restrictive for select to authenticated
  using ((select public.m13__gorur(array['stok', 'uretim'])));

-- ── [G5] stk2_fis başlığı: M19 hareket kuralı ───────────────────────────────────────────────────────────────────────────────────────
drop policy if exists m20_okuma on public.stk2_fis;
create policy m20_okuma on public.stk2_fis as restrictive for select to authenticated using (public.m19__stk2_fis_gorur(id));

-- ── [G2] [G3] [G4] [G5] Sahip-çalışır görünümler: iç ada taşı, aynı adla kurallı ince görünüm ──────────────────────────────────────
alter view public.stk2_bakiye_v rename to m20__stk2_bakiye_v_ic;
alter view public.stk2_depo_durum_v rename to m20__stk2_depo_durum_v_ic;
alter view public.stk2_ayirma_oneri_v rename to m20__stk2_ayirma_oneri_v_ic;
alter view public.stk2_kabul_v rename to m20__stk2_kabul_v_ic;
alter view public.stk2_usta_v rename to m20__stk2_usta_v_ic;
alter view public.stk2_uretim_ihtiyac_v rename to m20__stk2_uretim_ihtiyac_v_ic;
alter view public.stk2_uretim_tuketim_v rename to m20__stk2_uretim_tuketim_v_ic;
alter view public.stk2_ihtiyac_v rename to m20__stk2_ihtiyac_v_ic;
alter view public.stk2_tahsis_v rename to m20__stk2_tahsis_v_ic;
alter view public.stk2_yolda_v rename to m20__stk2_yolda_v_ic;
alter view public.stk2_ihtiyac_fis_v rename to m20__stk2_ihtiyac_fis_v_ic;
alter view public.stk2_kalem_esleme_v rename to m20__stk2_kalem_esleme_v_ic;
alter view public.stk2_fis_v rename to m20__stk2_fis_v_ic;
-- stk2_ihtiyac_fis_v çağıranın haklarıyla okuyordu; dayandığı tablolarda artık hak yok → iç görünüm sahip haklarıyla (kural dış görünümde).
alter view public.m20__stk2_ihtiyac_fis_v_ic reset (security_invoker);
revoke all on public.m20__stk2_bakiye_v_ic, public.m20__stk2_depo_durum_v_ic, public.m20__stk2_ayirma_oneri_v_ic, public.m20__stk2_kabul_v_ic,
              public.m20__stk2_usta_v_ic, public.m20__stk2_uretim_ihtiyac_v_ic, public.m20__stk2_uretim_tuketim_v_ic, public.m20__stk2_ihtiyac_v_ic,
              public.m20__stk2_tahsis_v_ic, public.m20__stk2_yolda_v_ic, public.m20__stk2_ihtiyac_fis_v_ic, public.m20__stk2_kalem_esleme_v_ic,
              public.m20__stk2_fis_v_ic
  from public, anon, authenticated, service_role;

-- [G2] Stok görüntüleme
create view public.stk2_bakiye_v as select x.* from public.m20__stk2_bakiye_v_ic x where (select public.m13__gorur(array['stok']));
create view public.stk2_depo_durum_v as select x.* from public.m20__stk2_depo_durum_v_ic x where (select public.m13__gorur(array['stok']));
create view public.stk2_ayirma_oneri_v as select x.* from public.m20__stk2_ayirma_oneri_v_ic x where (select public.m13__gorur(array['stok']));
create view public.stk2_kabul_v as select x.* from public.m20__stk2_kabul_v_ic x where (select public.m13__gorur(array['stok']));
-- [G3] Stok ya da Üretim
create view public.stk2_usta_v as select x.* from public.m20__stk2_usta_v_ic x where (select public.m13__gorur(array['stok', 'uretim']));
create view public.stk2_uretim_ihtiyac_v as select x.* from public.m20__stk2_uretim_ihtiyac_v_ic x
  where (select public.m13__gorur(array['stok', 'uretim']));
create view public.stk2_uretim_tuketim_v as select x.* from public.m20__stk2_uretim_tuketim_v_ic x
  where (select public.m13__gorur(array['stok', 'uretim']));
-- [G4] Stok tümü; Üretim üretim ihtiyacı; Sipariş satış kalemi ihtiyacı
create view public.stk2_ihtiyac_v as select x.* from public.m20__stk2_ihtiyac_v_ic x
  where (select public.m13__gorur(array['stok'])) or (x.sahip_tur = 'uretim' and (select public.m13__gorur(array['uretim'])))
     or (x.sahip_tur = 'satis_kalem' and (select public.m13__gorur(array['siparis'])));
create view public.stk2_tahsis_v as select x.* from public.m20__stk2_tahsis_v_ic x
  where (select public.m13__gorur(array['stok'])) or (x.sahip_tur = 'uretim' and (select public.m13__gorur(array['uretim'])))
     or (x.sahip_tur = 'satis_kalem' and (select public.m13__gorur(array['siparis'])));
create view public.stk2_yolda_v as select x.* from public.m20__stk2_yolda_v_ic x
  where (select public.m13__gorur(array['stok'])) or (x.sahip_tur = 'uretim' and (select public.m13__gorur(array['uretim'])))
     or (x.sahip_tur = 'satis_kalem' and (select public.m13__gorur(array['siparis'])));
create view public.stk2_ihtiyac_fis_v as select x.* from public.m20__stk2_ihtiyac_fis_v_ic x
  where (select public.m13__gorur(array['stok'])) or (x.sahip_tur = 'uretim' and (select public.m13__gorur(array['uretim'])))
     or (x.sahip_tur = 'satis_kalem' and (select public.m13__gorur(array['siparis'])));
create view public.stk2_kalem_esleme_v as select x.* from public.m20__stk2_kalem_esleme_v_ic x
  where (select public.m13__gorur(array['stok', 'siparis']));
-- [G5] fiş başlığı
create view public.stk2_fis_v as select x.* from public.m20__stk2_fis_v_ic x where public.m19__stk2_fis_gorur(x.id);

-- Yeni görünümler şemanın VARSAYILAN haklarını alır (yerelde ve pilotta authenticated için SIUDTRG). Görünümler kendiliğinden
-- güncellenemez (ölçüldü: "cannot delete from view", INSTEAD OF tetik 0) ama hak şekli eski görünümlerle aynı olsun: önce hepsi
-- kaldırılır, yalnız authenticated'a SELECT verilir (975 envanterinde bu 13 görünüm authenticated=S------, anon / service_role yok).
revoke all on public.stk2_bakiye_v, public.stk2_depo_durum_v, public.stk2_ayirma_oneri_v, public.stk2_kabul_v, public.stk2_usta_v,
              public.stk2_uretim_ihtiyac_v, public.stk2_uretim_tuketim_v, public.stk2_ihtiyac_v, public.stk2_tahsis_v, public.stk2_yolda_v,
              public.stk2_ihtiyac_fis_v, public.stk2_kalem_esleme_v, public.stk2_fis_v
  from public, anon, authenticated, service_role;
grant select on public.stk2_bakiye_v, public.stk2_depo_durum_v, public.stk2_ayirma_oneri_v, public.stk2_kabul_v, public.stk2_usta_v,
                public.stk2_uretim_ihtiyac_v, public.stk2_uretim_tuketim_v, public.stk2_ihtiyac_v, public.stk2_tahsis_v, public.stk2_yolda_v,
                public.stk2_ihtiyac_fis_v, public.stk2_kalem_esleme_v, public.stk2_fis_v
  to authenticated;

-- ── [GE] Geri alma engel hesabı: sahip haklarıyla, sonuç yalnız yetkiliye ───────────────────────────────────────────────────────────
alter function public.stk2_uretim_geri_engel(text) rename to m20__stk2_uretim_geri_engel_ic;
alter function public.m20__stk2_uretim_geri_engel_ic(text) security definer;
revoke all on function public.m20__stk2_uretim_geri_engel_ic(text) from public, anon, authenticated;

create function public.stk2_uretim_geri_engel(p_islem text)
returns table (sira integer, kod text, belge text, aciklama text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  -- M20: engel hesabı TAM veriyle (satır kuralları önizlemeyi daraltıp "geri alınabilir" dedirtmesin — stk2_uretim_geri_al ile aynı hesap);
  --      sonuç (miktar / depo içerir) yalnız Stok / Üretim görüntüleme ya da Stok silme (geri almanın ilk yetki denetimi) olana.
  if not (public.m13__gorur(array['stok', 'uretim']) or coalesce(public.yetki_var_mi(array['stok'], 'silme'), false)) then
    return query select 0, 'M2090'::text, p_islem, 'geri alma bilgisi için Stok ya da Üretim görüntüleme gerekir'::text;
    return;
  end if;
  return query select g.sira, g.kod, g.belge, g.aciklama from public.m20__stk2_uretim_geri_engel_ic(p_islem) g;
end $$;
revoke all on function public.stk2_uretim_geri_engel(text) from public, anon;
grant execute on function public.stk2_uretim_geri_engel(text) to authenticated;

-- Görünüm işlevi kimliğiyle tutar (ad değişince iç işleve bağlı kalırdı): M3 metniyle (M3-uretim.sql) BİREBİR yeniden kurulur → yeni
-- sarmalayıcıya bağlanır.
create or replace view public.stk2_uretim_geri_v with (security_invoker = true) as
  select e.id as islem_id, e.uretim_id, e.tur, e.atama_id, e.iptal, e.olusturma,
    not exists (select 1 from public.stk2_uretim_geri_engel(e.id)) as geri_alinabilir,
    coalesce((select jsonb_agg(jsonb_build_object('kod', g.kod, 'belge', g.belge, 'aciklama', g.aciklama) order by g.sira, g.belge)
              from public.stk2_uretim_geri_engel(e.id) g), '[]'::jsonb) as engeller
  from public.stk2_uretim_islem e;

notify pgrst, 'reload schema';
