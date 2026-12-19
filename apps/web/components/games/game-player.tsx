"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, RotateCcw, Save, Trophy } from "lucide-react";
import { Alert, Badge, Button, Card, CardContent, buttonVariants } from "@midad/ui";
import type { GameKey } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { saveGameScoreAction } from "@/modules/games/actions";

export const GAME_ROUNDS = 5;
const POINTS_PER_CORRECT = 200;

type QuizQuestion = { prompt: string; options: string[] };

interface CompositionOption {
  key: string;
  label: string;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function hslColor(hue: number, saturation: number, lightness: number): string {
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

interface ColorRound {
  target: string;
  options: string[];
  correctIndex: number;
}

function buildColorRounds(): ColorRound[] {
  return Array.from({ length: GAME_ROUNDS }, () => {
    const hue = Math.floor(Math.random() * 360);
    const saturation = 45 + Math.floor(Math.random() * 40);
    const lightness = 35 + Math.floor(Math.random() * 35);
    const target = hslColor(hue, saturation, lightness);
    const offsets = shuffle([-38, -24, -12, 12, 24, 38]).slice(0, 3);
    const distractors = offsets.map((offset) =>
      hslColor(
        (hue + offset + 360) % 360,
        Math.min(95, Math.max(25, saturation + (offset % 2 === 0 ? 8 : -8))),
        Math.min(85, Math.max(20, lightness + (offset > 0 ? 8 : -8))),
      ),
    );
    const options = shuffle([target, ...distractors]);
    return { target, options, correctIndex: options.indexOf(target) };
  });
}

function buildCompositionRounds(
  options: CompositionOption[],
): Array<{ principle: string; choices: CompositionOption[] }> {
  const rounds: Array<{ principle: string; choices: CompositionOption[] }> = [];
  for (let index = 0; index < GAME_ROUNDS; index += 1) {
    const principle = options[index % options.length]?.key ?? "rule_of_thirds";
    rounds.push({ principle, choices: shuffle(options) });
  }
  return rounds;
}

const SHAPES = ["circle", "square", "triangle"] as const;
type ShapeName = (typeof SHAPES)[number];

interface ShapeRound {
  sequence: ShapeName[];
  answer: ShapeName;
  options: ShapeName[];
}

function buildShapeRounds(): ShapeRound[] {
  const rounds: ShapeRound[] = [];
  for (let index = 0; index < GAME_ROUNDS; index += 1) {
    const base = SHAPES[index % SHAPES.length];
    const second = SHAPES[(index + 1) % SHAPES.length];
    const third = SHAPES[(index + 2) % SHAPES.length];
    const patternMode = index % 3;
    let sequence: ShapeName[];
    let answer: ShapeName;
    if (patternMode === 0) {
      sequence = [base, second, base, second];
      answer = base;
    } else if (patternMode === 1) {
      sequence = [base, second, third, base, second];
      answer = third;
    } else {
      sequence = [base, base, second, second];
      answer = base;
    }
    const options = shuffle(
      Array.from(new Set<ShapeName>([answer, ...SHAPES.filter((s) => s !== answer)])),
    );
    rounds.push({ sequence, answer, options });
  }
  return rounds;
}

function ShapeGlyph({ shape, className }: { shape: ShapeName; className?: string }) {
  if (shape === "circle") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="18" fill="currentColor" />
      </svg>
    );
  }
  if (shape === "square") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect x="7" y="7" width="34" height="34" rx="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <polygon points="24,6 43,41 5,41" fill="currentColor" />
    </svg>
  );
}

