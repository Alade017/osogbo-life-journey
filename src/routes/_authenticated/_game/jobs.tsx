import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useCareerDeadline } from "@/hooks/use-career-deadline";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  BriefcaseBusiness,
  Clock,
  Lock,
  MapPin,
  Search,
  Star,
  Zap,
} from "lucide-react";
import { q, rpc, formatNaira, careerShiftPay, useGameAction } from "@/lib/game";
import { pageMeta } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Chip } from "@/components/game/ui";
import { CardListSkeleton } from "@/components/game/loading-skeletons";
import { cn } from "@/lib/utils";
import { JOB_CATEGORY_LABELS, resolveJobCategory } from "@/lib/job-activity-model";
import {
  checkJobEligibility,
  filterJobListings,
  jobWorkplaceStatus,
  workplaceStatusMessage,
} from "@/lib/job-board-service";
import { formatGameTime } from "@/lib/game-time";
import { workplaceMapHref } from "@/components/map/map-location-links";
import { CareerPanel } from "@/components/game/CareerPanel";
import {
  canUseWorkplaceEntrance,
  requiresWorkplaceApproach,
  workplaceApproachHref,
  type WorkplaceArrival,
} from "@/game/career-workplace-arrival";
import { CareerLifeApp } from "@/components/game/CareerLifeApp";
import { isCareerJob, shiftWindowOpen } from "@/lib/career-rules";
import { useWorldClock } from "@/hooks/use-world-clock";

export const Route = createFileRoute("/_authenticated/_game/jobs")({
  head: () =>
    pageMeta("Jobs and Career", "Your jobs, work history, earnings, and education in Osogbo."),
  component: () => <JobsPage />,
});

