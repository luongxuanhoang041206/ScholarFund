import { assertLocalDevnetRunning, createM2PublicDataProvider, initializeM2LocalSdk, loadM2Contract, M2_LOCAL_CONFIG, M2_LOCAL_NETWORK, readM2Deployment } from '../src/m2-local-network.ts';
import { demoId, toHex } from '../src/m2-policy.ts';

// Read-only, separate-process verification: no private wallet or backend data
// is needed. For a testnet verifier later, replace this network config after
// the SDK/package family has migrated to Ledger 9.
async function main(): Promise<void> {
  assertLocalDevnetRunning();
  await initializeM2LocalSdk();
  const { setNetworkId } = await import('@midnight-ntwrk/midnight-js-network-id');
  setNetworkId(M2_LOCAL_CONFIG.networkId);
  const deployment = readM2Deployment();
  if (!deployment || deployment.network !== M2_LOCAL_NETWORK) {
    throw new Error('No M2 local deployment record found. Deploy M2 locally first.');
  }
  if (deployment.deploymentStatus === 'installing-verifier-keys') {
    throw new Error('M2 deployment is still installing verifier keys. Resume `npm run deploy:m2:local` first.');
  }
  const label = process.argv[2];
  if (!label) throw new Error('Usage: npm run verify:m2:local -- <fund-label> [application-label]');
  const generated = await loadM2Contract();
  const provider = await createM2PublicDataProvider();
  const state = await provider.queryContractState(deployment.contractAddress);
  if (!state) throw new Error('The local indexer returned no state for the recorded M2 contract address.');

  const ledger: any = generated.contractModule.ledger(state.data);
  const fundId = demoId('fund', label);
  console.log(`Network: ${deployment.network}`);
  console.log(`Contract: ${deployment.contractAddress}`);
  console.log(`Fund ${toHex(fundId).slice(0, 12)} present=${ledger.fundStatus.member(fundId)}`);
  if (ledger.fundStatus.member(fundId)) {
    console.log(`  status=${ledger.fundStatus.lookup(fundId)}`);
    console.log(`  budget=${ledger.fundBudget.lookup(fundId)} awarded=${ledger.fundAwardedTotal.lookup(fundId)}`);
    console.log(`  awardCount=${ledger.fundAwardCount.lookup(fundId)} cap=${ledger.fundAwardCap.lookup(fundId)}`);
    const criteriaId = ledger.latestCriteria.lookup(fundId);
    console.log(`  latestCriteria=${toHex(criteriaId)}`);
    console.log(`  criteriaStatus=${ledger.criteriaStatus.lookup(criteriaId)} digest=${toHex(ledger.criteriaCommitment.lookup(criteriaId))}`);
  }

  const applicationLabel = process.argv[3];
  if (applicationLabel) {
    const applicationId = demoId('application', applicationLabel);
    console.log(`Application ${toHex(applicationId).slice(0, 12)} present=${ledger.applicationStatus.member(applicationId)}`);
    if (ledger.applicationStatus.member(applicationId)) {
      console.log(`  status=${ledger.applicationStatus.lookup(applicationId)}`);
      console.log(`  criteria=${toHex(ledger.applicationCriteria.lookup(applicationId))}`);
      const awardId = demoId('award', `${applicationLabel}:award`);
      if (ledger.awardAmount.member(awardId)) console.log(`  award=${ledger.awardAmount.lookup(awardId)}`);
      const payoutId = demoId('payout', `${applicationLabel}:payout`);
      if (ledger.payoutStatus.member(payoutId)) console.log(`  mockPayoutStatus=${ledger.payoutStatus.lookup(payoutId)}`);
    }
  }
}

main().catch((error) => {
  console.error(`M2 local public-state verification failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
