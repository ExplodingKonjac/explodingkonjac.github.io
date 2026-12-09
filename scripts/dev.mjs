import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { connect, createServer as createNetServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../', import.meta.url));

/**
 * Astro tracks a foreground dev server through this PID lock. The orchestrator
 * owns the lifecycle instead and starts Astro with `--ignore-lock`, so remove
 * any leftover file rather than guessing whether a reused PID is still alive.
 */
async function removeAstroLock() {
  await rm(path.join(repoRoot, 'components/blog/.astro/dev.json'), {
    force: true,
  });
}

function parsePort(argv) {
  const index = argv.findIndex(
    (argument) => argument === '--port' || argument.startsWith('--port='),
  );
  if (index === -1) return 4173;
  const argument = argv[index];
  const raw = argument.includes('=')
    ? argument.slice(argument.indexOf('=') + 1)
    : argv[index + 1];
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`Invalid --port value: ${raw ?? ''}`);
  return port;
}

/** Ask the kernel for an unused loopback port, then release it. */
function requestPort() {
  return new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function prefixOutput(stream, label, output) {
  let buffered = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffered += chunk;
    const lines = buffered.split('\n');
    buffered = lines.pop();
    for (const line of lines) output.write(`[${label}] ${line}\n`);
  });
  stream.on('end', () => {
    if (buffered) output.write(`[${label}] ${buffered}\n`);
  });
}

function waitForPort(port, child, label) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 60_000;
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve();
    };
    const attempt = () => {
      if (settled) return;
      if (child.exitCode !== null)
        return finish(new Error(`${label} exited before listening`));
      const socket = connect(port, '127.0.0.1');
      socket.once('connect', () => {
        socket.destroy();
        finish();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() > deadline)
          finish(new Error(`${label} did not listen on ${port}`));
        else setTimeout(attempt, 100);
      });
    };
    attempt();
  });
}

/** Fail before spawning dev servers when the public port is already taken. */
function assertPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

const publicPort = parsePort(process.argv.slice(2));
try {
  await assertPortAvailable(publicPort);
} catch (error) {
  console.error(
    `Cannot listen on http://127.0.0.1:${publicPort}: ${error.message}`,
  );
  process.exit(1);
}
const services = [
  {
    label: 'home',
    directory: 'components/home',
    binary: 'vite',
    prefix: '/',
    port: await requestPort(),
  },
  {
    label: 'blog',
    directory: 'components/blog',
    binary: 'astro',
    prefix: '/blog',
    port: await requestPort(),
    args: ['dev', '--ignore-lock'],
  },
  {
    label: 'app',
    directory: 'components/app/maimai-renderer',
    binary: 'vite',
    prefix: '/app/maimai-renderer',
    port: await requestPort(),
  },
];

await removeAstroLock();

let shuttingDown = false;
const proxy = createServer();

function stop(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  proxy.close();
  proxy.closeAllConnections?.();
  for (const service of services)
    if (service.child?.exitCode === null) service.child.kill('SIGTERM');
  setTimeout(() => {
    for (const service of services)
      if (service.child?.exitCode === null) service.child.kill('SIGKILL');
    process.exit(code);
  }, 2_000);
  Promise.all(
    services.map((service) =>
      service.child?.exitCode === null
        ? new Promise((resolve) => service.child.once('exit', resolve))
        : undefined,
    ),
  ).then(() => process.exit(code));
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

for (const service of services) {
  const directory = path.join(repoRoot, service.directory);
  const binary = path.join(
    directory,
    'node_modules/.bin',
    process.platform === 'win32' ? `${service.binary}.cmd` : service.binary,
  );
  const args = [
    ...(service.args ?? []),
    '--port',
    String(service.port),
    '--host',
    '127.0.0.1',
  ];
  service.child = spawn(binary, args, {
    cwd: directory,
    env: { ...process.env, DEV_PUBLIC_PORT: String(publicPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });
  prefixOutput(service.child.stdout, service.label, process.stdout);
  prefixOutput(service.child.stderr, service.label, process.stderr);
  service.child.on('error', (error) => {
    console.error(`[${service.label}] failed to start: ${error.message}`);
    stop(1);
  });
  service.child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(
      `[${service.label}] exited unexpectedly (${signal ?? code ?? 'unknown'})`,
    );
    stop(code ?? 1);
  });
}

const hosts = new Map([
  ['blog.localhost', '/blog'],
  ['app.localhost', '/app/maimai-renderer'],
]);
const owners = new Map(
  [...hosts].map(([hostname, prefix]) => [prefix, hostname]),
);

function hostnameOf(hostHeader) {
  return (hostHeader ?? '').split(':')[0].toLowerCase();
}

function targetFor(request) {
  const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
  const host = hostnameOf(request.headers.host);
  for (const [name, prefix] of hosts)
    if (host === name)
      return {
        service: services.find((service) => service.prefix === prefix),
        host,
        pathname,
      };
  return {
    service: services.find((service) => service.prefix === '/'),
    host,
    pathname,
  };
}

/** Send cross-component links to the host that owns each component. */
function redirectFor(request, { host, pathname }) {
  const { search } = new URL(request.url, 'http://127.0.0.1');
  if (
    pathname === '/' &&
    host !== '127.0.0.1' &&
    request.headers['sec-fetch-dest'] === 'document'
  )
    return `http://127.0.0.1:${publicPort}/`;
  for (const [prefix, owner] of owners)
    if (
      host !== owner &&
      (pathname === prefix || pathname.startsWith(`${prefix}/`))
    )
      return `http://${owner}:${publicPort}${pathname}${search}`;
}

proxy.on('request', (request, response) => {
  const target = targetFor(request);
  const redirect = redirectFor(request, target);
  if (redirect) {
    response.writeHead(302, { Location: redirect });
    response.end();
    return;
  }
  const upstream = httpRequest(
    {
      host: '127.0.0.1',
      port: target.service.port,
      method: request.method,
      path: request.url,
      headers: {
        ...request.headers,
        host: `127.0.0.1:${target.service.port}`,
      },
    },
    (proxied) => {
      response.writeHead(proxied.statusCode ?? 502, proxied.headers);
      proxied.pipe(response);
    },
  );
  upstream.on('error', () => {
    if (!response.headersSent)
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Development server unavailable');
  });
  request.pipe(upstream);
});

proxy.on('upgrade', (request, socket, head) => {
  const { service } = targetFor(request);
  const upstream = connect(service.port, '127.0.0.1', () => {
    const headers = Object.entries(request.headers)
      .flatMap(([name, value]) =>
        Array.isArray(value)
          ? value.map((item) => `${name}: ${item}`)
          : [`${name}: ${value}`],
      )
      .join('\r\n');
    upstream.write(
      `${request.method} ${request.url} HTTP/${request.httpVersion}\r\n${headers}\r\n\r\n`,
    );
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

try {
  await Promise.all(
    services.map((service) =>
      waitForPort(service.port, service.child, service.label),
    ),
  );
} catch (error) {
  console.error(error.message);
  stop(1);
  await new Promise(() => {});
}

try {
  await new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(publicPort, '127.0.0.1', resolve);
  });
} catch (error) {
  console.error(
    `Cannot listen on http://127.0.0.1:${publicPort}: ${error.message}`,
  );
  stop(1);
  await new Promise(() => {});
}

console.log(`\n  home  http://127.0.0.1:${publicPort}/`);
console.log(`  blog  http://blog.localhost:${publicPort}/blog/`);
console.log(`  app   http://app.localhost:${publicPort}/app/maimai-renderer/`);
console.log('\n  Edit any source file; the browser updates automatically.\n');
