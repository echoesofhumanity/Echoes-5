# Yayın hazırlığı ve veri koruma kaydı

6 Aralık 2026 · Yalnız `integration/commerce-v4124`.

## Geri dönüş noktaları

- Bu paketin önceki entegrasyon sürümü: `9959e75abdb9913c7321354a27b08154656b43f2`.
- Bu tur salt okunur fetch ile doğrulanan Main: `1f0934312422f4871fd8b6c0b250e41882c533b7`.
- Mevcut yedeklere dokunulmadı. Yeni bir veri yedeği alındığı veya mevcut yedeklerin geri yüklenebilir olduğu iddia edilmez.

## Bu pakette tamamlananlar

- 24 ortak kamu sayfasında JavaScript öncesinde okunabilen description ve Open Graph açıklaması. Metinler mevcut içerikten alınır; yeni hizmet veya satış iddiası eklenmez.
- Ortak dil sisteminde açıklama ve uygun sayfa başlıkları seçilen dille güncellenir. Ana sayfa dokuz dilde Cloud Chrome'da denetlendi; AR RTL ve asenkron çeviri tamamlandıktan sonra yenileme sonucu doğrulandı.
- Depolama yazılamadığında seçilen dil bu sayfa oturumu boyunca bellekte korunur. Tarayıcı yazmaya izin vermiyorsa sayfalar/oturumlar arasında kalıcılık vaat edilmez.
- 43 envanter adayı ile asıl sentetik commerce girişi ve Learning Lab olmak üzere 45 sayfada noindex doğrulandı. Mevcut nofollow gibi direktifler korunur. Bu bir erişim/güvenlik kontrolü veya Google'dan kaldırılma sertifikası değildir.
- Ortak dil ve layout betiklerinin sürüm referansları güncellendi; eski önbellekteki kodla yeni metadata işaretlerinin karışması önlenir.
- `.org`, CNAME, canonical ve sitemap için satın alınmamış bir alan adı varsayılmadı.
- `scripts/prepare-public-metadata.py --check` mevcut çıktıyı değiştirmeden denetleyebilir. Üretim sunucusunda çalıştırılmaz; kaynak hazırlama aracıdır.

## Veri koruma kanıtı ve sınırı

Kaynak karşılaştırması, değişen 37 HTML dosyasındaki inline uygulama kodunun korunduğunu gösterdi. Yalnız i18n/layout bağımlılığı sürüm referansları değişebilir; ürün, sepet, stok, sipariş ve ödeme algoritmaları bu pakette değiştirilmedi. JavaScript değişikliğine storage.clear, removeItem veya IndexedDB silme eklenmedi.

Cloud Chrome'da önceki izole sentetik sepetteki **DEMO Academy PDF, 1 × 700 EC** satırı bu değişikliklerden sonra yeniden görüldü. Bu gözlem gerçek sipariş/EC defteri için veri bütünlüğü veya geri yükleme testi değildir.

Oracle, Admin V3, Supabase şema/izinleri, mevcut yedekler, canlı kullanıcı kayıtları ve gerçek para akışları değiştirilmedi. Pasif ana ve staging Supabase projeleri yönetim metadata çağrısında tekrar INACTIVE bildirildi; SQL, yeniden başlatma, restore veya kullanıcı veri sorgusu yapılmadı. Dolayısıyla pasif veri tabanındaki kayıtlar ve yedekler için sıfır veri kaybı garantisi verilemez.

## Geri dönüş yöntemi

Bu paket istenmeyen sonuç verirse ajan, entegrasyon dalında yalnız bu paketin commit'ini geri alan yeni bir revert commit'i hazırlar ve ilgili kontrolleri çalıştırır. Force-push, hard reset, veri tabanı restore veya tarayıcı depolamasını temizleme kullanılmaz. Önceki commit referansı korunur; mevcut yedekler değiştirilmez. Main'e aktarım henüz yapılmadığından Main üzerinde geri alma işlemi yapılmadı.

Alan adı değişimi ayrıca planlanır: farklı origin'deki yerel demo sepet/cüzdan kayıtlarının kendiliğinden taşındığı varsayılmaz. Bu pakette origin veya veri konumu değişmedi.

## Kontroller

- Güncel yerel genel/commerce/ziyaretçi regresyonu: **74 geçti, 0 başarısız**. Önceki 69 bu kapsama dahildir; tarihsel sayılarla toplanmaz.
- Beş yeni kontrol: metadata/dil eşleşmesi, engelli depolamada oturum dili, kayıtlı dil/fallback, pilot noindex kapsamı ve statik description varlığı.
- Metadata üreticisinin `--check` sonucu: 24 description, 45 noindex, sıfır bekleyen dosya değişikliği.
- Fiziksel telefon, Safari/WebKit, Google indeks durumu, gerçek veri tabanı/defter ve gerçek mesaj teslimi bu sonuçlara dahil değildir.

## Resmî yayından önce açık kalan kapılar

1. Staging'in ayrı yetki ve mevcut ücretsiz koşullarla etkinleştirilmesi; gerekirse işlem durdurulur. Ana proje bu yetkiye dahil değildir.
2. Kamu yayın projeksiyonu/anonim sağlayıcı yetki kabulü ve gerçek mesaj teslim hizmeti.
3. Mevcut çerez politikasının tam kaynağıyla uygulama eşleştirmesi ve kalan dış servis kapsamı.
4. Gerçek Academy içeriği ve diğer operasyonel modüllerin bölüm kabulü.
5. Dokuz dil mobil/masaüstü, fiziksel Chrome/Safari, erişilebilirlik ve final regresyon.
6. Alan adı edinildikten sonra HTTPS, canonical, sitemap ve geçiş kabulü.

## Teknik kaynaklar

- https://developers.google.com/search/docs/appearance/snippet
- https://developers.google.com/search/docs/appearance/title-link
- https://developers.google.com/search/docs/crawling-indexing/block-indexing

Arama sonucu başlığını/açıklamasını Google seçer; metadata yazılması indekslenme veya sıralama garantisi değildir. noindex görülebilsin diye bu pakette robots.txt ile tarama engeli eklenmedi.

## İzin sonrası güncelleme

Bu paketin ilk kontrolünden sonra kullanıcı yalnız izole staging Resume işlemine açık izin verdi. Staging ACTIVE_HEALTHY oldu; yalnız iki içerik nesnesinin sistem metadata SELECT kontrolü yapıldı. Ana proje INACTIVE kaldı. Şema/izin/uygulama verisi yazılmadı. Ayrıntılı işlem ve sınır kaydı: staging-resume-and-content-metadata-2026-12-06.md. Önceki “başlatılmadı / SQL yapılmadı” ifadeleri bu ek izinden önceki durumu anlatır.
