import { useState } from 'react';
import { ArrowLeft, ClipboardList, Pencil, Play, Search } from 'lucide-react';
import { Panel } from '../shared/panel';
import { control } from '../shared/field';
import { LiveCamera } from './live-camera';
import { PaperAnswerKey } from './paper-answer-key';
import { ListPages, PaperStatus, paperStatus, when } from './paper-catalog';
import { primary, subtle } from '../students/admission-fields';
import type { Paper } from './exams';

export function PaperDetails({
  paper,
  role,
  now,
  group,
  busy,
  back,
  backLabel = 'All papers',
  start,
  edit,
  review,
  refresh,
}: {
  paper: Paper;
  role: string;
  now: number;
  group?: string;
  busy: boolean;
  back: () => void;
  backLabel?: string;
  start: () => void;
  edit: () => void;
  review: (studentId: string) => void;
  refresh: () => void;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const seat = paper.seats[0];
  const isStudent = role === 'STUDENT';
  const showAnswerSheet =
    isStudent &&
    Boolean(seat?.submitted) &&
    now >= Date.parse(paper.ends) &&
    (!paper.series || paper.released);
  const staff = role === 'ADMIN' || role === 'FACULTY';
  const status = paperStatus(paper, now);
  const filtered = paper.seats.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const size = 10;
  const page = Math.min(index, Math.max(0, Math.ceil(filtered.length / size) - 1));
  const editable = paper.editUntil && now < Date.parse(paper.editUntil);
  return (
    <div className="w-full min-w-0 space-y-4">
      <button type="button" className={subtle} onClick={back}>
        <ArrowLeft size={16} className="mr-2 inline" />
        {backLabel}
      </button>
      <Panel
        title={paper.title}
        subtitle={(paper.series ? 'Exam · ' + paper.series : 'Test') + (group ? ' · ' + group : '')}
        action={<PaperStatus paper={paper} now={now} />}
      >
        <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Opens (IST)', when(paper.starts)],
            ['Closes (IST)', when(paper.ends)],
            ['Duration', paper.minutes + ' min'],
            ['Maximum marks', String(paper.maximum)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 bg-slate-50 px-4 py-3.5">
              <dt className="text-xs font-medium text-slate-600">{label}</dt>
              <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {paper.editUntil && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {editable && (
              <button type="button" className={subtle} onClick={edit}>
                <Pencil size={15} className="mr-2 inline" />
                Edit paper
              </button>
            )}
            <span className="text-sm text-slate-600">
              {editable ? 'Editable until ' : 'Editing closed at '}
              {when(paper.editUntil)} IST · 5 minutes before start
            </span>
          </div>
        )}
        {showAnswerSheet && seat && (
          <button
            type="button"
            className={primary + ' mt-4'}
            disabled={busy}
            onClick={() => review(seat.studentId)}
          >
            <ClipboardList size={16} /> View answer sheet
          </button>
        )}
        {isStudent && seat?.submitted && !showAnswerSheet && (
          <p className="mt-4 rounded-xl border bg-slate-50 p-3 text-sm text-slate-700">
            {paper.series
              ? 'Your answer sheet will be available after the exam series results are released.'
              : 'Your answer sheet will be available after the test window closes.'}
          </p>
        )}
        {isStudent && seat && !seat.submitted && status === 'Open' && (
          <button type="button" className={primary + ' mt-4'} disabled={busy} onClick={start}>
            <Play size={16} />
            {seat.deadline ? 'Resume' : 'Start'} paper
          </button>
        )}
      </Panel>
      <Panel
        title={staff ? 'Performance' : 'Attempt status'}
        subtitle={
          staff
            ? paper.seats.filter((s) => s.submitted).length + ' of ' + paper.seats.length + ' submitted'
            : undefined
        }
        action={
          staff &&
          paper.seats.length > 10 && (
            <label className="relative max-w-full">
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
              <input
                type="search"
                aria-label="Find student"
                placeholder="Find student"
                className={control + ' pl-9'}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIndex(0);
                }}
              />
            </label>
          )
        }
      >
        {filtered.length ? (
          <div
            tabIndex={0}
            role="region"
            aria-label="Paper performance"
            className="overflow-x-auto rounded-xl border focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-3">
                    Student
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Marks
                  </th>
                  {staff && (
                    <th scope="col" className="px-3 py-3 text-right">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(page * size, (page + 1) * size).map((s) => {
                  const live = s.deadline && Date.parse(s.deadline) > now && !s.submitted;
                  const label = s.submitted
                    ? s.score === null
                      ? paper.series
                        ? 'Awaiting release'
                        : status === 'Closed'
                          ? 'Finalizing'
                          : 'Submitted ? results pending'
                      : 'Submitted'
                    : live
                      ? 'In progress'
                      : status === 'Closed'
                        ? s.deadline
                          ? 'Finalizing'
                          : 'Absent'
                        : status === 'Open'
                          ? 'Not started'
                          : 'Scheduled';
                  return (
                    <tr key={s.studentId} className="border-t">
                      <th scope="row" className="min-w-24 break-words px-3 py-2.5 font-medium">
                        {s.name}
                      </th>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            'inline-block rounded-full px-2 py-1 text-xs font-medium ' +
                            (s.submitted
                              ? 'bg-emerald-50 text-emerald-800'
                              : label === 'Absent'
                                ? 'bg-rose-50 text-rose-800'
                                : live
                                  ? 'bg-sky-50 text-sky-800'
                                  : 'bg-slate-100 text-slate-700')
                          }
                        >
                          {label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums">
                        {s.score === null ? '—' : s.score + ' / ' + paper.maximum}
                      </td>
                      {staff && (
                        <td className="px-3 py-2.5 text-right">
                          {s.submitted ? (
                            <button
                              type="button"
                              disabled={busy}
                              className={subtle + ' inline-flex items-center gap-1.5'}
                              onClick={() => review(s.studentId)}
                            >
                              <ClipboardList size={15} className="shrink-0" />
                              Review answers
                            </button>
                          ) : role === 'FACULTY' && live && s.deadline ? (
                            <LiveCamera
                              viewer
                              paperId={paper.id}
                              studentId={s.studentId}
                              deadline={s.deadline}
                            />
                          ) : (
                            <span aria-hidden="true">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            {query ? 'No students match your search.' : 'No student attempts for this paper.'}
          </p>
        )}
        <ListPages page={page} size={size} count={filtered.length} change={setIndex} />
      </Panel>
      {paper.questions && (
        <PaperAnswerKey
          questions={paper.questions}
          paperId={paper.id}
          revision={paper.keyRevision}
          canCorrect={
            !!paper.canCorrectKey &&
            status === 'Closed' &&
            !paper.seats.some((seat) => seat.deadline && !seat.submitted)
          }
          saved={refresh}
        />
      )}
    </div>
  );
}
