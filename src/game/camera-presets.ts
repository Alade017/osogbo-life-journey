/**
 * Camera framing for the game's scene types. Angles are pitch in degrees above the
 * ground plane; the orbit camera takes the polar angle measured down from straight up.
 */
const degrees = (value: number) => (value * Math.PI) / 180;

/** Home interiors: a near-horizontal view that follows the avatar's waist height (spec Scene A). */
export const HOME_INTERIOR_PITCH_DEGREES = 8;

/** Polar angle for a home interior, so the camera sits at the spec's low pitch. */
export const HOME_INTERIOR_POLAR_ANGLE = degrees(90 - HOME_INTERIOR_PITCH_DEGREES);

/** Edit mode keeps its own steeper overhead view so furniture can be placed on the floor. */
export const HOME_EDIT_POLAR_ANGLE = Math.PI / 5;
