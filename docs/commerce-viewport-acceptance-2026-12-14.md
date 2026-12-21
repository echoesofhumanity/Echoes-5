# Commerce vitrin dil ve düzen kabulü


## 14 Aralık — vitrin dokuz dil / iki genişlik tarayıcı kabulü

Cloud Chrome’da güncel integration/commerce-v4124 kaynağının Echoes Market (5 kart) ve Echoes Collection (4 kart) görünümleri EN/TR/RU/DE/ES/FR/PT/ZH/AR dillerinde sınandı. 2 görünüm × 2 CSS iframe genişliği × 9 dil = 36 düzen kontrolü. 390 px çerçevede 375 px, 1440 px çerçevede 1425 px içerik genişliği (15 px dikey kaydırma çubuğu); her ölçümde scrollWidth içerik genişliğine eşitti, yatay sayfa taşması yoktu. Dil ve RTL/LTR DOM öznitelikleri doğru; ürün sayısı korunuyordu. Arapça mobil ürün ayrıntısı 320 px genişlikte yatay taşmadan dikey kaydırıldı ve kapatıldı. Arapça mobil görünüm ayrıca ekran görüntüsünde incelendi. Lacivert/turkuaz atmosfer ve yeni marka adları korundu.

Bulunan/düzeltilen hata: satışa kapalı Living Blueprint kartının sepet düğmesi pasifken ayrıntı düğmesi aktif görünüyordu. addCartLine işlemi zaten currentPublication kontrolüyle reddediyordu; yetki aşımı veya tamamlanan satın alma değildi. cartControls yenilemesi aynı kontrolü düğme disabled durumu ve dokuz dilli mevcut unavailable mesajıyla eşitledi. Gerçek Arapça mobil tarayıcıda kapalı ürün pasif/mesajlı, izinli DEMO Digital PDF düğmesi aktif doğrulandı. 129 yerel regresyon yeniden geçti / 0 hata.

Bu 36 kontrol, eski sentetik vitrin katmanının düzen/dil kabulüdür; yeni sunucuya bağlı staging-commerce formunun kabulüyle karıştırılmaz. Yeni staging paneli halen Türkçe; 9 dilde sunucu işlem ekranı açık iştir. Kullanılabilir tarayıcı Cloud Chrome; fiziksel Android/iPhone ve Safari/WebKit doğrulanmadı. CSS genişlik testi gerçek cihaz testi değildir. Bütün çevirilerin editoryal redaksiyonu da bu sayıya dahil değildir. Ölçümler: commerce-viewport-acceptance-2026-12-14.json. Main/Oracle/Admin V3/ücretli kaynak değişmedi.
