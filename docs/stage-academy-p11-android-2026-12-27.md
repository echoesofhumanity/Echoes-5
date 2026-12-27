# Echoes-5 — Academy P11 Android kodsuz içerik kabulü
27 Aralık 2026 · özel owner-only Site v42 · izole sentetik staging. Main/canlı yayın yok.

- Gerçek yetkili mobil yayıncı ile P11 Türkçe Echoes Test Eğitim kategorisi oluşturuldu; etkin v1.
- Ayrı editör hesabıyla 306 bayt UTF-8 sentetik TXT yüklendi. `media.reserve` v1 → `media.confirm` v2. Kaydedilen SHA-256 yerel hazırlanan dosyanın özetiyle eşleşti; özel bucket içinde nesne kaydı mevcut, dosya doğru sahibine ve P11'e ait. Sunucu dosyasının ham baytları tekrar indirilmedi; tarama veya güvenli gerçek teslim kabulü değildir.
- İçerik kayıt geçmişi gerçek Android ve salt okunur DB ile doğrulandı: create v1 (sahip), submit v2 (sahip), return v3 (ayrı yayıncı), save v4 (sahip), submit v5 (sahip), approve v6 (ayrı yayıncı), publish/prepare v7 (ayrı yayıncı). İlk taslak dosyasızdı, düzeltmede dosya ilişkilendirildi ve onaylı kaynak v5. Son durumda ready v7, rights true, bir doğrulanmış özel dosya bağlı, public projection yok. Kayıt ve dosya test ortamında bırakıldı, üretime taşınmaz.
- Onay notu sunucuda zorunlu; ekranda yalnız 'Not' yazdığı için zorunluluk ilk denemede anlaşılmadı. Bu kullanılabilirlik iyileştirmesi bekliyor; kullanıcı notu ekleyerek başarıyla onayladı. İlk dosya ilişkilendirme eksikliği bağımsız düzeltme süreciyle giderildi.

Bu kabul ortak CMS'nin P11 temsilî gerçek dosya/kategori/taslak/düzeltme/bağımsız onay/hazırlama zincirini doğrular; tüm kanalları, öğrenci ders bağlama, gerçek dosya dağıtımı, büyük medya veya dış sunucu bağlantısını doğrulamaz. P11 restricted; yayınlama eylemi canlı kamu yayını oluşturmaz. Main ve üretim veritabanı değişmedi.
