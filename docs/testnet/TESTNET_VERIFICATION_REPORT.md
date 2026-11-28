# M2 Testnet Verification Report

**Status:** Not run — no M2 contract has been deployed to a public testnet.  
**Audit date:** 2026-11-25

## Local evidence

| Check | Result | Scope |
|---|---|---|
| `npm ls --depth=0` | Completed | Confirms Ledger 8-era runtime 0.16.0, Midnight.js 4.1.1, Wallet SDK 1.2.0. |
| `npm --script-shell powershell.exe run test:m2` | **3 passed, 0 failed** | In-memory generated Compact circuits only. |
| `npm --script-shell powershell.exe run test:network-config` | **2 passed, 0 failed** | Isolated endpoint/token config only; no network request. |
| Existing WSL Compact compile | `compact compile --version` = **0.31.1**; full compile exited **0**, generated 16 circuits | Confirms current Ledger 8-era source build only; does not verify Ledger 9 compatibility. The first WSL call was denied, then approved invocation succeeded. |
| Network config checks | **Passed** | Preview endpoints unchanged; Preprod requires a Blockfrost token and appends it to RPC/indexer HTTP+WS URLs. No network request was made. |
| M2 local-chain deploy/call/readback scripts | Prepared; Docker preflight verified | `scripts/deploy-m2-local.ts`, `scripts/m2-chain-cli.ts` and `scripts/verify-m2-local.ts` added. Commands stop with a clear error because the Docker Desktop Linux engine pipe is unavailable; no chain transaction was submitted. |
| M2 testnet deployment | Not run | No Ledger 9 M2 deploy path; no signature or broadcast was requested/performed. |
| M2 public indexer readback | Not run | No deployed M2 address. |

## Claims not made

No claim of Ledger 9 compatibility, real transaction acceptance, independent chain readback, eligibility proof, replay-proof security, privacy guarantee, payment settlement or security audit is made.

See `DEPLOYMENT_PLAN.md` for the test sequence and evidence required after blockers are resolved.
