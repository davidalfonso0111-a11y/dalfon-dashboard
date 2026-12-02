import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { loadTasks } from "@/lib/tasks/data";
import { groupTasks, openCount } from "@/lib/tasks/logic";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { AddTaskForm } from "@/components/tasks/add-task-form";
import { TaskSections } from "@/components/tasks/task-sections";
import { LoadError } from "@/components/load-error";

export const metadata: Metadata = { title: "Taken" };

export default async function TasksPage() {
  await requireFeature("tasks");
  const today = todayISO();
  const result = await loadTasks(30);
  const groups = result.ok ? groupTasks(result.data, today) : null;

  return (
    <>
      <PageHeader eyebrow="Werk" title="Taken">
        {groups
          ? `${openCount(groups)} open. Een taak blijft staan tot je ze afvinkt.`
          : null}
      </PageHeader>
      <div className="mb-8">
        <AddTaskForm />
      </div>
      {groups ? (
        <TaskSections groups={groups} today={today} showCompleted />
      ) : (
        <LoadError what="Je taken" />
      )}
    </>
  );
}
