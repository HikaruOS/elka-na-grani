import { useEffect, useState } from 'react';
import { CHARACTER_CATALOG, type CameraPreset, type HudSnapshot } from '../game/types';
import {
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Zap,
  Sparkles,
  Camera,
  CheckCircle2,
  Smartphone,
  Gamepad2,
  RotateCw,
} from 'lucide-react';

interface GameHUDProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onCycleCamera: () => void;
  onInteract: () => void;
  onFireCork: () => void;
  onTurnLook: (deltaYawRad: number) => void;
  onTouchControl: (
    control: 'left' | 'right' | 'up' | 'down' | 'jumpHeld' | 'jumpPressed' | 'interactPressed' | 'corkPressed',
    active: boolean
  ) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const CAMERA_LABEL: Record<CameraPreset, string> = {
  firstPerson: '1-е лицо',
  classic: '3-е лицо',
  panoramic: 'Панорама',
  close: 'Ближе',
};

export function GameHUD({
  hud,
  onToggleMute,
  onPause,
  onRestart,
  onCycleCamera,
  onInteract,
  onFireCork,
  onTurnLook,
  onTouchControl,
}: GameHUDProps) {
  const [showDpadManual, setShowDpadManual] = useState(false);
  const [isTouchOrCompact, setIsTouchOrCompact] = useState(false);

  useEffect(() => {
    const update = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const compact = window.innerWidth < 960 || window.innerHeight < 540;
      setIsTouchOrCompact(coarse || compact);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const showDpad = showDpadManual || isTouchOrCompact;

  const tiltMag = Math.min(34, Math.max(0, hud.treeAngleDeg));
  const danger = tiltMag >= 20;
  const urgentClock = hud.timeRemaining <= 15;
  const isFP = hud.cameraPreset === 'firstPerson';

  // 2-axis bubble indicator offset inside target ring (max ±14px)
  const bubbleX = Math.max(-14, Math.min(14, (hud.tiltZDeg / 34) * 14));
  const bubbleY = Math.max(-14, Math.min(14, (hud.tiltXDeg / 34) * 14));

  const interactLabel =
    hud.contextAction === 'connect'
      ? 'Подключить!'
      : hud.contextAction === 'grab'
        ? 'Взять вилку'
        : hud.contextAction === 'drop'
          ? 'Бросить'
          : 'Взять';

  const interactHighlight = hud.contextAction === 'grab' || hud.contextAction === 'connect';
  const corkReady = hud.corkCooldown <= 0.05;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4 lg:p-5">
      {/* Subtle First-Person center aim reticle */}
      {isFP && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <div className="w-2.5 h-2.5 rounded-full border-2 border-[#F5ECD7]/90 shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
        </div>
      )}

      {/* Top Perimeter Strip */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        {/* Top-Left: Clock, Star Charge, Intact Baubles & Active Mini-Quest */}
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-4 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#0b1814]/88 border border-[#E0B662]/30 shadow-lg">
            <div className="flex flex-col">
              <span className="text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[#C7BFA9]">Куранты</span>
              <span
                className={`font-mono text-lg sm:text-2xl font-bold leading-none tabular-nums hud-text-shadow ${
                  urgentClock ? 'text-[#FF7878]' : 'text-[#F5ECD7]'
                }`}
              >
                {formatClock(hud.timeRemaining)}
              </span>
            </div>

            <div className="h-6 sm:h-7 w-px bg-[#E0B662]/20" aria-hidden="true" />

            {hud.mode === 'coop' ? (
              <div className="flex flex-col min-w-[66px] sm:min-w-[92px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[10px] tracking-[0.16em] uppercase text-[#C7BFA9]">Звезда</span>
                  <span className="font-mono text-xs font-bold text-[#F2D594] tabular-nums">
                    {hud.junctionsLit}/{hud.totalJunctions}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-[#1a2e28] overflow-hidden border border-[#E0B662]/25">
                  <div
                    className="h-full bg-[#E6B856] transition-transform duration-150 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.02, hud.starCharge / 100)})` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 tabular-nums">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-[#E87A7A] font-semibold">Рубин</span>
                  <span className="font-mono text-base font-bold text-[#F5ECD7]">{hud.rubyCharge}%</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-[#66DFD7] font-semibold">Бирюза</span>
                  <span className="font-mono text-base font-bold text-[#F5ECD7]">{hud.tealCharge}%</span>
                </div>
              </div>
            )}

            <div className="hidden sm:block h-7 w-px bg-[#E0B662]/20" aria-hidden="true" />
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] tracking-[0.16em] uppercase text-[#C7BFA9]">Шары</span>
              <span className="font-mono text-base font-bold leading-none text-[#F2D594] tabular-nums">
                {hud.intactOrnaments}/{hud.totalOrnaments}
              </span>
            </div>

            <div className="hidden lg:block h-7 w-px bg-[#E0B662]/20" aria-hidden="true" />
            <div className="hidden lg:flex flex-col items-end">
              <span className="text-[10px] tracking-[0.16em] uppercase text-[#C7BFA9]">Очки</span>
              <span className="font-mono text-base font-bold leading-none text-[#F5ECD7] tabular-nums">
                {hud.score}
              </span>
            </div>
          </div>

          {/* Active Mini-Quest card */}
          <div className="max-w-[235px] sm:max-w-[285px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#0b1814]/84 border border-[#E0B662]/26 shadow-md">
            <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.12em] uppercase text-[#D7BA7B]">
              <span>
                Квест {hud.questsCompleted}/{hud.totalQuests}
              </span>
              <span className="truncate text-[#B9B09A]">
                {CHARACTER_CATALOG.find((c) => c.id === hud.characterId)?.name || 'Герой'}
                {' · '}
                {hud.playersCount === 1 ? 'Без ботов' : hud.withBot ? 'С ботом' : 'P2P'}
              </span>
              {hud.activeQuest ? (
                <span className="tabular-nums text-[#F2D594] shrink-0">+{hud.activeQuest.reward}</span>
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#7DE09A] shrink-0" />
              )}
            </div>
            {hud.activeQuest ? (
              <>
                <div className="mt-0.5 text-xs font-semibold text-[#F5ECD7] leading-snug">
                  {hud.activeQuest.title}
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#1a2e28] overflow-hidden">
                  <div
                    className="h-full bg-[#7DE09A] transition-transform duration-150 origin-left"
                    style={{
                      transform: `scaleX(${Math.max(
                        0.04,
                        hud.activeQuest.progress / Math.max(1, hud.activeQuest.target)
                      )})`,
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="mt-0.5 text-xs font-semibold text-[#9CEBB2]">
                Все квесты выполнены!
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: 2-Axis Brass Bubble Clinometer */}
        <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#0b1814]/86 border border-[#E0B662]/28 shadow-lg">
          <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
            <circle cx="20" cy="20" r="17" fill="#10221d" stroke="#E0B662" strokeOpacity="0.4" strokeWidth="1.5" />
            <circle cx="20" cy="20" r="11" fill="none" stroke="#C9343B" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 2" />
            <line x1="20" y1="4" x2="20" y2="36" stroke="#E0B662" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="4" y1="20" x2="36" y2="20" stroke="#E0B662" strokeOpacity="0.18" strokeWidth="1" />
            <circle cx={20 + bubbleX} cy={20 + bubbleY} r="4.2" fill={danger ? '#FF6B6B' : '#F2D594'} />
          </svg>
          <div className="flex flex-col leading-none">
            <span className="text-[9px] tracking-[0.14em] uppercase text-[#C7BFA9]">Крен 3D</span>
            <span className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${danger ? 'text-[#FF7878]' : 'text-[#F5ECD7]'}`}>
              {Math.round(tiltMag)}°
            </span>
          </div>
        </div>

        {/* Top-Right: Camera Preset + Optional D-pad toggle + Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {hud.transportLabel && (
            <span className="hidden lg:inline-block mr-1 text-[11px] font-semibold text-[#D6BA7A]">
              {hud.transportLabel}
            </span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label="Сменить ракурс камеры"
            data-testid="camera-toggle"
            className="pine-btn h-9 sm:h-10 px-2 sm:px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[#F5ECD7] whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-[#F2D594]" />
            <span className="hidden sm:inline">{CAMERA_LABEL[hud.cameraPreset]}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowDpadManual((v) => !v);
            }}
            aria-label="Показать кнопки ходьбы"
            className="hidden md:flex pine-btn h-9 sm:h-10 w-9 sm:w-10 rounded-lg items-center justify-center"
            title="Экранные кнопки движения"
          >
            <Gamepad2 className={`w-4 h-4 ${showDpad ? 'text-[#7DE09A]' : 'text-[#F2D594]'}`} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
            className="pine-btn h-9 w-9 sm:h-10 sm:w-10 rounded-lg flex items-center justify-center"
          >
            {hud.muted ? <VolumeX className="w-4 h-4 text-[#E0B662]" /> : <Volume2 className="w-4 h-4 text-[#F2D594]" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Перезапустить"
            className="pine-btn h-9 w-9 sm:h-10 sm:w-10 rounded-lg flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4 text-[#F2D594]" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Пауза"
            className="pine-btn h-9 w-9 sm:h-10 sm:w-10 rounded-lg flex items-center justify-center"
          >
            <Pause className="w-4 h-4 text-[#F2D594]" />
          </button>
        </div>
      </div>

      {/* Bottom: Callout + Rotate Hint + Real Clickable Action & Movement Controls */}
      <div className="flex flex-col items-center gap-2">
        {(hud.lastCallout || hud.contextHint) && (
          <div className="px-3.5 py-1.5 rounded-lg bg-[#0b1814]/88 border border-[#E0B662]/35 text-xs sm:text-sm font-semibold text-[#F5ECD7] hud-text-shadow text-center">
            {hud.contextHint || hud.lastCallout}
          </div>
        )}

        {/* Non-blocking portrait mobile rotate device suggestion */}
        <div className="portrait-rotate-hint items-center gap-2 px-3 py-1 rounded-lg bg-[#0b1814]/90 border border-[#E0B662]/35 text-[11px] font-medium text-[#F2D594]">
          <Smartphone className="w-3.5 h-3.5 rotate-90 shrink-0" />
          <span>Для лучшего обзора поверните экран горизонтально</span>
        </div>

        {/* Bottom Controls Bar: D-pad (mobile always, desktop toggleable) + Real Action Buttons (ALWAYS visible!) */}
        <div className="w-full flex items-end justify-between gap-2 pt-1">
          {/* Left: Movement D-Pad + First-Person Turn Buttons */}
          <div
            data-testid="touch-dpad"
            className={`pointer-events-auto items-center gap-1.5 ${
              showDpad ? 'flex' : 'hidden'
            }`}
          >
            <button
              type="button"
              aria-label="Влево"
              onPointerDown={() => onTouchControl('left', true)}
              onPointerUp={() => onTouchControl('left', false)}
              onPointerLeave={() => onTouchControl('left', false)}
              onPointerCancel={() => onTouchControl('left', false)}
              className="pine-btn h-11 w-11 rounded-xl flex items-center justify-center active:scale-95"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Вперёд"
                onPointerDown={() => onTouchControl('up', true)}
                onPointerUp={() => onTouchControl('up', false)}
                onPointerLeave={() => onTouchControl('up', false)}
                onPointerCancel={() => onTouchControl('up', false)}
                className="pine-btn h-10 w-11 rounded-xl flex items-center justify-center active:scale-95"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Назад"
                onPointerDown={() => onTouchControl('down', true)}
                onPointerUp={() => onTouchControl('down', false)}
                onPointerLeave={() => onTouchControl('down', false)}
                onPointerCancel={() => onTouchControl('down', false)}
                className="pine-btn h-10 w-11 rounded-xl flex items-center justify-center active:scale-95"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Вправо"
              onPointerDown={() => onTouchControl('right', true)}
              onPointerUp={() => onTouchControl('right', false)}
              onPointerLeave={() => onTouchControl('right', false)}
              onPointerCancel={() => onTouchControl('right', false)}
              className="pine-btn h-11 w-11 rounded-xl flex items-center justify-center active:scale-95"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            {isFP && (
              <div className="flex flex-col gap-1.5 ml-1">
                <button
                  type="button"
                  aria-label="Повернуть камеру влево"
                  onClick={() => onTurnLook(-0.38)}
                  className="pine-btn h-10 w-10 rounded-xl flex items-center justify-center text-[#F2D594] active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Повернуть камеру вправо"
                  onClick={() => onTurnLook(0.38)}
                  className="pine-btn h-10 w-10 rounded-xl flex items-center justify-center text-[#F2D594] active:scale-95"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Crisp readable desktop control hint when D-pad is hidden */}
          <div
            className={`${
              showDpad ? 'hidden' : 'hidden md:inline-flex'
            } items-center px-3 py-1.5 rounded-lg bg-[#0b1814]/82 border border-[#E0B662]/22 text-[11px] font-medium text-[#EDE6D2] shadow`}
          >
            {isFP ? 'Тяни экран — обзор · Кнопки справа — действия' : 'WASD — движение · Кнопки справа — действия'}
          </div>

          {/* Right: REAL Clickable/Tappable Action Buttons (ALWAYS visible on Desktop AND Mobile!) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="action-cork"
              aria-label="Выстрелить пробкой"
              disabled={!corkReady}
              onClick={onFireCork}
              className={`pine-btn h-11 sm:h-12 px-3 sm:px-4 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                corkReady ? 'text-[#F5ECD7]' : 'opacity-55 text-[#B8AE98]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#F2D594] shrink-0" />
              <span className="tabular-nums">
                {corkReady ? 'Пробка' : `${hud.corkCooldown.toFixed(1)}с`}
              </span>
            </button>

            <button
              type="button"
              data-testid="action-interact"
              aria-label={interactLabel}
              onClick={onInteract}
              className={`h-11 sm:h-12 px-3.5 sm:px-5 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-transform active:scale-95 ${
                interactHighlight
                  ? 'brass-btn ring-2 ring-[#FFE9A6]/80'
                  : hud.contextAction === 'drop'
                    ? 'pine-btn text-[#F5ECD7]'
                    : 'pine-btn text-[#B8AE98] opacity-75'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{interactLabel}</span>
            </button>

            <button
              type="button"
              data-testid="action-jump"
              aria-label="Прыжок"
              onPointerDown={() => {
                onTouchControl('jumpPressed', true);
                onTouchControl('jumpHeld', true);
              }}
              onPointerUp={() => onTouchControl('jumpHeld', false)}
              onPointerLeave={() => onTouchControl('jumpHeld', false)}
              onPointerCancel={() => onTouchControl('jumpHeld', false)}
              className="pine-btn h-11 sm:h-12 px-3 sm:px-4 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#F5ECD7] whitespace-nowrap active:scale-95"
            >
              <ArrowUp className="w-4 h-4 text-[#F2D594] shrink-0" />
              <span className="hidden sm:inline">Прыжок</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
