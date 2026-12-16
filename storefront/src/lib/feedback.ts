"use client";

export function triggerHaptic(pattern: number | number[] = 10) {
    try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
            navigator.vibrate(pattern);
        }
    } catch {
        // Ignore unsupported vibration environments
    }
}

export function triggerCartAddFeedback(isFirstItemInCart: boolean) {
    if (isFirstItemInCart) {
        triggerHaptic([14, 24, 16]);
    } else {
        triggerHaptic(10);
    }
}
