# ScholarFund M2 Testnet Readiness Audit

**Audit date:** 2026-11-25  
**Target:** Midnight Preview / Preprod (Ledger 9)  
**Decision:** **Not ready to deploy M2 yet.** M2 has simulator evidence, but no M2 network deployment path and its pinned toolchain targets Ledger 8. No transaction was signed or broadcast.

## Scope and evidence

- Inspected Compact contracts, source/scripts/tests, package manifest and lockfile, Docker configuration, ignore rules, README, architecture/security docs, and the M2 completion report.
- `npm ls --depth=0`: M2 runtime 0.16.0; Midnight.js packages 4.1.1; wallet SDK 1.2.0; Node.js 22.12.0.
- `npm --script-shell powershell.exe run test:m2`: **3 passed, 0 failed** on 2026-11-25. These execute generated circuits in the in-memory runtime, not on a chain.
- Added `test:network-config`; it verifies Preview endpoints and the required/tokenized Blockfrost Preprod endpoints: **2 passed, 0 failed**.
- The first WSL version query returned `Wsl/E_ACCESSDENIED`; after the approved WSL invocation, `compact compile --version` reported **0.31.1**. Full compile succeeded and generated artifacts for 16 circuits. This verifies only the existing Ledger 8-era compiler, not the required Ledger 9 toolchain.
- Added M2 local deploy/CLI/read-only verification commands. Invoking the deploy command reached its Docker preflight and correctly stopped because the Docker Desktop Linux engine pipe is unavailable; no chain transaction was submitted.
- Official Midnight docs confirm Preview and Preprod are Ledger 9. Preprod's former Midnight-hosted RPC/indexer endpoints have been retired.
- Pre-existing user changes/untracked files were preserved. Git also reports errors accessing the existing `docs ` path with a trailing space; no cleanup was attempted.

## M2 scope classification

| Requirement | Classification | Evidence / gap |
|---|---|---|
| Fund create/open/close and budget/capacity setup | Implemented and tested in part | `createFund`, `openFund`, `closeFund` tested in simulator. `configureFund` is implemented/compiled, but its successful draft reconfiguration path lacks a test. |
| Criteria versions and publication | Implemented and tested | Draft/update/publish, sequential ordinal, published immutability and app retention of original version tested in simulator. |
| Application workflow and campaign binding | Implemented and tested in part | Fund/time/policy checks, submit authorization and duplicate campaign nullifier implemented; major paths tested in simulation. |
| Committee approval/rejection | Implemented and tested in part | Membership, eligible-only review and decision guards tested. Committee removal/rotation is missing. |
| Award and mock payout | Implemented and tested | Approval, duplicate award, budget/capacity, payout uniqueness and terminal transitions tested in simulation. Payout is not a transfer. |
| Access control | Implemented and tested in part | Donor, fixture issuer, committee and applicant use secret witnesses/domain-separated hashes. Key custody, rotation, recovery and production identity are missing. |
| Public state/audit facts | Implemented in contract; chain verification missing | Contract exposes IDs, versions, statuses, reason codes, amounts and aggregates. M2 CLI reads simulator state only. |
| Local M2 deployment and transaction acceptance | Implemented but not tested on this machine | Added local-only M2 deploy/reconnect/call scripts. Docker CLI reports that the Docker Desktop Linux engine pipe is unavailable, so no M2 chain transaction has been run here. |
| Testnet integration and public readback | Missing | M2 tests use `ContractSim`; live transactions and indexer readback are unverified. |
| Current public network/toolchain compatibility | Blocked | M2 is pinned to Ledger 8-era compiler/runtime/SDK set. Preview/Preprod are Ledger 9 and do not accept new deployments built from old Ledger 8 artifacts. |
| Preprod endpoint configuration | Implemented in preparation; network access unverified | `src/network.ts` now uses current Blockfrost hosts and requires `BLOCKFROST_PROJECT_ID`; isolated local config checks pass. SDK-provider/network calls have not been tested. |
| Eligibility proof, credentials and privacy proof workflow | Missing by M2 design | Boolean fixture is a trusted demo attestation. ZKP/privacy work belongs to M3–M4. |
| Backend, PostgreSQL, frontend and private applicant records | Missing | These layers are not in the repository. |

## Contract and test review

M2 guards cover donor Fund/policy/award/mock-payout actions, fixture-issuer eligibility, committee membership/decision state, applicant submission authorization, immutable published policies, replay nullifiers, duplicate IDs, positive amounts, budget, slot capacity and valid transitions.

The tests cover canonical criteria, v1/v2 policy flow, application/committee/award/payout flow, unauthorized roles, duplicate claims, invalid transitions, ineligible awards, budget/capacity and unchanged state after rejected operations. These are meaningful **simulator tests**; they do not prove consensus behavior, inclusion, DUST fee sufficiency, network wallet compatibility or indexer behavior.

The `build` script in `package.json` ends in `|| true`; its exit code is not a reliable type-check gate. Add a dedicated check during migration.

## Blockers / readiness gates

1. Run the new M2 local deployment path after Docker Desktop is available; verify deployment, circuit calls and independent indexer reads.
2. Migrate M2 from Ledger 8 to the official Ledger 9 toolchain/SDK set. Preserve/test M1 or isolate its legacy path deliberately.
3. Install/use Compact 0.36.1 and recompile fully; resolve language/API changes.
4. Implement a separate Ledger 9 M2 deploy/reconnect/invoke path; keep the current Ledger 8 local scripts hard-wired to `undeployed`.
5. Validate the updated Preprod Blockfrost configuration through the Ledger 9 provider stack. Preview remains the simpler first target.
6. Add/test M2 public-state decoding and separate-process readback on Ledger 9.
7. Obtain user approval before wallet signing or public testnet broadcast. No deployment was attempted.

## Secret and data handling

`.gitignore` excludes `.env*`, `.midnight-state.json`, `.midnight-wallet-state/`, and `contracts/managed/`. M2 demo uses synthetic values and stores no GPA/income/document data in public ledger fields. Any `.env.example` should contain names/placeholders only. Never commit a real token, mnemonic or seed.

## Conclusion

M2 business logic is implemented and locally simulator-tested. Local-chain scripts are prepared but still need a live Docker rehearsal. **Public testnet readiness is blocked by Ledger 9 incompatibility and missing M2 testnet deployment/readback integration.** Do not run `setup --network preview|preprod` expecting it to deploy M2: it deploys M1.
