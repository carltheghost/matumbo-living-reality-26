# maTumbo Social + Social Mirror: local slice v0.1

Status: implemented browser-local prototype. Not a public multi-user social network, not an authenticated social aggregator, not a completed production platform. It carries the gold/obsidian/teal visual direction but is not photorealistic or pixel-identical to the approved concept images.

## Run

Serve the repository over HTTP and open `/social.html`. No build or third-party JavaScript dependencies are required. Existing Reality, finance and contract engines are unchanged. The source page can link back to the existing `index.html`.

For a portable single file:

```sh
node scripts/build-social-standalone.mjs
```

Open the resulting `dist/maTumbo_Social_Mirror.html` in a modern browser. Some browser configurations restrict storage for local files. For reliable origin-based storage, serve the repository over localhost or HTTPS. The UI reports read/write failures rather than claiming a save succeeded.

## Implemented

- Local profile, native posts, exact-parent replies, likes, bookmarks, search and deletion.
- A combined local workspace for native content and saved external-source links, plus separate views.
- Source validation for 13 coverage targets: X, YouTube, Instagram, Facebook, Threads, TikTok, Snapchat, Reddit, Bluesky, Mastodon, Twitch, Discord and LinkedIn. The Mastodon source allowlist covers only three explicitly listed hosts; this is not universal federation.
- Unsent drafts tied to a particular saved source and optional original thread. Copying is separate from publishing. All external API capabilities remain false.
- Three local concept references: Pocket World, Genesis Slip Relic, Living Contract. No wager, payout, transfer, contract execution, media entitlement or NFT mint follows from sharing.
- An opt-in official YouTube iframe for validated video URLs. No player is loaded before the person chooses to load it. Playback may be blocked by the provider or the viewing environment.
- Actual procedural 3D coordinates projected onto a 2D canvas: hinged doors, small city geometry, rotation, inspection zoom and reset. This is not WebGL, a production world renderer or a connection to the existing Reality engine.
- Responsive desktop/mobile layout, keyboard-accessible controls, native dialogs, reduced-motion treatment and a compact view using the same social state.
- Versioned browser storage, duplicate-submit handling, local receipts, safe text rendering and JSON export. Unsent drafts and action history are excluded from exports unless explicitly selected.
- Local deletion redacts the affected receipt payloads as well as removing content. Retired request IDs cannot recreate deleted posts on retry.

## Boundaries and privacy

A saved link is not an authenticated account, verified identity or synchronized feed. No passwords, OAuth tokens or API keys are requested or stored. No provider adapters, OAuth backend, remote posting, inboxes, notifications, follows, public communities or cross-device sync are implemented. Network fetches are blocked by the page's Content Security Policy; an explicitly loaded YouTube iframe operates under the provider's own context.

Browser storage is not encrypted and is accessible to scripts running on the same origin. Do not store secrets or sensitive private conversations in this prototype. The profile is a local label, not access control. Browser/device compromise and same-origin scripts are outside this prototype's security boundary. Web Locks serialize this UI's mutations across tabs where supported; the fallback is not a distributed transaction system.

## Verification performed

### Integration verification on 2026-12-05

`npm test`: **103 passed, zero failures, zero skipped** on Node 24.22.3. This includes all 85 existing Reality and Social model tests, eight real UI-handler persistence cases, nine receipt integrity cases and the actual standalone build test.

The UI fixture runs the real UI module and model with small DOM, Storage and Web Locks fixtures. It verifies pending duplicate submissions, exact reply/source ownership, another tab's latest state, cleared-storage handling, write failure/retry and independent forms. Five of the eight cases failed against the original UI. The visual canvas is stubbed, so this is not browser rendering evidence.

Seven of the nine receipt cases failed before the repair. Receipts now describe only validated command fields and normalized URLs. Restore normalizes recognized legacy history and retires unverifiable receipts while preserving consumed request IDs. Creation receipts must match the saved object, operation, identifier, immutable fields and creation time. Retired requests cannot report a successful replay or recreate deleted content. This is local consistency validation, not cryptographic authentication. Discarded fields are removed from restored state and the next successful persisted transaction; merely reading an old browser record does not rewrite the underlying storage.

The builder runs in a disposable directory during the suite. The test compiles the generated script, verifies the exact inline script/style CSP hashes, confirms no unresolved local imports or style dependencies, preserves page controls and verifies deterministic output. The separately generated portable page was 61,988 bytes, SHA256 `45bc0baa3a00da9ce3293f100eb19a6dccb1705b32de9e47e5298c3dee2e4f36`. It is an optional local artifact; the existing Pages workflow serves the source page and does not invoke this builder.

No browser engine, physical device, live provider media or deployed page was exercised in this integration environment. CI uses Node 20 and requires its own fresh result. See the [integration checkpoint](reviews/2026-12-05-reality26-integration.md) for source ownership and live acceptance.

### Historical PR2 report

The original PR2 documentation reported **59 local model tests** and **27 Chromium browser-harness checks**, with the generated page inserted into `about:blank` and mocked in-memory Storage. Its YouTube iframe response was intercepted. Those are historical source claims, not a rerun of this candidate or proof of disk persistence, deployment, authentication or live playback. The current combined Node verification above supersedes the original note that the repository-wide suite had not been run locally.

## Next production work

Add a separately authenticated multi-user backend, persistent database and visibility enforcement; then implement provider-specific OAuth adapters with a server-side token vault, capability verification, revocation and per-destination receipts. Preserve the user's source/author/thread context and explicit approval for publishing. Only mark a capability connected after testing that authorized path. Integrate real scene assets and the existing Reality object graph without routing social reads or shares through financial execution.

## Technical reference

Official YouTube embed format checked against Google developer documentation: https://developers.google.com/youtube/player_parameters . This prototype uses a standard embed URL with autoplay disabled. It does not reproduce a signed-in YouTube home feed or confer paid content rights.
