create table public.workspaces(id uuid primary key default gen_random_uuid(),name text not null,owner_id uuid not null references auth.users,grid_width int not null default 22,grid_height int not null default 15,invite_code uuid unique not null default gen_random_uuid(),require_approval boolean not null default true,created_at timestamptz default now());
create table public.workspace_members(workspace_id uuid references public.workspaces on delete cascade,user_id uuid references auth.users,role text not null check(role in ('owner','admin','exec','manager','lead','member','intern')),status text not null check(status in ('pending','active')),avatar_config jsonb default '[]',ui_theme_id text default 'dialogue_box_9slice',card_skin_id text default 'trainer_card_frame',focus_streak int default 0,primary key(workspace_id,user_id));
create table public.office_zones(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,name text not null,type text check(type in ('private_office','conference_room','desk_plot','common_area')),bounds jsonb not null,assigned_user_id uuid references auth.users,is_locked boolean not null default false,door_tile jsonb,unique(workspace_id,id));
create table public.office_tiles(workspace_id uuid references public.workspaces,layer text check(layer in ('floor','wall','door','window')),x int,y int,asset_id text not null,state text,zone_id uuid,foreign key(workspace_id,zone_id) references public.office_zones(workspace_id,id),primary key(workspace_id,layer,x,y));
create table public.placed_items(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,zone_id uuid,owner_id uuid references auth.users,asset_id text not null,x int not null,y int not null,layer text not null,metadata jsonb default '{}',foreign key(workspace_id,zone_id) references public.office_zones(workspace_id,id));
create table public.user_entitlements(user_id uuid references auth.users,asset_id text,source text check(source in ('purchase','milestone','admin_grant')),unlocked_at timestamptz default now(),primary key(user_id,asset_id));
create table public.kudos_drops(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,from_user_id uuid references auth.users,to_user_id uuid references auth.users,kudos_asset_id text not null,message text,x int,y int,created_at timestamptz default now());
create table public.messages(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,channel_type text not null check(channel_type in ('global','room','dm')),target_id uuid,sender_id uuid not null references auth.users,body text not null check(length(body) between 1 and 4000),created_at timestamptz default now());
create table public.zone_admissions(workspace_id uuid,zone_id uuid,user_id uuid references auth.users,expires_at timestamptz not null,foreign key(workspace_id,zone_id) references public.office_zones(workspace_id,id),primary key(zone_id,user_id));
create table public.huddle_members(workspace_id uuid references public.workspaces,huddle_id uuid,user_id uuid references auth.users,primary key(workspace_id,huddle_id,user_id));
create function public.member_of(w uuid,admins boolean default false) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.workspace_members where workspace_id=w and user_id=auth.uid() and status='active' and (not admins or role in ('owner','admin'))) $$;
do $$ declare t text;begin foreach t in array array['workspaces','workspace_members','office_zones','office_tiles','placed_items','user_entitlements','kudos_drops','messages','zone_admissions','huddle_members'] loop execute format('alter table public.%I enable row level security',t);end loop;end $$;
create policy workspace_read on public.workspaces for select to authenticated using(public.member_of(id));
create policy members_read on public.workspace_members for select to authenticated using(user_id=auth.uid() or public.member_of(workspace_id));
do $$ declare t text;begin foreach t in array array['office_zones','office_tiles','placed_items','kudos_drops'] loop execute format('create policy read_members on public.%I for select to authenticated using(public.member_of(workspace_id))',t);end loop;end $$;
create policy entitlement_read on public.user_entitlements for select using(user_id=auth.uid());
create policy admissions_read on public.zone_admissions for select using(user_id=auth.uid() and public.member_of(workspace_id));
create policy huddle_read on public.huddle_members for select using(user_id=auth.uid() and public.member_of(workspace_id));
create function public.zone_access(w uuid,z uuid) returns boolean language sql stable security invoker set search_path='' as $$
select exists(select from public.office_zones where workspace_id=w and id=z and (not is_locked or assigned_user_id=auth.uid() or exists(select from public.zone_admissions where workspace_id=w and zone_id=z and user_id=auth.uid() and expires_at>now()))) $$;
create policy chat_read on public.messages for select using(public.member_of(workspace_id) and (channel_type='global' or (channel_type='room' and public.zone_access(workspace_id,target_id)) or (channel_type='dm' and auth.uid() in (sender_id,target_id))));
create policy chat_send on public.messages for insert with check(public.member_of(workspace_id) and sender_id=auth.uid() and (channel_type='global' or (channel_type='room' and public.zone_access(workspace_id,target_id)) or (channel_type='dm' and exists(select from public.workspace_members m where m.workspace_id=messages.workspace_id and m.user_id=target_id and m.status='active'))));
create policy kudos_send on public.kudos_drops for insert with check(public.member_of(workspace_id) and from_user_id=auth.uid() and exists(select from public.workspace_members m where m.workspace_id=kudos_drops.workspace_id and m.user_id=to_user_id and m.status='active'));
create or replace function public.join_office(code uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare w public.workspaces;begin if auth.uid() is null then raise exception 'Sign in first';end if;select * into strict w from public.workspaces where invite_code=code;
insert into public.workspace_members(workspace_id,user_id,role,status) values(w.id,auth.uid(),'intern','pending') on conflict do nothing;return w.id;end $$;
create or replace function public.decline_request(w uuid,u uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w,true) then raise exception 'Admin required';end if;
delete from public.workspace_members where workspace_id=w and user_id=u and status='pending';end $$;
create or replace function public.team_names(w uuid) returns table(user_id uuid,display_name text) language sql stable security definer set search_path='' as $$
select m.user_id,left(a.raw_user_meta_data->'office_profile'->>'name',32) from public.workspace_members m join auth.users a on a.id=m.user_id where m.workspace_id=w and public.member_of(w) and (m.status='active' or public.member_of(w,true)) $$;
create function public.create_office(title text) returns uuid language plpgsql security definer set search_path='' as $$
declare w uuid;begin if auth.uid() is null then raise exception 'Sign in first';end if;
insert into public.workspaces(name,owner_id) values(title,auth.uid()) returning id into w;insert into public.workspace_members(workspace_id,user_id,role,status) values(w,auth.uid(),'owner','active');return w;end $$;
create function public.set_member(w uuid,u uuid,r text) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w,true) or r not in ('admin','exec','manager','lead','member','intern') then raise exception 'Forbidden';end if;update public.workspace_members set status='active',role=r where workspace_id=w and user_id=u and role<>'owner';end $$;
create policy office_broadcast_read on realtime.messages for select to authenticated using(extension='broadcast' and exists(select from public.workspace_members m where m.status='active' and m.user_id=auth.uid() and realtime.topic() in ('office:'||m.workspace_id::text,'social:'||m.workspace_id::text)));
create policy office_broadcast_write on realtime.messages for insert to authenticated with check(extension='broadcast' and exists(select from public.workspace_members m where m.status='active' and m.user_id=auth.uid() and realtime.topic() in ('office:'||m.workspace_id::text,'social:'||m.workspace_id::text)));
create function public.reassign_zone(w uuid,u uuid,z uuid) returns void language plpgsql security definer set search_path='' as $$
declare dest public.office_zones; packed jsonb;begin
if not public.member_of(w,true) then raise exception 'Forbidden';end if;
perform 1 from public.workspace_members where workspace_id=w and user_id=u and status='active' for update;if not found then raise exception 'Unknown member';end if;
select * into strict dest from public.office_zones where id=z and workspace_id=w and (assigned_user_id is null or assigned_user_id=u) for update;
with moved as (delete from public.placed_items p using public.office_zones old where old.workspace_id=w and old.id<>z and old.assigned_user_id=u and p.zone_id=old.id and p.owner_id=u returning p.*) select jsonb_agg(to_jsonb(moved)) into packed from moved;
if packed is not null then insert into public.placed_items(workspace_id,zone_id,owner_id,asset_id,x,y,layer,metadata) values(w,z,u,'prop_moving_box',(dest.bounds->>'x')::int,(dest.bounds->>'y')::int,'furniture',jsonb_build_object('packed',packed));end if;
update public.office_zones set assigned_user_id=null where workspace_id=w and assigned_user_id=u;update public.office_zones set assigned_user_id=u where id=z;end $$;
create table public.personal_inventory(id uuid primary key default gen_random_uuid(),workspace_id uuid references public.workspaces,user_id uuid references auth.users,asset_id text not null,metadata jsonb);
alter table public.personal_inventory enable row level security;
create policy inventory_read on public.personal_inventory for select using(user_id=auth.uid() and public.member_of(workspace_id));
create function public.unpack_box(box uuid) returns void language plpgsql security definer set search_path='' as $$
declare b public.placed_items;begin delete from public.placed_items where id=box and asset_id='prop_moving_box' and owner_id=auth.uid() and public.member_of(workspace_id) returning * into strict b;
insert into public.personal_inventory(workspace_id,user_id,asset_id,metadata) select b.workspace_id,b.owner_id,v->>'asset_id',v->'metadata' from jsonb_array_elements(b.metadata->'packed') v;end $$;
alter table public.workspaces add column layout_revision bigint not null default 0;
create function public.save_blueprint(w uuid,revision bigint,blueprint jsonb) returns bigint language plpgsql security definer set search_path='' as $$
declare j jsonb; next_revision bigint;begin
if not public.member_of(w,true) then raise exception 'Admin required';end if;
update public.workspaces set layout_revision=layout_revision+1,grid_width=(blueprint->>'grid_width')::int,grid_height=(blueprint->>'grid_height')::int where id=w and layout_revision=revision returning layout_revision into next_revision;
if not found then raise exception 'Blueprint changed. Reload before saving.';end if;
for j in select value from jsonb_array_elements(blueprint->'zones') loop
insert into public.office_zones(id,workspace_id,name,type,bounds,assigned_user_id,is_locked,door_tile) values((j->>'id')::uuid,w,j->>'name',j->>'type',j->'bounds',(j->>'assigned_user_id')::uuid,coalesce((j->>'is_locked')::boolean,false),j->'door_tile')
on conflict(id) do update set name=excluded.name,bounds=excluded.bounds,door_tile=excluded.door_tile where public.office_zones.workspace_id=w;
end loop;
delete from public.office_tiles where workspace_id=w;
for j in select value from jsonb_array_elements(blueprint->'tiles') loop
insert into public.office_tiles(workspace_id,layer,x,y,asset_id,state,zone_id) values(w,j->>'layer',(j->>'x')::int,(j->>'y')::int,j->>'asset_id',j->>'state',(j->>'zone_id')::uuid);end loop;
delete from public.placed_items where workspace_id=w and owner_id is null;
for j in select value from jsonb_array_elements(blueprint->'items') loop
insert into public.placed_items(workspace_id,zone_id,asset_id,x,y,layer,metadata) values(w,(j->>'zone_id')::uuid,j->>'asset_id',(j->>'x')::int,(j->>'y')::int,j->>'layer',coalesce(j->'metadata','{}'::jsonb));end loop;
return next_revision;end $$;
create function public.admit_player(w uuid,z uuid,u uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w) or not exists(select from public.office_zones where workspace_id=w and id=z and (assigned_user_id=auth.uid() or public.member_of(w,true))) then raise exception 'Forbidden';end if;
insert into public.zone_admissions values(w,z,u,now()+interval '10 minutes') on conflict(zone_id,user_id) do update set expires_at=excluded.expires_at;end $$;
create table public.huddle_invites(id uuid primary key default gen_random_uuid(),workspace_id uuid references public.workspaces,host uuid references auth.users,guest uuid references auth.users,expires_at timestamptz default now()+interval '1 minute');
alter table public.huddle_invites enable row level security;
create policy huddle_invite_read on public.huddle_invites for select using(public.member_of(workspace_id) and auth.uid() in (host,guest));
create policy huddle_invite_send on public.huddle_invites for insert with check(public.member_of(workspace_id) and host=auth.uid() and guest<>host and exists(select from public.workspace_members m where m.workspace_id=huddle_invites.workspace_id and m.user_id=guest and m.status='active'));
create function public.accept_huddle(i uuid) returns void language plpgsql security definer set search_path='' as $$
declare inv public.huddle_invites;begin delete from public.huddle_invites where id=i and guest=auth.uid() and expires_at>now() and public.member_of(workspace_id) returning * into strict inv;
insert into public.huddle_members values(inv.workspace_id,i,inv.host),(inv.workspace_id,i,inv.guest);end $$;
create policy board_read on realtime.messages for select to authenticated using(extension='broadcast' and exists(select from public.office_zones z where realtime.topic()='board:'||z.id::text and public.zone_access(z.workspace_id,z.id)));
create policy board_write on realtime.messages for insert to authenticated with check(extension='broadcast' and exists(select from public.office_zones z where realtime.topic()='board:'||z.id::text and public.zone_access(z.workspace_id,z.id)));
create function public.set_office_lock(w uuid,z uuid,locked boolean) returns void language plpgsql security definer set search_path='' as $$
declare door jsonb;begin if not public.member_of(w) then raise exception 'Forbidden';end if;update public.office_zones set is_locked=locked where workspace_id=w and id=z and (assigned_user_id=auth.uid() or public.member_of(w,true)) returning door_tile into strict door;
update public.office_tiles set state=case when locked then 'locked' else 'closed' end where workspace_id=w and layer='door' and x=(door->>'x')::int and y=(door->>'y')::int;
delete from public.zone_admissions where zone_id=z;end $$;

