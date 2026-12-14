# Living Login Screen

[Русская инструкция](README.ru.md) · [Download v0.5.2](https://github.com/Denthesempai/living-login-screen/releases/tag/v0.5.2) · [Manifest URL](https://github.com/Denthesempai/living-login-screen/releases/latest/download/module.json)

Turn the Foundry VTT login page into a party portrait. Characters start as silhouettes and light up as their players join. Click a figure to select its account, then sign in through Foundry's own form. The module works with world accounts, so you can use it with any game system.

> [!IMPORTANT]
> This release requires **Foundry VTT 14.368.0 and write access to the server installation**. Foundry loads ordinary world modules after login. To customize the earlier join page, install the included server adapter as well as the module. Check with your hosting provider before installing.

![Preview of all nine login themes](docs/themes.png)

## Make it yours

- **Build a party.** Add your own transparent character art. Link a group to one or more accounts, give a player multiple figures, switch art variants or move a character to reserve. Hover, keyboard focus and account selection also reveal the art.
- **Arrange the scene.** Drag figures individually, adjust size and position, or let the module arrange a row. Place the login form at one of nine anchors or set precise X and Y coordinates. Narrow screens switch to a stacked layout.
- **Set the atmosphere.** Combine your logo, background, title and four colors with a theme. Choose Original, Dungeons & Dragons, Pathfinder 2e, Warhammer 40,000, R.Cana, Draumarheim, Call of Cthulhu, Vampire: The Masquerade or Cyberpunk RED. Themes use Foundry and system fonts. Bring your own artwork.
- **Show the next session.** Schedule a single date or a weekly game. Players see their local time. The organizer's UTC offset is fixed, so adjust it when daylight saving changes.
- **Add resources.** Create up to 15 cards and links for recaps, rulebooks or wikis. Reorder, hide or remove them individually. Widget text is plain text.
- **Use your Foundry language.** English, Russian, German and Spanish are included, with English as the fallback. Each world keeps its own configuration.

## Install

1. In Foundry Setup, open **Add-on Modules → Install Module**, paste the following Manifest URL and click **Install**.

   ```text
   https://github.com/Denthesempai/living-login-screen/releases/latest/download/module.json
   ```

   For manual installation, extract [living-login-screen.zip](https://github.com/Denthesempai/living-login-screen/releases/download/v0.5.2/living-login-screen.zip) into `Data/modules/kailers-living-login/`. Verify that `module.json` is directly inside that folder. The original module ID is retained for existing worlds.

2. Stop Foundry and back up your installation. From the installed module directory, use Node.js 22.12+ or 24 to run these commands. Replace the example path with the folder containing `resources/app`.

   ```sh
   node tools/install-adapter.mjs --mode install --foundry-root "/path/to/Foundry"
   node tools/install-adapter.mjs --mode check --foundry-root "/path/to/Foundry"
   ```

   Look for `"screenInstalled":true`. The installer backs up the files in the module's `backups/` directory and adds marked blocks to `resources/app/templates/views/join.hbs` and `resources/app/dist/server/views/join.mjs`.

3. Restart Foundry. In your world, enable **Living Login Screen** under **Manage Modules**, then return to the join page.

## First session

Open the setup editor on the join page. Enter image paths relative to Data, such as `worlds/my-world/art/hero.webp`. Finish the preview and sign in as GM **in the same tab**. Review the draft and click **Save** to apply it to the world. Players can skip setup. Foundry handles passwords, so accounts without one, including GMs, can leave the field blank.

To make changes later, open **Game Settings → Living Login Screen → Configure login screen** as GM. You can use the file picker there. Save and reload the join page.

The join page is public. Active character mappings, image paths, visible widgets and session information can be read before login. Keep private links and secrets out of these fields.

## Recovery and updates

- Open `/join?kll=off` to use Foundry's standard login page.
- Check the adapter again after updates. The installer targets build 14.368.0 only.
- Before uninstalling, stop Foundry, run the following command from the module folder, then restart Foundry and remove the module.

  ```sh
  node tools/install-adapter.mjs --mode remove --foundry-root "/path/to/Foundry"
  ```

## Development

From a clean checkout, run `node --test tests/adapter.test.mjs tests/languages.test.mjs` to check the adapter against a temporary fixture and validate the translation catalogs. Run `python tools/build-release.py` with Python 3.10+ to create the installable ZIP and matching manifest in `dist/`.
