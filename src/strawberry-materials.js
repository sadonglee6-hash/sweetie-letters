import * as T from "three";
import outline from "./strawberry-profile.json";

export const berrySkin = new T.MeshStandardMaterial({ color: "#bb3231", roughness: 0.48 });
const flesh = new T.MeshStandardMaterial({ color: "#ed8073", roughness: 0.57 });
let loading;
export function prepareBerryTextures() {
  if (!loading) {
    const loader = new T.TextureLoader();
    loading = Promise.all([[berrySkin, "skin"], [flesh, "cut"]].map(async ([mat, name]) => {
      const tex = await loader.loadAsync("./assets/materials/strawberry-" + name + ".webp");
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      if (name === "skin") {
        tex.wrapS = T.RepeatWrapping;
        tex.repeat.x = 1.8;
      }
      mat.map = tex;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
    })).catch(() => { loading = undefined; });
  }
  return loading;
}

// The cut face sits in the local XY plane, the rounded fruit extends into -Z.
// Sampling its actual outline keeps the pale core and red peel on the same mesh.
export const halfHeight = 0.36;
export function uprightStrawberry(group) {
  for (const flat of [true, false]) {
    const positions = [], uv = [], indices = [];
    const cols = flat ? 10 : 24;
    outline.forEach(([left, right], row) => {
      const t = row / (outline.length - 1);
      const imageY = Math.round(316 - t * 314) / 320;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, a = Math.PI * u;
        const imageX = left + (right - left) * (flat ? u : (1 - Math.cos(a)) / 2);
        const z = flat ? 0 : -0.148 * (right - left) * Math.sin(a);
        positions.push((imageX - 0.5) * 0.36, halfHeight * t, z);
        uv.push(flat ? imageX : u, flat ? 1 - imageY : t);
        if (row === 0 || !i) continue;
        const d = row * (cols + 1) + i, b = d - cols - 1;
        if (flat) indices.push(b - 1, b, d, b - 1, d, d - 1);
        else indices.push(b - 1, d, b, b - 1, d - 1, d);
      }
    });
    if (!flat) {
      // Close both ends between the curved skin and the plane of the cut.
      for (const row of [0, outline.length - 1]) {
        const first = row * (cols + 1);
        for (let i = 1; i < cols; i++) {
          if (row === 0) indices.push(first, first + i + 1, first + i);
          else indices.push(first, first + i, first + i + 1);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry, flat ? flesh : berrySkin));
  }
}
