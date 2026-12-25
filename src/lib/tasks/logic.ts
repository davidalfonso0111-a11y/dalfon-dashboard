import { daysBetween, formatShortDate } from "@/lib/dates";

export type Task = {
  id: string;
  title: string;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  /** Project waar de taak bij hoort (null = losse taak). */
  project_id?: string | null;
  priority?: Priority | null;
  repeat?: Repeat | null;
  /** Gevuld = subtaak van die taak. */
  parent_id?: string | null;
  subtasks?: Task[];
};

export type Priority = "hoog" | "laag";
export type Repeat = "daily" | "weekly" | "monthly";

export const PRIORITY_LABEL: Record<Priority, string> = { hoog: "Hoog", laag: "Laag" };
export const REPEAT_LABEL: Record<Repeat, string> = { daily: "Elke dag", weekly: "Elke week", monthly: "Elke maand" };

const rank = (t: Task) => (t.priority === "hoog" ? 0 : t.priority === "laag" ? 2 : 1);

/** Zet subtaken onder hun hoofdtaak. Zonder open hoofdtaak blijft een open subtaak gewoon zichtbaar. */
export function nestTasks(tasks: Task[]): Task[] {
  const parents = new Map(tasks.filter((t) => !t.parent_id && !t.completed_at).map((t) => [t.id, { ...t, subtasks: [] as Task[] }]));
  const rest: Task[] = [];
  for (const t of [...tasks].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const parent = t.parent_id ? parents.get(t.parent_id) : undefined;
    if (parent) parent.subtasks.push(t);
    else if (!parents.has(t.id)) rest.push(t);
  }
  return [...parents.values(), ...rest];
}

export type TaskGroups = {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  someday: Task[];
  completed: Task[];
};

const byDueThenCreated = (a: Task, b: Task) =>
  (a.due_date ?? "").localeCompare(b.due_date ?? "") ||
  rank(a) - rank(b) ||
  a.created_at.localeCompare(b.created_at);

/**
 * Verdeelt taken in groepen. Open taken blijven altijd zichtbaar tot ze afgevinkt zijn.
 * - Achterstallig: deadline vóór vandaag
 * - Vandaag: deadline vandaag
 * - Binnenkort: deadline na vandaag
 * - Zonder datum: geen deadline
 */
export function groupTasks(tasks: Task[], today: string): TaskGroups {
  const groups: TaskGroups = {
    overdue: [],
    today: [],
    upcoming: [],
    someday: [],
    completed: [],
  };

  for (const task of nestTasks(tasks)) {
    if (task.completed_at) groups.completed.push(task);
    else if (!task.due_date) groups.someday.push(task);
    else if (task.due_date < today) groups.overdue.push(task);
    else if (task.due_date === today) groups.today.push(task);
    else groups.upcoming.push(task);
  }

  groups.overdue.sort(byDueThenCreated);
  groups.today.sort(byDueThenCreated);
  groups.upcoming.sort(byDueThenCreated);
  groups.someday.sort((a, b) => rank(a) - rank(b) || a.created_at.localeCompare(b.created_at));
  groups.completed.sort((a, b) =>
    (b.completed_at ?? "").localeCompare(a.completed_at ?? ""),
  );
  return groups;
}

export type DueTone = "overdue" | "today" | "soon" | "later";

/** Leesbaar label voor de deadline, bv. "3 dagen te laat", "Vandaag", "Morgen", "za 18 okt". */
export function dueLabel(
  dueDate: string,
  today: string,
): { text: string; tone: DueTone } {
  const diff = daysBetween(today, dueDate);
  if (diff < 0) {
    const late = -diff;
    return {
      text: late === 1 ? "1 dag te laat" : `${late} dagen te laat`,
      tone: "overdue",
    };
  }
  if (diff === 0) return { text: "Vandaag", tone: "today" };
  if (diff === 1) return { text: "Morgen", tone: "soon" };
  if (diff < 7) return { text: formatShortDate(dueDate, today), tone: "soon" };
  return { text: formatShortDate(dueDate, today), tone: "later" };
}

export function openCount(groups: TaskGroups): number {
  return (
    groups.overdue.length +
    groups.today.length +
    groups.upcoming.length +
    groups.someday.length
  );
}
