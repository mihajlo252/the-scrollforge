import { AreaField, FieldGroup, ListRow, TextField } from "./Fields";
import { listOps, uid } from "./actHelpers";
import styles from "./Acts.module.css";

// Something hidden: what is true, who knows, and the clues that lead to it.
export const SecretFields = ({ module, onChange }: { module: SecretModule; onChange: (m: SecretModule) => void }) => {
	const clues = listOps(module.clues, (clues) => onChange({ ...module, clues }));
	return (
		<>
			<TextField label="Title" value={module.title} placeholder="The Baron's Bargain" onChange={(title) => onChange({ ...module, title })} />
			<AreaField
				label="The truth"
				rows={4}
				value={module.truth}
				placeholder="The baron sold the town's harvest to the thing under the hill."
				hint="Players never see secrets, even when this page is revealed."
				onChange={(truth) => onChange({ ...module, truth })}
			/>
			<TextField
				label="Who knows"
				optional
				value={module.knownBy}
				placeholder="The baron, his steward, one frightened miller"
				onChange={(knownBy) => onChange({ ...module, knownBy })}
			/>
			<FieldGroup title="Ways to find out" addLabel="Add clue" onAdd={() => clues.add({ id: uid(), text: "", found: false })}>
				{module.clues.length === 0 && <p className={styles.groupEmpty}>How might the party learn this?</p>}
				{module.clues.map((c, i) => (
					<ListRow
						key={c.id}
						removeLabel="Remove clue"
						onRemove={() => clues.remove(i)}
						onMoveUp={i > 0 ? () => clues.move(i, -1) : undefined}
						onMoveDown={i < module.clues.length - 1 ? () => clues.move(i, 1) : undefined}
					>
						<AreaField label={`Clue ${i + 1}`} rows={2} value={c.text} placeholder="A ledger with two sets of numbers." onChange={(text) => clues.update(i, { text })} />
					</ListRow>
				))}
			</FieldGroup>
		</>
	);
};
