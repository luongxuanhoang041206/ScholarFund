# ScholarFund M2 Completion Report

**Date:** 2026-11-25  
**Scope:** ScholarFund v0 domain contract and synthetic in-memory demonstration.

**Status:** M2 contract and simulation slice implemented and verified. Live M2 devnet deployment/integration remains a documented follow-up.

## Repository baseline

M1 contained a Midnight scaffold, a Compact contract that stored one criteria commitment per fund ID, and setup/deploy/CLI/readback scripts. There was no domain state machine, API, frontend, PostgreSQL schema, or automated domain test suite. The two named reference `.docx` files were not found in the repository, so this implementation used the supplied task text and the checked-in roadmap notes.

## Implemented

- Public Fund create/configure/open/close transitions with positive budget/capacity and valid period checks.
- Draft and immutable published Criteria versions with sequential ordinals and SHA-256 digest values.
- Application state transitions with fund/campaign/policy binding, time-window checks, a campaign replay nullifier, and applicant-secret authorization.
- Separate fixture-issuer and committee roles; committee review and reason-coded approval/rejection are state guarded.
- Award allocation checks approval, duplicate application award, positive amount, remaining budget, and remaining slot capacity.
- Mock payout IDs/references with one record per award and terminal simulated success/failure states.
- Canonical public-policy normalization and a deterministic SHA-256 digest helper.
- Compact-runtime simulation tests that execute generated contract circuits and assert rejected transitions leave the public ledger unchanged.
- Architecture, state machine, criteria integrity, threat model, and test matrix documentation.

## Files

- Added `contracts/scholarfund-v0.compact`, `scripts/compile-m2.mjs`, `src/m2-policy.ts`, and `tests/m2-contract.test.ts`.
- Added `docs/architecture/domain-model.md`, `docs/architecture/state-machine.md`, `docs/architecture/criteria-integrity.md`, `docs/security/threat-model.md`, and `docs/security/security-test-matrix.md`.
- Updated `package.json` with M2 compile/test/demo commands and updated `README.md` with the M2 toolchain and workflow.
- Existing `contracts/hello-world.compact`, M1 scripts, and M1 deployment flow remain in place.

## Toolchain and verification

- Installed Compact compiler: **0.31.1**; Compact language 0.23; installed `@midnight-ntwrk/compact-runtime` **0.16.0** and Midnight.js packages **4.1.1**.
- M1 contract compiled successfully before edits with the installed compiler.
- M2 fast contract compile succeeded with `compact compile --skip-zk`; full compile succeeded and generated proving keys for **16 circuits**.
- Tests: `npm --script-shell powershell.exe run test:m2` — **3 passed, 0 failed**. Synthetic E2E demo: `npm --script-shell powershell.exe run demo:m2` — **1 passed, 0 failed**.
- Targeted TypeScript typecheck for `tests/m2-contract.test.ts` and `src/m2-policy.ts` succeeded. A full repository `tsc --noEmit` attempt produced no output and did not complete in the UNC-mounted workspace; it was stopped, so no repository-wide typecheck result is claimed.
- The test suite covers canonical policy behavior, v1/v2 immutability and application binding, unauthorized roles, invalid states/references, duplicate campaign claims, ineligible award rejection, budget/capacity limits, duplicate payouts, and public-state scans for role secrets and synthetic private markers.

## Reproduction

From a shell with Compact 0.31.1 and Node.js 22.6+ available:

```bash
npm --script-shell powershell.exe run compile:m2:fast
npm --script-shell powershell.exe run test:m2
npm --script-shell powershell.exe run demo:m2
npm --script-shell powershell.exe run compile:m2
```

In this workspace the compiler is installed in WSL while Node.js is Windows-only; the M2 compile wrapper invokes WSL and the generated JS simulation runs with Windows Node's built-in TypeScript stripping. The repository's normal Linux/WSL shell can use `npm run` when Node.js is installed there.

## Known limitations

- The M2 demo executes compiler-generated contract circuits in the Compact runtime simulator; no M2 contract was deployed to the local devnet. The existing M1 `test:e2e` was not rerun and remains a smoke/readback check for the M1 artifact.
- No backend, frontend, database, API/log leakage surface, live committee identity management, or private application metadata store exists in this repository.
- Eligibility is a role-authorized Boolean fixture attestation. It does not evaluate GPA/income, verify credentials, authenticate issuers, or prove eligibility with ZK.
- Policy SHA-256 is a deterministic integrity digest for public data. It offers no hiding and does not prove policy fairness.
- Campaign nullifiers, statuses, policy IDs, award amounts, decision codes, and mock references are public. Nullifiers can link repeated claims within the campaign scope; metadata and timing can also correlate records.
- A simulated payout record is not proof of a real transfer.
- Role secret custody, recovery, rotation, committee removal, and production authorization UX are future work.
- The repository's two referenced `.docx` specifications were not present in the checkout; acceptance was derived from the pasted task and available roadmap notes.

## Next for M3

1. Add a separate M2 deployment and devnet integration path without removing M1 support; verify every transaction and indexed ledger readback.
2. Run a privacy technical spike for a real eligibility proof and issuer trust model before changing the fixture path.
3. Add restricted off-chain metadata/API design only after defining authorization, retention, and privacy boundaries.
4. Threat-model committee/nullifier correlation and policy digest publication with the project's full business specification.
5. Add network-level regression evidence and benchmark only metrics that can be measured reproducibly.
