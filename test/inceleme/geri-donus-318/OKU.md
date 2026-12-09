# 1.744.318 — geri dönüş derlemesi (= yayındaki 1.744.306 kodu)

Hazırlandı 9 Aralık 2026. **Yayın yok**: `surum.json`, `main` ve canlı SQL'e dokunulmadı; 1.744.317 etkinleştirilmedi.
318, 1.744.317 adayının (eşleşme bekleyen kartın yeri) kendi geri dönüşüdür.

## Dosya

| dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.318.html` (bu dal) | `8440ef27a89cd4684cfeda256d920a2612028fa14345a7ad9e86506942e61522` |
| kaynak: yayındaki `atolye-erp-v1.744.306.html` | `9957deaa3286100f0df7963bf0c7082cac27258520392259217ed02a133fb3fd` |

## Kod eşdeğerliği

1. **306 HTML'ine göre fark yalnız sürüm bilgisi**: 11 satır, 4 yer (`fark-306-318.diff`): `<title>`; `SURUM` / `SURUM_TARIHI` /
   `SURUM_NOTU`; `SURUM_GECMISI` başına bir kayıt (1.744.318); hata ekranındaki "Uygulama durdu (sürüm …)".
   Bu satırlar çıkarılınca iki dosyanın özeti aynı: `b36158a464bf59672a315bb3b800f6caba16c7dc2e7fd8f353a08a62b4e372d8`
   (306'da satır 6, 2504–2506, 82983; 318'de 6, 2504–2506, 2536, 82984 çıkarıldı).
2. **Kaynaktan üretildi**: 306'nın kaynağı (main `34aa383`) + yalnız `src/015-sabitler.jsx`'te aynı dört sürüm alanı → `./yap.sh`
   (tüm denetimler temiz) → `atolye-erp-v1.744.318.html`.

## Yerel çalışma doğrulaması (gerçek PostgreSQL)

- `yayin-318.txt` / `yayin-306.txt` — **yayın paketinin kendisi** (`test/inceleme/yayin-ekran.js`, SHA denetimli; React vb. esm.sh'tan),
  zincir S4 kopyası (`zincir_3369_g_s4`, iki teslimli atama) + 196 + kapı 1.744.293: teslimi geri al (`fis_iptal_rez`) → iş vermeyi
  iptal et (`is_verme_iptal`). Her yazma `x-atolye-surum: 1.744.318` ile gitti, kapıdan geçti. Sunucu sonuçları, iletiler ve istek
  dizisi 306 paketiyle **sürüm / sha / cihaz kimliği dışında aynı**; sayfa hatası yok; canlı / deneme projesine istek yok.
- `yayin-318-kapi319.txt` — ters deneme: kapı 1.744.319'a çekilince 318 `AT001` ile durdu, sunucuda değişiklik yok
  (kapının başlığı gerçekten okuduğunu gösterir).
- `senaryo-bekleyen-318.txt` — `test/senaryo-recete-kopya-bekleyen.js` 318 test derlemesiyle: çıktı 306 koşusunun
  (`../bekleyen-sira-317/senaryo-bekleyen-306-once.txt`) **bayt bayt aynısı** — bekleyen kart yine grubun sonunda (306 davranışı).
- `yayin-kabul.js` — 307 betiğinin aynısı (`ISTEMCI_DIZIN` = 306 kaynaklı ağaç, `YAYIN_HTML` / `YAYIN_SHA`, `DB`, `KAPI`).

## Kullanmadan önce (bu dal bunları yapmaz)

- 318 HTML'i `main`'de olmadan `surum.json` onu gösteremez.
- İstemci yalnız DAHA YÜKSEK sürüme kendiliğinden geçer: 317 etkinleşmişse 318'e dönüş çalışır; bulut `public.surum` kaydı 318'den
  yüksek olmamalı.
- 318 yalnız 1.744.317 değişikliğini (bekleyen kartın yeri) geri alır; 306'nın reçete kopyalama düzeltmeleri kalır.
- Sürüm sırası: `stok-v2/guvenlik/167-YAYIN-SIRASI.md` yirmi üçüncü düzen (`test/birim-surum-sirasi.js` 0 kaldı). Ambalaj 319 / 320,
  derin 321–328 DERLENMEDİ; 323 (283 kodu) yalnız ayrılmış, şu an KULLANILAMAZ.
