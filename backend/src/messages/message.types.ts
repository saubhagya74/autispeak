export type Style = 'short' | 'simple' | 'detailed';
export type Language = 'en' | 'ne';

export interface MessageResult {
  suggested_message: string;
  alternative_message: string;
  source_selections: string[];
  clarification_required: boolean;
  clarification_question: string;
}
