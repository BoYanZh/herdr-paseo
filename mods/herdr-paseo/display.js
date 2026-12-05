import { div, svg } from "gpui-kit";
import { h_flex, ScrollHandle, v_flex } from "gpui-base";
import { closeOverlay, props, setShared, shared, theme } from "herdr";
import { DISPLAY_FIELDS, displayPreferences } from "./model.js";

const PREFS_KEY = "herdr-paseo.display";
export const PANEL_WIDTH = 196;
export const MENU_WIDTH = 404;
export const MENU_HEIGHT = 426;
const PAGES = [["grouping", "Grouping"], ["title", "Title"], ["show", "Show"], ["hosts", "Host"], ["projects", "Project"]];
const PAGE_OFFSETS = [0, 30, 60, 99, 129];

export function displayState() {
  const saved = shared(PREFS_KEY);
  return { prefs: displayPreferences(saved), filters: {
    hosts: new Set(Array.isArray(saved?.hosts) ? saved.hosts : []),
    projects: new Set(Array.isArray(saved?.projects) ? saved.projects : []),
  } };
}

function save({ prefs, filters }) {
  setShared(PREFS_KEY, { ...prefs, hosts: [...filters.hosts], projects: [...filters.projects] });
}

export function clearFilters() {
  const state = displayState();
  state.filters.hosts.clear();
  state.filters.projects.clear();
  save(state);
}

function choose(key, value, state) {
  if (key === "show") state.prefs.show[value] = !state.prefs.show[value];
  else if (key === "hosts" || key === "projects") {
    const chosen = state.filters[key];
    if (!value) chosen.clear();
    else if (chosen.has(value.value)) chosen.delete(value.value);
    else chosen.add(value.value);
  } else state.prefs[key] = value;
  save(state);
}

function options(key, state, choices) {
  const { prefs, filters } = state;
  if (key === "show") return DISPLAY_FIELDS.map(([value, label, icon]) => ({ value, label, icon, checked: prefs.show[value] }));
  if (key === "grouping" || key === "title") {
    const pairs = key === "grouping" ? [["project", "Project", "folder"], ["status", "Status", "radio"]]
      : [["title", "Title", "type"], ["branch", "Branch name", "branch"]];
    return pairs.map(([value, label, icon]) => ({ value, label, icon, checked: prefs[key] === value }));
  }
  const chosen = filters[key];
  const present = new Map(choices[key].map((option) => [option.value, option]));
  for (const value of chosen) if (!present.has(value)) present.set(value, { value, label: value ?? "This machine" });
  return [
    { value: null, label: key === "hosts" ? "All hosts" : "All projects", checked: chosen.size === 0 },
    ...[...present.values()].map((option) => ({ value: option, label: option.label, detail: option.detail,
      icon: key === "hosts" ? "server" : "folder", checked: chosen.has(option.value) })),
  ];
}

function icon(name, color) {
  return svg(`mods/herdr-paseo/icons/${name}.svg`).size(14).flex_none().text_color(color);
}

function menuPanel(id, palette) {
  return v_flex().id(id).w(PANEL_WIDTH).flex_none().p(4).rounded(9).border(1).border_color(palette.border)
    .bg(palette.popover).shadow_lg();
}

function item(id, label, palette, active, mark, leading, onClick, onHover, value) {
  return h_flex().id(id).w_full().h(30).flex_none().px(8).gap(8).rounded(5).cursor_pointer()
    .role("button").accessibility_label(label).when(active, (row) => row.bg(palette.hover))
    .hover((style) => style.bg(palette.hover)).on_click(onClick)
    .when(Boolean(onHover), (row) => row.on_hover((inside, cx) => { if (inside) onHover(cx); }))
    .when(Boolean(leading), (row) => row.child(icon(leading, palette.muted)))
    .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(palette.foreground).child(label))
    .when(Boolean(value), (row) => row.child(div().flex_none().text_size(12).text_color(palette.muted).child(value)))
    .when(Boolean(mark), (row) => row.child(icon(mark, palette.muted)));
}

