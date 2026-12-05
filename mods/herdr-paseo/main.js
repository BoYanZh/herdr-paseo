import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, focused, layout, machines, nextCommand, openOverlay, panes, props, run, settings, spaces, theme, window } from "herdr";
import { clearFilters, DisplayMenu, displayState, MENU_HEIGHT, MENU_WIDTH, PANEL_WIDTH } from "./display.js";
import { filterChoices, groupedRows, relativeTime, tileColor, workspaceRows } from "./model.js";

const MOD = "herdr-paseo";

function colors() {
  const native = theme();
  return {
    background: native.chrome, selected: native.selected, hover: native.hover, title: native.foreground,
    muted: native.muted, dim: native.dim, working: native.working, blocked: native.blocked, review: native.done,
  };
}

function icon(name, size, color) {
  return svg(`mods/${MOD}/icons/${name}.svg`).size(size).flex_none().text_color(color);
}

function label(value, size, color) {
  return div().text_size(size).text_color(color).whitespace_nowrap().child(value);
}

function button(element, id, title, colors, handler) {
  return element.id(id).cursor_pointer().role("button").accessibility_label(title)
    .hover((style) => style.bg(colors.hover)).on_click(handler);
}

function openAgent(row) {
  const livePanes = panes();
  const target = livePanes.find((pane) => pane.pane === row.pane && pane.terminal === row.id);
  if (!target) return;
  if (!target.zoomed && livePanes.some((pane) => pane.tab === target.tab && pane.zoomed)) {
    run("pane.zoom", { pane: target.pane });
  }
  run("agent.focus", { terminal: row.id });
}

function workspaceRow(row, palette, now, prefs) {
  const background = row.selected ? palette.selected : palette.background;
  const statusIcon = { working: "working", blocked: "alert", done: "check" }[row.status];
  const tile = h_flex().size(16).relative().flex_none().rounded(4).items_center().justify_center()
    .bg(tileColor(row.project)).text_size(9).line_height(12).text_color("#ffffff").child(row.initial);
  if (statusIcon) tile.child(h_flex().absolute().right(-4).bottom(-4).size(12).rounded_full()
    .items_center().justify_center().bg(background)
    .child(icon(statusIcon, 10, palette[row.status === "done" ? "review" : row.status])));

  const title = (prefs.title === "branch" && row.branch) || row.title;
  const time = prefs.show.time ? relativeTime(row.timestamp, now) : "";
  const details = [
    prefs.show.project && ["folder", row.project], prefs.show.branch && row.branch && ["branch", row.branch],
    prefs.show.host && row.machine && ["server", row.machine],
  ].filter(Boolean);
  const meta = h_flex().w_full().h(16).min_w(0).gap(4).items_center().overflow_hidden();
  for (const [index, [glyph, text]] of details.entries()) {
    if (index) meta.child(label("·", 12, palette.dim).flex_none());
    meta.child(icon(glyph, 12, palette.dim)).child(label(text, 12, palette.muted).min_w(0).max_w(125).truncate());
  }

  return button(h_flex().w_full().h(details.length ? 52 : 36).flex_none().pl(16).pr(12).pt(8).gap(8).items_start()
    .rounded(9).bg(background), row.id, title, palette, () => openAgent(row))
    .when(row.selected, (element) => element.hover((style) => style.bg(palette.selected)))
    .tooltip([row.title, [row.path, row.machine].filter(Boolean).join(" · ")].filter(Boolean).join("\n"))
    .child(div().h(20).flex_none().flex().items_center().child(tile))
    .child(v_flex().flex_1().min_w(0)
      .child(h_flex().w_full().h(20).items_center().gap(8)
        .child(label(title, 14, palette.title).flex_1().min_w(0).truncate())
        .when(Boolean(time), (element) => element.child(label(time, 12, palette.dim).flex_none())))
      .child(meta));
}

function isVisible(node = layout()) {
  if (!node || node.hidden) return false;
  if (node.id === "sidebar" && node.size?.px < 160) return false;
  if (node.content?.mod === MOD) return true;
  return (node.children ?? []).some((child) => isVisible(child));
}

