---
title: "Offline use & installing"
sidebar_position: 7
---

AstraRocket works with **no internet connection** once you've opened it, and can be **installed** so it sits alongside your other apps. There is nothing to set up, since the first visit does it. Here is what to expect.

## Why it can work offline

The physics isn't running on a server. OpenRocket's engine, and AstraRocket's own engine if you choose it, are compiled to WebAssembly and run inside your browser, so once the app and its data are on your device it needs no server. That means you can design, edit, and run full flight simulations at a launch site with no signal.

## What gets saved for offline use

On your first visit the browser quietly stores, in the background:

- the app itself,
- the **physics engine** (~2.7 MB),
- these **help pages** (~4.2 MB), so **Help** opens with no connection,
- the **motor catalog** (~1,150 motors with thrust curves) and the **component catalog** (~5,200 parts),
- the **[example rockets](./getting-started.md#example-rockets)** (~330 kB for all sixteen), so each one opens offline even if you never opened it while online.

About 16 MB in total. You don't need to do anything to trigger it: just let the first load finish.

The motor catalog carries each motor's **thrust curve** with it, so simulating offline works for motors you've never opened before: 1,063 of the 1,156 motors. The remaining 93 have no published curve to bundle. The picker lists them with their specs, but they can't be flown unless you import an `.eng` or `.rse` file for them.

**The Astra engine is kept once you use it.** The [Astra engine](./settings.md#engine) (beta, ~390 kB) is not downloaded up front. It is fetched the first time you switch to it and kept from then on, so switch to it once while online if you plan to fly it offline.

**Map imagery is the exception.** It is fetched as you look at it rather than downloaded up front, and the tiles you have viewed are kept, so a field you checked at home still shows at the launch with no signal. Ground you have never viewed cannot be drawn offline: the launch-site map falls back to a coordinate grid, and the ground track and 3D path to their plain plots, which carry the measurements anyway. The 3D path's [terrain](./views-and-analysis.md#terrain) is kept only for the session, so it needs a connection.

**Weather needs a connection.** [Weather from Open-Meteo](./running-a-simulation.md#weather) is fetched when you ask for it and is not stored offline. What you applied stays in the simulation.

**Your designs are local.** Your library of saved rockets, custom motors and materials, and your settings live in your browser's storage on your device and never depend on a connection.

## Installing it

Your browser will offer to install the app. Where to find it:

|                             |                                                                      |
| --------------------------- | -------------------------------------------------------------------- |
| **Android (Chrome)**        | Menu **⋮** → _Add to Home screen_ / _Install app_                    |
| **iPhone / iPad (Safari)**  | Share **↑** → _Add to Home Screen_                                   |
| **Desktop (Chrome / Edge)** | The install icon in the address bar, or Menu → _Install AstraRocket_ |
| **Desktop (Safari)**        | File → _Add to Dock_                                                 |

Installing gives it its own icon and its own window, without browser tabs and address bar. It's the same app either way: installing doesn't unlock anything, and offline works whether or not you install.

> **Firefox** doesn't offer installation on the desktop. Offline still works there; you just open it as a normal tab or bookmark.

## Updates

When a new version ships, a banner appears under the header offering to **reload**. It never reloads while you are looking at the tab, because that could interrupt a design you're in the middle of, and it is not a dialog for the same reason, so you can finish what you were typing. Once the tab has been in the background for about half a minute, with no flight, wind sweep, dialog or file save in progress, the update is applied there without asking.

With the app open in more than one tab, an update you apply in one reloads the others only where a reload loses nothing: a tab with undo history, an edit not yet stored, a save that is failing, or a flight, sweep, dialog or file save in progress (from the save dialog opening to the last byte written) is not reloaded. It says the app was updated in another tab and keeps its own **Reload** button. Once it sits in the background with nothing left to lose, it reloads by itself.

**Later** hides it and shows it again in a couple of hours. The **✕** only hides the banner: the update is still applied the next time the tab sits in the background for that half minute, or when you reload.

**Check for updates** in the app menu (top-right ☰) asks right away and gives one of three answers: that you are on the latest version; that a new one is ready, in which case the banner comes back even if you chose **Later**; or "Could not check for updates. You may be offline."

The app looks for a new version about every ten minutes, and again whenever you come back to the tab or your connection returns, so a tab left open all day still finds new versions. A plain reload also picks up a new version directly, so you never need a hard reload; the site is served through a CDN that holds files for up to ten minutes, which is the longest a fresh deploy takes to reach you.

Motor and component catalogs refresh separately from the app itself, in the background, so new motors reach you without an app update.

When a refreshed catalog arrives, a banner at the top says so and gives how many entries are new and how many were removed; the **✕** hides it. **About** gives the size of each catalog and the date it last changed, the **Motor Dashboard** gives the motor catalog's in its title bar, and the motor picker shows that date under its list.

While you are offline, the buttons that need a connection are grayed out and say so when you point at them: fetching weather, a place search by name, the landing estimate, flying the forecast hours, predicting the landing zone and checking for updates. Everything else works as usual.

## Clearing it

Clearing your browser's site data for AstraRocket removes the offline copy and **also removes your saved designs, custom motors, and materials**, since those live in the same browser storage. Export anything you want to keep as `.ork` first. Saved into a synced folder (iCloud Drive, OneDrive, Google Drive, Dropbox), it doubles as a backup you can reopen anywhere (see **[Syncing your work](./syncing-your-work.md)**).

If you installed the app, uninstall it the way you'd remove any other app on your device.
