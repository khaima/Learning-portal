-- The school list follows Airtable (QEP base, L-Schools): its codes and full
-- names for the 24 schools already in the portal, and the 34 other Kenyan
-- schools in Meru, Laikipia, Isiolo and Narok added (17 Dec 2026).
-- Schools keep their ids, so every learner, class, account and record stays
-- linked. Personal codes (NRK-001-L0001…) are permanent and are not changed.
-- The old names and codes stay as Kobo school aliases, so submissions that
-- name a school the old way still find it.
-- 1. The old name and code of each school, remembered for Kobo matching.
insert into public.kobo_school_aliases (value_key, value, school_id) values ('akandeli', 'Akandeli', 'sch_e46b41b7866f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('isl 001', 'ISL-001', 'sch_e46b41b7866f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('shambani', 'Shambani', 'sch_7823591de35f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('isl 002', 'ISL-002', 'sch_7823591de35f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('oltasha', 'Oltasha', 'sch_29d4b0536f88') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('lkp 001', 'LKP-001', 'sch_29d4b0536f88') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('kisalgei', 'Kisalgei', 'sch_16dd3b3d156f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('lkp 002', 'LKP-002', 'sch_16dd3b3d156f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('kiborione', 'Kiborione', 'sch_9520d063d34a') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 001', 'MRU-001', 'sch_9520d063d34a') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('gakando', 'Gakando', 'sch_ab30c941dcf6') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 002', 'MRU-002', 'sch_ab30c941dcf6') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('kamiti', 'Kamiti', 'sch_5bc14c223d07') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 003', 'MRU-003', 'sch_5bc14c223d07') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('ntugi', 'Ntugi', 'sch_2bcf597de677') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 004', 'MRU-004', 'sch_2bcf597de677') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mburugiti', 'Mburugiti', 'sch_80d5cf810588') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 005', 'MRU-005', 'sch_80d5cf810588') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mbuju', 'Mbuju', 'sch_6fa349bd6e6f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 006', 'MRU-006', 'sch_6fa349bd6e6f') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('kianda', 'Kianda', 'sch_2af9e1e87010') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 007', 'MRU-007', 'sch_2af9e1e87010') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('maritati', 'Maritati', 'sch_173296a9bf05') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mru 008', 'MRU-008', 'sch_173296a9bf05') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('aitong', 'Aitong', 'sch_e634ad89bc88') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 001', 'NRK-001', 'sch_e634ad89bc88') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('olkimitale', 'Olkimitale', 'sch_3c596241e0b8') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 002', 'NRK-002', 'sch_3c596241e0b8') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mmhs', 'MMHS', 'sch_fd2d5676e763') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 003', 'NRK-003', 'sch_fd2d5676e763') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('ololomei', 'Ololomei.', 'sch_427979c15c69') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 004', 'NRK-004', 'sch_427979c15c69') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('mbitin', 'Mbitin', 'sch_e95afd43e311') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 005', 'NRK-005', 'sch_e95afd43e311') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('namunyaki girls', 'Namunyaki Girls', 'sch_b83bcedc9c08') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 006', 'NRK-006', 'sch_b83bcedc9c08') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nterere', 'Nterere', 'sch_25655b23d082') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 007', 'NRK-007', 'sch_25655b23d082') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('pardamat', 'Pardamat', 'sch_2218a298823d') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 008', 'NRK-008', 'sch_2218a298823d') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('ositeti', 'Ositeti', 'sch_1b35289f2100') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 009', 'NRK-009', 'sch_1b35289f2100') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('olemoncho', 'Olemoncho', 'sch_8e6a4c1977f9') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 010', 'NRK-010', 'sch_8e6a4c1977f9') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('naboisho', 'Naboisho', 'sch_0dcf1e273e11') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 011', 'NRK-011', 'sch_0dcf1e273e11') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('olesere', 'Olesere', 'sch_a44642009d66') on conflict (value_key) do nothing;
insert into public.kobo_school_aliases (value_key, value, school_id) values ('nrk 012', 'NRK-012', 'sch_a44642009d66') on conflict (value_key) do nothing;

