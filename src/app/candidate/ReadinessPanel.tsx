"use client";

import { useState } from "react";
import { SECTOR_SKILLS } from "@/lib/reference";

/** A self-check, not an assessment: the skills are examples and the answers are not saved. */
export function ReadinessPanel({ sector, savedSkills }: { sector: string; savedSkills: string[] }) {
  const skills = SECTOR_SKILLS[sector] ?? SECTOR_SKILLS.default;
  const [ready, setReady] = useState<string[]>(() => {
    const saved = savedSkills.map((skill) => skill.toLowerCase());
    return skills.filter((skill) => saved.includes(skill.toLowerCase()));
  });
  const gaps = skills.filter((skill) => !ready.includes(skill));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <fieldset className="border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Tick the skills you are confident in ({sector})</legend>
        {skills.map((skill) => (
          <label key={skill} className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ready.includes(skill)}
              onChange={(event) => setReady(event.target.checked ? [...ready, skill] : ready.filter((s) => s !== skill))}
            />
            {skill}
          </label>
        ))}
      </fieldset>
      <div className="border border-line p-4 text-sm">
        <div role="status">
          <p className="text-lg font-bold">Ready in {ready.length} of {skills.length} skills</p>
          <p className="mt-1">{gaps.length === 0 ? "No skill gaps in this list." : `Skills to work on: ${gaps.join(", ")}.`}</p>
        </div>
        <p className="mt-3 text-muted">
          Illustrative self-check. The skills are examples for this sector, not an official standard, and changes here are not saved. Skills from your saved profile start ticked.
        </p>
      </div>
    </div>
  );
}
