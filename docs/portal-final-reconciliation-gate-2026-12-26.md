# Echoes-5 — bütünleşik kabul ve güvenli entegrasyon adayı
26 Aralık 2026. Kaynakların birleştirilmesi **canlıya geçiş değildir**.

## Koruma ve eşitleme
- Main: `82bf6342f65b5720b8c38482a56e1e5a9c298310`; eski yedeği `backup/pre-final-main-20261221-82bf634` aynı commit.
- Önceki entegrasyon: `4d59f89434178a13907562a29ef152cc1445f673`; yeni sabit kaynak yedeği `backup/pre-reconcile-final-20261226-4d59f89`.
- Özel v38 kabulüne karşılık gelen test dalı: `4e895e098e2c67b0fe3491cb89fcb9accd726610`; yeni yedek `backup/pre-reconcile-test-20261226-4e895e0`.
- Test ağacında eksik olan 36 TV dosyası (oynatıcı, test yayın dosyası, HLS ve lisansı, kontrol paneli, sunucu, testler ve belgeler) mevcut final entegrasyon ve Main'de birebir aynı blob SHA'larına sahiptir. Aday ağacın tabanı final entegrasyon; yalnız testte yeni/değişen 97 dosya üstüne taşınır. **Hiçbir Main veya final entegrasyon dosyası silinmez.** 36 TV blob'u aynen korunur, hiçbir gerçek TV bağlantısı veya yayın ayarı değiştirilmez.
- Adayın iki commit ebeveyni mevcut test ve önceki final entegrasyondur. Eski üç dalın uçları değiştirilmez. Kaynak üzerinden geri dönüş için doğrulanmış SHA'lar kullanılır; veritabanı geri yüklemesi veya canlı dağıtım bu işlem değildir.
- Özel Site v38 kaynağı ve dağıtımı aynen bırakılır. GitHub staging config'leri kapalı/boş key, özel Site'nin aktif config'leri aday ağacına kopyalanmaz. Üretim sağlayıcı/kimlik bilgileri, staging verileri veya izinleri taşınmaz. Gerçek ödeme, haberleşme, canlı yayın ve harici dosya teslimi açılmaz.

## Ölçülebilir kabul
- 38/38 envanter alanı ve 80/80 kaynak referansı aday ağacında var. Bu kontrol kaynak varlığı içindir, işlevsel nihai kabul değildir.
- 80/80 ortak oturum Node testi yeniden çalıştırıldı (sentetik mock cevaplar). TV sunucusunda 16/16 çevrimdışı Python API kabulü başarılı; 16 Python kaynağı birebir Git blob özetiyle doğrulandı. Tarayıcı video çözme, gerçek TV akışı, gerçek Auth işlemleri ve bütün fiziksel cihaz kabulü bu testlerin dışında.
- Önceki SQL/HTTP/rol testleri mevcut belgelerde saklıdır; sebepsiz yeniden yapılmaz. Tam 38 satır, önceki kanıtlar ve açık kapılar eşlik eden JSON'da kayıtlıdır. Önceki ilerleme envanteri tarihsel kayıt olarak korunur.
- 27 alan ortak oturumda staging işletim yüzeyine bağlı. 6 alan kısmi: P21–P25 özel editoryal onay/takvim/okuyucu; P38 ortak profil mevcut ama identity_admin akışı ayrı. 5 alanın mevcut kalıcı işletim ekranı ayrı: P04 Projects, P06 vatandaşlık, P07–P09 korumalı yardım. Bu sınıflama kapsam sayımıdır; hiçbir alan bu adımda tam nihai kabul edilmiş sayılmaz.

## Sonlu çıkış kapıları
1. Eksik ortak oturum istisnalarını mevcut yetkilendirme ve kalıcı sunucu sözleşmelerini yeniden kullanarak tamamla: Projects, vatandaşlık, üç korunan yardım kanalı, özel editoryal iş akışı, P38 rol yönetimi. Kişisel veri, gerçek vakalar, yayın, ödeme ve harici dosya hizmetleri kapalı. Her yeni bağlama için çapraz kapsam reddi, rol iptali, işlem yeniden deneme, bağımsız onay ve sentetik pozitif test.
2. 38 satırın bütünleşik sentetik kabulü; gerekli özgün test kullanıcıları ve fiziksel Android kontrolü. Büyük dosya/gerçek yayın/harici bağlantı gibi sonraki kapıları ayrı göster. Kullanıcıdan her modül için ayrı tekrar isteme; tek yetki temelli kabul listesi.
3. Aday ağacını tekrar doğrula: Main ve final entegrasyonda silinen dosya yok, TV/Main ve mevcut Admin V3 korunmuş, ortak menü ve 9 dil/RTL, ana portal güzergâhları, test config'leri kapalı. Geri dönüş SHA'ları güncel, üretim veritabanı ve sağlayıcı aktivasyonu ayrı planlanmış.
4. Kullanıcının nihai Main entegrasyon onayı; yalnız onaylı adayın kontrollü aktarımı ve yayın öncesi denetim. Geri dönüş aşamasını seç: Main kaynak ağacı, önceki dağıtım, işlem verisi etkilenmişse ayrı onaylanmış veri planı.
5. Çerez/gizlilik politikası ve dış sunucu (Oracle TV/Radio, canlı ders, güvenli medya/teslim) bağlantıları için hizmet bazında güvenli aktivasyon. Gerçek kullanım bu kapılar kapatılmadan ilan edilmez.
