# Living Login Screen

[Русская инструкция](README.ru.md) · [Download v0.6.7](https://github.com/Denthesempai/living-login-screen/releases/tag/v0.6.7) · [Manifest URL](https://github.com/Denthesempai/living-login-screen/releases/latest/download/module.json)

Turn the Foundry VTT login page into a party portrait. Characters start as silhouettes and light up as their players join. Click a figure to select its account, then sign in through Foundry's own form. The module works with world accounts, so you can use it with any game system.

**Foundry VTT 14+** · [Install the module and server adapter](#install) · [Design your first login screen](#your-first-login-screen)

![Rowan is online, Mira is selected and Sol is still a silhouette](docs/join.jpg)

**Pick an account.** Rowan is already in the game. Clicking Mira selected **Alex** in the login form and moved focus to the password field. Sol is still a silhouette.

**Try a different look.** Open **Outfits & background** to see the whole party in color. Here Mira has changed into dress blues and the party has moved from the pier to the chart room. Saving this view affects only your browser.

![Player preview of a new uniform and the chart room](docs/wardrobe.jpg)

*Screenshots show the module running with fictional accounts and simulated connections. The illustrations are for this guide only. Both configuration files ship empty.*

## Make it yours

- **Build a party.** Add your own transparent character art. Link a group to one or more accounts, give a player multiple figures, switch art variants or move a character to reserve. Hover, keyboard focus and account selection also reveal the art.
- **Arrange the scene.** Drag figures individually, adjust size and position, or let the module arrange a row. Place the login form at one of nine anchors or set precise X and Y coordinates. Narrow screens switch to a stacked layout.
- **Set the atmosphere.** Combine your logo, background, title and four colors with a theme. Choose Original, Dungeons & Dragons, Pathfinder 2e, Warhammer 40,000, R.Cana, Draumarheim, Call of Cthulhu, Vampire: The Masquerade or Cyberpunk RED. Themes use Foundry and system fonts. Bring your own artwork.
- **Show the next session.** Schedule a single date or a weekly game. Players see their local time. The organizer's UTC offset is fixed, so adjust it when daylight saving changes.
- **Add resources.** Create up to 15 cards and links for recaps, rulebooks or wikis. Reorder, hide or remove them individually. Widget text is plain text.
- **Use your Foundry language.** English, Russian, German and Spanish are included, with English as the fallback. Each world keeps its own configuration.

<details>
<summary>Compare the nine themes</summary>

![Preview of all nine login themes](docs/themes.png)

</details>

## Install

You need **Foundry VTT 14+**, a GM account and access to the computer that runs Foundry. Players just open your usual game link.

There are two pieces to install. The module gives you the editor inside the world. The adapter loads your design while players are still on the login page. If someone hosts Foundry for you, ask them to do step 2 on the server.

### 1. Install the module in Foundry

On the Setup screen, open **Add-on Modules → Install Module**. Paste this address into **Manifest URL** and click **Install**.

```text
https://github.com/Denthesempai/living-login-screen/releases/latest/download/module.json
```

Prefer a manual install? Extract [living-login-screen.zip](https://github.com/Denthesempai/living-login-screen/releases/download/v0.6.7/living-login-screen.zip) into `Data/modules/kailers-living-login/`. Keep the original folder name for compatibility with existing worlds.

### 2. Connect the login page on the server

Stop Foundry and back up your installation. You'll need two folders. They often live in different places.

| What to find | How to recognize it | What to do there |
| --- | --- | --- |
| The module folder | `Data/modules/kailers-living-login` contains `module.json` and `tools` | Open a terminal here. On Windows, open the folder in Explorer, type `powershell` in the address bar and press Enter. |
| The Foundry application folder | Contains `resources/app`. For a standalone Node.js server, look for `package.json`, `templates` and `dist` together. | Copy this folder's full path. Use it in the commands below. |

Run `node --version` in that terminal. Use Node.js 24 or 22.12+. If the command is missing, install Node.js on the server and reopen the terminal.

Here's a Windows example. Replace the path in quotes with **your Foundry application folder** on each line. On Linux, use the same commands with your server path. Run one line at a time.

```sh
node tools/install-adapter.mjs --mode check --foundry-root "C:/Program Files/Foundry Virtual Tabletop"
node tools/install-adapter.mjs --mode install --foundry-root "C:/Program Files/Foundry Virtual Tabletop"
node tools/install-adapter.mjs --mode check --foundry-root "C:/Program Files/Foundry Virtual Tabletop"
```

The first check should say `"compatible": true`. It's normal to see `"screenInstalled": false` on a fresh install. The second command backs up the join files and adds the adapter. The last check should say **`"screenInstalled": true`**. You can now start Foundry.

### 3. Enable it in your world

Launch your world and sign in as GM. Open **Game Settings → Module Management**, tick **Living Login Screen** and save. Accept the reload if prompted. Choose **Log Out** to return to the player login page. Keep the world running.

## Your first login screen

Start with a title and a theme. You can add all the artwork later.

1. Click **Customize screen** on the login page. Players can click **Close** and join as usual.
2. In **Appearance**, choose **Pathfinder 2e** and enter *The Silver Coast* under **World title**. This changes the heading players see. Leave **Theme gradient** as the background.
3. Under **Login form position**, click **Right →**. The small preview now leaves the left side free for your party. You can also drag the form.

![First setup with Pathfinder 2e, The Silver Coast and the login form on the right](docs/setup.png)

4. Click **Done** to see the full page. Use **Edit** to adjust it. At this point only this browser tab has your draft.
5. **Stay in this tab and sign in as GM.** If the account has no password, leave the field empty. The editor reopens inside the world. Check the preview and click **Save**. That's when everyone gets the new screen.
6. Open your usual game link in a private window to see what players see. You can stay signed in as GM in the original window.

Already inside the world? Open **Game Settings → Configure Settings → Living Login Screen → Configure login screen**. You can build the whole screen here and click **Save** directly. Each world has its own design.

## Add your party and the next game

**Artwork.** Inside the world, use **+ Custom background** or **Choose logo** to open Foundry's file picker. Before login you can only enter paths to existing files. For example, a file in `Data/worlds/silver-coast/art/mira.webp` goes in as `worlds/silver-coast/art/mira.webp`. Leave off `Data/` and the drive letter.

**Your first character.** Open **Characters → + New character** and choose a transparent PNG or WebP. Set **Display name** to *Mira* and **Primary account** to the player who controls her. Check the suggested account before saving. Drag Mira into the empty space on the left. Clicking her silhouette will select that account in Foundry's form.

- Use **+ Figure** for a companion who appears alongside Mira.
- Use **+ Variant** for a different look you can switch to.
- Use **Move to reserve** to keep a character for later.

Enable **Use this height across outfits** to keep Mira at 174 cm. Adjust scale and width separately for each drawing. Here her hat adds a little height, so the uniform uses 104% scale. Automatic placement keeps the same proportions on both sides of a centered form.

![Character editor with account, outfit, height and width controls](docs/characters.jpg)

**Game night.** Under **Session & widgets → Next game**, choose **Specific date** or **Weekly**. Set the date or weekday, your time and your UTC offset. Players see their local time. If your clocks change seasonally, adjust the offset for weekly games.

**Your wiki.** Choose **Link** next to **+ Widget**, click **+ Widget**, enter *Campaign wiki* under **Title** and paste the full HTTPS address into **Link**. Choose **Card** if you also want a banner and a short recap. Click **Save**, then refresh the login page.

The login page is public. Only use images, account names and links you're happy to show before sign-in.

## Player backgrounds and outfits

Open the GM editor, go to **Backgrounds** and select **+ Custom background**. Choose a local image, give it a name and use **Show in the player menu** to control who can choose it. Replacing the file preserves the choice. Removing it from the list leaves the original file in Foundry. Existing backgrounds start private. New backgrounds start shared. The current background and anything shared here are visible before sign-in.

Click **Choose SVG icon** to label a background with a local SVG from Foundry Data. Share the background to show the icon in the player menu.

![Background gallery, SVG picker and sharing control](docs/backgrounds.jpg)

Players can use **Outfits & background** on the join page to preview shared alternatives. Save remembers choices for this world in this browser. Reset and save to return to the GM layout. Alternate outfits in the GM editor stay private by default. See [the optional public outfit catalog](docs/wardrobes.md) to offer outfits to players.

**Before updating**, back up your custom `config/wardrobes.json` outside the module folder. Restore it after installation. Keep your artwork in a separate folder under Data.

### Login compatibility

The module supports the v14 text field and the account dropdown in 14.371. Clicking a character selects the corresponding native option by ID. Unavailable accounts cannot replace an existing selection. Login and password checks remain with Foundry. After a core update, run the adapter check again and reinstall if needed.

## If something looks wrong

| What you see | What to try |
| --- | --- |
| The standard Foundry form alone | Check that the module is enabled in this world, run the adapter check again and restart Foundry after installation. |
| The editor didn't reopen | The draft belongs to the tab where you clicked **Done**. Signing in as a player clears it. Open the in-game editor as GM to continue. |
| The logo replaced the title | Remove the logo to show the world title again. |
| The form moved below the characters | At 1100 pixels wide or less the layout stacks vertically. Widen the browser to see your desktop placement. |
| You need the standard login | Click **Standard login screen** or append `?kll=off` to the usual `/join` address. |

## Updates and removal

After a Foundry update, run the check again. If it reports `"compatible": true` and `"screenInstalled": false`, stop Foundry, repeat step 2 and restart.

The adapter adds marked blocks to `templates/views/join.hbs` and `dist/server/views/join.mjs` in the application folder. Backups are in the module's `backups/` directory. Before uninstalling the module, stop Foundry and run this from the module folder with your application path. Then restart Foundry and remove the module.

```sh
node tools/install-adapter.mjs --mode remove --foundry-root "C:/Program Files/Foundry Virtual Tabletop"
```

## Development

From a clean checkout, run `node --test tests/*.test.mjs` to check the adapter against a temporary fixture and validate the translation catalogs. Run `python tools/build-release.py` with Python 3.10+ to create the installable ZIP and matching manifest in `dist/`.
