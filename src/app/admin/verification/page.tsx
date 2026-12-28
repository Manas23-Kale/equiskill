import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatDate } from "@/lib/format";
import { STAGE_NOTE } from "@/lib/outcomes";
import { PROOF_TYPES } from "@/lib/reference";
import { StorageSetup } from "./StorageSetup";
import { getProofQueue, getUnverifiedAccounts } from "@/lib/reviewData";

export const metadata: Metadata = { title: "Verification" };

export default function VerificationPage() {
  return (
    <>
      <PageHeading title="Verification" tag={<PortalTag number="03" />}>Check new registrations and proof of employment.</PageHeading>
      <SectionTabs portal="admin" current="/admin/verification" />
      <Suspense fallback={<Loading label="Loading records to check" />}>
        <Queues />
      </Suspense>
    </>
  );
}

async function Queues() {
  await requirePortalSession("admin");
  const { data, setup } = await loadOrSetup(() => Promise.all([getUnverifiedAccounts(), getProofQueue()]));
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  const [accounts, proofs] = data;

  return (
    <>
      <StorageSetup />
      <Section title="New registrations">
        <p className="mb-2 text-sm">Verifying an employer also verifies its company. It can then publish listings and search for candidates.</p>
        {accounts.length === 0 ? (
          <Notice title="No registrations are waiting." />
        ) : (
          <TableScroll label="New registrations">
            <table className="data-table min-w-220">
              <caption>Unverified accounts, oldest first</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Role</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Phone checked by SMS</th>
                  <th scope="col">Registered</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <th scope="row">
                      {account.full_name}
                      <span className="block text-xs font-normal">{account.sidh_id}</span>
                    </th>
                    <td>
                      {account.role === "employer" ? "Employer" : "Candidate"}
                      {account.company && <span className="block text-xs text-muted">{account.company.name}</span>}
                    </td>
                    <td>
                      {account.primary_phone}
                      <span className="block">{account.email}</span>
                    </td>
                    <td>{account.phone_verified_at ? "Yes" : "No"}</td>
                    <td>{formatDate(account.created_at)}</td>
                    <td>
                      <ActionButton url="/api/admin/verifications" payload={{ type: "account", id: account.id }} label="Mark verified" describe={account.full_name} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Section>

      <Section title="Proof of employment">
        <p className="mb-2 text-sm">{STAGE_NOTE}</p>
        {proofs.length === 0 ? (
          <Notice title="No documents are waiting." />
        ) : (
          <TableScroll label="Proof of employment">
            <table className="data-table min-w-220">
              <caption>Documents to check, newest first (up to 50)</caption>
              <thead>
                <tr>
                  <th scope="col">Candidate</th>
                  <th scope="col">Employer</th>
                  <th scope="col">Document</th>
                  <th scope="col">Confirmed by employer</th>
                  <th scope="col">Attached</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {proofs.map(({ outcome, ...proof }) => (
                  <tr key={proof.id}>
                    <th scope="row">
                      {outcome.profile.full_name}
                      <span className="block text-xs font-normal">{outcome.profile.sidh_id}</span>
                    </th>
                    <td>{outcome.company?.name ?? "None recorded"}</td>
                    <td>
                      {PROOF_TYPES[proof.document_type]}
                      <span className="block text-xs break-all">
                        {proof.storage_path ? (
                          <a href={`/api/admin/proofs/${proof.id}/file`} target="_blank" rel="noreferrer" className="link">
                            {proof.file_name} (opens in a new tab)
                          </a>
                        ) : (
                          `${proof.file_name} (name only)`
                        )}
                      </span>
                    </td>
                    <td>{outcome.check?.employer_confirmed_at ? "Yes" : "No"}</td>
                    <td>{formatDate(proof.created_at)}</td>
                    <td>
                      <ActionButton url="/api/admin/verifications" payload={{ type: "outcome", id: outcome.id }} label="Mark verified" describe={outcome.profile.full_name} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Section>
    </>
  );
}
