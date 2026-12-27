import { useState } from 'react';
import type { GameMode, RoomSnapshot } from '../game/types';
import { Copy, Check, ArrowLeft, Play, Link2, Crown } from 'lucide-react';
import { isValidRoomCode, normalizeRoomCode } from '../game/rules';

interface LobbyModalProps {
  view: 'join' | 'room';
  room: RoomSnapshot | null;
  peerId: string | null;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  error: string | null;
  busy: boolean;
  initialCode?: string;
  onJoinSubmit: (code: string) => void;
  onChangeMode: (mode: GameMode) => void;
  onStartMatch: () => void;
  onLeave: () => void;
}

export function LobbyModal({
  view,
  room,
  peerId,
  playerName,
  onPlayerNameChange,
  error,
  busy,
  initialCode = '',
  onJoinSubmit,
  onChangeMode,
  onStartMatch,
  onLeave,
}: LobbyModalProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const isHost = Boolean(room && peerId && room.hostId === peerId);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied('code');
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyLink = async () => {
    if (!room) return;
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
      await navigator.clipboard.writeText(url);
      setCopied('link');
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const submitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeRoomCode(codeInput);
    if (!isValidRoomCode(normalized)) {
      setLocalError('Введите код комнаты из 4–6 символов');
      return;
    }
    setLocalError(null);
    onJoinSubmit(normalized);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-5 bg-[#050d0a]/72">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={view === 'join' ? 'Вход по коду комнаты' : 'Комната мультиплеера'}
        className="relative z-10 ornament-frame w-full max-w-md rounded-2xl p-6 sm:p-7"
      >
        <div className="flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C7BFA9] hover:text-[#F5ECD7] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Назад</span>
          </button>
          <span className="text-xs text-[#D6BA7A]">Мультиплеер P2P</span>
        </div>

        {view === 'join' || !room ? (
          <form onSubmit={submitJoin} className="space-y-4">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#F5ECD7]">Подключение по коду</h2>
              <p className="mt-1 text-sm text-[#BFB7A2]">
                Введите 5-значный код от друга. Соединение установится напрямую через WebRTC P2P.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#C7BFA9]">Ваше имя</span>
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="Игрок"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#091410] border border-[#E0B662]/30 text-[#F5ECD7] text-sm focus:outline-none focus:border-[#E0B662]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#C7BFA9]">Код комнаты</span>
              <input
                type="text"
                maxLength={6}
                autoFocus
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(normalizeRoomCode(e.target.value));
                  setLocalError(null);
                }}
                placeholder="K7M9P"
                className="w-full px-4 py-3 rounded-lg bg-[#091410] border border-[#E0B662]/40 text-[#F2D594] font-mono text-2xl tracking-[0.28em] text-center uppercase focus:outline-none focus:border-[#F2D594]"
              />
            </label>

            {(localError || error) && (
              <p role="alert" className="text-xs font-medium text-[#F08A8A]">
                {localError || error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="brass-btn w-full py-3 rounded-lg font-bold text-sm disabled:opacity-60"
            >
              {busy ? 'Подключение…' : 'Войти в комнату'}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="text-center">
              <p className="text-xs text-[#C7BFA9] mb-1">Код для друзей</p>
              <div className="font-mono text-4xl font-bold tracking-[0.26em] text-[#F2D594] tabular-nums">
                {room.code}
              </div>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="pine-btn px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copied === 'code' ? <Check className="w-3.5 h-3.5 text-[#7CE6E0]" /> : <Copy className="w-3.5 h-3.5 text-[#E0B662]" />}
                  <span>{copied === 'code' ? 'Скопировано' : 'Копировать код'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="pine-btn px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copied === 'link' ? <Check className="w-3.5 h-3.5 text-[#7CE6E0]" /> : <Link2 className="w-3.5 h-3.5 text-[#E0B662]" />}
                  <span>{copied === 'link' ? 'Ссылка готова' : 'Ссылка-приглашение'}</span>
                </button>
              </div>
            </div>

            {/* Mode switch (host only) */}
            <div className="flex items-center justify-between border-y border-[#E0B662]/15 py-3">
              <span className="text-xs text-[#C7BFA9]">Режим матча</span>
              {isHost ? (
                <div className="inline-flex p-0.5 rounded-md bg-[#091410] border border-[#E0B662]/25">
                  <button
                    type="button"
                    onClick={() => onChangeMode('coop')}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                      room.mode === 'coop' ? 'bg-[#E0B662] text-[#171109]' : 'text-[#C7BFA9]'
                    }`}
                  >
                    Кооп
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeMode('versus')}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                      room.mode === 'versus' ? 'bg-[#E0B662] text-[#171109]' : 'text-[#C7BFA9]'
                    }`}
                  >
                    Дуэль
                  </button>
                </div>
              ) : (
                <span className="text-xs font-semibold text-[#F2D594]">
                  {room.mode === 'coop' ? 'Кооп: Звезда' : 'Дуэль: Искра'}
                </span>
              )}
            </div>

            {/* Player roster */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#B8AE98]">
                <span>Участники</span>
                <span className="tabular-nums">{room.members.length} / 4</span>
              </div>
              <ul className="space-y-1.5">
                {room.members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#091410]/90 border border-[#E0B662]/15 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: m.color }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-[#F5ECD7] truncate">{m.name}</span>
                      {m.id === peerId && <span className="text-xs text-[#9C9482]">(вы)</span>}
                      {m.isHost && <Crown className="w-3.5 h-3.5 text-[#E0B662] shrink-0" aria-label="Хост" />}
                    </div>
                    <span className="text-xs text-[#BFB7A2] whitespace-nowrap">
                      {m.id === peerId
                        ? room.mode === 'versus'
                          ? m.team === 'ruby'
                            ? 'Рубин'
                            : 'Бирюза'
                          : 'Готов'
                        : m.transport === 'p2p'
                          ? 'P2P'
                          : m.transport === 'connecting'
                            ? 'Связь…'
                            : 'Реле'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <p role="alert" className="text-xs text-[#F08A8A]">
                {error}
              </p>
            )}

            {isHost ? (
              <button
                type="button"
                data-start="true"
                onClick={onStartMatch}
                className="brass-btn w-full py-3.5 rounded-lg font-bold text-base flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Начать игру</span>
              </button>
            ) : (
              <p className="text-center text-xs text-[#D6BA7A] py-2">
                Ожидаем, пока хост запустит игру…
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
