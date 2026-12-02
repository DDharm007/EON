import { build } from 'esbuild';
import path from 'node:path';

async function main() {
  const targets = [
    {
      entry: path.resolve(process.cwd(), 'backend/runExperiment.ts'),
      outfile: path.resolve(process.cwd(), 'dist-backend/runExperiment.mjs'),
    },
    {
      entry: path.resolve(process.cwd(), 'backend/server.ts'),
      outfile: path.resolve(process.cwd(), 'dist-backend/server.mjs'),
    },
  ];

  for (const t of targets) {
    await build({
      entryPoints: [t.entry],
      outfile: t.outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      sourcemap: false,
      logLevel: 'info',
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
