export const TEMPLATE_DND_TYPE = 'application/x-breakout-template';

export interface TemplateDragPayload {
  id: string;
  kind: 'builtin' | 'custom';
}
