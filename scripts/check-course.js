import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'ebd-course-'));
const checkout = join(temporary, 'checkout');
const backend = join(checkout, 'backend');
const frontend = join(checkout, 'frontend');
let api;
let web;
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) =>
    /^(?:PATH|HOME|USER|USERPROFILE|SystemRoot|ComSpec|PATHEXT|APPDATA|LOCALAPPDATA|TMPDIR|TMP|TEMP|LANG|LC_ALL|TZ|XDG_CACHE_HOME|PLAYWRIGHT_BROWSERS_PATH|NODE_EXTRA_CA_CERTS|HTTPS?_PROXY|NO_PROXY)$/i.test(
      key,
    ),
  ),
);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = new Set();
let interrupted = false;
const interrupt = () => {
  interrupted = true;
  for (const child of children) signalChild(child, 'SIGTERM');
};
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);

function signalChild(child, signal) {
  if (!child.pid || child.exitCode !== null || child.signalCode) return;
  try {
    if (process.platform === 'win32') child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}
function launch(command, args, cwd) {
  if (interrupted) throw new Error('Course check interrupted');
  const child = spawn(command, args, {
    cwd,
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32' && command === npm,
  });
  children.add(child);
  const closed = once(child, 'close').finally(() => children.delete(child));
  // A long-lived child can fail before its readiness check starts awaiting it.
  closed.catch(() => {});
  let output = '';
  const capture = (chunk) => {
    output = (output + chunk).slice(-8000);
  };
  child.stdout.on('data', capture);
  child.stderr.on('data', capture);
  return { child, closed, output: () => output };
}
async function run(command, args, cwd) {
  const job = launch(command, args, cwd);
  const [code] = await job.closed;
  if (code !== 0) {
    const reason = job.output().match(/(?:npm (?:error|ERR!) code |Error: )([A-Z][A-Z0-9_]{2,})/i);
    throw new Error(
      command +
        ' ' +
        args[0] +
        ' failed in ' +
        cwd +
        ' (exit ' +
        code +
        (reason ? ', ' + reason[1] : '') +
        ')',
    );
  }
  return job.output().trim();
}
async function availablePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}
async function ready(job, url) {
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    if (interrupted || job.child.exitCode !== null || job.child.signalCode)
      throw new Error('Service exited before readiness at ' + url);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      await response.arrayBuffer();
      if (response.ok) return;
    } catch {
      /* The process may still be binding the port. */
    }
    await delay(250);
  }
  throw new Error('Readiness timed out at ' + url);
}
async function stop(job) {
  if (!job) return;
  signalChild(job.child, 'SIGTERM');
  const timeout = setTimeout(() => signalChild(job.child, 'SIGKILL'), 10000).unref();
  try {
    await job.closed;
  } finally {
    clearTimeout(timeout);
  }
}
async function browserTools() {
  let require = createRequire(import.meta.url);
  try {
    require.resolve('playwright');
  } catch {
    // Keep examiner-side tools outside both application folders on a fresh clone.
    const folder = join(temporary, 'examiner');
    await mkdir(folder);
    const manifest = JSON.parse(await readFile(join(checkout, 'package.json'), 'utf8'));
    await writeFile(
      join(folder, 'package.json'),
      JSON.stringify({
        private: true,
        dependencies: { '@playwright/test': manifest.devDependencies['@playwright/test'] },
      }),
    );
    await run(npm, ['install'], folder);
    require = createRequire(join(folder, 'package.json'));
  }
  const { chromium } = require('playwright');
  try {
    await access(chromium.executablePath());
  } catch {
    const cli = join(dirname(require.resolve('playwright/package.json')), 'cli.js');
    await run(process.execPath, [cli, 'install', 'chromium'], temporary);
  }
  return chromium;
}
async function post(path, data, token) {
  return fetch(api + '/api/auth/' + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
}

let database, mongoose, apiProcess, webProcess, browser;
try {
  const revision = await run('git', ['rev-parse', 'HEAD'], root);
  await run(
    'git',
    ['clone', '--quiet', '--no-local', '--depth', '1', '--', root, checkout],
    temporary,
  );
  assert.equal(
    await run('git', ['rev-parse', 'HEAD'], checkout),
    revision,
    'Clone must match the examined commit',
  );
  for (const path of [
    'node_modules',
    'backend/node_modules',
    'frontend/node_modules',
    'backend/.env',
  ])
    await assert.rejects(access(join(checkout, path)), { code: 'ENOENT' });
  for (const file of [
    'server.js',
    'db.js',
    'models/User.js',
    'controllers',
    'routes',
    'middleware',
  ])
    await access(join(backend, file));
  console.log('Fresh clone ' + revision.slice(0, 12));
  const apiPort = await availablePort();
  let webPort = await availablePort();
  while (webPort === apiPort) webPort = await availablePort();
  api = `http://127.0.0.1:${apiPort}`;
  web = `http://127.0.0.1:${webPort}`;
  Object.assign(env, { PORT: String(apiPort), API_PROXY_TARGET: api });
  const example = await readFile(join(backend, '.env.example'), 'utf8');
  assert.deepEqual(
    example.split(/\r?\n/).filter((line) => line.trim() && !line.startsWith('#')),
    ['MONGODB_URI=', 'JWT_SECRET='],
  );
  console.log('backend/ $ npm install');
  await run(npm, ['install'], backend);
  const require = createRequire(join(backend, 'package.json'));
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = database.getUri('course_check');
  const key = randomBytes(32).toString('base64');
  await writeFile(
    join(backend, '.env'),
    example
      .replace(/^MONGODB_URI=$/m, () => 'MONGODB_URI=' + uri)
      .replace(/^JWT_SECRET=$/m, () => 'JWT_SECRET=' + key),
    { mode: 0o600 },
  );
  console.log('backend/ $ npm start');
  apiProcess = launch(npm, ['start'], backend);
  await ready(apiProcess, api + '/api/health');
  const health = await fetch(api + '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  const account = {
    name: 'Course Examiner',
    email: 'examiner@example.test',
    password: randomBytes(24).toString('hex'),
  };
  const created = await post('register', account);
  assert.equal(created.status, 201);
  const signup = await created.json();
  const jwt = require('jsonwebtoken');
  const subject = jwt.verify(signup.token, key, { algorithms: ['HS256'] }).sub;
  assert.equal(subject, signup.user._id);
  assert.equal(signup.user.name, account.name);
  assert.equal(signup.user.email, account.email);
  assert(!Object.hasOwn(signup.user, 'password'));
  mongoose = require('mongoose');
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const { User } = await import(pathToFileURL(join(backend, 'models/User.js')));
  assert.equal(User.modelName, 'User');
  const saved = await User.collection.findOne({ email: account.email });
  assert.equal(String(saved._id), subject);
  assert(!Object.hasOwn(saved, 'passwordHash'));
  assert(await require('bcryptjs').compare(account.password, saved.password));
  assert.equal(require('bcryptjs').getRounds(saved.password), 12);
  assert.equal((await User.findById(subject)).password, undefined);
  assert(!Object.hasOwn((await User.findById(subject).select('+password')).toJSON(), 'password'));
  assert.equal(
    await run(process.execPath, [join(checkout, 'scripts/db-check.js')], checkout),
    mongoose.connection.host + ' ' + mongoose.connection.name,
  );
  const duplicate = await post('register', account);
  assert.equal(duplicate.status, 202);
  assert(!Object.hasOwn(await duplicate.json(), 'token'));
  assert.equal((await post('register', { ...account, name: '' })).status, 400);
  assert.equal((await post('login', { email: account.email, password: 'incorrect' })).status, 401);
  const login = await post('login', { email: account.email, password: account.password });
  assert.equal(login.status, 200);
  const signedIn = await login.json();
  assert.equal(jwt.verify(signedIn.token, key, { algorithms: ['HS256'] }).sub, subject);
  assert(!Object.hasOwn(signedIn.user, 'password'));
  const me = (token) =>
    fetch(api + '/api/auth/me', { headers: { Authorization: 'Bearer ' + token } });
  for (const token of [signup.token, signedIn.token]) {
    const profile = await me(token);
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).user.email, account.email);
  }
  assert.equal((await post('logout', {}, signedIn.token)).status, 204);
  assert.equal((await me(signedIn.token)).status, 401);
  console.log(
    'Health, registration, bcrypt storage, database check, login and Bearer revocation passed',
  );
  console.log('frontend/ $ npm install');
  await run(npm, ['install'], frontend);
  console.log('frontend/ $ npm run dev');
  webProcess = launch(
    npm,
    ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(webPort)],
    frontend,
  );
  await ready(webProcess, web);
  const chromium = await browserTools();
  browser = await chromium.launch({ channel: 'chromium' });
  const firstLoadPage = await browser.newPage({ javaScriptEnabled: false });
  await firstLoadPage.goto(web);
  const firstLoadProject = firstLoadPage.locator('#project-name');
  assert.equal(await firstLoadProject.count(), 1);
  assert(await firstLoadProject.isVisible());
  assert.equal((await firstLoadProject.innerText()).trim(), 'ebdnb');
  await firstLoadPage.close();

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.name));
  await page.goto(web);
  await page.getByRole('heading', { name: /A little closer/ }).waitFor();
  const project = page.locator('#project-name');
  assert.equal(await project.count(), 1);
  assert(await project.isVisible());
  assert.equal((await project.innerText()).trim(), 'ebdnb');
  assert.deepEqual(errors, []);
  console.log('Course check PASS');
} finally {
  try {
    await browser?.close();
  } finally {
    await Promise.allSettled([stop(webProcess), stop(apiProcess)]);
    await mongoose?.disconnect();
    await database?.stop();
    await rm(temporary, { recursive: true, force: true });
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
}
