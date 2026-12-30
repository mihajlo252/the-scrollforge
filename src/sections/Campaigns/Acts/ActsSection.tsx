import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Heading, Icon } from "../../../components/Primitives";
import { SortableGrid } from "../../../components/SortableGrid/SortableGrid";
import { useCampaignStore } from "../../../zustand/stores";
import { EmptyGroup } from "../CampaignParts";
import { ActDetailsModal } from "./ModuleEditor";
import { MODULE_ORDER, isNote, moduleMeta, pageLabel } from "./actHelpers";
import { useCampaignActs } from "./useCampaignActs";
import campaignStyles from "../../../routeStyles/campaigns.module.css";
import styles from "./Acts.module.css";

/* "The Story" on the campaign page: the GM's notes and acts (each reorderable,
 * with a New button), or for players just what the GM has revealed. */
export const ActsSection = ({ campaign, isDM, canRead }: { campaign: Campaign; isDM: boolean; canRead: boolean }) => {
	const navigate = useNavigate();
	const { setActID } = useCampaignStore();
	const { acts, isLoading, add, reorder } = useCampaignActs(canRead ? campaign.id : undefined, isDM);
	const [createOpen, setCreateOpen] = useState(false);
	const [createKind, setCreateKind] = useState<"act" | "note">("act");
	const create = (kind: "act" | "note") => {
		setCreateKind(kind);
		setCreateOpen(true);
	};

	const openAct = (id: string) => {
		setActID(id);
		navigate({ to: "/campaigns/act" });
	};

	const notes = acts.filter(isNote);
	const chapters = acts.filter((a) => !isNote(a));

	return (
		<section className={styles.storySection}>
			<div className={campaignStyles.partyHd}>
				<Heading size={30} align="left">
					The Story
				</Heading>
			</div>

			{!isDM && !acts.length && !(canRead && isLoading) && (
				<EmptyGroup
					icon="scroll"
					title="Nothing to read yet"
					body={canRead ? "What the GM reveals of the story will appear here." : "Once your hero has a seat, what the GM reveals of the story appears here."}
				/>
			)}
			{(isDM || notes.length > 0) && (
				<PageGroup
					title="GM Notes"
					addLabel="New Note"
					pages={notes}
					isDM={isDM}
					isLoading={isLoading}
					onAdd={() => create("note")}
					onReorder={reorder}
					onOpen={openAct}
					empty={
						<EmptyGroup
							icon="book"
							title="No notes yet"
							body="Keep what isn't tied to one act here: how the world works, common knowledge, secrets and tables."
						/>
					}
				/>
			)}
			{(isDM || chapters.length > 0) && (
				<PageGroup
					title="Acts"
					addLabel="New Act"
					pages={chapters}
					isDM={isDM}
					isLoading={isLoading}
					onAdd={() => create("act")}
					onReorder={reorder}
					onOpen={openAct}
					empty={
						<EmptyGroup
							icon="scroll"
							title="No acts written yet"
							body="Plan the story ahead of play: write each act as story, the choices the party might face, adversaries and encounters. Players only see what you reveal."
						/>
					}
				/>
			)}

			{isDM && (
				<ActDetailsModal
					open={createOpen}
					act={null}
					kind={createKind}
					campaign={campaign}
					onClose={() => setCreateOpen(false)}
					onSave={async (title, summary) => {
						const act = await add(title, summary, createKind);
						if (act) openAct(act.id);
						return !!act;
					}}
				/>
			)}
		</section>
	);
};

// The notes or the acts: a small heading, and their cards.
const PageGroup = ({
	title,
	addLabel,
	pages,
	isDM,
	isLoading,
	empty,
	onAdd,
	onReorder,
	onOpen,
}: {
	title: string;
	addLabel: string;
	pages: CampaignAct[];
	isDM: boolean;
	isLoading: boolean;
	empty: React.ReactNode;
	onAdd: () => void;
	onReorder: (ordered: CampaignAct[]) => void;
	onOpen: (id: string) => void;
}) => {
	// Live order while the GM drags; null = the saved order.
	const [dragOrder, setDragOrder] = useState<CampaignAct[] | null>(null);
	const shown = dragOrder ?? pages;
	return (
		<section className={styles.pageGroup}>
			<div className={styles.pageGroupHd}>
				<h3 className={`display ${styles.pageGroupTitle}`}>{title}</h3>
				{isDM && (
					<button type="button" className={`button button-primary ${campaignStyles.btnSm}`} onClick={onAdd}>
						<Icon name="plus" size={13} />
						{addLabel}
					</button>
				)}
			</div>
			{!pages.length ? (
				!isLoading && empty
			) : isDM ? (
				<SortableGrid
					items={shown}
					getId={(a) => a.id}
					onReorder={setDragOrder}
					onCommit={() => {
						if (dragOrder) onReorder(dragOrder);
						setDragOrder(null);
					}}
					className={`${campaignStyles.sortList} ${styles.acts}`}
					itemClassName={styles.actItem}
					renderItem={(a) => <ActCard act={a} index={shown.indexOf(a)} isDM onOpen={() => onOpen(a.id)} />}
				/>
			) : (
				<div className={styles.acts}>
					{pages.map((a, i) => (
						<div key={a.id} className={styles.actItem}>
							<ActCard act={a} index={i} isDM={false} onOpen={() => onOpen(a.id)} />
						</div>
					))}
				</div>
			)}
		</section>
	);
};

const ActCard = ({ act, index, isDM, onOpen }: { act: CampaignAct; index: number; isDM: boolean; onOpen: () => void }) => {
	const counts = MODULE_ORDER.map((t) => ({ t, n: act.modules.filter((m) => m.type === t).length })).filter((c) => c.n);
	return (
		<article className={`frame ${styles.actCard}`} data-sortable={isDM ? "" : undefined}>
			<button type="button" className={styles.actOpen} onClick={onOpen}>
				{!isNote(act) && <span className={`eyebrow ${styles.actNum}`}>{pageLabel(act, index)}</span>}
				<span className={`display ${styles.actTitle}`}>{act.title}</span>
				{act.summary && <span className={styles.actSummary}>{act.summary}</span>}
			</button>
			{isDM && (
				<div className={styles.actFoot}>
					<span className={styles.actCounts}>
						{counts.length
							? counts.map(({ t, n }) => (
									<span key={t} title={`${n} ${moduleMeta(t, act).label}${n === 1 ? "" : "s"}`}>
										<Icon name={moduleMeta(t, act).icon} size={12} />
										<span className="mono">{n}</span>
									</span>
								))
							: "Empty"}
					</span>
					<span className={`chip ${styles.revealChip}`} data-on={act.revealed ? "" : undefined}>
						<Icon name={act.revealed ? "eye" : "lock"} size={12} />
						{act.revealed ? "Revealed" : "Hidden"}
					</span>
				</div>
			)}
		</article>
	);
};
