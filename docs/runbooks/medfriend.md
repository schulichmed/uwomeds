# MedFriend

MedFriend is the study tool at uwomeds.com/medfriend. It's maintained by the Open-Source Medicine and AI in Medicine club execs. Its source is the `schulichmed/medfriend` repository (private), kept separate so contributors never get access to the site.

## How a change reaches the site
1. A contributor opens a pull request in `schulichmed/medfriend`; a maintainer merges it.
2. Each night (and on every site deploy) the site copies MedFriend into `/medfriend/`, adds the site bar and puts it behind sign-in.

## Where things live
- **Repo:** `schulichmed/medfriend`, private since the MedFriend move. The old address `schulichmed/preclerkship` is a public notice page only.
- **Read access:** the deploy reads it with the Actions secret `MEDFRIEND_READ_TOKEN` (fine-grained, Contents: Read on that repo, expires after a year: renew it) and the variable `MEDFRIEND_REPO`.
- **Anki decks:** the nightly deploy on `main` uploads changed decks to the R2 bucket `medfriend-decks` (`scripts/sync-medfriend-decks.mjs`); the site serves them at `/medfriend/...` to signed-in readers. `source.zip` is uploaded by MedFriend's own `source-zip.yml`.

## Manual
- **Reader reports:** the Report button opens an issue labelled `report` in `schulichmed/medfriend`, without the reader's name or email. Maintainers fix the question there.
- **Steps only a maintainer can do:** anything that reads lecture notes from OneNote or uses local file paths. Those stay with the maintainers, not the IT Director.
- **Usage alert:** if the daily check opens an issue about Function requests nearing 100,000 a day, check whether it repeats. Moving to paid Workers (about CA$84/yr) needs council's OK.
- **Content notice:** MedFriend is student-made and not official curriculum or medical advice. Readers see that once.

## With Claude
Claude can draft MedFriend changes as pull requests in `schulichmed/medfriend` for a maintainer to review. It never merges.
