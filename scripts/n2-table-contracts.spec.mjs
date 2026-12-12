import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { build } from 'esbuild';
import ts from 'typescript';
import {
  controlledSlices,
  tableCoreTarget,
  targetDirectives,
  targetFilterRules,
  targetInputs,
  targetMethods,
  targetOutputs,
  targetTypes,
} from './n2-table-contract-manifest.mjs';
import { validateLegacyLedger, validateTargetContracts } from './lib/n2-table-contracts.mjs';

test('freezes the Table contract including the atomic paste result', () => {
  assert.equal(targetTypes.length, 71);
  assert.equal(targetFilterRules.length, 17);
  assert.equal(targetDirectives.length, 15);
  assert.equal(targetInputs.length, 25);
  assert.equal(targetOutputs.length, 15);
  assert.equal(targetMethods.length, 4);
  assert.deepEqual(validateTargetContracts(), []);
});

test('classifies every output once and keeps the six controlled owners unique', () => {
  assert.deepEqual(
    Object.fromEntries(
      ['PROPOSAL', 'DOMAIN EVENT', 'LIFECYCLE'].map((category) => [
        category,
        targetOutputs.filter((output) => output.category === category).length,
      ]),
    ),
    { PROPOSAL: 6, 'DOMAIN EVENT': 8, LIFECYCLE: 1 },
  );
  assert.equal(new Set(targetOutputs.map((output) => output.name)).size, 15);
  assert.equal(targetOutputs.find(item => item.name === 'pasteResult')?.type, 'OutputEmitterRef<NeuTablePasteResult<T, K, F>>');
  assert.equal(controlledSlices.length, 6);
  assert.equal(targetOutputs.filter((output) => output.name === 'dataRequest').length, 1);
});

test('keeps the removed legacy facade fully classified in the executable ledger', () => {
  assert.deepEqual(validateLegacyLedger(), []);
});

test('physically removes TableCore at the frozen N2-011K boundary', () => {
  assert.equal(tableCoreTarget.publicTarget, 'REMOVE');
  assert.equal(tableCoreTarget.physicalRemovalPhase, 'N2-011K');
  assert.equal(existsSync('projects/ui-core/table-core'), false);
});

test('does not resolve internal source folders as consumer package subpaths', () => {
  const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, '.');
  const resolved = ts.resolveModuleName(
    '@neural-ui/core/table/public',
    'fixtures/n2-table-contracts/invalid-package-path.ts',
    parsed.options,
    ts.sys,
  );
  assert.equal(resolved.resolvedModule, undefined);
});

test('keeps browser integration platform-guarded and free of ambient global ownership', async () => {
  const result = await build({
    entryPoints: ['projects/ui-core/table/public/public-api.ts'],
    bundle: true,
    // Check Table's ownership. Framework peers and shared Core controls have
    // their own platform tests; their lexical variables are not Table globals.
    external: ['@angular/*', '@angular/cdk/*', '@neural-ui/core/*'],
    format: 'esm',
    platform: 'node',
    write: false,
    treeShaking: true,
  });
  const source = Buffer.concat(result.outputFiles.map((file) => file.contents)).toString('utf8');
  assert.doesNotMatch(source, /\b(?:window|document|globalThis|localStorage|sessionStorage)\b/);
  assert.match(source, /isPlatformBrowser/);
  assert.match(source, /ownerDocument/);
  assert.match(source, /NeuTableComponent/);
  assert.match(source, /NeuTableHeaderDirective/);
});