-- 2. Airtable's code and name; the name also on the people placed there.
update public.schools set code = 'KIS03', name = 'Akadeli Comprehensive School' where id = 'sch_e46b41b7866f' and code = 'ISL-001';
update public.profiles set school = 'Akadeli Comprehensive School' where school_id = 'sch_e46b41b7866f';
update public.learners set school = 'Akadeli Comprehensive School' where school_id = 'sch_e46b41b7866f';
update public.schools set code = 'KIS04', name = 'Shambani Comprehensive School' where id = 'sch_7823591de35f' and code = 'ISL-002';
update public.profiles set school = 'Shambani Comprehensive School' where school_id = 'sch_7823591de35f';
update public.learners set school = 'Shambani Comprehensive School' where school_id = 'sch_7823591de35f';
update public.schools set code = 'KLA05', name = 'Olotasha Comprehensive School' where id = 'sch_29d4b0536f88' and code = 'LKP-001';
update public.profiles set school = 'Olotasha Comprehensive School' where school_id = 'sch_29d4b0536f88';
update public.learners set school = 'Olotasha Comprehensive School' where school_id = 'sch_29d4b0536f88';
update public.schools set code = 'KLA04', name = 'Kisargei Comprehensive School' where id = 'sch_16dd3b3d156f' and code = 'LKP-002';
update public.profiles set school = 'Kisargei Comprehensive School' where school_id = 'sch_16dd3b3d156f';
update public.learners set school = 'Kisargei Comprehensive School' where school_id = 'sch_16dd3b3d156f';
update public.schools set code = 'KME09', name = 'Kiborione Comprehensive School' where id = 'sch_9520d063d34a' and code = 'MRU-001';
update public.profiles set school = 'Kiborione Comprehensive School' where school_id = 'sch_9520d063d34a';
update public.learners set school = 'Kiborione Comprehensive School' where school_id = 'sch_9520d063d34a';
update public.schools set code = 'KME08', name = 'Gakando Comprehensive School' where id = 'sch_ab30c941dcf6' and code = 'MRU-002';
update public.profiles set school = 'Gakando Comprehensive School' where school_id = 'sch_ab30c941dcf6';
update public.learners set school = 'Gakando Comprehensive School' where school_id = 'sch_ab30c941dcf6';
update public.schools set code = 'KME06', name = 'Kamiti Comprehensive School' where id = 'sch_5bc14c223d07' and code = 'MRU-003';
update public.profiles set school = 'Kamiti Comprehensive School' where school_id = 'sch_5bc14c223d07';
update public.learners set school = 'Kamiti Comprehensive School' where school_id = 'sch_5bc14c223d07';
update public.schools set code = 'KME10', name = 'Ntugi Comprehensive School' where id = 'sch_2bcf597de677' and code = 'MRU-004';
update public.profiles set school = 'Ntugi Comprehensive School' where school_id = 'sch_2bcf597de677';
update public.learners set school = 'Ntugi Comprehensive School' where school_id = 'sch_2bcf597de677';
update public.schools set code = 'KME07', name = 'Mburugiti Comprehensive School' where id = 'sch_80d5cf810588' and code = 'MRU-005';
update public.profiles set school = 'Mburugiti Comprehensive School' where school_id = 'sch_80d5cf810588';
update public.learners set school = 'Mburugiti Comprehensive School' where school_id = 'sch_80d5cf810588';
update public.schools set code = 'KME02', name = 'Mbuju Comprehensive School' where id = 'sch_6fa349bd6e6f' and code = 'MRU-006';
update public.profiles set school = 'Mbuju Comprehensive School' where school_id = 'sch_6fa349bd6e6f';
update public.learners set school = 'Mbuju Comprehensive School' where school_id = 'sch_6fa349bd6e6f';
update public.schools set code = 'KME04', name = 'Kianda Comprehensive School' where id = 'sch_2af9e1e87010' and code = 'MRU-007';
update public.profiles set school = 'Kianda Comprehensive School' where school_id = 'sch_2af9e1e87010';
update public.learners set school = 'Kianda Comprehensive School' where school_id = 'sch_2af9e1e87010';
update public.schools set code = 'KME01', name = 'Maritati Comprehensive School' where id = 'sch_173296a9bf05' and code = 'MRU-008';
update public.profiles set school = 'Maritati Comprehensive School' where school_id = 'sch_173296a9bf05';
update public.learners set school = 'Maritati Comprehensive School' where school_id = 'sch_173296a9bf05';
update public.schools set code = 'KNW04', name = 'Aitong Comprehensive School' where id = 'sch_e634ad89bc88' and code = 'NRK-001';
update public.profiles set school = 'Aitong Comprehensive School' where school_id = 'sch_e634ad89bc88';
update public.learners set school = 'Aitong Comprehensive School' where school_id = 'sch_e634ad89bc88';
update public.schools set code = 'KNW08', name = 'Olkimitare Comprehensive School' where id = 'sch_3c596241e0b8' and code = 'NRK-002';
update public.profiles set school = 'Olkimitare Comprehensive School' where school_id = 'sch_3c596241e0b8';
update public.learners set school = 'Olkimitare Comprehensive School' where school_id = 'sch_3c596241e0b8';
update public.schools set code = 'KNW02', name = 'Maasai Mara Senior School' where id = 'sch_fd2d5676e763' and code = 'NRK-003';
update public.profiles set school = 'Maasai Mara Senior School' where school_id = 'sch_fd2d5676e763';
update public.learners set school = 'Maasai Mara Senior School' where school_id = 'sch_fd2d5676e763';
update public.schools set code = 'KNW03', name = 'Ololomei Comprehensive School' where id = 'sch_427979c15c69' and code = 'NRK-004';
update public.profiles set school = 'Ololomei Comprehensive School' where school_id = 'sch_427979c15c69';
update public.learners set school = 'Ololomei Comprehensive School' where school_id = 'sch_427979c15c69';
update public.schools set code = 'KNW06', name = 'Mbitin Comprehensive School' where id = 'sch_e95afd43e311' and code = 'NRK-005';
update public.profiles set school = 'Mbitin Comprehensive School' where school_id = 'sch_e95afd43e311';
update public.learners set school = 'Mbitin Comprehensive School' where school_id = 'sch_e95afd43e311';
update public.schools set code = 'KNW07', name = 'Lemek Namunyak Senior School' where id = 'sch_b83bcedc9c08' and code = 'NRK-006';
update public.profiles set school = 'Lemek Namunyak Senior School' where school_id = 'sch_b83bcedc9c08';
update public.learners set school = 'Lemek Namunyak Senior School' where school_id = 'sch_b83bcedc9c08';
update public.schools set code = 'KNW09', name = 'Nterere Comprehensive School' where id = 'sch_25655b23d082' and code = 'NRK-007';
update public.profiles set school = 'Nterere Comprehensive School' where school_id = 'sch_25655b23d082';
update public.learners set school = 'Nterere Comprehensive School' where school_id = 'sch_25655b23d082';
update public.schools set code = 'KNW10', name = 'Pardamat Comprehensive School' where id = 'sch_2218a298823d' and code = 'NRK-008';
update public.profiles set school = 'Pardamat Comprehensive School' where school_id = 'sch_2218a298823d';
update public.learners set school = 'Pardamat Comprehensive School' where school_id = 'sch_2218a298823d';
update public.schools set code = 'KNW11', name = 'Ositeti Comprehensive School' where id = 'sch_1b35289f2100' and code = 'NRK-009';
update public.profiles set school = 'Ositeti Comprehensive School' where school_id = 'sch_1b35289f2100';
update public.learners set school = 'Ositeti Comprehensive School' where school_id = 'sch_1b35289f2100';
update public.schools set code = 'KNW12', name = 'Olemoncho Comprehensive School' where id = 'sch_8e6a4c1977f9' and code = 'NRK-010';
update public.profiles set school = 'Olemoncho Comprehensive School' where school_id = 'sch_8e6a4c1977f9';
update public.learners set school = 'Olemoncho Comprehensive School' where school_id = 'sch_8e6a4c1977f9';
update public.schools set code = 'KNW01', name = 'Naboisho Comprehensive School' where id = 'sch_0dcf1e273e11' and code = 'NRK-011';
update public.profiles set school = 'Naboisho Comprehensive School' where school_id = 'sch_0dcf1e273e11';
update public.learners set school = 'Naboisho Comprehensive School' where school_id = 'sch_0dcf1e273e11';
update public.schools set code = 'KNW05', name = 'Olesere Comprehensive School' where id = 'sch_a44642009d66' and code = 'NRK-012';
update public.profiles set school = 'Olesere Comprehensive School' where school_id = 'sch_a44642009d66';
update public.learners set school = 'Olesere Comprehensive School' where school_id = 'sch_a44642009d66';

