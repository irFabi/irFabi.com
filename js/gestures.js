import { ALLOWED_THEMES } from './config.js';
import { hapticTap, prefersReducedMotion } from './motion.js';

const WAVE_STORAGE_KEY = 'ir_fabi_wavy_pull_v1';
const SHUFFLE_THEMES = ALLOWED_THEMES.filter((t) => t !== 'custom' && t !== 'video');

let wavyPullEnabled = true;
try {
    const saved = localStorage.getItem(WAVE_STORAGE_KEY);
    if (saved === '0') wavyPullEnabled = false;
} catch {}

export const isWavyPullEnabled = () => wavyPullEnabled;

export function toggleWavyPull() {
    wavyPullEnabled = !wavyPullEnabled;
    try {
        localStorage.setItem(WAVE_STORAGE_KEY, wavyPullEnabled ? '1' : '0');
    } catch {}
    return wavyPullEnabled;
}

function getNextTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'lavender';
    const pool = SHUFFLE_THEMES.filter((t) => t !== current);
    const list = pool.length ? pool : ['lavender', 'ocean', 'forest', 'sunset', 'berry'];
    return list[Math.floor(Math.random() * list.length)];
}

function getPrimaryRgb() {
    const raw = getComputedStyle(document.documentElement)
        .getPropertyValue('--md-primary')
        .trim();

    if (raw.startsWith('#')) {
        let hex = raw.slice(1);
        if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
        const num = parseInt(hex, 16);
        if (!Number.isNaN(num)) {
            return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
        }
    }
    const rgbMatch = raw.match(/\d+/g);
    if (rgbMatch && rgbMatch.length >= 3) {
        return { r: +rgbMatch[0], g: +rgbMatch[1], b: +rgbMatch[2] };
    }
    return { r: 208, g: 188, b: 255 };
}

/**
 * Water drop falling into still water:
 * 1) Droplet falls from startY -> impactY with gravity
 * 2) Impact crown pops + 4 staggered concentric ripples expand smoothly across canvas
 * 3) Cards gently bob as the ripple radius crosses them
 */
function triggerWaterDropAnimation({ startX, startY, impactY, onImpact }) {
    if (prefersReducedMotion()) {
        onImpact?.({ clientX: startX, clientY: impactY });
        return;
    }

    const drop = document.createElement('div');
    drop.className = 'water-pull-droplet is-ready';
    drop.style.left = `${startX}px`;
    drop.style.top = '0px';
    drop.style.opacity = '1';
    drop.style.transform = `translate(-50%, ${startY}px) scale(0.85, 1.25)`;
    document.body.appendChild(drop);

    const fallDuration = 260;
    const fallAnim = drop.animate(
        [
            { transform: `translate(-50%, ${startY}px) scale(0.82, 1.3)`, opacity: 1 },
            { transform: `translate(-50%, ${impactY - 6}px) scale(0.72, 1.48)`, opacity: 1, offset: 0.85 },
            { transform: `translate(-50%, ${impactY}px) scale(1.35, 0.35)`, opacity: 0.2 }
        ],
        {
            duration: fallDuration,
            easing: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
            fill: 'forwards'
        }
    );

    fallAnim.onfinish = () => {
        drop.remove();
        hapticTap('heavy');
        onImpact?.({ clientX: startX, clientY: impactY });
        spawnStillWaterRipples(startX, impactY);
        triggerCardBuoyancy(startX, impactY);
    };
}

