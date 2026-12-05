# Design tokens

Scoped to `.iu` in `lib/tokens.css`. Obsidian A values come from the portfolio's [Tránsito stylesheet](https://github.com/jorgescu/jorgescu.github.io/blob/7319105f8d30231cfcfee97fea361252eb99de71/brand/transito.css). The mark comes from `brand/assets/icon-c2.svg`.

| Semantic token | Implementation | Value |
|---|---|---|
| Surface canvas / elevated | --canvas / --elevated | #000000 / #0d0d0d |
| Text primary / secondary | --primary / --secondary | #d2cfcc / #b9b6b2 |
| Identity / legible signal | --identity / --signal | #c8115c / #ff81b1 |
| Running / waiting | --running / --waiting | #89d6cc / #dfbafe |
| Blocked / failed / verified | --blocked / --failed / --verified | #ffc19d / #ff81a6 / #a4dfa9 |
| Transition / feedback / easing | --transition / --feedback / --change | 160 ms / 90 ms / ease-out |
| Audio gain / envelope / warning | defaults, mapping, recipes | 35% master, per-voice attack and release, Hush |

Task lanes use stable categorical colors and task labels. Status symbols and the text record carry the outcome. Signal pink is lighter than the brand fill to keep small markers readable. The host workbench retains its own shell and chart palette.
