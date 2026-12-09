const BOX = "w-full rounded border border-gray-300 p-3 font-mono text-xs";

// 읽기 전용 코드 상자 (텍스트로만 표시)
export function ReadOnlyCode({ label, code }: { label: string; code: string }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 text-sm text-gray-700">{label}</div>
      <pre className={`${BOX} h-80 overflow-auto whitespace-pre bg-gray-50`}>{code}</pre>
    </div>
  );
}

export function EditableCode({
  label,
  code,
  onChange,
}: {
  label: string;
  code: string;
  onChange: (code: string) => void;
}) {
  return (
    <label className="min-w-0 flex-1">
      <span className="mb-1 block text-sm text-gray-700">{label}</span>
      <textarea
        value={code}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        className={`${BOX} h-80 focus:border-accent focus:outline-none`}
      />
    </label>
  );
}