function showDisplay(anchor, page) {
  const zoom = Number(settings().zoom) || 1;
  const width = layout()?.children?.find((child) => child.id === "sidebar")?.size?.px ?? 342;
  const point = anchor ?? { x: (width - 33) * zoom, y: 50 * zoom, width: 24 * zoom, height: 24 * zoom };
  const at = { x: Math.max(0, point.x + point.width - PANEL_WIDTH * zoom), y: point.y + point.height + 3 };
  openOverlay({ mod: MOD, kind: "popup", frame: "none", width: MENU_WIDTH, height: MENU_HEIGHT, at,
    props: { displayMenu: true, page } });
}

export default class PaseoWorkspaces extends View {
  async close() { this.display?.close(); }

  init(_props, cx) {
    const options = props();
    if (options?.displayMenu) {
      this.display = new DisplayMenu(cx, options.page);
      return;
    }
    this.expanded = new Set();
    this.collapsed = new Set();
    if (checking()) return;
    cx.timer.every(60_000, (cx) => {
      if (window()?.visible && isVisible()) cx.notify();
    });
    cx.spawn(async () => {
      for (;;) {
        if (await nextCommand() === "display") showDisplay(this.anchor);
      }
    });
  }

  render() {
    const palette = colors();
    if (!this.display && !checking() && !isVisible()) return div().size_full().bg(palette.background);
    const now = Date.now();
    const currentSpaces = spaces();
    const rows = workspaceRows({ spaces: currentSpaces, agents: agents(), panes: panes(), focus: focused() });
    if (this.display) return this.display.render(filterChoices(rows, [null, ...machines().map((machine) => machine.name)]));
    const { prefs, filters } = displayState();
    const groups = groupedRows(rows, prefs, filters, this.expanded);
    const body = v_flex().id("workspace-scroll").w_full().flex_1().min_h(0).px(8).overflow_y_scroll();

    for (const group of groups) {
      const closed = this.collapsed.has(group.id);
      body.child(button(h_flex().w_full().h(40).flex_none().px(8).gap(8).rounded(9),
        `group-${group.id}`, group.title, palette, (_event, cx) => {
          if (closed) this.collapsed.delete(group.id);
          else this.collapsed.add(group.id);
          cx.notify();
        }).child(icon(closed ? "right" : group.icon, 16, palette[group.color]))
        .child(label(group.title, 14, palette.muted).flex_1().min_w(0).truncate())
        .when(Boolean(group.detail), (row) => row.child(label(group.detail, 11, palette.dim).max_w(96).truncate())));

      if (closed) continue;
      body.child(div().h(6).flex_none());
      for (const row of group.rows) body.child(workspaceRow(row, palette, now, prefs)).child(div().h(2).flex_none());
      if (group.canToggle) {
        const expanded = this.expanded.has(group.id);
        const text = expanded ? "Show less" : "Show more";
        body.child(button(h_flex().w_full().h(38).flex_none().pl(16).gap(8).rounded(9), `show-more-${group.id}`, text, palette, (_event, cx) => {
          if (expanded) this.expanded.delete(group.id);
          else this.expanded.add(group.id);
          cx.notify();
        }).child(icon(expanded ? "up" : "down", 16, palette.muted)).child(label(text, 14, palette.muted)));
      }
      body.child(div().h(12).flex_none());
    }

    const filtered = filters.hosts.size || filters.projects.size;
    if (!groups.length) {
      body.child(div().px(8).py(12).child(label(rows.length ? "No workspaces match" : "No agent sessions", 13, palette.muted)));
      if (filtered) body.child(button(h_flex().h(30).px(8).rounded(5), "clear-filters", "Clear filters", palette, clearFilters)
        .child(label("Clear filters", 13, palette.title)));
    }

    return v_flex().size_full().min_h(0).bg(palette.background)
      .child(h_flex().w_full().h(32).flex_none().pl(16).pr(9).justify_between()
        .child(label("Workspaces", 12, palette.muted))
        .child(button(h_flex().size(24).justify_center().rounded(6), "display", "Display preferences", palette, () => showDisplay(this.anchor))
          .on_mouse_down("left", (event) => { this.anchor = event.bounds; })
          .tooltip(filtered ? "Display preferences · filters active" : "Display preferences")
          .child(icon("sliders", 12, filtered ? palette.working : palette.muted))))
      .child(body);
  }
}
