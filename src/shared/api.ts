export type CountryOption = {
  code: string;
  name: string;
  flag: string;
};

export type PublicRound = {
  usdPrice: number;
  options: CountryOption[];
};

export type Reveal = {
  correct: boolean;
  guessCode: string;
  answer: CountryOption & {
    localPrice: number;
    currency: string;
    usdPrice: number;
  };
};

export type Stats = {
  played: number;
  streak: number;
  bestStreak: number;
  perfectDays: number;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  correct: number;
};

export type Leaderboard = {
  top: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  players: number;
  /** Count of players per score, index = number correct (0..5). */
  distribution: number[];
};

export type InitResponse = {
  type: 'init';
  date: string;
  day: number;
  isToday: boolean;
  dataDate: string;
  username: string | null;
  rounds: PublicRound[];
  reveals: Reveal[];
  stats: Stats | null;
  leaderboard: Leaderboard | null;
};

export type GuessRequest = {
  round: number;
  code: string;
};

export type GuessResponse = {
  type: 'guess';
  reveal: Reveal;
  done: boolean;
  stats: Stats | null;
  leaderboard: Leaderboard | null;
};

export type ShareResponse = {
  type: 'share';
  commentId: string;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
