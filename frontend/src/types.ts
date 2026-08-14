export interface RunSummary {
  run_id: string;
  model_name: string;
  paper: string;
  num_exemplars: number;
  num_test_questions: number;
  dry_run: boolean;
  summary: {
    standard?: {
      correct: number;
      total: number;
      accuracy_pct: number;
    };
    cot?: {
      correct: number;
      total: number;
      accuracy_pct: number;
    };
  };
  created_at: string;
  filename: string;
}

export interface QuestionResult {
  run_id: string;
  model_name: string;
  id: string;
  type: string;
  question: string;
  gold_answer: string;
  mode: 'standard' | 'cot' | string;
  predicted_answer: string;
  correct: boolean;
  raw_output: string;
  prompt: string;
  latency_ms: number;
  token_count: number;
  timestamp: string;
}

export interface ModelsResponse {
  evaluated: string[];
  runnable: string[];
}

export interface EvaluateResponse {
  mode: 'standard' | 'cot';
  model: string;
  question: string;
  prompt: string;
  raw_output: string;
  parsed_answer: string;
  latency_ms: number;
  token_count: number;
}
