# Criteria Version Integrity

## Canonical representation

`src/m2-policy.ts` accepts only two demo policy fields:

- `minimumGpaMilli`: integer thousandths of a GPA point, from 0 through 4000.
- `maximumAnnualIncomeMinor`: non-negative safe integer in the chosen currency's smallest unit.

Normalization inserts schema `scholarfund.criteria.v1` and emits JSON with this exact property order:

```json
{"schema":"scholarfund.criteria.v1","minimumGpaMilli":3200,"maximumAnnualIncomeMinor":30000000}
```

Unknown fields, non-integers, out-of-range values, and unsafe JS integers are rejected. These are public policy thresholds, not applicant attributes.

## Commitment calculation

The digest is:

```text
SHA-256(UTF-8("scholarfund:criteria:sha256:v1\0" || canonicalJson))
```

The prefix is a domain separator. The Compact ledger stores the resulting 32 bytes under an immutable criteria version ID. This is an integrity digest for public policy data, **not a hiding commitment**. Anyone with the digest can test candidate policies; policy contents must not be treated as secret. The M2 contract does not receive or hash a JSON document itself: the donor/client supplies the digest, and an auditor recomputes it from the published canonical policy.

## Version binding

Each criteria ID is associated once with a fund, campaign, ordinal, digest, and status. Publication requires the next ordinal. Updates are permitted only while status is `DRAFT`; publication changes it to `PUBLISHED` permanently. Application creation checks that its selected version is published and belongs to the same fund and campaign. Application, decision, and award state each retain the criteria ID so later versions do not rewrite history.

## Limits

- SHA-256 does not hide the policy and does not prove the donor chose a fair policy.
- A commitment only protects integrity if clients agree on the canonical schema and prefix.
- The contract cannot inspect the policy JSON or prove it matches external policy prose; clients and auditors must compare the digest.
- No credential signature, issuer trust registry, ZKP eligibility proof, or GPA/income validation is implemented in M2.
