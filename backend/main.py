"""TRIBE v2 Brain Activity Visualizer â€” FastAPI Backend (Memory Optimized)"""
import json, io, csv
from pathlib import Path
import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = None
MESH_DIR = BASE_DIR / "mesh"
FRONTEND_DIR = BASE_DIR / "frontend"
RESOURCE_DIR = BASE_DIR / "resources"

VIDEO_FILE = None
WAV_FILE = None
init_error = None

# Scan resources directory
if not RESOURCE_DIR.exists():
    RESOURCE_DIR.mkdir()

npy_files = list(RESOURCE_DIR.glob("*.npy"))
mp4_files = list(RESOURCE_DIR.glob("*.mp4"))
wav_files = list(RESOURCE_DIR.glob("*.wav"))

if len(npy_files) > 1:
    init_error = "HATA: 'resources' klasÃ¶rÃ¼nde birden fazla .npy dosyasÄ± bulundu. LÃ¼tfen tek bir veri dosyasÄ± bÄ±rakÄ±n."
elif len(npy_files) == 0:
    init_error = "HATA: 'resources' klasÃ¶rÃ¼nde eksik veri: .npy dosyasÄ± bulunamadÄ±."
else:
    DATA_FILE = npy_files[0]

if len(mp4_files) > 1:
    init_error = "HATA: 'resources' klasÃ¶rÃ¼nde birden fazla .mp4 video dosyasÄ± bulundu."
elif len(mp4_files) == 0:
    init_error = "HATA: 'resources' klasÃ¶rÃ¼nde eksik veri: .mp4 video dosyasÄ± bulunamadÄ±."
else:
    VIDEO_FILE = mp4_files[0]

if len(wav_files) > 1:
    init_error = "HATA: 'resources' klasÃ¶rÃ¼nde birden fazla .wav ses dosyasÄ± bulundu."
elif len(wav_files) == 1:
    WAV_FILE = wav_files[0]

n_timesteps, n_vertices, n_hemi = 0, 0, 0
global_p99, delta_p99 = 1.0, 1.0
ts_mean, ts_lh_mean, ts_rh_mean, ts_max = [], [], [], []
cumulative_mean, cumulative_absmax, delta_data = None, None, None
asymmetry_ts, roi_summary, waveform_data = None, {}, None
peak_data = []

if not init_error:
    try:
        # --- Load brain data as float32 (half memory vs float64) ---
        print(f"Loading brain data from {DATA_FILE}...")
        brain_data = np.load(str(DATA_FILE)).astype(np.float32)
        n_timesteps, n_vertices = brain_data.shape
        n_hemi = n_vertices // 2
        print(f"  Shape: {brain_data.shape} ({n_timesteps} timesteps x {n_vertices} vertices) [{brain_data.nbytes/1e6:.1f}MB]")

        global_p99 = float(np.percentile(np.abs(brain_data), 99))
        print(f"  99th percentile: {global_p99:.4f}")

        # --- Precompute time series (small arrays, keep in memory) ---
        abs_data = np.abs(brain_data)
        ts_mean = np.mean(abs_data, axis=1).tolist()
        ts_lh_mean = np.mean(abs_data[:, :n_hemi], axis=1).tolist()
        ts_rh_mean = np.mean(abs_data[:, n_hemi:], axis=1).tolist()
        ts_max = np.max(abs_data, axis=1).tolist()

        # --- Precompute cumulative (reuse abs_data, then delete it) ---
        cumulative_mean = np.mean(brain_data, axis=0)
        cumulative_absmax = np.max(abs_data, axis=0)
        del abs_data  # Free ~8.7MB

        # --- Precompute delta (store as float32) ---
        delta_data = np.diff(brain_data, axis=0).astype(np.float32)
        delta_p99 = float(np.percentile(np.abs(delta_data), 99))
        print(f"  Delta p99: {delta_p99:.4f}")

        # --- Precompute hemispheric asymmetry ---
        atlas_file = MESH_DIR / "atlas.json"
        
        if atlas_file.exists():
            with open(atlas_file) as f:
                atlas = json.load(f)
            pf_roi = atlas["rois"].get("prefrontal", {})
            lh_pf = pf_roi.get("lh_indices", [])
            rh_pf = pf_roi.get("rh_indices", [])
            if lh_pf and rh_pf:
                rh_pf_global = [n_hemi + i for i in rh_pf]
                lh_frontal = np.mean(np.abs(brain_data[:, lh_pf]), axis=1)
                rh_frontal = np.mean(np.abs(brain_data[:, rh_pf_global]), axis=1)
                total = lh_frontal + rh_frontal + 1e-8
                asymmetry_ts = ((lh_frontal - rh_frontal) / total).tolist()
                del lh_frontal, rh_frontal, total

            for roi_key, roi_info in atlas["rois"].items():
                lh_idx = roi_info["lh_indices"]
                rh_idx = [n_hemi + i for i in roi_info["rh_indices"]]
                all_idx = lh_idx + rh_idx
                if all_idx:
                    roi_vals = np.abs(brain_data[:, all_idx])
                    roi_summary[roi_key] = {
                        "name": roi_info["name"],
                        "mean_activation": round(float(np.mean(roi_vals)), 4),
                        "max_activation": round(float(np.max(roi_vals)), 4),
                        "n_vertices": len(all_idx),
                    }
                    del roi_vals
            del atlas

        # --- Process audio waveform ---
        def _process_waveform():
            if not WAV_FILE or not WAV_FILE.exists():
                return None
            import wave
            try:
                with wave.open(str(WAV_FILE), 'rb') as wf:
                    sr = wf.getframerate()
                    nframes = wf.getnframes()
                    nch = wf.getnchannels()
                    sw = wf.getsampwidth()
                    raw = wf.readframes(nframes)
                if sw == 2:
                    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32)
                elif sw == 4:
                    samples = np.frombuffer(raw, dtype=np.int32).astype(np.float32)
                else:
                    samples = np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128
                del raw
                if nch > 1:
                    samples = samples.reshape(-1, nch).mean(axis=1)
                window = sr // 10
                n_windows = len(samples) // window
                rms = np.array([
                    np.sqrt(np.mean(samples[i * window:(i + 1) * window] ** 2))
                    for i in range(n_windows)
                ], dtype=np.float32)
                del samples
                rms = rms / (rms.max() + 1e-8)
                return {"rms": rms.tolist(), "samples_per_sec": 10, "duration": nframes / sr}
            except Exception as e:
                print(f"  Audio waveform error: {e}")
                return None

        waveform_data = _process_waveform()

        # --- Peak analysis ---
        peak_indices = np.argsort(ts_mean)[::-1][:5].tolist()
        peak_data = [{"second": i, "activation": ts_mean[i]} for i in peak_indices]

    except Exception as ex:
        init_error = f"Veri yüklenirken hata oluştu: {str(ex)}"

