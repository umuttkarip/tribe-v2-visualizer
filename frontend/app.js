/**
 * TRIBE v2 Brain Activity Visualizer — Full Feature Set
 * Three.js + Chart.js + Raycasting + Gauge + Export + Camera Presets
 */

// ===== State =====
let scene, camera, renderer, controls, raycaster, mouse;
let brainMeshLH, brainMeshRH;
let meshData = {}, sulcStats = { lh: {}, rh: {} };
let currentMeshType = 'pial';
let viewMode = 'live';
let threshold = 0.30;
let globalP99 = 1.0, deltaP99 = 1.0;
let nTimesteps = 0;
let lastRenderedTime = -1;
let dataCache = {}, deltaCache = {}, pendingFetches = {};
let activeROI = 'all';
let atlasData = null;
let timeseriesChart = null, trackerLine = null;
let cumulativeData = null;
let asymmetryTs = null;
let waveformRms = null;
let animatingCamera = false;

// ===== DOM =====
const canvas = document.getElementById('brain-canvas');
const video = document.getElementById('video-player');
const playBtn = document.getElementById('play-btn');
const progressBar = document.getElementById('progress-bar');
const progressTime = document.getElementById('progress-time');
const thresholdSlider = document.getElementById('threshold-slider');
const thresholdValue = document.getElementById('threshold-value');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const currentTsEl = document.getElementById('current-ts');
const totalTsEl = document.getElementById('total-ts');
const infoTimesteps = document.getElementById('info-timesteps');
const infoMode = document.getElementById('info-mode');
const legendBar = document.getElementById('legend-bar');
const tooltip = document.getElementById('brain-tooltip');
const gaugeNeedle = document.getElementById('gauge-needle');
const gaugeValueEl = document.getElementById('gauge-value');

// ===== Three.js Init =====
function initScene() {
    scene = new THREE.Scene();
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 2000);
    camera.position.set(0, 15, 340);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const d1 = new THREE.DirectionalLight(0xffffff, 0.7);
    d1.position.set(50, 50, 50); scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xaabbff, 0.3);
    d2.position.set(-50, -20, -50); scene.add(d2);

    controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.8;
    controls.minDistance = 40;
    controls.maxDistance = 800;
    controls.target.set(5, 0, 0);

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    window.addEventListener('resize', onResize);
    
    // Robust Raycasting Click handler via pointer events (solves OrbitControls interference)
    let pointerDownPos = null;
    let pointerDownTime = 0;
    
    canvas.addEventListener('pointerdown', (e) => {
        // Only track left-clicks (button 0) or touches
        if (e.button !== 0 && e.pointerType === 'mouse') return; 
        pointerDownPos = { x: e.clientX, y: e.clientY };
        pointerDownTime = performance.now();
    }, { capture: true });

    canvas.addEventListener('pointerup', (e) => {
        if (!pointerDownPos) return;
        
        const duration = performance.now() - pointerDownTime;
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        pointerDownPos = null; // Clear state
        
        // If the user held the mouse longer than 400ms OR dragged more than 5 pixels, ignore it
        if (duration > 400 || Math.sqrt(dx*dx + dy*dy) > 5) return;
        
        onCanvasClick(e);
    }, { capture: true });
}

function onResize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
}

// ===== Raycasting Tooltip (Click-based) =====
function onCanvasClick(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const meshes = [brainMeshLH, brainMeshRH].filter(Boolean);
    const intersects = raycaster.intersectObjects(meshes, false);

    if (intersects.length > 0) {
        const hit = intersects[0];
        const mesh = hit.object;
        const hemi = mesh === brainMeshLH ? 'lh' : 'rh';
        const vIdx = closestVertex(hit, mesh);

        if (atlasData && atlasData.hemi_labels && atlasData.label_names) {
            const labelId = atlasData.hemi_labels[hemi][vIdx];
            const regionName = (atlasData.label_names[labelId] || 'Unknown').replace(/_/g, ' ');
            const s0 = Math.floor(video.currentTime);
            let actVal = 0;
            if (dataCache[s0]) actVal = dataCache[s0][hemi][vIdx] || 0;
            const roiName = findROIForVertex(hemi, vIdx);

            tooltip.innerHTML =
                `<div class="tt-region">${regionName}</div>` +
                `<div class="tt-hemi">${hemi === 'lh' ? t('hemiLeft') : t('hemiRight')} ${t('hemisphere')} · ${t('tooltipVertex')} ${vIdx}</div>` +
                `<div>${t('chartAct')}: <span class="tt-value">${actVal.toFixed(4)}</span></div>` +
                (roiName ? `<div>${t('roiRegion')} ${roiName}</div>` : '');
            tooltip.style.left = (event.clientX - rect.left + 15) + 'px';
            tooltip.style.top = (event.clientY - rect.top - 10) + 'px';
            tooltip.style.opacity = '1';
            tooltip.classList.remove('hidden');
        }
    } else {
        tooltip.style.opacity = '0';
        tooltip.classList.add('hidden');
    }
}

function closestVertex(intersection, mesh) {
    const face = intersection.face;
    const pos = mesh.geometry.attributes.position;
    const point = intersection.point;
    const local = mesh.worldToLocal(point.clone());
    let minDist = Infinity, closest = face.a;
    for (const vi of [face.a, face.b, face.c]) {
        const dx = pos.getX(vi) - local.x;
        const dy = pos.getY(vi) - local.y;
        const dz = pos.getZ(vi) - local.z;
        const dist = dx*dx + dy*dy + dz*dz;
        if (dist < minDist) { minDist = dist; closest = vi; }
    }
    return closest;
}

function findROIForVertex(hemi, idx) {
    if (!atlasData) return null;
    for (const [key, roi] of Object.entries(atlasData.rois)) {
        if (roi[`${hemi}_indices`].includes(idx)) return roi.name;
    }
    return null;
}

// ===== Camera Presets =====
const CAMERA_VIEWS = {
    dorsal: { pos: [5, 300, 0], target: [5, 0, 0] },
    left: { pos: [-300, 15, 0], target: [5, 0, 0] },
    front: { pos: [5, 15, 300], target: [5, 0, 0] },
    posterior: { pos: [5, 15, -300], target: [5, 0, 0] },
};

