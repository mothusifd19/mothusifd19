const leaguesBtn = document.getElementById("load-leagues-btn");
const leagueStatus = document.getElementById("league-status");
const leagueSummary = document.getElementById("league-summary");
const leagueList = document.getElementById("league-list");

const sourceMode = document.getElementById("source-mode");
const endpointUrl = document.getElementById("endpoint-url");
const loadPlayersBtn = document.getElementById("load-players-btn");
const playerStatus = document.getElementById("player-status");

const rankingWindow = document.getElementById("ranking-window");
const positionFilter = document.getElementById("position-filter");
const leagueFilter = document.getElementById("league-filter");
const searchBox = document.getElementById("search-box");
const rankingBody = document.getElementById("ranking-body");
const detail = document.getElementById("player-detail");

const weights = {
  weekly: {
    goals: 3.6,
    assists: 2.8,
    xG: 1.8,
    xA: 1.6,
    progressiveCarries: 0.22,
    duelsWonPct: 0.16,
    minutes: 0.015,
  },
  monthly: {
    goals: 3.2,
    assists: 2.6,
    xG: 1.7,
    xA: 1.5,
    progressiveCarries: 0.2,
    duelsWonPct: 0.14,
    minutes: 0.012,
  },
};

const state = {
  leagues: [],
  players: [],
  selectedPlayer: null,
};

sourceMode.addEventListener("change", () => {
  endpointUrl.disabled = sourceMode.value !== "endpoint";
});

leaguesBtn.addEventListener("click", loadLeagues);
loadPlayersBtn.addEventListener("click", loadPlayers);

[rankingWindow, positionFilter, leagueFilter, searchBox].forEach((el) => {
  el.addEventListener("input", renderRankings);
});

async function loadLeagues() {
  setStatus(leagueStatus, "loading", "Loading...");

  try {
    const response = await fetch("https://www.thesportsdb.com/api/v1/json/3/all_leagues.php");
    if (!response.ok) {
      throw new Error(`League API returned ${response.status}`);
    }

    const payload = await response.json();
    const soccerLeagues = (payload.leagues ?? []).filter((league) => {
      const sport = (league.strSport || "").toLowerCase();
      return sport === "soccer";
    });

    state.leagues = soccerLeagues.sort((a, b) => a.strLeague.localeCompare(b.strLeague));

    leagueList.innerHTML = state.leagues
      .slice(0, 120)
      .map((league) => `<span class="league-pill">${league.strLeague}</span>`)
      .join("");

    leagueSummary.textContent = `Loaded ${state.leagues.length} football leagues. Showing first 120 for readability.`;
    setStatus(leagueStatus, "success", "Connected");

    hydrateLeagueFilter();
  } catch (error) {
    setStatus(leagueStatus, "error", "Failed");
    leagueSummary.textContent = `Could not load leagues: ${error.message}`;
  }
}

async function loadPlayers() {
  setStatus(playerStatus, "loading", "Collecting...");

  try {
    let players;

    if (sourceMode.value === "seed") {
      const response = await fetch("./data/u23_players_seed.json");
      players = await response.json();
    } else {
      if (!endpointUrl.value.trim()) {
        throw new Error("Please enter a custom endpoint URL.");
      }
      const response = await fetch(endpointUrl.value.trim());
      if (!response.ok) {
        throw new Error(`Endpoint returned ${response.status}`);
      }
      players = await response.json();
    }

    state.players = (players ?? []).filter((player) => Number(player.age) <= 23);

    if (!state.players.length) {
      throw new Error("No eligible U23 players found in source data.");
    }

    hydratePositionFilter();
    hydrateLeagueFilter();
    renderRankings();
    setStatus(playerStatus, "success", `${state.players.length} U23 players`);
  } catch (error) {
    setStatus(playerStatus, "error", "Failed");
    rankingBody.innerHTML = `<tr><td colspan="14" class="center muted">${error.message}</td></tr>`;
  }
}

function scorePlayer(player, mode) {
  const metric = player.stats ?? {};
  const w = weights[mode];

  const raw =
    (metric.goals ?? 0) * w.goals +
    (metric.assists ?? 0) * w.assists +
    (metric.xG ?? 0) * w.xG +
    (metric.xA ?? 0) * w.xA +
    (metric.progressiveCarries ?? 0) * w.progressiveCarries +
    (metric.duelsWonPct ?? 0) * w.duelsWonPct +
    (metric.minutes ?? 0) * w.minutes;

  return Number(raw.toFixed(2));
}

