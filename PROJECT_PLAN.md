# Japan Translate: architecture and delivery plan

Status: proposal for review. No product implementation should begin until the
open product decisions below are confirmed.

## 1. What exists today

`main` is an Expo SDK 54 starter, not yet a translation application. It contains
no translation behavior, API integration, data models, tests, analytics, or
deployment configuration.

Product intent does exist on the unmerged
`origin/feature/Camera-Image-Selection` branch:

- `docs/MVP-PLAN.md` specifies a Japan travel companion that captures or selects
  a photo, extracts all Japanese text with GPT-4 Vision, returns Japanese,
  English, and romaji, and plays each English translation with ElevenLabs.
- `CLAUDE.md` proposes a single-screen, client-only architecture.
- `components/image-picker-example.tsx` partially implements library selection
  and preview; camera capture and the planned service/domain layers are absent.

This distinction matters: the product is specified, but neither its docs nor its
partial first slice have been integrated into `main`.

### Current architecture

```text
Expo Router entry
    |
    +-- app/_layout.tsx             root stack + system theme
    |   +-- app/(tabs)/_layout.tsx  Home/Explore tab navigator
    |   +-- app/modal.tsx           example modal
    |
    +-- app/(tabs)/*.tsx            example route screens
        +-- components/*            starter presentation components
            +-- hooks/*             color-scheme helpers
            +-- constants/theme.ts  light/dark theme tokens
```

- **Runtime:** React 19, React Native 0.81, and Expo 54.
- **Navigation:** Expo Router 6 with typed, file-based routes.
- **Targets:** iOS, Android, and statically exported web.
- **UI:** local React Native components with light/dark system themes.
- **State and data:** component-local state only; no domain, persistence, cache,
  networking, authentication, or backend layers exist.
- **Tooling:** strict TypeScript and Expo ESLint. There is no test runner or CI.
- **Starter capabilities:** haptics, images, linking, animations, and platform
  icons are installed because they came with the template, not because a
  product requirement selected them.

This is a useful cross-platform shell, but it is too early to call the current
screen/component layout the product architecture.

## 2. Original plan and what should change

The original feature-branch plan has a clear, appropriately narrow experience:

```text
camera/library photo
  -> GPT-4 Vision (Japanese + English + romaji JSON)
  -> result cards
  -> ElevenLabs English audio per card
```

It also makes good initial choices: a single screen, built-in React state, plain
TypeScript service modules, camera permissions before API work, and explicit
out-of-scope features.

The revised plan retains that product rather than replacing it, but fixes these
gaps:

1. **Client secrets:** `.env` prevents committing keys but does not make
   `EXPO_PUBLIC_*` values private. OpenAI and ElevenLabs credentials embedded in
   an Expo bundle can be extracted. Calls should go through a small BFF before
   the app is distributed.
2. **Provider coupling:** provider response types and binary handling need
   adapters behind app-owned interfaces so an API/version change does not
   propagate through components.
3. **Unvalidated structured output:** parsed model output needs a runtime schema,
   bounded image/payload handling, fixtures, and explicit no-text/invalid-output
   behavior.
4. **Missing quality gates:** the original phases lack automated tests, CI,
   measurable translation-quality criteria, accessibility acceptance, budget
   controls, and release/rollback preparation.
5. **Repository drift:** the plan says Expo SDK 55 and `src/app`, while the
   repository uses Expo 54 and root `app/`. Product docs and code must converge
   before more feature work.
6. **Deprecated audio direction:** `expo-av` should be verified against the
   installed Expo SDK and current Expo guidance before adoption; hide playback
   behind an adapter either way.
7. **Privacy:** photos and extracted text may be sensitive. Retention, logs,
   provider data use, and deletion behavior must be designed rather than left
   implicit.

## 3. Proposed product definition

### Validated repository intent

