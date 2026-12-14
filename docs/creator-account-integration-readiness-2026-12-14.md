# Creator / admin hesap bağlantısı — 14 Aralık 2026

Durum: entegrasyon dalında hazırlık; gerçek portal bağlantısı uygulanmadı. Ana proje, Main ve Admin V3 değiştirilmedi.

## Kaynakta doğrulanan fark

| Alan | Mevcut kaynak | Entegrasyonda gereken |
|---|---|---|
| Creator kimliği | `creator-portal.html`: getUser ile doğrulanmış kullanıcı, kendi başvuruları | Mevcut kişisel portal hesabının doğrulanmış kullanıcı ID’si; test e-postası taşınmaz |
| Editör kimliği | `creator-editor.html`: `creator_editor_members.active` kontrolü | İçerik incelemesiyle görevlendirilmiş adminin kendi kullanıcı ID’siyle ayrı editör yetkisi |
| Admin yetkisi | `admin/admin-auth.js`: `is_admin` RPC kontrolü | Admin olmakla editör görevinin eşlemesi sunucuda açıkça tanımlanmalı; arayüzde admin görünmek yetmez |
| Yayın | Eski Creator editör arayüzünde yayın kapalı; ayrı staging akışında üç RPC var | Gerçek sunucu şeması/izinleri incelenerek onay ve yayın ayrı tutulmalı; staging RPC adını değiştirmek tek başına entegrasyon değildir |
| Dosyalar | Yeni staging bucket private ve sentetik | Test bucket veya dosyaları gerçek eser alanına taşınmaz; gerçek depolama erişim politikası ayrıca doğrulanır |

Tüm adminlerin otomatik olarak editör yapılacağı varsayılmadı. Mevcut sunucu rol eşlemesi, Auth kullanıcılarının proje bağı ve izin şeması doğrulanmadan gerçek hesaplara yeni erişim verilmez. Yeni Creator kayıt süreci ve gerçek başvuru uygunluğu da sentetik can_submit üyeliğiyle aynı kabul edilmez.

## Bu turda tamamlanan kod düzeltmesi

`staging-creator/client.js` oturum nesil kontrolü kullanır. Çıkış yerel kimliği ağ yanıtını beklemeden kapatır. Önceki giriş, kimlik doğrulama, veri gövdesi veya HTTP 401 yanıtı geç gelirse yeni oturumu kuramaz, değiştiremez veya silemez. Bekleyen özel yanıtlar eski oturumdan ekrana aktarılmaz. Token hâlâ yalnız bellekte tutulur; yeni kalıcı oturum/anahtar/hesap oluşturulmadı.

Dört kontrollü taşıma testi bu gecikme senaryolarını doğrular. Tam yerel regresyon yeniden çalıştırıldı: 96 geçti, 0 başarısız (önceki 92 + dört yeni test). Bunlar gerçek tarayıcı kabulü değildir. Üretici test sayfasındaki eski dosya kabul açıklaması, gerçek TXT kanıtına ve açık kalan editör/diğer türler sınırına göre düzeltildi.

## Açık kabul kapıları

1. Bağımsız editör gerçek oturumuyla özel dosya indirme; giriş yapmış yetkisiz rolün gerçek HTTP reddi.
2. Kalan dosya türleri/boyut sınırları ve dokuz dilde gerçek kullanıcı arayüzü; fiziksel cihaz ve Safari.
3. Gerçek hesap/rol ve yayın şeması bağlantısı, açık Main onayı sonrası ayrı sunucu uygulama adımı. Üretim yetkileri bu turda değiştirilmedi.

Geçici önizleme durması ve tarayıcı erişim engeli kabulü bloke ediyor. Bu engel giderilmiş gösterilmez; özel test yayınının erişimi genişletilmez. Ortak admin hesabı veya ortak şifre tasarlanmaz.
