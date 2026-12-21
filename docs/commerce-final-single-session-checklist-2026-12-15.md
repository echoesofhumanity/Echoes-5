# Commerce: kalan kabul ve tek oturum planı

15 Aralık 2026. Yalnız integration/commerce-v4124 ve izole sentetik staging. Kullanıcının talimatıyla Google/ChatGPT giriş denemeleri durduruldu. Şifre/kod istenmedi, güvenlik ayarları değiştirilmedi. Main entegrasyon yetkisi bu aşama için kullanılmaz; ayrıca açık onay beklenir.

## Bu aşamada tamamlanan, giriş gerektirmeyen iş

Yeni UI fixture regresyonları iki mevcut hatayı önce başarısız olarak üretti: yenileme sonunda genel düğme kilidinin açılması sunucunun pasif bıraktığı indirme düğmesini etkinleştiriyordu; çıkıştan sonra geciken yenileme hatası yeni ekran mesajını ezebiliyordu. Düğmelerin kendi disabled durumları korunur; eski oturumun yenileme sonucu/hatası/kilit açması epoch kontrolünden geçmeden uygulanmaz. Eski giriş isteğinin finally bloğu da yeni giriş formunu temizleyemez. Çıkış, kendi formundaki şifreyi temizler ve eski UI referanslarını bırakır.

Üç yeni regresyon geçti: sunucu pasif indirme düğmesi; çıkıştan sonra geciken yenileme hatası; çıkıştan sonra tamamlanan eski girişin sonraki forma müdahale etmemesi. Dil değişimiyle miktar/ülke ve belirsiz işlem kimliğinin korunması testleri de geçer. Tam yerel sonuç **137 başarılı / 0 başarısız**. Fixture testleri gerçek Auth/HTTP/CDN/tarayıcı testinin yerine geçmez.

Bu UI değişikliği henüz kalıcı özel Sites yayınına aktarılmadı. Son doğrulanmış özel yayın source commit'i 3ae1435884296ee8d065b39fa13d778707167a43; yayın başarılı, erişim kapısının arkasındaki güncel uygulama kabulü bekliyor. Özel erişim genişletilmeyecek ve kapı atlanmayacak.

## Son oturumda yapılacaklar

| Sıra | Kontrol | Önceki kanıt ve kalan kapsam |
| --- | --- | --- |
| 1 | Son dal sürümünü mevcut özel test yayınına aktar | Yayın yetkisi önceki izole kapsamda; sahibine özel erişim korunur. Son UI düzeltmesi henüz yayımlanmadı. |
| 2 | Sahibin normal erişimini ve iki sentetik hesabı hazırla | Google/ChatGPT girişi durduruldu. Kullanıcı hazır olduğunda resmî ekranda kendi doğrulamasını yapar; şifre/kod kaydı yapılmaz. |
| 3 | Editör ve aktif kütüphanenin 9 dil / RTL kabulü | Gerçek müşteri geçmişi/boş kütüphane 18 CSS görünüm kontrolü geçti. Dolu kütüphane ve bağımsız editörün yeni dil sürümü açık. |
| 4 | Korunan dosya / iade ve belirsiz istek tekrarı | Gerçek tam/kısmi iade ve eski Edge indirme düğmesinin 403 reddi geçti. Yeni UI ile son kontrol ve gerçek ağ kesintisinde aynı request tekrarının kabulü açık. Önceki doğrudan Storage URL önbelleğinin sona ermesi ayrıca ölçülmedi. |
| 5 | Stok ve cihaz kapsamını kapat | İki gerçek sekmede son stok için tek kazanan görüldü; kazanan rezervasyon iptal edildi. HTTP zaman aralığı örtüşmesi/yük kanıtı ve fiziksel Safari/iPhone testi açık. CSS genişlik testi fiziksel cihaz sayılmaz. |
| 6 | Tek nihai kabul raporu ve Main kararı | Başarılı/bekleyen/engelli ayrımı, test verisi muhasebesi ve geri dönüş planı. Tüm koşullar sağlanmadan hazır iddiası veya Main entegrasyonu yok. |

## Ayrı tutulacak işler

