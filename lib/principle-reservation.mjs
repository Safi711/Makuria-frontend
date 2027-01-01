/** The one definition of «this principle carries a verification reservation».
 * Ranking, citation-only marking, warnings and page badges all use it, so no
 * path can read the same text differently. Adding a phrase here restricts every
 * principle that carries it: safi decides which phrases count. */
const RESERVATION = /قيد التحقق|قيد التوثيق|يحتاج استكمال التحقق/;

/** @param {...(string|null|undefined)} texts */
export const hasReservation = (...texts) => RESERVATION.test(texts.map((t) => t ?? "").join("\n"));