function CompositionSketch({ principle }: { principle: string }) {
  return (
    <svg
      viewBox="0 0 320 180"
      className="h-44 w-full rounded-xl border border-[var(--border)] bg-[var(--muted)]"
      role="img"
      aria-label={principle}
    >
      {principle === "rule_of_thirds" ? (
        <>
          <line x1="107" y1="0" x2="107" y2="180" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="213" y1="0" x2="213" y2="180" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="0" y1="60" x2="320" y2="60" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="0" y1="120" x2="320" y2="120" stroke="var(--border-strong)" strokeWidth="1" />
          <circle cx="107" cy="60" r="26" fill="var(--primary)" />
          <rect x="213" y="120" width="50" height="38" fill="var(--art-2)" />
        </>
      ) : null}
      {principle === "symmetry" ? (
        <>
          <line x1="160" y1="0" x2="160" y2="180" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="4 4" />
          <circle cx="110" cy="90" r="36" fill="var(--primary)" />
          <circle cx="210" cy="90" r="36" fill="var(--primary)" />
          <rect x="145" y="40" width="30" height="100" fill="var(--art-2)" opacity="0.5" />
        </>
      ) : null}
      {principle === "golden_ratio" ? (
        <>
          <rect x="10" y="10" width="300" height="160" fill="none" stroke="var(--border-strong)" />
          <line x1="195" y1="10" x2="195" y2="170" stroke="var(--border-strong)" />
          <line x1="10" y1="110" x2="195" y2="110" stroke="var(--border-strong)" />
          <line x1="120" y1="110" x2="120" y2="170" stroke="var(--border-strong)" />
          <rect x="10" y="10" width="185" height="100" fill="var(--primary)" opacity="0.25" />
        </>
      ) : null}
      {principle === "leading_lines" ? (
        <>
          <line x1="10" y1="165" x2="150" y2="70" stroke="var(--primary)" strokeWidth="4" />
          <line x1="310" y1="165" x2="180" y2="70" stroke="var(--primary)" strokeWidth="4" />
          <line x1="50" y1="15" x2="160" y2="65" stroke="var(--border-strong)" strokeWidth="2" />
          <line x1="280" y1="15" x2="172" y2="65" stroke="var(--border-strong)" strokeWidth="2" />
          <circle cx="166" cy="66" r="18" fill="var(--art-2)" />
        </>
      ) : null}
    </svg>
  );
}

