"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Screen = "home" | "lobby" | "round" | "solo";
type SoloPhase = "clue" | "vote" | "result";

const players = [
  { name: "Camille", status: "Prêt", color: "mint" },
  { name: "Noah", status: "Prêt", color: "blue" },
  { name: "Toi", status: "En attente", color: "orange" },
];

const soloTurnOrder = [
  { name: "You", color: "orange", isUser: true },
  { name: "Mina", color: "mint", isUser: false },
  { name: "Jae", color: "blue", isUser: false },
  { name: "Sora", color: "orange", isUser: false },
];

const soloRounds = [
  {
    word: "Lantern",
    impostor: "Jae",
    competitors: [
      { name: "Mina", color: "mint", clue: "Warm and quiet" },
      { name: "Jae", color: "blue", clue: "You find it on a desk" },
      { name: "Sora", color: "orange", clue: "It glows at night" },
    ],
  },
  {
    word: "Lantern",
    impostor: "Jae",
    competitors: [
      { name: "Mina", color: "mint", clue: "A long climb" },
      { name: "Jae", color: "blue", clue: "The view is worth it" },
      { name: "Sora", color: "orange", clue: "You can fold it" },
    ],
  },
  {
    word: "Lantern",
    impostor: "Jae",
    competitors: [
      { name: "Mina", color: "mint", clue: "Best served cold" },
      { name: "Jae", color: "blue", clue: "A morning ritual" },
      { name: "Sora", color: "orange", clue: "Bitter but sweet" },
    ],
  },
];

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [roomCode, setRoomCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [submittedClue, setSubmittedClue] = useState(false);
  const [clue, setClue] = useState("");
  const [soloPhase, setSoloPhase] = useState<SoloPhase>("clue");
  const [soloClue, setSoloClue] = useState("");
  const [soloClueHistory, setSoloClueHistory] = useState<string[]>([]);
  const [selectedVote, setSelectedVote] = useState("");
  const [soloWon, setSoloWon] = useState(false);
  const [soloRound, setSoloRound] = useState(1);
  const [soloScore, setSoloScore] = useState(0);
  const [soloTurn, setSoloTurn] = useState(0);
  const [turnSeconds, setTurnSeconds] = useState(40);
  const [turnAnnouncement, setTurnAnnouncement] = useState("");
  const [liveRoomId, setLiveRoomId] = useState("");
  const [liveGameId, setLiveGameId] = useState("");
  const [liveError, setLiveError] = useState("");
  const supabaseClientRef = useRef<ReturnType<typeof createClient> | null>(null);
  const soloClueRef = useRef(soloClue);
  const currentSoloRound = soloRounds[soloRound - 1];
  const currentTurn = soloTurnOrder[soloTurn];
  const citedClues = soloRounds.flatMap((round, roundIndex) => {
    if (roundIndex > soloRound - 1) return [];
    const clues = [] as Array<{ speaker: string; clue: string; color: string; round: number }>;
    if (soloClueHistory[roundIndex]) clues.push({ speaker: "You", clue: soloClueHistory[roundIndex], color: "orange", round: roundIndex + 1 });
    const competitorLimit = roundIndex < soloRound - 1 ? round.competitors.length : Math.max(soloTurn - 1, 0);
    round.competitors.slice(0, competitorLimit).forEach((competitor) => {
      clues.push({ speaker: competitor.name, clue: competitor.clue, color: competitor.color, round: roundIndex + 1 });
    });
    return clues;
  });

  useEffect(() => {
    soloClueRef.current = soloClue;
  }, [soloClue]);

  useEffect(() => {
    const client = createClient();
    supabaseClientRef.current = client;
    client.auth.signInAnonymously().then(({ error }) => {
      if (error) setLiveError("Live multiplayer is unavailable right now. Local demo is still ready.");
    });
  }, []);

  const advanceSoloTurn = useCallback(() => {
    if (soloTurn < soloTurnOrder.length - 1) {
      const nextTurn = soloTurnOrder[soloTurn + 1];
      setSoloTurn(soloTurn + 1);
      setTurnSeconds(40);
      setTurnAnnouncement(`${nextTurn.name}'s turn`);
      window.setTimeout(() => setTurnAnnouncement(""), 2300);
      return;
    }
    if (soloRound < soloRounds.length) {
      const nextRound = soloRound + 1;
      setSoloRound(nextRound);
      setSoloTurn(0);
      setTurnSeconds(40);
      setTurnAnnouncement(`Round ${nextRound} · Your turn`);
      window.setTimeout(() => setTurnAnnouncement(""), 2300);
      setSoloClue("");
      setSelectedVote("");
      setSoloWon(false);
      return;
    }
    setTurnAnnouncement("All clues are in · Final vote");
    window.setTimeout(() => setTurnAnnouncement(""), 2300);
    setSoloPhase("vote");
  }, [soloRound, soloTurn]);

  useEffect(() => {
    if (screen !== "solo" || soloPhase !== "clue") return;
    const timer = window.setInterval(() => {
      setTurnSeconds((seconds) => Math.max(seconds - 1, 0));
    }, 1000);
    const timeout = window.setTimeout(() => {
      if (currentTurn.isUser) {
        setSoloClueHistory((history) => [...history, soloClueRef.current.trim() || "No clue"]);
      }
      advanceSoloTurn();
    }, 40000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timeout);
    };
  }, [advanceSoloTurn, currentTurn.isUser, screen, soloPhase]);

  useEffect(() => {
    if (screen !== "solo" || soloPhase !== "clue" || currentTurn.isUser) return;
    const botTimer = window.setTimeout(advanceSoloTurn, 1800);
    return () => window.clearTimeout(botTimer);
  }, [advanceSoloTurn, currentTurn.isUser, screen, soloPhase]);

  async function createRoom() {
    const client = supabaseClientRef.current;
    if (client) {
      const { data, error } = await client.rpc("create_room", { p_nickname: playerName.trim() || "Guest", p_max_players: 6 });
      if (!error && data) {
        setLiveRoomId(data.room_id);
        setRoomCode(data.code);
        setLiveError("");
        setScreen("lobby");
        return;
      }
      setLiveError(error?.message || "Could not create a live room. Local demo remains available.");
    }
    setRoomCode("K7M2Q");
    setScreen("lobby");
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (roomCode.trim().length >= 4 && playerName.trim()) {
      const client = supabaseClientRef.current;
      if (client) {
        const { data, error } = await client.rpc("join_room", { p_code: roomCode.trim().toUpperCase(), p_nickname: playerName.trim() });
        if (!error && data) {
          setLiveRoomId(data.room_id);
          setRoomCode(data.code);
          setLiveError("");
          setScreen("lobby");
          return;
        }
        setLiveError(error?.message || "Could not join the live room.");
      }
      setRoomCode(roomCode.trim().toUpperCase());
      setScreen("lobby");
    }
  }

  async function startLiveGame() {
    const client = supabaseClientRef.current;
    if (client && liveRoomId) {
      const { data, error } = await client.rpc("start_game", { p_room_id: liveRoomId, p_secret_word: "Lantern" });
      if (!error && data) {
        setLiveGameId(data);
        setLiveError("");
        setScreen("round");
        return;
      }
      setLiveError(error?.message || "Could not start the live game.");
      return;
    }
    setScreen("round");
  }

  async function submitClue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (clue.trim()) {
      const client = supabaseClientRef.current;
      if (client && liveGameId) {
        const { error } = await client.rpc("submit_clue", { p_game_id: liveGameId, p_clue: clue.trim() });
        if (error) {
          setLiveError(error.message);
          return;
        }
      }
      setSubmittedClue(true);
    }
  }

  function startSoloDemo() {
    setSoloRound(1);
    setSoloScore(0);
    setSoloTurn(0);
    setTurnSeconds(40);
    setTurnAnnouncement("Your turn · Round 1");
    window.setTimeout(() => setTurnAnnouncement(""), 2300);
    setSoloPhase("clue");
    setSoloClue("");
    setSoloClueHistory([]);
    setSelectedVote("");
    setSoloWon(false);
    setScreen("solo");
  }

  function startNextSoloRound() {
    setSoloRound((round) => round + 1);
    setSoloTurn(0);
    setTurnSeconds(40);
    setSoloPhase("clue");
    setSoloClue("");
    setSelectedVote("");
    setSoloWon(false);
  }

  function submitSoloClue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!soloClue.trim()) return;
    const nextClueHistory = [...soloClueHistory, soloClue.trim()];
    setSoloClueHistory(nextClueHistory);
    advanceSoloTurn();
  }

  function submitVote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedVote) {
      const wonRound = selectedVote === currentSoloRound.impostor;
      setSoloWon(wonRound);
      setSoloScore(wonRound ? 1 : 0);
      setSoloPhase("result");
    }
  }

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <nav className="topbar">
        <button className="brand" onClick={() => setScreen("home")}><span className="brand-mark">B</span><span>BLUFF</span></button>
        <span className="prototype-pill">Seoul Builder Day · Local prototype</span>
      </nav>
      {liveError && <div className="live-error">{liveError}</div>}
      {screen === "solo" && turnAnnouncement && <div className="turn-announcement" key={turnAnnouncement}><div className="announcement-sweep" /><div className="announcement-watermark">TURN</div><div className="announcement-content"><p className="announcement-kicker">BLUFF / LIVE TRANSITION</p><div className="announcement-main">{turnAnnouncement}</div><p className="announcement-sub">Pass the clue. Read the room.</p></div><span className="announcement-spark spark-left" /><span className="announcement-spark spark-right" /></div>}

      {screen === "home" && (
        <section className="home-grid page-width cinematic-home">
          <div className="screen-watermark">BLUFF</div>
          <div className="hero-copy">
            <p className="eyebrow">The impostor protocol</p>
            <h1>One word.<br /><span>One bluff.</span><br />Who lies?</h1>
            <p className="hero-description">The social deduction game where everyone knows the word… except one player.</p>
            <div className="hero-actions"><button className="primary-button" onClick={createRoom}>Create a game <span>→</span></button><button className="secondary-button" onClick={startSoloDemo}>Play solo demo <span>↗</span></button><a className="text-button" href="#join">Join with a code <span>↓</span></a></div>
            <div className="feature-row"><span><i className="feature-dot mint-dot" />3–6 players</span><span><i className="feature-dot orange-dot" />One round · 5 min</span></div>
          </div>
          <div className="hero-card card-surface"><div className="card-topline"><span className="live-dot" /> Game in progress</div><div className="mini-word">THE SECRET WORD</div><div className="word-ghost">?</div><div className="mini-clue-list"><div><span className="avatar mint">C</span><span className="clue-line" /><b>subtle</b></div><div><span className="avatar blue">N</span><span className="clue-line short" /><b>shared around</b></div><div><span className="avatar orange">?</span><span className="clue-line tiny" /><b>...</b></div></div><div className="vote-bar"><span>Voting is open</span><span>02:41</span></div></div>
          <form id="join" className="join-card card-surface" onSubmit={joinRoom}><div><p className="card-kicker">Already have a room?</p><h2>Join the game</h2></div><div className="form-fields"><label>Your nickname<input value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="e.g. Alex" /></label><label>Room code<input value={roomCode} onChange={(event) => setRoomCode(event.target.value)} placeholder="K7M2Q" maxLength={5} /></label></div><button className="secondary-button" type="submit">Join the room <span>↗</span></button></form>
        </section>
      )}

      {screen === "lobby" && (
        <section className="centered-page page-width cinematic-screen lobby-screen"><div className="screen-watermark">ROOM</div><div className="section-heading"><p className="eyebrow">Private room</p><h1>The calm before the bluff.</h1><p>Share this code with your players.</p></div><div className="room-code">{roomCode || "K7M2Q"}</div><div className="lobby-card card-surface"><div className="lobby-header"><span>Players connected</span><strong>{players.length} / 6</strong></div><div className="player-list">{players.map((player) => <div className="player-row" key={player.name}><span className={`avatar ${player.color}`}>{player.name === "Toi" ? "T" : player.name[0]}</span><span>{player.name === "Toi" ? "You" : player.name}{player.name === "Toi" && <small> (you)</small>}</span><em>{player.name === "Toi" ? "Waiting" : "Ready"}</em></div>)}</div><button className="primary-button full-button" onClick={startLiveGame}>Start the round <span>→</span></button><p className="muted-note">{liveRoomId ? "Live Supabase room" : "Local preview"} · Waiting for at least 3 players</p></div><button className="back-button" onClick={() => setScreen("home")}>← Back to home</button></section>
      )}

      {screen === "round" && (
        <section className="centered-page page-width cinematic-screen round-page"><div className="screen-watermark">CLUE</div><div className="round-meta"><span className="round-badge">Round 1 / 1</span><span>02:41 remaining</span></div><div className="section-heading"><p className="eyebrow">Your turn</p><h1>Give a clue.<br /><span>Not too obvious.</span></h1><p>Help the other players guess the word without exposing the impostor.</p></div><form className="clue-card card-surface" onSubmit={submitClue}><label htmlFor="clue">Your clue</label><input id="clue" autoFocus value={clue} onChange={(event) => setClue(event.target.value)} placeholder="One word…" maxLength={32} /><button className="primary-button full-button" type="submit">Submit my clue <span>→</span></button>{submittedClue && <p className="success-note">Clue submitted. The other players are thinking…</p>}</form><div className="round-footer"><span><i className="feature-dot mint-dot" />You are an innocent</span><button className="back-button" onClick={() => setScreen("lobby")}>Leave the round</button></div></section>
      )}

      {screen === "solo" && (
        <section className="centered-page page-width cinematic-screen solo-page">
          <div className="round-meta"><span className="round-badge">Solo demo · Round {soloRound} / {soloRounds.length}</span><span>Turn {soloTurn + 1} / {soloTurnOrder.length} · {turnSeconds}s</span></div>
          {soloPhase === "clue" && currentTurn.isUser && <div className="active-turn-stage"><div className="active-turn-glow glow-left" /><div className="active-turn-glow glow-right" /><div className="active-turn-watermark">SPEAK</div><div className="active-turn-topline"><span className="eyebrow">Your turn · Round {soloRound}</span><span className="active-turn-status"><i />Live</span></div><div className="active-turn-copy"><p className="active-turn-kicker">The room is listening</p><h1>Make them<br /><span>doubt.</span></h1><p>The secret word is <strong className="inline-clue">{currentSoloRound.word}</strong>. Give one clue before the clock burns out.</p></div><form className="clue-console" onSubmit={submitSoloClue}><div className={`turn-timer ${turnSeconds <= 10 ? "timer-critical" : ""}`}><span className="timer-ring"><span>{turnSeconds}</span></span><span><strong>{turnSeconds} seconds</strong><small>to answer</small></span></div><label htmlFor="solo-clue">Your clue</label><div className="clue-input-wrap"><input id="solo-clue" autoFocus value={soloClue} onChange={(event) => setSoloClue(event.target.value)} placeholder="Type your clue…" maxLength={32} /><span>{soloClue.length}/32</span></div><button className="primary-button full-button" type="submit">Submit clue <span>→</span></button><p className="muted-note">After your turn, the clue passes to {soloTurnOrder[soloTurn + 1]?.name ?? "the final vote"}.</p></form></div>}
          {soloPhase === "clue" && !currentTurn.isUser && <div className="waiting-stage"><div className="waiting-orbit orbit-one" /><div className="waiting-orbit orbit-two" /><div className={`avatar ${currentTurn.color} waiting-avatar`}>{currentTurn.name[0]}</div><p className="eyebrow">Waiting screen</p><div className="waiting-name">{currentTurn.name}<span> is thinking.</span></div><p>{currentTurn.name} has {turnSeconds} seconds to answer. Your turn will start automatically after theirs.</p><div className={`waiting-progress ${turnSeconds <= 10 ? "timer-critical" : ""}`}><span style={{ width: `${(turnSeconds / 40) * 100}%` }} /></div><div className="cited-clues"><div className="cited-clues-heading"><span>Clues already cited</span><span>{citedClues.length}</span></div>{citedClues.length === 0 ? <p className="cited-empty">No clues yet. Listen closely.</p> : <div className="cited-clues-list">{citedClues.map((citedClue, clueIndex) => <div className="cited-clue" key={`${citedClue.round}-${citedClue.speaker}-${clueIndex}`}><span className="cited-round">R{citedClue.round}</span><span className={`avatar ${citedClue.color}`}>{citedClue.speaker[0]}</span><span className="cited-speaker">{citedClue.speaker}</span><span className="cited-text">“{citedClue.clue}”</span></div>)}</div>}</div><p className="muted-note">Demo players answer automatically after a short pause.</p></div>}
          {soloPhase === "vote" && <><div className="section-heading final-vote-heading"><p className="eyebrow">Final vote</p><h1>Review every clue.<br /><span>Find the impostor.</span></h1><p>All {soloRounds.length} rounds are complete. The secret word was <strong className="inline-clue">{currentSoloRound.word}</strong>.</p></div><div className="solo-card card-surface final-vote-panel"><div className="clue-board">{soloRounds.map((round, roundIndex) => <div className="round-clue-group" key={`round-${roundIndex}`}><span className="round-clue-label">Round {roundIndex + 1}</span><div className="clue-row"><span className="avatar orange">Y</span><div><strong>You</strong><p>“{soloClueHistory[roundIndex]}”</p></div></div>{round.competitors.map((competitor) => <div className="clue-row" key={`${roundIndex}-${competitor.name}`}><span className={`avatar ${competitor.color}`}>{competitor.name[0]}</span><div><strong>{competitor.name}</strong><p>“{competitor.clue}”</p></div></div>)}</div>)}</div><form className="vote-form" onSubmit={submitVote}><label>Cast your final vote</label><div className="vote-options">{currentSoloRound.competitors.map((competitor) => <button type="button" className={`vote-option ${selectedVote === competitor.name ? "selected" : ""}`} key={competitor.name} onClick={() => setSelectedVote(competitor.name)}><span className={`avatar ${competitor.color}`}>{competitor.name[0]}</span>{competitor.name}<span className="vote-check">{selectedVote === competitor.name ? "✓" : ""}</span></button>)}</div><button className="primary-button full-button" type="submit" disabled={!selectedVote}>Submit final vote <span>→</span></button></form></div></>}
          {soloPhase === "result" && <><div className={`result-banner cinematic-result ${soloWon ? "win" : "lose"}`}><span className="result-icon">{soloWon ? "✓" : "!"}</span><p className="eyebrow">The impostor was {currentSoloRound.impostor}</p><h1>{soloWon ? "Sharp read." : "Good bluff."}</h1><p>{soloWon ? "You caught the impostor and protected the word." : `${currentSoloRound.impostor} slipped through. The room believed the bluff.`}</p></div><div className="solo-card card-surface result-card cinematic-result-panel"><div className="result-word"><span>The secret word</span><strong>{currentSoloRound.word}</strong></div><div className="result-vote"><span>Your vote</span><strong>{selectedVote}</strong></div><div className="result-vote"><span>Match score</span><strong>{soloScore} / {soloRounds.length}</strong></div><button className="primary-button full-button" onClick={soloRound < soloRounds.length ? startNextSoloRound : startSoloDemo}>{soloRound < soloRounds.length ? "Next round" : "Play again"} <span>↗</span></button></div></>}
          <button className="back-button" onClick={() => setScreen("home")}>← Back to home</button>
        </section>
      )}
    </main>
  );
}
