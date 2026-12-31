# CAPHMZA Creative Studio

CAPHMZA is a branded, responsive React application packaged for Android with Capacitor. This first release provides a local-first editing workflow: create and reopen projects, import video, photo, and audio files, preview imported media, arrange clips in a basic timeline, trim and split video/image clips, add a title overlay, and export a rendered WebM clip where the browser supports it.

## Run the application

```bash
npm install
npm run dev
```

Create a production web build with `npm run build`.

## Build for Android

Requires Node.js 20 and Java 17. The GitHub Actions workflow in `.github/workflows/build-apk.yml` builds a debug APK and uploads it as the `CAPHMZA-debug-apk` artifact.

```bash
npm install
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Editing and storage

Projects and their imported media blobs are stored in the browser's IndexedDB on the current device. They are not synced to a cloud account. Video exports are rendered in real time to WebM with the browser's `MediaRecorder` and canvas capture APIs; format support varies by browser. Image exports are five seconds by default. The export renders the selected clip and its title overlay, not a complete multi-clip sequence.

The timeline and editing tools are intentionally an initial, working foundation—not a claim that the complete professional feature list is already implemented. AI tools are not connected to a model or API. Cloud sync, accounts, advanced effects, and full-sequence rendering are not included in this release.