function fmt(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function JobsPage({
  workplaceArrival,
  onWorkActivity,
}: {
  workplaceArrival?: WorkplaceArrival | undefined;
  onWorkActivity?: ((working: boolean) => void) | undefined;
} = {}) {
  return (
    <CareerLifeApp
      workplaceArrival={workplaceArrival}
      onWorkActivity={onWorkActivity}
      opportunities={
        <JobBoardPage workplaceArrival={workplaceArrival} onWorkActivity={onWorkActivity} />
      }
    />
  );
}

/** Phone Opportunities: the open jobs as a plain list. Each row shows the job, its place and pay. */
export function PhoneJobList() {
  const [search, setSearch] = useState("");
  const [applicationJobId, setApplicationJobId] = useState<string | null>(null);
  const [applicationComplete, setApplicationComplete] = useState(false);
  const { data: character } = useQuery(q.character());
  const { data: jobs, isLoading, isError, refetch } = useQuery(q.jobs());
  const {
    data: myJobs,
    isLoading: myJobsLoading,
    isError: myJobsError,
    refetch: retryMyJobs,
  } = useQuery(q.myJobs());
  const locationQuery = useQuery(q.locations());
  const { data: locations } = locationQuery;
  const { data: places } = useQuery(q.places());
  const { data: courses } = useQuery(q.educationCourses());
  const { data: myCourses } = useQuery(q.myCourses());
  const { data: playerSkills } = useQuery({
    ...q.playerSkills(),
    enabled: !!character,
  });
  const select = useGameAction(rpc.selectJob, {
    onSuccess: () => {
      setApplicationComplete(true);
      toast.success("You got the job!");
    },
  });

  if (isError)
    return (
      <div className="phone-job-state" role="alert">
        <p>Available jobs could not be loaded.</p>
        <Button variant="plain" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  if (myJobsError)
    return (
      <div className="phone-job-state" role="alert">
        <p>
          Your current employment could not be checked, so job switching is temporarily unavailable.
        </p>
        <Button variant="plain" onClick={() => void retryMyJobs()}>
          Retry
        </Button>
      </div>
    );
  if (isLoading || myJobsLoading || !jobs || !character || !myJobs)
    return <CardListSkeleton label="Loading jobs" cards={3} />;

  const currentEmployment = myJobs?.find((job) => job.is_current);
  const activeJob = jobs.find((job) => job.id === currentEmployment?.job_id);
  const hasActiveCareer = !!activeJob && isCareerJob(activeJob.slug);
  const openJobs = jobs.filter((job) => job.is_available && !isCareerJob(job.slug));
  const searchableJobs = openJobs.map((job) => ({
    ...job,
    searchText: [
      locations?.find((item) => item.id === job.location_id)?.name,
      places?.find((item) => item.id === job.place_id)?.name,
    ]
      .filter(Boolean)
      .join(" "),
  }));
  const visibleJobs = filterJobListings(searchableJobs, search, "all");
  const applicationJob = openJobs.find((job) => job.id === applicationJobId);
  const applicationLocation = locations?.find(
    (location) => location.id === applicationJob?.location_id,
  );
  const applicationPlace = places?.find((place) => place.id === applicationJob?.place_id);

  return (
    <>
      <CareerPanel mode="opportunities" />
      <section className="phone-job-list" aria-label="Available jobs">
        <div className="phone-job-list-heading">
          <h2>Available jobs</h2>
          <span>
            {visibleJobs.length} {visibleJobs.length === 1 ? "job" : "jobs"}
          </span>
        </div>
        <label className="learning-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search opportunities"
            placeholder="Search jobs or workplaces"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {openJobs.length === 0 ? (
          <p className="phone-job-state">No jobs are open right now.</p>
        ) : visibleJobs.length === 0 ? (
          <p className="phone-job-state" role="status">
            No jobs match your search.
          </p>
        ) : (
          <ul>
            {visibleJobs.map((job) => {
              const location = locations?.find((item) => item.id === job.location_id);
              const place = places?.find((item) => item.id === job.place_id);
              const workplaceStatus = jobWorkplaceStatus(
                job.location_id,
                character.current_location_id,
                locations,
                locationQuery,
              );
              const isAtWorkplace = workplaceStatus === "here" || workplaceStatus === "city-wide";
              const requiredCourse = job.required_course_slug
                ? courses?.find((course) => course.slug === job.required_course_slug)
                : undefined;
              const hasCourse =
                !job.required_course_slug ||
                !!myCourses?.some((course) => course.course_id === requiredCourse?.id);
              const eligibility = checkJobEligibility(
                job,
                { level: character.level, skills: playerSkills ?? [] },
                {
                  required: !!job.required_course_slug,
                  completed: hasCourse,
                  ...(requiredCourse?.name ? { name: requiredCourse.name } : {}),
                },
              );
              const isCurrent = job.id === activeJob?.id;
              const locked = !eligibility.eligible;
              return (
                <li key={job.id} className="phone-job-row phone-job-card">
                  <div className="phone-job-card-heading">
                    <span className="phone-job-copy">
                      <strong>{job.name}</strong>
                      <small>{place?.name ?? location?.name ?? "Osogbo"}</small>
                    </span>
                    <strong className="phone-job-pay">{formatNaira(job.salary)}</strong>
                  </div>
                  <p className="phone-job-description">{job.description}</p>
                  <div className="phone-job-meta">
                    <span>{resolveJobCategory(job.category, job.slug, job.name)}</span>
                    <span>{job.duration_minutes} min shifts</span>
                    <span>{job.energy_cost} energy</span>
                  </div>
                  {eligibility.reasons.length > 0 && (
                    <p className="phone-job-requirement" role="status">
                      {eligibility.reasons.join(" ")}
                    </p>
                  )}
                  {isCurrent ? (
                    <span className="phone-job-current" aria-label="Current job">
                      Current job
                    </span>
                  ) : hasActiveCareer ? (
                    <span className="phone-job-location-state">
                      Leave your current career before taking another job.
                    </span>
                  ) : workplaceStatus === "away" && location ? (
                    <Button asChild className="phone-job-action" variant="plain">
                      <a href={workplaceMapHref(location.slug)}>Plan travel to apply</a>
                    </Button>
                  ) : !isAtWorkplace ? (
                    <span className="phone-job-location-state">
                      {workplaceStatusMessage(workplaceStatus)}
                    </span>
                  ) : (
                    <Button
                      className={cn(
                        "phone-job-action",
                        locked ? "phone-job-action--locked" : "phone-job-action--primary",
                      )}
                      variant={locked ? "plain" : "default"}
                      disabled={locked || select.isPending}
                      onClick={() => {
                        setApplicationComplete(false);
                        setApplicationJobId(job.id);
                      }}
                    >
                      {locked ? (
                        (eligibility.reasons[0] ?? "Requirements not met")
                      ) : currentEmployment ? (
                        <>
                          <ArrowLeftRight aria-hidden="true" />
                          <span>Switch to this job</span>
                        </>
                      ) : (
                        <>
                          <BriefcaseBusiness aria-hidden="true" />
                          <span>Take this job</span>
                        </>
                      )}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Dialog
        open={!!applicationJob}
        onOpenChange={(open) => {
          if (!open) setApplicationJobId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review your application</DialogTitle>
            <DialogDescription>
              Confirm this role. The game server will revalidate your character, qualifications and
              employment before applying.
            </DialogDescription>
          </DialogHeader>
          {applicationJob && (
            <div className="career-application-review">
              {applicationComplete ? (
                <div className="career-application-success" role="status">
                  <span aria-hidden="true">✓</span>
                  <strong>Application successful!</strong>
                  <p>You are now employed as {applicationJob.name}.</p>
                  <p>
                    {formatNaira(applicationJob.salary)} per shift ·{" "}
                    {applicationPlace?.name ?? applicationLocation?.name ?? "City-wide role"}
                  </p>
                </div>
              ) : (
                <>
                  <span className="career-application-step">APPLICATION REVIEW</span>
                  <h3>{applicationJob.name}</h3>
                  <p>{applicationPlace?.name ?? applicationLocation?.name ?? "City-wide role"}</p>
                  <dl>
                    <div>
                      <dt>Pay</dt>
                      <dd>{formatNaira(applicationJob.salary)} per shift</dd>
                    </div>
                    <div>
                      <dt>Shift duration</dt>
                      <dd>{applicationJob.duration_minutes} minutes</dd>
                    </div>
                    <div>
                      <dt>Energy required</dt>
                      <dd>{applicationJob.energy_cost}</dd>
                    </div>
                    <div>
                      <dt>Work hours</dt>
                      <dd>
                        {applicationJob.shift_start_hour}:00–{applicationJob.shift_end_hour}:00
                      </dd>
                    </div>
                  </dl>
                  <p className="career-application-note">
                    Changing jobs keeps your recorded work and payment history.
                  </p>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            {applicationComplete ? (
              <Button onClick={() => setApplicationJobId(null)}>Done</Button>
            ) : (
              <>
                <Button variant="plain" onClick={() => setApplicationJobId(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={!applicationJob || select.isPending}
                  onClick={() => {
                    if (applicationJob) select.mutate(applicationJob.id);
                  }}
                >
                  {select.isPending ? "Submitting…" : "Confirm & apply"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function JobBoardPage({
  workplaceArrival,
  onWorkActivity,
}: {
  workplaceArrival?: WorkplaceArrival | undefined;
  onWorkActivity?: ((working: boolean) => void) | undefined;
}) {
  // Shift hours follow real Lagos time, not the character's game clock.
  const worldHour = useWorldClock().data?.hour;
  const [search, setSearch] = useState("");
  const [confirmedJobId, setConfirmedJobId] = useState<string | null>(null);
  const [applicationJobId, setApplicationJobId] = useState<string | null>(null);
  const [applicationComplete, setApplicationComplete] = useState(false);
  const { data: c } = useQuery(q.character());
  const {
    data: jobs,
    isLoading,
    isError: jobsError,
    isFetching: jobsFetching,
    refetch: retryJobs,
  } = useQuery(q.jobs());
  const { data: myJobs } = useQuery(q.myJobs());
  const locationQuery = useQuery(q.locations());
  const { data: locations } = locationQuery;
  const { data: places } = useQuery(q.places());
  const { data: courses } = useQuery(q.educationCourses());
  const { data: myCourses } = useQuery(q.myCourses());
  const { data: playerSkills } = useQuery({
    ...q.playerSkills(),
    enabled: !!c,
  });
  const select = useGameAction(rpc.selectJob, {
    onSuccess: () => {
      setApplicationComplete(true);
      toast.success("You got the job!");
    },
  });
  const work = useGameAction(rpc.performJob, {
    onSuccess: (r) => {
      setConfirmedJobId(null);
      toast.success(
        `Shift done! +${formatNaira(r.earned)} · +${r.xp} XP · ${r.duration_minutes} min · ${formatGameTime(r.game_time)}`,
      );
    },
  });
  useEffect(() => {
    if (!onWorkActivity) return;
    onWorkActivity(work.isPending);
    return () => onWorkActivity(false);
  }, [onWorkActivity, work.isPending]);
  const promote = useGameAction(rpc.promoteCurrentJob, {
    onSuccess: () => toast.success("Promotion unlocked! Your career level has increased."),
  });
  const filteredJobs = useMemo(() => {
    const searchableJobs = (jobs ?? []).map((job) => ({
      ...job,
      searchText: [
        locations?.find((location) => location.id === job.location_id)?.name,
        places?.find((place) => place.id === job.place_id)?.name,
      ]
        .filter(Boolean)
        .join(" "),
    }));
    return filterJobListings(searchableJobs, search, "all").filter((job) => !isCareerJob(job.slug));
  }, [jobs, locations, places, search]);

  const applicationJob = filteredJobs.find((job) => job.id === applicationJobId);
  const applicationWorkplace = locations?.find(
    (location) => location.id === applicationJob?.location_id,
  );
  const timedEmployment = myJobs?.find((entry) => entry.is_current);
  const timedJob = jobs?.find((entry) => entry.id === timedEmployment?.job_id);
  const deadline =
    timedJob && timedEmployment?.last_performed_at && !isCareerJob(timedJob.slug)
      ? Date.parse(timedEmployment.last_performed_at) + timedJob.cooldown_minutes * 60_000
      : 0;
  const now = useCareerDeadline(deadline);
  const currentJobLocationForApproach = locations?.find(
    (location) => location.id === timedJob?.location_id,
  );
  const requiresApproach = useMemo(
    () => requiresWorkplaceApproach(currentJobLocationForApproach),
    [currentJobLocationForApproach],
  );

  if (jobsError) {
    return (
      <section className="game-panel mx-auto max-w-xl space-y-3 p-6 text-center" role="alert">
        <h1 className="font-display text-xl font-bold">Jobs are unavailable</h1>
        <p className="text-sm text-muted-foreground">
          We couldn’t load the job board. Your character and career progress are unchanged.
        </p>
        <Button variant="plain" disabled={jobsFetching} onClick={() => void retryJobs()}>
          {jobsFetching ? "Trying again…" : "Retry loading jobs"}
        </Button>
      </section>
    );
  }
  if (isLoading || !c || !jobs) return <CardListSkeleton label="Loading jobs" cards={4} />;
  const current = myJobs?.find((j) => j.is_current);
  const selectedJob = jobs.find((j) => j.id === current?.job_id);
  const currentJob = selectedJob && !isCareerJob(selectedJob.slug) ? selectedJob : undefined;
  const hasActiveCareer = !!selectedJob && isCareerJob(selectedJob.slug);
  const careerSkill = currentJob
    ? playerSkills?.find((skill) => skill.skill_slug === currentJob.skill_reward_slug)
    : undefined;
  const nextCareerLevel = current?.career_level === 1 ? 2 : 3;
  const shiftsForPromotion = nextCareerLevel === 2 ? 5 : 15;
  const skillLevelForPromotion = nextCareerLevel === 2 ? 1 : 3;
  const promotionReady =
    !!current &&
    current.career_level < 3 &&
    current.times_performed >= shiftsForPromotion &&
    (careerSkill?.level ?? 0) >= skillLevelForPromotion;
  const currentJobLocation = locations?.find((location) => location.id === currentJob?.location_id);
  const workplaceStatus = jobWorkplaceStatus(
    currentJob?.location_id,
    c.current_location_id,
    locations,
    locationQuery,
  );
  const canWorkHere = workplaceStatus === "here" || workplaceStatus === "city-wide";
  const readyAtWorkplace =
    workplaceStatus === "city-wide" ||
    (!c.inside_home_property_id &&
      canUseWorkplaceEntrance(currentJob?.location_id, requiresApproach, workplaceArrival));
  const currentRequirement = currentJob?.required_course_slug
    ? courses?.find((course) => course.slug === currentJob.required_course_slug)
    : undefined;
  const currentCourseCompleted =
    !currentJob?.required_course_slug ||
    !!myCourses?.some((course) => course.course_id === currentRequirement?.id);
  const currentEligibility = currentJob
    ? checkJobEligibility(
        currentJob,
        { level: c.level, skills: playerSkills ?? [] },
        {
          required: !!currentJob.required_course_slug,
          completed: currentCourseCompleted,
          ...(currentRequirement?.name ? { name: currentRequirement.name } : {}),
        },
      )
    : { eligible: true, reasons: [] as string[] };
  const currentQualified = currentEligibility.eligible;
  const readyAt =
    current?.last_performed_at && currentJob
      ? new Date(current.last_performed_at).getTime() + currentJob.cooldown_minutes * 60_000
      : 0;
  const cooling = readyAt > now;
  const currentShiftPay = currentJob
    ? careerShiftPay(currentJob.salary, current?.career_level ?? 1)
    : 0;
  // Gate on the real Lagos hour, the same clock the server checks.
  const shiftOpen =
    !!currentJob &&
    worldHour !== undefined &&
    shiftWindowOpen(currentJob.shift_start_hour, currentJob.shift_end_hour, worldHour);

  const canStartShift =
    !!currentJob &&
    currentJob.is_available &&
    canWorkHere &&
    readyAtWorkplace &&
    shiftOpen &&
    currentQualified &&
    !cooling &&
    !work.isPending &&
    c.energy >= currentJob.energy_cost;

  const workSessionOpen = canStartShift && confirmedJobId === currentJob?.id;
  if (confirmedJobId !== null && !workSessionOpen && !work.isPending) {
    setConfirmedJobId(null);
  }

  return (
    <div className="jobs-page">
      <header className="jobs-heading">
        <div>
          <h1>Find a job</h1>
        </div>
        <div className="jobs-location">
          <MapPin size={15} />
          {locations?.find((location) => location.id === c.current_location_id)?.name ??
            "City Centre"}
        </div>
      </header>

      <CareerPanel mode="opportunities" />

      <Dialog
        open={!!applicationJob}
        onOpenChange={(open) => {
          if (!open) setApplicationJobId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review your application</DialogTitle>
            <DialogDescription>
              Confirm the role before sending your application. The game server will revalidate your
              character, requirements and current employment.
            </DialogDescription>
          </DialogHeader>
          {applicationJob && (
            <div className="career-application-review">
              {applicationComplete ? (
                <div className="career-application-success" role="status">
                  <span aria-hidden="true">✓</span>
                  <strong>Application successful!</strong>
                  <p>You are now employed as {applicationJob.name}.</p>
                  <p>
                    {formatNaira(applicationJob.salary)} per shift ·{" "}
                    {applicationWorkplace?.name ?? "City-wide role"}
                  </p>
                </div>
              ) : (
                <>
                  <span className="career-application-step">STEP 2 OF 3 · REVIEW</span>
                  <h3>{applicationJob.name}</h3>
                  <p>
                    {applicationWorkplace?.name ?? "City-wide role"} ·{" "}
                    {resolveJobCategory(
                      applicationJob.category,
                      applicationJob.slug,
                      applicationJob.name,
                    )}
                  </p>
                  <dl>
                    <div>
                      <dt>Pay</dt>
                      <dd>{formatNaira(applicationJob.salary)} per shift</dd>
                    </div>
                    <div>
                      <dt>Shift duration</dt>
                      <dd>{applicationJob.duration_minutes} minutes</dd>
                    </div>
                    <div>
                      <dt>Energy required</dt>
                      <dd>{applicationJob.energy_cost}</dd>
                    </div>
                    <div>
                      <dt>Work hours</dt>
                      <dd>
                        {applicationJob.shift_start_hour}:00–{applicationJob.shift_end_hour}:00
                      </dd>
                    </div>
                  </dl>
                  <p className="career-application-note">
                    Switching roles changes your active job. Your recorded work and payment history
                    is retained.
                  </p>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            {applicationComplete ? (
              <Button onClick={() => setApplicationJobId(null)}>Go to my jobs</Button>
            ) : (
              <>
                <Button variant="plain" onClick={() => setApplicationJobId(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={!applicationJob || select.isPending}
                  onClick={() => {
                    if (applicationJob) select.mutate(applicationJob.id);
                  }}
                >
                  {select.isPending ? "Submitting…" : "Confirm & apply"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {currentJob && (
        <Dialog
          open={workSessionOpen}
          onOpenChange={(open) => {
            if (!open) setConfirmedJobId(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start your shift</DialogTitle>
              <DialogDescription>
                Confirm the shift at {currentJobLocation?.name ?? "your current district"}. The game
                server will validate your job and player state before completing it.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-edge bg-card p-3">
                <p className="text-muted-foreground">Role</p>
                <p className="font-bold">{currentJob.name}</p>
              </div>
              <div className="rounded-lg border border-edge bg-card p-3">
                <p className="text-muted-foreground">Shift length</p>
                <p className="font-bold">{currentJob.duration_minutes} minutes</p>
              </div>
              <div className="rounded-lg border border-edge bg-card p-3">
                <p className="text-muted-foreground">Energy</p>
                <p className="font-bold">−{currentJob.energy_cost}</p>
              </div>
              <div className="rounded-lg border border-edge bg-card p-3">
                <p className="text-muted-foreground">Needs</p>
                <p className="font-bold">
                  Hunger +{currentJob.hunger_cost} · Thirst +{currentJob.thirst_cost}
                </p>
              </div>
              <div className="rounded-lg border border-edge bg-card p-3">
                <p className="text-muted-foreground">Expected pay · XP</p>
                <p className="font-bold">
                  {formatNaira(currentShiftPay)} · +{currentJob.xp_reward} XP
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="plain" onClick={() => setConfirmedJobId(null)}>
                Cancel
              </Button>
              <Button
                disabled={!workSessionOpen}
                onClick={() => {
                  if (workSessionOpen) work.mutate({ requestId: crypto.randomUUID() });
                }}
              >
                {work.isPending ? "Completing shift…" : "Confirm and work"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {currentJob && (
        <div className="game-panel jobs-current pop-in mb-6 grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="jobs-eyebrow">YOUR CURRENT ROLE</p>
            <h2>{currentJob.name}</h2>
            <p className="jobs-current-meta">
              <BriefcaseBusiness size={15} /> {currentJobLocation?.name ?? "Osogbo"}
              <span /> {current?.times_performed ?? 0} shifts · {currentJob.shift_start_hour}:00–
              {currentJob.shift_end_hour}:00
            </p>
          </div>
          {!canWorkHere && workplaceStatus !== "away" ? (
            <p role="status" className="text-sm text-muted-foreground">
              {workplaceStatusMessage(workplaceStatus)}
            </p>
          ) : !canWorkHere && currentJobLocation ? (
            <Button asChild variant="default" size="lg">
              <a href={workplaceMapHref(currentJobLocation.slug)}>
                Plan commute to {currentJobLocation.name}
              </a>
            </Button>
          ) : !readyAtWorkplace && currentJobLocation ? (
            <Button asChild size="lg">
              <a
                href={
                  c.inside_home_property_id
                    ? "/house"
                    : workplaceApproachHref(currentJobLocation.slug)
                }
              >
                {c.inside_home_property_id
                  ? "Return to your home exit"
                  : "Walk to workplace entrance"}
              </a>
            </Button>
          ) : (
            <Button
              variant="default"
              size="lg"
              className="jobs-start-button"
              disabled={!canStartShift}
              onClick={() => {
                if (canStartShift) setConfirmedJobId(currentJob.id);
              }}
            >
              {!currentJob.is_available ? (
                "Job unavailable"
              ) : !shiftOpen ? (
                `City shift hours: ${currentJob.shift_start_hour}:00–${currentJob.shift_end_hour}:00`
              ) : !currentQualified ? (
                (currentEligibility.reasons[0] ??
                `Complete ${currentRequirement?.name ?? "required course"}`)
              ) : cooling ? (
                <>Next shift in {fmt(readyAt - now)}</>
              ) : c.energy < currentJob.energy_cost ? (
                `Need ${currentJob.energy_cost} energy`
              ) : work.isPending ? (
                "Working…"
              ) : (
                `Start shift · ${formatNaira(currentShiftPay)}`
              )}
            </Button>
          )}
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <p className="text-sm">
              Career level {current?.career_level ?? 1}/3 · {current?.times_performed ?? 0} shifts ·{" "}
              {currentJob.skill_reward_slug.replaceAll("_", " ")} level {careerSkill?.level ?? 0}
              {current?.career_level !== undefined && current.career_level < 3 && (
                <span className="block text-xs text-muted-foreground">
                  Next promotion: {shiftsForPromotion} shifts and skill level{" "}
                  {skillLevelForPromotion}
                </span>
              )}
            </p>
            {current?.career_level !== undefined && current.career_level < 3 && (
              <Button
                variant="plain"
                disabled={!promotionReady || promote.isPending}
                onClick={() => promote.mutate(undefined)}
              >
                {promotionReady ? "Claim promotion" : "Promotion requirements in progress"}
              </Button>
            )}
          </div>
        </div>
      )}

      <section className="game-panel jobs-filters mb-5 p-4" aria-labelledby="jobs-search-title">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="jobs-search-title" className="font-display font-bold">
            Find a job
          </h2>
          <span className="text-sm text-muted-foreground">{filteredJobs.length} available</span>
        </div>
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm font-semibold" htmlFor="job-search">
            Search
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="job-search"
                type="search"
                className="w-full rounded-lg border-2 border-edge bg-background py-2 pl-9 pr-3 font-normal"
                placeholder="Role, business, or district"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </label>
        </div>
      </section>

      <section className="jobs-listing">
        <div className="jobs-listing-heading">
          <div>
            <h2>Available jobs</h2>
          </div>
          <span>
            {filteredJobs.length} {filteredJobs.length === 1 ? "role" : "roles"}
          </span>
        </div>
        <div className="jobs-card-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredJobs.map((j) => {
            const requiredCourse = j.required_course_slug
              ? courses?.find((course) => course.slug === j.required_course_slug)
              : undefined;
            const hasCourse =
              !j.required_course_slug ||
              !!myCourses?.some((course) => course.course_id === requiredCourse?.id);
            const jobLocation = locations?.find((location) => location.id === j.location_id);
            const workplace = places?.find((place) => place.id === j.place_id);
            const applicationWorkplace = jobWorkplaceStatus(
              j.location_id,
              c.current_location_id,
              locations,
              locationQuery,
            );
            const isAtLocation =
              applicationWorkplace === "here" || applicationWorkplace === "city-wide";
            const eligibility = checkJobEligibility(
              j,
              { level: c.level, skills: playerSkills ?? [] },
              {
                required: !!j.required_course_slug,
                completed: hasCourse,
                ...(requiredCourse?.name ? { name: requiredCourse.name } : {}),
              },
            );
            const locked = !eligibility.eligible;
            const isCurrent = j.id === currentJob?.id;
            const dream = c.occupation_preference === j.slug;
            const jobCategory = resolveJobCategory(j.category, j.slug, j.name);
            const durationMinutes =
              Number.isInteger(j.duration_minutes) && j.duration_minutes > 0
                ? j.duration_minutes
                : 30;
            return (
              <div
                key={j.id}
                className={cn(
                  "game-panel jobs-card flex flex-col p-4",
                  locked && "jobs-card-locked",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="jobs-card-career">
                      <BriefcaseBusiness size={12} /> Career path
                    </p>
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      {workplace?.name ?? "City-wide"} · {jobLocation?.name ?? "Osogbo"}
                    </p>
                    <h3 className="mt-1 text-xl font-bold">{j.name}</h3>
                    <span className="mt-2 inline-flex">
                      <Chip>{JOB_CATEGORY_LABELS[jobCategory]}</Chip>
                    </span>
                  </div>
                  {isCurrent ? (
                    <Chip tone="primary">Current</Chip>
                  ) : locked ? (
                    <Chip>
                      <Lock className="h-3 w-3" /> Locked
                    </Chip>
                  ) : (
                    <Chip tone="leaf">Open</Chip>
                  )}
                </div>
                {dream && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-bold text-clay">
                    <Star className="h-3 w-3" /> Your dream job
                  </p>
                )}
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{j.description}</p>
                <dl className="jobs-metrics mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="jobs-metric jobs-metric-pay">
                    <dt className="font-semibold">Pay</dt>
                    <dd className="font-display text-sm font-bold">
                      {formatNaira(isCurrent ? currentShiftPay : j.salary)}
                    </dd>
                  </div>
                  <div className="jobs-metric jobs-metric-energy">
                    <dt className="flex items-center justify-center gap-0.5 font-semibold">
                      <Zap className="h-3 w-3" />
                      Energy
                    </dt>
                    <dd className="font-display text-sm font-bold">{j.energy_cost}</dd>
                  </div>
                  <div className="jobs-metric jobs-metric-shift">
                    <dt className="flex items-center justify-center gap-0.5 font-semibold">
                      <Clock className="h-3 w-3" />
                      Shift
                    </dt>
                    <dd className="font-display text-sm font-bold">{durationMinutes}m</dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">
                  +{j.xp_reward} XP · +{j.skill_reward_xp}{" "}
                  {j.skill_reward_slug.replaceAll("_", " ")} XP per shift · {j.shift_start_hour}
                  :00–
                  {j.shift_end_hour}:00
                </p>
                <div className="mt-3 rounded-lg border border-border bg-muted/60 p-3 text-xs">
                  <p className="font-bold">Requirements</p>
                  {eligibility.reasons.length ? (
                    <ul className="mt-1 list-inside list-disc text-clay">
                      {eligibility.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-muted-foreground">You meet this job’s requirements.</p>
                  )}
                </div>
                {!isCurrent &&
                  (!isAtLocation && applicationWorkplace !== "away" ? (
                    <p role="status" className="mt-4 text-sm text-muted-foreground">
                      {workplaceStatusMessage(applicationWorkplace)}
                    </p>
                  ) : !isAtLocation && jobLocation ? (
                    <Button asChild variant="plain" className="mt-4">
                      <a href={workplaceMapHref(jobLocation.slug)}>Plan travel to apply</a>
                    </Button>
                  ) : (
                    <Button
                      variant={locked ? "plain" : "ink"}
                      className="mt-4"
                      disabled={!isAtLocation || locked || select.isPending || hasActiveCareer}
                      onClick={() => {
                        setApplicationComplete(false);
                        setApplicationJobId(j.id);
                      }}
                    >
                      {hasActiveCareer
                        ? "Leave current career first"
                        : locked
                          ? (eligibility.reasons[0] ?? "Requirements not met")
                          : currentJob
                            ? "Switch to this job"
                            : "Take this job"}
                    </Button>
                  ))}
              </div>
            );
          })}
        </div>
        {filteredJobs.length === 0 && (
          <div className="game-panel mt-4 p-6 text-center">
            <p className="font-display text-lg font-bold">No jobs match your search</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another category or search term.
            </p>
            <Button
              className="mt-3"
              variant="plain"
              onClick={() => {
                setSearch("");
              }}
            >
              Clear search
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
