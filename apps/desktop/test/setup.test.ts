import { execFileSync } from 'node:child_process';
import { createPublicKey, generateKeyPairSync, verify, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script without types
import * as steps from '../setup/steps.mjs';

type Step = (tools: object, options?: object) => Promise<void>;
const { setUpApple, setUpMicrosoft, setUpUpdater } = steps as Record<string, Step>;

const config = { identifier: 'org.example.app', productName: 'Example', version: '1.0.0' };
let work = '';
const ecKey = () =>
  generateKeyPairSync('ec', {
    namedCurve: 'P-256',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
const adminKey = ecKey();
const uploadKey = ecKey();
const openssl = (args: string[], input?: string) =>
  execFileSync('openssl', args, { cwd: work, input, stdio: ['pipe', 'pipe', 'pipe'] });

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'qti3-setup-'));
  // An elliptic curve, as the newer certificates of Apple have.
  openssl(['ecparam', '-name', 'secp384r1', '-genkey', '-noout', '-out', 'ca.key']);
  openssl([
    'req',
    '-x509',
    '-key',
    'ca.key',
    '-days',
    '9',
    '-subj',
    '/CN=Made-up CA',
    '-out',
    'ca.pem',
  ]);
  openssl(['x509', '-in', 'ca.pem', '-outform', 'der', '-out', 'ca.cer']);
  writeFileSync(join(work, 'ext'), 'authorityInfoAccess=caIssuers;URI:http://ca.example/ca.cer\n');
  writeFileSync(join(work, 'AuthKey_ADMIN.p8'), adminKey.privateKey);
  writeFileSync(join(work, 'AuthKey_UPLOAD.p8'), uploadKey.privateKey);
});
afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

/** Signs a request as Apple does; openssl refuses a request that is not right. */
function certificateFor(csr: string, name: string): Buffer {
  writeFileSync(join(work, 'request.pem'), csr);
  openssl(['req', '-in', 'request.pem', '-verify', '-noout']);
  return openssl([
    'x509',
    '-req',
    '-in',
    'request.pem',
    '-CA',
    'ca.pem',
    '-CAkey',
    'ca.key',
    '-days',
    '5',
    '-set_serial',
    String(Math.floor(Math.random() * 1e9)),
    '-extfile',
    'ext',
    '-subj',
    `/CN=${name}`,
    '-outform',
    'der',
  ]);
}

interface Entry {
  id: string;
  attributes: Record<string, string>;
  relationships?: unknown;
}

