import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCircuitContext, createConstructorContext, dummyUserAddress, sampleContractAddress } from '@midnight-ntwrk/compact-runtime';
import { createDemoPrivateState, type PrivateState } from './m2-private-state.ts';

export { createDemoPrivateState, type PrivateState } from './m2-private-state.ts';

export const compact = await import(pathToFileURL(resolve('contracts/managed/scholarfund-v0/contract/index.js')).href) as any;

export class ContractSim {
  private readonly instance: any;
  private state: any;
  private readonly contractAddress = sampleContractAddress();
  private readonly coinPublicKey = dummyUserAddress();
  private readonly blockTime = Math.floor(Date.now() / 1_000);
  privateState: PrivateState;

  constructor(privateState: PrivateState = createDemoPrivateState()) {
    this.privateState = privateState;
    const witnesses = Object.fromEntries(['donorSecret', 'fixtureIssuerSecret', 'committeeSecret', 'applicantSecret'].map((name) => [
      name,
      ({ privateState: state }: any) => [state, state[name]],
    ]));
    this.instance = new compact.Contract(witnesses);
    const deployed = this.instance.initialState(
      createConstructorContext(privateState, this.coinPublicKey),
      compact.pureCircuits.donorKey(privateState.donorSecret),
      compact.pureCircuits.fixtureIssuerKey(privateState.fixtureIssuerSecret),
    );
    this.state = deployed.currentContractState.data;
  }

  call(circuit: string, ...args: unknown[]): any {
    const context = createCircuitContext(this.contractAddress, this.coinPublicKey, this.state, this.privateState, undefined, undefined, this.blockTime);
    const result = this.instance.circuits[circuit](context, ...args);
    this.state = result.context.currentQueryContext.state;
    return result;
  }

  ledger(): any { return compact.ledger(this.state); }
  snapshot(): string { return this.state.toString(); }
}
