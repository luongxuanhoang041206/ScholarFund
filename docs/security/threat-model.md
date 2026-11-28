# M2 Threat Model and Security Boundaries

## Assets

- Fund budget, award capacity, application period, and lifecycle state.
- Published criteria digests and the policy version attached to each application/decision/award.
- Applicant identity, GPA, income, documents, and any future proof witnesses.
- Donor, fixture-issuer, committee, and applicant role secrets.
- Correctness of campaign replay protection and the award/payout history.

## Trust boundaries

1. **Compact contract / public ledger:** authoritative for state transitions and aggregate allocation invariants. All ledger fields are public.
2. **User private state and witnesses:** supplies role/applicant secrets locally to Compact circuits. The proof provider sees private inputs during proof generation; M2 uses the existing local proof-server setup.
3. **Eligibility fixture issuer:** explicitly trusted to attest a Boolean demo result. The contract authenticates its role secret but does not validate applicant attributes, credentials, or a ZKP.
4. **Committee:** authorized committee secrets permit discretionary approve/reject decisions after eligibility. Audit history does not prove social fairness.
5. **Off-chain metadata/API/database/frontend:** not present in this repository's M1 scaffold and not added in M2. A future implementation must keep identity mapping and private application records restricted and must not replace contract authority with a database.

## Adversaries and controls

| Threat | Control in M2 | Residual risk |
|---|---|---|
| Unauthorized donor/fixture/committee action | Domain-separated secret-hash role commitments and private Compact witnesses | Key custody/rotation and real account recovery are not implemented |
| Unauthorized application submit | Application-specific, domain-separated applicant authorization hash checked by contract | Public app ID and metadata timing can still correlate an applicant off-chain |
| Duplicate campaign claim | Contract-address + campaign + applicant-secret nullifier set | Nullifier is public and links repeat claims within a campaign; this is a deliberate tradeoff |
| Policy tampering/stale reference | Immutable published versions; sequential ordinals; fund/campaign checks | Digest verification requires clients/auditors to recompute from policy JSON |
| Invalid lifecycle transition/replay | State checks before writes; negative tests compare full ledger snapshot on failure | Tests are an in-memory Compact runtime simulation, not a chain consensus audit |
| Budget/slot race or manipulation | Atomic contract reads/checks/writes for total and slot counters | No concurrency/load benchmark is included |
| Sensitive-data leakage | Contract accepts no GPA, income, document, or raw witness payload; private role secrets remain witnesses | No API/server/log surface exists to audit yet; public transaction/metadata correlation remains possible |
| False eligibility claim | Only fixture-issuer secret can set demo eligible/ineligible state | This is an authorized attestation, not cryptographic proof or issuer credential validation |
| Committee bias | Decision reason codes and policy version are recorded | Auditability does not establish fairness or remove committee discretion |
| False payout claim | Names/status are explicitly simulated and record only | A public record can still be misrepresented by an external viewer; no payment is executed |

## Public leakage considerations

Fund and criteria activity, application IDs/status, a campaign-scoped nullifier, decision reason codes, award amounts, budget totals, and mock references are public. IDs must be random or otherwise opaque in any real deployment. Amounts, time, small cohorts, and the public nullifier can create linkage or deanonymization risks. M2 makes no claim of anonymity, fairness, credential authenticity, or private eligibility verification.

## Authorization design note

The pinned Compact compiler is 0.31.1 (language 0.23, runtime 0.16), which predates `kernel.caller()`. M2 therefore authenticates role knowledge using secret witnesses and stored, domain-separated hashes, not an API-supplied caller label or `ownPublicKey()`. See [Midnight guidance on secret-based authorization](https://docs.midnight.network/guides/dust-sponsorship) and [Compact 0.35.0 caller notes](https://docs.midnight.network/relnotes/compact/toolchain-0.35.0). This design is compatible with the present M1 runtime but requires secure off-device key management for any real user deployment.
