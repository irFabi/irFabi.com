import { prefersReducedMotion } from './motion.js';

/**
 * 1. TIME-AWARE & HOLIDAY GREETINGS
 */
export function getTimeGreeting(lang = 'de') {
    const now = new Date();
    const month = now.getMonth(); // 0 = Jan, 11 = Dec
    const day = now.getDate();
    const hour = now.getHours();

    // Holiday overrides
    if (month === 11 && day >= 24 && day <= 26) {
        return lang === 'de' ? 'Frohe Weihnachten! Ich bin' : 'Merry Christmas! I’m';
    }
    if ((month === 11 && day === 31) || (month === 0 && day === 1)) {
        return lang === 'de' ? 'Frohes Neues! Ich bin' : 'Happy New Year! I’m';
    }
    if (month === 9 && day === 31) {
        return lang === 'de' ? 'Happy Halloween! Ich bin' : 'Happy Halloween! I’m';
    }

    // Time-of-day greetings
    if (hour >= 0 && hour < 5) {
        return lang === 'de' ? 'Noch wach? Ich bin' : 'Still awake? I’m';
    }
    if (hour >= 5 && hour < 11) {
        return lang === 'de' ? 'Guten Morgen! Ich bin' : 'Good morning! I’m';
    }
    if (hour >= 18) {
        return lang === 'de' ? 'Guten Abend! Ich bin' : 'Good evening! I’m';
    }
    return lang === 'de' ? 'Hi! Ich bin' : 'Hi! I’m';
}

/**
 * 2. SEASONAL CANVAS VIBES (Snow in Dec/Jan, Confetti on NYE, Embers on Halloween)
 *    Test anytime with ?season=snow | ?season=newyear | ?season=halloween
 */
export function initSeasonalVibes() {
    if (prefersReducedMotion()) return;

    const params = new URLSearchParams(window.location.search);
    const forced = params.get('season');
    const now = new Date();
    const month = now.getMonth();
    const day = now.getDate();

    let mode = null;
    if (forced === 'snow' || forced === 'newyear' || forced === 'halloween') {
        mode = forced;
    } else if ((month === 11 && day === 31) || (month === 0 && day === 1)) {
        mode = 'newyear';
    } else if (month === 11 || month === 0) {
        mode = 'snow';
    } else if (month === 9 && day >= 25) {
        mode = 'halloween';
    }

    if (!mode) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'seasonal-vibes-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:5;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener('resize', () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }, { passive: true });

    const count = Math.min(42, Math.max(18, Math.floor(width / 34)));
    const particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: mode === 'newyear' ? 3 + Math.random() * 3.5 : 1.5 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 0.45,
        vy: mode === 'halloween' ? -(0.35 + Math.random() * 0.65) : 0.4 + Math.random() * 0.85,
        wobble: Math.random() * Math.PI * 2,
        opacity: 0.22 + Math.random() * 0.42,
        hue: Math.floor(Math.random() * 360)
    }));

    function draw() {
        ctx.clearRect(0, 0, width, height);
        const primary = getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim() || '#d0bcff';

        for (const p of particles) {
            p.wobble += 0.015;
            p.x += p.vx + Math.sin(p.wobble) * 0.3;
            p.y += p.vy;

            if (p.y > height + 10) { p.y = -10; p.x = Math.random() * width; }
            if (p.y < -10) { p.y = height + 10; p.x = Math.random() * width; }
            if (p.x > width + 10) p.x = -10;
            if (p.x < -10) p.x = width + 10;

            ctx.save();
            ctx.globalAlpha = p.opacity;
            if (mode === 'snow') {
                ctx.fillStyle = primary;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            } else if (mode === 'halloween') {
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            } else if (mode === 'newyear') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.wobble * 2);
                ctx.fillStyle = `hsl(${p.hue}, 85%, 65%)`;
                ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
            }
            ctx.restore();
        }
        requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
}

/**
 * 3. AUTO-THEME FROM LATEST YOUTUBE THUMBNAIL
 *    Uses wsrv.nl to fetch a tiny 48x48 CORS-safe thumbnail and extracts the most vibrant color.
 */
export function extractColorFromVideo(videoId) {
    return new Promise((resolve) => {
        if (!videoId) return resolve(null);

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = `https://wsrv.nl/?url=i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg&w=48&h=48&fit=cover&output=jpg`;

        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = 48;
                canvas.height = 48;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0, 48, 48);
                const { data } = ctx.getImageData(0, 0, 48, 48);

                let bestR = 103, bestG = 80, bestB = 164, bestScore = -1;

                for (let i = 0; i < data.length; i += 16) {
                    const r = data[i], g = data[i + 1], b = data[i + 2];
                    const max = Math.max(r, g, b), min = Math.min(r, g, b);
                    const lum = (max + min) / 2;
                    const sat = max === 0 ? 0 : (max - min) / max;

                    // Prefer vibrant, mid-tone colors (skip pure black/white/gray)
                    if (lum < 35 || lum > 225 || sat < 0.22) continue;
                    const score = sat * 2 - Math.abs(lum - 128) / 160;
                    if (score > bestScore) {
                        bestScore = score;
                        bestR = r; bestG = g; bestB = b;
                    }
                }

                const toHex = (n) => n.toString(16).padStart(2, '0');
                resolve(`#${toHex(bestR)}${toHex(bestG)}${toHex(bestB)}`);
            } catch {
                resolve(null);
            }
        };

        img.onerror = () => resolve(null);
    });
}