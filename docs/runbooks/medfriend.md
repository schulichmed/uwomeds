# MedFriend

MedFriend is the study tool at uwomeds.com/medfriend. It's maintained by the Open-Source Medicine and AI in Medicine club execs. Its source is the `schulichmed/preclerkship` repository, kept separate so contributors never get access to the site.

## How a change reaches the site
1. A contributor opens a pull request in `schulichmed/preclerkship`; a maintainer merges it.
2. Each night (and on every site deploy) the site copies MedFriend into `/medfriend/`, adds the site bar and puts it behind sign-in.

## Manual
- **Reader reports:** the Report button opens an issue labelled `report` in `schulichmed/preclerkship`, without the reader's name or email. Maintainers fix the question there.
- **Steps only a maintainer can do:** anything that reads lecture notes from OneNote or uses local file paths. Those stay with the maintainers, not the IT Director.
- **Usage alert:** if the daily check opens an issue about Function requests nearing 100,000 a day, check whether it repeats. Moving to paid Workers (about CA$84/yr) needs council's OK.
- **Western-only sets:** the Course Modules questions (one file per block: `b1.json` to `b4.json`, `cardio.json`, `endo.json`, `ent.json`, `gi.json`, `gu.json`, `msk.json`, `neuro.json`, `psych.json`, `repro.json`, `resp.json`) and the class ECGs (`ecg.json`) are course material, so they are never in a repo. A MedFriend maintainer packs them, and someone with the Supabase dashboard uploads them to **Storage → `medfriend-gated`**, at the top of the bucket, replacing the old file of the same name. Readers see them on the next page load. Only a signed-in, unblocked `@uwo.ca` or `@meds.uwo.ca` account can read them (`/api/medfriend/gated/`); a block with no file just shows its public questions.
- **Content notice:** MedFriend is student-made and not official curriculum or medical advice. Readers see that once.

## With Claude
Claude can draft MedFriend changes as pull requests in `schulichmed/preclerkship` for a maintainer to review. It never merges.