function animateCamera(targetPos, targetLookAt, duration = 800) {
    if (animatingCamera) return;
    animatingCamera = true;
    const startTarget = controls.target.clone();
    const endTarget = new THREE.Vector3(...targetLookAt);
    const startPos = camera.position.clone();
    const endPos = new THREE.Vector3(...targetPos);
    
    // Instead of linear position, interpolate spherically from target
    const startSph = new THREE.Spherical().setFromVector3(startPos.clone().sub(startTarget));
    const endSph = new THREE.Spherical().setFromVector3(endPos.clone().sub(endTarget));
    
    // Fix shortest path for theta (longitude)
    let dTheta = endSph.theta - startSph.theta;
    if (dTheta > Math.PI) endSph.theta -= Math.PI * 2;
    if (dTheta < -Math.PI) endSph.theta += Math.PI * 2;

    const startTime = performance.now();

    function step(now) {
        let t = (now - startTime) / duration;
        if (t > 1) t = 1;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // easeInOutQuad
        
        controls.target.lerpVectors(startTarget, endTarget, ease);
        
        const currentSph = new THREE.Spherical(
            THREE.MathUtils.lerp(startSph.radius, endSph.radius, ease),
            THREE.MathUtils.lerp(startSph.phi, endSph.phi, ease),
            THREE.MathUtils.lerp(startSph.theta, endSph.theta, ease)
        );
        currentSph.makeSafe(); // prevent up vector flips exactly at poles
        
        camera.position.setFromSpherical(currentSph).add(controls.target);
        
        controls.update();
        if (t < 1) requestAnimationFrame(step);
        else animatingCamera = false;
    }
    requestAnimationFrame(step);
}

document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const view = CAMERA_VIEWS[btn.dataset.view];
        if (view) animateCamera(view.pos, view.target);
    });
});

