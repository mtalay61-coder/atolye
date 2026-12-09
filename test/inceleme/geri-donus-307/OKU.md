# 1.744.307 — geri dönüş derlemesi (= yayındaki 1.744.293 kodu)

Hazırlandı 8 Aralık 2026. **Yayın yok**: `surum.json`, `main` ve canlı SQL'e dokunulmadı; 1.744.306 etkinleştirilmedi.

## Dosya

| dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.307.html` (bu dal) | `7af16a9c19942eec55ee6a9e6d06e0c435b5679af9031b42e218178c27bff239` |
| kaynak: yayındaki `atolye-erp-v1.744.293.html` | `0b4f4f3f68808c498acebda0ba7b7fa1efe43ae3961f2f8ca13044aba38a091e` |

## Kod eşdeğerliği

1. **293 HTML'ine göre fark yalnız sürüm bilgisi**: 11 satır, 4 yer (1.744.294 örneğiyle aynı yerler):
   `<title>`; `SURUM` / `SURUM_TARIHI` / `SURUM_NOTU`; `SURUM_GECMISI` başına bir kayıt (1.744.307);
   hata ekranındaki "Uygulama durdu (sürüm …)". Bu satırlar çıkarılınca iki dosyanın özeti aynı.
2. **Kaynaktan yeniden üretilebilir**: 293'ün kaynağı (`9561fbb`) + yalnız `src/015-sabitler.jsx`'te aynı dört sürüm
   alanı → `./yap.sh` (tüm denetimler temiz) → çıkan `atolye-erp-v1.744.307.html` bu dosyayla **bayt bayt aynı**.
   (Elle hazırlanan ilk kopya ile derleme arasındaki tek fark yeni geçmiş satırının girintisiydi; derlemeninkine eşitlendi.)

## Yerel çalışma doğrulaması (gerçek PostgreSQL, 196 + kapı 1.744.293)

- `kp307.txt` — 293 kabul provasının (`I3-sonuc-197-kabul-provasi-293.txt`) AYNI senaryoları KP, KPT, N3, N9;
  istemci 307 test derlemesi (yukarıdaki kaynak), şablon pk247c180, 196 güncel, kapı 1.744.293:
  **77 geçti · 0 kaldı · 0 ölçülemedi** (293 ile aynı).
- `yayin-307.txt` / `yayin-293.txt` — **yayın paketinin kendisi** (`yayin-ekran.js`, SHA denetimli; React vb. esm.sh'tan),
  zincir S4 kopyası + 196 + kapı 293: teslimi geri al (`fis_iptal_rez`) → iş vermeyi iptal et (`is_verme_iptal`).
  Her yazma `x-atolye-surum: 1.744.307` ile gitti, kapıdan geçti; sunucu sonuçları, iletiler ve istek dizisi 293 ile
  aynı; sayfa hatası yok; canlı / deneme projesine istek yok.
- `yayin-307-kapi308.txt` — ters deneme: kapı 1.744.308'e çekilince 307 `AT001` ile durdu, sunucuda değişiklik yok
  (kapının başlığı gerçekten okuduğunu gösterir).
- `yayin-kabul.js` — son iki koşunun betiği (scratch; `ISTEMCI_DIZIN` = 293 kaynaklı ağaç, `YAYIN_HTML`/`YAYIN_SHA`, `DB`, `KAPI`).

## Kullanmadan önce (bu dal bunları yapmaz)

- 307 HTML'i `main`'de olmadan `surum.json` onu gösteremez.
- İstemci yalnız DAHA YÜKSEK sürüme kendiliğinden geçer: 306 etkinleşmişse 307'ye dönüş çalışır; bulut `public.surum`
  kaydı 307'den yüksek olmamalı (197 §2 adım 0).
- 307, 1.744.303–1.744.306 reçete düzeltmelerini geri alır (kopyada 2./3. aynı hammadde düşebilir, eşleşmeyen malzeme
  sessizce kaybolabilir, hammaddesiz proses / özel proses sırası / ara proses carisi taşınmaz, proses no Tanımlar sırası).
- Sürüm sırası (9 Aralık, yirmi ikinci düzen — `167-YAYIN-SIRASI.md`, `test/birim-surum-sirasi.js` 0 kaldı): 303–305 terk
  (derlenmiş ara adaylar), 306 aday / 307 kendi geri dönüşü; ambalaj 308/309, derin 310–316 (hiçbiri derlenmedi; kullanılmadan önce
  derlenip sınanmalı); 295–302 terk.
- **311 (283 kodu) yalnız ayrılmış bir numara; henüz hazırlanmadığı için şu an KULLANILAMAZ.** 306 / 307 cihazlara ulaştıktan sonra
  283 koduna hazır geri dönüş yok (294 o zaman küçük kalır). Bugün hazır olan geri dönüşler: 294 (283 kodu, yalnız 293 en yüksekken) ve 307.