Build a fast, low-friction companion for an English-speaking visitor in Japan:
photograph a sign, menu, or ticket; identify all Japanese text; show Japanese,
English, and romaji per item; and optionally read each English translation
aloud.

### MVP outcome

A user can:

1. take a photo or choose one from the library with understandable permission
   handling;
2. preview, replace, and explicitly submit the selected image;
3. receive all detected Japanese text as validated Japanese/English/romaji
   result cards;
4. distinguish no-text, loading, retry, offline, quota, invalid-response, and
   provider-error states;
5. play or stop English audio for one card at a time;
6. start over without the previous request or audio leaking into the new flow;
7. use the core flow accessibly on supported iOS and Android versions.

Static web should remain buildable, but mobile should be the acceptance target
unless web is explicitly promoted to a first-class product.

### Explicitly deferred

- history, saved results, accounts, cloud sync, and sharing;
- word breakdown, dictionary, flashcard, and study features;
- live video translation and per-item image cropping;
- speech recognition, custom voices, and broad multilingual support;
- onboarding, offline machine translation, and server-side photo retention.

These are possible follow-on capabilities, not assumed MVP requirements.

## 4. Decisions required before implementation

| Decision | Proposed default | Why it matters |
| --- | --- | --- |
| Primary user and use case | English-speaking visitor reading Japanese photos | Already implied by the original spec; confirm before coding |
| First-class platforms | iOS and Android | Avoids mobile and static-web compromises in the first release |
| Vision/translation provider | Evaluate current OpenAI vision model against a fixed corpus | The original GPT-4 label may be stale; quality and structured-output support must be measured |
| TTS behavior | Keep English playback, confirm it solves a real need | English audio is explicit but less obviously useful than Japanese pronunciation |
| TTS provider | Evaluate ElevenLabs against native/device TTS | Cost and network latency may not justify a remote provider for English |
| API topology | Small backend-for-frontend (BFF) | A static/mobile client cannot safely hold provider credentials |
| Photo retention | Client preview only; no server persistence | Photos can contain faces, addresses, tickets, and other sensitive data |
| Romanization | Display as specified; validate formatting with a Japanese reviewer | Model-generated romaji can be inconsistent or misleading |
| Analytics | Anonymous operational events; never translation text | Enables reliability measurement without collecting content |

Product approval should resolve at least the user/use case, platforms, provider
evaluation criteria, English-versus-Japanese playback, photo handling, and
whether a BFF is acceptable.

## 5. Target architecture

Use a feature-oriented client with a narrow service boundary. Keep route files
as composition points rather than placing business logic in them.

```text
Expo client
  app/                         routes and layouts only
  src/
    features/image-translate/ image selection, results, orchestration
    components/               shared product UI primitives
    domain/                   provider-neutral types and rules
    services/vision/          ImageTranslationClient + HTTP adapter
    services/audio/           SpeechClient + playback adapter
    config/                   validated public runtime configuration
    observability/            redacted events and error reporting

HTTPS
  api/
    image-translate endpoint  image validation/rate limits/request IDs
    speech endpoint           bounded TTS generation
    providers/                vision and speech provider adapters
```

### Dependency rules

1. Routes may import features; features must not import route modules.
2. UI and hooks depend on domain interfaces, never provider SDK response types.
3. Only service adapters perform translation and speech HTTP calls.
4. Provider secrets never enter Expo public environment variables or bundles.
5. Audio playback is behind an adapter and enforces one active item at a time.
6. Logs, analytics, and crash metadata must not contain photos, recognized
   Japanese, romaji, translated text, or generated audio.

### Initial domain contract

```ts
type TranslationItem = {
  id: string;
  japanese: string;
  english: string;
  romaji: string;
};

type ImageTranslationResult = {
  items: TranslationItem[];
  requestId: string;
};

interface ImageTranslationClient {
  translateImage(image: PreparedImage, signal?: AbortSignal):
    Promise<ImageTranslationResult>;
}

interface SpeechClient {
  synthesize(text: string, signal?: AbortSignal): Promise<AudioSource>;
}

interface AudioPlayer {
  play(source: AudioSource): Promise<void>;
  stop(): Promise<void>;
}
```

