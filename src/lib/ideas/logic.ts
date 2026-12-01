/** Regels voor ideeën: pure functies, getest zonder netwerk of database. */

export const STATUSES = ["new", "developed", "dropped"] as const;
export type IdeaStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<IdeaStatus, string> = {
  new: "Nieuw",
  developed: "Uitgewerkt",
  dropped: "Geschrapt",
};

export type Idea = {
  id: string;
  title: string;
  body: string | null;
  status: IdeaStatus;
  image_path: string | null;
  created_at: string;
};

export type IdeaGroups = Record<IdeaStatus, Idea[]>;

/** Verdeelt ideeën per status, nieuwste bovenaan. Onbekende status telt als "nieuw". */
export function groupIdeas(ideas: Idea[]): IdeaGroups {
  const groups: IdeaGroups = { new: [], developed: [], dropped: [] };
  for (const idea of ideas) {
    const status: IdeaStatus = (STATUSES as readonly string[]).includes(idea.status)
      ? idea.status
      : "new";
    groups[status].push(idea);
  }
  for (const status of STATUSES) {
    groups[status].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return groups;
}

export function totalIdeas(groups: IdeaGroups): number {
  return STATUSES.reduce((sum, s) => sum + groups[s].length, 0);
}
