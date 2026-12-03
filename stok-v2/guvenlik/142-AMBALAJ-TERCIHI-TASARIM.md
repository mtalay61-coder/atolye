# 142 — Ambalaj tercihi hammadde başına: tasarım (uygulanmadı)

Tarih: 3 Aralık 2026. Durum: **TASARIM.** Kod, SQL paketi, reçete, canlı veri, `main` ve yayın değişmedi.

Kaynak: 141 (10001 / 26160 D, KR083 (4)).

Kullanıcı isteği:

> Siparişten üretim ve teslime kadar her değişken ambalajın tercihi kendi hammadde kimliğiyle taşınsın. Her seçicide yalnız ilgili reçete satırlarının izin verdiği etkin renkler olsun. "Kutusuz" yalnız Kutu için geçerli olsun. Pelur/Koli kullanılmayacaksa bunun ayrı ve açık bir kuralı gerekir. Eski tek renkli kayıtları otomatik başka renge çevirme. Uyumsuz tercih varsa malzeme bazında açıklayıp kullanıcıya düzelttir. Verilmiş işlerin hammadde kayıtlarıyla tutarlılığı da ele alınsın. Sunucu eki gerekiyorsa R18'den ayrı kapsamlansın.

## 1. Bugünkü durum (kısa)

Bugün her kayıtta tek bir ambalaj tercihi var:

| Kayıt | Alan |
|---|---|
| Sipariş | `siparisler.ambalaj` |
| Sipariş kalemi | `siparis_kalemleri.ambalaj` |
| Üretim emri | `uretim.ambalaj` |

Biçimler:

- `{renk}`
- `{kutusuz: true}`
- eski `{renk, urunId}`

Bu tek tercih aşağıdaki yerlerin hepsine aynı biçimde uygulanıyor.

| Yer | Dosya | Bugün |
|---|---|---|
| Sipariş kalemi seçicisi | `325` (`kAmbalajRenkleri`) | Değişken satırların renklerinin **birleşimi**. Tek seçim. |
| Planlama | `078` | Kalemin, yoksa siparişin tercihini emre kopyalar. Grup anahtarı `urunId\|renk\|ambalaj.renk`. |
| İş verme | `080` | Tercih yoksa değişken satırı "verilen"e yazmaz (1.744.108). Varsa `ambalajRengiUygula` rengiyle yazar. |
| Kart kutu seçicisi | `310` | Adımdaki değişken ambalajları **tek listede** sorar. "Kutusuz" hepsini kaldırır. |
| Teslim | `079`, atölye `280`, barkod `285` | `ambalajRengiUygula`: tercih rengi **her** değişken satıra uygulanır. Satırın izinli listesine bakılmaz. |
| MRP / ihtiyaç | `230` | Aynı uygulama. |
| Reçete gruplama | `145` | Aynı uygulama. |
| Hurda / telafi emri | `084` | Kaynağın `ambalaj`ını kopyalar. |
| Sipariş özeti / kartı | `330`, `340` | `siparis.ambalaj.renk` rozeti. |
| Sunucu (R17, `78-r-uygula.sql`) | — | Üç yerde yalnız `u_amb ->> 'renk' / 'urunId' / 'kutusuz'` okunur: (a) KR083 ambalaj dalı (1)–(4); (b) beklenen hesabı, KR099 ve `etkin` renk anahtarı; (c) KR098 kart kapsamında "kutusuz" muafiyeti. |

**Sonuç:** Yeni biçim (§2) sunucuda (a), (b) ve (c) değişmeden yazılırsa her ambalaj satırı KR083 (2) ya da KR099 ile reddedilir. **Sunucu eki şart.** Sıra önce sunucu, sonra istemci (§8).

## 2. Veri modeli — hammadde başına tercih (v2)

Yer aynı kalır: `siparis_kalemleri.ambalaj` ve `uretim.ambalaj` (jsonb). Yeni biçim:

```json
{
  "surum": 2,
  "secimler": {
    "<hammaddeUrunId>": { "renk": "New Dıamond", "renkId": "renk-mwlv8jqz-3gzr" },
    "<kutuHammaddeId>": { "kutusuz": true },
    "<koliHammaddeId>": { "kullanilmayacak": true }
  }
}
```

Kurallar:

