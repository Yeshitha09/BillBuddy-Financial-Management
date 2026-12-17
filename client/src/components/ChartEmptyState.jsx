import EmptyState from './EmptyState';

export default function ChartEmptyState({
  title = 'No data for this period',
  message = 'Add bills or pick another date range to see analytics.',
}) {
  return <EmptyState compact title={title} message={message} />;
}
