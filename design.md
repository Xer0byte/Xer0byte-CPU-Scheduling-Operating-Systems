# Design system
Design read: Xer0byte, a CPU scheduling and performance simulator built by Ghaznain Ahmad for a university Operating Systems demonstration. Brisk, technical, printed-report feel. Seal ink on newsprint with one hot accent.
Dials: variance 3, motion 2, density 6
Theme: light default, dark via tokens (class based), switchable in Settings
## Palette (HSL tokens in src/design.css)
- Accent (--primary): seal red hsl(10 77% 44%), used for CTAs, active nav mark, focus rings, key numbers
- Neutral family: warm grey (newsprint)
- Background hsl(60 8% 95%) / foreground hsl(0 0% 5%) / muted-foreground hsl(60 2% 31%) / border from index.css
- Process colours are a fixed, flat, print-safe set (see PROCESS_COLORS) used only for timeline blocks
## Type
- Display font: Manrope, weights 500/600
- Body font: Manrope, weights 400/500
- Tabular numbers for all metric tables
## Shape
- Radius: --radius 0.5rem (small, tool-like). Cards are flat: one 1px border, no shadow, no gradient.
## Sections
- Marketing layout families used: none (this is an application, not a brochure)
- App screen patterns: sidebar shell with topbar; statement header + metric strip; bordered table blocks; timeline blocks; two-column explainer
## Images
- hero: generated banner (dashboard hero only)
- Brand mark: one flat SVG monogram (three timeline blocks over an idle gap) used as the site icon and in the sidebar, mobile menu, footer and Settings. No photography.
- Identity: software name Xer0byte and developer credit Ghaznain Ahmad are shown on every screen - page headers, sidebar, footer, Settings and the Learning center.
## Decisions
- 2026-11-24: Built as a single-user tool with no accounts; saved simulations live in the browser.
- 2026-11-24: One accent colour only; process identity colours are flat, medium-saturation and never used as page backgrounds.
- 2026-11-24: Product named Xer0byte; developer credit Ghaznain Ahmad appears in the sidebar footer, the home screen and Settings.
- 2026-11-24: Branding pass: real site icon replaces the placeholder one, one shared brand mark with the developer credit, footer rewritten as a proper identity block, and the credit repeated in Settings and the Learning center.
- 2026-11-24: Ease-of-use pass for the owner: sidebar carries a 4-step flow strip (Processes, Run, Gantt, Analytics) with a done dot, shorter nav labels, larger soft-cornered panels (Panel), shared PageHeader with actions on every working screen, clearer form labels with units, and plain-English buttons.