app = FastAPI(title="TRIBE v2 Brain Visualizer")


@app.get("/api/info")
async def get_info():
    if init_error:
        return {"status": "error", "message": init_error}
    return {
        "status": "ok",
        "n_timesteps": n_timesteps,
        "n_vertices": n_vertices,
        "n_hemi_vertices": n_hemi,
        "global_p99": global_p99,
        "delta_p99": delta_p99,
        "has_audio": waveform_data is not None,
    }


@app.get("/api/timeseries")
async def get_timeseries():
    return JSONResponse(content={
        "mean": ts_mean, "lh_mean": ts_lh_mean, "rh_mean": ts_rh_mean,
        "max": ts_max, "n_timesteps": n_timesteps,
        "asymmetry": asymmetry_ts,
    }, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/audio/waveform")
async def get_waveform():
    if waveform_data is None:
        raise HTTPException(status_code=404, detail="No audio waveform available")
    return JSONResponse(content=waveform_data, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/brain/cumulative")
async def get_cumulative(mode: str = Query("mean", enum=["mean", "max"])):
    data = cumulative_mean if mode == "mean" else cumulative_absmax
    return JSONResponse(content={
        "lh": data[:n_hemi].tolist(), "rh": data[n_hemi:].tolist(), "mode": mode,
    }, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/brain/delta/{second}")
async def get_delta(second: int):
    if second < 1 or second >= n_timesteps:
        raise HTTPException(status_code=400, detail=f"Delta second must be 1-{n_timesteps-1}")
    row = delta_data[second - 1]
    return JSONResponse(content={
        "lh": row[:n_hemi].tolist(), "rh": row[n_hemi:].tolist(),
        "second": second, "delta_p99": delta_p99,
    }, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/brain/{second}")
async def get_brain_data(second: int):
    if second < 0 or second >= n_timesteps:
        raise HTTPException(status_code=400, detail=f"Second must be 0-{n_timesteps-1}")
    row = brain_data[second]
    return JSONResponse(
        content={"lh": row[:n_hemi].tolist(), "rh": row[n_hemi:].tolist(), "second": second},
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/api/export/csv")
async def export_csv():
    output = io.StringIO()
    writer = csv.writer(output)
    header = ["second", "mean_activation", "lh_mean", "rh_mean", "max_activation"]
    if asymmetry_ts:
        header.append("hemispheric_asymmetry")
    writer.writerow(header)
    for i in range(n_timesteps):
        row = [i, round(ts_mean[i], 6), round(ts_lh_mean[i], 6),
               round(ts_rh_mean[i], 6), round(ts_max[i], 6)]
        if asymmetry_ts:
            row.append(round(asymmetry_ts[i], 6))
        writer.writerow(row)
    output.seek(0)
    return StreamingResponse(
        output, media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=brain_timeseries.csv"},
    )


@app.get("/api/export/report")
async def export_report():
    return JSONResponse(content={
        "n_timesteps": n_timesteps,
        "n_vertices": n_vertices,
        "global_p99": global_p99,
        "peaks": peak_data,
        "roi_summary": roi_summary,
        "timeseries": {"mean": ts_mean, "lh_mean": ts_lh_mean, "rh_mean": ts_rh_mean},
        "asymmetry": asymmetry_ts,
    })


@app.get("/api/mesh/{filename}")
async def get_mesh(filename: str):
    allowed = [
        "lh_pial.json", "rh_pial.json", "lh_inflated.json", "rh_inflated.json",
        "lh_sulc.json", "rh_sulc.json", "atlas.json",
    ]
    if filename not in allowed:
        raise HTTPException(status_code=404, detail="Not found")
    filepath = MESH_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail=f"{filename} missing. Run export_mesh.py first.")
    return FileResponse(filepath, media_type="application/json",
                        headers={"Cache-Control": "public, max-age=86400"})


@app.get("/video")
async def get_video():
    if init_error or not VIDEO_FILE or not VIDEO_FILE.exists():
        raise HTTPException(status_code=404, detail="Video not found")
    return FileResponse(str(VIDEO_FILE), media_type="video/mp4")


app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")

