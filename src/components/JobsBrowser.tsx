"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FilterSelect, formQuery } from "@/components/FilterSelect";
import { JobDialog, type Viewer } from "@/components/JobDialog";
import { JobsTable } from "@/components/JobsTable";
import { useLocale } from "@/i18n/LocaleContext";
import type { Job } from "@/lib/jobs";
import { SECTORS, STATES } from "@/lib/reference";

/** Job search with filters kept in the address, and a pop-up to read a listing and apply. */
export function JobsBrowser({ path, viewer }: { path: string; viewer: Viewer }) {
  const { t, option } = useLocale();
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
        {text("search", t("jobs.search"))}
        {text("district", t("jobs.district"))}
        <FilterSelect name="state" label={t("field.state")} allLabel={t("jobs.allStates")} options={Object.entries(STATES).map(([code, name]) => [code, option(name)])} defaultValue={filter("state")} />
        <FilterSelect name="sector" label={t("field.sector")} allLabel={t("jobs.allSectors")} options={SECTORS.map((s) => [s, option(s)])} defaultValue={filter("sector")} />
        <FilterSelect
          name="type"
          label={t("jobs.type")}
          allLabel={t("jobs.allTypes")}
          options={[["job", t("jobs.onlyJobs")], ["program", t("jobs.onlyPrograms")]]}
          defaultValue={filter("type")}
        />
        <div className="flex gap-2">
          <button type="submit" className="btn">{t("jobs.filter")}</button>
          <Link href={path} className="btn-outline">{t("jobs.clear")}</Link>
        </div>
      </form>
      <JobsTable query={params.toString()} caption={t("jobs.caption")} onPage={goToPage} onOpen={setOpen} applied={viewer.applied} />
      {open && <JobDialog job={open} viewer={viewer} onClose={() => setOpen(null)} />}
    </>
  );
}
