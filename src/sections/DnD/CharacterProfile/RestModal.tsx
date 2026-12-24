import { useState } from "react";
import { Popup } from "../../../components/Popup/Popup";
import { RestFrame, Stepper, useOpenCount, type RestKind } from "../../../components/Rest/RestParts";
import { hitDicePools, hitDiceRegained, longRest, rollHitDice, shortRest } from "../../../utilities/dndRest";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import { toast } from "../../../utilities/toasterSonner";
import rest from "../../../components/Rest/Rest.module.css";

type Props = { toggle: boolean; closerFunc: React.Dispatch<React.SetStateAction<boolean>>; onRested: () => void };

export const RestModal = ({ toggle, closerFunc, onRested }: Props) => {
	const opened = useOpenCount(toggle);
	return (
		<Popup toggle={toggle} closerFunc={closerFunc}>
			<RestBody key={opened} onClose={() => closerFunc(false)} onRested={onRested} />
		</Popup>
	);
};

const RestBody = ({ onClose, onRested }: { onClose: () => void; onRested: () => void }) => {
	// Mounted when the popup opens, so this is the sheet as it stands now.
	const [state] = useState(() => JSON.parse(localStorage.getItem("character")!).state);
	const character: Character = state.character;
	const { stats, characterProfile, spellSlots } = character;
	const pools = hitDicePools(stats, characterProfile.level);
	const conMod = Math.floor(((Number(stats.primaryStats?.con) || 10) - 10) / 2);
	const spentSlots = Object.values(spellSlots?.slots ?? {}).reduce((n, s) => n + s.used, 0);

	const [kind, setKind] = useState<RestKind>("short");
	const [spend, setSpend] = useState<Record<string, number>>({});
	const [healed, setHealed] = useState("");
	const [slots, setSlots] = useState(/^\s*warlock\s*$/i.test(characterProfile.class ?? ""));
	const [allHitDice, setAllHitDice] = useState(false);

	const spending = Object.values(spend).reduce((n, c) => n + c, 0);
	const regained = Object.entries(hitDiceRegained(pools, allHitDice));

	const finish = () => {
		const patch =
			kind === "short"
				? shortRest(character, { spend, healed: parseInt(healed) || 0, slots: slots && spentSlots > 0 })
				: longRest(character, { allHitDice });
		patchCharacter(state, patch);
		queueCharacterSave(character.id, patch);
		const gained = (patch.currentHP ?? 0) - (character.currentHP ?? 0);
		toast({ style: "", message: `${kind === "short" ? "Short" : "Long"} rest finished.${gained > 0 ? ` +${gained} HP.` : ""}` });
		onRested();
		onClose();
	};

	return (
		// Dice spent with no healing entered would be wasted.
		<RestFrame kind={kind} setKind={setKind} onClose={onClose} onFinish={finish} disabled={kind === "short" && spending > 0 && healed === ""}>
			{kind === "short" ? (
				<div className={rest.list}>
					{pools.length === 0 && <p className={rest.hint}>Set your Hit Dice on the Vitals card (for example 5d10) to spend them here.</p>}
					{pools.map((p) => (
						<div key={p.die} className={rest.row}>
							<div className={rest.rowText}>
								<span>Spend {p.die} Hit Dice</span>
								<span className={rest.hint}>
									{p.left} of {p.total} left
								</span>
							</div>
							<Stepper
								value={spend[p.die] ?? 0}
								label={`${p.die} Hit Dice`}
								canAdd={(spend[p.die] ?? 0) < p.left}
								onChange={(n) => {
									setSpend({ ...spend, [p.die]: n });
									setHealed("");
								}}
							/>
						</div>
					))}
					{spending > 0 && (
						<div className={rest.row}>
							<div className={rest.rowText}>
								<label htmlFor="rest-healed">HP regained</label>
								<span className={rest.hint}>
									Roll here or type your own total. Each die adds {conMod >= 0 ? `+${conMod}` : `−${-conMod}`} (CON).
								</span>
							</div>
							<div className={rest.stepper}>
								<input
									id="rest-healed"
									className={`input mono ${rest.number}`}
									inputMode="numeric"
									value={healed}
									onChange={(e) => setHealed(e.target.value.replace(/[^0-9]/g, ""))}
								/>
								<button type="button" className="button button-accent short" onClick={() => setHealed(String(rollHitDice(spend, conMod)))}>
									Roll
								</button>
							</div>
						</div>
					)}
					{spentSlots > 0 && (
						<label className={rest.check}>
							<input type="checkbox" checked={slots} onChange={(e) => setSlots(e.target.checked)} />
							Restore spell slots (Warlock Pact Magic)
						</label>
					)}
				</div>
			) : (
				<div className={rest.list}>
					<ul className={rest.effects}>
						<li>
							HP to full ({character.currentHP ?? 0} → {Math.max(character.currentHP ?? 0, stats.maxHP ?? 0)})
						</li>
						{(stats.tempHP ?? 0) > 0 && <li>Temporary HP ends</li>}
						{spentSlots > 0 && <li>All spell slots restored</li>}
						{regained.length > 0 && <li>Hit Dice back: {regained.map(([die, n]) => `${n}${die}`).join(", ")}</li>}
						<li>Death saves cleared</li>
					</ul>
					{pools.length > 0 && (
						<label className={rest.check}>
							<input type="checkbox" checked={allHitDice} onChange={(e) => setAllHitDice(e.target.checked)} />
							Regain all Hit Dice (2024 rules)
						</label>
					)}
				</div>
			)}
		</RestFrame>
	);
};
