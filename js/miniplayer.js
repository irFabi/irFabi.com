import { hapticTap } from './motion.js';

let observer = null;
let isMini = false;
let dismissedForScroll = false;

export function initMiniPlayer() {
    observer?.disconnect();
    observer = null;
    isMini = false;
    dismissedForScroll = false;

    const slot = document.getElementById('spotlight-stage-slot');
    const stage = slot?.querySelector('.video-stage');
    if (!slot || !stage) return;

    // Inject compact mini-player header bar (only visible when floating)
    let bar = stage.querySelector('.mini-player-bar');
    if (!bar) {
        bar = document.createElement('div');
        bar.className = 'mini-player-bar hidden absolute top-0 left-0 right-0 z-[20] flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-b from-black/80 to-transparent cursor-grab active:cursor-grabbing';
        bar.innerHTML = `
            <span class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/90 pointer-events-none">
                <i class="ph-bold ph-dots-six-vertical text-xs"></i>
                <span>Mini-Player</span>
            </span>
            <div class="flex items-center gap-1">
                <button type="button" class="mini-return-btn press-btn w-6 h-6 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center" title="Zurück zum Video">
                    <i class="ph-bold ph-arrow-up text-xs"></i>
                </button>
                <button type="button" class="mini-close-btn press-btn w-6 h-6 rounded-full bg-white/15 hover:bg-red-500 text-white flex items-center justify-center" title="Andocken">
                    <i class="ph-bold ph-x text-xs"></i>
                </button>
            </div>
        `;
        stage.appendChild(bar);
    }

    const isVideoActive = () => {
        const hud = stage.querySelector('.video-hud');
        return Boolean(hud && !hud.classList.contains('hidden'));
    };

    const dockBack = () => {
        if (!isMini) return;
        isMini = false;
        stage.classList.remove('is-mini-player', 'm3-floating');
        stage.style.left = '';
        stage.style.top = '';
        stage.style.right = '';
        stage.style.bottom = '';
        bar.classList.add('hidden');
    };

    const popOut = () => {
        if (isMini || dismissedForScroll || !isVideoActive()) return;
        isMini = true;
        stage.classList.add('is-mini-player', 'm3-floating');
        bar.classList.remove('hidden');
        hapticTap('light');
    };

    bar.querySelector('.mini-return-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        hapticTap('light');
        dockBack();
        slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    bar.querySelector('.mini-close-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        hapticTap('light');
        dismissedForScroll = true;
        dockBack();
    });

    // Dragging support on the mini-player bar
    let dragging = false;
    let startX = 0, startY = 0, initLeft = 0, initTop = 0;

    const onMove = (e) => {
        if (!dragging) return;
        const cx = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
        const cy = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
        const maxLeft = window.innerWidth - stage.offsetWidth - 12;
        const maxTop = window.innerHeight - stage.offsetHeight - 12;

        const nextLeft = Math.max(12, Math.min(maxLeft, initLeft + (cx - startX)));
        const nextTop = Math.max(12, Math.min(maxTop, initTop + (cy - startY)));

        stage.style.left = `${nextLeft}px`;
        stage.style.top = `${nextTop}px`;
        stage.style.right = 'auto';
        stage.style.bottom = 'auto';
        if (e.cancelable) e.preventDefault();
    };

    const onEnd = () => {
        dragging = false;
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('mouseup', onEnd);
        document.removeEventListener('touchend', onEnd);
    };

    const onStart = (e) => {
        if (!isMini || e.target?.closest?.('button')) return;
        const rect = stage.getBoundingClientRect();
        initLeft = rect.left;
        initTop = rect.top;
        startX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
        startY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
        dragging = true;

        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove, { passive: false });
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
    };

    bar.addEventListener('mousedown', onStart);
    bar.addEventListener('touchstart', onStart, { passive: true });

    if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
            const entry = entries[0];
            if (!entry) return;
            if (entry.isIntersecting) {
                dismissedForScroll = false;
                dockBack();
            } else if (isVideoActive()) {
                popOut();
            }
        }, { threshold: 0.15 });

        observer.observe(slot);
    }
}