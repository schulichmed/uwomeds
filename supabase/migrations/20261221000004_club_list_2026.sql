-- This year's club types and club list (Noor, 2026-12-21).
-- 1. Club categories become the five types on the Community Relations Director's list. Old
--    values map to the nearest new type, so nothing is left without one.
-- 2. load_club_list_2026() makes the directory match the 2026/27 list (src/data/clubs-2026.ts):
--    listed clubs take the list's name and type (their address stays), new ones are added
--    with no campus yet (the exec spreadsheet sets it), and every other club is archived, so
--    it can still be restored from /admin/clubs/. It runs here only where the real clubs are
--    loaded (the beta), never on the fake seed data; pgTAP calls it directly.

create type public.club_category_2026 as enum ('specialty', 'teaching', 'outreach', 'hobbies', 'cultural');

create function public.club_category_to_2026(old public.club_category[]) returns public.club_category_2026[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(distinct (case c::text
    when 'interest' then 'specialty' when 'advocacy' then 'outreach' when 'community' then 'cultural'
    when 'mentorship' then 'teaching' else 'hobbies' end)::public.club_category_2026), '{}')
  from unnest(old) as c
$$;

alter table public.clubs alter column categories drop default;
alter table public.clubs alter column categories type public.club_category_2026[]
  using public.club_category_to_2026(categories);
drop function public.club_category_to_2026(public.club_category[]);
drop type public.club_category;
alter type public.club_category_2026 rename to club_category;
alter table public.clubs alter column categories set default '{}';

