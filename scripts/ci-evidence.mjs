import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repository = 'PedroMorenoTrujillo/neural-ui-workspace';
const archives = ['neural-ui-core-npm', 'neural-ui-core-sourcemaps'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', timeout: 60000 });
const api = path => JSON.parse(gh('api', 'repos/' + repository + '/actions/' + path));
const output = (name, value) => appendFileSync(process.env.GITHUB_OUTPUT, name + '=' + value + '\n');

function prefix(event, attempt, tree) {
  return ['verified-v1', event, attempt, tree, process.version, ''].join('-');
}

// The PR supplies only an artifact name. Never download or execute PR content on main.
export function eligibleRun(run, event, sha) {
  return run?.repository?.full_name === repository && run.head_repository?.full_name === repository &&
    run.path === '.github/workflows/ci.yml' && run.event === event && run.head_sha === sha &&
    (event === 'pull_request' || (event === 'push' && run.head_branch === 'main')) &&
    run.status === 'completed' && run.conclusion === 'success' &&
    Number.isSafeInteger(run.id) && Number.isSafeInteger(run.run_attempt);
}

export function evidence(run, artifacts, tree) {
  const names = artifacts.filter(a => a.expired === false).map(a => a.name);
  const start = prefix(run.event, run.run_attempt, tree);
  const proofs = names.filter(n => n.startsWith(start) && /^[a-f0-9]{64}-[a-f0-9]{64}$/.test(n.slice(start.length)));
  if (proofs.length !== 1 || (run.event === 'push' && !archives.every(name => names.includes(name)))) return;
  return { stamp: proofs[0], run: run.id, attempt: run.run_attempt };
}

export function stamp(manifest, tree, event, attempt) {
  const { build, npm } = manifest;
  if (build.provenance.tree !== tree || build.provenance.dirty !== false ||
      ![build.id, npm.sha256].every(hash => /^[a-f0-9]{64}$/.test(hash))) {
    throw new Error('Release must come from the clean checked-out tree.');
  }
  return prefix(event, attempt, tree) + build.id + '-' + npm.sha256;
}

export function checkMain(manifest, proof, sha, tree, tag) {
  const { build: { provenance: source }, package: pkg, npm, debug } = manifest;
  if (source.repository !== repository || source.commit !== sha || source.ref !== 'refs/heads/main' ||
      source.runId !== String(proof.run) || source.runAttempt !== String(proof.attempt) ||
      stamp(manifest, tree, 'push', proof.attempt) !== proof.stamp ||
      pkg.name !== '@neural-ui/core' || tag !== 'refs/tags/v' + pkg.version ||
      npm.file !== 'neural-ui-core-' + pkg.version + '.tgz' ||
      debug.file !== 'neural-ui-core-' + pkg.version + '-sourcemaps.tgz') {
    throw new Error('CI artifacts do not match the successful main run, tag and source.');
  }
}

function lookup(event, sha, tree) {
  if (!sha) return;
  try {
    const runs = api('workflows/ci.yml/runs?event=' + event + '&head_sha=' + sha + '&per_page=10');
    const run = runs.workflow_runs.find(r => event !== 'push' || r.head_branch === 'main');
    if (!eligibleRun(run, event, sha)) return;
    return evidence(run, api('runs/' + run.id + '/artifacts').artifacts, tree);
  } catch {
    console.log('Cannot establish CI evidence. Running all checks.');
  }
}

function main(command) {
  const { GITHUB_EVENT_NAME: event, GITHUB_REF: ref, GITHUB_RUN_ATTEMPT: attempt } = process.env;
  const sha = git('rev-parse', 'HEAD');
  const tree = git('rev-parse', 'HEAD^{tree}');
  if (sha !== process.env.GITHUB_SHA) throw new Error('Unexpected checkout');
  const manifest = () => JSON.parse(readFileSync('dist/release/release-manifest.json', 'utf8'));
  if (command === 'record') {
    output('stamp', stamp(manifest(), tree, event, attempt));
  } else if (command === 'find-pr' && event === 'push' && ref === 'refs/heads/main') {
    const parents = git('show', '-s', '--format=%P', 'HEAD').split(' ');
    const proof = parents.length === 2 && lookup('pull_request', parents[1], tree);
    if (proof) {
      output('stamp', proof.stamp);
      output('attempt', proof.attempt);
      console.log('Found a verified merge tree in PR run ' + proof.run);
    } else console.log('No verified PR for this merge tree. Running all checks.');
  } else if (command === 'compare') {
    const actual = stamp(manifest(), tree, 'pull_request', process.env.PR_ATTEMPT);
    if (actual === process.env.PR_STAMP) {
      output('reuse', true);
      console.log('Verified identical source, full build and npm archive.');
    } else console.log('Rebuild differs from the PR. Running all checks.');
  } else if (command === 'restore' && event === 'push' && ref.startsWith('refs/tags/v')) {
    const proof = lookup('push', sha, tree);
    if (!proof) return console.log('No trusted main artifacts. Running all checks.');
    for (const name of archives) {
      gh('run', 'download', String(proof.run), '--repo', repository, '--name', name, '--dir', join('dist', 'release'));
    }
    checkMain(manifest(), proof, sha, tree, ref);
    output('reuse', true);
    console.log('Restored verified main archives from run ' + proof.run);
  } else throw new Error('Unexpected CI operation or ref');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]);
