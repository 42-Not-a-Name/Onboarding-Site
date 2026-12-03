# Make LeadQuest feel more human

A prioritized backlog for the learner experience, with a short admin pass. LeadQuest already has concrete workplace situations to work with: taking over a team, handling a difficult conversation, and planning vacation coverage. Bring those situations forward. The home screen currently leads with a greeting, rank, level, XP, completion, and mission count before the learner reaches their next task.

This review covers the React shell, the screens it shares with the original frontend, the English and Czech strings, and the coaching prompts. Headless browsers failed to launch in this environment, so layout and interaction findings come from the source. The checks at the end identify what to verify in a browser.

**P0** is the first pass. **P1** covers individual screens. **P2** covers changes to game rules or implementation that benefit from a separate decision or measurement.

## P0 · Put the work first on Home

Reviewed in [Dashboard.jsx](frontend/src/Dashboard.jsx) and [main.jsx](frontend/src/main.jsx).

- [ ] Rename “Command Center” to “Home” and match the mobile label. Drop the “Workspace” label above the sidebar links.
- [ ] Put the next task immediately below the page heading. Use its title, estimated time, one sentence about what the learner will do, and one main action.
- [ ] Replace “Ready for your next challenge?” with the next task itself. A short “Welcome back, Alex” is enough if the greeting stays.
- [ ] Use verbs that match the task and state: “Read lesson,” “Resume simulation,” or “Start simulation.” Reserve “Continue” for a clear return to something in progress.
- [ ] Replace the four KPI cards with one compact progress line, such as “3 of 10 required activities complete.” Use the actual required activity count and keep the label explicit.
- [ ] Move total XP, rank, level, minutes learned, weekly activity, and badge previews to Progress. Remove the duplicated rank bar from the sidebar and the mirrored totals from the top bar.
- [ ] Combine the next simulation card, resource bars, and dashboard Mentor recommendation into one readiness summary. Keep the specific missing requirement and a direct link to an activity that helps.
- [ ] Show the simulation’s start action once when it is ready. Put the full checklist and cap information in simulation details where they can answer a question.
- [ ] Replace the dashboard’s all-topics list and upcoming-milestone card with one “See learning plan” link. The plan already holds the detailed topic progression.
- [ ] Drop the landscape, facets, and minimum-height hero treatment from Home. Test the next action at the top of a small laptop and phone viewport before adding decorative elements back.

## P0 · Shorten the first visit and simplify navigation

Reviewed in [onboarding.js](src/web/js/views/onboarding.js), [main.jsx](frontend/src/main.jsx), and [i18n.js](src/web/js/i18n.js).

- [ ] Give learners a direct “Start learning” path. Move the current seven-step questionnaire into optional personalization, with defaults that produce a valid learning plan.
- [ ] Start optional personalization with one practical question, such as “What would help this week?” Move department, six skill ratings, and format preference behind “Edit recommendations.”
- [ ] Allow the name to be skipped and explain local progress storage once, near setup. Let learners revisit personalization without sending them through the welcome flow again.
- [ ] Make the three-topic limit visible. Preserve the learner’s existing selections when they click a fourth and tell them how to swap one.
- [ ] Stop auto-launching the 13-stop spotlight tour. Offer a short tour from Help or Settings and introduce simulation controls when a learner starts a simulation.
- [ ] Make Home, Learning plan, Simulations, and Library the main destinations. Give workplace tasks a section in the plan, and make Progress and Settings easy to reach from the profile.
- [ ] Give Library a direct path on phones. It currently sits behind the profile dialog while Badges gets a bottom navigation slot.
- [ ] Use one clear product mark and one readable brand treatment. Simplify the stacked Škoda wordmark, LeadQuest mark, subtitle, and sidebar divider.
- [ ] Make the language switch easy to find on phones, where the top-bar switch is hidden at narrow widths. Use the actual language names in the menu.
- [ ] Keep one place for demo shortcuts and admin access. Group them under Settings, apart from everyday preferences.

## P0 · Edit the language and calm the visual system

Reviewed in [i18n.js](src/web/js/i18n.js), [brand.css](frontend/src/brand.css), and [app.css](src/web/css/app.css).

