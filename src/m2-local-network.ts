import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDemoPrivateState, type PrivateState } from './m2-private-state.ts';
import { NETWORK_CONFIGS } from './network.ts';
import type { WalletContext } from './wallet.ts';

// Keep the M2 local deployment isolated from M1's deployment address and
// private-state store. For testnet later, update this network selection only
// after the whole client has migrated to the official Ledger 9 SDK set.
export const M2_LOCAL_NETWORK = 'undeployed' as const;
export const M2_LOCAL_CONFIG = NETWORK_CONFIGS[M2_LOCAL_NETWORK];
export const M2_LOCAL_PRIVATE_STATE_ID = 'scholarfundV0LocalPrivateState';
export const M2_LOCAL_PRIVATE_STATE_STORE = 'scholarfund-m2-local-state';
export const M2_LOCAL_DEPLOYMENT_FILE = '.scholarfund-m2-local-deployment.json';
export const M2_LOCAL_PRIVATE_STATE_PASSWORD =
  process.env.M2_LOCAL_PRIVATE_STATE_PASSWORD?.trim() || 'ScholarFund-M2-Local-Only-Change-Me';
// Keep the atomic deploy payload small. The remaining verifier keys are
// installed one circuit per maintenance transaction after deployment.
export const M2_INITIAL_DEPLOY_CIRCUITS = ['createFund'] as const;

