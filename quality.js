// 畫質：高、中、低，以及依實際流暢度自動調整
export const LEVELS = {
  high: { name: '高', pr: 1.5, shadow: 4096, msaa: 4, ao: true, bloom: true, grass: 34, dense: 1, reflect: .5, reach: 1, tex: 4096 },
  mid: { name: '中', pr: 1, shadow: 2048, msaa: 4, ao: true, bloom: true, grass: 24, dense: .6, reflect: .35, reach: .75, tex: 4096 },
  low: { name: '低', pr: .75, shadow: 1024, msaa: 0, ao: false, bloom: false, grass: 14, dense: .35, reflect: 0, reach: .5, tex: 512 },
};
const ORDER = ['auto', 'high', 'mid', 'low'], KEY = 'globe-quality';
// iPad 等觸控裝置：貼圖縮小，避免瀏覽器因記憶體不足而重新載入
const SMALL = { high: { pr: 1.5, shadow: 2048, msaa: 4, tex: 1024 }, mid: { pr: 1.2, shadow: 2048, msaa: 2, tex: 1024 }, low: { pr: .9, tex: 512 } };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export function makeQuality(onChange, small = false) {
  const first = small ? 'mid' : 'high', table = Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, small ? { ...v, ...SMALL[k] } : v]));
  let mode = ORDER.includes(read()) ? read() : 'auto', level = mode === 'auto' ? first : mode, slow = 0, calm = 0;
  const q = {
    get now() { return table[level]; }, get level() { return level; }, get label() { return mode === 'auto' ? `自動（${LEVELS[level].name}）` : LEVELS[level].name; },
    set(m) { mode = m; level = m === 'auto' ? first : m; slow = calm = 0; try { localStorage.setItem(KEY, m); } catch { /* 略過 */ } onChange(q); },
    next() { q.set(ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length]); },
    /** 自動模式：連續約 3 秒低於 30 FPS 就降一檔。分頁在背景時不計 */
    watch(ms) { if (mode !== 'auto' || level === 'low' || document.hidden || ms > 400) { slow = 0; return; } if (calm < 2000) { calm += ms; return; } slow = ms > 33.5 ? slow + ms : Math.max(0, slow - ms * 2); if (slow > 3000) { level = level === 'high' ? 'mid' : 'low'; slow = calm = 0; onChange(q); } },
  };
  return q;
}
