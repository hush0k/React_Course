import { authHeaders, handleUnauthorized, setToken } from "@/services/token.js";
import { setShowingCachedData } from "@/services/cacheStatus.js";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export function getWeekDate(week) {
    const date = new Date(new Date().getFullYear(), 8, 5, 21, 0);
    date.setDate(date.getDate() + (week - 1) * 7);
    return date;
}

function toTeam(team) {
    return {...team, imgUrl: `${import.meta.env.BASE_URL}${team.img_url}`};
}

function toPlayer(player) {
    return {
        ...player,
        lastName: player.last_name,
        lineUp: player.line_up,
        imgUrl: player.img_url ? `${import.meta.env.BASE_URL}${player.img_url}` : null,
    };
}

function toCoach(coach) {
    return {...coach, lastName: coach.last_name};
}

function toUpgrade(upgrade) {
    return {
        ...upgrade,
        maxLevel: upgrade.max_level,
        priceStep: upgrade.price_step,
        multiplierStep: upgrade.multiplier_step,
    };
}

function toStanding(row, clubs) {
    const club = clubs.find(item => item.id === row.team_id);
    return {
        ...row,
        goalsFor: row.goals_for,
        goalsAgainst: row.goals_against,
        goalDifference: row.goal_difference,
        isOwnClub: row.is_own_club,
        imgUrl: club ? club.imgUrl : `${import.meta.env.BASE_URL}real_madrid.svg`,
    };
}

function toMatches(schedule, clubs) {
    return schedule
        .map(round => {
            const match = round.matches.find(item => item.played && (item.home_team_id === null || item.guest_team_id === null));
            if (!match) return null;

            const side = match.home_team_id === null ? "home" : "guest";
            const enemyId = side === "home" ? match.guest_team_id : match.home_team_id;
            const realGoals = side === "home" ? match.home_goals : match.guest_goals;
            const enemyGoals = side === "home" ? match.guest_goals : match.home_goals;
            const penalties = match.home_penalties === null ? null : {
                real: side === "home" ? match.home_penalties : match.guest_penalties,
                enemy: side === "home" ? match.guest_penalties : match.home_penalties,
            };
            const [realScore, enemyScore] = realGoals === enemyGoals && penalties
                ? [penalties.real, penalties.enemy]
                : [realGoals, enemyGoals];

            return {
                enemy: clubs.find(club => club.id === enemyId),
                realGoals,
                enemyGoals,
                penalties,
                result: realScore > enemyScore ? "real" : realScore === enemyScore ? "draw" : "enemy",
                side,
                competition: round.competition,
                stage: round.stage,
                leg: round.leg,
                round: round.round,
                week: round.week,
                date: getWeekDate(round.week),
            };
        })
        .filter(match => match !== null)
        .sort((a, b) => a.week - b.week || (a.competition === "laliga" ? -1 : 1));
}

function toPlayoffTeam(id, name, clubs) {
    const club = id === null ? null : clubs.find(item => item.id === id);
    return {
        id: id ?? "own",
        name: club ? club.name : name,
        imgUrl: club ? club.imgUrl : `${import.meta.env.BASE_URL}real_madrid.svg`,
        isOwnClub: id === null,
    };
}

function toPlayoffSide(match, side, clubs) {
    return toPlayoffTeam(match[`${side}_team_id`], match[side], clubs);
}

function toPlayoffTie(first, second, clubs) {
    const decider = second ?? first;
    const side = (own, other) => ({
        ...toPlayoffSide(first, own, clubs),
        scores: second ? [first[`${own}_goals`], second[`${other}_goals`]] : [first[`${own}_goals`]],
        aggregate: second ? second[`${other}_aggregate`] : null,
        penalties: second ? second[`${other}_penalties`] : first[`${own}_penalties`],
    });
    return {
        played: decider.played,
        winner: decider.winner === null ? null : decider.winner === first.home ? "home" : "guest",
        home: side("home", "guest"),
        guest: side("guest", "home"),
    };
}