create function public.load_club_list_2026() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  create temp table club_list_2026 (slug text primary key, name text not null, type public.club_category not null) on commit drop;
  insert into club_list_2026 (slug, name, type) values
      ('anesthesiology-interest-group', 'Anesthesiology Interest Group', 'specialty'),
      ('cardiology-and-cardiac-surgery-interest-group', 'Cardiology and Cardiac Surgery Interest Group', 'specialty'),
      ('dermatology-interest-group', 'Dermatology Interest Group', 'specialty'),
      ('western-emergency-medicine-interest-group', 'Western Emergency Medicine Interest Group (WEMIG)', 'specialty'),
      ('point-of-care-ultrasound-pocus-interest-group-london', 'London POCUS', 'specialty'),
      ('windsor-pocus-interest-group', 'Windsor POCUS Interest Group', 'specialty'),
      ('schulich-emergency-medicine-journal-club', 'Emergency Medicine Journal Club', 'specialty'),
      ('family-medicine-interest-group', 'Family Medicine Interest Group (FMIG)', 'specialty'),
      ('geriatrics-interest-group', 'Geriatrics Interest Group (GIG)', 'specialty'),
      ('internal-medicine-interest-group', 'Internal Medicine Interest Group (IMIG)', 'specialty'),
      ('schulich-lifestyle-medicine-interest-group', 'Schulich Lifestyle Medicine Interest Group (LMIG)', 'specialty'),
      ('schulich-medical-genetics-interest-group', 'Medical Genetics Interest Group', 'specialty'),
      ('neurology-neuroscience-interest-group', 'Neurology and Neurosurgery Interest Group', 'specialty'),
      ('oncology-interest-group', 'Oncology Interest Group (OIG)', 'specialty'),
      ('ophthalmology-interest-group-oig', 'Ophthalmology Interest Group (OIG)', 'specialty'),
      ('paediatrics-interest-group', 'Paediatrics Interest Group (PIG)', 'specialty'),
      ('pathology-and-laboratory-medicine-interest-group', 'Pathology and Laboratory Medicine Interest Group', 'specialty'),
      ('psychiatry-interest-group', 'Psychiatry Interest Group', 'specialty'),
      ('radiology-interest-group', 'Radiology Interest Group', 'specialty'),
      ('rural-medicine-interest-group', 'Rural Medicine Outreach Club (RMOC)', 'specialty'),
      ('sports-rehabilitative-medicine-interest-group', 'Sports and Rehabilitation Medicine Interest Group', 'specialty'),
      ('general-surgery-interest-group-gsig', 'General Surgery Interest Group (GSIG)', 'specialty'),
      ('surgery-interest-group', 'Surgery Interest Group (SIG)', 'specialty'),
      ('vascular-surgery-interest-group-vsig', 'Vascular Surgery Interest Group (VSIG)', 'specialty'),
      ('womens-health-interest-group', 'Women''s Health Interest Group (WHIG)', 'specialty'),
      ('paediatric-hematology-oncology-interest-group', 'Paediatric Hematology-Oncology Interest Group', 'specialty'),
      ('clinical-immunology-and-allergy-interest-group', 'Clinical Immunology and Allergy Interest Group', 'specialty'),
      ('nuclear-medicine-interest-group', 'Nuclear Medicine Interest Group', 'specialty'),
      ('western-radiation-oncology-interest-group-wroig', 'Western Radiation Oncology Interest Group (WROIG)', 'specialty'),
      ('schulich-ent-interest-group', 'Schulich ENT Interest Group', 'specialty'),
      ('schulich-clinician-scientist-consortium-scsc', 'Schulich Clinician Scientist Consortium (SCSC)', 'specialty'),
      ('foundation-for-ocular-research-surgical-eye-expeditions-forsee-schulich-chapter', 'Foundation for Ocular Research & Surgical Eye Expeditions (FORSEE)', 'specialty'),
      ('infectious-disease-interest-group-idig', 'Infectious Disease Interest Group (IDIG)', 'specialty'),
      ('extreme-environments-medicine-club-eemc', 'Austere/Wilderness in Medicine Interest Group', 'specialty'),
      ('schulich-critical-care-interest-group-ccig', 'Schulich Critical Care Interest Group (CCIG)', 'specialty'),
      ('schulich-plastics-surgery-interest-group', 'Schulich Plastics Surgery Interest Group', 'specialty'),
      ('rare-disease-interest-group-raredig', 'Rare Disease Interest Group (RareDIG)', 'specialty'),
      ('anatvengers', 'Anatvengers', 'teaching'),
      ('schulich-accessible-medical-interviews', 'Schulich Accessible Medical Interviews (SAMI)', 'teaching'),
      ('windsor-clinical-skills-club', 'Windsor Clinical Skills Club', 'teaching'),
      ('global-health-committee', 'Global Health Committee', 'teaching'),
      ('ipeic', 'Interprofessional Education and Integration Club (IPEIC)', 'teaching'),
      ('schulich-osler-sociey', 'Schulich Osler Sociey', 'teaching'),
      ('schulich-peer-support-program-spsp', 'Schulich Peer Support Program (SPSP)', 'teaching'),
      ('schulich-reviews', 'Schulich Reviews', 'teaching'),
      ('surgically-oriented-anatomy-prosectors-club', 'Surgically Oriented Anatomy Prosectors (SOAP)', 'teaching'),
      ('teaching-in-medicine', 'Teaching in Medicine', 'teaching'),
      ('schulich-access', 'Admissions Counselling and Coaching for Equitable Student Success (A.C.C.E.S.S. Inc. / Schulich ACCESS)', 'teaching'),
      ('windsor-anatomy-mentors-wam', 'Windsor Anatomy Mentors (WAM)', 'teaching'),
      ('surgical-knowledge-and-readiness-program', 'Surgical Knowledge and Readiness Program', 'teaching'),
      ('business-in-medicine-club', 'Business in Medicine', 'teaching'),
      ('schulich-physician-finance-society', 'Schulich Physician Finance Society', 'teaching'),
      ('free-open-source-medicine-club', 'Open-Source Medicine Club (OSM)', 'outreach'),
      ('glamour-gals-schulich-windsor', 'Glamour Gals Schulich Windsor', 'outreach'),
      ('glamour-gals-london', 'GlamourGals London', 'outreach'),
      ('health-podcast', 'HashtagHealth Podcast', 'outreach'),
      ('homelessness-advocacy-club', 'Homelessness Advocacy Club (HAC)', 'outreach'),
      ('inclusive-communities-canada-iccan-schulich-chapter', 'Inclusive Communities Canada (ICCAN) Schulich', 'outreach'),
      ('medreach', 'Schulich MedReach', 'outreach'),
      ('neuroscience-community-outreach-group-ncog', 'Neuroscience Cognitive Outreach Group (NCOG)', 'outreach'),
      ('open-meds-ally-group', 'Schulich OpenMeds (LGBTQ+)', 'outreach'),
      ('teddy-bear-hospital-london', 'Teddy Bear Hospital London', 'outreach'),
      ('teddy-bear-hospital-windsor', 'Teddy Bear Hospital Windsor', 'outreach'),
      ('uvme', 'UV&Me', 'outreach'),
      ('women-in-medicine', 'Schulich Women in Medicine (WiM)', 'outreach'),
      ('federation-of-medical-women-of-canada-fmwc-western-university-chapter', 'Federation of Medical Women of Canada (FMWC) - Western University Chapter', 'outreach'),
      ('ready-set-respond-rsr', 'Ready, Set, Respond', 'outreach'),
      ('alliance-for-accessibility-inclusivity-in-medical-education-aaime', 'Alliance for Accessibility and Inclusivity in Medical Education (AAIME)', 'outreach'),
      ('schulich-health-policy-association', 'Schulich Health Policy Association (SHPA)', 'outreach'),
      ('schulichpalooza', 'Schulichpalooza', 'outreach'),
      ('menstrual-health-outreach-initiative', 'Menstrual Health Outreach Initiative', 'outreach'),
      ('patient-education-initiative-windsor-essex', 'Patient Education Initiative - Windsor-Essex', 'outreach'),
      ('kids-health-shelf', 'Kids Health Shelf', 'outreach'),
      ('the-skincare-project-london-chapter', 'The SkinCARE Project - London Chapter', 'outreach'),
      ('schulich-supes', 'Schulich Supes', 'outreach'),
      ('schulich-hair-care', 'Schulich Hair Care', 'outreach'),
      ('chess-for-cognition', 'Chess for Cognition', 'outreach'),
      ('stem-cell-club', 'Schulich Stem Cell Club', 'outreach'),
      ('doxycycling-schulich-cycling-club', 'Schulich Cyclists', 'hobbies'),
      ('schulich-shawarmas', 'Schulich Shawarmas', 'hobbies'),
      ('ai-in-medicine', 'AI in Medicine', 'hobbies'),
      ('schulich-bakes', 'Schulich Bakes', 'hobbies'),
      ('board-and-card-organization-of-schulich-bco', 'Board and Card Organization of Schulich (BCO)', 'hobbies'),
      ('schulich-cheer', 'Schulich Cheer', 'hobbies'),
      ('schulich-cliffhangers', 'Schulich Cliffhangers', 'hobbies'),
      ('windsor-meds-climbing-club', 'Windsor Climbing Club', 'hobbies'),
      ('schulich-dancers', 'Schulich Dancers', 'hobbies'),
      ('schulich-e-a-r-t-h-club', 'Schulich E.A.R.T.H. Club (EARTH)', 'hobbies'),
      ('schulich-golf-club', 'Schulich Golf Club', 'hobbies'),
      ('intercollegiate-hockey-league-ichl', 'Intercollegiate Hockey League (ICHL)', 'hobbies'),
      ('windsor-medical-hockey-club', 'Windsor Intercollegiate Hockey League', 'hobbies'),
      ('smores', 'Schulich Medicine Outdoor Recreation Engagement Society (SMORES)', 'hobbies'),
      ('schulich-mental-health-and-wellness-community', 'Schulich Mental Health and Wellness Community', 'hobbies'),
      ('mindful-meds', 'Schulich Mindful Meds', 'hobbies'),
      ('schulich-pacemakers', 'Schulich Pacemakers', 'hobbies'),
      ('schulich-pickles', 'Schulich Pickles', 'hobbies'),
      ('schulich-screens', 'Schulich Screens', 'hobbies'),
      ('rxlit-literature-prescriptions', 'RxLit: Literature Prescriptions (Book Club)', 'hobbies'),
      ('schulich-singers', 'Schulich Singers and Strings', 'hobbies'),
      ('schulich-ski-snowboard', 'Schulich Ski & Snowboard', 'hobbies'),
      ('schulich-stitchers', 'Schulich Stitchers', 'hobbies'),
      ('schulich-strength', 'Schulich Strength', 'hobbies'),
      ('schulich-visual-artists-sva', 'Schulich Visual Artists', 'hobbies'),
      ('schulich-munches', 'Schulich Munches', 'hobbies'),
      ('schulich-futbol-soccer-interest-group', 'Schulich Futbol Interest Group', 'hobbies'),
      ('schulich-bell-ringers', 'Schulich Bell-Ringers', 'hobbies'),
      ('medical-etymology-club', 'Medical Etymology Club', 'hobbies'),
      ('schulich-35mm-photography', 'Schulich 35mm (Photography)', 'hobbies'),
      ('schulich-slice-seekers', 'Schulich Slice Seekers', 'hobbies'),
      ('just-dance-schulich', 'Just Dance Schulich', 'hobbies'),
      ('windsor-badminton-club', 'Windsor Badminton Club', 'hobbies'),
      ('schulich-chess-club', 'Schulich Chess Club', 'hobbies'),
      ('balanced-approach-to-medicine-bam', 'Balanced Approach to Medicine (BAM!)', 'hobbies'),
      ('schulich-squash-club', 'Schulich Squash Club', 'hobbies'),
      ('schulich-triathlon-interest-group-sting', 'Schulich Triathlon Interest Group (STING)', 'hobbies'),
      ('schulich-swims', 'Schulich Swims', 'hobbies'),
      ('schulich-pilates', 'Schulich Pilates', 'hobbies'),
      ('windsor-med-foodies', 'Windsor Med Foodies', 'hobbies'),
      ('cafe-schulich', 'Cafe Schulich', 'hobbies'),
      ('schulich-black-medical-student-association', 'Schulich Black Medical Student Association (BMSA)', 'cultural'),
      ('canadian-association-of-latin-medical-students-calms', 'Canadian Association of Latin Medical Students (CALMS)', 'cultural'),
      ('christian-medical-and-dental-association-cmda', 'Christian Medical Dental Association (CMDA)', 'cultural'),
      ('hindu-medical-association-of-schulich', 'Hindu Medical & Dental Association of Schulich', 'cultural'),
      ('iranian-medical-student-association', 'Iranian Medical Student Association (IMSA)', 'cultural'),
      ('jewish-medical-students-association-jmsa', 'Jewish Medical Students Association (JMSA)', 'cultural'),
      ('meds-en-francais', 'Meds en Français', 'cultural'),
      ('medicine-in-mandarin', 'Medicine in Mandarin', 'cultural'),
      ('muslim-medical-association-of-western-mmaw', 'Muslim Medical Association of Western', 'cultural'),
      ('schulich-sikh-medical-student-association-ssmsa', 'Schulich Medicine Sikh Student Association (SMSSA)', 'cultural'),
      ('filipino-association-of-medical-students-fams', 'Filipino Association of Medical Students (FAMS)', 'cultural'),
      ('schulich-pakistani-student-association-schulich-psa', 'Schulich Pakistani Student Association (Schulich-PSA)', 'cultural'),
      ('schulich-east-asian-association', 'Schulich East Asian Medical Student Association', 'cultural'),
      ('schulich-korean-medical-student-association-kmsa', 'Schulich Korean Medical Student Association (KMSA)', 'cultural'),
      ('schulich-south-asian-association', 'Schulich South Asian Association', 'cultural'),
      ('schulich-arabs-in-medicine-aim', 'Schulich Arabs in Medicine (AIM)', 'cultural');

  update public.clubs c
  set name = l.name, categories = array[l.type], archived = false
  from club_list_2026 l
  where c.slug = l.slug;

  insert into public.clubs (slug, name, campuses, categories)
  select l.slug, l.name, '{}', array[l.type]
  from club_list_2026 l
  where not exists (select 1 from public.clubs c where c.slug = l.slug);

  update public.clubs c set archived = true
  where not c.archived and not exists (select 1 from club_list_2026 l where l.slug = c.slug);

  drop table club_list_2026;
end
$$;

revoke execute on function public.load_club_list_2026() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from public.clubs where slug = 'anesthesiology-interest-group') then
    perform public.load_club_list_2026();
  end if;
end
$$;

-- Let the Supabase API see the changed type straight away.
notify pgrst, 'reload schema';
