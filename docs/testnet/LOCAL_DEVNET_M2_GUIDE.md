# Try M2 on the Docker local devnet

This guide uses the repository's local `undeployed` Midnight network. It does not use Preview/Preprod. The M2 chain scripts are pinned to this local environment on purpose.

## Before starting

- Start Docker Desktop and wait until its Linux engine is ready.
- Use Node.js 22+ and the repository's current Compact 0.31.1 toolchain in WSL.
- Run commands from the ScholarFund project root.
- M2 deployment writes a contract to the local chain. Local chain state is normally retained in Docker volumes; it is not a public testnet deployment.

## Commands

On Windows from this WSL UNC checkout:

```powershell
npm --script-shell powershell.exe run devnet:up
npm --script-shell powershell.exe run compile:m2
npm --script-shell powershell.exe run deploy:m2:local
npm --script-shell powershell.exe run cli:m2:local
```

On a Linux/WSL shell with Node.js installed, use `npm run` in front of each script instead.

`compile:m2` must be the **full** compile. `compile:m2:fast` uses `--skip-zk`, so its artifacts are not sufficient for a real Midnight transaction. The local deploy installs one initial verifier key with the contract, then adds the remaining circuit verifier keys in separate maintenance transactions. This keeps the atomic deploy transaction small enough for the local node's block limits. The script records progress after each key; if it stops partway through, rerun `deploy:m2:local` to resume before starting the CLI. Do not delete `.scholarfund-m2-local-deployment.json` while an installation is in progress.

## Run the demo workflow

In `cli:m2:local`, use:

1. **Create Fund + publish Criteria + open** — enter a unique synthetic Fund label, budget, award cap and synthetic policy thresholds.
2. **Create + submit Application** — re-enter the exact Fund label and choose an Application label.
3. **Record fixture eligibility** — choose `y` or `n`. This is an authorized demo Boolean, not ZKP or credential validation.
4. **Start committee review** — registers the demo committee once, then starts review.
5. **Decide** — choose approve/reject and a small reason code.
6. **Allocate Award** — enter an amount within remaining budget and capacity.
7. **Record mock payout**.
8. **Set mock payout result**.
9. Use **Read public state from indexer** or run a separate-process read:

```powershell
npm --script-shell powershell.exe run verify:m2:local -- <fund-label> <application-label>
```

That reader queries the local indexer directly and decodes the generated public ledger. It does not rely on a backend or the simulator's in-memory state.

Menu option **10** attempts to reopen an already-open Fund and checks that the indexer still reports OPEN. Option **11** attempts an Award above the Fund's remaining budget for an approved Application, then checks that the awarded total is unchanged. These exercise contract guards through the local SDK call path; they are not ZKP/replay-proof tests.

## Data and recovery

- Wallet private state and signing keys are held in the ignored `midnight-level-db/` directory, encrypted with the configured `M2_LOCAL_PRIVATE_STATE_PASSWORD` (a local-only demo default is provided). The CLI must load the deployment's stored private state by `privateStateId`; passing a newly generated `initialPrivateState` to `findDeployedContract` overwrites the original secrets and breaks role authorization. Do not reuse the default password for real value or public deployment.
- The ignored `.scholarfund-m2-local-deployment.json` stores the public address/transaction metadata and verifier-key installation progress needed to reconnect or resume. It contains no mnemonic or role secret.
- Synthetic Fund/Application IDs are deterministic from their labels. Re-enter the same labels to inspect them. Use a different label for a fresh Fund/application set.
- If a multi-transaction step partially succeeds, those earlier transactions remain on the local chain; inspect state or continue with a fresh label.
- If Docker volumes are deliberately reset, the deployment record can become stale. Remove that local metadata file only after confirming the local chain was reset, then redeploy. `--force-local` deploys another contract to local chain and should be used only intentionally.

## Where a future testnet port changes

Code comments mark the migration points in `src/m2-local-network.ts`, `scripts/deploy-m2-local.ts`, and `scripts/verify-m2-local.ts`. The testnet port must use Ledger 9-compatible Compact/SDK versions, network-specific providers and wallet setup. Do not make the local scripts public-network scripts by changing `undeployed` to `preview` or `preprod`; the current project package set and wallet/deployment APIs have not been migrated for Ledger 9.
