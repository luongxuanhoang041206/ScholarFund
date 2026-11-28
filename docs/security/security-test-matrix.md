# M2 Security Test Matrix

All negative contract cases use the generated Compact circuit implementation through the installed `@midnight-ntwrk/compact-runtime` in-memory context. `rejectsWithoutMutation` compares the full authoritative state serialization before and after each rejection.

| Requirement | Test coverage | Result |
|---|---|---|
| Canonical criteria and digest changes on policy change | Deterministic canonical JSON, 32-byte SHA-256 digest, v1/v2 mismatch | Automated |
| Published policy immutable; app retains v1 after v2 | `updateCriteriaDraft` rejection; checks stored v1 digest and application criteria ID | Automated |
| Invalid budget and fund transition | Zero budget and reopen/reclose rejection | Automated |
| Fund, criteria, and campaign binding | Unknown fund and unknown/unpublished criteria rejection; contract checks campaign association | Automated |
| Application lifecycle and applicant authorization | DRAFT → PROOF_PENDING; wrong applicant secret rejection | Automated |
| Duplicate claims per campaign | Same applicant secret/campaign rejected without ledger mutation | Automated |
| Fixture issuer access control | Unauthorized fixture issuer rejection; eligible and ineligible paths | Automated |
| Committee authorization and eligibility gate | Unauthorized decision; ineligible application cannot start review or receive award | Automated |
| Decision and award policy version | Decision and award keep original criteria ID | Automated |
| Duplicate award, budget, and capacity | Duplicate award; over-budget amount; slot overflow | Automated |
| Payout eligibility, duplicate and terminal replay | Unknown award; duplicate record; terminal payout transition replay | Automated |
| Sensitive bytes absent from public ledger | Role secrets and synthetic GPA/income/document markers scanned against public ledger bytes | Automated in-memory |
| API responses and server logs | No backend/API/logging layer exists in M1/M2 | Not applicable; future work |
| Live devnet transaction acceptance and indexer readback | Existing `test:e2e` checks the M1 deployment only; M2 simulator does not submit transactions | Not yet verified |

Negative tests explicitly check that the public Compact ledger is unchanged after rejection. The test harness does not claim to measure real-network transaction leakage, wallet behavior, proof-server behavior, fairness, or credential issuer trust.
