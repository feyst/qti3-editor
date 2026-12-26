// Apple's side of the setup (setup.mjs): the App Store Connect API and the certificate files.
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  X509Certificate,
} from 'node:crypto';
import forge from 'node-forge';

const API = 'https://api.appstoreconnect.apple.com/v1/';
const base64url = (data) => Buffer.from(data).toString('base64url');

/** A token for the App Store Connect API; Apple takes at most 20 minutes. */
export function apiToken({ keyId, issuer, privateKey }, now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  const text = [
    { alg: 'ES256', kid: keyId, typ: 'JWT' },
    { iss: issuer, iat: seconds, exp: seconds + 600, aud: 'appstoreconnect-v1' },
  ]
    .map((part) => base64url(JSON.stringify(part)))
    .join('.');
  const signature = sign('sha256', Buffer.from(text), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `${text}.${base64url(signature)}`;
}

export class AppleError extends Error {
  constructor(status, errors) {
    super(errors.map((e) => e.detail ?? e.title).join('\n') || `Apple answered ${status}`);
    this.status = status;
  }
}

/** `credentials`: { keyId, issuer, privateKey } of a team key. */
export function appleApi(credentials, fetch = globalThis.fetch) {
  return async (method, path, data) => {
    const response = await fetch(new URL(path, API), {
      method,
      headers: {
        Authorization: `Bearer ${apiToken(credentials)}`,
        ...(data ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(data ? { body: JSON.stringify({ data }) } : {}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new AppleError(response.status, body.errors ?? []);
    return body;
  };
}

export async function ensureBundleId(api, identifier, name) {
  const found = await api('GET', `bundleIds?filter[identifier]=${identifier}&limit=200`);
  // The filter also gives identifiers that only begin like this one.
  const same = found.data.find((b) => b.attributes.identifier === identifier);
  if (same) return { id: same.id, made: false };
  const { data } = await api('POST', 'bundleIds', {
    type: 'bundleIds',
    attributes: { identifier, name, platform: 'MAC_OS' },
  });
  return { id: data.id, made: true };
}

export const newPrivateKey = () =>
  generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey;

/** The request in which Apple gets the public half of our key; the private half stays here. */
export function signingRequest(privateKeyPem, name) {
  const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
  const request = forge.pki.createCertificationRequest();
  request.publicKey = forge.pki.setRsaPublicKey(privateKey.n, privateKey.e);
  request.setSubject([{ name: 'commonName', value: name }]);
  request.sign(privateKey, forge.md.sha256.create());
  return forge.pki.certificationRequestToPem(request);
}

/** Whether a certificate (DER) belongs to our key and can still be used. */
export function fits(der, privateKeyPem, now = Date.now()) {
  const certificate = new X509Certificate(der);
  return (
    certificate.checkPrivateKey(createPrivateKey(privateKeyPem)) &&
    Date.parse(certificate.validTo) > now
  );
}

/**
 * The certificate of the first type that Apple gives for our key: the one of an earlier run, else a new one. Never
 * revokes anything: other apps of the team may be signed with the certificates that are there.
 */
export async function ensureCertificate(api, types, privateKeyPem, name) {
  let refusal;
  for (const type of types) {
    try {
      const found = await api('GET', `certificates?filter[certificateType]=${type}&limit=200`);
      const ours = found.data.find((c) => {
        const content = c.attributes.certificateContent;
        return content && fits(Buffer.from(content, 'base64'), privateKeyPem);
      });
      const certificate =
        ours ??
        (
          await api('POST', 'certificates', {
            type: 'certificates',
            attributes: { certificateType: type, csrContent: signingRequest(privateKeyPem, name) },
          })
        ).data;
      return {
        id: certificate.id,
        type,
        made: !ours,
        der: Buffer.from(certificate.attributes.certificateContent, 'base64'),
      };
    } catch (error) {
      // 401 is about the key, not about this type of certificate.
      if (!(error instanceof AppleError) || error.status === 401 || error.status >= 500)
        throw error;
      refusal ??= error;
    }
  }
  throw refusal;
}

/** The certificate of Apple that signed ours; a Mac needs it to trust ours and may not have it. */
export async function issuerOf(der, fetch = globalThis.fetch) {
  const certificate = new X509Certificate(der);
  const url = /CA Issuers - URI:(\S+)/.exec(certificate.infoAccess ?? '')?.[1];
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const issuer = new X509Certificate(Buffer.from(await response.arrayBuffer()));
  // The address is http: only a certificate that really signed ours is taken.
  if (!certificate.verify(issuer.publicKey)) throw new Error(`${url} did not sign the certificate`);
  return issuer.raw;
}

/** A .p12 with our key and the certificates (DER), as the macOS command `security import` reads it. */
export function p12(privateKeyPem, ders, password) {
  // node-forge writes a certificate again from what it understood of it, and so breaks one with an
  // elliptic curve signature, as Apple's newer ones have. Here it gets the certificates as they are.
  const certificates = ders.map((der) =>
    forge.asn1.fromDer(forge.util.createBuffer(der.toString('binary')), {
      decodeBitStrings: false,
    }),
  );
  const { certificateToAsn1 } = forge.pki;
  forge.pki.certificateToAsn1 = (certificate) => certificate;
  try {
    const asn1 = forge.pkcs12.toPkcs12Asn1(
      forge.pki.privateKeyFromPem(privateKeyPem),
      certificates,
      password,
      // macOS does not read the AES variant that newer tools make.
      { algorithm: '3des' },
    );
    return Buffer.from(forge.asn1.toDer(asn1).getBytes(), 'binary');
  } finally {
    forge.pki.certificateToAsn1 = certificateToAsn1;
  }
}

export const newPassword = () => randomBytes(24).toString('base64url');

/** The name in a certificate, by which codesign finds it. */
export function commonName(der) {
  const name = new X509Certificate(der).subject.split('\n').find((line) => line.startsWith('CN='));
  if (!name) throw new Error('The certificate has no name');
  return name.slice(3);
}

/** The Mac App Store profile that has our certificate: the one of an earlier run, else a new one. */
export async function ensureProfile(api, { bundleId, certificateId, name }, now = new Date()) {
  const found = await api(
    'GET',
    'profiles?filter[profileType]=MAC_APP_STORE&include=certificates,bundleId&limit=200',
  );
  const ours = found.data.find(
    (p) =>
      p.attributes.profileState === 'ACTIVE' &&
      Date.parse(p.attributes.expirationDate) > now.getTime() &&
      p.relationships?.bundleId?.data?.id === bundleId &&
      p.relationships?.certificates?.data?.some((c) => c.id === certificateId),
  );
  if (ours) return { content: ours.attributes.profileContent, made: false };
  const { data } = await api('POST', 'profiles', {
    type: 'profiles',
    // Every profile needs a name of its own.
    attributes: { name: `${name} ${now.toISOString().slice(0, 16)}`, profileType: 'MAC_APP_STORE' },
    relationships: {
      bundleId: { data: { type: 'bundleIds', id: bundleId } },
      certificates: { data: [{ type: 'certificates', id: certificateId }] },
    },
  });
  return { content: data.attributes.profileContent, made: true };
}

export async function findApp(api, identifier) {
  const found = await api('GET', `apps?filter[bundleId]=${identifier}&limit=200`);
  return found.data.find((app) => app.attributes.bundleId === identifier) ?? null;
}

/** Checks that a .p8 file is a key of App Store Connect. */
export function isApiKey(pem) {
  try {
    return createPublicKey(createPrivateKey(pem)).asymmetricKeyType === 'ec';
  } catch {
    return false;
  }
}
