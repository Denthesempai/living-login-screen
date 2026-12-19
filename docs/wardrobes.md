# Outfits on the join page

Use **Backgrounds** in the GM editor to publish backgrounds. To offer alternative outfits before sign-in, a server administrator can also populate `config/wardrobes.json` in the module directory. The supplied file is empty. Keep a backup of your custom catalog outside the module folder before updating.

**Every entry in this file is public**, including paths and labels across all worlds. Include only artwork intended for visitors. Inactive costumes in the world settings are never exported automatically.

This example defines one alternate outfit for the character named Mira in a world whose ID is `example`. Put your own transparent PNG in the Foundry Data folder at `shared-art/mira-coat.png`. Use the actual pixel dimensions of your image.

```json
{
  "example": {
    "mira": {
      "label": "Mira",
      "variants": [
        {
          "id": "coat",
          "label": "Winter coat",
          "src": "@data/shared-art/mira-coat.png",
          "bounds": {
            "x": 0, "y": 0, "width": 1024, "height": 1536,
            "imageWidth": 1024, "imageHeight": 1536
          }
        }
      ]
    }
  }
}
```

- Set the world key to the world ID. Give each outfit a stable ID. A player's browser saves the ID, so a replacement file can keep the same ID.
- The module matches an existing image path first. For a single figure it also recognizes the character ID or a label matching the first word of the displayed character name.
- To bind a specific slot, add `"binding": {"id": "hero-123", "index": 0}` next to `"label"` with the actual roster entry ID and zero-based figure index. For a two-figure team, define each slot separately.
- The bounds describe the visible rectangle in the original image, in pixels. Use the full canvas when intentional padding should be preserved. By default the figure keeps the GM's height and placement.
- Refresh the join page after editing. Choose an outfit, then save. Use **Reset** and **Save** to return to the GM settings.
