# LET IT DIE Standard Tengoku Start-Floor Selector

[Tengoku Start-Floor Selector 1.5.8 Standalone Windows ZIP](https://github.com/3bgdragon/lid-tengoku-warp-tool/releases/download/v1.5.8/lid-tengoku-warp-tool-v1.5.8-windows.zip)

**Steam build 27277371 · Standalone 1.5.8**

Extract the Windows ZIP and run `run-en.bat` for English or `run.bat` for Korean. Use one installation mode for all four mods. [Validation and update instructions](BUILD-27277371-VALIDATION.md)

> [Previous build 27024553](BUILD-27024553-VALIDATION.md)

> Candidate 1.5.6-rc.1: LET IT DIE 5.0.6.0 / Steam build 26639365 support. New Deathroid disassembly behavior is preserved. [Validation and limitations](BUILD-26639365-VALIDATION.md). Live gameplay is not yet verified. Standalone and TFC editions remain separate.

## Steam build 25923506 compatibility update (2026-10-23)

Uses separately reviewed native locations and/or build-specific UPK object/name references. Unknown instruction conflicts are still blocked; old-build support is retained. [Validation and limits](BUILD-25923506-VALIDATION.md).

If Steam replaced the game files but left old mod state, **do not delete state/backups or restore an old-build snapshot**. Read [safe update recovery](RECOVER-STEAM-UPDATE.md). This recovery requires all six files to match the reviewed new stock build and preserves the entire old state folder. It is never automatic.

TFC is a separate distribution. Generate a fresh TFC preparation folder for the new build; do not reuse an old prepared patch. File/engine tests are distinct from live gameplay verification.

> Steam build 25767944 RC: [validation and limitations](BUILD-25767944-VALIDATION.md). File/engine tests completed; new-build live gameplay pending. / 새 빌드 파일·처리 엔진 검증 완료, 실게임 검증 전.


## 2026-10-17 compatibility fix: vending/91836

Preserves eligible independent UI edits in the reviewed uninstalled vending
function instead of rejecting another mod's installation. Actual owned-byte,
partial/installed-preset and unsafe length-changing merge conflicts still stop.
TFC users must create a NEW preparation folder with this version, not reuse an
old prepared package. [Exact scope and tests](FOREIGN-UI-VALIDATION.md).
No gameplay settings or DB recipes were changed by this fix.

TFC edition: [separate download](https://github.com/3bgdragon/lid-tengoku-warp-tool/releases). The repository's `tfc/` is isolated; it is NOT included in the standalone ZIP. Do not mix installation modes.

Compatibility candidate **1.5.4-rc.1**: [rules and test evidence](COMPATIBILITY-VALIDATION.md).

Compatibility candidate, 2026-10-04; reviewed Steam build 25386710. Actual Nico DB Mod Manager 0.10.1 and TFC Installer 2.5.6.0 engines were tested separately from S3er0i9ng Mod Manager 1.3.20. File-copy tests passed; this update has NOT been retested through the GUI or in live gameplay. Unknown/conflicting layouts remain blocked. External managers can still overwrite files from cached originals; detected preset loss requires selected-feature reinstallation, not an old whole-file restore.

## Experimental UPK editor-compatible layout

After applying your chosen mods, run `upk-compat.bat` (Node.js 22.13+).
For English: `upk-compat.bat --lang=en`. You can also pass the installation
folder or `BrgGame-Steam.exe` path in quotes. Confirm only with the game closed.

This optional conversion packs existing LZO chunks contiguously and updates
only their EXE digest links. It does not change compressed payloads, game logic,
save data or database contents. Before conversion it creates a full shared backup
under `GAME/LID-Mod-State`; keep this folder. Use versions of **all four tools**
containing this feature. Subsequent managed edits preserve the contiguous layout.

For exact pre-conversion restoration use `upk-compat.bat --restore`.
Restoration refuses later changes. Unknown edits made by an external UPK editor
are deliberately blocked, not silently discarded. Reading/exporting a package
does not imply support for arbitrary external writes or Nico's vanilla replacement.
Actual Nico/TFC engine read/apply and recovery tests passed on disposable copies.
GUI and gameplay retesting remain pending; this is a compatibility prerelease.
Nico file-check OFF is preserved. Recorded guard/M2G preset loss can be repaired
with `upk-compat.bat "<game folder>" --reapply=guard` or `--reapply=m2g`.
Unknown edits still stop. Do not use old whole-UPK backups to repair one feature.


## Native EXE compatibility (build 25386710)

### BrgGame instruction-scoped compatibility

On build 25386710, an unknown whole-file BrgGame hash is no longer an automatic
rejection. The standalone tool validates the identities, serialized sizes,
function headers and instruction contexts of the two warp exports, then changes
only the four owned bytes. Other instructions, including Faster Drops in the same
Initialize function, are preserved when enabling or removing warp. Existing LZO
chunks are packed contiguously; logical data outside the owned bytes is retained.

Mod Manager v1.3.20 Faster Drops → warp apply → repeat apply → warp removal passed
file-level tests. This is not an in-game test or a promise of universal compatibility.
Edits to warp's own instruction contexts, resized functions, unsupported layouts,
EXE hook conflicts and mismatched digest links are still blocked. Use **Remove
patch** to retain later unrelated edits; whole-backup restore retains its safety
checks. If a verified pre-warp backup reproduces the current UPK exactly by adding
warp alone, removal restores that original compressed file byte-for-byte so the
manager can still recognize it. Later foreign edits prevent this shortcut; only
warp's instructions are then removed. A shared-layer receipt changed externally remains protected and is not
silently adopted. This does not change the manager's own EXE acceptance policy.

For a reproducible file-level test, prepare a disposable build 25386710 copy with
Mod Manager v1.3.20 Faster Drops enabled, then run
`node tests/run-scoped-integration.js "PATH_TO_COPY"`. The source remains read-only;
the script creates a separate `.integration-temp` copy and prints its results.

A different whole-file EXE hash no longer automatically rejects this reviewed
build: the fallback checks the PE layout, all native bytes being overwritten,
and the complete added warp section. Unrelated changes within the existing
layout are preserved on apply/remove. Hook collisions, altered warp code,
changed section layouts, overlays, and missing package hash entries remain
blocked. This is not a no-validation mode or universal mod compatibility.
Package identification and backup-restore safeguards are unchanged.

If automatic installation discovery fails, the interactive launcher asks for
the installation folder or `BrgGame-Steam.exe` path and retries invalid paths.
Terminal CLI commands also prompt when attached to an interactive terminal;
non-interactive commands retain a clear error and can use `--game`.

Use Node.js 22.13 or newer with shared vending management (SQLite migration needs it).

## Shared composition preview — 1.5.1-dev

Update warp, JG, M2G and vending together. Verified vending layers are separated
and recomposed on temporary copies, so warp changes/removal preserve vending
without a reverse installation order. Keep the visible game-folder `LID-Mod-State`.
For old vending installs, register a matching backup using option 8 in the new
vending tool first. Full shared restore refuses later changes; selective removal
preserves other mods. Unknown code/builds and missing baselines are not guessed.
Vending composition targets build 25386710; new paths need gameplay verification.
The v1.4.3 read-only fallback below is for old, unregistered installations only.

[English](README.md) | [한국어](README.ko.md)

Select 51, 101, 201 or 301 before taking the escalator into standard Tengoku from floor 50.

v1.4.3-dev recognizes the reproduced build-25386710 warp + JG on-on + M2G +
full vending combination (Korean/English) for **read-only status**. Reapplying a
verified, already-active selector is a no-op. To change/remove warp, restore
vending first using its option 2, change warp, then reapply vending. Unknown
combinations and mismatched links remain blocked; this is not all-order compatibility.

## Requirements

If startup fails with `executable hash entry count: expected 2, found 0`, send the
**ERROR DIAGNOSTICS** block displayed in the window, or the JSON file shown as
**Error log** from the tool's `logs` folder. It includes the
EXE path, SHA-256, size, PE section layout and package-name encoding counts, not
the executable or your save. Do not bypass the check or assume administrator
access fixes it: the unsupported user's executable still needs investigation.

- Steam offline edition of LET IT DIE on Windows.
- Node.js 22.13 or newer. No npm install is needed for normal use.
- Support is determined by file/schema checks, not just the displayed game version. Never bypass an unsupported-file error.

## Installation

1. Use **Code → Download ZIP**, then extract the archive.
2. Back up your save separately and close the game completely.
3. Run `run-en.bat` for English, or use `run.bat --lang ko` for Korean. If Windows denies Steam-folder write access, run the launcher as administrator.
4. Read confirmations carefully and keep every backup created by the tool.

English: `node --no-warnings lid-tengoku-warp.js --lang en`.
Korean: `node --no-warnings lid-tengoku-warp.js --lang ko`.
Run these commands in an administrator terminal if Steam-folder access is denied. Without an explicit language, the tool reads the parent folder's `let-it-die-tool-settings.json` preference, then defaults to Korean.

## Important behavior

Changes game packages and executable transition logic. This is standard Tengoku, not NEO. It enters 101/201/301 rather than teleporting directly to 100/200/300. The floor-22 elevator, save and master database are not patch targets.

## Backups and compatibility

Do not delete an older tool folder until its backups have been preserved. Backups are local files, not stored on GitHub. Restoring game files does not undo purchased items, spent currency or subsequent save changes. Compatibility with every other mod or installation order is not guaranteed.

## Translation status

CLI menus, status displays, confirmations and tool-generated runtime errors support English and Korean. File paths, hashes and stored settings are not translated. System errors follow Windows/Node.js language. Applying in English also translates the injected floor selector. To switch its language, rerun apply in the desired language. Known Korean and English maps are recognized and normalize back to the exact original when removed. Translation has been checked on local copies for all four supported map profiles; in-game English layout still requires gameplay confirmation. Historical release notes remain in the [Korean guide](README.ko.md). Translation does not add support for new game builds.

## 1.4.1-dev compatibility fix

English-patched entry maps now select the correct Steam build when the tool is reopened, including builds 25136512, 25244463 and 25386710. An executable with missing package hash entries is still rejected; the error now includes its path, size and SHA-256 for diagnosis. Administrator access cannot resolve that executable-layout error.

All eight M2G combinations for build 25386710 are now recognized and preserved on apply/removal. Use Just Guard tool 1.8.1-dev or newer when changing guard settings on those combined files.

Developer regression coverage includes supported archived executables, Korean and English build selection, and the manual copy-only runner `tests/run-distribution-integration.js`. Game binaries are not distributed with the tests.

Local copy checks passed for four supported builds in both languages: apply, fresh-process status, idempotent reapply, selective removal and exact full-backup restore. On build 25386710, all six installation orders of Warp / Just Guard / M2G produced identical final files and restored the original files through reverse selective removal. Old full backups were correctly blocked after later mod changes. These are file-level checks, not new in-game travel tests. The reported zero-entry executable was not available for reproduction.

For support, include tool version, game build, exact error and relevant logs. Avoid publishing your entire save or unnecessary account identifiers.
