# LOPIN Desktop Studio

Private TikTok upload browser for LOPIN.

## What it does

- opens a small access window first
- accepts `username + activation code`
- opens the full desktop browser after login
- checks the license every 30 seconds while the app is open
- sends `desktop` session activity to the admin API
- returns to the login screen when the license expires or is revoked
- checks GitHub Releases for desktop updates after startup

## Start in development

```powershell
cd "c:\Users\mouha\Downloads\ن\LOPIN Desktop Studio"
npm.cmd install
npm.cmd run dev
```

## Build EXE

```powershell
cd "c:\Users\mouha\Downloads\ن\LOPIN Desktop Studio"
npm.cmd install
npm.cmd run build:win
```

The Windows installer will be created in:

```text
dist\
```

## Auto-update with GitHub Releases

This project now uses `electron-updater` with GitHub Releases.

Repository:

```text
https://github.com/mouhamedyassinesayadi8-eng/lopin-desktop-studio
```

Before publishing a release, set a GitHub token in your shell:

```powershell
$env:GH_TOKEN="your_github_token_here"
```

Then publish the installer and update metadata to GitHub Releases:

```powershell
cd "c:\Users\mouha\Downloads\ن\LOPIN Desktop Studio"
npm.cmd install
npm.cmd run release
```

Or use:

```text
release-lopin-desktop.bat
```

Important:

- the GitHub release must not stay in `Draft`
- every update must use a higher `version` in `package.json`
- users install the first `.exe` manually once, then future updates download automatically

## License API

The app uses:

```text
renderer/license-config.js
```

Update that file to your live license server domain when needed.
