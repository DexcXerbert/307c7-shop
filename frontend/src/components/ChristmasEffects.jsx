import { useMemo } from "react";
import "./ChristmasEffects.css";

const SNOWFLAKES = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${(i * 4.2 + (i % 3) * 1.5) % 100}%`,
    size: `${10 + (i % 4) * 4}px`,
    duration: `${8 + (i % 6) * 2.2}s`,
    delay: `${-((i * 1.3) % 10)}s`,
    drift: `${i % 2 === 0 ? 18 : -18}px`,
    opacity: 0.35 + (i % 4) * 0.14,
}));

const BULB_COLORS = ["red", "gold", "green", "ice"];

function ChristmasEffects() {
    const bulbs = useMemo(
        () =>
            Array.from({ length: 22 }, (_, i) => ({
                id: i,
                color: BULB_COLORS[i % BULB_COLORS.length],
                delay: `${(i % 5) * 0.25}s`,
            })),
        []
    );

    return (
        <>
            {/* Dải đèn nhấp nháy Giáng sinh trên cùng */}
            <div className="xmas-lights" aria-hidden="true">
                {bulbs.map((bulb) => (
                    <span
                        key={bulb.id}
                        className={`xmas-bulb xmas-bulb--${bulb.color}`}
                        style={{ animationDelay: bulb.delay }}
                    />
                ))}
            </div>

            {/* Hiệu ứng tuyết rơi phủ toàn trang (không chặn thao tác) */}
            <div className="xmas-snow-layer" aria-hidden="true">
                {SNOWFLAKES.map((flake) => (
                    <span
                        key={flake.id}
                        className="xmas-flake"
                        style={{
                            left: flake.left,
                            fontSize: flake.size,
                            animationDuration: flake.duration,
                            animationDelay: flake.delay,
                            opacity: flake.opacity,
                            "--xmas-drift": flake.drift,
                        }}
                    >
                        ❄
                    </span>
                ))}
            </div>
        </>
    );
}

export default ChristmasEffects;