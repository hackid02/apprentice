<p align="center"><img src="web/gnome.svg" width="72" alt="" /></p>

# Apprentice

**A Gno course where the chain grades your homework.** Your homework is real code you deploy under your own address. A realm on gno.land checks it, records the result, and draws you a medal.

- **Web app (mainnet):** https://apprentice-gno.vercel.app/?net=mainnet
- **Web app (Onyx testnet):** https://apprentice-gno.vercel.app/?net=onyx
- **Mainnet realm (live):** https://gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0
- **Onyx testnet realm:** https://onyx.testnets.gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0
- **Demo video:** https://youtu.be/pB0nszaFNGA
- **DoraHacks BUIDL:** https://dorahacks.io/build/54456

Built from scratch for the Gnome Tavern hackathon. First commit: December 12, 2026.

<p align="center"><img src="docs/screens/app-home.png" alt="Apprentice web app home page, with live stats read from the chain" /></p>

## At a glance

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screens/gnoweb-home.png" alt="The realm's home page on gnoweb" /><br /><b>The realm renders itself on gnoweb.</b> The banner, the block font and the live stats are drawn in Gno. No app needed.</td>
<td width="50%" valign="top"><img src="docs/screens/learner.png" alt="A learner's transcript in the web app" /><br /><b>A real learner on Onyx.</b> Four lessons passed in four blocks, Master rank, and a medal the realm drew from the record.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/screens/lesson3-wrong.png" alt="Lesson 3 practice run rejecting a rounded-down split" /><br /><b>Lesson 3 catches a wrong answer before you deploy.</b> <code>split(101, 4)</code> rounded down. Half the bills are seeded by block height, so a memorised table fails.</td>
<td width="50%" valign="top"><img src="docs/screens/gnoweb-medal.png" alt="The same transcript rendered by the realm on gnoweb" /><br /><b>The same transcript, straight from the chain.</b> Every pass is a block height you can check.</td>
</tr>
</table>

---

## For judges: 60 seconds, no wallet

1. **Open the realm on gnoweb.** Every page, including the voxel art, is rendered by the realm itself.
2. **Read how it decides.** [`r/apprentice/apprentice.gno`](r/apprentice/apprentice.gno), function `realmCaller`: homework counts only if `cur.Previous().PkgPath()` is under `gno.land/r/<learner address>/`.
3. **Check the record yourself.** These read-only queries are free:

```sh
gnokey query vm/qeval -remote https://rpc.gno.land:443 \
  -data 'gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0.StatsJSON()'
gnokey query vm/qeval -remote https://rpc.gno.land:443 \
  -data 'gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0.FeedJSON()'
```

## The four lessons

| # | Lesson | You do | The chain checks |
|---|---|---|---|
| 1 | Sign the guestbook | Call `Enroll` from your wallet | The call came from a wallet, not a realm, and the nickname is valid |
| 2 | Open your stall | Deploy a realm under your address whose `init` calls `OpenStall` | The caller's package path is in **your** namespace |
| 3 | Pour the right measure | Deploy a realm that hands the grader a `split` function | The grader runs your closure on 6 fixed and 6 fresh cases, seeded by block height and your path |
| 4 | Read the recipe | Find your answer in the realm's own source and send it to `Taste` | It matches `Recipe(Ticket(you))` |

Pass all four and you're a **Master**. Ranks run Visitor, Apprentice, Journeyman, Master, and each comes with an on-chain medal in its own metal.

## What makes it Gno-native

- **The namespace is the identity.** Only your key can deploy under `gno.land/r/<your address>`, so a hand-in from that path proves who deployed it. No signatures to check and no allowlist.
- **Functions cross realms.** In lesson 3 you hand over a closure. It runs as your code, under your realm's storage authority, so it can't touch the grader's state.
- **Grading happens at activation.** Homework is handed in from `init`, so it's graded the moment the package approver switches it on. Wrong answers are *recorded*, not panicked, so your package still activates and the feedback stays readable on chain.
- **Readable source is the lesson.** Lesson 4 teaches the Gno habit of reading code before you trust it.
- **The realm draws its own art.** Every image is voxel pixel art generated in Gno from string sprites and a 5×7 block font ([`art.gno`](r/apprentice/art.gno)). A block canvas merges runs into one SVG path per color, so the home page renders in about 394M gas, well under the 3B query limit.

## What it proves, and what it doesn't

| Proves | Doesn't prove |
|---|---|
| The realm that handed in lesson 2 or 3 was deployed by the learner's key | That the learner *wrote* the code. Copying a friend's `split` still passes, as it would in any class. |
| A `split` function is correct on edge cases and on fresh, unpredictable cases | That it's correct on every input. The grader tests 12 cases. |
| The learner sent the recipe for their own ticket | That they read the source rather than querying `Recipe` directly. Both count as reading the chain, which is the point. |

### Try to break it

These attacks are covered by tests in [`apprentice_test.gno`](r/apprentice/apprentice_test.gno):

| Attack | Why it fails |
|---|---|
| Call `OpenStall` / `Pour` straight from a wallet | `realmCaller` refuses anything that isn't a realm |
| Hand in from a realm in someone else's namespace | Its path isn't under your address |
| Hard-code a table of answers | Six of the cases are derived from block height and your realm path |
| Pass twice to inflate the stats | Passing counts once per lesson |
| Sign the guestbook from a realm | Lesson 1 must come from a wallet |
| Answer someone else's recipe | Your recipe depends on your own ticket |

## Repository

```
p/renderkit/        gnoweb UI kit for Render pages: buttons, cards, columns, alerts, steps, progress, tables
r/apprentice/       the course and grader: lessons, Render pages, JSON API, voxel art
homework/           templates for lessons 2 and 3 (stall, measure)
web/                static web app: reads the chain over JSON-RPC, signs with Adena
scripts/            test.sh (all Gno tests), deploy.ps1 (gnokey addpkg)
```

The web app has no server and no build step. It reads `StatsJSON`, `FeedJSON`, `LearnerJSON` and `Render` over RPC, and it asks your Adena wallet to sign. For lesson 3 it also runs a **practice run** in your browser: a tiny interpreter with Go integer semantics, so a wrong answer doesn't cost you a deploy. The chain still gives the real grade.

## Run it

```sh
# Gno tests (gno v1.8.1, GNOROOT set to a gno checkout)
bash scripts/test.sh

# web app (Onyx by default; use ?net=mainnet or ?net=onyx to choose)
cd web && python -m http.server 8000
```

Deploy (gnokey asks for your password; renderkit goes first, since the realm imports it):

```powershell
.\scripts\deploy.ps1 -Network mainnet -Package renderkit
.\scripts\deploy.ps1 -Network mainnet -Package apprentice
```

## Limits, honestly

- The realm is `v0`, and paths on gno.land are permanent. A new version would ship as `v1` beside it.
- Lesson content is in English only.
- The voxel style is original pixel art in the spirit of the Gnome Tavern artwork. It isn't taken from any game.
