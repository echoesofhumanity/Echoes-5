# Echoes Market / Echoes Collection — karma sentetik kabul

14 Aralık 2026; integration/commerce-v4124. Kaynak vitrinin yüklediği marketplace-stock-lifecycle.js, marketplace-settlement.js, marketplace-allocation.js, marketplace-fulfillment.js ve marketplace-return-settlement.js modülleri birlikte çalıştırıldı. Fiziksel satır ve iki dijital satır, iki satıcı, ortak cüzdan ve tek sipariş kullanıldı. Akademi/Media ürünleri test fixture’ıdır; gerçek materyal satışı veya hak onayı değildir.

## EC ve bağımsız iade kanıtı

| Adım | EC bakiyesi | Kütüphane | Fiziksel stok |
|---|---:|---|---:|
| Başlangıç | 100000 | Boş | 1 |
| Fiziksel 1990 + Academy 701 + Media 309 satın alma | 97000 | İki sentetik giriş | 0 |
| Yalnız Academy iadesi | 97701 | Yalnız Media | 0 |
| Yalnız Media iadesi | 98010 | Boş | 0 |
| Fiziksel teslim / iade incelemesi / stok geri alma | 100000 | Boş | 1 |

Her iade satırının ikinci çağrısı aynı sonucu korudu; ikinci EC kredisi oluşmadı. Aynı satıcının iki dijital ürününde tahsis yuvarlaması, tüm iadeler sonunda satıcı/insani/işletme kalemlerinin her birinde sıfıra kapandı. Kısmi iadelerden sonra tüm siparişe ikinci bir toplu iade reddedildi.

Ayrı tam iade senaryosunda, gönderimden önce 3000 EC geri döndü, iki dijital giriş kalktı, fiziksel stok geri geldi. Yetkisiz veya gerekçesiz dijital iade reddedildi. Süresi geçen karma rezervasyonda ödeme reddedildi; cüzdan borçlandırılmadı ve stok serbest kaldı. Mevcut son stoğu tüketen siparişten sonra aynı veri kümesine ikinci rezervasyon reddedildi; bu iki gerçek cihazlı eşzamanlı sunucu işlemi değildir.

## Çalıştırılan kontroller

Yeni karma akış paketi: 4 geçti / 0 başarısız.
Tam yerel regresyon: 120 geçti / 0 başarısız (önceki 116 bu toplamın içindedir).
Uygulama motorunda bu turda değişiklik gerekmedi. Testler gerçek storefront .js modüllerini kullanır; eski yalnız fiziksel .cjs iade testinin dijital zinciri kanıtladığı varsayılmadı.

## Açık kapılar

Bu kanıt çevrimdışı ve sentetiktir. Gerçek tarayıcı, dokuz dil/mobil/masaüstü, Safari, iki cihaz eşzamanlılığı, kalıcı sunucu muhasebesi, kimliği doğrulanmış müşteri/üretici ve korunan dosya indirmesi kabul edilmedi. Kütüphane kayıtları download_enabled=false ve synthetic_only kalır. Gerçek ödeme açılmadı; localStorage, gerçek sunucu bakiyesi/sipariş kaydı değildir. Main, Oracle, Admin V3, gerçek veri ve yedekler değişmedi.
