# GTU ITR — Farm Carbon Survey

A bilingual (English / Gujarati) platform by GTU ITR for farm-level carbon surveys in Mehsana district: farmer registry, a guided 76-question survey in 12 sections, tree inventory, emission reports and analytics.

## Run it

Open `index.html` in Chrome or Edge. No build step or server is needed.

### Deploy (GitHub Pages)

The app is static files with no build step, and `assets/js/config.js` already points at the project's Supabase server, so a deployed copy opens the real sign-in.

1. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`, **Save**.
2. After a minute the app is live at `https://hirenjoshi07.github.io/Farm-Carbon-Survey/`. Open it once on each phone while online, then use Chrome's **Add to Home screen / Install app**; after that it opens and works with no signal.
3. Every later push to `main` redeploys. Bump `VERSION` in `sw.js` with each release so phones drop the old cache (they also check the network first, falling back to the saved copy after 3.5 s on weak signal).

Before the first field day:

- Run `supabase/fix-2026-12-16-admin-guard.sql` once in Supabase → SQL Editor (security fix for the admin-only functions; `schema.sql` already includes it).
- Supabase → Authentication → Sign In / Providers: turn off **Allow new users to sign up**. Accounts are created by the administrator in **User Management**.
- Confirm the emission factors marked **Assumption** in Settings.

