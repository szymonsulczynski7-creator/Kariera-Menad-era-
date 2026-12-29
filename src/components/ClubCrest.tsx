import { ClubBadge } from './ClubBadge';

interface ClubCrestProps {
  id: string;
  custom?: string | null;
  size?: number;
  className?: string;
}

export function ClubCrest(props: ClubCrestProps) {
  return <ClubBadge {...props} />;
}
