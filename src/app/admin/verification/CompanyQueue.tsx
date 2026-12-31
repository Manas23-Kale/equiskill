import { FactTable, Notice, Section } from "@/components/ui";
import { getCompanyQueue, type QueuedCompany } from "@/lib/company";
import { loadOrSetup } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { formatDate, maskEmail, maskPhone } from "@/lib/format";
import { COMPANY_DOCUMENTS, REGISTRATION_TYPES, STATES } from "@/lib/reference";
import { ReviewCompany } from "./ReviewCompany";

/** Employers waiting for a decision, with their legal documents. */
export async function CompanyQueue({ reviewerId }: { reviewerId: string }) {
  const { data, setup } = await loadOrSetup(getCompanyQueue);
  const isDemoReviewer = isDemoId(reviewerId);
  return (
    <Section title="Employers pending verification">
      {setup !== null ? (
        <Notice tone="warn" title={setup} />
      ) : data.length === 0 ? (
        <Notice title="No employers are waiting." />
      ) : (
        <>
          <p className="mb-3 text-sm">Check that the documents match the company and the registration number. Longest wait first, up to 50.</p>
          <ul className="space-y-5">
            {data.map((row) => <CompanyCard key={row.company_id} row={row} isDemoReviewer={isDemoReviewer} />)}
          </ul>
        </>
      )}
    </Section>
  );
}

function CompanyCard({ row, isDemoReviewer }: { row: QueuedCompany; isDemoReviewer: boolean }) {
  const { company } = row;
  const { documents, contacts } = company;
  const closedToDemo = isDemoReviewer && documents.some((item) => !item.from_demo);
  return (
    <li className="lift border border-line p-4">
      <h3 className="mb-2 font-bold">{company.name}</h3>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <FactTable
          caption="Company"
          facts={[
            ["Sector", company.sector],
            ["Location", `${company.district}, ${STATES[company.state] ?? company.state}`],
            [
              "Registration",
              row.registration_number ? (
                <>
                  {REGISTRATION_TYPES[row.registration_type ?? "other"]}: <span className="font-mono">{row.registration_number}</span>
                  {row.duplicates > 0 && <span className="block font-semibold text-warn">Another company gave the same number</span>}
                </>
              ) : (
                "Not given yet"
              ),
            ],
            [
              "Contact",
              contacts.map((person) => (
                <span key={person.sidh_id} className="block">
                  {person.full_name} (<span className="font-mono">{person.sidh_id}</span>), {person.primary_phone ? <span className="font-mono">{maskPhone(person.primary_phone)}</span> : "no phone"}, {maskEmail(person.email)}. Phone checked by SMS:{" "}
                  {person.phone_verified_at ? "yes" : "no"}
                </span>
              )),
            ],
            ["Last change", formatDate(row.updated_at)],
            ...(row.rejection_reason ? [["Rejected before", row.rejection_reason] as [string, string]] : []),
          ]}
        />
        <div className="space-y-3">
          <h4 className="text-sm font-semibold">Legal documents</h4>
          {documents.length === 0 ? (
            <p className="text-sm">None uploaded yet, so this company cannot be approved.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {documents.map((item) => (
                <li key={item.id} className="break-words">
                  {COMPANY_DOCUMENTS[item.document_type]}:{" "}
                  {isDemoReviewer && !item.from_demo ? (
                    "closed to the shared demo reviewer"
                  ) : (
                    <a href={`/api/admin/company-documents/${item.id}/file`} target="_blank" rel="noopener noreferrer" className="link break-all">
                      {item.file_name} (opens in a new tab)
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
          {closedToDemo ? (
            <Notice title="Only a real reviewer can decide on this company." />
          ) : (
            <ReviewCompany
              key={row.updated_at}
              id={row.company_id}
              name={company.name}
              seen={row.updated_at}
              canApprove={documents.length > 0 && !!row.registration_number}
            />
          )}
        </div>
      </div>
    </li>
  );
}
