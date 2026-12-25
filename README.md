# Antigravity Usage Rings

Shows your Gemini limits next to the model name in Google Antigravity, so you don't have to open the model menu and then View Usage every time.

![The rings and the hover card](demo.gif)

## Install

Windows only. Open PowerShell and paste this:

```powershell
irm https://raw.githubusercontent.com/tikkamasalla/antigravity-usage-rings/main/install.ps1 | iex
```

That's it. You don't need Node, Python or admin rights. If Antigravity is open, the rings appear without a restart.

No PowerShell? [Download the zip](https://github.com/tikkamasalla/antigravity-usage-rings/archive/refs/heads/main.zip), extract it, and double-click `Install.cmd`.

## What you get

- One ring for the 5-hour limit and one for the weekly limit. Both show how much is left.
- Amber at 20% left, red at 5%.
- Hover for the reset times. Click to refresh.
- Updates every minute while the window is visible.
- Gemini only. The Claude and GPT limits are left out.

## Uninstall

```powershell
irm https://raw.githubusercontent.com/tikkamasalla/antigravity-usage-rings/main/uninstall.ps1 | iex
```

Or double-click `Uninstall.cmd` from the zip. If Antigravity is open, it may ask you to quit it first, including the tray icon.

## How it works

- The installer copies four small files to `%LOCALAPPDATA%\antigravity-usage-rings` and adds one line to Antigravity's `app.asar` that loads them.
- If Antigravity is open, its file is locked. The installer then loads the rings into the running app through Node's debug port (9229, this computer only), closes the port again, and the file is changed after you quit.
- Antigravity updates replace that file. A hidden script runs for up to 3 minutes after you quit and puts the line back if it is gone.
- The numbers come from the same local call the View Usage menu uses. The rings send nothing anywhere else.

## Good to know

- Unofficial. Not made or supported by Google. It changes the app's files, so use it at your own risk.
- Tested with Antigravity 2.43.1 on Windows 10. A future version can break it. If Google turns on file checks in the app, the installer stops without changing anything.
- Rings gone after an update? Run the install line again.
- Installed somewhere else? Run `$env:ANTIGRAVITY_DIR = 'D:\path\to\antigravity'` first, then the install line in the same window.
- Colours are near the top of `page.js` in the install folder. Reopen the window to see changes. Running the installer again resets them.

## License

MIT
