# Herdr Paseo

Herdr’s normal tabs and terminals sit beside a dark Workspaces sidebar inspired by Paseo. See what is running, what needs review, and which machine each session lives on without leaving the window.

![Herdr Paseo — fictional demo sessions](preview.png)

## What you see

At the left, a 342 px sidebar starts with Herdr’s native controls, then a compact Workspaces heading and sliders button. Each row has a 16 px colored project initial, a one-line title, an optional line of project/branch/host metadata, and a right-aligned activity time. The selected row sits on a rounded `#272729` highlight against `#141416`. The dark menu has two 196 px panels with checkmarks for the current choices. Native tabs, active terminal panes, and optional Files/Changes sit to the right.

## How it behaves

The default Status grouping shows Needs input for blocked agents, Ready to review for unread completions, Working for active agents, and Done for idle agents. Click a heading to fold it. After seven rows, previously hidden idle rows can be shown with **Show more**; active rows and the selected row stay visible in their open group. Click a session to focus its existing terminal.

Open the sliders menu to group by status or project, use the session title or a branch name, toggle individual metadata fields, and filter by any number of hosts or projects. Hover a category or use the arrow keys to open its submenu; click or press Enter to select, Escape to close. The background toggle includes agents on settled tabs. Filters and display choices stay on the current computer.

## Built from

`layouts/herdr-paseo.json` defines a sidebar and native sheet-style workspace; `themes/herdr-paseo.json` supplies the palette. The layout binds the shipped `sheet-side`, `sheet-tabs`, `sheet-pane`, `files`, and `changes` mods, and uses `mods/herdr-paseo` for Workspaces. `main.js` renders rows, `model.js` maps `agents()`, `spaces()`, `panes()` and `focused()` into groups, and `display.js` draws the menu overlay and stores its preferences with `shared`/`setShared`. The sidebar calls Herdr’s `agent.focus` (and `pane.zoom` if needed); it never starts processes or contacts the network. The preview uses fictional sessions.

## Watch out

`Project` keys combine machine and working-directory path; they are not Git repository identities. Branches and timestamps stay absent if the native model has none, and branch-title mode falls back to the session title. Done means idle, not successful. The background toggle maps to Herdr’s settled tabs, not Paseo’s background flag. No T3, Paseo daemon, or custom shortcuts are required.

## Done when

- `herdr-app check` passes and the Herdr Paseo layout loads without errors on Herdr Desktop 0.1.20.
- Switching to Project groups, hiding activity times, and combining Host and Project filters all change the same live list.
- Clicking a remote session focuses its existing terminal; reopening the menu keeps the display preferences.
