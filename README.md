# Global U23 Football Scouting Hub

A lightweight scouting web app that:

- Connects to a global football league directory (TheSportsDB).
- Collects U23 player data from either a built-in seed file or your custom endpoint.
- Calculates **weekly** and **monthly** performance rankings.
- Shows complete scouting profiles: age, position, club, country, strengths, weaknesses, and performance stats.

## Run locally

Because this app loads JSON with `fetch`, serve it over HTTP:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Data format for custom endpoint

Return a JSON array using this schema:

```json
[
  {
    "name": "Player Name",
    "age": 21,
    "position": "CM",
    "club": "Club Name",
    "league": "League Name",
    "country": "Country",
    "strengths": ["..."],
    "weaknesses": ["..."],
    "stats": {
      "goals": 4,
      "assists": 3,
      "xG": 2.7,
      "xA": 1.8,
      "progressiveCarries": 35,
      "duelsWonPct": 54,
      "minutes": 850
    }
  }
]
```

## Production notes

For true all-league, all-player coverage, integrate licensed football data providers and schedule a backend ETL pipeline for weekly/monthly snapshots.
