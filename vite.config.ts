import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

function commitSha(): string {
  const vercelSha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (vercelSha) return vercelSha.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

// Node picks its ICU default locale from the environment at process start, and an empty
// `LC_ALL` with `LANG=C` resolves to `und` ("2027 M06"). Pin it before Vitest forks its
// workers so tests that assert formatted dates and money are deterministic.
if (process.env.VITEST) process.env.LC_ALL = 'en_GB.UTF-8';

export default defineConfig({
  plugins: [sveltekit()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commitSha())
  },
  resolve: {
    conditions: ['browser']
  },
  test: {
    environment: 'jsdom',
    fileParallelism: false,
    setupFiles: ['./vitest-setup.ts'],
    include: ['src/**/*.test.ts']
  }
});