function renderRankings() {
  if (!state.players.length) {
    return;
  }

  const windowMode = rankingWindow.value;
  const position = positionFilter.value;
  const league = leagueFilter.value;
  const term = searchBox.value.trim().toLowerCase();

  const scored = state.players
    .map((player) => ({
      ...player,
      score: scorePlayer(player, windowMode),
    }))
    .filter((player) => (position === "all" ? true : player.position === position))
    .filter((player) => (league === "all" ? true : player.league === league))
    .filter((player) => {
      if (!term) return true;
      const haystack = `${player.name} ${player.club} ${player.country}`.toLowerCase();
      return haystack.includes(term);
    })
    .sort((a, b) => b.score - a.score);

  if (!scored.length) {
    rankingBody.innerHTML = '<tr><td colspan="14" class="center muted">No players match those filters.</td></tr>';
    return;
  }

  rankingBody.innerHTML = scored
    .map((player, index) => {
      const s = player.stats;
      return `
        <tr data-player="${encodeURIComponent(player.name)}">
          <td>${index + 1}</td>
          <td>${player.name}</td>
          <td>${player.age}</td>
          <td>${player.position}</td>
          <td>${player.club}</td>
          <td>${player.league}</td>
          <td>${player.country}</td>
          <td><strong>${player.score}</strong></td>
          <td>${s.goals}</td>
          <td>${s.assists}</td>
          <td>${s.xG}</td>
          <td>${s.xA}</td>
          <td>${s.progressiveCarries}</td>
          <td>${s.duelsWonPct}%</td>
        </tr>
      `;
    })
    .join("");

  rankingBody.querySelectorAll("tr").forEach((row) => {
    row.addEventListener("click", () => {
      const name = decodeURIComponent(row.dataset.player);
      const player = scored.find((entry) => entry.name === name);
      state.selectedPlayer = player;
      renderDetail(player);
    });
  });

  if (!state.selectedPlayer) {
    renderDetail(scored[0]);
  }
}

function renderDetail(player) {
  const s = player.stats;
  detail.innerHTML = `
    <h3>${player.name}</h3>
    <div class="detail-grid">
      <div>
        <p><strong>Age:</strong> ${player.age}</p>
        <p><strong>Position:</strong> ${player.position}</p>
        <p><strong>Club:</strong> ${player.club}</p>
        <p><strong>League:</strong> ${player.league}</p>
        <p><strong>Country:</strong> ${player.country}</p>
      </div>
      <div>
        <p><strong>Strengths</strong></p>
        <ul>${(player.strengths ?? []).map((item) => `<li>${item}</li>`).join("")}</ul>
      </div>
      <div>
        <p><strong>Weaknesses</strong></p>
        <ul>${(player.weaknesses ?? []).map((item) => `<li>${item}</li>`).join("")}</ul>
      </div>
      <div>
        <p><strong>Performance stats</strong></p>
        <p>Goals: ${s.goals} | Assists: ${s.assists}</p>
        <p>xG: ${s.xG} | xA: ${s.xA}</p>
        <p>Progressive carries: ${s.progressiveCarries}</p>
        <p>Duels won: ${s.duelsWonPct}%</p>
        <p>Minutes: ${s.minutes}</p>
      </div>
    </div>
  `;
}

function hydratePositionFilter() {
  const positions = [...new Set(state.players.map((player) => player.position))].sort();
  positionFilter.innerHTML = ['<option value="all">All positions</option>']
    .concat(positions.map((position) => `<option value="${position}">${position}</option>`))
    .join("");
}

function hydrateLeagueFilter() {
  const leagues = [...new Set(state.players.map((player) => player.league))]
    .concat(state.leagues.map((league) => league.strLeague))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  leagueFilter.innerHTML = ['<option value="all">All leagues</option>']
    .concat(leagues.map((league) => `<option value="${league}">${league}</option>`))
    .join("");
}

function setStatus(element, stateClass, message) {
  element.className = `status ${stateClass}`;
  element.textContent = message;
}
