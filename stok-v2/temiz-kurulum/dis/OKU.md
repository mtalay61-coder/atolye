# dis/ — temiz kurulum zincirinin depo dışından alınmış dosyaları

`kur.sh` bu klasördeki dosyaları **olduğu gibi** çalıştırır. Bu ana dalın kendisinde bulunmayan, ama canlıya
kurulduğu belgelenen paketlerin birebir kopyalarıdır. Zincir başka bir dalın çalışma ağacına bağlı kalmasın,
tek klasörden tekrarlanabilsin diye buraya alındılar. Dosyalarda değişiklik **yok**. Elle düzenlenmez: kaynağı
değişirse yeniden kopyalanır, aşağıdaki özet de güncellenir.

| Dosya | Kaynak | sha256 (ilk 16) |
|---|---|---|
| 52-k-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | 244920e26a81a717 |
| 59-v-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | 1bdc4cc0cda6f436 |
| 62-o-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | a27331b6909feefd |
| 71-s-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | 000ab0303ba6864c |
| 73-y-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | 0018bca831358d80 |
| 78-r-uygula.sql | dal `claude/paket-r-s17` @ a8755ad8 | 2e6bdb80494bf3d3 |
| 178-rezervasyon-tuketim-uygula.sql | işleme 348a156 | ff7f7c32f377be02 |

`test/model2/den210y-kur.sh` aynı dosyaları aynı kaynaklardan `git show` ile okur. 17 Aralık'ta yedi kopya da
kaynaklarıyla bayt bayt karşılaştırıldı (`cmp`) ve hepsi aynı çıktı.

`52-k-uygula.sql` içindeki `hesaplar` hatası, den210y zincirinde de bilinen ve yok sayılan hatadır.
`kur.sh` yalnız bu tek iletiyi yok sayar; başka her hata zinciri durdurur.