- **Anahtar her zaman hammadde kimliği.** Ad ile eşleştirme yok.
- **Renk kimliği (`renkId`) birincil, ad gösterim içindir.** Reçetenin `ambalajSecenekleri` listesi bugün AD taşıdığı için karşılaştırma sunucuyla aynı yapılır: `stk_nrm(ad)`, kimlik varsa kimlik. Listenin kimliğe çevrilmesi bu işin kapsamı DIŞINDA.
- **Bir hammaddenin değeri tam olarak şu üçünden biridir:** `{renk, renkId}`, `{kutusuz: true}` ya da `{kullanilmayacak: true}`. Hammadde haritada yoksa **seçilmemiş** sayılır.
- **Yeni yazımlar yalnız kalem ve emir düzeyinde.** `siparisler.ambalaj` artık yazılmaz, yalnız eski kayıt olarak okunur. Siparişteki "tüm kalemlere uygula" bir ekran kısayoludur: her kaleme **o kalemin kendi** seçeneklerine göre yazar. Kalemde geçersiz kalan hammaddeyi boş bırakır ve söyler.
- **Planlama emre kalemin `secimler` haritasını kopyalar.** Grup anahtarı `urunId|renk|<secimler'in sıralı, kanonik yazımı>` olur. Farklı ambalaj seçimli kalemler aynı emirde birleşmez; bugünkü kural korunur.
- **Hurda / telafi emri (`084`)** kaynağın haritasını olduğu gibi kopyalar.

## 3. Seçenekler — her seçicide yalnız izinli, etkin renkler

Tek bir saf fonksiyon (`055`) bütün seçicileri besler: sipariş kalemi, emir / kart, atölye, barkod ve teslim öncesi denetim. Adı örneğin `ambalajSecenekleri(urun, baglam, stok)` olabilir.

**Bağlam:** ürün; mamul rengi (kimlikle — `receteSatiriMamulRenginde` / sunucuda `rct_mamul_renk_uygun`); bedenler; adım (yalnız kart / teslimde).

**Hammadde H için ilgili satırlar** şu koşulların hepsini taşır:

- `hammaddeUrunId = H`;
- değişken (`ambalajDegiskenSatirMi`);
- `kullanilmaz` (bu renkte kullanılmaz) değil;
- mamul rengi uyar;
- mamul bedeni bağlamdaki bedenlerden biri ya da "Tüm Bedenler";
- (adım verildiyse) proses bu adım.

**Bir satırın izinli renkleri:**

- satırda dolu `ambalajSecenekleri` varsa o liste;
- yoksa H kartının renkleri;
- **ve** her renk için etkin `stk_renk` ve H'nin o renkte etkin `stk_varyant`'ı olmalı (sunucu (3) ile aynı);
- **ek olarak istemcide:** o satırın ölçüsünde (`olcuId` / `beden`) etkin bir varyant da bulunmalı. Bugün sunucu (3) ölçüye bakmıyor; ölçüsüz renk sonradan varyant çözümünde KR083 verir. İstemci bunu seçim anında söylesin.

**H'nin seçenekleri:** ilgili satırların izinli renklerinin **kesişimi**. Tek seçim, H'nin bütün satırları için geçerli olmalı; örneğin Kutu'nun beden beden ayrı satırları var.

**Kesişim boşsa** seçim yapılamaz. Seçici bunun yerine malzeme bazında bir veri uyarısı gösterir: "Kutu: satır 36 [New Dıamond], satır 40 [Tanca] — ortak izinli renk yok; reçeteyi ya da kartı düzeltin". Düzeltmeyi kullanıcı yapar; otomatik bir şey değişmez.

**Ek seçenekler, yalnız kurallarına uyan hammaddede:**

- "Kutusuz" (§4).
- "Bu siparişte kullanılmayacak" (§5).

**Ekran:** her hammadde ayrı satır, örneğin `Kutu [New Dıamond ▾]`, `Pelur Kağıdı [New Dıamond ▾]`, `Koli [Tanca ▾]`. Birleşim listesi kaldırılır.

## 4. "Kutusuz" — yalnız Kutu

**Kutu tanımı açık bir işaret olmalı; ada bakılmaz.** Öneri: hammadde kartında (`urunler.ek`) `ambalajKutu: true`. Yalnız malzeme tipi "Ambalaj" olan kartta görünen bir onay kutusu olur: "Bu ambalaj kutudur — siparişte 'Kutusuz' seçilebilir". **Karar K1.** Seçenek: reçete satırında işaret.

