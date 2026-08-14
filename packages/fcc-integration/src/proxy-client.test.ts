import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FccProxyClient } from './proxy-client.js';

describe('FccProxyClient', () => {
  it('fetches /info', async () => {
    const client = new FccProxyClient({
      baseUrl: 'http://proxy.test',
      fetchImpl: async (input) => {
        assert.equal(String(input), 'http://proxy.test/info');
        return new Response(JSON.stringify({ machineData: { extensionId: '1' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const info = await client.getInfo();
    assert.equal(info.reachable, true);
    assert.deepEqual(info.raw, { machineData: { extensionId: '1' } });
  });

  it('fetches action results', async () => {
    const id = `0x${'ab'.repeat(32)}`;
    const client = new FccProxyClient({
      baseUrl: 'http://proxy.test/',
      fetchImpl: async (input) => {
        assert.equal(String(input), `http://proxy.test/action/result/${id}`);
        return new Response(
          JSON.stringify({ result: { status: 1, data: { ok: true }, log: '' } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });

    const result = await client.getActionResult(id);
    assert.equal(result.status, 1);
    assert.deepEqual(result.data, { ok: true });
  });

  it('rejects invalid instruction ids', async () => {
    const client = new FccProxyClient({ baseUrl: 'http://proxy.test' });
    await assert.rejects(() => client.getActionResult('0x1234'), /32-byte/);
  });
});
