# Contributing to AstraRocket

Code, bug reports, feature ideas, translations and docs are all welcome.

- **Report a bug** - use **Report a Bug** in the app menu, or open a GitHub issue. See [Reporting bugs](#reporting-bugs).
- **Request a feature** - open a [GitHub issue](https://github.com/AstraRocket/simulator/issues/new/choose). See [Suggesting new features](#suggesting-new-features).
- **Ask a question** - join our [Discord server](https://discord.gg/yKDnzj6XZV).
- **Build and run the project** - [Developer Guide](docs/DEVELOPER.md).
- **How it all fits together** - [Architecture & internals](docs/ARCHITECTURE.md).

AstraRocket is a **lightweight web UI over the real OpenRocket engine** - the physics is OpenRocket's, compiled to WebAssembly + JavaScript; the app around it is ours. Most contributions live in the web app.

By participating you agree to our **[Code of Conduct](CODE_OF_CONDUCT.md)** - be kind and constructive.

If you'd like to take an issue, **comment on it first** ("I'd like to work on this") so two people don't duplicate effort.

Building and running the project - project layout, install, the engine, the catalog tools, pull requests and tests - is the **[Developer Guide](docs/DEVELOPER.md)**.

## Testing

### Reporting bugs

The quickest way is from the app:

1. Open the menu and choose **Report a Bug**.
2. **Also save the open design (.ork)** is on, so the design is saved as its own file too. Untick it if the bug has nothing to do with the design.
3. Press **Report on Discord**. You'll see everything in the bug report file before it's saved.
4. Press **Open Discord and Save**. The bug report channel opens, and the file is saved to your device, with the `.ork` beside it unless you turned the box off. Only members can open the channel, so press **Join Our Discord** first if you aren't one.
5. Drag the files into the channel and describe the bug.

You can also [open a GitHub issue](https://github.com/AstraRocket/simulator/issues/new/choose). Give it a short, specific title starting with **[Bug]**, and attach the file from **Save Bug Report File**.

Either way, please include:

- What you **expected** to happen, and what happened **instead**.
- The **steps** to reproduce it. If it happened once and never came back, say so. It's still worth reporting.
- For a wrong number, what **desktop OpenRocket** gives for the same design and flight, and its version.
- If it's tied to a specific design, the **`.ork` file**. That is usually the fastest path to a fix.
- A screenshot or screen recording, if it helps.

The bug report file already has the app's and engines' versions, your browser and your graphics card, and the errors the app ran into. If you can't attach it, give us your **browser + OS** (e.g. "Chrome 120 on Windows 11") and the **AstraRocket version** (next to the title in the header, or under **Menu → About**).

Please keep each report to one bug, and check that nobody has reported it already.

### Security problems

If you find a way to run code in someone's browser through a file, a link or a page, or to get data out of the app that it shouldn't give, please don't post it publicly. See the [security policy](SECURITY.md) for how to report it.

### Suggesting new features

Open an issue prefixed with **[Feature Request]**. Explain the behavior you'd like and why it matters. For something desktop OpenRocket does, say where it is in desktop and attach a `.ork` file that uses it. Keep in mind AstraRocket is intentionally a _focused_ interface, not a full re-creation of OpenRocket's desktop app - features that fit that scope are the easiest sell.

Please keep each request to one feature, and check that nobody has asked for it already.

## Changing the code

AstraRocket is spread over several repositories, kept side by side in one folder under these names:

| Folder | Repository | What is in it |
|---|---|---|
| `simulator` | [simulator](https://github.com/AstraRocket/simulator) | The web app, the Help site and the catalog tools |
| `engine-java` | [engine-java](https://github.com/AstraRocket/engine-java) | OpenRocket's simulation core, compiled to WebAssembly and JavaScript |
| `engine-astra` | [engine-astra](https://github.com/AstraRocket/engine-astra) | astra, AstraRocket's own engine: a Rust kernel compiled to WebAssembly |

Make an engine change in that engine's repository, not here. The [Developer Guide](docs/DEVELOPER.md#engines) says how to run the app on an engine that isn't released yet. Pull requests are covered in the [Developer Guide](docs/DEVELOPER.md#pull-requests), and the pull request template lists what to check before you open one.

## Translation

AstraRocket is multilingual. Translations live in `web/src/i18n/locales/<lang>.json`. Ten locales ship: `en`, `de`, `es`, `fr`, `ja`, `nl`, `pl`, `pt-BR`, `pt-PT` and `ru`, with English as the source of truth. A new English key has to land in every locale file, or `web/tests/i18n/locales.test.ts` fails.

To add or update a translation:

- Copy the structure of `en.json` and translate the values (keep the keys and any `{{placeholders}}` intact).
- To add a **new language**, add its `<lang>.json` and a row in `LOCALES` in `web/src/i18n/index.ts`, plus the test lists that name every locale: `LOCALES` in `locales.test.ts`, `componentFields.options.test.ts`, the expected option list in `FlightPathExport.test.tsx`, and the language's native name in `.cspell/project-words.txt` when cspell does not know the word. The British spelling check (`localeFlagWords.test.ts`) reads the locale list from `web/src/i18n/index.ts` and needs no edit; if a British form on the list is an ordinary word in the new language, add it to that test's `NATIVE` table.

## Documentation

The developer reference is the **[Developer Guide](docs/DEVELOPER.md)** for building and submitting, and **[Architecture & internals](docs/ARCHITECTURE.md)** for how the app fits together.

The user guide is a **Docusaurus site under `website/`**, published alongside the app by the Pages deploy. English pages are `website/docs/*.md`; Spanish lives in `website/i18n/es/docusaurus-plugin-content-docs/current/` under the same filenames. A new page needs its Spanish copy in the same change: the Spanish build shows an untranslated page's English text but resolves its relative links against the Spanish tree, so those links fail the build, and the error names the English file. A new sidebar category also needs its `sidebar.docs.category.<Label>` entry in `website/i18n/es/docusaurus-plugin-content-docs/current.json`.

```bash
cd website
npm install
npm start      # build both languages and serve them - the language toggle works
npm run dev    # English only, with hot reload (Docusaurus serves one locale at a time)
```

If your change affects behavior, or the architecture, that contributors or users should know about, update the relevant page in the same PR (or note it so a maintainer can). The build fails on a broken internal link. A broken anchor only prints a warning, so check the build output for one.

> When you translate a heading, pin it to the English anchor - `## Vuelo (tras una simulación) {#flight-after-a-simulation}`. Otherwise links from pages that are still English break.