// ===== Mesh Loading =====
async function loadJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed: ${url} (${res.status})`);
    return res.json();
}

async function loadAllMeshes() {
    loadingText.textContent = 'Loading brain meshes...';
    const files = ['lh_pial', 'rh_pial', 'lh_inflated', 'rh_inflated', 'lh_sulc', 'rh_sulc'];
    const results = await Promise.all(files.map(f => loadJSON(`/api/mesh/${f}.json`)));
    files.forEach((f, i) => { meshData[f] = results[i]; });
    for (const hemi of ['lh', 'rh']) {
        const sulc = meshData[`${hemi}_sulc`];
        sulcStats[hemi].min = Math.min(...sulc);
        sulcStats[hemi].max = Math.max(...sulc);
    }
}

function createBrainMesh(hemi, type) {
    const data = meshData[`${hemi}_${type}`];
    const vertices = new Float32Array(data.vertices.flat());
    const indices = new Uint32Array(data.faces.flat());
    const nVerts = data.vertices.length;
    const colors = new Float32Array(nVerts * 3);
    const sulc = meshData[`${hemi}_sulc`];
    const stats = sulcStats[hemi];
    for (let i = 0; i < nVerts; i++) {
        const [r, g, b] = sulcalColor(sulc[i], stats.min, stats.max);
        colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return new THREE.Mesh(geo, new THREE.MeshPhongMaterial({
        vertexColors: true, shininess: 30, specular: 0x222222, side: THREE.DoubleSide,
    }));
}

function buildBrainScene(type) {
    if (brainMeshLH) scene.remove(brainMeshLH);
    if (brainMeshRH) scene.remove(brainMeshRH);
    brainMeshLH = createBrainMesh('lh', type);
    brainMeshRH = createBrainMesh('rh', type);
    const offsetX = type === 'inflated' ? 14 : 0;
    brainMeshLH.position.set(-offsetX, 0, 0);
    brainMeshRH.position.set(offsetX, 0, 0);
    scene.add(brainMeshLH);
    scene.add(brainMeshRH);
    currentMeshType = type;
}

// ===== ROI =====
let roiSets = { lh: null, rh: null };
function updateROISets() {
    if (activeROI === 'all' || !atlasData || !atlasData.rois[activeROI]) {
        roiSets = { lh: null, rh: null };
    } else {
        roiSets.lh = new Set(atlasData.rois[activeROI].lh_indices);
        roiSets.rh = new Set(atlasData.rois[activeROI].rh_indices);
    }
}

// ===== Coloring =====
function colorHemi(mesh, data, hemi, p99, colorFn) {
    if (!mesh) return;
    const colors = mesh.geometry.attributes.color;
    const sulc = meshData[`${hemi}_sulc`];
    const stats = sulcStats[hemi];
    const invP99 = 1.0 / p99;
    const roiSet = roiSets[hemi];
    for (let i = 0; i < data.length; i++) {
        if (roiSet && !roiSet.has(i)) {
            const [r, g, b] = sulcalColor(sulc[i], stats.min, stats.max);
            colors.setXYZ(i, r * 0.4, g * 0.4, b * 0.4);
            continue;
        }
        const val = data[i] * invP99;
        const absVal = Math.abs(val);
        if (absVal > threshold) {
            const [r, g, b] = colorFn(val, absVal);
            colors.setXYZ(i, r, g, b);
        } else {
            const [r, g, b] = sulcalColor(sulc[i], stats.min, stats.max);
            colors.setXYZ(i, r, g, b);
        }
    }
    colors.needsUpdate = true;
}

const hotFn = (val, abs) => hotColor(Math.min(1, abs));
const divFn = (val) => divergingColor(Math.max(-1, Math.min(1, val)));

function colorHemiSmooth(mesh, dA, dB, frac, hemi, p99) {
    if (!mesh) return;
    const colors = mesh.geometry.attributes.color;
    const sulc = meshData[`${hemi}_sulc`];
    const stats = sulcStats[hemi];
    const invP99 = 1.0 / p99;
    const roiSet = roiSets[hemi];
    for (let i = 0; i < dA.length; i++) {
        if (roiSet && !roiSet.has(i)) {
            const [r, g, b] = sulcalColor(sulc[i], stats.min, stats.max);
            colors.setXYZ(i, r * 0.4, g * 0.4, b * 0.4);
            continue;
        }
        const rawVal = dA[i] * (1 - frac) + dB[i] * frac;
        const val = rawVal * invP99;
        const absVal = Math.abs(val);
        if (absVal > threshold) {
            const [r, g, b] = hotColor(Math.min(1, absVal));
            colors.setXYZ(i, r, g, b);
        } else {
            const [r, g, b] = sulcalColor(sulc[i], stats.min, stats.max);
            colors.setXYZ(i, r, g, b);
        }
    }
    colors.needsUpdate = true;
}

// ===== Data Fetching =====
async function ensureData(second) {
    if (second < 0 || second >= nTimesteps) return null;
    if (dataCache[second]) return dataCache[second];
    if (pendingFetches[`b${second}`]) return pendingFetches[`b${second}`];
    const p = fetch(`/api/brain/${second}`).then(r => r.json()).then(d => {
        dataCache[second] = d; delete pendingFetches[`b${second}`]; return d;
    });
    pendingFetches[`b${second}`] = p;
    return p;
}

async function ensureDelta(second) {
    if (second < 1 || second >= nTimesteps) return null;
    if (deltaCache[second]) return deltaCache[second];
    if (pendingFetches[`d${second}`]) return pendingFetches[`d${second}`];
    const p = fetch(`/api/brain/delta/${second}`).then(r => r.json()).then(d => {
        deltaCache[second] = d; delete pendingFetches[`d${second}`]; return d;
    });
    pendingFetches[`d${second}`] = p;
    return p;
}

function prefetchAround(second) {
    for (let i = 0; i <= 4; i++) {
        const s = second + i;
        if (s >= 0 && s < nTimesteps && !dataCache[s]) ensureData(s);
        if (viewMode === 'delta' && s >= 1 && s < nTimesteps && !deltaCache[s]) ensureDelta(s);
    }
}

// ===== Asymmetry Gauge =====
function updateGauge(time) {
    if (!asymmetryTs) return;
    const s0 = Math.floor(time);
    const s1 = Math.min(s0 + 1, asymmetryTs.length - 1);
    const frac = time - s0;
    if (s0 < 0 || s0 >= asymmetryTs.length) return;
    const val = asymmetryTs[s0] * (1 - frac) + asymmetryTs[s1] * frac;
    // Scale to ±0.2 range for better gauge visibility (typical asymmetry values are small)
    const scaled = Math.max(-1, Math.min(1, val / 0.2));
    const pct = (scaled + 1) / 2 * 100;
    gaugeNeedle.style.left = `${Math.max(5, Math.min(95, pct))}%`;
    gaugeValueEl.textContent = val.toFixed(3);
    gaugeValueEl.style.color = val > 0.01 ? '#66bb6a' : val < -0.01 ? '#ef5350' : '#aaa';
}

// ===== Video Sync =====
function updateBrainFromVideo() {
    const t = video.currentTime;
    const s0 = Math.floor(t);
    const s1 = Math.min(s0 + 1, nTimesteps - 1);
    const frac = t - s0;
    if (s0 < 0 || s0 >= nTimesteps) return;
    currentTsEl.textContent = s0;
    prefetchAround(s0);

    if (viewMode === 'live') {
        if (dataCache[s0] && dataCache[s1] && s0 !== s1) {
            colorHemiSmooth(brainMeshLH, dataCache[s0].lh, dataCache[s1].lh, frac, 'lh', globalP99);
            colorHemiSmooth(brainMeshRH, dataCache[s0].rh, dataCache[s1].rh, frac, 'rh', globalP99);
        } else if (dataCache[s0]) {
            colorHemi(brainMeshLH, dataCache[s0].lh, 'lh', globalP99, hotFn);
            colorHemi(brainMeshRH, dataCache[s0].rh, 'rh', globalP99, hotFn);
        }
    } else if (viewMode === 'delta') {
        const ds = Math.max(1, s0);
        if (deltaCache[ds]) {
            colorHemi(brainMeshLH, deltaCache[ds].lh, 'lh', deltaP99, divFn);
            colorHemi(brainMeshRH, deltaCache[ds].rh, 'rh', deltaP99, divFn);
        }
    }

    if (video.duration) {
        progressBar.value = (t / video.duration) * 100;
        progressTime.textContent = `${fmtTime(t)} / ${fmtTime(video.duration)}`;
    }
    updateChartTracker(t);
    updateGauge(t);
}

function setupVideoSync() {
    playBtn.addEventListener('click', () => {
        if (video.paused) { video.play(); playBtn.textContent = '⏸'; }
        else { video.pause(); playBtn.textContent = '▶'; }
    });
    progressBar.addEventListener('input', () => {
        if (video.duration) {
            video.currentTime = (progressBar.value / 100) * video.duration;
            forceRecolor();
        }
    });
    video.addEventListener('ended', () => { playBtn.textContent = '▶'; });

    // Speed controls
    document.querySelectorAll('.speed-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            video.playbackRate = parseFloat(btn.dataset.speed);
        });
    });
}

function fmtTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
}

// ===== Threshold =====
thresholdSlider.addEventListener('input', () => {
    threshold = thresholdSlider.value / 100;
    thresholdValue.textContent = threshold.toFixed(2);
    forceRecolor();
});

document.getElementById('threshold-reset').addEventListener('click', () => {
    thresholdSlider.value = 30;
    threshold = 0.30;
    thresholdValue.textContent = '0.30';
    forceRecolor();
});

// ===== Colormap Picker =====
document.getElementById('colormap-select').addEventListener('change', (e) => {
    activeColormap = e.target.value;
    const lb = document.getElementById('legend-bar');
    lb.style.background = COLORMAP_GRADIENTS[activeColormap];
    forceRecolor();
});

// ===== Fullscreen Mode =====
const fsBtn = document.getElementById('btn-fullscreen');
let isBrainFullscreen = false;
function toggleBrainFullscreen() {
    isBrainFullscreen = !isBrainFullscreen;
    document.getElementById('app').classList.toggle('fullscreen-brain', isBrainFullscreen);
    fsBtn.textContent = isBrainFullscreen ? '\u2715' : '\u26f6';
    fsBtn.title = isBrainFullscreen ? 'Tam Ekrandan \u00c7\u0131k' : 'Tam Ekran';
    setTimeout(onResize, 50);
}
fsBtn.addEventListener('click', toggleBrainFullscreen);

// ===== Quick Screenshot =====
document.getElementById('btn-screenshot').addEventListener('click', () => {
    renderer.render(scene, camera);
    const link = document.createElement('a');
    link.download = `brain_screenshot_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
});

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
    
    switch(e.code) {
        case 'Space':
            e.preventDefault();
            playBtn.click();
            break;
        case 'ArrowLeft':
            e.preventDefault();
            if (video.duration) { video.currentTime = Math.max(0, video.currentTime - 1); forceRecolor(); }
            break;
        case 'ArrowRight':
            e.preventDefault();
            if (video.duration) { video.currentTime = Math.min(video.duration, video.currentTime + 1); forceRecolor(); }
            break;
        case 'KeyN':
            document.getElementById('btn-normal').click();
            break;
        case 'KeyI':
            document.getElementById('btn-inflated').click();
            break;
        case 'Digit1':
            document.getElementById('btn-mode-live').click();
            break;
        case 'Digit2':
            document.getElementById('btn-mode-cumulative').click();
            break;
        case 'Digit3':
            document.getElementById('btn-mode-delta').click();
            break;
        case 'KeyT':
            document.getElementById('btn-tour').click();
            break;
        case 'KeyF':
            toggleBrainFullscreen();
            break;
        case 'Escape':
            if (isBrainFullscreen) toggleBrainFullscreen();
            break;
    }
});


// ===== Mode Toggles =====
function setViewMode(mode) {
    viewMode = mode;
    document.getElementById('btn-mode-live').classList.toggle('active', mode === 'live');
    document.getElementById('btn-mode-cumulative').classList.toggle('active', mode === 'cumulative');
    document.getElementById('btn-mode-delta').classList.toggle('active', mode === 'delta');
    infoMode.textContent = `Mod: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`;
    legendBar.classList.toggle('delta-mode', mode === 'delta');
    if (mode === 'cumulative') loadCumulativeView();
    else forceRecolor();
}