function toPlayoff(data, clubs) {
    if (!data) return {qualified: 16, rounds: []};
    const stages = [];
    data.rounds.forEach(round => {
        let stage = stages.find(item => item.stage === round.stage);
        if (!stage) {
            stage = {stage: round.stage, first: [], second: []};
            stages.push(stage);
        }
        (round.leg === 2 ? stage.second : stage.first).push(...round.matches);
    });
    return {
        qualified: data.qualified,
        rounds: stages.map(({stage, first, second}) => ({
            stage,
            matches: first.map(match => toPlayoffTie(
                match,
                second.find(item =>
                    item.home_team_id === match.guest_team_id && item.guest_team_id === match.home_team_id,
                ),
                clubs,
            )),
        })),
    };
}

function countTrophies(history, finance, season, ownClub, playoff) {
    const trophies = {
        laliga: history.filter(item => item.laliga_position === 1).length,
        championsLeague: history.filter(item => item.champions_league_champion).length,
    };
    const seasonOver = finance.season_status !== "in_progress";
    if (seasonOver && !history.some(item => item.season === season)) {
        if (ownClub.position === 1) trophies.laliga += 1;
        const final = playoff.rounds.find(round => round.stage === "final")?.matches[0];
        if (final?.winner && final[final.winner].isOwnClub) trophies.championsLeague += 1;
    }
    return trophies;
}

function trackCache(response) {
    if (response.headers.get("Cache-Control")?.includes("public")) {
        setShowingCachedData(response.headers.get("X-From-Cache") === "true");
    }
}

async function getJson(url) {
    let response;
    try {
        response = await fetch(`${API}${url}`, {headers: authHeaders()});
    } catch {
        return null;
    }
    trackCache(response);
    handleUnauthorized(response);
    if (!response.ok) return null;
    return response.json();
}

export async function post(url, body) {
    return request(url, "POST", body);
}

export async function fetchAll() {
    const [
        financeData, squadData, marketData, staffData, clubsData, upgradesData,
        nextWeekData, standingsData, laligaSchedule, championsSchedule,
        championsStandingsData, playoffData, objectivesData, historyRaw, powerData,
    ] = await Promise.all([
        getJson("/finance"),
        getJson("/player?status=squad"),
        getJson("/player?status=market"),
        getJson("/coach"),
        getJson("/team"),
        getJson("/stadium/upgrades"),
        getJson("/season/next-week"),
        getJson("/season/standings"),
        getJson("/season/schedule?competition=laliga"),
        getJson("/season/schedule?competition=champions_league"),
        getJson("/league-of-champions/standings"),
        getJson("/league-of-champions/playoff"),
        getJson("/objectives"),
        getJson("/season/history"),
        getJson("/game-engine/team-power"),
    ]);
    const historyData = historyRaw ?? [];
    const uniqueMatches = [...new Map((nextWeekData?.matches ?? []).map(match => [
        [match.competition, match.stage, match.round, match.leg, match.enemy?.id].join("|"),
        match,
    ])).values()];
    const upcomingMatches = await Promise.all(uniqueMatches.map(async match => ({
        ...match,
        enemy: toTeam(match.enemy),
        winChance: powerData ? await getJson(`/game-engine/win-chance/${match.enemy.id}`) : null,
    })));

    if (!financeData || !squadData || !marketData || !staffData || !clubsData || !upgradesData
        || !standingsData || !laligaSchedule || !championsSchedule) {
        throw new Error("Не удалось загрузить данные с сервера");
    }

    const clubs = clubsData.map(toTeam);
    const ownClub = standingsData.find(row => row.is_own_club);
    const playoff = toPlayoff(playoffData, clubs);

    return {
        finance: financeData,
        squad: squadData.map(toPlayer),
        market: marketData.map(toPlayer),
        staff: staffData.map(toCoach),
        upgrades: upgradesData.map(toUpgrade),
        upcoming: nextWeekData
            ? {
                week: nextWeekData.week,
                matches: upcomingMatches,
            }
            : null,
        matches: toMatches([...laligaSchedule, ...championsSchedule], clubs),
        standings: {
            laliga: standingsData.map(row => toStanding(row, clubs)),
            championsLeague: (championsStandingsData ?? []).map(row => toStanding(row, clubs)),
            championsQualified: playoffData?.qualified ?? 16,
            playoff,
        },
        trophies: countTrophies(historyData, financeData, objectivesData?.season ?? 1, ownClub, playoff),
        stats: {wins: ownClub.wins, draws: ownClub.draws, losses: ownClub.losses},
        season: objectivesData?.season ?? 1,
        objectives: objectivesData?.objectives ?? [],
        power: powerData?.power ?? null,
    };
}

