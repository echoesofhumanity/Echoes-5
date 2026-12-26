# Echoes 5 — shared-session route compatibility checkpoint
2026-12-26. Isolated test branch baseline ad0492885a060a7c073e0aa022fec0589498d14d.
Private acceptance Site v37 deployed (source 26b06fb2b131a8a391f079e79471213e6826216c; deployment appgdep_6b2fa31840288191a2e605e15420da45).

## Observed and repaired
- Owner's Android V36 screenshot showed the parent authenticated as an independent reviewer while the embedded producer catalogue displayed "Ortak oturum gerekli." Turkish/Arabic UI and RTL already rendered correctly.
- The former bridge required exact equality of the bound .html path and the embedded current pathname, and the embedded client independently inferred a section from location. A local real-browser reproduction simulating static hosting rewriting shared.html to shared reproduced exactly the reported message. The actual private host's redirect was not independently inspected because cloud browser required ChatGPT login; the route behavior is a reproduced hypothesis, not direct production observation.
- Host now selects the bound section, with exact path aliases for .html and index routes, verifies same frame/actor/origin/path, and retains role-specific methods, operation checks and revocation. No token exposure, auth bypass, broad path match, database or role changes.
- Browser synthetic reviewer fixture: before same error; after "Ortak oturum ve bölüm yetkileri doğrulandı.", empty Records panel visible; Arabic toggle retained confirmed status. Test-only harness excluded from deployed source.
- 73/73 Node tests successful, including 4 additional aliases, wrong-section/frame/origin/path denial, revocation and embedded client tests. JS syntax and diff checks passed.
- Main and final integration branch untouched. Owner-only access retained.

## Acceptance still pending
Owner must reopen shared workspace from a refreshed page, sign in, open producer catalogue, and confirm the record list appears with a verified shared session on Android. No real account, real database write or actual device end-to-end approval was performed by this repair.
