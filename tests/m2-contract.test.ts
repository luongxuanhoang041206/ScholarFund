import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { canonicalCriteria, criteriaCommitment, demoId, toHex } from '../src/m2-policy.ts';
import { compact, ContractSim, createDemoPrivateState, type PrivateState } from '../src/m2-sim.ts';
const STATUS = { INELIGIBLE: 2, AWARDED: 7, PAYOUT_RECORDED: 8, PAYOUT_SETTLED: 1 } as const;
const secrets = createDemoPrivateState;

function rejectsWithoutMutation(sim: ContractSim, call: () => unknown, message: string): void {
  const before = sim.snapshot();
  assert.throws(call, new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(sim.snapshot(), before, 'failed Compact transition changed authoritative ledger state');
}

function assertNoPrivateBytes(sim: ContractSim, state: PrivateState, extra: Uint8Array[] = []): void {
  const publicBytes: Uint8Array[] = [];
  const visit = (value: unknown): void => {
    if (value instanceof Uint8Array) { publicBytes.push(value); return; }
    if (value && typeof value === 'object' && Symbol.iterator in value) {
      for (const item of value as Iterable<unknown>) Array.isArray(item) ? item.forEach(visit) : visit(item);
      return;
    }
    if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(sim.ledger());
  for (const secret of [...Object.values(state), ...extra]) {
    const hex = Buffer.from(secret).toString('hex');
    assert.ok(!publicBytes.some((bytes) => Buffer.from(bytes).toString('hex').includes(hex)), 'private role secret appeared in public ledger');
  }
}

const criteriaV1 = { minimumGpaMilli: 3_200, maximumAnnualIncomeMinor: 30_000_000 };
const criteriaV2 = { minimumGpaMilli: 3_400, maximumAnnualIncomeMinor: 28_000_000 };

function bootstrapFund(sim: ContractSim, suffix: string, budget = 100n, capacity = 1n) {
  const fundId = demoId('fund', suffix);
  const campaignId = demoId('campaign', suffix);
  const policyV1 = demoId('criteria-version', `${suffix}:1`);
  const now = BigInt(Math.floor(Date.now() / 1_000));
  sim.call('createFund', fundId, campaignId, budget, capacity, now - 60n, now + 3_600n);
  sim.call('createCriteriaDraft', fundId, policyV1, 1n, criteriaCommitment(criteriaV1));
  sim.call('publishCriteria', fundId, policyV1);
  sim.call('openFund', fundId);
  return { fundId, campaignId, policyV1, now };
}

function createApprovedApplication(sim: ContractSim, fund: ReturnType<typeof bootstrapFund>, name: string): Uint8Array {
  const appId = demoId('application', name);
  sim.call('createApplication', appId, fund.fundId, fund.policyV1);
  sim.call('submitApplication', appId);
  sim.call('recordEligibilityFixture', appId, true);
  sim.call('startCommitteeReview', appId);
  sim.call('decideApplication', appId, true, 100n);
  return appId;
}

test('canonical policy representation and commitment are deterministic', () => {
  assert.equal(canonicalCriteria({ maximumAnnualIncomeMinor: 30_000_000, minimumGpaMilli: 3_200 }), canonicalCriteria(criteriaV1));
  assert.equal(toHex(criteriaCommitment(criteriaV1)).length, 64);
  assert.notDeepEqual(criteriaCommitment(criteriaV1), criteriaCommitment(criteriaV2));
  assert.throws(() => canonicalCriteria({ ...criteriaV1, personalDocument: 'secret' } as any));
});

test('Compact v1/v2 policy, application, decision, award, and simulated payout flow', () => {
  const ps = secrets();
  const sim = new ContractSim(ps);
  const fund = bootstrapFund(sim, 'full-flow');
  const appId = demoId('application', 'application-v1');
  const policyV2 = demoId('criteria-version', 'full-flow:2');
  sim.call('createApplication', appId, fund.fundId, fund.policyV1);
  sim.call('submitApplication', appId);
  sim.call('createCriteriaDraft', fund.fundId, policyV2, 2n, criteriaCommitment(criteriaV2));
  sim.call('publishCriteria', fund.fundId, policyV2);
  rejectsWithoutMutation(sim, () => sim.call('updateCriteriaDraft', fund.policyV1, criteriaCommitment(criteriaV2)), 'Published policy is immutable');
  const skippedPolicy = demoId('criteria-version', 'full-flow:4');
  sim.call('createCriteriaDraft', fund.fundId, skippedPolicy, 4n, criteriaCommitment(criteriaV2));
  rejectsWithoutMutation(sim, () => sim.call('publishCriteria', fund.fundId, skippedPolicy), 'stale or skipped');
  assert.equal(toHex(sim.ledger().applicationCriteria.lookup(appId)), toHex(fund.policyV1));
  assert.equal(toHex(sim.ledger().criteriaCommitment.lookup(fund.policyV1)), toHex(criteriaCommitment(criteriaV1)));

  sim.call('recordEligibilityFixture', appId, true);
  sim.call('addCommitteeMember', compact.pureCircuits.committeeKey(ps.committeeSecret));
  rejectsWithoutMutation(sim, () => sim.call('decideApplication', appId, true, 100n), 'not awaiting a decision');
  sim.call('startCommitteeReview', appId);
  sim.call('decideApplication', appId, true, 100n);
  const awardId = demoId('award', 'full-flow');
  rejectsWithoutMutation(sim, () => sim.call('allocateAward', appId, awardId, 101n), 'Fund budget exceeded');
  sim.call('allocateAward', appId, awardId, 75n);
  assert.equal(sim.ledger().awardAmount.lookup(awardId), 75n);
  assert.equal(toHex(sim.ledger().awardCriteria.lookup(awardId)), toHex(fund.policyV1));
  rejectsWithoutMutation(sim, () => sim.call('allocateAward', appId, awardId, 1n), 'Application already has an award');
  rejectsWithoutMutation(sim, () => sim.call('recordMockPayout', demoId('award', 'missing'), demoId('payout', 'missing'), demoId('reference', 'missing')), 'Unknown award');

  const payoutId = demoId('payout', 'full-flow');
  const mockRef = demoId('mock-reference', 'simulated-transfer-001');
  sim.call('recordMockPayout', awardId, payoutId, mockRef);
  assert.equal(sim.ledger().payoutStatus.lookup(payoutId), 0);
  rejectsWithoutMutation(sim, () => sim.call('recordMockPayout', awardId, demoId('payout', 'duplicate'), mockRef), 'Payout already recorded for award');
  sim.call('transitionMockPayout', payoutId, true);
  assert.equal(sim.ledger().payoutStatus.lookup(payoutId), STATUS.PAYOUT_SETTLED);
  rejectsWithoutMutation(sim, () => sim.call('transitionMockPayout', payoutId, false), 'already terminal');
  assert.equal(sim.ledger().applicationStatus.lookup(appId), STATUS.PAYOUT_RECORDED);
  assert.equal(sim.ledger().fundAwardedTotal.lookup(fund.fundId), 75n);
  assert.equal(sim.ledger().fundAwardCount.lookup(fund.fundId), 1n);
  assertNoPrivateBytes(sim, ps, [
    Uint8Array.from(Buffer.from('synthetic-applicant-gpa:4.0')),
    Uint8Array.from(Buffer.from('synthetic-applicant-income:1200000')),
    Uint8Array.from(Buffer.from('synthetic-personal-document-marker')),
  ]);
});

test('unauthorized actions, duplicate claims, ineligible awards, budget, and capacity are rejected atomically', () => {
  const ps = secrets();
  const sim = new ContractSim(ps);
  const fund = bootstrapFund(sim, 'security', 100n, 1n);
  rejectsWithoutMutation(
    sim,
    () => sim.call('createFund', demoId('fund', 'invalid-budget'), demoId('campaign', 'invalid-budget'), 0n, 1n, 1n, 2n),
    'Budget must be positive',
  );
  rejectsWithoutMutation(sim, () => sim.call('openFund', fund.fundId), 'cannot be opened from this state');
  rejectsWithoutMutation(
    sim,
    () => sim.call('configureFund', fund.fundId, 90n, 1n, fund.now - 60n, fund.now + 3_600n),
    'Fund is not a draft',
  );
  const unauthorized = { ...ps, donorSecret: randomBytes(32) };
  sim.privateState = unauthorized;
  rejectsWithoutMutation(sim, () => sim.call('createFund', demoId('fund', 'bad'), demoId('campaign', 'bad'), 10n, 1n, 1n, 2n), 'Unauthorized donor');
  sim.privateState = ps;

  const appId = demoId('application', 'security-app');
  rejectsWithoutMutation(
    sim,
    () => sim.call('createApplication', appId, demoId('fund', 'missing'), fund.policyV1),
    'Unknown fund',
  );
  rejectsWithoutMutation(
    sim,
    () => sim.call('createApplication', appId, fund.fundId, demoId('criteria-version', 'unpublished')),
    'Unknown criteria version',
  );
  sim.call('createApplication', appId, fund.fundId, fund.policyV1);
  rejectsWithoutMutation(sim, () => sim.call('recordEligibilityFixture', appId, true), 'not awaiting eligibility');
  rejectsWithoutMutation(sim, () => sim.call('createApplication', demoId('application', 'duplicate'), fund.fundId, fund.policyV1), 'Duplicate application for campaign');
  rejectsWithoutMutation(sim, () => sim.call('decideApplication', appId, true, 1n), 'Unauthorized committee member');
  const wrongApplicant = { ...ps, applicantSecret: randomBytes(32) };
  sim.privateState = wrongApplicant;
  rejectsWithoutMutation(sim, () => sim.call('submitApplication', appId), 'Applicant authorization mismatch');
  sim.privateState = ps;
  sim.call('submitApplication', appId);
  const wrongFixtureIssuer = { ...ps, fixtureIssuerSecret: randomBytes(32) };
  sim.privateState = wrongFixtureIssuer;
  rejectsWithoutMutation(sim, () => sim.call('recordEligibilityFixture', appId, true), 'Unauthorized eligibility fixture issuer');
  sim.privateState = ps;
  sim.call('recordEligibilityFixture', appId, false);
  sim.call('addCommitteeMember', compact.pureCircuits.committeeKey(ps.committeeSecret));
  rejectsWithoutMutation(sim, () => sim.call('startCommitteeReview', appId), 'Only eligible applications can be reviewed');
  rejectsWithoutMutation(sim, () => sim.call('allocateAward', appId, demoId('award', 'ineligible'), 1n), 'Only approved applications can receive awards');
  assert.equal(sim.ledger().applicationStatus.lookup(appId), STATUS.INELIGIBLE);
  sim.call('closeFund', fund.fundId);
  rejectsWithoutMutation(sim, () => sim.call('closeFund', fund.fundId), 'cannot be closed from this state');
  rejectsWithoutMutation(sim, () => sim.call('openFund', fund.fundId), 'cannot be opened from this state');
  rejectsWithoutMutation(
    sim,
    () => sim.call('createApplication', demoId('application', 'closed-fund'), fund.fundId, fund.policyV1),
    'Fund is not open',
  );

  // A second application is approved with a distinct applicant secret, then the first award exhausts slot capacity.
  const secondFund = bootstrapFund(sim, 'capacity', 100n, 1n);
  const first = createApprovedApplication(sim, secondFund, 'capacity-first');
  const secondSecret = randomBytes(32);
  sim.privateState = { ...ps, applicantSecret: secondSecret };
  const second = demoId('application', 'capacity-second');
  sim.call('createApplication', second, secondFund.fundId, secondFund.policyV1);
  sim.call('submitApplication', second);
  sim.privateState = ps;
  sim.call('recordEligibilityFixture', second, true);
  sim.call('startCommitteeReview', second);
  sim.call('decideApplication', second, true, 100n);
  sim.call('allocateAward', first, demoId('award', 'capacity-first'), 70n);
  rejectsWithoutMutation(sim, () => sim.call('allocateAward', second, demoId('award', 'capacity-second'), 1n), 'Award capacity exceeded');

  const budgetFund = bootstrapFund(sim, 'budget', 50n, 2n);
  const budgetFirst = createApprovedApplication(sim, budgetFund, 'budget-first');
  const budgetSecondSecret = randomBytes(32);
  sim.privateState = { ...ps, applicantSecret: budgetSecondSecret };
  const budgetSecond = demoId('application', 'budget-second');
  sim.call('createApplication', budgetSecond, budgetFund.fundId, budgetFund.policyV1);
  sim.call('submitApplication', budgetSecond);
  sim.privateState = ps;
  sim.call('recordEligibilityFixture', budgetSecond, true);
  sim.call('startCommitteeReview', budgetSecond);
  sim.call('decideApplication', budgetSecond, true, 100n);
  sim.call('allocateAward', budgetFirst, demoId('award', 'budget-first'), 40n);
  rejectsWithoutMutation(sim, () => sim.call('allocateAward', budgetSecond, demoId('award', 'budget-second'), 11n), 'Fund budget exceeded');
});
