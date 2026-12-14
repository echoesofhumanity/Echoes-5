# Academy ders metni bağlantısı — 14 Aralık 2026

Kapsam yalnız integration/commerce-v4124 kaynakları ve sentetik/taslak dersler. Main, Admin V3, sunucu, gerçek hesaplar ve kayıtlar değiştirilmedi. Yeni LMS veya sınıf motoru kurulmadı.

## Kaynak ve bütünlük

Kullanıcının önceki nihai içerik teslimi: echoes-academy-nihai-icerik-teslimi.zip, Library ID libfile_fde3_f-13517141c5508191b005603f01f841c9_7bb83a6d2e9881919cb8f989c590de9f, backing file_00000000eed8820a93c21fbeea5b3ed8, sürüm 0, 158712 bayt.
SHA-256: a94a10b96a485e9a7ef1a537c5e7e66b1815036a4d5ffadcb730423f8477f6b1.
Paketin SHA256.json listesindeki 89 dosyanın özeti doğrulandı. Paket kod olarak çalıştırılmadı. Öğrenciye yönelik projeksiyon yalnız ders kimliği, mevcut modül eşlemesi, dokuz dilde başlık ve mevcut yazılı metinleri içerir. Öğretmen rehberi, sınav cevap anahtarları, vaka doğru seçenekleri ve değerlendirme dosyaları repoya alınmadı. Okuma metnindeki öğretici açıklamalar korunur.

## Mevcut sayfalara bağlantı

- academy-program.html?program=conscious-parenting-child-safeguarding: mevcut program kartlarına taslak okuma bağlantısı eklenir.
- academy-learning-lab.html?program=conscious-parenting-child-safeguarding&materials=draft: mevcut okuma panelinde 32 ders seçimi ve metin gösterimi.
- 32 Türkçe metin ve ilk dersin diğer sekiz dilde metni var: toplam 40 metin sürümü. Diğer 31 dersin metin çevirileri bu pakette yok; seçilen dilde açık eksik durumu gösterilir, Türkçe geri dönüş yapılmaz.
- Dokuz dilde başlıklar ve durum açıklamaları; Arapça bölüm yönü RTL. Metin textContent ile gösterilir, içerikteki HTML çalıştırılmaz. Markdown işaretleri düz metin olarak korunur.
- Öğrenci taslağı, uzman incelemesi, kayıt/video/not/sertifika sınırları görünürdür. Gerçek video varmış gibi script metinleri oynatıcıya bağlanmadı.
- Eski lesson-01, ana program kataloğu ve diğer yedi program korunur. Bu ek yalnız doğru program parametresinde çalışır; okuma yüklemesi açık materials=draft parametresi ister.

## Kabul ve kalanlar

Beş yeni kontrollü yerel test: 32 dersin mevcut modüllere eşlenmesi; dokuz ilk metin ve eksik çeviri davranışı; yanlışlıkla yayın/kayıt/sertifika açılmasının ve fazladan öğrenci alanlarının reddi; Arapça okuma paneli; diğer programların korunması. Tam yerel regresyon 109 geçti / 0 başarısız; ayrı mevcut sınıf paketi 30 geçti / 0 başarısız. Bunlar gerçek tarayıcı kabulü değildir.

24 vaka, 32 haftalık ve 16 final sorusunun gerçek değerlendirme bağlantısı bu pakette tamamlanmadı. Öğrenciye cevap anahtarı vermeden sunucuda değerlendirme ayrıca gerekir. Eksik çeviriler, uzman/kaynak incelemesi, gerçek ders videoları, öğrenci/eğitmen yetkileri, kalıcı ilerleme ve Chrome/Safari/fiziksel cihaz kabulü açık. Bu çalışma müfredatın uzman onayı veya kamuya yayın kabulü değildir.

## Aynı gün — vaka ve soru metinlerinin mevcut alana bağlanması

Aynı doğrulanmış kaynak ZIP içinden yalnız soru kimliği, hafta, soru metni ve seçenekler alınarak 24 vaka, 32 haftalık ve 16 final sorusunun öğrenci görünümü eklendi. correct/feedback/critical ve diğer cevap anahtarı alanları projeksiyona alınmadı. Kaynak dosyalar repoya kopyalanmadı. Bu değişiklik yukarıdaki “bağlantı tamamlanmadı” kaydının yalnız **taslak soru içeriği gösterimi** kısmını ilerletir; gerçek değerlendirme hâlâ açık.

Mevcut Learning Lab alıştırma panelinde yalnız ilgili programın materials=draft yolunda, bu dersle ilgisiz eski örnek alıştırmanın kontrolleri gizlenir. Seçilen dersin haftasına göre üç vaka, dört haftalık ve iki final sorusu gösterilir; okuma seçimi değişince bunlar da değişir. Diğer sınıfların örnek motoru değiştirilmez. Sorular yalnız Türkçe kaynakta var; diğer sekiz dilde eksik metin durumu açık gösterilir ve Türkçe geri dönüş yapılmaz. Dokuz dilde panel başlıkları ve sınır açıklaması vardır.

Bu görünüm salt okunur. Yanıt toplamaz, not vermez, ilerleme kaydetmez, sertifika üretmez. Öğrenciye gönderim/değerlendirme tamamlandı mesajı vermez. Sunucuda kimlik, ders kaydı ve deneme yetkisi doğrulanmadan; cevap anahtarları korunan alanda tutulmadan; idempotent yanıt teslimi ve eğitmen değerlendirmesi bağlanmadan gerçek sınav açılmaz. Yeni tablo/politika/hesap veya sunucu işlemi yapılmadı.

Üç yeni yerel kontrol: sekiz haftanın soru dağılımı; anahtar ve yanlış değerlendirme aktivasyonu reddi; mevcut alıştırma alanının seçilen ders haftasına bağlanması. Tam yerel regresyon 112 geçti / 0 başarısız; ayrı sınıf paketi 30 geçti / 0 başarısız. Gerçek tarayıcı kabulü değildir.
