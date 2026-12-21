# İzole içerik kurulum paketi — uygulanmadı

6 Aralık 2026 · Yalnız integration/commerce-v4124. Hedef izole proje: ymxpbkviadypsvahrqwt. Ana proje, Oracle, Admin V3 ve mevcut yedekler kapsam dışında.

## Hazır dosyalar

| Dosya | Görevi | Bugünkü durum |
|---|---|---|
| docs/sql/staging-content-schema-proposal.sql | Yeni content_items tablosu ve public_content_items görünümü; yayın/review ve sentetik kayıt kısıtları; yeni nesnelere ait RLS/sütun izinleri | Tasarım önerisi; uygulanmadı |
| docs/sql/staging-content-acceptance-proposal.sql | Sentetik yayın, düzenleme, yayından çekme; özel sütun ve anonim yazma retleri | Hazır; PostgreSQL'de çalıştırılmadı |
| docs/sql/staging-content-http-fixtures-proposal.sql | Gerçek staging HTTP kabulü için işaretli üç sentetik kayıt | Hazır; uygulanmadı |
| docs/sql/staging-content-archive-fixtures-proposal.sql | Testten sonra yalnız bu üç kaydı silmeden arşivleme | Hazır; uygulanmadı |
| assets/js/public-content-http.js | Sabit staging endpoint'i için bağımsız, yalnız GET okuyucusu | Yerel HTTP benzetimleriyle test edildi; gerçek anahtar/bağlantı verilmedi |
| tests/public-content-http.test.cjs | Sekiz bağlantı ve kapsam kontrolü | 8 geçti / 0 başarısız |

Supabase CLI ve yerel PostgreSQL çalıştırıcısı bulunmadığından SQL bir migration adı altında otomatik uygulanabilir diye sunulmadı. SQL dosyaları yerel çalıştırma kabulü almamış **proposal** dosyalarıdır. Gerekli gerçek SQL kabulü, yalnız ayrıca onaylanmış staging üzerinde yapılabilir.

## Tam olarak önerilen değişiklik

Yeni public.content_items, Admin V3 kaynakta gördüğümüz alan adlarını taşır; bu, üretim şeması/tipleriyle birebir uyumluluğun veya Admin V3'ün staging'e bağlandığının kanıtı değildir. Üretim şeması okunmadı, kopyalanmadı. Ek synthetic_only ve review_approved kısıtları nedeniyle normal yayın işlemi otomatik olarak açılmış sayılmaz.

- Tablonun yalnız sentetik kayıt kabul etmesi amaçlanır. Metnin gerçekten sentetik olduğunun operasyonel kontrolü ajan/test sorumlusundadır; bir boolean gerçek veri sınıflandırması yapamaz.
- Yayımlamak için review_approved, dil ve published_at gerekir.
- Anonim rol yalnız sekiz okuyucu sütununu görebilir; dosya yolu ve diğer özel alanlara tablo-geneli SELECT verilmez.
- security_invoker görünümü alttaki RLS/sütun sınırlarına uyar. Bu davranışın gerçek Postgres izin testleri bekliyor.
- Yeni tablodaki varsayılan PUBLIC/anon/authenticated/service_role yetkileri daraltılır. Mevcut başka hiçbir nesnede GRANT/REVOKE/ALTER yoktur.
- Authenticated kullanıcı yazma/okuma ve gerçek editör rolleri bu pakette açılmaz. Kullanıcı, rol, secret veya auth ayarı oluşturulmaz. Test yazarı yalnız yetkili DB oturumudur.
- Hedef nesnelerden biri varsa paket üzerine yazmaz; transaction hata ile durur. CREATE OR REPLACE/IF NOT EXISTS, DROP, DELETE, TRUNCATE ve UPSERT kullanılmaz.

## Çalıştırma kapıları — ajan için, kullanıcıya manuel işlem görevi değil

