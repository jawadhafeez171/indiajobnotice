/**
 * Light / dark mode (25 Dec, owner's choice): light by default whatever the phone's setting. A visitor's choice is kept
 * in localStorage (THEME_KEY) and put on <html class="dark"> before the page draws (THEME_SCRIPT, in the layout's head).
 */
export const THEME_KEY = "ijn_theme";
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;
