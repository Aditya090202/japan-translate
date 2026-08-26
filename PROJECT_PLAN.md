# Japan Translate: architecture and delivery plan

Status: proposal for review. No product implementation should begin until the
open product decisions below are confirmed.

## 1. What exists today

The repository is an Expo SDK 54 starter, not yet a translation application.
The only commit is the initial commit, and neither the README nor the source
contains product requirements, translation behavior, an API integration, data
models, tests, analytics, or deployment configuration.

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

## 2. Why the original starting point needs a different plan

The implicit original plan is the standard `create-expo-app` sequence: edit the
example screens or reset the project and start coding. That is insufficient for
a translation product because the expensive decisions are currently undefined:

- who is translating, in which direction, and in which situations;
- whether text, camera, speech, handwriting, or offline use is required;
- which translation service is acceptable for quality, latency, cost, privacy,
  and commercial terms;
- whether input is sent directly from a device or through a controlled backend;
- how user history and sensitive captured content should be retained.

Building multiple input modes now would create several disconnected demos and
lock provider details into UI code. The improved plan first validates one
end-to-end text translation loop, places an interface around the provider, and
adds camera, speech, accounts, or sync only after measured demand.

## 3. Proposed product definition

### Initial hypothesis

Build a fast, low-friction companion for an English-speaking visitor in Japan:
translate typed or pasted text between English and Japanese, make the result
easy to read and reuse, and retain useful phrases on the device.

This is a hypothesis inferred from the repository name, not an established
requirement.

### MVP outcome

A user can:

1. choose English-to-Japanese or Japanese-to-English;
2. enter or paste text and receive a clear translation;
3. see loading, retry, validation, offline, quota, and provider-error states;
4. copy, share, or swap the source/result;
5. revisit and delete recent translations stored on that device;
6. use the core flow accessibly on supported iOS and Android versions.

Static web should remain buildable, but mobile should be the acceptance target
unless web is explicitly promoted to a first-class product.

### Explicitly deferred

- camera/OCR, live camera overlays, speech recognition, and text-to-speech;
- accounts, cloud sync, social features, and user-generated content;
- automatic language detection beyond provider-supported confidence;
- offline machine translation;
- broad multilingual support.

These are possible follow-on capabilities, not assumed MVP requirements.

## 4. Decisions required before implementation

| Decision | Proposed default | Why it matters |
| --- | --- | --- |
| Primary user and use case | English-speaking visitor in Japan | Determines language directions, UX, and terminology |
| First-class platforms | iOS and Android | Avoids mobile and static-web compromises in the first release |
| Translation provider | Short evaluation spike; do not select by familiarity | Quality, cost, latency, privacy, and usage terms vary |
| API topology | Small backend-for-frontend (BFF) | A static/mobile client cannot safely hold provider credentials |
| History retention | Device-only, opt-in clear/delete controls | Translation text may be sensitive |
| Romanization | Off by default, user-toggleable if validated | Romaji can help visitors but can also teach poor pronunciation |
| Analytics | Anonymous operational events; never translation text | Enables reliability measurement without collecting content |
| Camera/speech | Post-MVP experiments | Permissions, privacy, cost, and failure modes materially expand scope |

Product approval should resolve at least the user/use case, platforms, provider
evaluation criteria, data retention, and whether a BFF is acceptable.

## 5. Target architecture

Use a feature-oriented client with a narrow service boundary. Keep route files
as composition points rather than placing business logic in them.

```text
Expo client
  app/                         routes and layouts only
  src/
    features/translation/     screens, hooks, validation, view state
    features/history/         local history and deletion behavior
    components/               shared product UI primitives
    domain/                   provider-neutral types and rules
    services/translation/     TranslationClient interface + HTTP adapter
    storage/                  versioned local persistence adapters
    config/                   validated public runtime configuration
    observability/            redacted events and error reporting

HTTPS
  api/
    translate endpoint        auth/rate limit/validation/request IDs
    providers/                provider adapter selected server-side
```

### Dependency rules

1. Routes may import features; features must not import route modules.
2. UI and hooks depend on domain interfaces, never provider SDK response types.
3. Only the service adapter performs translation HTTP calls.
4. Provider secrets never enter Expo public environment variables or bundles.
5. Storage is behind an interface so tests can use memory and production can
   use device persistence.
6. Logs, analytics, and crash metadata must not contain source or translated
   text.

### Initial domain contract

```ts
type Language = 'en' | 'ja';

type TranslateRequest = {
  text: string;
  sourceLanguage: Language;
  targetLanguage: Language;
};

type TranslateResult = {
  translatedText: string;
  detectedSourceLanguage?: Language;
  requestId: string;
};

interface TranslationClient {
  translate(request: TranslateRequest, signal?: AbortSignal):
    Promise<TranslateResult>;
}
```

The contract should gain fields only when the user experience needs them.
Provider-specific metadata remains inside the adapter.

### Backend boundary

The BFF should validate payload size and languages, apply per-client rate
limits, enforce timeouts, map provider errors to stable error codes, and emit
request IDs. It should not persist translation content. If a provider supports
safe credential exchange or an on-device model is selected, this decision can
be revisited without changing the feature layer.

