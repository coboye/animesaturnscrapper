# AnimeSaturn Scraper Project Overview

## Purpose

This repository integrates a Node.js AnimeSaturn scraper with a Chrome extension and a Windows native messaging host. The extension sends the active tab URL to the scraper and displays progress, final links, and DLC/download options.

## Main components

- `main.js`
  - Node.js scraper for AnimeSaturn pages.
  - Accepts a URL argument and resolves episode/video links.
  - Supports `--native` mode for native messaging integration.
  - Emits native markers: `__LOG__`, `__PROGRESS__`, `__RESULT__`.
  - In non-native mode, it writes the resolved links to the clipboard.

- `chrome-extension/manifest.json`
  - Chrome Extension Manifest V3.
  - Permissions: `activeTab`, `nativeMessaging`.
  - Popup UI entrypoint: `popup.html`.

- `chrome-extension/popup.html`
  - User interface for launching the grabber from Chrome.
  - Shows progress bar, log output, final links, DLC download, and copy-to-clipboard.

- `chrome-extension/popup.js`
  - Loads the active tab URL.
  - Connects to the native messaging host.
  - Sends `{ url }` to the native host and listens for progress/result/log updates.
  - Builds final link list and enables download/copy actions.

- `native_host.js`
  - Windows native messaging host implementation.
  - Reads JSON messages from Chrome and launches `npm start -- <url> --native`.
  - Parses stdout lines for native markers and forwards structured messages back to the extension.

- `native_host.cmd`
  - Wrapper that launches `native_host.js` with Node.js on Windows.

- `native-messaging-host.json`
  - Native messaging manifest with the native host path and allowed origin for the Chrome extension.

- `register-native-host.reg`
  - Windows registry import file to register the native messaging host.

## Current workflow

1. User opens Chrome on an AnimeSaturn URL.
2. User clicks the extension popup and presses `Run grabber`.
3. The extension sends the current tab URL to the native host.
4. The native host starts `npm start -- <url> --native`.
5. `main.js` navigates the page, resolves episode links, and reports progress.
6. The extension receives link results and presents them for download or copy.

## Notes and limitations

- The extension no longer exposes a `Server` field.
- In native mode, `main.js` does not write to the clipboard locally.
- The generated DLC file is a plain URL list. If JDownloader does not import it automatically, import it as a URL file or rename it to `.txt`.

## Debugging

- Ensure Node.js is installed and available in `PATH`.
- Ensure the native host manifest contains the correct extension ID in `allowed_origins`.
- Confirm `register-native-host.reg` points to the correct `native-messaging-host.json` path.
- If Chrome extension errors appear, inspect `chrome://extensions/` and the extension console.

## Run commands

- Install dependencies:

```powershell
npm install
```

- Run the scraper directly:

```powershell
npm start -- "<URL>"
```

- Run in native mode manually:

```powershell
npm start -- "<URL>" --native
```
