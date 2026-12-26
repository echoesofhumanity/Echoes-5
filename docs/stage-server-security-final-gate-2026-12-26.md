# Echoes-5 — izole sunucu güvenlik kabulü
26 Aralık 2026. Bu kayıt yalnız staging içindir; Main aktarımı veya canlı dağıtım değildir.

## Düzenleme ve kanıt
- Uygulanan Supabase migration: `20261226145310` / `stage_specialized_editorial_and_initial_scope_gate`.
- Özel P23/P24/P25 yayını ve kamu okuyucusu genel ortak içerik yolu üzerinden kapatıldı; özel editoryal yol, ücretli gövde koruması, P21 devir/takvim ve P16 normal yayın yolu korundu.
- İlk bölüm erişimi onayı yalnız boş kapsama tek bölüm verir; mevcut editör/yayıncının ikinci kapsam ekleme yolu kapalı. Aynı yönetim kilidi üzerinden eşzamanlı kapsam değişikliği korunur. Bölüm yetkisinin geri alınması, devre dışı bırakma, bağımsız onay, tekrarlanan ve değiştirilmiş istek denetimleri başarılı. Mevcut çok bölümlü yetkiler değişmedi.
- Gerçek PostgreSQL üzerinde iki geçici işlemde, migration öncesi geçici sürüm ve kalıcı migration sonrası kurulu sürüm, aynı rollback-only testler başarılı: `SPECIAL_EDITORIAL_AND_INITIAL_SCOPE_GATE_ROLLBACK_OK`. İlk denemede aynı SQL deyiminde değişiklik ve STABLE okumanın sırasına bağlı test varsayımı düzeltildi; bağımsız deyimlerle yeniden doğrulandı. Sentetik UUID kullanıldı; Auth kullanıcısı veya gerçek dosya oluşturulmadı.
- Değişen fonksiyonlar (MD5, önce → sonra):
  - `eoh_stage_shared_private.change(text,uuid,integer,uuid,jsonb)`: `2b98848459b035abc0016af6f3fdc1ce` → `1016c16c8d37a1c2bd04570808436361`.
  - `eoh_stage_shared_private.read_public(text,text)`: `be8860da10ed82a78886e3bd0b7305a7` → `cacfef06cbef6e264fe2057679388805`.
- Tüm diğer fonksiyon, tablo, kısıt, RLS ve politika parmak izleri aynı. 6 Auth hesabı, 4 ortak rol kaydı, 7 depolama bucket'ı, 4 nesne ve mevcut kayıtlar değişmedi; identity_admin sayısı sıfır olarak kaldı.
- Mevcut güvenlik danışmanı bildirimleri aynı: 33 INFO (varsayılan ret RLS) ve 7 WARN (1 search_path, 5 authenticated SECURITY DEFINER, 1 sızmış parola koruması). Bunlar yeni değildir, ancak üretim onayından önce gerekçeli inceleme ister. [Search path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable), [SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [parola koruması](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Gerçek HTTP (oturum olmadan, özel v40 kaynak önizlemesinden)
52/52 başarılı. İstekler yalnız yayımlanabilir staging anahtarıyla, Authorization olmadan, credentials omit, cache no-store ve yönlendirme reddi ile gerçek PostgREST üzerinden çalıştırıldı; anahtar burada tutulmaz. Geçici test ekranı dağıtılmadan kaldırıldı.
| Kontrol | Sayı | Beklenen ve gerçekleşen |
|---|---:|---|
| P16 ortak kamu okuyucusu | 1 | 200 / boş dizi |
| P11, P21, P23, P24, P25 ortak kamu yolu | 5 | 400 |
| P23/P24/P25 özel okuyucu × 9 dil | 27 | 200 / boş dizi |
| P21 özel kamu okuyucu | 1 | 200 / boş dizi |
| Ortak/özel snapshot, yazma ve devir | 5 | 401 |
| Özel şemalardaki 13 tabloya HTTP | 13 | 406 |
| Toplam | 52 | 52 başarılı |

## Tekrar çalıştırma / geri dönüş
Aynı tarihle `docs/sql` altında migration, rollback-only acceptance ve eski fonksiyon tanımlarını içeren acil geri dönüş SQL'i bulunur. Geri dönüş kapatılan yetki açığını yeniden açacağından otomatik uygulanmaz; bağımlı yeni kayıt yokluğu, veritabanı yedeği ve ayrı yetkili karar gerekir. Canlı veritabanına uygulama yoktur.
Özel Site v40 değiştirilmedi. 38/38 ortak oturum bağlantısı ve 101 Node mock testi önceki aşamanın kanıtıdır; bu adım Auth parolasıyla gerçek uçtan uca giriş, bağımsız insan hesabı onayı, fiziksel Android kabulü, tüm 38 alanın işlevsel nihai kabulü veya Main aktarımı değildir. Sonraki kapı, yetkisi belli mevcut test hesapları ve Android ile bütünleşik fonksiyonel kabul; varsa identity_admin testi için ayrı, açık yetkilendirme gerekir.
