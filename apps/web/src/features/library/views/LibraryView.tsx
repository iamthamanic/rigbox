/**
 * Library: masters list, type filter, create master. Modular: list + filter + modal form.
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMasters, useCreateMaster, useDeleteMaster } from "@/hooks/useMasters";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/form/FormField";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const masterTypes = [
  { value: "", label: "Alle" },
  { value: "character", label: "Character" },
  { value: "object", label: "Objekt" },
  { value: "environment", label: "Environment" },
];

const createSchema = z.object({
  name: z.string().min(1, "Name ist Pflicht"),
  type: z.enum(["character", "object", "environment"]),
});
type CreateForm = z.infer<typeof createSchema>;

export function LibraryView() {
  const [typeFilter, setTypeFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const { data: masters, isLoading } = useMasters(
    typeFilter || undefined
  );
  const createMaster = useCreateMaster();
  const deleteMaster = useDeleteMaster();

  const { register, handleSubmit, formState: { errors, isValid }, reset } =
    useForm<CreateForm>({
      resolver: zodResolver(createSchema),
      mode: "onChange",
      defaultValues: { name: "", type: "character" },
    });

  const onSubmit = (data: CreateForm) => {
    createMaster.mutate(
      { name: data.name, type: data.type, status: "draft" },
      {
        onSuccess: () => {
          reset();
          setModalOpen(false);
        },
      }
    );
  };

  const hasMasters = (masters?.length ?? 0) > 0;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Library</h1>
        <Button onClick={() => setModalOpen(true)}>Master anlegen</Button>
      </div>
      <div className="mb-4">
        <label htmlFor="type-filter" className="mr-2 text-sm text-slate-600 dark:text-slate-400">
          Typ:
        </label>
        <select
          id="type-filter"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
        >
          {masterTypes.map((o) => (
            <option key={o.value || "all"} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !hasMasters ? (
        <EmptyState
          title="Noch keine Masters"
          description="Lege einen Master an, um ihn in Shots zu nutzen."
          actionLabel="Master anlegen"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {masters!.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex flex-row items-start justify-between gap-2 p-4">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {m.type} · {m.status}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0 text-sm"
                  onClick={() => setDeleteTarget({ id: m.id, name: m.name })}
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
          aria-labelledby="create-master-title"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
            <h2 id="create-master-title" className="text-lg font-semibold">
              Master anlegen
            </h2>
            <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
              <FormField label="Name" name="name" error={errors.name?.message}>
                <input
                  {...register("name")}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                  placeholder="z. B. Hauptfigur"
                />
              </FormField>
              <FormField label="Typ" name="type" error={errors.type?.message}>
                <select
                  {...register("type")}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
                >
                  <option value="character">Character</option>
                  <option value="object">Objekt</option>
                  <option value="environment">Environment</option>
                </select>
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
                  disabled={!isValid || createMaster.isPending}
                >
                  {createMaster.isPending ? "Wird angelegt…" : "Anlegen"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Master löschen?"
        description={
          deleteTarget
            ? `„${deleteTarget.name}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`
            : ""
        }
        confirmLabel={deleteMaster.isPending ? "Wird gelöscht…" : "Löschen"}
        confirmDisabled={deleteMaster.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMaster.mutate(deleteTarget.id, {
              onSettled: () => setDeleteTarget(null),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
