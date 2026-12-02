import { build } from 'esbuild';
import path from 'node:path';

async function main() {
  const entry = path.resolve(process.cwd(), 'src/backend/runExperiment.ts');
  const outfile = path.resolve(process.cwd(), 'dist-backend/runExperiment.mjs');

  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    sourcemap: false,
    logLevel: 'info',
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
