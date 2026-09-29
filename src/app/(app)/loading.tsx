export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-56" />
      <div className="skeleton h-28 w-full" />
      <div className="skeleton h-80 w-full" />
    </div>
  );
}
