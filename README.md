# FinTrack — Handwritten Money Ledger

FinTrack is a tactile, mobile-first money & expense ledger built with React, Vite, Tailwind CSS, Framer Motion, and Capacitor Android.

## Android APK (Orion Store)
- Latest APK: [`release/FinTrack-v1.0.apk`](./release/FinTrack-v1.0.apk)
- Package ID: `com.amaterasu.fintrack`
- Min Android: Android 8.0 (API 26)

## Key Features
- **Ledger & Cycle Tracking**: Track income, expenses, cycle budgets, linked bank labels, and trash/restore.
- **Themes & Custom Studio**: Paper, Orange, Matcha, Midnight, and Custom Palette with paper textures and font scaling.
- **Smart Bank & UPI Alert Parsing**:
  - **Android Auto-Detect**: Optional Notification Access listener (`NotificationListenerService`) automatically parses incoming bank and UPI payment alerts without requesting `READ_SMS` permissions.
  - **Manual SMS Paste**: Paste bank/UPI alerts on web or mobile to parse and deduplicate entries.
- **Privacy & Security**: Optional 4-digit App Lock PIN, HTTPS API transport, and in-app self-service account & data deletion.

## Development
```bash
npm install
npm run dev
npm run lint
npm run build
```

## Android Build
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