/** A made-up App Store Connect, with what Apple is documented to refuse. */
function apple({ refuse = [] as string[], app = true } = {}) {
  const store: Record<string, Entry[]> = {
    bundleIds: [],
    certificates: [],
    profiles: [],
    apps: [],
  };
  if (app) store.apps?.push({ id: 'app', attributes: { bundleId: config.identifier } });
  // Begins the same, and is another app.
  store.bundleIds?.push({ id: 'other', attributes: { identifier: `${config.identifier}.other` } });
  const made: string[] = [];
  const fetch = (url: URL | string, init: RequestInit = {}) => {
    const { hostname, pathname, searchParams } = new URL(url);
    if (hostname === 'ca.example')
      return Promise.resolve(new Response(readFileSync(join(work, 'ca.cer'))));
    const [head = '', body = '', signature = ''] = (init.headers as Record<string, string>)
      ['Authorization']!.slice(7)
      .split('.');
    const { kid } = JSON.parse(Buffer.from(head, 'base64url').toString()) as { kid: string };
    const key = createPublicKey(kid === 'ADMIN' ? adminKey.publicKey : uploadKey.publicKey);
    const valid = verify(
      'sha256',
      Buffer.from(`${head}.${body}`),
      { key, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    );
    const answer = (status: number, content: object) =>
      Promise.resolve(Response.json(content, { status }));
    if (!valid) return answer(401, { errors: [{ title: 'Not authorized' }] });
    const kind = pathname.split('/').at(-1) ?? '';
    if (init.method === 'GET') {
      const type = searchParams.get('filter[certificateType]');
      return answer(200, {
        data: store[kind]?.filter((e) => !type || e.attributes['certificateType'] === type),
      });
    }
    if (kid !== 'ADMIN') return answer(403, { errors: [{ detail: 'Needs Admin' }] });
    const { data } = JSON.parse(init.body as string) as { data: Entry };
    const type = data.attributes['certificateType'] ?? '';
    if (refuse.includes(type)) return answer(403, { errors: [{ detail: `No ${type} for you` }] });
    const entry: Entry = { ...data, id: `${kind}-${String(made.length)}` };
    if (kind === 'certificates') {
      entry.attributes['certificateContent'] = certificateFor(
        data.attributes['csrContent'] ?? '',
        type,
      ).toString('base64');
    }
    if (kind === 'profiles') {
      Object.assign(entry.attributes, {
        profileState: 'ACTIVE',
        profileContent: 'UFJPRklMRQ==',
        expirationDate: '2099-01-01',
      });
    }
    made.push(type || kind);
    store[kind]?.push(entry);
    return answer(201, { data: entry });
  };
  return { fetch, made, store };
}

/** GitHub, the folder with the keys, and the answers of the person at the keyboard. */
function tools(answers: string[], extra: object = {}) {
  const variables: Record<string, string> = {};
  const secrets: Record<string, string> = {};
  const saved: Record<string, string> = {};
  const said: string[] = [];
  const ask = (question: string) => {
    const answer = answers.shift();
    if (answer === undefined) throw new Error(`Unexpected question: ${question}`);
    return Promise.resolve(answer);
  };
  return {
    variables,
    secrets,
    saved,
    said,
    answers,
    ask,
    askSecret: ask,
    say: (text: string) => {
      said.push(text);
    },
    open: () => undefined,
    downloads: (): { path: string; time: number }[] => [],
    files: {
      localPath: (path: string) => path,
      shownPath: (path: string) => path,
      read: (name: string) => saved[name] ?? null,
      write: (name: string, content: string) => {
        saved[name] = content;
        return name;
      },
      readPath: (path: string, encoding: BufferEncoding | null = 'utf8') => {
        try {
          return encoding ? readFileSync(path, encoding) : readFileSync(path);
        } catch {
          return null;
        }
      },
    },
    github: {
      variable: (name: string) => variables[name],
      setVariable: (name: string, value: string) => (variables[name] = value),
      setSecret: (name: string, value: string) => (secrets[name] = value),
    },
    ...extra,
  };
}
const keys = () => ['ISSUER', join(work, 'AuthKey_ADMIN.p8'), join(work, 'AuthKey_UPLOAD.p8')];

/** The names in a .p12, read by openssl. */
function namesIn(base64: string | undefined, password: string | undefined): string {
  writeFileSync(join(work, 'file.p12'), Buffer.from(base64 ?? '', 'base64'));
  const text = openssl([
    'pkcs12',
    '-legacy',
    '-in',
    'file.p12',
    '-nodes',
    '-passin',
    `pass:${password ?? ''}`,
  ]).toString();
  expect(text).toContain('PRIVATE KEY');
  // Every certificate is still what the CA signed.
  for (const [pem] of text.matchAll(/-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/g)) {
    writeFileSync(join(work, 'one.pem'), pem);
    openssl(['verify', '-CAfile', 'ca.pem', 'one.pem']);
  }
  return text;
}

describe('setup:release for the Mac App Store (ADR 0077)', () => {
  it('makes everything and gives GitHub the key that can do less', async () => {
    const server = apple();
    const t = tools(keys(), { fetch: server.fetch });
    await setUpApple!(t, { appStore: true, dmg: false, config });
    expect(server.made).toEqual([
      'bundleIds',
      'MAC_APP_DISTRIBUTION',
      'MAC_INSTALLER_DISTRIBUTION',
      'profiles',
    ]);
    const text = namesIn(
      t.secrets['APPSTORE_CERTIFICATES'],
      t.secrets['APPSTORE_CERTIFICATES_PASSWORD'],
    );
    for (const name of ['MAC_APP_DISTRIBUTION', 'MAC_INSTALLER_DISTRIBUTION', 'Made-up CA'])
      expect(text).toContain(name);
    expect(t.secrets['APPSTORE_API_KEY_ID']).toBe('UPLOAD');
    expect(t.secrets['APPSTORE_API_KEY']).toBe(uploadKey.privateKey);
    expect(t.secrets['APPSTORE_PROVISIONING_PROFILE']).toBe('UFJPRklMRQ==');
    expect(JSON.stringify([t.secrets, t.saved])).not.toContain(
      JSON.stringify(adminKey.privateKey).slice(1, -1),
    );
    expect(t.variables).toEqual({ QTI3_APPSTORE: 'on' });
  });

  it('makes nothing again on a second run', async () => {
    const server = apple();
    const first = tools(keys(), { fetch: server.fetch });
    await setUpApple!(first, { appStore: true, dmg: false, config });
    server.made.length = 0;
    const second = tools(keys(), { fetch: server.fetch });
    Object.assign(second.saved, first.saved);
    await setUpApple!(second, { appStore: true, dmg: false, config });
    expect(server.made).toEqual([]);
  });

  it('stays off until the app is in App Store Connect, and asks for the right keys', async () => {
    const wrong = join(work, 'ca.key');
    const [issuer = '', admin = '', upload = ''] = keys();
    const t = tools([issuer, wrong, admin, admin, upload, 'later'], {
      fetch: apple({ app: false }).fetch,
    });
    await setUpApple!(t, { appStore: true, dmg: false, config });
    expect(t.answers).toEqual([]);
    expect(t.variables).toEqual({});
  });

  it('lets the person say which download is which key, and does not offer the first one again', async () => {
    const [issuer = '', admin = '', upload = ''] = keys();
    const all = [admin, upload].map((path, time) => ({ path, time }));
    const t = tools([issuer, '', '1', '1'], { fetch: apple().fetch, downloads: () => all });
    await setUpApple!(t, { appStore: true, dmg: false, config });
    expect(t.answers).toEqual([]);
    expect(t.secrets['APPSTORE_API_KEY_ID']).toBe('UPLOAD');
  });

  it('keeps the Admin key out of GitHub when the two keys are mixed up', async () => {
    const [issuer = '', admin = '', upload = ''] = keys();
    const t = tools([issuer, upload, admin], { fetch: apple().fetch });
    await expect(setUpApple!(t, { appStore: true, dmg: true, config })).rejects.toThrow();
    expect(t.secrets).toEqual({});
  });

  it('takes the general type when Apple refuses the one for the Mac, and says why when both fail', async () => {
    const server = apple({ refuse: ['MAC_APP_DISTRIBUTION'] });
    await setUpApple!(tools(keys(), { fetch: server.fetch }), {
      appStore: true,
      dmg: false,
      config,
    });
    expect(server.made).toContain('DISTRIBUTION');
    const none = apple({ refuse: ['MAC_APP_DISTRIBUTION', 'DISTRIBUTION'] });
    await expect(
      setUpApple!(tools(keys(), { fetch: none.fetch }), { appStore: true, dmg: false, config }),
    ).rejects.toThrow('No MAC_APP_DISTRIBUTION for you');
  });

  it('asks for the Developer ID certificate when Apple does not give it to a script', async () => {
    const server = apple({ refuse: ['DEVELOPER_ID_APPLICATION'] });
    // Two downloads: the certificate of Apple itself is not in the list, so the right one is number 1.
    const t = tools([...keys(), join(work, 'ca.cer'), '1'], {
      fetch: server.fetch,
      downloads: (name: RegExp) =>
        name.test('x.cer')
          ? ['ca.cer', 'id.cer'].map((file, time) => ({ path: join(work, file), time }))
          : [],
    });
    const ask = t.ask;
    t.ask = (question) => {
      const request = t.saved['developer-id.certSigningRequest'];
      if (request)
        writeFileSync(
          join(work, 'id.cer'),
          certificateFor(request, 'Developer ID Application: M (T)'),
        );
      return ask(question);
    };
    await setUpApple!(t, { appStore: false, dmg: true, config });
    expect(t.secrets['APPLE_SIGNING_IDENTITY']).toBe('Developer ID Application: M (T)');
    expect(
      namesIn(t.secrets['APPLE_CERTIFICATE'], t.secrets['APPLE_CERTIFICATE_PASSWORD']),
    ).toContain('Developer ID');
    expect(t.variables).toEqual({ QTI3_MACOS_SIGN: 'on' });
    expect(new X509Certificate(readFileSync(join(work, 'id.cer'))).subject).toContain(
      'Developer ID',
    );
  });
});

describe('setup:release for the updates (ADR 0077)', () => {
  const makeUpdaterKey = (password: string) => ({
    key: `key ${password}\n`,
    publicKey: 'public\n',
  });

  it('makes a key, keeps a copy, and never makes a second one', async () => {
    const t = tools([], { makeUpdaterKey });
    await setUpUpdater!(t);
    expect(t.variables).toEqual({ QTI3_UPDATER_PUBKEY: 'public', QTI3_UPDATER: 'on' });
    expect(t.secrets['TAURI_SIGNING_PRIVATE_KEY']).toBe(t.saved['updater.key']?.trim());
    expect(t.secrets['TAURI_SIGNING_PRIVATE_KEY_PASSWORD']).toBe(t.saved['updater-password.txt']);
    const again = tools([], {
      makeUpdaterKey: () => {
        throw new Error('made again');
      },
    });
    Object.assign(again.variables, t.variables);
    await setUpUpdater!(again);
    expect(again.secrets).toEqual({});
  });
});

describe('setup:release for the Microsoft Store (ADR 0077)', () => {
  const answers = () => ['y', '', '9ABC', 'Publisher', 'seller', '', 'tenant', 'client', 'secret'];
  const fetch = (url: string) =>
    Promise.resolve(
      url.includes('login.microsoftonline.com')
        ? Response.json({ access_token: 'token' })
        : Response.json({ packageIdentityName: '1.Example', publisherName: 'CN=1' }),
    );

  it('takes the identity from Partner Center', async () => {
    const t = tools(answers(), { fetch });
    await setUpMicrosoft!(t, { config });
    expect(t.variables).toEqual({
      MSSTORE_APP_ID: '9ABC',
      MSSTORE_IDENTITY_NAME: '1.Example',
      MSSTORE_PUBLISHER: 'CN=1',
      MSSTORE_PUBLISHER_DISPLAY_NAME: 'Publisher',
      QTI3_MSSTORE: 'on',
    });
  });

  it('stays off for a version that the Store refuses, and saves nothing that does not work', async () => {
    const early = tools(answers(), { fetch });
    await setUpMicrosoft!(early, { config: { ...config, version: '0.1.0' } });
    expect(early.variables['QTI3_MSSTORE']).toBeUndefined();
    const wrong = tools(answers(), {
      fetch: () =>
        Promise.resolve(Response.json({ error_description: 'bad key' }, { status: 401 })),
    });
    await expect(setUpMicrosoft!(wrong, { config })).rejects.toThrow('bad key');
    expect(wrong.secrets).toEqual({});
  });

  it('asks for nothing while Microsoft still checks the account', async () => {
    const t = tools(['n']);
    await setUpMicrosoft!(t, { config });
    expect(t.variables).toEqual({});
  });
});
