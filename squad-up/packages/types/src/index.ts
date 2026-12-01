// ========================================
// SquadUp — Shared Type Definitions
// ========================================

// ---- Enums ----

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  CAPTAIN = 'CAPTAIN',
  PLAYER = 'PLAYER',
  REFEREE = 'REFEREE',
}

export enum TournamentFormat {
  LEAGUE = 'LEAGUE',
  KNOCKOUT = 'KNOCKOUT',
  GROUP_KNOCKOUT = 'GROUP_KNOCKOUT',
  ROUND_ROBIN = 'ROUND_ROBIN',
  SWISS = 'SWISS',
  CUSTOM = 'CUSTOM',
}

export enum TournamentStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  REGISTRATION_OPEN = 'REGISTRATION_OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum TournamentVisibility {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
  INVITE_ONLY = 'INVITE_ONLY',
}

export enum MatchStatus {
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  HALF_TIME = 'HALF_TIME',
  EXTRA_TIME = 'EXTRA_TIME',
  PENALTIES = 'PENALTIES',
  COMPLETED = 'COMPLETED',
  WALKOVER = 'WALKOVER',
  ABANDONED = 'ABANDONED',
}

export enum MatchEventType {
  GOAL = 'GOAL',
  OWN_GOAL = 'OWN_GOAL',
  ASSIST = 'ASSIST',
  YELLOW_CARD = 'YELLOW_CARD',
  RED_CARD = 'RED_CARD',
  SUBSTITUTION_IN = 'SUBSTITUTION_IN',
  SUBSTITUTION_OUT = 'SUBSTITUTION_OUT',
  PENALTY_SCORED = 'PENALTY_SCORED',
  PENALTY_MISSED = 'PENALTY_MISSED',
  INJURY = 'INJURY',
  MVP = 'MVP',
  CLEAN_SHEET = 'CLEAN_SHEET',
}

export enum PaymentMethod {
  STRIPE = 'STRIPE',
  JAZZCASH = 'JAZZCASH',
  EASYPAISA = 'EASYPAISA',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CASH = 'CASH',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
  REJECTED = 'REJECTED',
}

export enum RegistrationStatus {
  REGISTERED = 'REGISTERED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ELIMINATED = 'ELIMINATED',
}

export enum PlayerPosition {
  GOALKEEPER = 'GOALKEEPER',
  DEFENDER = 'DEFENDER',
  MIDFIELDER = 'MIDFIELDER',
  FORWARD = 'FORWARD',
  WINGER = 'WINGER',
  PIVOT = 'PIVOT',          // Futsal
  FIXO = 'FIXO',            // Futsal
  ALA = 'ALA',              // Futsal
}

export enum PreferredFoot {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
  BOTH = 'BOTH',
}

export enum CommunityRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MODERATOR = 'MODERATOR',
  MEMBER = 'MEMBER',
}

export const ClubRole = CommunityRole;
export type ClubRole = CommunityRole;

// ---- Interfaces ----

