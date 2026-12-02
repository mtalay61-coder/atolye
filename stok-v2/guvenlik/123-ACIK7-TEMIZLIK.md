# 123 · AÇIK-7 canlı reçete temizliği — HAZIR, UYGULANMADI (2 Aralık)

**Kullanıcı:** "Canlıdaki 91 satıra dokunma. Temizlik için satır kimlikleriyle sınırlandırılmış, eski değerleri kontrol eden uygulama ve geri
alma dosyalarını ayrıca hazırla." Aynı mesajda: "gerçek bir renk kaydının yalnız adı Standart olduğu için bağı silinmemeli."

## Kapsam: 91 satırdan YALNIZ 2'si

| Grup | Satır | Bağ | Bu temizlikte |
|---|---|---|---|
| Gerçek "Standart" kaydı | 89 (27001, 27181 · SÜNGER, TABAN ASTARI, MONTA ÇİVİSİ, FUSPET) | `renk-mwbwi57k-hftl` → Tanımlar'daki adı "Standart" olan GERÇEK kayıt | **DIŞARIDA** — ad ile kayıt tutarlı; kullanıcı kuralına göre bağ silinmez |
| Çelişki (AÇIK-7 kopya) | 2: `recete-mx57c41f-kqkg` (Deneme Ürün · 1047 - BEJ NAPA), `recete-mx57jlzr-bk39` (1069 - Haki Napa) · DENEME HAMMADDE | ad "Standart", kimlik `renk-mw7p2114-l7k6` → **Bej** | **İÇERİDE** — yalnız `renkId` silinir |

Sunucu (Paket R) adı yer tutucu olan alanın kimliğini tüketimde zaten yok sayıyor (tüketim renksiz varyanta): **temizlik tüketimi değiştirmez**,
yalnız kaydı adla tutarlı yapar. Not: iki satır deneme kaydıdır (kullanıcı deneme kayıtlarını şimdilik tutuyor) — temizlik onlara yalnız
bu alanı değiştirir, kaydı silmez.

## Dosyalar

| Dosya | Ne yapar | SHA-256 |
|---|---|---|
| `123-acik7-temizlik-on-son-salt-okur.sql` | SALT OKUR · önce: iki satır "ÖNCE (uygulanabilir)"; sonra: "SONRA (kimlik silinmiş)"; gerçek Standart sayısı değişmez | `7304b1340a78bea9c0e9b52bde20be5858fec062655e12727f4b80b480135ccc` |
| `123-acik7-temizlik-uygula.sql` | YAZAR · her satırda: tam 1 üründe, mamul rengi, ad "Standart", kimlik tam `renk-mw7p2114-l7k6`, kaydın adı gerçek renk (çelişki) — biri tutmazsa HİÇBİR ŞEY yazılmaz; yalnız `renkId` silinir | `651e5a5695e6a4c0c3950e8e634d5b1569b7bf82af73fbf098b47ce9e613bce4` |
| `123-acik7-temizlik-geri-al.sql` | YAZAR · her satırda: tam 1 üründe, mamul rengi ve ad aynı, kimlik YOK — biri tutmazsa hiçbir şey; kimliği eski değerine koyar | `b8245b11a646d1354b05512b9cd996e937823a2a448127958d7283b739a34833` |

## Yerel sınama (şablon b12_vosyr15 = S + Y + R15, tetikleyiciler AÇIK; canlının birebir satır kimlikleriyle kurgu + gerçek Standart satırı)

| Madde | Sonuç |
|---|---|
| T1 ön denetim | iki satır "ÖNCE (uygulanabilir)" · eski kimliğin kaydı "Bej" · gerçek Standart 1 / çelişki 2 |
| T2 uygula | iki satırın `renkId`'si silindi; **öteki bütün alanlar ve satırlar birebir aynı** (gerçek Standart satırı bağını korudu); sürüm / değişiklik tetikleyicileri çalıştı |
| T3 uygula tekrar | hata "zaten temizlenmiş ya da değişmiş", değişiklik yok (md5 aynı) |
| T4 son denetim | iki satır "SONRA (kimlik silinmiş)" · çelişki 0 · gerçek Standart 1 |
| T5 geri al | reçete özgünle **birebir** (jsonb eşit) |
| T6 geri al tekrar | hata "kimlik dolu", değişiklik yok |
| T7 eski değer uyuşmazlığı (ikinci satırın kimliği başka) | hata; **birinci satır da değişmedi** (tek işlem) |
| T8 CRLF | üç dosya CRLF ile aynı sonuç; salt okur çıktısı bayt bayt aynı |

Dosyalarda `$$` dışında dolar işareti yok. **Uygulama ayrı onay ister.**
