"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AddVideoCard, VideoList } from "@/components/admin/content/videos-tab";
import { PageHeader } from "@/components/admin/page-header";
import { useFilterParams } from "@/components/admin/quiz/filters";
import { Attachment, AttachPicker } from "@/components/admin/sales/note-dialogs";
import { inputClass } from "@/components/admin/styles";
import { ApiError, apiJson } from "@/lib/api";
import type { Video } from "@/lib/content";

interface PlacedVideo extends Video {
  chapter: {
    id: string;
    number: number;
    title: string;
    isPublished: boolean;
    subject: { id: string; name: string; medium: { name: string }; classLevel: { name: string } };
  };
}

interface VideoPage {
  videos: PlacedVideo[];
  total: number;
  page: number;
  totalPages: number;
}

// Adding a video without opening its chapter first (client, 2 Jan 2027), and
// every video on the site in one list. Same form and list as the chapter's tab.
function Videos() {
  const { params, set } = useFilterParams();
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);
  const [target, setTarget] = useState<Attachment>({ subjectId: null, chapterId: null });
  const [data, setData] = useState<VideoPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiJson<VideoPage>(`/api/admin/videos?${new URLSearchParams({ q, page: String(page) })}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err: ApiError) => setError(err.message));
  }, [q, page]);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <PageHeader title="Videos" description="Choose the chapter, paste the YouTube link, and it's on the site." />

      {/* The chapter stays chosen after adding, for several videos in a row */}
      <AddVideoCard
        chapterId={target.chapterId}
        onAdded={load}
        description="Any YouTube link works: a normal video, a Short or youtu.be. Choose where it goes first."
      >
        <AttachPicker value={target} onChange={setTarget} chapterOnly />
      </AddVideoCard>

      <section className="space-y-3" aria-labelledby="all-videos">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="all-videos" className="font-heading text-lg font-bold">
            All videos {data && <span className="text-sm font-normal text-muted-foreground tabular-nums">{data.total}</span>}
          </h2>
          <form
            role="search"
            className="relative w-full sm:w-72"
            onSubmit={(e) => {
              e.preventDefault();
              set({ q: search.trim() });
            }}
          >
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value && q) set({ q: null });
              }}
              placeholder="Video or chapter name"
              aria-label="Search videos"
              maxLength={100}
            />
          </form>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!data && !error && <Skeleton className="h-64 rounded-2xl" />}
        {data && data.videos.length === 0 && (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {q ? `No video or chapter matches “${q}”.` : "No videos yet. Add the first one above."}
          </p>
        )}
        {data && (
          <VideoList
            videos={data.videos}
            setVideos={(videos) => setData((d) => (d ? { ...d, videos } : d))}
            onChanged={load}
            place={({ chapter }) => (
              <>
                <Link
                  href={`/catalog/subjects/${chapter.subject.id}/chapters/${chapter.id}?tab=videos`}
                  className="hover:text-foreground hover:underline"
                >
                  {chapter.subject.medium.name} · {chapter.subject.classLevel.name} · {chapter.subject.name} · {chapter.number}. {chapter.title}
                </Link>
                {!chapter.isPublished && " (chapter not published yet)"}
              </>
            )}
          />
        )}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
            <span className="tabular-nums">
              Page {page} of {data.totalPages}
            </span>
            <Button variant="outline" size="icon" className="size-9" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} aria-label="Previous page">
              <ChevronLeftIcon />
            </Button>
            <Button variant="outline" size="icon" className="size-9" disabled={page >= data.totalPages} onClick={() => set({ page: String(page + 1) })} aria-label="Next page">
              <ChevronRightIcon />
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

export default function VideosPage() {
  return (
    <Suspense>
      <Videos />
    </Suspense>
  );
}
