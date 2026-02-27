# Japan Translate — MVP Plan

_Created: 2026-02-25_

---

## 1. MVP Definition

### What is the MVP?

The MVP answers one question: _"What does all the Japanese text in this photo say, how do I pronounce each item, and what does each one sound like in English?"_

### In Scope

- Capture a photo with the camera OR pick one from the photo library
- Send the image to GPT-4 Vision, which returns **all detectable Japanese text items** as a structured list — each item has: original Japanese text, English translation, and romaji pronunciation
- Display the original photo at the top of the results screen
- Display each translation item as a card in a scrollable list below the photo
- Each card has its own **Play button** — tapping it sends that item's English translation to ElevenLabs and plays the audio

### Results Screen Layout

```
┌─────────────────────────┐
│                         │
│    [Original photo]     │
│                         │
├─────────────────────────┤
│ ラーメン                 │
│ Ramen                   │
│ Ra-men          ▶ Play  │
├─────────────────────────┤
│ 餃子                    │
│ Gyoza                   │
│ Gyo-za          ▶ Play  │
├─────────────────────────┤
│ チャーシュー              │
│ Chashu pork             │
│ Chā-shū         ▶ Play  │
└─────────────────────────┘
```

### Explicitly Out of Scope (MVP)

- Translation history or saved results
- Word-by-word breakdown or dictionary lookups
- User accounts or authentication
- Offline / on-device processing
- Real-time video translation
- Multiple source languages
- Flashcard or study features
- Custom voice selection
- Sharing translations
- Onboarding flow or dark mode
- **Per-item image cropping** (showing a cropped region of the photo per card) — this requires bounding box data that GPT-4 Vision doesn't return reliably; deferred to V2

---

## 2. Tech Stack

| Layer              | Choice                                         | Reasoning                                                                                                                                              |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework          | React Native + Expo (managed workflow, SDK 55) | Managed workflow means Expo handles all native build config — zero native code (Swift/Kotlin). Right call for a first RN project.                      |
| Language           | TypeScript                                     | Existing familiarity; types on API responses prevent significant debugging time                                                                        |
| Navigation         | Expo Router                                    | File-based routing (like Next.js). Modern standard for new Expo projects.                                                                              |
| Camera / Image     | `expo-camera` + `expo-image-picker`            | First-party Expo modules, handle permissions cross-platform                                                                                            |
| OCR + Translation  | OpenAI GPT-4 Vision                            | One API call returns Japanese text + English translation + romaji. Handles vertical text, mixed scripts, stylized fonts far better than classical OCR. |
| TTS                | ElevenLabs REST API                            | Best-in-class voice quality. 10,000 chars/month free tier. Clean API.                                                                                  |
| Audio playback     | `expo-av`                                      | First-party Expo module for playing audio. React Native has no browser `Audio` API.                                                                    |
| State management   | `useState` + `useReducer`                      | No Redux or Zustand — overkill for MVP. React built-ins are sufficient.                                                                                |
| HTTP               | `fetch` (built-in)                             | No axios needed. OpenAI SDK handles its own requests; `fetch` covers ElevenLabs.                                                                       |
| Environment config | `.env` + Expo's env system                     | Keeps API keys out of source code.                                                                                                                     |

### Note on ElevenLabs Audio

ElevenLabs returns audio as a binary buffer (`audio/mpeg`). The pattern is:

1. Call ElevenLabs API → receive buffer
2. Write buffer to `FileSystem.cacheDirectory` using `expo-file-system`
3. Load and play the file URI using `expo-av`

This is non-obvious the first time but becomes a reusable ~10-line pattern.

---

## 3. Phased Build Plan

---

### Phase 0 — Project Setup

**Goal:** A running Expo app on your simulator with the right folder structure, TypeScript configured, and `.env` wired up.

**What you'll do:**

- Review what Expo created and what each config file does (`app.json`, `tsconfig.json`, `expo-env.d.ts`)
- Set up the `src/services/` and `src/types/` directories (not yet created)
- Add `.env` to `.gitignore` and confirm API keys won't be committed
- Confirm the app runs clean on iOS and Android simulators

**Core concepts to learn before starting:**

