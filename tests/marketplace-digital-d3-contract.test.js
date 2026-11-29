/* Static SQL contract checks only. Run: node tests/marketplace-digital-d3-contract.test.js
 * NOT a PostgreSQL, RLS or browser integration test.
 */
"use strict";
const fs=require("node:fs");
const assert=require("node:assert/strict");
const sql=fs.readFileSync(require("node:path").join(__dirname,"../docs/sql/marketplace-digital-d3-public-read-staging.sql"),"utf8");
const cases=[
 ["invoker view",/security_invoker\s*=\s*true/i],
 ["barrier view",/security_barrier\s*=\s*true/i],
 ["published listing",/l\.status\s*=\s*'published'/i],
 ["published store",/s\.status\s*=\s*'published'/i],
 ["verified creator",/c\.verification_state\s*=\s*'verified'/i],
 ["creator consent",/c\.publication_consent\s*=\s*true/i],
 ["listing consent",/l\.consent_confirmed\s*=\s*true/i],
 ["rights review",/l\.rights_reviewed\s*=\s*true/i],
 ["checkout disabled",/l\.checkout_enabled\s*=\s*false/i],
 ["english fallback",/en\.language\s*=\s*'en'/i],
 ["private preview present",/a\.role\s*=\s*'preview'/i],
 ["private deliverable present",/a\.role\s*=\s*'deliverable'/i],
 ["owner compatibility",/s\.creator_id\s*=\s*l\.creator_id/i],
 ["public grants denied",/REVOKE ALL ON echoes_digital_stage\.public_digital_catalog FROM PUBLIC, anon, authenticated/i]
];
for(const [label,re] of cases)assert.match(sql,re,label);
const projection=sql.split(/\bSELECT\b/i)[1].split(/\bFROM\b/i)[0];
for(const secret of ["private_object_key","private_evidence_key","private_subject_id","reviewer_notes"])assert.equal(projection.includes(secret),false,"Secret projected: "+secret);
assert.equal(/\bGRANT\s+SELECT\b/i.test(sql),false,"Unexpected public grant");
console.log("PASS "+cases.length+" static D3 SQL contract checks; no database tests performed.");
