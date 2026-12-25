# Echoes-5 — Ortak oturum, kodsuz içerik yönetimi (aşama 2)
26 Aralık 2026. **Kısmi kabul: kod ve otomatik testler geçti; gerçek telefon ve 38 alan nihai kabulü açık.**
Önceki test dalı: test/shared-session-20261225 / a06b4f49639e800591fdaef881ec52fb2a846cd3. Site kaynak önceki SHA: 718b9f3c6bdd4d30b52b96aa1f6758f478b1b53e. Yeni Site kaynak SHA: 0a4e4db4bda4d386ebbc55c050acf38807baa0ea.
## Uygulanan değişiklikler
- P01 Ana Sayfa kartı/kapak; P02 Hakkımızda; P03 Vizyon/Misyon/Manifesto: mevcut ayrı sentetik yazar ekranları, yeni oturum açmadan aynı oturumla kullanılabilir. Mevcut üyelik, yazma yetkisi, bağımsız inceleyici ve sunucu kuralları korunur; otomatik rol verilmez.
- P10/P11/P12 Academy, P16 Media, P17 TV, P19 Radio, P21 sosyal medya, P23 Stories, P24 edebiyat, P25 ödüller, P31 Partners, P35 Nexus: mevcut CMS yetkili kanalları için ayrı kapsamlı içerik kartı. Kartlar mevcut editor/publisher scope'una göre görünür. Academy ve yayın panellerinden ilgili yetkili içerik kanalına doğrudan düğme. Başka kanal, profil ve rol işlemleri bu bağlamda engellenir.
- Dosya: mevcut izinli MIME/tür/limit ve rights kontrolü; rezervasyon sonrası yalnız ayrılmış özel yola yazım, x-upsert=false. Belirsiz aktarım durumunda aynı dosya ve rezervasyonla tekrar; yanlış dosyada işlem yok. Mevcut sunucu yalnız dosya metaverisini doğruladığından gerçek uzak dosya hash/antivirüs/teslim kabulü değildir. 1 MiB içerik, 256 KiB avatar sınırı bu aşamada değişmedi.
- 16 değiştirilmiş kaynak dosyası, önceki GitHub test dalı ile tümünün temel blob SHA'ları eşleşti. Config, veri şeması, yeni kullanıcı veya yetki, Main, entegrasyon dalı, canlı portal, Oracle, ödeme ve dış servis değiştirilmedi.
## Doğrulama
- 58 önceki + 4 yeni Node otomatik test = 62/62 başarılı. Yeni testler: kurumsal sabit kapsam ve API yolları; iframe grant/oturum iptali; CMS veri izolasyonu ve çapraz kanal reddi; kesilen aktarım/aynı rezervasyona dönme/yanlış dosya reddi. Sentetik mock yanıtlar; bu testler gerçek ağ DB yazımı değildir.
- Değişen JS sözdizimi, HTML betik hedefleri/ID'ler, git diff --check başarılı.
- Yerel Chromium yürütülebilir dosyası yok; mobil browser test koşulamadı. Gerçek telefon kabulü bu nedenle açık.
## Açık işler ve çıkış ölçütü
1. Fiziksel telefonla aynı hesapta yetkili kart açılması ve yetkisiz kayıt engeli; yazma/yükleme gerekirse sentetik editor + bağımsız publisher hesabıyla. Gerçek dosya dağıtımı ve büyük medya dış sunucu aşamasında.
2. P26–P28: kalıcı no-code üretici ürün/katalog/profil akışına ilişkin mevcut kanıt eksik; P31–P35 korumalı civic çalışma alanlarının ortak oturuma tüm bağlantıları kanıtlanmadı. Bunları tamamlanmış ilan etme. Mevcut commerce satın alma ve galeri kanıtını yeniden icat etme; eksik kalıcı işlevi hedefle.
3. 38 alanı final kabul listesinde kanıt düzeyinde kapat; gerçek eksik ve ertelenen dış servisleri ayrıştır. Main ve integration klonları + SHA ve geri dönüş doğrulaması; commit eşitleme; entegrasyon, sonrasında çerez politikası ve dış sunucu bağlantıları.
