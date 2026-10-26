
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
    const [text, setText] = useState("Loading...");

    useEffect(() => {
        fetch("/api/message")
            .then((response) => response.json())
            .then((data) => setText(data.text))
            .catch(() => setText("Cannot reach the server"));
    }, []);

    return <div>{text}</div>;
}

createRoot(document.getElementById("root")!).render(<App />);
