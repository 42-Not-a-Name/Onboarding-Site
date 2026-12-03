# Visual declutter for LeadQuest

Start with Home and the shared navigation. Give the next activity the strongest visual weight, use quiet rows for secondary information, and save the illustrated office for the simulation. See [deAI.md](deAI.md) for the broader product backlog.

## What the research suggests

- **Cut repeated template patterns first.** A self-published comparison of 247 selected websites found repeated card grids, small uppercase labels, and pill badges above hero titles more often in its AI-builder group. The sample came from builder showcases and a mixed comparison group, so use it as inspiration for what to inspect. In LeadQuest, start with the repeated `.upper` labels, reward chips, tinted icon tiles, and equal-weight KPI cards. [Plagio’s site comparison and methodology](https://plagio.dev/blog/ai-design-tells-measured)
- **Group related items with spacing.** Bring headings closer to the content they introduce and leave a larger gap between sections. Use borders where a boundary helps, such as around a modal or between adjacent results. [Nielsen Norman Group on visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)
- **Use cards for independent previews.** A scenario preview is a good candidate because it opens a distinct piece of content. Resource totals, topic progress, and settings are easier to scan in aligned rows. [U.S. Web Design System on cards](https://designsystem.digital.gov/components/card/)
- **Give the primary action a clear visual lead.** Start or Resume should carry the strongest treatment. Use a quieter button or a visible text link for secondary actions. [GOV.UK Design System on buttons](https://design-system.service.gov.uk/components/button/)
- **Use the identity already specific to LeadQuest.** Škoda’s published identity pairs Emerald and Electric Green. Try a flat emerald shell, a quieter content surface, and Electric Green for the primary action. Keep the isometric office because learners explore it. Retire the generic dashboard landscape. [Škoda’s brand announcement](https://www.skoda-storyboard.com/en/press-kits/skoda-explore-more-press-kit/ready-for-the-future-skoda-auto-presents-new-brand-appearance/), [project design references](docs/design-references.md)

## First pass · Home and navigation

| Where | Visual change |
| --- | --- |
| Dashboard heading | Remove the small uppercase breadcrumb line and adjacent depth and rank pills. Align the heading, activity title, and action on the same left edge. |
| Continue panel | Remove `.lq-facets` and `.lq-landscape`, and let the existing content determine the panel height. Give the activity title the strongest weight. Format the type and duration as a plain metadata line. |
| KPI strip | Replace the four equally prominent tiles with a single quiet progress line under the main activity. Put the detailed metrics together on the existing progress or achievements screen. |
| Next simulation | Use a flat text section with a short requirements list. Align labels and values and use one status treatment. Remove the tinted controller tile and repeated reward treatment. |
| Below the fold | Flatten the topic list and recent achievements into rows or short links to their existing pages. Put weekly activity alongside the other detailed metrics. |
| Sidebar | Present the wordmark and LeadQuest name as one compact group. Drop the Workspace kicker, quiet the avatar area, and use a subtle active-row fill with a clear label. |
| Top bar | Keep navigation and utilities visually dominant. Take repeat resource pills, the completion ring, and XP out of the persistent bar once their values are visible in the relevant views. Remove the backdrop blur if a solid background separates it clearly from the page. |

[Dashboard](frontend/src/Dashboard.jsx), [shared shell](frontend/src/main.jsx), [brand styles](frontend/src/brand.css), [base styles](src/web/css/app.css)

## Second pass · Give each screen its own useful shape

- [ ] **Journey map:** Keep zoom and fit controls together. Tuck the legend by the map controls and give the minimap a quieter frame. Reserve a strong outline for the current or selected node and stop continuous pulsing on secondary elements. Keep locked nodes and labels readable. [Journey view](src/web/js/views/journey.js)
- [ ] **Library:** Make search the most prominent control. Place topic and format filters on the line below or beside it when space permits. Present results as divided rows with one title and an aligned metadata line. [Library view](src/web/js/views/pages.js)
- [ ] **Lessons:** Align title, content, and transcript to one reading column. Quiet the XP and resource chips. On audio lessons, keep the controls close to the transcript and shrink the decorative cover art. [Mission view](src/web/js/views/mission.js)
- [ ] **Onboarding:** Use a single readable form column. Make survey options compact radio or checkbox rows with a clear selection state. Reduce mascot scale and keep the step indicator small but legible. [Onboarding view](src/web/js/views/onboarding.js)
- [ ] **Simulations:** Concentrate visual richness in the office scene. Use a flat surface for dialogue and one consistent meter style. On narrow screens, give the current dialogue and choices the prominent position. Keep the controls and resource values legible when they wrap. [Simulation view](src/web/js/views/sim.js)
- [ ] **Debrief:** Put the verdict and key feedback on one simple surface. Give the radar and full timeline a quieter details section. Keep the primary follow-up action visible near the feedback. [Simulation review](src/web/js/views/sim.js)
- [ ] **Mentor:** Use one heading and one avatar treatment for the screen. Quiet repeated message avatars, source-chip borders, and suggested prompt outlines. Give the composer a clear edge and the send control a distinct state. [Mentor view](frontend/src/Mentor.jsx)
- [ ] **Progress and Settings:** Group related counts and preferences under ordinary headings. Use shared row alignment and dividers. Reserve badge art for achievements where it carries meaning. [Supporting pages](src/web/js/views/pages.js)

## Shared styling decisions to try

- [ ] **Typography.** Start with the existing font stack, a 30–36 px page heading, 20–24 px section headings, and 16 px reading text. Use left alignment for prose and a reading width around 65 characters for lessons and debriefs. Treat the sizes as prototype targets. [U.S. Web Design System on typography](https://designsystem.digital.gov/components/typography/)
- [ ] **Spacing.** Try 8 px between related elements, 16 px within groups, and 24–32 px between sections. Use the same left edge across headings, rows, and links. Review spacing on content-heavy screens before applying it globally. [Nielsen Norman Group on proximity and grouping](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)
- [ ] **Surfaces.** Start with a page background and one raised surface for overlays or genuinely separate content. Try an 8 px control radius and a 12 px panel radius. Keep shadows for overlays that need to read as being above the page.
- [ ] **Labels and icons.** Use chips for selectable filters and statuses that need to stand out. Use plain text for dates, times, formats, and most values. Remove icons that merely repeat adjacent headings and retain familiar control and status icons.
- [ ] **States and movement.** Give hover, focus, selected, and pressed states distinct treatments. Pair functional colors with a label or shape. Stop ambient glow and pulsing. Use motion for a change the learner initiated and check reduced-motion behavior. [WCAG 2.2 on color, contrast, and focus](https://www.w3.org/TR/WCAG22/)

## Visual review after implementation

- [ ] Compare before and after at the same viewport and with the same learner progress. Scale screenshots down to thumbnail size and see whether the next activity and its action draw the eye first.
- [ ] Test at 320, 390, 768, and 1440 CSS pixels with English and Czech labels. Check long titles, wrapping metadata, and the space consumed by sticky navigation.
- [ ] Check reflow, text and control contrast, visible keyboard focus, and comfortable tap areas. Aim for 44 px touch controls where the layout allows. WCAG 2.2 AA sets a 24 px minimum with exceptions. [WCAG 2.2 on reflow](https://www.w3.org/TR/WCAG22/#reflow), [target size](https://www.w3.org/TR/WCAG22/#target-size-minimum)
- [ ] Show someone the revised Home and simulation screens. Ask them to point to the next action and identify what is available, selected, or locked. Use their answers to decide which elements still compete for attention.

The proposed edits come from the project source. Validate visual hierarchy and responsive behavior in the browser after applying them.
