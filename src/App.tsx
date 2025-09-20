import React, { useEffect, useMemo, useState } from 'react';

// ===================== Types =====================
type Player = { id: string; name: string };
type Mode = '1v1' | '2v2';

type Match = {
  id: string;
  dateISO: string;
  sessionId: string | null;
  mode: Mode;
  teamAName: string;
  teamBName: string;
  teamAPlayers: string[]; // player ids
  teamBPlayers: string[]; // player ids
  goalsA: number;
  goalsB: number;
  enteredBy: string; // free text or player name
};

type Session = {
  id: string;
  title: string;
  startedAtISO: string;
  endedAtISO: string | null;
  kings: string[]; // 0–2 player ids
  notes?: string;
};

type ThemeKey = 'FCB' | 'BVB';

type DB = {
  theme: ThemeKey;
  players: Player[];
  matches: Match[];
  sessions: Session[];
  currentSessionId: string | null;
};

// ===================== Constants & Utils =====================
const STORAGE_KEY = 'fifa-tracker-v2'; // schema with sessions/kings
const THEMES: Record<ThemeKey, { name: string; classes: string }> = {
  FCB: {
    name: 'FCB München',
    classes:
      '[--bg:254,242,242] [--paper:255,255,255] [--text:15,23,42] [--accent:220,38,38] [--accent2:37,99,235] [--muted:100,116,139]',
  },
  BVB: {
    name: 'BVB Dortmund',
    classes:
      '[--bg:250,250,249] [--paper:255,255,255] [--text:15,23,42] [--accent:234,179,8] [--accent2:24,24,27] [--muted:113,113,122]',
  },
};

function useLocalState<T>(
  initial: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch (e) {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);
  return [state, setState];
}

function cls(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(' ');
}

function uid(): string {
  return (
    Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 6)
  );
}

function nameOf(players: Player[], id: string): string {
  return players.find((p) => p.id === id)?.name || '?';
}

function fmt(x: number): string {
  if (!isFinite(x)) return '-';
  return (Math.round(x * 100) / 100).toFixed(2);
}

// ===================== Root App =====================
export default function App() {
  const [db, setDb] = useLocalState<DB>({
    theme: 'FCB',
    players: [
      { id: uid(), name: 'Alex' },
      { id: uid(), name: 'Ben' },
      { id: uid(), name: 'Chris' },
      { id: uid(), name: 'Dana' },
    ],
    matches: [],
    sessions: [],
    currentSessionId: null,
  });
  const [tab, setTab] = useState<
    'table' | 'session' | 'new' | 'history' | 'stats' | 'settings'
  >('table');

  const themeClass = THEMES[db.theme]?.classes || THEMES.FCB.classes;
  const currentSession =
    db.sessions.find((s) => s.id === db.currentSessionId) || null;

  return (
    <div
      className={cls(
        'min-h-screen p-4 sm:p-6 bg-[rgb(var(--bg))] text-[rgb(var(--text))]',
        themeClass
      )}
      style={{
        fontFamily:
          'Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
      }}
    >
      <div className="max-w-6xl mx-auto">
        <Header
          tab={tab}
          setTab={setTab}
          db={db}
          currentSession={currentSession}
        />
        <div className="mt-4 grid gap-4">
          {tab === 'table' && <Standings db={db} />}
          {tab === 'session' && (
            <SessionManager
              db={db}
              setDb={setDb}
              currentSession={currentSession}
            />
          )}
          {tab === 'new' && (
            <NewMatch db={db} setDb={setDb} currentSession={currentSession} />
          )}
          {tab === 'history' && <History db={db} setDb={setDb} />}
          {tab === 'stats' && <Stats db={db} />}
          {tab === 'settings' && <Settings db={db} setDb={setDb} />}
        </div>
      </div>
    </div>
  );
}