function spawnStillWaterRipples(cx, cy) {
    const canvas = document.createElement('canvas');
    canvas.className = 'water-ripple-canvas';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        canvas.remove();
        return;
    }
    ctx.scale(dpr, dpr);

    const maxRadius = Math.hypot(
        Math.max(cx, width - cx),
        Math.max(cy, height - cy)
    ) * 1.05;

    // 4 staggered concentric ripples like a real droplet hitting still water
    const rings = [
        { delay: 0, duration: 1150, peakWidth: 3.4, alpha: 0.62, maxR: maxRadius },
        { delay: 130, duration: 1220, peakWidth: 2.4, alpha: 0.44, maxR: maxRadius * 0.86 },
        { delay: 270, duration: 1280, peakWidth: 1.7, alpha: 0.30, maxR: maxRadius * 0.70 },
        { delay: 430, duration: 1320, peakWidth: 1.2, alpha: 0.18, maxR: maxRadius * 0.52 }
    ];

    const startTime = performance.now();
    const totalDuration = 1800;

    const render = (now) => {
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, width, height);

        const { r, g, b } = getPrimaryRgb();

        // Brief central rebound crown right after impact
        if (elapsed < 340) {
            const p = elapsed / 340;
            const crownRadius = 5 + Math.sin(p * Math.PI) * 16;
            const crownAlpha = (1 - p) * 0.55;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, crownRadius);
            grad.addColorStop(0, `rgba(255, 255, 255, ${crownAlpha})`);
            grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${crownAlpha * 0.8})`);
            grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, crownRadius, 0, Math.PI * 2);
            ctx.fill();
        }

        // Expanding concentric still-water rings (highlight crest + soft trough)
        for (const ring of rings) {
            const local = elapsed - ring.delay;
            if (local <= 0 || local >= ring.duration) continue;

            const t = local / ring.duration;
            // Smooth decelerating spread
            const easeOut = 1 - Math.pow(1 - t, 3);
            const radius = 10 + easeOut * ring.maxR;
            const fade = Math.pow(1 - t, 1.55);
            const alpha = ring.alpha * fade;
            const lineW = Math.max(0.6, ring.peakWidth * (1 - t * 0.55));

            // Soft outer tinted water crest
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
            ctx.lineWidth = lineW * 2.4;
            ctx.stroke();

            // Crisp specular light edge on the crest
            ctx.beginPath();
            ctx.arc(cx, cy, radius - lineW * 0.6, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.72})`;
            ctx.lineWidth = lineW * 0.85;
            ctx.stroke();

            // Subtle inner dark trough for depth
            if (radius > 14) {
                ctx.beginPath();
                ctx.arc(cx, cy, radius - lineW * 2.2, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(0, 0, 0, ${alpha * 0.22})`;
                ctx.lineWidth = lineW * 1.1;
                ctx.stroke();
            }
        }

        if (elapsed < totalDuration) {
            requestAnimationFrame(render);
        } else {
            canvas.remove();
        }
    };

    requestAnimationFrame(render);
}

function triggerCardBuoyancy(cx, cy) {
    const cards = document.querySelectorAll('.m3-card, .bento-tile');
    cards.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) return;

        const elX = rect.left + rect.width / 2;
        const elY = rect.top + rect.height / 2;
        const dist = Math.hypot(elX - cx, elY - cy);
        const delay = Math.min(520, Math.round(dist * 0.55));

        el.animate?.(
            [
                { transform: 'translateY(0px) scale(1)' },
                { transform: 'translateY(-4px) scale(1.016)', offset: 0.32 },
                { transform: 'translateY(2px) scale(0.994)', offset: 0.68 },
                { transform: 'translateY(0px) scale(1)' }
            ],
            {
                duration: 620,
                delay,
                easing: 'cubic-bezier(0.37, 0, 0.63, 1)'
            }
        );
    });
}

export function initMobileGestures({
    isAboutOpen,
    isModalOpen,
    onSwitchPage,
    onShuffleTheme
} = {}) {
    // Persistent floating droplet used while pulling
    let pullDrop = document.getElementById('water-pull-droplet');
    if (!pullDrop) {
        pullDrop = document.createElement('div');
        pullDrop.id = 'water-pull-droplet';
        pullDrop.className = 'water-pull-droplet';
        document.body.appendChild(pullDrop);
    }

    // Mobile workaround: dedicated top grab/tap handle (touch-action: none)
    let handle = document.getElementById('mobile-drop-handle');
    if (!handle) {
        handle = document.createElement('button');
        handle.id = 'mobile-drop-handle';
        handle.type = 'button';
        handle.className = 'mobile-drop-handle';
        handle.setAttribute('aria-label', 'Pull or tap for water drop theme shuffle');
        handle.innerHTML = '<span class="mobile-drop-handle-bar"></span>';
        document.body.appendChild(handle);
    }

    const fireDropAt = (x, startY = 18) => {
        const impactY = Math.min(window.innerHeight * 0.28, Math.max(150, startY + 95));
        const nextTheme = getNextTheme();
        if (wavyPullEnabled) {
            triggerWaterDropAnimation({
                startX: x,
                startY,
                impactY,
                onImpact: (ev) => onShuffleTheme?.(nextTheme, ev)
            });
        } else {
            onShuffleTheme?.(nextTheme, { clientX: x, clientY: impactY });
        }
    };

    // Quick tap on the top handle works as a reliable fallback on every phone browser
    handle.addEventListener('click', () => {
        if (isModalOpen?.()) return;
        hapticTap('medium');
        fireDropAt(window.innerWidth / 2, 16);
    });

    const PULL_THRESHOLD = 72;
    const SWIPE_X_THRESHOLD = 75;

    let startX = 0;
    let startY = 0;
    let pullDistance = 0;
    let mode = null; // 'pull' | 'swipe' | null
    let readyHapticFired = false;
    let startedFromHandle = false;

    const resetDroplet = () => {
        pullDrop.style.transition = 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease';
        pullDrop.style.opacity = '0';
        pullDrop.style.transform = 'translate(-50%, 0px) scale(0.35)';
        pullDrop.classList.remove('is-ready');
    };

    const onTouchStart = (e) => {
        if (e.touches.length !== 1 || isModalOpen?.()) return;
        const target = e.target;
        if (target?.closest?.('input, textarea, select, iframe, .video-scrubber')) return;

        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;
        pullDistance = 0;
        mode = null;
        readyHapticFired = false;
        startedFromHandle = Boolean(target?.closest?.('#mobile-drop-handle'));
    };

    const onTouchMove = (e) => {
        if (e.touches.length !== 1 || isModalOpen?.()) return;
        const touch = e.touches[0];
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;

        if (!mode) {
            if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4 && !startedFromHandle) {
                mode = 'swipe';
                return;
            }
            const atTop = (window.scrollY || document.documentElement.scrollTop || 0) <= 4;
            if ((atTop || startedFromHandle) && dy > 10 && dy > Math.abs(dx) * 1.2) {
                mode = 'pull';
            }
        }

        if (mode === 'pull') {
            if (e.cancelable) e.preventDefault();

            // Soft rubber-band resistance
            pullDistance = Math.min(130, Math.pow(Math.max(0, dy), 0.84) * 2.1);
            const progress = Math.min(1, pullDistance / PULL_THRESHOLD);

            // Stretch like a hanging water droplet clinging to the top edge
            const scaleX = 0.55 + progress * 0.45 - Math.max(0, pullDistance - PULL_THRESHOLD) * 0.002;
            const scaleY = 0.7 + progress * 0.75 + Math.max(0, pullDistance - PULL_THRESHOLD) * 0.004;

            pullDrop.style.transition = 'none';
            pullDrop.style.left = `${Math.max(40, Math.min(window.innerWidth - 40, touch.clientX))}px`;
            pullDrop.style.opacity = String(Math.min(1, progress * 1.35));
            pullDrop.style.transform = `translate(-50%, ${pullDistance}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;

            const ready = pullDistance >= PULL_THRESHOLD;
            pullDrop.classList.toggle('is-ready', ready);
            if (ready && !readyHapticFired) {
                readyHapticFired = true;
                hapticTap('medium');
            }
        }
    };

    const onTouchEnd = (e) => {
        if (mode === 'pull') {
            const touch = e.changedTouches?.[0];
            const releaseX = touch
                ? Math.max(40, Math.min(window.innerWidth - 40, touch.clientX))
                : window.innerWidth / 2;

            if (pullDistance >= PULL_THRESHOLD) {
                // Hide hanging bead and immediately launch the falling drop from its exact spot
                pullDrop.style.transition = 'none';
                pullDrop.style.opacity = '0';
                pullDrop.classList.remove('is-ready');
                fireDropAt(releaseX, pullDistance);
            } else {
                resetDroplet();
            }
        } else if (mode === 'swipe') {
            const touch = e.changedTouches?.[0];
            if (touch) {
                const dx = touch.clientX - startX;
                if (dx < -SWIPE_X_THRESHOLD && !isAboutOpen?.()) {
                    onSwitchPage?.('about');
                } else if (dx > SWIPE_X_THRESHOLD && isAboutOpen?.()) {
                    onSwitchPage?.('links');
                }
            }
        }

        mode = null;
        pullDistance = 0;
        startedFromHandle = false;
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', () => {
        mode = null;
        pullDistance = 0;
        resetDroplet();
    }, { passive: true });
}