export async function fetchPublicData() {
    const clubsData = await getJson("/team");
    const standingsData = await getJson("/season/standings");
    const marketData = await getJson("/player?status=market");
    if (!clubsData || !standingsData || !marketData) throw new Error("public data request failed");

    const clubs = clubsData.map(toTeam);
    return {
        laliga: standingsData.map(row => toStanding(row, clubs)),
        market: marketData.map(toPlayer),
    };
}

export async function fetchSeasonHistory() {
    const data = await getJson("/season/history");
    if (data === null) throw new Error("history request failed");
    return data;
}

export async function fetchPlayers(params, signal) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== false) query.append(key, value);
    });

    const response = await fetch(`${API}/player?${query}`, {signal, headers: authHeaders()});
    trackCache(response);
    handleUnauthorized(response);
    if (!response.ok) throw new Error(`players request failed: ${response.status}`);

    const total = response.headers.get("X-Total-Count");
    const players = (await response.json()).map(toPlayer);
    return {players, total: total === null ? null : Number(total)};
}

export async function fetchPlayer(id, signal) {
    const response = await fetch(`${API}/player/${encodeURIComponent(id)}`, {signal, headers: authHeaders()});
    trackCache(response);
    handleUnauthorized(response);
    if (response.status === 404 || response.status === 422) return null;
    if (!response.ok) throw new Error(`player request failed: ${response.status}`);
    return toPlayer(await response.json());
}

async function request(url, method, body) {
    let response;
    try {
        response = await fetch(`${API}${url}`, {
            method,
            headers: authHeaders({"Content-Type": "application/json"}),
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        return {ok: false, data: null, error: "Сервер недоступен. Проверьте подключение"};
    }
    if (!url.startsWith("/auth/")) handleUnauthorized(response);
    const data = await response.json().catch(() => null);
    if (response.ok) return {ok: true, data, error: null};
    return {ok: false, data: null, error: formatError(data?.detail)};
}

function formatError(detail) {
    if (!detail) return "Не удалось выполнить запрос";
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map(item => item.msg).join("; ");
    return JSON.stringify(detail);
}

export async function fetchAcademy() {
    const data = await getJson("/player/academy");
    if (!data) return null;
    return {
        weightUsed: data.weight_used,
        weightLimit: data.weight_limit,
        players: data.players.map(toPlayer),
    };
}

export async function createPlayer(body) {
    const result = await request("/player", "POST", body);
    return result.ok ? {...result, data: toPlayer(result.data)} : result;
}

export async function setTraining(id, training) {
    return request(`/player/${id}/training`, "PATCH", {training});
}

export async function promote(id) {
    return request(`/player/${id}/promote`, "POST");
}

export async function playRound(date) {
    return request("/season/round", "POST", {date});
}

async function authenticate(url, username, password) {
    const result = await request(url, "POST", {username, password});
    if (result.ok) setToken(result.data.access_token);
    return result;
}

export function register(username, password) {
    return authenticate("/auth/register", username, password);
}

export function login(username, password) {
    return authenticate("/auth/login", username, password);
}

export async function loginWithGoogle(credential) {
    const result = await request("/auth/google", "POST", {credential});
    if (result.ok) setToken(result.data.access_token);
    return result;
}
