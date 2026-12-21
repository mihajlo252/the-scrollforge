/** Text a player may have used to note ritual/concentration before the toggles
 *  existed. `type` is no longer shown, but is still stored for every spell. */
const legacyText = (spell: Spell): string => [spell.type, spell.castingTime, spell.duration].filter(Boolean).join(" ");

/** A saved toggle always wins; spells saved before the toggles existed fall
 *  back to what their text says. */
export const isRitual = (spell: Spell): boolean => spell.ritual ?? /\britual\b/i.test(legacyText(spell));

export const isConcentration = (spell: Spell): boolean => spell.concentration ?? /\bconcentration\b/i.test(legacyText(spell));
