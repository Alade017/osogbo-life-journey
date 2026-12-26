import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquareWarning } from "lucide-react";
import { toast } from "sonner";
import { q, rpc, useGameAction } from "@/lib/game";
import { PhoneAppLoader } from "@/components/game/phone/PhoneAppLoader";

type Props = {
  online: boolean;
  hasAccount: boolean;
  atBranch: boolean;
};

const SUBJECT_MIN = 3;
const SUBJECT_MAX = 80;
const DETAILS_MIN = 10;
const DETAILS_MAX = 1000;

export function PhoneBankComplaintsPanel({ online, hasAccount, atBranch }: Props) {
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const requestRef = useRef<{ key: string; id: string } | null>(null);
  const complaints = useQuery({ ...q.bankComplaints(), enabled: online && hasAccount });

  const file = useGameAction(rpc.fileBankComplaint, {
    onSuccess: (result) => {
      requestRef.current = null;
      if (result.duplicate) {
        setNotice({ kind: "success", message: "This complaint was already filed." });
        return;
      }
      setSubject("");
      setDetails("");
      setNotice({ kind: "success", message: "Your complaint was filed with the bank." });
      toast.success("Complaint filed.");
    },
    onError: (err) => {
      setNotice({
        kind: "error",
        message: `${err.message} Check your complaints list before filing again.`,
      });
    },
  });

  const trimmedSubject = subject.trim();
  const trimmedDetails = details.trim();
  const validation =
    trimmedSubject.length < SUBJECT_MIN
      ? `Write a subject of at least ${SUBJECT_MIN} characters.`
      : trimmedSubject.length > SUBJECT_MAX
        ? `Keep the subject to ${SUBJECT_MAX} characters.`
        : trimmedDetails.length < DETAILS_MIN
          ? `Describe the problem in at least ${DETAILS_MIN} characters.`
          : trimmedDetails.length > DETAILS_MAX
            ? `Keep the details to ${DETAILS_MAX} characters.`
            : null;
  const canFile = online && hasAccount && atBranch && !file.isPending;

  const submit = () => {
    if (!canFile || validation) {
      if (validation) setNotice({ kind: "error", message: validation });
      return;
    }
    const key = `${trimmedSubject}\n${trimmedDetails}`;
    const current = requestRef.current;
    const request = current?.key === key ? current : { key, id: crypto.randomUUID() };
    requestRef.current = request;
    setNotice(null);
    file.mutate({ subject: trimmedSubject, details: trimmedDetails, requestId: request.id });
  };

  return (
    <div className="space-y-4 p-3">
      <div className="phone-card p-3 space-y-3">
        <div>
          <h4 className="font-bold text-sm flex items-center gap-1.5">
            <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
            File a Complaint
          </h4>
          <p className="text-xs text-muted-foreground">
            Complaints are handled at a bank branch. Visit a branch in person to file one.
          </p>
        </div>

        {!atBranch && (
          <p className="text-xs font-semibold text-muted-foreground" role="status">
            You are not at a bank branch.{" "}
            <span className="text-foreground">Go to a bank on the map to file a complaint.</span>
          </p>
        )}

        <div>
          <label htmlFor="bank-complaint-subject" className="text-xs font-bold block mb-1">
            Subject
          </label>
          <input
            id="bank-complaint-subject"
            type="text"
            value={subject}
            maxLength={SUBJECT_MAX}
            placeholder="e.g. Missing transfer"
            onChange={(e) => setSubject(e.target.value)}
            className="w-full text-sm font-semibold px-3 py-2 rounded-lg border border-border bg-background outline-none"
          />
        </div>

        <div>
          <label htmlFor="bank-complaint-details" className="text-xs font-bold block mb-1">
            Details
          </label>
          <textarea
            id="bank-complaint-details"
            value={details}
            rows={4}
            maxLength={DETAILS_MAX}
            placeholder="What happened, and when?"
            onChange={(e) => setDetails(e.target.value)}
            className="w-full text-sm px-3 py-2 rounded-lg border border-border bg-background outline-none"
          />
        </div>

        <button
          type="button"
          disabled={!canFile || validation !== null}
          onClick={submit}
          className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-all"
        >
          {file.isPending ? "Filing…" : "File Complaint"}
        </button>

        {notice && (
          <p
            className={`text-xs font-semibold ${
              notice.kind === "error" ? "text-destructive" : "text-emerald-700"
            }`}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
          Your Complaints
        </h4>
        {complaints.isLoading ? (
          <PhoneAppLoader compact title="Loading complaints" />
        ) : complaints.data && complaints.data.length > 0 ? (
          complaints.data.map((complaint) => (
            <div key={complaint.id} className="phone-card p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs font-bold truncate">{complaint.subject}</strong>
                <span
                  className={`text-[10px] font-bold uppercase ${
                    complaint.status === "open" ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {complaint.status}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{complaint.details}</p>
              <small className="text-[10px] text-muted-foreground">
                Filed at {complaint.branch_name} ·{" "}
                {new Date(complaint.created_at).toLocaleDateString("en-NG")}
              </small>
            </div>
          ))
        ) : (
          <p className="text-xs text-muted-foreground text-center py-2">No complaints filed yet.</p>
        )}
      </div>
    </div>
  );
}
