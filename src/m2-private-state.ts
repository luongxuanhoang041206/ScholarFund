import { randomBytes } from 'node:crypto';

export type PrivateState = {
  donorSecret: Uint8Array;
  fixtureIssuerSecret: Uint8Array;
  committeeSecret: Uint8Array;
  applicantSecret: Uint8Array;
};

export const createDemoPrivateState = (): PrivateState => ({
  donorSecret: randomBytes(32),
  fixtureIssuerSecret: randomBytes(32),
  committeeSecret: randomBytes(32),
  applicantSecret: randomBytes(32),
});
