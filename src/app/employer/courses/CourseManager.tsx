"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ActionButton";
import { CourseLink } from "@/components/CourseLink";
import { SelectField, TextField } from "@/components/fields";
import { Notice, TableScroll } from "@/components/ui";
import { sendJson } from "@/lib/api";
import type { Course } from "@/lib/courses";
import { COURSE_LEVELS, SECTORS } from "@/lib/reference";

interface Props {
  courses: Course[];
  sector: string;
  verified: boolean;
  /** A skill to start a new course with, from the skill gap report. */
  skill: string | null;
}

const lines = (value: FormDataEntryValue | null, separator: RegExp) =>
  String(value).split(separator).map((item) => item.trim()).filter(Boolean);

export function CourseManager({ courses, sector, verified, skill }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<Course | "new" | null>(skill && verified ? "new" : null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const course = editing === "new" ? null : editing;

  function open(next: Course | "new" | null) {
    setEditing(next);
    setResult(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { ok, body } = await sendJson(course ? `/api/employer/courses/${course.id}` : "/api/employer/courses", course ? "PATCH" : "POST", {
      ...Object.fromEntries(form),
      outcomes: lines(form.get("outcomes"), /\n/),
      skills: lines(form.get("skills"), /[\n,]/),
    });
    setBusy(false);
    setResult({ ok, text: ok ? (course ? "The course was updated." : "The course was launched. Candidates can see it now.") : body.error });
    if (ok) {
      setEditing(null);
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      {verified && <button type="button" className="btn" aria-expanded={editing === "new"} onClick={() => open(editing === "new" ? null : "new")}>+ Launch course</button>}
      {editing && (
        <form key={course?.id ?? "new"} onSubmit={save} aria-label={course ? `Edit ${course.title}` : "Launch a course"} className="grid gap-3 border border-line bg-panel p-4 sm:grid-cols-2">
          <h2 className="font-bold sm:col-span-2">{course ? `Edit: ${course.title}` : "Launch a course"}</h2>
          <TextField label="Course title" name="title" defaultValue={course?.title} minLength={3} maxLength={120} autoFocus required />
          <TextField label="Course web address (https://)" name="url" type="url" pattern="https://.+" title="A full address starting with https://" defaultValue={course?.url} maxLength={500} required />
          <label className="block text-sm font-semibold sm:col-span-2">
            Short description
            <textarea name="description" rows={3} minLength={10} maxLength={600} defaultValue={course?.description} className="field mt-1 font-normal" required />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            What learners will get, one on each line (up to 8)
            <textarea name="outcomes" rows={4} maxLength={1300} defaultValue={course?.outcomes.join("\n")} className="field mt-1 font-normal" required />
          </label>
          <TextField label="Skills taught (separate with commas)" name="skills" defaultValue={course?.skills.join(", ") ?? skill ?? ""} maxLength={600} required />
          <TextField label="Duration, such as 6 weeks" name="duration" defaultValue={course?.duration} minLength={2} maxLength={40} required />
          <SelectField label="Sector" name="sector" options={SECTORS.map((s) => [s, s])} defaultValue={course?.sector ?? sector} required />
          <SelectField label="Level" name="level" options={COURSE_LEVELS.map((l) => [l, l])} defaultValue={course?.level} required />
          <p className="text-sm text-muted sm:col-span-2">Candidates leave EquiSkill when they open the course. Check that the address works.</p>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Please wait" : course ? "Save changes" : "Launch course"}</button>
            <button type="button" className="btn-outline" disabled={busy} onClick={() => open(null)}>Cancel</button>
          </div>
        </form>
      )}
      <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>

      {courses.length === 0 ? (
        <Notice title="You have not launched any courses." />
      ) : (
        <TableScroll label="Your courses">
          <table className="data-table min-w-220">
            <caption>Your courses, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">What learners will get</th>
                <th scope="col">Skills</th>
                <th scope="col">Level and duration</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    {item.title}
                    <span className="block text-xs font-normal">{item.description}</span>
                    <span className="mt-1 block text-xs font-normal"><CourseLink url={item.url} title={item.title} /></span>
                  </th>
                  <td><ul className="list-disc pl-4 text-xs">{item.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul></td>
                  <td>{item.skills.join(", ")}</td>
                  <td>{item.level}, {item.duration}</td>
                  <td>{item.status === "closed" ? "Unpublished" : verified ? "Published" : "Hidden until verified"}</td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      {verified && <button type="button" className="btn-outline" aria-label={`Edit: ${item.title}`} onClick={() => open(item)}>Edit</button>}
                      {(verified || item.status === "open") && (
                        <ActionButton
                          key={item.status}
                          url={`/api/employer/courses/${item.id}`}
                          method="PATCH"
                          payload={{ status: item.status === "open" ? "closed" : "open" }}
                          label={item.status === "open" ? "Unpublish" : "Publish"}
                          describe={item.title}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
    </div>
  );
}