The contract should gain fields only when the user experience needs them.
Provider-specific metadata remains inside the adapter.

### Backend boundary

The BFF should validate media type, dimensions, and payload size; strip
unnecessary metadata; apply per-client rate limits; enforce timeouts; validate
provider output against a runtime schema; map failures to stable error codes;
and emit request IDs. It should not persist photos, recognized text, or audio.
If an on-device model or safe credential exchange is selected later, that
decision can change without rewriting feature components.

## 6. Phased delivery

Each phase ends in a demonstrable increment and a go/no-go decision.

### Phase 0 — reconcile the product and validate providers

- Make this plan and the original feature-branch material a single source of
  truth; archive the unrelated `app-design.md`.
- Confirm the decisions in section 4 and align SDK/folder documentation with the
  actual project.
- Build a consented fixture corpus: menu, sign, ticket, vertical text, mixed
  scripts, stylized text, glare/blur, and an image with no Japanese.
- Compare current vision/translation options on human-reviewed completeness,
  correctness, romaji consistency, structured-output reliability, p50/p95
  latency, price, privacy terms, and failure behavior.
- Compare remote TTS with platform speech for the confirmed playback language.
- Produce wireframes for permission, empty, selected, uploading, result, no-text,
  partial-result, and error states.

**Exit criteria:** signed-off photo translation scope, provider decision records,
data-flow/privacy diagram, wireframes, representative fixtures, and measurable
launch criteria.

### Phase 1 — establish an executable foundation

- Replace all starter copy, routes, and unused example components deliberately.
- Create the feature/domain/service structure above.
- Add formatting, unit/component tests, and CI for type-check, lint, test, and
  static-web build.
- Add validated environment configuration and separate development/production
  endpoints.
- Build the single-screen photo/results flow against deterministic fake vision,
  speech, and playback adapters.

**Exit criteria:** a contributor can install, check, test, and build from the
README; fixtures exercise every defined UI and playback state with no network.

### Phase 2 — complete image acquisition

- Implement camera and image-library actions with platform-specific permission
  education, denial, limited-library, and settings-recovery behavior.
- Restrict selection to still images; normalize orientation, dimensions,
  encoding, and size before upload.
- Support preview, replace, cancel, and explicit Translate actions.
- Keep selected image state private to the active flow and release temporary
  files when they are no longer needed.

**Exit criteria:** camera and library paths pass the permission matrix on iOS and
Android; large/rotated images are normalized within agreed limits; no provider
call occurs yet.

### Phase 3 — deliver image translation end to end

- Implement the BFF image endpoint and one server-side vision adapter.
- Validate structured output at runtime and return stable item IDs/error codes.
- Add cancellation of stale requests, bounded retries, timeout behavior,
  request IDs, and accessible status announcements.
- Render the original preview and all result cards; handle no text and partial or
  invalid provider output without crashing.
- Add contract tests, provider fixtures, and privacy-safe operational telemetry.

**Exit criteria:** fixture and real-device photo translations work end to end;
secrets are absent from built bundles; no photo/text is retained by the BFF;
duplicate submissions and stale responses cannot overwrite the newest result;
quality, latency, and cost targets are met.

### Phase 4 — add audio as an independent slice

- Implement the BFF speech endpoint and chosen provider adapter.
- Implement one-at-a-time playback, play/stop state, interruption handling, and
  cleanup through `SpeechClient` and `AudioPlayer`.
- Cache audio only for the active flow unless a reviewed requirement says
  otherwise.
- Keep card-level speech failures isolated from translation results.

**Exit criteria:** card A stops when card B starts; app
backgrounding/interruption and offline/quota failures recover cleanly; temporary
audio is removed; playback meets accessibility and latency criteria.