document.getElementById('btn-mode-live').addEventListener('click', () => setViewMode('live'));
document.getElementById('btn-mode-cumulative').addEventListener('click', () => setViewMode('cumulative'));
document.getElementById('btn-mode-delta').addEventListener('click', () => setViewMode('delta'));

async function loadCumulativeView() {
    if (!cumulativeData) cumulativeData = await loadJSON('/api/brain/cumulative?mode=mean');
    colorHemi(brainMeshLH, cumulativeData.lh, 'lh', globalP99, hotFn);
    colorHemi(brainMeshRH, cumulativeData.rh, 'rh', globalP99, hotFn);
}

// ===== Mesh Toggle =====
document.getElementById('btn-normal').addEventListener('click', () => {
    if (currentMeshType === 'pial') return;
    document.getElementById('btn-normal').classList.add('active');
    document.getElementById('btn-inflated').classList.remove('active');
    buildBrainScene('pial'); forceRecolor();
});
document.getElementById('btn-inflated').addEventListener('click', () => {
    if (currentMeshType === 'inflated') return;
    document.getElementById('btn-inflated').classList.add('active');
    document.getElementById('btn-normal').classList.remove('active');
    buildBrainScene('inflated'); forceRecolor();
});

function forceRecolor() {
    if (viewMode === 'cumulative' && cumulativeData) {
        colorHemi(brainMeshLH, cumulativeData.lh, 'lh', globalP99, hotFn);
        colorHemi(brainMeshRH, cumulativeData.rh, 'rh', globalP99, hotFn);
        return;
    }
    const s = Math.floor(video.currentTime);
    if (viewMode === 'delta') {
        const ds = Math.max(1, s);
        if (deltaCache[ds]) {
            colorHemi(brainMeshLH, deltaCache[ds].lh, 'lh', deltaP99, divFn);
            colorHemi(brainMeshRH, deltaCache[ds].rh, 'rh', deltaP99, divFn);
        }
    } else if (dataCache[s]) {
        colorHemi(brainMeshLH, dataCache[s].lh, 'lh', globalP99, hotFn);
        colorHemi(brainMeshRH, dataCache[s].rh, 'rh', globalP99, hotFn);
    }
}

// ===== ROI Setup =====
async function loadAtlas() {
    loadingText.textContent = t('loading');
    atlasData = await loadJSON('/api/mesh/atlas.json');
    const container = document.getElementById('roi-controls');
    
    // Map JSON keys to our i18n keys
    const roiMapKeys = {
        'visual': 'roiVisual',
        'auditory': 'roiAuditory',
        'language': 'roiLanguage',
        'motor': 'roiMotor',
        'somatosensory': 'roiSomato',
        'prefrontal': 'roiPref'
    };

    for (const [key, roi] of Object.entries(atlasData.rois)) {
        const btn = document.createElement('button');
        btn.className = 'roi-btn'; btn.dataset.roi = key;
        const i18nKey = roiMapKeys[key];
        const labelText = i18nKey ? t(i18nKey) : roi.name;
        
        // Build HTML with data-i18n if mapped
        if (i18nKey) {
            btn.innerHTML = `<span class="dot" style="background:${roi.color}"></span><span data-i18n="${i18nKey}">${labelText}</span>`;
            // Add a title data attribute for the tooltip if needed, though dynamically setting it is fine
            btn.title = `${labelText} region analysis`;
        } else {
            btn.innerHTML = `<span class="dot" style="background:${roi.color}"></span><span>${labelText}</span>`;
            btn.title = `${labelText} region analysis`;
        }
        btn.addEventListener('click', () => {
            document.querySelectorAll('.roi-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeROI = key; updateROISets(); forceRecolor();
        });
        container.appendChild(btn);
    }
    document.getElementById('roi-all').addEventListener('click', () => {
        document.querySelectorAll('.roi-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('roi-all').classList.add('active');
        activeROI = 'all'; updateROISets(); forceRecolor();
    });
}

// ===== Time Series Chart + Audio Waveform =====
async function setupChart() {
    loadingText.textContent = 'Zaman serisi yükleniyor...';
    const ts = await loadJSON('/api/timeseries');
    asymmetryTs = ts.asymmetry;

    // Try loading audio waveform
    let audioRms = null;
    try {
        const wd = await loadJSON('/api/audio/waveform');
        audioRms = wd.rms;
        waveformRms = wd;
    } catch (e) { /* no audio */ }

    const ctx = document.getElementById('timeseries-chart').getContext('2d');
    const labels = Array.from({ length: ts.n_timesteps }, (_, i) => i);

    const datasets = [
        {
            label: t('chartMeanAct'), data: ts.mean,
            borderColor: '#ff6633', backgroundColor: 'rgba(255,102,51,0.1)',
            borderWidth: 1.5, pointRadius: 0, fill: true, tension: 0.3, yAxisID: 'y',
        },
        {
            label: t('chartLh'), data: ts.lh_mean,
            borderColor: '#4fc3f7', borderWidth: 1, pointRadius: 0, borderDash: [4, 2], tension: 0.3, yAxisID: 'y',
        },
        {
            label: t('chartRh'), data: ts.rh_mean,
            borderColor: '#ab47bc', borderWidth: 1, pointRadius: 0, borderDash: [4, 2], tension: 0.3, yAxisID: 'y',
        },
    ];

    // Add audio waveform as background overlay
    if (audioRms) {
        const sps = waveformRms.samples_per_sec;
        const audioLabels = Array.from({ length: audioRms.length }, (_, i) => i / sps);
        // Resample to match timeseries labels
        const resampledAudio = labels.map(sec => {
            const idx = Math.floor(sec * sps);
            const end = Math.min(idx + sps, audioRms.length);
            let sum = 0, count = 0;
            for (let j = idx; j < end; j++) { sum += audioRms[j]; count++; }
            return count > 0 ? sum / count : 0;
        });
        datasets.push({
            label: t('chartAudio'), data: resampledAudio,
            borderColor: 'rgba(100,200,100,0.3)', backgroundColor: 'rgba(100,200,100,0.08)',
            borderWidth: 1, pointRadius: 0, fill: true, tension: 0.3, yAxisID: 'y',
        });
    }

    timeseriesChart = new Chart(ctx, {
        type: 'line',
        data: { labels, datasets },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            animation: false,
            scales: {
                x: {
                    title: { display: true, text: t('chartTime'), color: '#666', font: { size: 9 } },
                    ticks: { color: '#555', font: { size: 8 }, maxTicksLimit: 15 },
                    grid: { color: 'rgba(255,255,255,0.04)' },
                },
                y: {
                    title: { display: true, text: t('chartAct'), color: '#666', font: { size: 9 } },
                    ticks: { color: '#555', font: { size: 8 } },
                    grid: { color: 'rgba(255,255,255,0.04)' },
                },
            },
            plugins: {
                legend: { labels: { color: '#888', font: { size: 9 }, boxWidth: 10 }, position: 'top' },
                tooltip: { backgroundColor: 'rgba(10,10,20,0.9)', titleColor: '#fff', bodyColor: '#ccc' },
            },
        },
        plugins: [{
            id: 'trackerLine',
            afterDraw(chart) {
                const { ctx: c, chartArea } = chart;
                const xScale = chart.scales.x;
                
                // Draw event markers
                for (const marker of eventMarkers) {
                    const mx = xScale.getPixelForValue(marker.second);
                    if (mx < chartArea.left || mx > chartArea.right) continue;
                    c.save();
                    c.beginPath();
                    c.setLineDash([4, 3]);
                    c.moveTo(mx, chartArea.top); c.lineTo(mx, chartArea.bottom);
                    c.lineWidth = 1.5; c.strokeStyle = '#ffaa00cc'; c.stroke();
                    c.setLineDash([]);
                    // Label
                    c.font = '9px Inter, sans-serif';
                    c.fillStyle = '#ffaa00';
                    c.save();
                    c.translate(mx + 3, chartArea.top + 4);
                    c.rotate(-Math.PI / 6);
                    c.fillText(marker.label, 0, 0);
                    c.restore();
                    c.restore();
                }
                
                // Draw tracker line
                if (trackerLine === null) return;
                const x = xScale.getPixelForValue(trackerLine);
                if (x < chartArea.left || x > chartArea.right) return;
                c.save();
                c.beginPath();
                c.moveTo(x, chartArea.top); c.lineTo(x, chartArea.bottom);
                c.lineWidth = 2; c.strokeStyle = '#ffffff88'; c.stroke();
                const yScale = chart.scales.y;
                const ds = chart.data.datasets[0];
                const idx = Math.floor(trackerLine);
                if (idx >= 0 && idx < ds.data.length) {
                    const y = yScale.getPixelForValue(ds.data[idx]);
                    c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2);
                    c.fillStyle = '#ff6633'; c.fill();
                }
                c.restore();
            },
        }],
    });
    
    setupMarkerPlugin();
}

