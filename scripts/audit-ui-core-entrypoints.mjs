import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const uiCore = join(root, 'projects/ui-core');

const nonVisualEntryPoints = new Set([
  'focus-trap',
  'foundation',
  'internal',
  'internal-state',
  'option-api',
  'url-state',
  'testing',
]);

function dirs(path) {
  return readdirSync(path)
    .filter((entry) => {
      const full = join(path, entry);
      return statSync(full).isDirectory() && !entry.startsWith('.');
    })
    .sort((left, right) => left.localeCompare(right));
}

function files(path, suffix) {
  return readdirSync(path).filter((entry) => entry.endsWith(suffix));
}

function filesRecursive(path, suffix) {
  return readdirSync(path).flatMap((entry) => {
    const full = join(path, entry);
    return statSync(full).isDirectory()
      ? filesRecursive(full, suffix)
      : entry.endsWith(suffix)
        ? [full]
        : [];
  });
}

function read(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

const distPackageJsonPath = join(root, 'dist/neural-ui/core/package.json');
const packageJson = existsSync(distPackageJsonPath) ? JSON.parse(read(distPackageJsonPath)) : null;
const exported = new Set();

if (packageJson) {
  for (const key of Object.keys(packageJson.exports ?? {})) {
    if (
      key === '.' ||
      key === './package.json' ||
      key === './token-manifest.json' ||
      key.startsWith('./styles')
    )
      continue;
    exported.add(key.replace(/^\.\//, ''));
  }
}

const violations = [];
const entryPoints = dirs(uiCore).filter((dir) => existsSync(join(uiCore, dir, 'ng-package.json')));

for (const entry of entryPoints) {
  const dir = join(uiCore, entry);
  const rel = relative(root, dir);

  if (!existsSync(join(dir, 'public_api.ts'))) {
    violations.push(`${rel}: missing public_api.ts`);
  }

  if (packageJson && !exported.has(entry)) {
    violations.push(`${rel}: missing package.json exports entry`);
  }

  const hasAnySpec = files(dir, '.spec.ts').length > 0;

  if (!hasAnySpec) {
    violations.push(`${rel}: missing spec file`);
  }

  if (!nonVisualEntryPoints.has(entry)) {
    const visualFiles = filesRecursive(dir, '.ts').filter(
      (file) => !file.endsWith('.spec.ts') && /@(?:Component|Directive)\s*\(/.test(read(file)),
    );
    if (visualFiles.length === 0) {
      violations.push(`${rel}: missing standalone component or directive file`);
    }
  }
}

if (packageJson) {
  for (const entry of exported) {
    if (!entryPoints.includes(entry)) {
      violations.push(`package.json exports ./${entry}: missing ui-core entry point folder`);
    }
  }
}

const showcasePath = resolve(root, '..', process.env.NEURAL_UI_SHOWCASE_PATH ?? 'neural-ui-showcase-v2');
if (existsSync(showcasePath) || process.env.NEURAL_UI_SHOWCASE_PATH) {
  const docs = join(showcasePath, 'projects/showcase/src/app/v2-docs');
  const catalog = JSON.parse(readFileSync(join(docs, 'component-catalog.json'), 'utf8')).components;
  const pages = JSON.parse(readFileSync(join(docs, 'document-registry.json'), 'utf8')).pages
    .filter(page => page.kind === 'component' && page.status === 'published');
  const contracts = JSON.parse(readFileSync(join(uiCore, 'public-contract.v2.json'), 'utf8')).items
    .filter(item => item.status === 'SUPPORTED');
  const live = new Set(pages.map(page => page.component.apiSource));
  const supported = new Map(contracts.map(item => [item.id, item]));
  const liveSlugs = new Set(pages.map(page => page.path));
  for (const component of catalog) {
    if (component.status === 'live' && !liveSlugs.has(`/components/${component.slug}`)) {
      violations.push(`${component.name}: published catalog entry has no V2 showcase page`);
    }
  }
  for (const item of contracts) {
    if (item.kind === 'component' && !live.has(item.id)) {
      violations.push(`${item.id}: missing published V2 showcase page`);
    }
  }
  for (const page of pages) {
    const item = supported.get(page.component.apiSource);
    if (!item || item.name !== page.component.publicName || item.selector !== page.component.selector ||
        page.component.entrypoint !== `@neural-ui/core/${item.entrypoint.slice(2)}`) {
      violations.push(`${page.path}: showcase page disagrees with the public Core contract`);
    }
  }
  console.log(`Checked ${pages.length} published component and directive pages against Core.`);
} else {
  console.log('V2 showcase checkout unavailable. Cross-repository page check skipped.');
}

if (violations.length) {
  console.error('ui-core entrypoint audit failed:');
  for (const violation of violations) {
    console.error(`- ${violation}`);
  }
  process.exit(1);
}

console.log(`ui-core entrypoint audit passed (${entryPoints.length} entry points)`);
