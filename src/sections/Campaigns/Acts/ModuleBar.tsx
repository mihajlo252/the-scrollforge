import { Icon } from "../../../components/Primitives";
import { MODULE_ORDER, moduleMeta } from "./actHelpers";
import styles from "./Acts.module.css";

/* Adds a module to the open act or note, from anywhere on the page. */
export const ModuleBar = ({ act, onAdd }: { act: CampaignAct; onAdd: (type: ActModuleType) => void }) => (
	<div className={`sf-add-bar ${styles.addBar}`} role="toolbar" aria-label="Add a module">
		<span className={`caps ${styles.addLabel}`} aria-hidden="true">
			<Icon name="plus" size={13} />
			Add
		</span>
		{MODULE_ORDER.map((t) => {
			const { label, icon, blurb } = moduleMeta(t, act);
			return (
				<button key={t} type="button" className={styles.addItem} data-type={t} title={blurb} aria-label={`Add ${label}`} onClick={() => onAdd(t)}>
					<Icon name={icon} size={17} />
					{label}
				</button>
			);
		})}
	</div>
);