function updateChartTracker(time) {
    trackerLine = time;
    if (timeseriesChart) timeseriesChart.update('none');
}

// ===== Timeline Event Markers =====
let eventMarkers = [];

function setupMarkerPlugin() {
    if (!timeseriesChart) return;
    const chartCanvas = document.getElementById('timeseries-chart');
    const popup = document.getElementById('marker-popup');
    const input = document.getElementById('marker-input');
    const saveBtn = document.getElementById('marker-save');
    const cancelBtn = document.getElementById('marker-cancel');
    let currentMarkerSecond = null;

    chartCanvas.addEventListener('dblclick', (e) => {
        const rect = chartCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const xScale = timeseriesChart.scales.x;
        const second = Math.round(xScale.getValueForPixel(x));
        if (second < 0 || second >= nTimesteps) return;
        
        currentMarkerSecond = second;
        input.value = '';
        
        // Ensure popup doesn't overflow chart container
        const leftPos = Math.min(x, rect.width - 240);
        const topPos = Math.max(10, y - 50);
        
        popup.style.left = `${leftPos}px`;
        popup.style.top = `${topPos}px`;
        popup.classList.remove('hidden');
        input.focus();
    });

    const closePopup = () => popup.classList.add('hidden');
    
    cancelBtn.addEventListener('click', closePopup);
    
    saveBtn.addEventListener('click', () => {
        const label = input.value.trim();
        if (label && currentMarkerSecond !== null) {
            eventMarkers.push({ second: currentMarkerSecond, label });
            timeseriesChart.update('none');
        }
        closePopup();
    });
    
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveBtn.click();
        if (e.key === 'Escape') closePopup();
    });
}

// ===== Multi-Image Capture Helper =====
async function captureBrainAt(second) {
    const prevTime = video.currentTime;
    video.currentTime = Math.min(second, (video.duration || nTimesteps) - 0.1);
    await ensureData(second);
    if (dataCache[second]) {
        colorHemi(brainMeshLH, dataCache[second].lh, 'lh', globalP99, hotFn);
        colorHemi(brainMeshRH, dataCache[second].rh, 'rh', globalP99, hotFn);
    }
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
}

// Turkish-safe text helper for jsPDF (Helvetica has no Turkish glyphs)
function trSafe(str) {
    return String(str)
        .replace(/ş/g,'s').replace(/Ş/g,'S')
        .replace(/ç/g,'c').replace(/Ç/g,'C')
        .replace(/ğ/g,'g').replace(/Ğ/g,'G')
        .replace(/ı/g,'i').replace(/İ/g,'I')
        .replace(/ö/g,'o').replace(/Ö/g,'O')
        .replace(/ü/g,'u').replace(/Ü/g,'U')
        .replace(/â/g,'a').replace(/Â/g,'A')
        .replace(/î/g,'i').replace(/Î/g,'I')
        .replace(/û/g,'u').replace(/Û/g,'U');
}

