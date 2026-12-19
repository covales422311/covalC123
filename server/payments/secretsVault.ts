import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveServerDataDir } from '../dataDir.ts';

const DATA_DIR = resolveServerDataDir();
const VAULT_KEY_FILE = path.join(DATA_DIR, '.vault-key');

let cachedMasterKey: Buffer | null = null;

async function resolveMasterKey(): Promise<Buffer> {
  if (cachedMasterKey) return cachedMasterKey;

  const envKey = (process.env.PAYMENT_SECRETS_MASTER_KEY || '').trim();
  if (envKey && envKey.length >= 16) {
    cachedMasterKey = crypto.createHash('sha256').update(envKey, 'utf8').digest();
    return cachedMasterKey;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const rawHex = (await fs.readFile(VAULT_KEY_FILE, 'utf8')).trim();
    if (/^[0-9a-fA-F]{64}$/.test(rawHex)) {
      cachedMasterKey = Buffer.from(rawHex, 'hex');
      return cachedMasterKey;
    }
  } catch {
    // Key file not created yet
  }

  const generated = crypto.randomBytes(32);
  await fs.writeFile(VAULT_KEY_FILE, generated.toString('hex'), {
    encoding: 'utf8',
    mode: 0o600,
  });
  cachedMasterKey = generated;
  return cachedMasterKey;
}

export async function encryptSecretValue(plaintext: string): Promise<string> {
  const clean = plaintext.trim();
  if (!clean) return '';
  const key = await resolveMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export async function decryptSecretValue(ciphertext: string): Promise<string> {
  if (!ciphertext || !ciphertext.trim()) return '';
  if (!ciphertext.startsWith('v1:')) {
    return ciphertext;
  }
  const parts = ciphertext.split(':');
  if (parts.length !== 4) return '';
  const [, ivHex, tagHex, dataHex] = parts;
  try {
    const key = await resolveMasterKey();
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const encrypted = Buffer.from(dataHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecretValue(plaintext: string): string {
  const trimmed = (plaintext || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }
  return `${trimmed.slice(0, 4)}••••••${trimmed.slice(-4)}`;
}

const SENSITIVE_PARAM_KEYS = new Set([
  'secret',
  'secretKey',
  'apiKey',
  'clientSecret',
  'webhookSecret',
  'privateKey',
  'token',
  'ipnSecret',
  'authorization',
]);

export function redactParamsForAudit(
  input: Record<string, unknown>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    const str = String(value ?? '');
    if (SENSITIVE_PARAM_KEYS.has(key) || key.toLowerCase().includes('secret')) {
      result[key] = maskSecretValue(str);
    } else {
      result[key] = str.slice(0, 180);
    }
  }
  return result;
}
