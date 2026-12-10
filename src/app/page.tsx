"use client";

import { FormEvent, useState } from "react";

type Screen = "home" | "lobby" | "round" | "solo";
type SoloPhase = "clue" | "vote" | "result";

const players = [
  { name: "Camille", status: "Prêt", color: "mint" },
  { name: "Noah", status: "Prêt", color: "blue" },
  { name: "Toi", status: "En attente", color: "orange" },
];

const soloCompetitors = [
  { name: "Mina", color: "mint", clue: "Warm and quiet" },
  { name: "Jae", color: "blue", clue: "You find it on a desk" },
  { name: "Sora", color: "orange", clue: "It glows at night" },
];

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [roomCode, setRoomCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [submittedClue, setSubmittedClue] = useState(false);
  const [clue, setClue] = useState("");
  const [soloPhase, setSoloPhase] = useState<SoloPhase>("clue");
  const [soloClue, setSoloClue] = useState("");
  const [selectedVote, setSelectedVote] = useState("");
  const [soloWon, setSoloWon] = useState(false);

  function createRoom() {
    setRoomCode("K7M2Q");
    setScreen("lobby");
  }

  function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (roomCode.trim().length >= 4 && playerName.trim()) {
      setRoomCode(roomCode.trim().toUpperCase());
      setScreen("lobby");
    }
  }

  function submitClue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (clue.trim()) setSubmittedClue(true);
  }

  function startSoloDemo() {
    setSoloPhase("clue");
    setSoloClue("");
    setSelectedVote("");
    setSoloWon(false);
    setScreen("solo");
  }

  function submitSoloClue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (soloClue.trim()) setSoloPhase("vote");
  }

  function submitVote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedVote) {
      setSoloWon(selectedVote === "Jae");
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

      {screen === "home" && (
        <section className="home-grid page-width">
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
        <section className="centered-page page-width"><div className="section-heading"><p className="eyebrow">Private room</p><h1>The calm before the bluff.</h1><p>Share this code with your players.</p></div><div className="room-code">{roomCode || "K7M2Q"}</div><div className="lobby-card card-surface"><div className="lobby-header"><span>Players connected</span><strong>{players.length} / 6</strong></div><div className="player-list">{players.map((player) => <div className="player-row" key={player.name}><span className={`avatar ${player.color}`}>{player.name === "Toi" ? "T" : player.name[0]}</span><span>{player.name === "Toi" ? "You" : player.name}{player.name === "Toi" && <small> (you)</small>}</span><em>{player.name === "Toi" ? "Waiting" : "Ready"}</em></div>)}</div><button className="primary-button full-button" onClick={() => setScreen("round")}>Start the round <span>→</span></button><p className="muted-note">Waiting for at least 3 players · local preview</p></div><button className="back-button" onClick={() => setScreen("home")}>← Back to home</button></section>
      )}

      {screen === "round" && (
        <section className="centered-page page-width round-page"><div className="round-meta"><span className="round-badge">Round 1 / 1</span><span>02:41 remaining</span></div><div className="section-heading"><p className="eyebrow">Your turn</p><h1>Give a clue.<br /><span>Not too obvious.</span></h1><p>Help the other players guess the word without exposing the impostor.</p></div><form className="clue-card card-surface" onSubmit={submitClue}><label htmlFor="clue">Your clue</label><input id="clue" autoFocus value={clue} onChange={(event) => setClue(event.target.value)} placeholder="One word…" maxLength={32} /><button className="primary-button full-button" type="submit">Submit my clue <span>→</span></button>{submittedClue && <p className="success-note">Clue submitted. The other players are thinking…</p>}</form><div className="round-footer"><span><i className="feature-dot mint-dot" />You are an innocent</span><button className="back-button" onClick={() => setScreen("lobby")}>Leave the round</button></div></section>
      )}

      {screen === "solo" && (
        <section className="centered-page page-width solo-page">
          <div className="round-meta"><span className="round-badge">Solo demo · Round 1</span><span>Local bots</span></div>
          {soloPhase === "clue" && <><div className="section-heading"><p className="eyebrow">You are an innocent</p><h1>Your secret word is<br /><span>Lantern.</span></h1><p>Give a clue that helps the innocents, but does not make the word too obvious.</p></div><form className="clue-card card-surface" onSubmit={submitSoloClue}><label htmlFor="solo-clue">Your clue</label><input id="solo-clue" autoFocus value={soloClue} onChange={(event) => setSoloClue(event.target.value)} placeholder="One or two words…" maxLength={32} /><button className="primary-button full-button" type="submit">Lock in my clue <span>→</span></button><p className="muted-note">Three fictional competitors are playing with you.</p></form></>}
          {soloPhase === "vote" && <><div className="section-heading"><p className="eyebrow">Find the impostor</p><h1>Whose clue feels<br /><span>off?</span></h1><p>Your clue: <strong className="inline-clue">“{soloClue}”</strong></p></div><div className="solo-card card-surface"><div className="clue-board"><div className="clue-row"><span className="avatar orange">Y</span><div><strong>You</strong><p>“{soloClue}”</p></div></div>{soloCompetitors.map((competitor) => <div className="clue-row" key={competitor.name}><span className={`avatar ${competitor.color}`}>{competitor.name[0]}</span><div><strong>{competitor.name}</strong><p>“{competitor.clue}”</p></div></div>)}</div><form className="vote-form" onSubmit={submitVote}><label>Cast your vote</label><div className="vote-options">{soloCompetitors.map((competitor) => <button type="button" className={`vote-option ${selectedVote === competitor.name ? "selected" : ""}`} key={competitor.name} onClick={() => setSelectedVote(competitor.name)}><span className={`avatar ${competitor.color}`}>{competitor.name[0]}</span>{competitor.name}<span className="vote-check">{selectedVote === competitor.name ? "✓" : ""}</span></button>)}</div><button className="primary-button full-button" type="submit" disabled={!selectedVote}>Submit my vote <span>→</span></button></form></div></>}
          {soloPhase === "result" && <><div className={`result-banner ${soloWon ? "win" : "lose"}`}><span className="result-icon">{soloWon ? "✓" : "!"}</span><p className="eyebrow">The impostor was Jae</p><h1>{soloWon ? "Sharp read." : "Good bluff."}</h1><p>{soloWon ? "You caught the impostor and protected the word." : "Jae slipped through. The room believed the bluff."}</p></div><div className="solo-card card-surface result-card"><div className="result-word"><span>The secret word</span><strong>Lantern</strong></div><div className="result-vote"><span>Your vote</span><strong>{selectedVote}</strong></div><button className="primary-button full-button" onClick={startSoloDemo}>Play again <span>↗</span></button></div></>}
          <button className="back-button" onClick={() => setScreen("home")}>← Back to home</button>
        </section>
      )}
    </main>
  );
}
