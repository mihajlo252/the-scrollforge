import { createLazyFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Load } from "../../components/Load";
import { Frame } from "../../components/Frame/Frame";
import { Popup } from "../../components/Popup/Popup";
import { SheetTabs } from "../../sections/DnD/CharacterProfile/SheetTabs";
import { SheetTopbar } from "../../sections/DnD/CharacterProfile/SheetTopbar";
import { HPCard } from "../../sections/DnD/CharacterProfile/HPCard";
import { ProficienciesCard } from "../../sections/DnD/CharacterProfile/ProficienciesCard";
import { AbilitiesSkillsCard } from "../../sections/DnD/CharacterProfile/AbilitiesSkillsCard";
import { SensesCard } from "../../sections/DnD/CharacterProfile/SensesCard";
import { AttacksCard } from "../../sections/DnD/CharacterProfile/AttacksCard";
import { DefensesCard } from "../../sections/DnD/CharacterProfile/DefensesCard";
import { RestModal } from "../../sections/DnD/CharacterProfile/RestModal";
import { useCharacterStore } from "../../zustand/stores";
import { DiceBoxComponent } from "../../sections/DiceBox";
import { Notes } from "../../sections/Notes";
import styles from "../../sections/DnD/CharacterProfile/sheet.module.css";

export const Route = createLazyFileRoute("/dnd/character")({
  component: Character,
});

function Character() {
  const { state } = JSON.parse(localStorage.getItem("character") ?? "{}");
  const [toggleNotes, setToggleNotes] = useState(false);
  const [toggleDice, setToggleDice] = useState(false);
  const [toggleRest, setToggleRest] = useState(false);
  // A rest rewrites the vitals from outside the card, so remount it afterwards.
  const [rests, setRests] = useState(0);
  const [, redraw] = useState(0);
  const viewOnly = useCharacterStore((s) => s.viewOnly);

  if (!state?.character) {
    return <Load />;
  }

  const character = state.character;

  return (
    <section className={styles.page}>
      <SheetTabs active="combat" />

      <SheetTopbar character={character} onRoll={() => setToggleDice(true)} onNotes={() => setToggleNotes(true)} onRest={viewOnly ? undefined : () => setToggleRest(true)} />

      <div className={styles.fightRow}>
        <HPCard key={rests} character={character} />
        <div className={styles.fightSide}>
          <AttacksCard character={character} />
          <SensesCard character={character} />
        </div>
      </div>

      {/* Senses and Initiative are worked out from these, so redraw them on a change. */}
      <AbilitiesSkillsCard character={character} onChange={() => redraw((n) => n + 1)} />

      <div className={styles.referenceRow}>
        <DefensesCard character={character} />
        <ProficienciesCard character={character} />
      </div>

      <RestModal toggle={toggleRest} closerFunc={setToggleRest} onRested={() => setRests((n) => n + 1)} />
      <Popup closerFunc={setToggleNotes} toggle={toggleNotes}>
        <Notes />
      </Popup>
      <Popup closerFunc={setToggleDice} toggle={toggleDice}>
        <Frame classes="column-direction">
          <DiceBoxComponent />
        </Frame>
      </Popup>
    </section>
  );
}
