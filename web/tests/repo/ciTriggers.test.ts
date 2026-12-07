import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const wf = (name: string) =>
  readFileSync(fileURLToPath(new URL(`../../../.github/workflows/${name}`, import.meta.url)), 'utf8');

describe('CI trigger coverage', () => {
  it('runs the gate set on every pull request', () => {
    expect(wf('ci.yml')).toMatch(/on:\s*\n\s*pull_request:/);
    expect(wf('ci.yml')).toContain('uses: ./.github/workflows/gates.yml');
  });

  it('runs the repo checks in the gate set, which the unit suite leaves out', () => {
    const job = wf('gates.yml')
      .split(/^ {2}repo:\s*$/m)[1]
      ?.split(/^ {2}\w[\w-]*:\s*$/m)[0];
    expect(job).toBeDefined();
    expect(job).toMatch(/- run: npx vitest run tests\/repo\n\s+env:\n\s+REPO_CHECKS: '1'/);
  });

  it('installs the docs site for the repo checks, whose footer test loads its config', () => {
    const job = wf('gates.yml')
      .split(/^ {2}repo:\s*$/m)[1]
      ?.split(/^ {2}\w[\w-]*:\s*$/m)[0];
    expect(job).toMatch(/working-directory: website\n\s+run: npm ci/);
    expect(job).toContain('path: website/node_modules');
  });

  it('blocks a pull request on the housekeeping checks', () => {
    expect(wf('gates.yml')).toContain('check: [format:check, spell, knip, dupes]');
  });

  it('leaves coverage and the full e2e suite out of pull requests, and the suite runnable by hand', () => {
    expect(wf('gates.yml')).not.toContain('--coverage');
    expect(wf('gates.yml')).not.toContain('uses: ./.github/workflows/e2e-full.yml');
    expect(wf('e2e-full.yml')).toMatch(/^on:\s*\n\s*workflow_dispatch:/m);
  });

  it('typechecks the docs site in the gate set', () => {
    const site = wf('gates.yml')
      .split(/^ {2}website:\s*$/m)[1]
      ?.split(/^ {2}\w[\w-]*:\s*$/m)[0];
    expect(site).toBeDefined();
    expect(site).toMatch(/working-directory: website/);
    expect(site).toMatch(/- run: npm run typecheck/);
    const pkg = JSON.parse(
      readFileSync(fileURLToPath(new URL('../../../website/package.json', import.meta.url)), 'utf8'),
    ) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['typecheck']).toBe('tsc');
  });
});

