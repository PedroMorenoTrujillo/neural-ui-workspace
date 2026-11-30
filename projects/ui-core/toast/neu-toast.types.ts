export type NeuToastTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger';

export type NeuToastPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export interface NeuToastAction {
  /** Visible button label, localized by the consumer. */
  readonly label: string;
  /** Runs once after the toast is dismissed. The consumer owns the operation. */
  readonly onAction: () => void | Promise<void>;
}

export interface NeuToastOptions {
  /** Mensaje del toast / Toast message */
  message: string;
  /** Intención semántica — controla color e icono / Semantic intent — controls color and icon */
  tone?: NeuToastTone;
  /** Milliseconds before automatic dismissal. Defaults to 0 with an action, or 4000 without one. */
  duration?: number;
  /** Título opcional / Optional title */
  title?: string;
  action?: NeuToastAction;
}

export interface NeuToastItem extends Required<Omit<NeuToastOptions, 'title' | 'action'>> {
  id: string;
  title: string;
  action?: NeuToastAction;
}
