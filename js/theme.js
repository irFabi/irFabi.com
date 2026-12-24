import { STORAGE_KEY, ALLOWED_THEMES } from './config.js';
import { prefersReducedMotion, copyTextSafe, showToast, hapticTap } from './motion.js';

const CUSTOM_VAR_NAMES = [
    '--md-primary',
    '--md-on-primary',
    '--md-primary-container',
    '--md-on-primary-container',
    '--md-secondary',
    '--md-on-secondary',
    '--md-secondary-container',
    '--md-on-secondary-container',
    '--md-background',
    '--md-surface',
    '--md-surface-container',
    '--md-surface-container-high',
    '--md-surface-container-highest',
    '--md-on-surface',
    '--md-on-surface-variant',
    '--md-outline',
    '--md-outline-variant'
];

let activeTransition = null;

export function loadPrefs() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    } catch {
        return {};
    }
}

export function savePrefs(partial) {
    try {
        const next = { ...loadPrefs(), ...partial };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
}

function clearCustomThemeVars() {
    const rootStyle = document.documentElement.style;
    for (const prop of CUSTOM_VAR_NAMES) {
        rootStyle.removeProperty(prop);
    }
}

function highlightActiveSwatch(themeName) {
    document.querySelectorAll('.theme-btn[data-target]').forEach((btn) => {
        const active = btn.dataset.target === themeName;
        btn.classList.toggle('ring-2', active);
        btn.classList.toggle('ring-md-primary', active);
        btn.classList.toggle('scale-110', active);
    });

    const customWrap = document.getElementById('custom-picker-wrap');
    if (customWrap) {
        const isCustom = themeName === 'custom';
        customWrap.classList.toggle('ring-2', isCustom);
        customWrap.classList.toggle('ring-md-primary', isCustom);
        customWrap.classList.toggle('border-2', !isCustom);
        customWrap.classList.toggle('border-md-outline', !isCustom);
    }
}

export function updateChromeThemeColor() {
    const bg = getComputedStyle(document.documentElement)
        .getPropertyValue('--md-background')
        .trim() || (document.documentElement.classList.contains('dark') ? '#141218' : '#fef7ff');

    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
    }
    meta.setAttribute('content', bg);
}

export function executeThemeTransition(callback, event = null) {
    if (typeof callback !== 'function') return;

    const canViewTransition =
        typeof document.startViewTransition === 'function' &&
        !prefersReducedMotion();

    // If a previous transition is still running, skip it cleanly so it never locks up
    if (activeTransition) {
        try { activeTransition.skipTransition?.(); } catch {}
        activeTransition = null;
    }

    if (!canViewTransition) {
        callback();
        updateChromeThemeColor();
        return;
    }

    const x = event?.clientX ?? window.innerWidth / 2;
    const y = event?.clientY ?? window.innerHeight / 2;
    const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
    );

    try {
        const transition = document.startViewTransition(() => {
            callback();
            updateChromeThemeColor();
        });
        activeTransition = transition;

        transition.ready
            .then(() => {
                document.documentElement.animate(
                    {
                        clipPath: [
                            `circle(0px at ${x}px ${y}px)`,
                            `circle(${endRadius}px at ${x}px ${y}px)`
                        ]
                    },
                    {
                        duration: 460,
                        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                        pseudoElement: '::view-transition-new(root)'
                    }
                );
            })
            .catch(() => {});

        transition.finished
            .catch(() => {})
            .finally(() => {
                if (activeTransition === transition) activeTransition = null;
            });
    } catch {
        activeTransition = null;
        callback();
        updateChromeThemeColor();
    }
}

export function setTheme(themeName, shouldSave = true) {
    const safeTheme = ALLOWED_THEMES.includes(themeName) && themeName !== 'custom' && themeName !== 'video'
        ? themeName
        : 'lavender';

    // Always wipe inline custom vars so CSS theme tokens take full control
    clearCustomThemeVars();
    document.documentElement.setAttribute('data-theme', safeTheme);
    highlightActiveSwatch(safeTheme);
    updateChromeThemeColor();

    if (shouldSave) {
        savePrefs({ theme: safeTheme });
    }
}

