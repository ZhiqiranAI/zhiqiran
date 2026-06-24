import type { TeachingComponent } from "@zhiqiran/protocol";
import type { SvgRenderTarget } from "../types/svg-render-target";

export abstract class AbstractSvgRenderer {
  public abstract mount(target: SvgRenderTarget): void;
  public abstract unmount(): void;
  public abstract render(component: TeachingComponent): void;
}
