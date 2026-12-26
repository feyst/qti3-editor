// The steps of setup.mjs. What they need from outside comes in as `tools`, so the tests run them against
// a made-up Apple, Microsoft and GitHub.
import {
  appleApi,
  AppleError,
  commonName,
  ensureBundleId,
  ensureCertificate,
  ensureProfile,
  findApp,
  fits,
  isApiKey,
  issuerOf,
  newPassword,
  newPrivateKey,
  p12,
  signingRequest,
} from './apple.mjs';

const KEYS_PAGE = 'https://appstoreconnect.apple.com/access/integrations/api';

/** The key pair for updates. Never made twice: installed apps only take updates signed with the first. */
export async function setUpUpdater({ github, files, say, makeUpdaterKey }) {
  if (github.variable('QTI3_UPDATER_PUBKEY')) {
    say(
      'The update key is there already. It stays: installed apps only accept updates signed with it.',
    );
    github.setVariable('QTI3_UPDATER', 'on');
    return;
  }
  let key = files.read('updater.key');
  let publicKey = files.read('updater.key.pub');
  let password = files.read('updater-password.txt');
  if (!key || !publicKey || !password) {
    password = newPassword();
    ({ key, publicKey } = makeUpdaterKey(password));
    files.write('updater.key', key);
    files.write('updater.key.pub', publicKey);
    files.write('updater-password.txt', password);
  }
  github.setSecret('TAURI_SIGNING_PRIVATE_KEY', key.trim());
  github.setSecret('TAURI_SIGNING_PRIVATE_KEY_PASSWORD', password);
  // This order: a run that stops halfway leaves the updater off.
  github.setVariable('QTI3_UPDATER_PUBKEY', publicKey.trim());
  github.setVariable('QTI3_UPDATER', 'on');
  say('Updates are on: from the next release, downloaded apps can update themselves.');
}

/**
 * Asks for a downloaded file: a number from what is in Downloads, or a path. The person picks, because the
 * name of a key file does not say what the key may do. `usable` leaves out what can not be it.
 */
async function askFile({ ask, files, downloads, say }, question, name, usable = () => true) {
  for (;;) {
    const found = downloads(name).filter(({ path }) => usable(path));
    say(`\n${question}`);
    found.forEach(({ path, time }, i) =>
      say(`  ${i + 1}. ${path.split('/').pop()}, downloaded ${new Date(time).toLocaleString()}`),
    );
    const answer = await ask(
      found.length
        ? 'Which one is it? Type the number, or press Enter to look again:'
        : 'Press Enter when it is in Downloads, or give the file:',
    );
    const picked = /^\d+$/.test(answer) ? found[Number(answer) - 1]?.path : files.localPath(answer);
    if (picked) return picked;
  }
}

/** Asks for the file of a key; Apple gives it the name AuthKey_<key id>.p8. */
async function askApiKey(tools, question, issuer, except) {
  for (;;) {
    const path = await askFile(tools, question, /^AuthKey_[A-Z0-9]+\.p8$/, (p) => p !== except);
    const privateKey = tools.files.readPath(path);
    const keyId = /AuthKey_([A-Z0-9]+)\.p8$/.exec(path)?.[1];
    if (privateKey && keyId && isApiKey(privateKey)) {
      tools.say(`  Key ${keyId}`);
      return { keyId, issuer, privateKey, path };
    }
    tools.say(`That is not a key file of App Store Connect, AuthKey_....p8: ${path}`);
  }
}

/** The two keys and the issuer. The admin key only works here; GitHub gets the one that can do less. */
async function appleKeys(tools) {
  const { ask, say, open } = tools;
  say(`\nApple: the page with the keys opens in the browser. Choose "Team Keys".\n  ${KEYS_PAGE}`);
  open(KEYS_PAGE);
  const issuer = await ask('Copy the Issuer ID from above the list of keys, and paste it here:');
  const admin = await askApiKey(
    tools,
    'The Admin key: make it with the name "QTI 3 Editor setup" and the access "Admin", and download it.',
    issuer,
  );
  for (;;) {
    const upload = await askApiKey(
      tools,
      'The App Manager key: make it with the name "QTI 3 Editor GitHub" and the access "App Manager", and download it.',
      issuer,
      admin.path,
    );
    if (upload.keyId !== admin.keyId) return { admin, upload };
    say('That is the Admin key again. GitHub needs the other one.');
  }
}