- [ ] Pick one term for each concept. Try “Learning plan” for “My Journey,” “Stage” for “Depth,” and “Workplace tasks” for “Real-Life Missions.” Use “lesson,” “quiz,” and “simulation” for the things people open.
- [ ] Make labels say what happens. Try “See what you need” for a locked simulation and “Find a lesson that builds Budget” in the targeted view.
- [ ] Replace generic praise, repeated welcomes, and motivational slogans with context. “You can now practise your first team meeting” explains an unlock.
- [ ] Put time, format, and optional status on one quiet line where they help a decision. Show rewards and other metadata in the detail view when relevant.
- [ ] Use sentence case for section labels. Remove upper-case kickers where the following heading already tells the reader where they are.
- [ ] Reserve electric green fills for the primary action and strong keyboard focus. Use one quieter highlight for navigation and plain labelled states for completion or locking.
- [ ] Use flat rows or dividers for related information. Save bordered cards for standalone items, and remove nested borders, extra shadows, and decorative icon tiles where they add no meaning.
- [ ] Set readable defaults across both frontend stylesheets. Raise essential helper text, labels, and lock reasons above the current tiny styling. Check contrast and wrapping for longer Czech labels.
- [ ] Use one layout width for reading and a wider canvas where the simulation needs it. On phones, move information down the page before shrinking text.
- [ ] Turn routine reward overlays into a brief inline completion message. Save celebration for meaningful unlocks and respect both the OS motion preference and app setting.
- [ ] Edit the Czech version as product copy. Choose a consistent register and read full screens aloud, including greetings, errors, button labels, and simulated dialogue.
- [ ] Keep “the rubber duck has approved this message” in Settings → About as the small sign-off.

## P1 · Make the learning plan and library easy to scan

Reviewed in [journey.js](src/web/js/views/journey.js) and [pages.js](src/web/js/views/pages.js).

- [ ] Make a list of stages and topics the default learning plan on desktop and mobile. Offer the existing interactive map as another view with the same destinations.
- [ ] Expand the current stage by default and put later stages below it. Show which simulation opens the next stage.
- [ ] Give each row a title, format, time, and an explicit state such as “Available,” “In progress,” or “Done.” Label optional work where it appears.
- [ ] Put the lock reason and next step together. State how many topic activities remain or name the resource shortfall, then link to a useful activity.
- [ ] Keep resource targeting available from a readiness link or an optional filter. Use a single status key if the map needs one.
- [ ] In Library, put search and frequently needed policies or contacts first. Group formats and topics into compact filters. Offer “Clear filters” when results are empty.
- [ ] Use simple result rows. Make a result predictable by labelling what opens, the source language, and whether it is always available or part of a locked lesson.
- [ ] Distinguish references that learners can open from entries that only tell them where to look. Label fictional contacts and mock policy examples so they cannot be mistaken for current company instructions.
- [ ] Let workplace tasks read like assignments a manager would give. Lead with the action, such as “Book a first meeting with your HR Business Partner,” and keep the optional note and completion action close together.

## P1 · Get learners into the material faster

Reviewed in [mission.js](src/web/js/views/mission.js) and [new-leader.json](config/journeys/new-leader.json).

- [ ] Put the learning objective and main activity ahead of reward chips and status panels. Describe outcomes in practical terms, such as “Prepare two questions for your first team meeting.”
- [ ] Present short articles as readable pages. Review the current requirement to open every accordion section before completion. Use a meaningful check or a clear completion action where opening every panel adds no learning value.
- [ ] Edit slide bullets and narration into a single readable presentation where they overlap. Keep the original material available when it provides useful detail.
- [ ] Label browser-narrated material “Narrated slides” or “Audio lesson” as appropriate. Show English audio or transcript availability beside the play control in Czech.
- [ ] Keep a transcript easy to reach and allow reading it as an equivalent path where playback is optional. Verify that progress and completion work for that path.
- [ ] Make quiz feedback explain a choice and point to the relevant section. Put the XP amount below the explanation.
- [ ] Give reflection prompts a clear, small task. For example, “Write the first sentence you would use to bring up the missed handover.” Explain where any saved note lives.
- [ ] When lesson assets are missing, show a calm learner-facing message and a way back to available work. Put setup commands in project documentation or admin diagnostics.

## P1 · Give the simulation room to breathe

Reviewed in [pages.js](src/web/js/views/pages.js), [sim.js](src/web/js/views/sim.js), and [first-week.json](config/simulations/first-week.json).

- [ ] Use plain scenario previews with a situation, time estimate, and status. Remove the dashed “More simulations soon” card so the three authored scenarios are easier to scan.
- [ ] Start briefings with the decision the learner faces. For Week One, try “Yesterday you were part of the team. Today you lead it. What do you say at your first meeting?”
- [ ] Show new, saved, and completed attempts with clear verbs. Put “Resume” first when an attempt is saved and keep restarting secondary.
- [ ] On phones, put the current dialogue and choices before the office illustration. Keep the office scene available for exploration.
- [ ] Give every relevant scene hotspot a labelled text action alongside the dialogue. Make inbox and policy materials easy to reach when a decision calls for them.
- [ ] Keep choices prominent and consequences close to the relevant reply. Reduce attention spent on persistent meter movement and repeated status indicators.
- [ ] On the results page, lead with the outcome, one choice that helped, and one alternative to try. Place the next action beside the feedback, ahead of the long decision history.
- [ ] Fold full decision history, meter deltas, and the competency radar behind “See decision details.” Label scores as specific to this fictional attempt.
- [ ] Explain the actual retry consequences close to “Try again.” State what was kept and any applied resource loss together, including when a configured penalty had no effect at the floor.
- [ ] Give “Discuss this with the AI mentor” secondary weight. Prefill an editable question so the learner can decide what to send.

