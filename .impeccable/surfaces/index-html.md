---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["assets/css/app.css","assets/js/pages/survey.js"]
---

# Surface brief: Farm Carbon Survey app (all screens)

- Scope: whole web app — sign-in, field app (home, new survey, survey sections, review & submit, my surveys, farmers, profile), admin panel (dashboard, review queue, farmers, records, trees, reports list, report, analytics, users, settings, paper form). Phone first, then desktop.
- Mode: Operate.
- Audience and job: see PRODUCT.md (surveyors on Android phones in villages; administrators and researchers on laptops).
- Priority: the survey question screens. Must stay: the research report's structure (sections, tables, formulas, factor list). Must not feel like a generic SaaS template.
- Quality bar: ODK Collect / KoboToolbox Collect.

## Direction contract

THESIS: The study's field instrument made as calm and sure as ODK or Kobo Collect: one question per card, section progress always in view, saved state always stated. It refuses the SaaS admin template of KPI tiles, icon cards and gradients.

OWN-WORLD: Pinned palette — ground #F7F8F6, white surfaces, ink #25312B, muted #747D76/#5F6962, lines #E5E9E5, primary #245C43 for actions, selection and progress, #6D9477 secondary. Inter with Noto Sans Gujarati at equal size and weight. White cards (radius 12, soft 0 1px 2px shadow, no border) on the grey ground; 48 px inputs and option rows; pill-shaped primary buttons; slim white top bar; thin 6 px primary progress bar; status as small tinted pills.

STORY: A surveyor opens a section, sees where they are (Section 2 of 12, 17%), answers each card in English and Gujarati, sees "Saved", taps Next, and submits after review. A reviewer works down the queue and opens answers; a researcher reads season figures and reports.

FIRST VIEWPORT: Phone survey section — 56 px white bar (back, farmer name, saved state); progress row "Section n of 12" with percentage and 6 px bar; section title with Gujarati and a one-line instruction; stacked question cards with code label; fixed bottom bar with a full-width pill Next. Desktop centres the same column (max 760 px) beside a section list.

FORM: The usual — the category standard, taken as the round's standing exit; seed:7019df0e66ce9b58.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
