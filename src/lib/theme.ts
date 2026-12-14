/**
 * Light and dark theme. With nothing chosen the page follows the system's colour scheme;
 * the theme button stores a choice in localStorage and sets data-theme on <html>, which
 * tokens.css turns into `color-scheme`. static/theme.js repeats the read before the page
 * paints, so keep STORAGE_KEY and the accepted values in step with it.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'farmd:theme';

/** Page background in each theme (--color-bg in tokens.css), for the browser's theme-color. */
export const THEME_COLOR: Record<Theme, string> = { light: '#fffaf0', dark: '#17130e' };

export function parseTheme(raw: unknown): Theme | null {
	return raw === 'light' || raw === 'dark' ? raw : null;
}

export function loadTheme(): Theme | null {
	try {
		return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
	} catch {
		return null; // storage blocked: follow the system
	}
}

/**
 * The choice to store when the button flips the theme. Picking the theme the system already
 * uses stores nothing, so the page goes back to following the system.
 */
export function toggledChoice(current: Theme, system: Theme): Theme | null {
	const next: Theme = current === 'dark' ? 'light' : 'dark';
	return next === system ? null : next;
}

export function saveTheme(choice: Theme | null): void {
	try {
		if (choice) localStorage.setItem(THEME_STORAGE_KEY, choice);
		else localStorage.removeItem(THEME_STORAGE_KEY);
	} catch {
		/* storage blocked: the theme still changes for this page */
	}
}

export function applyTheme(choice: Theme | null): void {
	const root = document.documentElement;
	if (choice) root.dataset.theme = choice;
	else delete root.dataset.theme;
}
