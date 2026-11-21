"use client";

import { PixelSwipeText } from "./PixelSwipeText";

/**
 * 首屏标题：使用 GreatUI PixelSwipeText 的像素擦除入场。
 */
export default function HeroTitle() {
  return (
    <h1 className="hero__title" aria-label="知其然，知其所以然">
      <PixelSwipeText
        className="hero__title-line"
        textClassName="hero__title-text"
        wipeColor="#2f8bff"
        speed={0.52}
      >
        知其然，
      </PixelSwipeText>
      <br />
      <PixelSwipeText
        className="hero__title-line"
        textClassName="hero__title-text grad-text"
        wipeColor="#22d3ff"
        trailWipeColor="#2f8bff"
        speed={0.52}
      >
        知其所以然
      </PixelSwipeText>
    </h1>
  );
}