function signingKey({ files }) {
  const existing = files.read('apple-signing.key');
  if (existing) return existing;
  const key = newPrivateKey();
  files.write('apple-signing.key', key);
  return key;
}

function setApiKey(github, { keyId, issuer, privateKey }) {
  github.setSecret('APPSTORE_API_KEY', privateKey);
  github.setSecret('APPSTORE_API_KEY_ID', keyId);
  github.setSecret('APPSTORE_API_ISSUER', issuer);
}

const unique = (ders) => [
  ...new Map(ders.filter(Boolean).map((der) => [der.toString('hex'), der])).values(),
];

/** The Mac App Store, and with `dmg` the signature of the download for macOS. */
export async function setUpApple(tools, { appStore, dmg, config }) {
  const { ask, github, say, open, fetch } = tools;
  const { admin, upload } = await appleKeys(tools);
  const api = appleApi(admin, fetch);
  const key = signingKey(tools);
  // Find out now, not in the first release, that the key for GitHub does not work.
  await appleApi(upload, fetch)('GET', 'apps?limit=1');

  if (appStore) {
    const { identifier, productName } = config;
    const bundle = await ensureBundleId(api, identifier, productName);
    say(`Bundle ID ${identifier}: ${bundle.made ? 'registered' : 'was there already'}`);
    // A type for the Mac alone: the general one (DISTRIBUTION) may be in use for iPhone apps, and is limited.
    const app = await ensureCertificate(
      api,
      ['MAC_APP_DISTRIBUTION', 'DISTRIBUTION'],
      key,
      productName,
    );
    const installer = await ensureCertificate(
      api,
      ['MAC_INSTALLER_DISTRIBUTION'],
      key,
      productName,
    );
    for (const c of [app, installer])
      say(`Certificate ${c.type}: ${c.made ? 'made' : 'was there already'}`);
    const password = newPassword();
    const issuers = [await issuerOf(app.der, fetch), await issuerOf(installer.der, fetch)];
    const profile = await ensureProfile(api, {
      bundleId: bundle.id,
      certificateId: app.id,
      name: `${productName} Mac App Store`,
    });
    // Only now: with the two keys mixed up, making the certificates has failed, and the Admin key stays here.
    setApiKey(github, upload);
    say(`Provisioning profile: ${profile.made ? 'made' : 'was there already'}`);
    github.setSecret(
      'APPSTORE_CERTIFICATES',
      p12(key, unique([app.der, installer.der, ...issuers]), password).toString('base64'),
    );
    github.setSecret('APPSTORE_CERTIFICATES_PASSWORD', password);
    github.setSecret('APPSTORE_PROVISIONING_PROFILE', profile.content);

    let opened = false;
    while (!(await findApp(api, identifier))) {
      if (!opened) open('https://appstoreconnect.apple.com/apps');
      opened = true;
      say(`
Apple lets nobody make the app itself with a script. Do this once:
  https://appstoreconnect.apple.com/apps  >  +  >  New App
  Platform macOS, name "${productName}", bundle ID ${identifier}, SKU qti3-editor, full access.`);
      if ((await ask('Press Enter when it is there, or type "later":')) === 'later') {
        say('The Mac App Store stays off. Run this again when the app is there.');
        break;
      }
    }
    if (await findApp(api, identifier)) {
      github.setVariable('QTI3_APPSTORE', 'on');
      say('The Mac App Store is on: a tag goes to TestFlight.');
    }
  }

  if (dmg) {
    const der = await developerId(tools, api, key, config.productName);
    setApiKey(github, upload);
    const password = newPassword();
    github.setSecret(
      'APPLE_CERTIFICATE',
      p12(key, unique([der, await issuerOf(der, fetch)]), password).toString('base64'),
    );
    github.setSecret('APPLE_CERTIFICATE_PASSWORD', password);
    github.setSecret('APPLE_SIGNING_IDENTITY', commonName(der));
    github.setVariable('QTI3_MACOS_SIGN', 'on');
    say('The download for macOS will be signed and notarised.');
  }
  say(`
You can revoke the Admin key now: ${KEYS_PAGE}
GitHub does not have it, and the certificates keep working.`);
}

