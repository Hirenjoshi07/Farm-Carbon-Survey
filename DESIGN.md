---
name: GTU ITR — Farm Carbon Survey
description: Bilingual field instrument and analysis panel for a farm greenhouse-gas study, built to the ODK / Kobo Collect standard.
colors:
  primary: "#245C43"
  primary-hover: "#1C4A35"
  primary-press: "#163B2A"
  primary-soft: "#EAF1EC"
  primary-tint: "#F2F7F3"
  secondary: "#6D9477"
  ground: "#F7F8F6"
  surface: "#FFFFFF"
  surface-2: "#FAFBFA"
  ink: "#25312B"
  ink-muted: "#5F6962"
  line: "#E5E9E5"
  line-strong: "#D2D9D3"
  line-input: "#8C978F"
  hover: "#F3F5F3"
  success: "#2E7D4F"
  success-bg: "#E8F3EC"
  warning: "#8A5D0B"
  warning-bg: "#FBF2DE"
  error: "#B23B34"
  error-bg: "#FBECEA"
  info: "#3B5E7A"
  info-bg: "#EBF1F5"
  chart-track: "#EEF2EE"
typography:
  headline:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.3
  question:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.45
  section-title:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-gu:
    fontFamily: "Noto Sans Gujarati, Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.65
  small:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, Noto Sans Gujarati, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.02em"
  formula:
    fontFamily: "ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-active:
    backgroundColor: "{colors.primary-press}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 11px"
    height: "38px"
  input-survey:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.question}"
    rounded: "{rounded.md}"
    padding: "0 11px"
    height: "48px"
  option-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "48px"
  option-row-selected:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.ink}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  question-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  status-pill:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 8px 0 7px"
    height: "22px"
  nav-item-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "40px"
  progress-bar:
    backgroundColor: "{colors.chart-track}"
    rounded: "{rounded.pill}"
    height: "6px"
  survey-footer:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
---

# Design System: GTU ITR — Farm Carbon Survey

## Overview

**Creative North Star: "The Field Instrument"**

This is the study's own data-collection tool, built to the standard surveyors already know from ODK Collect and KoboToolbox Collect. It does not try to have a theme. A calm grey ground carries white cards with soft depth. Every question sits in its own card. Controls are large and clearly outlined, and one green marks every action, selection and bit of progress. The surveyor always knows three things: which section they are in, how much of it is done, and that their answers are saved.

The same system serves two sides. On phones, the field app is a single column with a fixed bottom action bar. On laptops, the admin panel has a light navigation drawer, tables, and research reports that print to A4. Both sides use the same tokens. The admin panel is denser but not a different style. The design rejects the generic SaaS admin template: no KPI hero tiles, no icon-tile cards, no gradients and no decorative cards. Summary figures read as labelled rows at body scale.

The sign-in screen is a deliberate, user-pinned exception (see Components → Sign-in). It does not set a pattern for any other surface.

