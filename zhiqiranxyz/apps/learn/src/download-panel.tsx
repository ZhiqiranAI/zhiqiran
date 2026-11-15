import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";

export function DownloadPanel({ data }: { data: DownloadPanelData }) {
  if (!data.items.length) return null;

  return (
    <section aria-label="课程资料下载">
      <h2>课程资料下载</h2>
      <ul>
        {data.items.map((item) => {
          const query = new URLSearchParams({
            bindingId: item.bindingId,
            context: JSON.stringify(data.context),
          });
          return (
            <li key={item.bindingId}>
              <a href={`/api/learner/assets/${encodeURIComponent(item.assetId)}/download?${query}`}>
                {item.title}：下载原文件
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
