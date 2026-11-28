# ScholarFund v0 State Machines

All guards below execute in `contracts/scholarfund-v0.compact`; UI/API validation is not authoritative.

## Fund

```mermaid
stateDiagram-v2
  [*] --> DRAFT: donor creates and configures
  DRAFT --> OPEN: donor opens after publishing criteria
  OPEN --> CLOSED: donor closes
```

Fund creation requires positive budget and capacity and `start < end`. Draft-only configuration rejects after opening. Applications require an open fund and the current block time inside the configured half-open interval `[start, end)`.

## Criteria version

```mermaid
stateDiagram-v2
  [*] --> DRAFT: donor creates ordinal n
  DRAFT --> DRAFT: donor revises draft digest
  DRAFT --> PUBLISHED: donor publishes next ordinal
  PUBLISHED --> [*]: immutable
```

The first ordinal is 1; each subsequent published ordinal must be exactly previous + 1. Published versions cannot be edited. A later version may be created and published while the fund is open; existing applications retain their original criteria ID.

## Application and committee

```mermaid
stateDiagram-v2
  [*] --> DRAFT: applicant creates with open fund and published policy
  DRAFT --> PROOF_PENDING: applicant submits using same private applicant secret
  PROOF_PENDING --> ELIGIBLE: authorized fixture issuer marks eligible
  PROOF_PENDING --> INELIGIBLE: authorized fixture issuer marks ineligible
  ELIGIBLE --> DECISION_PENDING: authorized committee member starts review
  DECISION_PENDING --> APPROVED: authorized committee member decides
  DECISION_PENDING --> REJECTED: authorized committee member decides
  APPROVED --> AWARDED: donor allocates within budget and capacity
  AWARDED --> PAYOUT_RECORDED: donor records mock payout
```

No transitions leave `INELIGIBLE`, `REJECTED`, or `PAYOUT_RECORDED`. Each decision and award stores the application's original criteria ID. The eligibility fixture is a trusted demo attestation path, not an eligibility proof or raw-attribute evaluation.

## Simulated payout

```mermaid
stateDiagram-v2
  [*] --> RECORDED: donor records payout for existing award
  RECORDED --> SIMULATED_SETTLED: donor records simulated completion
  RECORDED --> SIMULATED_FAILED: donor records simulated failure
  SIMULATED_SETTLED --> [*]
  SIMULATED_FAILED --> [*]
```

The payout ID is unique, each award can have only one payout record, and terminal transitions cannot be replayed. No Midnight coin, bank transfer, or fiat payment is made.