/** Apple may keep this certificate for the account holder in person: then it is one upload in the browser. */
async function developerId(tools, api, key, name) {
  const { files, say, open } = tools;
  try {
    return (await ensureCertificate(api, ['DEVELOPER_ID_APPLICATION'], key, name)).der;
  } catch (error) {
    if (!(error instanceof AppleError) || error.status === 401) throw error;
    const request = files.write('developer-id.certSigningRequest', signingRequest(key, name));
    say(`
Apple does not give this certificate to a script (${error.message}). Do this once, as account holder:
  https://developer.apple.com/account/resources/certificates/add
  Choose "Developer ID Application" (G2 Sub-CA), upload ${files.shownPath(request)}
  and download the certificate.`);
    open('https://developer.apple.com/account/resources/certificates/add');
  }
  // Also keeps out the certificates of Apple itself, which are on the same page.
  const read = (path) => {
    const der = files.readPath(path, null);
    try {
      return der && fits(der, key) ? der : null;
    } catch {
      return null; // not a certificate at all
    }
  };
  for (;;) {
    const der = read(
      await askFile(tools, 'The certificate (.cer).', /\.cer$/, (p) => read(p) !== null),
    );
    if (der) return der;
    say('That is not the certificate for this request.');
  }
}

/** The Microsoft Store: checks the access and takes over the identity of the app. */
export async function setUpMicrosoft({ ask, askSecret, github, say, open, fetch }, { config }) {
  const dashboard = 'https://partner.microsoft.com/dashboard';
  if (
    !/^y/i.test(
      await ask('\nHas Microsoft approved your developer account in Partner Center? (y/n)'),
    )
  ) {
    say('The Microsoft Store stays off. Run this again when the account is approved.');
    return;
  }
  say(`\nMicrosoft: Partner Center opens in the browser.\n  ${dashboard}`);
  open(dashboard);
  await ask(
    `Reserve the name "${config.productName}" for a new app. Press Enter when that is done:`,
  );
  const appId = await ask('Open the app, "Product identity". Paste the Store ID:');
  const publisherName = await ask('From the same page, the publisher display name:');
  const seller = await ask('From Account settings > Identifiers, the Seller ID:');
  await ask(`Under Account settings > User management > Microsoft Entra applications, add an application
with the role Manager. Press Enter when that is done:`);
  const tenant = await ask('Its Tenant ID:');
  const client = await ask('Its Client ID:');
  const secret = await askSecret('Add a key to it, and paste the key (it is not shown):');

  const login = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/token`,
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: client,
        client_secret: secret,
        resource: 'https://manage.devcenter.microsoft.com',
      }),
    },
  );
  const token = await login.json();
  if (!login.ok)
    throw new Error(`Microsoft does not accept these: ${token.error_description ?? login.status}`);
  const response = await fetch(
    `https://manage.devcenter.microsoft.com/v1.0/my/applications/${encodeURIComponent(appId)}`,
    { headers: { Authorization: `Bearer ${token.access_token}` } },
  );
  if (!response.ok)
    throw new Error(`Partner Center does not give the app ${appId}: ${response.status}`);
  const app = await response.json();

  github.setSecret('MSSTORE_TENANT_ID', tenant);
  github.setSecret('MSSTORE_SELLER_ID', seller);
  github.setSecret('MSSTORE_CLIENT_ID', client);
  github.setSecret('MSSTORE_CLIENT_SECRET', secret);
  github.setVariable('MSSTORE_APP_ID', appId);
  github.setVariable('MSSTORE_IDENTITY_NAME', app.packageIdentityName);
  github.setVariable('MSSTORE_PUBLISHER', app.publisherName);
  github.setVariable('MSSTORE_PUBLISHER_DISPLAY_NAME', publisherName);

  if (config.version.startsWith('0.')) {
    say(`The Microsoft Store stays off: it takes no version below 1.0.0, and this is ${config.version}.
Run this again after raising the version.`);
    return;
  }
  github.setVariable('QTI3_MSSTORE', 'on');
  say(
    app.lastPublishedApplicationSubmission
      ? 'The Microsoft Store is on: a tag is submitted.'
      : `The packages are on. Microsoft wants the first submission by hand: run the workflow Release, download
"store-msix" and submit it in Partner Center. From then on a tag is submitted by itself.`,
  );
}
