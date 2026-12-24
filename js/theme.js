import { STORAGE_KEY, ALLOWED_THEMES, I18N } from './config.js';
import { prefersReducedMotion, hapticTap, copyTextSafe, showToast, triggerColorChangeCascade } from './motion.js';

export function loadPrefs() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) || {}) : {};
    } catch {
        return {};
    }
}

export function savePrefs(partial) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadPrefs(), ...partial }));
    } catch {}
}

export function updateChromeThemeColor() {
    const meta = document.getElementById('meta-theme-color');
    if (!meta) return;
    requestAnimationFrame(() => {
        try {
            const bg = getComputedStyle(document.documentElement).getPropertyValue('--md-body-bg').trim();
            if (bg) meta.setAttribute('content', bg);
        } catch {}
    });
}

export function executeThemeTransition(actionCallback, event) {
    hapticTap('medium');
    if (typeof document.startViewTransition !== 'function' || prefersReducedMotion() || !event) {
        actionCallback();
        triggerColorChangeCascade(event);
        return;
    }

    const x = event.clientX ?? window.innerWidth / 2;
    const y = event.clientY ?? window.innerHeight / 2;
    const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    try {
        const vt = document.startViewTransition(() => actionCallback());
        vt.ready.then(() => {
            document.documentElement.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
                { duration: 480, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' }
            );
        }).catch(() => {});
        vt.finished.then(() => triggerColorChangeCascade(event)).catch(() => {});
    } catch {
        actionCallback();
        triggerColorChangeCascade(event);
    }
}

export function setTheme(themeName, shouldSave = false) {
    if (!ALLOWED_THEMES.includes(themeName)) return;
    document.documentElement.setAttribute('data-theme', themeName);
    document.querySelectorAll('.theme-btn').forEach((btn) => {
        const active = btn.dataset.target === themeName;
        btn.classList.toggle('is-active', active);
        btn.classList.toggle('ring-2', active);
        btn.classList.toggle('ring-md-primary', active);
        btn.classList.toggle('ring-transparent', !active);
    });
    const wrap = document.getElementById('custom-picker-wrap');
    if (wrap) {
        wrap.classList.remove('ring-2', 'ring-md-primary');
        wrap.classList.add('border-2', 'border-md-outline');
    }
    updateChromeThemeColor();
    if (shouldSave) savePrefs({ theme: themeName });
}

