import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { api, useAuth, type User } from "./auth";
import "./styles.css";

// Information used to display each player.
type PredictionPlayer = {
    player_id: string;
    name: string;
    season: number;
    position: string;
    position_group: string;
    team: string;
    headshot_url: string | null;
};

// Each matchup contains an ID and two players.
type Matchup = {
    id: number;
    position: string;
    players: PredictionPlayer[];
};

// Stores the results returned by the backend.
type PredictionResult = {
    predictionId: number;
    selectedPlayer: number;
    playerOneScore: number;
    playerTwoScore: number;
    winner: number;
    outcome: "win" | "loss" | "tie";
    wager: number;
    tokenChange: number;
    trophyChange: number;
    user: User;
};

type MatchupHistory = {
    id: number;
    position_group: string;
    selected_player: number;
    player_one_score: number;
    player_two_score: number;
    token_change: number;
    player_one_name: string;
    player_two_name: string;
};

export function PredictionsPage() {
    const { user, setUser } = useAuth();

    // Stores the matchups and page status.
    const [matchups, setMatchups] = useState<Matchup[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Stores the selected player for each matchup.
    const [selectedPlayers, setSelectedPlayers] =
        useState<Record<string, string>>({});

    // Stores the wager amount for each matchup.
    const [wagers, setWagers] =
        useState<Record<string, string>>({});

    // Tracks which prediction is being submitted.
    const [submitting, setSubmitting] =
        useState<string | null>(null);

    // Tracks which matchup is being replaced.
    const [replacing, setReplacing] =
    useState<string | null>(null);

    // Stores the completed results for each position.
    const [results, setResults] =
        useState<Record<string, PredictionResult>>({});

    const [history, setHistory] = useState<MatchupHistory[]>([]);

    async function loadHistory() {
        const data = await api<MatchupHistory[]>("/api/predictions/history");
        setHistory(data);
    }
    // Updates the selected player for a matchup.
    function selectPlayer(position: string, player: PredictionPlayer) {
        if (submitting || results[position]) return;

        setSelectedPlayers(previous => ({
            ...previous,
            [position]: `${player.player_id}-${player.season}`
        }));
    }

    // Updates the wager for a specific matchup.
    function updateWager(position: string, amount: string) {
        if (submitting || results[position]) return;

        setWagers(previous => ({
            ...previous,
            [position]: amount
        }));
    }

    // Submits the selected player and wager to the backend.
    async function submitPrediction(matchup: Matchup) {
        if (!user || submitting || replacing || results[matchup.position]) return;

        const wager = Number(wagers[matchup.position]);

        // Determines which player was selected.
        const selectedIndex = matchup.players.findIndex(
            player =>
                `${player.player_id}-${player.season}` ===
                selectedPlayers[matchup.position]
        );

        // Makes sure the selection and wager are valid.
        if (
            selectedIndex === -1 ||
            !Number.isSafeInteger(wager) ||
            wager <= 0 ||
            wager > user.tokens
        ) {
            setError("Select a player and enter a valid wager.");
            return;
        }

        setSubmitting(matchup.position);
        setError("");

        try {
            // Sends the prediction to the backend.
            const result = await api<PredictionResult>(
                "/api/predictions/submit",
                {
                    predictionId: matchup.id,
                    selectedPlayer: selectedIndex + 1,
                    wager: wager
                }
            );

            // Updates the user's token balance.
            setUser(result.user);

            // Saves the completed prediction results.
            setResults(previous => ({
                ...previous,
                [matchup.position]: result
            }));

            await loadHistory();

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to submit prediction."
            );

        } finally {
            setSubmitting(null);
        }
    }

    // Generates a new matchup for a completed position.
    async function newMatchup(position: string) {
        if (submitting || replacing || !results[position]) return;

        setReplacing(position);
        setError("");

        try {
            // Retrieves matchups from the backend.
            const data = await api<Matchup[]>(
                "/api/predictions/matchups"
            );

            // Finds the replacement for the selected position.
            const replacement = data.find(
                matchup => matchup.position === position
            );

            if (!replacement) {
                throw new Error("Unable to find a new matchup.");
            }

            // Replaces only the completed matchup.
            setMatchups(previous =>
                previous.map(matchup =>
                    matchup.position === position
                        ? replacement
                        : matchup
                )
            );

            // Clears the previous player selection.
            setSelectedPlayers(previous => ({
                ...previous,
                [position]: ""
            }));

            // Clears the previous wager.
            setWagers(previous => ({
                ...previous,
                [position]: ""
            }));

            // Removes the previous prediction results.
            setResults(previous => {
                const updated = { ...previous };
                delete updated[position];
                return updated;
            });

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to generate a new matchup."
            );

        } finally {
            setReplacing(null);
        }
    }

    // Loads saved matchups from the backend.
    useEffect(() => {
        if (!user) return;

        setLoading(true);
        setError("");

        api<Matchup[]>("/api/predictions/matchups")
            .then((data) => {
                setMatchups(data);
                setSelectedPlayers({});
                setWagers({});
                setResults({});
            })
            .catch((err) => {
                setError(err.message);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [user?.id]);

    // Makes sure the user is logged in.
    if (user === undefined) return <p>Loading...</p>;
    if (user === null) return <Navigate to="/login" replace />;

    return (
        <div className="cards-page">
            <h1>Player Predictions</h1>

            <p className="muted">
                Choose the player you think will score more. Their simulated
                historical scores decide whether your prediction is correct.
            </p>

            <p>Available tokens: {user.tokens}</p>

            {/* Displays loading or error messages */}
            {loading && <p>Loading matchups...</p>}
            {error && <p className="error">{error}</p>}

            {/* Creates a matchup for each position group */}
            {matchups.map((matchup) => (
                <section
                    className="prediction-matchup"
                    key={matchup.id}
                >
                    <h2>{matchup.position} Matchup</h2>

                    <div className="prediction-players">

                        {/* Displays both players with VS between them */}
                        {matchup.players.map((player, index) => (
                            <div
                                key={`${player.player_id}-${player.season}`}
                                style={{ display: "contents" }}
                            >

                                {/* Adds VS before the second player */}
                                {index === 1 && (
                                    <span className="prediction-vs">
                                        VS
                                    </span>
                                )}

                                {/* Allows the user to select a player */}
                                <button
                                    type="button"
                                    className={`pcard prediction-card ${
                                        results[matchup.position]
                                            ? results[matchup.position].winner === 0
                                                ? "prediction-card-tie"
                                                : results[matchup.position].winner === index + 1
                                                    ? "prediction-card-winner"
                                                    : "prediction-card-loser"
                                            : selectedPlayers[matchup.position] ===
                                            `${player.player_id}-${player.season}`
                                                ? "prediction-selected"
                                                : ""
                                    }`}
                                    onClick={() =>
                                        selectPlayer(matchup.position, player)
                                    }
                                    disabled={
                                        submitting !== null ||
                                        !!results[matchup.position]
                                    }
                                    aria-pressed={
                                        selectedPlayers[matchup.position] ===
                                        `${player.player_id}-${player.season}`
                                    }
                                >

                                    {/* Displays the headshot or player initials */}
                                    {player.headshot_url ? (
                                        <img
                                            className="pcard-photo"
                                            src={player.headshot_url}
                                            alt={player.name}
                                        />
                                    ) : (
                                        <span className="pcard-initials">
                                            {player.name
                                                .split(" ")
                                                .map(word => word[0])
                                                .join("")}
                                        </span>
                                    )}

                                    <span className="pcard-name">
                                        {player.name}
                                    </span>

                                    <span className="pcard-sub">
                                        {player.team} - {player.position}
                                    </span>

                                    <span>
                                        Season: {player.season}
                                    </span>

                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Allows the user to enter a token wager */}
                    <div className="prediction-wager">
                        <label>
                            Token wager
                            <input
                                type="number"
                                min="1"
                                max={user.tokens}
                                step="1"
                                placeholder="Enter tokens"
                                value={wagers[matchup.position] ?? ""}
                                disabled={
                                    submitting !== null ||
                                    !!results[matchup.position]
                                }
                                onChange={event =>
                                    updateWager(
                                        matchup.position,
                                        event.target.value
                                    )
                                }
                            />
                        </label>

                        {/* Calculates the potential win and loss */}
                        {!results[matchup.position] &&
                         Number(wagers[matchup.position]) > 0 &&
                         Number.isSafeInteger(Number(wagers[matchup.position])) &&
                         Number(wagers[matchup.position]) <= user.tokens && (
                            <div className="prediction-payout">
                                <span className="prediction-win">
                                    Potential win: +{Number(wagers[matchup.position]) * 2}
                                </span>

                                <span className="prediction-loss">
                                    Potential loss: -{Number(wagers[matchup.position])}
                                </span>
                            </div>
                        )}

                        {/* Submits the prediction to the backend */}
                        <button
                            type="button"
                            onClick={() => submitPrediction(matchup)}
                            disabled={
                                replacing !== null ||
                                !!results[matchup.position] ||
                                !selectedPlayers[matchup.position] ||
                                !Number.isSafeInteger(
                                    Number(wagers[matchup.position])
                                ) ||
                                Number(wagers[matchup.position]) <= 0 ||
                                Number(wagers[matchup.position]) > user.tokens
                            }
                        >
                            {results[matchup.position]
                                ? "Prediction Completed"
                                : submitting === matchup.position
                                    ? "Submitting..."
                                    : "Submit Prediction"}
                        </button>

                        {/* Displays the completed prediction results */}
                        {results[matchup.position] && (
                            <div className="prediction-result">

                                <h3
                                    className={
                                        results[matchup.position].outcome === "win"
                                            ? "prediction-win"
                                            : results[matchup.position].outcome === "loss"
                                                ? "prediction-loss"
                                                : ""
                                    }
                                >
                                    {results[matchup.position].outcome === "win"
                                        ? "Your prediction was correct!"
                                        : results[matchup.position].outcome === "loss"
                                            ? "Your prediction was incorrect."
                                            : "Matchup tied!"}
                                </h3>

                                {/* Displays both simulated player scores */}
                                <p>
                                    {matchup.players[0].name}:{" "}
                                    {results[matchup.position].playerOneScore}
                                    {" "}points
                                </p>

                                <p>
                                    {matchup.players[1].name}:{" "}
                                    {results[matchup.position].playerTwoScore}
                                    {" "}points
                                </p>

                                {/* Displays the original wager */}
                                <p>
                                    Original wager:{" "}
                                    {results[matchup.position].wager} tokens
                                </p>

                                {/* Displays the tokens won or lost */}
                                <p
                                    className={
                                        results[matchup.position].tokenChange > 0
                                            ? "prediction-win"
                                            : results[matchup.position].tokenChange < 0
                                                ? "prediction-loss"
                                                : ""
                                    }
                                >
                                    Token change:{" "}
                                    {results[matchup.position].tokenChange > 0
                                        ? "+"
                                        : ""}
                                    {results[matchup.position].tokenChange}
                                    
                                    {results[matchup.position].trophyChange > 0 && (
                                        <p className="prediction-win">Trophy earned: +1</p>
                                    )}
                                </p>

                                {/* Generates another matchup for this position */}
                                <button
                                    type="button"
                                    onClick={() => newMatchup(matchup.position)}
                                    disabled={
                                        replacing !== null ||
                                        submitting !== null
                                    }
                                >
                                    {replacing === matchup.position
                                        ? "Loading New Matchup..."
                                        : "New Matchup"}
                                </button>

                            </div>
                        )}
                    </div>
                </section>
            ))}

            <section className="matchup-history">
    <h2>Saved Prediction History</h2>

    {history.length === 0 ? (
        <p className="muted">
            Complete a prediction to see it saved here.
        </p>
    ) : (
        <div className="matchup-history-list">
            {history.map((entry) => {
                const userName =
                    entry.selected_player === 1
                        ? entry.player_one_name
                        : entry.player_two_name;

                const comparisonName =
                    entry.selected_player === 1
                        ? entry.player_two_name
                        : entry.player_one_name;

                const userScore =
                    entry.selected_player === 1
                        ? entry.player_one_score
                        : entry.player_two_score;

                const comparisonScore =
                    entry.selected_player === 1
                        ? entry.player_two_score
                        : entry.player_one_score;

                const won = userScore > comparisonScore;
                const tied = userScore === comparisonScore;

                return (
                    <article className="history-card" key={entry.id}>
                        <strong>
                            {entry.position_group}: {userName} over {comparisonName}
                        </strong>

                        <span>
                            {userScore} - {comparisonScore} points
                        </span>

                        <span className={won ? "prediction-win" : tied ? "" : "prediction-loss"}>
                            {won ? "Win" : tied ? "Tie" : "Loss"} ·{" "}
                            {entry.token_change > 0 ? "+" : ""}
                            {entry.token_change} tokens
                        </span>
                    </article>
                );
            })}
        </div>
    )}
</section>
        </div>
    );
}
