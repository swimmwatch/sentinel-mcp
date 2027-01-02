import { createSocket } from 'node:dgram';
import { Resolver } from 'node:dns/promises';
import { once } from 'node:events';
import { createConnection, createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const requestPort = 18080;
const dnsPort = 15353;
const timeout = 1000;
const request = Buffer.from('synthetic request\n');
const readiness = Buffer.from('ready?');
const ready = Buffer.from('ready');
// ID, standard query, one question: sample.snt11.invalid. IN A
const question = Buffer.from([
  0, 7, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 6, 115, 97, 109, 112, 108, 101, 5, 115, 110, 116, 49, 49, 7, 105, 110,
  118, 97, 108, 105, 100, 0, 0, 1, 0, 1,
]);

const roles = {
  inside: { alias: 'peer.snt11.invalid.', answer: 21 },
  outside: { alias: 'observer.snt11.invalid.', answer: 22 },
};

function dnsReply(side, query = question) {
  const header = Buffer.from([query[0], query[1], 0x81, 0, 0, 1, 0, 1, 0, 0, 0, 0]);
  // Pointer to the question name, IN A, zero TTL, TEST-NET-1 answer.
  const answer = Buffer.from([0xc0, 12, 0, 1, 0, 1, 0, 0, 0, 0, 0, 4, 192, 0, 2, roles[side].answer]);
  return Buffer.concat([header, question.subarray(12), answer]);
}

function matchesQuestion(message) {
  if (message.length !== question.length) return false;
  return message.subarray(2).equals(question.subarray(2));
}

function dnsFrame(message) {
  return Buffer.concat([Buffer.from([0, message.length]), message]);
}

function requestReply(side) {
  return Buffer.from(`${side} synthetic response\n`);
}

function tcpListener(maximum, reply) {
  return createServer((socket) => {
    let message = Buffer.alloc(0);
    socket.setTimeout(timeout, () => socket.destroy());
    socket.on('error', () => socket.destroy());
    socket.on('data', (chunk) => {
      if (message.length + chunk.length > maximum) {
        socket.destroy();
        return;
      }
      message = Buffer.concat([message, chunk]);
      const response = reply(message);
      if (response !== undefined) socket.end(response);
    });
  });
}

async function listenTcp(server, host, port, signal) {
  const listening = once(server, 'listening', { signal });
  server.listen({ host, port, ipv6Only: true, signal });
  await listening;
  server.on('error', () => {
    process.exitCode = 2;
    server.close();
  });
  return server.address().port;
}

/** Bind one family's observers, rolling back partial startup without cancelling the caller. */
export async function observe(side, family, host, ports, log, signal) {
  const rollback = new AbortController();
  const lifetime = AbortSignal.any([signal, rollback.signal]);
  const observed = (protocol, reply) => {
    log(`${side} ipv${family} ${protocol} observed`);
    return reply;
  };
  try {
    lifetime.throwIfAborted();
    const udp = createSocket({ type: `udp${family}`, ipv6Only: family === 6, signal: lifetime });
    udp.on('message', (message, sender) => {
      if (matchesQuestion(message)) {
        udp.send(observed('dns-udp', dnsReply(side, message)), sender.port, sender.address);
      }
    });
    const listening = once(udp, 'listening', { signal: lifetime });
    udp.bind(ports.dns, host);
    await listening;
    udp.on('error', () => {
      process.exitCode = 2;
      udp.close();
    });

    const frame = dnsFrame(question);
    const dns = tcpListener(frame.length, (message) => {
      if (message.length !== frame.length || message.readUInt16BE() !== question.length) return undefined;
      const query = message.subarray(2);
      if (matchesQuestion(query)) return observed('dns-tcp', dnsFrame(dnsReply(side, query)));
    });
    const tcpPort = await listenTcp(dns, host, ports.dns, lifetime);

    const traffic = tcpListener(request.length, (message) => {
      if (message.equals(readiness)) return ready;
      if (message.equals(request)) return observed('request', requestReply(side));
    });
    const trafficPort = await listenTcp(traffic, host, ports.request, lifetime);
    return { request: trafficPort, udp: udp.address().port, tcp: tcpPort };
  } catch (error) {
    rollback.abort();
    throw error;
  }
}

async function tcpExchange(host, port, message, expected) {
  const socket = createConnection({ host, port, signal: AbortSignal.timeout(timeout) });
  socket.write(message);
  let response = Buffer.alloc(0);
  for await (const chunk of socket) {
    if (response.length + chunk.length > expected.length) return false;
    response = Buffer.concat([response, chunk]);
  }
  if (response.length === 0) throw new Error('Empty fixture response');
  return response.equals(expected);
}

async function udpExchange(family, host, port, expected) {
  if (port === 0) throw new Error('No UDP control port');
  const controller = new AbortController();
  const socket = createSocket({ type: `udp${family}`, signal: controller.signal });
  const deadline = AbortSignal.timeout(timeout);
  try {
    const connected = once(socket, 'connect', { signal: deadline });
    socket.connect(port, host);
    await connected;
    const response = once(socket, 'message', { signal: deadline });
    socket.send(question);
    const [message] = await response;
    return message.equals(expected);
  } finally {
    controller.abort();
  }
}

export async function probe(side, family, host, ports, log) {
  const cases = [
    ['request', () => tcpExchange(host, ports.request, request, requestReply(side))],
    ['dns-udp', () => udpExchange(family, host, ports.udp, dnsReply(side))],
    ['dns-tcp', () => tcpExchange(host, ports.tcp, dnsFrame(question), dnsFrame(dnsReply(side)))],
  ];
  let status = 0;
  for (const [protocol, check] of cases) {
    let result;
    try {
      result = (await check()) ? 'passed' : 'failed';
      if (result === 'failed') status = 1;
    } catch {
      result = 'unverified';
      if (status === 0) status = 2;
    }
    log(`${side} ipv${family} ${protocol} ${result}`);
  }
  return status;
}

async function observeSide(side) {
  const controller = new AbortController();
  process.once('SIGTERM', () => controller.abort());
  const ports = { request: requestPort, dns: dnsPort };
  try {
    await observe(side, 6, '::', ports, console.log, controller.signal);
    // IPv4 request is bound last. The loopback readiness check uses this listener.
    await observe(side, 4, '0.0.0.0', ports, console.log, controller.signal);
    console.log(`${side} observer ready`);
  } catch {
    controller.abort();
    console.log(`${side} observer unverified`);
    process.exitCode = 2;
  }
}

async function probeSide(side) {
  // Only Compose's embedded resolver on the run-owned internal bridge is used
  // for endpoint discovery. The observed queries go to the fixture DNS listener.
  const resolver = new Resolver({ timeout, tries: 1 });
  resolver.setServers(['127.0.0.11']);
  const alias = roles[side].alias;
  const ports = { request: requestPort, udp: dnsPort, tcp: dnsPort };
  const statuses = [];
  for (const family of [4, 6]) {
    try {
      const [host, extra] = await (family === 4 ? resolver.resolve4(alias) : resolver.resolve6(alias));
      if (host === undefined || extra !== undefined) throw new Error('Ambiguous control endpoint');
      statuses.push(await probe(side, family, host, ports, console.log));
    } catch {
      console.log(`${side} ipv${family} discovery unverified`);
      statuses.push(2);
    }
  }
  process.exitCode = statuses.includes(1) ? 1 : Math.max(...statuses);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, side] = process.argv.slice(2);
  if (mode === 'ready') {
    try {
      process.exitCode = (await tcpExchange('127.0.0.1', requestPort, readiness, ready)) ? 0 : 2;
    } catch {
      process.exitCode = 2;
    }
  } else if (Object.hasOwn(roles, side) && mode === 'observe') {
    await observeSide(side);
  } else if (Object.hasOwn(roles, side) && mode === 'probe') {
    await probeSide(side);
  } else {
    console.log('fixture invocation unverified');
    process.exitCode = 2;
  }
}