export function generateCustomTheme(hexColor, shouldSave = false) {
    if (typeof hexColor !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hexColor)) return;
    const r = parseInt(hexColor.slice(1, 3), 16) / 255;
    const g = parseInt(hexColor.slice(3, 5), 16) / 255;
    const b = parseInt(hexColor.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6;
    }

    h = Math.round(h * 360);
    s = Math.round(s * 100);
    const c = (off) => Math.max(0, s - off);
    const isDark = document.documentElement.classList.contains('dark');

    const css = !isDark
        ? `:root[data-theme="custom"], [data-theme="custom"] {
            --md-primary: hsl(${h},${s}%,40%); --md-on-primary: #fff;
            --md-primary-container: hsl(${h},${c(45)}%,90%); --md-on-primary-container: hsl(${h},${s}%,12%);
            --md-secondary-container: hsl(${h},${c(55)}%,92%); --md-on-secondary-container: hsl(${h},${s}%,16%);
            --md-surface: hsl(${h},${c(40)}%,99%); --md-on-surface: hsl(${h},${c(15)}%,12%);
            --md-surface-variant: hsl(${h},${c(30)}%,90%); --md-on-surface-variant: hsl(${h},${c(20)}%,30%);
            --md-surface-container-low: hsl(${h},${c(40)}%,97%); --md-surface-container: hsl(${h},${c(40)}%,95%);
            --md-surface-container-high: hsl(${h},${c(35)}%,92%); --md-surface-container-highest: hsl(${h},${c(35)}%,89%);
            --md-outline: hsl(${h},${c(40)}%,48%); --md-outline-variant: hsl(${h},${c(35)}%,80%);
            --md-body-bg: hsl(${h},${c(40)}%,95%);
        }`
        : `.dark[data-theme="custom"] {
            --md-primary: hsl(${h},${s}%,75%); --md-on-primary: hsl(${h},${s}%,12%);
            --md-primary-container: hsl(${h},${s}%,26%); --md-on-primary-container: hsl(${h},${s}%,94%);
            --md-secondary-container: hsl(${h},${c(20)}%,24%); --md-on-secondary-container: hsl(${h},${c(10)}%,92%);
            --md-surface: hsl(${h},${c(15)}%,9%); --md-on-surface: hsl(${h},${c(10)}%,92%);
            --md-surface-variant: hsl(${h},${c(15)}%,30%); --md-on-surface-variant: hsl(${h},${c(20)}%,78%);
            --md-surface-container-low: hsl(${h},${c(12)}%,12%); --md-surface-container: hsl(${h},${c(12)}%,14%);
            --md-surface-container-high: hsl(${h},${c(12)}%,18%); --md-surface-container-highest: hsl(${h},${c(12)}%,22%);
            --md-outline: hsl(${h},${c(15)}%,58%); --md-outline-variant: hsl(${h},${c(15)}%,30%);
            --md-body-bg: hsl(${h},${c(15)}%,9%);
        }`;

    const styleTag = document.getElementById('custom-theme-style');
    if (styleTag) styleTag.textContent = css;
    document.documentElement.setAttribute('data-theme', 'custom');

    document.querySelectorAll('.theme-btn').forEach((btn) => {
        btn.classList.remove('is-active', 'ring-2', 'ring-md-primary');
        btn.classList.add('ring-transparent');
    });
    const wrap = document.getElementById('custom-picker-wrap');
    if (wrap) {
        wrap.classList.remove('border-2', 'border-md-outline');
        wrap.classList.add('ring-2', 'ring-md-primary');
    }
    updateChromeThemeColor();
    if (shouldSave) savePrefs({ theme: 'custom', customColor: hexColor });
}

export function toggleDarkMode(forceDark, onUpdate) {
    const html = document.documentElement;
    const isForced = typeof forceDark === 'boolean';
    const next = isForced ? forceDark : !html.classList.contains('dark');
    html.classList.toggle('dark', next);
    if (html.getAttribute('data-theme') === 'custom') {
        const picker = document.getElementById('custom-color-picker');
        if (picker) generateCustomTheme(picker.value, false);
    }
    onUpdate?.();
    updateChromeThemeColor();
    if (!isForced) savePrefs({ dark: next });
}

export function shareThemeUrl(currentLang) {
    try {
        const params = new URLSearchParams();
        const activeTheme = document.documentElement.getAttribute('data-theme') || 'lavender';
        params.set('theme', activeTheme);
        params.set('mode', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
        if (activeTheme === 'custom') {
            const picker = document.getElementById('custom-color-picker');
            if (picker?.value) params.set('customColor', picker.value.replace('#', ''));
        }
        const base = window.location.origin && window.location.origin !== 'null'
            ? `${window.location.origin}${window.location.pathname}`
            : window.location.href.split('?')[0];
        copyTextSafe(`${base}?${params.toString()}`);
        hapticTap('medium');
        showToast(I18N[currentLang].themeCopied, 'ph-share-fat');
    } catch {}
}

export function applyUrlThemeOverrides(onUpdate) {
    try {
        const params = new URLSearchParams(window.location.search);
        if (!params.toString()) return;

        const modeParam = params.get('mode');
        const darkParam = params.get('dark');
        if (modeParam === 'dark' || modeParam === 'light') toggleDarkMode(modeParam === 'dark', onUpdate);
        else if (darkParam === '1' || darkParam === '0') toggleDarkMode(darkParam === '1', onUpdate);

        const themeParam = params.get('theme');
        const customCol = params.get('customColor');
        if (themeParam === 'custom' && customCol && /^[0-9a-fA-F]{6}$/.test(customCol)) {
            const hex = `#${customCol}`;
            const picker = document.getElementById('custom-color-picker');
            if (picker) picker.value = hex;
            generateCustomTheme(hex, false);
        } else if (ALLOWED_THEMES.includes(themeParam) && themeParam !== 'custom') {
            setTheme(themeParam, false);
        }
    } catch {}
}