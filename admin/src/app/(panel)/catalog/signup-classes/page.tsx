"use client";

import { FormEvent, useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2Icon, PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/admin/page-header";
import { ReorderButtons } from "@/components/admin/reorder-buttons";
import { Field } from "@/components/admin/settings/field";
import { useConfirm } from "@/components/admin/confirm";
import { formCard, inputClass, pressable } from "@/components/admin/styles";
import { ApiError, apiJson } from "@/lib/api";
import { ClassLevel } from "@/lib/catalog";

// The class list of the sign-up and profile forms (ClassLevel.inSignupForm).
// A class made in Catalog → Classes is never here until the admin adds it.

const patchClass = (id: string, json: object) => apiJson(`/api/admin/classes/${id}`, { method: "PATCH", json });

function SignupClassDialog({ target, others, onClose, onSaved }: {
  target: { classLevel: ClassLevel | null } | null;
  // Classes on the site that the form doesn't offer yet
  others: ClassLevel[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const id = useId();
  const editing = target?.classLevel ?? null;
  const [form, setForm] = useState({ name: "", nativeName: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset whenever the dialog opens for a new target.
  const [last, setLast] = useState<typeof target>(null);
  if (target !== last) {
    setLast(target);
    if (target) {
      setForm({ name: target.classLevel?.name ?? "", nativeName: target.classLevel?.nativeName ?? "" });
      setError(null);
    }
  }

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      toast.success(done);
      onSaved();
      onClose();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const addExisting = (c: ClassLevel) => run(() => patchClass(c.id, { inSignupForm: true }), `${c.name} added to the sign-up form`);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const body = { name, nativeName: form.nativeName.trim() || null };
    if (editing) return void run(() => patchClass(editing.id, body), "Class updated");
    // Typed the name of a class that already exists: use that one
    const existing = others.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) return void addExisting(existing);
    void run(() => apiJson("/api/admin/classes", { method: "POST", json: { ...body, inSignupForm: true } }), `${name} added to the sign-up form`);
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-heading">{editing ? "Edit class" : "Add a class to the sign-up form"}</DialogTitle>
            <DialogDescription>
              {editing ? "The new name shows in the sign-up form and everywhere else on the student site." : "Students choose from this list when they sign up or complete their profile."}
            </DialogDescription>
          </DialogHeader>
          {!editing && others.length > 0 && (
            <div className="grid gap-2">
              <p className="text-sm font-semibold">Already on the site</p>
              <div className="flex flex-wrap gap-2">
                {others.map((c) => (
                  <Button key={c.id} type="button" variant="outline" className="h-10" disabled={busy} onClick={() => void addExisting(c)}>
                    <PlusIcon /> {c.name}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Tap one to add it, or type a new class below.</p>
            </div>
          )}
          <Field id={`${id}-name`} label={editing ? "Name" : "New class"} hint="As students should see it, e.g. Class 5, LKG, BA 1st Year.">
            <Input id={`${id}-name`} className={inputClass} value={form.name} maxLength={60} placeholder="e.g. LKG" required onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field id={`${id}-native`} label="Name in Assamese (optional)" hint="Shown next to the name, e.g. শ্ৰেণী ৫.">
            <Input id={`${id}-native`} className={inputClass} lang="as" value={form.nativeName} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, nativeName: e.target.value }))} />
          </Field>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-10" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className={pressable} disabled={busy || !form.name.trim()}>
              {busy && <Loader2Icon className="animate-spin" />} {editing ? "Save" : "Add class"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SignupClassesPage() {
  const confirm = useConfirm();
  const [classes, setClasses] = useState<ClassLevel[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ classLevel: ClassLevel | null } | null>(null);

  const load = useCallback(
    () =>
      apiJson<{ classes: ClassLevel[] }>("/api/admin/classes")
        .then(({ classes }) => setClasses(classes))
        .catch((err: ApiError) => setError(err.message)),
    []
  );
  useEffect(() => {
    void load();
  }, [load]);

  const real = classes?.filter((c) => !c.isCollection) ?? [];
  const inForm = real.filter((c) => c.inSignupForm);
  const others = real.filter((c) => !c.inSignupForm);

  // One order for the form and the site: swap the two neighbours in the full list.
  const reorder = async (index: number, direction: -1 | 1) => {
    const a = inForm[index];
    const b = inForm[index + direction];
    if (!classes || !a || !b) return;
    const next = classes.map((c) => (c.id === a.id ? b : c.id === b.id ? a : c));
    setClasses(next); // optimistic
    try {
      await apiJson("/api/admin/classes/reorder", { method: "PUT", json: { ids: next.map((c) => c.id) } });
    } catch (err) {
      toast.error((err as ApiError).message);
      void load();
    }
  };

  const remove = async (c: ClassLevel) => {
    const students = c.studentCount > 0 ? ` ${c.studentCount} student${c.studentCount === 1 ? " has" : "s have"} chosen it and will keep it.` : "";
    if (!(await confirm({ title: `Remove ${c.name} from the sign-up form?`, description: `New students won't be able to choose it. Its pages on the site stay as they are.${students}`, confirmLabel: "Remove", destructive: true }))) return;
    setBusyId(c.id);
    try {
      await patchClass(c.id, { inSignupForm: false });
      toast.success(`${c.name} removed from the sign-up form`);
      await load();
    } catch (err) {
      toast.error((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sign-up classes"
        description="The classes students can choose when they sign up. Only the classes listed here appear in the form; a class you add to the site stays out until you add it here. The order is shared with the student site."
        actions={
          <Button className={pressable} onClick={() => setDialog({ classLevel: null })} disabled={!classes}>
            <PlusIcon /> Add class
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t load classes</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!classes && !error && <Skeleton className="h-96 rounded-2xl" />}

      {classes && (
        <Card className={`${formCard} gap-0 py-0`}>
          <ul className="divide-y">
            {inForm.map((c, index) => (
              <li key={c.id} className="flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
                <ReorderButtons index={index} count={inForm.length} onMove={(d) => reorder(index, d)} label={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold">{c.name}</span>
                    {c.nativeName && (
                      <span lang="as" className="text-sm text-muted-foreground">
                        {c.nativeName}
                      </span>
                    )}
                    {!c.isActive && <Badge variant="outline">Hidden</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {c.isActive ? (
                      c.studentCount === 0 ? "No students yet" : `${c.studentCount} student${c.studentCount === 1 ? "" : "s"}`
                    ) : (
                      <>
                        Not shown in the form while it is hidden in{" "}
                        <Link href="/catalog/classes" className="underline hover:text-foreground">
                          Classes
                        </Link>
                      </>
                    )}
                  </p>
                </div>
                <Button variant="ghost" size="icon" className="size-10" aria-label={`Edit ${c.name}`} onClick={() => setDialog({ classLevel: c })}>
                  <PencilIcon />
                </Button>
                <Button variant="ghost" size="icon" className="size-10 text-destructive" disabled={busyId === c.id} aria-label={`Remove ${c.name} from the sign-up form`} onClick={() => void remove(c)}>
                  <XIcon />
                </Button>
              </li>
            ))}
            {inForm.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">No classes in the form, so students can&apos;t sign up. Add the first one.</li>}
          </ul>
        </Card>
      )}

      <SignupClassDialog target={dialog} others={others} onClose={() => setDialog(null)} onSaved={() => void load()} />
    </div>
  );
}
