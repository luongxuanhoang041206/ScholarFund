import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { compact, ContractSim, createDemoPrivateState } from '../src/m2-sim.ts';
import { criteriaCommitment, demoId, toHex } from '../src/m2-policy.ts';

const rl = createInterface({ input: stdin, output: stdout });
const privateState = createDemoPrivateState();
const sim = new ContractSim(privateState);
let fund: { fundId: Uint8Array; policyId: Uint8Array; campaignId: Uint8Array; budget: bigint; capacity: bigint } | undefined;
let applicationId: Uint8Array | undefined;
let awardId: Uint8Array | undefined;
let payoutId: Uint8Array | undefined;
let latestCounter = 0;

const ask = async (label: string, fallback?: string): Promise<string> => {
  const answer = (await rl.question(`${label}${fallback ? ` [${fallback}]` : ''}: `)).trim();
  return answer || fallback || '';
};
const amount = async (label: string, fallback: bigint): Promise<bigint> => {
  const raw = await ask(label, fallback.toString());
  if (!/^\d+$/.test(raw) || BigInt(raw) <= 0n) throw new Error('Nhập số nguyên dương.');
  return BigInt(raw);
};
const id = (kind: string, label: string) => demoId(kind, label);
const showLedger = () => {
  const ledger = sim.ledger();
  console.log('\n=== Trạng thái public (ID rút gọn) ===');
  if (fund) {
    console.log(`Fund ${toHex(fund.fundId).slice(0, 12)} | status=${ledger.fundStatus.lookup(fund.fundId)} | budget=${fund.budget} | awarded=${ledger.fundAwardedTotal.lookup(fund.fundId)} | slots=${ledger.fundAwardCount.lookup(fund.fundId)}/${fund.capacity}`);
    console.log(`Criteria version=${toHex(ledger.latestCriteria.lookup(fund.fundId)).slice(0, 12)} | digest=${toHex(ledger.criteriaCommitment.lookup(fund.policyId)).slice(0, 16)}…`);
  }
  if (applicationId) console.log(`Application ${toHex(applicationId).slice(0, 12)} | status=${ledger.applicationStatus.lookup(applicationId)} | policy=${toHex(ledger.applicationCriteria.lookup(applicationId)).slice(0, 12)}`);
  if (awardId) console.log(`Award ${toHex(awardId).slice(0, 12)} | amount=${ledger.awardAmount.lookup(awardId)}`);
  if (payoutId) console.log(`Payout ${toHex(payoutId).slice(0, 12)} | status=${ledger.payoutStatus.lookup(payoutId)}`);
  if (!fund) console.log('Chưa tạo Fund.');
};

