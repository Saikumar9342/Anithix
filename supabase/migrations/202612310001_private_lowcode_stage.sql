-- QA project ONLY. No production schema or real data. All author text stays private.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists qa_lowcode_private;
revoke all on schema qa_lowcode_private from public, anon, authenticated;
create table qa_lowcode_private.bindings (
 tenant text primary key check (tenant ~ '^[a-z0-9-]{1,64}$'),
 owner_uid uuid not null unique,
 product_uid uuid not null unique check (owner_uid <> product_uid),
 capability_hash text not null check (capability_hash ~ '^[a-f0-9]{64}$'),
 writer_key bytea not null check (octet_length(writer_key)=32),
 active boolean not null default false
);
create table qa_lowcode_private.state (
 tenant text primary key references qa_lowcode_private.bindings(tenant),
 revision bigint not null default 0 check (revision between 0 and 9007199254740990),
 draft_version bigint not null default 0 check (draft_version between 0 and 9007199254740990)
);
create table qa_lowcode_private.drafts (
 tenant text primary key references qa_lowcode_private.bindings(tenant),
 base_revision bigint not null, draft_version bigint not null,
 definition text not null check (octet_length(definition)<=65536),
 definition_hash text not null, capability_hash text not null
);
create table qa_lowcode_private.versions (
 tenant text not null references qa_lowcode_private.bindings(tenant),
 revision bigint not null, definition text not null check (octet_length(definition)<=65536),
 definition_hash text not null, capability_hash text not null,
 operation text not null check(operation in ('publish','rollback')),
 restored_from bigint, actor uuid not null, published_at timestamptz not null default now(),
 primary key(tenant,revision)
);
create table qa_lowcode_private.used_proofs (
 tenant text not null references qa_lowcode_private.bindings(tenant),
 nonce uuid not null, expires_at bigint not null, primary key(tenant,nonce)
);
alter table qa_lowcode_private.bindings enable row level security;
alter table qa_lowcode_private.state enable row level security;
alter table qa_lowcode_private.drafts enable row level security;
alter table qa_lowcode_private.versions enable row level security;
alter table qa_lowcode_private.used_proofs enable row level security;
revoke all on all tables in schema qa_lowcode_private from public, anon, authenticated;

-- PostgREST supplies a cryptographically verified JWT, not application-supplied claims.
create function qa_lowcode_private.authorize(p_tenant text,p_role text) returns qa_lowcode_private.bindings
 language plpgsql security definer set search_path='' as $$
declare b qa_lowcode_private.bindings; c jsonb := auth.jwt(); sid uuid; nowsec bigint:=floor(extract(epoch from clock_timestamp()))::bigint;
begin
 if p_role not in ('owner','product') or auth.uid() is null or c->>'aal' is distinct from 'aal2'
    or coalesce(c->>'session_id','') !~ '^[0-9a-fA-F-]{36}$' then raise exception 'staging authorization denied' using errcode='42501'; end if;
 sid:=(c->>'session_id')::uuid;
 -- Upstream Supabase Auth stores the CURRENT AAL and associated factor on auth.sessions.
 -- Lock the live auth rows for this short transaction so downgrade/revocation is ordered with access.
 perform 1 from auth.sessions s
 join auth.users u on u.id=s.user_id
 join auth.mfa_factors f on f.id=s.factor_id and f.user_id=s.user_id
 where s.id=sid and s.user_id=auth.uid() and s.aal='aal2'
   and (s.not_after is null or s.not_after>clock_timestamp())
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())
   and f.factor_type='totp' and f.status='verified' for share of s,u,f;
 if not found then raise exception 'staging authorization denied' using errcode='42501'; end if;
 if jsonb_typeof(c->'amr') is distinct from 'array' or not exists(
    select 1 from jsonb_array_elements(c->'amr') a where a->>'method'='totp'
    and case when jsonb_typeof(a->'timestamp')='number' then (a->>'timestamp')::numeric between nowsec-600 and nowsec else false end
 ) then raise exception 'fresh TOTP required' using errcode='42501'; end if;
 select * into b from qa_lowcode_private.bindings where tenant=p_tenant and active for share;
 if not found or (p_role='owner' and b.owner_uid<>auth.uid()) or (p_role='product' and b.product_uid<>auth.uid()) then
   raise exception 'stage role denied' using errcode='42501'; end if;
 return b;
