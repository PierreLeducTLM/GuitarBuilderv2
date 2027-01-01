-- The private technical record of a step (step-technical-record: Technical Record Storage,
-- Technical Record Access).
--
-- A step's entry gains an optional "record": {values: {<field>: number | text},
-- others: [{id, name, value, unit}], remarks}. It is absent while nothing is recorded, so
-- existing entries keep their shape. get_build_story() and story_step_keys() pick the
-- fields they use by name, so the record never reaches a story; tests pin that.
--
-- update_build_step keeps its rules, signature and grants and gains these operations:
--   set_record_value {field, value: number | text | null}   null removes the value
--   put_record_other {other: {id, name, value, unit}}       adds, or replaces in place
--   remove_record_other {id}
--   set_record_remarks {remarks}
-- Which fields a step suggests is the app's matter; here only their form is checked.
create or replace function public.update_build_step(p_build_id uuid, p_step_key text, p_change jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_entry jsonb;
  v_index integer;
  v_op text;
  v_list jsonb;
  v_item jsonb;
  v_text text;
  v_spectrum jsonb;
  v_record jsonb;
begin
  select b.sequence_state
    into v_state
    from public.builds b
   where b.id = p_build_id
     and b.owner_id = (select auth.uid())
     for update;
  if not found then
    raise exception 'Build not found' using errcode = 'P0002';
  end if;

  if p_step_key is null or p_step_key !~ '^[A-Za-z0-9]{1,64}$' then
    raise exception 'Invalid step key' using errcode = '22023';
  end if;
  if p_change is null or jsonb_typeof(p_change) <> 'object' then
    raise exception 'Invalid change' using errcode = '22023';
  end if;
  v_op := p_change ->> 'op';

  -- The step's current entry, normalized: missing or malformed fields read as empty
  -- (build-sequence: Step State Loading).
  select (t.ord - 1)::integer, t.elem
    into v_index, v_entry
    from jsonb_array_elements(v_state) with ordinality as t (elem, ord)
   where t.elem ->> 'key' = p_step_key
   limit 1;
  v_entry := jsonb_build_object(
    'key', p_step_key,
    'completed', coalesce(case when jsonb_typeof(v_entry -> 'completed') = 'boolean'
                               then (v_entry -> 'completed') end, 'false'::jsonb),
    'notes', coalesce(case when jsonb_typeof(v_entry -> 'notes') = 'string'
                           then (v_entry -> 'notes') end, '""'::jsonb),
    'photos', coalesce(case when jsonb_typeof(v_entry -> 'photos') = 'array'
                            then (v_entry -> 'photos') end, '[]'::jsonb),
    'measurements', coalesce(case when jsonb_typeof(v_entry -> 'measurements') = 'array'
                                  then (v_entry -> 'measurements') end, '[]'::jsonb),
    'record', jsonb_build_object(
      'values', coalesce(case when jsonb_typeof(v_entry #> '{record,values}') = 'object'
                              then v_entry #> '{record,values}' end, '{}'::jsonb),
      'others', coalesce(case when jsonb_typeof(v_entry #> '{record,others}') = 'array'
                              then v_entry #> '{record,others}' end, '[]'::jsonb),
      'remarks', coalesce(case when jsonb_typeof(v_entry #> '{record,remarks}') = 'string'
                               then v_entry #> '{record,remarks}' end, '""'::jsonb))
  );
  v_record := v_entry -> 'record';

  case v_op
  when 'set_completed' then
    if jsonb_typeof(p_change -> 'completed') is distinct from 'boolean' then
      raise exception 'completed must be a boolean' using errcode = '22023';
    end if;
    v_entry := jsonb_set(v_entry, '{completed}', p_change -> 'completed');

  when 'set_notes' then
    if jsonb_typeof(p_change -> 'notes') is distinct from 'string' then
      raise exception 'notes must be text' using errcode = '22023';
    end if;
    v_entry := jsonb_set(v_entry, '{notes}', p_change -> 'notes');

  when 'add_photos' then
    v_list := p_change -> 'photos';
    if jsonb_typeof(v_list) is distinct from 'array' or jsonb_array_length(v_list) = 0 then
      raise exception 'photos must be a non-empty list' using errcode = '22023';
    end if;
    for v_item in select value from jsonb_array_elements(v_list) loop
      if jsonb_typeof(v_item -> 'name') is distinct from 'string'
         or jsonb_typeof(v_item -> 'url') is distinct from 'string'
         or (v_item ->> 'name') !~ '^[0-9]{1,16}_[A-Za-z0-9]{1,32}\.[A-Za-z0-9]{1,16}$'
         or right(v_item ->> 'url', length(p_build_id::text || '/' || p_step_key || '/' || (v_item ->> 'name')) + 1)
            <> '/' || p_build_id::text || '/' || p_step_key || '/' || (v_item ->> 'name') then
        raise exception 'Invalid photo' using errcode = '22023';
      end if;
      v_entry := jsonb_set(
        v_entry, '{photos}',
        (v_entry -> 'photos') || jsonb_build_array(
          jsonb_build_object('url', v_item -> 'url', 'name', v_item -> 'name')));
    end loop;

  when 'remove_photo' then
    if jsonb_typeof(p_change -> 'name') is distinct from 'string' then
      raise exception 'name must be text' using errcode = '22023';
    end if;
    v_entry := jsonb_set(v_entry, '{photos}', coalesce((
      select jsonb_agg(p.value order by p.ord)
        from jsonb_array_elements(v_entry -> 'photos') with ordinality as p (value, ord)
       where p.value ->> 'name' is distinct from p_change ->> 'name'
    ), '[]'::jsonb));

  when 'add_measurement' then
    v_item := p_change -> 'measurement';
    v_spectrum := v_item -> 'spectrum';
    v_text := btrim(v_item ->> 'description');
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'id') is distinct from 'string'
       or (v_item ->> 'id') !~ '^[A-Za-z0-9-]{1,64}$'
       or jsonb_typeof(v_item -> 'timestamp') is distinct from 'number'
       or jsonb_typeof(v_item -> 'description') is distinct from 'string'
       or v_text = ''
       or jsonb_typeof(v_item -> 'frequency') is distinct from 'number'
       or (v_item ->> 'frequency')::numeric <= 0
       or jsonb_typeof(v_spectrum) is distinct from 'object'
       or not public.measurement_roles_are_valid(v_item -> 'roles') then
      raise exception 'Invalid measurement' using errcode = '22023';
    end if;
    if not public.spectrum_record_is_valid(v_spectrum) then
      raise exception 'Invalid spectrum' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_entry -> 'measurements') m
       where m.value ->> 'id' = v_item ->> 'id'
    ) then
      raise exception 'Duplicate measurement' using errcode = '22023';
    end if;
    v_entry := jsonb_set(
      v_entry, '{measurements}',
      (v_entry -> 'measurements') || jsonb_build_array(jsonb_build_object(
        'id', v_item -> 'id',
        'timestamp', v_item -> 'timestamp',
        'description', to_jsonb(v_text),
        'frequency', v_item -> 'frequency',
        'spectrum', jsonb_build_object(
          'frequencies', v_spectrum -> 'frequencies',
          'magnitudes', v_spectrum -> 'magnitudes',
          'magnitudesDb', v_spectrum -> 'magnitudesDb',
          'sampleRate', v_spectrum -> 'sampleRate',
          'fftSize', v_spectrum -> 'fftSize',
          'binWidth', v_spectrum -> 'binWidth'))
        || case when jsonb_typeof(v_item -> 'roles') = 'object' then jsonb_build_object('roles', (
             select coalesce(jsonb_object_agg(r.key, jsonb_build_object(
                      'frequency', r.value -> 'frequency',
                      'level', r.value -> 'level',
                      'spectralQ', r.value -> 'spectralQ',
                      'decayQ', r.value -> 'decayQ',
                      'origin', r.value -> 'origin')), '{}'::jsonb)
               from jsonb_each(v_item -> 'roles') r))
           else '{}'::jsonb end));

  when 'set_measurement_description' then
    v_text := btrim(p_change ->> 'description');
    if jsonb_typeof(p_change -> 'id') is distinct from 'string'
       or jsonb_typeof(p_change -> 'description') is distinct from 'string'
       or v_text = '' then
      raise exception 'Invalid description' using errcode = '22023';
    end if;
    if not exists (
      select 1 from jsonb_array_elements(v_entry -> 'measurements') m
       where m.value ->> 'id' = p_change ->> 'id'
    ) then
      raise exception 'Measurement not found' using errcode = '22023';
    end if;
    v_entry := jsonb_set(v_entry, '{measurements}', (
      select jsonb_agg(
               case when m.value ->> 'id' = p_change ->> 'id'
                    then jsonb_set(m.value, '{description}', to_jsonb(v_text))
                    else m.value end
               order by m.ord)
        from jsonb_array_elements(v_entry -> 'measurements') with ordinality as m (value, ord)
    ));

  when 'remove_measurement' then
    if jsonb_typeof(p_change -> 'id') is distinct from 'string' then
      raise exception 'id must be text' using errcode = '22023';
    end if;
    v_entry := jsonb_set(v_entry, '{measurements}', coalesce((
      select jsonb_agg(m.value order by m.ord)
        from jsonb_array_elements(v_entry -> 'measurements') with ordinality as m (value, ord)
       where m.value ->> 'id' is distinct from p_change ->> 'id'
    ), '[]'::jsonb));

  when 'set_record_value' then
    v_text := p_change ->> 'field';
    v_item := p_change -> 'value';
    if jsonb_typeof(p_change -> 'field') is distinct from 'string'
       or v_text !~ '^[A-Za-z0-9]{1,64}$' then
      raise exception 'Invalid field' using errcode = '22023';
    end if;
    case jsonb_typeof(v_item)
    when 'null' then
      v_record := v_record #- array['values', v_text];
    when 'number' then
      if abs((v_item #>> '{}')::numeric) > 100000 then
        raise exception 'Invalid value' using errcode = '22023';
      end if;
      v_record := jsonb_set(v_record, array['values', v_text], v_item);
    when 'string' then
      v_item := to_jsonb(btrim(v_item #>> '{}'));
      if (v_item #>> '{}') !~ '\S' or char_length(v_item #>> '{}') > 200 then
        raise exception 'Invalid value' using errcode = '22023';
      end if;
      v_record := jsonb_set(v_record, array['values', v_text], v_item);
    else
      raise exception 'Invalid value' using errcode = '22023';
    end case;

  when 'put_record_other' then
    v_item := p_change -> 'other';
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'id') is distinct from 'string'
       or (v_item ->> 'id') !~ '^[A-Za-z0-9-]{1,64}$'
       or jsonb_typeof(v_item -> 'name') is distinct from 'string'
       or (v_item ->> 'name') !~ '\S' or char_length(btrim(v_item ->> 'name')) > 80
       or jsonb_typeof(v_item -> 'value') is distinct from 'string'
       or (v_item ->> 'value') !~ '\S' or char_length(btrim(v_item ->> 'value')) > 200
       or jsonb_typeof(v_item -> 'unit') is distinct from 'string'
       or char_length(btrim(v_item ->> 'unit')) > 20 then
      raise exception 'Invalid added value' using errcode = '22023';
    end if;
    v_item := jsonb_build_object(
      'id', v_item -> 'id', 'name', btrim(v_item ->> 'name'),
      'value', btrim(v_item ->> 'value'), 'unit', btrim(v_item ->> 'unit'));
    v_list := v_record -> 'others';
    if exists (select 1 from jsonb_array_elements(v_list) o
                where o.value ->> 'id' = v_item ->> 'id') then
      select jsonb_agg(case when o.value ->> 'id' = v_item ->> 'id' then v_item else o.value end
                       order by o.ord)
        into v_list
        from jsonb_array_elements(v_list) with ordinality as o (value, ord);
    elsif jsonb_array_length(v_list) >= 50 then
      raise exception 'Too many added values' using errcode = '22023';
    else
      v_list := v_list || jsonb_build_array(v_item);
    end if;
    v_record := jsonb_set(v_record, '{others}', v_list);

  when 'remove_record_other' then
    if jsonb_typeof(p_change -> 'id') is distinct from 'string' then
      raise exception 'id must be text' using errcode = '22023';
    end if;
    v_record := jsonb_set(v_record, '{others}', coalesce((
      select jsonb_agg(o.value order by o.ord)
        from jsonb_array_elements(v_record -> 'others') with ordinality as o (value, ord)
       where o.value ->> 'id' is distinct from p_change ->> 'id'
    ), '[]'::jsonb));

  when 'set_record_remarks' then
    if jsonb_typeof(p_change -> 'remarks') is distinct from 'string'
       or char_length(p_change ->> 'remarks') > 5000 then
      raise exception 'Invalid remarks' using errcode = '22023';
    end if;
    v_record := jsonb_set(v_record, '{remarks}', p_change -> 'remarks');

  else
    raise exception 'Unknown operation' using errcode = '22023';
  end case;

  -- An empty record is not stored.
  if v_record = '{"values": {}, "others": [], "remarks": ""}'::jsonb then
    v_entry := v_entry - 'record';
  else
    v_entry := jsonb_set(v_entry, '{record}', v_record);
  end if;

  if v_index is null then
    v_state := v_state || jsonb_build_array(v_entry);
  else
    v_state := jsonb_set(v_state, array[v_index::text], v_entry);
  end if;

  update public.builds
     set sequence_state = v_state
   where id = p_build_id;

  return v_entry;
end;
$$;

comment on column public.builds.sequence_state is
  'Step state: a list of {key, completed, notes, photos, measurements, record?} entries, one '
  'per step changed so far (build-sequence, step-technical-record). The record is private to '
  'the owner and administrators. Written only by update_build_step().';
