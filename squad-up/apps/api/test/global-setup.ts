import { execSync } from 'child_process';
import * as path from 'path';

export default async function globalSetup() {
  execSync('pnpm exec prisma db push --force-reset --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'inherit',
  });
}