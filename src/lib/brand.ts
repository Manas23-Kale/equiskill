/**
 * Images that belong to other people or bodies. Both switches are OFF unless set to exactly "true".
 *
 * GET WRITTEN CLEARANCE BEFORE TURNING THEM ON FOR THE PUBLIC. Government emblems and leaders' pictures are restricted
 * by law and policy, and EquiSkill is a student entry that nobody has endorsed.
 *
 * NEXT_PUBLIC_ values are fixed when the site is built, so deploy again after a change. The switches hide the pictures
 * from pages only: the files stay reachable by address, so delete them from public/ if clearance is refused.
 */

/** The Maharashtra seal and the Skill India logo, in the header. Without them it shows no mark at all. */
export const SHOW_OFFICIAL_MARKS = process.env.NEXT_PUBLIC_SHOW_OFFICIAL_MARKS === "true";

/** The leader's portrait on the home page. Without it the photo beside it stands alone. */
export const SHOW_LEADER_PORTRAIT = process.env.NEXT_PUBLIC_SHOW_LEADER_PORTRAIT === "true";

/** To swap a mark, replace its file under public/ and correct its size here. */
export const OFFICIAL_MARKS = [
  { src: "/seal-of-maharashtra.png", alt: "Seal of Maharashtra", width: 398, height: 400 },
  { src: "/sidh-mark.png", alt: "Skill India logo", width: 276, height: 183 },
];
