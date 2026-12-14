# Gerçek commerce tarayıcı kabulü — ilk müşteri aşaması

14 Aralık 2026, integration/commerce-v4124, yalnız ymxpbkviadypsvahrqwt staging. Kullanıcı mevcut sentetik Creator hesabıyla giriş yaptı; yeni şifre/hesap oluşturulmadı. Ayrı staging-commerce ekranı, gerçek Auth/RPC/Storage bağlantısıyla kullanıldı; demo motoru veya SQL owner yazması bu kullanıcı adımlarının yerine konmadı.

## Tamamlanan gerçek kullanıcı akışı

- Giriş sonrası sunucu üyeliği ve 100000 test EC bakiyesi görüldü.
- Fiziksel Echoes Collection 1990 EC, Academy TXT 701 EC ve Media TXT 309 EC, her biri 1 adet: 3000 EC tek karma sepet.
- Tarayıcı rezervasyonu: b26179f0-a7c2-48d4-b5ef-8c9c6f1e1990, reserved v1. Fiziksel stok 0’a indi; cüzdan 100000 kaldı.
- Tarayıcı ödeme düğmesi: paid v2, sunucu bakiyesi 97000. İki dijital kütüphane girişi aktif.
- Her iki özel dosya, müşteri hesabının satın alma hakkıyla gerçekten indirildi. Uygulama boyut/SHA-256 eşleşmesini gösterdi; ayrıca tamamlanmış indirme dosyaları executor’da bağımsız olarak doğrulandı.
- Academy satırı için tarayıcıdan bağımsız iade isteği: paid v3 / requested. Henüz kredi veya hak iptali yok; insan incelemesi bekliyor. Media hakkı ve fiziksel hazırlık durumu korunuyor.

| Kanal | Satır ID | İndirilen bayt | SHA-256 |
|---|---|---:|---|
| Academy | 23646a07-4f2a-4ae9-a2b1-30e994dd6b9f | 51 | 66b7263cfdab51718f69a94fab7b4f4f971b313febb3033b96e4ce2270b1aa9f |
| Media | ec01b8fc-0008-4be0-a632-f306202979d9 | 49 | e4c5ced70560bdfbd1c9d7e20aecd26542db3f8ed71cf96c8032dd5630ea89c6 |

Fiziksel satır: 6bf584b0-f089-4481-a837-979dd0da6bfb.

Salt okunur sunucu çapraz kontrolü aynı siparişte reserve/pay/refund-request olaylarını gerçek sentetik müşteri ID’sine bağlı olarak buldu; tek debit, 97000 EC bakiye, Academy requested/access_ready, Media access_ready ve fiziksel preparing doğrulandı. Bu sipariş hâlâ açık test fixture’ıdır; silinmedi veya iadesi tamamlanmış gösterilmedi.

## Bağımsız editör aşamasında yapılacak

Mevcut ikinci sentetik hesap yeni sekmede giriş yapacak. İlk müşteri sekmesi oturumu ve eski Academy indirme düğmesi korunacak. Editör yalnız Academy iadesini onaylayıp EC kredisini tamamladıktan sonra, müşteri sekmesi yenilenmeden eski düğmenin sunucuda reddi sınanacak. Sonra yenilemede 97701 EC ve yalnız Media hakkı beklenir. Bunlar şu anda başarılı sayılmadı.

Ardından Media bağımsız iadesi; fiziksel teslim/iade/stoğa alma ve ayrı yeni siparişte tam iade tarayıcı kabulü. Gerçek paralel iki istemci stok yarışı, gerçek ağ kesintisinde request tekrarları, dokuz dil, fiziksel cihaz/Safari hâlâ açık.

Uygulama kodu bu aşamada değişmedi; önceki 125 yerel test yeniden çalıştırılmış veya gerçek tarayıcı sayısına eklenmiş gösterilmez. Main, eski commerce/EC, Oracle, Admin V3, gerçek para ve gerçek veriler korunur.


## 14 Aralık — bağımsız iadeler ve kritik özel indirme bulgusu

Gerçek iki Cloud Chrome oturumuyla Academy onay/kredi (v4/v5), Media istek/onay/kredi (v6/v7/v8), fiziksel packed/shipped/delivered (v9/v10/v11), fiziksel iade istek/onay/teslim alım/kredi (v12–v15) tamamlandı. İlk karma sipariş refunded v15, üç ayrı refund ledger kaydı (+701/+309/+1990), müşteri 100000 EC, fiziksel stok tekrar 1. İade kayıtları silinmedi.

KRİTİK BAŞARISIZ KONTROL: Academy iadesi v5 sonrasında yenilenmemiş müşteri sayfasındaki eski indirme düğmesi dosyayı hâlâ indirdi. Veritabanında hak iptal edilmişti. SQL rol testinin geçmesi gerçek Storage HTTP/CDN kabulünün yerine geçmez. Supabase belgeleri authenticated Storage yanıtlarının JWT süresince önbelleklenebildiğini bildiriyor; bu isteğin cache HIT başlığı ayrıca yakalanmadı. Dashboard’da yalnız sentetik dosya için CDN purge denendi; Pro gerektirdiği görüldü, iptal edildi. Ücretli işlem yapılmadı.

Düzeltme: yeni staging-only eoh-stage-commerce-download Edge Function v1 kuruldu; platform verify_jwt=true korunur. Auth /user doğrulaması ve kullanıcı JWT’siyle library RPC, dosya alınmadan önce ve sonra güncel hakkı kontrol eder. Yalnız iki sabit sentetik TXT yoluna izin verir, sunucu ortamındaki mevcut service role yalnız dosya alımı için kullanılır; istemciye sır veya Storage URL verilmez. Bayt/hash doğrulaması ve no-store POST yanıtı vardır. Yeni commerce SELECT politikamız false olarak sıkılaştırıldı; başka bucket/policy/Auth ayarına dokunulmadı. Eski önbelleğe alınmış URL’nin anında temizlendiği iddia edilmez; eski JWT süresi dolmadan kapanmış sayılmaz.

İstemci yeni Edge POST indirmesine geçirildi. Dört yeni sunucu kontrolüyle tam yerel regresyon 129 başarılı / 0 hata; anonim gerçek Edge HTTP 401. Bunlar gerçek müşteri JWT Edge indirmesi ve iade sonrası eski Edge düğmesinin reddi değildir; bu iki tarayıcı kontrolü açık.

İkinci karma sipariş 6f822205-43eb-4389-a80b-dca49cf092b3 paid v2 / 3000 test EC; müşteri 97000 EC. Yeni indirme ve ardından ayrı toplu tam iade kabulü için hazır tutuldu; silinmedi. Main entegrasyonu yapılmadı.