describe('pinned CI inputs', () => {
  const workflows = readdirSync(fileURLToPath(new URL('../../../.github/workflows', import.meta.url))).filter((f) =>
    /\.ya?ml$/.test(f),
  );

  it('pins every container image by digest, since a tag can be moved to other code', () => {
    const images = workflows.flatMap((f) =>
      [...wf(f).matchAll(/^\s*image:\s*(\S+)/gm)].map((m) => ({ f, image: m[1]! })),
    );
    expect(images.length).toBeGreaterThan(0);
    for (const { f, image } of images) expect(image, f).toMatch(/@sha256:[0-9a-f]{64}$/);
  });

  it('pins every action by commit SHA', () => {
    for (const f of workflows) {
      for (const m of wf(f).matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
        const ref = m[1]!;
        if (ref.startsWith('./')) continue;
        expect(ref, f).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});

describe('the dependency audit', () => {
  const audit = wf('dependency-audit.yml');

  it('runs on a lockfile change, weekly and by hand', () => {
    expect(audit).toMatch(
      /^on:\s*\n\s*pull_request:\s*\n\s*paths:\s*\n\s*- 'web\/package-lock\.json'\s*\n\s*- 'website\/package-lock\.json'/m,
    );
    expect(audit).toMatch(/^\s*schedule:\s*\n(?:\s*#.*\n)*\s*- cron:/m);
    expect(audit).toMatch(/^\s*workflow_dispatch:/m);
  });

  it('audits what users load in both packages, and fails on any advisory', () => {
    expect(audit).toContain('package: [web, website]');
    expect(audit).toContain('- run: npm audit --omit=dev\n');
    expect(audit).not.toMatch(/--audit-level|continue-on-error|\|\| true/);
  });

  it('reads the lock files only: no install, no write token', () => {
    expect(audit).not.toMatch(/npm (ci|install)/);
    expect(audit).toMatch(/^permissions:\s*\n\s*contents: read\s*$/m);
    expect(audit).not.toContain('contents: write');
    expect(audit).toContain('persist-credentials: false');
  });
});

describe('the catalog sync trigger', () => {
  const sync = wf('sync-catalogs.yml');

  it('runs on a push to master that changes the scripts, the workflow, the engine or the engine-java submodule', () => {
    expect(sync).toMatch(
      /^on:\s*\n\s*push:\s*\n\s*branches:\s*\[master\]\s*\n\s*paths:\s*\n\s*- 'web\/scripts\/\*\*'\s*\n\s*- '\.github\/workflows\/sync-catalogs\.yml'\s*\n\s*- 'web\/src\/engine\/vendor\/\*\*'\s*\n(?:\s*#.*\n)*\s*- 'engine-java'\s*\n/m,
    );
  });

  it('fetches the engine submodules in every full checkout', () => {
    for (const f of ['gates.yml', 'deploy.yml', 'channel-deploy.yml', 'e2e-full.yml', 'sync-catalogs.yml']) {
      for (const step of wf(f)
        .split(/^\s*- uses: actions\/checkout@/m)
        .slice(1)) {
        const opts = step.split(/^\s*- /m)[0] ?? '';
        if (opts.includes('sparse-checkout')) continue;
        expect(opts, f).toMatch(/submodules: recursive/);
      }
    }
  });

  it('builds the OpenRocket of the pin before any step that reads digests from it', () => {
    const runAt = (cmd: string) => sync.search(new RegExp(`^\\s*run: ${cmd}\\s*$`, 'm'));
    const build = runAt('npm run openrocket:build');
    expect(build).toBeGreaterThan(-1);
    for (const step of ['npm run sync:motor-digests', 'npm run sync:components', 'npm run sync:preset-digests']) {
      expect(runAt(step)).toBeGreaterThan(build);
    }
  });

  it('watches the folder of the engine the volume script loads', () => {
    const script = readFileSync(fileURLToPath(new URL('../../scripts/lib/presetVolume.mjs', import.meta.url)), 'utf8');
    const folder = script.match(/new URL\('\.\.\/\.\.\/(src\/engine\/vendor)\/[^']+'/)?.[1];
    expect(folder).toBe('src/engine/vendor');
    expect(sync).toContain(`- 'web/${folder}/**'`);
  });

  it('keeps the schedule, the manual run and the no-cancel concurrency group', () => {
    expect(sync).toMatch(/^\s*schedule:\s*\n(?:\s*#.*\n)*\s*- cron:/m);
    expect(sync).toMatch(/^\s*workflow_dispatch:\s*\n\s*inputs:\s*\n\s*target:/m);
    expect(sync).toMatch(/concurrency:\s*\n\s*group: sync-catalogs\s*\n\s*cancel-in-progress: false/);
  });

  it('regenerates both catalogs when no target is given', () => {
    expect(sync.match(/inputs\.target/g)).toHaveLength(1);
    expect(sync).toContain("TARGET: ${{ inputs.target || 'both' }}");
  });

  it('keeps the write token away from the job that runs dependency code', () => {
    const job = (name: string) => sync.split(new RegExp(`^ {2}${name}:\\s*$`, 'm'))[1]?.split(/^ {2}\w[\w-]*:\s*$/m)[0];
    const build = job('build');
    const publish = job('publish');
    expect(build).toBeDefined();
    expect(publish).toBeDefined();
    expect(sync).toMatch(/^permissions:\s*\n\s*contents: read\s*$/m);
    expect(build).toMatch(/permissions:\s*\n\s*contents: read/);
    expect(build).not.toContain('contents: write');
    expect(build).toContain('npm ci');
    expect(build).toContain('npm run openrocket:build');
    expect(publish).toMatch(/permissions:\s*\n\s*contents: write/);
    expect(publish).toMatch(/needs: build/);
    expect(publish).not.toMatch(/npm (ci|install|run)|gradle/);
    for (const body of [build!, publish!]) {
      const checkouts = body.match(/uses: actions\/checkout@/g) ?? [];
      expect(checkouts).toHaveLength(1);
      expect(body).toContain('persist-credentials: false');
    }
  });
});

describe('the verify checks', () => {
  for (const [file, name] of [['ci.yml', 'CI']] as const) {
    it(`${name} / verify runs after every gate and fails when one does`, () => {
      const text = wf(file);
      expect(text).toMatch(new RegExp(`^name: ${name}$`, 'm'));
      const job = text.split(/^ {2}verify:\s*$/m)[1]?.split(/^ {2}\S/m)[0] ?? '';
      expect(job).toMatch(/needs: gates/);
      expect(job).toMatch(/if: always\(\)/);
      expect(job).toMatch(/if: needs\.gates\.result != 'success'[\s\S]*exit 1/);
    });
  }
});

describe('every job has a timeout', () => {
  const FILES = readdirSync(fileURLToPath(new URL('../../../.github/workflows/', import.meta.url))).filter((f) =>
    /\.ya?ml$/.test(f),
  );

  const jobsOf = (text: string): [string, string][] => {
    const after = text.split(/^jobs:\s*$/m)[1];
    if (!after) return [];
    const out: [string, string][] = [];
    const parts = after.split(/^ {2}([A-Za-z][\w-]*):\s*$/m);
    for (let i = 1; i < parts.length; i += 2) out.push([parts[i]!, parts[i + 1] ?? '']);
    return out;
  };

  it('caps every job that runs steps', () => {
    const uncapped: string[] = [];
    for (const f of FILES) {
      for (const [name, body] of jobsOf(wf(f))) {
        if (/^\s*uses:/m.test(body) && !/^\s*steps:/m.test(body)) continue;
        if (!/^\s*timeout-minutes:\s*\d+/m.test(body)) uncapped.push(`${f}#${name}`);
      }
    }
    expect(uncapped).toEqual([]);
  });

  it('finds the jobs at all, so a broken split cannot pass', () => {
    const names = FILES.flatMap((f) => jobsOf(wf(f)).map(([n]) => n));
    expect(names).toContain('build-and-test');
    expect(names).toContain('e2e');
    expect(names).toContain('publish');
    expect(names.length).toBeGreaterThanOrEqual(10);
  });

  it('leaves no cap at the 360-minute default by writing it out', () => {
    for (const f of FILES) expect(wf(f), f).not.toMatch(/timeout-minutes:\s*360/);
  });
});
