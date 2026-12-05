const GROUPS = [
  { id: "blocked", title: "Needs input", icon: "alert", color: "blocked" },
  { id: "done", title: "Ready to review", icon: "check", color: "review" },
  { id: "working", title: "Working", icon: "working", color: "working" },
  { id: "idle", title: "Done", icon: "check", color: "muted" },
];

const TILE_COLORS = ["#7a6aa8", "#3d7ea6", "#388068", "#a4673a", "#b05c80", "#6a70b8", "#368080", "#b06260", "#8f7838", "#5179b0"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DONE_LIMIT = 7;

export const DISPLAY_FIELDS = [
  ["project", "Project", "folder"], ["branch", "Branch", "branch"],
  ["host", "Host", "server"], ["time", "Last activity", "clock"],
];

export function displayPreferences(saved) {
  return {
    grouping: saved?.grouping === "project" ? "project" : "status",
    title: saved?.title === "branch" ? "branch" : "title",
    show: Object.fromEntries(DISPLAY_FIELDS.map(([field]) => [field,
      typeof saved?.show?.[field] === "boolean" ? saved.show[field] : field !== "branch"])),
    background: saved?.background !== false,
  };
}

function oneLine(value) {
  return (value ?? "").trim().split(/[\r\n]+/, 1)[0].trim();
}

function folderName(path) {
  return path.split(/[\\/]+/).filter(Boolean).pop() ?? path;
}

export function tileColor(project) {
  let hash = 0;
  for (const letter of project) hash = (hash * 31 + letter.codePointAt(0)) >>> 0;
  return TILE_COLORS[hash % TILE_COLORS.length];
}

export function relativeTime(timestamp, now) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  const date = new Date(timestamp);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export function workspaceRows({ spaces, agents, panes, focus }) {
  const byTab = new Map(spaces.flatMap((space) => space.tabs.map((tab) => [tab.id, { space, tab }])));
  const byPane = new Map(panes.map((pane) => [pane.pane, pane]));
  const counts = new Map();
  for (const agent of agents) counts.set(agent.tab, (counts.get(agent.tab) ?? 0) + 1);

  return agents.flatMap((agent) => {
    const context = byTab.get(agent.tab);
    if (!context || !agent.pane) return [];
    const { space, tab } = context;
    const pane = byPane.get(agent.pane);
    const path = pane?.cwd || space.folder || "";
    const project = folderName(path || space.name);
    const title = oneLine(counts.get(tab.id) === 1 && tab.named ? tab.name : agent.pane_name)
      || oneLine(agent.title) || oneLine(tab.named ? tab.name : "") || agent.program?.name || agent.address;
    const timestamp = agent.since ?? (counts.get(tab.id) === 1
      ? (agent.status === "working" ? tab.working_since : tab.changed_at) : null);
    return [{
      id: agent.address, pane: agent.pane, tab: tab.id, status: agent.status, title, path, project,
      projectId: JSON.stringify([space.machine, path || space.name]),
      branch: pane?.branch || space.branch || "",
      background: Boolean(tab.settled), machine: space.machine, timestamp, seq: agent.seq ?? 0,
      initial: project.normalize("NFKC").match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "·",
      selected: agent.focused || focus?.pane === agent.pane || focus?.terminal === agent.address,
    }];
  });
}

export function hostName(machine) {
  return machine ?? "This machine";
}

export function filterChoices(rows, machines) {
  const hosts = [...new Set([...machines, ...rows.map((row) => row.machine)])]
    .map((value) => ({ value, label: hostName(value) }))
    .sort((left, right) => left.label.localeCompare(right.label));
  const projects = [...new Map(rows.map((row) => [row.projectId, {
    value: row.projectId, label: row.project, detail: [row.path, hostName(row.machine)].filter(Boolean).join(" · "),
  }])).values()].sort((left, right) => left.label.localeCompare(right.label) || left.detail.localeCompare(right.detail));
  const counts = new Map();
  for (const project of projects) counts.set(project.label, (counts.get(project.label) ?? 0) + 1);
  return { hosts, projects: projects.map((project) => counts.get(project.label) > 1
    ? { ...project, label: project.detail } : project) };
}

export function groupedRows(rows, prefs, filters, expanded) {
  const { hosts, projects } = filters;
  const ordered = rows.filter((row) => (prefs.background || !row.background)
    && (!hosts.size || hosts.has(row.machine)) && (!projects.size || projects.has(row.projectId)))
    .sort((left, right) => (right.timestamp ?? 0) - (left.timestamp ?? 0)
      || right.seq - left.seq || left.id.localeCompare(right.id));
  const buckets = new Map();
  for (const row of ordered) {
    const key = prefs.grouping === "project" ? row.projectId : row.status;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }
  const groups = prefs.grouping === "project" ? [...buckets].map(([id, [sample]]) => ({
    id, title: sample.project, detail: sample.machine, icon: "folder", color: "muted",
  })) : GROUPS.filter((group) => buckets.has(group.id));
  return groups.map((group) => {
    const entries = buckets.get(group.id);
    const baseline = entries.filter((row, index) => index < DONE_LIMIT || row.status !== "idle");
    const visible = new Set(baseline);
    const selected = entries.find((row) => row.selected && !visible.has(row));
    const canToggle = entries.length > baseline.length + Number(Boolean(selected));
    return { ...group, canToggle,
      rows: expanded.has(group.id) || !canToggle ? entries : [selected, ...baseline].filter(Boolean) };
  });
}
