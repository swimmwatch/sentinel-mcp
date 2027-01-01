import assert from 'node:assert/strict';
import { createSocket } from 'node:dgram';
import { Resolver } from 'node:dns/promises';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { observe, probe } from './control.mjs';

// Loopback wire smoke tests only: Compose bridges and a VPN are not exercised.
for (const [family, host] of [
  [4, '127.0.0.1'],
  [6, '::1'],
]) {
  test(`separate IPv${family} controls receive a request and DNS over UDP and TCP`, async (t) => {
    const lifetime = new AbortController();
    t.after(() => lifetime.abort());
    const inside = [];
    const outside = [];
    const ports = { request: 0, dns: 0 };
    const peer = await observe('inside', family, host, ports, (line) => inside.push(line), lifetime.signal);
    const observer = await observe(
      'outside',
      family,
      host,
      ports,
      (line) => outside.push(line),
      lifetime.signal,
    );
    const protocols = ['request', 'dns-udp', 'dns-tcp'];

    const run = async (side, endpoint, expected) => {
      const results = [];
      assert.equal(await probe(side, family, host, endpoint, (line) => results.push(line)), 0);
      assert.deepEqual(
        results,
        protocols.map((protocol) => `${side} ipv${family} ${protocol} passed`),
      );
      assert.deepEqual(
        expected,
        protocols.map((protocol) => `${side} ipv${family} ${protocol} observed`),
      );
    };

    await run('inside', peer, inside);
    assert.deepEqual(outside, []);
    await run('outside', observer, outside);
    assert.equal(inside.length, 3);

    // An independent DNS client is not coupled to the fixture probe's message ID.
    const resolver = new Resolver({ timeout: 500, tries: 1 });
    resolver.setServers([family === 4 ? `${host}:${peer.udp}` : `[${host}]:${peer.udp}`]);
    assert.deepEqual(await resolver.resolve4('sample.snt11.invalid.'), ['192.0.2.21']);
    assert.equal(inside.at(-1), `inside ipv${family} dns-udp observed`);
    assert.equal(inside.length, 4);
    assert.equal(outside.length, 3);
  });
}

test('a wrong-side response fails while no response remains unverified', async (t) => {
  const lifetime = new AbortController();
  t.after(() => lifetime.abort());
  const host = '127.0.0.1';
  const outside = await observe('outside', 4, host, { request: 0, dns: 0 }, () => {}, lifetime.signal);

  const wrongSide = [];
  const absent = [];
  assert.equal(await probe('inside', 4, host, outside, (line) => wrongSide.push(line)), 1);
  assert.equal(
    await probe('inside', 4, host, { request: 0, udp: 0, tcp: 0 }, (line) => absent.push(line)),
    2,
  );
  assert.equal(wrongSide.filter((line) => line.endsWith(' failed')).length, 3);
  assert.equal(absent.filter((line) => line.endsWith(' unverified')).length, 3);
});

test('a late bind failure releases both DNS listeners without cancelling the caller', async (t) => {
  const lifetime = new AbortController();
  t.after(() => lifetime.abort());
  const host = '127.0.0.1';
  const bindTcp = async (port) => {
    const server = createServer();
    const listening = once(server, 'listening');
    server.listen({ host, port, signal: lifetime.signal });
    await listening;
    return server;
  };

  const blocker = await bindTcp(0);
  const request = blocker.address().port;
  const reservation = await bindTcp(0);
  const dns = reservation.address().port;
  const closed = once(reservation, 'close');
  reservation.close();
  await closed;

  await assert.rejects(
    observe('inside', 4, host, { request, dns }, () => {}, lifetime.signal),
    {
      code: 'EADDRINUSE',
      port: request,
    },
  );
  assert.equal(lifetime.signal.aborted, false);
  assert.equal(blocker.address().port, request);
  await bindTcp(dns);
  const udp = createSocket({ type: 'udp4', signal: lifetime.signal });
  const listening = once(udp, 'listening');
  udp.bind(dns, host);
  await listening;
});
