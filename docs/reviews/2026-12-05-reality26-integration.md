# Reality26 PR1 / PR2 integration checkpoint — 2026-12-05

## Source and ancestry

Repository: `carltheghost/matumbo-living-reality-26`, observed public. The existing visibility, renderer and Pages workflow are preserved.

| Source | Original remote commit | Relationship |
| --- | --- | --- |
| main | `106357fa496248dbdcf9e939f379c125aca94a57` | Ancestor of PR1 |
| PR1, `matumbo-reality-integration` | `f58cb8aa3ada7ad81769314d8470d685e9abf5d6` | Direct parent of PR2 |
| PR2, `feat/social-mirror-local-20261024` | `f3e2531bb3e6661ce0bfe4fc87e27e5a86b54c9c` | Candidate base |

All 38 distinct blobs across the three snapshots were checked against Git blob SHA1, and each original full tree matched its remote tree hash. The local snapshot commits have synthetic ancestry; a published candidate must use the original PR2 commit as its parent. That preserves both PRs and original main without adding redundant merge parents. Both PRs had no inline review threads at audit time.

## Preserved owners

The native Reality engine, contract/simulation model, semantic lens, input engines, `src/app.js`, existing Three.js renderer and pinned Three.js import map are unchanged from PR2. The Social Mirror projected-canvas renderer, HTML/CSS and standalone builder are also unchanged. The Social page remains a separate local slice at `social.html`; no provider adapters, external posting, trade/order calls, downloads or payment execution were enabled.

The main workspace's existing model, contract and payment examples remain simulations. There is no Flight Lab source or saved user workspace in this candidate. Raw audit metadata, original snapshot bundles and generated personal browser storage are not source artifacts.

## Repaired paths

1. The real form submit path now has one pending operation per form, captures form data before disabling controls, and restores those controls after success or failure. Reply/draft forms keep their exact parent/source. Different forms remain independent.
2. A mutation reads the current stored workspace inside the native Web Lock. A missing record starts an empty state instead of resurrecting stale in-memory posts. Storage-clear events refresh the visible state without writing it back.
3. Native receipt fingerprints contain only allowlisted, validated command fields. Source and thread URLs are normalized before fingerprinting, so removed tracking, fragments and unknown credential fields do not survive in receipt history.
4. Restore normalizes compatible legacy receipts and retires malformed or unverifiable history. A creation receipt must correspond to its real object; toggle and deletion receipts must have compatible targets. Retired IDs stay consumed. Replay returns sanitized state, preserving object identity only when it already matches the validated state.

Receipt checks establish consistency of local state, not signed provenance. Explicit user text still belongs to the local content record. Browser storage is unencrypted and should not contain secrets. Legacy disk records are not automatically rewritten on read; the next successful transaction stores the sanitized state.

## Verification

| Check | Result |
| --- | --- |
| Original full suite | 85 passed |
| New UI tests against original source | 5 failed, 3 passed |
| New receipt tests against original source | 7 failed, 2 passed |
| Final complete `npm test` | 103 passed, 0 failed, 0 skipped |
| Existing Social model tests | All 59 preserved and passing |
| Actual standalone build | Deterministic, script syntax and CSP byte hashes valid |
| Local entry-point dependency closure | 20 files, no missing local module/assets |

An independent read-only review reran the nine receipt groups plus the real standalone build (10/10) and six additional persistence/replay/export/deletion/failure boundary groups. It found no remaining scoped blocker and pinned nine relevant source/test/build files. No independent browser or live claim was made.

Local runtime was Node 24.22.3. The hosted CI uses Node 20 and has not been claimed as run here. The UI fixture executes the real source and model with a DOM/storage/lock fixture and a visual-only canvas stub. No Chromium, WebGL, phone, touch, reduced-motion rendering, live iframe or hosted deployment was verified in this environment.

The portable build is 61,988 bytes, SHA256 `45bc0baa3a00da9ce3293f100eb19a6dccb1705b32de9e47e5298c3dee2e4f36`. It is not checked into the Pages root. The source site uses the original `index.html` and `social.html`; its two external module roots are pinned Three.js 0.179.1 and the matching OrbitControls module.

## Deployment and next acceptance

The unchanged `.github/workflows/reality-26.yml` tests pushes and PRs for `main` and `matumbo-reality-integration`. After a successful test job, **pushes to either branch deploy the checkout root (`path: .`) to the existing GitHub Pages environment**. A feature-branch push alone does not deploy. No visibility or deployment setting was changed.

The source inventory contains public code, synthetic tests and documentation. No private Flight Lab/source-local data was found. This audit is an inventory of the source upload, not a downloaded Actions artifact or proof of a live release.

The integrator should publish the exact reviewed tree with the original PR2 parent, obtain fresh CI, and use the existing Pages URL. After deployment, verify both entry points and the served source hashes, then exercise a real local post/reply/draft across reload, pending-submit suppression, clear/refresh, keyboard and touch input, reduced motion, and phone performance. Keep the existing 3D renderer and neighboring objects active. Test external media only through the existing explicit opt-in; do not authenticate providers, publish social posts, or execute simulated financial actions as part of this acceptance.
