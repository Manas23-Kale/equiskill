import Image from "next/image";
import { T } from "@/i18n/LocaleContext";
import { ProfileLinks } from "@/components/ProfileLinks";
import { MENTOR, TEAM, type Person } from "@/lib/team";

// The hairline keeps the circle visible, because most of the photos have a white background.
const CIRCLE = "size-36 rounded-full ring-1 ring-hairline";

function Profile({ name, role, bio, photo, ...urls }: Person) {
  const initials = name.replace("Dr. ", "").split(" ").map((word) => word[0]);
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
      <p className="mt-0.5 text-sm font-semibold text-link"><T k={role} /></p>
      <p className="mt-2 text-sm leading-relaxed text-muted"><T k={bio} /></p>
      <ProfileLinks name={name} urls={urls} />
    </>
  );
}

export function TeamCredits() {
  return (
    <>
      <p className="text-sm text-muted"><T k="team.college" /></p>
      <h3 className="mt-5 mb-4 text-center font-bold"><T k="team.mentor" /></h3>
      <div className="mx-auto flex max-w-xl flex-col items-center text-center">
        <Profile {...MENTOR} />
      </div>
      <h3 className="mt-8 mb-4 border-t border-hairline pt-6 font-bold"><T k="team.team" /></h3>
      <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => <li key={person.name} className="flex flex-col"><Profile {...person} /></li>)}
      </ul>
    </>
  );
}
