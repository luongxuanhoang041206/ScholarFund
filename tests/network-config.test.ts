import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveNetwork } from '../src/network.ts';

const argsFor = (network: string) => ['node', 'network-config.test.ts', '--network', network];

test('Preview keeps the official Midnight-hosted endpoints and needs no Blockfrost token', () => {
  const { config } = resolveNetwork({ argv: argsFor('preview'), env: {} });
  assert.equal(config.node, 'https://rpc.preview.midnight.network');
  assert.equal(config.indexer, 'https://indexer.preview.midnight.network/api/v4/graphql');
  assert.equal(config.indexerWS, 'wss://indexer.preview.midnight.network/api/v4/graphql/ws');
});

test('Preprod requires Blockfrost credentials and adds the project ID to each endpoint', () => {
  assert.throws(
    () => resolveNetwork({ argv: argsFor('preprod'), env: {} }),
    /Preprod Blockfrost endpoints require BLOCKFROST_PROJECT_ID/,
  );

  const projectId = 'test-project-id';
  const { config } = resolveNetwork({ argv: argsFor('preprod'), env: { BLOCKFROST_PROJECT_ID: projectId } });
  for (const endpoint of [config.node, config.indexer, config.indexerWS]) {
    assert.equal(new URL(endpoint).searchParams.get('project_id'), projectId);
  }
  assert.equal(new URL(config.node).hostname, 'rpc.midnight-preprod.blockfrost.io');
  assert.equal(new URL(config.indexer).hostname, 'midnight-preprod.blockfrost.io');
});
