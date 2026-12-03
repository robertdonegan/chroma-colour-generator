# Flood colour generator

Builds sequential and diverging data palettes for the Flood Intelligence suite. It replaces the
[Chroma.js Color Palette Helper](https://gka.github.io/palettes/) step in our process, and follows the
method in the "Creating data vis colour palettes" presentation.

- **Starts from the finalised steps.** Opens on the published Flood blue ramp, 12 steps, hex for hex. The other ramps and
  the brand P colours are under "Start from".
- **OKLCH first.** Palettes are generated in OKLCH, up to Display P3. Every step shows its sRGB fallback
  and how far it shifts (OKLab ΔE). OKLab, CIE Lab and sRGB versions sit alongside for comparison.
- **Contrast.** WCAG 2 ratio with AA / AAA / Fail, and APCA-W3 0.0.98G Lc, for white text, black text, light surface,
  dark surface and a surface you choose. Measured on the sRGB fallback.
- **Usable stops.** The presentation's "Unlocking more colour stops" chart, measured: threshold curve, and starting
  colours against the full ramp for your palette and every Flood hue, in WCAG 2 or APCA.
- **Colour vision.** Eight simulated types plus default, with the closest pair of neighbours named.
- **Finalised Flood steps.** Every ramp, data-vis family, brand and neutral colour, read live from `tokens.css`,
  with the same checks and the dark-mode mirror. Ramps open in the generator unchanged.
- **Neutrals.** The well, shell, dividers, text and selection roles in dark and light, read live from `tokens.css` and
  measured on the shell and on the hardest surface. Six interface examples let you try them in use, dark beside light.
- **Adjust by eye.** Nudge one step in L, C or H, or swap it for the nearest Flood step. Undo and redo throughout.
- **Export.** CSS with P3 and hex fallbacks, design tokens JSON, hex, OKLCH, CSV. The URL holds the whole palette.
- **Link to a view.** Add `view=` to the address: `#view=flood` (finalised steps), `#view=neutrals`, `#view=contrast`.
- **Old links work.** Paste the part of a Chroma.js helper link after `#` on to this app's address.

## Run

```sh
npm install
npm run dev
npm test        # colour maths, APCA reference values, fuzzed inputs, links
npm run build   # static files in dist/
```

Node 20.19 or newer. The app opens in light. A theme you pick is remembered.

## GitHub Pages

`.github/workflows/pages.yml` tests, builds and publishes `dist/` on every push to `main`. It needs
Settings → Pages → Build and deployment → Source set to **GitHub Actions**. "Deploy from a branch" serves the
unbuilt source, which shows a blank page.

## Where things are

| Path | What |
| --- | --- |
| `src/lib/` | Colour maths, contrast, vision, generator, links, export. No DOM, all tested |
| `src/views/` | One file per rail icon |
| `src/components/` | Shell parts, charts, inputs, details panel |
| `src/styles/tokens.css` | Copied from `flood-design-skill`. Replace the file to update; do not edit it here |
| `src/icons/` | Copied from `Flood-Icons` (`flood-icons-fi` is not on npm yet) |

## Thresholds

Contrast targets are the design system's own: Lc 75 and 4.5:1 for body text, Lc 60 and 3:1 for large text,
Lc 45 and 3:1 for graphics. The graphics ratio is WCAG 2.1 (1.4.11), not 2.0.

These are this tool's choices, in `src/lib/palette.js`: neighbouring steps pass at ΔE 0.06 and fail below 0.02;
the outer steps of a diverging palette's arms pass at ΔE 0.15 and fail below 0.08.

MIT licence. Jacobs Chronos is proprietary and is not used or stored here.
