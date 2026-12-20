-- MCP full toolset for the "main" project. Replaces mcp_workspace_tool (same grant checks, same audit log, same Data API lockout).
-- New: update_calendar, delete_calendar, create_events (bulk, up to 200 per call), update_task, get_settings, update_settings,
-- calendar_id filter on list_events, calendar/color/reminder on events, calendar/note on tasks, exact hex colors, date-only all-day events,
-- timezone-aware times. Safe to run more than once.

create or replace function public.mcp_iso(p timestamptz) returns text
language sql immutable set search_path = ''
as $$ select to_char(p at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

create or replace function public.mcp_valid_tz(p text) returns boolean
language sql stable set search_path = ''
as $$ select exists(select 1 from pg_catalog.pg_timezone_names where name = p) $$;

create or replace function public.mcp_clean_color(c text) returns text
language plpgsql immutable set search_path = ''
as $$
begin
  c := btrim(coalesce(c,''));
  if c = '' then return null; end if;
  if c ~ '^#[[:xdigit:]]{6}$' then return lower(c); end if;
  if c ~ '^[a-z]{3,20}$' then return c; end if;
  raise exception 'color must be a hex value like #f83a22' using errcode='22023';
end $$;

-- Parses a date, a local date-time (read in tz) or a date-time with an offset.
create or replace function public.mcp_parse_ts(s text, tz text) returns timestamptz
language plpgsql stable set search_path = ''
as $$
begin
  s := btrim(coalesce(s,''));
  if s = '' then return null; end if;
  if s ~ '^\d{4}-\d{2}-\d{2}$' then return (s::date::timestamp) at time zone tz; end if;
  if s ~ '[T ]' and s ~ '(Z|[+-]\d{2}(:?\d{2})?)$' then return s::timestamptz; end if;
  return (s::timestamp) at time zone tz;
end $$;

-- Builds one workspace event. All-day: starts_at/ends_at are dates, ends_at is the LAST day (inclusive); a midnight-to-midnight pair
-- (Google style, end exclusive) is understood too. Stored the way the app stores all-day events (UTC midnight, end exclusive).
create or replace function public.mcp_build_event(a jsonb, ev_id bigint, cal text, tz text) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  title_text text := btrim(coalesce(a->>'title',''));
  all_day boolean := coalesce((a->>'all_day')::boolean,false);
  s timestamptz; e timestamptz; sd date; ed date; raw_e text; acc text; rem jsonb; out jsonb;
begin
  if length(title_text) not between 1 and 300 then raise exception 'Invalid event title' using errcode='22023'; end if;
  if coalesce(btrim(a->>'starts_at'),'') = '' then raise exception 'starts_at is required' using errcode='22023'; end if;
  if all_day then
    sd := left(btrim(a->>'starts_at'),10)::date;
    raw_e := btrim(coalesce(a->>'ends_at',''));
    if raw_e = '' then ed := sd;
    else
      ed := left(raw_e,10)::date;
      if raw_e ~ '^\d{4}-\d{2}-\d{2}[T ]00:00(:00(\.0+)?)?(Z|[+-]00:?00)?$' and ed > sd then ed := ed - 1; end if;
    end if;
    if ed < sd then raise exception 'End must not be before start' using errcode='22023'; end if;
    s := sd::timestamp at time zone 'UTC';
    e := (ed + 1)::timestamp at time zone 'UTC';
  else
    s := public.mcp_parse_ts(a->>'starts_at', tz);
    if coalesce(btrim(a->>'ends_at'),'') = '' then e := s + interval '60 minutes';
    else e := public.mcp_parse_ts(a->>'ends_at', tz); end if;
    if e <= s then raise exception 'End must follow start' using errcode='22023'; end if;
  end if;
  acc := public.mcp_clean_color(a->>'color');
  rem := case when a ? 'reminder' and jsonb_typeof(a->'reminder') = 'number' then a->'reminder' else 'null'::jsonb end;
  out := jsonb_build_object('id',ev_id,'uid',pg_catalog.gen_random_uuid()::text||'@daylight','cal',cal,'title',title_text,
    'start',public.mcp_iso(s),'end',public.mcp_iso(e),'loc',left(coalesce(a->>'location',''),1500),
    'desc',left(coalesce(a->>'description',''),10000),'allDay',all_day,'repeat',null,'declined',false,'sequence',0,
    'dtstamp',public.mcp_iso(now()),'reminder',rem);
  if acc is not null then out := out || jsonb_build_object('accent',acc); end if;
  return out;
end $$;

revoke all on function public.mcp_iso(timestamptz), public.mcp_valid_tz(text), public.mcp_clean_color(text),
  public.mcp_parse_ts(text,text), public.mcp_build_event(jsonb,bigint,text,text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_workspace_tool(p_tool text, p_args jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := (select auth.uid());
  client text := (select auth.jwt() ->> 'client_id');
  grant_row public.mcp_grants%rowtype;
  workspace_payload jsonb;
  calendar_items jsonb;
  event_items jsonb;
  task_items jsonb;
  settings_obj jsonb;
  record_item jsonb;
  updated_item jsonb;
  chosen_calendar jsonb;
  built jsonb;
  elem jsonb;
  new_ids jsonb;
  rec record;
  id_text text;
  title_text text;
  tz text;
  s_txt text; e_txt text; due_txt text;
  cur_all boolean; new_all boolean;
  cur_s timestamptz; cur_e timestamptz;
  start_at timestamptz;
  end_at timestamptz;
  next_id bigint;
  output jsonb;
  revision_number bigint;
  audit_target text;
  audit_result text;
  share_rid uuid;
  share_perm text;
  share_result jsonb;
  is_write boolean := p_tool in ('create_calendar','update_calendar','create_event','create_events','update_event','create_task','update_task','complete_task','update_settings','share_calendar','share_event');
  is_delete boolean := p_tool in ('delete_event','delete_task','delete_calendar');
begin
  if actor is null or client is null or client = '' then
    raise exception 'OAuth client authorization required' using errcode='42501';
  end if;
  select * into grant_row from public.mcp_grants
    where user_id=actor and client_id=client and revoked_at is null;
  if not found then raise exception 'Client not authorized' using errcode='42501'; end if;
  if not grant_row.can_read or (is_write and not grant_row.can_write) or (is_delete and not grant_row.can_delete) then
    raise exception 'Insufficient daylight permissions' using errcode='42501';
  end if;
  if p_tool not in ('list_calendars','list_events','get_event','search_events','list_tasks','get_settings',
     'create_calendar','update_calendar','delete_calendar','create_event','create_events','update_event','delete_event',
     'create_task','update_task','complete_task','delete_task','update_settings','share_calendar','share_event') then
    raise exception 'Unknown tool' using errcode='22023';
  end if;
  if p_args is null or jsonb_typeof(p_args) <> 'object' then p_args := '{}'::jsonb; end if;
  -- Sharing (same rules, limits and notifications as sharing in the app: the app's own functions do the work).
  if p_tool in ('share_calendar','share_event') then
    share_perm := lower(btrim(coalesce(p_args->>'permission','')));
    if share_perm not in ('view','edit') then
      raise exception 'permission must be view or edit' using errcode='22023';
    end if;
    select u.id into share_rid from auth.users u where lower(u.email) = lower(btrim(coalesce(p_args->>'email','')));
    if share_rid is null then
      raise exception 'No Daylight account has that email address' using errcode='22023';
    end if;
    if p_tool = 'share_calendar' then
      share_result := public.daylight_send_calendar_share(coalesce(p_args->>'calendar_id',''), share_rid, share_perm);
      id_text := p_args->>'calendar_id';
    else
      if coalesce(p_args->>'event_id','') !~ '^[0-9]{1,14}$' then
        raise exception 'event_id must be an event ID' using errcode='22023';
      end if;
      share_result := public.daylight_send_event_share((p_args->>'event_id')::bigint, share_rid, share_perm);
      id_text := p_args->>'event_id';
    end if;
    insert into public.mcp_workspace_audit(user_id,client_id,tool,target_id,result)
      values(actor,client,p_tool,id_text,'Shared with '||left(btrim(p_args->>'email'),120)||' ('||share_perm||')');
    return share_result || jsonb_build_object('shared_with', lower(btrim(p_args->>'email')), 'note', 'They get the same invitation as an in-app share and can accept or decline it.');
  end if;
  select w.payload,w.revision into workspace_payload,revision_number
    from public.workspace_snapshots w where w.user_id=actor
    for update;
  if not found then
    raise exception 'Daylight workspace not found. Sign in to Daylight once first.' using errcode='22023';
  end if;
  calendar_items := coalesce(workspace_payload->'calendars','[]'::jsonb);
  event_items := coalesce(workspace_payload->'events','[]'::jsonb);
  task_items := coalesce(workspace_payload->'tasks','[]'::jsonb);
  settings_obj := coalesce(workspace_payload->'settings','{}'::jsonb);
  if jsonb_typeof(calendar_items) <> 'array' or jsonb_typeof(event_items) <> 'array' or jsonb_typeof(task_items) <> 'array'
     or jsonb_typeof(settings_obj) <> 'object' then
    raise exception 'Invalid workspace' using errcode='22023';
  end if;
  tz := coalesce(nullif(btrim(p_args->>'timezone'),''), nullif(settings_obj->>'mcpTimezone',''), 'America/New_York');
  if not public.mcp_valid_tz(tz) then raise exception 'Unknown timezone' using errcode='22023'; end if;
  case p_tool
  when 'list_calendars' then
    select coalesce(jsonb_agg(jsonb_build_object('id',c->>'id','name',c->>'name','color',c->>'color',
      'hidden',coalesce((c->>'hidden')::boolean,false),'builtin',coalesce((c->>'builtin')::boolean,false),
      'read_only',coalesce((c->>'subscribed')::boolean,false) or coalesce((c->>'builtin')::boolean,false))),'[]'::jsonb)
      into output from jsonb_array_elements(calendar_items) c;
    select output || coalesce(jsonb_agg(jsonb_build_object('id','subscription:'||s.id::text,
      'name',s.name,'color',s.color,'read_only',true)),'[]'::jsonb)
      into output from public.subscriptions s where s.user_id=actor;
    return output;
  when 'list_tasks' then return task_items;
  when 'get_settings' then
    select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into output from jsonb_each(settings_obj) as x(k,v)
      where k = any(array['themeMode','defaultView','weekStart','timeFormat','dateFormat','defaultCalendarId','defaultDuration',
        'defaultReminder','density','showWeekends','weekNumbers','showDeclined','notifSound','quietEnabled','quietStart','quietEnd',
        'summaryTime','remind15','dailySummary','mcpTimezone']);
    return jsonb_build_object('settings',output,'timezone',tz,
      'note','weekStart: 0=Sunday..6; times are minutes after midnight; defaultDuration is minutes; defaultReminder is minutes before (null = none).');
  when 'list_events' then
    if p_args->>'start' is null or p_args->>'end' is null then
      raise exception 'Start and end ISO timestamps required' using errcode='22023';
    end if;
    start_at := public.mcp_parse_ts(p_args->>'start',tz);end_at := public.mcp_parse_ts(p_args->>'end',tz);
    if end_at<=start_at or end_at-start_at>interval '5 years' then
      raise exception 'Date range must be within five years' using errcode='22023';
    end if;
    select coalesce(jsonb_agg(e),'[]'::jsonb) into output from jsonb_array_elements(event_items) e
      where (e->>'start')::timestamptz<end_at and (e->>'end')::timestamptz>start_at
        and (nullif(p_args->>'calendar_id','') is null or e->>'cal'=p_args->>'calendar_id');
    if nullif(p_args->>'calendar_id','') is null or (p_args->>'calendar_id') like 'subscription:%' then
      select output || coalesce(jsonb_agg(
          e || jsonb_build_object('cal','subscription:'||sub.id::text,'source',sub.name,
            'feedSubscriptionId',sub.id,'read_only',true)
        ),'[]'::jsonb) into output
        from public.subscriptions sub
        cross join lateral jsonb_array_elements(coalesce(sub.cached_events,'[]'::jsonb)) e
        where sub.user_id=actor
          and (nullif(p_args->>'calendar_id','') is null or 'subscription:'||sub.id::text=p_args->>'calendar_id')
          and (e->>'start')::timestamptz<end_at and (e->>'end')::timestamptz>start_at;
    end if;
    return output;
  when 'get_event' then
    id_text := nullif(p_args->>'id','');
    select e into output from jsonb_array_elements(event_items) e where e->>'id'=id_text limit 1;
    if output is null then raise exception 'Event not found' using errcode='22023'; end if;
    return output;
  when 'search_events' then
    title_text := trim(coalesce(p_args->>'query',''));
    if title_text = '' then raise exception 'Search query required' using errcode='22023'; end if;
    select coalesce(jsonb_agg(e),'[]'::jsonb) into output
    from jsonb_array_elements(event_items) e
    where (coalesce(e->>'title','') ilike '%'||title_text||'%'
       or coalesce(e->>'loc','') ilike '%'||title_text||'%'
       or coalesce(e->>'desc','') ilike '%'||title_text||'%')
      and (nullif(p_args->>'calendar_id','') is null or e->>'cal'=p_args->>'calendar_id');
    return output;
  when 'create_calendar' then
    title_text:=trim(coalesce(p_args->>'name',''));
    if length(title_text) not between 1 and 120 then raise exception 'Invalid calendar name' using errcode='22023'; end if;
    record_item:=jsonb_build_object('id','cal-'||pg_catalog.gen_random_uuid()::text,
      'name',title_text,'color',coalesce(public.mcp_clean_color(p_args->>'color'),'blue'),'hidden',false,'subscribed',false);
    calendar_items:=calendar_items||jsonb_build_array(record_item);
    workspace_payload:=jsonb_set(workspace_payload,'{calendars}',calendar_items);
    output:=record_item;
  when 'update_calendar' then
    id_text:=p_args->>'id';
    select c into record_item from jsonb_array_elements(calendar_items) c where c->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Calendar not found' using errcode='22023'; end if;
    if coalesce((record_item->>'subscribed')::boolean,false) or coalesce((record_item->>'builtin')::boolean,false) then
      raise exception 'Calendar is read-only' using errcode='42501';
    end if;
    updated_item:=record_item;
    if p_args ? 'name' then
      title_text:=trim(coalesce(p_args->>'name',''));
      if length(title_text) not between 1 and 120 then raise exception 'Invalid calendar name' using errcode='22023'; end if;
      updated_item:=updated_item||jsonb_build_object('name',title_text);
    end if;
    if p_args ? 'color' then
      if public.mcp_clean_color(p_args->>'color') is null then raise exception 'Invalid color' using errcode='22023'; end if;
      updated_item:=updated_item||jsonb_build_object('color',public.mcp_clean_color(p_args->>'color'));
    end if;
    if p_args ? 'hidden' then updated_item:=updated_item||jsonb_build_object('hidden',coalesce((p_args->>'hidden')::boolean,false)); end if;
    select coalesce(jsonb_agg(case when c->>'id'=id_text then updated_item else c end order by ord),'[]'::jsonb)
      into calendar_items from jsonb_array_elements(calendar_items) with ordinality as x(c,ord);
    workspace_payload:=jsonb_set(workspace_payload,'{calendars}',calendar_items);
    output:=updated_item;
  when 'delete_calendar' then
    id_text:=p_args->>'id';
    select c into record_item from jsonb_array_elements(calendar_items) c where c->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Calendar not found' using errcode='22023'; end if;
    if coalesce((record_item->>'subscribed')::boolean,false) or coalesce((record_item->>'builtin')::boolean,false) then
      raise exception 'Calendar is read-only' using errcode='42501';
    end if;
    select c->>'id' into title_text from jsonb_array_elements(calendar_items) c
      where c->>'id'<>id_text and not coalesce((c->>'subscribed')::boolean,false) and not coalesce((c->>'builtin')::boolean,false) limit 1;
    if title_text is null then raise exception 'You cannot delete your only calendar' using errcode='22023'; end if;
    select coalesce(jsonb_agg(c order by ord),'[]'::jsonb) into calendar_items
      from jsonb_array_elements(calendar_items) with ordinality as x(c,ord) where c->>'id'<>id_text;
    select count(*) into next_id from jsonb_array_elements(event_items) e where e->>'cal'=id_text;
    select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) into event_items
      from jsonb_array_elements(event_items) with ordinality as x(e,ord) where e->>'cal'<>id_text;
    -- tasks on the deleted calendar move to another one (nothing the person wrote as a to-do is lost)
    select coalesce(jsonb_agg(case when t->>'cal'=id_text then t||jsonb_build_object('cal',title_text) else t end order by ord),'[]'::jsonb)
      into task_items from jsonb_array_elements(task_items) with ordinality as x(t,ord);
    if settings_obj->>'defaultCalendarId'=id_text then settings_obj:=settings_obj||jsonb_build_object('defaultCalendarId',null); end if;
    workspace_payload:=jsonb_set(jsonb_set(jsonb_set(jsonb_set(workspace_payload,'{calendars}',calendar_items),'{events}',event_items),'{tasks}',task_items),'{settings}',settings_obj);
    output:=jsonb_build_object('deleted',true,'id',id_text,'events_removed',next_id);
  when 'create_event' then
    id_text:=p_args->>'calendar_id';
    select c into chosen_calendar from jsonb_array_elements(calendar_items) c
     where c->>'id'=id_text and coalesce((c->>'subscribed')::boolean,false)=false
       and coalesce((c->>'builtin')::boolean,false)=false limit 1;
    if chosen_calendar is null then raise exception 'Calendar is not writable' using errcode='42501'; end if;
    select greatest(100,coalesce(max((e->>'id')::bigint),0))+1 into next_id
    from jsonb_array_elements(event_items) e where (e->>'id') ~ '^[0-9]{1,14}$';
    record_item:=public.mcp_build_event(p_args,next_id,id_text,tz);
    workspace_payload:=jsonb_set(workspace_payload,'{events}',event_items||jsonb_build_array(record_item));
    output:=record_item;
  when 'create_events' then
    if jsonb_typeof(p_args->'events') <> 'array' then raise exception 'events must be an array' using errcode='22023'; end if;
    if jsonb_array_length(p_args->'events') not between 1 and 200 then raise exception 'Send between 1 and 200 events per call' using errcode='22023'; end if;
    select greatest(100,coalesce(max((e->>'id')::bigint),0)) into next_id
    from jsonb_array_elements(event_items) e where (e->>'id') ~ '^[0-9]{1,14}$';
    new_ids:='[]'::jsonb; built:='[]'::jsonb;
    for elem in select value from jsonb_array_elements(p_args->'events') loop
      id_text:=coalesce(nullif(elem->>'calendar_id',''),nullif(p_args->>'calendar_id',''));
      if not exists (select 1 from jsonb_array_elements(calendar_items) c
         where c->>'id'=id_text and coalesce((c->>'subscribed')::boolean,false)=false and coalesce((c->>'builtin')::boolean,false)=false) then
        raise exception 'Event % ("%"): calendar is not writable', jsonb_array_length(new_ids)+1, left(coalesce(elem->>'title',''),60) using errcode='42501';
      end if;
      next_id:=next_id+1;
      begin
        record_item:=public.mcp_build_event(elem,next_id,id_text,tz);
      exception when others then
        raise exception 'Event % ("%"): %', jsonb_array_length(new_ids)+1, left(coalesce(elem->>'title',''),60), sqlerrm using errcode='22023';
      end;
      built:=built||jsonb_build_array(record_item);
      new_ids:=new_ids||jsonb_build_array(next_id);
    end loop;
    workspace_payload:=jsonb_set(workspace_payload,'{events}',event_items||built);
    output:=jsonb_build_object('created',jsonb_array_length(new_ids),'ids',new_ids);
    audit_target:=(new_ids->>0); audit_result:='Events: created '||jsonb_array_length(new_ids);
  when 'update_event','delete_event' then
    id_text:=p_args->>'id';
    select e into record_item from jsonb_array_elements(event_items) e where e->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Event not found' using errcode='22023'; end if;
    select c into chosen_calendar from jsonb_array_elements(calendar_items) c
     where c->>'id'=record_item->>'cal' and coalesce((c->>'subscribed')::boolean,false)=false
       and coalesce((c->>'builtin')::boolean,false)=false limit 1;
    if chosen_calendar is null then raise exception 'Event is read-only' using errcode='42501'; end if;
    if p_tool='delete_event' then
      select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) into event_items
      from jsonb_array_elements(event_items) with ordinality as x(e,ord) where e->>'id'<>id_text;
      output:=jsonb_build_object('deleted',true,'id',id_text);
    else
      updated_item:=record_item;
      if p_args ? 'title' then
        title_text:=trim(coalesce(p_args->>'title',''));
        if length(title_text) not between 1 and 300 then raise exception 'Invalid title' using errcode='22023'; end if;
        updated_item:=updated_item||jsonb_build_object('title',title_text);
      end if;
      if p_args ? 'location' then updated_item:=updated_item||jsonb_build_object('loc',left(coalesce(p_args->>'location',''),1500)); end if;
      if p_args ? 'description' then updated_item:=updated_item||jsonb_build_object('desc',left(coalesce(p_args->>'description',''),10000)); end if;
      if p_args ? 'color' then updated_item:=updated_item||jsonb_build_object('accent',public.mcp_clean_color(p_args->>'color')); end if;
      if p_args ? 'reminder' then
        updated_item:=updated_item||jsonb_build_object('reminder',case when jsonb_typeof(p_args->'reminder')='number' then p_args->'reminder' else 'null'::jsonb end);
      end if;
      if nullif(p_args->>'calendar_id','') is not null then
        select c into chosen_calendar from jsonb_array_elements(calendar_items) c
         where c->>'id'=p_args->>'calendar_id' and coalesce((c->>'subscribed')::boolean,false)=false
           and coalesce((c->>'builtin')::boolean,false)=false limit 1;
        if chosen_calendar is null then raise exception 'Calendar is not writable' using errcode='42501'; end if;
        updated_item:=updated_item||jsonb_build_object('cal',p_args->>'calendar_id');
      end if;
      if (p_args ? 'starts_at') or (p_args ? 'ends_at') or (p_args ? 'all_day') then
        cur_all:=coalesce((record_item->>'allDay')::boolean,false);
        new_all:=case when p_args ? 'all_day' then coalesce((p_args->>'all_day')::boolean,false) else cur_all end;
        cur_s:=(record_item->>'start')::timestamptz; cur_e:=(record_item->>'end')::timestamptz;
        if new_all then
          s_txt:=coalesce(nullif(p_args->>'starts_at',''),
            case when cur_all then to_char(cur_s at time zone 'UTC','YYYY-MM-DD') else to_char(cur_s at time zone tz,'YYYY-MM-DD') end);
          e_txt:=coalesce(nullif(p_args->>'ends_at',''),
            case when cur_all then to_char(((cur_e at time zone 'UTC')::date)-1,'YYYY-MM-DD') else to_char(cur_e at time zone tz,'YYYY-MM-DD') end);
        else
          if cur_all and (nullif(p_args->>'starts_at','') is null or nullif(p_args->>'ends_at','') is null) then
            raise exception 'starts_at and ends_at are required when all_day is turned off' using errcode='22023';
          end if;
          s_txt:=coalesce(nullif(p_args->>'starts_at',''),public.mcp_iso(cur_s));
          e_txt:=coalesce(nullif(p_args->>'ends_at',''),public.mcp_iso(cur_e));
        end if;
        built:=public.mcp_build_event(jsonb_build_object('title','x','starts_at',s_txt,'ends_at',e_txt,'all_day',new_all),0,'x',tz);
        updated_item:=updated_item||jsonb_build_object('start',built->>'start','end',built->>'end','allDay',new_all);
      end if;
      if (updated_item->>'end')::timestamptz <= (updated_item->>'start')::timestamptz then
        raise exception 'Event end must follow start' using errcode='22023';
      end if;
      updated_item:=updated_item||jsonb_build_object('sequence',coalesce((record_item->>'sequence')::int,0)+1,'dtstamp',public.mcp_iso(now()));
      select coalesce(jsonb_agg(case when e->>'id'=id_text then updated_item else e end order by ord),'[]'::jsonb)
        into event_items from jsonb_array_elements(event_items) with ordinality as x(e,ord);
      output:=updated_item;
    end if;
    workspace_payload:=jsonb_set(workspace_payload,'{events}',event_items);
    audit_target:=id_text; audit_result:='Event: '||left(coalesce(output->>'title',record_item->>'title','Untitled'),300);
  when 'create_task' then
    title_text:=trim(coalesce(p_args->>'title',''));
    if length(title_text) not between 1 and 300 then raise exception 'Invalid task title' using errcode='22023'; end if;
    id_text:=nullif(p_args->>'calendar_id','');
    if id_text is null then
      select c->>'id' into id_text from jsonb_array_elements(calendar_items) c
        where coalesce((c->>'subscribed')::boolean,false)=false and coalesce((c->>'builtin')::boolean,false)=false limit 1;
      id_text:=coalesce(id_text,'personal');
    elsif not exists (select 1 from jsonb_array_elements(calendar_items) c where c->>'id'=id_text
        and coalesce((c->>'subscribed')::boolean,false)=false and coalesce((c->>'builtin')::boolean,false)=false) then
      raise exception 'Calendar is not writable' using errcode='42501';
    end if;
    select greatest(100,coalesce(max((t->>'id')::bigint),0))+1 into next_id
    from jsonb_array_elements(task_items) t where (t->>'id') ~ '^[0-9]{1,14}$';
    due_txt:=nullif(btrim(coalesce(p_args->>'due_date','')),'');
    record_item:=jsonb_build_object('id',next_id,'title',title_text,'cal',id_text,
      'due',case when due_txt is null then null else public.mcp_iso(public.mcp_parse_ts(due_txt,tz)) end,
      'done',false,'hasTime',due_txt is not null and due_txt ~ '[T ]\d{2}:\d{2}',
      'desc',left(coalesce(p_args->>'description',p_args->>'note',''),2000));
    workspace_payload:=jsonb_set(workspace_payload,'{tasks}',task_items||jsonb_build_array(record_item));
    output:=record_item;
  when 'update_task' then
    id_text:=p_args->>'id';
    select t into record_item from jsonb_array_elements(task_items) t where t->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Task not found' using errcode='22023'; end if;
    updated_item:=record_item;
    if p_args ? 'title' then
      title_text:=trim(coalesce(p_args->>'title',''));
      if length(title_text) not between 1 and 300 then raise exception 'Invalid task title' using errcode='22023'; end if;
      updated_item:=updated_item||jsonb_build_object('title',title_text);
    end if;
    if p_args ? 'description' or p_args ? 'note' then
      updated_item:=updated_item||jsonb_build_object('desc',left(coalesce(p_args->>'description',p_args->>'note',''),2000));
    end if;
    if p_args ? 'due_date' then
      due_txt:=nullif(btrim(coalesce(p_args->>'due_date','')),'');
      updated_item:=updated_item||jsonb_build_object('due',case when due_txt is null then null else public.mcp_iso(public.mcp_parse_ts(due_txt,tz)) end,
        'hasTime',due_txt is not null and due_txt ~ '[T ]\d{2}:\d{2}');
    end if;
    if nullif(p_args->>'calendar_id','') is not null then
      if not exists (select 1 from jsonb_array_elements(calendar_items) c where c->>'id'=p_args->>'calendar_id'
          and coalesce((c->>'subscribed')::boolean,false)=false and coalesce((c->>'builtin')::boolean,false)=false) then
        raise exception 'Calendar is not writable' using errcode='42501';
      end if;
      updated_item:=updated_item||jsonb_build_object('cal',p_args->>'calendar_id');
    end if;
    if p_args ? 'completed' then updated_item:=updated_item||jsonb_build_object('done',coalesce((p_args->>'completed')::boolean,false)); end if;
    select coalesce(jsonb_agg(case when t->>'id'=id_text then updated_item else t end order by ord),'[]'::jsonb)
      into task_items from jsonb_array_elements(task_items) with ordinality as x(t,ord);
    workspace_payload:=jsonb_set(workspace_payload,'{tasks}',task_items);
    output:=updated_item;
  when 'delete_task' then
    id_text:=p_args->>'id';
    select t into record_item from jsonb_array_elements(task_items) t where t->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Task not found' using errcode='22023'; end if;
    select coalesce(jsonb_agg(t order by ord),'[]'::jsonb) into task_items
      from jsonb_array_elements(task_items) with ordinality as x(t,ord) where t->>'id'<>id_text;
    workspace_payload:=jsonb_set(workspace_payload,'{tasks}',task_items);
    output:=jsonb_build_object('deleted',true,'id',id_text);
  when 'complete_task' then
    id_text:=p_args->>'id';
    select t into record_item from jsonb_array_elements(task_items) t where t->>'id'=id_text limit 1;
    if record_item is null then raise exception 'Task not found' using errcode='22023'; end if;
    updated_item:=record_item||jsonb_build_object('done',coalesce((p_args->>'completed')::boolean,false));
    select coalesce(jsonb_agg(case when t->>'id'=id_text then updated_item else t end order by ord),'[]'::jsonb)
      into task_items from jsonb_array_elements(task_items) with ordinality as x(t,ord);
    workspace_payload:=jsonb_set(workspace_payload,'{tasks}',task_items);
    output:=updated_item;
  when 'update_settings' then
    for rec in select key as k, value as v from jsonb_each(p_args) loop
      case rec.k
      when 'timezone' then
        if jsonb_typeof(rec.v)<>'string' or not public.mcp_valid_tz(rec.v #>> '{}') then raise exception 'Unknown timezone' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object('mcpTimezone',rec.v);
      when 'themeMode' then
        if (rec.v #>> '{}') is null or (rec.v #>> '{}') not in ('dark','light','system') then raise exception 'themeMode must be dark, light or system' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'defaultView' then
        if (rec.v #>> '{}') is null or (rec.v #>> '{}') not in ('month','week','day','agenda') then raise exception 'defaultView must be month, week, day or agenda' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'timeFormat' then
        if (rec.v #>> '{}') is null or (rec.v #>> '{}') not in ('12h','24h') then raise exception 'timeFormat must be 12h or 24h' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'dateFormat' then
        if (rec.v #>> '{}') is null or (rec.v #>> '{}') not in ('mdy','dmy') then raise exception 'dateFormat must be mdy or dmy' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'density' then
        if (rec.v #>> '{}') is null or (rec.v #>> '{}') not in ('comfortable','compact') then raise exception 'density must be comfortable or compact' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'weekStart' then
        if jsonb_typeof(rec.v)<>'number' or (rec.v #>> '{}') !~ '^[0-6]$' then raise exception 'weekStart must be 0 (Sunday) to 6' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'defaultDuration' then
        if jsonb_typeof(rec.v)<>'number' or (rec.v #>> '{}') !~ '^\d{1,4}$' or (rec.v #>> '{}')::int not between 5 and 1440 then raise exception 'defaultDuration must be 5 to 1440 minutes' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'defaultReminder' then
        if jsonb_typeof(rec.v)<>'null' and (jsonb_typeof(rec.v)<>'number' or (rec.v #>> '{}') !~ '^\d{1,5}$') then raise exception 'defaultReminder must be minutes before, or null for none' using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'quietStart','quietEnd','summaryTime' then
        if jsonb_typeof(rec.v)<>'number' or (rec.v #>> '{}') !~ '^\d{1,4}$' or (rec.v #>> '{}')::int > 1439 then raise exception '% must be minutes after midnight (0-1439)', rec.k using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'showWeekends','weekNumbers','showDeclined','notifSound','quietEnabled','remind15','dailySummary' then
        if jsonb_typeof(rec.v)<>'boolean' then raise exception '% must be true or false', rec.k using errcode='22023'; end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      when 'defaultCalendarId' then
        if jsonb_typeof(rec.v)<>'null' and not exists (select 1 from jsonb_array_elements(calendar_items) c where c->>'id'=(rec.v #>> '{}')
            and coalesce((c->>'subscribed')::boolean,false)=false and coalesce((c->>'builtin')::boolean,false)=false) then
          raise exception 'defaultCalendarId must be one of your own calendars' using errcode='22023';
        end if;
        settings_obj:=settings_obj||jsonb_build_object(rec.k,rec.v);
      else
        raise exception 'Unknown setting: %', left(rec.k,60) using errcode='22023';
      end case;
    end loop;
    workspace_payload:=jsonb_set(workspace_payload,'{settings}',settings_obj,true);
    output:=jsonb_build_object('updated',true);
  end case;
  if is_write or is_delete then
    update public.workspace_snapshots set payload=workspace_payload,revision=revision_number+1,updated_at=now() where user_id=actor;
    insert into public.mcp_workspace_audit(user_id,client_id,tool,target_id,result)
      values(actor,client,p_tool,coalesce(audit_target,output->>'id',id_text),coalesce(audit_result,'success'));
  end if;
  return output;
end;
$function$
;
