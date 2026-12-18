import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogButton } from './DialogButton';
import { isChunkLoadError } from './lazyNamed';

/** Reload only, no retry: React's `lazy` caches a rejected import forever. */
function ErrorFallback({ error, wayOut }: { error: Error; wayOut: ReactNode }) {
  const { t } = useTranslation();
  const stale = isChunkLoadError(error);
  return (
    <div role="alert" className="flex h-full min-h-32 flex-col items-center justify-center gap-3 p-4 text-center">
      <p className="text-sm text-ink-soft">{t(stale ? 'errors.staleBuild' : 'errors.viewFailed')}</p>
      <p className="max-w-md break-words text-[11px] leading-snug text-ink-faint">{error.message}</p>
      <DialogButton variant="primary" size="sm" onClick={() => window.location.reload()}>
        {t('update.reload')}
      </DialogButton>
      {wayOut}
    </div>
  );
}

type Props = {
  children: ReactNode;
  /** Shown with a failure, for a view that is remembered: a reload alone would open it again. */
  wayOut?: ReactNode;
};
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Not the store's error banner: writing a store here re-renders the tree that just threw.
    console.error('view failed to render', error, info.componentStack);
  }

  render() {
    return this.state.error ? (
      <ErrorFallback error={this.state.error} wayOut={this.props.wayOut} />
    ) : (
      this.props.children
    );
  }
}

/** The boundary must sit outside the Suspense, which re-throws a failed chunk fetch during render. */
export function LazyBoundary({ fallback, wayOut, children }: Props & { fallback: ReactNode }) {
  return (
    <ErrorBoundary wayOut={wayOut}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}