Üretim hesabı/RBAC açılımı, gerçek ürün/içerik ve dosya operasyonları, gerçek ödeme/iade sağlayıcısı, kargo/depo bağlantısı ve alan adı yayını bu sentetik kabulün kanıtı değildir. Bunlar sunucu/üretim kurulumu olarak ayrıca değerlendirilir. Oracle, Admin V3, mevcut yedekler ve gerçek kullanıcı verileri kapsam dışıdır.

## Son ilerleme — giriş denenmeden

Mevcut owner-only Site sürüm 2 ve sıfır dış ziyaretçi kapsamı yeniden okundu. Kaynak açma yardımcısı git.chatgpt-team.site üzerinde TLS doğrulamasını `self-signed certificate in certificate chain` hatasıyla durdurdu. Sertifika doğrulaması kapatılmadı, CA/güvenlik ayarı değiştirilmedi, tarayıcı girişi denenmedi. Kaynak açılamadığı için yeni paket veya yayın başlatılmadı; son çalışan özel yayın değişmedi. Bu bağlantı engeli kullanıcı şifresiyle çözülecek bir adım değildir.

İki yeni yerel UI testiyle toplam **139 kontrol başarılı / 0 hata**: dokuz dilde beş editör işleminin (approve/receive/settle restock=true/settle restock=false/settle_full) sabit sipariş, sürüm, satır ve stok kararını koruması; iki girişli dolu kütüphanede aktif/pasif indirme durumunun dil değişimi ve yenilemeler boyunca korunması. Testlerde yalnız açıkça sentetik bellekiçi adapter kullanılır; gerçek Auth, yetki, dosya indirme veya yeni tarayıcı kabulü değildir. Bu aşamada uygulama kodu ve sunucu kayıtları değiştirilmedi.

Kalanlar değişmedi: doğrulanmış kaynak bağlantısı sağlanınca özel yayını güncelleme; kullanıcı hazırken normal giriş; editör/dolu kütüphane son gerçek tarayıcı kabulü; ağ kesintisi/önbellek/cihaz kapsamı; nihai rapor ve ayrıca Main onayı. Google güvenlik uyarıları nedeniyle otomatik giriş denemeleri kapalı tutulur.


## 15 Aralık — aktarım engeli kapandı, özel yayın güncellendi

Kök neden: Git sistem sertifika deposunu kullanırken ortamın zaten sağladığı proxy CA paketi kullanılmıyordu. CODEX_PROXY_CERT, SSL_CERT_FILE ve NODE_EXTRA_CA_CERTS aynı mevcut paketi gösteriyordu. Yalnız ilgili Git/Sites komutuna GIT_SSL_CAINFO ile bu mevcut paket verildi; doğrulanmış TLS bağlantısı başarılı oldu. Sertifika doğrulaması kapatılmadı, yeni sertifika eklenmedi, git/system/global güvenlik ayarı değiştirilmedi. Google/ChatGPT giriş denemesi yapılmadı. Önceki TLS engeli kaydı bu doğrulanmış komut bazlı çözümle kapanmıştır.

Mevcut owner-only Site yeniden okundu; aynı proje ve kapalı erişim korundu. Güncel integration/commerce-v4124 kaynakları ile app.js/client.js/i18n.js/index.html baytları karşılaştırıldı ve eşleşti. Son UI düzeltmesi önceki özel kaynağa aktarıldı.

- Site source commit: 569c846ababdf8624e25dd05928348ab0a8795af
- deployment_id: appgdep_6b2097f70ce0819187aecc0cee3f5c6c
- version_id: appgprj_6b1ed5c7d9f48191b6d7b6f7047e2175~appgver_966baae45ca4819197a3d734c420ec82
- Native sonuç: succeeded
- Adres: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site

Yayın güncellemesi doğrulandı; erişim kapısının arkasındaki son sürüm bu aşamada tarayıcıyla açılmadı. Önceki 139 başarılı otomatik kontrol, yeni gerçek tarayıcı kabulü olarak sunulmaz. Kalan listede özel yayını güncelleme adımı kapandı; kullanıcının son aşamada normal girişe hazır olması, editör/aktif kütüphane tarayıcı kabulü, ağ/önbellek/gerçek cihaz sınırları ve nihai Main kararı açık. Main/Oracle/Admin V3/gerçek veriler değiştirilmedi.