export function assertLocalDevnetRunning(): void {
  const result = spawnSync('docker', ['compose', 'ps', '--status', 'running', '--services'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error('Docker Desktop is unavailable. Start it, wait for the Linux engine, then run `npm run devnet:up`.');
  }
  const running = new Set(result.stdout.split(/\r?\n/).map((line) => line.trim()));
  const missing = ['node', 'indexer', 'proof-server'].filter((service) => !running.has(service));
  if (missing.length) {
    throw new Error(`Local Midnight services are not running: ${missing.join(', ')}. Run npm run devnet:up.`);
  }
}

export async function initializeM2LocalSdk(): Promise<void> {
  const { WebSocket } = await import('ws');
  (globalThis as any).WebSocket = WebSocket;
}

const here = path.dirname(fileURLToPath(import.meta.url));
export const M2_ARTIFACT_DIR = path.resolve(here, '..', 'contracts', 'managed', 'scholarfund-v0');
export const M2_CONTRACT_MODULE_PATH = path.join(M2_ARTIFACT_DIR, 'contract', 'index.js');

export type M2DeploymentRecord = {
  version: 1 | 2;
  network: typeof M2_LOCAL_NETWORK;
  contractName: 'scholarfund-v0';
  contractAddress: string;
  deployer: string;
  deployedAt: string;
  deploymentTxId: string;
  blockHeight: number;
  privateStateId: string;
  deploymentStatus?: 'installing-verifier-keys' | 'complete';
  installedCircuits?: string[];
};

export function readM2Deployment(cwd = process.cwd()): M2DeploymentRecord | null {
  const file = path.join(cwd, M2_LOCAL_DEPLOYMENT_FILE);
  if (!fs.existsSync(file)) return null;
  const value = JSON.parse(fs.readFileSync(file, 'utf8')) as M2DeploymentRecord;
  if ((value.version !== 1 && value.version !== 2) || value.contractName !== 'scholarfund-v0' || !value.contractAddress) {
    throw new Error(`Invalid ${M2_LOCAL_DEPLOYMENT_FILE}; remove it only if the local chain was reset.`);
  }
  return value;
}

export function writeM2Deployment(record: M2DeploymentRecord, cwd = process.cwd()): void {
  const file = path.join(cwd, M2_LOCAL_DEPLOYMENT_FILE);
  const temp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temp, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(temp, file);
}

export function witnessImplementations() {
  const witness = (name: keyof PrivateState) => ({ privateState }: { privateState: PrivateState }) => [privateState, privateState[name]] as const;
  return {
    donorSecret: witness('donorSecret'),
    fixtureIssuerSecret: witness('fixtureIssuerSecret'),
    committeeSecret: witness('committeeSecret'),
    applicantSecret: witness('applicantSecret'),
  };
}

export async function loadM2Contract(privateState: PrivateState = createDemoPrivateState()) {
  if (!fs.existsSync(M2_CONTRACT_MODULE_PATH) || !fs.existsSync(path.join(M2_ARTIFACT_DIR, 'keys')) || !fs.existsSync(path.join(M2_ARTIFACT_DIR, 'zkir'))) {
    throw new Error('Full M2 artifacts are missing. Run `npm run compile:m2` (not compile:m2:fast) first.');
  }
  const { CompiledContract } = await import('@midnight-ntwrk/midnight-js-protocol/compact-js');
  const { ContractState: RuntimeContractState } = await import('@midnight-ntwrk/compact-runtime');
  const contractModule = await import(pathToFileURL(M2_CONTRACT_MODULE_PATH).href) as any;
  const witnesses = witnessImplementations();
  const compiledContract = CompiledContract.make('scholarfund-v0', contractModule.Contract).pipe(
    CompiledContract.withWitnesses(witnesses as never),
    CompiledContract.withCompiledFileAssets(M2_ARTIFACT_DIR),
  );
  const selected = new Set<string>(M2_INITIAL_DEPLOY_CIRCUITS);
  const deployContractClass = class extends contractModule.Contract {
    constructor(...args: any[]) {
      super(...args);
      this.provableCircuits = Object.fromEntries(
        Object.entries(this.provableCircuits).filter(([circuitId]) => selected.has(circuitId)),
      );
    }

    initialState(...args: any[]) {
      const initialized = super.initialState(...args);
      const compactState = new RuntimeContractState();
      compactState.data = initialized.currentContractState.data;
      compactState.balance = initialized.currentContractState.balance;
      for (const circuitId of selected) {
        const operation = initialized.currentContractState.operation(circuitId);
        if (operation) compactState.setOperation(circuitId, operation);
      }
      // Keep uninstalled circuit IDs absent so Midnight.js maintenance
      // transactions can add them in later waves.
      return { ...initialized, currentContractState: compactState };
    }
  };
  const stagedDeployCompiledContract = CompiledContract.make('scholarfund-v0-staged-deploy', deployContractClass).pipe(
    CompiledContract.withWitnesses(witnesses as never),
    CompiledContract.withCompiledFileAssets(M2_ARTIFACT_DIR),
  );
  const circuitIds = Object.keys(new contractModule.Contract(witnesses).provableCircuits);
  if (M2_INITIAL_DEPLOY_CIRCUITS.some((id) => !circuitIds.includes(id))) {
    throw new Error('Initial M2 deploy circuit list does not match the compiled contract.');
  }
  return { contractModule, compiledContract, stagedDeployCompiledContract, circuitIds, privateState, witnesses };
}

export async function createM2Providers(walletCtx: WalletContext, options: { logTxProgress?: boolean } = {}) {
  // This script is local-only. The fallback password is a demo value and must
  // never be reused for a public testnet deployment or real private state.
  const privateStoragePassword = M2_LOCAL_PRIVATE_STATE_PASSWORD;
  await initializeM2LocalSdk();
  const [proof, indexer, privateState] = await Promise.all([
    import('@midnight-ntwrk/midnight-js-http-client-proof-provider'),
    import('@midnight-ntwrk/midnight-js-indexer-public-data-provider'),
    import('@midnight-ntwrk/midnight-js-level-private-state-provider'),
  ]);
  const walletProvider = {
    getCoinPublicKey: () => walletCtx.shieldedSecretKeys.coinPublicKey,
    getEncryptionPublicKey: () => walletCtx.shieldedSecretKeys.encryptionPublicKey,
    async balanceTx(tx: any, ttl?: Date) {
      if (options.logTxProgress) console.log('Balancing transaction and preparing its DUST fee...');
      const recipe = await walletCtx.wallet.balanceUnboundTransaction(
        tx,
        { shieldedSecretKeys: walletCtx.shieldedSecretKeys, dustSecretKey: walletCtx.dustSecretKey },
        { ttl: ttl ?? new Date(Date.now() + 30 * 60 * 1000) },
      );
      if (options.logTxProgress) console.log('Proving/finalizing the DUST fee...');
      const finalized = await walletCtx.wallet.finalizeRecipe(recipe);
      if (options.logTxProgress) console.log('Transaction proof and fee are ready.');
      return finalized;
    },
    async submitTx(tx: any) {
      if (options.logTxProgress) console.log('Submitting transaction to the local node...');
      const result = await walletCtx.wallet.submitTransaction(tx);
      if (options.logTxProgress) console.log('Wallet received the transaction result.');
      return result as any;
    },
  };
  const zkConfigProvider = new (await import('@midnight-ntwrk/midnight-js-node-zk-config-provider')).NodeZkConfigProvider(M2_ARTIFACT_DIR);
  const accountId = walletCtx.unshieldedKeystore.getBech32Address().toString();
  return {
    privateStateProvider: privateState.levelPrivateStateProvider({
      midnightDbName: 'midnight-level-db',
      privateStateStoreName: M2_LOCAL_PRIVATE_STATE_STORE,
      accountId,
      privateStoragePasswordProvider: () => privateStoragePassword,
    }),
    publicDataProvider: indexer.indexerPublicDataProvider(M2_LOCAL_CONFIG.indexer, M2_LOCAL_CONFIG.indexerWS),
    zkConfigProvider,
    proofProvider: proof.httpClientProofProvider(M2_LOCAL_CONFIG.proofServer, zkConfigProvider),
    walletProvider,
    midnightProvider: walletProvider,
  };
}

export async function createM2PublicDataProvider() {
  const { indexerPublicDataProvider } = await import('@midnight-ntwrk/midnight-js-indexer-public-data-provider');
  return indexerPublicDataProvider(M2_LOCAL_CONFIG.indexer, M2_LOCAL_CONFIG.indexerWS);
}
