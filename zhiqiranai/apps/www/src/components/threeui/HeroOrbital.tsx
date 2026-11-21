import { OrbitalSphereBackground } from "@designcodeio/threeui/components/OrbitalSphereBackground";

/**
 * ThreeUI Community 的轨道球体背景，作为首页 hero 的主视觉动效。
 * 通过 hue 旋转把默认的紫色系压到品牌蓝，并调慢转速、降低不透明度让画面更柔和。
 */
export default function HeroOrbital() {
  return (
    <div className="hero-orbital">
      <OrbitalSphereBackground
        className="hero-orbital__scene"
        speed={0.35}
        particleSize={0.019}
        particleOpacity={0.85}
        orbitOpacity={0.3}
        haloOpacity={0.38}
        scale={1.06}
        hue={-46}
      />
    </div>
  );
}
