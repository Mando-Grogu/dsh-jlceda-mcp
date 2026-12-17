# Changelog

## 0.1.0 (2026-12-17)

- Initial public candidate of the unofficial DeepSeek Harness bundle for the Windows JLCEDA Pro desktop editor.
- Discovers the editor through `JLCEDA_PRO_PATH`, Windows uninstall registry entries, standard install directories, or `PATH`.
- Launches the editor's built-in MCP server over stdio as `jlceda`; ships no editor binary, runtime dependencies, telemetry, or network code of its own.
- Adds unit tests for executable discovery, bundle loading, metadata, and published file contents.
