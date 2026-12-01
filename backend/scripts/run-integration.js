import { spawnSync } from 'node:child_process';

if (!process.env.MONGO_URI && !process.env.DASHBOARD_TEST_MONGO_URI) {
  throw new Error('Configure MONGO_URI in backend/.env first.');
}
process.env.DASHBOARD_TEST_MONGO_URI ||= process.env.MONGO_URI;
process.env.CATALOG_TEST_MONGO_URI ||= process.env.MONGO_URI || process.env.DASHBOARD_TEST_MONGO_URI;
const result = spawnSync(process.execPath, ['--test', 'test/dashboard.test.js', 'test/catalog.test.js'], { stdio: 'inherit', env: process.env });
process.exit(result.status ?? 1);
