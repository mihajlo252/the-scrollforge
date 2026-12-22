import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "../../supabase/supabase";
import { useUserStore } from "../../zustand/stores";
import { Frame } from "../Frame/Frame";
import { Popup } from "../Popup/Popup";
import { Load } from "../Load";
import styles from "./DeleteAccount.module.css";

/** "Delete account" link plus its confirmation popup. Deleting only unlocks once
 *  the player types their username exactly (case and spaces included), so an
 *  account can't be deleted by a stray click. The work happens server-side in
 *  the delete_my_account() function (sql/add-delete-account.sql). */
export const DeleteAccount = () => {
	const { user, removeUser } = useUserStore();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [typed, setTyped] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");

	// Older accounts may have no username; their email address is the name to type.
	const accountName: string = user?.user_metadata?.username || user?.email || "";
	const matches = accountName !== "" && typed === accountName;

	const openPopup = () => {
		setTyped("");
		setError("");
		setOpen(true);
	};

	const handleDelete = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!matches || pending) return;
		setPending(true);
		setError("");
		const { error: rpcError } = await supabase.rpc("delete_my_account");
		if (rpcError) {
			setPending(false);
			setError("Your account couldn't be deleted. Nothing was removed. Please try again, or contact us through Help & Support.");
			return;
		}
		// The account no longer exists on the server: just forget it on this device.
		await supabase.auth.signOut({ scope: "local" }).catch(() => {});
		localStorage.clear();
		removeUser();
		setOpen(false);
		navigate({ to: "/" });
		toast.success("Your account and everything in it have been deleted.");
	};

	return (
		<>
			<div className={styles.footer}>
				<button type="button" className={styles.trigger} onClick={openPopup}>
					Delete account
				</button>
			</div>

			<Popup toggle={open} closerFunc={(v) => !pending && setOpen(v)}>
				<Frame classes={`column-direction ${styles.frame}`}>
					<form className="column-direction" onSubmit={handleDelete}>
						<div className="card-title">Delete your account</div>
						<p className={styles.warning}>
							This permanently deletes your account and everything in it. <strong>It can't be undone.</strong>
						</p>
						<ul className={styles.list}>
							<li>All your characters</li>
							<li>Campaigns you run as Game Master, with their story. Players in them keep their characters.</li>
							<li>Your characters' places in other people's campaigns</li>
							<li>Your support tickets and party chat messages</li>
						</ul>
						<p className={styles.hint}>Want to keep a character? Export its sheet as a PDF first.</p>
						<div className="inputWrapper">
							<label htmlFor="delete-confirm">
								To confirm, type your username <strong className={styles.name}>{accountName}</strong>
							</label>
							<input
								id="delete-confirm"
								type="text"
								className={`input text-content ${styles.confirmInput}`}
								value={typed}
								onChange={(e) => setTyped(e.target.value)}
								autoComplete="off"
								autoCorrect="off"
								autoCapitalize="off"
								spellCheck={false}
								disabled={pending}
							/>
						</div>
						{error && (
							<p className={styles.error} role="alert">
								{error}
							</p>
						)}
						<div className="side-by-side">
							<button type="submit" className="button button-secondary" disabled={!matches || pending}>
								{pending ? <Load /> : "Delete my account"}
							</button>
							<button type="button" className="button button-ghost" onClick={() => setOpen(false)} disabled={pending}>
								Cancel
							</button>
						</div>
					</form>
				</Frame>
			</Popup>
		</>
	);
};
