import type { StaticImageData } from "next/image";
import type { TKey } from "@/i18n/en";
// Imported, not linked by address, so a replaced photo shows at once instead of an old cached copy.
import siddapurPhoto from "../../public/team/dishon-siddapur.jpg";
import kalePhoto from "../../public/team/manas-kale.jpg";
import chaudhariPhoto from "../../public/team/ms-chaudhari.jpg";
import sathePhoto from "../../public/team/omkar-sathe.jpg";
import khanPhoto from "../../public/team/shahrukh-khan.jpg";

/** Full https:// addresses. Each one adds an icon under the bio. */
export interface ProfileUrls {
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  scholarUrl?: string;
}

export interface Person extends ProfileUrls {
  name: string;
  role: TKey;
  bio: TKey;
  /** A square picture with the face near the middle. Without one, initials are shown. */
  photo?: StaticImageData;
}

export const MENTOR: Person = {
  name: "Dr. M. S. Chaudhari",
  role: "chaudhari.role",
  bio: "chaudhari.bio",
  photo: chaudhariPhoto,
  // TODO: confirm this Google Scholar profile ID with Dr. Chaudhari before final sign-off.
  scholarUrl: "https://scholar.google.com/citations?user=qZWVCJ4AAAAJ&hl=en",
};

export const TEAM: Person[] = [
  {
    name: "Manas Pandurang Kale",
    role: "kale.role",
    bio: "kale.bio",
    photo: kalePhoto,
    portfolioUrl: "https://omkar14sathe.github.io/Manas_Kale/",
    githubUrl: "https://github.com/Manas23-Kale",
    linkedinUrl: "https://www.linkedin.com/in/manas-kale-ba6b48279",
  },
  {
    name: "Omkar Santosh Sathe",
    role: "sathe.role",
    bio: "sathe.bio",
    photo: sathePhoto,
    linkedinUrl: "https://www.linkedin.com/in/omkar-sathe-538904321",
  },
  {
    name: "Shah Rukh Khan",
    role: "khan.role",
    bio: "khan.bio",
    photo: khanPhoto,
    portfolioUrl: "https://shahrukh-eng.github.io/Portfolio/",
    githubUrl: "https://github.com/Shahrukh-eng",
    linkedinUrl: "https://www.linkedin.com/in/shahrukh-khan-740b5532a",
  },
  {
    name: "Dishon John Siddapur",
    role: "siddapur.role",
    bio: "siddapur.bio",
    photo: siddapurPhoto,
    portfolioUrl: "https://portfolio-dishon-john-siddapur.vercel.app/",
  },
];
