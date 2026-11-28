# ScholarFund v0 Domain Model

M2 uses the existing Midnight/Compact scaffold. Compact ledger state is authoritative for permitted workflow transitions, policy version references, public status, replay protection, and award aggregates. The repository has no NestJS backend, PostgreSQL schema, or frontend; M2 does not add those layers.

## Entities and relationships

```mermaid
erDiagram
  FUND ||--o{ CRITERIA_VERSION : versions
  FUND ||--o{ APPLICATION : receives
  CRITERIA_VERSION ||--o{ APPLICATION : binds
  APPLICATION ||--o| COMMITTEE_DECISION : receives
  APPLICATION ||--o| AWARD : receives
  AWARD ||--o| PAYOUT_RECORD : records
  FUND {
    bytes32 fundId PK
    bytes32 campaignId
    uint64 budget
    uint32 awardCap
    uint64 applicationStart
    uint64 applicationEnd
    enum status
    uint64 awardedTotal
    uint32 awardCount
  }
  CRITERIA_VERSION {
    bytes32 criteriaId PK
    bytes32 fundId FK
    bytes32 campaignId
    uint32 ordinal
    bytes32 commitment
    enum status
  }
  APPLICATION {
    bytes32 applicationId PK
    bytes32 fundId FK
    bytes32 criteriaId FK
    bytes32 campaignId
    bytes32 applicantNullifier
    enum status
  }
  COMMITTEE_DECISION {
    bytes32 applicationId PK
    uint16 reasonCode
    bytes32 criteriaId
    enum outcome
  }
  AWARD {
    bytes32 awardId PK
    bytes32 applicationId FK
    bytes32 criteriaId
    uint64 amount
  }
  PAYOUT_RECORD {
    bytes32 payoutId PK
    bytes32 awardId FK
    bytes32 mockReferenceId
    enum status
  }
```

`Campaign` is an opaque identifier stored on the fund and copied to each policy/application; it is not a separate mutable contract entity. The committee decision is represented by the application's terminal outcome, reason code, and retained criteria ID. The payout relationship is a simulated record only.

## Data boundaries

| Data | M2 location | Public? |
|---|---|---|
| Fund limits, time window, campaign ID, status | Compact ledger | Yes |
| Criteria version ID and SHA-256 digest | Compact ledger | Yes |
| Application ID, campaign/policy references, status | Compact ledger | Yes; IDs must be opaque and non-identifying |
| Campaign-scoped claim nullifier | Compact ledger | Yes; links repeated claims within the campaign scope |
| Applicant identity, GPA, income, documents, proof witnesses | Not implemented/stored | Must stay out of public state and logs |
| Role secrets | Compact private witnesses/private state | No; only domain-separated key hashes are public |
| Eligibility result | Compact ledger | Yes; set through an explicitly authorized demo fixture issuer |
| Committee reason code, outcome, policy version | Compact ledger | Yes; reason codes must not encode personal narrative |
| Award amount and aggregate budget/capacity | Compact ledger | Yes |
| Mock payout ID/reference/status | Compact ledger | Yes; not a transfer or payment proof |

Applications are not encrypted records. M2 stores only opaque identifiers and public workflow data on-chain. A production UI/API and restricted off-chain metadata store are future work.