export interface User {
  id: string;
  firebaseUid: string;
  email: string;
  name: string;
  phone?: string;
  photo?: string;
  role: UserRole;
  city?: string;
  country?: string;
  bio?: string;
  preferredFoot?: PreferredFoot;
  position?: PlayerPosition;
  height?: number;
  weight?: number;
  dateOfBirth?: string;
  jerseyNumber?: number;
  instagram?: string;
  facebook?: string;
  isVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Community {
  id: string;
  name: string;
  logo?: string;
  banner?: string;
  description?: string;
  city: string;
  country: string;
  createdById: string;
  isActive: boolean;
  memberCount: number;
  tournamentCount: number;
  createdAt: string;
  updatedAt: string;
}

export type Club = Community;

export interface Tournament {
  id: string;
  communityId: string;
  name: string;
  logo?: string;
  banner?: string;
  description?: string;
  venue?: string;
  ground?: string;
  startDate: string;
  endDate?: string;
  startTime?: string;
  entryFee: number;
  prizePool: number;
  maxTeams: number;
  minTeams: number;
  registrationDeadline: string;
  rules?: string;
  format: TournamentFormat;
  visibility: TournamentVisibility;
  status: TournamentStatus;
  customFormat?: Record<string, unknown>;
  registeredTeams: number;
  createdAt: string;
  updatedAt: string;
}

export interface Team {
  id: string;
  name: string;
  logo?: string;
  jersey?: string;
  captainId: string;
  communityId: string;
  captain?: User;
  isVerified: boolean;
  isSuspended: boolean;
  city?: string;
  playerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeamPlayer {
  id: string;
  teamId: string;
  playerId?: string | null;
  playerName?: string | null;
  playerEmail?: string | null;
  player?: User;
  jerseyNumber?: number;
  position?: PlayerPosition | string;
  isActive: boolean;
  joinedAt: string;
}

export interface Match {
  id: string;
  tournamentId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam?: Team;
  awayTeam?: Team;
  refereeId?: string;
  venueId?: string;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  round: number;
  stage: string;
  groupId?: string;
  scheduledAt: string;
  startedAt?: string;
  endedAt?: string;
  events?: MatchEvent[];
  createdAt: string;
}

export interface MatchEvent {
  id: string;
  matchId: string;
  playerId: string;
  player?: User;
  teamId: string;
  type: MatchEventType;
  minute: number;
  notes?: string;
  createdAt: string;
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  price: number;
  availableTimes?: Record<string, string[]>;
  photos?: string[];
  mapUrl?: string;
  capacity?: number;
  hasParking: boolean;
  communityId?: string;
  createdAt: string;
}

export interface TournamentStanding {
  id: string;
  tournamentId: string;
  teamId: string;
  team?: Team;
  groupId?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  fairPlayPoints: number;
  form: string[]; // Last 5 results: W, D, L
  status: RegistrationStatus;
}

export interface Payment {
  id: string;
  userId: string;
  user?: User;
  tournamentId: string;
  teamId: string;
  team?: Team;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionId?: string;
  receipt?: string;
  paidAt?: string;
  createdAt: string;
}

export interface Referee {
  id: string;
  userId: string;
  user?: User;
  matchesOfficiated: number;
  rating: number;
  isSuspended: boolean;
  createdAt: string;
}

export interface Group {
  id: string;
  tournamentId: string;
  name: string;
  order: number;
  teams?: TournamentStanding[];
}

// ---- API Response Types ----

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---- Dashboard Stats ----

export interface DashboardStats {
  totalCommunities: number;
  totalTournaments: number;
  totalTeams: number;
  totalPlayers: number;
  activeTournaments: number;
  upcomingMatches: number;
  revenue: number;
  recentActivity: ActivityItem[];
}

export interface ActivityItem {
  id: string;
  type: 'tournament_created' | 'team_registered' | 'match_completed' | 'player_joined' | 'payment_received';
  title: string;
  description: string;
  timestamp: string;
  icon?: string;
}

// ---- Player Stats ----

export interface PlayerStats {
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  matchesPlayed: number;
  minutesPlayed: number;
  mvpAwards: number;
  cleanSheets: number;
  wins: number;
  losses: number;
  draws: number;
  winPercentage: number;
}

// ---- Team Stats ----

export interface TeamStats {
  wins: number;
  losses: number;
  draws: number;
  goalsScored: number;
  goalsConceded: number;
  goalDifference: number;
  points: number;
  matchesPlayed: number;
  fairPlayPoints: number;
}

// ---- Fixture Generation ----

export interface FixtureConfig {
  tournamentId: string;
  format: TournamentFormat;
  teams: string[];
  groups?: number;
  matchesPerTeam?: number;
  qualifyingTeams?: number;
  hasQuarterFinals?: boolean;
  hasSemiFinals?: boolean;
  hasFinal?: boolean;
  hasThirdPlace?: boolean;
}

// ---- Quick Match Types ----

export enum QuickMatchStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  HALF_TIME = 'HALF_TIME',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum QuickMatchEventType {
  GOAL = 'GOAL',
  ASSIST = 'ASSIST',
  OWN_GOAL = 'OWN_GOAL',
  YELLOW_CARD = 'YELLOW_CARD',
  RED_CARD = 'RED_CARD',
  FREE_KICK = 'FREE_KICK',
  PENALTY_SCORED = 'PENALTY_SCORED',
  PENALTY_MISSED = 'PENALTY_MISSED',
  SUBSTITUTION = 'SUBSTITUTION',
}

export interface QuickMatchPlayer {
  id: string;
  quickMatchId: string;
  team: 'TEAM_A' | 'TEAM_B';
  name: string;
  jerseyNumber?: number | null;
  position?: string | null;
  isStarter: boolean;
  isUser: boolean;
  userId?: string | null;
}

export interface QuickMatchEvent {
  id: string;
  quickMatchId: string;
  team: 'TEAM_A' | 'TEAM_B';
  type: QuickMatchEventType | string;
  minute: number;
  playerName?: string | null;
  playerId?: string | null;
  assistPlayerName?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface QuickMatch {
  id: string;
  userId: string;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  halfDuration: number;
  playersAside: number;
  subsCount: number;
  status: QuickMatchStatus | string;
  currentHalf: number;
  potmName?: string | null;
  notes?: string | null;
  playedAt: string;
  createdAt: string;
  updatedAt: string;
  players?: QuickMatchPlayer[];
  events?: QuickMatchEvent[];
}

export interface QuickMatchStats {
  totalMatches: number;
  wins: number;
  draws: number;
  losses: number;
  winPercentage: number;
  goals: number;
  assists: number;
  freeKicks: number;
  penalties: number;
  yellowCards: number;
  redCards: number;
  potmAwards: number;
}

// ---- Direct Messaging / Chat Types ----

export type MessageType = 'TEXT' | 'MATCH_INVITE' | 'STAT_SHARE' | 'IMAGE';

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  type: MessageType | string;
  metadata?: string | null;
  isRead: boolean;
  createdAt: string;
  sender?: User;
}

export interface ConversationParticipant {
  id: string;
  conversationId: string;
  userId: string;
  lastReadAt: string;
  unreadCount: number;
  createdAt: string;
  user?: User;
}

export interface Conversation {
  id: string;
  lastMessageAt: string;
  lastMessageText?: string | null;
  createdAt: string;
  updatedAt: string;
  participants?: ConversationParticipant[];
  messages?: DirectMessage[];
}

export interface ConversationSummary {
  id: string;
  lastMessageAt: string;
  lastMessageText: string | null;
  lastMessageSenderId?: string | null;
  unreadCount: number;
  otherParticipant: {
    id: string;
    name: string;
    photo?: string | null;
    role: string;
    city?: string | null;
    position?: string | null;
    jerseyNumber?: number | null;
    teamName?: string | null;
    isVerified?: boolean;
    rating?: number;
  };
}

export interface SendMessageDto {
  content: string;
  type?: MessageType | string;
  metadata?: string;
}

