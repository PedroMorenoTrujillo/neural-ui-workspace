import assert from 'node:assert/strict';
import test from 'node:test';
import { checkMain, eligibleRun, evidence, stamp } from './ci-evidence.mjs';

const repository = { full_name: 'PedroMorenoTrujillo/neural-ui-workspace' };
const sha = 'a'.repeat(40);
const tree = 'b'.repeat(40);
const tag = 'refs/tags/v2.5.3';
const run = {
  repository, head_repository: repository, head_sha: sha, path: '.github/workflows/ci.yml',
  event: 'push', head_branch: 'main', status: 'completed', conclusion: 'success', id: 12, run_attempt: 2,
};
const source = {
  repository: repository.full_name, tree, commit: sha, ref: 'refs/heads/main',
  runId: '12', runAttempt: '2', dirty: false,
};
const release = {
  build: { id: 'c'.repeat(64), provenance: source },
  package: { name: '@neural-ui/core', version: '2.5.3' },
  npm: { file: 'neural-ui-core-2.5.3.tgz', sha256: 'd'.repeat(64) },
  debug: { file: 'neural-ui-core-2.5.3-sourcemaps.tgz' },
};
const artifact = name => ({ name, expired: false });
const main = [stamp(release, tree, 'push', 2), 'neural-ui-core-npm', 'neural-ui-core-sourcemaps'].map(artifact);

test('reuse is limited to successful CI for the requested event, repository and commit', () => {
  assert.ok(eligibleRun(run, 'push', sha));
  for (const change of [
    { head_repository: null }, { head_repository: { full_name: 'fork/repo' } }, { repository: null },
    { event: 'pull_request' }, { head_branch: 'release' }, { head_sha: tree }, { path: 'other.yml' },
    { status: 'in_progress' }, { conclusion: 'failure' }, { conclusion: 'cancelled' },
  ]) assert.equal(eligibleRun({ ...run, ...change }, 'push', sha), false);
});

test('PR reuse depends on the tested tree, compiled output, npm archive and run attempt', () => {
  const pr = { ...run, event: 'pull_request', head_branch: 'topic' };
  const expected = stamp(release, tree, 'pull_request', 2);
  assert.ok(eligibleRun(pr, 'pull_request', sha));
  const files = [artifact(expected)];
  assert.equal(evidence(pr, files, tree).stamp, expected);
  assert.equal(evidence(pr, files, sha), undefined);
  assert.equal(evidence({ ...pr, run_attempt: 3 }, files, tree), undefined);
  assert.equal(evidence(pr, [...files, ...files], tree), undefined);
  assert.notEqual(stamp({ ...release, npm: { sha256: '1'.repeat(64) } }, tree, 'pull_request', 2), expected);
  assert.notEqual(stamp({ ...release, build: { ...release.build, id: '2'.repeat(64) } }, tree, 'pull_request', 2), expected);
});

test('missing, expired or unrecognised artifacts cannot skip verification', () => {
  for (let i = 0; i < main.length; i++) {
    assert.equal(evidence(run, main.filter((_, n) => n !== i), tree), undefined);
    assert.equal(evidence(run, main.map((item, n) => ({ ...item, expired: n === i })), tree), undefined);
  }
  assert.equal(evidence(run, [artifact(main[0].name + 'x'), ...main.slice(1)], tree), undefined);
});

test('only the exact main archives for the current tag can reach publishing', () => {
  const proof = evidence(run, main, tree);
  checkMain(release, proof, sha, tree, tag);
  assert.throws(() => checkMain(release, proof, sha, tree, 'refs/tags/v2.5.4'));
  for (const change of [
    { dirty: true }, { repository: 'other/repo' }, { tree: sha }, { commit: tree },
    { ref: 'refs/pull/42/merge' }, { runId: '13' }, { runAttempt: '1' },
  ]) {
    const build = { ...release.build, provenance: { ...source, ...change } };
    assert.throws(() => checkMain({ ...release, build }, proof, sha, tree, tag));
  }
  for (const change of [
    { npm: { ...release.npm, sha256: '1'.repeat(64) } }, { debug: { file: 'unrelated.tgz' } },
    { package: { ...release.package, name: 'other' } },
  ]) assert.throws(() => checkMain({ ...release, ...change }, proof, sha, tree, tag));
});
