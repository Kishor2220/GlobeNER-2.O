// Use the same verified model and offline checks as the application.
import { spawnSync } from 'node:child_process';
const run = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/test_offline.ts'], { stdio: 'inherit' });
process.exitCode = run.status ?? 1;
