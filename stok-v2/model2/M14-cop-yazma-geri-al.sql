-- M14 GERİ ALMA (4. revizyon, 19 Aralık 2026) — çöp yazma / silme işlevleri, yayın / geri yükleme tetikleri, iptal silme kapısı, niyet ve
-- geri yükleme izi tabloları kaldırılır. İdempotent. Yayınlanmış çöp kayıtları (cop satırları) KALIR.
--
-- BEKLEYEN NİYET KORUMASI (kullanıcı: "Bekleyen `cop_niyet` varken geri alma sessizce bunları silmesin; dursun veya açık bir koruma yolu
-- kullansın."): yayınlanmamış niyet (kaynağı henüz silinmemiş çöp kaydı) varsa geri alma HİÇBİR ŞEY DEĞİŞTİRMEDEN DURUR (55000).
--   Açık koruma yolu — aynı oturumda, bu dosyadan HEMEN ÖNCE:
--     select set_config('m14.bekleyen_niyet', 'arsivle', false);
--   Bu durumda bekleyen niyetler m14_cop_niyet_arsiv tablosuna (istemci rolüne hak YOK, RLS açık) taşınır, sonra geri alma sürer. Arşiv
--   tablosu geri almada SİLİNMEZ; M14 yeniden kurulursa elle incelenir (otomatik geri yükleme yok).
--   Bekleyen sayıyı önce görmek için: select count(*) from public.cop_niyet where yayin is null;
-- HAKLAR (3. tur — kullanıcı: "M14 kaldırılınca istemcinin eski güvensiz DELETE yoluna dönmesi yerine güvenli biçimde durmasını sağla"):
--   cop'ta istemci rollerine (anon / authenticated) HİÇBİR yazma / silme hakkı GERİ VERİLMEZ (2. turda INSERT / UPDATE / DELETE geri
--   veriliyordu). M14 öncesi ACL authenticated=awdDxt idi ve cop RLS'siz — her kullanıcı herkesin çöp kaydını silebiliyor / değiştirebiliyordu
--   (ölçüldü); geri almanın o hâli geri getirmesi güvenlik gerilemesi olurdu. M14'süz projede:
--     · istemci 1.744.967: cop_yaz / cop_sil yoksa (404 / PGRST202 / 42883) eski yola DÖNMEZ — çöp yazması ve çöpten silme "sunucu işlevi
--       yok" kalıcı reddiyle durur, kayıt incelemede kalır, cop tablosuna istek gitmez;
--     · istemci ≤ 1.744.966: eski yola döner ama POST / PATCH / DELETE cop 42501 alır (kalıcı ret, inceleme) — veri değişmez.
--   Eski hakları geri vermek AYRI karardır (bu dosyada yok): grant insert, update, delete on public.cop to authenticated.
--   İPTAL SİLME KAPISI da kalkar: stk_yaz / car_yaz / kas_yaz iptali yeniden KAYDETME ile geçer (M14 öncesi kural).
-- 4. TUR — GERİ ALMA KORUMALARI DA KALDIRIR (kullanıcı: "Sunucudaki geri almanın korumaları kaldırdığı durum için güvenli bakım/geri dönüş
--   sırasını açıkça belirt."). Bu dosya çalışınca şunlar M14 ÖNCESİ hâline döner: liste kaydı iptali (koli / teklif / model / görev) yeniden
--   modül denetimsiz (herhangi bir modülde yazma); stok / cari / kasa hareketi, çek iptali ve hesap pasifleştirme yeniden kaydetme ile; görev
--   "veren / Yönetici" kuralı yalnız istemcide. Satır tablolarının silme_koruma tetikleri M14'ün DEĞİL — kalır.
-- DÜZELTME (19 Aralık, M15 turu — kullanıcı: "968 yalnız o istemcinin silme isteklerini durdurur; M14 kaldırılmış sunucudaki açığı kapatmaz.
--   Bakım sırasında diğer istemciler ve doğrudan API erişimi de engellenmeli veya sunucu koruması yerinde kalmalı. Bekleyen silmeler yeniden
--   kurulum sonrası kullanıcı onayı olmadan gönderilmesin."). Önceki başlık "istemci 968 açık kalır" diyerek korumayı istemciye bırakıyordu;
--   YANLIŞTI: istemci kapısı yalnız kendi isteğini durdurur. Eski istemci (≤ 967), başka sekme / cihazda açık kalan sürüm ve doğrudan API
--   (PostgREST'e jetonla elle istek) bu dosyadan sonra liste iptalini modül denetimsiz, hareket iptalini kaydetme yetkisiyle yapabilir. Sürüm
--   kapısı (stk_istemci_koru, x-atolye-surum başlığı) güvenlik sınırı DEĞİL — başlık elle yazılır.
-- GÜVENLİ SIRA (249 §15.4):
--     0. TERCİH: M14'ü GERİ ALMA. Sorun çıkarsa önce ileri düzeltme (yeni revizyon) — sunucu koruması yerinde kalır.
--     1. Geri alma kaçınılmazsa ÖNCE sunucu tarafı yazma engeli: aynı bakım oturumunda, kullanıcılar dışarıdayken istemci rolünden kaynak
--        tablolardaki silme / güncelleme haklarını geçici olarak al ve iptal yazan işlevlerin EXECUTE hakkını kapat (komut listesi 249 §15.4;
--        bu dosya onları ÇALIŞTIRMAZ — ayrı karar). Engel konmadan bu dosya çalıştırılmaz.
--     2. Bekleyen niyet sayısı okunur (select count(*) … yayin is null); 0 değilse arşiv kararı (yukarıdaki açık koruma yolu).
--     3. Bu dosya çalıştırılır; ardından pilot hak okuması (m14-hak-okuma-salt-okur.sql) → m14-hak-beklenen-geri-al.txt ile diff.
--     4. Yeniden kurulum: önce M14 (ve hak okuması), SONRA 1. adımdaki haklar geri verilir. Engel M14'süz aralığın tamamını kapsar.
--     5. İstemci 1.744.969: M14'süz ya da durumu doğrulanamayan aralıkta denenen kaynak silmeleri incelemede kalır (CP-YOK-KAYNAK /
--        CP-BILINMIYOR-KAYNAK), bekleyen deftere girmez; yeniden kurulumdan sonra KENDİLİĞİNDEN GÖNDERİLMEZ — yalnız kullanıcının şeritteki
--        «Yeniden dene»siyle (o anda kapı yeniden yoklar). Tanımlarda incelemedeki çıkarma başka bir tanım değişikliğiyle de gitmez.
--        968 bunu sağlamıyordu (oturumun ilk "var" cevabını saklıyordu; yoklama ağda düşerse silme bekleyen deftere girip kendiliğinden
--        yeniden gidiyordu) — 969'dan eski istemci bakım öncesi kapatılmalı (1. adımdaki sunucu engeli bunu da kapsar).
-- SON PAKET (19 Aralık, 971 turu; sıra M12 → M13 → M14 → M15 → M16 → M17, tam geri dönüş sırası 249 §16.5): M15 / M16 / M17 bu dosyadan
--   ÖNCE ve engel konmadan, ters sırayla geri alınır (yalnız gereken). M16 ve M16-geri-al engel (m14_bakim_engeli) varken DURUR (55000) —
--   engelin kapattığı tanimlar DELETE yolu bakım sırasında açılmasın. Engel tanimlar UPDATE + DELETE haklarını da kaydedip alır.
--   M15'in eklediği cek_gorselleri.surum sütunu M15-geri-al'da düşürülmez.

do $$
declare b int := 0; kip text := coalesce(current_setting('m14.bekleyen_niyet', true), '');
begin
  if to_regclass('public.cop_niyet') is not null then
    execute 'select count(*) from public.cop_niyet where yayin is null' into b;
  end if;
  if b > 0 and kip <> 'arsivle' then
    raise exception 'M14 geri alma DURDU: % bekleyen çöp niyeti var (kaynağı henüz silinmemiş). Hiçbir şey değişmedi. Arşivleyerek sürdürmek için önce: select set_config(''m14.bekleyen_niyet'', ''arsivle'', false);', b
      using errcode = '55000';
  end if;
  if b > 0 then
    create table if not exists public.m14_cop_niyet_arsiv (like public.cop_niyet, arsivleme timestamptz not null default now());
    alter table public.m14_cop_niyet_arsiv enable row level security;
    revoke all on public.m14_cop_niyet_arsiv from public, anon, authenticated;
    execute 'insert into public.m14_cop_niyet_arsiv select n.*, now() from public.cop_niyet n where n.yayin is null';
    raise notice 'M14 geri alma: % bekleyen niyet m14_cop_niyet_arsiv tablosuna taşındı.', b;
  end if;
end $$;

do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'siparisler', 'uretim', 'lst_kayit', 'stk_hareket', 'car_hareket', 'kas_cek', 'kas_hareket', 'kas_hesap'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
    execute format('drop trigger if exists m14_silme_kapisi on public.%I', t);
    execute format('drop trigger if exists m14_cop_geri_izle on public.%I', t);
  end loop;
  drop trigger if exists m14_cop_tanim_yayinla on public.tanimlar;
  drop trigger if exists m14_cop_geri_izle on public.tanimlar;
end $$;
drop function if exists public.cop_sil(jsonb);
drop function if exists public.cop_yaz(jsonb);
drop function if exists public.m14_cop_geri_izle();
drop function if exists public.m14__eslesir(jsonb);
drop function if exists public.m14_silme_kapisi();
drop function if exists public.m14_cop_tanim_yayinla();
drop function if exists public.m14_cop_yayinla();
drop function if exists public.m14__tetik_yayinla(text);
drop function if exists public.m14__yayinla(text);
drop function if exists public.m14__kanit(text, text);
drop function if exists public.m14__ben(text);
drop function if exists public.m14__tanimda(jsonb, text);
drop function if exists public.m14__kaynak(jsonb);
drop function if exists public.m14__tur(text);
drop function if exists public.m14__yetkili(jsonb, text);
drop function if exists public.m14__gorev_veren(text);
drop function if exists public.m14__tanim_yetki(text, jsonb, text);
drop table if exists public.cop_niyet;
drop table if exists public.m14_cop_geri;
drop index if exists public.cop_m14_kaynak;
-- Hak değişikliği YOK (yukarıdaki HAKLAR notu): cop istemci rollerine salt okur kalır.
