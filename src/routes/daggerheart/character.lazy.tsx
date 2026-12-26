import { createLazyFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Frame } from "../../components/Frame/Frame";
import { Load } from "../../components/Load";
import { Popup } from "../../components/Popup/Popup";
import { Icon } from "../../components/Primitives";
import { Notes } from "../../sections/Notes";
import { DiceBoxComponent } from "../../sections/DiceBox";
import { SheetTabs } from "../../sections/Daggerheart/CharacterProfile/SheetTabs";
import { SheetTopbar } from "../../sections/Daggerheart/CharacterProfile/SheetTopbar";
import { LevelUpModal } from "../../sections/Daggerheart/CharacterProfile/LevelUpModal";
import { RestModal } from "../../sections/Daggerheart/CharacterProfile/RestModal";
import { useCharacterStore } from "../../zustand/stores";
import { BoxTrack, HPTrack, DHTraitTile } from "../../sections/Daggerheart/CharacterProfile/Trackers";
import { TRAIT_NAMES, getClass, spellcastTraits, flattenDescription, defaultVitals, defaultTraits, gearModifiers, featureModifiers, combinedModifiers, formatGearMods } from "../../utilities/daggerheart";
import { patchCharacter } from "../../utilities/patchCharacter";
import { rollDuality, useRollMode } from "../../utilities/sheetRolls";
import { queueCharacterSave } from "../../utilities/autosaveCharacter";
import gate from "./character.module.css";
import styles from "./sheetScreens.module.css";

export const Route = createLazyFileRoute("/daggerheart/character")({
  component: Vitals,
});

const GOLD_UNITS: { key: keyof DHGold; label: string }[] = [
  { key: "handfuls", label: "Handfuls" },
  { key: "bags", label: "Bags" },
  { key: "chest", label: "Chest" },
];

const WeaponMini = ({ weapon, slot }: { weapon: DHWeapon | null | undefined; slot: string }) => (
  <div className={styles.weaponMini}>
    <div className={styles.weaponMiniHead}>
      <span className="caps" style={{ fontSize: 12 }}>{slot}</span>
      {weapon && <span className="mono" style={{ color: "var(--gold-2)", fontSize: 13 }}>{weapon.damage}</span>}
    </div>
    {weapon ? (
      <>
        <div className={styles.weaponMiniName}>{weapon.name}</div>
        <div className={styles.weaponMiniMeta}>
          <span className="chip">{weapon.trait}</span>
          <span className="chip">{weapon.range}</span>
          {weapon.burden && <span className="chip">{weapon.burden}</span>}
        </div>
      </>
    ) : (
      <span className={styles.empty}>No weapon equipped</span>
    )}
  </div>
);

