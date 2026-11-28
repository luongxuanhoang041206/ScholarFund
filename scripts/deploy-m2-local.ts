import { getOrCreateWallet } from '../src/network.ts';
import {
  createM2Providers,
  assertLocalDevnetRunning,
  initializeM2LocalSdk,
  loadM2Contract,
  M2_LOCAL_CONFIG,
  M2_LOCAL_NETWORK,
  M2_LOCAL_PRIVATE_STATE_ID,
  type M2DeploymentRecord,
  readM2Deployment,
  writeM2Deployment,
} from '../src/m2-local-network.ts';

// This entry point is deliberately hard-wired to the Docker local devnet.
// Testnet migration belongs at M2_LOCAL_NETWORK/M2_LOCAL_CONFIG and the
// package/provider versions in package.json; changing only this constant is
// unsafe because the current client is Ledger 8-era.
if (M2_LOCAL_NETWORK !== 'undeployed') throw new Error('This script is local-devnet only.');

async function waitForProofServer(): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await fetch(M2_LOCAL_CONFIG.proofServer, { signal: AbortSignal.timeout(2_000) });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw new Error('Local proof server is unavailable. Start Docker Desktop, then run `docker compose up -d --wait`.');
}

async function prepareLocalDust(walletCtx: any, unshieldedToken: () => any): Promise<void> {
  const Rx = await import('rxjs');
  let state = await walletCtx.wallet.waitForSyncedState();
  const available = state.unshielded.availableCoins.filter((coin: any) => !coin.meta?.registeredForDustGeneration);
  if (available.length) {
    console.log(`Registering ${available.length} local NIGHT UTXO(s) for DUST...`);
    const recipe = await walletCtx.wallet.registerNightUtxosForDustGeneration(
      available,
      walletCtx.unshieldedKeystore.getPublicKey(),
      (payload) => walletCtx.unshieldedKeystore.signData(payload),
    );
    await walletCtx.wallet.submitTransaction(await walletCtx.wallet.finalizeRecipe(recipe));
  }
  state = await walletCtx.wallet.waitForSyncedState();
  if ((state.unshielded.balances[unshieldedToken().raw] ?? 0n) === 0n) {
    throw new Error('The local genesis wallet has no NIGHT. Check Docker node health/configuration.');
  }
  if (state.dust.balance(new Date()) === 0n) {
    console.log('Waiting for local DUST generation...');
    await Rx.firstValueFrom(walletCtx.wallet.state().pipe(
      Rx.throttleTime(2_000),
      Rx.filter((next) => next.isSynced && next.dust.balance(new Date()) > 0n),
      Rx.timeout({ first: 300_000 }),
    ));
  }
}

