# Durable private acceptance hosting — 2026-12-13

The user's local Cloud Browser URL failed with ERR_CONNECTION_REFUSED. sites-preview status confirmed the preview service was stopped. This was not a password rejection or a production outage.

Created a separate OWNER-ONLY Sites test deployment to remove the dependency on a running local preview:
- project_id: appgprj_6b1ed5c7d9f48191b6d7b6f7047e2175
- URL: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site
- deployment_id: appgdep_6b1ed5f950208191b62add3dde4ece8c
- deployment status: succeeded
- private Site source commit: 527e74da87f6fce2f24bbc389091308c25b7fd4e
- Source location in current workspace: /workspace/sites/echoes-creator-staging-acceptance
- Copies of staging-creator from integration e04b75b; no Main portal deployment.

Native access metadata confirmed current user=owner, custom policy with only that owner, no external visitors, editors or groups. Native save_version_and_deploy_private completed successfully. Access was not broadened to public.

The private deployment contains only an isolated landing page, staging creator/editor test pages and explicitly labeled QA transport controls. Client remains fixed to ymxpbkviadypsvahrqwt. It includes the existing browser-safe publishable staging key in its own PRIVATE Site source; no secret key, user password or JWT was saved. Echoes-5 repository config.js remains blank. No API security configuration or global Auth setting was changed.

Cloud Browser reached the private access gate, then Continue with ChatGPT reached OpenAI's normal sign-in page. Thus hosting is deployed and the access gate is reachable; the app BEHIND the gate has not yet been verified in this browser session. Owner must complete normal ChatGPT login. This is separate from the synthetic Supabase test account login; never enter a synthetic test password into OpenAI.

Actual Storage upload/download and fault recovery remain pending; prior 90 local tests are not relabeled as real Storage success. Production project, Main, Oracle, Admin V3, existing backups and real-user records remain untouched.


## 14 December — durable acceptance deployment updated

Reused the SAME owner-only Site; no new service, account, paid resource or public access policy. Current private Site metadata confirmed owner/custom/zero external visitors. Existing creator config preserved; current integration bf1b289 creator/editor sources and staging-commerce (9-language client/app/viewport helper) copied into its private static source. Commerce uses the existing staging publishable key, fixed staging URL and protected download Edge endpoint. No password, JWT or service-role key copied.

- Site source commit: 3ae1435884296ee8d065b39fa13d778707167a43
- deployment_id: appgdep_6b2029b58ad481918c2d091eed08164f
- version_id: appgprj_6b1ed5c7d9f48191b6d7b6f7047e2175~appgver_d89354d9cfd081918e875a1aee205618
- Native deployment status: succeeded
- URL: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site

Cloud Chrome reached the site's normal “Log in to access / Continue with ChatGPT” owner-only gate. The updated app behind that gate has NOT yet been browser-verified. No gate bypass, sharing expansion or global security change was used. Durable hosting removes dependency on the transient localhost server, not the need for legitimate owner authentication or synthetic account authentication. Editor/active-library browser acceptance remains open. Main/Oracle/Admin V3/real data unchanged.


## 15 Aralık — aktarım engeli kapandı, özel yayın güncellendi

Kök neden: Git sistem sertifika deposunu kullanırken ortamın zaten sağladığı proxy CA paketi kullanılmıyordu. CODEX_PROXY_CERT, SSL_CERT_FILE ve NODE_EXTRA_CA_CERTS aynı mevcut paketi gösteriyordu. Yalnız ilgili Git/Sites komutuna GIT_SSL_CAINFO ile bu mevcut paket verildi; doğrulanmış TLS bağlantısı başarılı oldu. Sertifika doğrulaması kapatılmadı, yeni sertifika eklenmedi, git/system/global güvenlik ayarı değiştirilmedi. Google/ChatGPT giriş denemesi yapılmadı. Önceki TLS engeli kaydı bu doğrulanmış komut bazlı çözümle kapanmıştır.

Mevcut owner-only Site yeniden okundu; aynı proje ve kapalı erişim korundu. Güncel integration/commerce-v4124 kaynakları ile app.js/client.js/i18n.js/index.html baytları karşılaştırıldı ve eşleşti. Son UI düzeltmesi önceki özel kaynağa aktarıldı.

- Site source commit: 569c846ababdf8624e25dd05928348ab0a8795af
- deployment_id: appgdep_6b2097f70ce0819187aecc0cee3f5c6c
- version_id: appgprj_6b1ed5c7d9f48191b6d7b6f7047e2175~appgver_966baae45ca4819197a3d734c420ec82
- Native sonuç: succeeded
- Adres: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site

Yayın güncellemesi doğrulandı; erişim kapısının arkasındaki son sürüm bu aşamada tarayıcıyla açılmadı. Önceki 139 başarılı otomatik kontrol, yeni gerçek tarayıcı kabulü olarak sunulmaz. Kalan listede özel yayını güncelleme adımı kapandı; kullanıcının son aşamada normal girişe hazır olması, editör/aktif kütüphane tarayıcı kabulü, ağ/önbellek/gerçek cihaz sınırları ve nihai Main kararı açık. Main/Oracle/Admin V3/gerçek veriler değiştirilmedi.