**Key Characteristics:**
- Grey ground (#F7F8F6), white cards, 12px radius, soft two-layer shadow, no card borders.
- One green (#245C43) for primary actions, selected options, active navigation and progress.
- Pill-shaped buttons everywhere; 48px survey inputs and option rows.
- English and Gujarati at equal size and weight, side by side or stacked.
- Status shown as small tinted pills with a dot, never as colour blocks.
- Offline and saved state stated in plain words, never as an alarm.

## Colors

A restrained, green-on-grey palette: one brand green does the work, and status hues appear only as small tints.

### Primary
- **Survey Green** (#245C43): primary buttons, selected option borders and radio marks, active tab underline, active nav text, progress fill, the current-season chart bar, links. Hover deepens to #1C4A35 and press to #163B2A.
- **Green Wash** (#EAF1EC): background of the active nav pill, the bottom-nav active indicator and avatar discs.
- **Selected Tint** (#F2F7F3): background of a checked option row and the brief flash on a question you jump to.

### Secondary
- **Sage** (#6D9477): the season dot, earlier-season chart bars and the alternate horizontal-bar series. Never used for actions.

### Neutral
- **Field Ground** (#F7F8F6): page background behind all cards.
- **Surface White** (#FFFFFF): cards, top bar, drawer, bottom bar, inputs.
- **Surface Two** (#FAFBFA): table headers, read-only and disabled inputs, capture boxes, input add-ons.
- **Ink** (#25312B): all primary text; also the toast background.
- **Muted Ink** (#5F6962): secondary text, hints, metadata, table headers. This is darker than the brand's listed muted #747D76 so small text passes 4.5:1 on white. #747D76 survives only in the select chevron.
- **Line** (#E5E9E5): dividers, table rules, nested panel borders, the drawer edge.
- **Line Strong** (#D2D9D3): dashed capture boxes and table footers.
- **Control Outline** (#8C978F): outlines on every input, select, option row and secondary button (3:1 against white). Hover darkens to #66736A.

### Status
- **Success** (#2E7D4F on #E8F3EC), **Info** (#3B5E7A on #EBF1F5), **Warning** (#8A5D0B on #FBF2DE), **Error** (#B23B34 on #FBECEA). Used in status pills, notices, sync chips and section icons. Notices use the background tint with darker text and no border.

### Named Rules
**The One Green Rule.** Actions, selections and progress use #245C43 and nothing else. Sage never stands in for an action, and no second accent hue is added.

**The Outline Contrast Rule.** Any control a surveyor must find in sunlight is outlined in #8C978F or darker, never in the #E5E9E5 divider line.

## Typography

**Fonts:** Inter for Latin script and Noto Sans Gujarati for Gujarati, with system-ui as fallback. Elements marked `lang="gu"` or `.gu` switch to the Gujarati-first stack with line-height 1.65. Report formulas use a system monospace stack.

There is no display face. Hierarchy comes from size steps between 12px and 22px and from weight (400 / 500 / 600).

### Hierarchy
- **Headline** (600, 22px, 1.3, -0.01em): page titles and the survey section title. The Gujarati title beside it uses the same 22px / 600.
- **Title** (600, 17px): modal titles and summary figures in a stat row.
- **Question** (600, 16px, 1.45): question label in English, with the Gujarati line below at the same 16px / 600. Survey input text is also 16px.
- **Section title** (600, 15px): panel and card headings.
- **Body** (400, 14px; 15px under 860px): running text, table cells, buttons (at 600).
- **Small** (400, 13px; 14px under 860px): breadcrumbs, hints, progress row, sub-lines.
- **Label** (600, 12px, +0.02em): question codes (B1, B2), status pills, nav group labels, axis labels. 12px is the floor; nothing smaller ships in the app UI.

### Named Rules
**The Equal Script Rule.** Gujarati is set at the same size and weight as the English it accompanies, in questions, options and section titles. It is never a smaller grey sub-line.

**The 16px Input Rule.** Every input a surveyor types into on a phone is at least 16px, so the browser never zooms on focus.

## Layout

- **Field app (phone, under 860px):** one column. Content padding is 16px top and 14px sides, with 96px at the bottom to clear the 60px five-tab bottom navigation. Inside a survey, the top bar and bottom navigation are hidden. A sticky 56px survey bar (back, farmer name and ID, saved state) replaces them, and a fixed bottom bar holds Back and a full-width pill Next.
- **Survey (desktop):** a 268px sticky section list beside the question column (24px gap). The list collapses into an "All sections" select under 1024px.
- **Admin panel (desktop):** a 236px light drawer (64px collapsed), a 56px top bar, and content up to 1360px wide (980px for narrow pages, 1180px in the field shell), padded 24px by 28px. Under 860px the drawer slides in over a scrim.
- **Rhythm:** a 4px base. Common gaps are 8, 12, 16, 20 and 24px. Question cards stack 12px apart, and panels and grids sit 16px apart.
- **Breakpoints:** 1180px (drop tab icons and user meta), 1024px (single-column survey), 860px (phone shell, stacked tables, 44px targets), 600px (factor and key-value tables to cards), 480px (compact top bar, sign-in padding).
- **Tables on phones:** `table.data.stackable` rows become two-column labelled cards, with the title cell spanning the full width and actions pinned top-right.

## Elevation & Depth

Depth is quiet and ambient. Cards lift off the grey ground with a soft two-layer shadow instead of a border. Floating layers (menus, modals, toasts, the drawer on phones) use one stronger pop shadow.

**Shadow Vocabulary:**
- `--shadow-card` (`0 1px 2px rgba(37,49,43,.06), 0 1px 3px rgba(37,49,43,.05)`): panels, stat rows, question cards.
- `--shadow-bar` (`0 -1px 0 #E5E9E5, 0 -4px 12px rgba(37,49,43,.05)`): the survey footer action bar.
- `--shadow-pop` (`0 8px 24px rgba(25,40,32,.12), 0 1px 3px rgba(25,40,32,.08)`): menus, search results, modals, toasts, the mobile drawer.
- `--focus` (`0 0 0 3px rgba(36,92,67,.28)`): the focus ring on every focusable element.

**The No-Border Card Rule.** Top-level cards have no border. A panel nested inside another panel drops the shadow and takes a 1px #E5E9E5 border instead.

## Shapes

- **Cards and panels:** 12px radius.
- **Inputs, selects, option rows, menu items, nav links in the section list:** 8px radius.
- **Buttons, admin nav items, chips, tags, status pills, progress bars, badges:** fully rounded pill (999px).
- **Small details:** 4px for keyboard hints, report formula blocks and checkbox marks.
- Radio marks are circles. A checked radio shows a 4px inset green ring, and a checked checkbox is a filled green square with a white tick.
- Dashed borders (#D2D9D3) mean capture areas (GPS, photos) and auto-computed values only.

## Components

### Buttons
Calm and sure: one pill shape at every size.
- **Primary:** #245C43 fill, white 600 text, pill, 36px tall (44px under 860px; 48px in the survey footer), 0 16px padding. Hover #1C4A35, press #163B2A.
- **Secondary:** white fill, 1px #8C978F outline, ink text. Hover #F3F5F3, press #ECEFEC.
- **Ghost:** transparent fill and outline, muted ink text. Hover #F3F5F3.
- **Danger:** secondary button with error text, or solid #B23B34 for confirmations.
- **Sizes:** sm 30px (40px on phones), lg 44px. Icon buttons are square at the same height.
- **Disabled:** 50% opacity, no pointer events. **Focus:** the 3px green focus ring.

### Inputs and Selects
- 38px tall on desktop (44px under 860px, 48px inside question cards), 8px radius, 1px #8C978F outline, white fill.
- Hover outline #66736A. Focus outline #245C43 plus the focus ring. Invalid outline #B23B34.
- Read-only and disabled inputs use #FAFBFA. Unit add-ons (vigha · વીઘા) attach on the right in a #FAFBFA box.

### Option Rows (radio and checkbox)
The core survey control.
- One row per option, single column on phones, at least 48px tall, padded 10px 14px, 8px radius, #8C978F outline.
- A 20px mark sits on the left. The English label is above the Gujarati, both at 500 and the same size.
- Checked: #245C43 outline and #F2F7F3 fill. Keyboard focus shows the focus ring.

### Question Card
Signature component.
- White card, 12px radius, card shadow, 18px 20px padding, stacked 12px apart on the grey ground.
- Anatomy: code label (12px / 600, muted, for example "B1"), English question (16px / 600) with a red asterisk when required, Gujarati question at the same size and weight, optional help line, then the control.
- Error: a 2px #B23B34 ring around the card and the label turns red.

### Survey Bar and Progress
- The survey bar is 56px: back button, farmer name (600) above the survey ID (12px), and the saved state on the right ("Saved on this device · 04:35" with a green check).
- Progress row: "Section n of 12" (600, ink) with a required-answered count on the left and the percentage on the right, above a 6px pill bar (green fill on #EEF2EE).
- The footer action bar is white with a top shadow. On phones it is fixed to the bottom with a 48px back button and a full-width primary Next.

### Navigation
- **Admin drawer:** light, 236px wide. Nav items are 40px pills; the active item has a #EAF1EC fill, green text and weight 600. Group labels are 12px / 600 in sentence case. The review count is a green badge.
- **Field app desktop:** text tabs in the top bar with a 2px green underline on the active tab.
- **Phone bottom navigation:** five tabs, 60px tall. The active icon sits in a #EAF1EC pill indicator, and the centre "Survey" tab has a solid green pill.

### Status Pills and Chips
- Status pills are 22px tall, pill-shaped, 12px / 500, with a 6px dot in the current colour, on a tinted background: Submitted/Completed in success, Draft/In progress in info, Needs correction in warning, Not started in neutral #F0F2F0.
- Season and sync chips are 30–32px outlined pills. The sync chip turns warning or error tinted when there is a problem.

### Cards and Stat Rows
- Panels: white, 12px radius, card shadow, head 16px 20px with a divider, body 18px 20px.
- Stat rows: one card with labelled rows ("Total farmers … 48"). The label is 14px ink, the value 17px / 600 tabular, and an optional 12px sub-line sits below. On desktop the rows sit in two columns (40px gap) separated by 1px #E5E9E5 rules, with no vertical dividers. On phones there is a single column of rows.
- The "attention" panel (work sent back) uses a #FBF2DE header and #EED9AA edges.

### Tables
- Header row: #FAFBFA, 12px / 500 muted text. Cells are padded 11px 14px with #E5E9E5 rules. Numbers are right-aligned and tabular. Rows hover to #FBFCFB.

### Notices and Toasts
- Notices use the status tint with no border, a 12px radius, an icon, and 13px text in a darker shade of the status hue.
- Toasts are ink (#25312B) with white text, an 8px radius and the pop shadow, sliding up 6px over 160ms.

### Research Report
- A white page up to 900px wide, padded 44px 52px. The header has a 2px green rule. Section headings are 15px with green section numbers. Tables are bordered and compact (13px). Formulas are in a monospace block on #F5F7F5. The layout prints to A4 with all app chrome hidden. Its structure is fixed by the study and is not restyled.

### Sign-in (user-pinned exception)
The user's own design (commit 69c6907), kept on purpose. A blurred farmland photo sits under a deep-green overlay, with a frosted-glass card (white at 86%, 20px blur, 20px radius) and a #14532D → #16A34A gradient button and brand mark. Its colours (#14532D, #16A34A, #365341) and gradients belong to this screen only. They are not system tokens and must not spread to any other surface.

## Do's and Don'ts

### Do:
- **Do** put each survey question in its own white card (12px radius, card shadow) on the #F7F8F6 ground.
- **Do** use #245C43 for every primary action, selected option, active nav state and progress fill.
- **Do** make survey inputs and option rows at least 48px tall with 16px text, and every phone touch target at least 44px.
- **Do** set Gujarati at the same size and weight as the English beside it.
- **Do** keep section position ("Section n of 12"), percentage and saved state visible on every survey screen.
- **Do** outline controls in #8C978F or darker, and keep small text at #5F6962 or darker.
- **Do** show status as small tinted pills with a dot, and offline as a plain warning-tinted chip.
- **Do** show summary figures as labelled rows at body scale (17px values).

### Don't:
- **Don't** use gradients, glass or the sign-in greens (#14532D, #16A34A) anywhere except the sign-in screen.
- **Don't** build KPI hero tiles, icon-tile cards or decorative cards. This is a field instrument, not a SaaS template.
- **Don't** add a second accent colour or use Sage (#6D9477) for actions.
- **Don't** shrink Gujarati into a smaller or lighter sub-line, or truncate it.
- **Don't** put borders on top-level cards. Borders are for nested panels and dividers only.
- **Don't** mix button shapes. Every button is a pill.
- **Don't** set any app UI text below 12px.
- **Don't** add uppercase tracked eyebrow labels above titles. Nav group labels are sentence case.