// ===================== Header & Tabs =====================
function Header({
  tab,
  setTab,
  db,
  currentSession,
}: {
  tab: ReturnType<typeof useState>[0];
  setTab: React.Dispatch<
    React.SetStateAction<
      'table' | 'session' | 'new' | 'history' | 'stats' | 'settings'
    >
  >;
  db: DB;
  currentSession: Session | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          FIFA Heim‑Liga
        </h1>
        <p className="text-sm text-[rgb(var(--muted))]">
          Tabelle · Sessions & Könige · {THEMES[db.theme]?.name}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {currentSession ? (
          <span className="text-xs px-2 py-1 rounded-lg bg-[rgb(var(--accent2))] text-white">
            Session aktiv: {currentSession.title}
          </span>
        ) : (
          <span className="text-xs px-2 py-1 rounded-lg border">
            Keine Session aktiv
          </span>
        )}
        <nav className="flex items-center gap-2">
          {(
            [
              ['table', 'Tabelle'],
              ['session', 'Session'],
              ['new', 'Neues Spiel'],
              ['history', 'History'],
              ['stats', 'Statistiken'],
              ['settings', 'Einstellungen'],
            ] as const
          ).map(([k, label]) => (
            <TabButton key={k} active={tab === k} onClick={() => setTab(k)}>
              {label}
            </TabButton>
          ))}
        </nav>
      </div>
    </div>
  );
}

