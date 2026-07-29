/**
 * Grounded eval set. Every expected value below was verified against the live
 * MLB Stats API (curl, 2026-07-29) before being written down. Completed
 * seasons only, so the answers are stable.
 */

import type { EvalQuestion } from '../shared/types.js';

const AVG_TOLERANCE = 0.0005;

export const questions: EvalQuestion[] = [
  {
    id: 'judge-2024-hr',
    question: 'How many home runs did Aaron Judge hit in the 2024 season?',
    expectedNumbers: [{ label: 'home runs', value: 58 }],
  },
  {
    id: 'judge-2024-avg-rbi',
    question: 'What was Aaron Judge’s batting average and RBI total in 2024?',
    expectedNumbers: [
      { label: 'batting average', value: 0.322, tolerance: AVG_TOLERANCE },
      { label: 'RBI', value: 144 },
    ],
  },
  {
    id: 'ohtani-2024-5050',
    question: 'How many home runs and stolen bases did Shohei Ohtani record in 2024?',
    expectedNumbers: [
      { label: 'home runs', value: 54 },
      { label: 'stolen bases', value: 59 },
    ],
  },
  {
    id: 'ohtani-2024-avg',
    question: 'What was Shohei Ohtani’s batting average in the 2024 season?',
    expectedNumbers: [{ label: 'batting average', value: 0.31, tolerance: AVG_TOLERANCE }],
  },
  {
    id: 'trout-career-hr',
    question: 'How many career home runs does Mike Trout have?',
    expectedNumbers: [{ label: 'career home runs', value: 422 }],
  },
  {
    id: 'trout-career-hits-rbi',
    question: 'What are Mike Trout’s career hit and RBI totals?',
    expectedNumbers: [
      { label: 'career hits', value: 1832 },
      { label: 'career RBI', value: 1058 },
    ],
  },
  {
    id: 'witt-2024-hits-avg',
    question: 'How many hits did Bobby Witt Jr. collect in 2024, and what did he bat?',
    expectedNumbers: [
      { label: 'hits', value: 211 },
      { label: 'batting average', value: 0.332, tolerance: AVG_TOLERANCE },
    ],
  },
  {
    id: 'skubal-2024-line',
    question: 'What were Tarik Skubal’s wins, ERA, and strikeout totals in 2024?',
    expectedNumbers: [
      { label: 'wins', value: 18 },
      { label: 'ERA', value: 2.39, tolerance: 0.005 },
      { label: 'strikeouts', value: 228 },
    ],
  },
  {
    id: 'cole-2023-era',
    question: 'What ERA did Gerrit Cole post in the 2023 season?',
    expectedNumbers: [{ label: 'ERA', value: 2.63, tolerance: 0.005 }],
  },
  {
    id: 'acuna-2023-4070',
    question: 'How many home runs and stolen bases did Ronald Acuña Jr. have in 2023?',
    expectedNumbers: [
      { label: 'home runs', value: 41 },
      { label: 'stolen bases', value: 73 },
    ],
  },
  {
    id: 'alonso-2019-hr',
    question: 'How many home runs did Pete Alonso hit in his 2019 rookie season?',
    expectedNumbers: [{ label: 'home runs', value: 53 }],
  },
  {
    id: 'dodgers-2024-wins',
    question: 'How many games did the Los Angeles Dodgers win in the 2024 regular season?',
    expectedNumbers: [{ label: 'wins', value: 98 }],
  },
  {
    id: 'yankees-2024-record',
    question: 'What was the New York Yankees’ win-loss record in 2024?',
    expectedNumbers: [
      { label: 'wins', value: 94 },
      { label: 'losses', value: 68 },
    ],
  },
  {
    id: 'phillies-2024-wins',
    question: 'How many wins did the Philadelphia Phillies finish with in 2024?',
    expectedNumbers: [{ label: 'wins', value: 95 }],
  },
  {
    id: 'gausman-2023-k-leader',
    question: 'How many strikeouts did the 2023 American League strikeout leader record?',
    expectedNumbers: [{ label: 'strikeouts', value: 237 }],
  },
  {
    id: 'judge-ohtani-2024-hr-gap',
    question: 'Who hit more home runs in 2024, Aaron Judge or Shohei Ohtani, and how many did each hit?',
    expectedNumbers: [
      { label: 'Judge home runs', value: 58 },
      { label: 'Ohtani home runs', value: 54 },
    ],
  },
];
