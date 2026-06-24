import { describe, expect, it, vi } from "vitest";

import { AbstractSvgRenderer } from "../index";

class TestSvgRenderer extends AbstractSvgRenderer {
  public readonly mount = vi.fn();
  public readonly unmount = vi.fn();
  public readonly render = vi.fn();
}

describe("RendererSvg", () => {
  it("defines the svg renderer contract through the public abstract class", () => {
    const renderer = new TestSvgRenderer();
    const target = { width: 320, height: 180, viewBox: "0 0 320 180" };
    const component = {
      componentId: "component-1",
      componentType: "knowledge_card",
      title: "renderer",
      props: {},
    };

    renderer.mount(target);
    renderer.render(component);
    renderer.unmount();

    expect(renderer.mount).toHaveBeenCalledWith(target);
    expect(renderer.render).toHaveBeenCalledWith(component);
    expect(renderer.unmount).toHaveBeenCalled();
  });
});