-- 3. The other Kenyan schools from Airtable, numbered after each county's last school.
insert into public.schools (id, name, county, code, seq, created_by)
select 'sch_' || substr(md5(v.code || clock_timestamp()::text), 1, 12), v.name, v.county, v.code,
  coalesce((select max(seq) from public.schools s where s.county = v.county), 0) + row_number() over (partition by v.county order by v.code),
  'Airtable import'
from (values
  ('Elsa Comprehensive School', 'Isiolo', 'KIS01'),
  ('Elsa Senior School', 'Isiolo', 'KIS02'),
  ('Mwangaza Comprehensive School', 'Isiolo', 'KIS05'),
  ('Yard Comprehensive School', 'Laikipia', 'KLA01'),
  ('Matanya Comprehensive School', 'Laikipia', 'KLA02'),
  ('Uaso Nyiro Comprehensive School', 'Laikipia', 'KLA03'),
  ('Chumvi Comprehensive School', 'Laikipia', 'KLA06'),
  ('Ethi Comprehensive School', 'Laikipia', 'KLA07'),
  ('Ngarendare Comprehensive School', 'Laikipia', 'KLA08'),
  ('Withare Comprehensive School', 'Laikipia', 'KLA09'),
  ('Olmoran Comprehensive School', 'Laikipia', 'KLA10'),
  ('Naserian Comprehensive School', 'Laikipia', 'KLA11'),
  ('Wiyumiririe Comprehensive School', 'Laikipia', 'KLA12'),
  ('Sieku Comprehensive School', 'Laikipia', 'KLA13'),
  ('Mugumone Comprehensive School', 'Meru', 'KME03'),
  ('Subuiga Senior School', 'Meru', 'KME05'),
  ('Nkitintini Comprehensive School', 'Narok', 'KNS01'),
  ('Kewet Comprehensive School', 'Narok', 'KNS02'),
  ('Entepes Comprehensive School', 'Narok', 'KNS03'),
  ('Tirytab Angwan Comprehensive School', 'Narok', 'KNS04'),
  ('Tachasis Comprehensive School', 'Narok', 'KNS05'),
  ('Mpiro Comprehensive School', 'Narok', 'KNW13'),
  ('Enkorika Comprehensive School', 'Narok', 'KNW14'),
  ('Ilmonchin Comprehensive School', 'Narok', 'KNW15'),
  ('Rekero Comprehensive School', 'Narok', 'KNW16'),
  ('Talek Senior School', 'Narok', 'KNW17'),
  ('Kutete Comprehensive School', 'Narok', 'KNW18'),
  ('Laila Comprehensive School', 'Narok', 'KNW19'),
  ('Siana Comprehensive School', 'Narok', 'KNW20'),
  ('Ang''aset Comprehensive School', 'Narok', 'KTE01'),
  ('Ilkerin Comprehensive School', 'Narok', 'KTE02'),
  ('Naisukut Comprehensive School', 'Narok', 'KTE03'),
  ('Cheramgoi Comprehensive School', 'Narok', 'KTE04'),
  ('Chebitoik Senior School', 'Narok', 'KTE05')
) as v(name, county, code)
where not exists (select 1 from public.schools x where x.code = v.code);

-- Every school matched, and the list is the 58.
do $$
declare n int;
begin
  select count(*) into n from public.schools where county in ('Meru', 'Laikipia', 'Isiolo', 'Narok');
  if n <> 58 then raise exception 'expected 58 schools in the four counties, found %', n; end if;
  if exists (select 1 from public.schools where code !~ '^K[A-Z]{2}[0-9]{2}$' and county in ('Meru', 'Laikipia', 'Isiolo', 'Narok')) then
    raise exception 'a school in the four counties still has a portal-made code';
  end if;
end $$;

