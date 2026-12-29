import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Heart,
  Megaphone,
  MessageCircle,
  Newspaper,
  Users,
} from 'lucide-react';
import { createInitialSocialPosts } from '../game/social';
import type { CareerState, SocialAuthorType, SocialPost } from '../game/types';
import { ClubBadge } from './ClubBadge';

interface SocialViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
}

type FeedFilter = 'all' | 'transfer' | 'fan' | 'press';

const FILTER_TABS: Array<{ key: FeedFilter; label: string }> = [
  { key: 'all', label: 'Wszystkie' },
  { key: 'transfer', label: 'Transfery' },
  { key: 'fan', label: 'Kibice' },
  { key: 'press', label: 'Kluby i prasa' },
];

const TAG_COLOR: Record<SocialAuthorType, string> = {
  insider: 'text-sky-400',
  club: 'text-amber-300',
  journalist: 'text-emerald-400',
  fan: 'text-[#9ca8ba]',
};

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')} tys.`;
  return String(n);
}

export function SocialView({ state, onChange }: SocialViewProps) {
  const [filter, setFilter] = useState<FeedFilter>('all');

  const feed = useMemo<SocialPost[]>(() => {
    const base =
      state.socialFeed && state.socialFeed.length > 0
        ? state.socialFeed
        : createInitialSocialPosts(state);
    if (filter === 'all') return base;
    if (filter === 'transfer') return base.filter((p) => p.type === 'insider');
    if (filter === 'fan') return base.filter((p) => p.type === 'fan');
    return base.filter((p) => p.type === 'club' || p.type === 'journalist');
  }, [state, filter]);

  const toggleLike = (postId: number) => {
    const current =
      state.socialFeed && state.socialFeed.length > 0
        ? state.socialFeed
        : createInitialSocialPosts(state);
    const updated = current.map((post) => {
      if (post.id !== postId) return post;
      const liked = !post.liked;
      return {
        ...post,
        liked,
        likes: liked ? post.likes + 1 : Math.max(0, post.likes - 1),
      };
    });
    onChange({ ...state, socialFeed: updated });
  };

  return (
    <div className="space-y-5 max-w-3xl fc-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl text-[#f4f7f5]">Social Media</h2>
          <p className="text-sm text-[#9ca8ba]">
            Reakcje insiderów transferowych, kibiców, klubów i dziennikarzy po meczach oraz transferach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-2xl w-fit">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === t.key
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feed.length === 0 ? (
        <div className="fc-card rounded-2xl p-8 text-center text-sm text-[#9ca8ba]">
          Brak wpisów w tej kategorii. Rozegraj kolejną kolejkę lub przeprowadź transfer, aby zobaczyć nowe reakcje.
        </div>
      ) : (
        <div className="fc-card rounded-2xl divide-y divide-white/8 overflow-hidden">
          {feed.map((post) => {
            const verified = post.type === 'insider' || post.type === 'club' || post.type === 'journalist';
            const isCentury = post.tag === 'TRANSFER STULECIA!';
            return (
              <article
                key={post.id}
                className={`p-4 sm:p-5 flex gap-3.5 transition-colors ${
                  isCentury
                    ? 'bg-gradient-to-r from-[#172814] to-transparent hover:from-[#1c3318]'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="shrink-0 mt-0.5">
                  {post.type === 'club' && post.clubId ? (
                    <ClubBadge
                      id={post.clubId}
                      custom={post.clubId === state.club ? state.crest : null}
                      size={40}
                    />
                  ) : post.type === 'insider' ? (
                    <div className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-400/40 grid place-items-center text-sky-300">
                      <Megaphone size={18} />
                    </div>
                  ) : post.type === 'journalist' ? (
                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400/40 grid place-items-center text-emerald-300">
                      <Newspaper size={18} />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-white/8 border border-white/10 grid place-items-center text-[#9ca8ba]">
                      <Users size={18} />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                    <span className="font-semibold text-[#f4f7f5] truncate">
                      {post.author}
                    </span>
                    {verified && (
                      <BadgeCheck
                        size={14}
                        className={
                          post.type === 'club'
                            ? 'text-amber-300 shrink-0'
                            : 'text-[#A3E635] shrink-0'
                        }
                      />
                    )}
                    <span className="text-xs text-[#7b8799] truncate">{post.handle}</span>
                    <span className="text-xs text-[#556173]">·</span>
                    <span className="text-xs text-[#7b8799] whitespace-nowrap">
                      {post.roundLabel}
                    </span>
                  </div>

                  <p className="text-sm text-[#e6f0ff] leading-relaxed">{post.text}</p>

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => toggleLike(post.id)}
                        aria-pressed={Boolean(post.liked)}
                        className={`flex items-center gap-1.5 text-xs tabular-nums transition-colors ${
                          post.liked
                            ? 'text-rose-400 font-semibold'
                            : 'text-[#9ca8ba] hover:text-rose-300'
                        }`}
                      >
                        <Heart
                          size={15}
                          fill={post.liked ? 'currentColor' : 'none'}
                        />
                        {formatCount(post.likes)}
                      </button>

                      <span className="flex items-center gap-1.5 text-xs text-[#7b8799] tabular-nums">
                        <MessageCircle size={15} />
                        {formatCount(post.comments)}
                      </span>
                    </div>

                    <span
                      className={`text-[11px] font-semibold ${
                        isCentury ? 'text-[#A3E635]' : TAG_COLOR[post.type]
                      }`}
                    >
                      {post.tag}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
