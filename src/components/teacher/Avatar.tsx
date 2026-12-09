import { avatarColor, initialOf } from '@/lib/views/teacher';

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, backgroundColor: avatarColor(name), fontSize: size * 0.45 }}
    >
      {initialOf(name)}
    </span>
  );
}
