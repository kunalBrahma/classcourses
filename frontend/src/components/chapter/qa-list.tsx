import { Fragment } from "react";
import { DifficultyBadge } from "@/components/chapter/difficulty-badge";
import type { QaItem } from "@/lib/server-api";
import { QuestionFigure } from "@/components/chapter/question-figure";

// Question-answers: question, then the answer in a tinted box. The HTML was
// sanitised by the backend on save (the XSS boundary), so it renders as-is.
// `ad` (ad slot 6) goes after every 10 questions, never after the last one.
export function QaList({
  items,
  ad,
}: {
  items: QaItem[];
  ad?: React.ReactNode;
}) {
  return (
    <ol translate="no" className="notranslate grid gap-4">
      {items.map((q, i) => (
        <Fragment key={q.id}>
          <li className="card-3d rounded-xl p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 shrink-0 rounded-lg bg-accent px-2 py-0.5 font-heading text-sm font-extrabold tabular-nums text-brand-amber-text">
                Q{i + 1}
              </span>
              <div
                className="rich min-w-0 flex-1 font-semibold"
                lang="as"
                dangerouslySetInnerHTML={{ __html: q.question }}
              />
              <DifficultyBadge value={q.difficulty} />
            </div>
            {q.figure && <QuestionFigure figure={q.figure} />}
            <div className="mt-3 rounded-xl border-l-4 border-brand-amber bg-secondary/70 px-4 py-3">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand-amber-text">
                Answer
              </p>
              <div
                className="rich"
                lang="as"
                dangerouslySetInnerHTML={{ __html: q.answer }}
              />
            </div>
          </li>
          {ad && (i + 1) % 10 === 0 && i + 1 < items.length && (
            <li className="contents">{ad}</li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}