// ===== Export: Turkish Multi-Image PDF =====
document.getElementById('btn-export-report').addEventListener('click', async () => {
    const btn = document.getElementById('btn-export-report');
    const origText = btn.textContent;
    try {
        btn.textContent = 'Oluşturuluyor...';
        btn.disabled = true;

        const report = await loadJSON('/api/export/report');
        
        // Lazy-load jsPDF
        if (!window.jspdf) {
            await new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                s.onload = resolve;
                s.onerror = reject;
                document.head.appendChild(s);
            });
        }
        
        // Save current state
        const savedTime = video.currentTime;
        
        // Capture 3 brain snapshots: Start, Peak, End
        const peakSec = report.peaks.length > 0 ? report.peaks[0].second : Math.floor(nTimesteps / 2);
        const endSec = nTimesteps - 1;
        
        const imgStart = await captureBrainAt(0);
        const imgPeak = await captureBrainAt(peakSec);
        const imgEnd = await captureBrainAt(endSec);
        
        // Capture marker brain images
        const markerImages = [];
        for (const marker of eventMarkers) {
            const img = await captureBrainAt(marker.second);
            markerImages.push({ ...marker, img });
        }
        
        // Restore user position
        video.currentTime = savedTime;
        if (dataCache[Math.floor(savedTime)]) forceRecolor();
        
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4'); // 210 x 297
        const W = 210, M = 15; // page width, margin
        
        // ===== SAYFA 1: Kapak + Goruntuler =====
        // Header band
        doc.setFillColor(12, 15, 30);
        doc.rect(0, 0, W, 32, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.text(t('pdfReportTitle'), W/2, 15, { align: 'center' });
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(140, 160, 255);
        doc.text('TRIBE v2 - ' + t('rptTitle'), W/2, 24, { align: 'center' });
        
        // 3 brain images side by side
        let y = 38;
        const imgW = 56, imgH = 38;
        const labels3 = [`Baslangic (0s)`, `Zirve Ani (${peakSec}s)`, `Bitis (${endSec}s)`];
        const imgs3 = [imgStart, imgPeak, imgEnd];
        
        for (let i = 0; i < 3; i++) {
            const x = M + i * (imgW + 4);
            doc.setFillColor(8, 8, 18);
            doc.rect(x, y, imgW, imgH, 'F');
            doc.addImage(imgs3[i], 'PNG', x, y, imgW, imgH);
            doc.setFontSize(8);
            doc.setTextColor(100);
            doc.text(labels3[i], x + imgW/2, y + imgH + 5, { align: 'center' });
        }
        
        // Yonetici Ozeti
        y += imgH + 14;
        doc.setFillColor(240, 243, 248);
        doc.rect(M, y, W - 2*M, 38, 'F');
        doc.setTextColor(30, 40, 60);
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('YONETICI OZETI', M + 5, y + 8);
        
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50, 50, 50);
        
        const avgAsym = report.asymmetry ? (report.asymmetry.reduce((a,b)=>a+b,0)/report.asymmetry.length) : 0;
        const domHemi = avgAsym > 0.01 ? t('pdfAsymLh') : avgAsym < -0.01 ? t('pdfAsymRh') : t('pdfAsymNeutral');
        const peak = report.peaks.length > 0 ? report.peaks[0] : {second: 0, activation: 0};
        
        doc.text(`${t('pdfAsymTrend')} ${domHemi}`, M + 5, y + 16);
        doc.text(`${t('pdfAsymIndex')} ${avgAsym.toFixed(4)}`, M + 5, y + 22);
        doc.text(`${t('pdfPeakMark')} ${peak.second} ${t('pdfPeakLoc')} ${peak.activation.toFixed(4)})`, M + 5, y + 28);
        doc.text(`${t('pdfTotalTime')} ${report.n_timesteps} ${t('pdfSec')} ${report.n_vertices}`, M + 5, y + 34);
        
        // Hemisferik Asimetri Detay
        if (report.asymmetry) {
            y += 46;
            doc.setFontSize(13);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(30, 40, 60);
            doc.text(t('pdfAsymHeader'), M, y);
            
            y += 7;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            const asym = report.asymmetry;
            const positiveCount = asym.filter(v => v > 0.01).length;
            const negativeCount = asym.filter(v => v < -0.01).length;
            const neutralCount = asym.length - positiveCount - negativeCount;
            const maxA = Math.max(...asym);
            const minA = Math.min(...asym);
            
            doc.text(`${t('pdfLhDur')} %${(positiveCount/asym.length*100).toFixed(1)} (${positiveCount}/${asym.length} saniye)`, M, y);
            doc.text(`${t('pdfRhDur')} %${(negativeCount/asym.length*100).toFixed(1)} (${negativeCount}/${asym.length} saniye)`, M, y + 6);
            doc.text(`${t('pdfNeuDur')} %${(neutralCount/asym.length*100).toFixed(1)}`, M, y + 12);
            doc.text(`${t('pdfAsymRange')} ${minA.toFixed(4)} ~ ${maxA.toFixed(4)}`, M, y + 18);
            y += 24;
        }
        
        // Beyin Bolgesi Analizi (ROI) Tablosu
        y += 4;
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 40, 60);
        doc.text(t('pdfRoiTable'), M, y);
        
        y += 6;
        // Table header
        doc.setFillColor(25, 35, 55);
        doc.rect(M, y, W - 2*M, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(t('pdfRoiHeader'), M + 2, y + 5);
        
        y += 8;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        let rowIdx = 0;
        const roiMapTrPdf = {
            'visual': 'Gorsel',
            'auditory': 'Isitsel',
            'language': 'Dil',
            'motor': 'Hareket',
            'somatosensory': 'Dokunma',
            'prefrontal': 'Prefrontal'
        };

        for (const [key, roi] of Object.entries(report.roi_summary)) {
            const trName = roiMapTrPdf[key] || roi.name;
            doc.setFillColor(rowIdx % 2 === 0 ? 252 : 244, rowIdx % 2 === 0 ? 252 : 246, rowIdx % 2 === 0 ? 255 : 250);
            doc.rect(M, y, W - 2*M, 7, 'F');
            doc.text(trName, M + 3, y + 5);
            doc.text(roi.mean_activation.toFixed(4), 90, y + 5);
            doc.text(roi.max_activation.toFixed(4), 130, y + 5);
            doc.text(String(roi.n_vertices), 175, y + 5);
            y += 7;
            rowIdx++;
        }
        
        // Zirve Anlari tablosu
        y += 8;
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 40, 60);
        doc.text(t('pdfPeakHeader'), M, y);
        
        y += 6;
        doc.setFillColor(25, 35, 55);
        doc.rect(M, y, W - 2*M, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(t('pdfPeakCol1'), M + 3, y + 5.5);
        doc.text(t('pdfPeakCol2'), 60, y + 5.5);
        doc.text(t('pdfPeakCol3'), 120, y + 5.5);
        
        y += 8;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        report.peaks.slice(0, 5).forEach((p, i) => {
            doc.setFillColor(i % 2 === 0 ? 252 : 244, i % 2 === 0 ? 252 : 244, i % 2 === 0 ? 255 : 250);
            doc.rect(M, y, W - 2*M, 7, 'F');
            doc.text(`#${i + 1}`, M + 3, y + 5);
            doc.text(`${p.second}. saniye`, 60, y + 5);
            doc.text(p.activation.toFixed(4), 120, y + 5);
            y += 7;
        });
        
        // Timeline marker images (ek sayfa gerekirse)
        if (markerImages.length > 0) {
            doc.addPage();
            
            doc.setFillColor(12, 15, 30);
            doc.rect(0, 0, W, 25, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('ZAMAN CIZELGESI ETIKETLERI VE BEYIN GORUNTULERI', W/2, 16, { align: 'center' });
            
            y = 32;
            for (const m of markerImages) {
                if (y + 65 > 280) { doc.addPage(); y = 20; }
                doc.setFontSize(11);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(30, 40, 60);
                doc.text(trSafe(`${m.second}. saniye: "${m.label}"`), M, y);
                y += 4;
                doc.setFillColor(8, 8, 18);
                doc.rect(M, y, W - 2*M, 55, 'F');
                doc.addImage(m.img, 'PNG', M, y, W - 2*M, 55);
                y += 62;
            }
        }
        
        // Footer (son sayfanin altina)
        const pageCount = doc.internal.getNumberOfPages();
        for (let p = 1; p <= pageCount; p++) {
            doc.setPage(p);
            doc.setFontSize(7);
            doc.setTextColor(150);
            doc.text(`TRIBE v2 AI Motoru ile otomatik olusturuldu | ${new Date().toLocaleString('tr-TR')} | Sayfa ${p}/${pageCount}`, W/2, 292, { align: 'center' });
        }
        
        doc.save(`Noropazarlama_Raporu_${Date.now()}.pdf`);
        
        btn.textContent = origText;
        btn.disabled = false;
    } catch (e) {
        console.error('Rapor oluşturma hatası:', e);
        alert('Rapor oluşturulurken hata meydana geldi. Konsolu kontrol edin.');
        btn.textContent = origText;
        btn.disabled = false;
    }
});

