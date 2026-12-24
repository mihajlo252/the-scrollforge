import { useState } from "react";
import { Popup } from "../../../components/Popup/Popup";
import { RestFrame, Stepper, useOpenCount, type RestKind } from "../../../components/Rest/RestParts";
import { combinedModifiers, defaultVitals, tierForLevel } from "../../../utilities/daggerheart";
import { LONG_MOVES, SHORT_MOVES, applyRest, restPerks, type MoveId, type RestMove } from "../../../utilities/daggerheartRest";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import { toast } from "../../../utilities/toasterSonner";
import rest from "../../../components/Rest/Rest.module.css";

type Props = { toggle: boolean; closerFunc: React.Dispatch<React.SetStateAction<boolean>>; onRested: (vitals: DHVitals) => void };

export const RestModal = ({ toggle, closerFunc, onRested }: Props) => {
	const opened = useOpenCount(toggle);
	return (
		<Popup toggle={toggle} closerFunc={closerFunc}>
			<RestBody key={opened} onClose={() => closerFunc(false)} onRested={onRested} />
		</Popup>
	);
};

const d4 = () => 1 + Math.floor(Math.random() * 4);
const isLongOnly = (id: MoveId) => id.endsWith("All");

const RestBody = ({ onClose, onRested }: { onClose: () => void; onRested: (vitals: DHVitals) => void }) => {
	// Mounted when the popup opens, so this is the sheet as it stands now.
	const [state] = useState(() => JSON.parse(localStorage.getItem("character")!).state);
	const stored: DaggerheartCharacter = state.character;
	const { characterProfile } = stored;
	const before = stored.dhVitals ?? defaultVitals(characterProfile.class, characterProfile.level || 1);
	const character = { ...stored, dhVitals: before };
	const tier = tierForLevel(characterProfile.level || 1);
	const perks = restPerks(character);

	const [kind, setKindState] = useState<RestKind>("short");
	const [chosen, setChosen] = useState<Partial<Record<MoveId, number>>>({});
	const [rolls, setRolls] = useState<Record<string, string>>({});
	const [withParty, setWithParty] = useState(false);
	const [allyMove, setAllyMove] = useState(false);

	const setKind = (next: RestKind) => {
		setKindState(next);
		setChosen({});
		setRolls({});
	};

	const allowed = 2 + perks.extraMoves + (allyMove ? 1 : 0);
	const taken = Object.values(chosen).reduce((n, c) => n + c, 0);
	const longTaken = Object.entries(chosen).reduce((n, [id, c]) => n + (isLongOnly(id as MoveId) ? c : 0), 0);
	const moves: RestMove[] =
		kind === "long" ? LONG_MOVES : [...SHORT_MOVES, ...(perks.longMoveOnShort ? LONG_MOVES.filter((m) => isLongOnly(m.id)) : [])];

	const finish = () => {
		const list = moves.flatMap((m) =>
			Array.from({ length: chosen[m.id] ?? 0 }, (_, i) => ({ id: m.id, roll: m.rolls ? parseInt(rolls[`${m.id}-${i}`]) || d4() : undefined })),
		);
		const armorSlotTotal = Math.max(0, before.armorSlots.total + combinedModifiers(character).armorScore);
		const next = applyRest(character, list, { withParty, armorSlotTotal });
		patchCharacter(state, { dhVitals: next });
		queueCharacterSave(character.id, { dhVitals: next });
		const changes = [
			[next.hp.marked - before.hp.marked, "HP"],
			[before.stress.marked - next.stress.marked, "Stress cleared"],
			[Math.min(before.armorSlots.marked, armorSlotTotal) - next.armorSlots.marked, "Armor Slots repaired"],
			[next.hope.marked - before.hope.marked, "Hope"],
		]
			.filter(([n]) => (n as number) > 0)
			.map(([n, what]) => (what === "HP" || what === "Hope" ? `+${n} ${what}` : `${n} ${what}`));
		toast({ style: "", message: `${kind === "short" ? "Short" : "Long"} rest finished.${changes.length ? ` ${changes.join(", ")}.` : ""}` });
		onRested(next);
		onClose();
	};

	return (
		<RestFrame kind={kind} setKind={setKind} onClose={onClose} onFinish={finish} disabled={taken === 0 || taken > allowed}>
			<p className={rest.hint}>
				Downtime moves: {taken} of {allowed} chosen. The same move can be taken twice.
				{perks.extraMoves > 0 && ` Your ancestry gives you ${perks.extraMoves} extra.`}
				{kind === "short" && perks.longMoveOnShort && " Your ancestry lets one of them be a long rest move."}
			</p>
			<div className={rest.list}>
				{moves.map((m) => (
					<div key={m.id} className={rest.list}>
						<div className={rest.row}>
							<div className={rest.rowText}>
								<span>{m.name}</span>
								<span className={rest.hint}>{m.effect.replace("tier", String(tier))}</span>
							</div>
							<Stepper
								value={chosen[m.id] ?? 0}
								label={m.name}
								canAdd={taken < allowed && !(kind === "short" && isLongOnly(m.id) && longTaken > 0)}
								onChange={(n) => setChosen({ ...chosen, [m.id]: n })}
							/>
						</div>
						{m.rolls &&
							Array.from({ length: chosen[m.id] ?? 0 }, (_, i) => {
								const key = `${m.id}-${i}`;
								return (
									<div key={key} className={rest.row}>
										<label className={rest.hint} htmlFor={`rest-${key}`}>
											Your d4 result, or leave empty to roll it for you
										</label>
										<div className={rest.stepper}>
											<input
												id={`rest-${key}`}
												className={`input mono ${rest.number}`}
												inputMode="numeric"
												placeholder="d4"
												value={rolls[key] ?? ""}
												onChange={(e) => setRolls({ ...rolls, [key]: e.target.value.replace(/[^1-4]/g, "").slice(-1) })}
											/>
											<button type="button" className="button button-accent short" onClick={() => setRolls({ ...rolls, [key]: String(d4()) })}>
												Roll
											</button>
										</div>
									</div>
								);
							})}
					</div>
				))}
			</div>
			{(chosen.prepare ?? 0) > 0 && (
				<label className={rest.check}>
					<input type="checkbox" checked={withParty} onChange={(e) => setWithParty(e.target.checked)} />
					Preparing together with my party
				</label>
			)}
			<label className={rest.check}>
				<input type="checkbox" checked={allyMove} onChange={(e) => setAllyMove(e.target.checked)} />
				An ally's feature gives me one more move
			</label>
			<p className={rest.hint}>You can also swap domain cards between your loadout and vault now, on the Domains tab.</p>
		</RestFrame>
	);
};