console.log('ScholarFund M2 — CLI kiểm thử thủ công');
console.log('Simulator Compact trong bộ nhớ; dữ liệu mất khi thoát. Eligibility và payout là giả lập.');
try {
  cli: while (true) {
    console.log('\n1 Tạo và mở Fund  2 Tạo/nộp Application  3 Ghi eligibility fixture');
    console.log('4 Bắt đầu review  5 Quyết định  6 Cấp Award  7 Ghi payout giả lập');
    console.log('8 Chuyển trạng thái payout  9 Xem trạng thái  0 Thoát');
    const choice = await ask('Chọn bước');
    try {
      switch (choice) {
        case '1': {
          if (fund) throw new Error('Phiên này đã có Fund. Thoát và chạy lại để tạo bộ dữ liệu mới.');
          const label = await ask('Tên nhãn demo', `demo-${Date.now()}`);
          const budget = await amount('Ngân sách (đơn vị giả lập)', 100n);
          const capacity = await amount('Số suất tối đa', 2n);
          const now = BigInt(Math.floor(Date.now() / 1_000));
          const fundId = id('fund', label), campaignId = id('campaign', label), policyId = id('criteria-version', `${label}:1`);
          sim.call('createFund', fundId, campaignId, budget, capacity, now - 60n, now + 86_400n);
          const minimumGpaMilli = Number(await amount('GPA tối thiểu x1000', 3_200n));
          const maximumAnnualIncomeMinor = Number(await amount('Thu nhập tối đa (đơn vị nhỏ nhất)', 30_000_000n));
          sim.call('createCriteriaDraft', fundId, policyId, 1n, criteriaCommitment({ minimumGpaMilli, maximumAnnualIncomeMinor }));
          sim.call('publishCriteria', fundId, policyId);
          sim.call('openFund', fundId);
          fund = { fundId, campaignId, policyId, budget, capacity };
          console.log('Đã tạo, publish Criteria v1 và mở Fund.');
          break;
        }
        case '2': {
          if (!fund) throw new Error('Tạo Fund trước.');
          if (applicationId) throw new Error('Phiên này đã có Application.');
          const label = await ask('Mã/nickname demo applicant', 'applicant-1');
          applicationId = id('application', `${label}:${++latestCounter}`);
          sim.call('createApplication', applicationId, fund.fundId, fund.policyId);
          sim.call('submitApplication', applicationId);
          console.log('Application đã được nộp; policy version được gắn vào hồ sơ.');
          break;
        }
        case '3': {
          if (!applicationId) throw new Error('Tạo/nộp Application trước.');
          const eligible = (await ask('Fixture kết luận eligible? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(eligible)) throw new Error('Chọn y hoặc n.');
          sim.call('recordEligibilityFixture', applicationId, eligible === 'y');
          console.log('Đã ghi kết quả fixture. Đây chưa phải kiểm chứng ZKP/credential thật.');
          break;
        }
        case '4':
          if (!applicationId) throw new Error('Tạo/nộp Application trước.');
          sim.call('addCommitteeMember', compact.pureCircuits.committeeKey(privateState.committeeSecret));
          sim.call('startCommitteeReview', applicationId);
          console.log('Committee đã bắt đầu review.');
          break;
        case '5': {
          if (!applicationId) throw new Error('Tạo/nộp Application trước.');
          const approved = (await ask('Approve? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(approved)) throw new Error('Chọn y hoặc n.');
          const suggested = fund?.budget ?? 100n;
          sim.call('decideApplication', applicationId, approved === 'y', await amount('Mức đề xuất', suggested));
          console.log(approved === 'y' ? 'Application đã được approve.' : 'Application bị reject.');
          break;
        }
        case '6': {
          if (!fund || !applicationId) throw new Error('Cần Fund và Application.');
          if (awardId) throw new Error('Phiên này đã có Award.');
          const awardAmount = await amount('Số tiền award', 50n);
          awardId = id('award', `${toHex(applicationId)}:award`);
          sim.call('allocateAward', applicationId, awardId, awardAmount);
          console.log('Đã cấp Award trong ledger demo.');
          break;
        }
        case '7':
          if (!awardId) throw new Error('Cấp Award trước.');
          if (payoutId) throw new Error('Payout đã được ghi trong phiên này.');
          payoutId = id('payout', `${toHex(awardId)}:payout`);
          sim.call('recordMockPayout', awardId, payoutId, id('mock-reference', `${Date.now()}`));
          console.log('Đã tạo PayoutRecord giả lập; không có giao dịch tiền thật.');
          break;
        case '8': {
          if (!payoutId) throw new Error('Ghi payout trước.');
          const settled = (await ask('Payout thành công? (y/n)', 'y')).toLowerCase();
          if (!['y', 'n'].includes(settled)) throw new Error('Chọn y hoặc n.');
          sim.call('transitionMockPayout', payoutId, settled === 'y');
          console.log(settled === 'y' ? 'Payout đã settled.' : 'Payout được đánh dấu failed.');
          break;
        }
        case '9': showLedger(); break;
        case '0': break cli;
        default: console.log('Không nhận ra lựa chọn.');
      }
      if (choice !== '0' && choice !== '9') showLedger();
    } catch (error) {
      console.log(`Bước này bị từ chối: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
} finally {
  rl.close();
}
