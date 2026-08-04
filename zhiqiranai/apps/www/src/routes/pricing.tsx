import { useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { Check, Minus, Plus } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import { ButtonLink } from '../components/Button';

const plans = [
  {
    name: '体验版',
    en: 'Starter',
    monthly: 0,
    yearly: 0,
    description: '适合初步了解知其然的学习方式。',
    features: ['每日 10 次 AI 讲解', '文本讲解模态', '基础学科覆盖', '社区支持'],
    cta: '免费开始',
    highlighted: false,
  },
  {
    name: '标准版',
    en: 'Standard',
    monthly: 39,
    yearly: 31,
    description: '适合日常学习的主力选择。',
    features: [
      '无限次 AI 讲解',
      '全部 4 种内容模态',
      '知识卡片生成与导出',
      '错题复习与沉淀',
      '5 大学科全覆盖',
    ],
    cta: '选择标准版',
    highlighted: true,
  },
  {
    name: '旗舰版',
    en: 'Premium',
    monthly: 79,
    yearly: 63,
    description: '适合需要深度陪伴的家庭。',
    features: [
      '包含标准版全部能力',
      '动画视频优先生成',
      '家庭共享 3 个账号',
      '每周专属学习报告',
      '优先客服支持',
    ],
    cta: '选择旗舰版',
    highlighted: false,
  },
];

const compareRows = [
  { label: '每日讲解次数', values: ['10 次', '不限', '不限'] },
  { label: '文本讲解', values: [true, true, true] },
  { label: '手写公式 / 交互图形', values: [false, true, true] },
  { label: '动画视频', values: [false, true, true] },
  { label: '知识卡片导出', values: [false, true, true] },
  { label: '错题复习系统', values: [false, true, true] },
  { label: '学习报告', values: [false, false, true] },
  { label: '账号数量', values: ['1 个', '1 个', '3 个'] },
];

const faqs = [
  {
    q: '免费版可以体验到什么？',
    a: '免费版每天可以进行 10 次完整的 AI 讲解，覆盖文本讲解模态与基础学科内容，足以判断知其然是否适合自己。',
  },
  {
    q: '年付和月付有什么区别？',
    a: '年付相当于月付价格的 8 折，一次性支付一年费用。除此之外功能完全一致，均可随时取消续费。',
  },
  {
    q: '可以开发票吗？',
    a: '支持。购买后可在账户中心申请电子普通发票，通常 1-3 个工作日内开出。',
  },
  {
    q: '孩子的数据安全吗？',
    a: '我们不会将学习数据用于模型训练之外的任何商业用途，所有数据均加密存储，并支持家长一键导出或删除。',
  },
  {
    q: '旗舰版的家庭共享怎么用？',
    a: '旗舰版可绑定 3 个独立账号，每位家庭成员拥有各自的学习记录与知识库，家长可以查看孩子的学习报告。',
  },
  {
    q: '可以随时退款吗？',
    a: '购买后 7 天内支持无理由全额退款，超过 7 天按剩余时长比例退款。',
  },
];

function PricingPage() {
  const [yearly, setYearly] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const plansRef = useRef(null);
  const isInView = useInView(plansRef, { once: true, margin: '-80px' });

  return (
    <main className="relative bg-paper grain pt-32 md:pt-40 pb-28 overflow-hidden">
      {/* 背景光斑 */}
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[720px] h-[480px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(37,99,235,0.09) 0%, transparent 65%)' }}
      />
      {/* 背景描边字 */}
      <div className="absolute top-24 right-0 overflow-hidden pointer-events-none select-none">
        <p className="text-outline-dark whitespace-nowrap font-accent italic text-[110px] md:text-[150px] leading-none pr-4 opacity-50">
          Fair & simple
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          center
          index="Pricing"
          eyebrow="定价方案"
          title={
            <>
              选择适合你的<span className="text-brand-blue">学习方式</span>
            </>
          }
          description="从免费体验到家庭旗舰，每一档都包含完整的「理解过程」——讲解永远不只是答案。"
        />

        {/* 计费周期切换 */}
        <div className="flex items-center justify-center gap-4 mb-14">
          <span className={`text-sm font-body ${!yearly ? 'text-ink font-medium' : 'text-text-muted'}`}>
            按月付
          </span>
          <button
            onClick={() => setYearly(!yearly)}
            className="relative w-14 h-8 bg-ink/10 rounded-full transition-colors"
            aria-label="切换计费周期"
          >
            <span
              className={`absolute top-1 w-6 h-6 rounded-full bg-brand-blue transition-all duration-300 ${
                yearly ? 'left-7' : 'left-1'
              }`}
            />
          </button>
          <span className={`text-sm font-body ${yearly ? 'text-ink font-medium' : 'text-text-muted'}`}>
            按年付
            <span className="ml-2 text-xs text-brand-blue font-medium">省 20%</span>
          </span>
        </div>

        {/* 套餐卡 */}
        <div ref={plansRef} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-24">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 48 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: i * 0.12, ease: [0.25, 0.1, 0.25, 1] }}
              className={`relative flex flex-col p-8 md:p-9 border transition-all duration-500 hover:-translate-y-1.5 ${
                plan.highlighted
                  ? 'bg-brand-primary border-brand-primary text-white md:-translate-y-3 hover:md:-translate-y-4 shadow-[0_30px_70px_rgba(29,53,87,0.35)]'
                  : 'bg-white border-ink/10 hover:border-brand-blue/40 hover:shadow-[0_24px_60px_rgba(16,28,48,0.10)]'
              }`}
            >
              {plan.highlighted && (
                <span className="absolute -top-3.5 left-8 bg-brand-blue text-white text-xs font-body tracking-wider px-3 py-1.5">
                  最受欢迎
                </span>
              )}

              <div className="flex items-baseline justify-between mb-2">
                <h3 className={`font-display text-2xl font-semibold ${plan.highlighted ? 'text-white' : 'text-ink'}`}>
                  {plan.name}
                </h3>
                <span className={`font-accent italic text-sm ${plan.highlighted ? 'text-white/50' : 'text-text-muted'}`}>
                  {plan.en}
                </span>
              </div>

              <p className={`text-sm font-body mb-8 ${plan.highlighted ? 'text-white/60' : 'text-text-body'}`}>
                {plan.description}
              </p>

              <div className="flex items-baseline gap-1.5 mb-8">
                <span className={`font-display text-5xl font-semibold tabular-nums transition-colors duration-300 ${plan.highlighted ? 'text-white' : 'text-ink'}`}>
                  ¥{yearly ? plan.yearly : plan.monthly}
                </span>
                <span className={`text-sm font-body ${plan.highlighted ? 'text-white/55' : 'text-text-muted'}`}>
                  / 月{yearly && plan.monthly > 0 ? '（年付）' : ''}
                </span>
              </div>

              <ul className="flex flex-col gap-3.5 mb-10 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <Check
                      size={16}
                      className={`mt-0.5 shrink-0 ${plan.highlighted ? 'text-[#7fb3d5]' : 'text-brand-blue'}`}
                    />
                    <span className={`text-[15px] font-body ${plan.highlighted ? 'text-white/80' : 'text-text-body'}`}>
                      {f}
                    </span>
                  </li>
                ))}
              </ul>

              <ButtonLink
                to="/contact"
                variant={plan.highlighted ? 'secondary' : 'primary'}
                size="md"
                className="w-full"
              >
                {plan.cta}
              </ButtonLink>
            </motion.div>
          ))}
        </div>

        {/* 功能对照表 */}
        <SectionHeader
          index="Compare"
          eyebrow="功能对照"
          title="每一档，差在哪里？"
          className="mb-10"
        />
        <div className="overflow-x-auto mb-24">
          <table className="w-full min-w-[640px] border-t border-ink/10 text-left">
            <thead>
              <tr className="hairline-b">
                <th className="py-5 pr-4 label-mono text-text-muted font-normal">功能</th>
                {plans.map((p) => (
                  <th key={p.name} className="py-5 pr-4 font-display text-lg font-semibold text-ink">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compareRows.map((row) => (
                <tr key={row.label} className="hairline-b hover:bg-ink/[0.02] transition-colors">
                  <td className="py-4 pr-4 text-[15px] font-body text-ink/80">{row.label}</td>
                  {row.values.map((v, i) => (
                    <td key={i} className="py-4 pr-4">
                      {typeof v === 'boolean' ? (
                        v ? (
                          <Check size={17} className="text-brand-blue" />
                        ) : (
                          <Minus size={17} className="text-ink/20" />
                        )
                      ) : (
                        <span className="text-[15px] font-body text-text-body">{v}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* FAQ */}
        <SectionHeader
          index="FAQ"
          eyebrow="常见问题"
          title="你可能想问"
          className="mb-10"
        />
        <div className="max-w-3xl border-t border-ink/10 mb-24">
          {faqs.map((faq, i) => (
            <div key={faq.q} className="hairline-b group/row">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between gap-6 py-6 text-left group"
              >
                <div className="flex items-baseline gap-4">
                  <span className={`label-mono transition-colors ${openFaq === i ? 'text-brand-blue' : 'text-text-muted/60'}`}>
                    Q{i + 1}
                  </span>
                  <span className="font-display text-lg md:text-xl font-semibold text-ink group-hover:text-brand-blue transition-colors">
                    {faq.q}
                  </span>
                </div>
                <span
                  className={`shrink-0 w-7 h-7 border flex items-center justify-center transition-all duration-300 ${
                    openFaq === i ? 'border-brand-blue bg-brand-blue text-white rotate-180' : 'border-ink/20 text-ink/40 group-hover:border-brand-blue group-hover:text-brand-blue'
                  }`}
                >
                  {openFaq === i ? <Minus size={14} /> : <Plus size={14} />}
                </span>
              </button>
              <AnimatePresence initial={false}>
                {openFaq === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="pb-6 text-[15px] font-body text-text-body leading-[1.9] max-w-2xl">
                      {faq.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* 底部 CTA */}
        <div className="relative bg-brand-primary grain p-10 md:p-16 text-center overflow-hidden">
          <div
            className="absolute -top-20 left-1/2 -translate-x-1/2 w-[480px] h-[300px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(ellipse, rgba(37,99,235,0.25) 0%, transparent 65%)' }}
          />
          <div className="relative z-10">
            <p className="label-mono text-[#7fb3d5] mb-4">Still thinking?</p>
            <h3 className="font-display text-3xl md:text-4xl font-semibold text-white mb-4">
              先用免费版，听懂第一道题
            </h3>
            <p className="font-accent italic text-white/45 mb-3">No card required.</p>
            <p className="text-white/60 font-body mb-8 max-w-md mx-auto">
              无需绑定支付方式，注册即可开始每天 10 次完整讲解。
            </p>
            <ButtonLink to="/contact" variant="secondary" size="md" withArrow>
              免费开始体验
            </ButtonLink>
          </div>
        </div>
      </div>
    </main>
  );
}

export const Route = createFileRoute('/pricing')({
  component: PricingPage,
});
