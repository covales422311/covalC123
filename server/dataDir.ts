import os from 'node:os';
import path from 'node:path';

export function resolveServerDataDir(): string {
  const isVercel =
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isVercel) {
    return path.join(os.tmpdir(), 'liberty-sport-data');
  }
  return path.resolve(process.cwd(), 'data');
}