function TabButton({
  active,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={cls(
        'px-3 py-2 rounded-xl text-sm border',
        active
          ? 'bg-[rgb(var(--accent))] border-[rgb(var(--accent))] text-white shadow'
          : 'bg-[rgb(var(--paper))] border-neutral-200 hover:bg-neutral-50'
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// ===================== Standings =====================
function Standings({ db }: { db: DB }) {
  const [scope, setScope] = useState<string>('all'); // all | session:<id>

  const sessionsSorted = [...db.sessions].sort(
    (a, b) =>
      new Date(b.startedAtISO).getTime() - new Date(a.startedAtISO).getTime()
  );

  const filteredMatches = useMemo<Match[]>(() => {
    if (scope === 'all') return db.matches;
    if (scope.startsWith('session:')) {
      const id = scope.split(':')[1];
      return db.matches.filter((m) => m.sessionId === id);
    }
    return db.matches;
  }, [db.matches, scope]);

  const stats = useMemo(
    () => computeStandings(db.players, filteredMatches),
    [db.players, filteredMatches]
  );

  return (
    <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h2 className="text-xl font-semibold">Tabelle</h2>
        <div className="flex items-center gap-2 text-sm">
          <select
            className="px-3 py-2 rounded-xl border border-neutral-300"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="all">Alle Spiele</option>
            {sessionsSorted.map((s) => (
              <option key={s.id} value={`session:${s.id}`}>
                Session: {s.title}
                {s.endedAtISO ? ' (beendet)' : ' (aktiv)'}
              </option>
            ))}
          </select>
          <span className="text-xs text-[rgb(var(--muted))]">
            Fußball-Logik: Sieg 3 · Remis 1 · Niederlage 0
          </span>
        </div>
      </div>

      <TableStats stats={stats} />
    </div>
  );
}

function TableStats({
  stats,
}: {
  stats: Array<ReturnType<typeof computeStandings>[number]>;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left border-b">
            {[
              '#',
              'Spieler',
              'Spiele',
              'S',
              'U',
              'N',
              'Tore',
              'Gegentore',
              '+/−',
              'Pkte',
              'Pkte/Sp',
              'Tore/Sp',
              'Gegent/Sp',
            ].map((h) => (
              <th
                key={h}
                className="py-2 pr-3 font-medium text-[rgb(var(--muted))]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats
            .sort(
              (a, b) =>
                b.points - a.points ||
                b.goalDiff - a.goalDiff ||
                b.goalsFor - a.goalsFor ||
                a.name.localeCompare(b.name)
            )
            .map((p, i) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="py-2 pr-3">{i + 1}</td>
                <td className="py-2 pr-3 font-semibold">{p.name}</td>
                <td className="py-2 pr-3">{p.played}</td>
                <td className="py-2 pr-3">{p.wins}</td>
                <td className="py-2 pr-3">{p.draws}</td>
                <td className="py-2 pr-3">{p.losses}</td>
                <td className="py-2 pr-3">{p.goalsFor}</td>
                <td className="py-2 pr-3">{p.goalsAgainst}</td>
                <td className="py-2 pr-3">{p.goalDiff}</td>
                <td className="py-2 pr-3 font-semibold">{p.points}</td>
                <td className="py-2 pr-3">{fmt(p.pointsPerGame)}</td>
                <td className="py-2 pr-3">{fmt(p.goalsPerGame)}</td>
                <td className="py-2 pr-3">{fmt(p.concededPerGame)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function computeStandings(players: Player[], matches: Match[]) {
  const map = new Map<
    string,
    {
      id: string;
      name: string;
      played: number;
      wins: number;
      draws: number;
      losses: number;
      goalsFor: number;
      goalsAgainst: number;
    }
  >(
    players.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
      },
    ])
  );

  for (const m of matches) {
    const aWon = m.goalsA > m.goalsB;
    const bWon = m.goalsB > m.goalsA;

    for (const pid of m.teamAPlayers) {
      const s = map.get(pid);
      if (!s) continue;
      s.played += 1;
      s.goalsFor += m.goalsA;
      s.goalsAgainst += m.goalsB;
      if (aWon) s.wins += 1;
      else if (bWon) s.losses += 1;
      else s.draws += 1;
    }
    for (const pid of m.teamBPlayers) {
      const s = map.get(pid);
      if (!s) continue;
      s.played += 1;
      s.goalsFor += m.goalsB;
      s.goalsAgainst += m.goalsA;
      if (bWon) s.wins += 1;
      else if (aWon) s.losses += 1;
      else s.draws += 1;
    }
  }

  return Array.from(map.values()).map((s) => {
    const points = s.wins * 3 + s.draws;
    const goalDiff = s.goalsFor - s.goalsAgainst;
    return {
      ...s,
      points,
      goalDiff,
      pointsPerGame: s.played ? points / s.played : Number.NaN,
      goalsPerGame: s.played ? s.goalsFor / s.played : Number.NaN,
      concededPerGame: s.played ? s.goalsAgainst / s.played : Number.NaN,
    };
  });
}

// ===================== Session Manager =====================
function SessionManager({
  db,
  setDb,
  currentSession,
}: {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  currentSession: Session | null;
}) {
  const [title, setTitle] = useState<string>(() =>
    new Date().toLocaleDateString()
  );
  const [notes, setNotes] = useState<string>('');

  function startSession() {
    const s: Session = {
      id: uid(),
      title: title || new Date().toLocaleDateString(),
      startedAtISO: new Date().toISOString(),
      endedAtISO: null,
      kings: [],
      notes: notes.trim() || undefined,
    };
    setDb((prev) => ({
      ...prev,
      sessions: [s, ...prev.sessions],
      currentSessionId: s.id,
    }));
  }

  function endSession() {
    if (!currentSession) return;
    const who = pickKingsDialog(db.players); // returns string[] or null
    if (who === null) return;
    setDb((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === currentSession.id
          ? { ...s, endedAtISO: new Date().toISOString(), kings: who }
          : s
      ),
      currentSessionId: null,
    }));
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">Session verwalten</h3>
        {currentSession ? (
          <div className="space-y-3 text-sm">
            <div>
              Aktive Session: <b>{currentSession.title}</b>
              <div className="text-[rgb(var(--muted))]">
                gestartet am{' '}
                {new Date(currentSession.startedAtISO).toLocaleString()}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={endSession}
                className="px-3 py-2 rounded-xl bg-[rgb(var(--accent))] text-white"
              >
                Session beenden & Könige festlegen
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <label>
              <div className="mb-1">Titel</div>
              <input
                className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. FIFA‑Abend 20.09."
              />
            </label>
            <label>
              <div className="mb-1">Notizen (optional)</div>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Best of 5, Hausregeln …"
              />
            </label>
            <div className="flex justify-end">
              <button
                onClick={startSession}
                className="px-4 py-2 rounded-xl bg-[rgb(var(--accent2))] text-white"
              >
                Session starten
              </button>
            </div>
          </div>
        )}
      </div>

      <SessionList db={db} setDb={setDb} />
    </div>
  );
}

function SessionList({
  db,
  setDb,
}: {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
}) {
  function reopen(id: string) {
    setDb((prev) => ({ ...prev, currentSessionId: id }));
  }
  function clearKings(id: string) {
    setDb((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === id ? { ...s, kings: [] } : s
      ),
    }));
  }
  const sessions = [...db.sessions].sort(
    (a, b) =>
      new Date(b.startedAtISO).getTime() - new Date(a.startedAtISO).getTime()
  );

  return (
    <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
      <h3 className="text-lg font-semibold mb-3">Alle Sessions</h3>
      {sessions.length === 0 ? (
        <div className="text-sm text-[rgb(var(--muted))]">
          Noch keine Sessions.
        </div>
      ) : (
        <ul className="divide-y">
          {sessions.map((s) => (
            <li
              key={s.id}
              className="py-3 flex items-start justify-between gap-3 text-sm"
            >
              <div>
                <div className="font-semibold">{s.title}</div>
                <div className="text-[rgb(var(--muted))]">
                  {new Date(s.startedAtISO).toLocaleString()} –{' '}
                  {s.endedAtISO
                    ? new Date(s.endedAtISO).toLocaleString()
                    : 'läuft'}
                </div>
                {s.kings?.length ? (
                  <div>
                    König(e):{' '}
                    <b>
                      {s.kings.map((id) => nameOf(db.players, id)).join(' & ')}
                    </b>
                  </div>
                ) : (
                  <div className="opacity-70">Keine Könige festgelegt</div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!s.endedAtISO && (
                  <button
                    onClick={() => reopen(s.id)}
                    className="px-2 py-1 rounded-lg border hover:bg-neutral-50"
                  >
                    Öffnen
                  </button>
                )}
                {s.kings?.length > 0 && (
                  <button
                    onClick={() => clearKings(s.id)}
                    className="px-2 py-1 rounded-lg border hover:bg-neutral-50"
                  >
                    Könige löschen
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function pickKingsDialog(players: Player[]): string[] | null {
  const names = players.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
  const ans = prompt(
    `Könige auswählen (Komma-getrennte Nummern, max. 2)\n${names}\nBeispiel: 1,3 oder nur 2`,
    ''
  );
  if (ans === null) return null;
  const idx = ans
    .split(',')
    .map((s) => parseInt(s.trim(), 10) - 1)
    .filter((n) => !isNaN(n) && n >= 0 && n < players.length)
    .slice(0, 2);
  const ids = [...new Set(idx.map((i) => players[i].id))];
  return ids;
}

// ===================== New Match =====================
function NewMatch({
  db,
  setDb,
  currentSession,
}: {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  currentSession: Session | null;
}) {
  const [mode, setMode] = useState<Mode>('1v1');
  const [teamAPlayers, setTeamAPlayers] = useState<string[]>([]);
  const [teamBPlayers, setTeamBPlayers] = useState<string[]>([]);
  const [teamAName, setTeamAName] = useState<string>('');
  const [teamBName, setTeamBName] = useState<string>('');
  const [goalsA, setGoalsA] = useState<number>(0);
  const [goalsB, setGoalsB] = useState<number>(0);
  const [enteredBy, setEnteredBy] = useState<string>('');
  const [date, setDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 16)
  );

  useEffect(() => {
    setTeamAPlayers([]);
    setTeamBPlayers([]);
  }, [mode]);

  const canSave = useMemo<boolean>(() => {
    const nA = teamAPlayers.length;
    const nB = teamBPlayers.length;
    if (mode === '1v1' && (nA !== 1 || nB !== 1)) return false;
    if (mode === '2v2' && (nA !== 2 || nB !== 2)) return false;
    if (new Set([...teamAPlayers, ...teamBPlayers]).size !== nA + nB)
      return false;
    return true;
  }, [mode, teamAPlayers, teamBPlayers]);

  function addMatch() {
    const match: Match = {
      id: uid(),
      dateISO: new Date(date).toISOString(),
      sessionId: currentSession?.id || null,
      mode,
      teamAName: teamAName || 'Team A',
      teamBName: teamBName || 'Team B',
      teamAPlayers,
      teamBPlayers,
      goalsA: Number(goalsA),
      goalsB: Number(goalsB),
      enteredBy: enteredBy || 'Unbekannt',
    };
    setDb((prev) => ({ ...prev, matches: [match, ...prev.matches] }));
    setTeamAPlayers([]);
    setTeamBPlayers([]);
    setTeamAName('');
    setTeamBName('');
    setGoalsA(0);
    setGoalsB(0);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">
          Spiel anlegen{' '}
          {currentSession ? (
            <span className="text-xs ml-2 px-2 py-1 rounded bg-[rgb(var(--accent2))] text-white">
              in Session: {currentSession.title}
            </span>
          ) : null}
        </h3>

        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { key: '1v1' as Mode, label: '1 vs 1' },
            { key: '2v2' as Mode, label: '2 vs 2' },
          ].map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              type="button"
              className={cls(
                'px-3 py-1.5 rounded-xl border text-sm',
                mode === m.key
                  ? 'bg-[rgb(var(--accent2))] text-white border-[rgb(var(--accent2))]'
                  : 'bg-white border-neutral-300 hover:bg-neutral-50'
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm mb-1">Team A – Name</label>
            <input
              value={teamAName}
              onChange={(e) => setTeamAName(e.target.value)}
              placeholder="z. B. Bayern"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">Team B – Name</label>
            <input
              value={teamBName}
              onChange={(e) => setTeamBName(e.target.value)}
              placeholder="z. B. Dortmund"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">Datum/Zeit</label>
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block text-sm mb-1">Eingetragen von</label>
            <SelectOrInput
              players={db.players}
              value={enteredBy}
              onChange={setEnteredBy}
              placeholder="Name"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4">
          <TeamPicker
            title="Team A – Spieler"
            players={db.players}
            value={teamAPlayers}
            onChange={setTeamAPlayers}
            max={mode === '1v1' ? 1 : 2}
          />
          <TeamPicker
            title="Team B – Spieler"
            players={db.players}
            value={teamBPlayers}
            onChange={setTeamBPlayers}
            max={mode === '1v1' ? 1 : 2}
          />
        </div>

        <div className="flex items-center gap-3 mt-4">
          <NumberInput label="Tore A" value={goalsA} setValue={setGoalsA} />
          <span className="opacity-60">:</span>
          <NumberInput label="Tore B" value={goalsB} setValue={setGoalsB} />
        </div>

        <div className="flex justify-end mt-4">
          <button
            disabled={!canSave}
            onClick={addMatch}
            className={cls(
              'px-4 py-2 rounded-xl text-white',
              canSave
                ? 'bg-[rgb(var(--accent))]'
                : 'bg-neutral-300 cursor-not-allowed'
            )}
          >
            Speichern
          </button>
        </div>
      </div>

      <QuickPreview
        db={db}
        teamAPlayers={teamAPlayers}
        teamBPlayers={teamBPlayers}
        goalsA={goalsA}
        goalsB={goalsB}
        teamAName={teamAName}
        teamBName={teamBName}
        mode={mode}
      />
    </div>
  );
}

function NumberInput({
  label,
  value,
  setValue,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
}) {
  return (
    <label className="text-sm">
      <div className="mb-1">{label}</div>
      <input
        type="number"
        value={value}
        onChange={(e) => setValue(parseInt(e.target.value || '0', 10))}
        className="w-24 px-3 py-2 rounded-xl border border-neutral-300"
        min={0}
      />
    </label>
  );
}

function TeamPicker({
  title,
  players,
  value,
  onChange,
  max,
}: {
  title: string;
  players: Player[];
  value: string[];
  onChange: (ids: string[]) => void;
  max: number;
}) {
  function toggle(id: string) {
    const has = value.includes(id);
    if (has) onChange(value.filter((x) => x !== id));
    else if (value.length < max) onChange([...value, id]);
  }
  return (
    <div>
      <div className="text-sm font-semibold mb-2">
        {title} <span className="text-[rgb(var(--muted))]">(max. {max})</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {players.map((p) => (
          <button
            type="button"
            key={p.id}
            onClick={() => toggle(p.id)}
            className={cls(
              'px-3 py-1.5 rounded-xl border text-sm',
              value.includes(p.id)
                ? 'bg-[rgb(var(--accent))] border-[rgb(var(--accent))] text-white'
                : 'bg-white border-neutral-300 hover:bg-neutral-50'
            )}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function SelectOrInput({
  players,
  value,
  onChange,
  placeholder,
}: {
  players: Player[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [mode, setMode] = useState<'select' | 'manual'>('select');
  return (
    <div className="flex gap-2">
      <select
        className="flex-1 px-3 py-2 rounded-xl border border-neutral-300"
        value={mode === 'select' ? value : ''}
        onChange={(e) => {
          const v = e.target.value;
          if (v === '__manual__') setMode('manual');
          else onChange(v);
        }}
      >
        <option value="">– auswählen –</option>
        {players.map((p) => (
          <option key={p.id} value={p.name}>
            {p.name}
          </option>
        ))}
        <option value="__manual__">Andere…</option>
      </select>
      {mode === 'manual' && (
        <input
          className="flex-1 px-3 py-2 rounded-xl border border-neutral-300"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function QuickPreview({
  db,
  mode,
  teamAPlayers,
  teamBPlayers,
  goalsA,
  goalsB,
  teamAName,
  teamBName,
}: {
  db: DB;
  mode: Mode;
  teamAPlayers: string[];
  teamBPlayers: string[];
  goalsA: number;
  goalsB: number;
  teamAName: string;
  teamBName: string;
}) {
  function names(ids: string[]) {
    return ids.map((id) => nameOf(db.players, id)).join(' & ');
  }
  return (
    <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
      <h3 className="text-lg font-semibold mb-3">Vorschau</h3>
      <div className="text-sm grid gap-1">
        <div>
          Modus: <b>{mode}</b>
        </div>
        <div>
          Teams: <b>{teamAName || 'Team A'}</b> vs{' '}
          <b>{teamBName || 'Team B'}</b>
        </div>
        <div>
          Spieler: <b>{names(teamAPlayers) || '—'}</b> vs{' '}
          <b>{names(teamBPlayers) || '—'}</b>
        </div>
        <div>
          Ergebnis: <b>{goalsA}</b> : <b>{goalsB}</b>
        </div>
      </div>
    </div>
  );
}

// ===================== History =====================
function History({
  db,
  setDb,
}: {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
}) {
  function playerNames(ids: string[]) {
    return ids.map((id) => nameOf(db.players, id)).join(' & ');
  }
  function remove(id: string) {
    if (!confirm('Eintrag wirklich löschen?')) return;
    setDb((prev) => ({
      ...prev,
      matches: prev.matches.filter((m) => m.id !== id),
    }));
  }
  const list = [...db.matches].sort(
    (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
  );
  return (
    <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold">History</h3>
        <span className="text-xs text-[rgb(var(--muted))]">
          zeigt, wer was eingetragen hat
        </span>
      </div>
      {list.length === 0 ? (
        <div className="text-sm text-[rgb(var(--muted))]">
          Noch keine Spiele – tragt das erste ein!
        </div>
      ) : (
        <ul className="divide-y">
          {list.map((m) => (
            <li
              key={m.id}
              className="py-3 flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-sm">
                  <b>{new Date(m.dateISO).toLocaleString()}</b>
                  {m.sessionId && (
                    <span className="ml-2 px-2 py-0.5 text-xs rounded bg-neutral-100 border">
                      Session:{' '}
                      {db.sessions.find((s) => s.id === m.sessionId)?.title ||
                        m.sessionId}
                    </span>
                  )}
                  <span className="opacity-70 ml-2">{m.mode}</span>
                </div>
                <div className="text-sm">
                  <b>{m.teamAName}</b> ({playerNames(m.teamAPlayers)}){' '}
                  <span className="font-semibold">{m.goalsA}</span> :{' '}
                  <span className="font-semibold">{m.goalsB}</span>{' '}
                  <b>{m.teamBName}</b> ({playerNames(m.teamBPlayers)})
                </div>
                <div className="text-xs text-[rgb(var(--muted))]">
                  eingetragen von: {m.enteredBy}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => remove(m.id)}
                  className="px-2 py-1 rounded-lg border text-xs hover:bg-neutral-50"
                >
                  Löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ===================== Stats (Kings, Streaks, Win Rate) =====================
function Stats({ db }: { db: DB }) {
  const sessions = [...db.sessions].sort(
    (a, b) =>
      new Date(a.startedAtISO).getTime() - new Date(b.startedAtISO).getTime()
  );

  const sessionParticipation = new Map<string, Set<string>>();
  for (const s of sessions) sessionParticipation.set(s.id, new Set());
  for (const m of db.matches) {
    if (!m.sessionId) continue;
    const set = sessionParticipation.get(m.sessionId);
    if (!set) continue;
    for (const pid of [...m.teamAPlayers, ...m.teamBPlayers]) set.add(pid);
  }

  const kingWins = new Map<string, number>();
  for (const s of sessions)
    for (const pid of s.kings || [])
      kingWins.set(pid, (kingWins.get(pid) || 0) + 1);

  const sessionWinRate = db.players.map((p) => {
    let participated = 0;
    for (const s of sessions)
      if (sessionParticipation.get(s.id)?.has(p.id)) participated += 1;
    const wins = kingWins.get(p.id) || 0;
    const rate = participated ? wins / participated : Number.NaN;
    return { id: p.id, name: p.name, wins, participated, rate };
  });

  const streaks = longestKingStreaks(sessions, db.players);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">
          Meiste Session‑Siege (Könige)
        </h3>
        <RankList
          rows={db.players.map((p) => ({
            id: p.id,
            name: p.name,
            value: kingWins.get(p.id) || 0,
          }))}
          valueLabel={(v) => `${v}`}
          emptyText="Noch keine Könige vergeben."
        />
      </div>

      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">
          Längste König‑Serie (aufeinanderfolgende Sessions)
        </h3>
        <RankList
          rows={streaks}
          valueLabel={(v) => `${v} in Folge`}
          emptyText="Noch keine Serien."
        />
      </div>

      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4 md:col-span-2">
        <h3 className="text-lg font-semibold mb-3">Session‑Siegquote</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b">
                {['#', 'Spieler', 'Sessions', 'Siege', 'Quote'].map((h) => (
                  <th
                    key={h}
                    className="py-2 pr-3 font-medium text-[rgb(var(--muted))]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessionWinRate
                .sort(
                  (a, b) =>
                    (b.rate || 0) - (a.rate || 0) ||
                    b.wins - a.wins ||
                    a.name.localeCompare(b.name)
                )
                .map((r, i) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-3">{i + 1}</td>
                    <td className="py-2 pr-3 font-semibold">{r.name}</td>
                    <td className="py-2 pr-3">{r.participated}</td>
                    <td className="py-2 pr-3">{r.wins}</td>
                    <td className="py-2 pr-3">
                      {isFinite(r.rate)
                        ? (Math.round(r.rate * 10000) / 100).toFixed(2) + '%'
                        : '-'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RankList({
  rows,
  valueLabel,
  emptyText,
}: {
  rows: { id: string; name: string; value: number }[];
  valueLabel: (v: number) => string;
  emptyText: string;
}) {
  const sorted = [...rows].sort(
    (a, b) => (b.value || 0) - (a.value || 0) || a.name.localeCompare(b.name)
  );
  return (
    <div>
      {sorted.every((r) => !r.value) ? (
        <div className="text-sm text-[rgb(var(--muted))]">{emptyText}</div>
      ) : (
        <ul className="divide-y">
          {sorted.map((r, i) => (
            <li key={r.id} className="py-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-6 text-right">{i + 1}</span>
                <span className="font-semibold">{r.name}</span>
              </div>
              <div className="text-sm">{valueLabel(r.value || 0)}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function longestKingStreaks(sessions: Session[], players: Player[]) {
  const ids = players.map((p) => p.id);
  const streak: Record<string, number> = Object.fromEntries(
    ids.map((id) => [id, 0])
  );
  const best: Record<string, number> = Object.fromEntries(
    ids.map((id) => [id, 0])
  );
  for (const s of sessions) {
    const set = new Set(s.kings || []);
    for (const id of ids) {
      if (set.has(id)) streak[id] += 1;
      else streak[id] = 0;
      if (streak[id] > best[id]) best[id] = streak[id];
    }
  }
  return players.map((p) => ({
    id: p.id,
    name: p.name,
    value: best[p.id] || 0,
  }));
}

// ===================== Settings =====================
function Settings({
  db,
  setDb,
}: {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
}) {
  const [name, setName] = useState<string>('');

  function addPlayer() {
    const n = name.trim();
    if (!n) return;
    setDb((prev) => ({
      ...prev,
      players: [...prev.players, { id: uid(), name: n }],
    }));
    setName('');
  }

  function rename(id: string, newName: string) {
    setDb((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === id ? { ...p, name: newName } : p
      ),
    }));
  }

  function remove(id: string) {
    if (
      !confirm(
        'Spieler wirklich entfernen? (Ältere Spiele bleiben unverändert)'
      )
    )
      return;
    setDb((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== id),
    }));
  }

  function clearAll() {
    if (!confirm('Alle Daten löschen? (unwiderruflich)')) return;
    setDb({
      theme: db.theme,
      players: [],
      matches: [],
      sessions: [],
      currentSessionId: null,
    });
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">Spieler</h3>
        <div className="flex gap-2 mb-3">
          <input
            className="flex-1 px-3 py-2 rounded-xl border border-neutral-300"
            placeholder="Neuer Spieler"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            onClick={addPlayer}
            className="px-3 py-2 rounded-xl bg-[rgb(var(--accent))] text-white"
          >
            Hinzufügen
          </button>
        </div>
        <ul className="space-y-2">
          {db.players.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <input
                className="flex-1 px-3 py-2 rounded-xl border border-neutral-300"
                value={p.name}
                onChange={(e) => rename(p.id, e.target.value)}
              />
              <button
                onClick={() => remove(p.id)}
                className="px-2 py-1 rounded-lg border text-xs hover:bg-neutral-50"
              >
                Entfernen
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-[rgb(var(--paper))] rounded-2xl shadow border border-neutral-200 p-4">
        <h3 className="text-lg font-semibold mb-3">Theme & Daten</h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {(
            Object.entries(THEMES) as [
              ThemeKey,
              { name: string; classes: string }
            ][]
          ).map(([k, t]) => (
            <button
              key={k}
              onClick={() => setDb((prev) => ({ ...prev, theme: k }))}
              className={cls(
                'px-3 py-2 rounded-xl border text-sm',
                db.theme === k
                  ? 'bg-[rgb(var(--accent))] border-[rgb(var(--accent))] text-white'
                  : 'bg-white border-neutral-300 hover:bg-neutral-50'
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <ExportButton db={db} />
          <ImportButton setDb={setDb} keepTheme={db.theme} />
          <button
            onClick={clearAll}
            className="px-3 py-2 rounded-xl border hover:bg-neutral-50"
          >
            Alle Daten löschen
          </button>
        </div>
      </div>
    </div>
  );
}

function ExportButton({ db }: { db: DB }) {
  function download() {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fifa-tracker.json';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button
      onClick={download}
      className="px-3 py-2 rounded-xl border hover:bg-neutral-50"
    >
      Export
    </button>
  );
}

function ImportButton({
  setDb,
  keepTheme,
}: {
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  keepTheme: ThemeKey;
}) {
  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as DB;
        setDb({ ...data, theme: keepTheme || data.theme || 'FCB' });
      } catch {
        alert('Ungültige Datei');
      }
    };
    reader.readAsText(file);
  }
  return (
    <label className="px-3 py-2 rounded-xl border hover:bg-neutral-50 cursor-pointer">
      Import
      <input
        type="file"
        accept="application/json"
        className="hidden"
        onChange={onPick}
      />
    </label>
  );
}
