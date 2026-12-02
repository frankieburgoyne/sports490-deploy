import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, useAuth, type User } from "./auth";
import { DemoControls } from "./DemoControls";

// Shown after signup and after a password reset. The code is only displayed this one time.
function RecoveryCodeScreen({ code, onDone }: { code: string; onDone: () => void }) {
  return (
    <div className="card">
      <h1>Save your recovery code</h1>
      <p>
        This is the only way to reset your password if you forget it. It is shown <strong>one time</strong>. Write it
        down or save it somewhere safe.
      </p>
      <p className="code">{code}</p>
      <button onClick={onDone}>I saved it</button>
    </div>
  );
}

export function HomePage() {
  const { user } = useAuth();
  if (user === undefined) return <p className="card">Loading...</p>;
  if (user === null) return <Navigate to="/login" replace />;
  return (
    <div className="card">
      <h1>Welcome, {user.username}</h1>
      <p>Tokens: {user.tokens}</p>
      <p>Fantasy trophies: {user.fantasy_trophies ?? 0}</p>
      <Link to="/cards">Browse player cards</Link>
      <Link to="/fantasy">Join the fantasy draft</Link>
      <DemoControls />
    </div>
  );
}

export function LoginPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const data = await api<{ user: User }>("/api/auth/login", { username, password });
      setUser(data.user);
      navigate("/");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>Log in</h1>
      <label>
        Username
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">Log in</button>
      <p>
        <Link to="/forgot">Forgot password?</Link> · <Link to="/signup">Create an account</Link>
      </p>
    </form>
  );
}

export function SignupPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  // After signing up we wait on the recovery code screen before treating the person as logged in
  const [created, setCreated] = useState<{ user: User; recoveryCode: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setCreated(await api("/api/auth/signup", { username, password }));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (created) {
    return (
      <RecoveryCodeScreen
        code={created.recoveryCode}
        onDone={() => {
          setUser(created.user);
          navigate("/");
        }}
      />
    );
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>Create an account</h1>
      <label>
        Username (3-20 letters, numbers or underscores)
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </label>
      <label>
        Password (at least 8 characters)
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">Sign up</button>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}

export function ForgotPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [newCode, setNewCode] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const data = await api<{ recoveryCode: string }>("/api/auth/reset", { username, recoveryCode, newPassword });
      setNewCode(data.recoveryCode);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (newCode) {
    return (
      <div className="card">
        <p>Your password was changed. Your old recovery code no longer works.</p>
        <RecoveryCodeScreen code={newCode} onDone={() => navigate("/login")} />
      </div>
    );
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>Reset your password</h1>
      <label>
        Username
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </label>
      <label>
        Recovery code
        <input value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" />
      </label>
      <label>
        New password (at least 8 characters)
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">Reset password</button>
      <p>
        <Link to="/login">Back to log in</Link>
      </p>
    </form>
  );
}