async function main(): Promise<void> {
  assertLocalDevnetRunning();
  await initializeM2LocalSdk();
  const [{ createWallet, persistWalletState, unshieldedToken }, { deployContract }] = await Promise.all([
    import('../src/wallet.ts'),
    import('@midnight-ntwrk/midnight-js-contracts'),
  ]);
  const force = process.argv.includes('--force-local');
  const previous = readM2Deployment();
  if (previous && previous.deploymentStatus !== 'installing-verifier-keys' && !force) {
    throw new Error(`M2 local contract already recorded at ${previous.contractAddress}. Use --force-local only after confirming this is the local devnet.`);
  }
  if (previous?.deploymentStatus === 'installing-verifier-keys' && force) {
    throw new Error('An M2 staged deployment is already in progress. Resume it without --force-local; force would strand its maintenance key.');
  }

  const seed = getOrCreateWallet(M2_LOCAL_NETWORK).seed;
  const generated = await loadM2Contract();
  const walletCtx = await createWallet({ network: M2_LOCAL_NETWORK, networkConfig: M2_LOCAL_CONFIG, seed });
  try {
    console.log('Syncing wallet with local Midnight devnet...');
    await walletCtx.wallet.waitForSyncedState();
    await persistWalletState(M2_LOCAL_NETWORK, walletCtx);
    await prepareLocalDust(walletCtx, unshieldedToken);
    await waitForProofServer();

    const providers = await createM2Providers(walletCtx, { logTxProgress: true });
    const donorAddress = walletCtx.unshieldedKeystore.getBech32Address().toString();
    const { submitInsertVerifierKeyTx } = await import('@midnight-ntwrk/midnight-js-contracts');
    let record: M2DeploymentRecord;
    if (previous?.deploymentStatus === 'installing-verifier-keys') {
      record = previous;
      const existingContract = await providers.publicDataProvider.queryContractState(record.contractAddress);
      if (!existingContract) {
        throw new Error(`Staged deployment ${record.contractAddress} is not present on the current local chain. Check whether Docker volumes were reset; do not delete the record until confirmed.`);
      }
      console.log(`Resuming staged deployment at ${record.contractAddress}...`);
    } else {
      console.log(`Deploying the initial verifier-key wave (${generated.stagedDeployCompiledContract ? 'createFund' : ''})...`);
      console.log('Building and submitting the initial contract deployment...');
      const deployed = await deployContract(providers as any, {
        compiledContract: generated.stagedDeployCompiledContract as any,
        args: [
          generated.contractModule.pureCircuits.donorKey(generated.privateState.donorSecret),
          generated.contractModule.pureCircuits.fixtureIssuerKey(generated.privateState.fixtureIssuerSecret),
        ],
        privateStateId: M2_LOCAL_PRIVATE_STATE_ID,
        initialPrivateState: generated.privateState,
      });
      console.log('Initial deployment transaction confirmed; preparing verifier-key waves...');
      const tx = (deployed as any).deployTxData.public;
      record = {
        version: 2,
        network: M2_LOCAL_NETWORK,
        contractName: 'scholarfund-v0',
        contractAddress: tx.contractAddress as string,
        deployer: donorAddress,
        deployedAt: new Date().toISOString(),
        deploymentTxId: String(tx.txId ?? ''),
        blockHeight: Number(tx.blockHeight ?? 0),
        privateStateId: M2_LOCAL_PRIVATE_STATE_ID,
        deploymentStatus: 'installing-verifier-keys',
        installedCircuits: [],
      };
      writeM2Deployment(record);
      console.log(`Initial contract deployed: ${record.contractAddress}`);
    }

    const installed = new Set(record.installedCircuits ?? []);
    const currentState = await providers.publicDataProvider.queryContractState(record.contractAddress);
    if (!currentState) throw new Error('Indexer has not returned the staged M2 contract state yet; rerun deploy:m2:local to resume.');
    for (const circuitId of generated.circuitIds) {
      const onChainKey = currentState.operation(circuitId)?.verifierKey;
      if (onChainKey?.length) {
        installed.add(circuitId);
        continue;
      }
      console.log(`Installing verifier key ${circuitId} (${installed.size + 1}/${generated.circuitIds.length})...`);
      const verifierKey = await (providers.zkConfigProvider as any).getVerifierKey(circuitId);
      await submitInsertVerifierKeyTx(
        providers as any,
        generated.compiledContract as any,
        record.contractAddress as any,
        circuitId as any,
        verifierKey,
      );
      installed.add(circuitId);
      record = { ...record, installedCircuits: [...installed] };
      writeM2Deployment(record);
      await persistWalletState(M2_LOCAL_NETWORK, walletCtx);
    }

    const finalState = await providers.publicDataProvider.queryContractState(record.contractAddress);
    const missingKeys = generated.circuitIds.filter((circuitId: string) => !finalState?.operation(circuitId)?.verifierKey?.length);
    if (missingKeys.length) {
      throw new Error(`Verifier-key installation is incomplete (${missingKeys.join(', ')}). Rerun deploy:m2:local to resume.`);
    }
    record = { ...record, deploymentStatus: 'complete', installedCircuits: [...installed] };
    writeM2Deployment(record);
    await persistWalletState(M2_LOCAL_NETWORK, walletCtx);
    console.log('\nAll M2 verifier keys are installed on the local Docker devnet.');
    console.log(`Contract: ${record.contractAddress}`);
    console.log(`Tx: ${record.deploymentTxId || '(not returned)'}`);
    console.log(`Block: ${record.blockHeight || '(not returned)'}`);
    console.log(`Installed ${installed.size}/${generated.circuitIds.length} circuit verifier keys.`);
    console.log('Saved resumable deployment metadata to .scholarfund-m2-local-deployment.json');
    console.log('Next: npm run cli:m2:local');
  } finally {
    await walletCtx.wallet.stop();
  }
}

function printSafeErrorChain(root: unknown): void {
  const seen = new Set<object>();
  const visit = (value: unknown, label: string, depth: number): void => {
    if (depth > 7 || value == null) return;
    if (typeof value !== 'object') {
      if (typeof value === 'string') console.error(`${label}: ${value}`);
      return;
    }
    if (seen.has(value)) return;
    seen.add(value);
    const item = value as Record<string, unknown>;
    const tag = typeof item._tag === 'string' ? item._tag : value instanceof Error ? value.name : 'cause';
    const message = typeof item.message === 'string' ? item.message : '';
    console.error(`${label}${tag ? ` [${tag}]` : ''}${message ? `: ${message}` : ''}`);
    // Deliberately omit txData, serialized transactions and proof material.
    for (const key of ['cause', 'failure', 'defect', 'error', 'reason', 'left', 'right', 'sequential', 'parallel']) {
      if (key in item) visit(item[key], `${label}.${key}`, depth + 1);
    }
  };
  visit(root, 'Error', 0);
}

main().catch((error) => {
  console.error(`M2 local deployment failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  printSafeErrorChain(error);
  process.exitCode = 1;
});
