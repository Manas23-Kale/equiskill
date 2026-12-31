import Image from "next/image";
import { COLLEGE, MENTOR, TEAM, type Person } from "@/lib/team";

// The hairline keeps the circle visible, because most of the photos have a white background.
const CIRCLE = "size-36 rounded-full ring-1 ring-hairline";

function Profile({ name, role, bio, photo, linkedinUrl, portfolioUrl }: Person) {
  const initials = name.replace("Dr. ", "").split(" ").map((word) => word[0]);
  const links = [["LinkedIn", linkedinUrl], ["Portfolio", portfolioUrl]].filter(([, url]) => url);
  return (
    <>
      {photo ? (
        <Image src={photo} alt="" width={144} height={144} className={`${CIRCLE} aspect-square object-cover object-top`} />
      ) : (
        <span aria-hidden="true" className={`${CIRCLE} flex items-center justify-center bg-panel text-3xl font-bold text-link`}>
          {initials[0]}{initials.at(-1)}
        </span>
      )}
      <p className="mt-4 text-lg leading-snug font-bold">{name}</p>
      <p className="mt-0.5 text-sm font-semibold text-link">{role}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{bio}</p>
      {links.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
          {links.map(([label, url]) => (
            <a key={label} href={url} className="link" rel="noreferrer">
              {label}<span className="sr-only"> page of {name}</span>
            </a>
          ))}
        </p>
      )}
    </>
  );
}

export function TeamCredits() {
  return (
    <>
      <p className="text-sm text-muted">{COLLEGE}</p>
      <h3 className="mt-5 mb-4 font-bold">Project Mentor</h3>
      <div className="max-w-xl">
        <Profile {...MENTOR} />
      </div>
      <h3 className="mt-8 mb-4 border-t border-hairline pt-6 font-bold">Project Team</h3>
      <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => <li key={person.name}><Profile {...person} /></li>)}
      </ul>
    </>
  );
}
