import React, { useEffect, useRef } from "react";
import { SkinViewer, IdleAnimation } from "skinview3d";

interface SkinViewer3DProps {
  username: string;
}

export const SkinViewer3D: React.FC<SkinViewer3DProps> = ({ username }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<SkinViewer | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const viewer = new SkinViewer({
      canvas: canvasRef.current,
      width: 196,
      height: 220,
      skin: `https://mc-heads.net/skin/${encodeURIComponent(username || "Steve")}`,
    });

    viewer.controls.enableRotate = true;
    viewer.controls.enableZoom = false;
    viewer.controls.enablePan = false;
    viewer.animation = new IdleAnimation();
    viewer.camera.position.set(18, 18, 36);

    viewerRef.current = viewer;

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [username]);

  return (
    <div className="glass-box p-2 flex flex-col items-center justify-center relative overflow-hidden">
      <canvas
        ref={canvasRef}
        className="cursor-grab active:cursor-grabbing"
        title="Drag to rotate 3D skin"
      />
      <span className="text-[9px] font-mono-code text-sky-300/60 tracking-widest uppercase mt-1">
        DRAG TO ROTATE
      </span>
    </div>
  );
};
