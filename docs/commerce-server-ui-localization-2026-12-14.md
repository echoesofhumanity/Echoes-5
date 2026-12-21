# Sunucu commerce arayüzü dil desteği


## 14 Aralık — sunucu commerce arayüzünün dokuz dile hazırlanması

staging-commerce giriş, sepet, bakiye, sipariş, kütüphane, bağımsız inceleme, teslim/iadeler, günlük ve durum/hata metinleri EN/TR/RU/DE/ES/FR/PT/ZH/AR sözlüklerine bağlandı. Marka ve sunucudan gelen ürün/üretici içeriği çevrilmedi; test iade gerekçeleri özgün sentetik veri olarak korunur. Dil tercihi echoes.language ile saklanır; geçersiz tercih İngilizce başlangıç verir, eksik anahtar sessiz Türkçe fallback üretmez. Arapça RTL; e-posta/şifre giriş yönü LTR korunur.

Dil değişimi mevcut doğrulanmış snapshot/kütüphane görünümünü yeniden çizer; yeni Auth/RPC veya mutasyon çağırmaz. Miktarlar ve ülke korunur. Bekleyen işlemin nesnesi/istek kimliği/verisi dil değişiminde değiştirilmez. Kimlik, cüzdan, fiyat, stok, iade yetkisi, korumalı Edge indirmesi ve API adaptörü değişmedi. Genel kullanıcı hata metni çevrilir; varsa HTTP durum kodu görünür.

Beş yeni otomatik kontrol: dokuz sözlüğün tüm kullanılan anahtar/durum ve parametreleri; locale-only saklama/geçersiz tercih; tarayıcı saklama engeli; UI fixture üzerinde miktar/ülke ve sıfır ek RPC; belirsiz işlem kimliği/verisinin dil değişimi sonrası tekrarında aynılığı. Fixture kontrolleri gerçek Auth/veritabanı kabulü değildir. Tam yerel regresyon 134 geçti / 0 hata.

Cloud Chrome gerçek giriş sayfasında 9 dil × 2 CSS genişlik = 18 kontrol: 390/1440 px içerik ve scrollWidth eşit, tüm dillerde yerelleşmiş e-posta/şifre/düğme, giriş düğmesi etkin, Arapçada rtl; yatay taşma yok. Henüz giriş yapılmadı ve gerçek hesaba bağlı sipariş/inceleme ekranları yeni dil sürümüyle tarayıcıda doğrulanmadı. Bu 18 giriş düzen kontrolü giriş sonrası 18 işlem kabulü olarak sunulmaz. Yeni sürüm için tek sentetik hesap girişi sonrası mevcut sipariş/geçmiş görünümüyle devam edilebilir; yeni para işlemi gerekmez.

Fiziksel Safari/Chrome cihazı ve kapsamlı dil redaksiyonu açık. Main/Oracle/Admin V3/gerçek veri/güvenlik ayarı/ücretli kaynak değişmedi.


## Gerçek müşteri oturumuyla dil kabulü

14 Aralık: mevcut sentetik müşteri girişi gerçek sunucuda doğrulandı. Giriş sonrası sepet/bakiye, iki iade edilmiş sipariş, dokuz EC günlük satırı ve boş dijital kütüphane dokuz dilde 390/1440 px CSS çerçevede sınandı: 18 kontrol geçti. İçerik genişlikleri 375/1425 px; scrollWidth aynı, yatay taşma yok. Arapça rtl, diğer diller ltr. Academy miktarı 2 ve ülke GB bütün dil/genişlik geçişlerinde korundu. Bakiye her durumda 100000 EC, sipariş sayısı 2 ve günlük sayısı 9 kaldı. Üretici hesabında bağımsız inceleme paneli her dilde gizli kaldı. Yeni sipariş/ödeme/iade oluşturulmadı. Sonunda miktar 0, ülke TR, dil TR geri seçildi; oturum açık tutuldu.

Bu kabul müşteri görünümünün gerçek verili çeviri/düzen kontrolüdür. Bağımsız editörün yeni dil sürümündeki paneli, dolu aktif kütüphane/indirme ekranı ve yeni işlem durumlarının her dilde gerçek tarayıcı kabulü ayrıca açık. Fiziksel Safari/iPhone doğrulanmadı. Önceki 134 otomatik test değişmeyen kaynakla bu tur tekrar çalıştırılmış sayılmaz. Main değişmedi.
