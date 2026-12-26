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

/** Asks for the file of a key; Apple gives it the name AuthKey_<key id>.p8. */
async function askApiKey({ ask, files, say }, question, issuer) {
  for (;;) {
    const path = await ask(question);
    const privateKey = files.readPath(path);
    const keyId = /AuthKey_([A-Z0-9]+)\.p8$/.exec(path)?.[1];
    if (privateKey && keyId && isApiKey(privateKey)) return { keyId, issuer, privateKey };
    say(`That is not a key file of App Store Connect: AuthKey_….p8 (${path})`);
  }
}

/** The two keys and the issuer. The admin key only works here; GitHub gets the one that can do less. */
async function appleKeys(tools) {
  const { ask, say } = tools;
  say(`
Apple needs two team keys, made on ${KEYS_PAGE}
  1. "QTI 3 Editor setup", access Admin: makes the certificates, on this computer only.
  2. "QTI 3 Editor GitHub", access App Manager: uploads the app from GitHub.
Download both files; Apple gives each only once. The Issuer ID is above the list of keys.`);
  const issuer = await ask('Issuer ID:');
  const admin = await askApiKey(tools, 'File of the Admin key (drag it here):', issuer);
  for (;;) {
    const upload = await askApiKey(tools, 'File of the App Manager key:', issuer);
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
  const { ask, files, github, say, fetch } = tools;
  const { admin, upload } = await appleKeys(tools);
  const api = appleApi(admin, fetch);
  const key = signingKey(tools);
  // Find out now, not in the first release, that the key for GitHub does not work.
  await appleApi(upload, fetch)('GET', 'apps?limit=1');
  setApiKey(github, upload);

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
    say(`Provisioning profile: ${profile.made ? 'made' : 'was there already'}`);
    github.setSecret(
      'APPSTORE_CERTIFICATES',
      p12(key, unique([app.der, installer.der, ...issuers]), password).toString('base64'),
    );
    github.setSecret('APPSTORE_CERTIFICATES_PASSWORD', password);
    github.setSecret('APPSTORE_PROVISIONING_PROFILE', profile.content);

    while (!(await findApp(api, identifier))) {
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
async function developerId({ ask, files, say }, api, key, name) {
  try {
    return (await ensureCertificate(api, ['DEVELOPER_ID_APPLICATION'], key, name)).der;
  } catch (error) {
    if (!(error instanceof AppleError) || error.status === 401) throw error;
    const request = files.write('developer-id.certSigningRequest', signingRequest(key, name));
    say(`
Apple does not give this certificate to a script (${error.message}). Do this once, as account holder:
  https://developer.apple.com/account/resources/certificates/add
  Choose "Developer ID Application" (G2 Sub-CA), upload ${request}
  and download the certificate.`);
  }
  for (;;) {
    const der = files.readPath(await ask('File of the certificate (.cer):'), null);
    try {
      if (der && fits(der, key)) return der;
    } catch {
      // Not a certificate at all: ask again.
    }
    say('That is not the certificate for this request.');
  }
}

/** The Microsoft Store: checks the access and takes over the identity of the app. */
export async function setUpMicrosoft({ ask, askSecret, github, say, fetch }, { config }) {
  say(`
First in Partner Center (https://partner.microsoft.com/dashboard), by hand: an account, the reserved name
"${config.productName}", and under Account settings > User management > Microsoft Entra applications an
application with the role Manager and a new key.`);
  const tenant = await ask('Tenant ID:');
  const client = await ask('Client ID:');
  const secret = await askSecret('Key (not shown):');
  const seller = await ask('Seller ID (Account settings > Identifiers):');
  const appId = await ask('Store ID of the app (Product identity):');
  const publisherName = await ask('Publisher display name (Product identity):');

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
