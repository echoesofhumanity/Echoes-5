# İzole kalıcı commerce kurulumu — 14 Aralık 2026

Kullanıcı, commerce-staging-installation-boundary-2026-12-14.md paketini “İzin veriyorum” ile onayladı. Yalnız ymxpbkviadypsvahrqwt staging projesinde yeni nesneler kuruldu. Main, üretim projesi, Oracle, Admin V3, eski ec_wallet/echoes_v2_synthetic nesneleri, mevcut yedekler, genel Auth/TLS/güvenlik duvarı ve gerçek kullanıcı verileri değiştirilmedi. Gerçek ödeme ve ücretli kaynak açılmadı.

## Kurulanlar

- eoh_stage_commerce_private içinde 11 yeni tablo; tamamında RLS. Anon/authenticated doğrudan tablo erişimi yok. Ledger ve olay geçmişinde UPDATE/DELETE reddeden yeni trigger’lar var.
- Beş public SECURITY INVOKER RPC: eoh_stage_commerce_snapshot, checkout, fulfil, refund, library. Anon EXECUTE kapalı; authenticated yalnız yeni dar public wrapper ve private uygulama yollarını kullanır. Private definer uygulaması auth.uid ve yeni sunucu üyeliğini kontrol eder, search_path sabittir. İstemcinin rol/bakiye/fiyatı yetki sayılmaz.
- Sipariş, varyant, cüzdan, beş dakikalık stok rezervasyonu, sunucu fiyatı ve kayıtlı satır bazlı tahsis snapshot’ları; atomik ödeme/iade; request/fingerprint ile tekrar ve çakışma koruması; sürüm denetimi. Bu küçük sentetik pilotta tüm değişiklikler aynı transaction advisory lock üzerinden sıralanır. Üretim ölçeği performans kabulü yapılmadı.
- Bağımsız fiziksel/dijital satır iadeleri ve gönderim öncesi tam iade; kendi siparişine inceleme onayı yasağı. İade aynı transaction içinde EC kredisi, ilgili dijital hakkı kaldırma ve fiziksel stok kararını uygular. Tahsis, her satırın saklanan tamsayı bölüşümü üzerinden ters çevrilir; gerçek satıcı ödemesi açılmaz.
- Yalnız mevcut iki sentetik Auth ID’sine yeni commerce üyeliği. İkisi test alıcısı; sentetik editör ayrıca bağımsız inceleyen. Auth kullanıcıları veya şifreleri değiştirilmedi. İki yeni cüzdan yalnız bu yeni defterde 100000 test EC ile başlar.
- Üç fixture: fiziksel Echoes Collection 1990 EC / son stok 1; Academy TXT 701 EC; Media TXT 309 EC. Bunlar gerçek eser veya satılabilir eğitim/içerik değildir.

Sunucuda kayıtlı migration’lar:
- 20261214110726 isolated_commerce_wallet_stock_returns_entitlements
- 20261214111036 isolated_commerce_review_projection_and_access_guard
- 20261214123523 isolated_commerce_entitled_private_storage_read

staging-commerce-workflow.sql güncel, çakışmada duran konsolide kurulum kaynağıdır. review-projection.sql aynı yeni private fonksiyonlara uygulanan sınırlı devam yamasını gösterir. fixtures.sql tek seferlik hazırlıktır; mevcut fixture üstüne tekrar çalıştırılmaz.

## Gerçek özel dosya aktarımı

Yeni bucket eoh-stage-commerce-synthetic, Supabase dashboard üzerinden oluşturuldu: public=false, file_size_limit=10485760, allowed_mime_types=[text/plain], versioning kapalı. Eski creator bucket korunur. SQL ile storage metadata yazılmadı. Yeni SELECT politikası yalnız bu bucket ve aktif satın alma hakkıyla sınırlıdır; genel yükleme/overwrite/anon okuma izni yok.

Dashboard dosya seçicisiyle iki dosya gerçekten yüklendi; başarı bildirimi görüldü. Ardından yönetici dashboard indirmesiyle her biri gerçekten indirildi, tamamlanmış dosya baytları executor’da kaynakla karşılaştırıldı:

| Dosya | Bayt | SHA-256 |
|---|---:|---|
| fixtures/academy.txt | 51 | 66b7263cfdab51718f69a94fab7b4f4f971b313febb3033b96e4ce2270b1aa9f |
| fixtures/media.txt | 49 | e4c5ced70560bdfbd1c9d7e20aecd26542db3f8ed71cf96c8032dd5630ea89c6 |

