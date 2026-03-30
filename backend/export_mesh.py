"""Export fsaverage5 mesh + Destrieux atlas ROI data to JSON."""
import json, os
import numpy as np
from nilearn import datasets, surface

# Functional ROI groupings based on Destrieux atlas
ROI_GROUPS = {
    "visual": {
        "name": "Visual Cortex",
        "color": "#4fc3f7",
        "labels": [
            "G_cuneus", "S_calcarine", "G_oc-temp_lat-fusifor",
            "G_occipital_middle", "G_occipital_sup", "G_oc-temp_med-Lingual",
            "Pole_occipital", "S_oc_middle_and_Lunatus", "S_oc_sup_and_transversal",
            "G_oc-temp_med-Parahip", "S_occipital_ant", "S_oc-temp_lat",
            "S_oc-temp_med_and_Lingual", "S_collat_transv_post",
        ],
    },
    "auditory": {
        "name": "Auditory Cortex",
        "color": "#ff8a65",
        "labels": [
            "G_temp_sup-G_T_transv", "G_temp_sup-Plan_tempo",
            "S_temporal_transverse", "G_temp_sup-Lateral",
            "S_temporal_sup", "G_temp_sup-Plan_polar",
        ],
    },
    "language": {
        "name": "Language Network",
        "color": "#ab47bc",
        "labels": [
            "G_front_inf-Opercular", "G_front_inf-Triangul",
            "S_front_inf", "G_temp_sup-Lateral",
            "G_temp_sup-Plan_tempo", "G_pariet_inf-Angular",
            "G_pariet_inf-Supramar", "S_intrapariet_and_P_trans",
        ],
    },
    "motor": {
        "name": "Motor Cortex",
        "color": "#66bb6a",
        "labels": [
            "G_precentral", "S_precentral-inf-part",
            "S_precentral-sup-part", "G_front_sup",
            "S_front_sup", "G_and_S_paracentral",
        ],
    },
    "somatosensory": {
        "name": "Somatosensory",
        "color": "#ffd54f",
        "labels": [
            "G_postcentral", "S_postcentral",
            "G_parietal_sup", "S_intrapariet_and_P_trans",
        ],
    },
    "prefrontal": {
        "name": "Prefrontal Cortex",
        "color": "#ef5350",
        "labels": [
            "G_front_middle", "G_front_sup", "S_front_middle",
            "S_front_sup", "G_orbital", "S_orbital-H_Shaped",
            "G_rectus", "S_orbital_lateral", "S_orbital_med-olfact",
            "G_front_inf-Orbital", "Lat_Fis-ant-Horizont", "Lat_Fis-ant-Vertical",
        ],
    },
}


def export_mesh():
    output_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mesh")
    os.makedirs(output_dir, exist_ok=True)
    print("Fetching fsaverage5 mesh data...")
    fsaverage = datasets.fetch_surf_fsaverage(mesh="fsaverage5")

    mesh_configs = {
        "pial": {"lh": fsaverage.pial_left, "rh": fsaverage.pial_right},
        "inflated": {"lh": fsaverage.infl_left, "rh": fsaverage.infl_right},
    }
    sulcal_configs = {"lh": fsaverage.sulc_left, "rh": fsaverage.sulc_right}

    for mesh_type, paths in mesh_configs.items():
        for hemi, path in paths.items():
            print(f"  Processing {mesh_type} {hemi}...")
            coords, faces = surface.load_surf_mesh(path)
            mesh_data = {"vertices": coords.tolist(), "faces": faces.tolist()}
            filepath = os.path.join(output_dir, f"{hemi}_{mesh_type}.json")
            with open(filepath, "w") as f:
                json.dump(mesh_data, f)
            print(f"    Saved {filepath} ({len(coords)} verts, {len(faces)} faces)")

    for hemi, path in sulcal_configs.items():
        print(f"  Processing sulcal depth {hemi}...")
        sulc_data = surface.load_surf_data(path).tolist()
        filepath = os.path.join(output_dir, f"{hemi}_sulc.json")
        with open(filepath, "w") as f:
            json.dump(sulc_data, f)
        print(f"    Saved {filepath} ({len(sulc_data)} values)")

    # ===== Export Destrieux Atlas =====
    print("\nFetching Destrieux atlas for fsaverage5...")
    destrieux = datasets.fetch_atlas_surf_destrieux()

    lh_labels = surface.load_surf_data(destrieux.map_left).astype(int)
    rh_labels = surface.load_surf_data(destrieux.map_right).astype(int)

    label_names = [item.decode() if isinstance(item, bytes) else item for item in destrieux.labels]
    name_to_id = {name: idx for idx, name in enumerate(label_names)}

    atlas_output = {
        "hemi_labels": {"lh": lh_labels.tolist(), "rh": rh_labels.tolist()},
        "label_names": label_names,  # ID → name mapping for tooltips
        "rois": {},
    }

    for roi_key, roi_info in ROI_GROUPS.items():
        lh_indices = []
        rh_indices = []
        matched_labels = []
        for label_name in roi_info["labels"]:
            if label_name in name_to_id:
                label_id = name_to_id[label_name]
                matched_labels.append(label_name)
                lh_indices.extend(np.where(lh_labels == label_id)[0].tolist())
                rh_indices.extend(np.where(rh_labels == label_id)[0].tolist())

        atlas_output["rois"][roi_key] = {
            "name": roi_info["name"],
            "color": roi_info["color"],
            "lh_indices": sorted(set(lh_indices)),
            "rh_indices": sorted(set(rh_indices)),
            "matched_labels": matched_labels,
            "lh_count": len(set(lh_indices)),
            "rh_count": len(set(rh_indices)),
        }
        print(f"  ROI '{roi_info['name']}': LH={len(set(lh_indices))}, RH={len(set(rh_indices))} vertices")

    filepath = os.path.join(output_dir, "atlas.json")
    with open(filepath, "w") as f:
        json.dump(atlas_output, f)
    print(f"  Saved atlas to {filepath}")

    print("\nDone! All files saved to:", output_dir)


if __name__ == "__main__":
    export_mesh()
