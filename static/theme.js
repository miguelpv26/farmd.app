// Applies a theme picked with the theme button before the page paints, so it never flashes
// the system's theme first. Loaded from <head> in src/app.html as a file, not inline, because
// the CSP allows only hashed inline scripts. Keep in step with src/lib/theme.ts.
try {
	const theme = localStorage.getItem('farmd:theme');
	if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {
	// Storage blocked: follow the system.
}
