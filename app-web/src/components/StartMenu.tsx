import { CHARACTER_CATALOG, type CharacterId, type GameMode } from '../game/types';
import { TitleEmblem } from './TitleEmblem';
import { Users, KeyRound, Play, Bot, Volume2, VolumeX } from 'lucide-react';

interface StartMenuProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  characterId: CharacterId;
  onCharacterChange: (id: CharacterId) => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  bestScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onStartSolo: () => void;
  onStartWithBot: () => void;
  onCreateRoom: () => void;
  onOpenJoin: () => void;
}

export function StartMenu({
  mode,
  onModeChange,
  characterId,
  onCharacterChange,
  playerName,
  onPlayerNameChange,
  bestScore,
  muted,
  onToggleMute,
  onStartSolo,
  onStartWithBot,
  onCreateRoom,
  onOpenJoin,
}: StartMenuProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden pointer-events-none">
      {/* Measured contrast scrim strictly preserving left typography legibility while exposing live 3D scene */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6, 15, 12, 0.90) 0%, rgba(6, 15, 12, 0.64) 36%, rgba(6, 15, 12, 0.06) 72%, rgba(6, 15, 12, 0.24) 100%)',
        }}
      />

      {/* Minimal top-right sound toggle */}
      <div className="relative z-10 pointer-events-auto flex justify-end p-4 sm:p-6">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          className="pine-btn h-10 w-10 rounded-lg flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#E0B662]"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#E0B662]" /> : <Volume2 className="w-4 h-4 text-[#F2D594]" />}
        </button>
      </div>

      {/* Main Left-Third Editorial Lockup + Character Picker + Clear Mode Actions */}
      <main className="relative z-10 pointer-events-auto flex-1 flex items-center px-6 sm:px-12 lg:px-16 overflow-y-auto">
        <div className="w-full max-w-lg flex flex-col items-start py-2">
          <TitleEmblem />

          {/* Mode segmented control */}
          <div
            role="group"
            aria-label="Режим игры"
            className="mt-5 inline-flex items-center p-1 rounded-lg bg-[#0d1c17]/90 border border-[#E0B662]/25"
          >
            <button
              type="button"
              onClick={() => onModeChange('coop')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                mode === 'coop'
                  ? 'bg-[#E0B662] text-[#171109]'
                  : 'text-[#D7CEBA] hover:text-white'
              }`}
            >
              Кооп: Звезда
            </button>
            <button
              type="button"
              onClick={() => onModeChange('versus')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                mode === 'versus'
                  ? 'bg-[#E0B662] text-[#171109]'
                  : 'text-[#D7CEBA] hover:text-white'
              }`}
            >
              Дуэль: Искра
            </button>
          </div>

          {/* Fairytale Character Selector (live 3D preview swaps right beside the tree!) */}
          <div className="mt-3.5 w-full max-w-sm">
            <div className="text-[10px] tracking-[0.16em] uppercase text-[#C7BFA9] mb-1.5">
              Выбери персонажа
            </div>
            <div
              role="group"
              aria-label="Выбор персонажа"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
            >
              {CHARACTER_CATALOG.map((ch) => {
                const active = ch.id === characterId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-character={ch.id}
                    onClick={() => onCharacterChange(ch.id)}
                    className={`px-2 py-2 rounded-lg text-[11px] font-semibold flex flex-col items-center gap-1 border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1c3329] border-[#E6B856] text-[#FFF4D6] shadow-[0_0_12px_rgba(230,184,86,0.3)]'
                        : 'bg-[#0b1814]/86 border-[#E0B662]/18 text-[#C7BFA9] hover:text-[#F5ECD7] hover:border-[#E0B662]/45'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: ch.coatColor }}
                    />
                    <span className="truncate">{ch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explicit Play Actions: Solo (ZERO bots!), Play with Bot, Create P2P, Join by Code */}
          <div className="mt-4 w-full max-w-sm flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onStartSolo}
                className="brass-btn py-3 px-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2D594]"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Играть одному</span>
              </button>
              <button
                type="button"
                data-start-bot="true"
                onClick={onStartWithBot}
                className="pine-btn py-3 px-3 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E0B662]"
              >
                <Bot className="w-4 h-4 text-[#E0B662] shrink-0" />
                <span>Играть с ботом</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onCreateRoom}
                className="pine-btn py-2.5 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E0B662]"
              >
                <Users className="w-4 h-4 text-[#E0B662] shrink-0" />
                <span>Создать P2P</span>
              </button>
              <button
                type="button"
                onClick={onOpenJoin}
                className="pine-btn py-2.5 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E0B662]"
              >
                <KeyRound className="w-4 h-4 text-[#E0B662] shrink-0" />
                <span>Вход по коду</span>
              </button>
            </div>
          </div>

          {/* Quiet Nickname row */}
          <div className="mt-3.5 w-full max-w-sm flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0b1814]/80 border border-[#E0B662]/18 text-xs text-[#E8E0CC]">
            <label className="flex items-center gap-2 flex-1">
              <span className="shrink-0 text-[#D0C6B0]">Имя:</span>
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="Игрок"
                className="w-full px-2.5 py-1 rounded-md bg-[#07110e]/90 border border-[#E0B662]/25 text-[#F5ECD7] placeholder-[#8E8774] text-xs font-medium focus:outline-none focus:border-[#E0B662]"
              />
            </label>
            {bestScore > 0 && (
              <span className="shrink-0 text-[11px] text-[#F2D594] tabular-nums">
                Рекорд: {bestScore}
              </span>
            )}
          </div>
        </div>
      </main>

      {/* Flat borderless inline control hint in bottom safe margin */}
      <footer
        className="relative z-10 pointer-events-auto px-6 sm:px-12 lg:px-16 pb-4 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#D7CEBA] hud-text-shadow"
        style={{ background: 'linear-gradient(180deg, rgba(6,15,12,0) 0%, rgba(6,15,12,0.72) 100%)' }}
      >
        <span>
          «Играть одному» — строго без ботов · Все действия кнопками · Твёрдые подарки и шары
        </span>
        <span className="tabular-nums text-[#F2D594]">
          4 героя · 1-е и 3-е лицо · P2P
        </span>
      </footer>
    </div>
  );
}
