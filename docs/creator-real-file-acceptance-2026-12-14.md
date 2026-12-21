# Gerçek özel dosya kabulü — 14 Aralık 2026

Kapsam: yalnız ymxpbkviadypsvahrqwt izole staging, sentetik üretici hesabı ve eoh-stage-creator-synthetic özel bucket. Main, ana proje, Oracle, Admin V3, mevcut yedekler, gerçek kişi dosyaları ve güvenlik ayarları değiştirilmedi. Yeni hesap/site oluşturulmadı. Google/ChatGPT girişi kullanılmadı; mevcut yönetilen yerel önizlemede gerçek üretici oturumu kullanıldı.

## Gerçek tarayıcı / Storage sonuçları

Üretici giriş ve üyeliği görünür arayüzde doğrulandı. İki sentetik başvuru tarayıcıdan oluşturuldu:

| Test | Başvuru ID | Dosya ID |
|---|---|---|
| A | 73782b3a-b8a8-4bec-aba5-388b746b1e39 | 61472b00-123f-4727-af21-0e6f7901cd35 |
| B | 4782399c-9fcb-43ca-9693-237326e6bf84 | 46c24bbb-036f-4ccf-bfe8-9fe1f040633a |

A: Gerçek başarılı yüklemenin yanıtı yalnız QA taşıma katmanında kaybettirildi. Uygulama gerçek özel indirme üzerinden boyut/SHA-256 eşleşmesini ve sunucu confirm_file işlemini tamamladı; arayüz 71 bayt uploaded gösterdi. Veritabanı çapraz kontrolünde aynı path için tek nesne ve tek confirm_file olayı bulundu. Gerçek POST sayısı ayrı ağ sayacıyla ölçülmedi; dosyanın çoğalmadığı doğrulandı.

A dosyası özel indirme düğmesiyle tarayıcıya gerçekten indirildi. Tamamlanmış indirme dosyası executor üzerinden okundu: 71 bayt, beklenen sentetik içerikle birebir aynı. SHA-256:
6e72c6f93b77f2dd9d8c412d5e416c867eb7423a551b03e3400a765adca5588e

B: Gerçek dosya aktarımından sonra confirm_file isteği yalnız QA katmanında sunucuya gönderilmeden durduruldu. Arayüz başarı demedi; kesinti mesajını gösterdi. Salt okunur metadata o anda state=reserved ve matching_objects=1 doğruladı. Aynı başvuru/dosya ile tekrar tıklandığında mevcut nesne korunarak bağlantı tamamlandı; state=uploaded, matching_objects=1, confirm_file olay sayısı=1 oldu. Bu, fiziksel ağ kesintisi değil gerçek Storage aktarımının etrafına uygulanmış kontrollü yanıt/istek kesintisidir.

İki test dosyası da uygulamanın oluşturduğu aynı küçük TXT; kullanıcı dosyası veya gerçek eser kullanılmadı.

## Erişim sınırları

Bilinen ve varlığı doğrulanan A nesnesine yalnız mevcut publishable key ile, kullanıcı JWT olmadan istekler:
- private object URL: HTTP 400; sentetik dosya içeriği verilmedi.
- public object URL: HTTP 400; sentetik dosya içeriği verilmedi.

Ayrı rollback-only SQL SELECT kontrolleri: gerçek test editörü ID'siyle iki dosya ve iki nesne metadata kaydı görünür; kayıtlı olmayan sentetik kimlikle hiçbiri görünmez. Bunlar SQL politika testidir, editör/dış rolün gerçek Storage JWT/HTTP testi değildir.

## Silmeden arşivleme

İki kesin ID/başlık/üretici/synthetic_only/submitted v1 koşulu doğrulandıktan sonra yalnız bu başvurular DB-owner test temizliğiyle archived v2 yapıldı. Bu bakım işlemi uygulamadaki editör yayından çekme kabulü diye sunulmaz. Hiçbir dosya, kayıt veya geçmiş silinmedi; dosyalar özel alanda saklandı.

Üretici listesi yenilenince archived v2 ve uploaded dosya metadata durumu görüldü. B'nin arşiv sonrası özel indirmesi de gerçekten tamamlandı; 71 bayt ve aynı SHA-256/beklenen içerikle eşleşti.

## Kalanlar

Üretici hesabının gerçek TXT yükleme, özel indirme ve bu iki toparlanma senaryosu geçti. Bağımsız editörün gerçek dosya HTTP/tarayıcı erişimi, başka giriş yapmış rolün HTTP reddi, diğer dosya türleri/büyük boyutlar, fiziksel cihaz ve Safari kabulü açık kalıyor. Bu sonuç bütün portalı veya Main entegrasyonunu kabul etmez.

Uygulama kaynak kodu bu turda değişmedi. Daha önceki 92 yerel test sonucu gerçek tarayıcı test sayısına eklenmedi veya yeni çalıştırılmış gösterilmedi. Repo yapılandırmasına anahtar/şifre/JWT eklenmedi; önizleme hâlâ geçici ve yalnız test içindir.

