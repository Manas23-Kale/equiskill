import type { StaticImageData } from "next/image";
// Imported, not linked by address, so a replaced photo shows at once instead of an old cached copy.
import siddapurPhoto from "../../public/team/dishon-siddapur.jpg";
import kalePhoto from "../../public/team/manas-kale.jpg";
import chaudhariPhoto from "../../public/team/ms-chaudhari.jpg";
import sathePhoto from "../../public/team/omkar-sathe.jpg";
import khanPhoto from "../../public/team/shahrukh-khan.jpg";

export interface Person {
  name: string;
  role: string;
  bio: string;
  /** A square picture with the face near the middle. Without one, initials are shown. */
  photo?: StaticImageData;
  /** Full https:// addresses. Each link appears under the bio once it is filled in. */
  linkedinUrl?: string;
  portfolioUrl?: string;
}

export const MENTOR: Person = {
  name: "Dr. M. S. Chaudhari",
  role: "Project Guide & Mentor",
  bio: "Dean (R&D), Sinhgad Institute of Technology, Lonavala. Holds a Ph.D. in Communication Networks & Systems and guides student research, innovation structure and milestone reviews.",
  photo: chaudhariPhoto,
};

export const TEAM: Person[] = [
  {
    name: "Manas Pandurang Kale",
    role: "Team Lead & Project Manager",
    bio: "Coordinates scope, delivery milestones, cross-functional execution and release readiness.",
    photo: kalePhoto,
  },
  {
    name: "Omkar Santosh Sathe",
    role: "UI/UX & Visual Craft",
    bio: "Shapes interface polish, visual hierarchy and layout craft in line with the platform's design system.",
    photo: sathePhoto,
  },
  {
    name: "Shah Rukh Khan",
    role: "Research Analyst",
    bio: "Leads empirical evaluation, outcome framing and manuscript preparation for the project's research paper.",
    photo: khanPhoto,
  },
  {
    name: "Dishon John Siddapur",
    role: "Systems Architecture & Full-Stack",
    bio: "Focuses on end-to-end architecture across frontend and backend boundaries.",
    photo: siddapurPhoto,
  },
];

export const COLLEGE = "SIT Lonavala, Savitribai Phule Pune University (SPPU)";
