# ScholarFund M2 Testnet Deployment Plan

**Status: blocked before deployment.** Preview is the recommended first target; Preprod is the later final-test target. This plan does not authorize signing or broadcasting.

## Gates

### 1 — Ledger 9 migration

- Pin the official compatible package set in `MIDNIGHT_TESTNET_REQUIREMENTS.md`; do not partially upgrade.
- Migrate Compact source/artifacts to toolchain 0.36.1/runtime 0.21.0.
- Resolve Midnight.js 5 / Wallet SDK 2 breaking changes. Preserve M1 with a tested migration or isolate its legacy path deliberately.
- Keep lockfile changes reproducible and record resolved versions/compiler output.

### 2 — Local deploy rehearsal

- Use compatible Ledger 9 local node/indexer/proof-server components (current compose proof server is 8.1.0, not the Ledger 9 set).
- Fully compile M2, run circuit tests and perform an actual local deploy.
- Reconnect by address; call circuits and read state back from the indexer in a separate process.
- Verify assertion failures do not result in successful state transitions.

### 3 — Preview wallet/configuration

- Configure `preview` and the official Preview RPC/indexer endpoints with local proof server 9.0.2.
- Create/restore a dedicated synthetic test wallet; do not reuse a personal recovery wallet.
- Request test tNIGHT from official Preview faucet and register it for DUST generation.
- Keep recovery material/credentials out of Git; check ignored `.env*` and network state files.

### 4 — Explicit approval checkpoint

Before deployment, present contract/source or artifact hash, network, public wallet address, arguments/initial state, expected wallet/DUST impact and exact command. Wait for the user's explicit confirmation before signing/broadcasting.

### 5 — Deploy and verify

- Deploy `scholarfund-v0` using the supported SDK v5 workflow.
- Record public contract address, deployment transaction reference/block and timestamp; no secrets.
- Reconnect, run synthetic flows, and independently query public state from the official indexer.
- Run negative tests and record rejection/unchanged state, including whether any transaction was submitted.
- Check transaction/address in Preview explorer.

## Synthetic test sequence

1. Create Fund and verify DRAFT, budget, cap and period.
2. Publish Criteria v1 and read status/ordinal/digest.
3. Attempt to edit published v1; expect rejection and unchanged state.
4. Open Fund; create/submit synthetic Application using v1.
5. Record fixture eligibility; review; approve or reject.
6. For approved app, allocate within-budget Award; read totals/count/policy reference.
7. Create mock payout record and mark simulated success/failure.
8. Attempt unauthorized/invalid transitions, over-budget and over-capacity cases; expect rejection. Do not label these as proof/replay tests.
9. Query state directly via the indexer from a separate process; do not rely on a backend/database.

No real eligibility ZKP, credential validation, applicant PII, payment transfer, or security/privacy proof is part of this deployment.
