# D&D spell tags

Approved 2026-12-20. Small change: design and plan in one page.

**Why:** players should see how a spell works from the spellbook list, without opening it.

**Behaviour**
- The spell form has Prepared, Ritual and Concentration checkboxes, and no Type field.
- Ritual and Concentration show as tags in the spellbook list and next to the spell's name in the details.
- The line under each spell name reads `School · Casting time` (was `School · Type`).
- `type` stays in the stored data and survives an edit. It is only hidden.
- Spells saved before the toggles existed get a tag when their type, casting time or duration says "ritual" or "concentration". Once a spell is edited and saved, the checkboxes decide.

**Approaches**
- Picked: two optional booleans on `Spell`, inside `descriptions.spells`. No SQL needed.
- Rejected: storing the tags in `type`. It would overwrite the data we want to keep.
- List line: casting time (picked) over the school alone.

**Where**
- `src/types.d.ts`: `Spell.ritual?`, `Spell.concentration?`
- `src/utilities/spells.ts`: `isRitual(spell)`, `isConcentration(spell)`
- `src/routes/dnd/spells.lazy.tsx`, `src/routes/dnd/sheetScreens.module.css`
- `src/help/guide/dnd/spells.md`, `src/help/patch-notes.md`
