# Rooted

A calm planner for your year. Everything you finish helps your tree grow, under glass, with a new landscape every week of the year.

- **Today**: whether you are improving and why, plus a small piece of every page: to-dos in plain words ("Call Dad tomorrow 6:30 pm"), daily habits, suggestions, water with a daily goal you can set yourself, bedtime and wake-up time. To-dos with a time remind you 10 minutes before
- **Food**: calories, recipes that fit your diet, the season and what you have left, online food and recipe search
- **Body**: weight, BMI, sleep and its stages, heart rate, blood sugar and steps, typed in or read from Health Connect on Android. A week of steps sets how active the calorie goal takes you to be
- **Journal**: record your voice, film up to 5 minutes, or write, with a question to start you off
- **Music**: while Spotify or another player is playing, it shows on the first page with play, skip and progress. Windows and Android share this with other apps, so there is no login. A Mac does not, so there Rooted asks Spotify and Apple Music themselves, and the Mac asks you to allow it once. Android asks for notification access once, in Settings, Music, and Rooted reads no notifications. If that switch is greyed out, open App info for Rooted, tap the three dots and choose Allow restricted settings
- **Focus**: a timer for the to-dos you pick, with rain sounds
- **Progress**: scores, trends and what moves them (point at anything to see why), levels, rewards such as a cheat meal after three workouts, and every day of the year
- **Levels**: promise yourself treats for the levels ahead, and earn special powers (cover a missed day of your streak, count a day twice, swap one reward for another), more life in the valley up to level 30, and new ticks, photo sets, trees and press sounds, which you pick in Settings
- **Theme**: clear liquid glass that bends the scenery behind it, frosted scenery, blended or a solid colour, any tint you like in the glass and the charts, and nine minimal themes without glass
- **Assistant**, in the bubble: Ollama on your laptop, or Claude, OpenAI, Gemini and OpenRouter with your own key. It can plan, log, write in your journal, change habits and settings, open pages and start a focus timer. It can only ask you to delete. Any MCP app on the laptop can do the same

The same app runs on Windows, Mac and Android, and your computer and phone sync directly over your Wi-Fi.

## Install

- **Windows**: run `Rooted_1.0.0_x64-setup.exe`. It is not signed with a paid certificate, so Windows may show "Windows protected your PC". Choose More info, then Run anyway.
- **Mac, macOS 14 or newer, Apple or Intel chip**: open `Rooted_Mac setup.dmg` and drag Rooted onto Applications. It is not signed with a paid Apple account, so the first time macOS refuses to open it. Go to System Settings, Privacy & Security, scroll down and choose Open Anyway.
- **Android 9 or newer**: copy `Rooted.apk` to the phone, open it, and allow installs from that app when asked.

To pair: on the laptop open Settings, then Phone and laptop, and turn on sync. Windows may ask to allow Rooted on your network. On the phone open Settings and scan the code.

## Where your data lives

| Device | Folder |
| --- | --- |
| Windows | `C:\Users\<you>\Rooted`, which stays when you uninstall |
| Mac | `/Users/<you>/Rooted`, which stays when you delete the app |
| Android | Private app storage, removed with the app. Pair a laptop, or use Settings, Copy to Documents |

`rooted.json` holds everything, `backups/` a copy from each of the last 30 days used, and `journal/` your recordings and videos. Pairing and API keys are kept apart, as plain text in the app's private settings folder. The files themselves are not encrypted, so anyone signed in to your account on the computer can read them.

## Build it yourself

You need Node 22+, Rust, and for Windows the Visual Studio C++ Build Tools. For Android also JDK 17, the Android SDK 36 and an NDK, with `ANDROID_HOME` and `NDK_HOME` set.

```
npm install
npm run dev            # the interface in a browser, with sample data
npm run tauri dev      # the real desktop app
npm test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build    # Windows installer
npm run tauri android build -- --apk --target aarch64
```

Apple only lets a Mac build Mac apps. On one, `npm run tauri build` makes the installer. Without one, `gh workflow run mac.yml` builds and checks it on a GitHub Mac.

Keep the folder path short on Windows, or native builds can fail on long paths.

A release APK needs your own signing key. Put it in `signing/` and create `src-tauri/gen/android/keystore.properties`:

```
storeFile=../../../signing/rooted.jks
password=your password
```

Both are ignored by git. Back them up: Android only accepts updates signed with the same key.

## Good to know

Calories, BMI, water and sleep advice are estimates for healthy adults, not medical advice. Rooted shows readings, it does not diagnose.

Food search uses [Open Food Facts](https://world.openfoodfacts.org) (Open Database License). Recipe search uses [TheMealDB](https://www.themealdb.com) with its free test key, which is for development and personal use. Get your own key before publishing the app in a store.

The 65 landscape photos in `public/scenes` come from [Unsplash](https://unsplash.com/license). Each photographer is named in `src/lib/scenes.ts`, and in Settings during the week their photo shows.

The sounds in `public/sounds` are real recordings, released to the public domain (CC0) on [Freesound](https://freesound.org): sansula by cabled_mess (380731, 380732, 380735 to 380738), woodblock by hollandm (692828), glass by LuttoAudio (170237), water drop by deleted_user_2104797 (166325), singing bowl by s-light (415135), and rain by kyles (451153). They were only trimmed, softened and levelled.
