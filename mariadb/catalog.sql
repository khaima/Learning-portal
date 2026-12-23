-- The structure of the portal's PostgreSQL database (schema public), as one
-- JSON value. mariadb/copy.ts --refresh-catalog runs it and writes
-- mariadb/catalog.json, which mariadb/gen-schema.ts turns into schema.sql.
select json_build_object(
  'columns', (select json_agg(json_build_object('t', c.table_name, 'c', c.column_name, 'pos', c.ordinal_position,
      'type', c.data_type, 'udt', c.udt_name, 'null', c.is_nullable, 'def', c.column_default,
      'len', c.character_maximum_length, 'prec', c.numeric_precision, 'scale', c.numeric_scale, 'ident', c.is_identity)
      order by c.table_name, c.ordinal_position)
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public'),
  'cons', (select json_agg(json_build_object('t', cl.relname, 'name', co.conname, 'type', co.contype, 'def', pg_get_constraintdef(co.oid))
      order by cl.relname, co.conname)
    from pg_constraint co join pg_class cl on cl.oid = co.conrelid join pg_namespace n on n.oid = cl.relnamespace
    where n.nspname = 'public'),
  'idx', (select json_agg(json_build_object('t', tablename, 'name', indexname, 'def', indexdef) order by tablename, indexname)
    from pg_indexes where schemaname = 'public'),
  -- From pg_trigger, not information_schema.triggers: that view hides
  -- triggers from any account that doesn't own the table (the Management
  -- API's). Same shape: one entry per event.
  'triggers', (select json_agg(distinct jsonb_build_object('t', c.relname, 'name', t.tgname,
      'when', case when t.tgtype & 2 <> 0 then 'BEFORE' when t.tgtype & 64 <> 0 then 'INSTEAD OF' else 'AFTER' end,
      'ev', e.ev, 'act', substring(pg_get_triggerdef(t.oid) from 'EXECUTE (?:FUNCTION|PROCEDURE) .*$')))
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
    cross join lateral (values (4, 'INSERT'), (8, 'DELETE'), (16, 'UPDATE')) as e(bit, ev)
    where n.nspname = 'public' and not t.tgisinternal and t.tgtype & e.bit <> 0),
  'funcs', (select json_agg(json_build_object('name', p.proname, 'lang', l.lanname) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
    where n.nspname = 'public')
) as catalog
