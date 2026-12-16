# Source-map release policy

`@neural-ui/core` is built once with `ng-packagr` in Angular partial-compilation mode. That
complete APF build contains external FESM source maps. Release preparation then derives two
linked artifacts from that one build:

1. `neural-ui-core-X.Y.Z.tgz`, the npm artifact, contains no `.map` files and no
   `sourceMappingURL` comments.
2. `neural-ui-core-X.Y.Z-sourcemaps.tgz`, the debug artifact, contains the exact maps from
   the same build plus a manifest of map, JavaScript and npm-tarball SHA-256 hashes.

`dist/release/release-manifest.json` records both archive hashes and the common build identity.
The debug archive's own manifest records the npm tarball hash; the external manifest records the
debug archive hash (an archive cannot contain its own hash).

Run `npm run build`, `npm run prepare:release-artifacts`, and
`npm run verify:release-artifacts` in that order. `npm run verify:release` performs the complete
sequence and all existing package gates. Preparation fails if maps are unexpectedly absent,
unreferenced, or already broken. Verification fails on archive or manifest hash mismatch, a
published map, any remaining source-map reference, or a packed npm size above 750,000 bytes.

## CI and release reuse

- Every PR runs the release bundle profile, full coverage and package checks. Only superseded
  attempts for the same PR are cancelled. The PR stores a small manifest for 14 days. The
  evidence name includes the event, attempt, checked-out Git tree, Node version, full build
  fingerprint (including maps) and SHA-256 of the public tarball.
- On a two-parent merge, CI looks up the successful same-repository PR run for the second
  parent. It reads only artifact metadata, never files from the PR. It rebuilds from main
  with npm ci and verifies both archives. Only an exact match permits reuse. Direct pushes,
  squash merges, forks, missing or expired evidence and differing builds run the full gate.
  The Angular 22 consumer runs on main in either case. Main retains the compiled package,
  npm and debug artifacts separately.
- A version tag uses only a successful push to main for that exact SHA. In addition to
  the evidence, the source repository, commit, tree, run, attempt, ref, package and version
  must match. With no reusable run, the tag performs the entire release gate including
  the Angular 22 consumer. If an archive fails verification, publishing stops.
- Push tags after the main run has completed to avoid a fallback verification.
  Only the isolated publish job has OIDC write permission. It rechecks the archives and
  tag before npm Trusted Publishing with provenance. The publish job never rebuilds.

The original release workflow retains the npm and debug archives separately.

To change this policy, update the preparation and verification scripts, this document, and both
workflow artifact paths together. Do not exclude maps with `.npmignore` alone: that leaves broken
references in the published JavaScript.
