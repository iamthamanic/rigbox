/**
 * Project detail: sequences and shots. Create sequence, create shot, link to shot editor.
 */
import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useProject, useSequences, useCreateSequence, useDeleteSequence } from "@/hooks/useProjects";
import { useShots, useCreateShot, useDeleteShot } from "@/hooks/useShots";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/form/FormField";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const sequenceSchema = z.object({ name: z.string().min(1, "Name ist Pflicht") });
const shotSchema = z.object({
  name: z.string().min(1, "Name ist Pflicht"),
  sequence_id: z.number().min(1, "Sequence wählen"),
});
type SequenceForm = z.infer<typeof sequenceSchema>;
type ShotForm = z.infer<typeof shotSchema>;

export function ProjectDetailView() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const id = projectId ? parseInt(projectId, 10) : undefined;
  const [seqModalOpen, setSeqModalOpen] = useState(false);
  const [shotModalOpen, setShotModalOpen] = useState(false);
  const [deleteSeqTarget, setDeleteSeqTarget] = useState<{ id: number; name: string } | null>(null);
  const [deleteShotTarget, setDeleteShotTarget] = useState<{ id: number; name: string } | null>(null);

  const { data: project, isLoading: projectLoading } = useProject(id);
  const { data: sequences, isLoading: seqLoading } = useSequences(id);
  const { data: allShots } = useShots();
  const createSequence = useCreateSequence(id ?? 0);
  const createShot = useCreateShot();
  const deleteSequence = useDeleteSequence(id ?? 0);
  const deleteShot = useDeleteShot();

  const sequenceIds = new Set(sequences?.map((s) => s.id) ?? []);
  const shotsInProject = (allShots ?? []).filter((s) => sequenceIds.has(s.sequence_id));

  const seqForm = useForm<SequenceForm>({
    resolver: zodResolver(sequenceSchema),
    mode: "onChange",
    defaultValues: { name: "Neue Sequence" },
  });
  const shotForm = useForm<ShotForm>({
    resolver: zodResolver(shotSchema),
    mode: "onChange",
    defaultValues: { name: "Neuer Shot", sequence_id: 0 },
  });

  const onSeqSubmit = (data: SequenceForm) => {
    if (!id) return;
    createSequence.mutate(data.name, {
      onSuccess: () => {
        seqForm.reset();
        setSeqModalOpen(false);
      },
    });
  };

  const onShotSubmit = (data: ShotForm) => {
    createShot.mutate(
      { sequence_id: data.sequence_id, name: data.name },
        {
          onSuccess: (created) => {
            shotForm.reset({ name: "Neuer Shot", sequence_id: data.sequence_id });
            setShotModalOpen(false);
            if (id) navigate(`/projects/${id}/shots/${created.id}`);
          },
        }
    );
  };

  if (id == null || isNaN(id)) {
    return <p className="text-red-600">Ungültige Projekt-ID</p>;
  }
  if (projectLoading || !project) {
    if (!projectLoading && !project) return <p>Projekt nicht gefunden</p>;
    return <Skeleton className="h-64 w-full" />;
  }

  const breadcrumbs = [
    { label: "Projekte", to: "/projects" },
    { label: project.name },
  ];

  return (
    <div>
      <Breadcrumbs items={breadcrumbs} />
      <h1 className="mt-4 text-2xl font-semibold">{project.name}</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="font-medium">Sequences</h2>
            <Button onClick={() => setSeqModalOpen(true)}>Sequence anlegen</Button>
          </CardHeader>
          <CardContent>
            {seqLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : !sequences?.length ? (
              <EmptyState
                title="Noch keine Sequences"
                actionLabel="Sequence anlegen"
                onAction={() => setSeqModalOpen(true)}
              />
            ) : (
              <ul className="space-y-2">
                {sequences.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {s.name} <span className="text-slate-500">(ID {s.id})</span>
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      className="shrink-0 text-sm"
                      onClick={() => setDeleteSeqTarget({ id: s.id, name: s.name })}
                    >
                      Löschen
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="font-medium">Shots</h2>
            <Button
              onClick={() => {
                if (sequences?.length) {
                  shotForm.reset({
                    name: "Neuer Shot",
                    sequence_id: sequences[0].id,
                  });
                }
                setShotModalOpen(true);
              }}
              disabled={!sequences?.length}
            >
              Shot anlegen
            </Button>
          </CardHeader>
          <CardContent>
            {!shotsInProject.length ? (
              <EmptyState
                title="Noch keine Shots"
                description="Erstelle zuerst eine Sequence."
                actionLabel="Shot anlegen"
                onAction={() => setShotModalOpen(true)}
              />
            ) : (
              <ul className="space-y-2">
                {shotsInProject.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span>
                      <Link
                        to={`/projects/${id}/shots/${s.id}`}
                        className="text-slate-700 hover:underline dark:text-slate-300"
                      >
                        {s.name}
                      </Link>
                      <span className="ml-2 text-sm text-slate-500">
                        (Sequence {s.sequence_id})
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      className="shrink-0 text-sm"
                      onClick={() => setDeleteShotTarget({ id: s.id, name: s.name })}
                    >
                      Löschen
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {seqModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
            <h2 className="text-lg font-semibold">Sequence anlegen</h2>
            <form onSubmit={seqForm.handleSubmit(onSeqSubmit)} className="mt-4 space-y-4">
              <FormField
                label="Name"
                name="name"
                error={seqForm.formState.errors.name?.message}
              >
                <input
                  {...seqForm.register("name")}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setSeqModalOpen(false)}>
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  disabled={!seqForm.formState.isValid || createSequence.isPending}
                >
                  {createSequence.isPending ? "Wird angelegt…" : "Anlegen"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shotModalOpen && sequences && sequences.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
            <h2 className="text-lg font-semibold">Shot anlegen</h2>
            <form onSubmit={shotForm.handleSubmit(onShotSubmit)} className="mt-4 space-y-4">
              <FormField
                label="Sequence"
                name="sequence_id"
                error={shotForm.formState.errors.sequence_id?.message}
              >
                <select
                  {...shotForm.register("sequence_id", { valueAsNumber: true })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                >
                  {sequences.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                label="Name"
                name="name"
                error={shotForm.formState.errors.name?.message}
              >
                <input
                  {...shotForm.register("name")}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShotModalOpen(false)}>
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  disabled={!shotForm.formState.isValid || createShot.isPending}
                >
                  {createShot.isPending ? "Wird angelegt…" : "Anlegen"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteSeqTarget !== null}
        title="Sequence löschen?"
        description={
          deleteSeqTarget
            ? `„${deleteSeqTarget.name}" wirklich löschen? Alle Shots in dieser Sequence werden mitgelöscht. Diese Aktion kann nicht rückgängig gemacht werden.`
            : ""
        }
        confirmLabel={deleteSequence.isPending ? "Wird gelöscht…" : "Löschen"}
        confirmDisabled={deleteSequence.isPending}
        onConfirm={() => {
          if (deleteSeqTarget) {
            deleteSequence.mutate(deleteSeqTarget.id, {
              onSettled: () => setDeleteSeqTarget(null),
            });
          }
        }}
        onCancel={() => setDeleteSeqTarget(null)}
      />
      <ConfirmDialog
        open={deleteShotTarget !== null}
        title="Shot löschen?"
        description={
          deleteShotTarget
            ? `„${deleteShotTarget.name}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`
            : ""
        }
        confirmLabel={deleteShot.isPending ? "Wird gelöscht…" : "Löschen"}
        confirmDisabled={deleteShot.isPending}
        onConfirm={() => {
          if (deleteShotTarget) {
            deleteShot.mutate(deleteShotTarget.id, {
              onSettled: () => setDeleteShotTarget(null),
            });
          }
        }}
        onCancel={() => setDeleteShotTarget(null)}
      />
    </div>
  );
}
