# İçerik yayın bağlantısı — mevcut altyapı ve sunucu gereksinimi

6 Aralık 2026 · `integration/commerce-v4124` · İncelenen uygulama revizyonu: `30f5d471d3a4ef8c7f0952499d20d2cd48d2cf2a`.

## Karar

Mevcut kaynak kodun içerik arka ucu **Supabase / Echoes of Humanity** projesidir. Ayrı bir Oracle makinesi, yeni sanal sunucu veya ücretli hizmet açmak bu okuma bağlantısının ilk teknik gereksinimi değildir. Bu, mevcut Supabase'in etkinleştirilip kamu API ve izinlerinin doğrulanmasına bağlı bir mimari çıkarımdır; maliyet/plan kotası garantisi veya canlı yayın kabulü değildir.

**Bugünkü engel:** Supabase proje listeleme bağlantısı hem ana projeyi hem izole staging projesini `INACTIVE` bildirdi. Bu çağrı yönetim metadatası okumasıdır; SQL, içerik kaydı, kullanıcı verisi veya güvenlik ayarı okunmadı/değiştirilmedi. Projelerin neden pasif olduğu, yeniden etkinleştirme koşulları, ücret planı veya veri korunma durumu bu sonuçla belirlenemez. Başlatma/geri yükleme denenmedi.

## Doğrulanmış bağlantı haritası

| Katman | Kaynakta/bağlantıda görülen | Kanıtın sınırı |
|---|---|---|
| Ana proje | Echoes of Humanity · `nlawhidxubnmoxtcxbiq` · `INACTIVE` | Proje kimliği ve bildirilen durum; çalışan DB/API kanıtı değil |
| İzole proje | echoes-response-staging · `ymxpbkviadypsvahrqwt` · `INACTIVE` | Sentetik test hedefi adayı; içindeki şema bugün doğrulanamadı |
| Yapılandırılmış API kökü | `https://nlawhidxubnmoxtcxbiq.supabase.co` | `assets/js/supabase-config.js:1`; canlı sağlık/erişim testi yapılmadı |
| Yönetim yazarı | Admin V3, `content_items` modelini kullanıyor | `admin-v3/content/content.js:381`; bu dosya yalnız okundu |
| Yayın geçişi | Kod `status=published` için `published_at` yazar; diğer durumda zamanı temizler | `admin-v3/content/content.js:373`; gerçek DB fonksiyonu/izinleri denenmedi |
| Kamu okuyucusu | `portal-feed.js`, yalnız `public_content_items` projeksiyonunu ister | `assets/js/portal-feed.js:37`; bu ad bir sözleşme, mevcut DB nesnesi olduğu doğrulanmış değil |
| Ziyaretçi girişi | Stories, güvenli okuyucuyu yükler | `stories.html:17` ve `:23`; şu anda yalnız story türüne bağlı |
| Eksik çalışma zamanı bağı | `EchoesPublicContentClient` için gerçek kurucu/sağlayıcı yok | Kod yalnız bu sağlayıcıyı tüketiyor; yönetim istemcisi yeniden kullanılmıyor |
| Güvenli kapalı durum | Sağlayıcı yoksa yeni alan gizli; eski statik içerik kalır | `assets/js/portal-feed.js:63`; boş canlı yayın başarısı gösterilmez |

Proje listeleme sonucu anlık durum kaydıdır. Yayın tablosunun bugün var olduğu, boş olduğu veya `public_content_items` nesnesinin eksik olduğu iddia edilmez. Kaynakta tablo adının kullanılması canlı şema kabulü değildir.

## Önerilen akış

Mevcut yönetim yazarı → `content_items` → sunucuda onaylanmış kamu projeksiyonu → ayrı anonim okuma sağlayıcısı → Stories okuyucusu.

