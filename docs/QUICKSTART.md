English | [简体中文](QUICKSTART.zh-CN.md)

# Install and set up

This guide covers the FlexDesigner plugin, the ETS2 game bridge and the button bindings. Have your FlexBar connected before starting. FlexDesigner 2.2.5 is recommended; passenger jobs require ETS2 1.62 passenger telemetry.

## 1. Download the two files

Open the [latest release](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest) and download:

- `com.local.ets2rally.flexplugin` — the FlexBar dashboard.
- `ets2-flexbar.dll` — the game bridge that supplies readings and button inputs.

Use the files from the same release. **If upgrading to the passenger version, replace both files.** The old bridge cannot send the new passenger fields. Your saved settings and game bindings can stay.

## 2. Install the dashboard in FlexDesigner

Import the `.flexplugin` using FlexDesigner's plugin installation control. Find **ETS2 FlexBar Dashboard** in the plugin library, drag its Dashboard item onto a page and give it the full bar width. Apply the page to your FlexBar.

The bar will show the ETS2 launcher. You will tap it to enter the dashboard after setup.

## 3. Install the game bridge

Completely exit ETS2. In Steam, right-click the game and choose **Manage → Browse local files**. Under that game folder, create `bin/win_x64/plugins` if needed, then place `ets2-flexbar.dll` there. Back up and replace the existing file when upgrading.

The finished path is:

```text
<ETS2 installation>/bin/win_x64/plugins/ets2-flexbar.dll
```

The DLL belongs in the game installation, not the Documents mod folder or the FlexDesigner folder.

Start ETS2 and accept the SDK plugin prompt if it appears. Load a driving save, then tap the ETS2 launcher on FlexBar. The waiting screen changes to live readings when the game connects.

## 4. Choose a display style

Open the plugin settings in FlexDesigner. Choose the interface language, dashboard language and RALLY, MINT or AMBER theme, then save.

For **Dot Matrix LED**, select its scope: speed/gear only, speed/gear plus information, or all three areas including button labels. Scroll speed and fuel layout are in the same settings page.

## 5. Bind the game buttons

1. Enable **Binding Mode** in plugin settings and save.
2. In **ETS2 → Options → Controls**, select or add the **Flexbar Rally** input device.
3. Open the game's key/button bindings, select a function, then tap the corresponding FlexBar button.
4. Use **NEXT SET** on the bar for the other input groups.
5. Disable Binding Mode and save when finished.

With the vehicle stationary, try the lights or hazard button and check that the game responds. See the [complete binding table](CONTROLS.md) for every button, including hold gestures.

## 6. Use the carousels and passenger panel

Tap the left theme/page label to change pages. Tap the middle information area to advance its carousel. Hold the central job or trailer information carousel to return to the default vehicle-information carousel.

During a passenger job, the default carousel adds the stop list, navigation remaining distance and route total. The right side displays satisfaction, its trend, longitudinal G and lateral G. Tap that panel to bring back the buttons; it returns after one carousel interval without input. Freight jobs use the regular view.

## If something is missing

- **Waiting for ETS2:** check the bridge path and the SDK prompt. Game startup details are in `Documents/Euro Truck Simulator 2/game.log.txt`.
- **No passenger fields:** confirm both release files were updated and restart ETS2 with a passenger job.
- **Readings work, buttons do not:** check the Flexbar Rally device and bindings in ETS2, then turn Binding Mode off.
- **Connection keeps changing:** close duplicate copies of the plugin. It uses local UDP ports `29762` and `29763`.

Plugin logs are in `%APPDATA%/FlexDesigner/data/plugins/com.local.ets2rally/logs/`. Include the game, plugin and FlexDesigner versions when [reporting a problem](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues).

[Back to project overview](../README.md)
