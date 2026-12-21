# Echoes-5 — Academy Package C staging acceptance, 2026-12-21 (Istanbul)

Status: P10–P15 server staging and anonymous acceptance passed, not production closure. All six inventory records remain acceptance_pending. No actual Auth login, real file, certificate, recording or live provider. No real learner data. No Main/Admin V3/Oracle/live or paid service changes.

## Evidence
- 2026-12-21: isolated staging project ymxpbkviadypsvahrqwt (FREE, ACTIVE_HEALTHY); migration 20261220223642 isolated_academy_program_learning_certificates applied; P10_P15_ACADEMY_ROLLBACK_ACCEPTANCE_OK on first rollback-only SQL acceptance, synthetic fixtures rolled back. Shared publication and Academy workflow, role segregation, program/enrollment, assignment/retry/manual grade/completion, consent and redacted TEST certificate lifecycle verified.
- 10 new empty RLS-protected Academy tables; anonymous and authenticated direct SELECT plus authenticated INSERT denied; server-only functions protected; anonymous verification returns redacted not_found. Public tables 124 to 134; previous policy fingerprint 9a41bda758a5dc1e3486540391bee833 unchanged; 7 prior private buckets, 4 objects, 4 Auth accounts unchanged; shared tables/bucket remain empty. Existing advisor 24 INFO and 7 WARN unchanged.
- Browser preview with staging connection: anonymous HTTP acceptance 13/13 (unknown TEST certificate 200 redacted not_found; snapshot/change 401; 10 private table reads 406). Nine language login gates (TR/EN/DE/FR/ES/PT/RU/ZH/AR), Arabic RTL; no session, sample or management navigation rendered, no observed overflow. No authenticated UI action performed.
- Owner-private Site v19 successfully published, 95a4d4a3941a8e6f0ebf2c5aa0504b56ec517be7, custom access one owner, no editors/groups/external visitors. Only private acceptance Site config enabled for staging; integration config remains disabled.
- Prior source tests: Academy Node 16/16, shared admin regression 33/33. Prior read-only sample browser nine languages and four role views. Stage now shows login only until authorized.
- Main before write: 82bf6342f65b5720b8c38482a56e1e5a9c298310; source parent integration/commerce-v4124 bd7f87030026c675e087bff5362812b3b0cc3dd4.
- Acceptance URL: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site

## Definitive remaining Academy scope
- P10 Academy program kataloğu / kampüs: Authenticated role controls, catalog/campus and shared CMS route binding; final 9-language/physical devices.
- P11 Academy yazılı ders ve kitapçık: PDF delivery, trusted scanning and learner route; full content editorial acceptance including longer text.
- P12 Academy video, ses ve altyazı: Actual private upload and protected playback, large file processing and SRT conversion; external media service deferred.
- P13 Learning Lab, ödev, sınav, ilerleme: Student private attachment flow, final grading policy approval, LMS route binding and actual synthetic Auth.
- P14 Academy canlı ders ve kayıtlar: Actual live provider and recording consent governance; recordings delivery; do not enable external live calls.
- P15 Academy sertifika ve sonuç belgeleri: Approved real certificate template/PDF, final policy and identity governance; no production certificates.
- Common final: actual synthetic Auth accounts/role sessions, route integration, cross-package acceptance. Preserve Main and integration tips via verified recoverable copies before reconciliation; no final integration before approval.

## Next queue — Package D (P16–P20)
- P16 Media / Global Media Network / haber ve basın
- P17 Echoes TV içerik yükleme
- P18 TV yayın akışı, canlı geçiş, VOD ve tanıtımlar
- P19 Echoes Radio müzik, şiir, program dosyaları
- P20 Radio program akışı / Poetry Hour / canlı
- Cookie/privacy policy and actual external server integrations remain separate outstanding work. Not treated as complete.