Yönetim ekranı ve mevcut yetkileri korunur. Kamu sağlayıcısı yönetici oturumu, service/secret anahtar veya yazma yetkisi kullanmaz. Kamuya yalnız `id, title, summary, body, type, status, language, published_at` sunulur. Frontend alan süzgeci sunucu güvenliğinin yerine geçmez.

`security_invoker=true` bir görünümün alttaki RLS kurallarına uymasını sağlar; tek başına mevcut tabloya hangi sütun/işlem izinlerinin verildiğini çözmez. Mevcut izinleri görmeden otomatik VIEW/GRANT/REVOKE reçetesi uygulanmayacak. Güvenli projeksiyon mevcut yetkilerle sağlanamıyorsa ayrı yayın çıktısı/endpoint tasarlanır; mevcut Admin V3 izinleri bu görevin içinde değiştirilmez.

## Bu kapsamda yapılabilen ve yapılan

- Yönetim ile kamu okuyucusunun kaynak bağlantıları eşleştirildi.
- Canlı satırlara erişmeden proje durumu kontrol edildi.
- Kamu okuyucusunun bağlı olmadığı nokta ve eski statik sayfayla ilişkisi belirlendi.
- Ayrı sunucu işleri, kabul ölçütleri ve geri dönüş kararı yazıldı.
- Gelecek izole inceleme için yalnız metadata okuyan SQL hazırlandı; **çalıştırılmadı**: `docs/sql/content-publication-readonly-inspection.sql`.

Bu tur uygulama/şema değişmedi; yeni bir 69-test başarısı iddiası yok. Önceki yerel test ve sentetik tarayıcı sonuçları canlı DB kabulü yerine kullanılmadı.

## Ayrı sunucu/yetki işleri — uygulanmadı

| Sıra | İş | Kabul kanıtı |
|---|---|---|
| 1 | Pasiflik nedenini ve mevcut plan/limitleri kontrol et; yalnız ayrı yetkiyle izole staging'i etkinleştir | Staging `ACTIVE_HEALTHY`; ücretli işlem gerekmiyor olması ayrıca doğrulanır |
| 2 | İzole metadata incelemesi | İlgili tablolar/görünüm, sütunlar, türler, RLS, view seçenekleri, policy ve grants kaydı; gerçek içerik satırı okunmaz |
| 3 | Mevcut güvenliği koruyan kamu projeksiyonu | Yalnız yayımlanmış alanlar; draft/review/archived ve özel sütun/işlemler sunucudan reddedilir |
| 4 | Ayrı anonim sağlayıcı | Admin oturumu veya gizli anahtar yok; gerçek endpoint/read-only sorgu kabulü |
| 5 | Sentetik uçtan uca yayın | Yayımla → dilinde görünür; düzenle → yeni metin; yayından çek → görünmez; hata → başarı gibi gösterilmez |
| 6 | Diğer bölümler | Media/Projects/Partners/Academy için ayrı yayın yerleşimi ve veri sözleşmesi; Stories kabulü tüm portal kabulü sayılmaz |
| 7 | Geri dönüş | Yeni sağlayıcı bağlantısını kaldırınca kamu alanı kapanır; statik içerik ve mevcut yönetim yazarı çalışır; veri/yedek silinmez |

Ana projenin yeniden etkinleştirilmesi veya üzerinde herhangi bir değişiklik bu kayıtla yetkilendirilmiş değildir. Main yayını yapılmadı. Sunucu ve güvenlik değişiklikleri ayrı kalır.

## Teknik dayanaklar

6 Aralık 2026 tarihinde resmi Supabase changelog ve ilgili belgeler kontrol edildi:

- https://supabase.com/changelog.md
- https://supabase.com/docs/guides/api
- https://supabase.com/docs/guides/api/securing-your-api — erişim grant'leri ile satır politikaları ayrı katmanlardır.
- https://supabase.com/docs/guides/database/postgres/row-level-security — güvenli view ve `security_invoker` davranışı.

Bunlar mevcut projelerin izinlerini kanıtlamaz; uygulanacak tasarımın teknik dayanağıdır.