**"Kutusuz" seçeneği** yalnız `ambalajKutu` işaretli hammaddenin seçicisinde çıkar. Değer `{kutusuz: true}` olarak **yalnız o hammaddeye** yazılır. Pelur ve Koli etkilenmez.

**İşaret konmadan önce** hiçbir hammaddede "Kutusuz" çıkmaz. Eski `{kutusuz: true}` kayıtlar §6'ya göre "seçim gerekli" olur. Bu yüzden kurulumdan önce kullanıcı Kutu kartlarını işaretler (§8 adım 1). Hangi kartların aday olduğunu salt okur tarama listeler; işareti kullanıcı koyar.

## 5. Pelur / Koli kullanılmayacaksa — ayrı ve açık kural

"Kutusuz" bunları kaldırmaz. Kullanılmayacaklarsa:

**Reçete izni.** Reçete sahibi, satırda `ambalajCikarilabilir: true` ("Siparişte çıkarılabilir") işaretini açıkça koyar.

- İşaret yoksa o malzeme hiçbir siparişte çıkarılamaz: ya izinli bir renk seçilir ya da sipariş beklemede kalır.
- Bugünkü "bu renkte kullanılmaz" (`kullanilmaz`, mamul rengine göre, reçete düzeyi) ayrı bir kural olarak kalır. İkisi karıştırılmaz.

**Sipariş / emir seçimi.** İzinli hammaddede seçicide "Bu siparişte kullanılmayacak" seçeneği çıkar. `{kullanilmayacak: true}` olarak yazılır.

- Ekranda, sipariş özetinde ve kartta görünür bir rozetle gösterilir: "Koli: kullanılmayacak".
- Tüketim ve ihtiyaç (MRP) hesabına girmez.

**Sunucu:** `kullanilmayacak` yalnız satırda `ambalajCikarilabilir` varsa kabul edilir. Yoksa yeni bir kodla ret: KR101 (§7).

**Karar K2:** Pelur / Koli çıkarılabilsin mi; işareti kim koyar? Öneri: reçete düzenleme yetkisi olan.

## 6. Eski tek renkli kayıtlar — otomatik çevirme yok

Eski kayıt **olduğu gibi okunur.** Yalnız kullanıcı malzeme panelinde "Kaydet" dediğinde v2'ye yazılır; arka planda dönüştürme yok.

Okunuş, değişken ambalaj hammaddesi H başına:

| Eski kayıt | H için okunuş | Durum |
|---|---|---|
| yok | seçilmemiş | Bugünkü gibi: kendi adımında seçim gerekli (KR099 eşi). |
| `{renk: R}`, R H'nin seçeneklerinde (§3) **var** | R | **uyumlu (eski kayıt)** — renk değişmez. Panelde "eski tek renk kaydından" notuyla görünür. Karar K3. |
| `{renk: R}`, R H'nin seçeneklerinde **yok** | — | **UYUMSUZ.** "Pelur Kağıdı: kayıtlı tek renk Tanca bu malzeme için izinli değil (izinli: New Dıamond). Rengini seçin." |
| `{renk: R, urunId: U}`, H = U | R (uyumluysa; değilse UYUMSUZ) | Bugünkü gibi. |
| `{renk: R, urunId: U}`, H ≠ U | seçilmemiş | **Davranış değişir:** bugün reçete rengi kullanılıyor, ki bu bir tahmin. Etkisi taramayla ölçülür; karar K4. |
| `{kutusuz: true}`, H kutu işaretli | kutusuz | Değişmez. |
| `{kutusuz: true}`, H kutu değil | seçilmemiş | **Davranış değişir:** bugün tüketilmiyor. "Kutusuz yalnız Kutu için; Pelur Kağıdı için renk ya da (izin varsa) 'kullanılmayacak' seçin." Karar K4. |
| `siparisler.ambalaj` (sipariş düzeyi) | kalemde tercih yoksa yukarıdaki gibi okunur | Yeni yazım yok. |

**Uyumsuz ya da seçilmemiş malzeme varsa:**

- **Kalem / emir ekranında** bir "Ambalaj seçimi" paneli malzeme malzeme açıklar: hangi renk kayıtlı, neden geçersiz, izinli renkler hangileri. Kullanıcı düzeltip kaydeder.
- **Teslim, o malzemenin tüketildiği adımda** istemcide durur ve aynı açıklamayı verir. Sunucu da aynı kuralla reddeder (KR083 / KR099 / yeni kodlar). Sunucuya giden ilk istek teknik bir ret almaz; kullanıcı ne yapacağını görür.
- **İş verme** uyumsuz ya da seçilmemiş malzemeyi "verilen"e yazmaz; 1.744.108'deki kutu kuralının genellenmiş hâli. Uyarıyla söyler.
- **MRP / ihtiyaç** o malzemeyi "renk belirsiz" olarak ayrı gösterir. Tahminle renk atanmaz.

