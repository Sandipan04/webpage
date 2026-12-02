/* =========================================================
   js/background.js
   Minimalist Contour Waves — slow-drifting harmonic
   level-curve isolines rendered via Marching Squares.
   Stronger in desktop outer margins & hero; softened behind
   reading prose via .monograph-layout veil in global.css.
   ========================================================= */

(function () {
    const CELL = 28;
    const FPS = 20;
    const FRAME_INTERVAL = 1000 / FPS;
    const LEVELS = [
        { value: -1.05, accent: false },
        { value: -0.7, accent: false },
        { value: -0.35, accent: false },
        { value: 0.0, accent: true },
        { value: 0.35, accent: false },
        { value: 0.7, accent: true },
        { value: 1.05, accent: false },
    ];

    // Lookup table of edge pairs for each 4-bit Marching Squares case (BL=1, BR=2, TR=4, TL=8)
    // Edges: 0=bottom, 1=right, 2=top, 3=left
    const CASES = [
        [],
        [[3, 0]],
        [[0, 1]],
        [[3, 1]],
        [[1, 2]],
        [[3, 0], [1, 2]],
        [[0, 2]],
        [[3, 2]],
        [[2, 3]],
        [[2, 0]],
        [[0, 1], [2, 3]],
        [[2, 1]],
        [[1, 3]],
        [[1, 0]],
        [[0, 3]],
        [],
    ];

    function readColors() {
        const styles = getComputedStyle(document.documentElement);
        return {
            base: styles.getPropertyValue("--motif-stroke").trim() || "rgba(31, 27, 22, 0.14)",
            accent: styles.getPropertyValue("--motif-accent").trim() || "rgba(30, 58, 95, 0.30)",
        };
    }

    function field(x, y, t) {
        const nx = x * 0.0042;
        const ny = y * 0.0042;
        return (
            Math.sin(nx * 1.15 + t * 0.16) * Math.cos(ny * 1.05 - t * 0.12) +
            0.55 * Math.sin((nx + ny) * 0.9 - t * 0.09) +
            0.35 * Math.cos((nx - 0.7 * ny) * 1.3 + t * 0.08)
        );
    }

    function interp(a, b, level) {
        const diff = b - a;
        if (Math.abs(diff) < 1e-6) return 0.5;
        const t = (level - a) / diff;
        return t < 0 ? 0 : t > 1 ? 1 : t;
    }

    function edgePoint(edge, x, y, cell, vBL, vBR, vTR, vTL, level) {
        switch (edge) {
            case 0: return [x + interp(vBL, vBR, level) * cell, y + cell];
            case 1: return [x + cell, y + (1 - interp(vBR, vTR, level)) * cell];
            case 2: return [x + interp(vTL, vTR, level) * cell, y];
            default: return [x, y + (1 - interp(vBL, vTL, level)) * cell];
        }
    }

    window.initBackground = function initBackground() {
        if (document.getElementById("contour-canvas")) return;

        const canvas = document.createElement("canvas");
        canvas.id = "contour-canvas";
        canvas.className = "contour-canvas";
        canvas.setAttribute("aria-hidden", "true");
        document.body.prepend(canvas);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let cols = 0;
        let rows = 0;
        let grid = new Float32Array(0);
        let colors = readColors();
        let rafId = 0;
        let lastFrame = 0;
        let simTime = 0;

        const reducedMotionQuery =
            window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

        function shouldAnimate() {
            return (
                width >= 768 &&
                !document.hidden &&
                !(reducedMotionQuery && reducedMotionQuery.matches)
            );
        }

        function startAnimationLoop() {
            if (!rafId && shouldAnimate()) {
                lastFrame = 0;
                rafId = requestAnimationFrame(tick);
            }
        }

        function stopAnimationLoop() {
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
        }

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            cols = Math.ceil(width / CELL) + 1;
            rows = Math.ceil(height / CELL) + 1;
            grid = new Float32Array(cols * rows);
            drawFrame(simTime);
            if (shouldAnimate()) {
                startAnimationLoop();
            } else {
                stopAnimationLoop();
            }
        }

        function drawFrame(t) {
            ctx.clearRect(0, 0, width, height);

            for (let r = 0; r < rows; r++) {
                const y = r * CELL;
                const rowOffset = r * cols;
                for (let c = 0; c < cols; c++) {
                    grid[rowOffset + c] = field(c * CELL, y, t);
                }
            }

            ctx.lineWidth = 1;
            ctx.lineCap = "round";

            for (let l = 0; l < LEVELS.length; l++) {
                const { value, accent } = LEVELS[l];
                ctx.strokeStyle = accent ? colors.accent : colors.base;
                ctx.beginPath();

                for (let r = 0; r < rows - 1; r++) {
                    const y = r * CELL;
                    const row0 = r * cols;
                    const row1 = (r + 1) * cols;

                    for (let c = 0; c < cols - 1; c++) {
                        const x = c * CELL;
                        const vTL = grid[row0 + c];
                        const vTR = grid[row0 + c + 1];
                        const vBL = grid[row1 + c];
                        const vBR = grid[row1 + c + 1];

                        const mask =
                            (vBL >= value ? 1 : 0) |
                            (vBR >= value ? 2 : 0) |
                            (vTR >= value ? 4 : 0) |
                            (vTL >= value ? 8 : 0);

                        const segments = CASES[mask];
                        if (!segments.length) continue;

                        for (let s = 0; s < segments.length; s++) {
                            const [e0, e1] = segments[s];
                            const p0 = edgePoint(e0, x, y, CELL, vBL, vBR, vTR, vTL, value);
                            const p1 = edgePoint(e1, x, y, CELL, vBL, vBR, vTR, vTL, value);
                            ctx.moveTo(p0[0], p0[1]);
                            ctx.lineTo(p1[0], p1[1]);
                        }
                    }
                }
                ctx.stroke();
            }
        }

        function tick(now) {
            if (!shouldAnimate()) {
                rafId = 0;
                return;
            }
            rafId = requestAnimationFrame(tick);
            if (now - lastFrame < FRAME_INTERVAL) return;
            const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0.05;
            lastFrame = now;
            simTime += dt;
            drawFrame(simTime);
        }

        let resizeTimer;
        window.addEventListener("resize", () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(resize, 150);
        });

        document.addEventListener("visibilitychange", () => {
            if (shouldAnimate()) {
                startAnimationLoop();
            } else {
                stopAnimationLoop();
            }
        });

        document.addEventListener("themechange", () => {
            colors = readColors();
            drawFrame(simTime);
        });

        if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
            reducedMotionQuery.addEventListener("change", () => {
                drawFrame(simTime);
                if (shouldAnimate()) {
                    startAnimationLoop();
                } else {
                    stopAnimationLoop();
                }
            });
        }

        resize();
    };
})();
