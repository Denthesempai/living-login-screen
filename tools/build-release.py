"""Build the public module from a fixed list of files."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json

root = Path(__file__).resolve().parents[1]
output = root / "dist"
output.mkdir(exist_ok=True)
manifest = (root / "module.json").read_bytes()
meta = json.loads(manifest)
name = "living-login-screen.zip"
if meta["download"] != f"{meta['url']}/releases/download/v{meta['version']}/{name}":
    raise ValueError("Check version and release URL in module.json")
if json.loads((root / "config/kailers.json").read_bytes()) != {}:
    raise ValueError("Use a clean checkout without world configuration")
if json.loads((root / "config/wardrobes.json").read_bytes()) != {}:
    raise ValueError("Do not distribute any world wardrobes")
files = [
    "config/wardrobes.json", "scripts/backgrounds.mjs", "scripts/wardrobe.mjs",
    "module.json", "README.md", "README.ru.md", "docs/wardrobes.md",
    "scripts/emblems.mjs", "styles/emblems.css",
    "config/kailers.json", "tools/install-adapter.mjs", "tools/install-join-adapter.ps1",
    "server/early-view.mjs", "server/site-feed.mjs", "styles/join.css", "styles/roster.css",
    "lang/en.json", "lang/ru.json", "lang/de.json", "lang/es.json",
    "scripts/appearance.mjs", "scripts/i18n.mjs", "scripts/join-bootstrap.mjs",
    "scripts/layout.mjs", "scripts/presence.mjs", "scripts/roster.mjs", "scripts/schedule.mjs",
    "scripts/screen.mjs", "scripts/setup.mjs", "scripts/theme.mjs", "scripts/widgets.mjs",
    "scripts/world.mjs",
]
with ZipFile(output / name, "w") as archive:
    for path in files:
        entry = ZipInfo(path)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        data = (root / path).read_bytes()
        if path.startswith("README"):
            prefix = f"{meta['url']}/raw/v{meta['version']}/docs/"
            data = data.replace(b"](docs/", b"](" + prefix.encode())
        archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
(output / "module.json").write_bytes(manifest)
print(f"Built {name} with {len(files)} files for v{meta['version']}")
