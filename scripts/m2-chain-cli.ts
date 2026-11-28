import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { demoId, toHex, criteriaCommitment } from '../src/m2-policy.ts';
import { getOrCreateWallet } from '../src/network.ts';
import {
  createM2Providers,
  assertLocalDevnetRunning,
  initializeM2LocalSdk,
  loadM2Contract,
  M2_LOCAL_CONFIG,
  M2_LOCAL_NETWORK,
  M2_LOCAL_PRIVATE_STATE_ID,
  readM2Deployment,
} from '../src/m2-local-network.ts';

const rl = createInterface({ input: stdin, output: stdout });
const ask = async (label: string, fallback?: string) => {
  const answer = (await rl.question(`${label}${fallback ? ` [${fallback}]` : ''}: `)).trim();
  return answer || fallback || '';
};
const positiveBigInt = async (label: string, fallback: bigint): Promise<bigint> => {
  const raw = await ask(label, fallback.toString());
  if (!/^\d+$/.test(raw) || BigInt(raw) <= 0n) throw new Error('Enter a positive integer.');
  return BigInt(raw);
};
const fundIdFor = (name: string) => demoId('fund', name);
const campaignIdFor = (name: string) => demoId('campaign', name);
const criteriaIdFor = (name: string) => demoId('criteria-version', `${name}:1`);
const appIdFor = (name: string) => demoId('application', name);
const awardIdFor = (name: string) => demoId('award', `${name}:award`);
const payoutIdFor = (name: string) => demoId('payout', `${name}:payout`);