end $$;
revoke all on function qa_lowcode_private.authorize(text,text) from public, anon, authenticated;

create function public.qa_lowcode_state(p_tenant text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare b qa_lowcode_private.bindings; s qa_lowcode_private.state;
begin
 b:=qa_lowcode_private.authorize(p_tenant,'owner');
 select * into s from qa_lowcode_private.state where tenant=b.tenant;
 return jsonb_build_object('revision',coalesce(s.revision,0),'draftVersion',coalesce(s.draft_version,0));
end $$;
create function public.qa_lowcode_product_access(p_tenant text) returns boolean
 language plpgsql security definer set search_path='' as $$
begin perform qa_lowcode_private.authorize(p_tenant,'product');return true;end $$;

-- No direct author writes even to the RPC: server validates full semantic contract then signs the exact canonical request.
create function public.qa_lowcode_review(
 p_tenant text,p_op text,p_revision bigint,p_draft_version bigint,p_definition text,p_hash text,
 p_capability text,p_target bigint,p_nonce uuid,p_expires bigint,p_proof text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare b qa_lowcode_private.bindings;s qa_lowcode_private.state;d qa_lowcode_private.drafts;v qa_lowcode_private.versions;
 defn text; h text; cap text; msg text; defobj jsonb; nowsec bigint:=floor(extract(epoch from clock_timestamp()))::bigint;
begin
 b:=qa_lowcode_private.authorize(p_tenant,'owner');
 if p_op not in ('save','publish','rollback') or p_revision is null or p_draft_version is null or p_target is null or p_nonce is null or p_expires is null
   or p_revision<0 or p_draft_version<0 or p_revision>=9007199254740990 or p_draft_version>=9007199254740990
   or p_capability is distinct from b.capability_hash or p_expires not between nowsec and nowsec+35
   or p_hash is null or p_proof is null or p_proof !~ '^[a-f0-9]{64}$' then raise exception 'invalid review request'; end if;
 if (p_op='save' and (p_definition is null or octet_length(p_definition)>65536 or p_target<>0 or p_hash!~'^[a-f0-9]{64}$'))
  or (p_op='publish' and (p_definition is not null or p_target<>0 or p_hash!~'^[a-f0-9]{64}$'))
  or (p_op='rollback' and (p_definition is not null or p_target<1 or p_hash<>'')) then raise exception 'invalid review operation'; end if;
 msg:=concat_ws('|',auth.uid()::text,b.tenant,p_op,p_revision::text,p_draft_version::text,p_hash,p_capability,p_target::text,p_nonce::text,p_expires::text,auth.jwt()->>'session_id');
 if extensions.hmac(convert_to(msg,'UTF8'),b.writer_key,'sha256')<>decode(p_proof,'hex') then raise exception 'review proof denied' using errcode='42501';end if;
 insert into qa_lowcode_private.used_proofs values(b.tenant,p_nonce,p_expires);
 delete from qa_lowcode_private.used_proofs where tenant=b.tenant and expires_at<nowsec-60;
 insert into qa_lowcode_private.state(tenant) values(b.tenant) on conflict do nothing;
 select * into s from qa_lowcode_private.state where tenant=b.tenant for update;
 if s.revision<>p_revision or s.draft_version<>p_draft_version then raise exception 'stale review state';end if;
 if p_op='save' then
   if encode(extensions.digest(convert_to(p_definition,'UTF8'),'sha256'),'hex')<>p_hash then raise exception 'definition hash mismatch';end if;
   defobj:=p_definition::jsonb;
   if jsonb_typeof(defobj) is distinct from 'object' or defobj->>'kind' is distinct from 'anithix-runtime-composition'
    or defobj->>'schemaVersion' is distinct from '1' or defobj->>'product' is distinct from 'orbis' or defobj->>'capabilityVersion' is distinct from '1'
    or jsonb_typeof(defobj->'pages') is distinct from 'array' then raise exception 'invalid definition';end if;
   insert into qa_lowcode_private.drafts values(b.tenant,s.revision,s.draft_version+1,p_definition,p_hash,p_capability)
   on conflict(tenant) do update set base_revision=excluded.base_revision,draft_version=excluded.draft_version,definition=excluded.definition,definition_hash=excluded.definition_hash,capability_hash=excluded.capability_hash;
   update qa_lowcode_private.state set draft_version=draft_version+1 where tenant=b.tenant;
   return jsonb_build_object('revision',s.revision,'draftVersion',s.draft_version+1,'hash',p_hash,'capabilityHash',p_capability);
 end if;
 if p_op='publish' then
  select * into d from qa_lowcode_private.drafts where tenant=b.tenant;
  if not found or d.base_revision<>s.revision or d.draft_version<>s.draft_version or d.definition_hash<>p_hash or d.capability_hash<>p_capability then raise exception 'reviewed hash mismatch';end if;
  defn:=d.definition;h:=d.definition_hash;cap:=d.capability_hash;
 else
  select * into v from qa_lowcode_private.versions where tenant=b.tenant and revision=p_target;
  if not found or v.capability_hash<>p_capability or p_target>s.revision then raise exception 'rollback unavailable';end if;
  defn:=v.definition;h:=v.definition_hash;cap:=v.capability_hash;
 end if;
 if encode(extensions.digest(convert_to(defn,'UTF8'),'sha256'),'hex')<>h then raise exception 'integrity mismatch';end if;
 insert into qa_lowcode_private.versions(tenant,revision,definition,definition_hash,capability_hash,operation,restored_from,actor)
 values(b.tenant,s.revision+1,defn,h,cap,p_op,case when p_op='rollback' then p_target else null end,auth.uid());
 update qa_lowcode_private.state set revision=revision+1,draft_version=draft_version+1 where tenant=b.tenant;
 delete from qa_lowcode_private.drafts where tenant=b.tenant;
 return jsonb_build_object('revision',s.revision+1,'draftVersion',s.draft_version+1);
end $$;

create function public.qa_lowcode_read(p_tenant text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare b qa_lowcode_private.bindings;v qa_lowcode_private.versions;
begin
 b:=qa_lowcode_private.authorize(p_tenant,'product');
 select r.* into v from qa_lowcode_private.state s join qa_lowcode_private.versions r on r.tenant=s.tenant and r.revision=s.revision where s.tenant=b.tenant and r.capability_hash=b.capability_hash;
 if not found then return null;end if;
 if encode(extensions.digest(convert_to(v.definition,'UTF8'),'sha256'),'hex')<>v.definition_hash then raise exception 'integrity mismatch';end if;
 return jsonb_build_object('revision',v.revision,'definition',v.definition,'hash',v.definition_hash,'capabilityHash',v.capability_hash,'capabilityVersion',1,'product','orbis');
end $$;

revoke all on function public.qa_lowcode_state(text) from public,anon,authenticated;
revoke all on function public.qa_lowcode_product_access(text) from public,anon,authenticated;
revoke all on function public.qa_lowcode_review(text,text,bigint,bigint,text,text,text,bigint,uuid,bigint,text) from public,anon,authenticated;
revoke all on function public.qa_lowcode_read(text) from public,anon,authenticated;
grant execute on function public.qa_lowcode_state(text),public.qa_lowcode_product_access(text),public.qa_lowcode_review(text,text,bigint,bigint,text,text,text,bigint,uuid,bigint,text),public.qa_lowcode_read(text) to authenticated;
commit;
