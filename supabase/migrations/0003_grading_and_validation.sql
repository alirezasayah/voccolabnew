-- Server-side answer validation. Mirrors the prototype's exact > normalized > format-aware > alternative order.
-- Known gap (docs/KNOWN_LIMITATIONS.md KL-05): format-aware DATE equivalence is not implemented in SQL; dates fall back to
-- exact/normalized/alternative matching.
create or replace function public.cc_bnorm(s text, cs boolean, pt boolean) returns text language plpgsql immutable as $$
declare t text := coalesce(s, '');
begin
  t := normalize(t, NFKC);
  t := regexp_replace(t, '[\u2018\u2019\u201B]', '''', 'g');
  t := regexp_replace(t, '[\u201C\u201D]', '"', 'g');
  t := regexp_replace(t, '[\u2010-\u2015\u2212]', '-', 'g');
  t := btrim(regexp_replace(t, '\s+', ' ', 'g'));
  if pt then
    t := regexp_replace(t, '^[''"\s]+', '');
    t := regexp_replace(t, '[\s.,;:!?''"]+$', '');
  end if;
  if not cs then t := lower(t); end if;
  return t;
end $$;

create or replace function public.cc_ptime(s text) returns int language plpgsql immutable as $$
declare m text[]; h int; mi int;
begin
  m := regexp_match(lower(btrim(normalize(coalesce(s,''), NFKC))), '^(\d{1,2})\s*[:.h]?\s*(\d{2})\s*(?:(a|p)\.?m\.?)?$');
  if m is null then return null; end if;
  h := m[1]::int; mi := m[2]::int;
  if mi > 59 then return null; end if;
  if m[3] is not null then
    if h < 1 or h > 12 then return null; end if;
    h := (h % 12) + case when m[3] = 'p' then 12 else 0 end;
  elsif h > 23 then return null; end if;
  return h * 60 + mi;
end $$;

create or replace function public.cc_pnum(s text, grouped boolean) returns numeric language plpgsql immutable as $$
declare t text := btrim(replace(normalize(coalesce(s,''), NFKC), E'\u00A0', ' '));
begin
  if t ~ '^-?\d+$' then return t::numeric; end if;
  if grouped then
    if t ~ '^\d{1,3}([.,\s]\d{3})+$' then return regexp_replace(t, '[.,\s]', '', 'g')::numeric; end if;
    return null;
  end if;
  t := regexp_replace(t, '\s', '', 'g');
  if t ~ '^-?\d+[.,]\d+$' then return replace(t, ',', '.')::numeric; end if;
  if t ~ '^-?\d{1,3}(,\d{3})+(\.\d+)?$' then return replace(t, ',', '')::numeric; end if;
  return null;
end $$;

-- Returns 'exact' | 'normalized' | 'format' | 'alternative' | 'none' | 'missing'
create or replace function public.cc_match(given text, key text, alts text[], at text, cs boolean, pt boolean) returns text language plpgsql immutable as $$
declare a text; ty text; gr boolean;
begin
  if given is null or btrim(given) = '' then return 'missing'; end if;
  key := coalesce(key, '');
  ty := case when at is null or at = 'auto' then
          (case when key ~* '^\d{1,2}:\d{2}(\s*[ap]\.?m\.?)?$' then 'time' else 'text' end) else at end;
  if given = key then return 'exact'; end if;
  if public.cc_bnorm(given, cs, pt) = public.cc_bnorm(key, cs, pt) then return 'normalized'; end if;
  if ty = 'time' and public.cc_ptime(given) is not null and public.cc_ptime(given) = public.cc_ptime(key) then return 'format'; end if;
  if ty = 'number' then
    gr := btrim(key) ~ '^\d{1,3}([.,\s]\d{3})+$';
    if public.cc_pnum(given, gr) is not null and public.cc_pnum(given, gr) = public.cc_pnum(key, gr) then return 'format'; end if;
  end if;
  foreach a in array coalesce(alts, '{}') loop
    a := btrim(a);
    if a = '' then continue; end if;
    if given = a or public.cc_bnorm(given, cs, pt) = public.cc_bnorm(a, cs, pt) then return 'alternative'; end if;
    if ty = 'time' and public.cc_ptime(given) is not null and public.cc_ptime(given) = public.cc_ptime(a) then return 'alternative'; end if;
  end loop;
  return 'none';
end $$;

-- Grades one Answer & Check answer against the private key. Returns {ok, method}.
create or replace function public.cc_grade(k jsonb, ans jsonb) returns jsonb language plpgsql immutable as $$
declare t text := k->>'type'; ok boolean := false; m text := 'exact'; accs text[]; v text; i int; blank jsonb; det text; worst int := 0; r int;
  given text[]; cs boolean := coalesce((k->>'cs')::boolean, false); pt boolean := coalesce((k->>'pt')::boolean, true);
begin
  if t = 'mc' then
    ok := ans is not null and jsonb_typeof(ans) = 'string' and (k->'correct'->>0) = (ans #>> '{}');
  elsif t = 'ms' then
    ok := jsonb_typeof(ans) = 'array' and jsonb_array_length(ans) > 0
      and not exists (select 1 from jsonb_array_elements_text(ans) a where not (k->'correct') ? a)
      and not exists (select 1 from jsonb_array_elements_text(k->'correct') c where not ans ? c)
      and (select count(distinct a) from jsonb_array_elements_text(ans) a) = jsonb_array_length(k->'correct');
  elsif t = 'tf' then
    ok := jsonb_typeof(ans) = 'boolean' and (ans)::text::boolean = (k->>'tf')::boolean;
  elsif t = 'sa' then
    select array_agg(x) into accs from jsonb_array_elements_text(coalesce(k->'accepted','[]')) x where btrim(x) <> '';
    if accs is null then return jsonb_build_object('ok', false, 'method', 'none'); end if;
    m := public.cc_match(ans #>> '{}', accs[1], accs[2:], k->>'at', cs, pt);
    ok := m in ('exact','normalized','format','alternative');
  elsif t = 'sc' then
    ok := jsonb_typeof(ans) = 'array' and jsonb_array_length(ans) >= jsonb_array_length(k->'blanks');
    if ok then
      i := 0;
      for blank in select * from jsonb_array_elements(k->'blanks') loop
        select array_agg(btrim(x)) into accs from unnest(string_to_array(coalesce(blank->>'acc',''), '|')) x where btrim(x) <> '';
        det := case when accs is null then 'none' else public.cc_match(ans->>i, accs[1], accs[2:], k->>'at', cs, pt) end;
        if det not in ('exact','normalized','format','alternative') then ok := false; exit; end if;
        r := case det when 'exact' then 0 when 'normalized' then 1 when 'format' then 2 else 3 end;
        if r > worst then worst := r; m := det; end if;
        i := i + 1;
      end loop;
    end if;
    if ok and worst = 0 then m := 'exact'; end if;
  end if;
  return jsonb_build_object('ok', ok, 'method', case when ok then m else 'none' end);
end $$;

create or replace function public.cc_has_answer(k jsonb, ans jsonb) returns boolean language plpgsql immutable as $$
declare t text := k->>'type';
begin
  if ans is null or ans = 'null'::jsonb then return false; end if;
  if t = 'mc' then return jsonb_typeof(ans) = 'string' and btrim(ans #>> '{}') <> '';
  elsif t = 'ms' then return jsonb_typeof(ans) = 'array' and jsonb_array_length(ans) > 0;
  elsif t = 'tf' then return jsonb_typeof(ans) = 'boolean';
  elsif t = 'sa' then return jsonb_typeof(ans) = 'string' and btrim(ans #>> '{}') <> '';
  elsif t = 'sc' then
    return jsonb_typeof(ans) = 'array' and jsonb_array_length(ans) >= jsonb_array_length(k->'blanks')
      and not exists (select 1 from jsonb_array_elements_text(ans) x where btrim(x) = '');
  end if;
  return false;
end $$;

-- Removes answer keys and explanations from an Answer & Check document. The result is safe to show learners.
create or replace function public.cc_strip_keys(doc jsonb) returns jsonb language plpgsql immutable as $$
declare out jsonb := doc; q jsonb; nq jsonb := '[]'::jsonb; bl jsonb; nb jsonb;
begin
  if jsonb_typeof(out #> '{c,qs}') = 'array' then
    for q in select * from jsonb_array_elements(out #> '{c,qs}') loop
      q := q - 'correct' - 'tf' - 'accepted' - 'expl';
      if q ? 'blanks' then
        nb := '[]'::jsonb;
        for bl in select * from jsonb_array_elements(q->'blanks') loop nb := nb || jsonb_build_array(bl - 'acc'); end loop;
        q := jsonb_set(q, '{blanks}', nb);
      end if;
      nq := nq || jsonb_build_array(q);
    end loop;
    out := jsonb_set(out, '{c,qs}', nq);
  end if;
  return out;
end $$;

-- Validation used when an activity is saved as Ready. Returns a list of human-readable problems.
create or replace function public.cc_validate_activity(family text, format text, doc jsonb) returns text[] language plpgsql immutable as $$
declare r text[] := '{}'; q jsonb; i int := 0; n int; cn int;
begin
  if btrim(coalesce(doc->>'title','')) = '' then r := r || 'Activity title is required'; end if;
  if btrim(coalesce(doc->>'instr','')) = '' then r := r || 'Student instructions are required'; end if;
  if family = 'answer_check' then
    if jsonb_typeof(doc #> '{c,qs}') <> 'array' or jsonb_array_length(doc #> '{c,qs}') = 0 then
      r := r || 'Add at least one question'; return r;
    end if;
    for q in select * from jsonb_array_elements(doc #> '{c,qs}') loop
      i := i + 1;
      if (q->>'type') not in ('mc','ms','tf','sa','sc') then r := r || format('Q%s: unknown question type', i); continue; end if;
      if (q->>'type') <> 'sc' and btrim(coalesce(q->>'text','')) = '' then r := r || format('Q%s: question text is required', i); end if;
      if coalesce((q->>'pts')::numeric, -1) < 0 then r := r || format('Q%s: points must be 0 or more', i); end if;
      if (q->>'type') in ('mc','ms') then
        select count(*) into n from jsonb_array_elements(q->'opts') o where btrim(coalesce(o->>'t','')) <> '';
        if n < 2 then r := r || format('Q%s: add at least two options', i); end if;
        select count(*) into cn from jsonb_array_elements_text(coalesce(q->'correct','[]')) c
          where exists (select 1 from jsonb_array_elements(q->'opts') o where o->>'id' = c);
        if (q->>'type') = 'mc' and cn <> 1 then r := r || format('Q%s: choose exactly one correct option', i); end if;
        if (q->>'type') = 'ms' and cn < 1 then r := r || format('Q%s: choose at least one correct option', i); end if;
      elsif (q->>'type') = 'tf' then
        if jsonb_typeof(q->'tf') <> 'boolean' then r := r || format('Q%s: choose True or False', i); end if;
      elsif (q->>'type') = 'sa' then
        if not exists (select 1 from jsonb_array_elements_text(coalesce(q->'accepted','[]')) a where btrim(a) <> '') then
          r := r || format('Q%s: add at least one accepted answer', i); end if;
      elsif (q->>'type') = 'sc' then
        if jsonb_typeof(q->'blanks') <> 'array' or jsonb_array_length(q->'blanks') = 0
           or exists (select 1 from jsonb_array_elements(q->'blanks') b where btrim(coalesce(b->>'acc','')) = '') then
          r := r || format('Q%s: every blank needs an accepted answer', i); end if;
      end if;
    end loop;
    if coalesce(doc #>> '{set,mode}', 'speed') not in ('speed','first3','timed','free') then r := r || 'Unknown competition mode'; end if;
  end if;
  return r;
end $$;
