"use client";

import { useEffect, useRef, useState } from "react";

export default function ScrollReveal({
    children,
    className = "",
    delayMs = 0,
}: {
    children: React.ReactNode;
    className?: string;
    delayMs?: number;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [hidden, setHidden] = useState(false);
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof window === "undefined") return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

        const rect = el.getBoundingClientRect();
        // Only animate elements that start below the initial fold so above-the-fold never flickers
        if (rect.top <= window.innerHeight * 0.94) {
            return;
        }

        setHidden(true);
        setVisible(false);

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setVisible(true);
                        observer.unobserve(entry.target);
                    }
                }
            },
            { rootMargin: "0px 0px -24px 0px", threshold: 0.04 }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={ref}
            style={
                hidden
                    ? {
                          opacity: visible ? 1 : 0,
                          transform: visible ? "translate3d(0, 0, 0)" : "translate3d(0, 14px, 0)",
                          transition: `opacity 420ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 420ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
                          willChange: visible ? "auto" : "opacity, transform",
                      }
                    : undefined
            }
            className={className}
        >
            {children}
        </div>
    );
}
