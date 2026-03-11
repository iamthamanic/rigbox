/**
 * Projects list and create. Single responsibility: show list + create CTA.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useProjects, useCreateProject, useDeleteProject } from "@/hooks/useProjects";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/form/FormField";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const createSchema = z.object({ name: z.string().min(1, "Name ist Pflicht") });
type CreateForm = z.infer<typeof createSchema>;

export function ProjectsView() {
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const { data: projects, isLoading } = useProjects();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();

  const { register, handleSubmit, formState: { errors, isValid }, reset } =
    useForm<CreateForm>({
      resolver: zodResolver(createSchema),
      mode: "onChange",
      defaultValues: { name: "Neues Projekt" },
    });

  const onSubmit = (data: CreateForm) => {
    createProject.mutate(data.name, {
      onSuccess: (created) => {
        reset();
        setModalOpen(false);
        navigate(`/projects/${created.id}`);
      },
    });
  };

  const hasProjects = (projects?.length ?? 0) > 0;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Projekte</h1>
        <Button onClick={() => setModalOpen(true)}>Projekt anlegen</Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !hasProjects ? (
        <EmptyState
          title="Noch keine Projekte"
          description="Lege ein Projekt an, um Sequences und Shots zu erstellen."
          actionLabel="Projekt anlegen"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects!.map((p) => (
            <Card
              key={p.id}
              className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
            >
              <CardContent className="flex flex-row items-start justify-between gap-2 p-4">
                <Link to={`/projects/${p.id}`} className="min-w-0 flex-1">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Projekt öffnen →
                  </p>
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0 text-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    setDeleteTarget({ id: p.id, name: p.name });
                  }}
                >
                  Löschen
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
            <h2 id="create-project-title" className="text-lg font-semibold">
              Projekt anlegen
            </h2>
            <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
              <FormField label="Name" name="name" error={errors.name?.message}>
                <input
                  {...register("name")}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                  placeholder="Neues Projekt"
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  disabled={!isValid || createProject.isPending}
                >
                  {createProject.isPending ? "Wird angelegt…" : "Anlegen"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Projekt löschen?"
        description={
          deleteTarget
            ? `„${deleteTarget.name}" wirklich löschen? Alle Sequences und Shots werden mitgelöscht. Diese Aktion kann nicht rückgängig gemacht werden.`
            : ""
        }
        confirmLabel={deleteProject.isPending ? "Wird gelöscht…" : "Löschen"}
        confirmDisabled={deleteProject.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteProject.mutate(deleteTarget.id, {
              onSettled: () => setDeleteTarget(null),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