**10001 için beklenen ekran:** "Kutu: Tanca izinli değil (izinli: New Dıamond) · Pelur Kağıdı: Tanca izinli değil (izinli: New Dıamond) · Koli: Tanca (eski kayıt, uyumlu)". Kullanıcı Kutu ve Pelur'u seçer; Koli'yi isterse değiştirir.

## 7. Verilmiş işlerin hammadde kayıtlarıyla tutarlılık

Atamanın `ek.verilenHammaddeler` alanı `hammaddeId|renk|boy` anahtarıyla, **personele fiilen verilen** miktarı tutar. Değişken ambalajda bu anahtarın rengi, iş verildiği andaki tercihten gelir. Tercih sonradan değişirse anahtar uyuşmaz.

**Bugün ne oluyor:**

- 1.744.112'nin "uygun satır yok" kuralıyla istemci genel bir iletiyle durur: "… reçete satırına bağlanamıyor".
- Sunucuda karşılığı yoksa davranış satır seçimine bağlı. **Renk değişimi için bu henüz ölçülmedi.** Tasarımın sınaması T-V1 bunu önce ölçecek.

**Tasarım kuralları:**

1. **Tercih değişikliğinden önce denetim.** Kullanıcı H'nin tercihini değiştirmek istediğinde istemci şunu arar: bu emrin açık atamalarında (verildi, teslim edilmemiş) `H|eskiRenk|*` anahtarı var mı?
   - Varsa değişiklik kaydedilmeden önce listelenir: barkod, adım, personel, anahtar, miktar.
   - Kullanıcı her biri için açıkça birini seçer:
     - **(a) "Verilen malzeme değiştirildi"**: anahtar yeni renge yazılır. Atamanın `ek.verilenDuzeltmeleri` alanına eski / yeni anahtar, miktar, kişi ve zaman eklenir. Sessiz düzeltme yok.
     - **(b) "İşi geri al"**: mevcut geri alma yolu.
     - **(c) Vazgeç**: tercih değişmez.
2. **Teslimde.** Verilen anahtarının rengi H'nin güncel tercihinden farklıysa:
   - istemci malzeme bazında durur: "10001-3: Kutu Tanca verilmiş, emrin Kutu seçimi New Dıamond — verileni düzeltin ya da işi geri alın";
   - sunucu yeni KR102 ile reddeder. Anahtar yok sayılmaz, tahminle başka satıra da bağlanmaz.
3. **Tamamlanmış teslimler (yazılmış fişler) değişmez.** Tercih değişikliği yalnız sonraki teslimleri etkiler. Emrin bu hammaddesi daha önce başka renkten düşülmüşse kullanıcıya ayrıca sorulur: "Koli bu emirde 3 adet Tanca düşüldü; kalan teslimler New Dıamond olacak — onaylıyor musunuz?". Onay `uretim.ambalaj` içinde H'nin değişiklik geçmişine yazılır. **Karar K5:** izin ver (öneri) ya da kısmi tüketimden sonra değişikliği kapat.
4. **İş verme anında** "verilen"e yalnız seçimi geçerli (uyumlu) malzemeler yazılır. Kutusuz ya da kullanılmayacak hammadde hiç yazılmaz.

## 8. Sunucu eki — "Paket A (ambalaj tercihi)", R18'den ayrı

**Kapsam:** yalnız ambalaj tercihinin okunması ve denetimi. Bedenlere dağıtım (R18) bu pakete girmez; bu paket de R18'e girmez.

**Sürüm numarası:** `rct_surum` tek sayı. Hangi paket önce kurulursa sıradaki numarayı alır.

**Dikkat — ikisi aynı fonksiyonu düzenler.** İki paket de `78-r-uygula.sql` içindeki teslim hesabını değiştirir: R18 beden dağıtımını, bu paket tercih okumasını. Bu yüzden:

- **paralel kurulmaz**;
- ikincisi birincinin üzerine yeniden kurulur;
- iki paketin sınamaları birlikte koşulur.