## P1 · Make coaching specific and transparent

Reviewed in [Mentor.jsx](frontend/src/Mentor.jsx), [ai.py](src/ai.py), [mentor.md](config/prompts/mentor.md), and [review.md](config/prompts/review.md).

- [ ] Use one “AI mentor” heading and one explanation of what it can do. Remove the duplicate heading, progress percentage in the greeting, and repeated mascot artwork in the chat.
- [ ] Offer two or three questions tied to the current stage. “How do I open a conversation about missed handovers?” gives the learner more to work with than a generic coaching invitation.
- [ ] Put “Send” on the main button. Give “Clear chat” and technical model status a quieter place in the interface.
- [ ] Label the response source based on what actually produced the answer. Use wording such as “From your learning materials” for retrieval and “AI-generated” for model output. The current header reflects server configuration, which can differ from an individual response after fallback.
- [ ] Show source links with specific titles and sections where available. Make their destinations work for a learner who has yet to unlock the course that supplied the excerpt.
- [ ] Make the input hint concrete and compact. For example, “Describe the situation without names.” Keep the HR handoff when a policy answer needs confirmation.
- [ ] Edit the prompt and fallback templates together. Lead with a usable answer or sample wording, give a short reason, then link to the source. Avoid generic congratulations and advice lists that repeat the question.
- [ ] Render authored simulation feedback as soon as the review opens. Offer optional AI follow-up from that baseline and make waiting for it independent of continuing the journey.
- [ ] Anchor debriefs to a recorded choice and its consequence. Replace generic “You demonstrated strong communication skills” with usable feedback such as “You met with both colleagues separately, so each could explain what happened before the joint meeting.”

## P2 · Review mechanics and delivery after the cleanup

- [ ] Decide whether XP, rank, level, badges, and streaks each serve a distinct purpose. Test a Progress screen led by completed topics and unlocked practice before removing any stored progression fields. [state.js](src/web/js/state.js)
- [ ] Revisit resource caps, depth multipliers, and penalties if learners still need a tour to understand them. A candidate is one clear simulation checklist plus consequence meters inside the scenario. Treat this as a game balance change and check saved progress. [state.js](src/web/js/state.js)
- [ ] Separate repeated practice from gate advancement if penalties discourage retries. Decide when a practice attempt affects persistent resources and test that rule alongside first-pass unlocks. [state.js](src/web/js/state.js)
- [ ] Simplify the admin editor around “Edit draft,” “Preview,” and “Publish.” Surface missing Czech content next to the relevant field. Keep raw scenario JSON, XP tuning, and analytics in their existing specialist views. [admin.js](src/web/js/views/admin.js)
- [ ] Measure load separately from visual density. Inspect the built entry bundle and bootstrap payload first. Consider loading admin and the map engine on demand if measurements show a benefit. [main.jsx](frontend/src/main.jsx), [server.py](src/server.py)
- [ ] As screens change, align shared buttons, spacing, and typography across React and the legacy views. Check both the built app and the Python fallback before removing a shared style. [brand.css](frontend/src/brand.css), [app.css](src/web/css/app.css)

## Checks for the first pass

- [ ] From a fresh browser, find and start the first activity without completing a questionnaire or a tour.
- [ ] From saved progress, find the next activity and explain why it is recommended. Test a locked simulation, a ready simulation, a saved attempt, and the all-done state.
- [ ] Find a policy or contact directly from a phone without going through a lesson or asking chat.
- [ ] Check Home, the learning plan, a lesson, and the simulation at 320, 390, 768, and 1440 CSS pixels in English and Czech, including long names and titles. Check overflow, tap targets, text contrast, sticky bars, and 200% zoom.
- [ ] Use keyboard navigation through onboarding, the map alternative, simulation choices, and dialogs. Confirm focus stays visible, dialogs return it to the opener, and statuses are understandable without color.
- [ ] Check lesson completion using the transcript, simulation feedback with AI unavailable, and a failed retry with an applied penalty. Verify progression survives refresh.
- [ ] Ask a teammate to find the next task, a lock reason, and a policy without coaching. Use the places they hesitate to choose the next cuts.
