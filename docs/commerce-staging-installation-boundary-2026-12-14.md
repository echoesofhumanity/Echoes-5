# Echoes Market / Echoes Collection — izole kalıcı commerce paketi

İlk durum: salt okunur inceleme ve kurulum kapsamı. Kullanıcı bu paketi sonradan açıkça onayladı; ayrı staging kurulumu ve doğrulama durumu commerce-staging-installation-2026-12-14.md dosyasında. Aşağıdaki ilk kapsam tarihsel tasarım kaydıdır.
Hedef yalnız ymxpbkviadypsvahrqwt (echoes-response-staging). 14 Aralık metadata: ACTIVE_HEALTHY.

## Mevcut kaynakta doğrulananlar

- ec_wallet özel şemasında cüzdan, ledger, staging_products, staging_orders ve ilgili dağıtım/inceleme nesneleri mevcut. public.ec_staging_checkout tek product_id/quantity alıyor; sunucu fiyatı, cüzdan/ürün satır kilidi ve idempotency denetimi var. İptal, tüm tek ürün siparişini geri alıyor.
- echoes_v2_synthetic özel şemasında 8 RLS açık tablo var: sellers, products, wallets, orders, order_lines, reservations, journal, clearing. Checkout birden fazla satırı kanonik sıraya alıp fiyatı sunucudan hesaplıyor, cüzdan ve ürün kilitleri kullanıyor. Cancel tüm siparişi geri alıyor.
- İncelenen ikinci şemanın tüm fonksiyonlarında anon/authenticated için schema USAGE ve EXECUTE false. Bunların adında authenticated bulunması tarayıcı erişiminin açık olduğu anlamına gelmez.
- İkinci şemada ürün tipi/kanalı, dijital erişim hakkı veya satır bazlı kısmi iade nesnesi bulunmadı. Bu işlevler varmış gibi eski yapıya bağlantı yapılmadı.
- Yalnız sistem katalogları, fonksiyon tanımları ve izin metadata’sı okundu. Cüzdan bakiyesi, mevcut sipariş, Auth kullanıcıları, ürün satırı, dosya veya gerçek veri okunmadı. Fonksiyonlar çalıştırılmadı; hiçbir grant/policy, tablo veya kayıt değiştirilmedi.

## Tek bütünleşik kurulum kapsamı (onay sonrası)