## 6. Phased delivery

Each phase ends in a demonstrable increment and a go/no-go decision.

### Phase 0 — validate the product and provider

- Confirm the decisions in section 4.
- Define representative evaluation phrases: short travel phrases, addresses,
  politeness levels, ambiguous terms, kana/kanji, and multi-sentence input.
- Compare candidate providers on human-reviewed quality, p50/p95 latency,
  pricing, quotas, privacy terms, SDK lock-in, and failure behavior.
- Produce wireframes for empty, editing, loading, result, and error states.
- Record supported OS versions and an initial accessibility checklist.

**Exit criteria:** signed-off MVP scope, provider decision record, data-flow
diagram, wireframes, and measurable launch criteria.

### Phase 1 — establish an executable foundation

- Replace all starter copy, routes, and unused example components deliberately.
- Create the feature/domain/service structure above.
- Add formatting, unit/component tests, and CI for type-check, lint, test, and
  static-web build.
- Add validated environment configuration and separate development/production
  endpoints.
- Build the translation screen against a deterministic in-memory fake.

**Exit criteria:** a contributor can install, check, test, and build from the
README; fake translations exercise every defined UI state with no network.

### Phase 2 — deliver the vertical translation slice

- Implement the BFF endpoint and one server-side provider adapter.
- Add input limits, cancellation of stale requests, timeout behavior, retry for
  retryable failures, request IDs, and accessible status announcements.
- Implement translate, swap, copy, and share.
- Add contract tests for client/BFF error mapping and provider adapter fixtures.
- Add privacy-safe latency, success, cancellation, and error-code telemetry.

**Exit criteria:** typed and pasted translations work end to end on iOS and
Android; secrets are absent from built bundles; duplicate taps and out-of-order
responses cannot overwrite the newest result; launch latency/error targets are
met on representative networks.

### Phase 3 — make the core loop useful repeatedly

- Add versioned, bounded device history with clear-one and clear-all actions.
- Add favorites only if testing shows history alone is insufficient.
- Add a privacy explanation and controls at the point of storage.
- Test migrations, corrupt storage, low-storage behavior, and app restart.

**Exit criteria:** history behavior is deterministic across restart and upgrade,
fully deletable, and covered by storage adapter tests.

### Phase 4 — harden and release

- Run accessibility checks for screen readers, dynamic type, touch targets,
  contrast, focus order, and reduced motion.
- Verify slow/offline networks, provider outage, quotas, malformed responses,
  long text, Japanese input methods, and background/foreground transitions.
- Add dependency and secret scanning, production rate limits, alert thresholds,
  support/privacy links, store metadata, and rollback instructions.
- Complete device smoke tests and a release-candidate checklist.

**Exit criteria:** no release-blocking defects; operational owner, dashboards,
alerts, budget guardrails, rollback path, and privacy disclosures exist.

### Phase 5 — evaluate one expansion at a time

Use product evidence to select one experiment:

- **Camera/OCR:** capture/crop, OCR confidence, editable recognized text, and
  strict image-retention behavior before translation.
- **Speech:** permission education, recording states, noisy-environment tests,
  editable transcript, and audio-retention policy.
- **Playback:** Japanese voice selection, speed control, audio interruption, and
  accessibility behavior.
- **Sync:** authentication, encryption, deletion/export, conflict handling, and
  account recovery.

Each capability should reuse `TranslationClient`; none should call a provider
directly.

## 7. Quality and launch measures

Set numeric targets during Phase 0 after provider measurements. Track:

- successful translations / valid attempts;
- p50 and p95 end-to-end translation latency by network class;
- timeout, quota, validation, and provider-error rates;
- crash-free sessions and screen-reader completion of the core flow;
- copy/share and repeat-use rates, without recording translated content;
- provider cost per successful translation and daily spend anomalies.

Do not use a single aggregate “engagement” number as a release gate. Reliability,
privacy, translation quality, and cost need separate owners and thresholds.

## 8. Testing strategy

- **Unit:** validation, language swapping, reducer/state-machine transitions,
  error mapping, history limits, and migrations.
- **Component:** input/result/error interactions using fake service and storage
  adapters.
- **Contract:** client-to-BFF schemas and BFF-to-provider fixtures.
- **End to end:** one happy path plus offline, timeout, stale-response, and
  history-deletion paths on mobile.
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
| Network dependence | Honest offline state, cancellation/timeouts, local history; do not imply offline translation |
| Scope expansion through camera/speech | Ship and measure the text vertical slice first; require a separate decision record |
| Provider lock-in | Small provider-neutral domain contract and server adapter fixtures |
| Cross-platform regressions | Mobile acceptance matrix, CI checks, and device smoke tests before release |

## 10. Suggested first implementation slice

After the decisions in section 4 are approved, the first implementation PR
should contain only:

1. removal of the Expo demo routes/content;
2. the target client folders and provider-neutral domain contract;
3. a single translation screen backed by a controllable fake client;
4. unit/component test infrastructure and CI checks;
5. an updated product-specific README.

It should not add a paid provider, secrets, persistence, camera, speech, or
accounts. That creates a reviewable UX and architecture baseline before external
service choices become expensive to reverse.
