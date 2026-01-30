# SignUP Companion Module

Bitfocus Companion module for controlling SignUP displays and signs.

## Features
- Play a sign on a display via action
- Live feedback when a sign is active (green background)
- Button presets grouped by display
- Refresh Presets action/button
- Dropdowns for display and sign selection (with custom ID entry)

## Requirements
- SignUP server reachable over HTTP
- Optional `RC_API_KEY` if enabled on the server

## Setup
1. Install the module in Companion (use the release `.tgz`).
2. Configure Host, Port, and optional RC API Key.
3. Use presets or actions to play signs.

## Presets
- Presets are grouped per display, with one button per sign.
- Active sign feedback turns **00FF00** with black text.
- A Maintenance preset includes **Refresh Presets**.

## Build
```bash
cd /Users/clane/companion-module-signup
yarn install
yarn package
```

## Release
Tag: `v0.8.0`

## License
MIT