async function main(): Promise<void> {
  assertLocalDevnetRunning();
  await initializeM2LocalSdk();
  const [{ findDeployedContract }, { createWallet, persistWalletState }] = await Promise.all([
    import('@midnight-ntwrk/midnight-js-contracts'),
    import('../src/wallet.ts'),
  ]);
  const deployment = readM2Deployment();
  if (!deployment) throw new Error('No M2 local deployment is recorded. Run `npm run deploy:m2:local` first.');
  if (deployment.network !== M2_LOCAL_NETWORK) throw new Error('This CLI only connects to the Docker local devnet.');
  if (deployment.deploymentStatus === 'installing-verifier-keys') {
    throw new Error('M2 deployment is still installing verifier keys. Resume `npm run deploy:m2:local` before using the CLI.');
  }
  const generated = await loadM2Contract();
  const walletCtx = await createWallet({
    network: M2_LOCAL_NETWORK,
    networkConfig: M2_LOCAL_CONFIG,
    seed: getOrCreateWallet(M2_LOCAL_NETWORK).seed,
  });

  try {
    console.log('Syncing with local Midnight devnet...');
    await walletCtx.wallet.waitForSyncedState();
    await persistWalletState(M2_LOCAL_NETWORK, walletCtx);
    const providers = await createM2Providers(walletCtx);
    const deployed: any = await findDeployedContract(providers as any, {
      compiledContract: generated.compiledContract as any,
      contractAddress: deployment.contractAddress,
      privateStateId: M2_LOCAL_PRIVATE_STATE_ID,
      // Do not pass generated.privateState here. loadM2Contract creates a fresh
      // demo state for each process; findDeployedContract would persist it over
      // the original deployment state and break donor/issuer authorization.
    });
    const privateState: any = deployed.deployTxData.private.initialPrivateState;

    const send = async (circuit: string, ...args: unknown[]) => {
      console.log(`Submitting ${circuit}...`);
      const tx = await deployed.callTx[circuit](...args);
      console.log(`  tx=${tx.public.txId} block=${tx.public.blockHeight}`);
      return tx;
    };
    const readLedger = async () => {
      const state = await providers.publicDataProvider.queryContractState(deployment.contractAddress);
      if (!state) throw new Error('Indexer has not returned contract state yet; retry in a few seconds.');
      return generated.contractModule.ledger(state.data);
    };
    const printState = async (fundName: string, appName = '') => {
      const ledger: any = await readLedger();
      const fundId = fundIdFor(fundName);
      console.log('\n=== State read from local indexer ===');
      console.log(`Fund ${toHex(fundId).slice(0, 12)}: ${ledger.fundStatus.member(fundId) ? ledger.fundStatus.lookup(fundId) : 'not found'}`);
      if (ledger.latestCriteria.member(fundId)) {
        const criteriaId = ledger.latestCriteria.lookup(fundId);
        console.log(`Criteria ${toHex(criteriaId).slice(0, 12)}: ${ledger.criteriaStatus.lookup(criteriaId)} digest=${toHex(ledger.criteriaCommitment.lookup(criteriaId)).slice(0, 16)}…`);
      }
      if (appName) {
        const app = appIdFor(appName);
        console.log(`Application ${toHex(app).slice(0, 12)}: ${ledger.applicationStatus.member(app) ? ledger.applicationStatus.lookup(app) : 'not found'}`);
        const award = awardIdFor(appName), payout = payoutIdFor(appName);
        if (ledger.awardAmount.member(award)) console.log(`Award amount: ${ledger.awardAmount.lookup(award)}`);
        if (ledger.payoutStatus.member(payout)) console.log(`Mock payout status: ${ledger.payoutStatus.lookup(payout)}`);
      }
      console.log('Status values are Compact enum numbers; names/order are in contracts/scholarfund-v0.compact.');
    };

    console.log(`Connected to M2 at ${deployment.contractAddress} on local Docker devnet.`);
    console.log('All successful write steps below submit local-chain transactions. Use synthetic IDs and data.');
    while (true) {
      console.log('\n1 Create Fund + publish Criteria + open');
      console.log('2 Create + submit Application  3 Record fixture eligibility');
      console.log('4 Start committee review  5 Decide  6 Allocate Award');
      console.log('7 Record mock payout  8 Set mock payout result');
      console.log('9 Read public state from indexer');
      console.log('10 Negative check: reopen open Fund  11 Negative check: over-budget Award  0 Exit');
      const choice = await ask('Choose step');
      try {
        if (choice === '0') break;
        if (choice === '1') {
          const label = await ask('Synthetic Fund label', `fund-${Date.now()}`);
          const budget = await positiveBigInt('Budget (demo units)', 100n);
          const capacity = await positiveBigInt('Award cap', 2n);
          const minGpa = await positiveBigInt('Minimum GPA x1000', 3_200n);
          const maxIncome = await positiveBigInt('Maximum annual income (minor units)', 30_000_000n);
          const now = BigInt(Math.floor(Date.now() / 1_000));
          const fundId = fundIdFor(label), criteriaId = criteriaIdFor(label);
          await send('createFund', fundId, campaignIdFor(label), budget, capacity, now - 60n, now + 86_400n);
          await send('createCriteriaDraft', fundId, criteriaId, 1n, criteriaCommitment({ minimumGpaMilli: Number(minGpa), maximumAnnualIncomeMinor: Number(maxIncome) }));
          await send('publishCriteria', fundId, criteriaId);
          await send('openFund', fundId);
          console.log(`Use this exact Fund label for later menu steps: ${label}`);
          await printState(label);
        } else if (choice === '2') {
          const fundName = await ask('Fund label');
          const appName = await ask('Synthetic Application label', `app-${Date.now()}`);
          await send('createApplication', appIdFor(appName), fundIdFor(fundName), criteriaIdFor(fundName));
          await send('submitApplication', appIdFor(appName));
          console.log(`Use Application label ${appName} for subsequent steps. One applicant secret can claim once per campaign.`);
          await printState(fundName, appName);
        } else if (choice === '3') {
          const appName = await ask('Application label');
          const eligible = (await ask('Eligible fixture? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(eligible)) throw new Error('Choose y or n.');
          await send('recordEligibilityFixture', appIdFor(appName), eligible === 'y');
          console.log('This is a trusted Boolean fixture, not ZKP or credential validation.');
        } else if (choice === '4') {
          const appName = await ask('Application label');
          const memberKey = generated.contractModule.pureCircuits.committeeKey(privateState.committeeSecret);
          const ledger: any = await readLedger();
          if (!ledger.committeeMembers.member(memberKey)) await send('addCommitteeMember', memberKey);
          await send('startCommitteeReview', appIdFor(appName));
        } else if (choice === '5') {
          const appName = await ask('Application label');
          const approved = (await ask('Approve? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(approved)) throw new Error('Choose y or n.');
          const reason = await positiveBigInt('Reason code (1–65535)', 1n);
          if (reason > 65_535n) throw new Error('Reason code must be at most 65535.');
          await send('decideApplication', appIdFor(appName), approved === 'y', reason);
        } else if (choice === '6') {
          const appName = await ask('Application label');
          const amount = await positiveBigInt('Award amount', 50n);
          await send('allocateAward', appIdFor(appName), awardIdFor(appName), amount);
        } else if (choice === '7') {
          const appName = await ask('Application label');
          await send('recordMockPayout', awardIdFor(appName), payoutIdFor(appName), demoId('mock-reference', `${appName}:local`));
          console.log('Mock record only: no money is transferred.');
        } else if (choice === '8') {
          const appName = await ask('Application label');
          const settled = (await ask('Simulated payout succeeded? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(settled)) throw new Error('Choose y or n.');
          await send('transitionMockPayout', payoutIdFor(appName), settled === 'y');
        } else if (choice === '9') {
          const fundName = await ask('Fund label');
          const appName = await ask('Application label (blank to skip)', '');
          await printState(fundName, appName);
        } else if (choice === '10') {
          const fundName = await ask('Fund label');
          const fundId = fundIdFor(fundName);
          const before: any = await readLedger();
          if (!before.fundStatus.member(fundId) || before.fundStatus.lookup(fundId) !== 1) {
            throw new Error('Negative check expects this Fund to be OPEN.');
          }
          try {
            await send('openFund', fundId);
            throw new Error('Unexpectedly succeeded: contract allowed reopening an already-open Fund.');
          } catch (error) {
            if (error instanceof Error && error.message.startsWith('Unexpectedly succeeded')) throw error;
            const after: any = await readLedger();
            if (after.fundStatus.lookup(fundId) !== before.fundStatus.lookup(fundId)) {
              throw new Error('Fund status changed after the rejected transition.');
            }
            console.log('Expected Compact guard rejection; public Fund status is unchanged.');
          }
        } else if (choice === '11') {
          const fundName = await ask('Fund label');
          const appName = await ask('Approved Application label');
          const before: any = await readLedger();
          const fundId = fundIdFor(fundName), appId = appIdFor(appName);
          if (!before.applicationStatus.member(appId) || before.applicationStatus.lookup(appId) !== 5) {
            throw new Error('Negative check expects an APPROVED application.');
          }
          const budget = before.fundBudget.lookup(fundId);
          const total = before.fundAwardedTotal.lookup(fundId);
          try {
            await send('allocateAward', appId, demoId('award', `${appName}:over-budget-check`), budget - total + 1n);
            throw new Error('Unexpectedly succeeded: contract allowed an over-budget Award.');
          } catch (error) {
            if (error instanceof Error && error.message.startsWith('Unexpectedly succeeded')) throw error;
            const after: any = await readLedger();
            if (after.fundAwardedTotal.lookup(fundId) !== total) {
              throw new Error('Awarded total changed after the rejected allocation.');
            }
            console.log('Expected Compact budget guard rejection; awarded total is unchanged.');
          }
        } else {
          console.log('Unknown menu choice.');
        }
      } catch (error) {
        console.error(`Step failed: ${error instanceof Error ? error.message : String(error)}`);
        console.error('If earlier transactions in a multi-step action succeeded, those on-chain steps remain. Use a fresh synthetic label or inspect option 9.');
      }
    }
  } finally {
    await persistWalletState(M2_LOCAL_NETWORK, walletCtx);
    await walletCtx.wallet.stop();
    rl.close();
  }
}

main().catch((error) => {
  console.error(`M2 local CLI failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
  rl.close();
});
