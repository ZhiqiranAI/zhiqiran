import type { PropsWithChildren } from "react";
import type { ElementLayerRenderProps } from "@zhiqiran/protocol";

export interface ElementLayerProps extends PropsWithChildren<ElementLayerRenderProps> {
  className?: string;
}

export function ElementLayer({ layerId, className, children }: ElementLayerProps) {
  return (
    <g
      data-layer="element-layer"
      data-layer-id={layerId}
      className={className}
      style={{ transition: "opacity 160ms ease" }}
    >
      {children}
    </g>
  );
}
