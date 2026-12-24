import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';

export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-[640px] rounded-card border border-line bg-surface p-10 text-center shadow-card">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning">
        <Construction size={24} />
      </div>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-ink-secondary">该模块尚未开放，当前版本可先使用章节练习。</p>
      <Link
        to="/practice"
        className="mt-6 inline-flex h-10 items-center rounded-btn bg-primary px-6 text-sm font-medium text-white transition-colors hover:bg-primary/90"
      >
        去章节练习
      </Link>
    </div>
  );
}
