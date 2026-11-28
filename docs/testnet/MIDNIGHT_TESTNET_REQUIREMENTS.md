# Midnight Testnet Requirements (verified 2026-11-25)

Facts below were checked against official Midnight documentation. Midnight is not EVM-compatible: use Compact and Midnight SDK workflows, not Hardhat/Foundry commands.

## Networks

For the first M2 public-network integration, **Preview** is the recommended first target for early experimentation. **Preprod** is intended for final testing, but RPC and indexer are currently served by Blockfrost and require a project token.

| Item | Preview | Preprod |
|---|---|---|
| Network ID | `preview` | `preprod` |
| Ledger | 9.1.0.1 network; current clients use 9.1.0.2 packages | 9.1.0.1 network; current clients use 9.1.0.2 packages |
| Node RPC | `https://rpc.preview.midnight.network` | `https://rpc.midnight-preprod.blockfrost.io?project_id=<PROJECT_TOKEN>` |
| Indexer GraphQL | `https://indexer.preview.midnight.network/api/v4/graphql` | `https://midnight-preprod.blockfrost.io/api/v0?project_id=<PROJECT_TOKEN>` |
| Indexer WS | `wss://indexer.preview.midnight.network/api/v4/graphql/ws` | `wss://midnight-preprod.blockfrost.io/api/v0/ws?project_id=<PROJECT_TOKEN>` |
| Faucet | [Preview faucet](https://midnight-tmnight-preview.nethermind.dev/) | [Preprod faucet](https://midnight-tmnight-preprod.nethermind.dev/) |
| Explorer | [Preview explorer](https://preview.midnightexplorer.com/) (other official listings include Subscan/1AM) | [Preprod explorer](https://preprod.midnightexplorer.com/) (other official listings include Subscan/1AM) |
| Project token | Official Preview endpoints do not list this requirement | Create a Midnight Preprod Blockfrost project; append token to RPC and indexer requests |

The old `rpc.preprod.midnight.network` and `indexer.preprod.midnight.network` hosts previously in the repository were retired in 2026. `src/network.ts` now uses the Blockfrost endpoints above and appends `BLOCKFROST_PROJECT_ID` to each Blockfrost URL; endpoint connectivity still needs an SDK v5 test.

## Compatible Ledger 9 software

| Component | Version |
|---|---:|
| Compact toolchain | 0.36.1 (`language_version` 0.28.0) |
| Compact runtime | 0.21.0 |
| Midnight.js | 5.0.1 |
| Wallet SDK | 2.0.1 |
| Compact.js | 3.0.2 |
| On-chain runtime | 4.0.2 |
| Indexer | 4.4.101 |
| Proof server | 9.0.2 |
| Node.js | 22 or later; workspace has 22.12.0 |

Resolve the exact package family from the official compatibility matrix when migrating. Midnight.js 5 and Wallet SDK 2 contain breaking API changes; do not upgrade just one package. The repo currently has Compact 0.31.1 / language 0.23, runtime 0.16.0, Midnight.js 4.1.1 and Wallet SDK 1.2.0.

## Wallet and transaction fees

Every transaction consumes DUST. On testnet, request tNIGHT from the target network's faucet using the wallet's **unshielded** `mn_addr_...` address, then register NIGHT for DUST generation (called Generate tDUST in Lace). SDK wallet procedures require a local proof server; current official version is 9.0.2. Do not hard-code fees; let the compatible SDK balance against live ledger parameters.

Official funding guidance currently describes rate-limited faucet requests of 5,000 tNIGHT; availability is faucet-controlled. Test tokens have no real value. Deployment cost is not a fixed project constant and must be read from the wallet/network at execution time.

For Preprod's programmatic wallet flow, official guidance requires `BLOCKFROST_PROJECT_ID` and a local proof server. The token must remain in the local environment and out of Git.

## Official deployment and independent-read workflow

1. Fully compile so generated contract, keys and ZKIR artifacts exist.
2. Pair generated `Contract` and compile output using `CompiledContract.make(...)`, attach witness implementations and compiled assets.
3. Build private-state, indexer/public-data, ZK config, proof-server and wallet providers.
4. Call `deployContract(providers, { compiledContract, privateStateId, initialPrivateState, args })`; capture returned address and deployment transaction evidence.
5. Reconnect by address using `findDeployedContract(...)`.
6. Call circuits through `found.callTx.<circuit>(...)`; retain transaction reference data.
7. In a separate reader process, call `publicDataProvider.queryContractState(address)` and decode with generated `ledger(state.data)`.
8. Check the address and transaction references in the selected network explorer.

M1 `src/deploy.ts` demonstrates an older SDK 4 flow but loads only `hello-world`; it is not an M2 deploy script. Implement against the Ledger 9 package set and verify locally first.

## Official references

- [Ledger 9 upgrade and component compatibility](https://docs.midnight.network/relnotes/ledger-9)
- [Networks and environments / endpoints](https://docs.midnight.network/relnotes/network)
- [Funding a wallet and registering NIGHT for DUST](https://docs.midnight.network/guides/acquire-tokens)
- [Deploying and operating a contract](https://docs.midnight.network/guides/deploy-and-operate) — code samples are labeled Ledger 8; use its conceptual workflow with Ledger 9 API/version docs.
- [Midnight.js 5 release notes](https://docs.midnight.network/relnotes/midnight-js/midnight-js-5-0-0)
- [Wallet SDK 2 release notes](https://docs.midnight.network/relnotes/wallet/wallet-sdk-2-0-0)

## Not verified in this workspace

- Installing Compact 0.36.1: WSL returned `Wsl/E_ACCESSDENIED` during audit.
- Compiling M2 with language 0.28/toolchain 0.36.1.
- Resolving/building the full SDK v5 dependency set.
- M2 deployment acceptance, chain transaction, public readback and explorer evidence.
