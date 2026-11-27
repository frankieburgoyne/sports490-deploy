// display prediction page and explain to user 
// how to use it
export function PredictionsPage() {
    return (
        <div className= "cards-page">
            {/*header and intructions */}
            <h1> Player Predictions </h1>
            <p className= "muted">
                Predict which player will earn more fantasy
                points and wager your tokens for a chance to win more.
            </p>
        </div>
    );
}