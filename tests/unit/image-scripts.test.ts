// The production image is a standalone Next.js build: packages the app imports are folded into its bundle and are not
// installed as packages. The owner-password and demo-seed scripts run with plain `node` inside that image, so every
// package they import must be installed for them explicitly (found on the first deploy, 11 Dec: "Cannot find package
// 'postgres'", so the owner could not set a password on the VM).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const dockerfile = readFileSync(join(root, 'Dockerfile'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };

describe('scripts in the production image', () => {
  const scripts = readdirSync(join(root, 'scripts')).filter((f) => f.endsWith('.mjs'));
  const imported = [...new Set(scripts.flatMap((f) => [...readFileSync(join(root, 'scripts', f), 'utf8').matchAll(/from '([^.'][^']*)'/g)].map((m) => m[1]!)))]
    .filter((name) => !name.startsWith('node:'));

  it('imports only packages the app depends on', () => {
    expect(imported.filter((name) => !(name in pkg.dependencies))).toEqual([]);
  });

  it.each(imported)('installs %s at the pinned version and puts it beside the scripts in the runtime image', (name) => {
    expect(dockerfile).toContain(`${name}@${pkg.dependencies[name]}`);
    const runtime = dockerfile.slice(dockerfile.lastIndexOf('FROM '));
    expect(runtime).toMatch(/COPY[^\n]*node_modules \.\/scripts\/node_modules/);
  });
});