// ===== Render Loop =====
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    if (viewMode !== 'cumulative') updateBrainFromVideo();
    renderer.render(scene, camera);
}

// ===== Bootstrap =====
async function init() {
    initScene();
    setupVideoSync();
    try {
        loadingText.textContent = t('loading'); // translated in language hot-swap
        const info = await loadJSON('/api/info');

        // Check if backend reported an initialization error (e.g. missing files)
        if (info.status === 'error') {
            loadingText.innerHTML = `<span style="color:#ff5252; font-weight:bold;">${info.message}</span>`;
            document.querySelector('.spinner')?.remove();
            return; // Stop initialization
        }

        nTimesteps = info.n_timesteps;
        globalP99 = info.global_p99 || 1.0;
        deltaP99 = info.delta_p99 || 1.0;
        totalTsEl.textContent = nTimesteps;
        infoTimesteps.textContent = `${nTimesteps} kare/veri`;

        await loadAllMeshes();
        await loadAtlas();

        loadingText.textContent = 'Model yüzeyi oluşturuluyor...';
        buildBrainScene('pial');

        loadingText.textContent = 'Aktivasyon verileri yükleniyor...';
        await ensureData(0); await ensureData(1); await ensureData(2); await ensureDelta(1);
        colorHemi(brainMeshLH, dataCache[0].lh, 'lh', globalP99, hotFn);
        colorHemi(brainMeshRH, dataCache[0].rh, 'rh', globalP99, hotFn);

        await setupChart();

        loadingOverlay.classList.add('hidden');
        animate();
    } catch (e) {
        loadingText.textContent = `Hata: ${e.message}`;
        console.error(e);
    }
}

init();

