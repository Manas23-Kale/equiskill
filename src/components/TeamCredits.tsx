import Image from "next/image";
import { COLLEGE, GUIDE, TEAM } from "@/lib/team";

// Listed by next.config.ts at build time.
const PHOTOS = (process.env.TEAM_PHOTOS ?? "").split(",");

function Person({ name, role, photo }: (typeof TEAM)[number]) {
  const initials = name.replace("Dr. ", "").split(" ").map((word) => word[0]);
  return (
    <li className="flex items-center gap-3 border border-line p-3">
      {PHOTOS.includes(`${photo}.jpg`) ? (
        <Image src={`/team/${photo}.jpg`} alt="" width={64} height={64} className="size-16 shrink-0 border border-line object-cover" />
      ) : (
        <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center border border-line bg-panel text-lg font-bold text-link">
          {initials[0]}{initials.at(-1)}
        </span>
      )}
      <div className="min-w-0">
        <p className="font-bold">{name}</p>
        <p className="text-sm text-muted">{role}</p>
      </div>
    </li>
  );
}

export function TeamCredits() {
  return (
    <>
      <p className="mb-3 text-sm">{COLLEGE}</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => <Person key={person.name} {...person} />)}
      </ul>
      <h3 className="mt-5 mb-2 font-bold">Mentor</h3>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Person {...GUIDE} />
      </ul>
    </>
  );
}
