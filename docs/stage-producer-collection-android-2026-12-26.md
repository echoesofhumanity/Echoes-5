# Echoes-5 — İzole üretici, Collection ve Market mobil kabulü

26 Aralık 2026 · Özel test Site v41. Bu belge gerçek Android ekranları ve salt okunur staging sunucu kayıtlarıyla doğrulanan kapsamı kaydeder; canlı entegrasyon veya gerçek satış onayı değildir.

- Üretici profilinin oluşturulması, görsel kaydı, bağımsız onaya gönderimi ve onayı: profil v4, onaylı sürüm v4, bir arşivlenmiş onaylı sürüm; create/save/submit sahip, approve ayrı hesap.
- Collection bölümüne katalog yöneticisi atanması: gerçek Süper Admin oturumu aracılığıyla ticaret kapsamı Collection/manager revizyon 1, bir yetki denetim kaydı; editoryal kapsam değişmedi.
- İki varyantlı fiziksel sentetik ürün: create, submit, ayrı yetkili approve v3, place v4; gerçek izole ticaret kataloğunda iki varyant; 100 EC/1 stok, 150 EC/3 stok. Ürün test_only.
- v40'da iframe tarayıcı modalı engellendi; yayın işlemi sunucuya ulaşmadı. v41'de ekran içi onayla düzeltildi, mevcut sandbox izinleri değişmedi. 104/104 ortak oturum Node testi başarılı (uygulama simülasyonu).
- v41 gerçek Android kabulü: yayın açık, ardından yayından kaldırıldı; iki bağımsız katalog audit kaydı (expected 0 -> true; expected 1 -> false), nihai yayın kapalı. Fiyat ve stoklar aynen korundu. Önceki sentetik katalog kaydı ayrı kaldı.

- Market bölümüne ayrı test hesabı üzerinden katalog yöneticisi atandı: Market/manager revizyon 1, bir eşleşen denetim kaydı. Collection yöneticisinden ayrı hesap.
- Echoes Test Dijital Kitap: gerçek Android ortamında create/save/submit sahibi, approve ayrı Market yöneticisi; onaylı v4, bir kapak, Dijital metin 100 EC / 1 başlangıç stok. Özel sentetik dosya bağlantısı geçerli; ticaret kataloğuna aktarılmadı; dijital satış ve teslim kapalı.
- Mobil bölüm yetki arayüzünde varsayılan "Yetkiyi kaldır" seçeneği ve yanlış grup seçimi nedeniyle Market test hesabının editoryal kapsamı açıkça none/none revizyon 1 oldu. Ticaret kapsamı sonradan doğru atandı. Editoryal kapsam otomatik geri getirilmedi; ayrı kapsama ilişkin karar ve yanlışlıkla kaldırmayı önleyici UI iyileştirmesi bekliyor.

**Kapsam sınırı:** Bu zincir mobil profil, Collection ürün/katalog/yayın ve Market özel dosya bağlantısı ve ürün onayı kabulünü kapatır; ayrı alışveriş/ödeme/teslim testlerini tekrar etmiş sayılmaz. Doğrulanmış teslim adaptörü olmadan dijital satış kapalı. Main, gerçek veri, ödeme ve dış servis bağlantıları değiştirilmedi.
