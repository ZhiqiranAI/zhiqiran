/**
 * 正式包发布通道。
 */
export type ReleaseChannel = "stable" | "next";
/**
 * 对外暴露的包元信息。
 */
export interface ComponentPackageMetadata {
    readonly packageName: string;
    readonly packageVersion: string;
    readonly releaseChannel: ReleaseChannel;
}
//# sourceMappingURL=public-types.d.ts.map