export class DisplayMenu {
  constructor(cx, page) {
    this.page = PAGES.findIndex(([key]) => key === page);
    this.rootAt = Math.max(0, this.page);
    this.childAt = -1;
    this.scroll = ScrollHandle.new();
    this.focus = cx.focus_handle();
    this.focus.focus();
  }

  close() { this.scroll.release(); }

  select(index, cx, childAt = -1) {
    if (this.page === index && this.childAt === childAt) return;
    this.page = index;
    this.rootAt = index < 0 ? PAGES.length : index;
    this.childAt = childAt;
    cx.notify();
  }

  render(choices) {
    const palette = theme();
    const state = displayState();
    const close = () => closeOverlay(props()?.overlay);
    const page = PAGES[this.page]?.[0];
    const entries = page ? options(page, state, choices) : [];
    const pick = (option, cx) => {
      if (!option) return;
      choose(page, option.value, state);
      cx.notify();
    };
    const toggleBackground = (cx) => {
      choose("background", !state.prefs.background, state);
      cx.notify();
    };
    const divider = () => div().h(1).flex_none().mx(5).my(4).bg(palette.border);
    const root = menuPanel("display-main", palette);
    for (const [index, [key, title]] of PAGES.entries()) {
      if (index === 3) root.child(divider());
      const filteredCount = state.filters[key]?.size;
      const value = key === "grouping" ? (state.prefs.grouping === "project" ? "Project" : "Status")
        : key === "title" ? (state.prefs.title === "branch" ? "Branch name" : "Title")
        : filteredCount ? String(filteredCount) : null;
      root.child(item(`display-${key}`, title, palette, this.rootAt === index, "right", null,
        (_event, cx) => this.select(index, cx), (cx) => this.select(index, cx), value));
    }
    root.child(divider()).child(item("display-background", "Show background", palette,
      this.rootAt === PAGES.length, state.prefs.background ? "tick" : null, null,
      (_event, cx) => toggleBackground(cx), (cx) => this.select(-1, cx))
      .tooltip("Include agent tabs put away with Herdr’s Settle command"));

    const element = h_flex().id("display-menu").w_full().h_full().items_start().gap(4).track_focus(this.focus)
      .on_key_down((event, cx) => {
        const { key } = event;
        if (key === "escape") close();
        else if (key === "left" && entries.length) { this.page = -1; this.childAt = -1; }
        else if (key === "right" && this.rootAt < PAGES.length) this.select(this.rootAt, cx, 0);
        else if (key === "up" || key === "down") {
          const step = key === "up" ? -1 : 1;
          if (this.childAt >= 0) {
            this.childAt = (this.childAt + step + entries.length) % entries.length;
            if (entries.length > 9) this.scroll.scroll_to_item(this.childAt);
          }
          else {
            this.page = -1;
            this.rootAt = (this.rootAt + step + PAGES.length + 1) % (PAGES.length + 1);
          }
        } else if (key === "enter" || key === "space") {
          if (this.childAt >= 0) pick(entries[this.childAt], cx);
          else if (this.rootAt === PAGES.length) toggleBackground(cx);
          else this.select(this.rootAt, cx, 0);
        } else return;
        cx.stop_propagation();
        cx.notify();
      }).child(root);

    if (page) {
      const list = menuPanel(`display-options-${page}`, palette)
        .when(entries.length > 9, (panel) => panel.h(280).overflow_y_scroll().track_scroll(this.scroll));
      for (const [index, option] of entries.entries()) {
        list.child(item(`display-choice-${index}`, option.label, palette, this.childAt === index,
          option.checked ? "tick" : null, option.icon,
          (_event, cx) => pick(option, cx), (cx) => { this.childAt = index; cx.notify(); })
          .when(Boolean(option.detail), (row) => row.tooltip(option.detail)));
      }
      element.child(list.mt(PAGE_OFFSETS[this.page]));
    }
    return element;
  }
}
