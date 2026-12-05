export const GROUPS = [
  { id: "blocked", title: "Needs input", icon: "alert", color: "blocked" },
  { id: "done", title: "Ready to review", icon: "check", color: "review" },
  { id: "working", title: "Working", icon: "working", color: "working" },
  { id: "idle", title: "Done", icon: "check", color: "muted" },
];

const TILE_COLORS = ["#7a6aa8", "#3d7ea6", "#388068", "#a4673a", "#b05c80", "#6a70b8", "#368080", "#b06260", "#8f7838", "#5179b0"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DONE_LIMIT = 7;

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
    const path = byPane.get(agent.pane)?.cwd || space.folder;
    const project = folderName(path || space.name);
    const title = oneLine(counts.get(tab.id) === 1 && tab.named ? tab.name : agent.pane_name)
      || oneLine(agent.title) || oneLine(tab.named ? tab.name : "") || agent.program?.name || agent.address;
    const timestamp = agent.since ?? (counts.get(tab.id) === 1
      ? (agent.status === "working" ? tab.working_since : tab.changed_at) : null);
    return [{
      id: agent.address, pane: agent.pane, tab: tab.id, status: agent.status, title, path, project,
      machine: space.machine, timestamp, seq: agent.seq ?? 0,
      initial: project.normalize("NFKC").match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "·",
      selected: agent.focused || focus?.pane === agent.pane || focus?.terminal === agent.address,
    }];
  });
}

export function groupedRows(rows, { machine, expanded }) {
  const scoped = machine === "all" ? rows : rows.filter((row) => row.machine === machine);
  return GROUPS.flatMap((group) => {
    const ordered = scoped.filter((row) => row.status === group.id)
      .sort((left, right) => (right.timestamp ?? 0) - (left.timestamp ?? 0)
        || right.seq - left.seq || left.id.localeCompare(right.id));
    if (!ordered.length) return [];
    const hidden = group.id === "idle" ? ordered.slice(DONE_LIMIT) : [];
    const selected = hidden.find((row) => row.selected);
    const canToggle = hidden.some((row) => row !== selected);
    return [{
      ...group, canToggle,
      rows: expanded || !canToggle ? ordered : [selected, ...ordered.slice(0, DONE_LIMIT)].filter(Boolean),
    }];
  });
}