### Phase 5 — harden and release

- Run accessibility checks for screen readers, dynamic type, touch targets,
  contrast, focus order, and reduced motion.
- Verify slow/offline networks, provider outage, quotas, malformed responses,
  large/unsupported images, partial Japanese detection, and
  background/foreground transitions.
- Add dependency and secret scanning, production rate limits, alert thresholds,
  support/privacy links, store metadata, and rollback instructions.
- Complete device smoke tests and a release-candidate checklist.

**Exit criteria:** no release-blocking defects; operational owner, dashboards,
alerts, budget guardrails, rollback path, and privacy disclosures exist.

### Phase 6 — evaluate one expansion at a time

Use product evidence to select one experiment:

- **Region-aware results:** bounding boxes, cropping, confidence, and editable
  recognized text.
- **Japanese playback:** confirm pronunciation intent, voice/speed controls, and
  interruption behavior.
- **History:** device storage, retention controls, migrations, and full deletion.
- **Sync:** authentication, encryption, deletion/export, conflict handling, and
  account recovery.

Each capability should reuse the domain service boundaries; none should call a
provider directly.

## 7. Quality and launch measures

Set numeric targets during Phase 0 after provider measurements. Track:

- successful translations / valid attempts;
- p50 and p95 end-to-end translation latency by network class;
- Japanese-item recall and translation/romaji review results on the fixture set;
- timeout, quota, validation, and provider-error rates;
- crash-free sessions and screen-reader completion of the core flow;
- camera/library completion and audio-play success rates, without recording
  photos or translated content;
- provider cost per successful translation and daily spend anomalies.

Do not use a single aggregate “engagement” number as a release gate. Reliability,
privacy, translation quality, and cost need separate owners and thresholds.

## 8. Testing strategy

- **Unit:** image constraints, runtime response validation, reducer/state-machine
  transitions, error mapping, stale-request handling, and audio coordination.
- **Component:** permission/preview/result/error and playback interactions using
  fake service adapters.
- **Contract:** client-to-BFF schemas and BFF-to-provider fixtures.
- **End to end:** camera and library happy paths plus denial, no-text, offline,
  timeout, stale-response, audio interruption, and restart paths on mobile.
- **Manual:** translation quality corpus reviewed by a qualified Japanese
  speaker; accessibility and real-device network testing.

Tests should not make paid provider calls in normal CI. A scheduled or manually
triggered smoke check can exercise the real provider with strict budget limits.

## 9. Principal risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Fluent-looking but incorrect translation | Human-reviewed corpus, provider evaluation, feedback path, no unsupported accuracy claims |
| Credential or content exposure | BFF, secret scanning, payload redaction, no content persistence server-side |
| Uncontrolled provider spend | Input/rate limits, quotas, caching only if privacy-approved, spend alerts and kill switch |
| Network dependence | Honest offline state and cancellation/timeouts; do not imply offline translation |
| Missed or hallucinated image text | Fixed photo corpus, schema validation, human review, explicit no/partial-result UX |
| Camera and photo privacy | Just-in-time permission education, metadata stripping, no BFF retention, clear disclosures |
| Provider lock-in | Small provider-neutral domain contract and server adapter fixtures |
| Cross-platform regressions | Mobile acceptance matrix, CI checks, and device smoke tests before release |

## 10. Suggested first implementation slice

After the decisions in section 4 are approved, the first implementation PR
should contain only:

1. removal of the Expo demo routes/content;
2. the target client folders and provider-neutral domain contract;
3. the full single-screen photo/translation/audio UX backed by controllable fake
   clients and fixture images;
4. unit/component test infrastructure and CI checks;
5. an updated product-specific README.

It should not add a paid provider, secrets, persistence, live camera access, or
accounts. That creates a reviewable UX and architecture baseline before native
permissions and external service choices become expensive to reverse. The next
slice should complete camera/library acquisition before any paid API integration.