1. Kullanıcının yalnız staging üzerindeki bu iki yeni nesne, RLS/sütun grant'leri ve üç işaretli sentetik kayıtla kabul/arşivleme işlemleri için açık yetkisi alınır. Önceki Resume yetkisi bunu kapsamaz.
2. Organizasyonun ücretsiz koşulları ve staging sağlığı tekrar doğrulanır. Ana proje hiçbir aşamada hedef seçilmez.
3. Hedef proje kimliği araç çağrısında sabitlenir; nesnelerin hâlâ bulunmadığı sistem metadatasından doğrulanır.
4. Şema proposal dosyasının BEGIN sonrasına aynı transaction içinde SET LOCAL echoes.staging_confirmation='ymxpbkviadypsvahrqwt' eklenir. Bu onay değişkeni bir hedef kimlik doğrulaması değildir; yanlışlıkla çalıştırmayı engeller. Gerçek hedef sınırı MCP project_id ve önceki metadata kontrolüdür.
5. Şema onaylı yöntemle uygulanır ve aynı iki nesnenin metadata/izin kontrolü yapılır. Yeni nesne sınırının dışına çıkılmaz.
6. Sentetik kabul proposal dosyası aynı proje/onay değişkeniyle çalıştırılır. Test kayıtları sabit sentetik kimliklerle eklenir; düzenleme/yayından çekme de aynı transaction içindedir. Sonunda ROLLBACK yalnız bu test transaction'ını geri alır; kalıcı içerik silinmez.
7. Var olan publishable staging anahtarı varsa salt okunur alınabilir. Yeni anahtar/secret oluşturulmaz. Uygun anahtar yoksa bağlantı etkinleştirilmez.
8. Rollback-only SQL kabulünden sonra HTTP fixture proposal ile iki yayımlanmış EN/AR ve bir gizli draft olmak üzere üç açıkça sentetik kayıt eklenir. Gerçek HTTP okumada EN/AR süzgeci, özel alan/draft retleri, no-cookie GET ve hata davranışı sınanır. Ardından yalnız bu üç kayıt arşivleme proposal ile silinmeden arşivlenir; HTTP görünmezlik/boş yanıt kontrol edilir. Kayıtlar staging içinde arşivli tutulur. Üretim verisi veya gerçek kişi bilgisi kullanılmaz. Bu işlem de paket onayı gerektirir.

## HTTP sağlayıcısı

Stories factory betiğini yükler; bu işlem ağ isteği veya aktivasyon yapmaz. Doğrulanmış sağlayıcı açıkça oluşturulup EchoesPublicContentClient'e atanmadıkça host gizli kalır. Bu pakette atama veya gerçek anahtar ekleme yoktur.

İzinli endpoint yalnız https://ymxpbkviadypsvahrqwt.supabase.co/rest/v1/public_content_items olur. Ana proje adresi seçenek olarak kabul edilmez. Credentials omit, redirect error ve GET kullanılır; Authorization/Bearer veya admin oturumu taşınmaz. Publishable anahtar yalnız apikey başlığına gider. Sekiz saniye zaman aşımı vardır. İzin dışı tablo/sütun/süzgeç, fazla kayıt, özel yanıt alanı, yanlış dil, draft veya ağ hatası reddedilir. Bunlar sunucu izinlerinin yerine geçmez.

Factory mevcut legacy istemcileri değiştirmez; kendisi yalnız sb_publishable_ anahtarı kabul eder. Anahtar yoksa yeni bir key oluşturarak izin sınırı aşılmaz.

## Doğrulama ve geri dönüş

Güncel yerel genel/commerce/ziyaretçi regresyonu **82 test sonucu geçti / 0 başarısız**. Önceki 74 bu kapsama dahildir. SQL dosyalarına ait yerel test yalnız statik güvenlik/kapsam denetimidir; syntax/RLS/grant icrası kanıtı değildir. Gerçek editör yetkisi, Admin V3→DB→kamu yayını, fiziksel Safari/mobil ve gerçek içerik kabulü yapılmadı.

Geri dönüşte önce yeni HTTP sağlayıcısı kapalı tutulur/kaldırılır. Kaynak değişikliği revert commit'iyle alınabilir. Yeni tablo/görünüm ve varsa kayıtları DROP edilmez; mevcut yedek veya uygulama verisi kullanılmaz. Gerekirse sadece bu yeni nesnelerin okuma izinlerini kapatacak ayrı, gözden geçirilmiş işlem hazırlanır.

## Resmi kaynaklar

- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/database/postgres/column-level-security
- https://supabase.com/docs/guides/database/postgres/row-level-security

Bugünkü aşama: paket hazır, staging kurulumu ve gerçek SQL kabulü bekliyor. Portalın gerçek yayın bağlantısı tamamlanmış değildir.
