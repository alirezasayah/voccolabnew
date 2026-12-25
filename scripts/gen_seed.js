// Generates supabase/migrations/0006_demo_seed.sql from the prototype's example library fixture.
const fs=require('fs');const d=JSON.parse(fs.readFileSync(__dirname+'/../tests/fixture_prototype_library.json','utf8'));
const FAM={ac:'answer_check',ex:'exchange_interview',mb:'match_build'};
const tag='$cc$';
let sql=`-- Demo activities derived from the prototype's example library. Run once per teacher:\n--   select public.seed_demo_activities('<teacher user id>');\n-- Not callable by clients (service role / SQL editor only).\ncreate or replace function public.seed_demo_activities(p_teacher uuid) returns int language plpgsql security definer set search_path = public as $f$\ndeclare n int := 0; aid uuid;\nbegin\n  if not exists (select 1 from public.profiles where id = p_teacher) then raise exception 'teacher_profile_missing'; end if;\n`;
let k=0;
for(const a of d.activities){if(!a.ex)continue;const fam=FAM[a.fam];const fmt=a.fmt=='quiz'?'quiz':a.fmt;
 const doc=JSON.parse(JSON.stringify(a));delete doc.id;delete doc.ex;
 sql+=`  if not exists (select 1 from public.activities where owner_id = p_teacher and title = ${tag}${a.title}${tag}) then\n    insert into public.activities(owner_id,family,format,title,status,current_version) values (p_teacher,'${fam}','${fmt}',${tag}${a.title}${tag},'ready',1) returning id into aid;\n    insert into public.activity_versions(activity_id,version,content) values (aid,1,${tag}${JSON.stringify(doc)}${tag}::jsonb);\n    n := n + 1;\n  end if;\n`;k++}
sql+=`  return n;\nend $f$;\nrevoke all on function public.seed_demo_activities(uuid) from public, anon, authenticated;\n`;
fs.writeFileSync(__dirname+'/../supabase/migrations/0006_demo_seed.sql',sql);console.log('seeded activities in generator:',k);
