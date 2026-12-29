# Antikythera

A 3D interactive model of the Antikythera Mechanism, the ancient Greek machine that worked out the sky with bronze gears. It runs as a desktop app on Windows and Mac. Turn the crank and every hand moves because of the tooth counts of the wheels behind it.

![The front dial](docs/images/front.jpg)

**New here? Read the [user's manual](docs/USER_MANUAL.md).**

## What it does

- Turn the crank, or run time forwards and backwards from 599 BC to AD 2199
- Read the Sun, Moon and five planets on the front, and the calendar, games and eclipse dials on the back
- Pull the machine apart, follow one gear train at a time, and click any wheel to see its tooth count
- Switch the words on the machine between Greek and English
- Compare the ancient prediction with the real sky
- Take an 8-step tour and try 10 challenges

| Pulled apart | Eclipse dial |
|---|---|
| ![The machine pulled apart](docs/images/apart.jpg) | ![The eclipse dial](docs/images/eclipse.jpg) |

## Download

Get version 1.2.0 from the [Releases page](https://github.com/letourne/Antikythera/releases/tag/v1.2.0).

| Your computer | File |
|---|---|
| Windows (64-bit) | `Antikythera-Mechanism.exe` |
| Mac with an Apple M chip | `Antikythera-Mechanism.dmg` (or `Antikythera-Mac-Apple-chip.zip`) |
| Mac with an Intel chip | `Antikythera-Mac-Intel.zip` |

The apps are not signed by a registered developer, so Windows and macOS show a warning the first time. The manual explains [how to open them](docs/USER_MANUAL.md#install-and-open). The Mac versions were built on Linux and have not been tested on a Mac.

## How faithful is it?

The surviving gears and the back dials follow published research. The planet gearing is lost, so the model follows the 2021 University College London proposal (Freeth and others). The app's **About** page says what survives, what is a proposal, where scholars disagree and what is simplified.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm ci
npm test         # checks the gearing, calendars and dial tables
npm run build    # regenerates app/bundle.js
npm run dist     # makes dist/Antikythera-Mechanism.exe
```

`npm run dist` is meant to run on Windows. On Linux, electron-builder may also need Wine.

For a Mac with an Apple chip:

```sh
npm run build
npx electron-builder --mac dir --arm64 --config electron-builder.mac.json -c.electronVersion=45.8.2
```

This makes an unsigned app in `dist-mac/mac-arm64`. Macs with Apple chips only run signed apps, so sign it next. The released apps were ad-hoc signed on Linux with `rcodesign`. The Intel release uses Electron 37.

To make the disk image on Linux, install `xorrisofs` and the Python package `ds_store`, then run:

```sh
python3 mac/make_dmg.py "dist-mac/mac-arm64/Antikythera Mechanism.app" Antikythera-Mechanism.dmg "Antikythera Mechanism"
```

## What is in this repository

| Path | Contents |
|---|---|
| `src/engine.js` | Tooth counts, axle positions, motion of every wheel, dial tables |
| `src/model.js`, `src/textures.js` | The 3D model and the lettering on it |
| `src/sky.js` | Real positions and eclipses, for comparison |
| `src/main.js` | Controls, tour, challenges and sound |
| `app/` | What gets packaged with Electron. `bundle.js` is generated from `src/` |
| `build/` | App icons |
| `mac/make_dmg.py` | Makes the Mac disk image |
| `test/engine.test.mjs` | The tests that `npm test` runs |
| `test/calibrate.mjs` | Refits the starting positions to the real sky, and rewrites them in `src/engine.js` |
| `test/ui.mjs`, `test/shots.mjs` | Drive the app in Chrome. The paths at the top of each need changing for your computer |
| `docs/` | User's manual, screenshots and previews of earlier versions |

The Windows app was built just before two small Mac additions to this source: a Mac menu bar, and the Mac full-screen shortcut on the About page. Everything else in it is the same.

Built with [three.js](https://threejs.org), [Astronomy Engine](https://github.com/cosinekitty/astronomy) and [Electron](https://www.electronjs.org).
