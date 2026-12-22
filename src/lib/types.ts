export type Campus = 'london' | 'windsor';
export type BookingCampus = Campus | 'both';
export type Role = 'student' | 'club_exec' | 'booking_admin' | 'page_editor' | 'community_relations' | 'site_admin';

export interface ClubExec {
  name: string;
  role: string;
  email: string;
  showEmail: boolean;
}

export interface Club {
  slug: string;
  name: string;
  description: string;
  campuses: Campus[];
  /** Directory categories; when unset, the live site's from src/data/club-categories.ts. */
  categories?: import('../data/club-categories').ClubCategory[];
  links: string[];
  execs: ClubExec[];
}

export interface Persona {
  id: Role;
  label: string;
  name: string;
  email: string;
  clubSlug?: string;
}

export interface Session {
  email: string;
  name: string;
  role: Role;
  clubSlug?: string;
  /** True for a real Supabase sign-in (not a demo persona). */
  real?: boolean;
}

/** One row of the exec roster the Community Relations Director uploads. */
export interface RosterRow {
  clubSlug: string;
  name: string;
  email: string;
  role: string;
}

export interface PageVersion {
  title: string;
  body: string;
  savedBy: string;
  savedAt: string; // ISO
}
