import { signOut } from '@/lib/auth/actions';
import { Icon } from '@/components/ui/Icon';

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        aria-label="ログアウト"
        className="press flex size-11 items-center justify-center rounded-full bg-white text-secondary shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
      >
        <Icon name="logout" size={20} />
      </button>
    </form>
  );
}
