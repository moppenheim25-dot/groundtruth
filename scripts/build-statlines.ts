/**
 * StatLine dataset builder — NBA + NFL + MLB.
 *
 * Two passes, both writing to data/statlines/index.ts (+ meta.ts):
 *
 *   1. A curated ROSTER of players famous enough to have nicknames, resolved by
 *      name through ESPN's search API so their aliases and hand-set difficulty
 *      survive.
 *   2. Discovery — everyone else is read off ESPN's own season leaderboards, so
 *      who is in the dataset is decided by the source rather than by whoever
 *      edits this file, and a player's rank that season sets their difficulty.
 *
 * Curated entries win any collision. No stat is ever hand-typed; records that
 * can't be fetched are dropped and reported rather than filled in.
 *
 * Usage: npx tsx scripts/build-statlines.ts
 *        npx tsx scripts/build-statlines.ts --smoke   # tiny live run, writes nothing
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Difficulty, Sport } from '../shared/types.js';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'statlines');
const ESPN = 'https://site.web.api.espn.com/apis';
const FETCH_TIMEOUT_MS = 12_000;

/** Which ESPN stats category + labels to surface, per player archetype. */
type Archetype = 'nba' | 'nfl-qb' | 'nfl-rb' | 'nfl-wr' | 'mlb-bat';

const ARCHETYPES: Record<
  Archetype,
  { sport: Sport; espnSport: string; league: string; category: string; cells: Array<[string, string]> }
