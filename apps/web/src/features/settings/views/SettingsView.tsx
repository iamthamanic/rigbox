/**
 * Settings: Blender/ComfyUI URLs. Persisted in localStorage until API exists.
 */
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { FormField } from "@/components/form/FormField";
import { Button } from "@/components/ui/Button";

import { ENGINE_STORAGE_KEY, loadEngineSettings, saveEngineSettings } from "@/lib/engine-settings";
const STORAGE_KEY = ENGINE_STORAGE_KEY;

const urlOptional = z.union([z.literal(""), z.string().url("Ungültige URL")]);
const schema = z.object({
  blenderUrl: urlOptional,
  comfyUrl: urlOptional,
});
type Form = z.infer<typeof schema>;

function loadSettings(): Form {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Form>;
      return {
        blenderUrl: parsed.blenderUrl ?? "",
        comfyUrl: parsed.comfyUrl ?? "",
      };
    }
  } catch {
    // ignore
  }
  return { blenderUrl: "", comfyUrl: "" };
}

export function SettingsView() {
  const { register, handleSubmit, formState: { errors, isValid }, reset } = useForm<Form>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: loadSettings(),
  });

  useEffect(() => {
    reset(loadSettings());
  }, [reset]);

  const onSubmit = (data: Form) => {
    try {
      const current = loadEngineSettings();
      saveEngineSettings({ ...current, blenderUrl: data.blenderUrl, comfyUrl: data.comfyUrl });
      toast.success("Einstellungen gespeichert");
    } catch {
      toast.error("Speichern fehlgeschlagen");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Einstellungen</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4">
        <FormField
          label="Blender Worker URL"
          name="blenderUrl"
          error={errors.blenderUrl?.message}
        >
          <input
            {...register("blenderUrl")}
            placeholder="http://localhost:7004"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
          />
        </FormField>
        <FormField
          label="ComfyUI URL"
          name="comfyUrl"
          error={errors.comfyUrl?.message}
        >
          <input
            {...register("comfyUrl")}
            placeholder="http://localhost:8188"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700"
          />
        </FormField>
        <Button type="submit" disabled={!isValid}>
          Speichern
        </Button>
      </form>
    </div>
  );
}
