import { useEffect, useId, useRef, useState } from 'react';
import { CLUBS, LEAGUES } from '../game/data';
import { markClubBadgeBroken, useClubBadge } from '../game/mediaCache';
import { getNation, isNationId, nationCodeOf } from '../game/nations';

interface ClubBadgeProps {
  id: string;
  custom?: string | null;
  size?: number;
  className?: string;
  lazy?: boolean;
}

export function ClubBadge({
  id,
  custom,
  size = 40,
  className = '',
  lazy = true,
}: ClubBadgeProps) {
  const uid = useId().replace(/:/g, '');
  const ref = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState(!lazy);
  const [customFailed, setCustomFailed] = useState(false);
  const [apiFailed, setApiFailed] = useState(false);

  const isNation = isNationId(id);
  const club = isNation ? undefined : CLUBS[id];
  const leagueCountry = club ? LEAGUES[club.leagueId]?.country : undefined;

  useEffect(() => {
    setCustomFailed(false);
  }, [custom, id]);

  useEffect(() => {
    if (!lazy || isNation || (custom && !customFailed)) {
      setInView(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, isNation, custom, customFailed, id]);

  const apiUrl = useClubBadge(
    club && !(custom && !customFailed) ? club.name : undefined,
    leagueCountry,
    inView
  );

  useEffect(() => {
    setApiFailed(false);
  }, [apiUrl, id]);

  if (isNation) {
    const nat = getNation(nationCodeOf(id));
    const clipId = `nat_${nat.code}_${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 44"
        className={`shrink-0 ${className}`}
        role="img"
        aria-label={`Reprezentacja ${nat.name}`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M3 3H37V24Q35 36 20 42Q5 36 3 24Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="40" height="44" fill={nat.color1} />
          <rect x="0" y="29" width="40" height="15" fill={nat.color2} />
          <rect x="0" y="0" width="40" height="6" fill={nat.color2} />
        </g>
        <path
          d="M3 3H37V24Q35 36 20 42Q5 36 3 24Z"
          fill="none"
          stroke="#dbe9ff"
          strokeWidth="1.5"
        />
        <text x="20" y="22" textAnchor="middle" fontSize="14">
          {nat.flag}
        </text>
        <text
          x="20"
          y="36"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="#ffffff"
          stroke="#04101f"
          strokeWidth="2.4"
          paintOrder="stroke"
          style={{ fontFamily: 'Barlow Condensed, Barlow, sans-serif' }}
        >
          {nat.code}
        </text>
      </svg>
    );
  }

  if (!club) return null;

  if (custom && !customFailed) {
    return (
      <img
        src={custom}
        alt={`Herb ${club.name}`}
        referrerPolicy="no-referrer"
        onError={() => setCustomFailed(true)}
        style={{ width: size, height: size }}
        className={`shrink-0 object-contain rounded-md ${className}`}
      />
    );
  }

  if (apiUrl && !apiFailed) {
    return (
      <img
        src={apiUrl}
        alt={`Herb ${club.name}`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => {
          setApiFailed(true);
          markClubBadgeBroken(club.name);
        }}
        style={{ width: size, height: size }}
        className={`shrink-0 object-contain drop-shadow-sm ${className}`}
      />
    );
  }

  const clipId = `crest_${id}_${uid}`;

  return (
    <span
      ref={ref}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 44"
        className="shrink-0"
        role="img"
        aria-label={`Herb ${club.name}`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M3 3H37V24Q35 36 20 42Q5 36 3 24Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="40" height="44" fill={club.primary} />
          <rect x="10" width="7" height="44" fill={club.secondary} />
          <rect x="24" width="7" height="44" fill={club.secondary} />
          <rect y="15" width="40" height="13" fill={club.stripe} />
        </g>
        <path
          d="M3 3H37V24Q35 36 20 42Q5 36 3 24Z"
          fill="none"
          stroke="#dbe9ff"
          strokeWidth="1.5"
        />
        <text
          x="20"
          y="25"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#ffffff"
          stroke="#04101f"
          strokeWidth="2.5"
          paintOrder="stroke"
          style={{ fontFamily: 'Barlow Condensed, Barlow, sans-serif' }}
        >
          {club.abbr}
        </text>
      </svg>
    </span>
  );
}
