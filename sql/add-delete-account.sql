-- Account deletion: lets a signed-in player delete their own account and
-- everything in it. Run by hand in the Supabase SQL editor AFTER
-- sql/add-campaign-acts.sql. Safe to re-run.
--
-- The app calls it with supabase.rpc("delete_my_account") once the player has
-- typed their username to confirm. It runs as one transaction: if any step
-- fails (for example a table this script doesn't know about still points at
-- the user), nothing is deleted and the app shows an error instead.
--
-- What goes:
--   * campaigns the player runs as GM, with their acts and every join request
--     (players in those campaigns keep their characters)
--   * the player's characters, and their places in other GMs' campaigns
--   * party chat memberships, messages and parties they created (legacy chat)
--   * support tickets they sent
--   * the sign-in account itself (auth.users)

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	uid text := auth.uid()::text;
begin
	if uid is null then
		raise exception 'Not signed in';
	end if;

	-- Campaigns cascade to "campaignActs" and "campaignCharacters".
	delete from public.campaigns where "dmID"::text = uid;
	delete from public."campaignCharacters" where "profileID"::text = uid;
	-- Characters cascade to any remaining "campaignCharacters" rows.
	delete from public.characters where "profileID"::text = uid;

	-- Legacy party chat and support tickets: only touched if the tables exist.
	if to_regclass('public."partyProfiles"') is not null then
		execute 'delete from public."partyProfiles" where "memberID"::text = $1' using uid;
	end if;
	if to_regclass('public.messages') is not null then
		execute 'delete from public.messages where user_id::text = $1' using uid;
	end if;
	if to_regclass('public.parties') is not null then
		if to_regclass('public."partyProfiles"') is not null then
			execute 'delete from public."partyProfiles" where "partyID"::text in (select id::text from public.parties where creator::text = $1)' using uid;
		end if;
		if to_regclass('public.messages') is not null then
			execute 'delete from public.messages where "chatRoom"::text in (select id::text from public.parties where creator::text = $1)' using uid;
		end if;
		execute 'delete from public.parties where creator::text = $1' using uid;
	end if;
	if to_regclass('public.tickets') is not null then
		execute 'delete from public.tickets where user_id::text = $1' using uid;
	end if;

	-- Last: the sign-in account. Signs the player out everywhere.
	delete from auth.users where id = auth.uid();
end;
$$;

-- Only signed-in players may call it, and only ever for themselves (auth.uid()).
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
