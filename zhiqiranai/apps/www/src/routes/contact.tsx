import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Briefcase, GraduationCap, Newspaper, Send } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';

const channels = [
  {
    icon: Briefcase,
    title: '商务合作',
    email: 'biz@zhiqiran.ai',
    description: '品牌联名、渠道合作与投资洽谈。',
  },
  {
    icon: GraduationCap,
    title: '校园合作',
    email: 'edu@zhiqiran.ai',
    description: '学校与机构试点、教师培训与教研共建。',
  },
  {
    icon: Newspaper,
    title: '媒体垂询',
    email: 'press@zhiqiran.ai',
    description: '采访邀约、品牌资料与新闻稿件。',
  },
];

function ContactPage() {
  const [form, setForm] = useState({ name: '', org: '', email: '', message: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`合作咨询 - ${form.name}`);
    const body = encodeURIComponent(
      `姓名：${form.name}\n机构：${form.org}\n邮箱：${form.email}\n\n${form.message}`
    );
    window.location.href = `mailto:contact@zhiqiran.ai?subject=${subject}&body=${body}`;
  };

  const inputClass =
    'w-full bg-white border border-ink/15 px-4 py-3.5 text-[15px] font-body text-ink placeholder:text-text-muted/70 focus:outline-none focus:border-brand-blue transition-colors';

  return (
    <main className="relative bg-paper grain pt-32 md:pt-40 pb-28 overflow-hidden">
      {/* 背景光斑 */}
      <div
        className="absolute -top-24 right-0 w-[560px] h-[420px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(31,122,140,0.09) 0%, transparent 65%)' }}
      />
      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          index="Contact"
          eyebrow="合作与联系"
          title={
            <>
              一起让理解，
              <br />
              抵达<span className="text-brand-blue">更多课堂</span>
            </>
          }
          description="无论是学校试点、商务合作还是媒体采访，我们都期待听到你的声音。"
          className="mb-16"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16">
          {/* 左：渠道 + 信息 */}
          <div className="lg:col-span-5 flex flex-col gap-10">
            <div className="flex flex-col">
              {channels.map((ch) => (
                <a
                  key={ch.title}
                  href={`mailto:${ch.email}`}
                  className="group flex items-start gap-5 py-6 hairline-b first:border-t first:border-ink/10"
                >
                  <div className="w-11 h-11 border border-ink/15 flex items-center justify-center shrink-0 group-hover:border-brand-blue transition-colors">
                    <ch.icon size={19} className="text-ink/60 group-hover:text-brand-blue transition-colors" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-3 mb-1">
                      <h3 className="font-display text-lg font-semibold text-ink group-hover:text-brand-blue transition-colors">
                        {ch.title}
                      </h3>
                      <span className="text-xs font-body text-text-muted">{ch.email}</span>
                    </div>
                    <p className="text-sm text-text-body font-body">{ch.description}</p>
                  </div>
                </a>
              ))}
            </div>

            <div className="bg-ink grain p-8">
              <p className="label-mono text-[#7fb3d5] mb-5">Response</p>
              <p className="text-white/80 font-body text-[15px] leading-[1.9]">
                我们通常在 1-2 个工作日内回复。
                校园试点申请请附上学校与年级信息，我们会优先安排演示。
              </p>
            </div>
          </div>

          {/* 右：表单 */}
          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="border border-ink/10 bg-white p-8 md:p-10">
              <p className="label-mono text-text-muted mb-8">Message · 给我们留言</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                <div>
                  <label className="block text-sm font-body text-ink/70 mb-2">姓名 *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="你的称呼"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-sm font-body text-ink/70 mb-2">机构 / 学校</label>
                  <input
                    value={form.org}
                    onChange={(e) => setForm({ ...form, org: e.target.value })}
                    placeholder="选填"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="mb-5">
                <label className="block text-sm font-body text-ink/70 mb-2">邮箱 *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.com"
                  className={inputClass}
                />
              </div>
              <div className="mb-8">
                <label className="block text-sm font-body text-ink/70 mb-2">想聊点什么 *</label>
                <textarea
                  required
                  rows={5}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="合作意向、试用申请或任何问题…"
                  className={`${inputClass} resize-none`}
                />
              </div>
              <button
                type="submit"
                className="group inline-flex items-center gap-2.5 bg-brand-blue text-white h-12 px-8 text-[15px] font-body font-medium tracking-wide hover:bg-[#1d4fd1] active:scale-[0.98] transition-all duration-300"
              >
                发送留言
                <Send size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}

export const Route = createFileRoute('/contact')({
  component: ContactPage,
});
