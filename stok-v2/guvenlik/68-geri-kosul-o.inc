  -- GERİ DÖNÜŞ KOŞULU: toplu onarımın dokunduğu varyantlar kilitlenir (denetim ile işlem arasına yeni hareket GİREMEZ: hareket eklemek
  -- varyant satırına anahtar kilidi ister, bu kilit işlem bitene kadar onu bekletir); birinde stok hareketi varsa geri dönüş BAŞLAMAZ.
  declare kosul_sorun text;
  begin
    perform 1 from public.stk_varyant v where v.id in ('vry-414c381d2808416ba7aec74c6d77680a', 'vry-f1afa0598d2f464baa37f9aca719726b', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', 'vry-93fb8745f97b40de80f665067dc95252', 'vry-749aa48caf9547068e0342bb157bfa06', 'vry-1666208574f949ecb5698881b6a31aed', 'vry-b1fde0f1627748dab6ead09b66146a8f', 'vry-52e47db113c54cb39f60090faf9e55a6') order by v.id for update;
    select string_agg(p.aciklama || ' [' || p.kayit || ']: ' || q.n || ' hareket, net ' || q.net, ' | ') into kosul_sorun
      from (values ('vry-414c381d2808416ba7aec74c6d77680a', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı'), ('vry-f1afa0598d2f464baa37f9aca719726b', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı'), ('vry-ddd8cbcbbac3438d85252ef99d0282ab', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı'), ('vry-93fb8745f97b40de80f665067dc95252', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı'), ('vry-749aa48caf9547068e0342bb157bfa06', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı'), ('vry-1666208574f949ecb5698881b6a31aed', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı'), ('vry-b1fde0f1627748dab6ead09b66146a8f', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı'), ('vry-52e47db113c54cb39f60090faf9e55a6', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı')) p(kayit, aciklama)
      join lateral (select count(*) as n, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) as net from public.stk_hareket h where h.varyant_id = p.kayit) q on true where q.n > 0;
    if kosul_sorun is not null then
      raise exception 'Geri dönüş BAŞLATILMADI — onarılan varyantlarda stok hareketi var; Paket Ö ve Paket V yerinde kalmalı. HİÇBİR ŞEY değişmedi: %', kosul_sorun;
    end if;
    if exists (select 1 from (values ('vry-f1afa0598d2f464baa37f9aca719726b', 'olcu-mwngldrp-j8oh'), ('vry-ddd8cbcbbac3438d85252ef99d0282ab', 'olcu-mwngldrp-wkwq'), ('vry-93fb8745f97b40de80f665067dc95252', 'olcu-mwngldrp-58si'), ('vry-749aa48caf9547068e0342bb157bfa06', 'olcu-mwngldrp-gt2k'), ('vry-1666208574f949ecb5698881b6a31aed', 'olcu-mwngldrp-nwtx'), ('vry-b1fde0f1627748dab6ead09b66146a8f', 'olcu-mwngldrp-192w'), ('vry-52e47db113c54cb39f60090faf9e55a6', 'olcu-mwngldrp-xm78')) p(kayit, sonra) join public.stk_varyant v on v.id = p.kayit and v.olcu_id = p.sonra) then
      raise exception 'Paket Ö geri alınamaz — toplu onarım hâlâ uygulanmış durumda (önce 68-toplu-onarim-geri-al.sql). Sıra: Paket V → toplu onarım → Paket Ö. HİÇBİR ŞEY değişmedi.';
    end if;
  end;