- What Expo's managed workflow is and what it abstracts away
- How Metro (React Native's bundler) differs from Webpack/Vite
- The purpose of `app.json` / `app.config.js`

**Suggested reading:**

- [Expo: Create your first app](https://docs.expo.dev/get-started/create-a-project/)
- [Expo: Managed vs bare workflow](https://docs.expo.dev/archive/managed-vs-bare/)

---

### Phase 1 — Camera & Image Selection

**Goal:** A screen where the user can take a photo OR pick from their library. The selected image is displayed on screen. Nothing is sent to an API yet.

**What you'll do:**

- Install and configure `expo-camera` and `expo-image-picker`
- Request camera and photo library permissions at runtime
- Handle permission denial gracefully (show a message, not a crash)
- Display the selected image in a preview component
- Understand the image result object (URI, width, height, base64)

**Core concepts to learn before starting:**

- How native permissions work on iOS vs Android (they behave differently)
- The difference between a file URI and base64 encoded image data
- Why Expo modules are added with `expo install` rather than `npm install`

**Suggested reading:**

- [expo-image-picker docs](https://docs.expo.dev/versions/latest/sdk/imagepicker/) — focus on `launchCameraAsync` and `launchImageLibraryAsync`
- [expo-camera docs](https://docs.expo.dev/versions/latest/sdk/camera/)
- [Permissions overview](https://docs.expo.dev/guides/permissions/)

---

### Phase 2 — GPT-4 Vision Integration

**Goal:** Send the selected image to GPT-4 Vision and display a scrollable list of translation cards — one per detected Japanese text item — below the original photo.

**What you'll do:**

- Set up the OpenAI SDK and wire up your API key via environment variables
- Encode the image as base64 to send in the API request
- Write a prompt that instructs GPT-4 to return a **JSON array** of items, each with `japanese`, `english`, and `romaji` fields
- Parse the response into a `TranslationItem[]` array
- Render the original photo + the list of `ResultCard` components
- Add a loading state while the API call is in flight
- Handle errors: no Japanese text detected, network failure, API error

**Core concepts to learn before starting:**

- How environment variables work in Expo (variables are inlined at build time — different from Node.js)
- What "prompt engineering for structured output" means — how to instruct an LLM to return parseable JSON reliably
- The `async`/`await` + `useState` pattern for managing API call lifecycle (idle → loading → success → error)

**Suggested reading:**

- [OpenAI Vision guide](https://platform.openai.com/docs/guides/vision)
- [Expo environment variables](https://docs.expo.dev/guides/environment-variables/)
- [OpenAI structured outputs](https://platform.openai.com/docs/guides/structured-outputs)

---

### Phase 3 — ElevenLabs TTS & Audio Playback

**Goal:** Each translation card has its own Play button. Tapping it reads that card's English translation aloud using ElevenLabs. Only one card plays at a time.

**What you'll do:**

- Call the ElevenLabs REST API with a single card's English translation text
- Receive the audio response as a binary buffer (`audio/mpeg`)
- Write the buffer to a temporary file using `expo-file-system`
- Load and play the file URI using `expo-av`
- Implement play/stop toggle on each card — tapping Play on a new card stops any currently playing audio
- Clean up temp files when appropriate

**Core concepts to learn before starting:**

- Why React Native has no `<audio>` element and why `expo-av` exists
- The difference between streaming audio and buffered audio
- How `expo-file-system` works: temporary directories, writing files, URIs

**Suggested reading:**

- [ElevenLabs REST API — text-to-speech endpoint](https://elevenlabs.io/docs/api-reference/text-to-speech)
- [expo-av docs](https://docs.expo.dev/versions/latest/sdk/av/) — focus on `Audio.Sound`
- [expo-file-system docs](https://docs.expo.dev/versions/latest/sdk/filesystem/)

---

### Phase 4 — UX Polish & Cross-Platform Testing

**Goal:** The app feels usable and handles failure gracefully on both iOS and Android.

**What you'll do:**

- Review all loading states — every async operation should have visible feedback
- Review all error states — every failure shows a human-readable message, not a blank screen
- Audit layout on both simulators (safe areas, keyboard behavior, image sizing)
- Fix any platform-specific visual differences
- Confirm `.env` is never committed and the app runs cleanly from a fresh clone

**Core concepts to learn before starting:**

- `SafeAreaView` and why it exists (notches, home indicators)
- `Platform.OS` for conditional logic
- `StyleSheet` API vs inline styles

**Suggested reading:**

- [React Native StyleSheet docs](https://reactnative.dev/docs/stylesheet)
- [SafeAreaView in Expo](https://docs.expo.dev/versions/latest/sdk/safe-area-context/)
- [Platform-specific code](https://reactnative.dev/docs/platform-specific-code)

---

## 4. Folder Structure

The project uses a `src/` root. Additions needed beyond the generated scaffold:

```
src/
├── app/
│   ├── _layout.tsx             # Root layout (already exists)
│   └── index.tsx               # Main screen (already exists — will be rebuilt)
├── components/
│   ├── ImageSelector.tsx       # Camera / library picker button group (to add)
│   ├── ResultCard.tsx          # Single translation card: Japanese + English + romaji + Play button (to add)
│   └── AudioPlayer.tsx         # Play/stop button + audio state, used inside ResultCard (to add)
├── services/                   # TO CREATE — all external API calls, no React
│   ├── openai.ts               # GPT-4 Vision: image URI in → TranslationItem[] out
│   └── elevenlabs.ts           # TTS: English text in → local audio file URI out
├── hooks/
│   └── useTranslation.ts       # Orchestrates the full flow: image → API → TranslationItem[] (to add)
├── types/                      # TO CREATE
│   └── index.ts                # TranslationItem, TranslationState, and other shared types
├── constants/
│   └── theme.ts                # Already exists
```

### Key Types (defined in `src/types/index.ts`)

```typescript
// A single detected and translated text item from the image
interface TranslationItem {
  japanese: string; // Original Japanese text
  english: string; // English translation
  romaji: string; // Romanized pronunciation
}

// The full state of the translation flow
interface TranslationState {
  status: "idle" | "loading" | "success" | "error";
  imageUri: string | null;
  items: TranslationItem[];
  error: string | null;
}
```

### Why this structure?

- `services/` contains zero React. Functions take plain inputs and return plain outputs. Swappable, testable, readable.
- `hooks/` owns async state logic — loading, error, result — keeping components focused on rendering.
- `components/` is pure UI. A component should not know which API it's talking to.

---

## 5. Core Learning Concepts by Phase

| Phase | Key Concepts                                                                                              |
| ----- | --------------------------------------------------------------------------------------------------------- |
| 0     | Expo managed workflow, Metro bundler, `app.json` config, simulator setup                                  |
| 1     | Native permissions model (iOS vs Android), file URIs vs base64, `expo install` vs `npm install`           |
| 2     | Env vars in Expo (build-time inlining), structured LLM output / prompt engineering, async state lifecycle |
| 3     | Why `expo-av` exists (no browser Audio API), binary buffers, `expo-file-system` cache dir                 |
| 4     | `SafeAreaView`, `Platform.OS`, `StyleSheet` API, cross-platform testing discipline                        |

---

## 6. Pre-Build Questions

Answer these before starting implementation. They verify you understand the plan, not just that you've read it.

**Q1.** What is the difference between Expo's managed workflow and bare workflow? Why is managed the right choice for this project, and what would you lose if you needed to "eject" to bare later?

**Q2.** React Native has no DOM. What does that mean practically? What replaces `<div>`, `<p>`, `<img>`, and `onClick` in React Native, and where do you go to look up what's available?

**Q3.** Why can't API keys be stored directly in component files or committed to git? What is the correct Expo pattern for environment variables, and what is the important caveat about those variables being "public" on the client?

**Q4.** GPT-4 Vision returns unstructured text by default. What technique would you use in your prompt to guarantee a consistent, parseable response with exactly three fields — original Japanese text, English translation, and romaji?

**Q5.** Why does `expo-av` exist? What gap does it fill that you'd never think about in a web app?

**Q6.** What does base64 encoding an image actually mean, and why is it necessary when sending an image to the OpenAI API rather than just passing a file path?

**Q7.** Looking at the folder structure, why do API calls live in `services/` rather than directly inside the components that need them? What problem does this solve?

**Q8.** What is `useTranslation.ts` doing in `hooks/` — what logic would live there versus in a component, and why does that separation exist?