Any other static HTTPS host (the institution's web server, Netlify) works the same way: copy the folder, keep the paths. Opening `index.html` straight from disk also works, but without the offline cache. Without a server configured, the app runs in demonstration mode with sample data.

## Project layout

```
index.html                  shell and script order
manifest.webmanifest        install metadata (name, icon, colours)
sw.js                       offline cache (service worker)
supabase/schema.sql         database tables, permissions and photo storage
assets/css/app.css          design tokens, components, responsive and print styles
assets/js/
  icons.js                  single stroke icon set
  i18n.js                   interface language (Gujarati dictionary)
  ui.js                     formatting, toasts, dialogs, menus, table helpers
  questionnaire.js          the questionnaire — data only
  calc.js                   emission and sink calculations + factor references
  seed.js                   demonstration data
  store.js                  storage (localStorage) and survey engine
  photos.js                 photo storage (IndexedDB)
  sync.js                   Supabase sync (offline-first)
  config.js                 server URL and public key for hosted deployments
  charts.js                 bar/column charts with table view and tooltips
  pages/*.js                one file per area (dashboard, review, field, farmers, survey, records, reports, admin)
  app.js                    router, navigation, sign-in
```

## Two sides: admin panel and field app

The app has two separate interfaces, chosen by the signed-in account's role.

| | **Field app** (surveyors) | **Admin panel** (administrators, researchers) |
|---|---|---|
| Layout | Light top tabs on desktop, bottom tabs on phones | Dark sidebar console |
| Start page | **Home**: surveys sent back for correction (with the reviewer's note), drafts to continue, farmers still to visit this season, recent submissions | **Dashboard**: season figures, emissions and sinks, survey progress |
| Pages | Home, New survey, My surveys (own surveys only), Farmers, Profile | Dashboard, Review queue, Farmers, Survey records, Tree inventory, Emission reports, Analytics, User management (administrators only), Settings |
| Data out | Profile → **Download my work as a file**, when there is no server | Settings → Data management → merge files from phones |

**Review workflow.** A surveyor submits a survey and it appears in the admin panel's **Review queue**, with surveys flagged by data checks listed first. The reviewer opens the answers and either marks the survey as reviewed or requests a correction for a section, with a note. A survey sent back shows at the top of the surveyor's Home. When it is resubmitted, it returns to the queue.

**Sign-in.** In the prototype, the sign-in screen asks whether you are opening the **Field app** or the **Admin panel** and lists the matching accounts. With Supabase there is a single email and password form, and the account's role decides which side opens. Pages of the other side are redirected: a surveyor following a link to Settings lands on Profile.

## The questionnaire

`assets/js/questionnaire.js` holds the project questionnaire (*Mehsana Farm Carbon Survey – Questionnaire & Emission Factors*): sections A–L, 76 questions, as plain data — code, English and Gujarati text, input type, unit, help, required flag, conditions (`showIf`) and soft checks (`warn`). The screens, review page, paper form and progress tracking all follow from it.

- **Who is asked what.** A9 (respondent type) decides the sections: crop, fertiliser, irrigation, machinery, residue and soil sections only for owner-cultivators or tenants; livestock only for livestock owners. If consent (A10) is No, the survey stops after Section 1 and can be submitted as a refusal.
- **Per-crop fertiliser.** Section D is answered once for each crop recorded in Section C; the answers are stored with that crop.
- **Repeat visits.** Farmer IDs are `TALUKA-VILLAGE-001` (e.g. `MEH-LAN-004`) and stay the same on every visit, so trees and soil can be compared season to season.

Keep question IDs stable once fieldwork starts: saved answers and `calc.js` use them (A4, A9, A10, B1, B2, B5, C1–C6, D1–D8, E1–E7, F1–F4, G1–G3, H1–H7, I1–I5, J1, J3, J5, J6, J8, K1–K3).

## Data-quality checks

`assets/js/quality.js` flags answers that are probably entry mistakes, without blocking submission. It checks:

- A4 season different from the survey's season
- cultivated + fallow area larger than land owned (non-tenants); crop areas not adding up to B2
- yield far from typical (man per vigha), usually a unit mix-up
- nitrogen above about 350 kg N/ha for a crop
- bill units far above what the pump could use (E5 vs E2–E4)
- unusually high tractor diesel per vigha
- dung use (H11) contradicting FYM (D7), dung cakes (I3) or the biogas plant (H12); biogas cooking (I4) without a plant
- implausible tree size, or girth smaller than at the last visit
- soil input level (K2) contradicting manure, green manure or residue answers

Surveyors see these checks on the section and review pages. Researchers can filter **Survey Records → Has data checks**, and reports list them as data-quality notes. Thresholds and typical yields are at the top of the file.

## Paper form

**New Survey → Paper form** prints a bilingual A4 questionnaire generated from `questionnaire.js`, as a fallback when a phone is unavailable. It includes the crop table (with paddy-only columns), a per-crop fertiliser table, the tree table, code lists and notes on which sections depend on respondent type.

## Calculations

`calc.js` follows the questionnaire's *Factor code(s)* and *How the app converts the answer* columns exactly (UREA 3.271, DAP 0.993, EF_NSYN 5.518, FYM 29.67, ELEC 0.727, DIESEL 2.66, BURN 75.3, ENT_/MAN_ livestock factors, LPG, WOOD, DUNGCAKE, Chave allometry, FLU 0.58, SOC_D 20 …). Results are **per season**; livestock and daily household fuel are pro-rated by season length.

- **Tree sink** = (CO₂ per tree this visit − CO₂ per tree last visit) × number of trees, using the same tagged trees. A farm's first visit is the baseline (no sink). Trees cut count their whole stock as an emission.
- **Soil sink** uses the area cultivated this season (B2), baseline conventional tillage + medium input, credited only up to 20 years of practice.
- **Solar generation** (I5) and biogas cooking are reported as co-benefits, not subtracted.

Every factor is editable in **Settings → Emission factors**, shown with its code and source; reports mark changed values.

**Values to confirm.** The project table names these codes but gives no value, so the app uses marked assumptions until the team confirms them: residue burnt per hectare (`RES_*`), wood densities (`RHO_*`), reference soil carbon by soil type (`SOC_REF_*`), and season lengths (`DAYS_*`: Rabi 151, Summer 61, Kharif 153). Settings lists them in a warning box. Other interpretations to confirm: a farm pond is treated as a pumped source; E6 always divides the pump emission among sharing farmers.

Results are indicative Tier 1 estimates, not carbon-credit verification.

## Collecting data from several phones (no server)

1. Each surveyor opens **Settings → Export all data** and sends the file (WhatsApp, email, USB) to the coordinator.
2. The coordinator, signed in as an administrator or researcher, opens **Settings → Merge data from other devices** and selects all the files at once.
3. A summary lists what was added or updated, any farmer or survey IDs that had to be renumbered, and any farmer who now has two surveys in the same season, so one can be deleted.

Farmers are matched by mobile number. Surveys are matched by their own record identity, so merging the same file twice changes nothing and a newer copy of a draft replaces the older one. Merging never deletes anything.

## Connecting to Supabase (sync between phones)

The app works fully offline on each phone. Connected to a Supabase project, every phone syncs with one shared database: changes queue on the phone and upload when there is signal; other phones' changes download at start-up, when the signal returns, after edits and every few minutes. The chip in the top bar shows the state ("Synced 10:42", "3 waiting", "Sign in to sync") and syncs on tap.

**One-time setup (administrator)**

1. Create a project at supabase.com (region: Mumbai).
2. SQL Editor → New query → paste `supabase/schema.sql` → Run.
3. Authentication → Users → Add user: create your own account (email + password, tick **Auto Confirm User**). Then run
   `update public.profiles set role = 'admin', active = true where email = 'you@your-institution.edu';`
4. Authentication → Sign In / Providers: turn off **Allow new users to sign up**. The publishable key is public, so this stops strangers from registering. Any account that does get created starts **inactive** and sees no data until an administrator activates it.
5. Project Settings → API: copy the **Project URL** and the **anon / publishable** key. Never use the `service_role` or secret key in the app.
6. Either put both in `assets/js/config.js` before hosting (every phone is then connected automatically), or enter them on a device in **Settings → Server connection**.
7. Add team members the same way (Authentication → Users → Add user). After the next sync they appear in **User Management** as inactive surveyors: choose **Reactivate**, and change the role if needed.

**How conflicts are handled**

- Farmer and survey IDs are checked by the server. If two phones created the same ID offline, the second is renumbered (e.g. `MEH-LAN-003 → MEH-LAN-004`) and the surveyor is told.
- The same farmer registered on two phones (same mobile number) is joined into one record.
- If two people edit the same survey, the later edit wins on every phone.
- Changes a role may not make (a surveyor editing someone else's survey) are refused and the phone returns to the server copy.
- Photos upload to private storage and download on other phones when first viewed.
- Demonstration data is never uploaded; it is removed when a device connects.

Without a server, **Settings → Export all data** and **Merge data from other devices** move data between phones by file, as described above.
## PDF reports

**Export PDF** opens the browser print dialog with an A4 print stylesheet; choose *Save as PDF*.