| # | Değişiklik | Kod |
|---|---|---|
| S1 | Tek okuyucu fonksiyon `rct_ambalaj_secim(u_amb, hammadde, satir)`. Döner: durum (`renk` / `kutusuz` / `kullanilmayacak` / `secilmemis` / `uyumsuz`), renk adı, renk kimliği. §6 tablosunu **istemciyle birebir** uygular; v2 ve eski biçimlerin hepsini okur. (a), (b) ve (c) bu fonksiyonu kullanır. | — |
| S2 | KR083 ambalaj dalı (2): `u_amb ->> 'renk'` yerine S1'in H için verdiği renk. (1), (3) ve (4) aynı kalır; iletiye malzeme adı ve izinli renkler eklenir. | KR083 |
| S3 | Beklenen hesabı: H seçilmemiş ya da uyumsuzsa ve bu adımda adedi varsa ret. İleti "kutu seçilmemiş" değil, malzeme adı ve neden olur. `etkin` renk S1'den gelir. | KR099 (ileti genişler) |
| S4 | `kutusuz` yalnız `urunler.ek ->> 'ambalajKutu' = 'true'` olan H için kabul edilir. Değilse ret. | KR100 (yeni) |
| S5 | `kullanilmayacak` yalnız satırda `ambalajCikarilabilir` varsa kabul edilir. Değilse ret. Kabul edilirse satır KR098 kart kapsamına "kapsar, tüketim beklenmez" olarak girer, `kullanilmaz` ile aynı yol. | KR101 (yeni) |
| S6 | KR098 kapsamındaki emir düzeyi "kutusuz" muafiyeti hammadde başına olur: yalnız kutusuz seçilmiş kutu ve kullanılmayacak seçilmiş H. | KR098 (davranış daralır) |
| S7 | Verilen anahtarı değişken ambalaj H için H'nin güncel seçim rengiyle uyuşmuyorsa ret (§7.2). | KR102 (yeni) |
| S8 | (İsteğe bağlı) `uretim.ambalaj` ve `siparis_kalemleri.ambalaj` yazımında **yalnız biçim** denetimi: `surum` 2, `secimler` nesne, değerler üç biçimden biri. Renk geçerliliği teslimde denetlenir, çünkü reçete sonradan değişebilir. | — |

- **KR100–KR102 depoda kullanılmıyor;** son kullanılan KR099.
- **Sunucunun yeni biçime göreli davranışı:** eski kayıtlarla, uyumlu malzemelerde bugünkü sonuç aynı kalır. Değişen yalnız §6'da "davranış değişir" diye işaretli iki satır. Bunlar istemci ve sunucu aynı anda değişmeli; S1 tek kaynak, istemci de aynı tabloyu uygular.

## 9. Kurulum sırası ve geri dönüş

**0. Salt okur etki taraması** (yeni SQL, ayrı iş). Açık emir ve kalemler için:

- biçim (yok, `{renk}`, `{renk, urunId}`, `{kutusuz}`, v2);
- değişken hammadde başına uyumlu / uyumsuz / seçilmemiş;
- açık atamalardaki verilen anahtarlarının tercihle uyumu;
- Kutu işareti adayı ambalaj kartları (değişken satırda kullanılanlar; işaret yok).

Bu tarama K3 ve K4 kararlarını sayıyla destekler.

**1. Kullanıcı Kutu kartlarını işaretler** (veri, kullanıcı kararı). Gerekiyorsa reçetelerde `ambalajCikarilabilir` işaretini koyar.

**2. Sunucu Paket A** (S1–S7; S8 isteğe bağlı). Eski biçimi okumaya devam eder; o anda canlıdaki istemciyle uyumludur. Uyumlu eski kayıtlarda sonuç aynı; yalnız §6'daki iki "davranış değişir" satırı farklılaşır. Bu fark kurulumdan önce 0. adımın taramasıyla sayılır.

**3. İstemci** (1.744.116+): v2 yazar, seçiciler §3, paneller §6, tutarlılık §7.

**Geri dönüş:**

- **İstemci:** v2 kayıtları oluştuktan sonra eski istemci `ambalaj.renk` bulamaz ve tercih yok sayar. Teslimde KR099 ile **güvenli durur**; yanlış tüketim yazmaz. Ama iş akar. Bu yüzden geri dönüş istemcisinin v2'yi **okuyabilmesi** gerekir (eski kod + S1'in istemci eşi). Bu kural pakette sınanır.
- **Sunucu:** Paket A geri alınırsa v2 kayıtlar R17'de KR083 (2) / KR099 ile durur. Aynı biçimde güvenli, ama durdurucu. Paket A, v2 kayıt varken geri alınmamalı.

