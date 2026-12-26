import { ExternalLink, Link2 } from 'lucide-react';
import { FRIEND_LINKS } from '../content/friends';

export function FriendsPage() {
  return (
    <div className="mx-auto max-w-[1040px]">
      <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
          <Link2 size={13} />
          友情链接
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">友情链接</h1>
        <p className="mt-2 max-w-[600px] text-[15px] leading-relaxed text-ink-secondary">
          几个同样认真做内容的小站，复习累了可以换个脑子逛逛。
        </p>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FRIEND_LINKS.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
                {link.name}
              </h2>
              <ExternalLink
                size={17}
                className="mt-0.5 shrink-0 text-ink-secondary transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </div>
            <span className="mt-3 inline-flex w-fit rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary">
              {link.tag}
            </span>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-secondary">{link.description}</p>
            <div className="mt-5 break-all border-t border-line pt-3 text-xs text-ink-secondary">
              {link.domain}
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
