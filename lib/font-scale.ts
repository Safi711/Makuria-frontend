/** Shared by FontSizeControl (client) and the root layout's pre-paint script. */
export const FONT_SCALE_KEY = "mk-font-scale";
export const FONT_SCALE_LEVELS = [100, 112.5, 125, 137.5];

/** Applies the saved text size before first paint, so the page does not jump. */
export const FONT_SCALE_SCRIPT = `try{var s=parseFloat(localStorage.getItem("${FONT_SCALE_KEY}"));if(s>100&&s<=137.5)document.documentElement.style.fontSize=s+"%"}catch(e){}`;
