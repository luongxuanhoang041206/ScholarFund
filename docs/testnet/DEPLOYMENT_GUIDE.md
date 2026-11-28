# ScholarFund M2 Testnet Deployment Guide

The repository now has a separate local-only M2 deployment and CLI path described in `LOCAL_DEVNET_M2_GUIDE.md`. This testnet guide is still gated: the current M2 toolchain is not Ledger 9 compatible, so no testnet deployment command is provided. Existing `deploy`/`setup` scripts still load M1 `hello-world`.

## Prerequisites after migration

- Compact 0.36.1 and a full M2 compile.
- Midnight.js 5.0.1 / Wallet SDK 2.0.1-compatible package family and Node.js 22+.
- Local proof server 9.0.2.
- Preview configuration or Preprod Blockfrost project configuration.
- Dedicated synthetic test wallet with test tNIGHT registered for DUST generation.
- M2 local deploy/reconnect/call/indexer-readback rehearsal passed.
- Explicit user approval for the specific testnet deployment transaction.

## Recommended first target: Preview

- Network ID: `preview`
- RPC: `https://rpc.preview.midnight.network`
- GraphQL indexer: `https://indexer.preview.midnight.network/api/v4/graphql`
- Indexer WS: `wss://indexer.preview.midnight.network/api/v4/graphql/ws`
- Faucet: [Preview faucet](https://midnight-tmnight-preview.nethermind.dev/)
- Explorer: [Preview explorer](https://preview.midnightexplorer.com/)

Preprod uses Blockfrost RPC/indexer and requires a Midnight Preprod project token. `src/network.ts` now configures those endpoints and requires `BLOCKFROST_PROJECT_ID` when resolving Preprod. Provider connectivity is not yet verified because the repo's SDK is still Ledger 8-era. Never put a real token in source control. In PowerShell, set it for the current session with `$env:BLOCKFROST_PROJECT_ID = '<your-token>'`.

## Intended sequence after implementation

1. Full M2 compile and M2 local tests.
2. Local deploy/reconnect/transaction/indexer rehearsal.
3. Start compatible proof server and check readiness.
4. Select Preview and verify RPC/indexer connectivity.
5. Check dedicated wallet tNIGHT/DUST balances.
6. Review configuration and get user confirmation.
7. Deploy M2, capture address/transaction reference, reconnect and independently verify public state.

Exact script names will be added after a working Ledger 9 M2 path exists. Do not substitute `npm run setup -- --network preview`: it compiles/deploys M1 `hello-world` using the older SDK set.

## Evidence to retain

Compiler version/source hash, locked package versions, network/endpoints, public contract address, deployment and test transaction refs, independent indexer readback, and explorer link. Never retain mnemonic, private key, private state, secret witness or actual Blockfrost credentials.
