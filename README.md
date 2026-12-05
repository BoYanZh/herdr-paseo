# Herdr Paseo

A standalone [Herdr Desktop](https://herdr.dev/) layout and dark theme modeled on the Workspaces sidebar in [Paseo v0.19.1](https://github.com/getpaseo/paseo/tree/v0.19.1/packages/app/src/components/sidebar). It does not require T3 or Paseo to be installed. Tabs, terminals, and the Files/Changes panel use Herdr's built-in components.

![Herdr Paseo with fictional demo workspaces](preview.png)

## Install

Requires Herdr Desktop 0.1.20 or later. Copy these entries into the corresponding directories under Herdr's app config (`~/.config/herdr-app`, or `%USERPROFILE%\.config\herdr-app` on Windows; `HERDR_APP_HOME` overrides it):

| From this repo | Into the config directory |
| --- | --- |
| `layouts/herdr-paseo.json` | `layouts/` |
| `themes/herdr-paseo.json` | `themes/` |
| `mods/herdr-paseo/` | `mods/` |

Copy the mod and theme before the layout. In Herdr, select **Herdr Paseo** in the layout picker, or run `herdr-app do layout.switch --name herdr-paseo`. On Windows, use `herdr-app.exe`. To switch back, use Herdr's layout picker. No keys or existing layouts are overwritten.

## Workspaces

- Click a row to focus the existing agent terminal, including sessions on remote machines.
- The sliders button opens **Grouping** (Project or Status), **Title** (title or branch), **Show** (project, branch, host, last activity), and multi-select **Host** and **Project** filters. **Show background** includes tabs put away with Herdr’s Settle command; there is no separate Paseo background-workspace flag. Preferences stay on this computer. The command palette can also open **Paseo: Display preferences**.
- Project grouping uses the host and working-directory path Herdr reports, not a Git-root lookup. Branch title falls back to the session title when no branch is reported. Paseo-only PR, CI, service, and label controls are not shown.
- **Needs input**, **Ready to review**, and **Working** show blocked, unread-finished, and running agents. **Done** lists idle agents, not necessarily successful runs. It starts with seven rows; **Show more** reveals the rest. The selected row stays visible when the list is shortened.
- Relative timestamps use Herdr's own status data. If an older Core did not report a timestamp and Herdr has not seen a change, the field stays blank.
- The sidebar reads Herdr model data, saves its own display preferences, and focuses existing terminals. It makes no network requests, runs no subprocesses, and does not read terminal output or alter Core/relay settings.
