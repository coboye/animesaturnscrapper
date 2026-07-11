# Copilot Workspace Instructions

This repository integrates a Node.js AnimeSaturn scraper with a Chrome extension and a Windows native messaging host.

When making changes, preserve the existing workflow and only modify code relevant to the user's request.

Key project boundaries:
- `main.js` is the scraper entrypoint and supports both direct CLI execution and `--native` mode.
- `chrome-extension/` includes the extension UI and native messaging client.
- `native_host.js` receives messages from the extension and launches the scraper in native mode.
- `native_host.cmd` is the Windows wrapper used by the native messaging host manifest.
- `native-messaging-host.json` and `register-native-host.reg` configure Chrome native messaging registration.

Recommended behavior for the Copilot agent:
- Keep changes minimal and localized unless the user asks for refactoring.
- Respect Windows path semantics and Chrome extension manifest V3 restrictions.
- Do not introduce new third-party packages unless explicitly requested.
- Document changes clearly when updating README, architecture docs, or comments.

Use `PROJECT_OVERVIEW.md` as the reference summary for architecture and maintenance.
