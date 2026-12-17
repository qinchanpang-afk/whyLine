import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBridgeUrl } from '../src/bridge.ts';

test('accepts Forge web trigger URLs only', () => {
  assert.equal(checkBridgeUrl(' https://abc.hello.atlassian-dev.net/x1/tok '), 'https://abc.hello.atlassian-dev.net/x1/tok');
  assert.ok(checkBridgeUrl('https://abc.webtrigger.atlassian.app/public/tok'));
  for (const bad of ['http://abc.hello.atlassian-dev.net/x1', 'https://evil.example.com/x', 'https://hello.atlassian-dev.net.evil.com/', 'not a url']) {
    assert.throws(() => checkBridgeUrl(bad), bad);
  }
});
