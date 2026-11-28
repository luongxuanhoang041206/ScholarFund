import { createHash } from 'node:crypto';

export interface ScholarshipCriteria {
  schema: 'scholarfund.criteria.v1';
  minimumGpaMilli: number;
  maximumAnnualIncomeMinor: number;
}

export interface CriteriaInput {
  minimumGpaMilli: number;
  maximumAnnualIncomeMinor: number;
}

function requireSafeInteger(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError(`${name} must be a safe integer between ${min} and ${max}`);
  }
  return value;
}

/** Normalize demo criteria to a stable, versioned data shape. GPA is in thousandths. */
export function normalizeCriteria(input: CriteriaInput): ScholarshipCriteria {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Criteria must be an object');
  }

  const keys = Object.keys(input).sort();
  if (keys.join(',') !== 'maximumAnnualIncomeMinor,minimumGpaMilli') {
    throw new TypeError('Criteria must contain only minimumGpaMilli and maximumAnnualIncomeMinor');
  }

  return {
    schema: 'scholarfund.criteria.v1',
    minimumGpaMilli: requireSafeInteger(input.minimumGpaMilli, 'minimumGpaMilli', 0, 4_000),
    maximumAnnualIncomeMinor: requireSafeInteger(
      input.maximumAnnualIncomeMinor,
      'maximumAnnualIncomeMinor',
      0,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

/** Canonical JSON with explicit property order; it contains policy, not applicant data. */
export function canonicalCriteria(input: CriteriaInput): string {
  const normalized = normalizeCriteria(input);
  return JSON.stringify({
    schema: normalized.schema,
    minimumGpaMilli: normalized.minimumGpaMilli,
    maximumAnnualIncomeMinor: normalized.maximumAnnualIncomeMinor,
  });
}

/**
 * SHA-256 policy integrity digest. The public criteria are not secret, so this
 * digest is not a hiding commitment. The prefix prevents cross-protocol reuse.
 */
export function criteriaCommitment(input: CriteriaInput): Uint8Array {
  return createHash('sha256')
    .update('scholarfund:criteria:sha256:v1\0', 'utf8')
    .update(canonicalCriteria(input), 'utf8')
    .digest();
}

export function criteriaCommitmentHex(input: CriteriaInput): string {
  return Buffer.from(criteriaCommitment(input)).toString('hex');
}

/** Stable opaque identifier helper for synthetic demo entities. */
export function demoId(namespace: string, value: string): Uint8Array {
  if (!namespace || !value) throw new TypeError('Demo ID namespace and value are required');
  return createHash('sha256').update(`scholarfund:id:${namespace}:v1\0${value}`, 'utf8').digest();
}

export function toHex(value: Uint8Array): string {
  return Buffer.from(value).toString('hex');
}

export function fromHex(value: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new TypeError('Expected a 32-byte hexadecimal value');
  return Uint8Array.from(Buffer.from(value, 'hex'));
}
