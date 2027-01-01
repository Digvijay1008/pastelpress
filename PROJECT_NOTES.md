# PastelPress Nails — Pinterest Automation Project

## Folder Contents
- `Sept/` — 100 valid `.jpeg` nail inspiration images
- `Nails Automation & Social Media Planner (Pinterest & Instagram).xlsx` — original exported planner (note: `Content Pipeline` sheet has 45,730 duplicate rows caused by an Apps Script append loop without deduplication)

## Connected Pinterest Account (via Composio MCP)
- **Username:** `PastelPressNails` (Business account, `PastelPress Nails`)
- **Active Boards (Public Nail Boards):**
  - `nails` (`1079034460660310143`) — 115 pins (where `AST-001` & `AST-002` were posted)
  - `spring nails` (`1079034460661106250`) — 46 pins
  - `nail health` (`1079034460660308558`) — 15 pins
  - `🔮 Trending Nail Aesthetics` (`1079034460661088280`) — 0 pins
  - `💎 Nail Shapes Hub` (`1079034460661088279`) — 0 pins
  - `💅 French Tip Variations` (`1079034460661088275`) — 0 pins
  - `🎓 Prom & Event Nails` (`1079034460661088276`) — 0 pins
  - `🌸 Spring Nails 2026` (`1079034460661088274`) — 0 pins

## Already Published Pins (Do Not Repost)
- `AST-001` — *Chic Sage Green Square Nails | green fall nails | early september nails* (posted 2026-09-13 to `nails`)
- `AST-002` — *Emerald Green & Gold Luxury Nails | fall nails 2026 color trends* (posted 2026-09-13 to `nails`)

## Key Data Issues Found
1. **45,730 duplicate rows** in `Content Pipeline` (`AST-001`..`AST-45730`) for only 100 real images.
2. **Only rows `AST-001`–`AST-030`** have captions and dates; all auto-appended rows (`AST-031`+) are blank drafts with templated titles.
3. **10 filenames in `AST-001`–`AST-030` didn't match `Sept/`** due to stripped accents (`ombr` vs `ombré`), wrong `_2_` suffix position (`_2_202609051736.jpeg` vs `_202609051736_2.jpeg`), and 2 missing files (`Sage_green_detail_shot_202609051736.jpeg`, `Fall_Nail_Routine_Reel.mp4`).
4. **Special characters:** `Minimalist_almond_nails_with_shi…_202609051736.jpeg` contains a Unicode ellipsis (`…`).
5. **Season timing:** Captions in the sheet were written for September/Fall 2026 (current date: 2027-01-01).

## Next Steps
- Decide which board(s) to post to and posting cadence.
- Decide whether to update titles/captions for January/Winter 2027 or keep them evergreen.
- Build a clean deduplicated tracker (100 rows) before running bulk/scheduled posting.