> = {
  nba: {
    sport: 'nba',
    espnSport: 'basketball',
    league: 'nba',
    category: 'averages',
    cells: [
      ['PPG', 'avgPoints'],
      ['RPG', 'avgRebounds'],
      ['APG', 'avgAssists'],
      ['FG%', 'fieldGoalPct'],
      ['3P%', 'threePointFieldGoalPct'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-qb': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'passing',
    cells: [
      ['PASS YDS', 'passingYards'],
      ['PASS TD', 'passingTouchdowns'],
      ['INT', 'interceptions'],
      ['CMP%', 'completionPct'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-rb': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'rushing',
    cells: [
      ['RUSH YDS', 'rushingYards'],
      ['RUSH TD', 'rushingTouchdowns'],
      ['YPC', 'yardsPerRushAttempt'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-wr': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'receiving',
    cells: [
      ['REC', 'receptions'],
      ['REC YDS', 'receivingYards'],
      ['REC TD', 'receivingTouchdowns'],
      ['YPR', 'yardsPerReception'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'mlb-bat': {
    sport: 'mlb',
    espnSport: 'baseball',
    league: 'mlb',
    category: 'career-batting', // ESPN's name for the per-season batting table
    cells: [
      ['HR', 'homeRuns'],
      ['AVG', 'avg'],
      ['RBI', 'RBIs'],
      ['SB', 'stolenBases'],
      ['OPS', 'OPS'],
      ['GP', 'gamesPlayed'],
    ],
  },
};

interface RosterEntry {
  name: string;
  season: string;
  archetype: Archetype;
  difficulty: Difficulty;
  aliases?: string[];
}

const ROSTER: RosterEntry[] = [
  /* ------------------------------- NBA — easy ------------------------------ */
  { name: 'Michael Jordan', season: '1995-96', archetype: 'nba', difficulty: 'easy', aliases: ['mj', 'jordan'] },
  { name: 'Kobe Bryant', season: '2005-06', archetype: 'nba', difficulty: 'easy', aliases: ['kobe'] },
  { name: "Shaquille O'Neal", season: '1999-00', archetype: 'nba', difficulty: 'easy', aliases: ['shaq', 'shaquille oneal'] },
  { name: 'LeBron James', season: '2012-13', archetype: 'nba', difficulty: 'easy', aliases: ['lebron'] },
  { name: 'Stephen Curry', season: '2015-16', archetype: 'nba', difficulty: 'easy', aliases: ['steph', 'steph curry'] },
  { name: 'Kevin Durant', season: '2013-14', archetype: 'nba', difficulty: 'easy', aliases: ['kd'] },
  { name: 'Giannis Antetokounmpo', season: '2019-20', archetype: 'nba', difficulty: 'easy', aliases: ['giannis'] },
  { name: 'Nikola Jokic', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['jokic', 'joker'] },
  { name: 'Luka Doncic', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['luka'] },
  { name: 'Victor Wembanyama', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['wemby', 'wembanyama'] },
  /* ------------------------------- NBA — hard ------------------------------ */
  { name: 'Tim Duncan', season: '2002-03', archetype: 'nba', difficulty: 'hard' },
  { name: 'Allen Iverson', season: '2000-01', archetype: 'nba', difficulty: 'hard', aliases: ['ai'] },
  { name: 'Steve Nash', season: '2005-06', archetype: 'nba', difficulty: 'hard' },
  { name: 'Kevin Garnett', season: '2003-04', archetype: 'nba', difficulty: 'hard', aliases: ['kg'] },
  { name: 'Dirk Nowitzki', season: '2010-11', archetype: 'nba', difficulty: 'hard', aliases: ['dirk'] },
  { name: 'Dwyane Wade', season: '2008-09', archetype: 'nba', difficulty: 'hard', aliases: ['dwayne wade', 'wade'] },
  { name: 'Russell Westbrook', season: '2016-17', archetype: 'nba', difficulty: 'hard', aliases: ['westbrook', 'russ'] },
  { name: 'James Harden', season: '2017-18', archetype: 'nba', difficulty: 'hard', aliases: ['harden'] },
  { name: 'Kawhi Leonard', season: '2018-19', archetype: 'nba', difficulty: 'hard', aliases: ['kawhi'] },
  { name: 'Tracy McGrady', season: '2002-03', archetype: 'nba', difficulty: 'hard', aliases: ['tmac', 't-mac'] },
  { name: 'Joel Embiid', season: '2022-23', archetype: 'nba', difficulty: 'hard', aliases: ['embiid'] },
  { name: 'Shai Gilgeous-Alexander', season: '2023-24', archetype: 'nba', difficulty: 'hard', aliases: ['sga', 'shai'] },
  /* ------------------------------ NBA — expert ----------------------------- */
  { name: 'Gilbert Arenas', season: '2005-06', archetype: 'nba', difficulty: 'expert', aliases: ['agent zero'] },
  { name: 'Brandon Roy', season: '2008-09', archetype: 'nba', difficulty: 'expert' },
  { name: 'Isaiah Thomas', season: '2016-17', archetype: 'nba', difficulty: 'expert', aliases: ['it'] },
  { name: 'Michael Redd', season: '2006-07', archetype: 'nba', difficulty: 'expert' },
  { name: 'Deron Williams', season: '2007-08', archetype: 'nba', difficulty: 'expert' },
  { name: 'David Lee', season: '2009-10', archetype: 'nba', difficulty: 'expert' },
  { name: 'Goran Dragic', season: '2013-14', archetype: 'nba', difficulty: 'expert', aliases: ['dragic'] },
  { name: 'Zach Randolph', season: '2010-11', archetype: 'nba', difficulty: 'expert', aliases: ['zbo', 'z-bo'] },
  /* ------------------------------- NFL — easy ------------------------------ */
  { name: 'Patrick Mahomes', season: '2018', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['mahomes'] },
  { name: 'Tom Brady', season: '2007', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['brady'] },
  { name: 'Peyton Manning', season: '2013', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['peyton'] },
  { name: 'Lamar Jackson', season: '2019', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['lamar'] },
  { name: 'Saquon Barkley', season: '2024', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['saquon'] },
  { name: 'Derrick Henry', season: '2020', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['king henry'] },
  { name: 'Justin Jefferson', season: '2022', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['jjettas'] },
  { name: 'Tyreek Hill', season: '2023', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['cheetah'] },
  /* ------------------------------- NFL — hard ------------------------------ */
  { name: 'Aaron Rodgers', season: '2011', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['rodgers'] },
  { name: 'Drew Brees', season: '2011', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['brees'] },
  { name: 'Joe Burrow', season: '2021', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['burrow'] },
  { name: 'Adrian Peterson', season: '2012', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['ap', 'all day'] },
  { name: 'Christian McCaffrey', season: '2023', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['cmc'] },
  { name: 'Calvin Johnson', season: '2012', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['megatron'] },
  { name: 'Cooper Kupp', season: '2021', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['kupp'] },
  { name: 'Randy Moss', season: '2007', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['moss'] },
  /* ------------------------------ NFL — expert ----------------------------- */
  { name: 'Chris Johnson', season: '2009', archetype: 'nfl-rb', difficulty: 'expert', aliases: ['cj2k'] },
  { name: 'Ryan Fitzpatrick', season: '2015', archetype: 'nfl-qb', difficulty: 'expert', aliases: ['fitzmagic'] },
  { name: 'Kirk Cousins', season: '2016', archetype: 'nfl-qb', difficulty: 'expert', aliases: ['cousins'] },
  { name: 'Doug Martin', season: '2015', archetype: 'nfl-rb', difficulty: 'expert', aliases: ['muscle hamster'] },
  { name: 'Jordan Howard', season: '2016', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Brandin Cooks', season: '2016', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Robert Woods', season: '2019', archetype: 'nfl-wr', difficulty: 'expert' },
  /* ------------------------------- MLB — easy ------------------------------ */
  { name: 'Aaron Judge', season: '2022', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['judge'] },
  { name: 'Shohei Ohtani', season: '2024', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['ohtani', 'shotime'] },
  { name: 'Mike Trout', season: '2012', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['trout'] },
  { name: 'Mookie Betts', season: '2018', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['mookie'] },
  { name: 'Bryce Harper', season: '2015', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['harper'] },
  { name: 'Ichiro Suzuki', season: '2004', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['ichiro'] },
  /* ------------------------------- MLB — hard ------------------------------ */
  { name: 'Miguel Cabrera', season: '2012', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['miggy'] },
  { name: 'Giancarlo Stanton', season: '2017', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['stanton'] },
  { name: 'Jose Altuve', season: '2017', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['altuve'] },
  { name: 'Freddie Freeman', season: '2020', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['freeman'] },
  { name: 'Jose Bautista', season: '2010', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['joey bats'] },
  { name: 'Josh Hamilton', season: '2010', archetype: 'mlb-bat', difficulty: 'hard' },
  /* ------------------------------ MLB — expert ----------------------------- */
  { name: 'Chris Davis', season: '2013', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['crush davis'] },
  { name: 'Michael Brantley', season: '2014', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Ben Zobrist', season: '2009', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['zobrist'] },
  { name: 'Matt Carpenter', season: '2018', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Jacoby Ellsbury', season: '2011', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Joey Votto', season: '2010', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['votto'] },

  /* ==========================================================================
     Expansion pass 2 — same rules: curated name+season only, every stat still
     fetched from ESPN. Anything ESPN can't resolve is dropped by the builder.
     ========================================================================== */

  /* ----------------------------- NBA — easy (2) ---------------------------- */
  { name: 'Larry Bird', season: '1985-86', archetype: 'nba', difficulty: 'easy', aliases: ['bird'] },
  { name: 'Hakeem Olajuwon', season: '1993-94', archetype: 'nba', difficulty: 'easy', aliases: ['hakeem', 'the dream'] },
  { name: 'Charles Barkley', season: '1992-93', archetype: 'nba', difficulty: 'easy', aliases: ['barkley', 'chuck'] },
  { name: 'Scottie Pippen', season: '1993-94', archetype: 'nba', difficulty: 'easy', aliases: ['pippen'] },
  { name: 'Karl Malone', season: '1996-97', archetype: 'nba', difficulty: 'easy', aliases: ['mailman'] },
  { name: 'David Robinson', season: '1993-94', archetype: 'nba', difficulty: 'easy', aliases: ['the admiral'] },
  { name: 'Vince Carter', season: '2000-01', archetype: 'nba', difficulty: 'easy', aliases: ['vinsanity'] },
  { name: 'Chris Paul', season: '2007-08', archetype: 'nba', difficulty: 'easy', aliases: ['cp3'] },
  { name: 'Carmelo Anthony', season: '2012-13', archetype: 'nba', difficulty: 'easy', aliases: ['melo'] },
  { name: 'Damian Lillard', season: '2019-20', archetype: 'nba', difficulty: 'easy', aliases: ['dame', 'dame dolla'] },
  { name: 'Anthony Davis', season: '2017-18', archetype: 'nba', difficulty: 'easy', aliases: ['ad', 'the brow'] },
  { name: 'Jayson Tatum', season: '2022-23', archetype: 'nba', difficulty: 'easy', aliases: ['tatum'] },
  { name: 'Anthony Edwards', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['ant', 'ant man'] },

  /* ----------------------------- NBA — hard (2) ---------------------------- */
  { name: 'Patrick Ewing', season: '1989-90', archetype: 'nba', difficulty: 'hard', aliases: ['ewing'] },
  { name: 'Reggie Miller', season: '1993-94', archetype: 'nba', difficulty: 'hard', aliases: ['reggie'] },
  { name: 'Jason Kidd', season: '2000-01', archetype: 'nba', difficulty: 'hard', aliases: ['kidd'] },
  { name: 'Paul Pierce', season: '2005-06', archetype: 'nba', difficulty: 'hard', aliases: ['the truth'] },
  { name: 'Ray Allen', season: '2005-06', archetype: 'nba', difficulty: 'hard', aliases: ['jesus shuttlesworth'] },
  { name: 'Dwight Howard', season: '2010-11', archetype: 'nba', difficulty: 'hard', aliases: ['dwight', 'superman'] },
  { name: 'Jimmy Butler', season: '2019-20', archetype: 'nba', difficulty: 'hard', aliases: ['jimmy buckets'] },
  { name: 'Devin Booker', season: '2021-22', archetype: 'nba', difficulty: 'hard', aliases: ['book', 'booker'] },
  { name: 'Trae Young', season: '2021-22', archetype: 'nba', difficulty: 'hard', aliases: ['ice trae'] },
  { name: 'Ja Morant', season: '2021-22', archetype: 'nba', difficulty: 'hard', aliases: ['morant'] },
  { name: 'Donovan Mitchell', season: '2022-23', archetype: 'nba', difficulty: 'hard', aliases: ['spida'] },
  { name: 'Tyrese Haliburton', season: '2023-24', archetype: 'nba', difficulty: 'hard', aliases: ['haliburton'] },
  { name: 'Jalen Brunson', season: '2023-24', archetype: 'nba', difficulty: 'hard', aliases: ['brunson'] },
  { name: 'Zion Williamson', season: '2022-23', archetype: 'nba', difficulty: 'hard', aliases: ['zion'] },

  /* ---------------------------- NBA — expert (2) --------------------------- */
  { name: 'Nate Robinson', season: '2008-09', archetype: 'nba', difficulty: 'expert' },
  { name: 'Monta Ellis', season: '2010-11', archetype: 'nba', difficulty: 'expert', aliases: ['monta'] },
  { name: 'Danny Granger', season: '2008-09', archetype: 'nba', difficulty: 'expert' },
  { name: 'Rudy Gay', season: '2010-11', archetype: 'nba', difficulty: 'expert' },
  { name: 'Josh Smith', season: '2011-12', archetype: 'nba', difficulty: 'expert', aliases: ['j smoove'] },
  { name: 'Al Jefferson', season: '2013-14', archetype: 'nba', difficulty: 'expert', aliases: ['big al'] },
  { name: 'Jamal Crawford', season: '2007-08', archetype: 'nba', difficulty: 'expert' },
  { name: 'Mo Williams', season: '2008-09', archetype: 'nba', difficulty: 'expert' },
  { name: 'Kyle Lowry', season: '2015-16', archetype: 'nba', difficulty: 'expert', aliases: ['lowry'] },
  { name: 'Luol Deng', season: '2012-13', archetype: 'nba', difficulty: 'expert' },
  { name: 'Nikola Vucevic', season: '2018-19', archetype: 'nba', difficulty: 'expert', aliases: ['vooch'] },
  { name: 'Brook Lopez', season: '2012-13', archetype: 'nba', difficulty: 'expert' },
  { name: 'Lou Williams', season: '2017-18', archetype: 'nba', difficulty: 'expert', aliases: ['sweet lou'] },
  { name: 'Eric Gordon', season: '2016-17', archetype: 'nba', difficulty: 'expert' },

  /* ----------------------------- NFL — easy (2) ---------------------------- */
  { name: 'Josh Allen', season: '2020', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['allen'] },
  { name: 'Russell Wilson', season: '2018', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['russ'] },
  { name: 'Cam Newton', season: '2015', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['cam', 'superman'] },
  { name: 'Jalen Hurts', season: '2022', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['hurts'] },
  { name: 'Marshawn Lynch', season: '2012', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['beast mode'] },
  { name: 'Ezekiel Elliott', season: '2016', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['zeke'] },
  { name: "Ja'Marr Chase", season: '2021', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['chase'] },
  { name: 'Davante Adams', season: '2020', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['tae'] },
  { name: 'CeeDee Lamb', season: '2023', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['ceedee'] },

  /* ----------------------------- NFL — hard (2) ---------------------------- */
  { name: 'Matt Ryan', season: '2016', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['matty ice'] },
  { name: 'Dak Prescott', season: '2019', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['dak'] },
  { name: 'Kyler Murray', season: '2020', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['kyler'] },
  { name: 'C.J. Stroud', season: '2023', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['stroud'] },
  { name: 'Matthew Stafford', season: '2011', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['stafford'] },
  { name: "Le'Veon Bell", season: '2014', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['leveon bell'] },
  { name: 'Todd Gurley', season: '2017', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['gurley'] },
  { name: 'Jonathan Taylor', season: '2021', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['jt'] },
  { name: 'Alvin Kamara', season: '2020', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['kamara'] },
  { name: 'Nick Chubb', season: '2019', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['chubb'] },
  { name: 'Stefon Diggs', season: '2020', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['diggs'] },
  { name: 'DeAndre Hopkins', season: '2018', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['nuk', 'dhop'] },
  { name: 'Julio Jones', season: '2015', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['julio'] },
  { name: 'Antonio Brown', season: '2015', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['ab'] },
  { name: 'Amon-Ra St. Brown', season: '2023', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['sun god'] },

  /* ---------------------------- NFL — expert (2) --------------------------- */
  { name: 'Blake Bortles', season: '2015', archetype: 'nfl-qb', difficulty: 'expert' },
  { name: 'Case Keenum', season: '2017', archetype: 'nfl-qb', difficulty: 'expert' },
  { name: 'Jameis Winston', season: '2019', archetype: 'nfl-qb', difficulty: 'expert', aliases: ['winston'] },
  { name: 'Nick Foles', season: '2013', archetype: 'nfl-qb', difficulty: 'expert' },
  { name: 'Derek Carr', season: '2016', archetype: 'nfl-qb', difficulty: 'expert' },
  { name: 'Arian Foster', season: '2010', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Jamaal Charles', season: '2013', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'DeMarco Murray', season: '2014', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Aaron Jones', season: '2019', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Austin Ekeler', season: '2021', archetype: 'nfl-rb', difficulty: 'expert', aliases: ['ekeler'] },
  { name: 'Raheem Mostert', season: '2023', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Tyler Lockett', season: '2020', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Allen Robinson', season: '2015', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Golden Tate', season: '2014', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Marvin Jones', season: '2017', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Keenan Allen', season: '2017', archetype: 'nfl-wr', difficulty: 'expert' },

  /* ----------------------------- MLB — easy (2) ---------------------------- */
  { name: 'Barry Bonds', season: '2001', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['bonds'] },
  { name: 'Ken Griffey Jr.', season: '1997', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['griffey', 'the kid'] },
  { name: 'Albert Pujols', season: '2003', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['pujols'] },
  { name: 'Derek Jeter', season: '1999', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['jeter'] },
  { name: 'David Ortiz', season: '2006', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['big papi'] },
  { name: 'Alex Rodriguez', season: '2007', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['a-rod', 'arod'] },
  { name: 'Ronald Acuna Jr.', season: '2023', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['acuna'] },
  { name: 'Juan Soto', season: '2023', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['soto'] },

  /* ----------------------------- MLB — hard (2) ---------------------------- */
  { name: 'Manny Ramirez', season: '2000', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['manny'] },
  { name: 'Vladimir Guerrero', season: '2000', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['vlad'] },
  { name: 'Chipper Jones', season: '1999', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['chipper'] },
  { name: 'Todd Helton', season: '2000', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['helton'] },
  { name: 'Christian Yelich', season: '2018', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['yelich'] },
  { name: 'Cody Bellinger', season: '2019', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['belli'] },
  { name: 'Pete Alonso', season: '2019', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['polar bear'] },
  { name: 'Nolan Arenado', season: '2016', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['arenado'] },
  { name: 'Fernando Tatis Jr.', season: '2021', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['tatis'] },
  { name: 'Vladimir Guerrero Jr.', season: '2021', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['vlad jr'] },
  { name: 'Paul Goldschmidt', season: '2022', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['goldy'] },
  { name: 'Yordan Alvarez', season: '2022', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['yordan'] },
  { name: 'Bobby Witt Jr.', season: '2024', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['witt'] },

  /* ---------------------------- MLB — expert (2) --------------------------- */
  { name: 'Jayson Werth', season: '2010', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Nelson Cruz', season: '2014', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Charlie Blackmon', season: '2017', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['chuck nazty'] },
  { name: 'Marcell Ozuna', season: '2017', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Justin Turner', season: '2016', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Ketel Marte', season: '2019', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Eugenio Suarez', season: '2019', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Jeff McNeil', season: '2022', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Luis Arraez', season: '2022', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Brandon Nimmo', season: '2022', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Steven Kwan', season: '2023', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Adam Duvall', season: '2021', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Hunter Renfroe', season: '2021', archetype: 'mlb-bat', difficulty: 'expert' },
];

/* -------------------------------- discovery -------------------------------- */

/**
 * Where the bulk of the dataset comes from. Rather than naming players, we read
 * ESPN's own season leaderboards and take the top N — so who is in the dataset
 * is decided by the source, not by whoever wrote this file.
 *
 * `perSeason` is weighted toward NBA and MLB on purpose: their entries carry six
 * usable stats, while NFL archetypes only expose four or five, which caps how
 * many claims a Redline report can draw from.
 */
interface DiscoveryConfig {
  archetype: Archetype;
  /** Category name in the leaders payload that identifies this archetype. */
  leaderCategory: string;
  seasons: number[];
  perSeason: number;
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/**
 * `perSeason` must reach past rank 35 or a sport can never produce an expert
 * entry — the leaderboard only goes as deep as we ask it to.
 */
const DISCOVERY: DiscoveryConfig[] = [
  { archetype: 'nba', leaderCategory: 'pointsPerGame', seasons: range(2010, 2025), perSeason: 60 },
  { archetype: 'mlb-bat', leaderCategory: 'homeRuns', seasons: range(2010, 2024), perSeason: 45 },
  { archetype: 'mlb-bat', leaderCategory: 'avg', seasons: range(2010, 2024), perSeason: 45 },
  { archetype: 'nfl-qb', leaderCategory: 'passingYards', seasons: range(2012, 2024), perSeason: 45 },
  { archetype: 'nfl-rb', leaderCategory: 'rushingYards', seasons: range(2012, 2024), perSeason: 45 },
  { archetype: 'nfl-wr', leaderCategory: 'receivingYards', seasons: range(2012, 2024), perSeason: 45 },
];

/** Keeps the generated dataset from dwarfing the curated core. */
const TARGET_PER_SPORT = 260;

/**
 * Shape of each sport's slice. Taking the top-ranked N instead would flood the
 * set with household names and starve the expert pool that feeds the daily —
 * the first run came out 74% easy with only 60 experts across all three sports.
 */
const DIFFICULTY_MIX: Array<{ difficulty: Difficulty; share: number }> = [
  { difficulty: 'easy', share: 0.25 },
  { difficulty: 'hard', share: 0.4 },
  { difficulty: 'expert', share: 0.35 },
];

/**
 * `--smoke` exercises the whole discovery path against the live API in a few
 * seconds and writes nothing, so the pipeline can be validated without firing a
 * thousand requests at ESPN.
 */
const SMOKE = process.argv.includes('--smoke');
const SMOKE_DISCOVERY: DiscoveryConfig[] = [
  { archetype: 'nba', leaderCategory: 'pointsPerGame', seasons: [2016, 2024], perSeason: 3 },
  { archetype: 'mlb-bat', leaderCategory: 'homeRuns', seasons: [2022], perSeason: 3 },
  { archetype: 'nfl-qb', leaderCategory: 'passingYards', seasons: [2022], perSeason: 3 },
];

/** Rank on the season's leaderboard is the difficulty signal — data, not opinion. */
function difficultyForRank(rank: number): Difficulty {
  if (rank <= 10) return 'easy';
  if (rank <= 35) return 'hard';
  return 'expert';
}

/**
 * ESPN's season *parameter* is a single year, but the stat rows are labelled with
 * the display season. Basketball spans two calendar years; the others don't.
 */
function seasonDisplay(sport: Sport, year: number): string {
  return sport === 'nba' ? `${year - 1}-${String(year).slice(2)}` : String(year);
}

interface Discovered {
  athleteId: string;
  archetype: Archetype;
  season: string;
  rank: number;
}

interface LeadersResponse {
  categories?: Array<{
    name?: string;
    leaders?: Array<{ athlete?: { $ref?: string } }>;
  }>;
}

async function discoverSeason(cfg: DiscoveryConfig, year: number): Promise<Discovered[]> {
  const arch = ARCHETYPES[cfg.archetype];
  const data = (await coreJson(
    `/v2/sports/${arch.espnSport}/leagues/${arch.league}/seasons/${year}/types/2/leaders?limit=${cfg.perSeason}`,
  )) as LeadersResponse;

  const category = (data.categories ?? []).find((c) => c.name === cfg.leaderCategory);
  const out: Discovered[] = [];
  (category?.leaders ?? []).forEach((leader, i) => {
    const id = /athletes\/(\d+)/.exec(leader.athlete?.$ref ?? '')?.[1];
    if (!id) return;
    out.push({
      athleteId: id,
      archetype: cfg.archetype,
      season: seasonDisplay(arch.sport, year),
      rank: i + 1,
    });
  });
  return out;
}

/* --------------------------------- fetchers -------------------------------- */

/** Runs `worker` over `items` with a bounded number in flight, preserving order. */
async function pooled<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const i = cursor++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

/** The ranked-leaders data lives on a different host than the per-player stats. */
async function coreJson(path: string): Promise<unknown> {
  const res = await fetch(`https://sports.core.api.espn.com${path}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ESPN core ${res.status} for ${path}`);
  return res.json();
}

async function espnJson(path: string): Promise<unknown> {
  const res = await fetch(`${ESPN}${path}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${path}`);
  return res.json();
}

interface SearchResponse {
  results?: Array<{ contents?: Array<{ displayName?: string; sport?: string; uid?: string }> }>;
}

async function resolvePlayerId(
  name: string,
  espnSport: string,
): Promise<{ id: string; displayName: string }> {
  const data = (await espnJson(
    `/search/v2?query=${encodeURIComponent(name)}&limit=5&type=player`,
  )) as SearchResponse;
  for (const result of data.results ?? []) {
    for (const c of result.contents ?? []) {
      if (c.sport !== espnSport || !c.uid) continue;
      const idMatch = /a:(\d+)/.exec(c.uid);
      if (idMatch) return { id: idMatch[1], displayName: c.displayName ?? name };
    }
  }
  throw new Error(`no ${espnSport} player found for "${name}"`);
}

interface StatsResponse {
  categories?: Array<{
    name?: string;
    names?: string[];
    statistics?: Array<{ season?: { displayName?: string }; teamSlug?: string; stats?: string[] }>;
  }>;
}

interface ProfileAthlete {
  displayName?: string;
  jersey?: string;
  position?: { displayName?: string };
}

interface ProfileResponse extends ProfileAthlete {
  athlete?: ProfileAthlete;
}

async function fetchProfile(espnSport: string, league: string, id: string) {
  try {
    const data = (await espnJson(
      `/common/v3/sports/${espnSport}/${league}/athletes/${id}?region=us&lang=en`,
    )) as ProfileResponse;
    const a = data.athlete ?? data;
    return {
      // Discovery finds players by id, so this is the only place a generated
      // entry can learn its own name — the stats payload doesn't carry one.
      displayName: a.displayName ?? null,
      jersey: a.jersey ?? null,
      position: a.position?.displayName ?? null,
    };
  } catch {
    return { displayName: null, jersey: null, position: null };
  }
}

/**
 * Builds every requested season for one discovered athlete. The stats endpoint
 * returns a player's whole career in a single response, so N seasons cost the
 * same two fetches as one — which is what makes enumerating the leaderboards
 * affordable at all.
 */
async function buildDiscoveredEntries(
  athleteId: string,
  archetype: Archetype,
  seasons: Array<{ season: string; rank: number }>,
): Promise<{ entries: unknown[]; failures: string[] }> {
  const arch = ARCHETYPES[archetype];
  const entries: unknown[] = [];
  const failures: string[] = [];

  const profile = await fetchProfile(arch.espnSport, arch.league, athleteId);
  if (!profile.displayName) {
    return { entries, failures: [`athlete ${athleteId} — no display name`] };
  }

  const data = (await espnJson(
    `/common/v3/sports/${arch.espnSport}/${arch.league}/athletes/${athleteId}/stats?region=us&lang=en`,
  )) as StatsResponse;
  const category = (data.categories ?? []).find((c) => c.name === arch.category);
  if (!category?.names) {
    return { entries, failures: [`${profile.displayName} — no "${arch.category}" category`] };
  }
  const names = category.names;

  for (const { season, rank } of seasons) {
    const row = (category.statistics ?? []).find(
      (r) => (r.season?.displayName ?? '') === season,
    );
    if (!row?.stats) {
      failures.push(`${profile.displayName} ${season} — no row`);
      continue;
    }
    const line = arch.cells
      .map(([label, key]) => {
        const idx = names.indexOf(key);
        return { label, value: idx >= 0 ? (row.stats?.[idx] ?? '') : '' };
      })
      .filter((c) => c.value !== '' && c.value !== '-');
    if (line.length < 3) {
      failures.push(`${profile.displayName} ${season} — incomplete stat line`);
      continue;
    }

    const slug = profile.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    entries.push({
      id: `${arch.sport}-${slug}-${season}`,
      sport: arch.sport,
      player: profile.displayName,
      // No hand-written nicknames here by design: the curated roster owns those,
      // and it already covers the players famous enough to have one. Guessing a
      // last name still works via isCorrect().
      aliases: [profile.displayName.toLowerCase()],
      season,
      team: teamNameFromSlug(row.teamSlug ?? null),
      position: profile.position,
      jersey: profile.jersey,
      difficulty: difficultyForRank(rank),
      line,
      source: `https://www.espn.com/${arch.espnSport === 'basketball' ? 'nba' : arch.league}/player/stats/_/id/${athleteId}`,
      fetchedAt: new Date().toISOString(),
    });
  }

  return { entries, failures };
}

function teamNameFromSlug(slug: string | null): string | null {
  if (!slug) return null;
  return slug
    .split('-')
    .map((w) => w[0]?.toUpperCase() + w.slice(1))
    .join(' ');
}

async function buildEntry(player: RosterEntry) {
  const arch = ARCHETYPES[player.archetype];
  const { id, displayName } = await resolvePlayerId(player.name, arch.espnSport);
  const data = (await espnJson(
    `/common/v3/sports/${arch.espnSport}/${arch.league}/athletes/${id}/stats?region=us&lang=en`,
  )) as StatsResponse;

  const category = (data.categories ?? []).find((c) => c.name === arch.category);
  if (!category?.names) throw new Error(`no "${arch.category}" category`);
  const row = (category.statistics ?? []).find(
    (r) => (r.season?.displayName ?? '') === player.season || (r.season?.displayName ?? '').includes(player.season),
  );
  if (!row?.stats) throw new Error(`no ${player.season} row`);

  const names = category.names;
  const line = arch.cells
    .map(([label, key]) => {
      const idx = names.indexOf(key);
      return { label, value: idx >= 0 ? (row.stats?.[idx] ?? '') : '' };
    })
    .filter((c) => c.value !== '' && c.value !== '-');
  if (line.length < 3) throw new Error('incomplete stat line');

  const { jersey, position } = await fetchProfile(arch.espnSport, arch.league, id);

  return {
    id: `${arch.sport}-${player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${player.season}`,
    sport: arch.sport,
    player: displayName,
    aliases: [player.name.toLowerCase(), ...(player.aliases ?? [])],
    season: player.season,
    team: teamNameFromSlug(row.teamSlug ?? null),
    position,
    jersey,
    difficulty: player.difficulty,
    line,
    source: `https://www.espn.com/${arch.espnSport === 'basketball' ? 'nba' : arch.league}/player/stats/_/id/${id}`,
    fetchedAt: new Date().toISOString(),
  };
}

/** The fields main() needs to reason about after an entry is built. */
type BuiltEntry = { id: string; sport: Sport };

/** Curated entries win every collision, so their nicknames and hand-set difficulty survive. */
function mergeById(curated: unknown[], generated: unknown[]): BuiltEntry[] {
  const byId = new Map<string, BuiltEntry>();
  for (const e of generated) byId.set((e as BuiltEntry).id, e as BuiltEntry);
  for (const e of curated) byId.set((e as BuiltEntry).id, e as BuiltEntry);
  return [...byId.values()];
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  const curated: unknown[] = [];
  const failures: string[] = [];

  console.error(`— curated roster (${SMOKE ? 0 : ROSTER.length}) —`);
  for (const player of SMOKE ? [] : ROSTER) {
    try {
      const entry = await buildEntry(player);
      curated.push(entry);
      console.error(
        `✓ [${entry.sport}/${player.difficulty}] ${entry.player} ${player.season}  #${entry.jersey ?? '?'} ${entry.position ?? '?'}  ${entry.line.map((c) => `${c.value}${c.label.toLowerCase().slice(0, 1)}`).slice(0, 3).join('/')}`,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      failures.push(`${player.name} ${player.season} — ${message}`);
      console.error(`✗ ${player.name} ${player.season} — ${message}`);
    }
  }

  /* ------------------------------- discovery ------------------------------- */

  console.error(`\n— reading ESPN season leaderboards —`);
  const activeDiscovery = SMOKE ? SMOKE_DISCOVERY : DISCOVERY;
  const discoveredLists = await pooled(
    activeDiscovery.flatMap((cfg) => cfg.seasons.map((year) => ({ cfg, year }))),
    5,
    async ({ cfg, year }) => {
      try {
        return await discoverSeason(cfg, year);
      } catch (err: unknown) {
        failures.push(`leaders ${cfg.archetype} ${year} — ${err instanceof Error ? err.message : String(err)}`);
        return [] as Discovered[];
      }
    },
  );

  // Keep the leaderboards balanced across sports rather than letting whichever
  // one has the most seasons dominate the dataset.
  const bySport = new Map<Sport, Discovered[]>();
  for (const d of discoveredLists.flat()) {
    const sport = ARCHETYPES[d.archetype].sport;
    const list = bySport.get(sport) ?? [];
    list.push(d);
    bySport.set(sport, list);
  }
  const selected: Discovered[] = [];
  for (const [sport, list] of bySport) {
    // A player can lead more than one category in a season (MLB homers and
    // average, say). Keep their best rank and count the pair once.
    const unique = new Map<string, Discovered>();
    for (const d of list.sort((a, b) => a.rank - b.rank)) {
      const key = `${d.athleteId}:${d.season}`;
      if (!unique.has(key)) unique.set(key, d);
    }

    const buckets = new Map<Difficulty, Discovered[]>();
    for (const d of unique.values()) {
      const k = difficultyForRank(d.rank);
      buckets.set(k, [...(buckets.get(k) ?? []), d]);
    }

    const cap = SMOKE ? 99 : TARGET_PER_SPORT;
    const taken: Discovered[] = [];
    for (const { difficulty, share } of DIFFICULTY_MIX) {
      const pool = buckets.get(difficulty) ?? [];
      taken.push(...pool.slice(0, Math.round(cap * share)));
    }
    selected.push(...taken);

    const shape = DIFFICULTY_MIX.map(
      ({ difficulty }) => `${difficulty} ${taken.filter((d) => difficultyForRank(d.rank) === difficulty).length}`,
    ).join(' · ');
    console.error(`  ${sport}: ${unique.size} found → taking ${taken.length} (${shape})`);
  }

  // One athlete may appear across many seasons; batching by athlete means those
  // seasons all come out of a single pair of fetches.
  const byAthlete = new Map<string, { archetype: Archetype; seasons: Array<{ season: string; rank: number }> }>();
  for (const d of selected) {
    const key = `${d.archetype}:${d.athleteId}`;
    const bucket = byAthlete.get(key) ?? { archetype: d.archetype, seasons: [] };
    if (!bucket.seasons.some((s) => s.season === d.season)) {
      bucket.seasons.push({ season: d.season, rank: d.rank });
    }
    byAthlete.set(key, bucket);
  }

  console.error(`\n— fetching ${byAthlete.size} athletes (${selected.length} player-seasons) —`);
  const generated: unknown[] = [];
  let done = 0;
  await pooled([...byAthlete.entries()], 5, async ([key, bucket]) => {
    const athleteId = key.split(':')[1];
    try {
      const res = await buildDiscoveredEntries(athleteId, bucket.archetype, bucket.seasons);
      generated.push(...res.entries);
      failures.push(...res.failures);
    } catch (err: unknown) {
      failures.push(`athlete ${athleteId} — ${err instanceof Error ? err.message : String(err)}`);
    }
    done += 1;
    if (done % 25 === 0) console.error(`  ${done}/${byAthlete.size} athletes · ${generated.length} entries`);
  });

  const entries = mergeById(curated, generated);
  console.error(
    `\ncurated ${curated.length} + generated ${generated.length} → ${entries.length} after merge`,
  );

  if (SMOKE) {
    console.error('\n— smoke run: nothing written —');
    for (const e of generated) {
      const x = e as { player: string; season: string; sport: string; difficulty: string; jersey: string | null; line: Array<{ label: string; value: string }> };
      console.error(`  [${x.sport}/${x.difficulty}] ${x.player} ${x.season} #${x.jersey ?? '?'} — ${x.line.map((c) => `${c.label} ${c.value}`).join(', ')}`);
    }
    if (failures.length > 0) console.error(`\n  failures (${failures.length}):\n${failures.slice(0, 8).map((f) => `    - ${f}`).join('\n')}`);
    return;
  }

  const body = [
    '// AUTO-GENERATED by scripts/build-statlines.ts — every number fetched from ESPN, never hand-typed.',
    `// Built ${new Date().toISOString()} · ${entries.length} entries · ${failures.length} fetch failures (dropped)`,
    "import type { StatLineEntry } from '../../shared/types';",
    '',
    `export const statlines: StatLineEntry[] = ${JSON.stringify(entries, null, 2)};`,
    '',
  ].join('\n');
  writeFileSync(join(OUT_DIR, 'index.ts'), body);

  // Headline figures live in their own module so the landing page can quote them
  // without pulling the whole dataset into the main bundle. Emitted here rather
  // than derived at import time precisely so that import never has to happen.
  const sports = [...new Set(entries.map((e) => e.sport))].sort();
  const meta = [
    '/**',
    ' * AUTO-GENERATED by scripts/build-statlines.ts — do not edit by hand.',
    ' *',
    ' * Dataset headline figures, split out from the dataset itself so the landing',
    ' * page can quote them without importing every player. The full statlines array',
    ' * is hundreds of kB and belongs only in the lazily-loaded game chunks.',
    ' */',
    '',
    `export const STATLINE_COUNT = ${entries.length};`,
    `export const STATLINE_SPORTS = ${JSON.stringify(sports)} as const;`,
    `export const SPORT_COUNT = ${sports.length};`,
    '',
  ].join('\n');
  writeFileSync(join(OUT_DIR, 'meta.ts'), meta);

  console.error(`\nWrote ${entries.length} entries to data/statlines/index.ts (+ meta.ts)`);
  if (failures.length > 0) console.error(`Dropped ${failures.length}:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
