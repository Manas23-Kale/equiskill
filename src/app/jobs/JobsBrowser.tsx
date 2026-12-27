"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FilterSelect, formQuery } from "@/components/FilterSelect";
import { JobsTable } from "@/components/JobsTable";
import { SECTORS, STATES } from "@/lib/reference";

export function JobsBrowser() {
  const router = useRouter();
  const params = useSearchParams();
  const state = params.get("state") ?? "";
  const sector = params.get("sector") ?? "";

  function goToPage(page: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    router.push(`/jobs?${next}`);
  }

  return (
    <>
      <form
        // Remount on navigation so the fields always match the URL.
        key={`${state}|${sector}`}
        onSubmit={(event) => {
          event.preventDefault();
          router.push(`/jobs?${formQuery(event.currentTarget)}`);
        }}
        className="mb-5 grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-[1fr_1fr_auto]"
      >
        <FilterSelect name="state" label="State or UT" allLabel="All states" options={Object.entries(STATES)} defaultValue={state} />
        <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={sector} />
        <div className="flex gap-2">
          <button type="submit" className="btn">Apply filters</button>
          <Link href="/jobs" className="btn-outline">Clear</Link>
        </div>
      </form>
      <JobsTable query={params.toString()} caption="Open jobs from verified companies" onPage={goToPage} />
    </>
  );
}
