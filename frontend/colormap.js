/**
 * Colormap utilities for brain visualization.
 * Supports Hot, Viridis, Plasma palettes with runtime switching.
 */

// ===== Colormap Stop Definitions =====
const COLORMAPS = {
    hot: [
        { t: 0.0, r: 0.1, g: 0.0, b: 0.0 },
        { t: 0.2, r: 0.55, g: 0.0, b: 0.0 },
        { t: 0.4, r: 1.0, g: 0.0, b: 0.0 },
        { t: 0.6, r: 1.0, g: 0.55, b: 0.0 },
        { t: 0.8, r: 1.0, g: 1.0, b: 0.0 },
        { t: 1.0, r: 1.0, g: 1.0, b: 1.0 },
    ],
    viridis: [
        { t: 0.0, r: 0.267, g: 0.004, b: 0.329 },
        { t: 0.25, r: 0.282, g: 0.140, b: 0.458 },
        { t: 0.5, r: 0.127, g: 0.566, b: 0.550 },
        { t: 0.75, r: 0.454, g: 0.810, b: 0.337 },
        { t: 1.0, r: 0.993, g: 0.906, b: 0.144 },
    ],
    plasma: [
        { t: 0.0, r: 0.050, g: 0.030, b: 0.528 },
        { t: 0.25, r: 0.494, g: 0.012, b: 0.658 },
        { t: 0.5, r: 0.798, g: 0.280, b: 0.470 },
        { t: 0.75, r: 0.973, g: 0.585, b: 0.253 },
        { t: 1.0, r: 0.940, g: 0.975, b: 0.131 },
    ],
};

// CSS gradient strings for legend bar
const COLORMAP_GRADIENTS = {
    hot: 'linear-gradient(to right, #1a0000, #550000, #ff0000, #ff8800, #ffff00, #ffffff)',
    viridis: 'linear-gradient(to right, #440154, #482878, #208f8d, #73d44d, #fde724)',
    plasma: 'linear-gradient(to right, #0d0887, #7e03a8, #cc4778, #f89540, #f0f921)',
};

let activeColormap = 'hot';

// ===== Diverging colormap (delta: blue → grey → red) =====
const DIVERGING_STOPS = [
    { t: 0.0, r: 0.0, g: 0.2, b: 1.0 },
    { t: 0.3, r: 0.0, g: 0.4, b: 0.8 },
    { t: 0.5, r: 0.15, g: 0.15, b: 0.15 },
    { t: 0.7, r: 0.8, g: 0.2, b: 0.0 },
    { t: 1.0, r: 1.0, g: 0.35, b: 0.0 },
];

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function colorFromStops(stops, val) {
    val = Math.max(0, Math.min(1, val));
    for (let i = 0; i < stops.length - 1; i++) {
        const s0 = stops[i];
        const s1 = stops[i + 1];
        if (val >= s0.t && val <= s1.t) {
            const t = (val - s0.t) / (s1.t - s0.t);
            return [lerp(s0.r, s1.r, t), lerp(s0.g, s1.g, t), lerp(s0.b, s1.b, t)];
        }
    }
    return [1, 1, 1];
}

/**
 * Active colormap: uses whichever palette is currently selected (hot/viridis/plasma)
 */
function hotColor(val) {
    return colorFromStops(COLORMAPS[activeColormap], val);
}

/**
 * Diverging colormap for delta: -1 → blue, 0 → grey, +1 → red/orange
 */
function divergingColor(val) {
    const mapped = (val + 1) / 2;
    return colorFromStops(DIVERGING_STOPS, mapped);
}

/**
 * Sulcal background grey based on sulcal depth.
 */
function sulcalColor(sulcVal, minSulc, maxSulc) {
    const norm = (sulcVal - minSulc) / (maxSulc - minSulc + 1e-8);
    const grey = 0.35 + norm * 0.35;
    return [grey, grey, grey];
}
