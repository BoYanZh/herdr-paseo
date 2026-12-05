import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, focused, layout, panes, run, spaces, theme, window } from "herdr";
import { groupedRows, relativeTime, tileColor, workspaceRows } from "./model.js";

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

function workspaceRow(row, palette, now) {
  const background = row.selected ? palette.selected : palette.background;
  const statusIcon = { working: "working", blocked: "alert", done: "check" }[row.status];
  const tile = h_flex().size(16).relative().flex_none().rounded(4).items_center().justify_center()
    .bg(tileColor(row.project)).text_size(9).line_height(12).text_color("#ffffff").child(row.initial);
  if (statusIcon) tile.child(h_flex().absolute().right(-4).bottom(-4).size(12).rounded_full()
    .items_center().justify_center().bg(background)
    .child(icon(statusIcon, 10, palette[row.status === "done" ? "review" : row.status])));

  const time = relativeTime(row.timestamp, now);
  const meta = h_flex().w_full().h(16).min_w(0).gap(4).items_center().overflow_hidden()
    .child(icon("folder", 12, palette.dim)).child(label(row.project, 12, palette.muted).min_w(0).max_w(125).truncate());
  if (row.machine) meta.child(label("·", 12, palette.dim).flex_none())
    .child(icon("server", 12, palette.dim)).child(label(row.machine, 12, palette.muted).min_w(0).truncate());

  return button(h_flex().w_full().h(52).flex_none().pl(16).pr(12).pt(8).gap(8).items_start()
    .rounded(9).bg(background), row.id, row.title, palette, () => openAgent(row))
    .when(row.selected, (element) => element.hover((style) => style.bg(palette.selected)))
    .tooltip([row.title, [row.path, row.machine].filter(Boolean).join(" · ")].filter(Boolean).join("\n"))
    .child(div().h(20).flex_none().flex().items_center().child(tile))
    .child(v_flex().flex_1().min_w(0)
      .child(h_flex().w_full().h(20).items_center().gap(8)
        .child(label(row.title, 14, palette.title).flex_1().min_w(0).truncate())
        .when(Boolean(time), (element) => element.child(label(time, 12, palette.dim).flex_none())))
      .child(meta));
}

function isVisible(node = layout()) {
  if (!node || node.hidden) return false;
  if (node.id === "sidebar" && node.size?.px < 160) return false;
  if (node.content?.mod === MOD) return true;
  return (node.children ?? []).some((child) => isVisible(child));
}

export default class PaseoWorkspaces extends View {
  init(_props, cx) {
    this.machine = "all";
    this.expanded = false;
    this.collapsed = new Set();
    this.displayOpen = false;
    if (!checking()) cx.timer.every(60_000, (cx) => {
      if (window()?.visible && isVisible()) cx.notify();
    });
  }

  menu(palette, currentSpaces) {
    const machines = new Set(currentSpaces.map((space) => space.machine).filter(Boolean));
    if (this.machine && this.machine !== "all") machines.add(this.machine);
    const choices = [["all", "All machines"], [null, "This machine"], ...[...machines].sort().map((machine) => [machine, machine])];
    const menu = v_flex().mx(8).mb(4).p(4).gap(2).rounded(8).bg(palette.selected);
    for (const [scope, title] of choices) {
      menu.child(button(h_flex().h(28).rounded(5).px(8).justify_between(), `machine-${scope}`, title, palette, (_event, cx) => {
        this.machine = scope;
        this.expanded = false;
        this.displayOpen = false;
        cx.notify();
      }).child(label(title, 13, palette.title))
        .when(this.machine === scope, (element) => element.child(icon("check", 12, palette.muted))));
    }
    return menu;
  }

  render() {
    const palette = colors();
    if (!checking() && !isVisible()) return div().size_full().bg(palette.background);
    const now = Date.now();
    const currentSpaces = spaces();
    const rows = workspaceRows({ spaces: currentSpaces, agents: agents(), panes: panes(), focus: focused() });
    const groups = groupedRows(rows, { machine: this.machine, expanded: this.expanded });
    const body = v_flex().id("workspace-scroll").w_full().flex_1().min_h(0).px(8).overflow_y_scroll();

    for (const group of groups) {
      const closed = this.collapsed.has(group.id);
      body.child(button(h_flex().w_full().h(40).flex_none().px(8).gap(8).rounded(9),
        `group-${group.id}`, group.title, palette, (_event, cx) => {
          if (closed) this.collapsed.delete(group.id);
          else this.collapsed.add(group.id);
          cx.notify();
        }).child(icon(closed ? "right" : group.icon, 16, palette[group.color]))
        .child(label(group.title, 14, palette.muted)));

      if (closed) continue;
      body.child(div().h(6).flex_none());
      for (const row of group.rows) body.child(workspaceRow(row, palette, now)).child(div().h(2).flex_none());
      if (group.canToggle) {
        const text = this.expanded ? "Show less" : "Show more";
        body.child(button(h_flex().w_full().h(38).flex_none().pl(16).gap(8).rounded(9), "show-more", text, palette, (_event, cx) => {
          this.expanded = !this.expanded;
          cx.notify();
        }).child(icon(this.expanded ? "up" : "down", 16, palette.muted)).child(label(text, 14, palette.muted)));
      }
      body.child(div().h(12).flex_none());
    }

    if (!groups.length) body.child(div().px(8).py(12).child(label("No agent sessions", 13, palette.muted)));

    return v_flex().size_full().min_h(0).bg(palette.background)
      .child(h_flex().w_full().h(32).flex_none().pl(16).pr(9).justify_between()
        .child(label("Workspaces", 12, palette.muted))
        .child(button(h_flex().size(24).justify_center().rounded(6), "display", "Display preferences", palette, (_event, cx) => {
          this.displayOpen = !this.displayOpen;
          cx.notify();
        }).tooltip(this.machine === "all" ? "Display preferences" : `Machine: ${this.machine ?? "This machine"}`)
          .child(icon("sliders", 12, palette.muted))))
      .when(this.displayOpen, (element) => element.child(this.menu(palette, currentSpaces)))
      .child(body);
  }
}