function Vitals() {
  const dev = import.meta.env.VITE_DEV_MODE;

  const { state } = JSON.parse(localStorage.getItem("character") ?? "{}");
  const character: DaggerheartCharacter | undefined = state?.character;

  const rolling = useRollMode((s) => s.on);
  const [toggleNotes, setToggleNotes] = useState(false);
  const [toggleDice, setToggleDice] = useState(false);
  const [toggleRest, setToggleRest] = useState(false);
  const viewOnly = useCharacterStore((s) => s.viewOnly);
  const [toggleLevelUp, setToggleLevelUp] = useState(false);
  const [levelUpTarget, setLevelUpTarget] = useState<number | undefined>(undefined);
  const openLevelUp = (target?: number) => {
    setLevelUpTarget(target);
    setToggleLevelUp(true);
  };
  const [vitals, setVitals] = useState<DHVitals>(
    () => character?.dhVitals ?? defaultVitals(character?.characterProfile?.class, character?.characterProfile?.level ?? 1),
  );
  const [gold, setGold] = useState<DHGold>(() => character?.dhGold ?? { handfuls: 0, bags: 0, chest: 0 });

  if (dev === "false") {
    return (
      <Frame classes={gate.unavailable}>
        <h1 className="text-content text-primary">Currently unavailable. Please check back later!</h1>
      </Frame>
    );
  }

  if (!character) return <Load />;

  const profile = character.characterProfile;
  const traits = character.dhTraits ?? defaultTraits();
  const cls = getClass(profile.class);
  // Two when a multiclass foundation names a different Spellcast trait.
  const spellTraits = spellcastTraits(character).map((t) => t.toUpperCase());

  // Modifiers layered on top of the stored base stats at display time: equipped
  // gear (e.g. Full Plate's "-2 Evasion") plus always-on heritage/subclass
  // features (e.g. Galapa's Shell, Stalwart's threshold bonuses). `mods` is the
  // combined delta used for the displayed numbers; the two are kept separate so
  // each source can be called out in its own hint line.
  const gear = gearModifiers(character.dhWeapons, character.dhArmor);
  const feat = featureModifiers(character);
  const mods = combinedModifiers(character);
  const gearTraitHint = formatGearMods({ ...gear, evasion: 0, armorScore: 0, thresholds: { major: 0, severe: 0 } });
  const gearVitalsHint = formatGearMods({ ...gear, traits: {} });
  const featVitalsHint = formatGearMods({ ...feat, traits: {} });
  const armorSlotTotal = Math.max(0, vitals.armorSlots.total + mods.armorScore);

  const persistVitals = (edited: DHVitals) => {
    // The top bar edits conditions on its own, so take those as stored now.
    const live = JSON.parse(localStorage.getItem("character") ?? "{}").state?.character?.dhVitals;
    const next = { ...edited, conditions: live?.conditions ?? edited.conditions };
    setVitals(next);
    patchCharacter(state, { dhVitals: next });
    queueCharacterSave(character.id, { dhVitals: next });
  };
  // Rolling with Hope gains a Hope; matching dice also clear a Stress.
  const rollTrait = async (t: DHTraitName) => {
    const outcome = await rollDuality(character.id, t, (traits[t] ?? 0) + (mods.traits[t] ?? 0));
    if (viewOnly || !outcome || outcome === "fear") return;
    // The dice take a moment, so build on the vitals as they are now, and only
    // if this hero is still the open one.
    const open = JSON.parse(localStorage.getItem("character") ?? "{}").state?.character;
    if (open?.id !== character.id) return;
    const now: DHVitals = open.dhVitals ?? vitals;
    persistVitals({
      ...now,
      hope: { ...now.hope, marked: Math.min(now.hope.total, now.hope.marked + 1) },
      stress: { ...now.stress, marked: Math.max(0, now.stress.marked - (outcome === "critical" ? 1 : 0)) },
    });
  };
  const persistGold = (next: DHGold) => {
    setGold(next);
    patchCharacter(state, { dhGold: next });
    queueCharacterSave(character.id, { dhGold: next });
  };

  const stepGold = (key: keyof DHGold, delta: number) =>
    persistGold({ ...gold, [key]: Math.max(0, (gold[key] ?? 0) + delta) });

  return (
    <section className={styles.page}>
      <SheetTabs active="vitals" />
      <SheetTopbar character={character} onNotes={() => setToggleNotes(true)} onRoll={() => setToggleDice(true)} onRest={viewOnly ? undefined : () => setToggleRest(true)} onLevelUp={openLevelUp} />

      {/* Traits */}
      <Frame classes="card">
        <div className="card-hdr">
          <div className="card-title">Traits</div>
          <span className="caps" style={{ fontSize: 12, color: "var(--ink-faint)" }}>{rolling ? "Tap to roll" : "Turn on Roll to use"}</span>
        </div>
        <div className="card-body">
          <div className={styles.traitRow}>
            {TRAIT_NAMES.map((t) => (
              <DHTraitTile key={t} name={t} value={(traits[t] ?? 0) + (mods.traits[t] ?? 0)} spellcast={spellTraits.includes(t.toUpperCase())} rolling={rolling} onRoll={() => rollTrait(t)} />
            ))}
          </div>
          {gearTraitHint && <span className={styles.subHint}>Includes gear: {gearTraitHint}</span>}
        </div>
      </Frame>

      <div className={styles.vitalsGrid}>
        {/* Vitals card */}
        <Frame classes="card">
          <div className="card-hdr">
            <div className="card-title">Vitals</div>
            <span className="chip chip-gold">Proficiency {vitals.proficiency}</span>
          </div>
          <div className="card-body">
            <div className={styles.section}>
              <div className={styles.statRow}>
                <div className={styles.bigStat}>
                  <span className={styles.bigStatVal}>{vitals.evasion + mods.evasion}</span>
                  <span className={styles.bigStatLabel}>Evasion</span>
                </div>
                <div className={styles.statRowLabel} style={{ alignItems: "flex-end" }}>
                  <span className={styles.subLabel}>Armor Score</span>
                  <span className={styles.monoVal}>{vitals.armorScore + mods.armorScore}</span>
                </div>
              </div>
              {gearVitalsHint && <span className={styles.subHint}>Includes gear: {gearVitalsHint}</span>}
              {featVitalsHint && <span className={styles.subHint}>From features &amp; domain cards: {featVitalsHint}</span>}

              <div className={styles.divider} />

              <div className={styles.statRow}>
                <div className={styles.statRowLabel}>
                  <span className={styles.subLabel}>Armor Slots</span>
                  <span className={styles.subHint}>{Math.min(vitals.armorSlots.marked, armorSlotTotal)}/{armorSlotTotal} marked</span>
                </div>
                <BoxTrack
                  total={armorSlotTotal}
                  marked={Math.min(vitals.armorSlots.marked, armorSlotTotal)}
                  color="var(--arcane)"
                  onChange={(m) => persistVitals({ ...vitals, armorSlots: { ...vitals.armorSlots, marked: m } })}
                />
              </div>

              <div className={styles.divider} />

              <div className={styles.statRowLabel}>
                <span className={styles.subLabel}>Hit Points · {vitals.hp.marked}/{vitals.hp.total} left</span>
                <HPTrack
                  hp={{ ...vitals.hp, major: vitals.hp.major + mods.thresholds.major, severe: vitals.hp.severe + mods.thresholds.severe }}
                  onChange={(m) => persistVitals({ ...vitals, hp: { ...vitals.hp, marked: m } })}
                />
              </div>

              <div className={styles.divider} />

              <div className={styles.statRow}>
                <div className={styles.statRowLabel}>
                  <span className={styles.subLabel}>Stress</span>
                  <span className={styles.subHint}>{vitals.stress.marked}/{vitals.stress.total} taken</span>
                </div>
                <BoxTrack
                  total={vitals.stress.total}
                  marked={vitals.stress.marked}
                  color="var(--ember)"
                  onChange={(m) => persistVitals({ ...vitals, stress: { ...vitals.stress, marked: m } })}
                />
              </div>
            </div>
          </div>
        </Frame>

        {/* Hope card */}
        <Frame classes="card">
          <div className="card-hdr">
            <div className="card-title">Hope</div>
            <span className="mono" style={{ color: "var(--gold-2)" }}>{vitals.hope.marked}/{vitals.hope.total}</span>
          </div>
          <div className="card-body">
            <div className={styles.section}>
              <BoxTrack
                total={vitals.hope.total}
                marked={vitals.hope.marked}
                shape="circle"
                color="var(--gold)"
                onChange={(m) => persistVitals({ ...vitals, hope: { ...vitals.hope, marked: m } })}
              />
              {cls?.hopeFeature && (
                <div className={styles.featureBox}>
                  <div className={styles.featureName}>{cls.hopeFeature.name}</div>
                  <div className={styles.featureText}>{flattenDescription(cls.hopeFeature.description)}</div>
                </div>
              )}
            </div>
          </div>
        </Frame>
      </div>

      {/* Class features */}
      {(cls?.classFeatures?.length ?? 0) > 0 && (
        <Frame classes="card">
          <div className="card-hdr">
            <div className="card-title">Class Features</div>
            <span className="caps" style={{ fontSize: 12, color: "var(--ink-faint)" }}>{cls?.name}</span>
          </div>
          <div className="card-body">
            <div className={styles.featGrid}>
              {(cls?.classFeatures ?? []).map((f) => (
                <div key={f.name} className={styles.featureBox}>
                  <div className={styles.featureName}>{f.name}</div>
                  <div className={styles.featureText}>{flattenDescription(f.description)}</div>
                </div>
              ))}
            </div>
          </div>
        </Frame>
      )}

      <div className={styles.lowerGrid}>
        {/* Active weapons */}
        <Frame classes="card">
          <div className="card-hdr">
            <div className="card-title">Active Weapons</div>
          </div>
          <div className="card-body">
            <div className={styles.weaponStrip}>
              <WeaponMini weapon={character.dhWeapons?.primary} slot="Primary" />
              <WeaponMini weapon={character.dhWeapons?.secondary} slot="Secondary" />
            </div>
          </div>
        </Frame>

        {/* Gold */}
        <Frame classes="card">
          <div className="card-hdr">
            <div className="card-title">Gold</div>
          </div>
          <div className="card-body">
            <div className={styles.goldRow}>
              {GOLD_UNITS.map(({ key, label }) => (
                <div key={key} className={styles.goldUnit}>
                  <span className={styles.goldVal}>{gold[key] ?? 0}</span>
                  <div className={styles.goldStepper}>
                    <button type="button" className="sf-icon-btn" onClick={() => stepGold(key, -1)} aria-label={`Decrease ${label}`}>
                      <Icon name="back" size={13} />
                    </button>
                    <button type="button" className="sf-icon-btn" onClick={() => stepGold(key, 1)} aria-label={`Increase ${label}`}>
                      <Icon name="plus" size={13} />
                    </button>
                  </div>
                  <span className={styles.goldLabel}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </Frame>
      </div>

      <LevelUpModal character={character} state={state} toggle={toggleLevelUp} targetLevel={levelUpTarget} onClose={() => setToggleLevelUp(false)} />

      <RestModal toggle={toggleRest} closerFunc={setToggleRest} onRested={setVitals} />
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
