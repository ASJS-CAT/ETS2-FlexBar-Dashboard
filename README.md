English | [简体中文](README.zh-CN.md)

# ETS2 FlexBar Dashboard

A dashboard and touch control panel for **Euro Truck Simulator 2 on FlexBar**. Keep speed, gear, route and vehicle information in view, and use the bar to operate lights, cruise control and other game functions.

Freight jobs show cargo, trailer and delivery information. Passenger jobs add a scrolling stop list, passenger satisfaction and separate front–back and left–right G readouts.

![Passenger route and satisfaction on FlexBar](docs/assets/passenger-dashboard.png)

[Download](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest) · [Quick Start](docs/QUICKSTART.md) · [Button bindings](docs/CONTROLS.md) · [Report an issue](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues)

## What it displays

- **Driving:** speed, gear, RPM bar, speed limit, cruise set speed and throttle/brake indicators.
- **Fuel:** diesel and AdBlue percentages and litres, trip average consumption and estimated range. Low levels change from white to yellow, then red at the configured threshold.
- **Navigation:** destination, remaining distance, driving time and arrival time.
- **Freight:** job details, pickup and delivery companies, cargo mass, trailer status and wear.
- **Passenger service:** route stops, navigation remaining distance, total route distance, satisfaction and directional G.
- **Vehicle systems:** oil pressure, oil and coolant temperatures, battery voltage, air pressure and brake temperature.
- **Alerts:** overspeed and vehicle warnings, with temporary braking, refuelling and payment views.

The interface is available in English and simplified Chinese. RALLY, MINT and AMBER themes share the same controls and information layout.

## Passenger jobs

When a passenger job is active, the default information carousel gains a **stop-list view**. Stop names scroll together across one wide field, alongside the current navigation remaining distance and the planned distance for the whole route. The destination field uses the current passenger stop.

The right-hand button area becomes a four-column passenger panel:

| Readout | Meaning |
| --- | --- |
| Satisfaction | Current average passenger satisfaction, as a percentage |
| Trend | Three green chevrons light upwards as satisfaction rises; red chevrons light downwards as it falls |
| Longitudinal G | Front–back acceleration: positive forwards, negative backwards |
| Lateral G | Sideways acceleration: positive right, negative left |

**Tap the passenger panel to bring back the buttons.** After one carousel interval without another touch, the passenger panel returns. Freight jobs keep the regular controls and carousels.

The trend follows recent changes in average satisfaction. The G columns show acceleration in G; the game's circular comfort indicator uses a different scale. Route distance follows the current navigation target; separate road distances for every stop are not displayed.

## Install or upgrade

You need Windows 10/11 x64, a FlexBar and ETS2 for Windows. **FlexDesigner 2.2.5 is recommended.** Passenger features use the telemetry available in **ETS2 1.62**.

1. Download the `.flexplugin` and `ets2-flexbar.dll` from the [same release](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest).
2. Import the `.flexplugin` in FlexDesigner. Add the Dashboard item to a FlexBar page at full width, then apply the page.
3. Close ETS2. In Steam, open **ETS2 → Manage → Browse local files**. Copy `ets2-flexbar.dll` into `bin/win_x64/plugins/`, replacing the previous bridge DLL if installed.
4. Start ETS2, accept its SDK plugin prompt if shown, and load a driving save.
5. Tap the ETS2 launcher on FlexBar to open the dashboard.

**Upgrading to the passenger version requires both files.** An older bridge DLL does not send the new passenger fields. Existing settings and game input bindings can be kept.

No Node.js or compiler is needed to install a release. Data and controls travel locally over UDP ports `29762` and `29763`.

See the [step-by-step guide](docs/QUICKSTART.md) for input binding and initial setup.

## Touch controls

| Gesture | Action |
| --- | --- |
| Tap the left theme/page label | Cycle through Auto, Controls, Information and Motion |
| Hold the left label for about 900 ms | Reset the current trip and peak G |
| Tap the central information area | Advance the current carousel |
| Hold the central job or trailer information carousel | Return to the default vehicle-information carousel |
| Tap the passenger panel | Show the regular buttons temporarily |

Quick Controls can stay in a **fixed** layout, change with the driving context in **dynamic** mode, or combine pinned and contextual buttons in **hybrid** mode. Configure preferred and hidden buttons in plugin settings.

To bind game actions, enable **Binding Mode** in settings, select the **Flexbar Rally** device in ETS2 Controls, then select each game action and tap the matching FlexBar button. **NEXT SET** opens the other input groups. Turn Binding Mode off when finished. The [binding table](docs/CONTROLS.md) lists all actions and gestures.

## Dot Matrix LED

![Dot Matrix LED dashboard](docs/assets/airport-led-flexbar.png)

The optional **Dot Matrix LED** style draws each character on a fixed 5×7 grid with visible dim background dots. It works with all three themes and keeps crisp edges without glow.

In plugin settings, choose one of three scopes:

1. **Speed and gear only**
2. **Speed and gear + central information**
3. **Speed and gear + information + buttons**

Long names and readings scroll from right to left. Choose a continuous loop or a scroll-and-restart mode, and adjust speed from **50% to 200%**. The passenger stop list uses a continuous loop.

Fuel information has three layouts: **double row / large**, **single row / fit**, and **single row / scroll**. Speed keeps a three-digit background without leading zeroes; gear uses two cells. Chinese characters and very small labels use the regular font. Other font styles retain their own sizes and positions.

## Settings

Open the plugin settings in FlexDesigner to change language, theme, fonts, units, refresh rate, carousel timing and controls. Settings and dashboard languages can be chosen separately. Warning thresholds, RPM scale, fuel layout and display durations are also adjustable.

![Dashboard on a FlexBar](docs/assets/hardware-demo.png)

## Troubleshooting

| Problem | Check |
| --- | --- |
| Only the launcher is visible | Tap it once to enter the dashboard |
| Waiting for ETS2 | Check the DLL location, the game's SDK prompt and `game.log.txt` |
| Passenger fields are missing | Update both the plugin and bridge DLL, then restart ETS2 with a passenger job |
| Readings work but buttons do not | Check the Flexbar Rally bindings in ETS2 and turn off Binding Mode |
| Connection alternates or settings do not update | Close duplicate plugin instances and reopen the dashboard |
| Trip average says CALCULATING | Drive at least 0.3 km so the average can be calculated |

Plugin logs are in `%APPDATA%/FlexDesigner/data/plugins/com.local.ets2rally/logs/`. For a [bug report](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues), include the game, plugin and FlexDesigner versions, what you expected and what appeared on the bar.

## Development

The dashboard uses Canvas and FlexDesigner DirectDraw. The game bridge uses the SCS Telemetry and Input SDKs.

Building requires Node.js ≥22.20, Windows x64 and Visual Studio Build Tools with Desktop development with C++.

```powershell
npm ci
npm run build
npm run native:test
npm test
npm run docs
npm run audit:release
npm run plugin:validate
npm run plugin:pack
```

The package is named `com.local.ets2rally.flexplugin`. Keep the `com.local.ets2rally.plugin` directory name when building. Release tags match the version in the manifest.

[Contributing](CONTRIBUTING.md) · [Release checklist](RELEASE_CHECKLIST.md)

## License and credits

Free for personal and non-commercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Created by **ASJS-CAT**, with **OpenAI Codex** assisting with development, debugging, tests and documentation. Thanks to SCS Software for the Telemetry/Input SDKs, ENIAC for the FlexDesigner SDK and FlexCLI, and the authors of Canvas and the other dependencies.