// ===== GUIDED TOUR =====
(function() {
    const overlay = document.getElementById('tour-overlay');
    const highlight = document.getElementById('tour-highlight');
    const panel = document.getElementById('tour-panel');
    const stepIndicator = document.getElementById('tour-step-indicator');
    const titleEl = document.getElementById('tour-title');
    const bodyEl = document.getElementById('tour-body');
    const prevBtn = document.getElementById('tour-prev');
    const nextBtn = document.getElementById('tour-next');
    
    let currentStep = -1;
    let stepState = {};
    let activeTourElements = [];

    function clearTourElements() {
        activeTourElements.forEach(el => {
            if (el) el.classList.remove('tour-target-active');
        });
        activeTourElements = [];
    }

    const steps = [
        {
            target: '#brain-panel',
            title: t('tour1Title'),
            body: t('tour1Body'),
            panelPos: 'right',
            keepBrainClear: true
        },
        {
            target: '#threshold-control',
            title: t('tour2Title'),
            body: t('tour2Body'),
            panelPos: 'right',
            keepBrainClear: true,
            onEnter: () => {
                let val = 30; let dir = 2; let cycles = 0;
                stepState.anim = setInterval(() => {
                    val += dir;
                    if(val >= 80) { dir = -2; cycles++; }
                    if(val <= 10) { dir = 2; cycles++; }
                    if(cycles >= 2 && val === 30) {
                        clearInterval(stepState.anim);
                    }
                    thresholdSlider.value = val;
                    threshold = val / 100;
                    thresholdValue.textContent = threshold.toFixed(2);
                    forceRecolor();
                }, 30);
                
                stepState.clearAnim = () => {
                    clearInterval(stepState.anim);
                    thresholdSlider.removeEventListener('mousedown', stepState.clearAnim);
                    thresholdSlider.removeEventListener('touchstart', stepState.clearAnim);
                };
                thresholdSlider.addEventListener('mousedown', stepState.clearAnim);
                thresholdSlider.addEventListener('touchstart', stepState.clearAnim);
            },
            onExit: () => {
                if (stepState.clearAnim) {
                    clearInterval(stepState.anim);
                    thresholdSlider.removeEventListener('mousedown', stepState.clearAnim);
                    thresholdSlider.removeEventListener('touchstart', stepState.clearAnim);
                }
                thresholdSlider.value = 30;
                threshold = 0.3;
                thresholdValue.textContent = '0.30';
                forceRecolor();
            }
        },
        {
            target: '#camera-presets',
            title: t('tour3Title'),
            body: t('tour3Body'),
            panelPos: 'right',
            keepBrainClear: true,
            onEnter: () => {
                document.querySelector('.cam-btn[data-view="dorsal"]').click();
            },
            onExit: () => {
                document.querySelector('.cam-btn[data-view="left"]').click();
            }
        },
        {
            target: '#btn-fullscreen',
            title: t('tour11Title'),
            body: t('tour11Body'),
            panelPos: 'left'
        },
        {
            target: '#brain-controls',
            title: t('tour4Title'),
            body: t('tour4Body'),
            panelPos: 'top',
            keepBrainClear: true
        },
        {
            target: '#colormap-select',
            title: t('tour12Title'),
            body: t('tour12Body'),
            panelPos: 'top'
        },
        {
            target: '#video-container',
            title: t('tour5Title'),
            body: t('tour5Body'),
            panelPos: 'left',
            keepBrainClear: true
        },
        {
            target: '#video-controls',
            title: t('tour6Title'),
            body: t('tour6Body'),
            panelPos: 'left'
        },
        {
            target: '#asymmetry-gauge',
            title: t('tour7Title'),
            body: t('tour7Body'),
            panelPos: 'top'
        },
        {
            target: '#roi-controls',
            title: t('tour8Title'),
            body: t('tour8Body'),
            panelPos: 'top',
            keepBrainClear: true,
            onExit: () => {
                const allBtn = document.getElementById('roi-all');
                if (allBtn) {
                    document.querySelectorAll('.roi-btn').forEach(b => b.classList.remove('active'));
                    allBtn.classList.add('active');
                }
                if (typeof activeROI !== 'undefined') {
                    activeROI = 'all'; updateROISets(); forceRecolor();
                }
            }
        },
        {
            target: '#chart-container',
            title: t('tour9Title'),
            body: t('tour9Body'),
            panelPos: 'top'
        },
        {
            target: '#export-controls',
            title: t('tour10Title'),
            body: t('tour10Body'),
            panelPos: 'top'
        },
        {
            target: '#legend',
            title: t('tour13Title'),
            body: t('tour13Body'),
            panelPos: 'bottom'
        },
        {
            target: '#info-bar',
            title: t('tour14Title'),
            body: t('tour14Body'),
            panelPos: 'top'
        }
    ];

    function showStep(idx) {
        if (currentStep >= 0 && steps[currentStep] && steps[currentStep].onExit) {
            steps[currentStep].onExit();
        }
        
        currentStep = idx;
        const step = steps[idx];
        const el = document.querySelector(step.target);
        if (!el) return;

        clearTourElements();
        
        // Make the target element shine above the overlay and be clickable
        if (el) {
            el.classList.add('tour-target-active');
            activeTourElements.push(el);
        }
        
        // If the step needs the brain to be visible and interactive
        // We boost the ENTIRE #brain-panel so the normal z-index of UI buttons is preserved over the brain!
        if (step.keepBrainClear) {
            const brainPanel = document.getElementById('brain-panel');
            if (brainPanel && brainPanel !== el) {
                brainPanel.classList.add('tour-target-active');
                activeTourElements.push(brainPanel);
            }
        }
        
        if (step.onEnter) step.onEnter();

        // Highlight Box
        if (el) {
            const r = el.getBoundingClientRect();
            const pad = 6;
            highlight.style.left = (r.left - pad) + 'px';
            highlight.style.top = (r.top - pad) + 'px';
            highlight.style.width = (r.width + pad * 2) + 'px';
            highlight.style.height = (r.height + pad * 2) + 'px';
        }

        // Panel content
        stepIndicator.textContent = `Adım ${idx + 1} / ${steps.length}`;
        titleEl.textContent = step.title;
        bodyEl.innerHTML = step.body;

        // Force reflow to get true panel dimensions
        const pw = panel.offsetWidth;
        const ph = panel.offsetHeight;
        let px = 0, py = 0;
        
        // Anti-overlap positioning algorithm
        if (el) {
            const r = el.getBoundingClientRect();
            const padding = 16;
            
            // 1. Generate candidate coordinates
            const cands = {
                right: { x: r.right + padding, y: Math.max(padding, r.top) },
                left: { x: r.left - pw - padding, y: Math.max(padding, r.top) },
                bottom: { x: Math.max(padding, r.left), y: r.bottom + padding },
                top: { x: Math.max(padding, r.left), y: r.top - ph - padding }
            };
            
            // 2. Clamp bounds and calculate overlap collisions
            for (let d in cands) {
                const c = cands[d];
                c.x = Math.max(padding, Math.min(c.x, window.innerWidth - pw - padding));
                c.y = Math.max(padding, Math.min(c.y, window.innerHeight - ph - padding));
                
                // Intersection logic
                const overlapWidth = Math.max(0, Math.min(r.right, c.x + pw) - Math.max(r.left, c.x));
                const overlapHeight = Math.max(0, Math.min(r.bottom, c.y + ph) - Math.max(r.top, c.y));
                c.overlaps = (overlapWidth > 0 && overlapHeight > 0);
            }
            
            // 3. Select best non-overlapping position
            const pref = step.panelPos;
            if (!cands[pref].overlaps) {
                px = cands[pref].x; py = cands[pref].y;
            } else {
                // Try alternatives exactly in user's logic context (flip priority)
                const alts = ['bottom', 'top', 'left', 'right'].filter(d => d !== pref);
                let chosen = null;
                for (let d of alts) {
                    if (!cands[d].overlaps) { chosen = d; break; }
                }
                px = cands[chosen || pref].x;
                py = cands[chosen || pref].y;
            }
        } else {
            // Fallback to center if element not found
            px = window.innerWidth / 2 - pw / 2;
            py = window.innerHeight / 2 - ph / 2;
            px = Math.max(16, Math.min(px, window.innerWidth - pw - 16));
            py = Math.max(16, Math.min(py, window.innerHeight - ph - 16));
        }
        
        panel.style.left = px + 'px';
        panel.style.top = py + 'px';

        // Show elements
        highlight.classList.remove('hidden');
        panel.classList.remove('hidden');

        // Nav
        prevBtn.disabled = idx === 0;
        prevBtn.textContent = t('tourPrev');
        nextBtn.textContent = idx === steps.length - 1 ? t('tourFinish') : t('tourNext');
    }

    function startTour() {
        overlay.classList.remove('hidden');
        showStep(0);
    }

    function endTour() {
        if (currentStep >= 0 && steps[currentStep] && steps[currentStep].onExit) {
            steps[currentStep].onExit();
        }
        currentStep = -1;
        clearTourElements();
        overlay.classList.add('hidden');
        highlight.classList.add('hidden');
        panel.classList.add('hidden');
    }

    document.getElementById('btn-tour').addEventListener('click', startTour);
    const btnClose = document.getElementById('tour-close');
    if (btnClose) btnClose.addEventListener('click', endTour);

    nextBtn.addEventListener('click', () => {
        if (currentStep >= steps.length - 1) endTour();
        else showStep(currentStep + 1);
    });

    prevBtn.addEventListener('click', () => {
        if (currentStep > 0) showStep(currentStep - 1);
    });

    // Flash close button instead of closing when overlay clicked
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay && btnClose) {
            btnClose.style.transform = 'scale(1.4)';
            btnClose.style.color = '#ff4444';
            btnClose.style.background = 'rgba(255,100,100,0.2)';
            setTimeout(() => {
                btnClose.style.transform = '';
                btnClose.style.color = '';
                btnClose.style.background = '';
            }, 300);
        }
    });

    // ESC to close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !overlay.classList.contains('hidden')) endTour();
    });
})();

// ===== Language Hot-Swap Listeners =====
window.addEventListener('languageChanged', () => {
    if (typeof timelineChart !== 'undefined' && timelineChart) {
        timelineChart.data.datasets[0].label = t('chartMeanAct');
        timelineChart.data.datasets[1].label = t('chartLh');
        timelineChart.data.datasets[2].label = t('chartRh');
        if (timelineChart.data.datasets[3]) {
            timelineChart.data.datasets[3].label = t('chartAudio');
        }
        if(timelineChart.options.scales.x && timelineChart.options.scales.x.title) {
           timelineChart.options.scales.x.title.text = t('chartTime');
           timelineChart.options.scales.y.title.text = t('chartAct');
        }
        timelineChart.update('none'); // Update without animation for instant snap
    }
    
    if (typeof viewMode !== 'undefined' && infoMode) {
        const modeKey = 'mode' + viewMode.charAt(0).toUpperCase() + viewMode.slice(1);
        infoMode.textContent = t('lblMode') + t(modeKey);
    }
});