create table public.asset_rules(id text primary key,tier text,layer text,w int,h int,surface_item boolean,supports_surface boolean,wall_mounted boolean,solid boolean);
alter table public.asset_rules enable row level security;
create policy asset_lookup on public.asset_rules for select to authenticated using(true);
insert into public.asset_rules values
('floor_oak_wood','free','floor',1,1,false,false,false,false),
('floor_walnut_wood','free','floor',1,1,false,false,false,false),
('floor_concrete','free','floor',1,1,false,false,false,false),
('floor_carpet_blue','free','floor',1,1,false,false,false,false),
('floor_carpet_grey','free','floor',1,1,false,false,false,false),
('floor_carpet_green','free','floor',1,1,false,false,false,false),
('floor_breakroom_checker','free','floor',1,1,false,false,false,false),
('floor_rooftop_deck','free','floor',1,1,false,false,false,false),
('floor_tatami','paid','floor',1,1,false,false,false,false),
('floor_neon_grid','paid','floor',1,1,false,false,false,false),
('floor_marble','paid','floor',1,1,false,false,false,false),
('wall_drywall_white','free','wall',1,1,false,false,false,true),
('wall_drywall_beige','free','wall',1,1,false,false,false,true),
('wall_drywall_slate','free','wall',1,1,false,false,false,true),
('wall_exposed_brick','free','wall',1,1,false,false,false,true),
('wall_wood_panel','free','wall',1,1,false,false,false,true),
('wall_glass_clear','free','wall',1,1,false,false,false,true),
('wall_glass_frosted','free','wall',1,1,false,false,false,true),
('wall_dark_matte','paid','wall',1,1,false,false,false,true),
('wall_cyberpunk_metal','paid','wall',1,1,false,false,false,true),
('wall_cabin_log','paid','wall',1,1,false,false,false,true),
('door_wood','free','wall',1,1,false,false,false,true),
('door_glass_sliding','free','wall',1,1,false,false,false,true),
('door_conference_double','free','wall',2,1,false,false,false,true),
('door_keycard','free','wall',1,1,false,false,false,true),
('window_sunny','free','wall',2,1,false,false,true,false),
('window_skyline','free','wall',2,1,false,false,true,false),
('window_rainy','paid','wall',2,1,false,false,true,false),
('floor_herringbone_wood','free','floor',1,1,false,false,false,false),
('floor_terracotta_tile','free','floor',1,1,false,false,false,false),
('floor_metal_grate','free','floor',1,1,false,false,false,false),
('floor_astroturf','paid','floor',1,1,false,false,false,false),
('floor_heated_stone','paid','floor',1,1,false,false,false,false),
('wall_pegboard','free','wall',1,1,false,false,false,true),
('wall_whiteboard_full','free','wall',1,1,false,false,false,true),
('wall_living_moss','paid','wall',1,1,false,false,false,true),
('wall_soundproof_foam','paid','wall',1,1,false,false,false,true),
('light_floor_lamp','free','furniture',1,1,false,false,false,true),
('light_wall_sconce','free','wall',1,1,false,false,true,false),
('light_string_lights','paid','wall',2,1,false,false,true,false),
('light_ring_tripod','paid','furniture',1,1,false,false,false,true),
('desk_wood_standard','free','furniture',2,1,false,true,false,true),
('desk_intern_compact','free','furniture',1,1,false,true,false,true),
('desk_corner_l','free','furniture',2,2,false,true,false,true),
('desk_standing','free','furniture',2,1,false,true,false,true),
('desk_executive_mahogany','free','furniture',3,1,false,true,false,true),
('desk_glass_tech','paid','furniture',2,1,false,true,false,true),
('desk_drafting','paid','furniture',2,1,false,true,false,true),
('desk_led_gaming','paid','furniture',2,1,false,true,false,true),
('table_huddle_small','free','furniture',2,2,false,true,false,true),
('table_boardroom_medium','free','furniture',4,2,false,true,false,true),
('table_conference_large','free','furniture',6,2,false,true,false,true),
('table_breakroom_round','free','furniture',2,2,false,true,false,true),
('chair_swivel_basic','free','furniture',1,1,false,false,false,false),
('chair_ergonomic_mesh','free','furniture',1,1,false,false,false,false),
('chair_guest_wood','free','furniture',1,1,false,false,false,false),
('chair_beanbag','free','furniture',1,1,false,false,false,false),
('stool_breakroom','free','furniture',1,1,false,false,false,false),
('sofa_fabric_2seat','free','furniture',2,1,false,false,false,true),
('couch_leather_3seat','free','furniture',3,1,false,false,false,true),
('sectional_lounge','free','furniture',3,2,false,false,false,true),
('chair_gaming','paid','furniture',1,1,false,false,false,false),
('chair_executive_leather','paid','furniture',1,1,false,false,false,false),
('chair_hammock','paid','furniture',1,1,false,false,false,false),
('filing_cabinet','free','furniture',1,1,false,false,false,true),
('bookshelf_short','free','furniture',1,1,false,false,false,true),
('bookshelf_tall','free','furniture',2,1,false,false,false,true),
('coat_rack','free','furniture',1,1,false,false,false,true),
('divider_cubicle','free','furniture',1,1,false,false,false,true),
('panel_acoustic','free','furniture',1,1,false,false,false,true),
('rug_rect_grey','free','rug',2,2,false,false,false,false),
('rug_rect_navy','free','rug',2,2,false,false,false,false),
('rug_rect_cream','free','rug',3,2,false,false,false,false),
('rug_round_woven','free','rug',2,2,false,false,false,false),
('rug_pokeball_geo','paid','rug',2,2,false,false,false,false),
('rug_persian_exec','paid','rug',3,2,false,false,false,false),
('rug_cozy_shag','paid','rug',2,2,false,false,false,false),
('prop_office_safe','paid','furniture',1,1,false,false,false,true),
('prop_display_pedestal','paid','furniture',1,1,false,true,false,true),
('prop_whiteboard','free','furniture',2,1,false,false,true,false),
('prop_projector_screen','free','furniture',3,1,false,false,true,false),
('prop_status_sign','free','surface',1,1,true,false,false,false),
('prop_coffee_machine','free','furniture',1,1,false,false,false,true),
('prop_water_cooler','free','furniture',1,1,false,false,false,true),
('prop_vending_machine','free','furniture',1,2,false,false,false,true),
('prop_mini_fridge','free','furniture',1,1,false,true,false,true),
('prop_microwave','free','surface',1,1,true,false,false,false),
('prop_lofi_radio','free','surface',1,1,true,false,false,false),
('prop_arcade_cabinet','paid','furniture',1,1,false,false,false,true),
('prop_ping_pong','paid','furniture',3,2,false,false,false,true),
('prop_espresso_bar','paid','furniture',2,1,false,false,false,true),
('prop_reception_desk','free','furniture',3,1,false,true,false,true),
('prop_trophy_case','free','furniture',2,1,false,false,false,true),
('prop_moving_box','free','furniture',1,1,false,false,false,true),
('prop_printer_copier','free','furniture',2,1,false,false,false,true),
('prop_paper_shredder','free','furniture',1,1,false,false,false,true),
('prop_trash_recycle_bins','free','furniture',1,1,false,false,false,true),
('prop_cable_box','free','furniture',1,1,false,false,false,false),
('prop_speaker_podium','free','furniture',1,1,false,false,false,true),
('prop_server_rack','paid','furniture',1,2,false,false,false,true),
('prop_3d_printer','paid','surface',1,1,true,false,false,false),
('prop_kitchen_sink_counter','free','furniture',2,1,false,false,false,true),
('prop_bar_counter','free','furniture',2,1,false,true,false,true),
('prop_snack_shelf','free','furniture',1,1,false,false,false,true),
('prop_toaster_oven','free','surface',1,1,true,false,false,false),
('prop_yoga_mat','free','rug',1,2,false,false,false,false),
('prop_umbrella_stand','free','furniture',1,1,false,false,false,true),
('prop_magazine_rack','free','furniture',1,1,false,false,false,true),
('prop_chess_table','free','furniture',2,2,false,false,false,true),
('prop_boba_dispenser','paid','surface',1,1,true,false,false,false),
('prop_walking_pad','paid','rug',1,2,false,false,false,false),
('prop_foosball_table','paid','furniture',2,2,false,false,false,true),
('prop_dartboard','paid','wall',1,1,false,false,true,false),
('prop_acoustic_guitar','paid','furniture',1,1,false,false,false,true),
('plant_succulent','free','surface',1,1,true,false,false,false),
('plant_fern','free','furniture',1,1,false,false,false,true),
('plant_fiddle_leaf','free','furniture',1,1,false,false,false,true),
('plant_cactus','free','surface',1,1,true,false,false,false),
('plant_bonsai','paid','surface',1,1,true,false,false,false),
('plant_hanging_ivy','paid','wall',1,1,false,false,true,false),
('plant_growing','paid','surface',1,1,true,false,false,false),
('art_motivational_poster','free','wall',1,1,false,false,true,false),
('art_corkboard','free','wall',2,1,false,false,true,false),
('art_wall_clock','free','wall',1,1,false,false,true,false),
('art_company_plaque','free','wall',2,1,false,false,true,false),
('art_neon_code','paid','wall',2,1,false,false,true,false),
('art_neon_afk','paid','wall',1,1,false,false,true,false),
('art_pixel_landscape','paid','wall',2,1,false,false,true,false),
('art_vinyl_wall','paid','wall',2,1,false,false,true,false),
('art_led_ticker','paid','wall',2,1,false,false,true,false),
('pet_sleeping_cat','paid','furniture',1,1,false,false,false,false),
('pet_desk_aquarium','paid','surface',1,1,true,false,false,false),
('pet_frog_terrarium','paid','surface',1,1,true,false,false,false),
('pet_roomba','paid','furniture',1,1,false,false,false,false),
('art_kanban_board','free','wall',2,1,false,false,true,false),
('art_office_directory','free','wall',2,1,false,false,true,false),
('art_diploma_frame','free','wall',1,1,false,false,true,false),
('art_wall_calendar','free','wall',1,1,false,false,true,false),
('art_fire_extinguisher','free','wall',1,1,false,false,true,false),
('art_exit_sign','free','wall',1,1,false,false,true,false),
('art_neon_coffee','paid','wall',1,1,false,false,true,false),
('art_neon_lightning','paid','wall',1,1,false,false,true,false),
('art_world_map_pins','paid','wall',2,1,false,false,true,false),
('art_digital_clock_led','paid','wall',1,1,false,false,true,false),
('art_retro_game_poster','paid','wall',1,1,false,false,true,false),
('pet_sleeping_shiba','paid','furniture',1,1,false,false,false,false),
('pet_hamster_wheel','paid','surface',1,1,true,false,false,false),
('pet_office_parrot','paid','furniture',1,1,false,false,false,true),
('pet_gecko_terrarium','paid','surface',1,1,true,false,false,false),
('pet_holo_drone','paid','furniture',1,1,false,false,false,false),
('prop_party_balloons','free','furniture',1,1,false,false,false,false),
('prop_birthday_cake','free','surface',1,1,true,false,false,false),
('prop_mini_holiday_tree','paid','surface',1,1,true,false,false,false),
('prop_glowing_lantern','paid','surface',1,1,true,false,false,false),
('gear_laptop_open','free','surface',1,1,true,false,false,false),
('gear_laptop_closed','free','surface',1,1,true,false,false,false),
('gear_monitor_single','free','surface',1,1,true,false,false,false),
('gear_monitor_dual','free','surface',1,1,true,false,false,false),
('gear_monitor_ultrawide','paid','surface',1,1,true,false,false,false),
('gear_monitor_triple','paid','surface',1,1,true,false,false,false),
('gear_monitor_vertical_dev','paid','surface',1,1,true,false,false,false),
('gear_monitor_crt','paid','surface',1,1,true,false,false,false),
('gear_keyboard_mouse','free','surface',1,1,true,false,false,false),
('gear_desk_mat','free','surface',1,1,true,false,false,false),
('gear_pc_tower_basic','free','surface',1,1,true,false,false,false),
('gear_desk_mic','free','surface',1,1,true,false,false,false),
('gear_webcam','free','surface',1,1,true,false,false,false),
('gear_mech_keyboard_rgb','paid','surface',1,1,true,false,false,false),
('gear_pc_tower_rgb','paid','surface',1,1,true,false,false,false),
('gear_boom_mic','paid','surface',1,1,true,false,false,false),
('gear_drawing_tablet','paid','surface',1,1,true,false,false,false),
('gear_stream_deck','paid','surface',1,1,true,false,false,false),
('acc_coffee_mug','free','surface',1,1,true,false,false,false),
('acc_water_bottle','free','surface',1,1,true,false,false,false),
('acc_book_stack','free','surface',1,1,true,false,false,false),
('acc_notebook_pen','free','surface',1,1,true,false,false,false),
('acc_sticky_notes','free','surface',1,1,true,false,false,false),
('acc_desk_lamp','free','surface',1,1,true,false,false,false),
('acc_headphones_stand','free','surface',1,1,true,false,false,false),
('acc_desk_calendar','free','surface',1,1,true,false,false,false),
('acc_espresso_cup','paid','surface',1,1,true,false,false,false),
('acc_figurines','paid','surface',1,1,true,false,false,false),
('acc_newtons_cradle','paid','surface',1,1,true,false,false,false),
('acc_lava_lamp','paid','surface',1,1,true,false,false,false),
('acc_retro_handheld','paid','surface',1,1,true,false,false,false),
('acc_flip_clock','paid','surface',1,1,true,false,false,false),
('gear_tablet_stand','free','surface',1,1,true,false,false,false),
('gear_phone_dock','free','surface',1,1,true,false,false,false),
('gear_external_hdd','free','surface',1,1,true,false,false,false),
('gear_mini_fan','free','surface',1,1,true,false,false,false),
('gear_smart_speaker','paid','surface',1,1,true,false,false,false),
('gear_oscilloscope_kit','paid','surface',1,1,true,false,false,false),
('gear_dual_screen_laptop','paid','surface',1,1,true,false,false,false),
('gear_eink_tablet','paid','surface',1,1,true,false,false,false),
('acc_rubber_duck','free','surface',1,1,true,false,false,false),
('acc_ramen_bowl','free','surface',1,1,true,false,false,false),
('acc_energy_drink','free','surface',1,1,true,false,false,false),
('acc_stress_ball','free','surface',1,1,true,false,false,false),
('acc_polaroid_frame','free','surface',1,1,true,false,false,false),
('acc_rubiks_cube','free','surface',1,1,true,false,false,false),
('acc_scented_candle','paid','surface',1,1,true,false,false,false),
('acc_snow_globe','paid','surface',1,1,true,false,false,false),
('acc_mug_warmer','paid','surface',1,1,true,false,false,false),
('acc_bamboo_jar','paid','surface',1,1,true,false,false,false),
('acc_gold_nameplate','paid','surface',1,1,true,false,false,false),
('body_tone_1','free','character',1,1,false,false,false,false),
('body_tone_2','free','character',1,1,false,false,false,false),
('body_tone_3','free','character',1,1,false,false,false,false),
('body_tone_4','free','character',1,1,false,false,false,false),
('body_tone_5','free','character',1,1,false,false,false,false),
('hair_short_dark','free','character',1,1,false,false,false,false),
('hair_short_light','free','character',1,1,false,false,false,false),
('hair_long_dark','free','character',1,1,false,false,false,false),
('hair_long_light','free','character',1,1,false,false,false,false),
('hair_curly','free','character',1,1,false,false,false,false),
('hair_ponytail','free','character',1,1,false,false,false,false),
('hair_messy','free','character',1,1,false,false,false,false),
('hair_buzz','free','character',1,1,false,false,false,false),
('outfit_tshirt','free','character',1,1,false,false,false,false),
('outfit_hoodie','free','character',1,1,false,false,false,false),
('outfit_button_down','free','character',1,1,false,false,false,false),
('outfit_polo','free','character',1,1,false,false,false,false),
('outfit_blazer','free','character',1,1,false,false,false,false),
('outfit_exec_suit','paid','character',1,1,false,false,false,false),
('outfit_techwear','paid','character',1,1,false,false,false,false),
('outfit_cardigan','paid','character',1,1,false,false,false,false),
('outfit_tracksuit','paid','character',1,1,false,false,false,false),
('outfit_onesie','paid','character',1,1,false,false,false,false),
('acc_glasses','free','character',1,1,false,false,false,false),
('acc_headphones','free','character',1,1,false,false,false,false),
('acc_beanie','free','character',1,1,false,false,false,false),
('acc_cap','free','character',1,1,false,false,false,false),
('acc_coffee_hand','paid','character',1,1,false,false,false,false),
('hair_bob','free','character',1,1,false,false,false,false),
('hair_afro','free','character',1,1,false,false,false,false),
('hair_undercut','free','character',1,1,false,false,false,false),
('hair_braids','free','character',1,1,false,false,false,false),
('hair_top_knot','free','character',1,1,false,false,false,false),
('hair_spiky','free','character',1,1,false,false,false,false),
('hair_shaved','free','character',1,1,false,false,false,false),
('hair_pastel_pink','paid','character',1,1,false,false,false,false),
('hair_electric_cyan','paid','character',1,1,false,false,false,false),
('hair_silver_white','paid','character',1,1,false,false,false,false),
('hair_crimson_red','paid','character',1,1,false,false,false,false),
('facial_stubble','free','character',1,1,false,false,false,false),
('facial_full_beard','free','character',1,1,false,false,false,false),
('facial_mustache','free','character',1,1,false,false,false,false),
('facial_goatee','free','character',1,1,false,false,false,false),
('outfit_sweater_vest','free','character',1,1,false,false,false,false),
('outfit_flannel','free','character',1,1,false,false,false,false),
('outfit_turtleneck','free','character',1,1,false,false,false,false),
('outfit_denim_jacket','free','character',1,1,false,false,false,false),
('outfit_lab_coat','free','character',1,1,false,false,false,false),
('outfit_bomber_jacket','paid','character',1,1,false,false,false,false),
('outfit_haori_kimono','paid','character',1,1,false,false,false,false),
('outfit_varsity_jacket','paid','character',1,1,false,false,false,false),
('outfit_trench_coat','paid','character',1,1,false,false,false,false),
('outfit_cozy_pajamas','paid','character',1,1,false,false,false,false),
('acc_lanyard_badge','free','character',1,1,false,false,false,false),
('acc_round_glasses','free','character',1,1,false,false,false,false),
('acc_cozy_scarf','free','character',1,1,false,false,false,false),
('acc_wristwatch','free','character',1,1,false,false,false,false),
('acc_sunglasses','paid','character',1,1,false,false,false,false),
('acc_cat_ear_headphones','paid','character',1,1,false,false,false,false),
('acc_gold_crown','paid','character',1,1,false,false,false,false),
('acc_backpack','paid','character',1,1,false,false,false,false),
('acc_vr_headset','paid','character',1,1,false,false,false,false),
('acc_bandana','paid','character',1,1,false,false,false,false),
('dialogue_box_9slice','free','ui',1,1,false,false,false,false),
('trainer_card_frame','free','ui',1,1,false,false,false,false),
('grid_valid','free','ui',1,1,false,false,false,false),
('grid_invalid','free','ui',1,1,false,false,false,false),
('emote_speech','free','overhead',1,1,false,false,false,false),
('emote_headphones','free','overhead',1,1,false,false,false,false),
('emote_padlock','free','overhead',1,1,false,false,false,false),
('emote_exclaim','free','overhead',1,1,false,false,false,false),
('emote_question','free','overhead',1,1,false,false,false,false),
('emote_afk','free','overhead',1,1,false,false,false,false),
('emote_wave','free','overhead',1,1,false,false,false,false),
('emote_fire','free','overhead',1,1,false,false,false,false),
('kudos_coffee','free','overhead',1,1,false,false,false,false),
('kudos_star','free','overhead',1,1,false,false,false,false),
('kudos_trophy','free','overhead',1,1,false,false,false,false),
('kudos_sticky_note','free','overhead',1,1,false,false,false,false),
('kudos_pizza','free','overhead',1,1,false,false,false,false),
('emote_lightbulb','free','overhead',1,1,false,false,false,false),
('emote_checkmark','free','overhead',1,1,false,false,false,false),
('emote_thumbs_up','free','overhead',1,1,false,false,false,false),
('emote_heart','free','overhead',1,1,false,false,false,false),
('emote_sweat_drop','free','overhead',1,1,false,false,false,false),
('emote_music_note','free','overhead',1,1,false,false,false,false),
('emote_coding','free','overhead',1,1,false,false,false,false),
('emote_phone_call','free','overhead',1,1,false,false,false,false),
('kudos_donut','free','overhead',1,1,false,false,false,false),
('kudos_rocket','free','overhead',1,1,false,false,false,false),
('kudos_high_five','free','overhead',1,1,false,false,false,false),
('kudos_heart','free','overhead',1,1,false,false,false,false),
('kudos_mini_crown','free','overhead',1,1,false,false,false,false),
('dialogue_box_dark_minimal','free','ui',1,1,false,false,false,false),
('dialogue_box_cozy_wood','free','ui',1,1,false,false,false,false),
('dialogue_box_blueprint','free','ui',1,1,false,false,false,false),
('trainer_card_dark_mode','free','ui',1,1,false,false,false,false),
('dialogue_box_cyberpunk_neon','paid','ui',1,1,false,false,false,false),
('dialogue_box_exec_gold','paid','ui',1,1,false,false,false,false),
('dialogue_box_botanical','paid','ui',1,1,false,false,false,false),
('dialogue_box_retro_dmg','paid','ui',1,1,false,false,false,false),
('trainer_card_exec_gold','paid','ui',1,1,false,false,false,false),
('trainer_card_cyberpunk','paid','ui',1,1,false,false,false,false),
('trainer_card_holo_prism','paid','ui',1,1,false,false,false,false),
('hud_toast_9slice','free','ui',1,1,false,false,false,false),
('hud_call_dock_9slice','free','ui',1,1,false,false,false,false),
('hud_dialogue_arrow','free','ui',1,1,false,false,false,false),
('hud_menu_cursor','free','ui',1,1,false,false,false,false),
('hud_keycap_e','free','ui',1,1,false,false,false,false),
('hud_keycap_z','free','ui',1,1,false,false,false,false),
('hud_status_online','free','ui',1,1,false,false,false,false),
('hud_status_busy','free','ui',1,1,false,false,false,false),
('hud_status_away','free','ui',1,1,false,false,false,false),
('hud_status_incall','free','ui',1,1,false,false,false,false),
('badge_admin_shield','free','ui',1,1,false,false,false,false),
('badge_exec_crown','free','ui',1,1,false,false,false,false),
('badge_lead_star','free','ui',1,1,false,false,false,false),
('badge_focus_flame','free','ui',1,1,false,false,false,false);
create function public.place_personal(w uuid,a text,xx int,yy int) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.asset_rules;z public.office_zones;px int;py int;res uuid;begin
if not public.member_of(w) then raise exception 'Membership required';end if;
select * into strict r from public.asset_rules where id=a and layer in ('rug','furniture','surface','wall');
if r.tier='paid' and not exists(select from public.user_entitlements where user_id=auth.uid() and asset_id=a) then raise exception 'Cosmetic locked';end if;
select * into strict z from public.office_zones where workspace_id=w and assigned_user_id=auth.uid() and type in ('desk_plot','private_office') and xx>=(bounds->>'x')::int and yy>=(bounds->>'y')::int and xx+r.w<=(bounds->>'x')::int+(bounds->>'w')::int and yy+r.h<=(bounds->>'y')::int+(bounds->>'h')::int for update;
for px in xx..xx+r.w-1 loop for py in yy..yy+r.h-1 loop
if not exists(select from public.office_tiles where workspace_id=w and layer='floor' and x=px and y=py) then raise exception 'Floor required';end if;
if r.wall_mounted <> exists(select from public.office_tiles where workspace_id=w and layer='wall' and x=px and y=py) then raise exception 'Invalid wall placement';end if;
if exists(select from public.placed_items p join public.asset_rules ar on ar.id=p.asset_id where p.workspace_id=place_personal.w and px>=p.x and px<p.x+ar.w and py>=p.y and py<p.y+ar.h and (ar.layer=r.layer or (ar.solid and not r.surface_item))) then raise exception 'Occupied';end if;
if r.surface_item and not exists(select from public.placed_items p join public.asset_rules ar on ar.id=p.asset_id where p.workspace_id=place_personal.w and ar.supports_surface and px>=p.x and px<p.x+ar.w and py>=p.y and py<p.y+ar.h) then raise exception 'Work surface required';end if;
end loop;end loop;
insert into public.placed_items(workspace_id,zone_id,owner_id,asset_id,x,y,layer) values(w,z.id,auth.uid(),a,xx,yy,r.layer) returning id into res;return res;end $$;
create function public.remove_personal(w uuid,item uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w) then raise exception 'Forbidden';end if;delete from public.placed_items where workspace_id=w and id=item and owner_id=auth.uid();if not found then raise exception 'Item not owned';end if;end $$;
create function public.leave_huddle(w uuid,h uuid) returns void language sql security definer set search_path='' as $$
delete from public.huddle_members where workspace_id=w and huddle_id=h and user_id=auth.uid() $$;
create function public.set_style(w uuid,avatar jsonb,theme text,skin text) returns void language plpgsql security definer set search_path='' as $$
declare a text;begin
if not public.member_of(w) or jsonb_array_length(avatar)<>5 then raise exception 'Invalid avatar';end if;
for a in select jsonb_array_elements_text(avatar) union all select theme union all select skin loop
if a<>'' and not exists(select from public.asset_rules r where r.id=a and (r.tier='free' or exists(select from public.user_entitlements where user_id=auth.uid() and asset_id=a))) then raise exception 'Cosmetic unavailable';end if;end loop;
update public.workspace_members set avatar_config=avatar,ui_theme_id=theme,card_skin_id=skin where workspace_id=w and user_id=auth.uid();end $$;
alter table public.workspace_members add column focus_started_at timestamptz;
create function public.focus_session(w uuid,action text) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w) then raise exception 'Forbidden';end if;
if action='start' then update public.workspace_members set focus_started_at=now() where workspace_id=w and user_id=auth.uid();
elsif action='cancel' then update public.workspace_members set focus_started_at=null where workspace_id=w and user_id=auth.uid();
elsif action='finish' then update public.workspace_members set focus_streak=focus_streak+1,focus_started_at=null where workspace_id=w and user_id=auth.uid() and focus_started_at<=now()-interval '25 minutes';end if;end $$;

create function public.update_office_settings(w uuid,title text,approval boolean) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w,true) then raise exception 'Admin required';end if;
if length(trim(title)) not between 1 and 80 then raise exception 'Enter a workspace name (1–80 characters)';end if;
update public.workspaces set name=trim(title),require_approval=approval where id=w;end $$;

-- Seed the selected plan and its owner membership in the same transaction.
create or replace function public.host_office(title text,plan jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare w uuid;
begin
  if length(trim(title)) not between 1 and 80 then raise exception 'Enter an office name'; end if;
  w := public.create_office(trim(title));
  perform public.save_blueprint(w,0,plan);
  return w;
end $$;
