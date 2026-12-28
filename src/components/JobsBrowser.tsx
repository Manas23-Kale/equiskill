"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FilterSelect, formQuery } from "@/components/FilterSelect";
import { JobDialog, type Viewer } from "@/components/JobDialog";
import { JobsTable } from "@/components/JobsTable";
import type { Job } from "@/lib/jobs";
import { SECTORS, STATES } from "@/lib/reference";

/** Job search with filters kept in the address, and a pop-up to read a listing and apply. */
export function JobsBrowser({ path, viewer }: { path: string; viewer: Viewer }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState<Job | null>(null);
  const filter = (name: string) => params.get(name) ?? "";

  function goToPage(page: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    router.push(`${path}?${next}`);
  }

  const text = (name: string, label: string) => (
    <label className="block text-sm font-semibold">
      {label}
      <input name={name} type="search" defaultValue={filter(name)} maxLength={60} className="field mt-1 font-normal" />
    </label>
  );

  return (
    <>
      <form
        // Remount on navigation so the fields always match the URL.
        key={["search", "district", "state", "sector", "type"].map(filter).join("|")}
        onSubmit={(event) => {
          event.preventDefault();
          router.push(`${path}?${formQuery(event.currentTarget)}`);
        }}
        className="mb-5 grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {text("search", "Role or job title")}
        {text("district", "District or city")}
        <FilterSelect name="state" label="State or UT" allLabel="All states" options={Object.entries(STATES)} defaultValue={filter("state")} />
        <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={filter("sector")} />
        <FilterSelect
          name="type"
          label="Type"
          allLabel="Jobs and skilling programs"
          options={[["job", "Jobs only"], ["program", "Skilling programs only"]]}
          defaultValue={filter("type")}
        />
        <div className="flex gap-2">
          <button type="submit" className="btn">Apply filters</button>
          <Link href={path} className="btn-outline">Clear</Link>
        </div>
      </form>
      <JobsTable query={params.toString()} caption="Open jobs and skilling programs" onPage={goToPage} onOpen={setOpen} applied={viewer.applied} />
      {open && <JobDialog job={open} viewer={viewer} onClose={() => setOpen(null)} />}
    </>
  );
}