Yalnız bu iki hash/path/size ve gerçek Storage metadata eşlemesi doğrulandıktan sonra yeni ürünlerin file_ready alanı açıldı. Bu yönetici indirmesi, müşteri JWT’siyle dosya erişiminin yerine sayılmaz.

## Sunucu SQL kabulü

staging-commerce-acceptance.sql rollback-only olarak geçti: karma rezervasyon/ödeme, tekrar ve çakışma, farklı alıcı izolasyonu, stale version reddi, kendi iadesini onaylama reddi, bağımsız iki dijital iade, fiziksel teslim/iade/stoğa alma, tam iade, expiry, hazır olmayan dosya kapısı, değişmez ledger, direct table ve anon RPC reddi.

Başlangıçtaki SQL akış testinde file_ready yalnız rollback içinde benzetilmişti; gerçek dosya aktarımı kabulü diye sunulmadı. Gerçek dosyalar yüklendikten sonra aynı SQL kabulü tekrar geçti.

staging-commerce-storage-acceptance.sql gerçek kurulu Storage nesneleri ve authenticated/anon SQL rolleriyle geçti: satın alma öncesi 0 görünür dosya → ödeme sonrası 2 → diğer alıcı 0 → yalnız Academy iadesi sonrası 1 → anonim 0. Bu SQL rol/claim benzetimidir, gerçek müşteri JWT/Storage HTTP kabulü değildir. Test işlemleri rollback ile geri alındı.

Anonim gerçek HTTP: yeni snapshot RPC 401, private file URL 400, public file URL 400. Hiçbirinde sentetik dosya içeriği verilmedi.

## Son stok denemesinin sınırı

İki ayrı çağrı birlikte başlatıldı; biri fiziksel son ürünü rezerve etti, diğeri stok yetersizliğiyle reddedildi. Sunucu zamanları örtüşmedi: rezervasyon 12:40:14.489–12:40:16.511 UTC; ret 12:40:17.007–12:40:17.027 UTC. Dolayısıyla gerçek paralel yarış kabulü sayılmaz.

Başarılı rezervasyon c08b6ac7-645e-4004-9939-fb1fe63bd352 sahibi test hesabının cancel RPC’siyle cancelled v2 yapıldı. Silinmedi; stok 1 ve iki bakiye 100000 korundu. Rezervasyon/iptal olayları durur. Bu deneme ödeme yapmadı.

## Ayrı test arayüzü ve yerel kontroller

staging-commerce/index.html yeni sunucu yollarına bağlı ayrı sentetik girişidir; mevcut commerce-v4124 storefront veya localStorage kayıtlarını kullanmaz. Kaynak config anahtarı boştur; mevcut staging publishable anahtar yalnız geçici QA kopyasına kondu. Şifre/JWT kalıcı depolanmaz. İstek başarısızsa demo başarı/bakiye üretmez; belirsiz mutasyonun aynı request kimliği korunur. İndirme boyut ve SHA-256 doğrulaması yapar.

Beş yeni istemci testiyle tam yerel regresyon 125 geçti / 0 başarısız (önceki 120 bu toplamın içinde). Metadata ön kontrolü 24 açıklama/45 noindex ve değişiklik yok. Otomatik güvenlik kontrolü tamamlandı; önceki legacy EC ve genel Auth uyarıları aynı kaldı, yeni commerce nesnesi uyarısı dönmedi. Mevcut ayarlar bu nedenle değiştirilmedi.

Cloud Chrome’da geçici yönetilen önizleme yeniden erişilebilir oldu ve staging-commerce giriş sayfası/bağlantı durumu görüldü. Gerçek test hesabıyla giriş, karma alışveriş, bağımsız iade ve müşteri dosya indirmesi henüz bu arayüzde tamamlanmadı. Önizleme geçicidir; kalıcı erişim garantisi verilmez.

## Açık kabul kapıları

Gerçek iki sentetik hesapla JWT/HTTP/tarayıcı zinciri; gerçek paralel son stok yarışı; müşteri özel dosya indirmesi ve iade sonrası HTTP reddi; kesinti sonrası gerçek request tekrarları; dokuz dil, mobil/fiziksel cihaz ve Safari. Staging arayüzü şu aşamada Türkçedir. Bu kurulum portalın tamamı veya Main entegrasyonu için kabul değildir.
