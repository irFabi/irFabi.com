import { hapticTap, copyTextSafe, showToast, animateSlideStagger, prefersReducedMotion } from './motion.js';
import { getStampCount, clearStamps } from './stamps.js';

let backdropEl = null;
let sheetEl = null;
let isOpen = false;
let suppressClickUntil = 0;

export const isBottomSheetOpen = () => isOpen;

export function closeBottomSheet() {
    if (!isOpen || !backdropEl || !sheetEl) return;
    isOpen = false;
    backdropEl.classList.add('opacity-0');
    sheetEl.style.transition = 'transform 260ms cubic-bezier(0.2, 0, 0, 1)';
    sheetEl.style.transform = 'translateY(100%)';
    setTimeout(() => {
        if (!isOpen) {
            backdropEl.classList.add('hidden');
            backdropEl.classList.remove('flex');
            sheetEl.style.transition = '';
        }
    }, 260);
}

export function initBottomSheet({ getLang }) {
    backdropEl = document.createElement('div');
    backdropEl.id = 'm3-bottom-sheet-backdrop';
    backdropEl.className = 'fixed inset-0 z-[9500] hidden items-end justify-center bg-black/50 opacity-0 transition-opacity duration-250';

    sheetEl = document.createElement('div');
    sheetEl.id = 'm3-bottom-sheet';
    sheetEl.className = 'm3-floating w-full max-w-[520px] rounded-t-[28px] px-5 pt-3 pb-7 shadow-m3-3 flex flex-col gap-2 transform translate-y-full';
    backdropEl.appendChild(sheetEl);
    document.body.appendChild(backdropEl);

    backdropEl.addEventListener('click', (e) => {
        if (e.target === backdropEl) closeBottomSheet();
    });

    // Swipe-down to dismiss on the sheet itself
    let dragStartY = 0;
    let dragY = 0;
    sheetEl.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        dragStartY = e.touches[0].clientY;
        dragY = 0;
        sheetEl.style.transition = 'none';
    }, { passive: true });

    sheetEl.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - dragStartY;
        if (dy > 0) {
            dragY = dy;
            sheetEl.style.transform = `translateY(${dy}px)`;
        }
    }, { passive: true });

    sheetEl.addEventListener('touchend', () => {
        if (dragY > 75) {
            closeBottomSheet();
        } else {
            sheetEl.style.transition = 'transform 320ms cubic-bezier(0.34, 1.4, 0.64, 1)';
            sheetEl.style.transform = 'translateY(0)';
        }
        dragY = 0;
    }, { passive: true });

    const openSheet = ({ title, url, handle }) => {
        const isDe = getLang() === 'de';
        const stampCount = getStampCount();

        const actions = [];
        if (url) {
            actions.push({
                icon: 'ph-arrow-up-right',
                label: isDe ? 'In neuem Tab öffnen' : 'Open in new tab',
                run: () => window.open(url, '_blank', 'noopener')
            });
            actions.push({
                icon: 'ph-link',
                label: isDe ? 'Link kopieren' : 'Copy link',
                run: () => {
                    copyTextSafe(url);
                    showToast(isDe ? 'Link kopiert!' : 'Link copied!', 'ph-copy');
                }
            });
        }
        if (handle) {
            actions.push({
                icon: 'ph-at',
                label: isDe ? `Handle kopieren (${handle})` : `Copy handle (${handle})`,
                run: () => {
                    copyTextSafe(handle);
                    showToast(isDe ? `${handle} kopiert!` : `Copied ${handle}!`, 'ph-copy');
                }
            });
        }
        if (url && navigator.share) {
            actions.push({
                icon: 'ph-share-network',
                label: isDe ? 'Teilen' : 'Share',
                run: () => navigator.share({ title: `${title} • ir_Fabi`, url }).catch(() => {})
            });
        }
        if (stampCount > 0) {
            actions.push({
                icon: 'ph-eraser',
                label: isDe ? `Stempel löschen (${stampCount})` : `Clear stamps (${stampCount})`,
                danger: true,
                run: () => {
                    clearStamps();
                    showToast(isDe ? 'Stempel gelöscht!' : 'Stamps cleared!', 'ph-eraser');
                }
            });
        }

        sheetEl.innerHTML = `
            <div class="w-10 h-1 rounded-full bg-md-outlineVariant mx-auto mb-1.5"></div>
            <div class="flex items-center justify-between px-1 pb-2 border-b border-md-outlineVariant">
                <div class="flex flex-col min-w-0">
                    <span class="font-display text-xl tracking-wide text-md-onSurface truncate">${title}</span>
                    ${handle ? `<span class="text-xs text-md-onSurfaceVariant truncate">${handle}</span>` : ''}
                </div>
                <button type="button" id="sheet-close-btn" class="press-btn w-8 h-8 rounded-full flex items-center justify-center bg-md-surfaceContainer text-md-onSurfaceVariant">
                    <i class="ph-bold ph-x text-base"></i>
                </button>
            </div>
            <div class="flex flex-col gap-1 pt-1">
                ${actions.map((a, idx) => `
                    <button type="button" data-sheet-idx="${idx}" class="sheet-item press-btn w-full px-3.5 py-3 rounded-[16px] flex items-center gap-3 text-left text-sm font-medium ${a.danger ? 'text-red-500 hover:bg-red-500/10' : 'text-md-onSurface bg-md-surfaceContainerLow hover:bg-md-primaryContainer hover:text-md-onPrimaryContainer'} transition-colors">
                        <i class="ph-bold ${a.icon} text-lg"></i>
                        <span>${a.label}</span>
                    </button>
                `).join('')}
            </div>
        `;

        sheetEl.querySelector('#sheet-close-btn')?.addEventListener('click', closeBottomSheet);
        sheetEl.querySelectorAll('.sheet-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-sheet-idx'));
                closeBottomSheet();
                actions[idx]?.run?.();
            });
        });

        hapticTap('heavy');
        isOpen = true;
        backdropEl.classList.remove('hidden');
        backdropEl.classList.add('flex');
        requestAnimationFrame(() => {
            backdropEl.classList.remove('opacity-0');
            sheetEl.style.transition = 'transform 380ms cubic-bezier(0.34, 1.38, 0.64, 1)';
            sheetEl.style.transform = 'translateY(0)';
            if (!prefersReducedMotion()) {
                animateSlideStagger(sheetEl.querySelectorAll('.sheet-item'), { step: 30, duration: 300, y: 12 });
            }
        });
    };

    // Long-press detection (420ms) on cards/tiles with [data-sheet-url]
    let pressTimer = null;
    let pressStartX = 0, pressStartY = 0;

    const cancelPress = () => {
        clearTimeout(pressTimer);
        pressTimer = null;
    };

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || isOpen) return;
        const target = e.target?.closest?.('[data-sheet-url]');
        if (!target || e.target?.closest?.('.copy-handle-btn, .video-scrubber, .video-hud')) return;

        pressStartX = e.touches[0].clientX;
        pressStartY = e.touches[0].clientY;

        cancelPress();
        pressTimer = setTimeout(() => {
            suppressClickUntil = performance.now() + 500;
            openSheet({
                title: target.getAttribute('data-sheet-title') || 'Link',
                url: target.getAttribute('data-sheet-url') || '',
                handle: target.getAttribute('data-sheet-handle') || ''
            });
        }, 420);
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!pressTimer || !e.touches.length) return;
        const dx = e.touches[0].clientX - pressStartX;
        const dy = e.touches[0].clientY - pressStartY;
        if (dx * dx + dy * dy > 100) cancelPress();
    }, { passive: true });

    document.addEventListener('touchend', cancelPress, { passive: true });
    document.addEventListener('touchcancel', cancelPress, { passive: true });

    // Suppress accidental link navigation right after long-press
    document.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, true);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen) closeBottomSheet();
    });
}