## 10. Sınamalar (önce / sonra, uygulama aşamasında)

Yerel PG + Paket A + yeni istemci; aynı senaryolar R17 + 1.744.114 ile de "önce" olarak koşulur.

| Kod | Senaryo | Beklenen (sonra) |
|---|---|---|
| T-C1 | 141 CANLI kurgusu: Kutu / Pelur [New Dıamond], Koli listesiz; eski `{renk: Tanca}` | Panel: Kutu ve Pelur UYUMSUZ, Koli uyumlu. Teslim istemcide malzeme bazında durur. Seçim sonrası tek fiş: Kutu ND, Pelur ND, Koli Tanca. |
| T-S1 | Sipariş kalemi seçicisi | Her hammaddede yalnız kendi izinli + etkin + ölçüsü olan renkler. Birleşim yok. |
| T-S2 | Beden beden satırları farklı izinli Kutu | Kesişim. Boşsa veri uyarısı, seçim yapılamaz. |
| T-K1 | "Kutusuz" | Yalnız işaretli Kutu'da. Pelur / Koli tüketilir. Sunucu kutu olmayan için KR100. |
| T-K2 | "Kullanılmayacak" | Yalnız `ambalajCikarilabilir` satırda. Değilse istemcide seçenek yok; elle yük gönderilirse KR101. |
| T-E1…E4 | Eski biçimler `{renk}`, `{renk, urunId}`, `{kutusuz}`, sipariş düzeyi | §6 tablosu. Hiçbir kayıt kendiliğinden değişmez (önce / sonra döküm karşılaştırması). |
| T-V1 | Verilen Kutu Tanca, sonra tercih ND | Önce: bugünkü davranış ölçülür. Sonra: değişiklikte liste ve (a)/(b)/(c). Teslimde açık ret, sunucu KR102. |
| T-V2 | Kısmi teslim Tanca, sonra tercih ND | Eski fiş değişmez. Onay sorulur. Sonraki teslim ND. |
| T-P1 | Planlama: aynı ürün / renk, farklı `secimler` | Ayrı emir. Aynı `secimler` → tek emir. |
| T-M1 | MRP | Seçilen renkler. Uyumsuz / seçilmemiş "renk belirsiz". |
| T-B1 | Atölye ve barkod teslimi | 079 ile aynı kapı ve iletiler. |
| T-R1 | Ret anında hiçbir şey yazılmaz | Her ret durumunda önce / sonra: fiş, `stk_hareket` özeti, atama, `car_hareket`, `bolumTahakkuklari`. |
| T-G1 | Geri dönüş istemcisi v2 kayıtla | Güvenli durur ya da v2'yi doğru okur (§9). |

## 11. Kullanıcı kararları

| # | Karar | Öneri |
|---|---|---|
| K1 | Kutu nasıl tanımlanır? | Hammadde kartında `ambalajKutu` işareti. Ada bakılmaz. |
| K2 | Pelur / Koli çıkarılabilsin mi; izni kim verir? | Reçete satırında `ambalajCikarilabilir`; reçete yetkilisi. Varsayılan kapalı. |
| K3 | Eski `{renk}` kaydı, rengin izinli olduğu malzemelerde ne olur? | Olduğu gibi kullanılır; panelde "eski kayıt" notuyla görünür. Seçenek: hepsi yeniden onay istesin. |
| K4 | `{renk, urunId}` ve `{kutusuz}` eski kayıtlarda öbür değişken malzemeler | "Seçim gerekli". Bugünkü tahmin ya da tüketmeme kalkar. Önce taramayla sayılır. |
| K5 | Kısmi tüketimden sonra tercih değişikliği | Onayla izin ver ve geçmişe yaz. |
| K6 | Verilen uyuşmazlığında seçenekler | (a) düzelt + kayıt, (b) geri al, (c) vazgeç. |
| K7 | Sipariş düzeyi tercih | Yalnız okunur. Yeni yazım kalemde; "tüm kalemlere uygula" kısayolu. |

## 12. Bu belgenin dışında kalanlar

- R18 (bedenlere dağıtım).
- `ambalajSecenekleri`'nin ad yerine kimlik taşıması.
- Numune (AÇIK-9).
- 10001 emrinin kendisinin açılması. 141 §5 A1 / A2, kullanıcı kararı.
