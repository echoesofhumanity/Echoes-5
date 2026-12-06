# İzole staging yeniden etkinleştirme ve içerik metadata kabulü

6 Aralık 2026 · Uygulama tabanı: `7137d181bc125eb5478cb700c68a7b34390e2c73`.

## Kullanıcı yetkisi ve uygulanan işlem

Kullanıcı, yalnız izole staging'in ücretsiz koşullarla, veri silme/taşıma, yedekten tarih/dosya seçerek geri yükleme veya güvenlik değişikliği olmadan yeniden etkinleştirilmesine açık izin verdi. Ana proje kapsam dışında kaldı.

- Hedef: `echoes-response-staging` / `ymxpbkviadypsvahrqwt`.
- Organizasyon metadata kontrolü: `plan=free`, `tier=tier_free`.
- Supabase'in duraklatılmış proje için standart Resume işlemi, sağlayıcının adlandırmasıyla `POST /v1/projects/{ref}/restore`, bir kez çağrıldı. Ayrı yedek veya geri dönüş tarihi parametresi kullanılmadı; yeni proje/plan/ücret onayı oluşturulmadı.
- İstek başarılı döndü. Sonraki durumlar `COMING_UP` → `RESTORING` → **`ACTIVE_HEALTHY`** olarak gözlendi.
- Son proje listesi ana `Echoes of Humanity / nlawhidxubnmoxtcxbiq` projesini **`INACTIVE`** gösterdi; ona yeniden etkinleştirme uygulanmadı.

Platformun Resume mekanizmasının iç depolama uygulaması hakkında “hiç restore yapılmadı” iddiası kurulmaz. Kullanıcı tarafından yönetilen bir yedek dosyası/tarih seçimi, yeni ortama veri taşıma veya uygulama düzeyinde veri değiştirme yapılmadı.

## Salt okunur metadata sonucu

Yalnız staging üzerinde tek SELECT çalıştırıldı. Kaynaklar `pg_class/pg_namespace`, `information_schema.columns`, tablo/sütun grant metadatası ve `pg_policies` idi. Filtre yalnız `public.content_items` ve `public.public_content_items` adlarını kapsadı. İçerik, auth kullanıcıları, sipariş, EC defteri veya dosya satırları sorgulanmadı.

| Kontrol | Sonuç |
|---|---|
| public şemasında ilgili relation nesneleri | 0 |
| Bu nesnelere ait sütun metadatası | 0 |
| İlgili nesnelerin tablo/sütun grant metadatası | 0 |
| public.content_items politika metadatası | 0 |

**Sonuç:** İstenen iki içerik nesnesi bu izole projenin public şemasında bulunmuyor. Bu, ana projenin içeriklerinin varlığı/yokluğu veya kaybolduğu hakkında kanıt değildir. Ana şema incelenmedi. Staging'in başlangıçta ana içerik modelinin birebir kopyası olduğu varsayılmadı.

## Sonraki somut iş ve yetki sınırı

İçerik bağlantısı için bu izole ortamda iki yeni nesne ve ayrı anonim okuyucu gerekecek:

1. Admin V3 kaynak modelinin alanlarıyla uyumlu, yalnız sentetik test içeriklerini tutan `content_items` modeli.
2. Yalnız onaylı/yayımlanmış okuyucu alanlarını sunan `public_content_items` projeksiyonu.
3. Mevcut nesnelerin yetkilerine dokunmadan bu yeni nesneler için inceleme/yayın ve anonim okuma sınırlarının tasarlanması ve negatif testleri.
4. Ayrı staging okuyucusu üzerinden sentetik yayımla/düzenle/yayından çek, dil, hata ve özel alan ret kabulü.

Bu şema/izin paketi **henüz uygulanmadı**. Yeniden etkinleştirme izni, yeni RLS/grant veya yayın yetkileri için otomatik yetki sayılmadı. Önce somut değişiklik paketi ve testleri hazırlanmalı; uygulanması ayrı açık kapsam onayı gerektirir. Ana veriler kopyalanmayacak; üretimden veri çekilmeyecek. Admin V3 dosyaları değişmeyecek.

## Veri koruma sınırı

Bu işlemde uygulama verisi silinmedi, sıfırlanmadı, taşınmadı veya yazılmadı. Güvenlik/ağ/erişim ayarı değiştirilmedi; mevcut yedekler açılmadı. Bununla birlikte içerik satırları ve yedekler incelenmediğinden tüm verilerin eksiksizliği ya da geri yüklenebilirliği sertifikalandırılmaz.

Staging şu anda etkin bırakıldı. Ana proje ve Main yayını korunuyor. Mevcut yerel 74-test sonucu yalnız frontend/sentetik kapsamı temsil eder; yeni gerçek yayın bağlantısı başarısı diye sunulmaz.

## Resmi teknik dayanaklar

- https://supabase.com/docs/guides/platform/free-project-pausing — Resume project ve veri/yapılandırma durumunun korunması.
- https://supabase.com/docs/reference/api/v1-restore-a-project — sağlayıcının proje Resume endpoint adlandırması.

Bu belgeler platform davranışını açıklar; kullanıcının gerçek veri satırlarının test edildiği anlamına gelmez.
