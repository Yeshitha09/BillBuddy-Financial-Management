export default function BackButton({ onClick }) {
  return (
    <button type="button" className="back-button" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.5 6.5 9 12l5.5 5.5" />
      </svg>
      <span>Back</span>
    </button>
  );
}
