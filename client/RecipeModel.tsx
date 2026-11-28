import React, { useMemo, useEffect } from "react";
import { prepareBerryTextures } from "../src/strawberry-materials.js";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls.js";
import { displayCake } from "../src/cake3d.js";
function Model({ design }: { design: any }) {
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => { prepareBerryTextures().then(invalidate); }, [invalidate]);
  const item = useMemo(() => displayCake(design), [design]);
  useEffect(() => () => item.dispose(), [item]);
  return <primitive object={item.group} dispose={null} />;
}
export default function RecipeModel({ design }: { design: any }) {
  return (
    <Canvas
      camera={{ position: [3.1, 2.3, 4.9], fov: 35 }}
      dpr={[1, 1.65]}
      frameloop="demand"
      shadows="soft"
      gl={{ antialias: true, alpha: true }}
      fallback={<p>当前浏览器无法显示三维预览。</p>}
    >
      <hemisphereLight args={["#fff4e6", "#b68d78", 1.42]} />
      <directionalLight castShadow position={[-3, 6, 4]} intensity={2.65} color="#fff0db"
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-3} shadow-camera-right={3}
        shadow-camera-top={3} shadow-camera-bottom={-3} shadow-normalBias={0.007} />
      <directionalLight position={[4, 2, -3]} intensity={0.85} />
      <Model design={design} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3}
        maxDistance={10}
        target={[0, 0.17, 0]}
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI * 0.49}
      />
    </Canvas>
  );
}