1. Yeni ve çakışmada duran eoh_stage_commerce_private şeması; eski ec_wallet ve echoes_v2_synthetic nesneleri yerinde kalır. Eski bakiye, sipariş veya tarayıcı depolaması otomatik taşınmaz.
2. Yalnız yeni şemada 11 tablo: members, products, variants, wallets, ledger, orders, order_lines, returns, entitlements, events, reservations. Hepsi test_only=true zorunluluğu ve RLS taşır. Ledger/events eklemeli geçmiş olarak korunur; test temizliği silme yerine kapanış/arşiv durumudur.
3. Beş yeni public RPC: eoh_stage_commerce_snapshot, eoh_stage_commerce_checkout, eoh_stage_commerce_fulfil, eoh_stage_commerce_refund, eoh_stage_commerce_library. Giriş kullanıcısı auth.uid ile sunucudan doğrulanır; istemciden buyer/role/balance/price kabul edilmez. Public wrapper invoker; gerekiyorsa dar private uygulama definer ve sabit boş search_path. PUBLIC/anon işlem yetkisi yok; authenticated yalnız yeni sınırlı RPC yollarını kullanır. Doğrudan tablo yazma hakkı verilmez.
4. Sadece mevcut iki sentetik Auth hesabının ID’sine yeni commerce üyeliği; yeni Auth hesabı, şifre veya gerçek kişi yetkisi yok. İkisi sentetik alıcı, mevcut sentetik editör ayrıca inceleyen; kendi siparişinin iadesini onaylayamaz. Ürünler yalnız sentetik satıcıya bağlıdır; gerçek üretici hesabı açılmaz.
5. Tam üç sentetik ürün (fiziksel, Academy metni, Media dosyası), belirli varyant/son stok fixture’ı ve iki sentetik cüzdana yalnız bu yeni defterde 100000 test EC başlangıcı. Mevcut EC defterleriyle bağlantı veya gerçek para karşılığı yok.
6. Checkout: 1–50 satır, miktar ve tamsayı EC sınırları; sunucu fiyatı, sunucuda mevcut varyant/ülke/ürün yayını; kararlı kilit sırası; tek transaction içinde stok, rezervasyon, sipariş ve EC borcu. Aynı request+aynı içerik aynı sonucu döndürür; aynı request+farklı içerik reddedilir. Son stok, paralel iki gerçek oturumla ayrıca sınanır.
7. Tam/bağımsız satır iadesi: yetkili inceleme, beklenen sürüm ve request kimliği; dijital hakkın yalnız ilgili satırda kaldırılması; fiziksel teslim/iade aşaması ve stok geri alma kararı; satır fiyat snapshot’ından EC kredisi, tekrar kredi önleme ve tahsis mutabakatı. Başarısız adım bütün işlemi geri alır. Kısmi iadeden sonra toplu ikinci kredi verilmez.
8. Bir yeni PRIVATE bucket: eoh-stage-commerce-synthetic, en çok 10 MiB, yalnız kontrollü küçük sentetik text/plain fixture dosyaları. Mevcut bucket’lar korunur. Bu bucket’a ait yeni dar SELECT politikası, aktif satın alma hakkı ve auth.uid eşleşmesi ister; iade edilen hakkın okuması reddedilir. Anon erişim, public URL, genel upload veya overwrite yok. Bucket/nesne kurulumu desteklenen Storage API/dashboard üzerinden yapılır; storage metadata SQL ile yazılmaz.
9. Ayrı staging-commerce test girişleri; sabit staging bağlantısı ve sentetik uyarısı. Mevcut commerce-v4124 motoru ve localStorage kayıtları korunur. Başarısız sunucu isteğinde otomatik demo başarısı veya sahte bakiye gösterilmez. Gerçek storefront/main yönlendirmesi yapılmaz.
10. Kabul: iki hesap izolasyonu, anonim/yetkisiz erişim reddi, karma sepet, son stok yarışı, yanıt kaybı sonrası aynı request ile toparlanma, yetersiz bakiye, bağımsız/tam iade, özel dosya hakkı ve geri alma; sunucu defter/stock/entitlement çapraz kontrolü. SQL rol benzetimi gerçek JWT/HTTP/tarayıcı testinin yerine geçmez. Gerçek tarayıcı giriş engeli çözülmediyse o kabul açık kalır; bu kurulum engeli kendiliğinden çözmez.

## Yetki sınırı

Mevcut ek kurulum onayı Creator nesneleri/üyelikleri/bucket/RPC ile sınırlıydı. Bu commerce paketi başka nesneler, sentetik commerce üyelikleri ve yeni private bucket erişimi oluşturur; o onayın genişletildiği varsayılmadı. Yeni kurulum, tek paket için açık onaydan sonra hazırlanıp uygulanır; SQL ve izin farkı uygulanmadan önce yeniden incelenir. Mevcut nesneyle ad çakışırsa üzerine yazılmaz.

Main/üretim Supabase/Oracle/Admin V3/canlı sunucu/yedek/gerçek kullanıcı verisi/güvenlik duvarı/global Auth/TLS ayarı değişmez. Ücretli kaynak veya gerçek ödeme açılmaz. Main entegrasyonu ayrıca açık onay gerektirir.

## Bu turun doğrulaması

Kaynak veya uygulama motoru değişmedi. Önceki 120 yerel test tekrar çalıştırılmış gösterilmez. Bu inceleme kalıcı karma commerce servisini çalışıyor ilan etmez; mevcut altyapı ile eksik paket arasındaki farkı netleştirir.
