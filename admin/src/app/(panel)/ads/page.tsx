"use client";

import {
  ChangeEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  CheckIcon,
  CircleCheckIcon,
  CircleIcon,
  CodeXmlIcon,
  CopyIcon,
  ImageIcon,
  Loader2Icon,
  PlusIcon,
  Settings2Icon,
  TypeIcon,
  UploadIcon,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/admin/page-header";
import { AdDraft, AdKind, AdPreview } from "@/components/admin/ads/ad-preview";
import { formCard, inputClass, pressable } from "@/components/admin/styles";
import { ApiError, apiJson } from "@/lib/api";
import { isAdsenseCode } from "@/lib/ad-frame";
import { AdDevice, AdSize, AdSlotDef } from "@/lib/ad-slots";
import { uploadAdPicture } from "@/lib/banner-image";
import { cn } from "@/lib/utils";

// Ads Manager (Super Admin, client request of 1 Dec 2026): fill the site's fixed
// ad slots per device with ad code, a picture or text; Save goes live at once.

interface Placement {
  enabled: boolean;
  kind: AdKind;
  code: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  linkUrl: string | null;
  sponsorName: string | null;
  heading: string | null;
  description: string | null;
  updatedAt: string;
}
type Slot = AdSlotDef & { placements: Record<AdDevice, Placement | null> };

const DEVICES: { key: AdDevice; label: string }[] = [
  { key: "DESKTOP", label: "Desktop" },
  { key: "MOBILE", label: "Mobile" },
];
const sizeOf = (slot: AdSlotDef, d: AdDevice) =>
  d === "DESKTOP" ? slot.desktop : slot.mobile;
const sizeText = (s: AdSize | null) => (s ? `${s.width}×${s.height}` : "—");

const toDraft = (p: Placement | null): AdDraft => ({
  enabled: p?.enabled ?? false,
  kind: p?.kind ?? "IMAGE",
  code: p?.code ?? "",
  imageUrl: p?.imageUrl ?? "",
  imageWidth: p?.imageWidth ?? null,
  imageHeight: p?.imageHeight ?? null,
  linkUrl: p?.linkUrl ?? "",
  sponsorName: p?.sponsorName ?? "",
  heading: p?.heading ?? "",
  description: p?.description ?? "",
});
const toBody = (d: AdDraft) => ({
  enabled: d.enabled,
  kind: d.kind,
  code: d.code || null,
  imageUrl: d.imageUrl || null,
  imageWidth: d.imageWidth,
  imageHeight: d.imageHeight,
  linkUrl: d.linkUrl || null,
  sponsorName: d.sponsorName || null,
  heading: d.heading || null,
  description: d.description || null,
});
// Desktop and mobile hold the very same ad (shown as one "same ad" choice)
const sameAd = (slot: Slot) =>
  !!(
    slot.desktop &&
    slot.mobile &&
    slot.placements.DESKTOP &&
    slot.placements.MOBILE
  ) &&
  JSON.stringify(toBody(toDraft(slot.placements.DESKTOP))) ===
    JSON.stringify(toBody(toDraft(slot.placements.MOBILE)));

const kindLabel = (p: Placement | null) => {
  if (!p) return "Not set";
  if (p.kind === "CODE")
    return p.code && isAdsenseCode(p.code) ? "AdSense" : "Code";
  return p.kind === "IMAGE" ? "Image" : "Text";
};

export default function AdsManagerPage() {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Slot | null>(null);
  const [brandOpen, setBrandOpen] = useState(false);

  const load = useCallback(
    () =>
      apiJson<{ slots: Slot[] }>("/api/admin/ads")
        .then((r) => {
          setSlots(r.slots);
          setError(null);
        })
        .catch((err: ApiError) => setError(err.message)),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // Quick On/Off from the card (keeps everything else as saved)
  const toggle = async (slot: Slot, device: AdDevice, enabled: boolean) => {
    const p = slot.placements[device];
    if (!p) {
      setEditing(slot);
      return;
    }
    try {
      await apiJson(`/api/admin/ads/${slot.key}/${device.toLowerCase()}`, {
        method: "PUT",
        json: { ...toBody(toDraft(p)), enabled },
      });
      toast.success(enabled ? "Ad is live now" : "Ad switched off");
      void load();
    } catch (err) {
      toast.error((err as ApiError).message);
    }
  };

  const categories = slots ? [...new Set(slots.map((s) => s.category))] : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ads Manager"
        description="Fill the site's ad slots with ad code (AdSense, Adsterra, HTML), a picture or text. Each slot has a desktop and a mobile version. Save makes it live at once; a slot that's off or empty leaves no gap on the site."
        actions={
          <Button
            className={pressable}
            onClick={() => setBrandOpen(true)}
            disabled={!slots}
          >
            <PlusIcon /> New Brand Banner / Poster
          </Button>
        }
      />
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!slots && !error && <Skeleton className="h-80 rounded-2xl" />}

      {categories.map((cat) => (
        <section key={cat} className="space-y-3">
          <h2 className="font-heading text-lg font-bold">{cat}</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {slots!
              .filter((s) => s.category === cat)
              .map((slot) => (
                <Card key={slot.key} className={formCard}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-start justify-between gap-2 font-heading text-base">
                      <span>
                        <span className="mr-1.5 text-brand-amber-text">
                          #{slot.number}
                        </span>
                        {slot.label}
                      </span>
                    </CardTitle>
                    <CardDescription>{slot.where}</CardDescription>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      ID: {slot.key}
                    </p>
                    {sameAd(slot) && (
                      <p className="text-xs font-semibold text-brand-amber-text">
                        Same ad on desktop and mobile
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="grid gap-2">
                    {DEVICES.filter((d) => sizeOf(slot, d.key)).map((d) => {
                      const p = slot.placements[d.key];
                      return (
                        <div
                          key={d.key}
                          className="flex items-center gap-3 rounded-xl border px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">
                              {d.label}{" "}
                              <span className="font-normal text-muted-foreground">
                                {sizeText(sizeOf(slot, d.key))}
                              </span>
                            </p>
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              {p?.enabled ? (
                                <CircleCheckIcon className="size-3 text-success" />
                              ) : (
                                <CircleIcon className="size-3" />
                              )}
                              {p?.enabled ? "Live" : "Off"} · {kindLabel(p)}
                            </p>
                          </div>
                          <Switch
                            checked={p?.enabled ?? false}
                            onCheckedChange={(v) => void toggle(slot, d.key, v)}
                            aria-label={`${slot.label}, ${d.label}: on or off`}
                          />
                        </div>
                      );
                    })}
                    <Button
                      variant="outline"
                      className="h-10"
                      onClick={() => setEditing(slot)}
                    >
                      <Settings2Icon /> Set
                    </Button>
                  </CardContent>
                </Card>
              ))}
          </div>
        </section>
      ))}

      <AdsenseCard />

      <SetDialog
        slot={editing}
        onClose={() => setEditing(null)}
        onSaved={() => void load()}
      />
      {slots && (
        <BrandBannerDialog
          open={brandOpen}
          slots={slots}
          onClose={() => setBrandOpen(false)}
          onSaved={() => void load()}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Set: one slot, Desktop / Mobile tabs, kind, fields and the live preview
// ---------------------------------------------------------------------------

function SetDialog({
  slot,
  onClose,
  onSaved,
}: {
  slot: Slot | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [device, setDevice] = useState<AdDevice>("DESKTOP");
  const [drafts, setDrafts] = useState<Record<AdDevice, AdDraft>>({
    DESKTOP: toDraft(null),
    MOBILE: toDraft(null),
  });
  const [busy, setBusy] = useState(false);
  // One ad for both devices: edited once, saved to both
  const [same, setSame] = useState(false);
  const [last, setLast] = useState<Slot | null>(null);
  if (slot !== last) {
    setLast(slot);
    if (slot) {
      setDevice(slot.desktop ? "DESKTOP" : "MOBILE");
      setDrafts({
        DESKTOP: toDraft(slot.placements.DESKTOP),
        MOBILE: toDraft(slot.placements.MOBILE),
      });
      setSame(sameAd(slot));
    }
  }
  if (!slot) return null;
  const both = !!(slot.desktop && slot.mobile);
  // With "same ad", the desktop draft is the one being edited
  const active: AdDevice = same && both ? "DESKTOP" : device;
  const size = sizeOf(slot, active)!;
  const draft = drafts[active];
  const set = (patch: Partial<AdDraft>) =>
    setDrafts((d) => ({ ...d, [active]: { ...d[active], ...patch } }));
  const deviceWord =
    same && both
      ? "desktop + mobile"
      : active === "DESKTOP"
        ? "desktop"
        : "mobile";

  const toggleSame = (on: boolean) => {
    // Start from the ad on screen, so nothing typed is lost either way
    setDrafts((d) => ({ DESKTOP: d[active], MOBILE: d[active] }));
    setSame(on);
  };

  const save = async () => {
    setBusy(true);
    try {
      const targets: AdDevice[] =
        same && both ? ["DESKTOP", "MOBILE"] : [active];
      for (const t of targets)
        await apiJson(`/api/admin/ads/${slot.key}/${t.toLowerCase()}`, {
          method: "PUT",
          json: toBody(draft),
        });
      if (same && both) setDrafts({ DESKTOP: draft, MOBILE: draft });
      toast.success(
        draft.enabled
          ? `Live now on ${deviceWord}`
          : `Saved (switched off on ${deviceWord})`,
      );
      onSaved();
    } catch (err) {
      toast.error((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-heading">
            #{slot.number} {slot.label}
          </DialogTitle>
          <DialogDescription>
            {slot.where}. Slot ID <span className="font-mono">{slot.key}</span>.
          </DialogDescription>
        </DialogHeader>

        {both && (
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3">
            <span>
              <span className="block text-sm font-semibold">
                Same ad on desktop and mobile
              </span>
              <span className="block text-xs text-muted-foreground">
                Set it once; it fits each size ({sizeText(slot.desktop)} and{" "}
                {sizeText(slot.mobile)}). Turn off to use a different ad on
                each.
              </span>
            </span>
            <Switch
              checked={same}
              onCheckedChange={toggleSame}
              aria-label="Same ad on desktop and mobile"
            />
          </label>
        )}

        {!(same && both) && (
          <div
            role="tablist"
            aria-label="Device"
            className="grid grid-cols-2 gap-2"
          >
            {DEVICES.map((d) => {
              const s = sizeOf(slot, d.key);
              return (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={device === d.key}
                  disabled={!s}
                  onClick={() => setDevice(d.key)}
                  className={cn(
                    "h-11 rounded-xl border text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
                    device === d.key
                      ? "border-primary bg-primary/10 text-brand-amber-text"
                      : "hover:bg-muted",
                  )}
                >
                  {d.label} · {s ? sizeText(s) : "not used"}
                </button>
              );
            })}
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border bg-muted/40 px-4 py-3">
          <span>
            <span className="block text-sm font-semibold">
              Show this ad ({deviceWord})
            </span>
            <span className="block text-xs text-muted-foreground">
              Off or empty = nothing on the site (no box, gap or label).
            </span>
          </span>
          <Switch
            checked={draft.enabled}
            onCheckedChange={(v) => set({ enabled: v })}
          />
        </label>

        <div
          role="radiogroup"
          aria-label="Ad type"
          className="grid grid-cols-3 gap-2"
        >
          {(
            [
              {
                k: "CODE",
                label: "Code",
                hint: "AdSense, Adsterra, HTML/JS",
                icon: CodeXmlIcon,
              },
              {
                k: "IMAGE",
                label: "Image",
                hint: "Banner or poster",
                icon: ImageIcon,
              },
              {
                k: "TEXT",
                label: "Text",
                hint: "Heading + description",
                icon: TypeIcon,
              },
            ] as const
          ).map((o) => (
            <button
              key={o.k}
              type="button"
              role="radio"
              aria-checked={draft.kind === o.k}
              onClick={() => set({ kind: o.k })}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 text-center transition",
                draft.kind === o.k
                  ? "border-primary bg-primary/10 text-brand-amber-text ring-1 ring-primary"
                  : "hover:bg-muted",
              )}
            >
              <o.icon className="size-4" aria-hidden="true" />
              <span className="text-sm font-semibold">{o.label}</span>
              <span className="text-[11px] text-muted-foreground">
                {o.hint}
              </span>
            </button>
          ))}
        </div>

        {draft.kind === "CODE" && (
          <div className="grid gap-2">
            <Label htmlFor="ad-code">Ad code</Label>
            <Textarea
              id="ad-code"
              value={draft.code}
              onChange={(e) => set({ code: e.target.value })}
              spellCheck={false}
              placeholder={
                '<ins class="adsbygoogle" data-ad-client="ca-pub-…" data-ad-slot="…"></ins>'
              }
              className="max-h-64 min-h-32 font-mono text-xs [field-sizing:fixed]"
            />
            <p className="text-xs text-muted-foreground">
              {isAdsenseCode(draft.code)
                ? "Google AdSense code: shown natively, tagged for children and non-personalised."
                : "Other ad code runs in a sealed box on the site: it can't see students' accounts or the page."}
            </p>
          </div>
        )}
        {draft.kind === "IMAGE" && (
          <ImageFields draft={draft} set={set} slotWidth={size.width} />
        )}
        {draft.kind === "TEXT" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="ad-heading">Heading</Label>
              <Input
                id="ad-heading"
                className={inputClass}
                maxLength={80}
                value={draft.heading}
                onChange={(e) => set({ heading: e.target.value })}
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="ad-desc">Description</Label>
              <Textarea
                id="ad-desc"
                maxLength={200}
                value={draft.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </div>
            <LinkSponsor draft={draft} set={set} />
          </div>
        )}

        <div className="grid gap-2">
          <span className="text-sm font-medium">Preview</span>
          {same && both ? (
            <div className="grid gap-3">
              <p className="text-xs font-semibold text-muted-foreground">
                Desktop
              </p>
              <AdPreview draft={draft} size={slot.desktop!} />
              <p className="text-xs font-semibold text-muted-foreground">
                Mobile
              </p>
              <AdPreview draft={draft} size={slot.mobile!} />
            </div>
          ) : (
            <AdPreview draft={draft} size={size} />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={onClose}>
            Close
          </Button>
          <Button
            className={pressable}
            onClick={() => void save()}
            disabled={busy}
          >
            {busy && <Loader2Icon className="animate-spin" />} Save {deviceWord}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LinkSponsor({
  draft,
  set,
}: {
  draft: AdDraft;
  set: (p: Partial<AdDraft>) => void;
}) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="ad-link">Click link</Label>
        <Input
          id="ad-link"
          className={inputClass}
          inputMode="url"
          placeholder="https://… or /notes"
          value={draft.linkUrl}
          onChange={(e) => set({ linkUrl: e.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="ad-sponsor">Sponsor name</Label>
        <Input
          id="ad-sponsor"
          className={inputClass}
          maxLength={80}
          value={draft.sponsorName}
          onChange={(e) => set({ sponsorName: e.target.value })}
        />
      </div>
    </>
  );
}

function ImageFields({
  draft,
  set,
  slotWidth,
}: {
  draft: AdDraft;
  set: (p: Partial<AdDraft>) => void;
  slotWidth: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const pic = await uploadAdPicture(file, slotWidth);
      set({
        imageUrl: pic.imageUrl,
        imageWidth: pic.width,
        imageHeight: pic.height,
      });
    } catch (err) {
      toast.error((err as ApiError).message);
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor="ad-img">Picture</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="ad-img"
            className={cn(inputClass, "min-w-0 flex-1")}
            inputMode="url"
            placeholder="https://… (or upload)"
            value={draft.imageUrl}
            onChange={(e) =>
              set({
                imageUrl: e.target.value,
                imageWidth: null,
                imageHeight: null,
              })
            }
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={upload}
          />
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <UploadIcon />
            )}{" "}
            Upload
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Uploads are kept at 2× the slot width ({slotWidth * 2} px) so they
          stay sharp. The picture fits the slot width; its height follows.
        </p>
      </div>
      <LinkSponsor draft={draft} set={set} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// "+ New Brand Banner / Poster": one picture into several slots
// ---------------------------------------------------------------------------

function BrandBannerDialog({
  open,
  slots,
  onClose,
  onSaved,
}: {
  open: boolean;
  slots: Slot[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<AdDraft>({
    ...toDraft(null),
    enabled: true,
  });
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<AdDraft>) => setDraft((d) => ({ ...d, ...p }));
  const options = slots.flatMap((s) =>
    DEVICES.filter((d) => sizeOf(s, d.key)).map((d) => ({
      id: `${s.key}:${d.key}`,
      slot: s,
      device: d,
      size: sizeOf(s, d.key)!,
    })),
  );
  const widest = Math.max(
    970,
    ...options.filter((o) => targets.includes(o.id)).map((o) => o.size.width),
  );

  const apply = async () => {
    setBusy(true);
    try {
      const r = await apiJson<{ applied: number }>(
        "/api/admin/ads/brand-banner",
        {
          method: "POST",
          json: {
            imageUrl: draft.imageUrl,
            imageWidth: draft.imageWidth,
            imageHeight: draft.imageHeight,
            linkUrl: draft.linkUrl || null,
            sponsorName: draft.sponsorName || null,
            targets: targets.map((t) => ({
              slotKey: t.split(":")[0],
              device: t.split(":")[1],
            })),
          },
        },
      );
      toast.success(
        `Brand banner is live in ${r.applied} slot${r.applied === 1 ? "" : "s"}`,
      );
      onSaved();
      onClose();
      setDraft({ ...toDraft(null), enabled: true });
      setTargets([]);
    } catch (err) {
      toast.error((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading">
            New Brand Banner / Poster
          </DialogTitle>
          <DialogDescription>
            One picture, put live in every slot you tick. The picture fits each
            slot&apos;s width.
          </DialogDescription>
        </DialogHeader>
        <ImageFields draft={draft} set={set} slotWidth={widest} />
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold">Show it in</legend>
          <div className="grid max-h-64 gap-1.5 overflow-y-auto rounded-xl border p-2 sm:grid-cols-2">
            {options.map((o) => (
              <label
                key={o.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--primary)]"
                  checked={targets.includes(o.id)}
                  onChange={(e) =>
                    setTargets((t) =>
                      e.target.checked
                        ? [...t, o.id]
                        : t.filter((x) => x !== o.id),
                    )
                  }
                />
                <span className="min-w-0 flex-1 truncate">
                  #{o.slot.number} {o.slot.label} · {o.device.label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {sizeText(o.size)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {draft.imageUrl && (
          <div className="grid gap-2">
            <span className="text-sm font-medium">
              Preview (first slot ticked)
            </span>
            <AdPreview
              draft={{ ...draft, kind: "IMAGE" }}
              size={
                options.find((o) => targets.includes(o.id))?.size ?? {
                  width: 728,
                  height: 90,
                }
              }
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className={pressable}
            disabled={busy || !draft.imageUrl || targets.length === 0}
            onClick={() => void apply()}
          >
            {busy && <Loader2Icon className="animate-spin" />} Put live in{" "}
            {targets.length} slot{targets.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// AdSense: publisher ID, verification tags, ads.txt, with copy buttons
// ---------------------------------------------------------------------------

interface AdsenseSettings {
  publisherId: string;
  adsTxt: string;
  verification: boolean;
  showNotice: boolean;
}

function AdsenseCard() {
  const id = useId();
  const [s, setS] = useState<AdsenseSettings | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    apiJson<{ setting: { value: AdsenseSettings } }>(
      "/api/admin/settings/adsense",
    )
      .then((r) => setS(r.setting.value))
      .catch((err: ApiError) => toast.error(err.message));
  }, []);
  if (!s) return <Skeleton className="h-64 rounded-2xl" />;

  const script = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${s.publisherId}" crossorigin="anonymous"></script>`;
  const meta = `<meta name="google-adsense-account" content="${s.publisherId}">`;
  const save = async () => {
    setBusy(true);
    try {
      const r = await apiJson<{ setting: { value: AdsenseSettings } }>(
        "/api/admin/settings/adsense",
        { method: "PUT", json: s },
      );
      setS(r.setting.value);
      toast.success("AdSense settings saved: live on the site now");
    } catch (err) {
      toast.error((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={formCard}>
      <CardHeader>
        <CardTitle className="font-heading text-lg">Google AdSense</CardTitle>
        <CardDescription>
          The verification tags are in every page&apos;s head and the ads.txt
          line is at myclasscourse.in/ads.txt. Every AdSense ad is
          non-personalised and tagged for children (most students are under 18).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor={`${id}-pub`}>Publisher ID</Label>
            <Input
              id={`${id}-pub`}
              className={cn(inputClass, "font-mono")}
              value={s.publisherId}
              onChange={(e) =>
                setS({ ...s, publisherId: e.target.value.trim() })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-txt`}>ads.txt line</Label>
            <Input
              id={`${id}-txt`}
              className={cn(inputClass, "font-mono text-xs")}
              value={s.adsTxt}
              onChange={(e) => setS({ ...s, adsTxt: e.target.value })}
            />
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 sm:col-span-2">
            <span>
              <span className="block text-sm font-semibold">
                AdSense verification tags in every page&apos;s head
              </span>
              <span className="block text-xs text-muted-foreground">
                Needed for Google to verify the site and to show AdSense ads.
              </span>
            </span>
            <Switch
              checked={s.verification}
              onCheckedChange={(v) => setS({ ...s, verification: v })}
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 sm:col-span-2">
            <span>
              <span className="block text-sm font-semibold">
                Show students a one-time note about ads
              </span>
              <span className="block text-xs text-muted-foreground">
                &quot;We show non-personalised ads to keep Class Course
                free…&quot;
              </span>
            </span>
            <Switch
              checked={s.showNotice}
              onCheckedChange={(v) => setS({ ...s, showNotice: v })}
            />
          </label>
        </div>
        <CopyRow label="(a) Script in every page's <head>" value={script} />
        <CopyRow label="(b) Meta tag in every page's <head>" value={meta} />
        <CopyRow
          label="(c) ads.txt (myclasscourse.in/ads.txt)"
          value={s.adsTxt}
        />
        <div className="rounded-xl bg-muted/50 p-4 text-sm">
          <p className="mb-2 font-semibold">
            Before pressing Verify in AdSense
          </p>
          <ul className="grid gap-1.5 text-muted-foreground">
            <li>
              <CheckIcon className="mr-1.5 inline size-3.5 text-success" />
              In AdSense, keep <strong>Auto ads OFF</strong>: Google&apos;s own
              ad placement can&apos;t carry the children&apos;s tag and could
              put ads in quizzes.
            </li>
            <li>
              <CheckIcon className="mr-1.5 inline size-3.5 text-success" />
              In Google Search Console, tag the site as directed to children
              (Google&apos;s recommended site-wide setting).
            </li>
            <li>
              <CheckIcon className="mr-1.5 inline size-3.5 text-success" />
              Mention ads and Google AdSense in the Privacy Policy.
            </li>
          </ul>
        </div>
        <Button
          className={cn(pressable, "justify-self-start")}
          disabled={busy}
          onClick={() => void save()}
        >
          {busy && <Loader2Icon className="animate-spin" />} Save AdSense
          settings
        </Button>
      </CardContent>
    </Card>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-start gap-2">
        <code className="min-w-0 flex-1 break-all rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs">
          {value}
        </code>
        <Button
          type="button"
          variant="outline"
          className="h-9 shrink-0"
          onClick={() =>
            void navigator.clipboard.writeText(value).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              },
              () =>
                toast.error(
                  "Couldn't copy. Select the text and copy it yourself.",
                ),
            )
          }
        >
          {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      {copied && (
        <Badge variant="outline" className="sr-only">
          Copied
        </Badge>
      )}
    </div>
  );
}
