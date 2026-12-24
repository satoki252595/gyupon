/**
 * turn: a phone held sideways gets one sign, 「たてに してね」, over everything, and the game is
 * paused. Only touch screens too low to play on: a tablet or a desktop window has the room.
 */

const LOW = 500; // CSS px; phones held sideways are 320 to 440 high
export const TURN_LABEL = 'たてに してね';
const CSS = `
.gs-turn{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;gap:28px;background:#2b1454;color:#fff;
 font:800 30px/1.2 "Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;touch-action:none}
.gs-turn i{width:52px;height:88px;border:6px solid #ffd23f;border-radius:14px;animation:gs-turn 1.8s ease-in-out infinite}
@keyframes gs-turn{0%,20%{transform:rotate(90deg)}60%,100%{transform:none}}
@media (prefers-reduced-motion:reduce){.gs-turn i{animation:none}}
`;

export const isSideways = (w: number, h: number, coarse: boolean): boolean => coarse && w > h && h < LOW;

export function watchTurn(parent: HTMLElement, onTurned: () => void): void {
  let sign: HTMLDivElement | null = null;
  const look = (): void => {
    const on = isSideways(innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches);
    if (!on) {
      sign?.remove();
      sign = null;
    } else if (!sign) {
      sign = document.createElement('div');
      sign.className = 'gs-turn';
      sign.setAttribute('role', 'status');
      const style = document.createElement('style');
      style.textContent = CSS;
      sign.append(style, document.createElement('i'), TURN_LABEL);
      for (const t of ['pointerdown', 'pointerup', 'click', 'touchend']) sign.addEventListener(t, (e) => e.stopPropagation());
      parent.appendChild(sign);
      onTurned();
    }
  };
  addEventListener('resize', look);
  look();
}
