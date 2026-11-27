import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { api, useAuth } from "./auth";
import "./styles.css";

// Information used to display each player
type PredictionPlayer = {
    player_id: string;
    name: string;
    season: number;
    position: string;
    position_group: string;
    team: string;
    headshot_url: string | null;
};

// Each matchup contains two players from the same position group
type Matchup = {
    position: string;
    players: PredictionPlayer[];
};

export function PredictionsPage() {
    const { user } = useAuth();

    // Stores the matchups and page status
    const [matchups, setMatchups] = useState<Matchup[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Stores the selected player for each matchup
    const [selectedPlayers, setSelectedPlayers] =
        useState<Record<string, string>>({});

    // Updates the selected player for a matchup
    function selectPlayer(position: string, player: PredictionPlayer) {
        setSelectedPlayers(previous => ({
            ...previous,
            [position]: `${player.player_id}-${player.season}`
        }));
    }

    // Loads random matchups from the backend
    useEffect(() => {
        if (!user) return;

        api<Matchup[]>("/api/predictions/matchups")
            .then((data) => {
                setMatchups(data);
                setSelectedPlayers({});
            })
            .catch((err) => {
                setError(err.message);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [user?.id]);

    // Makes sure the user is logged in
    if (user === undefined) return <p>Loading...</p>;
    if (user === null) return <Navigate to="/login" replace />;

    return (
        <div className="cards-page">
            <h1>Player Predictions</h1>

            <p className="muted">
                Predict which player will earn more fantasy points
                and wager your tokens for a chance to win more.
            </p>

            <p>Available tokens: {user.tokens}</p>

            {/* Displays loading or error messages */}
            {loading && <p>Loading matchups...</p>}
            {error && <p className="error">{error}</p>}

            {/* Creates a matchup for each position group */}
            {matchups.map((matchup) => (
                <section
                    className="prediction-matchup"
                    key={matchup.position}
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
                                        selectedPlayers[matchup.position] ===
                                        `${player.player_id}-${player.season}`
                                            ? "prediction-selected"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        selectPlayer(matchup.position, player)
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
                </section>
            ))}
        </div>
    );
}
