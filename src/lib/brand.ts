/**
 * Images that belong to other people or bodies. All switches are OFF unless set to exactly "true".
 *
 * GET WRITTEN CLEARANCE BEFORE TURNING THEM ON FOR THE PUBLIC. Government emblems and leaders' pictures are restricted
 * by law and policy, and EquiSkill is a student entry that nobody has endorsed.
 *
 * NEXT_PUBLIC_ values are fixed when the site is built, so deploy again after a change. The switches hide the pictures
 * from pages only: the files stay reachable by address, so delete them from public/ if clearance is refused.
 */

/** The Maharashtra seal and the Skill India logo, in the header. Without them it shows no mark at all. */
export const SHOW_OFFICIAL_MARKS = process.env.NEXT_PUBLIC_SHOW_OFFICIAL_MARKS === "true";

/**
 * The "Welcome to Skill India Digital Hub" picture on the login page. Keep it OFF on any public address: beside a form that
 * asks for a PIN, it can pass for the government login, and browsers may report the site as phishing.
 */
export const SHOW_SIDH_LOGIN_PANEL = process.env.NEXT_PUBLIC_SHOW_SIDH_LOGIN_PANEL === "true";

/** The leader's portrait on the home page. Without it the photo beside it stands alone. */
export const SHOW_LEADER_PORTRAIT = process.env.NEXT_PUBLIC_SHOW_LEADER_PORTRAIT === "true";

/** In header order, left to right. To swap a mark, replace its file under public/ and correct its size here. A card is the white backing. */
export const OFFICIAL_MARKS = [
  { src: "/seal-of-maharashtra.png", alt: "Seal of Maharashtra", width: 398, height: 400, card: false },
  { src: "/skill-india-logo.png", alt: "Skill India — कौशल भारत - कुशल भारत", width: 276, height: 183, card: true },
];
