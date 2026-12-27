# Echoes-5 — açılışa bir hafta kala sonlu kapanış planı
27 Aralık 2026 · hedef açılış yaklaşık 3 Ocak 2027. Aşağıdaki tarih aralıkları çalışma hedefidir, üretim hazır garantisi veya canlıya geçiş yetkisi değildir.

## Tekrar açılmayacak kanıtlar
- 38/38 ortak oturum bağlantısı: docs/stage-final-common-session-2026-12-26.md. 38/38 nihai işlevsel kabul değildir.
- Üretici profili, Collection sentetik fiziksel ürün onayı/kataloğa aktarım/yayın ve geri çekme, Market sentetik dijital ürün onayı/satış ve teslim kapalı, bölüm yönetici atamaları ve güvenli varsayılan: docs/stage-producer-collection-android-2026-12-26.md.
- P11 gerçek Android kodsuz dosya/kategori/taslak/düzeltme/bağımsız onay/hazırlama: docs/stage-academy-p11-android-2026-12-27.md. P36/P37 ortak altyapısının bu iş akışına ilişkin kanıtıdır; tüm kanal ve teslim işlevlerinin kabulü değildir.
- 109/109 Node mock testi, 16/16 çevrimdışı TV testi ve önceki 62 gerçek oturumsuz HTTP; gerçek PostgreSQL rollback kabulü ve geçmiş commerce tarayıcı kanıtları. Sadece değişen/eksik kapsamı tekrar çalıştır.

## Sıralı kapanış kapıları
1. 27–28 Aralık hedefi: işlevsel kabul. Açık alanları 38 satırdan kanıt türüne göre birleştir. P04 Projects owner/reviewer + sentetik kamu projeksiyonu ve geri çekme; P01–03 kurumsal kapsam/okuyucu; P05–09 gönüllü, vatandaşlık ve korunan yardım; P10–15 eğitim katalog/öğrenci teslimi ve yetki; P16–25 medya/özel editoryal; P29–30 commerce/entitlement eski pozitif ve güvenlik kanıtları; P31–35 civic; P38 hesap/profil. Ortak CMS P11 iş akışını her kanalda yeniden elle yürütme. Farklı adaptörleri ve güvenlik sınırlarını hedefle. Kimlik/yetki değişimi, dış hizmet, gerçek para veya gerçek kişi verisi için ayrı onay. Her test için belirli beklenen sonuç, geçiş veya açık blokaj; başarılı test tekrarı yok. Bugünkü ilk blok: Projects staging kaydı henüz yok, mevcut yetkili kullanıcıyla gerçek Android taslak/gönderim ve bağımsız reviewer akışı.
2. 28–29 Aralık hedefi: güvenlik/kalite. Son otomatik regresyon, 9 dil/RTL ve mobil gezinme, koşullu yetki/rol reddi, P11 onay notu zorunluluğunun görünürlüğü, kalan ücretsiz parola güvenliği riski. Ücretli hizmet yok. Tam kabul edilemeyen alanı görünür ve devre dışı tut.
3. 29–30 Aralık hedefi: Main preflight. GitHub Pages yayın kaynağını doğrula, Main/yedek/aday uçları ve kayıp dosya olmadığını yeniden karşılaştır, TV/Admin V3 korunması, config ve veri izolasyonu, üretim geri dönüş planı. Main için açık nihai kullanıcı onayı olmadan yazma. Kaynak aktarımı tek başına canlı backend aktivasyonu değildir.
4. 30–31 Aralık hedefi: çerez/gizlilik, 9 dil ve gerçek dış kaynak envanteri. Gerekli ve isteğe bağlı işlevleri ayrıştır; ret ve geri çekme; mevcut sepet/veri korunur.
5. 31 Aralık–2 Ocak hedefi: dış hizmetler (Oracle TV/Radio, canlı Academy/toplantı, korunan dosya teslimi, EC gerçek işlem, dış sosyal platform). Mevcut ücretsiz kapasite, güvenli bağlantı ve ayrı yetkiler. Hazır olmayan hizmeti açıkça kapalı bırak; test hesabı, anahtar veya sentetik kayıt üretime taşınmaz.
6. Açılış öncesi: alan adı/HTTPS ve arama hazırlanması; gerçek içerik ve yetkili hesapların kontrollü eklenmesi, son yayın kontrolü, geri dönüş ve açık kalan kalemlerin beyanı. Dış hizmetlerin hazır olmadığı durumda açılış kapsamı kullanıcı ile ayrıca kararlaştırılmalı; test başarısı gerçek hizmet garantisi değildir.

## Çalışma disiplini
Tek işlem → test → commit → doğrulama. Geçmiş başarılı kanıtları koru. Kullanıcıdan yalnız gerçek oturum/Android ve zorunlu yetki kararı için gereken en az sayıda işlem iste. Başarısızlıkta önce kök nedeni incele; gereksiz tekrar yok. Üretim verisi, Main, mevcut yedek ve dış sunucular bu planın kaydıyla değiştirilmez.