export function GamePlayer({
  locale,
  dict,
  gameKey,
  initialBest,
  signedIn,
}: {
  locale: Locale;
  dict: Dictionary;
  gameKey: GameKey;
  initialBest: number | null;
  signedIn: boolean;
}) {
  const router = useRouter();
  const t = dict.games;
  const gameInfo = t.games[gameKey];

  const compositionOptions = useMemo<CompositionOption[]>(
    () =>
      Object.entries(t.compositionGame.options).map(([key, label]) => ({
        key,
        label,
      })),
    [t.compositionGame.options],
  );
  const quizQuestions = useMemo(
    () => t.quiz.questions as QuizQuestion[],
    [t.quiz.questions],
  );

  const [phase, setPhase] = useState<"idle" | "playing" | "results">("idle");
  const [roundIndex, setRoundIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(initialBest);
  const [saveState, setSaveState] = useState<
    { status: "idle" } | { status: "saving" } | { status: "saved" } | { status: "error"; message: string }
  >({ status: "idle" });

  const colorRounds = useMemo(() => buildColorRounds(), []);
  const compositionRounds = useMemo(
    () => buildCompositionRounds(compositionOptions),
    [compositionOptions],
  );
  const shapeRounds = useMemo(() => buildShapeRounds(), []);

  const score = correctCount * POINTS_PER_CORRECT;
  const totalRounds = GAME_ROUNDS;

  function startGame() {
    setPhase("playing");
    setRoundIndex(0);
    setCorrectCount(0);
    setSelectedIndex(null);
    setSaveState({ status: "idle" });
  }

  function answer(index: number, isCorrect: boolean) {
    if (selectedIndex !== null) return;
    setSelectedIndex(index);
    if (isCorrect) setCorrectCount((current) => current + 1);
  }

  function nextRound() {
    if (roundIndex + 1 >= totalRounds) {
      setPhase("results");
      return;
    }
    setRoundIndex((current) => current + 1);
    setSelectedIndex(null);
  }

  async function saveScore() {
    if (!signedIn) return;
    setSaveState({ status: "saving" });
    const result = await saveGameScoreAction(locale, gameKey, score);
    if (!result.ok) {
      setSaveState({ status: "error", message: result.message });
      return;
    }
    setSaveState({ status: "saved" });
    setBest((current) => (current === null || score > current ? score : current));
    router.refresh();
  }

  function currentCorrectIndex(): number {
    if (gameKey === "color_master") {
      return colorRounds[roundIndex]?.correctIndex ?? 0;
    }
    if (gameKey === "composition_challenge") {
      const round = compositionRounds[roundIndex];
      if (!round) return 0;
      return round.choices.findIndex((choice) => choice.key === round.principle);
    }
    if (gameKey === "shape_puzzle") {
      const round = shapeRounds[roundIndex];
      if (!round) return 0;
      return round.options.indexOf(round.answer);
    }
    return 0;
  }

  const correctIndex = currentCorrectIndex();

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-4 px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold">{gameInfo.name}</h2>
              <p className="text-sm leading-7 text-[var(--muted-foreground)]">
                {gameInfo.instruction}
              </p>
            </div>
            <div className="text-end">
              <p className="text-xs text-[var(--muted-foreground)]">{t.yourBest}</p>
              <p className="font-display text-xl font-bold">
                {best !== null ? best : t.noBest}
              </p>
            </div>
          </div>

          {phase === "idle" ? (
            <div className="space-y-3">
              <Alert variant="info">{t.loginHint}</Alert>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={startGame}>
                  {t.play}
                </Button>
                <Link
                  href={`/${locale}/games`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {t.backToGames}
                </Link>
              </div>
            </div>
          ) : null}

          {phase === "playing" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Badge variant="outline">
                  {t.round} {roundIndex + 1} / {totalRounds}
                </Badge>
                <Badge variant="secondary">
                  {correctCount * POINTS_PER_CORRECT} {t.points}
                </Badge>
              </div>

              {gameKey === "color_master" ? (
                <div className="space-y-4">
                  <p className="text-sm font-medium">{t.colorGame.prompt}</p>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="space-y-1 text-center">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {t.colorGame.targetLabel}
                      </p>
                      <div
                        className="size-20 rounded-2xl border border-[var(--border-strong)]"
                        style={{ backgroundColor: colorRounds[roundIndex]?.target }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(colorRounds[roundIndex]?.options ?? []).map((color, index) => (
                        <button
                          key={`${color}-${index}`}
                          type="button"
                          onClick={() => answer(index, index === correctIndex)}
                          disabled={selectedIndex !== null}
                          aria-label={`${t.games[gameKey].name} ${index + 1}`}
                          className={`size-16 rounded-xl border-2 transition-all focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                            selectedIndex === index
                              ? index === correctIndex
                                ? "border-[var(--success)]"
                                : "border-[var(--destructive)]"
                              : "border-[var(--border-strong)] hover:scale-105"
                          } ${selectedIndex !== null && index === correctIndex ? "border-[var(--success)]" : ""}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {gameKey === "composition_challenge" ? (
                <div className="space-y-4">
                  <p className="text-sm font-medium">{t.compositionGame.prompt}</p>
                  <CompositionSketch
                    principle={compositionRounds[roundIndex]?.principle ?? "rule_of_thirds"}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(compositionRounds[roundIndex]?.choices ?? []).map((choice, index) => (
                      <button
                        key={choice.key}
                        type="button"
                        onClick={() => answer(index, index === correctIndex)}
                        disabled={selectedIndex !== null}
                        className={`rounded-xl border px-4 py-3 text-start text-sm font-medium transition-colors ${
                          selectedIndex === index
                            ? index === correctIndex
                              ? "border-[var(--success)] bg-[var(--success-soft)]"
                              : "border-[var(--destructive)] bg-[var(--destructive-soft)]"
                            : "border-[var(--border-strong)] hover:bg-[var(--muted)]"
                        } ${selectedIndex !== null && index === correctIndex ? "border-[var(--success)] bg-[var(--success-soft)]" : ""}`}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {gameKey === "shape_puzzle" ? (
                <div className="space-y-4">
                  <p className="text-sm font-medium">{t.shapeGame.prompt}</p>
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
                    {(shapeRounds[roundIndex]?.sequence ?? []).map((shape, index) => (
                      <span
                        key={`${shape}-${index}`}
                        className="inline-flex size-12 items-center justify-center text-[var(--primary)]"
                      >
                        <ShapeGlyph shape={shape} className="size-10" />
                      </span>
                    ))}
                    <span className="inline-flex size-12 items-center justify-center rounded-lg border-2 border-dashed border-[var(--border-strong)] text-[var(--muted-foreground)]">
                      ?
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {(shapeRounds[roundIndex]?.options ?? []).map((shape, index) => (
                      <button
                        key={`${shape}-${index}`}
                        type="button"
                        onClick={() => answer(index, index === correctIndex)}
                        disabled={selectedIndex !== null}
                        className={`inline-flex size-16 items-center justify-center rounded-xl border transition-colors ${
                          selectedIndex === index
                            ? index === correctIndex
                              ? "border-[var(--success)] bg-[var(--success-soft)]"
                              : "border-[var(--destructive)] bg-[var(--destructive-soft)]"
                            : "border-[var(--border-strong)] hover:bg-[var(--muted)]"
                        } ${selectedIndex !== null && index === correctIndex ? "border-[var(--success)] bg-[var(--success-soft)]" : ""}`}
                      >
                        <ShapeGlyph shape={shape} className="size-9 text-[var(--primary)]" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {gameKey === "art_quiz" ? (
                <div className="space-y-4">
                  <p className="text-base font-semibold">
                    {quizQuestions[roundIndex % quizQuestions.length]?.prompt}
                  </p>
                  <div className="grid gap-2">
                    {(quizQuestions[roundIndex % quizQuestions.length]?.options ?? []).map(
                      (option, index) => (
                        <button
                          key={`${option}-${index}`}
                          type="button"
                          onClick={() => answer(index, index === correctIndex)}
                          disabled={selectedIndex !== null}
                          className={`rounded-xl border px-4 py-3 text-start text-sm font-medium transition-colors ${
                            selectedIndex === index
                              ? index === correctIndex
                                ? "border-[var(--success)] bg-[var(--success-soft)]"
                                : "border-[var(--destructive)] bg-[var(--destructive-soft)]"
                              : "border-[var(--border-strong)] hover:bg-[var(--muted)]"
                          } ${selectedIndex !== null && index === correctIndex ? "border-[var(--success)] bg-[var(--success-soft)]" : ""}`}
                        >
                          {option}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ) : null}

              {selectedIndex !== null ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
                  <p
                    role="status"
                    className={`text-sm font-semibold ${
                      selectedIndex === correctIndex
                        ? "text-[var(--success)]"
                        : "text-[var(--destructive)]"
                    }`}
                  >
                    {selectedIndex === correctIndex ? t.correct : t.wrong}
                  </p>
                  <Button type="button" onClick={nextRound}>
                    {roundIndex + 1 >= totalRounds ? t.finish : t.next}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {phase === "results" ? (
            <div className="space-y-4">
              <Alert variant="success" title={t.resultsTitle}>
                {t.resultsBody}
              </Alert>
              <div className="flex flex-wrap items-center gap-4">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-5 py-4 text-center">
                  <p className="text-xs text-[var(--muted-foreground)]">{t.points}</p>
                  <p className="font-display text-3xl font-bold">{score}</p>
                </div>
                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2">
                    <Trophy className="size-4 text-[var(--warning)]" aria-hidden="true" />
                    {t.yourBest}: {best ?? t.noBest}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.masterHint}
                  </p>
                </div>
              </div>

              {saveState.status === "error" ? (
                <Alert variant="destructive">{saveState.message}</Alert>
              ) : null}
              {saveState.status === "saved" ? (
                <Alert variant="success">{t.scoreSaved}</Alert>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {signedIn ? (
                  <Button
                    type="button"
                    onClick={saveScore}
                    disabled={saveState.status === "saving" || saveState.status === "saved"}
                  >
                    <Save aria-hidden="true" />
                    {saveState.status === "saving" ? t.submitting : t.submitScore}
                  </Button>
                ) : (
                  <Link
                    href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/games/${gameKey}`)}`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    {t.loginToSave}
                  </Link>
                )}
                <Button type="button" variant="outline" onClick={startGame}>
                  <RotateCcw aria-hidden="true" />
                  {t.playAgain}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Alert variant="info">
        <p className="flex items-center gap-2 text-sm">
          <Award className="size-4" aria-hidden="true" />
          {t.achievementHint}
        </p>
      </Alert>
    </div>
  );
}
