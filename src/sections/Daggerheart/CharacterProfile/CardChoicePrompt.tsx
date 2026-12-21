import { useState } from "react";
import { Frame } from "../../../components/Frame/Frame";
import { cardChoiceKind } from "../../../utilities/daggerheart";
import { VITALITY_BENEFITS, applyCardChoice, cardChoiceValid, pendingCardChoices } from "../../../utilities/daggerheartCardChoices";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { sendData } from "../../../utilities/sendData";
import { toast } from "../../../utilities/toasterSonner";
import { useCharacterStore } from "../../../zustand/stores";
import styles from "../../../routes/daggerheart/sheetScreens.module.css";

/** The persisted sheet state the screens hand to `patchCharacter`. */
type SheetState = Parameters<typeof patchCharacter>[0];

/** One prompt per owned "when you choose this card" domain card (Vitality,
 *  Master of the Craft) that hasn't had its choice made yet. */
export const CardChoicePrompt = ({ character, state }: { character: DaggerheartCharacter; state: SheetState }) => {
	const viewOnly = useCharacterStore((s) => s.viewOnly);
	if (viewOnly) return null;
	return (
		<>
			{pendingCardChoices(character).map((card) => (
				<CardChoice key={card.name} card={card} character={character} state={state} />
			))}
		</>
	);
};

const CardChoice = ({ card, character, state }: { card: DomainCard; character: DaggerheartCharacter; state: SheetState }) => {
	const kind = cardChoiceKind(card);
	const experiences = character.dhExperiences ?? [];
	const [picks, setPicks] = useState<string[]>([]);
	const [craftBonus, setCraftBonus] = useState<2 | 3>(2);
	const [saving, setSaving] = useState(false);
	const valid = cardChoiceValid(card, picks, experiences.length);

	const toggleBenefit = (id: string) =>
		setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 2 ? [...p, id] : p));

	const chooseCraftBonus = (bonus: 2 | 3) => {
		setCraftBonus(bonus);
		setPicks([]);
	};
	const toggleExperience = (i: number) => {
		const pick = `${craftBonus}:${i}`;
		setPicks((p) => (p.includes(pick) ? p.filter((x) => x !== pick) : craftBonus === 3 ? [pick] : p.length < 2 ? [...p, pick] : p));
	};

	const confirm = async () => {
		if (!valid) return;
		setSaving(true);
		const patch = applyCardChoice(character, card, picks);
		// Saved first, so a failed save leaves nothing half-applied on this device.
		const ok = await sendData("characters", character.id, patch);
		if (!ok) {
			toast({ style: "frame button-primary", message: `Couldn't save ${card.name}. Please try again.` });
			setSaving(false);
			return;
		}
		patchCharacter(state, patch);
		toast({ style: "frame button-primary", message: `${card.name} applied and placed in your vault.` });
		// Vitals, Experiences and cards all changed: re-read fresh state, as after a level-up.
		window.location.reload();
	};

	return (
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">{card.name}: make your choice</div>
				<span className="chip chip-ember">One time</span>
			</div>
			<div className="card-body">
				<span className={styles.advDesc}>
					{kind === "vitality"
						? "Choose two benefits. They're permanent, and the card then goes to your vault for good."
						: "Choose +2 to two Experiences or +3 to one. It's permanent, and the card then goes to your vault for good."}
				</span>
				{kind === "vitality" ? (
					<div className={styles.advSubPills}>
						{VITALITY_BENEFITS.map((b) => (
							<button key={b.id} type="button" className="pill" data-active={picks.includes(b.id) ? "true" : undefined} onClick={() => toggleBenefit(b.id)}>
								{b.label}
							</button>
						))}
					</div>
				) : (
					<>
						<div className={styles.advSubPills}>
							<button type="button" className="pill" data-active={craftBonus === 2 ? "true" : undefined} onClick={() => chooseCraftBonus(2)}>
								+2 to two Experiences
							</button>
							<button type="button" className="pill" data-active={craftBonus === 3 ? "true" : undefined} onClick={() => chooseCraftBonus(3)}>
								+3 to one Experience
							</button>
						</div>
						<div className={styles.advSubPills}>
							{experiences.length === 0 && <span className={styles.empty}>No Experiences yet. Add them on the Features screen first.</span>}
							{experiences.map((x, i) => (
								<button key={i} type="button" className="pill" data-active={picks.includes(`${craftBonus}:${i}`) ? "true" : undefined} onClick={() => toggleExperience(i)}>
									{x.name || `Experience ${i + 1}`} (+{x.bonus})
								</button>
							))}
						</div>
					</>
				)}
				<div>
					<button type="button" className="button button-primary short" disabled={!valid || saving} onClick={confirm}>
						{saving ? "Saving…" : "Confirm"}
					</button>
				</div>
			</div>
		</Frame>
	);
};
