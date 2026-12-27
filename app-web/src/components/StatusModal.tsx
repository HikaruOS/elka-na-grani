import type { GameResult } from '../game/types';
import { Play, RotateCcw, Home, Sparkles } from 'lucide-react';

interface StatusModalProps {
  kind: 'paused' | 'gameover';
  result?: GameResult | null;
  onResume?: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

function getOutcomeTitle(res: GameResult): string {
  switch (res.reason) {
    case 'star_lit':
      return 'Звезда зажглась!';
    case 'tree_toppled':
      return 'Ёлка рухнула!';
    case 'time_up':
      return 'Куранты пробили!';
    case 'versus_ruby':
      return 'Победа Рубиновой команды!';
    case 'versus_teal':
      return 'Победа Бирюзовой команды!';
    case 'versus_draw':
      return 'Новогодняя ничья!';
  }
}

function getOutcomeSubtitle(res: GameResult): string {
  switch (res.reason) {
    case 'star_lit':
      return 'Гирлянда выдержала, ёлка устояла — с Новым годом!';
    case 'tree_toppled':
      return 'Слишком большой крен. В следующий раз балансируйте с разных сторон!';
    case 'time_up':
      return 'Немного не хватило до полуночи. Попробуйте поймать мандаринки для скорости.';
    case 'versus_ruby':
      return 'Рубиновая гирлянда первой замкнула цепь!';
    case 'versus_teal':
      return 'Бирюзовая гирлянда переиграла соперников!';
    case 'versus_draw':
      return 'Обе команды набрали равный заряд к бою курантов.';
  }
}

export function StatusModal({ kind, result, onResume, onRestart, onMenu }: StatusModalProps) {
  if (kind === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-5 bg-[#050d0a]/78">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Пауза"
          className="ornament-frame w-full max-w-sm rounded-2xl p-6 text-center space-y-5"
        >
          <div>
            <h2 className="font-display text-4xl font-bold text-[#F5ECD7]">Пауза</h2>
            <p className="mt-1 text-sm text-[#BFB7A2]">Куранты ждут вашей команды.</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="brass-btn w-full py-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Продолжить</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="pine-btn w-full py-3 rounded-lg font-semibold text-sm flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-[#E0B662]" />
              <span>Начать заново</span>
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="pine-btn w-full py-3 rounded-lg font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4 text-[#E0B662]" />
              <span>В меню</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-5 bg-[#050d0a]/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={getOutcomeTitle(result)}
        className="ornament-frame w-full max-w-md rounded-2xl p-6 sm:p-7 text-center space-y-5"
      >
        <div className="space-y-1.5">
          {result.victory && (
            <div className="inline-flex items-center justify-center text-[#F2D594] mb-1">
              <Sparkles className="w-6 h-6" />
            </div>
          )}
          <h2 className="font-display text-4xl font-bold text-[#F5ECD7]">{getOutcomeTitle(result)}</h2>
          <p className="text-sm text-[#BFB7A2]">{getOutcomeSubtitle(result)}</p>
        </div>

        {/* 3 crisp tabular-nums stat tiles */}
        <div className="grid grid-cols-3 gap-2.5 border-y border-[#E0B662]/18 py-4">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#B8AE98]">Счёт</span>
            <span className="mt-1 font-mono text-xl font-bold text-[#F2D594] tabular-nums">{result.score}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#B8AE98]">Узлы</span>
            <span className="mt-1 font-mono text-xl font-bold text-[#F5ECD7] tabular-nums">
              {result.junctionsLit}/{result.totalJunctions}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#B8AE98]">Целые шары</span>
            <span className="mt-1 font-mono text-xl font-bold text-[#F5ECD7] tabular-nums">
              {result.intactOrnaments}/{result.totalOrnaments}
            </span>
          </div>
        </div>

        <div className="text-xs text-[#C7BFA9] tabular-nums">
          Рекорд: {result.bestScore} · Время: {result.clearTime.toFixed(1)} с · Макс. крен: {result.maxTiltDeg}°
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="brass-btn flex-1 py-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Сыграть ещё</span>
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="pine-btn flex-1 py-3 rounded-lg font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4 text-[#E0B662]" />
            <span>В меню</span>
          </button>
        </div>
      </div>
    </div>
  );
}
