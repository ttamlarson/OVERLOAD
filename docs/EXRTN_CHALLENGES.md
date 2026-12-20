# EXRTN Challenges — v1

## Scope
The first release adds a dedicated Challenges tab to the existing EXRTN PWA and a local-first tracker for the 75 HARD challenge. It does not replace or remove existing training, nutrition, recovery, progress, account, sync or backup functionality.

## 75 HARD daily checklist
- Two separate workouts, at least 45 minutes each.
- At least one workout completed outdoors.
- Follow the participant's chosen diet; no cheat meals and no alcohol.
- Drink the traditional 3.8 L / one-gallon water target.
- Read at least 10 pages of non-fiction or personal-development material.
- Take one progress photo.

The tracker records task completion; it does not verify workouts, water intake, reading or photos. The user is responsible for honest entries. The tracker explains that the traditional rules require restarting after a missed task.

## State and privacy
Challenge state is stored inside the existing local-first app data object under `challenges`, preserving the legacy local-storage key and backup/export model. No new server endpoint, analytics transmission or third-party service is introduced. Challenge logs are included in the existing app data backup/sync pathways.

## Behaviour
- Starting a challenge creates a Day 1 start date.
- Only the current date can be checked off.
- On a later visit, any prior day without all required tasks completed marks the attempt failed.
- Failed attempts can be archived and restarted.
- Ending an attempt archives it without deleting previous attempt data.
- A completed 75-day attempt is archived as completed.

## Safety and limitations
This is a demanding programme. The UI warns users not to train through illness or injury and notes that the traditional water target may be unsuitable for some people. The app does not provide medical advice or verify task completion.

## Follow-up work
- Custom EXRTN challenge builder and templates.
- Better challenge history and milestone achievements.
- Optional group challenges and leaderboards.
- Explicit progress-photo capture/storage workflow, with privacy controls.
- Automated tests for day boundaries, missed-day detection, archive/restart and backup/restore compatibility.
