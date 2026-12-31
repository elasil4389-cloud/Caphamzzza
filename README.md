# CAPHMZA Creative Studio

The application source lives in [`CAPHMZA-android-project/`](CAPHMZA-android-project/). It is a local-first React/Vite editor packaged for Android with Capacitor.

## Run locally

```bash
cd CAPHMZA-android-project
npm ci
npm run dev
```

See the [app README](CAPHMZA-android-project/README.md) for Android builds, browser export support, local project storage, and the current feature scope. The app is an initial working editing foundation; advanced AI, cloud sync, and full multi-clip rendering are not implemented.

## Download an Android APK

The **Build CAPHMZA APK** workflow runs on pushes to `main` and when run manually. Each successful run uploads a `CAPHMZA-debug-apk` artifact, available from the run's **Artifacts** section for 30 days. Push a `v*` tag (for example, `v1.0.0`) to also publish that APK as a GitHub Release asset. These are debug APKs; a production Play Store build requires a release signing key.
