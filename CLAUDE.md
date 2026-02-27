# Japan Translate — CLAUDE.md

## Project Purpose
A personal learning project. A Japan travel companion app that translates Japanese text from photos (signs, menus, tickets) into English, shows the romanized pronunciation (romaji), and reads the translation aloud via text-to-speech.

## Tech Stack
| Layer | Choice |
|---|---|
| Framework | React Native + Expo (managed workflow, SDK 55) |
| Language | TypeScript |
| Navigation | Expo Router (file-based, lives in `src/app/`) |
| OCR + Translation | OpenAI GPT-4 Vision — one API call returns Japanese text, English translation, and romaji |
| TTS | ElevenLabs REST API |
| Audio playback | `expo-av` |
| Image capture | `expo-camera` + `expo-image-picker` |
| State management | `useState` / `useReducer` only — no Redux or Zustand |
| Environment config | `.env` via Expo's environment variable system |

## Folder Structure
```
src/
├── app/
│   ├── _layout.tsx         # Root layout
│   └── index.tsx           # Main screen
├── components/
│   ├── ImageSelector.tsx   # Camera / library picker
│   ├── ResultCard.tsx      # Single card: Japanese + English + romaji + Play button
│   └── AudioPlayer.tsx     # Play/stop button + audio state (used inside ResultCard)
├── services/               # All API calls — no React, plain TypeScript functions
│   ├── openai.ts           # GPT-4 Vision integration
│   └── elevenlabs.ts       # TTS integration
├── hooks/
│   └── useTranslation.ts   # Orchestrates image → API → results flow
├── types/
│   └── index.ts            # Shared TypeScript interfaces (TranslationResult, etc.)
├── constants/
│   └── theme.ts            # Existing theme constants
```

## Key Architectural Decisions
- **Managed workflow**: No native code (Swift/Kotlin). Expo handles all build config. Do not eject.
- **Services layer**: `src/services/` contains zero React. API functions take plain inputs and return plain TypeScript objects. Components never call APIs directly.
- **Single screen MVP**: The entire flow (capture → translate → play) lives on one screen (`index.tsx`). No tab navigation needed for MVP.
- **GPT-4 Vision for OCR + translation**: Handles Japanese-specific challenges (vertical text, mixed scripts, stylized fonts) better than classical OCR APIs. Prompt must request structured JSON output.
- **ElevenLabs audio pattern**: API returns a binary buffer → write to `FileSystem.cacheDirectory` via `expo-file-system` → play URI with `expo-av`.

## MVP Scope
**In scope:** Camera capture, photo library selection, GPT-4 Vision OCR + translation of **all text items in the image** (returned as a list), display original photo + scrollable translation cards (Japanese / English / romaji per item), per-card ElevenLabs TTS playback. Only one card plays audio at a time.

**Out of scope:** History, accounts, offline mode, word-by-word breakdown, real-time video translation, multiple languages, flashcards, sharing, per-item image cropping (V2).

## Results Screen Shape
Full photo at top → scrollable list of `ResultCard` components below. Each card: Japanese text, English translation, romaji, Play button. Tapping Play on one card stops any other playing card.

## Environment Variables
API keys live in `.env` (gitignored). Never commit API keys. See Expo's environment variable docs for how keys are inlined at build time and their public/private implications.

## Full Plan
See `docs/MVP-PLAN.md` for the complete phased build plan, learning concepts, and pre-build questions.
