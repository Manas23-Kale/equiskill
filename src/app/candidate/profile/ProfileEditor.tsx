"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ConsentChoices } from "@/components/ConsentChoices";
import { SelectField, TextField } from "@/components/fields";
import { Notice, type Tone } from "@/components/ui";
import { sendJson } from "@/lib/api";
import type { CandidateProfile } from "@/lib/portalData";
import { QUALIFICATIONS } from "@/lib/reference";
import { parseResume, readResumeFile } from "@/lib/resume";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const splitSkills = (text: string) => text.split(/[\n,]/).map((skill) => skill.trim()).filter(Boolean);

export function ProfileEditor({ saved, phoneProblem }: { saved: CandidateProfile | null; phoneProblem?: string }) {
  const router = useRouter();
  // Details read from a resume wait in the database until they are saved or discarded.
  const start = saved?.resume_draft ?? saved;
  const [hasDraft, setHasDraft] = useState(!!saved?.resume_draft);
  const [resumeText, setResumeText] = useState("");
  const [reading, setReading] = useState(false);
  const [resumeResult, setResumeResult] = useState<{ tone: Tone; text: string } | null>(null);

  const [qualification, setQualification] = useState(start?.qualification ?? "");
  const [years, setYears] = useState(start?.experience_years?.toString() ?? "");
  const [skills, setSkills] = useState(start?.skills.join("\n") ?? "");
  const [summary, setSummary] = useState(start?.summary ?? "");
  const [consents, setConsents] = useState({
    visible_to_employers: saved?.visible_to_employers ?? false,
    share_contact: saved?.share_contact ?? false,
    share_certificates: saved?.share_certificates ?? false,
    job_alerts: saved?.job_alerts ?? false,
    consent_followup: saved?.consent_followup ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  /** Fills the form below and keeps it as a draft. Anything not found keeps its present value. */
  async function fillFrom(text: string) {
    const found = parseResume(text);
    const filled: string[] = [];
    if (found.qualification) {
      setQualification(found.qualification);
      filled.push("qualification");
    }
    if (found.experienceYears !== null) {
      setYears(String(found.experienceYears));
      filled.push("years of experience");
    }
    if (found.skills.length > 0) {
      setSkills(found.skills.join("\n"));
      filled.push(`${found.skills.length} skills`);
    }
    if (found.summary) {
      setSummary(found.summary);
      filled.push("summary");
    }
    setResult(null);
    if (filled.length === 0) {
      setResumeResult({ tone: "warn", text: "No details were recognised. Fill in the form below yourself." });
      return;
    }
    const { ok, body } = await sendJson("/api/candidate/profile/draft", "PUT", {
      qualification: found.qualification || qualification,
      experience_years: found.experienceYears ?? (years === "" ? null : Number(years)),
      skills: found.skills.length > 0 ? found.skills : splitSkills(skills),
      summary: found.summary || summary,
    });
    if (ok) setHasDraft(true);
    setResumeResult(
      ok
        ? { tone: "good", text: `Filled in: ${filled.join(", ")}. Check the details below, then save. Until then they are kept as a draft that only you can see.` }
        : { tone: "warn", text: `Filled in: ${filled.join(", ")}, but no draft could be kept, so save before you leave. ${body.error}` },
    );
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setResumeResult({ tone: "bad", text: "The file must be 5 MB or smaller." });
      return;
    }
    setReading(true);
    setResumeResult(null);
    try {
      const text = (await readResumeFile(file)).trim();
      if (text) {
        setResumeText(text);
        await fillFrom(text);
      } else {
        setResumeResult({ tone: "warn", text: "No text was found. A scanned resume cannot be read, so paste the text instead." });
      }
    } catch (error) {
      console.error(error);
      setResumeResult({ tone: "bad", text: "This file could not be read. Use a PDF, DOCX or TXT file, or paste the text." });
    }
    setReading(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { ok, body } = await sendJson("/api/candidate/profile", "PUT", {
      qualification,
      experience_years: years === "" ? null : Number(years),
      skills: splitSkills(skills),
      summary,
      ...consents,
    });
    setBusy(false);
    if (ok) {
      setHasDraft(false);
      // So that coming back to this page shows what was saved, not an earlier copy.
      router.refresh();
    }
    setResult({ ok, text: ok ? "Your profile and choices were saved. They stay until you change or delete them." : body.error });
  }

  /** Discards the draft, or deletes everything saved here, then shows what is left. */
  async function remove(url: string, question: string) {
    if (!window.confirm(question)) return;
    setBusy(true);
    const { ok, body } = await sendJson(url, "DELETE");
    if (ok) window.location.reload();
    else {
      setBusy(false);
      setResult({ ok, text: body.error });
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <section aria-labelledby="resume-heading" className="space-y-3 border border-line p-4">
        <h2 id="resume-heading" className="font-bold">1. Read a resume (optional)</h2>
        <p className="text-sm text-muted">The resume file is read on this device and is not uploaded. Simple rules pick out the details, so check them.</p>
        <label className="block text-sm font-semibold">
          Resume file (PDF, DOCX or TXT)
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            className="field mt-1 font-normal"
            disabled={reading}
            onChange={(event) => readFile(event.target.files?.[0])}
          />
        </label>
        <label className="block text-sm font-semibold">
          Or paste the resume text
          <textarea rows={8} maxLength={50000} className="field mt-1 font-normal" value={resumeText} onChange={(event) => setResumeText(event.target.value)} />
        </label>
        <button type="button" className="btn-outline" disabled={reading || !resumeText.trim()} onClick={() => fillFrom(resumeText)}>
          Fill in the form from this text
        </button>
        <div role="status">
          {reading && <p className="text-sm">Reading the file</p>}
          {resumeResult && <Notice tone={resumeResult.tone}><p>{resumeResult.text}</p></Notice>}
        </div>
      </section>

      <form onSubmit={save} aria-labelledby="profile-heading" className="space-y-4 border border-line p-4">
        <h2 id="profile-heading" className="font-bold">2. Check, edit and save</h2>
        {hasDraft && (
          <Notice tone="warn" title="These details from your resume are not saved yet.">
            <p>They are kept as a draft that only you can see. Check them, then save.</p>
            <button
              type="button"
              className="btn-outline mt-2"
              disabled={busy}
              onClick={() => remove("/api/candidate/profile/draft", "Discard the details from your resume and go back to what was saved?")}
            >
              Discard draft
            </button>
          </Notice>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Highest qualification"
            options={QUALIFICATIONS.map((name) => [name, name])}
            value={qualification}
            onChange={(event) => setQualification(event.target.value)}
          />
          <TextField label="Years of experience" type="number" min={0} max={60} step={1} value={years} onChange={(event) => setYears(event.target.value)} />
        </div>
        <label className="block text-sm font-semibold">
          Skills, one on each line (up to 30)
          <textarea rows={6} className="field mt-1 font-normal" value={skills} onChange={(event) => setSkills(event.target.value)} />
        </label>
        <div>
          <label htmlFor="summary" className="text-sm font-semibold">Summary</label>
          <textarea
            id="summary"
            rows={4}
            maxLength={1000}
            className="field mt-1"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            aria-describedby="summary-help"
          />
          <p id="summary-help" className="text-sm text-muted">Emails and phone numbers are removed from this text when you save.</p>
        </div>
        <ConsentChoices value={consents} onChange={setConsents} phoneProblem={phoneProblem} inPortal />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Please wait" : "Save profile and choices"}</button>
          <button
            type="button"
            className="btn-outline"
            disabled={busy}
            onClick={() => remove("/api/candidate/profile", "Delete your saved skills, summary and qualification, and stop sharing and job alerts? Your certificates and applications stay.")}
          >
            Delete saved details
          </button>
        </div>
        <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
      </form>
    </div>
  );
}
