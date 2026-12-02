import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, GraduationCap, History, TrendingUp } from "lucide-react";
import type { WorkplaceArrival } from "@/game/career-workplace-arrival";
import { CareerPanel } from "@/components/game/CareerPanel";
import { Button } from "@/components/ui/button";
import { q, formatNaira } from "@/lib/game";
import { loadCareerLifeHistory, loadCareerLifeSummary } from "@/lib/career-life-service";
import { EducationPage } from "@/routes/_authenticated/_game/education";
import "./career-learning.css";

const tabs = [
  { name: "Overview", icon: TrendingUp },
  { name: "Opportunities", icon: BriefcaseBusiness },
  { name: "Work history", icon: History },
  { name: "Learning", icon: GraduationCap },
] as const;

/**
 * Career Life. In the phone it has no Learning tab, and its Opportunities tab shows the
 * `opportunities` content (a plain job list there).
 */
export function CareerLifeApp({
  opportunities,
  phone = false,
  workplaceArrival,
  onWorkActivity,
}: {
  opportunities: ReactNode;
  phone?: boolean;
  workplaceArrival?: WorkplaceArrival | undefined;
  onWorkActivity?: ((working: boolean) => void) | undefined;
}) {
  const visibleTabs = phone ? tabs.filter((item) => item.name !== "Learning") : tabs;
  const notice = phone
    ? "Your career record could not be loaded. Opportunities are still available."
    : "Your career record could not be loaded. Opportunities and Learning are still available.";
  const [tab, setTab] = useState<string>("Overview");
  const [offset, setOffset] = useState(0);
  const { data: character } = useQuery(q.character());
  const summary = useQuery({
    queryKey: ["careerLifeSummary", character?.id],
    queryFn: loadCareerLifeSummary,
    enabled: !!character?.id,
    retry: false,
  });
  const history = useQuery({
    queryKey: ["careerLifeHistory", character?.id, offset],
    queryFn: () => loadCareerLifeHistory(offset),
    enabled: !!character?.id && tab === "Work history",
    retry: false,
  });
  const current = summary.data?.employments.find((job) => job.current);
  return (
    <div className="career-learning-app" data-career-phone={phone ? "" : undefined}>
      <header className="career-page-heading">
        <h1>Jobs and Career</h1>
      </header>
      <nav className="learning-tabs" aria-label="Jobs and Career sections">
        {visibleTabs.map(({ name, icon: Icon }) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? "page" : undefined}
            onClick={() => setTab(name)}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </nav>
      {tab === "Opportunities" ? (
        opportunities
      ) : tab === "Learning" ? (
        <EducationPage phoneMode />
      ) : (
        <>
          {summary.isPending && <p role="status">Loading your career record…</p>}
          {summary.isError && (
            <div className="learning-notice" role="alert">
              <p>{notice}</p>
              <Button variant="plain" onClick={() => void summary.refetch()}>
                Retry career record
              </Button>
            </div>
          )}
          {summary.data && (
            <>
              {tab === "Overview" ? (
                <>
                  <dl className="career-metric-grid" aria-label="Career overview">
                    <div>
                      <dt>Recorded earnings</dt>
                      <dd>{formatNaira(summary.data.earned)}</dd>
                    </div>
                    <div>
                      <dt>Completed shifts</dt>
                      <dd>{summary.data.shifts.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Career level</dt>
                      <dd>{current ? `Level ${current.level}` : "Not started"}</dd>
                    </div>
                    <div>
                      <dt>Workplaces</dt>
                      <dd>{summary.data.employments.length}</dd>
                    </div>
                  </dl>
                  <section className="career-active-overview" aria-label="Current employment">
                    <div className="career-active-heading">
                      <div>
                        <span>YOUR CURRENT JOB</span>
                        <h2>{current?.name ?? "No active job"}</h2>
                      </div>
                      {current && <strong>{current.location ?? "Workplace not recorded"}</strong>}
                    </div>
                    {current ? (
                      <dl className="career-active-facts">
                        <div>
                          <dt>Career level</dt>
                          <dd>{current.level} / 3</dd>
                        </div>
                        <div>
                          <dt>Completed shifts</dt>
                          <dd>{current.shifts.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt>Last worked</dt>
                          <dd>
                            {current.lastWorkedAt
                              ? new Date(current.lastWorkedAt).toLocaleDateString()
                              : "Not yet"}
                          </dd>
                        </div>
                        <div>
                          <dt>Qualification</dt>
                          <dd>{current.requiredCourse ?? "None"}</dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="career-no-job">
                        No active employment. Choose an opportunity to get started.
                      </p>
                    )}
                    <Button className="mt-3" onClick={() => setTab("Opportunities")}>
                      {current ? "Find another job" : "Browse jobs"}
                    </Button>
                  </section>
                </>
              ) : (
                <section className="learning-records" aria-label="Current and past jobs">
                  <div className="career-section-heading">
                    <div>
                      <h2>Work history</h2>
                      <p>Your current and previous employment records.</p>
                    </div>
                    <span>{summary.data.employments.length} records</span>
                  </div>
                  {summary.data.employments.length === 0 ? (
                    <div className="career-empty-state">
                      Your work history will appear here after your first job.
                    </div>
                  ) : (
                    <div
                      className="career-table-wrap"
                      role="region"
                      aria-label="Employment history table"
                      tabIndex={0}
                    >
                      <table className="career-history-table">
                        <thead>
                          <tr>
                            <th scope="col">Job</th>
                            <th scope="col">Level</th>
                            <th scope="col">Workplace</th>
                            <th scope="col">From</th>
                            <th scope="col">Last worked</th>
                            <th scope="col">Shifts</th>
                            <th scope="col">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.data.employments.map((job) => (
                            <tr key={job.id}>
                              <th scope="row">{job.name}</th>
                              <td>Level {job.level}</td>
                              <td>{job.location ?? "—"}</td>
                              <td>{new Date(job.hiredAt).toLocaleDateString()}</td>
                              <td>
                                {job.lastWorkedAt
                                  ? new Date(job.lastWorkedAt).toLocaleDateString()
                                  : job.current
                                    ? "—"
                                    : "Not recorded"}
                              </td>
                              <td>{job.shifts.toLocaleString()}</td>
                              <td>
                                <span
                                  className={
                                    job.current ? "career-status-current" : "career-status-past"
                                  }
                                >
                                  {job.current ? "Current" : "Past"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <p className="learning-caption">
                    Employment dates and shift totals come from your saved career records.
                    Historical departure dates are shown only when recorded.
                  </p>
                </section>
              )}
            </>
          )}
          {tab === "Overview" && (
            <CareerPanel
              mode="current"
              workplaceArrival={workplaceArrival}
              onWorkActivity={onWorkActivity}
            />
          )}
          {tab === "Work history" && (
            <section className="learning-records" aria-label="Career timeline">
              <h2>Activity & pay</h2>
              {history.isPending && <p role="status">Loading activity…</p>}
              {history.isError && (
                <div role="alert">
                  <p>Activity could not be loaded.</p>
                  <Button variant="plain" onClick={() => void history.refetch()}>
                    Retry activity
                  </Button>
                </div>
              )}
              {history.data?.rows.length === 0 && <p>No activity on this page.</p>}
              <ol className="career-timeline">
                {history.data?.rows.map((row) => (
                  <li key={row.id}>
                    <div>
                      <span className="learning-kicker">
                        {row.kind === "payment" ? "SHIFT PAYMENT" : row.kind.toUpperCase()}
                      </span>
                      <p>{row.label}</p>
                      <time dateTime={row.at}>{new Date(row.at).toLocaleString()}</time>
                    </div>
                    <strong>
                      {row.amount !== null ? formatNaira(row.amount) : `Level ${row.level}`}
                    </strong>
                  </li>
                ))}
              </ol>
              <div className="learning-pagination">
                <Button
                  variant="plain"
                  disabled={offset === 0 || history.isFetching}
                  onClick={() => setOffset(Math.max(0, offset - 20))}
                >
                  Newer
                </Button>
                <span>Page {offset / 20 + 1}</span>
                <Button
                  variant="plain"
                  disabled={!history.data?.hasMore || history.isFetching}
                  onClick={() => setOffset(offset + 20)}
                >
                  Older
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
