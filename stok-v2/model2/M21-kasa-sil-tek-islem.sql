-- M21 KASA / BANKA HESABI SİLME TEK SUNUCU İŞLEMİ (21 Aralık 2026) — YALNIZ YEREL; pilota ayrı onayla.
--
-- Kullanıcı: "Kasa pasife alma ve çöp yayınlamayı tek sunucu işleminde tamamlayan dar düzeltmeyi hazırla. Tekrar ve iki eşzamanlı çağrı
-- tek çöp kaydı üretmeli; hata olursa kasa aktif kalmalı. Yalnız istemcide bekleme eklemekle yetinme."
--
-- OLAY (249 §16.27, pilot 21 Aralık): 976 istemcisi hesap silmeyi İKİ ayrı yazmayla yapıyor — `cop_yaz` (çöp kuyruğu, niyet) ve
--   `kas_yaz {hesapSil}` (muhasebe kuyruğu, pasife alma). M14 çöp kaydını ancak niyet pasife almadan ÖNCE işlenmişse aynı işlemde yayınlar.
--   Sıra tutmazsa (önce pasife alma → CP003, niyet hiç yazılmaz: KASA USD) ya da iki işlem eşzamanlıysa (tetik açık işlemdeki niyeti
--   göremez: Kasa TL — yerelde iki bağlantıyla birebir üretildi) hesap kapanır, çöp kaydı HİÇ oluşmaz. İstemcide bekleme eklemek
--   sırayı yalnız o istemci için düzeltir; eski istemci, ikinci sekme ya da kuyruk yeniden denemesi aynı açığı yeniden açar.
--
-- NE YAPAR
--   1) `kasa_hesap_sil(p)` p = {id, cop_id}: TEK İŞLEMDE — yetki (Muhasebe silme) → hesap danışma kilidi (kas_yaz ile AYNI anahtar:
--      'kas_hesap:<id>') + satır kilidi → denetim (hesap var, açık, iptal edilmemiş hareketi yok) → çöp niyeti (sunucu kaydından kurulur,
--      istemci içeriği alınmaz — M18 muhasebeHesapSil ile aynı biçim) → `kas_yaz {hesapSil}` (M14 tetiği niyeti AYNI işlemde yayınlar)
--      → çöp kaydının yayınlandığı doğrulanır. Herhangi bir adım hata verirse işlem bütün geri döner: hesap AÇIK kalır, niyet / çöp yok.
--      TEKRAR / İKİNCİ CİHAZ: hesap kapalı ve bu hesabın yayınlanmış çöp kaydı varsa hiçbir şey yapılmaz, `zaten` + o çöp kimliği döner
--      (cop_id farklı olsa da — ikinci çöp kaydı açılmaz). İki eşzamanlı çağrı danışma kilidinde sıraya girer; ikincisi birincinin
--      sonucunu görür (`zaten`).
--      KAPALI AMA ÇÖPSÜZ HESAP (pilotun iki kasası): KH005 ile reddedilir, hiçbir şey değişmez — onarım ayrı, onaylı bir adımdır.
--   2) `m21_kasa_kapat_kapisi` (kas_hesap BEFORE UPDATE OF aktif, açık → kapalı): oturumlu (JWT'li) her pasife alma, AYNI oturumun bu hesap
--      için TAM BİR bekleyen çöp niyeti varsa geçer (M14 yayın tetiği tam olarak bunları yayınlar). Yoksa KH010, hesap açık kalır.
--      Böylece:
--        * yeni yol (kasa_hesap_sil) ve onaylı yol (M18 onay_karar_uygula: önce m18__cop, sonra kas_yaz) geçer;
--        * eski 976 istemcisinin sırası tutmayan `kas_yaz {hesapSil}`'i ve eşzamanlı yarışı (niyet henüz işlenmemiş) REDDEDİLİR —
--          hesap açık kalır, 976 bunu kalıcı ret olarak incelemeye alır (mevcut 030/040 yolu); çöpsüz kapanma artık oluşmaz;
--        * iki bekleyen niyet varsa (iki ayrı eski deneme) kapanma reddedilir — iki çöp kaydı yayınlanmaz.
--      JWT'siz yönetim bağlantısı (bakım / göç) M14 kapısıyla aynı biçimde serbest.
--
-- KAPSAM DIŞI (seçim): giriş / oturum sorunu (çözülmüş SAYILMAZ, ayrı hedefli test); pilotun iki kasasının onarımı (ayrı dosya, ayrı onay);
--   kas_hesap'ın yeniden açılması (hesaplar ekleme yolu) değişmez.
-- HATA KODLARI: KH001 oturum, KH002 yük, KH003 yetki, KH004 hesap yok, KH005 kapalı ama çöp kaydı yok, KH006 hareket var,
--   KH007 birden çok bekleyen niyet, KH008 çöp niyeti yazılamadı, KH009 çöp kaydı aynı işlemde yayınlanmadı, KH010 kapı.
-- ÖNKOŞUL: M14 (cop_yaz, cop_niyet, m14 tetikleri), kasa-v2 + M7b1 (kas_yaz), M18 (aynı biçim; yoksa da çalışır).
-- İŞLEM DENETİMİ YOK (DENE provası dış işlemin içinde koşar). Tek başına: psql -1 -v ON_ERROR_STOP=1 -f M21-kasa-sil-tek-islem.sql

do $d$ begin
  if to_regprocedure('public.cop_yaz(jsonb)') is null or to_regclass('public.cop_niyet') is null
     or to_regprocedure('public.kas_yaz(jsonb)') is null or to_regprocedure('public.iz_kisi()') is null
     or to_regprocedure('public.yetki_var_mi(text[],text)') is null then
    raise exception 'M21 önkoşulu yok: M14 (cop_yaz / cop_niyet), kas_yaz, iz_kisi, yetki_var_mi gerekli. Hiçbir şey değişmedi.';
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.kas_hesap'::regclass and tgname = 'm14_cop_yayinla' and not tgisinternal) then
    raise exception 'M21 önkoşulu yok: kas_hesap üzerinde m14_cop_yayinla tetiği (M14). Hiçbir şey değişmedi.';
  end if;
end $d$;

create or replace function public.m21__hata(p_kod text, p_ileti text) returns void
language plpgsql volatile set search_path = public as $f$
begin
  raise exception '%: % Hiçbir şey değişmedi (hesabın açık / kapalı durumu aynı).', p_kod, p_ileti using errcode = p_kod;
end $f$;

-- KAPI: açık → kapalı geçişte aynı oturumun TAM BİR bekleyen niyeti şart (M14 yayın tetiği aynı koşulla yayınlar: sahip = auth.uid()).
create or replace function public.m21_kasa_kapat_kapisi() returns trigger
language plpgsql security definer set search_path = public as $f$
declare n int;
begin
  if auth.jwt() is null then return new; end if;
  select count(*) into n from public.cop_niyet
   where kaynak_tablo = 'kas_hesap' and kaynak_id = old.id and sahip = auth.uid() and yayin is null;
  if n = 1 then return new; end if;
  raise exception 'KH010: Kasa / banka hesabı (%) yalnız çöp kaydıyla aynı işlemde kapatılır (bekleyen çöp niyeti: %). Hesap açık kaldı; hiçbir şey değişmedi. Silme yeni sürümün tek sunucu işlemiyle (kasa_hesap_sil) yapılmalı.',
    old.id, n using errcode = 'KH010';
end $f$;
revoke all on function public.m21_kasa_kapat_kapisi() from public, anon, authenticated;
drop trigger if exists m21_kasa_kapat_kapisi on public.kas_hesap;
create trigger m21_kasa_kapat_kapisi before update of aktif on public.kas_hesap for each row
  when (old.aktif and not new.aktif) execute function public.m21_kasa_kapat_kapisi();

create or replace function public.kasa_hesap_sil(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v_id text := nullif(btrim(coalesce(p ->> 'id', '')), '');
  v_cop text := nullif(btrim(coalesce(p ->> 'cop_id', '')), '');
  a public.kas_hesap; n public.cop_niyet; z jsonb; r jsonb; v_har int; v_bek int; v_nid text;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or auth.uid() is null then
    perform public.m21__hata('KH001', 'oturum ERP kullanıcısı değil.');
  end if;
  if jsonb_typeof(p) is distinct from 'object' or v_id is null or v_cop is null or v_cop !~ '^[A-Za-z0-9_.:-]{1,100}$' then
    perform public.m21__hata('KH002', 'hesap kimliği ya da çöp kimliği eksik / bozuk.');
  end if;
  if not public.yetki_var_mi(array['muhasebe'], 'silme') then
    perform public.m21__hata('KH003', 'kasa / banka hesabı silme yetkiniz yok (Muhasebe silme) — yönetici onayı isteyin.');
  end if;
  -- Kilit sırası kas_yaz (kas_hesap_kilitle) ile AYNI: önce danışma kilidi, sonra satır. Eşzamanlı ikinci çağrı burada bekler; kilit
  -- alındıktan sonraki her sorgu yeni anlık görüntüyle (READ COMMITTED) birincinin işlenmiş sonucunu görür.
  perform pg_advisory_xact_lock(hashtextextended('kas_hesap:' || v_id, 0));
  select * into a from public.kas_hesap where id = v_id for update;
  if not found then perform public.m21__hata('KH004', format('hesap bulunamadı (%s).', v_id)); end if;

  if not a.aktif then
    -- TEKRAR / YANIT KAYBI / İKİNCİ CİHAZ: bu hesabın yayınlanmış çöp kaydı varsa işlem zaten yapılmış.
    select * into n from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = v_id and yayin is not null
     order by yayin desc, id limit 1;
    if found then
      return jsonb_build_object('durum', 'zaten', 'hesap', v_id, 'cop', n.id)
             || case when n.cop_silindi is not null then '{"copSilindi":true}'::jsonb else '{}'::jsonb end;
    end if;
    perform public.m21__hata('KH005', format('hesap (%s) zaten kapalı ama çöp kaydı yok — bu yoldan onarılmaz; kayıt elle incelenmeli.', v_id));
  end if;

  select count(*) into v_har from public.kas_hareket where hesap_id = v_id and not iptal;
  if v_har > 0 then
    perform public.m21__hata('KH006', format('hesapta %s hareket kayıtlı — hareket gören hesap silinemez.', v_har));
  end if;

  -- Önceki (eski istemci) denemesinden bu oturuma ait bekleyen niyet: yenisi AÇILMAZ, o yayınlanır (tek çöp kaydı).
  select count(*), min(id) into v_bek, v_nid from public.cop_niyet
   where kaynak_tablo = 'kas_hesap' and kaynak_id = v_id and sahip = auth.uid() and yayin is null;
  if v_bek > 1 then
    perform public.m21__hata('KH007', format('bu hesap için %s bekleyen çöp niyeti var — hangisinin yayınlanacağı belirsiz; kayıt elle incelenmeli.', v_bek));
  end if;
  if v_bek = 0 then
    z := public.iz_kisi();
    r := public.cop_yaz(jsonb_build_object('kayitlar', jsonb_build_array(jsonb_build_object(
      'id', v_cop, 'tur', case when a.tur = 'kasa' then 'kasa' else 'banka' end, 'baslik', coalesce(a.veri ->> 'ad', a.id),
      'ozet', 'hareketsiz', 'veri', a.veri || jsonb_build_object('id', a.id, 'hareketler', '[]'::jsonb), 'ustKayit', null,
      'yanEtkiliMi', false, 'geriAlinabilirMi', false, 'kullaniciAd', coalesce(z ->> 'ad', '—'), 'kullaniciId', z ->> 'id'))));
    if coalesce(r -> 0 ->> 'durum', '') <> 'bekliyor' then
      perform public.m21__hata('KH008', format('çöp niyeti yazılamadı (%s).', left(coalesce(r -> 0 ->> 'sebep', r -> 0 ->> 'durum', r::text), 200)));
    end if;
    v_nid := v_cop;
  end if;

  -- Pasife alma: M14 kapısı (Muhasebe silme) + M21 kapısı (tam bir niyet) + M14 yayın tetiği aynı işlemde.
  perform public.kas_yaz(jsonb_build_object('hesapSil', jsonb_build_array(v_id)));
  if not exists (select 1 from public.cop c join public.cop_niyet m on m.id = c.id
                  where c.id = v_nid and m.yayin is not null)
     or (select aktif from public.kas_hesap where id = v_id) then
    perform public.m21__hata('KH009', 'çöp kaydı kaynakla aynı işlemde yayınlanmadı.');
  end if;
  return jsonb_build_object('durum', 'yayinlandi', 'hesap', v_id, 'cop', v_nid, 'yeniNiyet', v_bek = 0);
end $f$;

revoke all on function public.kasa_hesap_sil(jsonb) from public, anon;
grant execute on function public.kasa_hesap_sil(jsonb) to authenticated;
revoke all on function public.m21__hata(text, text) from public, anon, authenticated;