function hexToHsl(hex) {
    let clean = (hex || '#d0bcff').replace('#', '');
    if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
    const num = parseInt(clean, 16);
    if (Number.isNaN(num)) return { h: 265, s: 65, l: 70 };

    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            default: h = (r - g) / d + 4; break;
        }
        h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function generateCustomTheme(hex, shouldSave = true) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return;

    const { h, s } = hexToHsl(hex);
    const sat = Math.max(30, Math.min(82, s));
    const isDark = document.documentElement.classList.contains('dark');
    const rootStyle = document.documentElement.style;

    document.documentElement.setAttribute('data-theme', 'custom');

    if (isDark) {
        rootStyle.setProperty('--md-primary', `hsl(${h} ${sat}% 80%)`);
        rootStyle.setProperty('--md-on-primary', `hsl(${h} ${Math.min(sat, 65)}% 20%)`);
        rootStyle.setProperty('--md-primary-container', `hsl(${h} ${Math.min(sat, 50)}% 30%)`);
        rootStyle.setProperty('--md-on-primary-container', `hsl(${h} ${sat}% 92%)`);
        rootStyle.setProperty('--md-secondary', `hsl(${h} 24% 78%)`);
        rootStyle.setProperty('--md-on-secondary', `hsl(${h} 22% 20%)`);
        rootStyle.setProperty('--md-secondary-container', `hsl(${h} 20% 28%)`);
        rootStyle.setProperty('--md-on-secondary-container', `hsl(${h} 28% 90%)`);
        rootStyle.setProperty('--md-background', `hsl(${h} 16% 8%)`);
        rootStyle.setProperty('--md-surface', `hsl(${h} 16% 8%)`);
        rootStyle.setProperty('--md-surface-container', `hsl(${h} 15% 13%)`);
        rootStyle.setProperty('--md-surface-container-high', `hsl(${h} 15% 17%)`);
        rootStyle.setProperty('--md-surface-container-highest', `hsl(${h} 15% 22%)`);
        rootStyle.setProperty('--md-on-surface', `hsl(${h} 12% 91%)`);
        rootStyle.setProperty('--md-on-surface-variant', `hsl(${h} 12% 76%)`);
        rootStyle.setProperty('--md-outline', `hsl(${h} 10% 56%)`);
        rootStyle.setProperty('--md-outline-variant', `hsl(${h} 14% 28%)`);
    } else {
        rootStyle.setProperty('--md-primary', `hsl(${h} ${sat}% 42%)`);
        rootStyle.setProperty('--md-on-primary', '#ffffff');
        rootStyle.setProperty('--md-primary-container', `hsl(${h} ${Math.min(sat + 8, 90)}% 90%)`);
        rootStyle.setProperty('--md-on-primary-container', `hsl(${h} ${sat}% 16%)`);
        rootStyle.setProperty('--md-secondary', `hsl(${h} 20% 40%)`);
        rootStyle.setProperty('--md-on-secondary', '#ffffff');
        rootStyle.setProperty('--md-secondary-container', `hsl(${h} 28% 90%)`);
        rootStyle.setProperty('--md-on-secondary-container', `hsl(${h} 24% 16%)`);
        rootStyle.setProperty('--md-background', `hsl(${h} 30% 98%)`);
        rootStyle.setProperty('--md-surface', `hsl(${h} 30% 98%)`);
        rootStyle.setProperty('--md-surface-container', `hsl(${h} 26% 94%)`);
        rootStyle.setProperty('--md-surface-container-high', `hsl(${h} 24% 91%)`);
        rootStyle.setProperty('--md-surface-container-highest', `hsl(${h} 22% 87%)`);
        rootStyle.setProperty('--md-on-surface', `hsl(${h} 14% 12%)`);
        rootStyle.setProperty('--md-on-surface-variant', `hsl(${h} 12% 32%)`);
        rootStyle.setProperty('--md-outline', `hsl(${h} 10% 48%)`);
        rootStyle.setProperty('--md-outline-variant', `hsl(${h} 18% 80%)`);
    }

    highlightActiveSwatch('custom');
    updateChromeThemeColor();

    if (shouldSave) {
        savePrefs({ theme: 'custom', customColor: hex });
    }
}

export function toggleDarkMode(forceDark, onUpdate) {
    const isForced = typeof forceDark === 'boolean';
    const nextDark = isForced ? forceDark : !document.documentElement.classList.contains('dark');

    document.documentElement.classList.toggle('dark', nextDark);

    // Recompute custom theme tones if a custom/video theme is currently active
    const prefs = loadPrefs();
    const currentAttr = document.documentElement.getAttribute('data-theme');
    if (currentAttr === 'custom') {
        const picker = document.getElementById('custom-color-picker');
        const hex = picker?.value || prefs.customColor;
        if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
            generateCustomTheme(hex, false);
        }
    }

    updateChromeThemeColor();
    onUpdate?.();

    if (!isForced) {
        hapticTap('light');
        savePrefs({ dark: nextDark });
    }
}

export function shareThemeUrl(lang = 'de') {
    const prefs = loadPrefs();
    const url = new URL(window.location.href);
    url.searchParams.set('dark', document.documentElement.classList.contains('dark') ? '1' : '0');
    const activeTheme = document.documentElement.getAttribute('data-theme') || prefs.theme || 'lavender';
    url.searchParams.set('theme', activeTheme);
    if (activeTheme === 'custom' && prefs.customColor) {
        url.searchParams.set('color', prefs.customColor.replace('#', ''));
    } else {
        url.searchParams.delete('color');
    }

    copyTextSafe(url.toString());
    hapticTap('medium');
    showToast(
        lang === 'de' ? 'Design-Link kopiert!' : 'Theme link copied!',
        'ph-palette'
    );
}

export function applyUrlThemeOverrides(onUpdate) {
    try {
        const params = new URLSearchParams(window.location.search);
        const darkParam = params.get('dark');
        if (darkParam === '1' || darkParam === '0') {
            toggleDarkMode(darkParam === '1', onUpdate);
        }

        const themeParam = params.get('theme');
        const colorParam = params.get('color');
        if (themeParam === 'custom' && colorParam && /^[0-9a-fA-F]{6}$/.test(colorParam)) {
            const hex = `#${colorParam}`;
            const picker = document.getElementById('custom-color-picker');
            if (picker) picker.value = hex;
            generateCustomTheme(hex, false);
        } else if (themeParam && ALLOWED_THEMES.includes(themeParam) && themeParam !== 'custom' && themeParam !== 'video') {
            setTheme(themeParam, false);
        }
    } catch {}
}
