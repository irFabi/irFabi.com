import { ALLOWED_THEMES } from './config.js';
import { prefersReducedMotion, hapticTap, animateSlideStagger } from './motion.js';
import { getStampCount, clearStamps } from './stamps.js';
import { isCursorTrailEnabled } from './trail.js';

let menuEl = null;
let isOpen = false;

export function closeContextMenu() {
    if (!isOpen || !menuEl) return;
    isOpen = false;
    menuEl.classList.add('opacity-0', 'scale-90', 'pointer-events-none');
    menuEl.classList.remove('opacity-100', 'scale-100');
}

export function initContextMenu({ getLang, onToggleDark, onRandomTheme, onToggleTrail, onCopyLink, onOpenQr, onClearStamps }) {
    menuEl = document.createElement('div');
    menuEl.id = 'm3-context-menu';
    menuEl.setAttribute('role', 'menu');
    menuEl.className = 'm3-floating fixed z-[9500] min-w-[216px] p-1.5 rounded-[22px] shadow-m3-3 opacity-0 scale-90 pointer-events-none origin-top-left transition-all duration-250 ease-bouncy flex flex-col gap-0.5';
    document.body.appendChild(menuEl);

    const buildMenu = (clickX, clickY) => {
        const isDe = getLang() === 'de';
        const isDark = document.documentElement.classList.contains('dark');
        const stampCount = getStampCount();

        const items = [
            {
                icon: isDark ? 'ph-sun' : 'ph-moon',
                label: isDe ? (isDark ? 'Heller Modus' : 'Dunkler Modus') : (isDark ? 'Light Mode' : 'Dark Mode'),
                shortcut: 'T',
                action: () => onToggleDark({ clientX: clickX, clientY: clickY })
            },
            {
                icon: 'ph-shuffle',
                label: isDe ? 'Zufällige Farbe' : 'Random Color',
                shortcut: '',
                action: () => {
                    const presets = ALLOWED_THEMES.filter((t) => t !== 'custom');
                    const current = document.documentElement.getAttribute('data-theme');
                    const pool = presets.filter((t) => t !== current);
                    const next = pool[Math.floor(Math.random() * pool.length)];
                    onRandomTheme(next, { clientX: clickX, clientY: clickY });
                }
            },
            {
                icon: 'ph-scribble-loop',
                label: isDe
                    ? `Ink Trail: ${isCursorTrailEnabled() ? 'An' : 'Aus'}`
                    : `Ink Trail: ${isCursorTrailEnabled() ? 'On' : 'Off'}`,
                shortcut: '',
                action: () => onToggleTrail?.()
            },
            {
                icon: 'ph-copy',
                label: isDe ? 'Link kopieren' : 'Copy Link',
                shortcut: '',
                action: () => onCopyLink()
            },
            {
                icon: 'ph-qr-code',
                label: isDe ? 'QR-Code teilen' : 'Share QR Code',
                shortcut: 'Q',
                action: () => onOpenQr()
            }
        ];

        if (stampCount > 0) {
            items.push({ divider: true });
            items.push({
                icon: 'ph-eraser',
                label: isDe ? `Stempel löschen (${stampCount})` : `Clear Stamps (${stampCount})`,
                shortcut: '',
                danger: true,
                action: () => {
                    clearStamps();
                    onClearStamps?.();
                }
            });
        }

        menuEl.innerHTML = items.map((item, idx) => {
            if (item.divider) return `<div class="my-1 h-px bg-md-outlineVariant mx-2"></div>`;
            return `
                <button type="button" data-ctx-idx="${idx}" class="ctx-item press-btn w-full px-3 py-2 rounded-[14px] flex items-center justify-between gap-3 text-left text-xs font-medium ${item.danger ? 'text-red-500 hover:bg-red-500/10' : 'text-md-onSurface hover:bg-md-primaryContainer hover:text-md-onPrimaryContainer'} transition-colors">
                    <span class="flex items-center gap-2.5">
                        <i class="ph-bold ${item.icon} text-base"></i>
                        <span>${item.label}</span>
                    </span>
                    ${item.shortcut ? `<span class="text-[10px] opacity-60 font-bold">${item.shortcut}</span>` : ''}
                </button>
            `;
        }).join('');

        menuEl.querySelectorAll('.ctx-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-ctx-idx'));
                closeContextMenu();
                items[idx]?.action?.();
            });
        });
    };

    document.addEventListener('contextmenu', (e) => {
        // Hold Shift + Right-Click for normal browser menu (Inspect, etc.)
        if (e.shiftKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;

        e.preventDefault();
        hapticTap('light');
        buildMenu(e.clientX, e.clientY);

        const menuW = 224;
        const menuH = menuEl.offsetHeight || 220;
        const left = Math.min(e.clientX, window.innerWidth - menuW - 12);
        const top = Math.min(e.clientY, window.innerHeight - menuH - 12);

        menuEl.style.left = `${Math.max(12, left)}px`;
        menuEl.style.top = `${Math.max(12, top)}px`;

        isOpen = true;
        menuEl.classList.remove('opacity-0', 'scale-90', 'pointer-events-none');
        menuEl.classList.add('opacity-100', 'scale-100');

        if (!prefersReducedMotion()) {
            animateSlideStagger(menuEl.querySelectorAll('.ctx-item'), { step: 28, duration: 280, x: -8, y: 0 });
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (isOpen && !menuEl.contains(e.target)) closeContextMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen) closeContextMenu();
    });
    window.addEventListener('scroll', closeContextMenu, { passive: true });
    window.addEventListener('resize', closeContextMenu, { passive: true });
}