# TwoStrangers Country Filter

A userscript for [TwoStrangers](https://twostrangers.pages.dev) that skips strangers for you until you're matched with someone from a country you picked.

Pick one or more countries and press **Start searching**. The script reads the country the site shows for each new stranger. If it isn't on your list, the script presses **Skip** for you. When someone from one of your countries joins, it stops and the tab title flashes.

[![Demo: picking France, auto-skipping strangers, then stopping on a match](assets/demo.gif)](assets/demo.mp4)

<sub>Click the preview to watch the full-quality video.</sub>

## Install

1. Install a userscript manager in your browser:
   - [Tampermonkey](https://www.tampermonkey.net/) (Chrome, Brave, Edge, Firefox, Safari)
   - or [Violentmonkey](https://violentmonkey.github.io/) (Chrome, Brave, Edge, Firefox)
2. **[Click here to install the script](https://github.com/imbjdd/twostrangers-country-filter/raw/main/twostrangers-country-filter.user.js)**. Your userscript manager opens an install page. Confirm it there.
3. Open [twostrangers.pages.dev](https://twostrangers.pages.dev) and start a chat. The panel appears in the top-right corner.

> **Chrome / Brave / Edge:** recent versions only run userscripts if you allow it. Open the extensions page (`chrome://extensions`, `brave://extensions` or `edge://extensions`) and turn on **Developer mode**, or turn on **Allow user scripts** in the Tampermonkey extension's details.

### Manual install

If the link above doesn't open your userscript manager:

1. Open the Tampermonkey dashboard and click **+** (Create a new script).
2. Replace everything with the contents of [`twostrangers-country-filter.user.js`](twostrangers-country-filter.user.js).
3. Save with <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>S</kbd>.

## Usage

| Step | What to do |
| --- | --- |
| Add countries | Type in the search field and pick from the list (arrow keys and <kbd>Enter</kbd> work too). Add as many as you want. |
| Remove a country | Click the **×** on its chip. |
| Start / stop | Press **Start searching**. Press **Stop** to pause the auto-skip. |
| Minimize | Use the **–** button in the header. Drag the header to move the panel. |

Good to know:

- If the site can't tell a stranger's country ("Unknown"), the script skips them after 6 seconds.
- If a stranger leaves before a match is found, the script keeps searching.
- Once a match is found, the script stops skipping. Press **Stop** then **Start searching** to look for the next one.
- Your countries and settings are saved in the browser, so they stay between visits.

## Updates

The script has update URLs set, so Tampermonkey and Violentmonkey pick up new versions from this repo on their own. To update right away, use your manager's **Check for updates** button, or click the install link again.

## How it works

The script needs no special permissions (`@grant none`) and makes no network requests. It only reads the page:

- It watches the "Connected to a stranger in … !" line the site displays and reads the country's flag from it.
- To skip, it clicks the site's own **Skip** button twice (the site asks for a confirmation).

If TwoStrangers changes its page layout, the script may stop detecting countries. Please [open an issue](https://github.com/imbjdd/twostrangers-country-filter/issues) if that happens.

## Disclaimer

This is an unofficial project, not affiliated with or endorsed by TwoStrangers. Use it respectfully: the people you skip are real people.

## License

[MIT](LICENSE)
