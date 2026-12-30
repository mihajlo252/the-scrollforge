-- GM notes: pages about the world that aren't part of the story's order, kept
-- beside the acts, plus Table and Secret modules. Run by hand in the Supabase
-- SQL editor AFTER sql/add-campaign-acts.sql. Safe to re-run. If you ever run
-- add-campaign-acts.sql again, run this one after it.
--
-- A note is a row of "campaignActs" with kind = 'note', so it has the same
-- modules and the same rules (only the GM can read the table). Every act you
-- already have stays an act.

begin;

alter table public."campaignActs"
	add column if not exists kind text not null default 'act';

alter table public."campaignActs" drop constraint if exists campaign_acts_kind;
alter table public."campaignActs"
	add constraint campaign_acts_kind check (kind in ('act', 'note'));

-- What players see: revealed pages, with `modules` reduced to the story and
-- table modules that are revealed too. Everything else, secrets above all,
-- never leaves the database for players.
create or replace function public.get_revealed_campaign_acts(cid uuid)
returns setof public."campaignActs"
language sql stable security definer set search_path = public as $$
	select
		a.id,
		a."campaignID",
		a.title,
		a.summary,
		a."sortOrder",
		a.revealed,
		coalesce(
			(
				select jsonb_agg(e.m order by e.ord)
				from jsonb_array_elements(a.modules) with ordinality as e(m, ord)
				where e.m->>'type' in ('story', 'table')
				  and coalesce((e.m->>'revealed')::boolean, false)
			),
			'[]'::jsonb
		) as modules,
		a.created_at,
		a.updated_at,
		a.kind
	from public."campaignActs" a
	where a."campaignID" = cid
	  and a.revealed
	  and (public.is_campaign_member(cid) or public.is_campaign_dm(cid));
$$;

grant execute on function public.get_revealed_campaign_acts(uuid) to authenticated;

commit;

-- Lets the app see the new column straight away.
notify pgrst, 'reload schema';
