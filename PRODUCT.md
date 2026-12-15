# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Field surveyors (primary, field app).** Trained students or project staff with basic training. They visit farms in Mehsana district villages on Android phones, often outdoors in strong sunlight and with weak or no mobile signal. They read English or Gujarati comfortably. Job: find or register the farmer, complete the 76-question survey with the respondent, capture GPS and photos, and submit; fix surveys a reviewer sends back.
- **Administrators (admin panel).** Manage accounts, seasons, emission factors and data; review submitted surveys; export data. Mostly on a laptop, sometimes a phone.
- **Researchers (admin panel).** Review surveys, request corrections, analyse emissions and sinks across talukas, crops and seasons, and produce farm reports.

## Product Purpose

A bilingual (English / Gujarati) survey and analysis tool for an academic research study of farm-level greenhouse-gas emissions and carbon sinks in Mehsana district, Gujarat. It turns a structured farm visit into a per-season carbon balance (emissions from fertiliser, paddy, irrigation, machinery, residue burning, livestock and household energy; removals from tree growth and soil carbon) using the project's published factor table. Success means complete, consistent, reviewable survey records and reports a researcher can cite.

## Positioning

The study's own instrument: it implements the *Mehsana Farm Carbon Survey – Questionnaire & Emission Factors* exactly (sections A–L, factor codes and formulas), keeps repeat visits to the same farm comparable (tree growth measured since the previous visit), and works fully offline in villages, syncing when signal returns.

## Operating Context

- Field: one surveyor with one respondent at the farm or house, 30–60 minutes per visit; answers are recorded in vigha, man/vigha, local units; the 7/12 land record, electricity bills and LPG cylinders are typical evidence. A printable bilingual paper form is the fallback when the app cannot be used.
- Office: reviewers work through a review queue, send surveys back with a note on a section, and read research-style emission reports (exported to PDF).
- Seasons: Rabi, Summer, Kharif; the current season drives dashboards, targets and new surveys.
- Data: offline-first on each phone, synced to a Supabase project; IDs like MEH-LAN-001 (farmer) and SRV-R26-0001 (survey).

## Capabilities and Constraints

- Two sides by role: field app (surveyor) and admin panel (administrator, researcher).
- Survey engine: 76 questions in 12 sections, conditional sections (by respondent type and consent), repeatable entries (crops, trees), GPS, photos, drafts that resume where left off, review before submit, soft data-quality checks.
- Calculations exactly as in the project's factor table; 20 factor values are still marked as assumptions awaiting confirmation.
- Must work offline as an installable web app; must run on low-end Android phones; static hosting, plain JavaScript, no build step.
- Every interface string has an English and a Gujarati version; survey questions always show both languages.

## Brand Commitments

- Name (rebranded 2026-12-15): **GTU ITR** as the main title, "Farm Carbon Survey" (ખેત કાર્બન સર્વે) as the subtitle.
- Sign-in screen (the user's own redesign, 2026-12-15): farmland photo background (assets/login-bg.jpg) with a frosted-glass card. Keep it unless the user asks otherwise.
- Binding palette (confirmed 2026-12-15): primary #245C43, secondary #6D9477, background #F7F8F6, surface #FFFFFF, text #25312B, muted text #747D76, border #E5E9E5.
  - Contrast adjustment (2026-12-15 redesign): small muted text renders in #5F6962 because #747D76 is only about 4.2:1 on white at 13 px; #747D76 stays in the palette for non-text uses.
- Binding typefaces (confirmed 2026-12-15): Inter and Noto Sans Gujarati.
- From the original brief: professional, enterprise-grade, research-credible; must not look AI-generated.
- Design direction (chosen 2026-12-15): the category standard, played straight — a clean, familiar form-and-dashboard app, no themed look. Quality bar: ODK Collect / KoboToolbox Collect (big sure controls, clear section progress, calm surfaces, offline treated as normal).
- Must not feel like a generic SaaS template (gradients, icon tiles, decorative cards). The research report's structure stays as it is.

## Evidence on Hand

- The questionnaire and emission-factor PDF (implemented in assets/js/questionnaire.js and assets/js/calc.js).
- Demonstration data only (48 farmers, 128 visits, generated); no real survey results, testimonials or published findings yet. Do not invent results or claims.

## Product Principles

1. Field speed and certainty first: a surveyor in a village must always know where they are in the survey, what is missing, and that their work is saved.
2. Research credibility: every number traces to a recorded answer and a cited factor; assumptions are labelled, never hidden.
3. Offline is normal, not an error state.
4. Bilingual by design: Gujarati is never an afterthought or a smaller, lesser line.
5. Review closes the loop: what a reviewer flags reaches the surveyor clearly, and resubmission is easy.

## Accessibility & Inclusion

- Outdoor phone use: strong contrast, large touch targets (44 px minimum), 16 px minimum input text, nothing smaller than 12 px.
- Gujarati script needs extra line height and must not be truncated.
- Keyboard and screen-reader support on the admin panel (WCAG 2.1 AA as the working standard).
